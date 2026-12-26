"""Build a private RimeDraft pack. No network, no personal match history."""
import argparse
import gzip
import json
from pathlib import Path
import struct
import tempfile


def encode(value):
    return json.dumps(value, ensure_ascii=False, allow_nan=False, separators=(",", ":")).encode()


def read(path):
    if path.stat().st_size > 32 << 20:
        raise ValueError("input exceeds 32 MiB")
    opener = gzip.open if path.suffix == ".gz" else open
    with opener(path, "rb") as stream:
        raw = stream.read((64 << 20) + 1)
    if len(raw) > 64 << 20:
        raise ValueError("expanded input exceeds 64 MiB")
    return json.loads(raw)


def convert(seed, combo):
    meta = seed["meta"]
    if meta["mode"] != "normal":
        raise ValueError("expected normal Mayhem")
    if combo:
        summary = combo["summary"]
        if (combo["schema"], summary["patch"], summary["mode"]) != (1, meta["patch"], meta["mode"]):
            raise ValueError("incompatible combo pack")
        if set(combo["heroes"]) != set(seed["heroes"]):
            raise ValueError("hero catalog mismatch")
    excluded = set(map(str, seed.get("excludedAugmentIds", [])))
    cards = {i: {"name": a["name"], "desc": a.get("desc", ""),
                 "rarity": a.get("rarity", ""), "search": a.get("pinyinFull", "") + " " + a.get("pinyinInitials", "")}
             for i, a in seed["augments"].items() if i not in excluded}
    items = {}
    for i, item in seed["items"].items():
        recipe = seed.get("itemRecipes", {}).get(i, {})
        items[i] = {"name": item["name"], "price": int(item.get("totalGold") or recipe.get("totalGold") or 0),
                    "parts": [int(p) for p in recipe.get("from", []) if str(p) in seed["items"]]}
    if combo:
        for names, lookup in (("items", items), ("augments", cards)):
            if any(k not in lookup or lookup[k]["name"] != v for k, v in combo[names].items()):
                raise ValueError("inconsistent dictionary: " + names)
    sources = {k: " · ".join(v[:2]) for k, v in combo.get("sources", {}).items()}
    sources["cn"] = "AramHex 国服 · " + meta["patch"]
    header = dict(version=1, patch=meta["patch"], date=meta.get("snapshotAt", "")[:10],
                  heroes={}, cards=cards, items=items, sources=sources, counts={})
    blocks = bytearray()
    for i, hero in seed["heroes"].items():
        groups = {}
        for group, rows in combo.get("data", {}).get(i, {}).items():
            groups[group] = [[[int(x) for x in a], [int(x) for x in b], n, w, r, s]
                             for a, b, n, w, r, s in rows]
        for field, group in (("heroAugments", "one"), ("heroItems", "item")):
            table = seed.get(field, {}).get(i, [])
            groups[group] = []
            for key, n, w, *rest in table:
                if n < 100 or (rest and rest[0]) or str(key) not in (cards if group == "one" else items):
                    continue
                a, b = ([int(key)], []) if group == "one" else ([], [int(key)])
                groups[group].append([a, b, n, w, w / n, "cn"])
        groups["core"] = [[[], list(map(int, r["items"])), r["games"], None, r["winRate"], "cn"]
                          for r in seed.get("coreBuilds", {}).get(i, []) if r["games"] >= 100
                          and r["items"] and all(str(x) in items for x in r["items"])]
        for k, rows in groups.items():
            header["counts"][k] = header["counts"].get(k, 0) + len(rows)
        block = gzip.compress(encode(groups), compresslevel=6, mtime=0)
        profile = seed.get("heroCombatProfiles", {}).get(i, {})
        header["heroes"][i] = dict(
            name=hero["name"], title=hero["title"], search=hero["alias"] + " " + hero.get("pinyinFull", ""),
            roles=hero.get("roles", []), damage=hero.get("damageType", ""), games=hero["games"],
            rate=hero["winRate"], cc=bool(profile.get("hasHardCc")), heal=bool(profile.get("isHeavyHealer")),
            shield=bool(profile.get("isHeavyShielder")), dive=bool(profile.get("isDiveThreat")),
            magic=profile.get("magicDamageShare", 0.5), start=len(blocks), size=len(block))
        blocks.extend(block)
    buf = encode(header)
    if len(buf) > 2 << 20 or len(blocks) > 30 << 20:
        raise ValueError("pack too large")
    return b"RDRAFT01" + struct.pack("<I", len(buf)) + buf + blocks, header["counts"]


def demo():
    names = ["星弧", "雾行", "折射", "月汐", "轻羽", "回声", "风刃", "极光"]
    cards = {str(i): dict(name=n, desc="用于演示交互的虚构强化。") for i, n in enumerate(names, 1)}
    heroes = {str(i): dict(name=n, title="示例英雄", alias=f"Demo{i}", games=20000, winRate=0.5)
              for i, n in enumerate(["白桦", "青岚", "暮鸦"], 1)}
    one = [[str(i), 5000, 2700 - i * 25, 0] for i in range(1, 9)]
    items = {str(i): {"name": n, "totalGold": 2450 + i * 50}
             for i, n in enumerate(["星尘", "新月", "暮光", "飞羽"], 1)}
    seed = dict(meta=dict(patch="DEMO", mode="normal"), heroes=heroes, items=items, augments=cards,
                heroAugments={i: one for i in heroes}, heroItems={i: one[:4] for i in heroes})
    groups = dict(two=[[[str(i), str(j)], [], 2000, 1200-j*10, (1200-j*10)/2000, "demo"]
                       for i in range(1, 8) for j in range(i+1, 9)],
                  three=[[["1", "2", "3"], [], 600, 390, 0.65, "demo"]],
                  a2=[[["1", "2"], ["1", "2"], 500, 240, 0.48, "demo"]])
    return convert(seed, dict(schema=1, summary=seed["meta"], heroes=heroes, items={}, augments={},
                              sources=dict(demo=["模拟", "DEMO"]), data={i: groups for i in heroes}))


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--seed", type=Path)
    parser.add_argument("--combos", type=Path)
    parser.add_argument("--demo", action="store_true")
    parser.add_argument("--output", type=Path, default=Path("mayhem.rime"))
    args = parser.parse_args()
    if args.output.suffix != ".rime" or args.output.exists():
        parser.error("choose a new .rime output path")
    if args.demo:
        if args.seed or args.combos:
            parser.error("demo must be used alone")
        blob, counts = demo()
    elif args.seed:
        blob, counts = convert(read(args.seed), read(args.combos) if args.combos else {})
    else:
        parser.error("use --seed or --demo")
    with tempfile.NamedTemporaryFile(dir=args.output.parent, delete=False) as file:
        file.write(blob)
    Path(file.name).rename(args.output)
    print(args.output, len(blob), counts)


if __name__ == "__main__":
    main()

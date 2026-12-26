"""Measure the shipped Windows OCR helper using synthetic text and optional QA screenshots.

Requires Pillow and psutil. No screen, desktop automation, game or network access.
Only counts and timing data are written. No recognized text or pixels are stored.
"""
import argparse
import hashlib
import json
import math
from pathlib import Path
import statistics
import struct
import subprocess
import time

import psutil
from PIL import Image, ImageDraw, ImageFont


TITLES = [
    ("缩小引擎", "循环往复", "大法师"),
    ("易损", "大腕", "珠光手镯"),
    ("回归基本功", "溢流", "蓝色屏障"),
    ("大法师", "你摸不到", "回归基本功"),
]
SIMULATOR = {
    "hud-second.png": ("缩小引擎", "吞噬灵魂", "过量延伸者"),
    "hud-third.png": TITLES[3],
}


def encode(image):
    w, h = image.size
    if not (0 < w <= 4096 and 0 < h <= 4096 and w*h*4 <= 32*1024**2):
        raise ValueError("Unexpected fixture dimensions")
    return struct.pack("<III", 0x314F4248, w, h) + image.convert("RGBA").tobytes("raw", "BGRA")


def fixtures(folder, font_path):
    for size in (1080, 1440):
        pitch = round(size * .3417)
        font = ImageFont.truetype(str(font_path), round(size * .023))
        for names in TITLES:
            strip = Image.new("RGB", (3*pitch, round(size*.057)), "#0b1725")
            draw = ImageDraw.Draw(strip)
            for column, title in enumerate(names):
                draw.text((round((column+.5)*pitch), strip.height//2), title,
                          font=font, fill="#f4e9d7", anchor="mm")
            yield f"synthetic-{size}", encode(strip), names
    if folder:
        for file, titles in SIMULATOR.items():
            with Image.open(folder / file) as img:
                w, h = img.size
                if w*h > 4096**2:
                    raise ValueError("Unexpected QA fixture size")
                band = img.crop((round(w/2-h*.5), round(h*.389), round(w/2+h*.5), round(h*.434)))
                yield "simulator-native", encode(band), titles
                yield "simulator-2x", encode(band.resize((band.width*2, band.height*2),
                                                     Image.Resampling.BICUBIC)), titles


def summary(values):
    return {"n": len(values), "median": round(statistics.median(values), 2),
            "p95": round(sorted(values)[math.ceil(len(values)*.95)-1], 2)}


def call(worker, frame):
    start = time.perf_counter()
    worker.stdin.write(frame)
    worker.stdin.flush()
    data = worker.stdout.readline(1024**2)
    elapsed = (time.perf_counter() - start)*1000
    if not data.startswith(b"{"):
        raise RuntimeError("Unexpected helper reply: " + data[:50].decode("ascii", "replace"))
    result = json.loads(data)
    assert result["ok"]
    return elapsed, result


def trial(executable, groups, iterations, prewarm):
    start = time.perf_counter()
    with subprocess.Popen([str(executable)], stdin=subprocess.PIPE, stdout=subprocess.PIPE,
                          stderr=subprocess.DEVNULL, creationflags=subprocess.CREATE_NO_WINDOW) as worker:
        spawned = time.perf_counter()
        ready = worker.stdout.readline(160).decode("ascii").strip()
        if not ready.startswith("READY:zh"):
            worker.stdin.close()
            raise RuntimeError("Chinese Windows OCR unavailable: " + ready[:60])
        ms = (time.perf_counter() - start)*1000
        process = psutil.Process(worker.pid)
        def private_mib():
            return round(process.memory_info().private / 2**20, 2)
        def cpu():
            usage = process.cpu_times()
            return (usage.user + usage.system)*1000
        result = {"engine": ready, "startupMs": round(ms, 2), "readyMiB": private_mib(),
                  "spawnMs": round((spawned - start)*1000, 2),
                  "readyAfterSpawnMs": round(ms - (spawned - start)*1000, 2)}
        try:
            if prewarm:
                blank = encode(Image.new("RGB", (8, 8), "white"))
                result["prewarmMs"] = round(call(worker, blank)[0], 2)
            result["firstStripMs"] = round(call(worker, groups[0][1])[0], 2)
            result["firstMiB"] = private_mib()
            runs = {}
            for _ in range(iterations):
                for label, frame, expected in groups:
                    r = runs.setdefault(label, {"samples": [], "matched": 0, "titles": 0, "cpuMs": 0})
                    before = cpu()
                    latency, reply = call(worker, frame)
                    r["cpuMs"] += cpu() - before
                    r["samples"].append(round(latency,3))
                    # Strict recognition, no alias or icon matching. Require the correct column.
                    columns = ["", "", ""]
                    width = struct.unpack_from("<I", frame, 4)[0]
                    for word in reply["words"]:
                        center = (word["x0"] + word["x1"]) / 2
                        col = min(2, max(0, int(3*center/width)))
                        columns[col] += "".join(word["t"].split())
                    r["matched"] += sum(v == title for v, title in zip(columns, expected))
                    r["titles"] += len(expected)
            for r in runs.values():
                r.update(summary(r["samples"]))
                r["cpuMs"] = round(r["cpuMs"], 2)
            result["warm"] = runs
            result["afterMiB"] = private_mib()
            old = cpu()
            time.sleep(1)
            result["idleCpuMsIn1s"] = round(cpu()-old, 2)
            result["idleMiB"] = private_mib()
        finally:
            worker.stdin.write(struct.pack("<III", 0x54495551, 0, 0))
            worker.stdin.close()
            if worker.wait(timeout=10):
                raise RuntimeError("OCR helper did not shut down cleanly")
        return result


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("helper", type=Path)
    parser.add_argument("--fixtures", type=Path, help="QA dist/images directory")
    parser.add_argument("--font", type=Path, default=Path("C:/Windows/Fonts/msyh.ttc"))
    parser.add_argument("--output", type=Path, required=True)
    parser.add_argument("--rounds", type=int, default=3)
    parser.add_argument("--iterations", type=int, default=10)
    args = parser.parse_args()
    if not (1 <= args.rounds <= 12 and 1 <= args.iterations <= 200):
        parser.error("Out of range rounds or iterations")
    groups = list(fixtures(args.fixtures, args.font))
    path = args.helper.resolve(strict=True)
    meta = {"helperSha256": hashlib.sha256(path.read_bytes()).hexdigest(), "rounds": []}
    for i in range(args.rounds):
        r = trial(path, groups, args.iterations, bool(i%2))
        meta["rounds"].append(r)
        print(json.dumps({**r, "warm": {name:{k:v for k,v in s.items() if k!="samples"}
                                    for name,s in r["warm"].items()}}), flush=True)
    with args.output.open("x", encoding="utf-8") as out:
        json.dump(meta, out, indent=2)
        out.write("\n")


if __name__ == "__main__":
    main()

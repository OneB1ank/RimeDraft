"""Refresh only the pair evidence in a local Plus HBM1, using cached ARAMKit responses.

Use the matching Plus 1.2.0 scripts and a complete local cache. No downloads.
All other tables (including purchasing and stages) keep their original date.
"""
import argparse
import gzip
import hashlib
import json
import struct
import sys
from pathlib import Path

BASE = '85974fe7d54dbdc313dcfe8f3581b425fa52e66d58fa8a3a9c96a094b78c64e7'
SEED = '5d98ded057160ce03a25eb6beda9609b0b4259a6ea260094ce35ebb584f2fa0a'
SNAPSHOT = 'data/16.24-20261225-eb63a9af5022'


def digest(data):
    return hashlib.sha256(data).hexdigest()


def checked(path, expected):
    raw = path.read_bytes()
    if digest(raw) != expected:
        raise ValueError('Unexpected base file: ' + str(path))
    return raw


def refresh(args):
    sys.path.insert(0, str(args.plus / 'scripts' / 'mayhem'))
    from compact import card_pool, combinations, singles
    from sources import PublicCache, KIT, current_kit, hero_source
    cache = PublicCache(args.cache, offline=True)
    kit = current_kit(json.loads(cache.get(KIT + 'data/versions.json')), '16.24')
    if kit['dataPath'] != SNAPSHOT or kit['allMatches'] != 65703119:
        raise ValueError('Unexpected statistics snapshot')
    seed = json.loads(checked(args.plus / 'resources/seed-data/seed-bundle.json', SEED))
    allowed = card_pool(seed)
    raw = checked(args.base, BASE)
    start = 8 + struct.unpack_from('<I', raw, 4)[0]
    meta = json.loads(raw[8:start])
    if set(meta['heroes']) != set(seed['heroes']) or len(meta['heroes']) != 173:
        raise ValueError('Hero dictionary does not match the extension')
    chunks = bytearray()

    def get(ptr):
        offset, size, sha = ptr[:3]
        data = raw[start + offset:start + offset + size]
        if len(data) != size or digest(data) != sha:
            raise ValueError('Bad record')
        return data

    def read(ptr):
        return json.loads(gzip.decompress(get(ptr)))

    def store(data):
        if len(data) > 256 * 1024:
            raise ValueError('Oversize record')
        ptr = [len(chunks), len(data), digest(data)]
        chunks.extend(data)
        return ptr

    def encode(value):
        data = json.dumps(value, ensure_ascii=False, sort_keys=True,
                          allow_nan=False, separators=(',', ':')).encode()
        if len(data) > 1024 * 1024:
            raise ValueError('Oversize decoded record')
        return data

    def put(value):
        return store(gzip.compress(encode(value), compresslevel=6, mtime=0))

    before = after = updated = 0
    for number, (hero, ptr) in enumerate(meta['heroes'].items(), 1):
        data = read(ptr)
        detail = hero_source(cache, kit, hero)
        fresh = combinations(detail.get('augmentCombinations', []), allowed)
        keys = {tuple(row[0]) for row in fresh}
        if len(keys) != len(fresh) or data['heroId'] != hero:
            raise ValueError('Conflicting pair data for ' + hero)
        pairs = data['pairs']
        resg = {tuple(r[0]) for r in data['resg']['pairs']}
        before += len(resg.union(tuple(r[0]) for r in pairs))
        # The prefix uses December 25 single-card baselines. Rows missing from
        # that top list keep the previous snapshot and its own prior.
        data['pairs'] = fresh + [r for r in pairs if tuple(r[0]) not in keys]
        if len(data['pairs']) > 128:
            raise ValueError('Pair limit exceeded')
        data['recentPairCount'] = len(fresh)
        data['recentPairSingles'] = singles(detail['augments']['all'], allowed)
        updated += len(fresh)
        after += len(resg.union(tuple(r[0]) for r in data['pairs']))
        meta['heroes'][hero] = [*put(data), ptr[3]]
        pages = read(meta['catalogs'][hero])
        meta['catalogs'][hero] = put({key: store(get(address)) for key, address in pages.items()})
        if number % 40 == 0:
            print('Repacked', number, flush=True)
    if before != 66207 or after < before or not updated:
        raise ValueError('Bad coverage')
    meta.update(pairDate=kit['dataDate'], pairPath=kit['dataPath'], pairMatches=kit['allMatches'])
    header = encode(meta)
    if len(header) > 256 * 1024:
        raise ValueError('Oversize header')
    out = b'HBM1' + struct.pack('<I', len(header)) + header + chunks
    with args.output.open('xb') as stream:
        stream.write(out)
    print(json.dumps({'before': before, 'after': after, 'freshRows': updated,
                      'bytes': len(out), 'sha256': digest(out)}))


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    for name in ('plus', 'cache', 'base', 'output'):
        parser.add_argument('--' + name, type=Path, required=True)
    refresh(parser.parse_args())

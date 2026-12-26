"""Build the optional, offline 16.24 equipment evidence pack.

Inputs are the audited December 25 pair pack, the pinned Plus seed and the
original all-skill ResG archive. No requests, scripts from the ZIP, backfilled
win counts, cross-patch joins or cross-source sums.
"""
import argparse
from collections import Counter, defaultdict
import gzip
import hashlib
import json
from pathlib import Path
import struct
import sys

from refresh_pairs import SEED, checked, digest

PAIR_SHA = '296037d65d9b074d31ab28d8c34476e4d9d5963c74f9855c53ec6fa9908fabf1'
LIMIT = 256 * 1024


def kit_rows(seed, data, detail, cards, resg):
    """Index by the exact augment subset. A set of items has no chronology."""
    singles = {key: count for key, count, _ in data['singles']}
    pairs = {'-'.join(ids): count for ids, count, _ in data['pairs']}
    held = {(key, tuple(sorted(items))) for key, rows in data['equipment'].items()
            for items, _, _ in rows}
    groups = defaultdict(dict)

    def add(raw_ids, gear, count, wr, length):
        ids = sorted(map(str, raw_ids))
        items = tuple(sorted(map(str, gear)))
        key = '-'.join(ids)
        total = (singles if len(ids) == 1 else pairs).get(key)
        if (len(ids) not in (1, 2) or len(set(ids)) != len(ids) or
                not total or len(items) != length or len(set(items)) != length or
                not set(items) <= seed['items'].keys() or type(count) is not int or
                not 100 <= count <= total or not 0 <= wr <= 1 or (key, items) in held):
            return
        previous = groups[key].get(items)
        if previous is None or count > previous[1]:
            groups[key][items] = [items, count, round(wr, 9)]

    # The direct table has item pairs for a single augment. The reverse
    # table also has items with an augment pair, including unlisted triples.
    for _, ids, n, w, r, _, _, linked in cards['1']:
        if len(ids) != 1 or not resg.measured(n, w, r):
            continue
        for items, count, rate in linked:
            if type(rate) is int and type(count) is int and count <= n:
                add(ids, items, count, rate / 10000, 2)
    for size in ('2', '3'):
        for _, gear, total, wins, rate, _, linked in detail['ia']['combos'].get(size, []):
            if not resg.measured(total, wins, rate):
                continue
            for ids, n, w, r, _ in linked:
                if (len(ids) != 2 or not resg.measured(n, w, r) or n > total or
                        w > wins or n - w > total - wins):
                    continue
                add(ids, gear, n, w / n, int(size))
    result = {k: sorted(v.values(), key=lambda row: (-row[1], row[0]))
              for k, v in groups.items()}
    if any(len(rows) > 32 for rows in result.values()):
        raise ValueError('Unexpected equipment table size')
    return result


def make_pack(args):
    sys.path.insert(0, str(args.plus / 'scripts/mayhem'))
    import resg
    seed = json.loads(checked(args.plus / 'resources/seed-data/seed-bundle.json', SEED))
    raw = checked(args.base, PAIR_SHA)
    if raw[:4] != b'HBM1':
        raise ValueError('Unknown pack')
    start = 8 + struct.unpack_from('<I', raw, 4)[0]
    meta = json.loads(raw[8:start])
    if (set(meta['heroes']) != set(seed['heroes']) or len(meta['heroes']) != 173 or
            meta['resgDigest'] != resg.DIGEST or meta['resgDate'] != resg.DATE or
            meta['pairDate'] != '2026-12-25' or meta['trioVersion'] != '16.24.5'):
        raise ValueError('Expected the reviewed 16.24 pack')
    chunks = bytearray()
    counts = Counter()
    large = Counter()

    def get(ptr):
        offset, size, sha = ptr[:3]
        blob = raw[start + offset:start + offset + size]
        if not 0 < size <= LIMIT or len(blob) != size or digest(blob) != sha:
            raise ValueError('Damaged block')
        return blob

    def store(blob):
        if not 0 < len(blob) <= LIMIT:
            raise ValueError('Unexpected block size')
        ptr = [len(chunks), len(blob), digest(blob)]
        chunks.extend(blob)
        return ptr

    def encode(data):
        return json.dumps(data, sort_keys=True, ensure_ascii=False, allow_nan=False,
                          separators=(',', ':')).encode()

    def record(data):
        blob = encode(data)
        if len(blob) > 1024 * 1024:
            raise ValueError('Oversize decoded record')
        return store(gzip.compress(blob, compresslevel=6, mtime=0))

    with resg.archive(args.resg, seed) as z:
        for hero, ptr in meta['heroes'].items():
            data = json.loads(gzip.decompress(get(ptr)))
            detail = resg.read_module(z, hero, '')
            cards = resg.read_module(z, hero, '.ac')
            if (data['heroId'] != hero or str(detail['champion']['id']) != hero or
                    data['resg'] != resg.normalize(seed, detail, cards['2'])):
                raise ValueError('Source mismatch for ' + hero)
            kits = kit_rows(seed, data['resg'], detail, cards, resg)
            for key, rows in kits.items():
                for items, n, _ in rows:
                    kind = ('pair' if '-' in key else 'single') + str(len(items))
                    counts[kind] += 1
                    if n >= 500:
                        large[kind] += 1
            data['resg']['kits'] = kits
            counts['trios'] += len(data['trios'])
            large['trios'] += sum(n >= 500 for _, n, _ in data['trios'])
            meta['heroes'][hero] = [*record(data), ptr[3]]
            pages = json.loads(gzip.decompress(get(meta['catalogs'][hero])))
            counts['pages'] += len(pages)
            meta['catalogs'][hero] = record({k: store(get(v)) for k, v in pages.items()})
    if counts != Counter(single2=55042, pair2=7827, pair3=434, trios=638, pages=22374):
        raise ValueError('Review coverage before updating: ' + str(counts))
    meta['linkVersion'] = 1
    header = encode(meta)
    if len(header) > LIMIT:
        raise ValueError('Oversize directory')
    out = b'HBM1' + struct.pack('<I', len(header)) + header + chunks
    with args.output.open('xb') as stream:
        stream.write(out)
    print(json.dumps({'bytes': len(out), 'sha256': hashlib.sha256(out).hexdigest(),
                      'links': counts, 'atLeast500': large}, sort_keys=True))


if __name__ == '__main__':
    cli = argparse.ArgumentParser(description=__doc__)
    for option in ('base', 'plus', 'resg', 'output'):
        cli.add_argument('--' + option, type=Path, required=True)
    make_pack(cli.parse_args())

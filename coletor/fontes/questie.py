# Lê o banco do QuestieDB (Forever, modo "baked": linhas CBOR em base64 nos metadados do .toc)
import base64, struct, re, json, sys

def cbor(b):
    pos = 0
    def item():
        nonlocal pos
        ib = b[pos]; pos += 1
        mt, ai = ib >> 5, ib & 31
        def arg(ai):
            nonlocal pos
            if ai < 24: return ai
            n = {24: 1, 25: 2, 26: 4, 27: 8}[ai]
            v = int.from_bytes(b[pos:pos + n], 'big'); pos += n; return v
        if mt == 0: return arg(ai)
        if mt == 1: return -1 - arg(ai)
        if mt == 2:
            n = arg(ai); v = b[pos:pos + n]; pos += n; return v
        if mt == 3:
            n = arg(ai); v = b[pos:pos + n].decode('utf-8', 'replace'); pos += n; return v
        if mt == 4:
            return [item() for _ in range(arg(ai))]
        if mt == 5:
            d = {}
            for _ in range(arg(ai)):
                k = item(); d[k] = item()
            return d
        if mt == 6:
            arg(ai); return item()
        if mt == 7:
            if ai == 20: return False
            if ai == 21: return True
            if ai in (22, 23): return None
            if ai == 25:
                h = int.from_bytes(b[pos:pos + 2], 'big'); pos += 2
                s, e, f = h >> 15, (h >> 10) & 31, h & 1023
                v = (f / 1024) * 2 ** -14 if e == 0 else (1 + f / 1024) * 2 ** (e - 15)
                return -v if s else v
            if ai == 26:
                v = struct.unpack('>f', b[pos:pos + 4])[0]; pos += 4; return v
            if ai == 27:
                v = struct.unpack('>d', b[pos:pos + 8])[0]; pos += 8; return v
        raise ValueError(f"cbor {mt} {ai}")
    return item()

def ler_toc(path):
    meta = {}
    for line in open(path, encoding='utf-8', errors='replace'):
        if line.startswith('## X-'):
            k, _, v = line[3:].partition(':')
            meta[k.strip()] = v.strip()
    def get(k):
        v = meta.get(k)
        if v is None: return None
        m = re.fullmatch(r'~(\d+)~', v)
        if m: v = ''.join(meta[f'{k}-{i}'] for i in range(1, int(m.group(1)) + 1))
        return v
    return meta, get

def entidades(get, meta, prefixo, campos_tabela):
    out = {}
    pat = re.compile(rf'^X-{prefixo}-(\d+)-S$')
    for k in meta:
        m = pat.match(k)
        if not m: continue
        eid = int(m.group(1))
        row = cbor(base64.b64decode(get(k)))
        rec = {}
        if isinstance(row, list):
            for i, v in enumerate(row):
                if v is not None: rec[i + 1] = v
        else:
            for fi, v in row.items():
                if isinstance(fi, int): rec[fi] = v
        for fi in campos_tabela:
            s = get(f'X-{prefixo}-{eid}-{fi}')
            if s: rec[fi] = cbor(base64.b64decode(s))
        out[eid] = rec
    return out

if __name__ == '__main__':
    meta, get = ler_toc(sys.argv[1])
    itens = entidades(get, meta, 'Item', [2, 3, 4, 6, 14, 15])
    npcs = entidades(get, meta, 'Npc', [7])
    objs = entidades(get, meta, 'Object', [4])
    quests = entidades(get, meta, 'Quest', [])
    print(len(itens), len(npcs), len(objs))
    for i in (12811, 14341, 13468, 7286):
        print(i, {k: v for k, v in itens.get(i, {}).items() if k in (1, 2, 3, 4, 6, 14)})
    print(npcs.get(441), objs.get(176589))
    json.dump({'itens': itens, 'npcs': {k: {f: v for f, v in r.items() if f != 7} | ({'z7': list(r[7].keys())} if isinstance(r.get(7), dict) else {}) for k, r in npcs.items()},
               'quests': {k: {f: v for f, v in r.items() if f in (1, 4, 5, 6, 17)} for k, r in quests.items()},
               'objs': {k: {f: v for f, v in r.items() if f != 4} | ({'z4': list(r[4].keys())} if isinstance(r.get(4), dict) else {}) for k, r in objs.items()}},
              open('/tmp/cm/questie.json', 'w'), default=lambda o: o.decode('utf-8','replace') if isinstance(o, bytes) else str(o))

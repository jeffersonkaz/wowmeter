# Lê as tabelas do banco do CMaNGOS Classic (dump SQL) que interessam: loot, vendedores, criaturas e objetos
import re, json, sys

TABELAS = {'creature_template', 'creature_loot_template', 'reference_loot_template', 'gameobject_template',
           'gameobject_loot_template', 'item_loot_template', 'pickpocketing_loot_template', 'skinning_loot_template',
           'npc_vendor', 'npc_vendor_template', 'fishing_loot_template', 'disenchant_loot_template'}

def tuplas(s):
    # VALUES (a,'b',...),(...)
    i, n = 0, len(s)
    while i < n:
        if s[i] != '(':
            i += 1; continue
        i += 1; row = []; cur = []; instr = False
        while i < n:
            c = s[i]
            if instr:
                if c == '\\': cur.append(s[i + 1]); i += 2; continue
                if c == "'":
                    if i + 1 < n and s[i + 1] == "'": cur.append("'"); i += 2; continue
                    instr = False; i += 1; continue
                cur.append(c); i += 1; continue
            if c == "'": instr = True; i += 1; continue
            if c == ',': row.append(''.join(cur)); cur = []; i += 1; continue
            if c == ')': row.append(''.join(cur)); i += 1; break
            cur.append(c); i += 1
        yield row

def ler(path):
    cols, dados, atual = {}, {t: [] for t in TABELAS}, None
    for line in open(path, encoding='utf-8', errors='replace'):
        m = re.match(r'CREATE TABLE `(\w+)`', line)
        if m: atual = m.group(1); cols[atual] = []; continue
        if atual and re.match(r'\s+`(\w+)`', line) and not line.lstrip().startswith(('PRIMARY', 'KEY', 'UNIQUE')):
            cols[atual].append(re.match(r'\s+`(\w+)`', line).group(1)); continue
        if line.startswith(') ENGINE'): atual = None; continue
        m = re.match(r'INSERT INTO `(\w+)`(?: \([^)]*\))? VALUES\s*(.*)', line)
        if m and m.group(1) in TABELAS:
            t = m.group(1)
            for r in tuplas(m.group(2)):
                dados[t].append(dict(zip(cols[t], r)))
    return dados

if __name__ == '__main__':
    d = ler(sys.argv[1])
    for t, v in d.items(): print(t, len(v), list(v[0].items())[:6] if v else None)
    json.dump(d, open('/tmp/cm/cmangos.json', 'w'))

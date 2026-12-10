# Junta as fontes de cada item (onde dropa, quem vende, onde coleta...) para a página do item no wowmeter.com.br.
# Loot, chances, vendedores e objetos: banco do CMaNGOS Classic (1.12). Zonas, NPCs e missões do Forever: QuestieDB.
import json, re, sys, gzip
from collections import defaultdict

cm = json.load(open('/tmp/cm/cmangos.json'))
qd = json.load(open('/tmp/cm/questie.json'))
MAX = 30

# Nomes das zonas a partir do enum do Questie (BLASTED_LANDS = 4 -> "Blasted Lands")
CERTOS = {"Zul Gurub": "Zul'Gurub", "Zul Farrak": "Zul'Farrak", "Un Goro Crater": "Un'Goro Crater", "Ahn Qiraj": "Ahn'Qiraj",
          "Onyxias Lair": "Onyxia's Lair", "Ruins Of Ahn Qiraj": "Ruins of Ahn'Qiraj", "Temple Of Ahn Qiraj": "Temple of Ahn'Qiraj",
          "Stranglethorn Vale": "Stranglethorn Vale", "Nights Web Hollow": "Night Web's Hollow", "Ragefire Chasm": "Ragefire Chasm",
          "The Temple Of Atal Hakkar": "The Temple of Atal'Hakkar", "Uldaman": "Uldaman", "Sunken Temple": "The Temple of Atal'Hakkar",
          "Blackrock Depths": "Blackrock Depths", "Dire Maul": "Dire Maul", "Thousand Needles": "Thousand Needles",
          "Shadowfang Keep": "Shadowfang Keep", "Razorfen Kraul": "Razorfen Kraul", "Razorfen Downs": "Razorfen Downs",
          "Alterac Valley": "Alterac Valley", "Warsong Gulch": "Warsong Gulch", "Arathi Basin": "Arathi Basin",
          "Kalimdor": "Kalimdor", "Gm Island": "GM Island", "Feralas": "Feralas", "Teldrassil": "Teldrassil",
          "Silithus": "Silithus", "Moonglade": "Moonglade", "Winterspring": "Winterspring", "Felwood": "Felwood"}
zonas = {}
for linha in open('/mnt/user-data/uploads/AddOns/QuestieDB/src/corrections/enum/zones.lua'):
    m = re.match(r'\s+([A-Z0-9_]+) = (\d+),', linha)
    if m and int(m.group(2)) not in zonas:
        n = ' '.join(w.capitalize() for w in m.group(1).split('_'))
        n = re.sub(r'\b(Of|The|And)\b', lambda x: x.group(1).lower(), n)
        n = n[0].upper() + n[1:]
        zonas[int(m.group(2))] = CERTOS.get(n, n)

def num(v, f=float):
    try: return f(v)
    except: return 0

# ---- chances de cada tabela de loot, resolvendo referências e grupos ----
def indexar(rows):
    ix = defaultdict(list)
    for r in rows: ix[int(r['entry'])].append(r)
    return ix
REF = indexar(cm['reference_loot_template'])

def chances(ix, entry, fator=1.0, prof=0, out=None):
    """item -> (chance %, só com missão?)"""
    out = {} if out is None else out
    rows = ix.get(entry, [])
    grupos = defaultdict(list)
    for r in rows: grupos[int(r['groupid'])].append(r)
    for g, rs in grupos.items():
        if g > 0:
            expl = sum(abs(num(r['ChanceOrQuestChance'])) for r in rs if num(r['ChanceOrQuestChance']) != 0)
            zeros = [r for r in rs if num(r['ChanceOrQuestChance']) == 0]
            resto = max(0.0, 100.0 - expl) / len(zeros) if zeros else 0
        for r in rs:
            c = num(r['ChanceOrQuestChance'])
            missao = c < 0
            c = abs(c)
            if c == 0: c = resto if g > 0 else 100.0
            ch = c / 100.0 * fator
            ref = int(num(r['mincountOrRef'], int))
            if ref < 0:
                if prof < 4: chances(REF, -ref, ch, prof + 1, out)
                continue
            it = int(r['item'])
            pc, pm = out.get(it, (0.0, True))
            out[it] = (min(1.0, pc + ch), pm and missao)
    return out

TAB = {k: indexar(cm[k]) for k in ('creature_loot_template', 'skinning_loot_template', 'pickpocketing_loot_template',
                                   'gameobject_loot_template', 'item_loot_template', 'fishing_loot_template')}

fontes = defaultdict(lambda: defaultdict(list))   # item -> tipo -> [linhas]
npcq = qd['npcs']; objq = qd['objs']; itq = qd['itens']; qq = qd['quests']

def zonas_de(q, campo_zona, campo_spawns):
    zs = []
    if q.get(campo_zona): zs.append(int(q[campo_zona]))
    for z in q.get(campo_spawns) or []:
        if int(z) not in zs and int(z) > 0: zs.append(int(z))
    return zs[:4] or None
def zona_npc(eid):
    return zonas_de(npcq.get(str(eid)) or {}, '9', 'z7')
def faccao_npc(eid):
    return (npcq.get(str(eid)) or {}).get('13')

ct = {int(r['Entry']): r for r in cm['creature_template']}
def add_npc(tipo, eid, item, ch, missao, extra=None):
    r = ct.get(eid); q = npcq.get(str(eid)) or {}
    nome = (r or {}).get('Name') or q.get('1')
    if not nome: return
    sub = (r or {}).get('SubName') or q.get('14') or None
    lin = {'id': eid, 'n': nome, 'sub': None if sub in ('NULL', '') else sub,
           'rk': int(num((r or {}).get('Rank', q.get('6', 0)), int)),
           'lv': [int(num((r or {}).get('MinLevel', q.get('4', 0)), int)), int(num((r or {}).get('MaxLevel', q.get('5', 0)), int))],
           'z': zona_npc(eid), 'c': round(ch * 100, 3) if ch is not None else None}
    if missao: lin['m'] = 1
    if extra: lin.update(extra)
    fontes[item][tipo].append(lin)

# criaturas: drop, esfolar, bater carteira (várias criaturas podem dividir a mesma tabela)
por_loot = defaultdict(list); por_skin = defaultdict(list); por_pick = defaultdict(list)
for eid, r in ct.items():
    if int(num(r['LootId'], int)): por_loot[int(r['LootId'])].append(eid)
    if int(num(r['SkinningLootId'], int)): por_skin[int(r['SkinningLootId'])].append(eid)
    if int(num(r['PickpocketLootId'], int)): por_pick[int(r['PickpocketLootId'])].append(eid)
for tab, mapa, tipo in (('creature_loot_template', por_loot, 'drop'), ('skinning_loot_template', por_skin, 'esfolar'),
                        ('pickpocketing_loot_template', por_pick, 'carteira')):
    for lid, eids in mapa.items():
        for it, (ch, m) in chances(TAB[tab], lid).items():
            for eid in eids: add_npc(tipo, eid, it, ch, m)

# objetos: baús, veios de minério, ervas, cardumes (tipo 3 = baú, 25 = cardume)
got = {int(r['entry']): r for r in cm['gameobject_template']}
por_obj = defaultdict(list)
for eid, r in got.items():
    if r['type'] in ('3', '25') and int(num(r['data1'], int)): por_obj[int(r['data1'])].append(eid)
for lid, eids in por_obj.items():
    for it, (ch, m) in chances(TAB['gameobject_loot_template'], lid).items():
        for eid in eids:
            q = objq.get(str(eid)) or {}
            lin = {'id': eid, 'n': got[eid]['name'], 'z': zonas_de(q, '5', 'z4'), 'c': round(ch * 100, 3)}
            if m: lin['m'] = 1
            fontes[it]['objeto'].append(lin)

# itens que contêm outros (bolsas, caixas, baús que se abrem)
for cont in TAB['item_loot_template']:
    for it, (ch, m) in chances(TAB['item_loot_template'], cont).items():
        fontes[it]['contido'].append({'id': cont, 'c': round(ch * 100, 3)})

# pesca por zona
for area in TAB['fishing_loot_template']:
    for it, (ch, m) in chances(TAB['fishing_loot_template'], area).items():
        fontes[it]['pesca'].append({'id': area, 'n': zonas.get(area), 'z': [area], 'c': round(ch * 100, 3)})

# vendedores: CMaNGOS (com estoque limitado) + os do Forever que o Questie conhece
vt = defaultdict(list)
for r in cm['npc_vendor_template']: vt[int(r['entry'])].append(r)
vend = defaultdict(dict)
for r in cm['npc_vendor']: vend[int(r['item'])][int(r['entry'])] = int(num(r['maxcount'], int))
for eid, r in ct.items():
    t = int(num(r.get('VendorTemplateId'), int))
    for x in vt.get(t, []): vend[int(x['item'])].setdefault(eid, int(num(x['maxcount'], int)))
for iid, q in itq.items():
    for eid in q.get('14') or []: vend[int(iid)].setdefault(int(eid), 0)
for it, npcs in vend.items():
    for eid, maxc in npcs.items():
        add_npc('vendedor', eid, it, None, False, {'lim': maxc or None, 'f': faccao_npc(eid)})

# drops que só o Questie (Forever) conhece, sem chance
for iid, q in itq.items():
    it = int(iid)
    ja = {x['id'] for x in fontes[it]['drop']} if it in fontes else set()
    for eid in q.get('2') or []:
        if int(eid) not in ja: add_npc('drop', int(eid), it, None, False)
    jao = {x['id'] for x in fontes[it]['objeto']} if it in fontes else set()
    for eid in q.get('3') or []:
        o = objq.get(str(eid)) or {}
        if int(eid) not in jao and o.get('1'):
            fontes[it]['objeto'].append({'id': int(eid), 'n': o['1'], 'z': zonas_de(o, '5', 'z4'), 'c': None})
    for qid in q.get('6') or []:
        qq_ = qq.get(str(qid)) or {}
        if not qq_.get('1'): continue
        raca = int(qq_.get('6') or 0) & 0x3FF
        f = 'A' if raca and not raca & 178 else 'H' if raca and not raca & 77 else None
        z = qq_.get('17')
        fontes[it]['missao'].append({'id': int(qid), 'n': qq_['1'], 'lv': qq_.get('5'), 'z': [int(z)] if z and int(z) > 0 else None, 'f': f})

# ordena, corta e grava
saida = {}
for it, tipos in fontes.items():
    o = {}
    for tipo, lst in tipos.items():
        if not lst: continue
        lst.sort(key=lambda x: (-(x.get('c') or -1), x.get('n') or ''))
        # mesmo NPC/objeto repetido (várias tabelas): fica o de maior chance
        vistos, uniq = set(), []
        for x in lst:
            if x['id'] in vistos: continue
            vistos.add(x['id']); uniq.append(x)
        o[tipo] = {'t': len(uniq), 'l': uniq[:MAX]}
    if o: saida[it] = o
json.dump({'zonas': zonas, 'itens': saida}, gzip.open(sys.argv[1], 'wt'), separators=(',', ':'))
print(len(saida), 'itens com fontes')
for t in ('drop', 'esfolar', 'carteira', 'objeto', 'contido', 'pesca', 'vendedor', 'missao'):
    print(t, sum(1 for v in saida.values() if t in v))

#!/usr/bin/env node
// WoW Meter · coletor do mercado da casa de leilões (WoW Forever)
//
// De hora em hora (GitHub Actions) lê o retrato de todas as casas de leilões dos EUA na API oficial
// da Blizzard (Game Data API), resume por item e grava no Supabase. Sem dependências: Node 20+.
//
// O que sai daqui, por casa e item:
//   preço de mercado (média das 15% unidades mais baratas, parando num salto de 1,5x), mais barato,
//   unidades e leilões anunciados, os 15 níveis de preço mais baratos;
//   vendas estimadas: um leilão que sumiu entre dois retratos ainda com tempo sobrando foi comprado
//   (ou cancelado: é sempre um teto); o que sumiu com menos de 30 min (ou de 2 h, se os retratos
//   estão mais de 75 min distantes) expirou;
//   variação de 1 h, 24 h e 7 dias, preço de costume (mediana de 7 dias), mínimo e máximo de 7 dias.
// Casas principais (Normal: Horda, Aliança, Neutra) guardam também o histórico por hora (14 dias) e por dia (30 dias).
//
// O estado entre execuções (os leilões do retrato anterior, as vendas das últimas 24 h, os resumos
// dos últimos dias) fica em STATE_DIR, que o workflow guarda no cache do GitHub Actions.
//
// Variáveis de ambiente
//   BLIZZARD_CLIENT_ID, BLIZZARD_CLIENT_SECRET   cliente de https://develop.battle.net/access/clients
//   SUPABASE_URL, SUPABASE_SERVICE_KEY           projeto Supabase (chave secreta: só nos GitHub Secrets)
//   HOUSES        casas (padrão: as 12 dos EUA)        STATE_DIR  pasta do estado (padrão ./state)
//   DRY_RUN=1     não grava no Supabase, só mostra o resumo
//   INPUT_DIR     pasta com <casa>.json salvos, para testar sem chamar a Blizzard
//   ITEM_BUDGET   quantos itens novos buscar dados por execução (padrão 800)
//   REPARO_ITENS  quantos itens sem dados (que a Blizzard não conhece) tentar consertar por execução (padrão 300)
//   SO_REPARAR=1  só consertar itens sem dados (sem coletar o leilão)
//
// Regras da API da Blizzard seguidas aqui: nada guardado por mais de 30 dias; uso gratuito; crédito
// "Auction data from Blizzard Entertainment's Game Data API" onde os preços aparecerem.

import { readFile, writeFile, mkdir } from "node:fs/promises";
import { gzipSync, gunzipSync } from "node:zlib";
import { join } from "node:path";

const env = process.env;
const REGION = "us";
const RULESET_OF = { 110: 1, 113: 1, 116: 1, 111: 2, 114: 2, 117: 2, 119: 3, 120: 3, 121: 3, 123: 15, 124: 15, 125: 15 };
const MAIN = new Set([111, 114, 117]);
const HOUSES = (env.HOUSES || Object.keys(RULESET_OF).join(",")).split(",").map((s) => Number(s.trim())).filter((h) => RULESET_OF[h]);
const DRY = env.DRY_RUN === "1";
const STATE_DIR = env.STATE_DIR || "state";
const ITEM_BUDGET = Number(env.ITEM_BUDGET || 3000);
const REPARO_ITENS = Number(env.REPARO_ITENS ?? 300);
const KEEP_HOURLY_DAYS = 14, KEEP_DAILY_DAYS = 30, KEEP_INDEX_DAYS = 30;
const JUMP = 1.5, LEVELS = 15;
const HOUR = 3600e3, DAY = 86400e3;
const TL = { SHORT: 0, MEDIUM: 1, LONG: 2, VERY_LONG: 3 };

export const API = `https://${REGION}.api.blizzard.com`;
export const DYN = `dynamic-forever-${REGION}`, STATIC = `static-forever-${REGION}`;

const log = (...a) => console.log(new Date().toISOString().slice(11, 19), ...a);
const dayKey = (ms) => new Date(ms).toISOString().slice(0, 10);

// ---------------------------------------------------------------------------
// Blizzard
// ---------------------------------------------------------------------------

export async function token() {
  const id = env.BLIZZARD_CLIENT_ID, secret = env.BLIZZARD_CLIENT_SECRET;
  if (!id || !secret) throw new Error("Faltam BLIZZARD_CLIENT_ID e BLIZZARD_CLIENT_SECRET.");
  const r = await fetch("https://oauth.battle.net/token", {
    method: "POST",
    headers: { Authorization: "Basic " + Buffer.from(`${id}:${secret}`).toString("base64"),
      "Content-Type": "application/x-www-form-urlencoded" },
    body: "grant_type=client_credentials",
  });
  if (!r.ok) throw new Error(`Token da Blizzard recusado (${r.status}). Confira o ID e o segredo do cliente.`);
  return (await r.json()).access_token;
}

export async function blizzard(path, tok, { ns = DYN, since, locale = "en_US" } = {}) {
  const url = `${API}${path}?namespace=${ns}${locale ? `&locale=${locale}` : ""}`;
  const headers = { Authorization: `Bearer ${tok}` };
  if (since) headers["If-Modified-Since"] = since;
  let r;
  for (let tries = 0; ; tries++) {
    r = await fetch(url, { headers }).catch(() => null);
    const retry = !r || r.status === 429 || r.status >= 500;
    if (!retry || tries >= 4) break;
    await new Promise((ok) => setTimeout(ok, 1000 * 2 ** tries)); // limite da Blizzard: 100 pedidos por segundo
  }
  if (!r) return { error: "rede" };
  if (r.status === 304) return { notModified: true };
  if (!r.ok) return { error: r.status };
  return { data: await r.json(), lastModified: r.headers.get("last-modified") };
}

// ---------------------------------------------------------------------------
// Cálculos
// ---------------------------------------------------------------------------

export function marketPrice(levels, total) {
  const want = Math.max(1, Math.ceil(total * 0.15));
  let got = 0, sum = 0;
  for (let i = 0; i < levels.length; i++) {
    const [p, c] = levels[i];
    if (got > 0 && p > levels[i - 1][0] * JUMP) break;
    const take = Math.min(c, want - got);
    sum += p * take; got += take;
    if (got >= want) break;
  }
  return got ? Math.round(sum / got) : 0;
}

const median = (a) => {
  const v = a.filter((x) => x > 0).sort((x, y) => x - y);
  if (!v.length) return null;
  const m = Math.floor(v.length / 2);
  return v.length % 2 ? v[m] : Math.round((v[m - 1] + v[m]) / 2);
};

// Os anúncios de um retrato: por leilão (para as vendas) e por item (níveis de preço)
export function readSnapshot(listings) {
  const auctions = new Map();
  const byItem = new Map();
  for (const a of listings || []) {
    const item = typeof a.item === "object" ? a.item?.id : a.item;
    const qty = a.quantity || 1;
    const unit = a.unit_price || (a.buyout ? a.buyout / qty : 0); // só com lance: sem preço
    if (!item) continue;
    auctions.set(a.id, [item, qty, TL[a.time_left] ?? 2, unit ? Math.round(unit) : 0]);
    if (!unit) continue;
    let e = byItem.get(item);
    if (!e) { e = { levels: new Map(), auctions: 0 }; byItem.set(item, e); }
    const p = Math.round(unit);
    e.levels.set(p, (e.levels.get(p) || 0) + qty);
    e.auctions++;
  }
  const items = new Map();
  for (const [id, e] of byItem) {
    const levels = [...e.levels.entries()].sort((x, y) => x[0] - y[0]);
    const qty = levels.reduce((s, l) => s + l[1], 0);
    items.set(id, { mkt: marketPrice(levels, qty), min: levels[0][0], qty, auctions: e.auctions, levels: levels.slice(0, LEVELS) });
  }
  return { auctions, items };
}

// Vendas entre dois retratos: { sold: Map(item -> unidades), expired: Map, cancelled: unidades }
// Quem compra leva o mais barato. Então um leilão que sumiu custando mais que o menor preço de agora
// não foi comprado: foi cancelado (quase sempre para anunciar de novo mais barato) e não conta como venda.
// O mesmo vale para um leilão que sumiu e voltou idêntico (mesmo item, quantidade e preço) com outro número.
export function sales(prev, cur, gapMs, curItems) {
  const sold = new Map(), expired = new Map();
  let cancelled = 0;
  const add = (m, k, n) => m.set(k, (m.get(k) || 0) + n);
  // Leilões novos, por item, quantidade e preço: um leilão que sumiu e reapareceu igual (outro id) foi reanunciado
  const novos = new Map();
  for (const [id, [item, qty, , price]] of cur) if (!prev.has(id)) add(novos, `${item}:${qty}:${price}`, 1);
  for (const [id, [item, qty, tl, price]] of prev) {
    const now = cur.get(id);
    if (now) {
      if (now[1] < qty) add(sold, item, qty - now[1]); // parte de um lote de mercadorias comprada
    } else if (price === undefined) {
      continue; // estado antigo, sem preço: não dá para separar venda de cancelamento
    } else if (tl === 0 || (tl === 1 && gapMs > 75 * 60e3)) {
      add(expired, item, qty);
    } else {
      const min = curItems?.get(item)?.min;
      const chave = `${item}:${qty}:${price}`;
      if (price && min && price > min) cancelled += qty;
      else if (novos.get(chave) > 0) { novos.set(chave, novos.get(chave) - 1); cancelled += qty; }
      else add(sold, item, qty);
    }
  }
  return { sold, expired, cancelled };
}

// Passo do índice: média geométrica ponderada das 25 mercadorias com mais ouro anunciado
export function indexStep(now, before) {
  const c = [];
  for (const [id, r] of now) {
    const p = before[id];
    if (p && r.qty >= 20 && p[1] >= 20 && p[0] > 0 && r.mkt > 0) c.push({ w: r.mkt * r.qty, ratio: r.mkt / p[0] });
  }
  if (c.length < 5) return 1;
  c.sort((a, b) => b.w - a.w);
  const top = c.slice(0, 25);
  const total = top.reduce((s, x) => s + x.w, 0);
  let sw = 0, sl = 0;
  for (const x of top) {
    const w = Math.min(x.w, total * 0.1);
    sw += w; sl += w * Math.log(Math.max(0.8, Math.min(1.25, x.ratio)));
  }
  return Math.exp(sl / sw);
}

// ---------------------------------------------------------------------------
// Estado entre execuções
// ---------------------------------------------------------------------------

async function loadState(house) {
  try {
    const raw = gunzipSync(await readFile(join(STATE_DIR, `house-${house}.json.gz`)));
    const s = JSON.parse(raw);
    s.auctions = new Map(s.auctions);
    if (!(s.v >= 2)) {
      // versão 1 contava cancelamentos como vendas: zera as vendas guardadas
      s.hours = [];
      for (const d of Object.values(s.days || {})) for (const e of Object.values(d)) e[3] = 0;
      for (const e of Object.values(s.today?.items || {})) e.sold = Array(24).fill(null);
      s.v = 2;
    }
    return s;
  } catch {
    return { v: 2, t: 0, lm: null, auctions: new Map(), lastMin: {}, lastMQ: {}, hours: [], days: {}, today: null, index: 100 };
  }
}

async function saveState(house, s) {
  await mkdir(STATE_DIR, { recursive: true });
  const out = { ...s, auctions: [...s.auctions] };
  await writeFile(join(STATE_DIR, `house-${house}.json.gz`), gzipSync(JSON.stringify(out)));
}

// ---------------------------------------------------------------------------
// Supabase (REST)
// ---------------------------------------------------------------------------

export function sb(path, { method = "GET", body, prefer, range } = {}) {
  const url = `${env.SUPABASE_URL.replace(/\/$/, "")}/rest/v1/${path}`;
  const key = env.SUPABASE_SERVICE_KEY;
  const headers = { apikey: key, "Content-Type": "application/json" };
  if (key.startsWith("eyJ")) headers.Authorization = `Bearer ${key}`;
  if (prefer) headers.Prefer = prefer;
  if (range) headers.Range = range;
  return fetch(url, { method, headers, body: body ? JSON.stringify(body) : undefined }).then(async (r) => {
    if (!r.ok) throw new Error(`Supabase ${method} ${path.split("?")[0]}: ${r.status} ${(await r.text()).slice(0, 300)}`);
    return r.status === 204 ? null : r.json().catch(() => null);
  });
}

export async function upsert(table, rows, conflict, size = 1000) {
  for (let i = 0; i < rows.length; i += size) {
    await sb(`${table}?on_conflict=${conflict}`, { method: "POST", body: rows.slice(i, i + size),
      prefer: "resolution=merge-duplicates,return=minimal" });
  }
}

export async function selectAll(path) {
  const out = [];
  for (let from = 0; ; from += 1000) {
    const page = await sb(path, { range: `${from}-${from + 999}` });
    out.push(...(page || []));
    if (!page || page.length < 1000) break;
  }
  return out;
}

// ---------------------------------------------------------------------------
// Uma casa de leilões
// ---------------------------------------------------------------------------

const MESMO = Symbol("mesmo retrato");

async function collect(house, tok) {
  const s = await loadState(house);
  let data, lastModified;
  if (env.INPUT_DIR) {
    data = JSON.parse(await readFile(join(env.INPUT_DIR, `${house}.json`), "utf8"));
    lastModified = data._lastModified || new Date().toUTCString();
  } else {
    const path = `/data/wow/ruleset/${RULESET_OF[house]}/auctions/${house}`;
    const res = await blizzard(path, tok, { since: s.lm });
    if (res.notModified) { log(`casa ${house}: sem retrato novo desde ${s.lm}`); return MESMO; }
    if (res.error) throw new Error(`HTTP ${res.error}`);
    data = res.data; lastModified = res.lastModified;
    if (!Array.isArray(data.commodities)) {
      const c = await blizzard(path + "/commodities", tok);
      data.commodities = c.data?.auctions || [];
    }
  }
  const t = lastModified ? Date.parse(lastModified) : Date.now();
  if (t <= s.t) { log(`casa ${house}: retrato repetido`); return MESMO; }
  const snap = readSnapshot([...(data.auctions || []), ...(data.commodities || [])]);
  if (snap.items.size < 30) { log(`casa ${house}: retrato pequeno demais (${snap.items.size} itens), ignorado`); return null; }

  // vendas desde o retrato anterior (só com retratos de 20 min a 3 h de distância)
  const gap = t - s.t;
  const measured = s.auctions.size > 0 && gap >= 20 * 60e3 && gap <= 3 * HOUR;
  const { sold, expired, cancelled } = measured ? sales(s.auctions, snap.auctions, gap, snap.items) : { sold: new Map(), expired: new Map(), cancelled: 0 };
  s.hours = (s.hours || []).filter((h) => h.t > t - 24 * HOUR + 5 * 60e3);
  if (measured) s.hours.push({ t, sold: Object.fromEntries(sold), expired: Object.fromEntries(expired) });
  const sold24 = new Map(), exp24 = new Map();
  for (const h of s.hours) {
    for (const [k, n] of Object.entries(h.sold)) sold24.set(+k, (sold24.get(+k) || 0) + n);
    for (const [k, n] of Object.entries(h.expired)) exp24.set(+k, (exp24.get(+k) || 0) + n);
  }

  // resumo por dia (8 dias): [mínimo, soma do mercado, n, vendidos, máx. anunciado, maior mínimo]
  const today = dayKey(t);
  s.days = s.days || {};
  const D = (s.days[today] = s.days[today] || {});
  for (const [id, r] of snap.items) {
    const e = D[id] || (D[id] = [r.min, 0, 0, 0, 0, r.min]);
    e[0] = Math.min(e[0], r.min); e[1] += r.mkt; e[2]++; e[3] += sold.get(id) || 0; e[4] = Math.max(e[4], r.qty); e[5] = Math.max(e[5], r.min);
  }
  for (const k of Object.keys(s.days)) if (k < dayKey(t - 7 * DAY)) delete s.days[k];
  const dayList = Object.keys(s.days).sort();
  const yesterday = dayKey(t - DAY), weekAgo = dayKey(t - 7 * DAY);

  const iso = new Date(t).toISOString();
  const rows = [];
  let traded1h = 0, sold1h = 0, units = 0;
  for (const [id, r] of snap.items) {
    const days = dayList.map((d) => s.days[d][id]).filter(Boolean);
    const avg = (e) => (e && e[2] ? Math.round(e[1] / e[2]) : null);
    const y = avg(s.days[yesterday]?.[id]), w = avg(s.days[weekAgo]?.[id]);
    const prevMin = s.lastMin[id];
    const s1 = sold.get(id) || 0, s24 = sold24.get(id) || 0;
    units += r.qty;
    rows.push({
      house_id: house, item_id: id, mkt: r.mkt, min_price: r.min, qty: r.qty, auctions: r.auctions, t: iso,
      sold_1h: measured ? s1 : null, sold_24h: s24, expired_24h: exp24.get(id) || 0,
      chg_1h: prevMin ? r.min / prevMin - 1 : null, chg_24h: y ? r.mkt / y - 1 : null, chg_7d: w ? r.mkt / w - 1 : null,
      usual: median(days.map(avg)), low_7d: Math.min(...days.map((e) => e[0])), high_7d: Math.max(...days.map((e) => e[5])),
      spark: dayList.map((d) => avg(s.days[d][id]) || 0), levels: r.levels, gold_24h: s24 * r.mkt,
    });
  }

  // ouro e unidades vendidos na hora, incluindo itens que esgotaram (pelo último preço conhecido)
  for (const [id, n] of sold) {
    const price = snap.items.get(id)?.mkt || s.lastMQ?.[id]?.[0] || 0;
    traded1h += n * price; sold1h += n;
  }

  // histórico por hora de hoje (casas principais)
  const hourly = [], daily = [];
  if (MAIN.has(house)) {
    if (!s.today || s.today.day !== today) s.today = { day: today, items: {} };
    const h = new Date(t).getUTCHours();
    for (const [id, r] of snap.items) {
      const e = s.today.items[id] || (s.today.items[id] = { mkt: Array(24).fill(null), min: Array(24).fill(null), qty: Array(24).fill(null), sold: Array(24).fill(null) });
      e.mkt[h] = r.mkt; e.min[h] = r.min; e.qty[h] = r.qty; e.sold[h] = measured ? sold.get(id) || 0 : null;
      hourly.push({ house_id: house, item_id: id, day: today, mkt: e.mkt, min_price: e.min, qty: e.qty, sold: e.sold });
      const d = D[id];
      daily.push({ house_id: house, item_id: id, day: today, low: d[0], mkt: Math.round(d[1] / d[2]), sold: d[3], qty_max: d[4] });
    }
  }

  // índice do mercado
  const step = indexStep(snap.items, s.lastMQ || {});
  s.index = (s.index || 100) * step;

  // o próximo retrato compara com este
  s.t = t; s.lm = lastModified; s.auctions = snap.auctions;
  s.lastMin = Object.fromEntries([...snap.items].map(([id, r]) => [id, r.min]));
  s.lastMQ = Object.fromEntries([...snap.items].map(([id, r]) => [id, [r.mkt, r.qty]]));

  log(`casa ${house}: ${snap.auctions.size} leilões, ${snap.items.size} itens, ${measured ? `${sold1h} vendidos e ${cancelled} cancelados na hora` : "vendas ainda não medidas"}, índice ${s.index.toFixed(1)}`);
  if (!DRY) {
    await upsert("ah_latest", rows, "house_id,item_id", 500);
    await sb(`ah_latest?house_id=eq.${house}&t=lt.${encodeURIComponent(iso)}`, { method: "DELETE", prefer: "return=minimal" });
    if (hourly.length) await upsert("ah_hourly", hourly, "house_id,item_id,day", 500);
    if (daily.length) await upsert("ah_daily", daily, "house_id,item_id,day");
    const slot = new Date(Math.floor(t / HOUR) * HOUR).toISOString();
    await upsert("ah_index", [{ house_id: house, slot, level: s.index }], "house_id,slot");
    await sb(`ah_houses?house_id=eq.${house}`, { method: "PATCH", prefer: "return=minimal",
      body: { last_modified: lastModified, snapshot_at: iso, items: snap.items.size, auctions: snap.auctions.size, units,
        traded_1h: measured ? traded1h : null, sold_1h: measured ? sold1h : null, updated_at: new Date().toISOString() } });
  }
  // (num teste, o estado só é gravado se pedido: senão a próxima coleta de verdade acharia que já viu este retrato)
  if (!DRY || env.SAVE_STATE === "1") await saveState(house, s);
  return [...snap.items.keys()];
}

// ---------------------------------------------------------------------------
// Dados dos itens: nome (inglês e português), classe, qualidade, nível, vendedor, ícone
// ---------------------------------------------------------------------------

const loc = (v, k) => (v && typeof v === "object" ? v[k] || v.en_US || null : v || null);

// Reserva: o Wowhead do Forever (dataEnv 16) já tem muitos itens novos que a API da Blizzard ainda não publica.
// A dica do item traz nome, qualidade, ícone, classe e subclasse ("scstart4:2"), nível, nível exigido e preço de venda.
const CLASSES_PT = { 0: "Consumível", 1: "Recipiente", 2: "Arma", 3: "Gema", 4: "Armadura", 5: "Reagente", 6: "Projétil",
  7: "Mercadorias", 8: "Aprimoramento", 9: "Receita", 11: "Aljava", 12: "Missão", 13: "Chave", 15: "Diversos", 16: "Glifo", 19: "Profissão" };
const QUALIDADES = ["POOR", "COMMON", "UNCOMMON", "RARE", "EPIC", "LEGENDARY", "ARTIFACT", "HEIRLOOM"];

async function dicaWowhead(id, locale, dataEnv = 16) {
  for (let tentativa = 0; tentativa < 3; tentativa++) {
    try {
      const r = await fetch(`https://nether.wowhead.com/tooltip/item/${id}?dataEnv=${dataEnv}&locale=${locale}`,
        { headers: { "user-agent": "wowmeter.com.br (coletor do mercado)" } });
      if (r.status === 404) return null;
      if (r.status === 429 || r.status >= 500) { await new Promise((ok) => setTimeout(ok, 1500 * (tentativa + 1))); continue; }
      if (!r.ok) return null;
      const j = await r.json();
      return j && j.name ? j : null;
    } catch { await new Promise((ok) => setTimeout(ok, 1000)); }
  }
  return null;
}

export function lerDicaWowhead(id, en, pt) {
  const html = String(en.tooltip || "");
  const n = (re) => { const m = html.match(re); return m ? Number(m[1]) : null; };
  const sc = html.match(/scstart(\d+):(\d+)/);
  // receitas não trazem "scstart" na dica: o nome diz ("Recipe:", "Pattern:", "Plans:"...)
  const ehReceita = /^(Recipe|Pattern|Plans|Schematic|Formula|Manual|Design|Technique):/.test(String(en.name));
  const classe = sc ? Number(sc[1]) : ehReceita ? 9 : 15;
  const venda = html.match(/whtt-sellprice[\s\S]*?<\/div>/);
  let sell = null;
  if (venda) {
    const v = (k) => Number((venda[0].match(new RegExp(`money${k}">(\\d+)`)) || [])[1] || 0);
    sell = v("gold") * 10000 + v("silver") * 100 + v("copper");
  }
  // sem tradução o Wowhead devolve o nome em inglês entre colchetes
  const ptNome = pt && pt.name && pt.name !== en.name && !/^\[.*\]$/.test(pt.name) ? String(pt.name) : null;
  return {
    item_id: id, name_en: String(en.name), name_pt: ptNome, quality: QUALIDADES[Number(en.quality)] || null,
    class_id: classe, subclass_id: sc ? Number(sc[2]) : null, class_name: CLASSES_PT[classe] || null,
    item_level: n(/Item Level (?:<!--ilvl-->)?(\d+)/), req_level: n(/Requires Level (?:<!--rlvl-->)?(\d+)/),
    sell_price: sell, purchase_price: null, stack: n(/Max Stack: ?(\d+)/),
    icon: /^[a-z0-9_]+$/i.test(en.icon || "") ? String(en.icon).toLowerCase() : null,
    fonte: "wowhead", updated_at: new Date().toISOString(),
  };
}

// Primeiro o Wowhead do Forever (16); senão as versões Classic do Wowhead (14 e 4), que têm itens que as
// receitas do Forever citam mas o Forever ainda não publica (o mesmo item, com o mesmo ícone)
export async function itemWowhead(id) {
  for (const dataEnv of [16, 14, 4]) {
    const en = await dicaWowhead(id, 0, dataEnv);
    if (!en) continue;
    const pt = await dicaWowhead(id, 8, dataEnv);
    return lerDicaWowhead(id, en, pt);
  }
  return null;
}

async function itemInfo(id, tok) {
  const it = await blizzard(`/data/wow/item/${id}`, tok, { ns: STATIC, locale: null });
  // item que a API não conhece: vem do Wowhead; se nem ele conhece, fica marcado (classe -1) para não ser
  // buscado de novo a cada hora (os dois são tentados de novo uma vez por semana, em repararItens)
  if (it.error === 404) return (await itemWowhead(id)) || { item_id: id, name_en: null, name_pt: null, quality: null, class_id: -1,
    subclass_id: null, class_name: null, item_level: null, req_level: null, sell_price: null, purchase_price: null, stack: null,
    icon: null, fonte: "nenhuma", updated_at: new Date().toISOString() };
  if (!it.data) return null;
  const j = it.data;
  let icon = null;
  const m = await blizzard(`/data/wow/media/item/${id}`, tok, { ns: STATIC, locale: null });
  const url = m.data?.assets?.find((a) => a.key === "icon")?.value;
  if (url) icon = url; // endereço completo do ícone (no Forever o arquivo tem número, não nome)
  return {
    item_id: id, name_en: loc(j.name, "en_US"), name_pt: loc(j.name, "pt_BR"), quality: j.quality?.type || null,
    class_id: j.item_class?.id ?? null, subclass_id: j.item_subclass?.id ?? null, class_name: loc(j.item_class?.name, "pt_BR"),
    item_level: j.level ?? null, req_level: j.required_level ?? null, sell_price: j.sell_price ?? null,
    purchase_price: j.purchase_price ?? 0, stack: j.max_count ?? null, icon, fonte: "blizzard", updated_at: new Date().toISOString(),
  };
}

// Itens sem dados: os que a API da Blizzard não conhecia antes da reserva do Wowhead existir (classe -1, sem fonte),
// primeiro os das receitas; depois, uma vez por semana, os que vieram do Wowhead ou de ninguém voltam à Blizzard,
// que costuma publicar o conteúdo novo do Forever algum tempo depois.
async function repararItens(tok, limite = REPARO_ITENS) {
  if (!limite || !tok) return;
  const semana = new Date(Date.now() - 7 * DAY).toISOString();
  const novos = (await selectAll(`items?select=item_id&class_id=eq.-1&or=(fonte.is.null${env.TENTAR_NENHUMA === "1" ? ",fonte.eq.nenhuma" : ""})`)).map((r) => r.item_id);
  const daReceita = new Set();
  for (const r of await selectAll("recipes?select=crafted_item_id,recipe_item,reagents")) {
    if (r.crafted_item_id) daReceita.add(r.crafted_item_id);
    if (r.recipe_item) daReceita.add(r.recipe_item);
    for (const g of r.reagents || []) if (g && g.id) daReceita.add(g.id);
  }
  // itens das receitas que nem estão na tabela (o coletor de receitas não grava o que a Blizzard não conhece)
  const naTabela = new Set((await selectAll("items?select=item_id")).map((r) => r.item_id));
  for (const id of daReceita) if (!naTabela.has(id)) novos.push(id);
  novos.sort((a, b) => (naTabela.has(a) - naTabela.has(b)) || (daReceita.has(b) - daReceita.has(a)) || b - a);
  let fila = novos.slice(0, limite);
  if (fila.length < limite) {
    const velhos = await selectAll(`items?select=item_id&fonte=in.(wowhead,nenhuma)&updated_at=lt.${encodeURIComponent(semana)}&order=updated_at.asc`);
    fila = fila.concat(velhos.slice(0, limite - fila.length).map((r) => r.item_id));
  }
  if (!fila.length) { log("itens sem dados: nada para consertar"); return; }
  const rows = [];
  let wh = 0, bl = 0, nada = 0;
  for (let i = 0; i < fila.length; i += 5) {
    const got = await Promise.all(fila.slice(i, i + 5).map((id) => itemInfo(id, tok).catch(() => null)));
    for (const r of got) {
      if (!r) continue;
      if (r.fonte === "wowhead") wh++; else if (r.fonte === "blizzard") bl++; else nada++;
      rows.push(r);
    }
    if (!DRY && rows.length >= 200) await upsert("items", rows.splice(0), "item_id");
  }
  if (DRY) log("exemplos:", JSON.stringify(rows.slice(0, 3)));
  else if (rows.length) await upsert("items", rows, "item_id");
  log(`itens sem dados: ${fila.length} tentados (${novos.length} sem dados ou fora da tabela) · ${bl} na Blizzard, ${wh} no Wowhead, ${nada} em nenhum`);
}

async function fetchItems(ids, tok) {
  const known = new Set((await selectAll("items?select=item_id&class_id=not.is.null")).map((r) => r.item_id));
  const missing = [...ids].filter((id) => !known.has(id)).slice(0, ITEM_BUDGET);
  const rows = [];
  for (let i = 0; i < missing.length; i += 10) {
    const got = await Promise.all(missing.slice(i, i + 10).map((id) => itemInfo(id, tok).catch(() => null)));
    rows.push(...got.filter(Boolean));
    if (rows.length >= 500) { await upsert("items", rows.splice(0), "item_id"); }
  }
  if (rows.length) await upsert("items", rows, "item_id");
  log(`itens: ${missing.length} buscados, ${known.size} já conhecidos, ${Math.max(0, [...ids].length - known.size - missing.length)} ficam para a próxima`);
}

// A Blizzard publica o retrato novo de cada casa por volta dos :29 de cada hora, às vezes alguns minutos depois.
// Com AGUARDAR_MIN (minutos), a coleta tenta de novo a cada 2 min as casas que ainda estão com o retrato
// da hora anterior, até esse limite; assim o site mostra o retrato da hora assim que ele sai.
const AGUARDAR_MIN = Number(env.AGUARDAR_MIN || 0);

async function main() {
  if (!DRY && (!env.SUPABASE_URL || !env.SUPABASE_SERVICE_KEY)) throw new Error("Faltam SUPABASE_URL e SUPABASE_SERVICE_KEY (ou use DRY_RUN=1).");
  let tok = env.INPUT_DIR ? null : await token();
  if (env.SO_REPARAR === "1") { await repararItens(tok); return; }
  const ids = new Set();
  const limite = Date.now() + AGUARDAR_MIN * 60e3;
  let pendentes = [...HOUSES];
  for (;;) {
    const ainda = [];
    for (const h of pendentes) {
      try {
        const r = await collect(h, tok);
        if (r === MESMO) { ainda.push(h); continue; }
        for (const id of r || []) ids.add(id);
      } catch (e) {
        log(`casa ${h}: ERRO ${e.message}`);
        process.exitCode = 1;
      }
    }
    pendentes = ainda;
    if (!pendentes.length || Date.now() + 120e3 > limite) break;
    log(`esperando o retrato novo de ${pendentes.length} casa(s): ${pendentes.join(", ")}`);
    await new Promise((ok) => setTimeout(ok, 120e3));
    if (tok) tok = await token().catch(() => tok);
  }
  if (pendentes.length) log(`sem retrato novo nesta hora: ${pendentes.join(", ")}`);
  if (!DRY) {
    const now = Date.now();
    await sb(`ah_hourly?day=lt.${dayKey(now - KEEP_HOURLY_DAYS * DAY)}`, { method: "DELETE", prefer: "return=minimal" });
    await sb(`ah_daily?day=lt.${dayKey(now - KEEP_DAILY_DAYS * DAY)}`, { method: "DELETE", prefer: "return=minimal" });
    await sb(`ah_index?slot=lt.${encodeURIComponent(new Date(now - KEEP_INDEX_DAYS * DAY).toISOString())}`, { method: "DELETE", prefer: "return=minimal" });
    if (tok && ids.size) await fetchItems(ids, tok).catch((e) => log(`itens: ${e.message}`));
    await repararItens(tok).catch((e) => log(`itens sem dados: ${e.message}`));
  }
}

if (process.argv[1]?.endsWith("coletar.mjs")) {
  main().catch((e) => { console.error(e.message); process.exit(1); });
}

#!/usr/bin/env node
// WoW Meter · coletor do mercado da casa de leilões (WoW Forever)
//
// Uma vez por hora (GitHub Actions), pega o retrato de cada casa de leilões na API oficial da
// Blizzard (Game Data API), resume por item (preço de mercado, mais barato, quantidade) e grava
// no Supabase. Sem dependências: Node 20+ (fetch nativo).
//
// Variáveis de ambiente
//   BLIZZARD_CLIENT_ID, BLIZZARD_CLIENT_SECRET   cliente gratuito de https://develop.battle.net/access/clients
//   SUPABASE_URL, SUPABASE_SERVICE_KEY           projeto Supabase (chave service_role: só no GitHub Secrets!)
//   REGION        us (padrão)            RULESET  2 = Normal (padrão)
//   HOUSES        114,117 (padrão: Horda e Neutra do Normal US)
//   DRY_RUN=1     não grava nada, só mostra o resumo (precisa só das chaves da Blizzard)
//   INPUT_JSON    caminho de um JSON de leilões salvo, para testar sem chamar a Blizzard
//   FETCH_NAMES=1 tenta buscar nomes de itens novos (até 600 por execução)
//
// Regras da API da Blizzard seguidas aqui: nada guardado por mais de 30 dias; uso gratuito; crédito
// "Auction data from Blizzard Entertainment's Game Data API" onde os preços aparecerem.

import { readFile } from "node:fs/promises";

const env = process.env;
const REGION = env.REGION || "us";
const RULESET = Number(env.RULESET || 2);
const HOUSES = (env.HOUSES || "114,117").split(",").map((s) => Number(s.trim())).filter(Boolean);
const DRY = env.DRY_RUN === "1";
const KEEP_DAYS = 30;
const SLOT_MS = 6 * 3600 * 1000;
const JUMP = 1.5;

const API = `https://${REGION}.api.blizzard.com`;
const NAMESPACE = `dynamic-forever-${REGION}`;

function log(...a) { console.log(new Date().toISOString().slice(11, 19), ...a); }

// ---------------------------------------------------------------------------
// Blizzard
// ---------------------------------------------------------------------------

async function token() {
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

async function blizzard(path, tok, since) {
  const url = `${API}${path}?namespace=${NAMESPACE}&locale=en_US`;
  const headers = { Authorization: `Bearer ${tok}` };
  if (since) headers["If-Modified-Since"] = since;
  const r = await fetch(url, { headers });
  if (r.status === 304) return { notModified: true };
  if (!r.ok) throw new Error(`${path}: HTTP ${r.status}`);
  return { data: await r.json(), lastModified: r.headers.get("last-modified") };
}

// ---------------------------------------------------------------------------
// Resumo por item
// ---------------------------------------------------------------------------

// Preço de mercado: média das 15% unidades mais baratas, parando num salto de 1,5x
// (uma parede de anúncios caros não puxa o preço). levels: [[preço, qtd], ...] ordenado.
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

export function summarize(listings) {
  const byItem = new Map();
  let auctions = 0;
  for (const a of listings || []) {
    const id = typeof a.item === "object" ? a.item?.id : a.item;
    const qty = a.quantity || 1;
    const unit = a.unit_price || (a.buyout ? a.buyout / qty : 0); // leilão só com lance não tem preço
    if (!id || !unit) continue;
    auctions++;
    let e = byItem.get(id);
    if (!e) { e = new Map(); byItem.set(id, e); }
    const p = Math.round(unit);
    e.set(p, (e.get(p) || 0) + qty);
  }
  const out = [];
  for (const [id, levelsMap] of byItem) {
    const levels = [...levelsMap.entries()].sort((a, b) => a[0] - b[0]);
    const qty = levels.reduce((s, l) => s + l[1], 0);
    out.push({ item_id: id, mkt: marketPrice(levels, qty), min_price: levels[0][0], qty });
  }
  return { items: out, auctions };
}

// Passo do índice: média geométrica ponderada (ouro anunciado, no máximo 10% cada) das 25 mercadorias
// com mais ouro anunciado, com 20+ anunciadas agora e antes; cada variação entre -20% e +25%.
export function indexStep(now, before) {
  const prev = new Map(before.map((r) => [r.item_id, r]));
  const c = [];
  for (const r of now) {
    const p = prev.get(r.item_id);
    if (p && r.qty >= 20 && p.qty >= 20 && p.mkt > 0 && r.mkt > 0) c.push({ w: r.mkt * r.qty, ratio: r.mkt / p.mkt });
  }
  if (c.length < 5) return null;
  c.sort((a, b) => b.w - a.w);
  const top = c.slice(0, 25);
  const total = top.reduce((s, x) => s + x.w, 0);
  let sw = 0, sl = 0;
  for (const x of top) {
    const w = Math.min(x.w, total * 0.1);
    const r = Math.max(0.8, Math.min(1.25, x.ratio));
    sw += w; sl += w * Math.log(r);
  }
  return Math.exp(sl / sw);
}

// ---------------------------------------------------------------------------
// Supabase (REST)
// ---------------------------------------------------------------------------

function sb(path, { method = "GET", body, prefer, range } = {}) {
  const url = `${env.SUPABASE_URL.replace(/\/$/, "")}/rest/v1/${path}`;
  // chave nova (sb_secret_...) vai só no apikey; a antiga (service_role, um JWT "eyJ...") também no Authorization
  const key = env.SUPABASE_SERVICE_KEY;
  const headers = { apikey: key, "Content-Type": "application/json" };
  if (key.startsWith("eyJ")) headers.Authorization = `Bearer ${key}`;
  if (prefer) headers.Prefer = prefer;
  if (range) headers.Range = range;
  return fetch(url, { method, headers, body: body ? JSON.stringify(body) : undefined }).then(async (r) => {
    if (!r.ok) throw new Error(`Supabase ${method} ${path.split("?")[0]}: ${r.status} ${await r.text()}`);
    return r.status === 204 ? null : r.json().catch(() => null);
  });
}

async function upsert(table, rows, conflict) {
  for (let i = 0; i < rows.length; i += 1000) {
    await sb(`${table}?on_conflict=${conflict}`, { method: "POST", body: rows.slice(i, i + 1000),
      prefer: "resolution=merge-duplicates,return=minimal" });
  }
}

// ---------------------------------------------------------------------------
// Uma casa de leilões
// ---------------------------------------------------------------------------

async function collect(house, tok) {
  let since = null;
  if (!DRY) {
    const rows = await sb(`ah_houses?house_id=eq.${house}&select=last_modified`);
    since = rows?.[0]?.last_modified || null;
  }
  let data, lastModified;
  if (env.INPUT_JSON) {
    data = JSON.parse(await readFile(env.INPUT_JSON, "utf8"));
  } else {
    const path = `/data/wow/ruleset/${RULESET}/auctions/${house}`;
    const res = await blizzard(path, tok, since);
    if (res.notModified) { log(`casa ${house}: sem mudança desde ${since}`); return; }
    data = res.data; lastModified = res.lastModified;
    // mercadorias podem vir à parte
    if (!Array.isArray(data.commodities)) {
      try { data.commodities = (await blizzard(path + "/commodities", tok)).data?.auctions || []; } catch { data.commodities = []; }
    }
  }
  const listings = [...(data.auctions || []), ...(data.commodities || [])];
  const { items, auctions } = summarize(listings);
  const t = lastModified ? new Date(lastModified) : new Date();
  log(`casa ${house}: ${auctions} anúncios, ${items.length} itens (retrato de ${t.toISOString()})`);
  if (items.length < 50) { log(`casa ${house}: retrato pequeno demais, ignorado`); return; }
  if (DRY) {
    const top = [...items].sort((a, b) => b.mkt * b.qty - a.mkt * a.qty).slice(0, 10);
    for (const r of top) log(`  item ${r.item_id}: mercado ${r.mkt}c, mais barato ${r.min_price}c, ${r.qty} anunciados`);
    return;
  }

  const iso = t.toISOString();
  const slot = new Date(Math.floor(t.getTime() / SLOT_MS) * SLOT_MS).toISOString();
  const prevSlot = new Date(Math.floor(t.getTime() / SLOT_MS) * SLOT_MS - SLOT_MS).toISOString();

  await upsert("ah_latest", items.map((r) => ({ house_id: house, ...r, t: iso })), "house_id,item_id");
  await sb(`ah_latest?house_id=eq.${house}&t=lt.${encodeURIComponent(iso)}`, { method: "DELETE", prefer: "return=minimal" });
  await upsert("ah_prices_6h", items.map((r) => ({ house_id: house, item_id: r.item_id, slot, mkt: r.mkt, min_price: r.min_price, qty: r.qty })),
    "house_id,item_id,slot");

  // índice: esta janela contra a anterior
  const cand = [...items].sort((a, b) => b.mkt * b.qty - a.mkt * a.qty).slice(0, 80);
  const before = await sb(`ah_prices_6h?house_id=eq.${house}&slot=eq.${encodeURIComponent(prevSlot)}&item_id=in.(${cand.map((r) => r.item_id).join(",")})&select=item_id,mkt,qty`);
  const prevIdx = await sb(`ah_index?house_id=eq.${house}&slot=eq.${encodeURIComponent(prevSlot)}&select=level`);
  const step = before?.length ? indexStep(cand, before) : null;
  const level = prevIdx?.[0]?.level && step ? prevIdx[0].level * step : (prevIdx?.[0]?.level || 100);
  await upsert("ah_index", [{ house_id: house, slot, level }], "house_id,slot");

  // nada com mais de 30 dias (regra da Blizzard)
  const cutoff = new Date(Date.now() - KEEP_DAYS * 86400 * 1000).toISOString();
  await sb(`ah_prices_6h?slot=lt.${encodeURIComponent(cutoff)}`, { method: "DELETE", prefer: "return=minimal" });
  await sb(`ah_index?slot=lt.${encodeURIComponent(cutoff)}`, { method: "DELETE", prefer: "return=minimal" });

  await sb(`ah_houses?house_id=eq.${house}`, { method: "PATCH", prefer: "return=minimal",
    body: { last_modified: lastModified || null, snapshot_at: iso, items: items.length, auctions, updated_at: new Date().toISOString() } });
  log(`casa ${house}: gravado. Índice ${level.toFixed(1)}`);
  return items;
}

// Nomes de itens novos (opcional). O namespace estático do Forever ainda não é documentado:
// tenta e, se falhar, deixa os nomes vazios (o site cai para o Wowhead).
async function fetchNames(ids, tok) {
  const known = await sb(`items?select=item_id&item_id=in.(${ids.slice(0, 2000).join(",")})`);
  const have = new Set((known || []).map((r) => r.item_id));
  const missing = ids.filter((id) => !have.has(id)).slice(0, 600);
  const rows = [];
  for (const id of missing) {
    for (const ns of [`static-forever-${REGION}`, `static-classic1x-${REGION}`]) {
      try {
        const r = await fetch(`${API}/data/wow/item/${id}?namespace=${ns}`, { headers: { Authorization: `Bearer ${tok}` } });
        if (!r.ok) continue;
        const j = await r.json();
        rows.push({ item_id: id, name_en: j.name?.en_US || j.name || null, name_pt: j.name?.pt_BR || null, quality: j.quality?.type || null });
        break;
      } catch { /* tenta o próximo */ }
    }
  }
  if (rows.length) await upsert("items", rows, "item_id");
  log(`nomes: ${rows.length} novos de ${missing.length} tentados`);
}

async function main() {
  if (!DRY && (!env.SUPABASE_URL || !env.SUPABASE_SERVICE_KEY)) throw new Error("Faltam SUPABASE_URL e SUPABASE_SERVICE_KEY (ou use DRY_RUN=1).");
  const tok = env.INPUT_JSON ? null : await token();
  const ids = new Set();
  for (const h of HOUSES) {
    try {
      const items = await collect(h, tok);
      for (const r of items || []) ids.add(r.item_id);
    } catch (e) {
      log(`casa ${h}: ERRO ${e.message}`);
      process.exitCode = 1;
    }
  }
  if (env.FETCH_NAMES === "1" && !DRY && tok && ids.size) {
    try { await fetchNames([...ids], tok); } catch (e) { log(`nomes: ${e.message}`); }
  }
}

if (import.meta.url === `file://${process.argv[1]}` || process.argv[1]?.endsWith("coletar.mjs")) {
  main().catch((e) => { console.error(e.message); process.exit(1); });
}

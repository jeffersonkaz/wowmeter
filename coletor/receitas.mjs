#!/usr/bin/env node
// WoW Meter · receitas das profissões (WoW Forever), para calcular o lucro de fabricar cada item.
// Lê da Game Data API: profissões → níveis → receitas → reagentes e item feito. Grava na tabela recipes
// e completa os dados dos reagentes (nome, ícone, preço no vendedor) na tabela items.
// Roda uma vez por semana (as receitas quase não mudam). Mesmas variáveis de ambiente do coletar.mjs.
import { token, blizzard, upsert, selectAll, STATIC } from "./coletar.mjs";

const env = process.env;
const DRY = env.DRY_RUN === "1";
const log = (...a) => console.log(new Date().toISOString().slice(11, 19), ...a);
const loc = (v, k) => (v && typeof v === "object" ? v[k] || v.en_US || null : v || null);
const get = async (path, tok) => (await blizzard(path, tok, { ns: STATIC, locale: null })).data || null;

async function emLotes(lista, n, f) {
  const out = [];
  for (let i = 0; i < lista.length; i += n) out.push(...(await Promise.all(lista.slice(i, i + n).map((x) => f(x).catch(() => null)))));
  return out;
}

// Profissões que entram na página de fabricação (id da Blizzard = id da linha de perícia no Wowhead)
const PROFISSOES = [
  { id: 165, slug: "couraria", pt: "Couraria" }, { id: 164, slug: "ferraria", pt: "Ferraria" },
  { id: 202, slug: "engenharia", pt: "Engenharia" }, { id: 197, slug: "alfaiataria", pt: "Alfaiataria" },
  { id: 171, slug: "alquimia", pt: "Alquimia" }, { id: 185, slug: "culinaria", pt: "Culinária" },
  { id: 186, slug: "mineracao", pt: "Mineração" }, { id: 129, slug: "primeiros-socorros", pt: "Primeiros Socorros" },
  { id: 333, slug: "encantamento", pt: "Encantamento" }, { id: 40, slug: "venenos", pt: "Venenos", en: "Poisons" },
];
const VENENOS_OFFSET = 10_000_000; // receitas de venenos vêm do Wowhead (a API não tem): id = feitiço + offset

// Listas do Wowhead (WoW Forever) de uma perícia: cada receita com as cores de dificuldade
// [laranja, amarelo, verde, cinza], o item feito e os reagentes.
async function wowhead(skill) {
  const r = await fetch(`https://www.wowhead.com/forever/skill=${skill}`, {
    headers: { "User-Agent": "Mozilla/5.0 (compatible; WoWMeterBot/1.0; +https://wowmeter.com.br)", "Accept-Language": "en-US" },
  }).catch(() => null);
  if (!r || !r.ok) { log(`wowhead skill=${skill}: HTTP ${r?.status || "rede"}`); return []; }
  const h = await r.text();
  const out = [];
  for (let i = h.indexOf("data: ["); i >= 0; i = h.indexOf("data: [", i + 7)) {
    let d = 0, j = i + 6;
    for (; j < h.length; j++) { if (h[j] === "[") d++; else if (h[j] === "]" && --d === 0) break; }
    try {
      for (const o of JSON.parse(h.slice(i + 6, j + 1))) {
        if (o && Array.isArray(o.colors) && Array.isArray(o.creates) && Array.isArray(o.skill) && o.skill.includes(skill)) out.push(o);
      }
    } catch {}
  }
  return out;
}

async function main() {
  const tok = await token();
  const idx = await get("/data/wow/profession/index", tok);
  if (!idx?.professions?.length) throw new Error("A API não devolveu a lista de profissões.");
  log(`profissões: ${idx.professions.map((p) => `${p.id} ${loc(p.name, "en_US")}`).join(", ")}`);

  // Profissão → níveis (skill tiers) → receitas
  const receitas = new Map(); // id -> { profissão, nível }
  for (const p of idx.professions) {
    const prof = await get(`/data/wow/profession/${p.id}`, tok);
    const tiers = prof?.skill_tiers || [];
    for (const t of tiers) {
      const tier = await get(`/data/wow/profession/${p.id}/skill-tier/${t.id}`, tok);
      for (const c of tier?.categories || []) {
        for (const r of c.recipes || []) {
          receitas.set(r.id, { profession_id: p.id, profession_en: loc(prof.name, "en_US"), profession_pt: loc(prof.name, "pt_BR"), skill_tier: loc(t.name, "en_US") });
        }
      }
    }
    log(`${loc(prof?.name, "en_US")}: ${tiers.length} níveis, ${receitas.size} receitas até agora`);
  }

  // Detalhes de cada receita
  const ids = [...receitas.keys()];
  let exemplo = null;
  const linhas = (await emLotes(ids, 10, async (id) => {
    const j = await get(`/data/wow/recipe/${id}`, tok);
    if (!j) return null;
    if (!exemplo) exemplo = j;
    const item = j.crafted_item?.id ?? j.horde_crafted_item?.id ?? j.alliance_crafted_item?.id ?? null;
    const q = j.crafted_quantity || {};
    const qtd = q.value ?? (q.minimum && q.maximum ? (q.minimum + q.maximum) / 2 : 1);
    const reagents = (j.reagents || []).map((g) => ({ id: g.reagent?.id, qty: g.quantity || 1 })).filter((g) => g.id);
    return { recipe_id: id, ...receitas.get(id), name_en: loc(j.name, "en_US"), name_pt: loc(j.name, "pt_BR"),
      crafted_item_id: item, crafted_qty: qtd, reagents, updated_at: new Date().toISOString() };
  })).filter(Boolean);
  log(`receitas lidas: ${linhas.length} de ${ids.length}; com item feito: ${linhas.filter((l) => l.crafted_item_id).length}`);
  if (exemplo) log("exemplo:", JSON.stringify({ name: loc(exemplo.name, "en_US"), crafted_item: exemplo.crafted_item, crafted_quantity: exemplo.crafted_quantity, reagents: exemplo.reagents?.slice(0, 3) }));
  // Cores de dificuldade do Wowhead, ligadas pelo item feito; venenos inteiros vêm de lá
  let comCor = 0;
  for (const p of PROFISSOES) {
    const wh = await wowhead(p.id);
    const porItem = new Map();
    for (const o of wh) if (!porItem.has(o.creates[0]) || o.name === porItem.get(o.creates[0]).name) porItem.set(o.creates[0], o);
    if (p.id === 40) {
      for (const o of wh) {
        linhas.push({ recipe_id: VENENOS_OFFSET + o.id, profession_id: 40, profession_en: "Poisons", profession_pt: "Venenos", skill_tier: "Poisons",
          name_en: o.name, name_pt: null, crafted_item_id: o.creates[0], crafted_qty: o.creates[1] && o.creates[2] ? (o.creates[1] + o.creates[2]) / 2 : 1,
          reagents: (o.reagents || []).map(([id, qty]) => ({ id, qty })), updated_at: new Date().toISOString() });
      }
    }
    for (const l of linhas) {
      if (l.profession_id !== p.id) continue;
      const o = porItem.get(l.crafted_item_id);
      if (o) { l.colors = o.colors; l.learned_at = o.learnedat ?? o.colors[0]; comCor++; }
    }
    log(`wowhead ${p.slug}: ${wh.length} receitas com cores`);
  }
  for (const l of linhas) { l.colors = l.colors ?? null; l.learned_at = l.learned_at ?? null; }
  log(`receitas com cores de dificuldade: ${comCor} de ${linhas.length}`);

  // Nome e ícone de cada profissão
  const profs = [];
  for (const [ord, p] of PROFISSOES.entries()) {
    const j = p.id === 40 ? null : await get(`/data/wow/profession/${p.id}`, tok);
    const m = await get(`/data/wow/media/profession/${p.id}`, tok);
    profs.push({ profession_id: p.id, name_en: loc(j?.name, "en_US") || p.en, name_pt: loc(j?.name, "pt_BR") || p.pt, slug: p.slug, ord,
      icon: m?.assets?.find((a) => a.key === "icon")?.value || null, updated_at: new Date().toISOString() });
  }
  if (DRY) { log("profissões:", JSON.stringify(profs)); return; }
  await upsert("professions", profs, "profession_id");
  await upsert("recipes", linhas, "recipe_id", 500);

  // Reagentes e itens feitos: dados que faltam e o preço no vendedor
  const precisa = new Set();
  for (const l of linhas) { if (l.crafted_item_id) precisa.add(l.crafted_item_id); for (const g of l.reagents) precisa.add(g.id); }
  const ja = new Set((await selectAll("items?select=item_id&purchase_price=not.is.null")).map((r) => r.item_id));
  const faltam = [...precisa].filter((id) => !ja.has(id));
  const itens = (await emLotes(faltam, 10, async (id) => {
    const j = await get(`/data/wow/item/${id}`, tok);
    if (!j) return null;
    const m = await get(`/data/wow/media/item/${id}`, tok);
    return { item_id: id, name_en: loc(j.name, "en_US"), name_pt: loc(j.name, "pt_BR"), quality: j.quality?.type || null,
      class_id: j.item_class?.id ?? null, subclass_id: j.item_subclass?.id ?? null, class_name: loc(j.item_class?.name, "pt_BR"),
      item_level: j.level ?? null, req_level: j.required_level ?? null, sell_price: j.sell_price ?? null,
      purchase_price: j.purchase_price ?? 0, stack: j.max_count ?? null,
      icon: m?.assets?.find((a) => a.key === "icon")?.value || null, updated_at: new Date().toISOString() };
  })).filter(Boolean);
  if (itens.length) await upsert("items", itens, "item_id", 500);
  log(`itens das receitas: ${itens.length} atualizados (${faltam.length} faltavam)`);
}

main().catch((e) => { console.error(e.message); process.exit(1); });

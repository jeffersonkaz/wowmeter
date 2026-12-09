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
  if (DRY && exemplo) {
    const limpo = JSON.parse(JSON.stringify(exemplo, (k, v) => (v && typeof v === "object" && v.en_US ? v.en_US : k === "_links" || k === "key" ? undefined : v)));
    log("receita completa:", JSON.stringify(limpo));
    const prof = await get(`/data/wow/profession/${idx.professions[0].id}`, tok);
    log("profissão completa:", JSON.stringify(prof, (k, v) => (v && typeof v === "object" && v.en_US ? v.en_US : k === "_links" || k === "key" ? undefined : v)).slice(0, 1500));
    const t = prof?.skill_tiers?.[0];
    const tier = t && await get(`/data/wow/profession/${idx.professions[0].id}/skill-tier/${t.id}`, tok);
    log("nível completo (início):", JSON.stringify(tier, (k, v) => (v && typeof v === "object" && v.en_US ? v.en_US : k === "_links" || k === "key" ? undefined : v)).slice(0, 1500));
  }
  if (exemplo) log("exemplo:", JSON.stringify({ name: loc(exemplo.name, "en_US"), crafted_item: exemplo.crafted_item, crafted_quantity: exemplo.crafted_quantity, reagents: exemplo.reagents?.slice(0, 3) }));
  if (DRY) return;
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

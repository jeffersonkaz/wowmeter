#!/usr/bin/env node
// WoW Meter · receitas das profissões (WoW Forever), para calcular o lucro de fabricar cada item.
// Lê da Game Data API: profissões → níveis → receitas → reagentes e item feito. Grava na tabela recipes
// e completa os dados dos reagentes (nome, ícone, preço no vendedor) na tabela items.
// Roda uma vez por semana (as receitas quase não mudam). Mesmas variáveis de ambiente do coletar.mjs.
import { readFile } from "node:fs/promises";
import { token, blizzard, upsert, selectAll, STATIC, itemWowhead } from "./coletar.mjs";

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
  { id: 333, slug: "encantamento", pt: "Encantamento" },
];

// Dados do Wowhead (WoW Forever) guardados em coletor/dados/wowhead-receitas-forever.json: para cada receita,
// as cores de dificuldade [laranja, amarelo, verde, cinza], o nível em que se aprende, de onde vem
// (6 treinador, 5 vendedor, 2 drop, 4 missão) e o custo no treinador; e os itens de receita (Pattern:, Plans: …).
// O arquivo foi gerado a partir das listas públicas de profissões do Wowhead; atualize-o quando mudarem receitas.
async function dadosWowhead() {
  const url = new URL("./dados/wowhead-receitas-forever.json", import.meta.url);
  const j = JSON.parse(await readFile(url, "utf8"));
  const porProf = new Map();
  for (const p of j.profissoes) {
    const spells = p.spells.map(([id, nome, item, qmin, qmax, cores, aprende, fonte, treino, reag, sobe]) => ({ id, nome, item, qmin, qmax, cores, aprende, fonte, treino, reag, sobe }));
    const itens = new Map();
    for (const [id, nome, , fonte, nivel] of p.receitas) {
      const alvo = nome.replace(/^(Pattern|Plans|Schematic|Recipe|Formula|Manual|Design|Technique): /, "");
      if (!itens.has(alvo)) itens.set(alvo, { id, fonte, nivel });
    }
    porProf.set(p.skill, { spells, itens });
  }
  return porProf;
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
  // Dados do Wowhead, ligados pelo item feito (e pelo nome, quando dois feitiços fazem o mesmo item)
  const wh = await dadosWowhead();
  let comCor = 0;
  for (const l of linhas) {
    const p = wh.get(l.profession_id);
    const cands = p ? p.spells.filter((x) => x.item === l.crafted_item_id) : [];
    const o = cands.find((x) => x.nome === l.name_en) || cands[0];
    const it = o && p.itens.get(o.nome);
    l.colors = o?.cores ?? null; l.learned_at = o?.aprende ?? null; l.source = o?.fonte ?? null;
    l.training_cost = o?.treino ?? null; l.recipe_item = it?.id ?? null; l.wh_spell = o?.id ?? null;
    if (l.colors) comCor++;
  }
  log(`receitas com dados do Wowhead: ${comCor} de ${linhas.length}`);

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
  for (const l of linhas) { if (l.crafted_item_id) precisa.add(l.crafted_item_id); if (l.recipe_item) precisa.add(l.recipe_item); for (const g of l.reagents) precisa.add(g.id); }
  const ja = new Set((await selectAll("items?select=item_id&purchase_price=not.is.null")).map((r) => r.item_id));
  const faltam = [...precisa].filter((id) => !ja.has(id));
  const itens = (await emLotes(faltam, 10, async (id) => {
    const j = await get(`/data/wow/item/${id}`, tok);
    // item novo que a API ainda não publica: dados do Wowhead do Forever (a coleta de hora em hora tenta a Blizzard de novo toda semana)
    if (!j) return itemWowhead(id).catch(() => null);
    const m = await get(`/data/wow/media/item/${id}`, tok);
    return { item_id: id, name_en: loc(j.name, "en_US"), name_pt: loc(j.name, "pt_BR"), quality: j.quality?.type || null,
      class_id: j.item_class?.id ?? null, subclass_id: j.item_subclass?.id ?? null, class_name: loc(j.item_class?.name, "pt_BR"),
      item_level: j.level ?? null, req_level: j.required_level ?? null, sell_price: j.sell_price ?? null,
      purchase_price: j.purchase_price ?? 0, stack: j.max_count ?? null,
      icon: m?.assets?.find((a) => a.key === "icon")?.value || null, fonte: "blizzard", updated_at: new Date().toISOString() };
  })).filter(Boolean);
  if (itens.length) await upsert("items", itens, "item_id", 500);
  log(`itens das receitas: ${itens.length} atualizados (${faltam.length} faltavam)`);
}

main().catch((e) => { console.error(e.message); process.exit(1); });

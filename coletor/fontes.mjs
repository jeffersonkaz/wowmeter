// WoW Meter · grava as fontes dos itens (coletor/dados/fontes-itens.json.gz) na tabela item_sources.
// Só os itens que aparecem em alguma casa de leilões. Rodado à mão (Actions → Fontes dos itens).
import { readFile } from "node:fs/promises";
import { gunzipSync } from "node:zlib";
import { sb, upsert, selectAll } from "./coletar.mjs";

const DRY = process.env.DRY_RUN === "1";
const log = (...a) => console.log(new Date().toISOString().slice(11, 19), ...a);

const dados = JSON.parse(gunzipSync(await readFile(new URL("./dados/fontes-itens.json.gz", import.meta.url))).toString("utf8"));
const zona = (z) => dados.zonas[z] || null;
// os itens do leilão e as receitas (patterns, plans...) das profissões, mesmo as que nunca aparecem no leilão
const noLeilao = new Set((await selectAll("ah_items_distintos?select=item_id")).map((r) => r.item_id));
for (const r of await selectAll("recipes?select=recipe_item&recipe_item=not.is.null")) noLeilao.add(r.recipe_item);
log(`${Object.keys(dados.itens).length} itens com fontes no arquivo, ${noLeilao.size} no leilão`);

const linhas = [];
for (const [id, tipos] of Object.entries(dados.itens)) {
  if (!noLeilao.has(Number(id))) continue;
  for (const [tipo, { t, l }] of Object.entries(tipos)) {
    l.forEach((x, pos) => linhas.push({
      item_id: Number(id), tipo, pos, src_id: x.id, nome: x.n ?? null, sub: x.sub ?? null, rank: x.rk ?? null,
      lv_min: Array.isArray(x.lv) ? x.lv[0] : x.lv ?? null, lv_max: Array.isArray(x.lv) ? x.lv[1] : x.lv ?? null,
      zonas: Array.isArray(x.z) ? x.z.map(zona).filter(Boolean) : null, chance: x.c ?? null, missao: x.m ? true : null,
      limite: x.lim ?? null, faccao: x.f ?? null, total: t,
    }));
  }
}
log(`${linhas.length} linhas para gravar`);
if (!DRY) {
  await sb("item_sources?item_id=gte.0", { method: "DELETE", prefer: "return=minimal" });
  await upsert("item_sources", linhas, "item_id,tipo,pos", 1000);
  log("gravado");
}

// Mercado da casa de leilões: leitura do Supabase (chave pública, só leitura) e formatação.
// Os dados vêm do coletor (coletor/coletar.mjs), que roda de hora em hora no GitHub Actions.

const SUPABASE = "https://ktddejfeyevkfzeicstc.supabase.co/rest/v1/";
// Chave publicável: só lê as tabelas que têm política de leitura pública. Pode ficar no código.
const CHAVE = "sb_publishable_1EfVYc168lUda35mC1txFg_R6B7cbGC";

export async function consulta(caminho, { contar = false, revalidar = 300 } = {}) {
  const headers = { apikey: CHAVE };
  if (contar) headers.Prefer = "count=exact";
  const r = await fetch(SUPABASE + caminho, { headers, next: { revalidate: revalidar } });
  if (!r.ok) throw new Error(`Supabase ${r.status}: ${(await r.text()).slice(0, 200)}`);
  const dados = await r.json();
  const total = contar ? Number((r.headers.get("content-range") || "").split("/")[1]) || 0 : undefined;
  return { dados, total };
}

// Endereço da página de preços de uma casa: a da Horda (Normal) é a página inicial do site
export const urlCasa = (c) => { const slug = typeof c === "string" ? c : c.slug; return slug === "horda" ? "/" : `/mercado/${slug}`; };

export const CASAS = [
  { id: 114, slug: "horda", faccao: "Horda", regras: "Normal", principal: true },
  { id: 111, slug: "alianca", faccao: "Aliança", regras: "Normal", principal: true },
  { id: 117, slug: "neutra", faccao: "Neutra", regras: "Normal", principal: true },
  { id: 113, slug: "pvp-horda", faccao: "Horda", regras: "PvP" },
  { id: 110, slug: "pvp-alianca", faccao: "Aliança", regras: "PvP" },
  { id: 116, slug: "pvp-neutra", faccao: "Neutra", regras: "PvP" },
  { id: 120, slug: "rp-horda", faccao: "Horda", regras: "RP" },
  { id: 119, slug: "rp-alianca", faccao: "Aliança", regras: "RP" },
  { id: 121, slug: "rp-neutra", faccao: "Neutra", regras: "RP" },
  { id: 124, slug: "rppvp-horda", faccao: "Horda", regras: "RP-PvP" },
  { id: 123, slug: "rppvp-alianca", faccao: "Aliança", regras: "RP-PvP" },
  { id: 125, slug: "rppvp-neutra", faccao: "Neutra", regras: "RP-PvP" },
];
export const casaPorSlug = (s) => CASAS.find((c) => c.slug === s);
export const casaPorId = (id) => CASAS.find((c) => c.id === id);
export const nomeCasa = (c) => `${c.faccao} · ${c.regras}`;

// Categorias de item (ids da Blizzard) com o nome que aparece no site
export const CATEGORIAS = [
  { id: 7, nome: "Mercadorias" }, { id: 0, nome: "Consumíveis" }, { id: 9, nome: "Receitas" },
  { id: 4, nome: "Armaduras" }, { id: 2, nome: "Armas" }, { id: 1, nome: "Recipientes" },
  { id: 3, nome: "Gemas" }, { id: 8, nome: "Aprimoramentos" }, { id: 5, nome: "Reagentes" },
  { id: 11, nome: "Aljavas" }, { id: 6, nome: "Projéteis" }, { id: 12, nome: "Missão" },
  { id: 15, nome: "Diversos" }, { id: 16, nome: "Glifos" }, { id: 13, nome: "Chaves" },
];

export const QUALIDADE = { POOR: "q0", COMMON: "q1", UNCOMMON: "q2", RARE: "q3", EPIC: "q4", LEGENDARY: "q5", ARTIFACT: "q6", HEIRLOOM: "q7" };

export const ICONES = "https://wow.zamimg.com/images/wow/icons";
export const icone = (nome, tam = "medium") =>
  nome?.startsWith("http") ? nome : `${ICONES}/${tam}/${/^[a-z]/i.test(nome || "") ? nome : "inv_misc_questionmark"}.jpg`;
export const wowhead = (id) => `https://www.wowhead.com/forever/item=${id}`;

// Ouro: 1 ouro = 100 prata = 10.000 cobre
export function partes(c) {
  c = Math.max(0, Math.round(c || 0));
  return { g: Math.floor(c / 10000), s: Math.floor((c % 10000) / 100), c: c % 100 };
}
export const num = (n) => (n == null ? "—" : Math.round(n).toLocaleString("pt-BR"));
export function pctTxt(v, casas = 1) {
  if (v == null || !isFinite(v)) return "—";
  const s = (v * 100).toLocaleString("pt-BR", { minimumFractionDigits: casas, maximumFractionDigits: casas });
  return (v > 0 ? "+" : "") + s + "%";
}
export function ouroCurto(c) {
  const g = (c || 0) / 10000;
  if (g >= 1e6) return (g / 1e6).toLocaleString("pt-BR", { maximumFractionDigits: 1 }) + " mi de ouro";
  if (g >= 1e3) return (g / 1e3).toLocaleString("pt-BR", { maximumFractionDigits: 1 }) + " mil de ouro";
  return Math.round(g).toLocaleString("pt-BR") + " de ouro";
}
export function horaBrasilia(iso, comDia = false) {
  if (!iso) return "—";
  return new Date(iso).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo", hour: "2-digit", minute: "2-digit",
    ...(comDia ? { day: "2-digit", month: "2-digit" } : {}) });
}
export function haQuanto(iso, agora = Date.now()) {
  if (!iso) return "";
  const m = Math.round((agora - Date.parse(iso)) / 60000);
  if (m < 1) return "agora";
  if (m < 60) return `há ${m} min`;
  const h = Math.floor(m / 60);
  return h < 24 ? `há ${h} h${m % 60 ? ` ${m % 60} min` : ""}` : `há ${Math.floor(h / 24)} dia(s)`;
}

// Fabricação ---------------------------------------------------------------

// Ícones da Blizzard vêm com o endereço inteiro; para as tabelas grandes guardamos só o número do arquivo
const ICONE_BLIZZ = "https://render.worldofwarcraft.com/forever-us/icons/56/";
export const iconeCurto = (u) => (u && u.startsWith(ICONE_BLIZZ) ? u.slice(ICONE_BLIZZ.length).replace(/\.jpg$/, "") : u || null);
// número: ícone da Blizzard; endereço: como está; nome (ex.: inv_shoulder_...): ícone do Wowhead (itens que a API não publica)
export const iconeLongo = (c) => (!c ? null : /^\d+$/.test(c) ? `${ICONE_BLIZZ}${c}.jpg` : c.startsWith("http") ? c : `${ICONES}/medium/${c}.jpg`);

export async function resumoFabricacao(casaId) {
  const { dados } = await consulta(`rpc/crafts_summary?p_house=${casaId}`);
  return dados.filter((p) => p.total > 0);
}

// Receitas de uma profissão, no formato enxuto que vai para a tabela no navegador
export async function receitasProfissao(casaId, profId) {
  const { dados } = await consulta(`rpc/crafts_full?p_house=${casaId}&p_prof=${profId}`);
  return dados.map((r) => ({
    id: r.recipe_id, nome: r.name_en, item: r.item_id, en: r.item_en || r.name_en, pt: r.item_pt || r.name_pt || r.item_en || r.name_en,
    q: r.quality, ic: iconeCurto(r.icon), cls: r.class_name, cores: r.colors, qtd: Number(r.crafted_qty) || 1,
    mat: r.materials, vende: r.sells, lucro: r.profit, ret: r.ret == null ? null : Number(r.ret), vend: r.sold_24h,
    dia: r.profit_day, ok: r.priced,
    aprende: r.learned_at, fonte: r.source, treino: r.training_cost,
    ritem: r.recipe_item, ritemAH: r.recipe_item_ah, ritemVend: r.recipe_item_vendor, ritemEn: r.recipe_item_en, ritemPt: r.recipe_item_pt,
    ritemFac: r.recipe_item_vend_fac || null,
    reag: (r.reagents || []).map((g) => ({ id: g.id, n: Number(g.qty), en: g.en, pt: g.pt || g.en, q: g.q, ic: iconeCurto(g.icon), u: g.unit, v: g.vendor })),
  }));
}

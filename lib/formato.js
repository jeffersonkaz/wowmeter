// Números, porcentagens, nomes e cores usados nas tabelas.

export const num = n => Math.round(n).toLocaleString("pt-BR");
export const pct = (a, b) => b ? (100 * a / b) : null;
export const fpct = v => v === null ? "—" : v.toLocaleString("pt-BR", {minimumFractionDigits: 1, maximumFractionDigits: 1}) + "%";
export const nomeCurto = n => String(n).split("-")[0];
export const hora = ts => (ts || "").split(" ")[1]?.slice(0, 5) || "";
export const minutos = s => s >= 60 ? `${Math.floor(s / 60)} min ${Math.round(s % 60)} s` : `${Math.round(s)} s`;

export const ESCOLAS = [
  {bit: 1,  nome: "físico",   cor: "#a9814f", glifo: "espada"},
  {bit: 2,  nome: "sagrado",  cor: "#d9a516", glifo: "sagrado"},
  {bit: 4,  nome: "fogo",     cor: "#e2531f", glifo: "fogo"},
  {bit: 8,  nome: "natureza", cor: "#2e9e55", glifo: "raio"},
  {bit: 16, nome: "gelo",     cor: "#3e9fd8", glifo: "gelo"},
  {bit: 32, nome: "sombra",   cor: "#7a4bb0", glifo: "sombra"},
  {bit: 64, nome: "arcano",   cor: "#c4549f", glifo: "arcano"}];
export const escolaDe = n => ESCOLAS.find(e => n & e.bit) || ESCOLAS[0];

export function glifoDe(h) {
  const n = h.nome.toLowerCase();
  if (n.includes("windfury")) return "vento";
  if (n.includes("totem")) return "totem";
  if (n.includes("shield")) return "escudo";
  if (h.tipo === "heal" || h.tipo === "hot" || h.tipo === "mana") return "gota";
  if (h.tipo === "dot" && escolaDe(h.escola).bit === 1) return "gota";
  return escolaDe(h.escola).glifo;
}

// Dano branco (ataque corpo a corpo): cor branca e ícone de duas armas do Wowhead
export const BRANCO = "light-dark(#aeb6c0, #f2f4f7)";
export const ICONE_BRANCO = "https://wow.zamimg.com/images/wow/icons/medium/ability_dualwield.jpg";
export const corEscola = h => h.tipo === "melee" ? BRANCO : escolaDe(h.escola).cor;
// O spell 6603 (ataque automático) só tem ícone provisório no Wowhead
export const comWowhead = h => !!h.spellId && h.spellId !== 6603;

export const totalDano = j => Object.values(j.habs).reduce((s, h) => s + h.dano, 0);
export const totalCura = j => Object.values(j.curas).reduce((s, h) => s + h.efetiva, 0);
export const curaBruta = j => Object.values(j.curas).reduce((s, h) => s + h.total, 0);

// "1:05" a partir de segundos
export const mmss = s => { s = Math.max(0, Math.round(s)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`; };
// Cores para as linhas de vários jogadores no mesmo gráfico
export const CORES = ["#edbc68", "#5fb3e6", "#7bd17b", "#e2735f", "#b98be0", "#e6d35f", "#5fd1c4", "#e68fb8", "#a9a9a9", "#c79552"];
// Valores por segundo -> média móvel de N segundos, como pontos [x, y]
export function suavizar(porSeg, janela = 5) {
  const out = [];
  let soma = 0;
  for (let i = 0; i < porSeg.length; i++) {
    soma += porSeg[i] || 0;
    if (i >= janela) soma -= porSeg[i - janela] || 0;
    out.push([i + 0.5, soma / Math.min(janela, i + 1)]);
  }
  return out;
}
export const totalRecebido = j => j.danoRecebido;

// Guia de leveling de profissão: o caminho mais barato de uma perícia a outra, com os preços de agora.
//
// Chance de ganhar ponto com a perícia s numa receita de cores [laranja, amarelo, verde, cinza]:
// laranja (s < amarelo) sempre sobe; do amarelo ao cinza a chance cai em linha reta: (cinza − s) ÷ (cinza − amarelo).
// Custo esperado de um ponto = custo dos materiais ÷ chance. Para cada trecho escolhemos, por programação dinâmica,
// a sequência de receitas que leva da perícia inicial à final com o menor custo total, somando uma vez o custo de
// aprender cada receita (treinador, ou o item de receita comprado no vendedor ou na casa de leilões).

export const ORIGEM = { 2: "drop", 4: "missão", 5: "vendedor", 6: "treinador" };

export function chancePonto(cores, s) {
  if (!cores) return 0;
  const [, amarelo, , cinza] = cores;
  if (s >= cinza) return 0;
  if (s < amarelo) return 1;
  return (cinza - s) / (cinza - amarelo);
}

// Como conseguir a receita, quanto custa e a partir de que perícia: null se não dá (ou se não quisermos comprar)
// O vendedor da receita atende quem é desta facção ("A" ou "H"; sem facção = casa neutra, qualquer um)?
// "R" é intendente de reputação (pede reputação com a facção dele): não conta como vendedor comum.
// Sem dado de vendedor (ou com algum de facção desconhecida), confia no vendedor.
export function vendedorAtende(r, faccao) {
  if (!r.ritemFac || !r.ritemFac.length) return true;
  return r.ritemFac.some((f) => f !== "R" && (f === "?" || f === "AH" || !faccao || f === faccao));
}

export function aquisicao(r, { comprar = true, faccao = null } = {}) {
  if (!r.cores) return null;
  const f = r.fonte || [];
  // Sem origem no Wowhead: só as receitas iniciais (laranja desde o 0 e aprendidas cedo); as outras são de evento etc.
  if (f.length === 0) return r.cores[0] <= 1 && (r.aprende ?? 0) <= 50 ? { custo: 0, tipo: "inicio", desde: 1 } : null;
  if (f.includes(6)) return { custo: r.treino || 0, tipo: "treinador", desde: Math.max(1, r.aprende ?? r.cores[0]) };
  if (!comprar) return null;
  const desde = Math.max(1, r.aprende ?? r.cores[0]);
  if (f.includes(5) && r.ritemVend && vendedorAtende(r, faccao) && !(r.ritemAH && r.ritemAH < r.ritemVend)) return { custo: r.ritemVend, tipo: "vendedor", desde };
  if (r.ritemAH) return { custo: r.ritemAH, tipo: "casa", desde };
  return null;
}

// Receitas com tempo de recarga (transmutações, Tecido Lunar) não servem para subir perícia em sequência
export const COM_RECARGA = (r) => /^Transmute/i.test(r.nome || "") || r.item === 14342;

export function caminho(receitas, inicio, fim, opcoes = {}) {
  const S = Math.max(1, Math.floor(inicio)), T = Math.floor(fim);
  if (!(T > S)) return { passos: [], materiais: 0, treino: 0, compradas: 0, total: 0, falta: null };
  const cands = [];
  for (const r of receitas) {
    if (r.mat == null || !r.cores || COM_RECARGA(r)) continue;
    const a = aquisicao(r, opcoes);
    if (!a) continue;
    cands.push({ r, a, de: a.desde, ate: r.cores[3] });
  }
  const custo = new Array(T + 1).fill(Infinity), escolha = new Array(T + 1).fill(null);
  custo[T] = 0;
  for (let s = T - 1; s >= S; s--) {
    for (const c of cands) {
      if (c.de > s || s >= c.ate) continue;
      let acum = c.a.custo;
      const lim = Math.min(c.ate, T);
      for (let e = s + 1; e <= lim; e++) {
        acum += c.r.mat / chancePonto(c.r.cores, e - 1);
        if (custo[e] === Infinity) continue;
        const total = acum + custo[e];
        if (total < custo[s]) { custo[s] = total; escolha[s] = { c, e }; }
      }
    }
  }
  if (custo[S] === Infinity) {
    // sem caminho: mostra até onde não há receita disponível
    let falta = S;
    while (falta < T && cands.some((c) => c.de <= falta && falta < c.ate)) falta++;
    return { passos: [], materiais: 0, treino: 0, compradas: 0, total: 0, falta };
  }
  const passos = [];
  let materiais = 0, treino = 0, compradas = 0;
  const usadas = new Set();
  for (let s = S; s < T; ) {
    const { c, e } = escolha[s];
    let vezes = 0;
    for (let k = s; k < e; k++) vezes += 1 / chancePonto(c.r.cores, k);
    const custoPasso = vezes * c.r.mat;
    const nova = !usadas.has(c.r.id);
    usadas.add(c.r.id);
    const ult = passos[passos.length - 1];
    if (ult && ult.r.id === c.r.id) { ult.ate = e; ult.vezes += vezes; ult.custo += custoPasso; }
    else passos.push({ de: s, ate: e, r: c.r, a: c.a, vezes, cada: c.r.mat, custo: custoPasso, aprender: nova ? c.a.custo : 0 });
    materiais += custoPasso;
    if (nova) { if (c.a.tipo === "treinador") treino += c.a.custo; else if (c.a.tipo !== "inicio") compradas += c.a.custo; }
    s = e;
  }
  return { passos, materiais: Math.round(materiais), treino, compradas, total: Math.round(materiais + treino + compradas), falta: null };
}

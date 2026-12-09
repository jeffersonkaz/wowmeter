// Peças do mercado que não precisam de JavaScript no navegador: moedas, nome do item, variação, minigráfico.
import { partes, num, pctTxt, icone, QUALIDADE } from "@/lib/mercado";

// 12g 34s 56c, com as cores das moedas do jogo; partes zeradas somem (menos tudo zero: 0c)
// semCobre: só ouro e prata, com a prata em 2 dígitos (1.183g 58s), arredondando o cobre
export function Moeda({ c, simples = false, semCobre = false }) {
  if (c == null) return <span className="moeda vazio">—</span>;
  if (semCobre && c >= 100) {
    const { g, s } = partes(Math.round(c / 100) * 100);
    return (
      <span className="moeda" title={`${num(g)} ouro, ${s} prata`}>
        {g > 0 && <span>{num(g)}<i className="mg">g</i></span>}
        <span>{g > 0 ? String(s).padStart(2, "0") : s}<i className="ms">s</i></span>
      </span>
    );
  }
  const { g, s, c: co } = partes(c);
  const mostrar = simples && g >= 100 ? { g: true } : { g: g > 0, s: s > 0 || (g > 0 && co > 0), c: co > 0 || (!g && !s) };
  return (
    <span className="moeda" title={`${num(g)} ouro, ${s} prata, ${co} cobre`}>
      {mostrar.g && <span>{num(g)}<i className="mg">g</i></span>}
      {mostrar.s && <span>{s}<i className="ms">s</i></span>}
      {mostrar.c && <span>{co}<i className="mc">c</i></span>}
    </span>
  );
}

// Os dois nomes vão para a página; o seletor (Inglês/Português) mostra um ou outro
export function NomeItem({ item, id }) {
  const en = item?.name_en || `Item ${id ?? item?.item_id}`;
  const pt = item?.name_pt || en;
  return (
    <span className={`nome-item ${QUALIDADE[item?.quality] || "q1"}`}>
      <span className="n-en" lang="en">{en}</span>
      <span className="n-pt">{pt}</span>
    </span>
  );
}

export function IconeItem({ item, tam = 36 }) {
  return <img className="ico-item" src={icone(item?.icon, tam > 40 ? "large" : "medium")} alt="" width={tam} height={tam} loading="lazy"/>;
}

export function Variacao({ v, casas = 1 }) {
  if (v == null || !isFinite(v)) return <span className="var">—</span>;
  const cls = v > 0.005 ? "var sobe" : v < -0.005 ? "var desce" : "var";
  return <span className={cls}>{pctTxt(v, casas)}</span>;
}

// Minigráfico de 7 dias (média do preço de mercado por dia)
export function Mini({ valores, l = 96, a = 26 }) {
  const v = (valores || []).filter((x) => x > 0);
  if (v.length < 2) return <span className="vazio">—</span>;
  const mn = Math.min(...v), mx = Math.max(...v), d = mx - mn || 1;
  const pts = v.map((x, i) => `${((i / (v.length - 1)) * (l - 4) + 2).toFixed(1)},${(a - 3 - ((x - mn) / d) * (a - 6)).toFixed(1)}`).join(" ");
  const cor = v[v.length - 1] >= v[0] ? "var(--sobe)" : "var(--desce)";
  return (
    <svg className="mini" width={l} height={a} viewBox={`0 0 ${l} ${a}`} aria-hidden="true">
      <polyline points={pts} fill="none" stroke={cor} strokeWidth="1.6" strokeLinejoin="round" strokeLinecap="round"/>
    </svg>
  );
}

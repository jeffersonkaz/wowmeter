"use client";
// Gráfico do preço de um item: menor preço e preço de mercado (linhas) e vendas estimadas (barras).
// Períodos de 24 h, 7 e 14 dias vêm do histórico por hora; 30 dias, do histórico por dia.
import { useMemo, useRef, useState } from "react";
import { Moeda } from "@/components/mercado/Pecas";

const L = 1000, A = 300, M = { e: 74, d: 14, t: 14, b: 30 }; // largura, altura e margens do desenho
const PERIODOS = [
  { id: "24h", nome: "24 horas", ms: 864e5, fonte: "horas" },
  { id: "7d", nome: "7 dias", ms: 7 * 864e5, fonte: "horas" },
  { id: "14d", nome: "14 dias", ms: 14 * 864e5, fonte: "horas" },
  { id: "30d", nome: "30 dias", ms: 30 * 864e5, fonte: "dias" },
];

function moeda(c) {
  if (c == null) return "—";
  c = Math.round(c);
  const g = Math.floor(c / 1e4), s = Math.floor((c % 1e4) / 100), co = c % 100;
  if (g >= 100) return `${g.toLocaleString("pt-BR")}g`;
  if (g) return `${g}g ${s}s${co ? ` ${co}c` : ""}`;
  if (s) return `${s}s${co ? ` ${co}c` : ""}`;
  return `${co}c`;
}
const TZ = "America/Sao_Paulo";
// Cabeçalho do tooltip: "qua., 2 de dez., 12:18" (Brasília) e a hora UTC à direita
const dataLonga = (t, dia) => new Date(t).toLocaleString("pt-BR", { timeZone: TZ, weekday: "short", day: "numeric", month: "short", ...(dia ? {} : { hour: "2-digit", minute: "2-digit" }) });
const horaUTC = (t) => new Date(t).toLocaleTimeString("pt-BR", { timeZone: "UTC", hour: "2-digit", minute: "2-digit" }) + " UTC";
// "19% abaixo do preço de agora"
function comparar(v, agora) {
  if (!(v > 0) || !(agora > 0)) return null;
  const d = v / agora - 1;
  if (Math.abs(d) < 0.005) return <span className="igual">igual ao preço de agora</span>;
  const pct = Math.abs(d * 100).toLocaleString("pt-BR", { maximumFractionDigits: Math.abs(d) < 0.1 ? 1 : 0 });
  return <><b className={d < 0 ? "desce" : "sobe"}>{pct}%</b> {d < 0 ? "abaixo" : "acima"} do preço de agora</>;
}
const quando = (t, dia) => new Date(t).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo", day: "2-digit", month: "2-digit", ...(dia ? {} : { hour: "2-digit", minute: "2-digit" }) });

export default function GraficoItem({ horas, dias }) {
  const temHoras = horas.length > 1;
  const [per, setPer] = useState(temHoras ? "7d" : "30d");
  const [foco, setFoco] = useState(null);
  const svg = useRef(null);
  const p = PERIODOS.find((x) => x.id === per);

  const g = useMemo(() => {
    const fonte = p.fonte === "horas" ? horas : dias;
    const fim = fonte.length ? fonte[fonte.length - 1].t : Date.now();
    const pts = fonte.filter((x) => x.t > fim - p.ms);
    if (pts.length < 2) return null;
    const t0 = pts[0].t, t1 = pts[pts.length - 1].t;
    const precos = pts.flatMap((x) => [x.min, x.mkt]).filter((v) => v > 0);
    let lo = Math.min(...precos), hi = Math.max(...precos);
    if (hi === lo) { hi *= 1.1; lo *= 0.9; }
    const folga = (hi - lo) * 0.08; lo = Math.max(0, lo - folga); hi += folga;
    const vmax = Math.max(1, ...pts.map((x) => x.sold || 0));
    const X = (t) => M.e + ((t - t0) / (t1 - t0 || 1)) * (L - M.e - M.d);
    const Y = (v) => M.t + (1 - (v - lo) / (hi - lo)) * (A - M.t - M.b);
    // linha interrompida onde faltam coletas (mais de 2 h sem dado, ou 2 dias no histórico diário)
    const buraco = p.fonte === "dias" ? 2 * 864e5 : 2 * 36e5;
    const linha = (k) => {
      let ant = null;
      return pts.filter((x) => x[k] > 0).map((x) => {
        const cmd = ant == null || x.t - ant > buraco ? "M" : "L";
        ant = x.t;
        return `${cmd}${X(x.t).toFixed(1)},${Y(x[k]).toFixed(1)}`;
      }).join("");
    };
    const larg = Math.max(1.5, ((L - M.e - M.d) / pts.length) * 0.7);
    const barras = pts.filter((x) => x.sold > 0).map((x) => ({ x: X(x.t) - larg / 2, h: (x.sold / vmax) * (A - M.t - M.b) * 0.28, w: larg }));
    const marcas = [0, 0.25, 0.5, 0.75, 1].map((f) => lo + f * (hi - lo));
    const nx = 5, tempos = Array.from({ length: nx }, (_, i) => t0 + (i / (nx - 1)) * (t1 - t0));
    // "agora": o último ponto com preço (para comparar no tooltip)
    const ultimo = (k) => { for (let i = fonte.length - 1; i >= 0; i--) if (fonte[i][k] > 0) return fonte[i][k]; return null; };
    return { pts, X, Y, min: linha("min"), mkt: linha("mkt"), barras, marcas, tempos, diaria: t1 - t0 > 3 * 864e5,
      agoraMin: ultimo("min"), agoraMkt: ultimo("mkt") };
  }, [p, horas, dias]);

  const mover = (e) => {
    if (!g || !svg.current) return;
    const r = svg.current.getBoundingClientRect();
    const x = ((e.clientX - r.left) / r.width) * L;
    let melhor = null, dist = Infinity;
    for (const pt of g.pts) { const d = Math.abs(g.X(pt.t) - x); if (d < dist) { dist = d; melhor = pt; } }
    setFoco(melhor);
  };

  return (
    <div className="grafico">
      <div className="abas" role="tablist" aria-label="Período do gráfico">
        {PERIODOS.map((x) => (
          <button key={x.id} role="tab" aria-selected={per === x.id} disabled={x.fonte === "horas" && !temHoras}
            onClick={() => { setPer(x.id); setFoco(null); }}>{x.nome}</button>
        ))}
      </div>
      <div className="legenda">
        <span><i style={{ background: "var(--ouro)" }}/> Menor preço</span>
        <span><i style={{ background: "#8fb8d8" }}/> Mercado</span>
        <span><i style={{ background: "var(--bronze)" }}/> Vendas estimadas</span>
      </div>
      {g ? (
        <div className="graf-area">
        <svg ref={svg} viewBox={`0 0 ${L} ${A}`} className="graf" onPointerMove={mover} onPointerLeave={() => setFoco(null)}
          role="img" aria-label={`Preço do item nos últimos ${p.nome}`}>
          {g.marcas.map((v, i) => (
            <g key={i}>
              <line x1={M.e} x2={L - M.d} y1={g.Y(v)} y2={g.Y(v)} stroke="rgba(116,83,42,.35)" strokeWidth="1"/>
              <text x={M.e - 8} y={g.Y(v) + 4} textAnchor="end" className="eixo">{moeda(v)}</text>
            </g>
          ))}
          {g.tempos.map((t, i) => (
            <text key={i} x={g.X(t)} y={A - 8} textAnchor={i === 0 ? "start" : i === g.tempos.length - 1 ? "end" : "middle"} className="eixo">{quando(t, g.diaria)}</text>
          ))}
          {g.barras.map((b, i) => <rect key={i} x={b.x} y={A - M.b - b.h} width={b.w} height={b.h} fill="var(--bronze)" opacity=".85"/>)}
          <path d={g.mkt} fill="none" stroke="#8fb8d8" strokeWidth="1.5" strokeLinejoin="round"/>
          <path d={g.min} fill="none" stroke="var(--ouro)" strokeWidth="1.7" strokeLinejoin="round"/>
          {foco && (
            <g>
              <line x1={g.X(foco.t)} x2={g.X(foco.t)} y1={M.t} y2={A - M.b} stroke="var(--ink2)" strokeDasharray="3 3"/>
              {foco.min > 0 && <circle cx={g.X(foco.t)} cy={g.Y(foco.min)} r="4.5" fill="var(--ouro)" stroke="var(--bg)" strokeWidth="2"/>}
              {foco.mkt > 0 && <circle cx={g.X(foco.t)} cy={g.Y(foco.mkt)} r="4.5" fill="#8fb8d8" stroke="var(--bg)" strokeWidth="2"/>}
            </g>
          )}
        </svg>
        {foco && (() => {
          const diario = p.fonte === "dias";
          const pos = (g.X(foco.t) / L) * 100;
          const lado = pos < 55 ? { left: `calc(${pos}% + 14px)` } : { right: `calc(${100 - pos}% + 14px)` };
          const n = (v) => (v == null ? "—" : Math.round(v).toLocaleString("pt-BR"));
          return (
            <div className="tip-graf" style={lado} role="status">
              <div className="tg-topo"><b>{dataLonga(foco.t, diario)}</b>{!diario && <span>{horaUTC(foco.t)}</span>}</div>
              <div className="tg-linha">
                <span className="tg-nome"><i style={{ background: "var(--ouro)" }}/>Menor preço</span>
                <span className="tg-valor"><Moeda c={foco.min > 0 ? foco.min : null}/><small>{comparar(foco.min, g.agoraMin)}</small></span>
              </div>
              <div className="tg-linha">
                <span className="tg-nome"><i style={{ background: "#8fb8d8" }}/>Mercado</span>
                <span className="tg-valor"><Moeda c={foco.mkt > 0 ? foco.mkt : null}/><small>{comparar(foco.mkt, g.agoraMkt)}</small></span>
              </div>
              <div className="tg-sep"/>
              <div className="tg-linha"><span className="tg-nome">{diario ? "Anunciados (pico do dia)" : "Anunciados"}</span><span className="tg-valor"><span><b>{n(foco.qty)}</b> unidades</span></span></div>
              <div className="tg-linha"><span className="tg-nome">{diario ? "Vendas estimadas no dia" : "Vendas estimadas"}</span><span className="tg-valor"><span><b>{n(foco.sold)}</b> unidades</span></span></div>
            </div>
          );
        })()}
        </div>
      ) : (
        <p className="vazio grafico-vazio">Ainda não há histórico suficiente para este período. O gráfico enche a cada hora de coleta.</p>
      )}
    </div>
  );
}

"use client";
// Gráfico de linhas simples em SVG: várias séries no tempo da luta, grade, marcas (mortes) e
// leitura ao passar o mouse.
import { useEffect, useMemo, useRef, useState } from "react";
import { mmss } from "@/lib/formato";

const M = { e: 64, d: 14, t: 12, b: 28 };

function valorEm(pts, x) {
  if (!pts.length) return null;
  let lo = 0, hi = pts.length - 1;
  if (x <= pts[0][0]) return pts[0][1];
  if (x >= pts[hi][0]) return pts[hi][1];
  while (hi - lo > 1) { const m = (lo + hi) >> 1; if (pts[m][0] <= x) lo = m; else hi = m; }
  return pts[lo][1];
}

export default function Grafico({ series, xMax, yMax, fmtY = v => Math.round(v), altura = 240, marcas = [], rotulo, degrau = false, onClique, dicaClique }) {
  const ref = useRef(null);
  const caixa = useRef(null);
  const [mouse, setMouse] = useState(null);
  // o desenho usa a largura real (assim o texto fica sempre do mesmo tamanho, no celular também)
  const [L, setL] = useState(1000);
  useEffect(() => {
    const el = caixa.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(() => setL(Math.max(300, Math.round(el.clientWidth - 16))));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const A = altura;
  const topo = useMemo(() => {
    if (yMax) return yMax;
    let m = 0;
    for (const s of series) for (const p of s.pts) if (p[1] > m) m = p[1];
    if (!m) return 1;
    const mag = 10 ** Math.floor(Math.log10(m));
    return Math.ceil(m / mag * 2) / 2 * mag;
  }, [series, yMax]);
  const xm = Math.max(1, xMax || Math.max(1, ...series.map(s => s.pts.length ? s.pts[s.pts.length - 1][0] : 0)));
  const X = x => M.e + (L - M.e - M.d) * x / xm;
  const Y = y => M.t + (A - M.t - M.b) * (1 - Math.min(1, Math.max(0, y / topo)));
  const caminho = pts => pts.map((p, i) => {
    if (!degrau || i === 0) return `${i ? "L" : "M"}${X(p[0]).toFixed(1)},${Y(p[1]).toFixed(1)}`;
    return `H${X(p[0]).toFixed(1)}V${Y(p[1]).toFixed(1)}`;
  }).join("");
  const cabe = Math.max(3, Math.floor((L - M.e - M.d) / 70));  // quantos rótulos de tempo cabem
  const passoX = [5, 10, 15, 30, 60, 120, 300, 600].find(p => xm / p <= cabe) || 900;
  const marcasX = [];
  for (let x = 0; x <= xm; x += passoX) marcasX.push(x);

  function move(e) {
    const r = ref.current.getBoundingClientRect();
    const px = (e.clientX - r.left) / r.width * L;
    const x = (px - M.e) / (L - M.e - M.d) * xm;
    if (x < 0 || x > xm) { setMouse(null); return; }
    setMouse({ x, left: e.clientX - r.left, largura: r.width });
  }

  return (
    <div className="grafico" ref={caixa} onMouseLeave={() => setMouse(null)}>
      <svg ref={ref} viewBox={`0 0 ${L} ${A}`} role="img" aria-label={rotulo} onMouseMove={move}
        className={onClique ? "clicavel" : undefined} onClick={onClique ? () => { if (mouse) onClique(mouse.x); } : undefined}>
        {[0, 0.25, 0.5, 0.75, 1].map(f => (
          <g key={f}>
            <line className="g-grade" x1={M.e} x2={L - M.d} y1={Y(topo * f)} y2={Y(topo * f)}/>
            <text className="g-rot" x={M.e - 8} y={Y(topo * f) + 4} textAnchor="end">{fmtY(topo * f)}</text>
          </g>
        ))}
        {marcasX.map(x => <text key={x} className="g-rot" x={X(x)} y={A - 8} textAnchor="middle">{mmss(x)}</text>)}
        {marcas.map((m, i) => (
          <g key={i} className="g-marca">
            <line x1={X(m.x)} x2={X(m.x)} y1={M.t} y2={A - M.b}/>
            <text x={X(m.x) + 4} y={M.t + 12 + (i % 3) * 13}>{m.rotulo}</text>
          </g>
        ))}
        {series.map(s => <path key={s.nome} d={caminho(s.pts)} fill="none" stroke={s.cor} strokeWidth="2.2" strokeLinejoin="round"/>)}
        {mouse && <line className="g-cursor" x1={X(mouse.x)} x2={X(mouse.x)} y1={M.t} y2={A - M.b}/>}
      </svg>
      {series.length > 1 && (
        <div className="g-legenda">
          {series.map(s => <span key={s.nome}><i style={{ background: s.cor }}/>{s.nome}</span>)}
        </div>
      )}
      {mouse && (
        <div className="g-tip" style={{ left: Math.min(mouse.left + 14, mouse.largura - 190) }}>
          <b>{mmss(mouse.x)}</b>
          {onClique && dicaClique && <small className="g-dica">{dicaClique}</small>}
          {series.map(s => {
            const v = valorEm(s.pts, mouse.x);
            return v === null ? null : <div key={s.nome}><i style={{ background: s.cor }}/>{s.nome}: {fmtY(v)}</div>;
          })}
        </div>
      )}
    </div>
  );
}

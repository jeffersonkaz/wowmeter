"use client";
// Aba Replay: a luta contra o chefe vista de cima, com as posições do registro avançado.
// Só para chefes de dungeons e raids. Fundo em grade (a imagem do mapa vem depois).
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { mmss, nomeCurto, num } from "@/lib/formato";
import { CORES_CLASSES, NOMES_CLASSES, iconeClasse, iconeSpec } from "@/lib/classes";
import { IconeChip } from "./Magia";

const VELOCIDADES = [0.5, 1, 2, 4];
const RASTRO = 5;     // segundos de rastro atrás de cada um
const BURACO = 3;     // sem posição por mais que isso: o ponto fica apagado
const SOME_INIMIGO = 4;
const COR_SEM_CLASSE = "#d8c7a4";

// ---------- dados

function preparar(est, luta) {
  const pos = est.posicoes[luta.chave] || {};
  const mortes = est.mortes.filter(m => m.luta === luta.chave).map(m => ({ guid: m.guid, nome: m.nome, t: m.t - luta.t0 }));
  const unidades = [];
  for (const [guid, u] of Object.entries(pos)) {
    const n = u.pts.length / 5;
    const T = new Float64Array(n), X = new Float64Array(n), Y = new Float64Array(n), D = new Float64Array(n), V = new Float64Array(n);
    for (let i = 0; i < n; i++) { T[i] = u.pts[i * 5]; X[i] = u.pts[i * 5 + 1]; Y[i] = u.pts[i * 5 + 2]; D[i] = u.pts[i * 5 + 3]; V[i] = u.pts[i * 5 + 4]; }
    const classe = u.tipo === "jogador" ? est.classes[guid] || null : null;
    unidades.push({ guid, nome: u.tipo === "jogador" ? nomeCurto(u.nome) : u.nome, tipo: u.tipo, classe, spec: est.specs[guid] || null, n, T, X, Y, D, V,
      cor: u.tipo === "jogador" ? (CORES_CLASSES[classe] || COR_SEM_CLASSE) : u.tipo === "chefe" ? "#c0392b" : "#d86a4f",
      mortes: mortes.filter(m => m.guid === guid).map(m => m.t) });
  }
  const ordem = { inimigo: 0, chefe: 1, jogador: 2 };
  unidades.sort((a, b) => ordem[a.tipo] - ordem[b.tipo] || a.nome.localeCompare(b.nome));
  // enquadramento: jogadores e chefe (os adds podem estar longe, presos ou chegando)
  // (sem os 3% de pontos mais afastados de cada lado: quem chega correndo de longe não encolhe tudo)
  const as = [], bs = [];
  for (const u of unidades) {
    if (u.tipo === "inimigo") continue;
    for (let i = 0; i < u.n; i++) { as.push(-u.Y[i]); bs.push(-u.X[i]); }
  }
  as.sort((x, y) => x - y); bs.sort((x, y) => x - y);
  const q = (arr, f) => arr[Math.min(arr.length - 1, Math.max(0, Math.round(f * (arr.length - 1))))];
  let a0 = as.length ? q(as, 0.03) : -20, a1 = as.length ? q(as, 0.97) : 20;
  let b0 = bs.length ? q(bs, 0.03) : -20, b1 = bs.length ? q(bs, 0.97) : 20;
  const eventos = (est.lancamentos[luta.chave] || []).filter(l => !l[5])
    .map(([t, guid, spellId, nome, escola]) => ({ t, guid, h: { nome, spellId, escola, tipo: "spell" } }));
  for (const m of mortes) eventos.push({ t: m.t, guid: m.guid, morte: true });
  eventos.sort((x, y) => x.t - y.t);
  const sr = est.series[luta.chave] || {};
  const chefe = sr.chefe || [];
  // medidor: soma acumulada por segundo (acum[i] = total até o fim do segundo i-1)
  const acumulado = mapa => Object.entries(mapa || {}).map(([guid, arr]) => {
    const acum = new Float64Array(arr.length + 1);
    for (let i = 0; i < arr.length; i++) acum[i + 1] = acum[i] + arr[i];
    const u = unidades.find(x => x.guid === guid);
    const classe = est.classes[guid] || null;
    return { guid, nome: u ? u.nome : nomeCurto(est.nomes[guid] || "?"), classe, spec: est.specs[guid] || null,
      cor: CORES_CLASSES[classe] || COR_SEM_CLASSE, acum, arr };
  }).filter(x => x.acum[x.acum.length - 1] > 0);
  return { unidades, mortes, caixa: { a0, a1, b0, b1 }, eventos, chefe, duracao: luta.duracao || 1,
    medidor: { dano: acumulado(sr.dano), cura: acumulado(sr.cura) } };
}

function busca(T, n, t) { // último índice com T[i] <= t
  let lo = 0, hi = n - 1;
  if (t < T[0]) return -1;
  if (t >= T[hi]) return hi;
  while (hi - lo > 1) { const m = (lo + hi) >> 1; if (T[m] <= t) lo = m; else hi = m; }
  return lo;
}

function angulo(a, b, f) {
  let d = b - a;
  while (d > Math.PI) d -= 2 * Math.PI;
  while (d < -Math.PI) d += 2 * Math.PI;
  return a + d * f;
}

// Onde está a unidade no tempo t (null: não aparece)
function estadoEm(u, t) {
  const { T, X, Y, D, V, n } = u;
  const i = busca(T, n, t);
  let x, y, d, v, apagado = false;
  if (i < 0) {
    if (u.tipo === "inimigo" && T[0] - t > 0.5) return null;
    x = X[0]; y = Y[0]; d = D[0]; v = V[0]; apagado = T[0] - t > BURACO;
  } else if (i === n - 1) {
    const passou = t - T[i];
    if (u.tipo === "inimigo" && (V[i] <= 0 ? passou > SOME_INIMIGO : passou > 8)) return null;
    x = X[i]; y = Y[i]; d = D[i]; v = V[i]; apagado = passou > BURACO;
  } else {
    const gap = T[i + 1] - T[i], f = gap > 0 ? (t - T[i]) / gap : 0;
    x = X[i] + (X[i + 1] - X[i]) * f; y = Y[i] + (Y[i + 1] - Y[i]) * f;
    d = angulo(D[i], D[i + 1], f); v = V[i] + (V[i + 1] - V[i]) * f;
    apagado = gap > BURACO;
  }
  // morto: morreu antes de t e não voltou a aparecer depois (renascer)
  let morto = false;
  if (u.tipo === "jogador") {
    for (const tm of u.mortes) if (tm <= t) {
      const j = busca(T, n, tm + 1.5);
      if (j === n - 1 || T[j + 1] > t) morto = true;
    }
  } else if (i === n - 1 && V[i] <= 0) morto = true;
  if (morto) v = 0;
  return { a: -y, b: -x, d, v, apagado, morto };
}

function vidaDoChefe(pts, t) {
  if (!pts.length) return null;
  let r = pts[0][1];
  for (const p of pts) { if (p[0] > t) break; r = p[1]; }
  return r;
}

function corVida(v) {
  if (v > 60) return "#5fcf6b";
  if (v > 30) return "#e8c547";
  return "#e2533f";
}

// Ícone da spec (ou da classe, quando a spec não deu para saber); até carregar fica um quadradinho na cor da classe
const rotuloSpec = (spec, classe) => [spec && spec.nome, NOMES_CLASSES[classe]].filter(Boolean).join(" · ");
function IconeClasse({ classe, spec, cor }) {
  const src = spec ? iconeSpec(spec) : iconeClasse(classe);
  const [ok, setOk] = useState(false);
  return (
    <b className={"rp-classe" + (ok ? " img" : "")} style={{ background: cor }} title={rotuloSpec(spec, classe) || undefined}>
      {src && <img src={src} alt="" onLoad={() => setOk(true)} onError={() => setOk(false)}/>}
    </b>
  );
}

// ---------- componente

export default function PainelReplay({ est, luta, guid, pulo }) {
  const dados = useMemo(() => preparar(est, luta), [est, luta]);
  const { unidades, caixa, eventos, chefe, duracao, medidor } = dados;
  const [t, setT] = useState(() => Math.max(0, Math.min(duracao, (pulo && pulo.t) || 0)));
  const [tocando, setTocando] = useState(false);
  const [vel, setVel] = useState(1);
  const [foco, setFoco] = useState(null);
  const [vista, setVista] = useState(null); // { ca, cb, zoom } — null: enquadramento automático
  const [hover, setHover] = useState(null);
  const [tam, setTam] = useState({ w: 900, h: 560 });
  const [z, setZ] = useState(() => { try { const v = +localStorage.getItem("replay-tamanho"); return v >= 0.4 && v <= 2.5 ? v : 1; } catch (e) { return 1; } });
  const [medida, setMedida] = useState("dano"); // medidor: dano ou cura
  useEffect(() => { try { localStorage.setItem("replay-tamanho", String(z)); } catch (e) {} }, [z]);
  const tRef = useRef(t);
  const canvasRef = useRef(null);
  const caixaRef = useRef(null);
  const arrasto = useRef(null);

  tRef.current = t;
  useEffect(() => { if (pulo) { setT(Math.max(0, Math.min(duracao, pulo.t))); setTocando(false); } }, [pulo, duracao]);

  // tamanho do desenho acompanha a largura da página
  useEffect(() => {
    const el = caixaRef.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(() => {
      const w = Math.max(280, Math.round(el.clientWidth));
      setTam({ w, h: Math.round(Math.min(680, Math.max(320, w * 0.62))) });
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // tocar
  useEffect(() => {
    if (!tocando) return;
    let id, antes = performance.now();
    const passo = agora => {
      const dt = (agora - antes) / 1000; antes = agora;
      const novo = Math.min(duracao, tRef.current + dt * vel);
      setT(novo);
      if (novo >= duracao) { setTocando(false); return; }
      id = requestAnimationFrame(passo);
    };
    id = requestAnimationFrame(passo);
    return () => cancelAnimationFrame(id);
  }, [tocando, vel, duracao]);

  // escala: jardas -> pixels
  const auto = useMemo(() => {
    const larg = Math.max(16, caixa.a1 - caixa.a0), alt = Math.max(16, caixa.b1 - caixa.b0);
    const k = Math.min(tam.w / (larg * 1.3), tam.h / (alt * 1.3));
    return { ca: (caixa.a0 + caixa.a1) / 2, cb: (caixa.b0 + caixa.b1) / 2, k };
  }, [caixa, tam]);
  const v = vista ? { ca: vista.ca, cb: vista.cb, k: auto.k * vista.zoom } : auto;
  const tela = useCallback((a, b) => [tam.w / 2 + (a - v.ca) * v.k, tam.h / 2 + (b - v.cb) * v.k], [tam, v.ca, v.cb, v.k]);

  const agora = useMemo(() => unidades.map(u => ({ u, e: estadoEm(u, t) })), [unidades, t]);

  // desenho
  useEffect(() => {
    const cv = canvasRef.current;
    if (!cv) return;
    const dpr = window.devicePixelRatio || 1;
    if (cv.width !== Math.round(tam.w * dpr)) { cv.width = Math.round(tam.w * dpr); cv.height = Math.round(tam.h * dpr); }
    const c = cv.getContext("2d");
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    c.clearRect(0, 0, tam.w, tam.h);
    c.fillStyle = "#130e0a";
    c.fillRect(0, 0, tam.w, tam.h);

    // grade: passo de 5, 10, 20... jardas, com 40 px ou mais entre as linhas
    const passo = [2, 5, 10, 20, 50, 100, 200].find(p => p * v.k >= 40) || 500;
    c.lineWidth = 1;
    const [ax0, bx0] = [v.ca - tam.w / 2 / v.k, v.cb - tam.h / 2 / v.k];
    for (let a = Math.floor(ax0 / passo) * passo; a <= ax0 + tam.w / v.k; a += passo) {
      const [x] = tela(a, 0);
      c.strokeStyle = a % (passo * 5) === 0 ? "rgba(237,188,104,.16)" : "rgba(237,188,104,.07)";
      c.beginPath(); c.moveTo(Math.round(x) + 0.5, 0); c.lineTo(Math.round(x) + 0.5, tam.h); c.stroke();
    }
    for (let b = Math.floor(bx0 / passo) * passo; b <= bx0 + tam.h / v.k; b += passo) {
      const [, y] = tela(0, b);
      c.strokeStyle = b % (passo * 5) === 0 ? "rgba(237,188,104,.16)" : "rgba(237,188,104,.07)";
      c.beginPath(); c.moveTo(0, Math.round(y) + 0.5); c.lineTo(tam.w, Math.round(y) + 0.5); c.stroke();
    }
    // escala e norte
    c.fillStyle = "rgba(242,223,186,.75)"; c.strokeStyle = "rgba(242,223,186,.75)"; c.lineWidth = 2;
    c.font = "12px Inter, Segoe UI, Arial, sans-serif";
    const px = passo * v.k;
    c.beginPath(); c.moveTo(14, tam.h - 16); c.lineTo(14 + px, tam.h - 16); c.moveTo(14, tam.h - 20); c.lineTo(14, tam.h - 12);
    c.moveTo(14 + px, tam.h - 20); c.lineTo(14 + px, tam.h - 12); c.stroke();
    c.textAlign = "left"; c.fillText(`${passo} jardas`, 20 + px, tam.h - 12);
    c.textAlign = "center"; c.fillText("N", tam.w - 18, 22);
    c.beginPath(); c.moveTo(tam.w - 18, 28); c.lineTo(tam.w - 23, 40); c.lineTo(tam.w - 13, 40); c.closePath(); c.fill();

    const apagadoFoco = u => foco && u.tipo === "jogador" && u.guid !== foco;

    // rastros
    for (const { u, e } of agora) {
      if (!e || u.tipo === "inimigo" || e.morto) continue;
      const ini = busca(u.T, u.n, t - RASTRO);
      const fim = busca(u.T, u.n, t);
      if (fim < 0) continue;
      c.globalAlpha = apagadoFoco(u) ? 0.12 : 0.4;
      c.strokeStyle = u.cor; c.lineWidth = u.tipo === "chefe" ? 3 : 2; c.lineJoin = "round";
      c.beginPath();
      for (let i = Math.max(0, ini); i <= fim; i++) {
        const [x, y] = tela(-u.Y[i], -u.X[i]);
        if (i === Math.max(0, ini)) c.moveTo(x, y); else c.lineTo(x, y);
      }
      const [xe, ye] = tela(e.a, e.b);
      c.lineTo(xe, ye);
      c.stroke();
    }
    c.globalAlpha = 1;

    // marcas de morte dos jogadores (no lugar onde caíram)
    for (const { u } of agora) {
      if (u.tipo !== "jogador") continue;
      for (const tm of u.mortes) {
        if (tm > t) continue;
        const e = estadoEm(u, tm);
        if (!e) continue;
        const [x, y] = tela(e.a, e.b);
        c.strokeStyle = "#ff5a45"; c.lineWidth = 3; c.globalAlpha = apagadoFoco(u) ? 0.3 : 0.9;
        const m = 7 * z; c.lineWidth = Math.max(1.5, 3 * z);
        c.beginPath(); c.moveTo(x - m, y - m); c.lineTo(x + m, y + m); c.moveTo(x + m, y - m); c.lineTo(x - m, y + m); c.stroke();
      }
    }
    c.globalAlpha = 1;

    // unidades (os nomes vão para uma lista e são postos no fim, sem se sobrepor)
    const rotulos = [], corpos = [];
    for (const { u, e } of agora) {
      if (!e) continue;
      const [x, y] = tela(e.a, e.b);
      let alfa = e.apagado ? 0.35 : 1;
      if (apagadoFoco(u)) alfa *= 0.3;
      c.globalAlpha = alfa;
      if (u.tipo === "inimigo") {
        if (e.morto) {
          c.strokeStyle = "#8a7a66"; c.lineWidth = 2;
          const m = 4 * z;
          c.beginPath(); c.moveTo(x - m, y - m); c.lineTo(x + m, y + m); c.moveTo(x + m, y - m); c.lineTo(x - m, y + m); c.stroke();
        } else {
          c.fillStyle = u.cor; c.strokeStyle = "#1a0f0a"; c.lineWidth = 1.5;
          c.beginPath(); c.arc(x, y, 5 * z, 0, 2 * Math.PI); c.fill(); c.stroke();
        }
        continue;
      }
      const r = (u.tipo === "chefe" ? 12 : 7) * z;
      if (e.morto) {
        c.fillStyle = "#5b524a";
        c.beginPath(); c.arc(x, y, r, 0, 2 * Math.PI); c.fill();
      } else {
        // direção
        const dx = -Math.sin(e.d), dy = -Math.cos(e.d);
        const p = r + (u.tipo === "chefe" ? 9 : 7) * z, ab = 4 * z;
        c.fillStyle = u.cor;
        c.beginPath();
        c.moveTo(x + dx * p, y + dy * p);
        c.lineTo(x + dx * (r + 1) - dy * ab, y + dy * (r + 1) + dx * ab);
        c.lineTo(x + dx * (r + 1) + dy * ab, y + dy * (r + 1) - dx * ab);
        c.closePath(); c.fill();
        // corpo
        c.strokeStyle = "#0d0906"; c.lineWidth = 2;
        c.beginPath(); c.arc(x, y, r, 0, 2 * Math.PI); c.fill(); c.stroke();
        // anel de vida
        const ra = r + 3.5 * z;
        c.strokeStyle = "rgba(0,0,0,.55)"; c.lineWidth = Math.max(1.5, 3 * z);
        c.beginPath(); c.arc(x, y, ra, 0, 2 * Math.PI); c.stroke();
        c.strokeStyle = corVida(e.v);
        c.beginPath(); c.arc(x, y, ra, -Math.PI / 2, -Math.PI / 2 + 2 * Math.PI * Math.max(0, Math.min(100, e.v)) / 100); c.stroke();
        if (u.tipo === "chefe") {
          c.fillStyle = "#fff3d6"; c.font = `bold ${Math.round(13 * z)}px Inter, Segoe UI, Arial, sans-serif`; c.textAlign = "center"; c.textBaseline = "middle";
          c.fillText("☠", x, y + 1); c.textBaseline = "alphabetic";
        }
        if (u.guid === guid) { // você
          c.strokeStyle = "#ffe1a3"; c.lineWidth = 1.5; c.setLineDash([3, 3]);
          c.beginPath(); c.arc(x, y, r + 8 * z, 0, 2 * Math.PI); c.stroke(); c.setLineDash([]);
        }
      }
      corpos.push([x, y, r + 5 * z]);
      rotulos.push({ u, x, y, r, alfa, prio: u.tipo === "chefe" ? 0 : u.guid === guid ? 1 : 2 });
    }
    c.globalAlpha = 1;

    // nomes: tenta embaixo, em cima, à direita e à esquerda; fica onde cobre menos coisa
    const postos = [];
    const sobre = (r1, r2) => Math.max(0, Math.min(r1[2], r2[2]) - Math.max(r1[0], r2[0])) * Math.max(0, Math.min(r1[3], r2[3]) - Math.max(r1[1], r2[1]));
    rotulos.sort((p1, p2) => p1.prio - p2.prio);
    for (const L of rotulos) {
      const chefe = L.u.tipo === "chefe";
      c.font = (chefe ? "600 13px" : "12px") + " Inter, Segoe UI, Arial, sans-serif";
      const w = c.measureText(L.u.nome).width + 4, h = 15, d = L.r + 6 * z;
      const opcoes = [[L.x - w / 2, L.y + d], [L.x - w / 2, L.y - d - h], [L.x + d + 2, L.y - h / 2], [L.x - d - 2 - w, L.y - h / 2]];
      if (chefe) opcoes.unshift(opcoes.splice(1, 1)[0]); // o chefe prefere em cima
      let melhor = null, menor = Infinity;
      for (const [rx, ry] of opcoes) {
        const ret = [rx, ry, rx + w, ry + h];
        let custo = 0;
        for (const p of postos) custo += sobre(ret, p) * 3;
        for (const [cx, cy, cr] of corpos) custo += sobre(ret, [cx - cr, cy - cr, cx + cr, cy + cr]);
        if (rx < 2 || ry < 2 || rx + w > tam.w - 2 || ry + h > tam.h - 2) custo += 1e5;
        if (custo < menor - 0.5) { menor = custo; melhor = ret; }
      }
      postos.push(melhor);
      c.globalAlpha = L.alfa;
      c.textAlign = "left"; c.textBaseline = "middle";
      c.lineWidth = 3; c.strokeStyle = "rgba(10,7,4,.9)";
      c.strokeText(L.u.nome, melhor[0] + 2, melhor[1] + h / 2);
      c.fillStyle = chefe ? "#ffd2c4" : "#f2dfba";
      c.fillText(L.u.nome, melhor[0] + 2, melhor[1] + h / 2);
      c.textBaseline = "alphabetic";
    }
    c.globalAlpha = 1;

    // dica ao passar o mouse
    if (hover) {
      let melhor = null, dist = Math.max(10, 16 * z);
      for (const { u, e } of agora) {
        if (!e) continue;
        const [x, y] = tela(e.a, e.b);
        const d = Math.hypot(x - hover.x, y - hover.y);
        if (d < dist) { dist = d; melhor = { u, e, x, y }; }
      }
      if (melhor) {
        const { u, e } = melhor;
        const linhas = [u.nome, u.tipo === "jogador" ? (rotuloSpec(u.spec, u.classe) || "Jogador") : u.tipo === "chefe" ? "Chefe" : "Inimigo",
          e.morto ? "Morto" : `Vida: ${e.v.toFixed(0)}%`];
        c.font = "12px Inter, Segoe UI, Arial, sans-serif";
        const w = Math.max(...linhas.map(l => c.measureText(l).width)) + 18;
        let bx = melhor.x + 14, by = melhor.y - 10;
        if (bx + w > tam.w - 4) bx = melhor.x - 14 - w;
        if (by + 58 > tam.h - 4) by = tam.h - 62;
        c.fillStyle = "rgba(20,14,9,.95)"; c.strokeStyle = "rgba(237,188,104,.5)"; c.lineWidth = 1;
        c.fillRect(bx, by, w, 58); c.strokeRect(bx + 0.5, by + 0.5, w - 1, 57);
        c.textAlign = "left";
        linhas.forEach((l, i) => { c.fillStyle = i === 0 ? "#ffe1a3" : "#c5b392"; c.fillText(l, bx + 9, by + 17 + i * 17); });
      }
    }
  }, [agora, tam, v.k, v.ca, v.cb, tela, foco, hover, guid, t, z]);

  // zoom na roda do mouse (em volta do cursor) e arrastar para mover
  useEffect(() => {
    const cv = canvasRef.current;
    if (!cv) return;
    const roda = ev => {
      ev.preventDefault();
      const r = cv.getBoundingClientRect();
      const mx = ev.clientX - r.left, my = ev.clientY - r.top;
      setVista(old => {
        const base = old || { ca: auto.ca, cb: auto.cb, zoom: 1 };
        const zoom = Math.max(0.4, Math.min(12, base.zoom * (ev.deltaY < 0 ? 1.18 : 1 / 1.18)));
        const kAntes = auto.k * base.zoom, kDepois = auto.k * zoom;
        const a = base.ca + (mx - tam.w / 2) / kAntes, b = base.cb + (my - tam.h / 2) / kAntes;
        return { ca: a - (mx - tam.w / 2) / kDepois, cb: b - (my - tam.h / 2) / kDepois, zoom };
      });
    };
    cv.addEventListener("wheel", roda, { passive: false });
    return () => cv.removeEventListener("wheel", roda);
  }, [auto, tam]);

  function abaixa(ev) {
    ev.currentTarget.setPointerCapture?.(ev.pointerId);
    arrasto.current = { x: ev.clientX, y: ev.clientY, base: vista || { ca: auto.ca, cb: auto.cb, zoom: 1 }, moveu: false };
  }
  function move(ev) {
    const r = canvasRef.current.getBoundingClientRect();
    setHover({ x: ev.clientX - r.left, y: ev.clientY - r.top });
    const a = arrasto.current;
    if (!a) return;
    const dx = ev.clientX - a.x, dy = ev.clientY - a.y;
    if (Math.abs(dx) + Math.abs(dy) > 3) a.moveu = true;
    const k = auto.k * a.base.zoom;
    setVista({ ca: a.base.ca - dx / k, cb: a.base.cb - dy / k, zoom: a.base.zoom });
  }
  function solta() { arrasto.current = null; }

  function tecla(ev) {
    if (ev.target.tagName === "INPUT" && ev.target.type !== "range") return;
    if (ev.key === " ") { ev.preventDefault(); alternar(); }
    else if (ev.key === "ArrowRight" || ev.key === "ArrowLeft") {
      ev.preventDefault();
      const d = (ev.shiftKey ? 1 : 5) * (ev.key === "ArrowRight" ? 1 : -1);
      setT(x => Math.max(0, Math.min(duracao, x + d)));
    }
  }
  function alternar() {
    if (!tocando && tRef.current >= duracao - 0.05) setT(0);
    setTocando(x => !x);
  }

  const vidaChefe = vidaDoChefe(chefe, t);
  const linhasMedidor = medidor[medida].map(m => {
    const i = Math.floor(t), n = m.arr.length;
    const total = i >= n ? m.acum[n] : m.acum[i] + m.arr[i] * (t - i);
    return { ...m, total };
  }).filter(m => m.total > 0).sort((a, b) => b.total - a.total);
  const topoMedidor = linhasMedidor.length ? linhasMedidor[0].total : 1;
  const somaMedidor = linhasMedidor.reduce((a, m) => a + m.total, 0);
  const recentes = eventos.filter(e => e.t <= t && e.t > t - 8).slice(-9).reverse();
  const porGuid = useMemo(() => Object.fromEntries(unidades.map(u => [u.guid, u])), [unidades]);
  const jogadores = unidades.filter(u => u.tipo === "jogador");
  const vivos = agora.filter(({ u, e }) => u.tipo === "jogador" && e && !e.morto).length;

  return (
    <section className="sec replay" onKeyDown={tecla}>
      <p className="chamada">Replay</p>
      <h2>{luta.nome}{luta.tentativa > 1 ? ` (${luta.tentativa}ª tentativa)` : ""}</h2>
      <div className="rp-topo">
        <div className="rp-chefe">
          <span>{luta.chefe ? luta.chefe.nome : luta.nome}</span>
          <div className="rp-barra"><i style={{ width: `${vidaChefe ?? 100}%` }}/></div>
          <b>{vidaChefe === null ? "—" : `${vidaChefe.toFixed(1)}%`}</b>
        </div>
        <div className="rp-vivos">{vivos}/{jogadores.length} vivos</div>
      </div>
      <div className="rp-corpo">
        <div className="rp-esq">
        <div className="rp-mapa" ref={caixaRef}>
          <canvas ref={canvasRef} style={{ width: tam.w, height: tam.h }} tabIndex={0}
            aria-label={`Mapa da luta contra ${luta.nome}, em ${mmss(t)}`}
            onPointerDown={abaixa} onPointerMove={move} onPointerUp={solta} onPointerCancel={solta}
            onPointerLeave={() => { setHover(null); }}
            onDoubleClick={() => setVista(null)}/>
          {vista && <button type="button" className="rp-enquadrar" onClick={() => setVista(null)}>Enquadrar a luta</button>}
        </div>
        <div className="rp-controles">
          <button type="button" className="rp-play" onClick={alternar} aria-label={tocando ? "Pausar" : "Tocar"}>{tocando ? "❚❚" : "▶"}</button>
          <input type="range" min={0} max={duracao} step={0.1} value={t} aria-label="Tempo da luta"
            onChange={e => { setT(+e.target.value); }}/>
          <span className="rp-tempo">{mmss(t)} / {mmss(duracao)}</span>
          <div className="rp-vel" role="group" aria-label="Velocidade">
            {VELOCIDADES.map(x => <button key={x} type="button" aria-pressed={vel === x} onClick={() => setVel(x)}>{String(x).replace(".", ",")}x</button>)}
          </div>
          <label className="rp-tam">Tamanho
            <input type="range" min={0.4} max={2.5} step={0.1} value={z} onChange={e => setZ(+e.target.value)} aria-label="Tamanho das bolinhas"/>
            <span>{Math.round(z * 100)}%</span>
          </label>
        </div>
        <div className="rp-medidor">
          <div className="rp-med-topo">
            <div className="rp-med-abas" role="group" aria-label="O que medir">
              <button type="button" aria-pressed={medida === "dano"} onClick={() => setMedida("dano")}>Dano</button>
              <button type="button" aria-pressed={medida === "cura"} onClick={() => setMedida("cura")}>Cura</button>
            </div>
            <span>{num(somaMedidor)} {medida === "dano" ? "de dano" : "de cura"} · {num(somaMedidor / Math.max(1, t))}/s do grupo</span>
          </div>
          {linhasMedidor.length ? (
            <ol className={"rp-med-lista" + (linhasMedidor.length > 10 ? " varias" : "")}>
              {linhasMedidor.map((m, i) => (
                <li key={m.guid} className={(m.guid === guid ? "eu " : "") + (foco && foco !== m.guid ? "apagado" : "")}>
                  <i style={{ width: `${100 * m.total / topoMedidor}%`, background: m.cor }}/>
                  <IconeClasse classe={m.classe} spec={m.spec} cor={m.cor}/>
                  <span className="n">{i + 1}. {m.nome}</span>
                  <span className="v">{num(m.total)} <small>({num(m.total / Math.max(1, t))}/s)</small></span>
                </li>
              ))}
            </ol>
          ) : <p className="nota">{medida === "dano" ? "Nenhum dano até aqui." : "Nenhuma cura até aqui."}</p>}
        </div>
        </div>
        <aside className="rp-lado">
          <p className="rp-tit">Agora</p>
          {recentes.length ? (
            <ul className="rp-eventos">
              {recentes.map((ev, i) => {
                const u = porGuid[ev.guid];
                const nome = u ? u.nome : nomeCurto(est.nomes[ev.guid] || "?");
                return (
                  <li key={`${ev.t}-${i}`} className={ev.morte ? "rp-morte" : undefined}>
                    <small>{mmss(ev.t)}</small>
                    <span style={{ color: u ? u.cor : undefined }}>{nome}</span>
                    {ev.morte ? <b>morreu</b> : <span className="chips"><span><IconeChip h={ev.h}/>{ev.h.nome}</span></span>}
                  </li>
                );
              })}
            </ul>
          ) : <p className="nota">Nada nos últimos 8 segundos.</p>}
        </aside>
      </div>
      <div className="rp-legenda">
        {jogadores.map(u => (
          <button key={u.guid} type="button" aria-pressed={foco === u.guid} onClick={() => setFoco(f => f === u.guid ? null : u.guid)}>
            <i style={{ background: u.cor }}/>{u.nome}<small>{rotuloSpec(u.spec, u.classe)}</small>
          </button>
        ))}
        <span><i className="chefe"/>Chefe</span>
        <span><i className="add"/>Inimigos</span>
        <span><i className="x">✕</i>Morte</span>
      </div>
      <p className="nota">Visto de cima, com o norte para cima. As posições vêm do registro avançado: cada um aparece quando entra no log (golpe, cura, magia), e o movimento entre um ponto e outro é ligado em linha reta. Pontos apagados estão há mais de 3 segundos sem posição. Roda do mouse: zoom; arrastar: mover; clique duplo: enquadrar de novo. Espaço toca e pausa; as setas andam 5 segundos (com Shift, 1). Clique num nome para destacar o jogador. O medidor soma o dano (ou a cura efetiva) de cada um até o momento do replay; por segundo = pelo tempo de luta até ali.</p>
    </section>
  );
}

// Ícones, nomes, tooltips e cor de cada magia, vindos do Wowhead (dataEnv 16 = WoW Forever).
// Guarda tudo no localStorage para não buscar de novo, e avisa os componentes quando algo chega.
import { useEffect, useSyncExternalStore } from "react";

const WH_CACHE = "wh-cache-forever-v1";
export const ICONES = "https://wow.zamimg.com/images/wow/icons";

let cache = null;
const pendente = {};
const ouvintes = new Set();
let versao = 0;

function dados() {
  if (cache) return cache;
  cache = {};
  try { cache = JSON.parse(localStorage.getItem(WH_CACHE) || "{}"); } catch (e) {}
  return cache;
}
function salvar() {
  try { localStorage.setItem(WH_CACHE, JSON.stringify(cache)); } catch (e) {}
}
function avisar() {
  versao++;
  for (const f of ouvintes) f();
}
const assinar = f => { ouvintes.add(f); return () => ouvintes.delete(f); };

export function lerMagia(id) {
  if (!id || typeof window === "undefined") return null;
  return dados()[id] || null;
}

// Cor que mais se destaca no ícone: média ponderada pelos pixels mais vivos, sem a moldura
function realce(r, g, b) {
  r /= 255; g /= 255; b /= 255;
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, d = mx - mn;
  let hue = 0, s = 0;
  if (d) {
    s = d / (1 - Math.abs(2 * l - 1));
    hue = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
    hue = (hue * 60 + 360) % 360;
  }
  if (s < 0.12) return `hsl(${Math.round(hue)} 8% 62%)`;
  return `hsl(${Math.round(hue)} ${Math.round(Math.max(s, 0.5) * 100)}% ${Math.round(Math.min(Math.max(l, 0.46), 0.6) * 100)}%)`;
}

function corDoIcone(url) {
  return new Promise(res => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      try {
        const S = 24, c = document.createElement("canvas");
        c.width = c.height = S;
        const x = c.getContext("2d");
        x.drawImage(img, 0, 0, S, S);
        const px = x.getImageData(3, 3, S - 6, S - 6).data;
        let r = 0, g = 0, b = 0, w = 0;
        for (let i = 0; i < px.length; i += 4) {
          const mx = Math.max(px[i], px[i + 1], px[i + 2]), mn = Math.min(px[i], px[i + 1], px[i + 2]);
          const p = (mx ? (mx - mn) / mx : 0) ** 2 * (mx / 255) + 0.001;
          r += px[i] * p; g += px[i + 1] * p; b += px[i + 2] * p; w += p;
        }
        res(realce(r / w, g / w, b / w));
      } catch (e) { res(null); }
    };
    img.onerror = () => res(null);
    img.src = url;
  });
}

export function buscarMagia(id) {
  if (!id) return;
  const c = dados();
  if (c[id] && c[id].cor !== undefined) return;
  if (pendente[id]) return;
  pendente[id] = (c[id] ? Promise.resolve(c[id]) :
    fetch(`https://nether.wowhead.com/tooltip/spell/${id}?dataEnv=16&locale=0`)
      .then(r => r.ok ? r.json() : null)
      .then(j => {
        if (!j || !j.icon || !/^[a-z0-9_]+$/i.test(j.icon)) return null;
        const d = {icon: j.icon, nome: String(j.name || ""), html: String(j.tooltip || "")};
        c[id] = d;
        salvar();
        avisar();
        return d;
      }))
    .then(async d => {
      if (!d || d.cor) return;
      d.cor = await corDoIcone(`${ICONES}/medium/${d.icon}.jpg`);
      c[id] = {...d};
      salvar();
      avisar();
    })
    .catch(() => null);
}

// Dados do Wowhead para uma magia; o componente redesenha quando chegam
export function useMagia(id) {
  useSyncExternalStore(assinar, () => versao, () => 0);
  useEffect(() => { buscarMagia(id); }, [id]);
  return lerMagia(id);
}

// ---------- itens (ficha do personagem): ícone, nome, qualidade e tooltip
const WH_ITENS = "wh-itens-forever-v1";
let itens = null;
const pendItem = {};
function dadosItens() {
  if (itens) return itens;
  itens = {};
  try { itens = JSON.parse(localStorage.getItem(WH_ITENS) || "{}"); } catch (e) {}
  return itens;
}
export function lerItem(id) {
  if (!id || typeof window === "undefined") return null;
  return dadosItens()[id] || null;
}
export function buscarItem(id) {
  if (!id || typeof window === "undefined") return;
  const c = dadosItens();
  if (c[id] || pendItem[id]) return;
  pendItem[id] = fetch(`https://nether.wowhead.com/tooltip/item/${id}?dataEnv=16&locale=0`)
    .then(r => r.ok ? r.json() : null)
    .then(j => {
      if (!j) return;
      c[id] = { icon: /^[a-z0-9_]+$/i.test(j.icon || "") ? j.icon : null, nome: String(j.name || ""),
        q: Number(j.quality) || 1, html: String(j.tooltip || "") };
      try { localStorage.setItem(WH_ITENS, JSON.stringify(c)); } catch (e) {}
      avisar();
    })
    .catch(() => null);
}
export function useItem(id) {
  useSyncExternalStore(assinar, () => versao, () => 0);
  useEffect(() => { buscarItem(id); }, [id]);
  return lerItem(id);
}

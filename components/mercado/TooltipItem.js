"use client";
// Tooltip do item ao passar o mouse (dados do Wowhead, WoW Forever), no idioma escolhido para os nomes.
// Vale para qualquer elemento com data-item="<id>" na página.
import { useEffect, useRef } from "react";
import { copiaSegura } from "@/components/Tooltip";

const cache = new Map(); // "id:locale" -> { icon, html } ou null

function buscar(id, pt) {
  const chave = `${id}:${pt ? 8 : 0}`;
  if (!cache.has(chave)) {
    cache.set(chave, fetch(`https://nether.wowhead.com/tooltip/item/${id}?dataEnv=16&locale=${pt ? 8 : 0}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => (j && j.tooltip ? { icon: /^[a-z0-9_]+$/i.test(j.icon || "") ? j.icon : null, html: String(j.tooltip) } : null))
      .then((d) => (d || !pt ? d : buscar(id, false))) // sem tradução: usa o inglês
      .catch(() => null));
  }
  return cache.get(chave);
}

export default function TooltipItem() {
  const ref = useRef(null);

  useEffect(() => {
    const tip = ref.current;
    let atual = null;
    const posicionar = (x0, y0) => {
      const x = Math.max(56, Math.min(x0 + 60, innerWidth - tip.offsetWidth - 8));
      const y = Math.min(y0 + 16, innerHeight - tip.offsetHeight - 8);
      tip.style.left = Math.max(8, x) + "px";
      tip.style.top = Math.max(8, y) + "px";
    };
    let ultimo = [0, 0];
    const entra = async (e) => {
      const el = e.target.closest && e.target.closest("[data-item]");
      if (!el || el === atual) return;
      atual = el;
      ultimo = [e.clientX, e.clientY];
      const d = await buscar(el.dataset.item, document.documentElement.dataset.nomes === "pt");
      if (atual !== el || !d) return;
      tip.replaceChildren();
      if (d.icon) {
        const ico = document.createElement("div");
        ico.className = "tip-ico";
        ico.style.backgroundImage = `url(https://wow.zamimg.com/images/wow/icons/large/${d.icon}.jpg)`;
        tip.appendChild(ico);
      }
      copiaSegura(new DOMParser().parseFromString(d.html, "text/html").body, tip);
      tip.style.display = "block";
      posicionar(...ultimo);
    };
    const move = (e) => { ultimo = [e.clientX, e.clientY]; if (tip.style.display === "block") posicionar(e.clientX, e.clientY); };
    const sai = (e) => {
      const el = e.target.closest && e.target.closest("[data-item]");
      if (el && !el.contains(e.relatedTarget)) { atual = null; tip.style.display = "none"; }
    };
    document.addEventListener("mouseover", entra);
    document.addEventListener("mousemove", move);
    document.addEventListener("mouseout", sai);
    return () => {
      document.removeEventListener("mouseover", entra);
      document.removeEventListener("mousemove", move);
      document.removeEventListener("mouseout", sai);
    };
  }, []);

  return <div id="tip" ref={ref}/>;
}

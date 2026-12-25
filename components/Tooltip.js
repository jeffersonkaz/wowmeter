"use client";
// Tooltip no estilo do Wowhead ao passar o mouse sobre uma habilidade.
import { useEffect, useRef } from "react";
import { lerMagia, lerItem, ICONES } from "@/lib/wowhead";

// Recria o HTML do tooltip do Wowhead só com tags e classes permitidas (nada de scripts, links ou atributos)
const TAGS_OK = new Set(["TABLE", "TBODY", "TR", "TD", "TH", "B", "DIV", "SPAN", "BR", "SMALL"]);
const CLASSES_OK = new Set(["q", "q0", "q1", "q2", "q3", "q4", "q5", "q6", "q7", "whtt-name", "wowhead-tooltip-requirements",
  "moneygold", "moneysilver", "moneycopper", "whtt-sellprice", "indent"]);
export function copiaSegura(origem, destino) {
  for (const n of origem.childNodes) {
    if (n.nodeType === 3) { destino.appendChild(document.createTextNode(n.textContent)); continue; }
    if (n.nodeType !== 1) continue;
    const tag = n.tagName === "A" ? "SPAN" : n.tagName;
    if (!TAGS_OK.has(tag)) { copiaSegura(n, destino); continue; }
    const el = document.createElement(tag);
    for (const c of n.classList) if (CLASSES_OK.has(c)) el.classList.add(c);
    copiaSegura(n, el);
    destino.appendChild(el);
  }
}

export default function Tooltip() {
  const ref = useRef(null);

  useEffect(() => {
    const tip = ref.current;
    const posicionar = e => {
      const x = Math.max(56, Math.min(e.clientX + 60, innerWidth - tip.offsetWidth - 8));
      const y = Math.min(e.clientY + 16, innerHeight - tip.offsetHeight - 8);
      tip.style.left = Math.max(8, x) + "px";
      tip.style.top = Math.max(8, y) + "px";
    };
    const entra = e => {
      const hab = e.target.closest && e.target.closest(".hab[data-spell], .hab[data-item]");
      if (!hab) return;
      const d = hab.dataset.item ? lerItem(hab.dataset.item) : lerMagia(hab.dataset.spell);
      if (!d) return;
      tip.replaceChildren();
      const ico = document.createElement("div");
      ico.className = "tip-ico";
      if (d.icon) {
        ico.style.backgroundImage = `url(${ICONES}/large/${d.icon}.jpg)`;
        tip.appendChild(ico);
      }
      if (d.html) copiaSegura(new DOMParser().parseFromString(d.html, "text/html").body, tip);
      else { const b = document.createElement("b"); b.className = "whtt-name"; b.textContent = d.nome; tip.appendChild(b); }
      tip.style.display = "block";
      posicionar(e);
    };
    const move = e => { if (tip.style.display === "block") posicionar(e); };
    const sai = e => {
      const hab = e.target.closest && e.target.closest(".hab[data-spell], .hab[data-item]");
      if (hab && !hab.contains(e.relatedTarget)) tip.style.display = "none";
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

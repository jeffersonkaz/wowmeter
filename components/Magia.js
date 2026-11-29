"use client";
// Peças visuais de uma habilidade: ícone (do Wowhead, com reserva por escola), nome com link e cor.
import { useState } from "react";
import { corEscola, comWowhead, glifoDe, ICONE_BRANCO } from "@/lib/formato";
import { useMagia, ICONES } from "@/lib/wowhead";

// Cor da habilidade: a do ícone do Wowhead quando já foi calculada, senão a da escola
export function useCor(h) {
  const d = useMagia(comWowhead(h) ? h.spellId : 0);
  return (d && d.cor) || corEscola(h);
}

function urlIcone(h, d) {
  if (h.tipo === "melee") return ICONE_BRANCO;
  return d ? `${ICONES}/medium/${d.icon}.jpg` : null;
}

function Glifo({ h }) {
  const nome = h.tipo === "melee" ? "espada" : glifoDe(h);
  return <svg viewBox="0 0 24 24"><use href={`#g-${nome}`}/></svg>;
}

// Imagem que só aparece depois de carregar; até lá fica o glifo
function Imagem({ src, onOk }) {
  if (!src) return <img alt=""/>;
  return <img key={src} alt="" src={src} onLoad={onOk} onError={() => {}}/>;
}

export function Icone({ h, cor }) {
  const d = useMagia(comWowhead(h) ? h.spellId : 0);
  const src = urlIcone(h, d);
  const [ok, setOk] = useState(null);
  const carregou = ok === src && !!src;
  const classe = ["ico", carregou && "img", h.tipo === "melee" && "branco"].filter(Boolean).join(" ");
  return (
    <span className={classe} style={{"--c": cor}}>
      <Glifo h={h}/>
      <Imagem src={src} onOk={() => setOk(src)}/>
    </span>
  );
}

export function IconeChip({ h }) {
  const d = useMagia(comWowhead(h) ? h.spellId : 0);
  const src = urlIcone(h, d);
  const [ok, setOk] = useState(null);
  const carregou = ok === src && !!src;
  const classe = [carregou && "img", h.tipo === "melee" && "branco"].filter(Boolean).join(" ");
  return (
    <i className={classe || undefined}>
      <Glifo h={h}/>
      <Imagem src={src} onOk={() => setOk(src)}/>
    </i>
  );
}

export function CelulaNome({ h, cor }) {
  const wh = comWowhead(h);
  return (
    <td>
      <div className="hab" data-spell={wh ? h.spellId : undefined}>
        <Icone h={h} cor={cor}/>
        <div>
          {h.spellId
            ? <a className="wh" target="_blank" rel="noopener" href={`https://www.wowhead.com/forever/spell=${h.spellId}`}>{h.nome}</a>
            : h.nome}
        </div>
      </div>
    </td>
  );
}

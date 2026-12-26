"use client";
// Ícone de um item nas tabelas de receitas. Sem ícone no banco (item novo que a API da Blizzard ainda não
// publica e o coletor ainda não consertou), busca no Wowhead do Forever pelo navegador e guarda no aparelho.
import { iconeLongo } from "@/lib/mercado";
import { useItem, ICONES } from "@/lib/wowhead";

const VAZIO = `${ICONES}/medium/inv_misc_questionmark.jpg`;

function DoWowhead({ id, tam }) {
  const d = useItem(id);
  return <img className="ico-item" src={d && d.icon ? `${ICONES}/medium/${d.icon}.jpg` : VAZIO} alt="" width={tam} height={tam} loading="lazy"/>;
}

export default function IconeReceita({ ic, id, tam = 24 }) {
  const src = iconeLongo(ic);
  if (src || !id) return <img className="ico-item" src={src || VAZIO} alt="" width={tam} height={tam} loading="lazy"/>;
  return <DoWowhead id={id} tam={tam}/>;
}

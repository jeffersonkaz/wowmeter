"use client";
// Peças comuns às abas: número em destaque, barra de composição e cabeçalho de tabela.
import { pct, fpct } from "@/lib/formato";
import { useCor, IconeChip } from "./Magia";

export function Fig({ rotulo, valor, detalhe }) {
  return (
    <div className="fig1">
      <dt>{rotulo}</dt>
      <dd>{valor}</dd>
      {detalhe ? <small>{detalhe}</small> : null}
    </div>
  );
}

export function Vazio({ children }) {
  return <div className="fig1"><dd className="vazio">{children}</dd></div>;
}

function Fatia({ h, valor, total }) {
  const cor = useCor(h);
  return <span title={`${h.nome}: ${fpct(pct(valor, total))}`} style={{"--c": cor, width: `${pct(valor, total)}%`}}/>;
}

function Chip({ h, valor, total }) {
  const cor = useCor(h);
  return <span style={{"--c": cor}}><IconeChip h={h}/>{h.nome} {fpct(pct(valor, total))}</span>;
}

// Barra colorida "de onde vem" + legenda com os 10 maiores
export function Composicao({ itens, valorDe, total, rotulo }) {
  const fatias = itens.filter(h => valorDe(h) > 0);
  return (
    <>
      <div className="comp" role="img" aria-label={rotulo}>
        {fatias.map(h => <Fatia key={h.nome + h.tipo} h={h} valor={valorDe(h)} total={total}/>)}
      </div>
      <div className="chips">
        {fatias.slice(0, 10).map(h => <Chip key={h.nome + h.tipo} h={h} valor={valorDe(h)} total={total}/>)}
      </div>
    </>
  );
}

// esq: índices das colunas de texto (o título fica à esquerda, como o conteúdo)
export function Cabeca({ colunas, esq = [] }) {
  return <thead><tr>{colunas.map((c, i) => <th key={c} className={esq.includes(i) ? "esq" : undefined}>{c}</th>)}</tr></thead>;
}

// Barrinha amarela do crítico ao lado da porcentagem
export function BarraCrit({ valor }) {
  const largura = valor === null ? 0 : Math.min(100, valor);
  return <span className="barra">{fpct(valor)}<i style={{width: `${largura * 0.4}px`}}/></span>;
}

"use client";
// Aba Ficha: atributos, equipamento, talentos e auras do jogador no início da luta contra o chefe
// (o log grava isso em cada ENCOUNTER_START; no "tudo" e no "trash" vale a última ficha).
import { useState } from "react";
import { num, nomeCurto } from "@/lib/formato";
import { useItem, useMagia, ICONES } from "@/lib/wowhead";
import { Fig } from "./Pecas";

const COR_Q = ["#9d9d9d", "#ffffff", "#1eff00", "#0070dd", "#a335ee", "#ff8000", "#e6cc80", "#00ccff"];

function Item({ it }) {
  const d = useItem(it.id);
  const [ok, setOk] = useState(false);
  const src = d && d.icon ? `${ICONES}/medium/${d.icon}.jpg` : null;
  return (
    <li className="item">
      <span className="slot">{it.slot}</span>
      <div className="hab" data-item={it.id}>
        <span className={"ico" + (ok && src ? " img" : "")} style={{ "--c": "#4a3a26" }}>
          <svg viewBox="0 0 24 24"><use href="#g-escudo"/></svg>
          {src && <img alt="" src={src} onLoad={() => setOk(true)}/>}
        </span>
        <div>
          <a className="wh" target="_blank" rel="noopener" href={`https://www.wowhead.com/forever/item=${it.id}`}
            style={{ color: d ? COR_Q[d.q] || undefined : undefined }}>{d ? d.nome : `Item ${it.id}`}</a>
          <small>nível {it.nivel}{it.encantos.length ? " · encantado" : ""}{it.gemas.length ? ` · ${it.gemas.length} gema(s)` : ""}</small>
        </div>
      </div>
    </li>
  );
}

function AuraIcone({ a }) {
  const d = useMagia(a.spellId);
  return (
    <span className="aura-ico hab" data-spell={a.spellId} title={d ? d.nome : ""}>
      {d ? <img alt={d.nome} src={`${ICONES}/medium/${d.icon}.jpg`}/> : <i/>}
      {a.acumulos > 1 && <b>{a.acumulos}</b>}
    </span>
  );
}

export default function PainelFicha({ est, luta, j }) {
  const f = (luta && est.fichas[luta.chave] && est.fichas[luta.chave][j.guid]) || est.fichas.ultima[j.guid];
  if (!f) return <p className="nota">O log só grava a ficha (atributos e equipamento) no começo de cada luta contra chefe. {nomeCurto(j.nome)} não estava em nenhuma luta contra chefe neste log.</p>;
  const nivelMedio = f.itens.length ? f.itens.reduce((s, i) => s + i.nivel, 0) / f.itens.filter(i => i.slot !== "Camisa" && i.slot !== "Tabardo").length : 0;
  const pontos = f.talentos.reduce((s, t) => s + t.pontos, 0);
  return (
    <>
      <p className="nota">{luta && est.fichas[luta.chave] && est.fichas[luta.chave][j.guid] ? `No começo de ${luta.nome}.` : "A última ficha gravada no log (no começo de uma luta contra chefe)."}</p>
      <dl className="faixa">
        <Fig rotulo="Força" valor={num(f.forca)}/>
        <Fig rotulo="Agilidade" valor={num(f.agilidade)}/>
        <Fig rotulo="Vigor" valor={num(f.vigor)}/>
        <Fig rotulo="Intelecto" valor={num(f.intelecto)}/>
        <Fig rotulo="Espírito" valor={num(f.espirito)}/>
        <Fig rotulo="Armadura" valor={num(f.armadura)}/>
        <Fig rotulo="Índice de crítico" valor={num(Math.max(f.critCorpo, f.critMagia, f.critDistancia))} detalhe={`corpo ${f.critCorpo} · distância ${f.critDistancia} · magia ${f.critMagia}`}/>
        <Fig rotulo="Defesa" valor={num(f.esquiva + f.aparo + f.bloqueio)} detalhe={`esquiva ${f.esquiva} · aparo ${f.aparo} · bloqueio ${f.bloqueio}`}/>
      </dl>

      <section className="sec">
        <p className="chamada">Equipamento</p>
        <h2>{f.itens.length} itens · nível médio {Math.round(nivelMedio)}</h2>
        <ul className="itens">{f.itens.map((it, i) => <Item key={i} it={it}/>)}</ul>
      </section>

      <section className="sec">
        <p className="chamada">Talentos e auras</p>
        <h2>{pontos} pontos de talento</h2>
        <p className="nota">O log traz os talentos como números internos do jogo (nós da árvore e pontos em cada um): {f.talentos.length} talentos com pontos.</p>
        {f.auras.length > 0 && <>
          <p className="nota">Auras ativas no começo da luta:</p>
          <div className="auras-ini">{f.auras.map((a, i) => <AuraIcone key={i} a={a}/>)}</div>
        </>}
      </section>
    </>
  );
}

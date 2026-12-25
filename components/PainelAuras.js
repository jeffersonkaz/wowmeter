"use client";
// Aba Auras: quanto tempo cada buff ficou em você e cada debuff seu ficou nos inimigos.
import { num, fpct } from "@/lib/formato";
import { aurasDe } from "@/lib/parser";
import { useCor, CelulaNome } from "./Magia";
import { Cabeca } from "./Pecas";

function Linha({ a }) {
  const cor = useCor(a);
  return (
    <tr className="lin" style={{ "--c": cor, "--w": `${Math.min(100, a.pct).toFixed(1)}%` }}>
      <CelulaNome h={a} cor={cor}/>
      <td>{fpct(a.pct)}</td>
      <td>{Math.round(a.tempo)} s</td>
      <td>{num(a.vezes)}</td>
    </tr>
  );
}

function Tabela({ titulo, chamada, lista, vazio, nota }) {
  return (
    <section className="sec">
      <p className="chamada">{chamada}</p>
      <h2>{titulo}</h2>
      {lista.length ? (
        <div className="scroll">
          <table>
            <Cabeca colunas={["Aura", "% do tempo", "Tempo", "Vezes"]}/>
            <tbody>{lista.map(a => <Linha key={a.spellId + a.nome} a={a}/>)}</tbody>
          </table>
        </div>
      ) : <p className="nota">{vazio}</p>}
      {nota && <p className="nota">{nota}</p>}
    </section>
  );
}

export default function PainelAuras({ est, chave, luta, j }) {
  const a = aurasDe(est, chave, j.guid);
  const base = luta ? "da luta" : chave === "trash" ? "fora dos chefes" : "do log";
  return (
    <>
      <Tabela chamada="Nos inimigos" titulo="Seus debuffs nos inimigos" lista={a.aplicado}
        vazio="Nenhum debuff seu nos inimigos aqui."
        nota={`% do tempo ${base} com o debuff em pelo menos um inimigo (Flame Shock, Stormstrike, maldições...).`}/>
      <Tabela chamada="Em você" titulo="Buffs em você" lista={a.buff} vazio="Nenhum buff registrado aqui."
        nota={`% do tempo ${base} com o buff ativo. Buffs postos antes do começo do log não aparecem até serem renovados.`}/>
    </>
  );
}

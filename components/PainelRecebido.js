"use client";
// Aba Recebido: o dano que o jogador levou, por golpe e por quem, a defesa contra corpo a corpo
// e os debuffs que pegaram nele.
import { num, pct, fpct, nomeCurto } from "@/lib/formato";
import { aurasDe } from "@/lib/parser";
import { useCor, CelulaNome } from "./Magia";
import { Fig, Vazio, Cabeca } from "./Pecas";

const golpes = n => `${num(n)} ${n === 1 ? "golpe" : "golpes"}`;

function LinhaGolpe({ r, total, maior }) {
  const cor = useCor(r);
  const w = maior ? Math.max(1, 100 * r.total / maior) : 0;
  const quem = Object.entries(r.de).sort((a, b) => b[1] - a[1]);
  return (
    <tr className="lin" style={{ "--c": cor, "--w": `${w.toFixed(1)}%` }}>
      <CelulaNome h={r} cor={cor}/>
      <td className="esq">{quem.slice(0, 2).map(([n]) => nomeCurto(n)).join(", ")}{quem.length > 2 ? ` +${quem.length - 2}` : ""}</td>
      <td>{num(r.n)}</td>
      <td>{fpct(pct(r.crit, r.n))}</td>
      <td>{num(r.max)}</td>
      <td>{r.absorvido ? num(r.absorvido) : "—"}</td>
      <td>{num(r.total)}</td>
      <td>{fpct(pct(r.total, total))}</td>
    </tr>
  );
}

function LinhaDebuff({ a }) {
  const cor = useCor(a);
  const quem = Object.keys(a.de);
  return (
    <tr className="lin" style={{ "--c": cor, "--w": "0%" }}>
      <CelulaNome h={a} cor={cor}/>
      <td className="esq">{quem.slice(0, 2).map(nomeCurto).join(", ")}{quem.length > 2 ? ` +${quem.length - 2}` : ""}</td>
      <td>{num(a.vezes)}</td>
      <td>{Math.round(a.tempo)} s</td>
      <td>{fpct(a.pct)}</td>
    </tr>
  );
}

export default function PainelRecebido({ est, chave, j }) {
  const golpesLista = Object.values(j.recebido).sort((a, b) => b.total - a.total);
  const total = j.danoRecebido;
  const maior = golpesLista.length ? golpesLista[0].total : 0;
  const c = j.contra;
  const debuffs = aurasDe(est, chave, j.guid).debuff;
  const maiorGolpe = golpesLista.reduce((m, r) => r.max > m.max ? { max: r.max, nome: r.nome } : m, { max: 0, nome: "" });
  const mortes = est.mortes.filter(m => m.guid === j.guid && (chave === "tudo" || (chave === "trash" ? !m.luta : m.luta === chave)));

  return (
    <>
      <dl className="faixa">
        <Fig rotulo="Dano recebido" valor={num(total)} detalhe={`${num(golpesLista.reduce((s, r) => s + r.n, 0))} golpes`}/>
        <Fig rotulo="Cura recebida" valor={num(j.curaRecebida)} detalhe="efetiva, de todos"/>
        <Fig rotulo="Maior golpe" valor={maiorGolpe.max ? num(maiorGolpe.max) : "—"} detalhe={maiorGolpe.nome}/>
        <Fig rotulo="Mortes" valor={mortes.length || "0"} detalhe={mortes.length ? "veja a aba Mortes" : "não morreu"}/>
        <Fig rotulo="Debuffs que pegaram" valor={num(debuffs.reduce((s, a) => s + a.vezes, 0))} detalhe={`${debuffs.length} diferentes`}/>
      </dl>

      <section className="sec">
        <p className="chamada">Dano recebido</p>
        <h2>O que bateu em você</h2>
        {golpesLista.length ? (
          <div className="scroll">
            <table>
              <Cabeca colunas={["Golpe", "De quem", "Vezes", "Crítico", "Maior", "Absorvido", "Total", "% do total"]} esq={[1]}/>
              <tbody>{golpesLista.map(r => <LinhaGolpe key={r.nome + r.tipo} r={r} total={total} maior={maior}/>)}</tbody>
            </table>
          </div>
        ) : <p className="nota">Nenhum dano recebido aqui.</p>}
        <p className="nota">Absorvido: a parte do golpe que um escudo segurou (não entra no total).</p>
      </section>

      <section className="sec" id="defesa-sec">
        <p className="chamada">Defesa</p>
        <h2>Contra você (corpo a corpo)</h2>
        <dl className="faixa" id="defesa">
          {c.tent ? <>
            <Fig rotulo="Golpes recebidos" valor={num(c.tent)} detalhe="corpo a corpo"/>
            <Fig rotulo="Inimigo errou" valor={fpct(pct(c.miss, c.tent))} detalhe={golpes(c.miss)}/>
            <Fig rotulo="Esquiva" valor={fpct(pct(c.dodge, c.tent))} detalhe={golpes(c.dodge)}/>
            <Fig rotulo="Aparo" valor={fpct(pct(c.parry, c.tent))} detalhe={golpes(c.parry)}/>
            <Fig rotulo="Bloqueio" valor={fpct(pct(c.block + c.bloqParcial, c.tent))} detalhe="total ou parcial"/>
            <Fig rotulo="Crítico sofrido" valor={fpct(pct(c.crit, c.acertos))} detalhe={golpes(c.crit)}/>
          </> : <Vazio>Nenhum golpe corpo a corpo recebido aqui.</Vazio>}
        </dl>
      </section>

      <section className="sec">
        <p className="chamada">Debuffs</p>
        <h2>Debuffs que pegaram em você</h2>
        {debuffs.length ? (
          <div className="scroll">
            <table>
              <Cabeca colunas={["Debuff", "De quem", "Vezes", "Tempo", "% do tempo"]} esq={[1]}/>
              <tbody>{debuffs.map(a => <LinhaDebuff key={a.spellId + a.nome} a={a}/>)}</tbody>
            </table>
          </div>
        ) : <p className="nota">Nenhum debuff aqui.</p>}
      </section>
    </>
  );
}

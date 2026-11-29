"use client";
import { num, pct, fpct, nomeCurto, hora, minutos, totalDano } from "@/lib/formato";
import { useCor, CelulaNome } from "./Magia";
import { Fig, Vazio, Composicao, Cabeca, BarraCrit } from "./Pecas";

const golpes = n => `${num(n)} ${n === 1 ? "golpe" : "golpes"}`;

function LinhaHab({ h, total, maior }) {
  const cor = useCor(h);
  const critPct = pct(h.crit, h.acertos);
  const w = maior ? Math.max(1, 100 * h.dano / maior) : 0;
  const falha = k => {
    const v = pct(h[k], h.tent);
    return <td className={v ? "f" : undefined}>{fpct(h.tent ? v : null)}</td>;
  };
  return (
    <tr className="lin" style={{"--c": cor, "--w": `${w.toFixed(1)}%`}}>
      <CelulaNome h={h} cor={cor}/>
      <td>{num(h.tent)}</td>
      <td><BarraCrit valor={critPct}/></td>
      {falha("miss")}{falha("dodge")}{falha("parry")}{falha("block")}
      <td className={h.resist + h.immune ? "f" : undefined}>{fpct(h.tent ? pct(h.resist + h.immune, h.tent) : null)}</td>
      <td>{h.tipo === "melee" ? fpct(pct(h.glance, h.acertos)) : "—"}</td>
      <td>{h.nN ? num(h.danoN / h.nN) : "—"}</td>
      <td>{h.nC ? num(h.danoC / h.nC) : "—"}</td>
      <td>{num(h.dano)}</td>
      <td>{fpct(pct(h.dano, total))}</td>
    </tr>
  );
}

const COLUNAS = ["Habilidade", "Tent.", "Crítico", "Errou", "Esquiva", "Aparo", "Bloqueio", "Resistiu", "Glancing", "Média", "Média crít.", "Dano", "% do total"];

export default function PainelDano({ j }) {
  const habs = Object.values(j.habs).sort((a, b) => b.dano - a.dano);
  const total = totalDano(j);
  const diretos = habs.filter(h => h.tipo !== "dot");
  const soma = k => diretos.reduce((s, h) => s + h[k], 0);
  const melee = j.habs.melee;
  const falhasMelee = melee ? melee.miss + melee.dodge + melee.parry : 0;
  const c = j.contra;

  return (
    <>
      <dl className="faixa" id="figs">
        {!habs.length ? <Vazio>Nenhum dano deste personagem no log.</Vazio> : <>
          <Fig rotulo="Dano total" valor={num(total)} detalhe={`${nomeCurto(j.nome)} · ${hora(j.inicio)} → ${hora(j.fim)}`}/>
          <Fig rotulo="Dano por segundo" valor={j.ativo ? num(total / j.ativo) : "—"} detalhe={`em ${minutos(j.ativo)} de combate`}/>
          <Fig rotulo="Crítico geral" valor={fpct(pct(soma("crit"), soma("acertos")))} detalhe={`${num(soma("acertos"))} acertos diretos`}/>
          {melee && <Fig rotulo="Crítico da arma" valor={fpct(pct(melee.crit, melee.acertos))} detalhe={`${num(melee.acertos)} golpes brancos`}/>}
          {melee && <Fig rotulo="Brancos que falharam" valor={fpct(pct(falhasMelee, melee.tent))} detalhe="erraram, esquivados ou aparados"/>}
        </>}
      </dl>

      <section className="sec" id="origem">
        <p className="chamada">Divisão do dano</p>
        <h2>De onde vem o seu dano</h2>
        <Composicao itens={habs} valorDe={h => h.dano} total={total} rotulo="Divisão do dano por habilidade"/>
      </section>

      <section className="sec" id="habilidades">
        <p className="chamada">Detalhe por habilidade</p>
        <h2>Suas habilidades</h2>
        <div className="scroll">
          <table id="tabela">
            {habs.length > 0 && <Cabeca colunas={COLUNAS}/>}
            {habs.length > 0 && <tbody>{habs.map(h => <LinhaHab key={h.nome + h.tipo} h={h} total={total} maior={habs[0].dano}/>)}</tbody>}
          </table>
        </div>
        <p className="nota">Crítico e glancing contam sobre os acertos; erro, esquiva, aparo, bloqueio e resistência contam sobre as tentativas. Ranks da mesma magia aparecem juntos. Totens contam como seus: o log informa quem invocou cada um.</p>
      </section>

      <section className="sec" id="defesa-sec">
        <p className="chamada">Defesa</p>
        <h2>Contra você</h2>
        <dl className="faixa" id="defesa">
          {c.tent ? <>
            <Fig rotulo="Golpes recebidos" valor={num(c.tent)} detalhe="corpo a corpo"/>
            <Fig rotulo="Inimigo errou" valor={fpct(pct(c.miss, c.tent))} detalhe={golpes(c.miss)}/>
            <Fig rotulo="Esquiva" valor={fpct(pct(c.dodge, c.tent))} detalhe={golpes(c.dodge)}/>
            <Fig rotulo="Aparo" valor={fpct(pct(c.parry, c.tent))} detalhe={golpes(c.parry)}/>
            <Fig rotulo="Bloqueio" valor={fpct(pct(c.block + c.bloqParcial, c.tent))} detalhe="total ou parcial"/>
            <Fig rotulo="Crítico sofrido" valor={fpct(pct(c.crit, c.acertos))} detalhe={golpes(c.crit)}/>
          </> : <Vazio>Nenhum golpe corpo a corpo recebido neste log.</Vazio>}
        </dl>
      </section>
    </>
  );
}

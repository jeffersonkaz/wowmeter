"use client";
import { num, pct, fpct, nomeCurto, hora, minutos, mmss, totalDano, suavizar } from "@/lib/formato";
import { duracaoPara } from "@/lib/parser";
import { useCor, CelulaNome } from "./Magia";
import { Fig, Vazio, Composicao, Cabeca, BarraCrit } from "./Pecas";
import Grafico from "./Grafico";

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

export default function PainelDano({ est, chave, luta, j }) {
  const habs = Object.values(j.habs).sort((a, b) => b.dano - a.dano);
  const total = totalDano(j);
  const diretos = habs.filter(h => h.tipo !== "dot");
  const soma = k => diretos.reduce((s, h) => s + h[k], 0);
  const melee = j.habs.melee;
  const falhasMelee = melee ? melee.miss + melee.dodge + melee.parry : 0;
  const dur = duracaoPara(est, chave, j);
  const porSeg = luta ? (est.series[luta.chave].dano[j.guid] || []) : null;
  const pico = porSeg && porSeg.length ? Math.max(...suavizar(porSeg, 5).map(p => p[1])) : 0;
  const mortes = luta ? est.mortes.filter(m => m.luta === luta.chave) : [];

  return (
    <>
      <dl className="faixa" id="figs">
        {!habs.length ? <Vazio>Nenhum dano deste personagem aqui.</Vazio> : <>
          <Fig rotulo="Dano total" valor={num(total)} detalhe={`${nomeCurto(j.nome)} · ${hora(j.inicio)} → ${hora(j.fim)}`}/>
          <Fig rotulo="Dano por segundo" valor={dur ? num(total / dur) : "—"} detalhe={luta ? `nos ${mmss(dur)} da luta` : `em ${minutos(j.ativo)} de combate`}/>
          {luta && pico > 0 && <Fig rotulo="Pico (5 s)" valor={num(pico)} detalhe="maior média de 5 segundos"/>}
          <Fig rotulo="Crítico geral" valor={fpct(pct(soma("crit"), soma("acertos")))} detalhe={`${num(soma("acertos"))} acertos diretos`}/>
          {melee && <Fig rotulo="Crítico da arma" valor={fpct(pct(melee.crit, melee.acertos))} detalhe={`${num(melee.acertos)} golpes brancos`}/>}
          {melee && <Fig rotulo="Brancos que falharam" valor={fpct(pct(falhasMelee, melee.tent))} detalhe="erraram, esquivados ou aparados"/>}
        </>}
      </dl>

      {luta && porSeg && porSeg.length > 1 && (
        <section className="sec">
          <p className="chamada">Ao longo da luta</p>
          <h2>Seu dano por segundo</h2>
          <Grafico series={[{ nome: nomeCurto(j.nome), cor: "#edbc68", pts: suavizar(porSeg, 5) }]} xMax={luta.duracao} fmtY={v => num(v)}
            marcas={mortes.map(m => ({ x: m.t - luta.t0, rotulo: "✝ " + nomeCurto(m.nome) }))} rotulo="Seu dano por segundo durante a luta"/>
          <p className="nota">Média dos últimos 5 segundos.</p>
        </section>
      )}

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
        <p className="nota">Crítico e glancing contam sobre os acertos; erro, esquiva, aparo, bloqueio e resistência contam sobre as tentativas. Ranks da mesma magia aparecem juntos. Totens e pets contam como seus: o log informa quem invocou cada um. Auras de dano (Retribution Aura, Thorns) contam para quem estava com a aura, como o log registra. A defesa contra golpes corpo a corpo agora fica na aba Recebido.</p>
      </section>
    </>
  );
}

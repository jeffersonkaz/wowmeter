"use client";
import { num, pct, fpct, nomeCurto, minutos, mmss, totalCura, curaBruta, suavizar } from "@/lib/formato";
import { duracaoPara } from "@/lib/parser";
import { useCor, CelulaNome } from "./Magia";
import { Fig, Composicao, Cabeca, BarraCrit } from "./Pecas";
import Grafico from "./Grafico";

const altoOverheal = v => v !== null && v >= 30 ? "f" : undefined;

function LinhaCura({ h, total, maior }) {
  const cor = useCor(h);
  const over = pct(h.overheal, h.total);
  const w = maior ? Math.max(1, 100 * h.efetiva / maior) : 0;
  return (
    <tr className="lin" style={{"--c": cor, "--w": `${w.toFixed(1)}%`}}>
      <CelulaNome h={h} cor={cor}/>
      <td>{num(h.n)}</td>
      <td><BarraCrit valor={pct(h.crit, h.n)}/></td>
      <td>{h.nN ? num(h.somaN / h.nN) : "—"}</td>
      <td>{h.nC ? num(h.somaC / h.nC) : "—"}</td>
      <td>{num(h.total)}</td>
      <td className={altoOverheal(over)}>{fpct(over)}</td>
      <td>{num(h.efetiva)}</td>
      <td>{fpct(pct(h.efetiva, total))}</td>
    </tr>
  );
}

function LinhaAlvo({ a, total, maior, euGuid }) {
  const w = maior ? Math.max(1, 100 * a.efetiva / maior) : 0;
  const over = pct(a.overheal, a.total);
  return (
    <tr className="lin" style={{"--c": "var(--ouro)", "--w": `${w.toFixed(1)}%`}}>
      <td>{nomeCurto(a.nome)}{a.guid === euGuid && <> <span className="voce">(você)</span></>}</td>
      <td>{num(a.n)}</td>
      <td>{num(a.efetiva)}</td>
      <td className={altoOverheal(over)}>{fpct(over)}</td>
      <td>{fpct(pct(a.efetiva, total))}</td>
    </tr>
  );
}

function LinhaMana({ m, total, maior, euGuid }) {
  const cor = useCor(m);
  const w = maior ? Math.max(1, 100 * m.total / maior) : 0;
  const desperdicio = m.perdida && pct(m.perdida, m.total + m.perdida) >= 30;
  return (
    <tr className="lin" style={{"--c": cor, "--w": `${w.toFixed(1)}%`}}>
      <CelulaNome h={m} cor={cor}/>
      <td>{m.deGuid === euGuid ? <span className="voce">você</span> : nomeCurto(m.de)}</td>
      <td>{num(m.n)}</td>
      <td>{num(m.total)}</td>
      <td className={desperdicio ? "f" : undefined}>{m.perdida ? num(m.perdida) : "—"}</td>
      <td>{fpct(pct(m.total, total))}</td>
    </tr>
  );
}

export default function PainelCura({ est, chave, luta, j }) {
  const dur = duracaoPara(est, chave, j);
  const sr = luta ? est.series[luta.chave] : null;
  const curaSeg = sr ? (sr.cura[j.guid] || []) : [];
  const mana = sr ? (sr.mana[j.guid] || []) : [];
  const manaPts = mana.map(([x, v, m]) => [x, m ? 100 * v / m : 0]);
  const manaMin = manaPts.length ? manaPts.reduce((a, p) => p[1] < a[1] ? p : a, manaPts[0]) : null;
  const marcas = luta ? est.mortes.filter(m => m.luta === luta.chave).map(m => ({ x: m.t - luta.t0, rotulo: "✝ " + nomeCurto(m.nome) })) : [];
  const curas = Object.values(j.curas).sort((a, b) => b.efetiva - a.efetiva);
  const total = totalCura(j), bruta = curaBruta(j);
  const vazio = !curas.length;
  const nCuras = curas.reduce((s, h) => s + h.n, 0), nCrit = curas.reduce((s, h) => s + h.crit, 0);
  const overTotal = curas.reduce((s, h) => s + h.overheal, 0);
  const alvos = Object.values(j.alvos).sort((a, b) => b.efetiva - a.efetiva);
  const fontes = Object.values(j.fontesMana).sort((a, b) => b.total - a.total);

  return (
    <>
      {vazio && <p className="nota" id="cura-vazia">Nenhuma cura deste personagem no log. Escolha outro personagem ou grave uma sessão curando.</p>}
      {!vazio && <>
        <dl className="faixa" id="figsCura">
          <Fig rotulo="Cura efetiva" valor={num(total)} detalhe={`de ${num(bruta)} curados no total`}/>
          <Fig rotulo="Cura por segundo" valor={dur ? num(total / dur) : "—"} detalhe={luta ? `nos ${mmss(dur)} da luta` : `em ${minutos(j.ativo)} de combate`}/>
          <Fig rotulo="Overheal" valor={fpct(pct(overTotal, bruta))} detalhe={`${num(overTotal)} de cura desperdiçada`}/>
          <Fig rotulo="Crítico de cura" valor={fpct(pct(nCrit, nCuras))} detalhe={`${num(nCuras)} curas`}/>
          <Fig rotulo="Mana recuperada" valor={num(j.mana)} detalhe={j.manaPerdida ? `${num(j.manaPerdida)} desperdiçada (mana cheia)` : "por totens, talentos e efeitos"}/>
        </dl>

        {luta && (curaSeg.length > 1 || manaPts.length > 1) && (
          <section className="sec">
            <p className="chamada">Ao longo da luta</p>
            <h2>Cura e mana</h2>
            {curaSeg.length > 1 && <Grafico series={[{ nome: "Cura por segundo", cor: "#7bd17b", pts: suavizar(curaSeg, 5) }]}
              xMax={luta.duracao} fmtY={v => num(v)} marcas={marcas} altura={200} rotulo="Sua cura por segundo durante a luta"/>}
            {manaPts.length > 1 && <Grafico series={[{ nome: "Mana", cor: "#5fb3e6", pts: manaPts }]} xMax={luta.duracao} yMax={100}
              fmtY={v => `${Math.round(v)}%`} marcas={marcas} altura={180} degrau rotulo="Sua mana durante a luta"/>}
            <p className="nota">Cura: média dos últimos 5 segundos, com os escudos. {manaMin ? `Mana mais baixa: ${Math.round(manaMin[1])}% aos ${mmss(manaMin[0])}.` : ""} A mana vem do registro avançado.</p>
          </section>
        )}

        <section className="sec" id="origem-cura">
          <p className="chamada">Divisão da cura</p>
          <h2>De onde vem a sua cura</h2>
          <Composicao itens={curas} valorDe={h => h.efetiva} total={total} rotulo="Divisão da cura por habilidade"/>
        </section>

        <section className="sec" id="curas">
          <p className="chamada">Detalhe por habilidade</p>
          <h2>Suas curas</h2>
          <div className="scroll">
            <table id="tabelaCura">
              <Cabeca colunas={["Habilidade", "Curas", "Crítico", "Média", "Média crít.", "Cura total", "Overheal", "Cura efetiva", "% do total"]}/>
              <tbody>{curas.map(h => <LinhaCura key={h.nome + h.tipo} h={h} total={total} maior={curas[0].efetiva}/>)}</tbody>
            </table>
          </div>
          <p className="nota">Cura efetiva é o que realmente recuperou vida; overheal é a parte que passou da vida máxima do alvo (acima de 30% aparece em vermelho). Curas periódicas aparecem separadas, ranks da mesma magia aparecem juntos (as médias misturam os ranks) e totens de cura contam como seus.</p>
        </section>

        <section className="sec" id="alvos">
          <p className="chamada">Distribuição</p>
          <h2>Quem você curou</h2>
          <div className="scroll">
            <table id="tabelaAlvos">
              <Cabeca colunas={["Alvo", "Curas", "Cura efetiva", "Overheal", "% do total"]}/>
              <tbody>{alvos.map(a => <LinhaAlvo key={a.guid} a={a} total={total} maior={alvos[0].efetiva} euGuid={j.guid}/>)}</tbody>
            </table>
          </div>
        </section>
      </>}

      {fontes.length > 0 && (
        <section className="sec" id="sec-mana">
          <p className="chamada">Mana</p>
          <h2>De onde vem a sua mana</h2>
          <div className="scroll">
            <table id="tabelaMana">
              <Cabeca colunas={["Fonte", "Quem deu", "Vezes", "Mana recuperada", "Desperdiçada", "% do total"]}/>
              <tbody>{fontes.map(m => <LinhaMana key={m.nome + "|" + m.deGuid} m={m} total={j.mana} maior={fontes[0].total} euGuid={j.guid}/>)}</tbody>
            </table>
          </div>
          <p className="nota">Aparece a mana que algum efeito devolve: totens, bênçãos, talentos, poções e equipamentos. A regeneração natural pelo Spirit não é gravada no log. Desperdiçada é a mana que chegou com a barra já cheia (acima de 30% aparece em vermelho). No Judgement of Wisdom o log registra quem bateu no alvo, não o paladino que deu o julgamento.</p>
        </section>
      )}
    </>
  );
}

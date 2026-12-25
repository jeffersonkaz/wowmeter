"use client";
// Aba Lançamentos: o que o jogador lançou (e quantas vezes por minuto), a linha do tempo numa
// luta, interrupções, dissipações, os lançamentos que falharam e os ataques extras.
import { num, pct, fpct, nomeCurto, mmss, minutos, escolaDe, CORES } from "@/lib/formato";
import { duracaoPara } from "@/lib/parser";
import { useCor, CelulaNome, IconeChip } from "./Magia";
import { Fig, Cabeca } from "./Pecas";

const MOTIVOS = {
  "Not yet recovered": "Ainda em recarga", "Out of range": "Fora de alcance", "No target": "Sem alvo",
  "Your target is dead": "O alvo já morreu", "Interrupted": "Interrompido", "Target not in line of sight": "Alvo fora da visão",
  "Target needs to be in front of you.": "O alvo precisa estar na sua frente", "Can't do that while silenced": "Silenciado",
  "Invalid target": "Alvo inválido", "Item is not ready yet": "Item em recarga", "You are in combat": "Em combate",
  "Can't do that while fleeing": "Com medo", "Not enough mana": "Sem mana", "Not enough rage": "Sem fúria",
  "Not enough energy": "Sem energia", "Can't do that while stunned": "Atordoado", "You are moving": "Em movimento",
  "Another action is in progress": "Outra ação em andamento",
};

function LinhaLanc({ l, min, total, maior }) {
  const cor = useCor(l);
  const w = maior ? Math.max(1, 100 * l.n / maior) : 0;
  return (
    <tr className="lin" style={{ "--c": cor, "--w": `${w.toFixed(1)}%` }}>
      <CelulaNome h={l} cor={cor}/>
      <td>{num(l.n)}</td>
      <td>{min ? (l.n / min).toLocaleString("pt-BR", { maximumFractionDigits: 1 }) : "—"}</td>
      <td>{fpct(pct(l.n, total))}</td>
    </tr>
  );
}

function LinhaSimples({ h, colunas }) {
  const cor = useCor(h);
  return (
    <tr className="lin" style={{ "--c": cor, "--w": "0%" }}>
      <CelulaNome h={h} cor={cor}/>
      {colunas.map((c, i) => <td key={i} className={typeof c === "string" && /[a-z]/i.test(c) ? "esq" : undefined}>{c}</td>)}
    </tr>
  );
}

// Uma faixa por feitiço, com um tracinho em cada lançamento
function LinhaDoTempo({ eventos, duracao }) {
  const porMagia = {};
  for (const [t, , spellId, nome, escola] of eventos) {
    const m = porMagia[nome] || (porMagia[nome] = { nome, spellId, escola, tipo: "spell", ts: [] });
    m.ts.push(t);
  }
  const linhas = Object.values(porMagia).sort((a, b) => b.ts.length - a.ts.length).slice(0, 10);
  if (!linhas.length) return <p className="nota">Nenhum lançamento nesta luta.</p>;
  const marcas = [];
  const passo = duracao > 240 ? 60 : duracao > 90 ? 30 : duracao > 40 ? 10 : 5;
  for (let x = 0; x <= duracao; x += passo) marcas.push(x);
  return (
    <div className="linha-tempo">
      {linhas.map((m, i) => (
        <div className="lt-linha" key={m.nome}>
          <div className="lt-nome chips"><span><IconeChip h={m}/>{m.nome}</span><small>{m.ts.length}</small></div>
          <div className="lt-faixa">
            {m.ts.map((t, k) => <i key={k} style={{ left: `${Math.min(100, 100 * t / duracao)}%`, background: CORES[i % CORES.length] }} title={mmss(t)}/>)}
          </div>
        </div>
      ))}
      <div className="lt-linha lt-eixo">
        <div className="lt-nome"/>
        <div className="lt-faixa">{marcas.map(x => <span key={x} style={{ left: `${100 * x / duracao}%` }}>{mmss(x)}</span>)}</div>
      </div>
    </div>
  );
}

export default function PainelLancamentos({ est, chave, luta, j }) {
  const lancados = Object.values(j.lancados).filter(l => !l.pet).sort((a, b) => b.n - a.n);
  const dosPets = Object.values(j.lancados).filter(l => l.pet).sort((a, b) => b.n - a.n);
  const dur = duracaoPara(est, chave, j) || 0;
  const min = dur / 60;
  const interrupcoes = Object.values(j.interrompeu).sort((a, b) => b.n - a.n);
  const dissipacoes = Object.values(j.dissipou).sort((a, b) => b.n - a.n);
  const falhas = Object.values(j.falhas).sort((a, b) => b.n - a.n);
  const extras = Object.values(j.extras).sort((a, b) => b.ataques - a.ataques);
  const nFalhas = falhas.reduce((s, m) => s + m.n, 0);
  const meus = luta ? (est.lancamentos[luta.chave] || []).filter(e => e[1] === j.guid && !e[5]) : [];

  return (
    <>
      <dl className="faixa">
        <Fig rotulo="Lançamentos" valor={num(j.nLancados)} detalhe={dur ? `em ${minutos(dur)}` : ""}/>
        <Fig rotulo="Por minuto" valor={min ? (j.nLancados / min).toLocaleString("pt-BR", { maximumFractionDigits: 1 }) : "—"} detalhe={luta ? "pela duração da luta" : "pelo tempo em combate"}/>
        <Fig rotulo="Interrupções" valor={num(j.nInterrompeu)} detalhe={j.interrompido ? `você foi interrompido ${j.interrompido}×` : "você não foi interrompido"}/>
        <Fig rotulo="Dissipações" valor={num(j.nDissipou)} detalhe="buffs e debuffs tirados"/>
        <Fig rotulo="Falharam" valor={num(nFalhas)} detalhe={falhas.length ? (MOTIVOS[falhas[0].motivo] || falhas[0].motivo) + " é o mais comum" : "nenhum"}/>
      </dl>

      {luta && (
        <section className="sec">
          <p className="chamada">Nesta luta</p>
          <h2>Linha do tempo</h2>
          <LinhaDoTempo eventos={meus} duracao={luta.duracao}/>
          <p className="nota">Os 10 feitiços mais lançados; cada tracinho é um lançamento (passe o mouse para ver o momento).</p>
        </section>
      )}

      <section className="sec">
        <p className="chamada">Lançamentos</p>
        <h2>O que você lançou</h2>
        {lancados.length ? (
          <div className="scroll">
            <table>
              <Cabeca colunas={["Feitiço", "Vezes", "Por minuto", "% dos lançamentos"]}/>
              <tbody>{lancados.map(l => <LinhaLanc key={l.nome} l={l} min={min} total={j.nLancados} maior={lancados[0].n}/>)}</tbody>
            </table>
          </div>
        ) : <p className="nota">Nenhum lançamento aqui.</p>}
        {dosPets.length > 0 && <p className="nota">Dos seus totens e pets: {dosPets.slice(0, 6).map(l => `${l.nome} ${num(l.n)}`).join(" · ")}.</p>}
      </section>

      {interrupcoes.length > 0 && (
        <section className="sec">
          <p className="chamada">Interrupções</p>
          <h2>O que você interrompeu</h2>
          <div className="scroll"><table>
            <Cabeca colunas={["Feitiço interrompido", "Vezes", "Com"]} esq={[2]}/>
            <tbody>{interrupcoes.map(x => <LinhaSimples key={x.nome} h={x} colunas={[num(x.n), Object.keys(x.com).join(", ")]}/>)}</tbody>
          </table></div>
        </section>
      )}

      {dissipacoes.length > 0 && (
        <section className="sec">
          <p className="chamada">Dissipações</p>
          <h2>O que você tirou</h2>
          <div className="scroll"><table>
            <Cabeca colunas={["Aura", "Vezes", "De quem"]} esq={[2]}/>
            <tbody>{dissipacoes.map(x => <LinhaSimples key={x.nome} h={x} colunas={[num(x.n), Object.keys(x.alvos).map(nomeCurto).slice(0, 3).join(", ")]}/>)}</tbody>
          </table></div>
        </section>
      )}

      {extras.length > 0 && (
        <section className="sec">
          <p className="chamada">Procs</p>
          <h2>Ataques extras</h2>
          <div className="scroll"><table>
            <Cabeca colunas={["Efeito", "Vezes", "Ataques extras"]}/>
            <tbody>{extras.map(x => <LinhaSimples key={x.nome} h={x} colunas={[num(x.n), num(x.ataques)]}/>)}</tbody>
          </table></div>
        </section>
      )}

      {falhas.length > 0 && (
        <section className="sec">
          <p className="chamada">Falhas</p>
          <h2>Lançamentos que falharam</h2>
          <div className="scroll"><table>
            <Cabeca colunas={["Motivo", "Vezes", "Feitiços"]} esq={[2]}/>
            <tbody>{falhas.map(m => (
              <tr key={m.motivo}>
                <td>{MOTIVOS[m.motivo] || m.motivo}</td>
                <td>{num(m.n)}</td>
                <td className="esq">{Object.entries(m.magias).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([n, v]) => `${n} ${v}`).join(", ")}</td>
              </tr>
            ))}</tbody>
          </table></div>
          <p className="nota">"Ainda em recarga" costuma ser só apertar o botão antes da hora (normal para quem aperta muito); "fora de alcance" e "alvo fora da visão" são os que valem atenção.</p>
        </section>
      )}
    </>
  );
}

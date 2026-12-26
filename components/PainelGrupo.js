"use client";
// Aba Grupo: todos os jogadores lado a lado no pedaço escolhido (uma luta, o trash ou tudo) e,
// numa luta, a vida do chefe e o dano por segundo do grupo ao longo dela.
import { num, nomeCurto, mmss, minutos, totalDano, totalCura, suavizar, CORES } from "@/lib/formato";
import { duracaoPara } from "@/lib/parser";
import { Fig, Cabeca } from "./Pecas";
import Grafico from "./Grafico";
import IconeClasse from "./IconeClasse";
import { CORES_CLASSES } from "@/lib/classes";

const COLUNAS = ["Jogador", "Dano", "Dano/s", "Cura", "Cura/s", "Recebido", "Mortes", "Interrupções", "Dissipações"];

function Linha({ p, est, chave, maior, onEscolher, ativo }) {
  const dano = totalDano(p), cura = totalCura(p);
  const dur = duracaoPara(est, chave, p) || 0;
  const w = maior ? Math.max(1, 100 * Math.max(dano, cura) / maior) : 0;
  return (
    <tr className={"lin clicavel grupo" + (ativo ? " ativo" : "")} style={{ "--c": CORES_CLASSES[est.classes[p.guid]] || "var(--ouro)", "--w": `${w.toFixed(1)}%` }}
      onClick={() => onEscolher(p.guid, dano >= cura ? "dano" : "cura")} tabIndex={0}
      onKeyDown={e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onEscolher(p.guid, dano >= cura ? "dano" : "cura"); } }}>
      <td><span className="jog"><IconeClasse classe={est.classes[p.guid]} spec={est.specs[p.guid]}/><b>{nomeCurto(p.nome)}</b></span></td>
      <td>{num(dano)}</td>
      <td>{dur ? num(dano / dur) : "—"}</td>
      <td>{num(cura)}</td>
      <td>{dur ? num(cura / dur) : "—"}</td>
      <td>{num(p.danoRecebido)}</td>
      <td className={p.mortes ? "f" : undefined}>{p.mortes || "—"}</td>
      <td>{p.nInterrompeu || "—"}</td>
      <td>{p.nDissipou || "—"}</td>
    </tr>
  );
}

export default function PainelGrupo({ est, chave, luta, jogadores, guid, onEscolher, onReplay }) {
  const clique = luta && onReplay ? { onClique: x => onReplay(luta.chave, x), dicaClique: "Clique para ver no replay" } : {};
  const lista = [...jogadores].sort((a, b) => (totalDano(b) + totalCura(b)) - (totalDano(a) + totalCura(a)));
  const maior = Math.max(0, ...lista.map(p => Math.max(totalDano(p), totalCura(p))));
  const danoGrupo = lista.reduce((s, p) => s + totalDano(p), 0);
  const curaGrupo = lista.reduce((s, p) => s + totalCura(p), 0);
  const mortes = est.mortes.filter(m => chave === "tudo" || (chave === "trash" ? !m.luta : m.luta === chave));
  const sr = luta ? est.series[luta.chave] : null;

  // gráficos da luta: vida do chefe e dano por segundo (os 6 que mais causaram dano)
  let vidaChefe = null, dpsSeries = null, marcas = [];
  if (sr) {
    vidaChefe = sr.chefe.length ? [{ nome: luta.chefe ? luta.chefe.nome : "Chefe", cor: "#e2735f", pts: sr.chefe }] : null;
    dpsSeries = lista.filter(p => totalDano(p) > 0).slice(0, 6)
      .map((p, i) => ({ nome: nomeCurto(p.nome), cor: CORES[i % CORES.length], pts: suavizar(sr.dano[p.guid] || [], 5) }))
      .filter(s => s.pts.length);
    marcas = mortes.map(m => ({ x: m.t - luta.t0, rotulo: "✝ " + nomeCurto(m.nome) }));
  }

  return (
    <>
      <dl className="faixa">
        {luta ? <>
          <Fig rotulo="Luta" valor={luta.nome} detalhe={`${luta.sucesso ? "Chefe morto" : luta.sucesso === false ? "Sem matar o chefe" : "Terminou sem resultado"} · tentativa ${luta.tentativa}`}/>
          <Fig rotulo="Duração" valor={mmss(luta.duracao)} detalhe={`começou às ${(luta.inicio || "").split(" ")[1]?.slice(0, 8)}`}/>
          <Fig rotulo="Dano por segundo do grupo" valor={num(danoGrupo / luta.duracao)} detalhe={`${num(danoGrupo)} de dano`}/>
          <Fig rotulo="Cura por segundo do grupo" valor={num(curaGrupo / luta.duracao)} detalhe={`${num(curaGrupo)} de cura efetiva`}/>
          <Fig rotulo="Mortes" valor={mortes.length || "0"} detalhe={mortes.length ? mortes.map(m => nomeCurto(m.nome)).join(", ") : "ninguém morreu"}/>
        </> : <>
          <Fig rotulo="Jogadores" valor={lista.length} detalhe={chave === "trash" ? "fora das lutas contra chefes" : "no arquivo inteiro"}/>
          <Fig rotulo="Lutas contra chefes" valor={est.lutas.length} detalhe={`${est.lutas.filter(l => l.sucesso).length} chefes mortos`}/>
          <Fig rotulo="Dano do grupo" valor={num(danoGrupo)} detalhe="somando todos"/>
          <Fig rotulo="Cura do grupo" valor={num(curaGrupo)} detalhe="cura efetiva + escudos"/>
          <Fig rotulo="Mortes" valor={mortes.length || "0"} detalhe={`em ${minutos(est.tFim || 0)} de log`}/>
        </>}
      </dl>

      {vidaChefe && (
        <section className="sec">
          <p className="chamada">Ao longo da luta</p>
          <h2>Vida do chefe</h2>
          <Grafico series={vidaChefe} xMax={luta.duracao} yMax={100} fmtY={v => `${Math.round(v)}%`} marcas={marcas}
            rotulo={`Vida de ${luta.chefe ? luta.chefe.nome : "chefe"} durante a luta`} {...clique}/>
          {!est.avancado && <p className="nota">Sem o registro avançado, o log não traz a vida do chefe.</p>}
        </section>
      )}
      {dpsSeries && dpsSeries.length > 0 && (
        <section className="sec">
          <p className="chamada">Ao longo da luta</p>
          <h2>Dano por segundo do grupo</h2>
          <Grafico series={dpsSeries} xMax={luta.duracao} fmtY={v => num(v)} marcas={marcas}
            rotulo="Dano por segundo de cada jogador durante a luta" {...clique}/>
          <p className="nota">Média dos últimos 5 segundos. As linhas verticais são as mortes.</p>
        </section>
      )}

      <section className="sec">
        <p className="chamada">{luta ? "Nesta luta" : chave === "trash" ? "Fora dos chefes" : "No log inteiro"}</p>
        <h2>O grupo</h2>
        <div className="scroll">
          <table>
            <Cabeca colunas={COLUNAS}/>
            <tbody>{lista.map(p => <Linha key={p.guid} p={p} est={est} chave={chave} maior={maior} onEscolher={onEscolher} ativo={p.guid === guid}/>)}</tbody>
          </table>
        </div>
        <p className="nota">Clique num jogador para ver o detalhe. {luta ? "Por segundo = pela duração da luta." : "Por segundo = pelo tempo em combate de cada um (pausas de mais de 5 s não contam)."} A cura inclui os escudos (o que eles absorveram).</p>
      </section>
    </>
  );
}

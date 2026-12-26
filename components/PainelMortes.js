"use client";
// Aba Mortes: cada morte do grupo no pedaço escolhido, com os últimos segundos antes dela:
// golpes, curas e escudos, e a vida depois de cada um (registro avançado).
import { num, nomeCurto } from "@/lib/formato";

const ROTULO = { dano: "Golpe", cura: "Cura", escudo: "Escudo" };

function hhmmss(ts) { return (ts || "").split(" ")[1]?.slice(0, 8) || ""; }

function Morte({ m, est, destaque, onReplay, temReplay }) {
  const final = [...m.eventos].reverse().find(e => e.tipo === "dano");
  const luta = m.luta ? est.lutas.find(l => l.chave === m.luta) : null;
  return (
    <article className={"morte" + (destaque ? " eu" : "")}>
      <header>
        <b>✝ {nomeCurto(m.nome)}</b>
        <span>{hhmmss(m.ts)}{luta ? ` · ${luta.nome}${luta.tentativa > 1 ? ` (${luta.tentativa}ª)` : ""}` : " · fora dos chefes"}</span>
        {luta && onReplay && temReplay(luta) && (
          <button type="button" className="btn sec mini" onClick={() => onReplay(luta.chave, m.t - luta.t0 - 6)}>Ver no replay ▶</button>
        )}
        {final && <span className="final">Golpe final: <b>{final.nome}</b> de {nomeCurto(final.de)} ({num(final.valor)}{final.overkill ? `, ${num(final.overkill)} a mais` : ""})</span>}
      </header>
      {m.eventos.length ? (
        <div className="scroll">
          <table className="t-morte">
            <thead><tr><th>Antes</th><th className="esq">O quê</th><th className="esq">De quem</th><th>Valor</th><th>Vida depois</th></tr></thead>
            <tbody>
              {m.eventos.map((e, i) => {
                const vida = e.hpMax ? Math.max(0, Math.min(100, 100 * e.hp / e.hpMax)) : null;
                return (
                  <tr key={i} className={"ev-" + e.tipo}>
                    <td>-{(m.t - e.t).toFixed(1)} s</td>
                    <td className="esq">{ROTULO[e.tipo]}: {e.nome}{e.crit ? " (crítico)" : ""}</td>
                    <td className="esq">{nomeCurto(e.de)}</td>
                    <td>{e.tipo === "dano" ? "−" : "+"}{num(e.valor)}{e.tipo === "cura" && e.over ? ` (${num(e.over)} sobrou)` : ""}</td>
                    <td>{vida === null ? "—" : <span className="vida"><i style={{ width: `${vida}%` }}/>{num(e.hp)}</span>}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : <p className="nota">Nada registrado nos segundos antes desta morte.</p>}
    </article>
  );
}

export default function PainelMortes({ est, chave, guid, onReplay, temReplay }) {
  const mortes = est.mortes.filter(m => chave === "tudo" || (chave === "trash" ? !m.luta : m.luta === chave));
  return (
    <section className="sec">
      <p className="chamada">Mortes</p>
      <h2>{mortes.length ? `${mortes.length} ${mortes.length === 1 ? "morte" : "mortes"}` : "Ninguém morreu aqui"}</h2>
      {mortes.map((m, i) => <Morte key={i} m={m} est={est} destaque={m.guid === guid} onReplay={onReplay} temReplay={temReplay}/>)}
      {mortes.length > 0 && <p className="nota">Os últimos 12 segundos antes de cada morte. {est.avancado ? "A vida depois de cada golpe vem do registro avançado." : "Ligue o registro avançado para ver a vida depois de cada golpe."}</p>}
    </section>
  );
}

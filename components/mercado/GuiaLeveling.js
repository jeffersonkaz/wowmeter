"use client";
// Guia de leveling: escolha a perícia de agora e a meta; o caminho mais barato é recalculado no navegador.
import { useMemo, useState } from "react";
import Link from "next/link";
import { Moeda } from "@/components/mercado/Pecas";
import { iconeLongo, QUALIDADE } from "@/lib/mercado";
import { caminho } from "@/lib/leveling";

const TRECHOS = [[1, 75], [75, 150], [150, 225], [225, 300], [1, 300]];
const ICONE_VAZIO = "https://wow.zamimg.com/images/wow/icons/medium/inv_misc_questionmark.jpg";
const N = ({ en, pt }) => <><span className="n-en" lang="en">{en}</span><span className="n-pt">{pt || en}</span></>;
const M = ({ c }) => <Moeda c={Math.round(c)} semCobre={c >= 10000}/>;

function comoAprender(p) {
  const { a, r } = p;
  if (a.tipo === "inicio") return "Já vem sabendo";
  if (a.tipo === "treinador") return <>Treinador, perícia {a.desde}{a.custo ? <> (<M c={a.custo}/>)</> : null}</>;
  const nome = <N en={r.ritemEn || "receita"} pt={r.ritemPt}/>;
  if (a.tipo === "vendedor") return <>Vendedor: <span className="item-receita" data-item={r.ritem}>{nome}</span> (<M c={a.custo}/>)</>;
  return <>Casa de leilões: <span className="item-receita" data-item={r.ritem}>{nome}</span> (<M c={a.custo}/>)</>;
}

export default function GuiaLeveling({ receitas, casa, casaNome, prof, porCasa, profs, faccao = null }) {
  const [de, setDe] = useState(1);
  const [ate, setAte] = useState(300);
  const [comprar, setComprar] = useState(true);
  const [aviso, setAviso] = useState(null);

  const res = useMemo(() => caminho(receitas, Number(de) || 1, Number(ate) || 300, { comprar, faccao }), [receitas, de, ate, comprar, faccao]);
  const maisBarata = porCasa[0];
  const valido = Number(ate) > Number(de);

  const porNaLista = () => {
    let lista = [];
    try { lista = JSON.parse(localStorage.getItem("wm-lista") || "[]"); } catch {}
    for (const p of res.passos) {
      const n = Math.ceil(p.vezes);
      const e = lista.find((x) => x.id === p.r.id);
      if (e) e.n += n; else lista.push({ id: p.r.id, prof: prof.slug, n });
    }
    try { localStorage.setItem("wm-lista", JSON.stringify(lista)); } catch {}
    setAviso(`${res.passos.length} receitas foram para a lista de compras.`);
  };

  return (
    <section className="leveling">
      <p className="intro-fab">
        {valido && res.passos.length ? (
          <>Subir <N en={prof.en} pt={prof.pt}/> de {de} a {ate} custa cerca de <b><M c={res.total}/></b> na casa {casaNome} hoje:{" "}
            <M c={res.materiais}/> em materiais, <M c={res.treino}/> no treinador e <M c={res.compradas}/> em receitas compradas.</>
        ) : null}
      </p>

      <dl className="faixa faixa-fab">
        <div className="fig1"><dt>Total</dt><dd>{res.passos.length ? <M c={res.total}/> : "—"}</dd><small>{casaNome}</small></div>
        <div className="fig1"><dt>Materiais</dt><dd>{res.passos.length ? <M c={res.materiais}/> : "—"}</dd><small>{res.passos.length} {res.passos.length === 1 ? "passo" : "passos"}</small></div>
        <div className="fig1"><dt>Treinador e receitas</dt><dd>{res.passos.length ? <M c={res.treino + res.compradas}/> : "—"}</dd>
          <small><M c={res.treino}/> no treinador · <M c={res.compradas}/> em receitas</small></div>
        <div className="fig1"><dt>Casa mais barata (1 a 300)</dt><dd>{maisBarata ? <M c={maisBarata.total}/> : "—"}</dd>
          <small>{maisBarata ? <Link href={`/mercado/${maisBarata.slug}/fabricacao/${prof.slug}/leveling`}>{maisBarata.nome}</Link> : ""}</small></div>
      </dl>

      <nav className="abas-prof" aria-label="Profissões">
        {profs.map((p) => (
          <Link key={p.slug} href={`/mercado/${casa}/fabricacao/${p.slug}/leveling`} aria-current={p.slug === prof.slug ? "page" : undefined}><N en={p.en} pt={p.pt}/></Link>
        ))}
      </nav>

      <form className="ctrl-fab leveling-ctrl" onSubmit={(e) => e.preventDefault()}>
        <label className="pericia-campo">Minha perícia agora
          <input type="number" min="1" max="299" value={de} onChange={(e) => setDe(e.target.value)}/>
        </label>
        <label className="pericia-campo">Quero chegar em
          <input type="number" min="2" max="300" value={ate} onChange={(e) => setAte(e.target.value)}/>
        </label>
        <div className="pilulas">
          {TRECHOS.map(([a, b]) => (
            <button key={`${a}-${b}`} type="button" aria-pressed={Number(de) === a && Number(ate) === b} onClick={() => { setDe(a); setAte(b); }}>{a} a {b}</button>
          ))}
        </div>
        <label className="marcar"><input type="checkbox" checked={comprar} onChange={(e) => setComprar(e.target.checked)}/> Usar receitas compradas (vendedor e casa de leilões)</label>
      </form>

      {!valido ? <p className="aviso">A perícia de chegada precisa ser maior que a de agora.</p> : res.falta != null ? (
        <p className="aviso">Não achei receita com preço para subir a partir da perícia {res.falta} com as opções escolhidas. Tente marcar “usar receitas compradas”.</p>
      ) : (
        <>
          <h2 className="h2-leveling">O caminho mais barato de <N en={prof.en} pt={prof.pt}/> na casa {casaNome}</h2>
          <div className="caixa-tabela">
            <div className="scroll">
              <table className="receitas caminho">
                <thead><tr><th>Perícia</th><th>Fabricar</th><th>Vezes</th><th>Cada</th><th>Custo do trecho</th><th>Como aprender</th></tr></thead>
                <tbody>
                  {res.passos.map((p) => (
                    <tr key={`${p.de}-${p.r.id}`}>
                      <td className="faixa-pericia">{p.de} – {p.ate}</td>
                      <td>
                        <div className="rec">
                          <img className="ico-item" src={iconeLongo(p.r.ic) || ICONE_VAZIO} alt="" width="24" height="24" loading="lazy"/>
                          <Link className={`nome-item ${QUALIDADE[p.r.q] || "q1"}`} href={`/mercado/${casa}/item/${p.r.item}`} data-item={p.r.item}><N en={p.r.en} pt={p.r.pt}/></Link>
                          {p.r.cls && <span className="cls">{p.r.cls}</span>}
                        </div>
                      </td>
                      <td>{Math.abs(p.vezes - Math.round(p.vezes)) < 0.05 ? Math.round(p.vezes) : `~${Math.ceil(p.vezes)}`}</td>
                      <td><M c={p.cada}/></td>
                      <td><M c={p.custo}/></td>
                      <td className="como-aprender">{comoAprender(p)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
          <p className="nota">
            <button type="button" className="btn sec" onClick={porNaLista}>Pôr o caminho na lista de compras</button>{" "}
            {aviso && <>{aviso} <Link href={`/mercado/${casa}/lista-de-compras`}>Ver a lista →</Link></>}
          </p>
        </>
      )}

      {porCasa.length > 1 && (
        <section className="sec">
          <h2>De 1 a 300 em cada casa dos EUA</h2>
          <div className="scroll">
            <table>
              <thead><tr><th>Casa</th><th>Custo total</th></tr></thead>
              <tbody>
                {porCasa.map((c) => (
                  <tr key={c.slug} className={c.slug === casa ? "atual" : undefined}>
                    <td><Link href={`/mercado/${c.slug}/fabricacao/${prof.slug}/leveling`}>{c.nome}</Link></td>
                    <td><M c={c.total}/></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </section>
  );
}

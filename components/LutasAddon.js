"use client";
// As lutas que o addon WoW Meter Combat guardou (/wmc lutas): colar o texto e ver cada luta, magia por magia.
import { useEffect, useState } from "react";
import { lerLutas } from "@/lib/lutas";
import { num, pct, fpct } from "@/lib/formato";
import { Fig, Cabeca } from "./Pecas";

const CHAVE = "wmc-lutas";
const lerLocal = () => { try { return localStorage.getItem(CHAVE) || ""; } catch (e) { return ""; } };
const gravarLocal = v => { try { localStorage.setItem(CHAVE, v); } catch (e) {} };
const duracao = s => s >= 60 ? `${Math.floor(s / 60)} min ${s % 60} s` : `${s} s`;
const COLUNAS = ["Magia", "Tipo", "Golpes", "Crítico", "Maior", "Total", "% do tipo"];

export default function LutasAddon() {
  const [texto, setTexto] = useState("");
  const [lutas, setLutas] = useState(null);
  const [qual, setQual] = useState(0);
  const [aviso, setAviso] = useState("");

  useEffect(() => {
    const salvo = lerLocal();
    if (salvo) { setTexto(salvo); setLutas(lerLutas(salvo)); }
  }, []);

  function mostrar() {
    const lidas = lerLutas(texto);
    if (!lidas || !lidas.length) {
      setAviso("Não reconheci esse texto. No jogo, digite /wmc lutas, aperte Ctrl+C e cole aqui o texto inteiro.");
      return;
    }
    setAviso("");
    setLutas(lidas);
    setQual(0);
    gravarLocal(texto);
  }

  function limpar() {
    setTexto(""); setLutas(null); setAviso(""); gravarLocal("");
  }

  const f = lutas && lutas[qual];
  const magias = f ? [...f.magias].sort((a, b) => (a.cura - b.cura) || (b.total - a.total)) : [];

  return (
    <section className="sec" id="lutas">
      <p className="chamada">WoW Meter Combat</p>
      <h2>Lutas do addon</h2>
      <p className="nota">O addon guarda as suas últimas 30 lutas. No jogo, digite <code>/wmc lutas</code> (ou <code>/wmc fights</code>), aperte Ctrl+C e cole aqui. Fica salvo só neste navegador.</p>
      <textarea className="colar" value={texto} onChange={e => setTexto(e.target.value)}
        placeholder="WMC-FIGHTS;1 …" rows={4} spellCheck={false} aria-label="Texto do /wmc lutas"/>
      <div className="botoes">
        <button className="btn" type="button" onClick={mostrar}>Mostrar lutas</button>
        {lutas && <button className="btn sec" type="button" onClick={limpar}>Limpar</button>}
      </div>
      {aviso && <p className="nota" role="alert">{aviso}</p>}

      {f && (
        <>
          <div className="ctrl">
            <div className="ctrl-dir">
              <label htmlFor="luta">Luta</label>
              <select id="luta" value={qual} onChange={e => setQual(Number(e.target.value))}>
                {lutas.map((l, i) => (
                  <option key={i} value={i}>{l.quando} · {l.zona || "?"} · {duracao(l.segs)}</option>
                ))}
              </select>
            </div>
            <span className="periodo">{f.quem}{f.classe ? ` · ${f.classe.toLowerCase()}` : ""}</span>
          </div>
          <dl className="faixa">
            <Fig rotulo="Dano" valor={num(f.dano)} detalhe={`${num(f.dano / f.segs)} DPS em ${duracao(f.segs)}`}/>
            <Fig rotulo="Cura" valor={num(f.cura)} detalhe={f.cura ? `overheal ${fpct(pct(f.overheal, f.cura + f.overheal))}` : "nenhuma"}/>
            <Fig rotulo="Crítico" valor={fpct(pct(f.crits, f.acertos))} detalhe={`${num(f.acertos)} acertos`}/>
            <Fig rotulo="Erros" valor={fpct(pct(f.erros, f.acertos + f.erros))} detalhe={`${num(f.erros)} de ${num(f.acertos + f.erros)}`}/>
            {f.wf > 0 && <Fig rotulo="Windfury" valor={num(f.wf)} detalhe="procs na luta"/>}
          </dl>
          <div className="scroll" style={{ marginTop: 24 }}>
            <table>
              <Cabeca colunas={COLUNAS}/>
              <tbody>
                {magias.map((m, i) => {
                  const todo = m.cura ? f.cura : f.dano;
                  return (
                    <tr key={i}>
                      <td>{m.nome}</td>
                      <td>{m.cura ? "cura" : "dano"}</td>
                      <td>{num(m.golpes)}</td>
                      <td>{fpct(pct(m.crits, m.golpes))}</td>
                      <td>{num(m.maior)}</td>
                      <td>{num(m.total)}</td>
                      <td>{fpct(pct(m.total, todo))}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <p className="nota">O addon só conta os números que o jogo deixa ler; golpes com valor escondido entram no crítico e nos erros, mas não no total.</p>
        </>
      )}
    </section>
  );
}

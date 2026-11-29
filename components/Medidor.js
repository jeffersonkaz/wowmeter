"use client";
// O medidor: escolher ou arrastar o log, ler no navegador e mostrar as abas Dano e Cura.
import { useCallback, useEffect, useRef, useState } from "react";
import { novoEstado, feed } from "@/lib/parser";
import { num, pct, fpct, nomeCurto, hora, totalDano, totalCura, curaBruta } from "@/lib/formato";
import PainelDano from "./PainelDano";
import PainelCura from "./PainelCura";
import Tooltip from "./Tooltip";

const INICIAL = "Ou arraste o arquivo WoWCombatLog para qualquer lugar desta página.";
const ABAS = ["dano", "cura"];
const lerLocal = k => { try { return localStorage.getItem(k); } catch (e) { return null; } };
const gravarLocal = (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} };

export default function Medidor() {
  const [dados, setDados] = useState(null); // { est, jogadores }
  const [guid, setGuid] = useState("");
  const [aba, setAba] = useState("dano");
  const [status, setStatus] = useState(INICIAL);
  const [sobre, setSobre] = useState(false);
  const [rotuloCopiar, setRotuloCopiar] = useState("Copiar resumo");
  const inputRef = useRef(null);
  const resultadoRef = useRef(null);
  const abaRefs = { dano: useRef(null), cura: useRef(null) };
  const temDados = useRef(false);

  const lerArquivo = useCallback(async file => {
    setStatus("Lendo " + file.name + "…");
    const est = novoEstado();
    let buf = "", lidos = 0;
    const processa = texto => {
      buf += texto;
      let i, ini = 0;
      while ((i = buf.indexOf("\n", ini)) >= 0) { feed(est, buf.slice(ini, i)); ini = i + 1; }
      buf = buf.slice(ini);
    };
    try {
      if (file.stream && window.TextDecoderStream) {
        const leitor = file.stream().pipeThrough(new TextDecoderStream()).getReader();
        for (;;) {
          const { value, done } = await leitor.read();
          if (done) break;
          lidos += value.length;
          processa(value);
          setStatus("Lendo… " + Math.min(99, Math.round(100 * lidos / file.size)) + "%");
        }
      } else {
        processa(await file.text());
      }
      if (buf) feed(est, buf);
    } catch (e) {
      setStatus("Não consegui ler esse arquivo: " + e.message);
      return;
    }
    const jogadores = Object.values(est.jogadores).filter(j => Object.keys(j.habs).length || Object.keys(j.curas).length);
    if (!jogadores.length) {
      setStatus("Nenhum dano ou cura de jogador encontrado. É mesmo um WoWCombatLog do Forever, gravado com você jogando?");
      return;
    }
    jogadores.sort((a, b) => (totalDano(b) + totalCura(b)) - (totalDano(a) + totalCura(a)));
    const salvo = lerLocal("relatorio-jogador");
    const escolhido = jogadores.find(j => nomeCurto(j.nome) === salvo) || jogadores[0];
    // Aba inicial: a do link (#dano/#cura), senão a última usada, senão a que combina com o personagem
    const pelaFuncao = totalCura(escolhido) > totalDano(escolhido) ? "cura" : "dano";
    const doLink = ABAS.find(a => location.hash === "#" + a);
    const salva = ABAS.find(a => a === lerLocal("relatorio-aba"));
    setStatus(file.name + " · " + num(est.linhas) + " eventos de combate");
    setDados({ est, jogadores });
    setGuid(escolhido.guid);
    setAba(doLink || salva || pelaFuncao);
  }, []);

  const j = dados ? dados.est.jogadores[guid] : null;
  temDados.current = !!j;

  useEffect(() => { if (j) gravarLocal("relatorio-jogador", nomeCurto(j.nome)); }, [j]);
  useEffect(() => { if (temDados.current) gravarLocal("relatorio-aba", aba); }, [aba, j]);

  // Arrastar e soltar em qualquer lugar da página; links #dano e #cura trocam de aba
  useEffect(() => {
    const entra = e => { e.preventDefault(); setSobre(true); };
    const sai = e => { e.preventDefault(); setSobre(false); };
    const solta = e => { const f = e.dataTransfer.files[0]; if (f) lerArquivo(f); };
    const hash = () => {
      const nova = ABAS.find(a => location.hash === "#" + a);
      if (!nova) return;
      setAba(nova);
      if (temDados.current) resultadoRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    };
    for (const t of ["dragenter", "dragover"]) document.addEventListener(t, entra);
    for (const t of ["dragleave", "drop"]) document.addEventListener(t, sai);
    document.addEventListener("drop", solta);
    window.addEventListener("hashchange", hash);
    return () => {
      for (const t of ["dragenter", "dragover"]) document.removeEventListener(t, entra);
      for (const t of ["dragleave", "drop"]) document.removeEventListener(t, sai);
      document.removeEventListener("drop", solta);
      window.removeEventListener("hashchange", hash);
    };
  }, [lerArquivo]);

  function teclaAbas(e) {
    if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
    const nova = aba === "dano" ? "cura" : "dano";
    setAba(nova);
    abaRefs[nova].current?.focus();
  }

  function copiarResumo() {
    if (!j) return;
    const linhas = [`WoW Meter — ${nomeCurto(j.nome)} (${hora(j.inicio)} → ${hora(j.fim)})`];
    if (aba === "cura") {
      linhas.push(`Cura efetiva ${num(totalCura(j))} · overheal ${fpct(pct(curaBruta(j) - totalCura(j), curaBruta(j)))}`);
      for (const h of Object.values(j.curas).sort((a, b) => b.efetiva - a.efetiva)) {
        linhas.push(`${h.nome}: ${h.n} curas, crit ${fpct(pct(h.crit, h.n))}, overheal ${fpct(pct(h.overheal, h.total))}, efetiva ${num(h.efetiva)}`);
      }
      const fontes = Object.values(j.fontesMana).sort((a, b) => b.total - a.total);
      if (fontes.length) linhas.push(`Mana recuperada ${num(j.mana)}: ` + fontes.map(m => `${m.nome} ${num(m.total)}`).join(", "));
    } else {
      for (const h of Object.values(j.habs).sort((a, b) => b.dano - a.dano)) {
        linhas.push(`${h.nome}: ${h.tent} tent., crit ${fpct(pct(h.crit, h.acertos))}, errou ${fpct(pct(h.miss, h.tent))}, esquiva ${fpct(pct(h.dodge, h.tent))}, aparo ${fpct(pct(h.parry, h.tent))}, dano ${num(h.dano)}`);
      }
    }
    navigator.clipboard.writeText(linhas.join("\n")).then(
      () => { setRotuloCopiar("Copiado!"); setTimeout(() => setRotuloCopiar("Copiar resumo"), 1800); },
      () => setRotuloCopiar("Seu navegador bloqueou a cópia"));
  }

  return (
    <>
      <section className="hero">
        <img className="hero-art" src="/hero.avif" alt=""/>
        <div className="hero-sombra"/>
        <div className="wrap">
          <p className="chamada">Análise de combate</p>
          <h1>Relatório de combate</h1>
          <p className="intro">Dano e cura de cada habilidade — crítico, erro, esquiva, aparo, glancing, bloqueio e overheal — lidos do log de combate do WoW Forever. O arquivo é lido no seu navegador e não sai do seu computador.</p>
          <div className="botoes">
            <button className={sobre ? "btn sobre" : "btn"} id="zona" type="button" onClick={() => inputRef.current?.click()}>
              Escolher arquivo de log <span aria-hidden="true">↗</span>
            </button>
            <a className="btn sec" href="#como">Como gravar o log <span aria-hidden="true">↗</span></a>
          </div>
          <input ref={inputRef} id="arquivo" type="file" accept=".txt" hidden
            onChange={e => { const f = e.target.files[0]; if (f) lerArquivo(f); e.target.value = ""; }}/>
          <p id="estado" aria-live="polite">{status}</p>
        </div>
      </section>

      {j && (
        <div className="wrap" id="resultado" ref={resultadoRef}>
          <div className="ctrl">
            <div className="abas" role="tablist" aria-label="Tipo de análise" onKeyDown={teclaAbas}>
              {ABAS.map(a => (
                <button key={a} ref={abaRefs[a]} type="button" role="tab" id={`aba-${a}`} aria-controls={`painel-${a}`}
                  aria-selected={aba === a} tabIndex={aba === a ? 0 : -1} onClick={() => setAba(a)}>
                  {a === "dano" ? "Dano" : "Cura"}
                </button>
              ))}
            </div>
            <div className="ctrl-dir">
              <label htmlFor="jogador">Personagem</label>
              <select id="jogador" value={guid} onChange={e => setGuid(e.target.value)}>
                {dados.jogadores.map(p => <option key={p.guid} value={p.guid}>{nomeCurto(p.nome)}</option>)}
              </select>
              <button className="btn sec" id="copiar" type="button" onClick={copiarResumo}>{rotuloCopiar}</button>
              <span className="periodo" id="periodo">{hora(j.inicio)} → {hora(j.fim)}</span>
            </div>
          </div>

          <div id="painel-dano" role="tabpanel" aria-labelledby="aba-dano" hidden={aba !== "dano"}>
            <PainelDano j={j}/>
          </div>
          <div id="painel-cura" role="tabpanel" aria-labelledby="aba-cura" hidden={aba !== "cura"}>
            <PainelCura j={j}/>
          </div>
        </div>
      )}
      <Tooltip/>
    </>
  );
}

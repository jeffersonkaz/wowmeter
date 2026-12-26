"use client";
// O medidor: escolher ou arrastar o log, ler no navegador e mostrar as abas, por luta.
import { useCallback, useEffect, useRef, useState } from "react";
import { novoEstado, feed, fecharLeitura, duracaoPara } from "@/lib/parser";
import { num, pct, fpct, nomeCurto, hora, mmss, totalDano, totalCura, curaBruta } from "@/lib/formato";
import PainelGrupo from "./PainelGrupo";
import PainelDano from "./PainelDano";
import PainelCura from "./PainelCura";
import PainelRecebido from "./PainelRecebido";
import PainelMortes from "./PainelMortes";
import PainelAuras from "./PainelAuras";
import PainelLancamentos from "./PainelLancamentos";
import PainelFicha from "./PainelFicha";
import PainelReplay from "./PainelReplay";
import Tooltip from "./Tooltip";

const INICIAL = "Ou arraste o arquivo WoWCombatLog para qualquer lugar desta página.";
const ABAS = ["grupo", "dano", "cura", "recebido", "mortes", "auras", "lancamentos", "ficha", "replay"];
const NOMES_ABAS = { grupo: "Grupo", dano: "Dano", cura: "Cura", recebido: "Recebido", mortes: "Mortes", auras: "Auras", lancamentos: "Lançamentos", ficha: "Ficha", replay: "Replay" };
const temAlgo = j => Object.keys(j.habs).length || Object.keys(j.curas).length || j.danoRecebido || j.nLancados;
const rotuloLuta = l => `${hora(l.inicio)} · ${l.nome}${l.tentativa > 1 ? ` (${l.tentativa}ª)` : ""} · ${mmss(l.duracao)} · ${l.sucesso ? "morto" : l.sucesso === false ? "não matou" : "?"}`;
const lerLocal = k => { try { return localStorage.getItem(k); } catch (e) { return null; } };
const gravarLocal = (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} };
// Replay: só chefes de dungeons e raids, com posições do registro avançado
export const temReplay = (est, l) => !!(l && l.instanciada && est.posicoes[l.chave] && Object.keys(est.posicoes[l.chave]).length);

export default function Medidor() {
  const [dados, setDados] = useState(null); // { est }
  const [guid, setGuid] = useState("");
  const [chave, setChave] = useState("tudo");
  const [aba, setAba] = useState("grupo");
  const [status, setStatus] = useState(INICIAL);
  const [sobre, setSobre] = useState(false);
  const [rotuloCopiar, setRotuloCopiar] = useState("Copiar resumo");
  const [replayT, setReplayT] = useState(null); // momento para abrir o replay (vindo das mortes ou dos gráficos)
  const inputRef = useRef(null);
  const resultadoRef = useRef(null);
  const abaRefs = useRef({});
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
      fecharLeitura(est);
    } catch (e) {
      setStatus("Não consegui ler esse arquivo: " + e.message);
      return;
    }
    const jogadores = Object.values(est.segs.tudo.jogadores).filter(j => Object.keys(j.habs).length || Object.keys(j.curas).length);
    if (!jogadores.length) {
      setStatus("Nenhum dano ou cura de jogador encontrado. É mesmo um WoWCombatLog do Forever, gravado com você jogando?");
      return;
    }
    jogadores.sort((a, b) => (totalDano(b) + totalCura(b)) - (totalDano(a) + totalCura(a)));
    const salvo = lerLocal("relatorio-jogador");
    const escolhido = jogadores.find(j => nomeCurto(j.nome) === salvo) || jogadores[0];
    // Aba inicial: a do link (#dano/#cura...), senão a última usada, senão Grupo
    const doLink = ABAS.find(a => location.hash === "#" + a);
    const salva = ABAS.find(a => a === lerLocal("relatorio-aba"));
    const lutas = est.lutas.length;
    setStatus(`${file.name} · ${num(est.linhas)} eventos · ${lutas} ${lutas === 1 ? "luta contra chefe" : "lutas contra chefes"}${est.avancado ? " · registro avançado" : " · sem o registro avançado"}`);
    setDados({ est });
    setChave("tudo");
    setGuid(escolhido.guid);
    setAba(doLink || salva || "grupo");
  }, []);

  const est = dados ? dados.est : null;
  const seg = est ? (est.segs[chave] || est.segs.tudo) : null;
  const jogadoresSeg = seg ? Object.values(seg.jogadores).filter(temAlgo)
    .sort((a, b) => (totalDano(b) + totalCura(b)) - (totalDano(a) + totalCura(a))) : [];
  const j = seg ? (seg.jogadores[guid] || jogadoresSeg[0] || null) : null;
  const luta = est ? est.lutas.find(l => l.chave === chave) || null : null;
  const comReplay = est ? temReplay(est, luta) : false;
  const abas = ABAS.filter(a => a !== "replay" || comReplay);
  temDados.current = !!j;

  // a aba Replay some quando a luta escolhida não tem replay: volta para Grupo
  useEffect(() => { if (est && aba === "replay" && !comReplay) setAba("grupo"); }, [est, aba, comReplay]);

  function irReplay(chaveLuta, tempo) {
    setChave(chaveLuta);
    setReplayT({ t: Math.max(0, tempo), n: Date.now() });
    setAba("replay");
    resultadoRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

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
    const i = abas.indexOf(aba);
    const nova = abas[(i + (e.key === "ArrowRight" ? 1 : abas.length - 1)) % abas.length];
    setAba(nova);
    abaRefs.current[nova]?.focus();
  }

  function escolher(g, novaAba) {
    setGuid(g);
    if (novaAba) setAba(novaAba);
    resultadoRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function copiarResumo() {
    if (!j) return;
    const titulo = luta ? rotuloLuta(luta) : seg.nome;
    const linhas = [];
    if (aba === "grupo") {
      linhas.push(`WoW Meter — ${titulo}`);
      for (const p of jogadoresSeg) {
        const dur = duracaoPara(est, chave, p) || 0;
        linhas.push(`${nomeCurto(p.nome)}: dano ${num(totalDano(p))}${dur ? ` (${num(totalDano(p) / dur)}/s)` : ""}, cura ${num(totalCura(p))}, mortes ${p.mortes}`);
      }
    } else if (aba === "cura") {
      linhas.push(`WoW Meter — ${nomeCurto(j.nome)} · ${titulo}`);
      linhas.push(`Cura efetiva ${num(totalCura(j))} · overheal ${fpct(pct(curaBruta(j) - totalCura(j), curaBruta(j)))}`);
      for (const h of Object.values(j.curas).sort((a, b) => b.efetiva - a.efetiva)) {
        linhas.push(`${h.nome}: ${h.n} curas, crit ${fpct(pct(h.crit, h.n))}, overheal ${fpct(pct(h.overheal, h.total))}, efetiva ${num(h.efetiva)}`);
      }
      const fontes = Object.values(j.fontesMana).sort((a, b) => b.total - a.total);
      if (fontes.length) linhas.push(`Mana recuperada ${num(j.mana)}: ` + fontes.map(m => `${m.nome} ${num(m.total)}`).join(", "));
    } else {
      linhas.push(`WoW Meter — ${nomeCurto(j.nome)} · ${titulo}`);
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
          <p className="intro">Cada luta contra chefe separada: o grupo lado a lado, dano e cura por habilidade, o que bateu em você, as mortes com a vida antes de cada golpe, buffs e debuffs, lançamentos e a ficha de cada um — lidos do log de combate do WoW Forever. O arquivo é lido no seu navegador e não sai do seu computador.</p>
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
            <div className="ctrl-dir">
              <label htmlFor="luta">Luta</label>
              <select id="luta" value={chave} onChange={e => { setChave(e.target.value); setReplayT(null); }}>
                <option value="tudo">Tudo ({mmss(est.tFim || 0)})</option>
                {est.lutas.length > 0 && <option value="trash">Fora dos chefes</option>}
                {est.lutas.map(l => <option key={l.chave} value={l.chave}>{rotuloLuta(l)}</option>)}
              </select>
              <label htmlFor="jogador">Personagem</label>
              <select id="jogador" value={j.guid} onChange={e => setGuid(e.target.value)}>
                {jogadoresSeg.map(p => <option key={p.guid} value={p.guid}>{nomeCurto(p.nome)}</option>)}
              </select>
              <button className="btn sec" id="copiar" type="button" onClick={copiarResumo}>{rotuloCopiar}</button>
            </div>
          </div>
          <div className="abas" role="tablist" aria-label="Tipo de análise" onKeyDown={teclaAbas}>
            {abas.map(a => (
              <button key={a} ref={el => { abaRefs.current[a] = el; }} type="button" role="tab" id={`aba-${a}`} aria-controls={`painel-${a}`}
                aria-selected={aba === a} tabIndex={aba === a ? 0 : -1} onClick={() => setAba(a)}>
                {NOMES_ABAS[a]}
              </button>
            ))}
          </div>

          <div id={`painel-${aba}`} role="tabpanel" aria-labelledby={`aba-${aba}`} className="painel">
            {aba === "grupo" && <PainelGrupo est={est} chave={chave} luta={luta} jogadores={jogadoresSeg} guid={j.guid} onEscolher={escolher} onReplay={comReplay ? irReplay : null}/>}
            {aba === "dano" && <PainelDano est={est} chave={chave} luta={luta} j={j}/>}
            {aba === "cura" && <PainelCura est={est} chave={chave} luta={luta} j={j}/>}
            {aba === "recebido" && <PainelRecebido est={est} chave={chave} j={j}/>}
            {aba === "mortes" && <PainelMortes est={est} chave={chave} guid={j.guid} onReplay={irReplay} temReplay={l => temReplay(est, l)}/>}
            {aba === "auras" && <PainelAuras est={est} chave={chave} luta={luta} j={j}/>}
            {aba === "lancamentos" && <PainelLancamentos est={est} chave={chave} luta={luta} j={j}/>}
            {aba === "ficha" && <PainelFicha est={est} luta={luta} j={j}/>}
            {aba === "replay" && comReplay && <PainelReplay key={luta.chave} est={est} luta={luta} guid={j.guid} pulo={replayT}/>}
          </div>
        </div>
      )}
      <Tooltip/>
    </>
  );
}

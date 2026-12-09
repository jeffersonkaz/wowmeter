"use client";
// Inglês ou português só nos nomes dos itens; o resto do site fica em português.
// A escolha fica guardada no navegador (localStorage) e vale para todas as páginas do mercado.
import { useEffect, useState } from "react";

const CHAVE = "wm-nomes"; // o mesmo nome está em app/mercado/layout.js

export default function SeletorNomes() {
  const [lingua, setLingua] = useState("en");
  useEffect(() => {
    let l = "en";
    try { l = localStorage.getItem(CHAVE) === "pt" ? "pt" : "en"; } catch (e) {}
    document.documentElement.dataset.nomes = l;
    setLingua(l);
  }, []);
  const escolher = (l) => {
    setLingua(l);
    document.documentElement.dataset.nomes = l;
    try { localStorage.setItem(CHAVE, l); } catch (e) {}
  };
  return (
    <div className="seletor-nomes" role="group" aria-label="Idioma dos nomes dos itens">
      <span>Nomes dos itens</span>
      <button type="button" aria-pressed={lingua === "en"} onClick={() => escolher("en")}>Inglês</button>
      <button type="button" aria-pressed={lingua === "pt"} onClick={() => escolher("pt")}>Português</button>
    </div>
  );
}


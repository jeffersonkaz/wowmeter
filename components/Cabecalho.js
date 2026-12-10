"use client";
// Cabeçalho do site: marca e as duas seções (Combate e Mercado), com a seção atual acesa.
// Dano, Cura e Como gravar ficam como abas e seções dentro da página de combate.
import { usePathname } from "next/navigation";

const SECOES = [
  { href: "/", nome: "Combate", ativa: (p) => !p.startsWith("/mercado") },
  { href: "/mercado/horda", nome: "Mercado", ativa: (p) => p.startsWith("/mercado") },
];

export default function Cabecalho() {
  const caminho = usePathname() || "/";
  return (
    <header className="topo">
      <div className="wrap">
        <a className="marca" href="/">
          <img src="/martelo.png" alt="" width="46" height="46"/>
          <span><b>WoW Meter</b><small>Combate e mercado do WoW Forever</small></span>
        </a>
      </div>
      <nav className="menu" aria-label="Seções">
        {SECOES.map((s) => (
          <a key={s.href} href={s.href} aria-current={s.ativa(caminho) ? "page" : undefined}>{s.nome}</a>
        ))}
      </nav>
    </header>
  );
}

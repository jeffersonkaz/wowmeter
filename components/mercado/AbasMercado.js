"use client";
// Abas do mercado (Preços, Fabricação, Lista de compras) da casa que está aberta.
import Link from "next/link";
import { usePathname } from "next/navigation";

export default function AbasMercado() {
  const partes = (usePathname() || "").split("/");
  const casa = partes[2] || "horda";
  const aba = partes[3] || "";
  const itens = [
    { href: casa === "horda" ? "/" : `/mercado/${casa}`, nome: "Preços", ativo: aba === "" || aba === "item" },
    { href: `/mercado/${casa}/fabricacao`, nome: "Fabricação", ativo: aba === "fabricacao" },
    { href: `/mercado/${casa}/lista-de-compras`, nome: "Lista de compras", ativo: aba === "lista-de-compras" },
  ];
  return (
    <nav className="abas-mercado" aria-label="Seções do mercado">
      {itens.map((i) => <Link key={i.href} href={i.href} aria-current={i.ativo ? "page" : undefined}>{i.nome}</Link>)}
    </nav>
  );
}

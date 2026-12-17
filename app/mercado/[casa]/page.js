// Mercado de uma casa de leilões: a página de preços fica em components/mercado/PrecosCasa.js.
// A casa da Horda (Normal) é a página inicial; /mercado/horda leva para lá.
import { permanentRedirect } from "next/navigation";
import { casaPorSlug, urlCasa } from "@/lib/mercado";
import PrecosCasa from "@/components/mercado/PrecosCasa";
import { meta } from "@/lib/seo";

export const revalidate = 300;

export async function generateMetadata({ params }) {
  const { casa } = await params;
  const c = casaPorSlug(casa);
  if (!c) return {};
  return meta({
    titulo: `${c.faccao} (${c.regras})`, caminho: urlCasa(c),
    descricao: `Preços da casa de leilões ${c.faccao === "Neutra" ? "neutra" : `da ${c.faccao}`} (${c.regras}) no WoW Forever, atualizados de hora em hora: itens mais negociados, maiores altas e quedas e vendas das últimas 24 horas.`,
  });
}

// /mercado/horda virou a página inicial: leva para lá com os mesmos filtros
export default async function PaginaMercado({ params, searchParams }) {
  const { casa: slug } = await params;
  const sp = await searchParams;
  if (slug === "horda") {
    const s = new URLSearchParams(Object.entries(sp).flatMap(([k, v]) => (Array.isArray(v) ? v : [v]).map((x) => [k, x]))).toString();
    permanentRedirect(s ? `/?${s}` : "/");
  }
  return <PrecosCasa slug={slug} sp={sp}/>;
}


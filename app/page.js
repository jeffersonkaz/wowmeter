// Página inicial: o mercado da casa de leilões da Horda (Normal). O log de combate fica em /combate.
import MoldeMercado from "@/components/mercado/MoldeMercado";
import PrecosCasa from "@/components/mercado/PrecosCasa";
import { meta } from "@/lib/seo";
import "./mercado/mercado.css";

export const revalidate = 300;

export const metadata = meta({
  tituloCompleto: "WoW Meter · Mercado, profissões e combate do WoW Forever",
  descricao: "Preços da casa de leilões do WoW Forever de hora em hora: itens mais negociados, altas e quedas, lucro de fabricação, leveling de profissões de 1 a 300 e análise do log de combate.",
  caminho: "/",
});

export default async function Inicio({ searchParams }) {
  return (
    <MoldeMercado>
      <PrecosCasa slug="horda" sp={await searchParams}/>
    </MoldeMercado>
  );
}

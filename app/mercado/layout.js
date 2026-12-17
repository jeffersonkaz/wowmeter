import MoldeMercado from "@/components/mercado/MoldeMercado";
import { meta } from "@/lib/seo";
import "./mercado.css";

export const metadata = {
  ...meta({ descricao: "Preços, vendas e tendências da casa de leilões do WoW Forever (EUA), atualizados de hora em hora direto da Blizzard." }),
  title: { default: "Mercado da casa de leilões", template: "%s · Mercado · WoW Meter" },
};

export default function LayoutMercado({ children }) {
  return <MoldeMercado>{children}</MoldeMercado>;
}

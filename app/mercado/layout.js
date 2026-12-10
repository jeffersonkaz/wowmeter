import SeletorNomes from "@/components/mercado/SeletorNomes";
import TooltipItem from "@/components/mercado/TooltipItem";
import AbasMercado from "@/components/mercado/AbasMercado";
import { meta } from "@/lib/seo";
import "./mercado.css";

// Aplica a escolha de idioma dos nomes antes de a página aparecer (o nome "wm-nomes" está também no SeletorNomes)
const SCRIPT = `try{if(localStorage.getItem("wm-nomes")==="pt")document.documentElement.dataset.nomes="pt"}catch(e){}`;

export const metadata = {
  ...meta({ descricao: "Preços, vendas e tendências da casa de leilões do WoW Forever (EUA), atualizados de hora em hora direto da Blizzard." }),
  title: { default: "Mercado da casa de leilões", template: "%s · Mercado · WoW Meter" },
};

export default function LayoutMercado({ children }) {
  return (
    <div id="mercado">
      <script dangerouslySetInnerHTML={{ __html: SCRIPT }}/>
      <div className="barra-nomes wrap"><AbasMercado/><SeletorNomes/></div>
      {children}
      <TooltipItem/>
      <footer className="wrap rodape-mercado">
        <p>Auction data from Blizzard Entertainment&apos;s Game Data API. Not affiliated with or endorsed by Blizzard Entertainment.</p>
        <p>Preços das casas de leilões dos EUA e das Américas do WoW Forever, lidos de hora em hora. Vendas são estimadas: um leilão que some antes de expirar conta como vendido; se ele custava mais que o menor preço do momento, conta como cancelado.</p>
      </footer>
    </div>
  );
}

// Molde das páginas do mercado: abas, seletor de nomes, tooltip dos itens e o rodapé da Blizzard.
// Usado pelo layout de /mercado e pela página inicial (que mostra o mercado da Horda).
import SeletorNomes from "@/components/mercado/SeletorNomes";
import TooltipItem from "@/components/mercado/TooltipItem";
import AbasMercado from "@/components/mercado/AbasMercado";

// Aplica a escolha de idioma dos nomes antes de a página aparecer (o nome "wm-nomes" está também no SeletorNomes)
const SCRIPT = `try{if(localStorage.getItem("wm-nomes")==="pt")document.documentElement.dataset.nomes="pt"}catch(e){}`;

export default function MoldeMercado({ children }) {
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

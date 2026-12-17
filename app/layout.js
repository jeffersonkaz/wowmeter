import { Inter, Ubuntu } from "next/font/google";
import { Analytics } from "@vercel/analytics/next";
import Cabecalho from "@/components/Cabecalho";
import Glifos from "@/components/Glifos";
import { meta } from "@/lib/seo";
import "./globals.css";

const inter = Inter({ subsets: ["latin"], weight: ["400", "600", "700", "800"], variable: "--font-inter" });
const ubuntu = Ubuntu({ subsets: ["latin"], weight: ["400", "500", "700"], variable: "--font-titulo" });

const DESCRICAO = "Mercado, profissões e combate do WoW Forever: preços do leilão de hora em hora, lucro de fabricação, leveling de profissões de 1 a 300 e dano e cura por habilidade.";

export const metadata = {
  ...meta({ descricao: DESCRICAO, imagem: "site" }),
  metadataBase: new URL("https://wowmeter.com.br"),
  title: { default: "WoW Meter · Mercado, profissões e combate do WoW Forever", template: "%s · WoW Meter" },
  applicationName: "WoW Meter",
  keywords: ["WoW Forever", "World of Warcraft", "casa de leilões", "auction house", "preços", "log de combate", "profissões", "leveling"],
};

export default function RootLayout({ children }) {
  return (
    <html lang="pt-BR" className={`${inter.variable} ${ubuntu.variable}`} suppressHydrationWarning>
      <body>
        <Glifos/>
        <Cabecalho/>
        {children}
        <Analytics/>
      </body>
    </html>
  );
}

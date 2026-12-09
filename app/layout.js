import { Inter, Ubuntu } from "next/font/google";
import { Analytics } from "@vercel/analytics/next";
import Cabecalho from "@/components/Cabecalho";
import Glifos from "@/components/Glifos";
import "./globals.css";

const inter = Inter({ subsets: ["latin"], weight: ["400", "600", "700", "800"], variable: "--font-inter" });
const ubuntu = Ubuntu({ subsets: ["latin"], weight: ["400", "500", "700"], variable: "--font-titulo" });

export const metadata = {
  metadataBase: new URL("https://wowmeter.com.br"),
  title: { default: "WoW Meter", template: "%s · WoW Meter" },
  description: "Dano e cura de cada habilidade — crítico, erro, esquiva, aparo, glancing e overheal — lidos do log de combate do WoW Forever.",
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

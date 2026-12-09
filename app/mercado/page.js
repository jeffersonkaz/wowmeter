import { redirect } from "next/navigation";

// /mercado abre a casa da Horda (Normal); as outras ficam no seletor da página
export default function Mercado() {
  redirect("/mercado/horda");
}

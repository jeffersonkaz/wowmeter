// Lista de compras: soma os materiais das receitas escolhidas na página de fabricação (a lista fica no navegador).
import Link from "next/link";
import { notFound } from "next/navigation";
import { casaPorSlug, nomeCasa, consulta } from "@/lib/mercado";
import ListaCompras from "@/components/mercado/ListaCompras";
import { meta } from "@/lib/seo";

export const revalidate = 3600;

export async function generateMetadata({ params }) {
  const { casa } = await params;
  const c = casaPorSlug(casa);
  if (!c) return {};
  // a lista é de cada pessoa (fica no navegador): não entra no Google
  return meta({ titulo: `Lista de compras · ${c.faccao} (${c.regras})`, caminho: `/mercado/${c.slug}/lista-de-compras`,
    descricao: "A sua lista de compras de materiais para fabricar, com os preços da casa de leilões do WoW Forever.", indexar: false });
}

export default async function Lista({ params }) {
  const { casa: slug } = await params;
  const casa = casaPorSlug(slug);
  if (!casa) notFound();
  const profs = await consulta("professions?select=profession_id,slug,name_en,name_pt&order=ord", { revalidar: 3600 }).then((r) => r.dados).catch(() => []);
  return (
    <main className="mercado fabricacao fab-faixa">
      <section className="cabeca">
        <div className="wrap">
          <p className="trilha"><Link href={`/mercado/${casa.slug}`}>Mercado · {nomeCasa(casa)}</Link> › <Link href={`/mercado/${casa.slug}/fabricacao`}>Fabricação</Link> › Lista de compras</p>
          <h1>Lista de compras</h1>
          <p className="intro-fab">Junte várias receitas numa lista só: os materiais são somados e precificados com os preços de agora da casa {nomeCasa(casa)}.
            Adicione receitas com o botão <b>+ lista</b> nas páginas de fabricação. A lista fica guardada neste navegador.</p>
        </div>
      </section>
      <div className="wrap">
        <ListaCompras casa={casa.slug} casaId={casa.id} profs={profs}/>
      </div>
    </main>
  );
}

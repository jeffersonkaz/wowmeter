// Lucro de fabricação numa casa: um card por profissão com quantas receitas dão lucro e as 3 melhores.
import Link from "next/link";
import { notFound } from "next/navigation";
import { casaPorSlug, nomeCasa, num, resumoFabricacao, horaBrasilia, consulta } from "@/lib/mercado";
import { Moeda, NomeItem, IconeItem } from "@/components/mercado/Pecas";
import { meta } from "@/lib/seo";

export const revalidate = 300;

export async function generateMetadata({ params }) {
  const { casa } = await params;
  const c = casaPorSlug(casa);
  if (!c) return {};
  return meta({
    titulo: `Lucro de fabricação · ${c.faccao} (${c.regras})`, caminho: `/mercado/${c.slug}/fabricacao`, imagem: "fabricacao",
    descricao: `Quais receitas dão lucro agora na casa de leilões ${c.faccao === "Neutra" ? "neutra" : `da ${c.faccao}`} (${c.regras}) do WoW Forever: custo dos materiais, preço de venda e lucro por profissão, com guia de leveling de 1 a 300.`,
  });
}

export default async function Fabricacao({ params }) {
  const { casa: slug } = await params;
  const casa = casaPorSlug(slug);
  if (!casa) notFound();
  const [profs, info] = await Promise.all([
    resumoFabricacao(casa.id).catch(() => []),
    consulta(`ah_houses?house_id=eq.${casa.id}&select=snapshot_at`).then((r) => r.dados[0]).catch(() => null),
  ]);
  const total = profs.reduce((s, p) => s + p.profitable, 0);
  const lider = [...profs].sort((a, b) => b.profitable - a.profitable)[0];

  return (
    <main className="mercado fabricacao">
      <section className="hero hero-mercado hero-fab">
        <img className="hero-art" src="/goblin-artesao.webp" alt="" width="1920" height="1080"/>
        <div className="hero-sombra"/>
        <div className="wrap">
          <p className="trilha"><Link href={`/mercado/${casa.slug}`}>Mercado · {nomeCasa(casa)}</Link> › Fabricação</p>
          <h1>Lucro de fabricação</h1>
          <p className="intro-fab">
            <b>{num(total)}</b> fabricações dão lucro na casa {nomeCasa(casa)} agora
            {lider ? <>, e <b><span className="n-en">{lider.name_en}</span><span className="n-pt">{lider.name_pt}</span></b> tem mais, com {num(lider.profitable)}</> : null}.
            Cada receita usa o preço de agora dos materiais e o que o item feito vende, já sem a taxa de 5% da casa.
          </p>
        </div>
      </section>

      <div className="wrap">
        <div className="profs">
          {profs.map((p, i) => (
            <Link key={p.profession_id} href={`/mercado/${casa.slug}/fabricacao/${p.slug}`} className={`prof${i === 0 ? " lider" : ""}`}>
              <span className="prof-topo">
                <h2><span className="n-en">{p.name_en}</span><span className="n-pt">{p.name_pt}</span></h2>
                {p.icon && <img src={p.icon} alt="" width="44" height="44" className="ico-item"/>}
              </span>
              <span className="prof-num"><b>{num(p.profitable)}</b> com lucro de {num(p.total)} receitas</span>
              {p.top?.length ? (
                <ol>
                  {p.top.map((t) => (
                    <li key={t.item_id}>
                      <span className="item" data-item={t.item_id}>
                        <IconeItem item={t} tam={22}/>
                        <NomeItem item={{ name_en: t.item_en, name_pt: t.item_pt, quality: t.quality }} id={t.item_id}/>
                      </span>
                      <Moeda c={t.profit} semCobre={t.profit >= 10000}/>
                    </li>
                  ))}
                </ol>
              ) : <p className="vazio">nada dando lucro agora</p>}
            </Link>
          ))}
        </div>

        <details className="como">
          <summary>Como isto é calculado</summary>
          <p>Os materiais custam o preço de mercado na casa de leilões. Linhas, tinturas, frascos, fluxos e temperos que o
            vendedor de profissão vende custam o preço do vendedor (ou o da casa, se estiver mais barato). O lucro é o que o item
            feito vende, menos 5% da casa de leilões, menos os materiais. Uma receita só conta como lucrativa se o item feito
            vendeu nas últimas 24 horas.</p>
          <p>As receitas vêm dos dados do próprio jogo (API da Blizzard). Receitas raras, tempo de recarga e especializações não
            entram na conta, e um item que vende devagar não vai vender muitos por esse preço. Veja a página do item antes de
            fabricar em quantidade.</p>
        </details>

        <p className="nota">Preços do retrato das {horaBrasilia(info?.snapshot_at)} (horário de Brasília).</p>
      </div>
    </main>
  );
}

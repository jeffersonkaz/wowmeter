// Lucro de uma profissão numa casa: resumo, abas das profissões e a tabela de receitas (filtros no navegador).
import Link from "next/link";
import { notFound } from "next/navigation";
import { casaPorSlug, nomeCasa, num, resumoFabricacao, receitasProfissao, horaBrasilia, consulta } from "@/lib/mercado";
import { Moeda } from "@/components/mercado/Pecas";
import TabelaFabricacao from "@/components/mercado/TabelaFabricacao";
import { meta } from "@/lib/seo";

export const revalidate = 300;

async function dados(slug, profSlug) {
  const casa = casaPorSlug(slug);
  if (!casa) return null;
  const profs = await resumoFabricacao(casa.id).catch(() => []);
  const prof = profs.find((p) => p.slug === profSlug);
  return prof ? { casa, profs, prof } : null;
}

export async function generateMetadata({ params }) {
  const { casa, prof } = await params;
  const d = await dados(casa, prof);
  if (!d) return {};
  const onde = `${d.casa.faccao} (${d.casa.regras})`;
  return meta({
    titulo: `${d.prof.name_pt} · lucro de fabricação · ${onde}`, caminho: `/mercado/${d.casa.slug}/fabricacao/${d.prof.slug}`, imagem: "fabricacao",
    descricao: `Receitas de ${d.prof.name_pt} (${d.prof.name_en}) que dão lucro agora no WoW Forever, ${onde}: materiais, preço de venda, lucro por fabricação e por dia, com os preços do leilão de hora em hora.`,
  });
}

export default async function Profissao({ params, searchParams }) {
  const { casa: slug, prof: profSlug } = await params;
  const d = await dados(slug, profSlug);
  if (!d) notFound();
  const { casa, profs, prof } = d;
  const sp = await searchParams;
  const [linhas, info] = await Promise.all([
    receitasProfissao(casa.id, prof.profession_id).catch(() => []),
    consulta(`ah_houses?house_id=eq.${casa.id}&select=snapshot_at`).then((r) => r.dados[0]).catch(() => null),
  ]);
  const lucrativas = linhas.filter((r) => r.lucro > 0 && r.vend > 0).sort((a, b) => b.lucro - a.lucro);
  const melhor = lucrativas[0];
  const umaDeCada = lucrativas.reduce((s, r) => s + r.lucro, 0);
  const precificadas = linhas.filter((r) => r.ok).length;
  const ordem = [...profs].sort((a, b) => a.ord - b.ord);
  const N = (en, pt) => <><span className="n-en">{en}</span><span className="n-pt">{pt}</span></>;

  return (
    <main className="mercado fabricacao fab-faixa">
      <section className="cabeca">
        <div className="wrap">
          <p className="trilha">
            <Link href={`/mercado/${casa.slug}`}>Mercado · {nomeCasa(casa)}</Link> › <Link href={`/mercado/${casa.slug}/fabricacao`}>Fabricação</Link> › {N(prof.name_en, prof.name_pt)}
          </p>
          <h1 className="titulo-prof">
            {prof.icon && <img src={prof.icon} alt="" width="48" height="48" className="ico-item"/>}
            <span>Lucro de {N(prof.name_en, prof.name_pt)}</span>
          </h1>
          <p className="intro-fab">
            <b>{num(lucrativas.length)}</b> de {num(linhas.length)} receitas de {N(prof.name_en, prof.name_pt)} dão lucro na casa {nomeCasa(casa)} agora.
            {melhor ? <> A melhor é <Link href={`/mercado/${casa.slug}/item/${melhor.item}`} data-item={melhor.item}>{N(melhor.en, melhor.pt)}</Link>, com <b><Moeda c={melhor.lucro} semCobre={melhor.lucro >= 10000}/></b> por fabricação.</> : null}
          </p>
        </div>
      </section>

      <div className="wrap">
        <dl className="faixa faixa-fab">
          <div className="fig1"><dt>Receitas com lucro</dt><dd>{num(lucrativas.length)}</dd><small>de {num(linhas.length)}</small></div>
          <div className="fig1"><dt>Melhor fabricação</dt><dd>{melhor ? <Moeda c={melhor.lucro} semCobre={melhor.lucro >= 10000}/> : "—"}</dd><small>{melhor ? N(melhor.en, melhor.pt) : "nada dando lucro agora"}</small></div>
          <div className="fig1"><dt>Uma de cada</dt><dd>{umaDeCada ? <Moeda c={umaDeCada} semCobre/> : "—"}</dd><small>lucro fabricando uma de cada receita com lucro</small></div>
          <div className="fig1"><dt>Dá para precificar</dt><dd>{num(precificadas)}</dd><small>receitas com todos os materiais e o item à venda</small></div>
        </dl>

        {prof.profession_id !== 186 && (
          <p className="link-leveling"><Link href={`/mercado/${casa.slug}/fabricacao/${prof.slug}/leveling`}>Leveling de 1 a 300: custo e caminho →</Link></p>
        )}

        <nav className="abas-prof" aria-label="Profissões">
          {ordem.map((p) => (
            <Link key={p.slug} href={`/mercado/${casa.slug}/fabricacao/${p.slug}`} aria-current={p.slug === prof.slug ? "page" : undefined}>{N(p.name_en, p.name_pt)}</Link>
          ))}
        </nav>

        <TabelaFabricacao linhas={linhas} casa={casa.slug} prof={{ en: prof.name_en, pt: prof.name_pt, slug: prof.slug }}
          pericia={sp.pericia ? String(sp.pericia) : ""}/>

        <p className="nota">Preços do retrato das {horaBrasilia(info?.snapshot_at)} (horário de Brasília). Materiais vendidos pelo vendedor de
          profissão aparecem com um ponto dourado e custam o preço do vendedor. “Perícia até”: até que nível a receita ainda pode dar
          ponto de perícia (dados do Wowhead). O teto é 300: “nunca fica cinza” quer dizer que ela dá ponto até o fim.</p>
      </div>
    </main>
  );
}

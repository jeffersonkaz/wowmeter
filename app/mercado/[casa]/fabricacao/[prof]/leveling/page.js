// Guia de leveling de uma profissão numa casa: o caminho mais barato de uma perícia a outra, com os preços de agora,
// e quanto custa de 1 a 300 em cada casa dos EUA.
import Link from "next/link";
import { notFound } from "next/navigation";
import { CASAS, casaPorSlug, nomeCasa, consulta, receitasProfissao, horaBrasilia } from "@/lib/mercado";
import { caminho } from "@/lib/leveling";
import GuiaLeveling from "@/components/mercado/GuiaLeveling";
import { meta } from "@/lib/seo";

export const revalidate = 900;

async function profissoes() {
  // Fora do guia: Venenos (nem a API da Blizzard nem o Wowhead têm as receitas do Forever) e Mineração (sobe minerando)
  return consulta("professions?select=profession_id,slug,name_en,name_pt,icon,ord&order=ord&profession_id=not.in.(40,186)", { revalidar: 3600 }).then((r) => r.dados).catch(() => []);
}

export async function generateMetadata({ params }) {
  const { casa, prof } = await params;
  const c = casaPorSlug(casa);
  const p = (await profissoes()).find((x) => x.slug === prof);
  if (!c || !p) return {};
  const onde = `${c.faccao} (${c.regras})`;
  return meta({
    titulo: `Leveling de ${p.name_pt} de 1 a 300 · ${onde}`, caminho: `/mercado/${c.slug}/fabricacao/${p.slug}/leveling`, imagem: "fabricacao",
    descricao: `Guia de leveling de ${p.name_pt} (${p.name_en}) de 1 a 300 no WoW Forever pelo caminho mais barato com os preços de agora, ${onde}: o que fabricar em cada faixa, quantas vezes e a lista de compras.`,
  });
}

// O que vai para o navegador: só o que o cálculo e a tabela usam
// "H" ou "A" para escolher só vendedores de receita que atendem a facção da casa (neutra: qualquer um)
const faccaoDe = (c) => (c.faccao === "Horda" ? "H" : c.faccao === "Aliança" ? "A" : null);
const enxuto = (r) => ({ id: r.id, nome: r.nome, item: r.item, en: r.en, pt: r.pt, q: r.q, ic: r.ic, cls: r.cls, mat: r.mat, cores: r.cores,
  fonte: r.fonte, treino: r.treino, aprende: r.aprende, ritem: r.ritem, ritemAH: r.ritemAH, ritemVend: r.ritemVend, ritemEn: r.ritemEn, ritemPt: r.ritemPt, ritemFac: r.ritemFac });

export default async function Leveling({ params }) {
  const { casa: slug, prof: profSlug } = await params;
  const casa = casaPorSlug(slug);
  const profs = await profissoes();
  const prof = profs.find((p) => p.slug === profSlug);
  if (!casa || !prof) notFound();

  // Receitas desta casa e o custo de 1 a 300 em todas as casas (para mostrar a mais barata)
  const todas = await Promise.all(CASAS.map((c) => receitasProfissao(c.id, prof.profession_id).then((l) => ({ c, l })).catch(() => ({ c, l: [] }))));
  const aqui = todas.find((x) => x.c.id === casa.id)?.l || [];
  const porCasa = todas.map(({ c, l }) => ({ slug: c.slug, nome: nomeCasa(c), total: l.length ? caminho(l, 1, 300, { faccao: faccaoDe(c) }).total : 0 }))
    .filter((x) => x.total > 0).sort((a, b) => a.total - b.total);
  const info = await consulta(`ah_houses?house_id=eq.${casa.id}&select=snapshot_at`).then((r) => r.dados[0]).catch(() => null);
  const N = (en, pt) => <><span className="n-en">{en}</span><span className="n-pt">{pt}</span></>;

  return (
    <main className="mercado fabricacao fab-faixa">
      <section className="cabeca">
        <div className="wrap">
          <p className="trilha">
            <Link href={`/mercado/${casa.slug}`}>Mercado · {nomeCasa(casa)}</Link> › <Link href={`/mercado/${casa.slug}/fabricacao`}>Fabricação</Link> ›{" "}
            <Link href={`/mercado/${casa.slug}/fabricacao/${prof.slug}`}>{N(prof.name_en, prof.name_pt)}</Link> › Leveling
          </p>
          <h1 className="titulo-prof">
            {prof.icon && <img src={prof.icon} alt="" width="48" height="48" className="ico-item"/>}
            <span>Leveling de {N(prof.name_en, prof.name_pt)}</span>
          </h1>
        </div>
      </section>
      <div className="wrap">
        {prof.profession_id === 333 && (
          <p className="aviso">Encantamento: só entram as receitas que fazem um item (bastões, varinhas, óleos, couro encantado). Os
            encantamentos aplicados em equipamento não fazem item, não aparecem na casa de leilões e ficam fora deste cálculo, então o
            caminho real costuma sair mais barato.</p>
        )}
        <GuiaLeveling receitas={aqui.map(enxuto)} casa={casa.slug} faccao={faccaoDe(casa)} casaNome={nomeCasa(casa)} prof={{ slug: prof.slug, en: prof.name_en, pt: prof.name_pt }}
          porCasa={porCasa} profs={profs.map((p) => ({ slug: p.slug, en: p.name_en, pt: p.name_pt }))}/>
        <details className="como">
          <summary>Como isto é calculado</summary>
          <p>Cada receita tem quatro cores de dificuldade (laranja, amarelo, verde e cinza). Na laranja toda fabricação dá ponto; do
            amarelo até o cinza a chance cai aos poucos, e no cinza não sobe mais. Por isso a coluna “Vezes” é uma média: é quantas
            fabricações, em média, levam de um ponto ao outro.</p>
          <p>Para cada ponto de perícia o cálculo olha todas as receitas que você já pode aprender e escolhe a sequência que sai mais
            barata no total, contando os materiais pelo preço de agora na casa e, uma vez, o custo de aprender cada receita: o preço do
            treinador ou o item de receita comprado no vendedor ou na casa de leilões. Receitas que só caem de monstros ou vêm de
            missões entram apenas se o item de receita estiver à venda na casa. Receitas com tempo de recarga, como as transmutações e o
            Tecido Lunar, ficam de fora do caminho.</p>
          <p>Não entram: o custo de subir de nível no treinador (Aprendiz, Artesão, Especialista, Artífice), o valor de revender o que
            você fabricar e receitas de reputação. As cores e as origens das receitas vêm do Wowhead (WoW Forever).</p>
        </details>
        <p className="nota">Preços do retrato das {horaBrasilia(info?.snapshot_at)} (horário de Brasília).</p>
      </div>
    </main>
  );
}

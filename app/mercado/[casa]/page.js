// Mercado de uma casa de leilões: números da casa, painel de destaques e a lista de itens com filtros.
// Tudo é montado no servidor a partir do Supabase; filtros e ordenação vão na URL (funcionam sem JavaScript).
import Link from "next/link";
import { notFound } from "next/navigation";
import { consulta, CASAS, casaPorSlug, nomeCasa, CATEGORIAS, num, ouroCurto, horaBrasilia, haQuanto } from "@/lib/mercado";
import { Moeda, NomeItem, IconeItem, Variacao, Mini } from "@/components/mercado/Pecas";
import { meta } from "@/lib/seo";

export const revalidate = 300;
const POR_PAGINA = 50;

export async function generateMetadata({ params }) {
  const { casa } = await params;
  const c = casaPorSlug(casa);
  if (!c) return {};
  return meta({
    titulo: `${c.faccao} (${c.regras})`, caminho: `/mercado/${c.slug}`,
    descricao: `Preços da casa de leilões ${c.faccao === "Neutra" ? "neutra" : `da ${c.faccao}`} (${c.regras}) no WoW Forever, atualizados de hora em hora: itens mais negociados, maiores altas e quedas e vendas das últimas 24 horas.`,
  });
}

// Colunas que dá para ordenar: chave na URL -> coluna no banco e direção padrão
const ORDENS = {
  ouro: ["gold_24h", "desc"], nome: ["name_en", "asc"], menor: ["min_price", "desc"], h1: ["chg_1h", "desc"],
  mercado: ["mkt", "desc"], h24: ["chg_24h", "desc"], costume: ["vs_usual", "asc"], anunciados: ["qty", "desc"],
  vendidos: ["sold_24h", "desc"], taxa: ["sell_rate", "desc"],
};
const COLUNAS = "item_id,name_en,name_pt,quality,icon,class_name,min_price,mkt,qty,auctions,chg_1h,chg_24h,usual,vs_usual,sold_24h,expired_24h,sell_rate,spark";
const CURTAS = "item_id,name_en,name_pt,quality,icon,min_price,mkt,chg_24h,gold_24h,sold_24h,vs_usual,usual,sell_price,vendor_profit";

const enc = encodeURIComponent;

export default async function PaginaMercado({ params, searchParams }) {
  const { casa: slug } = await params;
  const casa = casaPorSlug(slug);
  if (!casa) notFound();
  const sp = await searchParams;
  const q = (sp.q || "").toString().trim().slice(0, 60);
  const cat = CATEGORIAS.some((c) => String(c.id) === sp.cat) ? sp.cat : "";
  const comVendas = sp.vendas === "1";
  const ordem = ORDENS[sp.ordem] ? sp.ordem : "ouro";
  const dir = sp.dir === "asc" || sp.dir === "desc" ? sp.dir : ORDENS[ordem][1];
  const pag = Math.max(1, Math.min(200, parseInt(sp.pag, 10) || 1));
  const filtrando = !!(q || cat || comVendas);

  // Filtros comuns (PostgREST)
  let filtro = `house_id=eq.${casa.id}`;
  if (q) {
    const termo = q.replace(/[(),*]/g, " ").trim();
    filtro += `&or=(${enc(`name_en.ilike.*${termo}*`)},${enc(`name_pt.ilike.*${termo}*`)})`;
  }
  if (cat) filtro += `&class_id=eq.${cat}`;
  if (comVendas) filtro += `&sold_24h=gt.0`;
  const [col] = ORDENS[ordem];
  const ordenacao = `${col}.${dir}.nullslast${col === "gold_24h" ? ",qty.desc" : ""},item_id.asc`;

  const base = `ah_market?house_id=eq.${casa.id}`;
  const destaque = (extra, ord) => consulta(`${base}&select=${CURTAS}&${extra}&order=${ord}&limit=5`).then((r) => r.dados).catch(() => []);
  let lista = [], total = 0, info = null, painel = null, erro = null;
  try {
    const pedidos = [
      consulta(`ah_market?${filtro}&select=${COLUNAS}&order=${ordenacao}&limit=${POR_PAGINA}&offset=${(pag - 1) * POR_PAGINA}`, { contar: true }),
      consulta(`ah_houses?house_id=eq.${casa.id}&select=snapshot_at,items,auctions,units,traded_1h,sold_1h,updated_at`),
    ];
    if (!filtrando && pag === 1) {
      pedidos.push(Promise.all([
        destaque("gold_24h=gt.0", "gold_24h.desc"),
        consulta(`rpc/best_crafts?p_house=${casa.id}&p_limit=5`).then((r) => r.dados).catch(() => []),
        destaque("chg_24h=not.is.null&qty=gte.5&mkt=gte.500", "chg_24h.desc"),
        destaque("chg_24h=not.is.null&qty=gte.5&mkt=gte.500", "chg_24h.asc"),
        destaque("vs_usual=lt.0.8&sold_24h=gt.2&mkt=gte.100", "vs_usual.asc"),
        destaque("vendor_profit=gt.0", "vendor_profit.desc"),
      ]));
    }
    const [l, h, p] = await Promise.all(pedidos);
    lista = l.dados; total = l.total; info = h.dados[0]; painel = p || null;
  } catch (e) {
    erro = e.message;
  }

  const paginas = Math.max(1, Math.ceil(total / POR_PAGINA));
  const url = (mudar) => {
    const v = { q, cat, vendas: comVendas ? "1" : "", ordem: ordem === "ouro" ? "" : ordem, dir: dir === ORDENS[ordem][1] ? "" : dir, pag: "", ...mudar };
    const s = Object.entries(v).filter(([, x]) => x).map(([k, x]) => `${k}=${enc(x)}`).join("&");
    return `/mercado/${casa.slug}${s ? `?${s}` : ""}#itens`;
  };
  const cab = (chave, texto, titulo) => {
    const ativo = ordem === chave;
    const nova = ativo ? (dir === "desc" ? "asc" : "desc") : ORDENS[chave][1];
    return (
      <th aria-sort={ativo ? (dir === "asc" ? "ascending" : "descending") : undefined}>
        <Link href={url({ ordem: chave === "ouro" ? "" : chave, dir: nova === ORDENS[chave][1] ? "" : nova })} title={titulo} className={ativo ? "ord ativo" : "ord"}>
          {texto}{ativo ? (dir === "desc" ? " ↓" : " ↑") : ""}
        </Link>
      </th>
    );
  };
  const linkItem = (id) => `/mercado/${casa.slug}/item/${id}`;
  const agora = Date.now();

  return (
    <main className="mercado">
      <section className="hero hero-mercado">
        <img className="hero-art" src="/goblin-hero.webp" alt="" width="1920" height="1080"/>
        <div className="hero-sombra"/>
        <div className="wrap">
          <p className="trilha"><Link href="/">WoW Meter</Link> › Mercado</p>
          <p className="chamada ao-vivo"><i aria-hidden="true"/> Preços ao vivo · retrato das {horaBrasilia(info?.snapshot_at)} (Brasília, {haQuanto(info?.snapshot_at, agora)})</p>
          <h1>Casa de leilões<span>do WoW Forever</span></h1>
          <p className="intro">
            Os preços de todas as casas de leilões dos EUA e das Américas, lidos da Blizzard de hora em hora: menor preço, preço de mercado,
            quanto vende por dia e se está caro ou barato perto do costume. Escolha a casa, procure o item e veja o histórico.
          </p>
          <form className="busca-hero" action={`/mercado/${casa.slug}`} method="get" role="search">
            <input type="search" name="q" defaultValue={q} placeholder={`Procurar entre ${num(info?.items)} itens (inglês ou português)`} maxLength={60} aria-label="Nome do item"/>
            <button className="btn" type="submit">Ver preço</button>
          </form>
          {painel?.[0]?.length > 0 && (
            <div className="vendendo">
              <span>Mais negociados agora</span>
              {painel[0].slice(0, 4).map((i) => (
                <Link key={i.item_id} href={linkItem(i.item_id)} data-item={i.item_id}><IconeItem item={i} tam={22}/><NomeItem item={i} id={i.item_id}/></Link>
              ))}
            </div>
          )}
          <nav className="casas" aria-label="Casas de leilões">
            <span className="casas-rotulo">{casa.regras}</span>
            {CASAS.filter((c) => c.principal).map((c) => (
              <Link key={c.id} href={`/mercado/${c.slug}`} aria-current={c.id === casa.id ? "page" : undefined}>{c.faccao}</Link>
            ))}
            <details className="outras">
              <summary>{casa.principal ? "Outras casas" : nomeCasa(casa)}</summary>
              <div>
                {CASAS.filter((c) => !c.principal).map((c) => (
                  <Link key={c.id} href={`/mercado/${c.slug}`} aria-current={c.id === casa.id ? "page" : undefined}>{nomeCasa(c)}</Link>
                ))}
              </div>
            </details>
          </nav>
        </div>
      </section>

      <div className="wrap">
        {erro && <p className="aviso">Não consegui ler os dados agora ({erro}). Tente de novo em alguns minutos.</p>}

        <dl className="faixa">
          <div className="fig1"><dt>Anúncios</dt><dd>{num(info?.auctions)}</dd><small>leilões na casa agora</small></div>
          <div className="fig1"><dt>Unidades à venda</dt><dd>{num(info?.units)}</dd><small>somando todos os itens</small></div>
          <div className="fig1"><dt>Ouro na última hora</dt><dd>{info?.traded_1h != null ? <Moeda c={info.traded_1h} semCobre/> : "medindo…"}</dd>
            <small>{info?.sold_1h != null ? `${num(info.sold_1h)} unidades vendidas (estimativa)` : "precisa de dois retratos seguidos"}</small></div>
          <div className="fig1"><dt>Itens diferentes</dt><dd>{num(info?.items)}</dd><small>com pelo menos um anúncio</small></div>
        </dl>

        {painel && (
          <section className="sec painel">
            <p className="chamada">Destaques</p>
            <h2>O que está mexendo no mercado</h2>
            <div className="caixas">
              <Caixa titulo="Mais ouro negociado em 24 h" itens={painel[0]} link={linkItem} vazio="Aparece depois das primeiras horas de vendas medidas."
                valor={(i) => <span className="dir"><span className="qtd">{num(i.sold_24h)} {i.sold_24h === 1 ? "vendido" : "vendidos"}</span> <b><Moeda c={i.gold_24h} semCobre/></b></span>}/>
              <Caixa titulo="Melhores fabricações" mais={{ href: `/mercado/${casa.slug}/fabricacao`, txt: "todas as profissões" }} itens={painel[1]} link={linkItem} vazio="Nenhuma receita com lucro entre os itens vendidos nas últimas 24 h."
                valor={(i) => <span className="dir" title={`Vende por ${Math.floor(i.sell / 10000)}g, reagentes custam ${Math.floor(i.cost / 10000)}g`}><span className="qtd"><span className="n-en" lang="en">{i.profession_en}</span><span className="n-pt">{i.profession}</span></span> <b className="lucro"><Moeda c={i.profit} semCobre/></b></span>}/>
              <Caixa titulo="Maiores altas em 24 h" itens={painel[2]} link={linkItem} vazio="Aparece depois de um dia de coleta."
                valor={(i) => <span className="dir"><Variacao v={i.chg_24h} casas={0}/></span>}/>
              <Caixa titulo="Maiores quedas em 24 h" itens={painel[3]} link={linkItem} vazio="Aparece depois de um dia de coleta."
                valor={(i) => <span className="dir"><Variacao v={i.chg_24h} casas={0}/></span>}/>
              <Caixa titulo="Abaixo do preço de costume" itens={painel[4]} link={linkItem} vazio="Nenhum item vendido com frequência está 20% abaixo do costume agora."
                valor={(i) => <span className="dir"><Moeda c={i.min_price} simples/> <small>costume <Moeda c={i.usual} simples/></small></span>}/>
              <Caixa titulo="Compre e venda no vendedor" itens={painel[5]} link={linkItem} vazio="Nenhum item custa menos que o NPC paga."
                valor={(i) => <span className="dir">lucro <b><Moeda c={i.vendor_profit}/></b> cada</span>}/>
            </div>
          </section>
        )}

        <section className="sec" id="itens">
          <p className="chamada">Todos os itens</p>
          <h2>Preços agora</h2>
          <form className="ctrl filtros" action={`/mercado/${casa.slug}`} method="get">
            <label>Buscar <input type="search" name="q" defaultValue={q} placeholder="nome em inglês ou português" maxLength={60}/></label>
            <label>Categoria{" "}
              <select name="cat" defaultValue={cat}>
                <option value="">Todas</option>
                {CATEGORIAS.map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}
              </select>
            </label>
            <label className="marcar"><input type="checkbox" name="vendas" value="1" defaultChecked={comVendas}/> Só com vendas em 24 h</label>
            {ordem !== "ouro" && <input type="hidden" name="ordem" value={ordem}/>}
            {dir !== ORDENS[ordem][1] && <input type="hidden" name="dir" value={dir}/>}
            <button className="btn" type="submit">Filtrar</button>
            {filtrando && <Link className="btn sec" href={`/mercado/${casa.slug}#itens`}>Limpar</Link>}
          </form>
          <nav className="rapidos" aria-label="Categorias">
            <Link href={url({ cat: "", pag: "" })} aria-current={!cat ? "true" : undefined}>Tudo</Link>
            {CATEGORIAS.slice(0, 6).map((c) => (
              <Link key={c.id} href={url({ cat: String(c.id), pag: "" })} aria-current={cat === String(c.id) ? "true" : undefined}>{c.nome}</Link>
            ))}
          </nav>

          <p className="contagem">{num(total)} {total === 1 ? "item" : "itens"}{q ? ` com “${q}”` : ""} · página {pag} de {paginas}</p>
          <div className="scroll">
            <table className="itens">
              <thead>
                <tr>
                  {cab("nome", "Item")}
                  {cab("menor", "Menor preço", "O anúncio mais barato, por unidade")}
                  {cab("h1", "1 h", "Variação do menor preço desde o retrato anterior")}
                  {cab("mercado", "Mercado", "Média das 15% unidades mais baratas")}
                  {cab("h24", "24 h", "Variação do preço de mercado contra a média de ontem")}
                  {cab("costume", "Costume", "Mediana dos últimos 7 dias; a ordenação usa menor preço ÷ costume")}
                  {cab("anunciados", "Anunciados", "Unidades à venda agora")}
                  {cab("vendidos", "Vendidos 24 h", "Estimativa: leilões que sumiram antes de expirar")}
                  {cab("taxa", "Taxa de venda", "Vendidos ÷ (vendidos + expirados) em 24 h")}
                  <th>7 dias</th>
                </tr>
              </thead>
              <tbody>
                {lista.map((i) => (
                  <tr key={i.item_id}>
                    <td>
                      <Link className="item" href={linkItem(i.item_id)} data-item={i.item_id}>
                        <IconeItem item={i}/>
                        <span><NomeItem item={i} id={i.item_id}/><small>{i.class_name || ""}</small></span>
                      </Link>
                    </td>
                    <td><Moeda c={i.min_price}/></td>
                    <td><Variacao v={i.chg_1h}/></td>
                    <td><Moeda c={i.mkt}/></td>
                    <td><Variacao v={i.chg_24h}/></td>
                    <td><Moeda c={i.usual}/></td>
                    <td>{num(i.qty)}<small className="leiloes">{num(i.auctions)} leil.</small></td>
                    <td>{num(i.sold_24h)}</td>
                    <td>{i.sell_rate != null ? `${Math.round(i.sell_rate * 100)}%` : "—"}</td>
                    <td><Mini valores={i.spark}/></td>
                  </tr>
                ))}
                {!lista.length && <tr><td colSpan={10} className="vazio">Nenhum item com esses filtros.</td></tr>}
              </tbody>
            </table>
          </div>
          {paginas > 1 && (
            <nav className="paginas" aria-label="Páginas">
              {pag > 1 ? <Link className="btn sec" href={url({ pag: String(pag - 1) })}>← Anterior</Link> : <span/>}
              <span>Página {pag} de {paginas}</span>
              {pag < paginas ? <Link className="btn sec" href={url({ pag: String(pag + 1) })}>Próxima →</Link> : <span/>}
            </nav>
          )}
        </section>
      </div>
    </main>
  );
}

function Caixa({ titulo, itens, valor, link, vazio, mais }) {
  return (
    <div className="caixa">
      <h3>{titulo}{mais && <Link className="mais" href={mais.href}>{mais.txt}</Link>}</h3>
      {itens?.length ? (
        <ol>
          {itens.map((i) => (
            <li key={i.item_id}>
              <Link className="item" href={link(i.item_id)} data-item={i.item_id}><IconeItem item={i} tam={28}/><NomeItem item={i} id={i.item_id}/></Link>
              {valor(i)}
            </li>
          ))}
        </ol>
      ) : <p className="vazio">{vazio}</p>}
    </div>
  );
}

// Página de um item numa casa de leilões: números de agora, gráfico, horário bom para vender,
// anúncios mais baratos, quanto você recebe vendendo, o item nas outras casas e o histórico por dia.
import Link from "next/link";
import { notFound } from "next/navigation";
import { consulta, CASAS, casaPorSlug, nomeCasa, num, horaBrasilia, haQuanto, wowhead } from "@/lib/mercado";
import { Moeda, NomeItem, IconeItem, Variacao } from "@/components/mercado/Pecas";
import GraficoItem from "@/components/mercado/GraficoItem";
import FabricacaoItem from "@/components/mercado/FabricacaoItem";
import FontesItem from "@/components/mercado/FontesItem";
import { meta, ouroTexto } from "@/lib/seo";

export const revalidate = 300;
const HORA = 3600e3;

async function dadosItem(id) {
  const { dados } = await consulta(`items?item_id=eq.${id}&select=*`, { revalidar: 3600 });
  return dados[0] || null;
}

export async function generateMetadata({ params }) {
  const { casa, id } = await params;
  const c = casaPorSlug(casa);
  if (!c || !/^\d+$/.test(id)) return {};
  const [it, m] = await Promise.all([
    dadosItem(id).catch(() => null),
    consulta(`ah_market?house_id=eq.${c.id}&item_id=eq.${id}&select=*`).then((r) => r.dados[0]).catch(() => null),
  ]);
  const nome = it?.name_en ? (it.name_pt && it.name_pt !== it.name_en ? `${it.name_en} (${it.name_pt})` : it.name_en) : `Item ${id}`;
  const onde = `${c.faccao} (${c.regras})`;
  const preco = ouroTexto(m?.mkt ?? m?.min_price);
  const vendas = m?.sold_24h > 0 ? `, ${Math.round(m.sold_24h).toLocaleString("pt-BR")} vendidos em 24 h` : "";
  return meta({
    titulo: `${nome} · ${onde}`, caminho: `/mercado/${c.slug}/item/${id}`,
    descricao: preco
      ? `${nome}: preço na casa de leilões do WoW Forever, ${onde}. Mercado agora: ${preco}${vendas}. Histórico, gráfico e preço nas outras casas, atualizados de hora em hora.`
      : `${nome}: preço na casa de leilões do WoW Forever, ${onde}. Histórico, gráfico e preço nas outras casas, atualizados de hora em hora.`,
  });
}

export default async function PaginaItem({ params }) {
  const { casa: slug, id } = await params;
  const casa = casaPorSlug(slug);
  if (!casa || !/^\d+$/.test(id)) notFound();
  const filtro = `house_id=eq.${casa.id}&item_id=eq.${id}`;

  const [item, agoraR, outrasR, horasR, diasR, fabR, fontesR] = await Promise.all([
    dadosItem(id).catch(() => null),
    consulta(`ah_market?${filtro}&select=*`).catch(() => ({ dados: [] })),
    consulta(`ah_market?item_id=eq.${id}&select=house_id,min_price,mkt,qty,sold_24h,chg_24h`).catch(() => ({ dados: [] })),
    casa.principal ? consulta(`ah_hourly?${filtro}&select=day,mkt,min_price,qty,sold&order=day.asc`).catch(() => ({ dados: [] })) : { dados: [] },
    casa.principal ? consulta(`ah_daily?${filtro}&select=day,low,mkt,sold,qty_max&order=day.asc`).catch(() => ({ dados: [] })) : { dados: [] },
    consulta(`rpc/item_crafting?p_house=${casa.id}&p_item=${id}`).catch(() => ({ dados: null })),
    consulta(`rpc/item_fontes?p_item=${id}`, { revalidar: 3600 }).catch(() => ({ dados: [] })),
  ]);
  const a = agoraR.dados[0] || null;
  if (!a && !item) notFound();
  const it = item || a;

  // Histórico por hora: cada linha é um dia (UTC) com 24 posições
  const horas = [];
  for (const d of horasR.dados) {
    const t0 = Date.parse(`${d.day}T00:00:00Z`);
    for (let h = 0; h < 24; h++) {
      if (d.min_price?.[h] == null && d.mkt?.[h] == null) continue;
      horas.push({ t: t0 + h * HORA, min: d.min_price?.[h] ?? null, mkt: d.mkt?.[h] ?? null, qty: d.qty?.[h] ?? null, sold: d.sold?.[h] ?? null });
    }
  }
  const dias = diasR.dados.map((d) => ({ t: Date.parse(`${d.day}T12:00:00Z`), min: d.low, mkt: d.mkt, qty: d.qty_max, sold: d.sold }));

  // Horário de Brasília (UTC-3) em que o preço costuma estar mais alto e em que mais se vende (últimos 7 dias)
  const desde = horas.length ? horas[horas.length - 1].t - 7 * 864e5 : 0;
  const porHora = Array.from({ length: 24 }, () => ({ soma: 0, n: 0, vend: 0, nv: 0, mkt: 0, nm: 0 }));
  for (const x of horas) {
    if (x.t <= desde) continue;
    const h = (new Date(x.t).getUTCHours() + 21) % 24;
    if (x.min > 0) { porHora[h].soma += x.min; porHora[h].n++; }
    if (x.sold != null) { porHora[h].vend += x.sold; porHora[h].nv++; }
    if (x.mkt > 0) { porHora[h].mkt += x.mkt; porHora[h].nm++; }
  }
  const mediaGeral = (() => { const v = porHora.filter((p) => p.n); return v.length ? v.reduce((s, p) => s + p.soma / p.n, 0) / v.length : 0; })();
  const perfil = porHora.map((p, h) => ({
    h, preco: p.n ? p.soma / p.n / mediaGeral - 1 : null, vend: p.nv ? p.vend / p.nv : null,
    // (para a dica de cada hora)
    min: p.n ? Math.round(p.soma / p.n) : null, mkt: p.nm ? Math.round(p.mkt / p.nm) : null, total: p.vend, dias: p.nv,
  }));
  const vendMax = Math.max(0, ...perfil.map((p) => p.vend || 0));
  const temPerfil = perfil.filter((p) => p.preco != null).length >= 12;

  // Anúncios mais baratos com o custo acumulado
  let acumU = 0, acumC = 0;
  const niveis = (a?.levels || []).map(([preco, qtd]) => { acumU += qtd; acumC += preco * qtd; return { preco, qtd, acumU, acumC }; });

  const taxa = casa.faccao === "Neutra" ? 0.15 : 0.05;
  const anuncio = a ? Math.max(1, a.min_price - 1) : null;
  const outras = CASAS.map((c) => ({ c, r: outrasR.dados.find((r) => r.house_id === c.id) })).filter((x) => x.r);
  const tabelaDias = [...diasR.dados].reverse();

  return (
    <main className="mercado item-pagina">
      <section className="cabeca">
        <div className="wrap">
          <p className="trilha"><Link href="/">WoW Meter</Link> › <Link href={`/mercado/${casa.slug}`}>Mercado · {nomeCasa(casa)}</Link> › Item</p>
          <div className="item-topo">
            <span data-item={id}><IconeItem item={it} tam={56}/></span>
            <div>
              <h1><NomeItem item={it} id={id}/></h1>
              <p className="sub">
                {[it.class_name, it.item_level ? `nível do item ${it.item_level}` : null, it.req_level ? `requer nível ${it.req_level}` : null].filter(Boolean).join(" · ")}
                {it.sell_price ? <> · NPC paga <Moeda c={it.sell_price}/></> : null}
                {" · "}<a href={wowhead(id)} target="_blank" rel="noopener">ver no Wowhead</a>
              </p>
            </div>
          </div>
          <p className="sub">{a ? <>Retrato das {horaBrasilia(a.t)} (horário de Brasília, {haQuanto(a.t)})</> : "Sem anúncios nesta casa agora."}</p>
        </div>
      </section>

      <div className="wrap">
        {a && (
          <dl className="faixa">
            <div className="fig1"><dt>Menor preço</dt><dd><Moeda c={a.min_price}/></dd><small>1 h: <Variacao v={a.chg_1h}/></small></div>
            <div className="fig1"><dt>Preço de mercado</dt><dd><Moeda c={a.mkt}/></dd><small>24 h: <Variacao v={a.chg_24h}/> · 7 dias: <Variacao v={a.chg_7d}/></small></div>
            <div className="fig1"><dt>Costume (7 dias)</dt><dd><Moeda c={a.usual}/></dd><small>mín. <Moeda c={a.low_7d}/> · máx. <Moeda c={a.high_7d}/></small></div>
            <div className="fig1"><dt>Anunciados</dt><dd>{num(a.qty)}</dd><small>em {num(a.auctions)} leilões</small></div>
            <div className="fig1"><dt>Vendidos em 24 h</dt><dd>{num(a.sold_24h)}</dd>
              <small>{a.sell_rate != null ? `${Math.round(a.sell_rate * 100)}% dos que saíram foram vendidos` : `${num(a.expired_24h)} expirados`}</small></div>
          </dl>
        )}

        <section className="sec">
          <p className="chamada">Histórico</p>
          <h2>Preço ao longo do tempo</h2>
          {casa.principal ? (
            <GraficoItem horas={horas} dias={dias}/>
          ) : (
            <p className="nota">O histórico por hora e por dia é guardado só nas casas Normal (Horda, Aliança e Neutra). Aqui você vê o preço de agora e o costume dos últimos 7 dias.</p>
          )}
        </section>

        {temPerfil && (
          <section className="sec">
            <p className="chamada">Melhor horário</p>
            <h2>Quando o preço sobe e quando mais se vende</h2>
            <div className="perfil" aria-label="Preço e vendas por hora do dia, horário de Brasília">
              {perfil.map((p) => (
                <div key={p.h} className={`hora${p.h % 24 < 2 ? " e24" : p.h % 24 > 21 ? " d24" : ""}${p.h % 12 < 2 ? " e12" : p.h % 12 > 9 ? " d12" : ""}`} tabIndex={0}>
                  <span className="barra-v" style={{ "--h": `${vendMax ? ((p.vend || 0) / vendMax) * 100 : 0}%` }}/>
                  <span className={`pp ${p.preco > 0.01 ? "sobe" : p.preco < -0.01 ? "desce" : ""}`}>{p.preco != null ? `${p.preco > 0 ? "+" : ""}${Math.round(p.preco * 100)}%` : "—"}</span>
                  <span className="hh">{String(p.h).padStart(2, "0")}h</span>
                  <span className="dica" role="tooltip">
                    <b>{String(p.h).padStart(2, "0")}h às {String((p.h + 1) % 24).padStart(2, "0")}h</b>
                    <span><i>Menor preço</i><Moeda c={p.min}/></span>
                    <span><i>Mercado</i><Moeda c={p.mkt}/></span>
                    <span><i>Vendidos por dia</i>{p.vend != null ? p.vend.toLocaleString("pt-BR", { maximumFractionDigits: 1 }) : "—"}</span>
                    <span><i>Total em {p.dias || 0} {p.dias === 1 ? "dia" : "dias"}</i>{p.dias ? num(Math.round(p.total)) : "—"}</span>
                    {p.preco != null && <em className={p.preco > 0.01 ? "sobe" : p.preco < -0.01 ? "desce" : ""}>{Math.abs(p.preco) < 0.005 ? "Na média do dia" : `${Math.abs(p.preco * 100).toLocaleString("pt-BR", { maximumFractionDigits: 1 })}% ${p.preco > 0 ? "acima" : "abaixo"} da média do dia`}</em>}
                  </span>
                </div>
              ))}
            </div>
            <p className="nota">Barras: média de unidades vendidas naquela hora. Número: menor preço daquela hora comparado com a média do dia. Passe o mouse (ou toque) numa hora para ver o preço e as vendas. Horário de Brasília, últimos 7 dias.</p>
          </section>
        )}

        {a && (
          <section className="sec duas">
            <div>
              <p className="chamada">Comprar</p>
              <h2>Anúncios mais baratos</h2>
              <div className="scroll">
                <table>
                  <thead><tr><th>Preço por unidade</th><th>Unidades</th><th>Acumulado</th><th>Custo para comprar tudo até aqui</th></tr></thead>
                  <tbody>
                    {niveis.map((n, i) => (
                      <tr key={i}><td><Moeda c={n.preco}/></td><td>{num(n.qtd)}</td><td>{num(n.acumU)}</td><td><Moeda c={n.acumC}/></td></tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
            <div>
              <p className="chamada">Vender</p>
              <h2>Quanto você recebe</h2>
              <div className="caixa venda">
                <p>Anunciando 1 cobre abaixo do mais barato, a <Moeda c={anuncio}/> cada:</p>
                <ul>
                  {[1, 5, 20].map((n) => (
                    <li key={n}><span>{n} {n === 1 ? "unidade" : "unidades"}</span><b><Moeda c={Math.floor(anuncio * n * (1 - taxa))}/></b></li>
                  ))}
                </ul>
                <p className="nota">Já sem a taxa de {Math.round(taxa * 100)}% da casa de leilões{taxa > 0.05 ? " neutra" : ""}. O depósito volta quando o item vende.
                  {it.sell_price ? <> No NPC você receberia <Moeda c={it.sell_price}/> por unidade.</> : null}</p>
              </div>
            </div>
          </section>
        )}

        {outras.length > 0 && (
          <section className="sec">
            <p className="chamada">Comparar</p>
            <h2>Este item nas outras casas dos EUA</h2>
            <div className="scroll">
              <table>
                <thead><tr><th>Casa</th><th>Menor preço</th><th>Mercado</th><th>24 h</th><th>Anunciados</th><th>Vendidos 24 h</th></tr></thead>
                <tbody>
                  {outras.map(({ c, r }) => (
                    <tr key={c.id} className={c.id === casa.id ? "atual" : undefined}>
                      <td><Link href={`/mercado/${c.slug}/item/${id}`}>{nomeCasa(c)}</Link></td>
                      <td><Moeda c={r.min_price}/></td><td><Moeda c={r.mkt}/></td><td><Variacao v={r.chg_24h}/></td>
                      <td>{num(r.qty)}</td><td>{num(r.sold_24h)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {tabelaDias.length > 0 && (
          <section className="sec">
            <p className="chamada">Dia a dia</p>
            <h2>Últimos {tabelaDias.length} {tabelaDias.length === 1 ? "dia" : "dias"}</h2>
            <div className="scroll">
              <table>
                <thead><tr><th>Dia (UTC)</th><th>Menor preço do dia</th><th>Mercado (média)</th><th>Vendidos</th><th>Máximo anunciado</th></tr></thead>
                <tbody>
                  {tabelaDias.map((d) => (
                    <tr key={d.day}><td>{d.day.split("-").reverse().join("/")}</td><td><Moeda c={d.low}/></td><td><Moeda c={d.mkt}/></td><td>{num(d.sold)}</td><td>{num(d.qty_max)}</td></tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}

        <FabricacaoItem dados={fabR.dados} casa={casa} parte="fabricar"/>
        <FontesItem fontes={fontesR.dados} casa={casa} item={it} id={id} compra={item?.purchase_price || null}/>
        <FabricacaoItem dados={fabR.dados} casa={casa} parte="usado"/>
      </div>
    </main>
  );
}

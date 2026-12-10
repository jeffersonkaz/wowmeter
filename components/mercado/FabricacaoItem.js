// Página do item: "Como fabricar" (as receitas que fazem o item, com materiais, preços e lucro) e
// "Usado em" (as receitas que usam o item como material). Dados de rpc/item_crafting.
import Link from "next/link";
import { Moeda, NomeItem, IconeItem } from "@/components/mercado/Pecas";
import { num } from "@/lib/mercado";

const TETO = 300; // perícia máxima no WoW Forever
const N = ({ en, pt }) => <><span className="n-en" lang="en">{en}</span><span className="n-pt">{pt || en}</span></>;
const ItemLink = ({ casa, id, en, pt, q, icon, tam = 26 }) => (
  <Link className="item" href={`/mercado/${casa.slug}/item/${id}`} data-item={id}>
    <IconeItem item={{ icon }} tam={tam}/><NomeItem item={{ name_en: en, name_pt: pt, quality: q }} id={id}/>
  </Link>
);

// "dá ponto até 340" vira "dá ponto até 300 (nunca fica cinza)" quando passa do teto
function ateQuando(cores) {
  if (!cores) return null;
  return cores[3] > TETO ? "dá ponto até 300 (nunca fica cinza)" : `dá ponto até ${cores[3]}`;
}

function comoAprender(r) {
  const f = r.fonte || [];
  const partes = [];
  if (f.includes(6)) partes.push(<>no treinador{r.treino ? <> por <Moeda c={r.treino}/></> : null}, a partir da perícia {r.aprende ?? r.cores?.[0]}</>);
  if (r.ritem) {
    const loja = f.includes(5) && r.ritem.vend;
    partes.push(<>com <span data-item={r.ritem.id}><NomeItem item={{ name_en: r.ritem.en, name_pt: r.ritem.pt, quality: r.ritem.q }} id={r.ritem.id}/></span>
      {loja ? <>, no vendedor por <Moeda c={r.ritem.vend}/></> : f.includes(2) ? ", que dropa" : f.includes(4) ? ", de missão" : null}
      {r.ritem.ah ? <> ou na casa de leilões por <Moeda c={r.ritem.ah}/></> : null}</>);
  } else if (f.includes(5)) partes.push(<>com um vendedor</>);
  if (!partes.length) {
    if (f.includes(2)) partes.push(<>por drop</>);
    else if (f.includes(4)) partes.push(<>por missão</>);
    else if (!f.length && (r.cores?.[0] ?? 99) <= 1) partes.push(<>já vem sabendo ao aprender a profissão</>);
  }
  if (!partes.length) return null;
  return <>Aprende {partes.map((p, i) => <span key={i}>{i ? " · ou " : ""}{p}</span>)}.</>;
}

function Receita({ r, casa, sells }) {
  const qtd = Number(r.qtd) || 1;
  const mats = (r.mats || []).map((m) => {
    const n = Number(m.qtd);
    // fabricar o material sai mais barato que comprar?
    const fabrica = m.craft?.cost > 0 && m.unit > 0 && m.craft.cost < m.unit ? m.craft : null;
    return { ...m, n, custo: m.unit != null ? m.unit * n : null, fabrica };
  });
  const comPreco = mats.every((m) => m.custo != null);
  const total = comPreco ? mats.reduce((s, m) => s + m.custo, 0) : null;
  const temFabrica = mats.some((m) => m.fabrica);
  const totalFab = comPreco && temFabrica ? mats.reduce((s, m) => s + (m.fabrica ? m.fabrica.cost * m.n : m.custo), 0) : null;
  const recebe = sells > 0 ? Math.floor(sells * qtd * 0.95) : null;
  const linkProf = r.prof?.slug ? `/mercado/${casa.slug}/fabricacao/${r.prof.slug}` : null;
  const aprender = comoAprender(r);
  return (
    <div className="receita-item">
      <div className="ri-topo">
        <h3>Como fabricar <N en={r.en} pt={r.pt}/></h3>
        <span>
          {linkProf ? <Link href={linkProf}><N en={r.prof.en} pt={r.prof.pt}/></Link> : null}
          {r.cores ? <> · {ateQuando(r.cores)}</> : null}
          {r.spell ? <> · <a href={`https://www.wowhead.com/forever/spell=${r.spell}`} target="_blank" rel="noopener">Wowhead</a></> : null}
        </span>
      </div>
      <div className="scroll">
        <table className="mats-item">
          <thead><tr><th>Material</th><th>Quantidade</th><th>Preço por unidade</th><th>Custo</th></tr></thead>
          <tbody>
            {mats.map((m) => (
              <tr key={m.id}>
                <td>
                  <div className="mat-cel">
                    <ItemLink casa={casa} id={m.id} en={m.en} pt={m.pt} q={m.q} icon={m.icon}/>
                    {m.vendor && <span className="selo-mat vend" title="Vendido pelo vendedor de profissão">vendedor</span>}
                    {m.fabrica && <span className="selo-mat fab" title={`Fabricando você mesmo (${m.fabrica.pt || m.fabrica.en}), com os materiais comprados agora`}>fabrique por <Moeda c={m.fabrica.cost}/></span>}
                  </div>
                </td>
                <td>{num(m.n)}</td>
                <td><Moeda c={m.unit}/></td>
                <td><Moeda c={m.custo} semCobre={m.custo >= 10000}/></td>
              </tr>
            ))}
          </tbody>
          <tbody className="totais">
            <tr><td>Faz {num(qtd)}</td><td colSpan={2}>Materiais</td><td><Moeda c={total} semCobre={total >= 10000}/></td></tr>
            {temFabrica && <tr><td>Fabricando você mesmo os marcados</td><td colSpan={2}>Materiais</td><td><Moeda c={totalFab} semCobre={totalFab >= 10000}/></td></tr>}
            {recebe != null && <tr><td>Vende por <Moeda c={sells * qtd}/>{qtd > 1 ? ` (${qtd} unidades)` : ""}</td><td colSpan={2}>Você recebe (já sem os 5% da casa)</td><td><Moeda c={recebe} semCobre={recebe >= 10000}/></td></tr>}
            {recebe != null && total != null && <Lucro rotulo="Lucro comprando os materiais" v={recebe - total}/>}
            {recebe != null && totalFab != null && <Lucro rotulo="Lucro fabricando os marcados" v={recebe - totalFab}/>}
          </tbody>
        </table>
      </div>
      {aprender && <p className="nota">{aprender}</p>}
      {!comPreco && <p className="nota">Algum material não tem anúncio nesta casa agora; por isso faltam o custo total e o lucro.</p>}
    </div>
  );
}

const Lucro = ({ rotulo, v }) => (
  <tr className="lucro-linha"><td/><td colSpan={2}>{rotulo}</td>
    <td className={v >= 0 ? "pos" : "neg"}>{v < 0 ? "− " : ""}<Moeda c={Math.abs(v)} semCobre={Math.abs(v) >= 10000}/></td></tr>
);

// parte: "fabricar" (as receitas que fazem o item) ou "usado" (as receitas que usam o item)
export default function FabricacaoItem({ dados, casa, parte }) {
  if (!dados) return null;
  const receitas = parte === "usado" ? [] : dados.recipes || [];
  const usado = parte === "fabricar" ? [] : dados.usado || [];
  if (!receitas.length && !usado.length) return null;
  return (
    <>
      {receitas.length > 0 && (
        <section className="sec" id="fabricar">
          <p className="chamada">Fabricação</p>
          <h2>{receitas.length > 1 ? `${receitas.length} receitas fazem este item` : "Como fabricar"}</h2>
          {receitas.map((r) => <Receita key={r.id} r={r} casa={casa} sells={dados.sells}/>)}
          <p className="nota">Preços de agora nesta casa: o mercado de cada material, ou o preço do vendedor quando é mais barato.
            “Fabrique por” aparece quando fazer o material você mesmo, comprando os materiais dele, sai mais barato que comprar pronto.</p>
        </section>
      )}
      {usado.length > 0 && (
        <section className="sec" id="usado-em">
          <p className="chamada">Material</p>
          <h2>Usado em {usado.length} {usado.length === 1 ? "receita" : "receitas"}</h2>
          <div className="scroll">
            <table className="itens">
              <thead><tr><th>Fabrica</th><th>Profissão</th><th>Quantidade</th><th>Dá ponto até</th><th>Preço do item feito</th><th>Vendidos 24 h</th></tr></thead>
              <tbody>
                {usado.map((u) => (
                  <tr key={u.id}>
                    <td><ItemLink casa={casa} id={u.item} en={u.ien || u.en} pt={u.ipt || u.pt} q={u.q} icon={u.icon}/></td>
                    <td>{u.prof?.slug ? <Link href={`/mercado/${casa.slug}/fabricacao/${u.prof.slug}`}><N en={u.prof.en} pt={u.prof.pt}/></Link> : "—"}</td>
                    <td>{num(Number(u.qtd))}</td>
                    <td>{u.cinza ? (u.cinza > TETO ? "300" : u.cinza) : "—"}</td>
                    <td><Moeda c={u.preco} semCobre={u.preco >= 10000}/></td>
                    <td>{num(u.vend)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </>
  );
}

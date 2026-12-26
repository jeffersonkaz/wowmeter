"use client";
// Lista de compras: receitas escolhidas (com quantas vezes fabricar) e o total de materiais a comprar.
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Moeda } from "@/components/mercado/Pecas";
import { consulta, iconeLongo, iconeCurto, QUALIDADE } from "@/lib/mercado";
import IconeReceita from "@/components/mercado/IconeReceita";

const N = ({ en, pt }) => <><span className="n-en" lang="en">{en}</span><span className="n-pt">{pt || en}</span></>;
const ICONE_VAZIO = "https://wow.zamimg.com/images/wow/icons/medium/inv_misc_questionmark.jpg";

export default function ListaCompras({ casa, casaId, profs }) {
  const [lista, setLista] = useState(null);
  const [receitas, setReceitas] = useState({});
  const [erro, setErro] = useState(null);

  useEffect(() => {
    try { setLista(JSON.parse(localStorage.getItem("wm-lista") || "[]")); } catch { setLista([]); }
  }, []);
  useEffect(() => {
    if (!lista?.length) return;
    const faltam = [...new Set(lista.map((x) => x.prof))].filter((p) => !receitas[p]);
    for (const slug of faltam) {
      const p = profs.find((x) => x.slug === slug);
      if (!p) continue;
      consulta(`rpc/crafts?p_house=${casaId}&p_prof=${p.profession_id}`)
        .then((r) => setReceitas((o) => ({ ...o, [slug]: Object.fromEntries(r.dados.map((x) => [x.recipe_id, x])) })))
        .catch((e) => setErro(e.message));
    }
  }, [lista, profs, casaId, receitas]);

  const salvar = (n) => { setLista(n); try { localStorage.setItem("wm-lista", JSON.stringify(n)); } catch {} };
  const mudar = (id, d) => salvar(lista.map((x) => (x.id === id ? { ...x, n: Math.max(1, x.n + d) } : x)));
  const tirar = (id) => salvar(lista.filter((x) => x.id !== id));

  const linhas = (lista || []).map((x) => ({ ...x, r: receitas[x.prof]?.[x.id] })).filter((x) => x.r);
  const carregando = lista?.length && linhas.length < lista.length && !erro;

  const total = useMemo(() => {
    const mats = new Map();
    let custo = 0, venda = 0, semPreco = false;
    for (const { r, n } of linhas) {
      for (const g of r.reagents || []) {
        const q = Number(g.qty) * n;
        const m = mats.get(g.id) || { ...g, total: 0 };
        m.total += q; mats.set(g.id, m);
        if (g.unit == null) semPreco = true; else custo += q * g.unit;
      }
      if (r.sells != null) venda += Math.floor(r.sells * Number(r.crafted_qty || 1) * 0.95) * n;
    }
    return { mats: [...mats.values()].sort((a, b) => (b.unit ?? 0) * b.total - (a.unit ?? 0) * a.total), custo: Math.round(custo), venda, semPreco };
  }, [linhas]);

  if (lista === null) return null;
  if (!lista.length) return (
    <p className="vazio lista-vazia">A lista está vazia. Abra a <Link href={`/mercado/${casa}/fabricacao`}>fabricação</Link> e use <b>+ lista</b> nas receitas que quer fazer.</p>
  );

  return (
    <div className="lista-compras">
      {erro && <p className="aviso">Não consegui ler os preços agora ({erro}).</p>}
      <section className="sec">
        <h2>Receitas</h2>
        <div className="scroll">
          <table>
            <thead><tr><th>Receita</th><th>Vezes</th><th>Materiais</th><th>Vende por (−5%)</th><th>Lucro</th><th></th></tr></thead>
            <tbody>
              {linhas.map(({ id, n, r }) => {
                const mat = r.materials == null ? null : r.materials * n;
                const v = r.sells == null ? null : Math.floor(r.sells * Number(r.crafted_qty || 1) * 0.95) * n;
                return (
                  <tr key={id}>
                    <td><Link className="item" href={`/mercado/${casa}/item/${r.item_id}`} data-item={r.item_id}>
                      <img className="ico-item" src={r.icon || ICONE_VAZIO} alt="" width="24" height="24"/>
                      <span className={`nome-item ${QUALIDADE[r.quality] || "q1"}`}><N en={r.item_en} pt={r.item_pt}/></span></Link></td>
                    <td><span className="qtd-ctrl"><button type="button" onClick={() => mudar(id, -1)} aria-label="Menos uma">−</button><b>{n}</b><button type="button" onClick={() => mudar(id, 1)} aria-label="Mais uma">+</button></span></td>
                    <td>{mat == null ? "—" : <Moeda c={mat} semCobre={mat >= 10000}/>}</td>
                    <td>{v == null ? "—" : <Moeda c={v} semCobre={v >= 10000}/>}</td>
                    <td>{mat == null || v == null ? "—" : <span className={v - mat > 0 ? "pos" : "neg"}><Moeda c={Math.abs(v - mat)} semCobre={Math.abs(v - mat) >= 10000}/>{v - mat < 0 ? " prejuízo" : ""}</span>}</td>
                    <td><button type="button" className="tirar" onClick={() => tirar(id)}>Tirar</button></td>
                  </tr>
                );
              })}
              {carregando ? <tr><td colSpan={6} className="vazio">Carregando os preços…</td></tr> : null}
            </tbody>
          </table>
        </div>
      </section>

      <dl className="faixa">
        <div className="fig1"><dt>Materiais</dt><dd><Moeda c={total.custo} semCobre={total.custo >= 10000}/></dd><small>{total.semPreco ? "alguns materiais sem preço na casa" : "tudo com preço de agora"}</small></div>
        <div className="fig1"><dt>Vende por</dt><dd><Moeda c={total.venda} semCobre={total.venda >= 10000}/></dd><small>já sem os 5% da casa</small></div>
        <div className="fig1"><dt>Lucro</dt><dd className={total.venda - total.custo >= 0 ? "pos" : "neg"}><Moeda c={Math.abs(total.venda - total.custo)} semCobre/></dd><small>{total.venda - total.custo < 0 ? "prejuízo" : "se vender tudo"}</small></div>
      </dl>

      <section className="sec">
        <h2>Materiais para comprar</h2>
        <div className="scroll">
          <table>
            <thead><tr><th>Material</th><th>Quantidade</th><th>Preço por unidade</th><th>Total</th></tr></thead>
            <tbody>
              {total.mats.map((g) => (
                <tr key={g.id}>
                  <td><Link className="item" href={`/mercado/${casa}/item/${g.id}`} data-item={g.id}>
                    <IconeReceita ic={iconeCurto(g.icon)} id={g.id} tam={22}/>
                    <span className={`nome-item ${QUALIDADE[g.q] || "q1"}`}><N en={g.en} pt={g.pt}/></span>
                    {g.vendor && <small className="cls">vendedor</small>}</Link></td>
                  <td>{Math.ceil(g.total).toLocaleString("pt-BR")}</td>
                  <td>{g.unit == null ? <span className="vazio">sem anúncio</span> : <Moeda c={g.unit}/>}</td>
                  <td>{g.unit == null ? "—" : <Moeda c={Math.round(g.unit * g.total)} semCobre={g.unit * g.total >= 10000}/>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="nota"><button type="button" className="btn sec" onClick={() => salvar([])}>Esvaziar a lista</button></p>
      </section>
    </div>
  );
}

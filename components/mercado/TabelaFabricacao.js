"use client";
// Tabela de receitas de uma profissão: mostrar (precificadas / com lucro / todas), perícia, busca, filtros,
// colunas, ordenação, favoritas e lista de compras. Tudo no navegador; as escolhas ficam guardadas (localStorage).
import { useEffect, useMemo, useState } from "react";
import { useRouter, usePathname } from "next/navigation";
import Link from "next/link";
import { Moeda } from "@/components/mercado/Pecas";
import { iconeLongo, QUALIDADE } from "@/lib/mercado";

const TETO = 300; // perícia máxima no WoW Forever (Artífice)
const COLUNAS = [
  { id: "pericia", nome: "Perícia", titulo: "Até que nível a receita ainda pode dar ponto de perícia (o teto é 300; 300 = nunca fica cinza)", val: (r) => r.cores?.[3] ?? null, tipo: "num", dir: "desc" },
  { id: "mat", nome: "Materiais", titulo: "Custo dos materiais de uma fabricação", val: (r) => r.mat, tipo: "ouro", dir: "desc" },
  { id: "vende", nome: "Vende por", titulo: "Preço de mercado do item feito", val: (r) => (r.vende == null ? null : r.vende * r.qtd), tipo: "ouro", dir: "desc" },
  { id: "lucro", nome: "Lucro / fabricação", titulo: "Vende por, menos 5% da casa, menos os materiais", val: (r) => r.lucro, tipo: "ouro", dir: "desc", destaque: true },
  { id: "ret", nome: "Retorno", titulo: "Lucro ÷ custo dos materiais", val: (r) => r.ret, tipo: "pct", dir: "desc" },
  { id: "vend", nome: "Vendidos 24 h", titulo: "Unidades do item feito vendidas nas últimas 24 h (estimativa)", val: (r) => r.vend, tipo: "num", dir: "desc" },
  { id: "dia", nome: "Lucro / dia", titulo: "Lucro por fabricação × vendidos em 24 h", val: (r) => r.dia, tipo: "ouro", dir: "desc" },
];
const MOSTRAR = [
  { id: "precificadas", nome: "Precificadas" },
  { id: "lucro", nome: "Só com lucro" },
  { id: "todas", nome: "Todas as receitas" },
];

function ler(chave, padrao) {
  try { const v = localStorage.getItem(chave); return v ? JSON.parse(v) : padrao; } catch { return padrao; }
}
function gravar(chave, v) { try { localStorage.setItem(chave, JSON.stringify(v)); } catch {} }

// Chance de ganhar ponto de perícia com a perícia atual: cores [laranja, amarelo, verde, cinza]
function chance(cores, p) {
  if (!cores || p == null || p === "") return null;
  const s = Number(p);
  if (s < cores[1]) return { txt: "certo", cls: "certo" };
  if (s < cores[2]) return { txt: "provável", cls: "provavel" };
  if (s < cores[3]) return { txt: "raro", cls: "raro" };
  return { txt: "não sobe", cls: "cinza" };
}

const N = ({ en, pt }) => <><span className="n-en" lang="en">{en}</span><span className="n-pt">{pt}</span></>;

export default function TabelaFabricacao({ linhas, casa, prof, pericia: periciaInicial }) {
  const router = useRouter();
  const pathname = usePathname();
  const [mostrar, setMostrar] = useState("precificadas");
  const [pericia, setPericia] = useState(periciaInicial);
  const [periciaAtiva, setPericiaAtiva] = useState(periciaInicial);
  const [busca, setBusca] = useState("");
  const [ordem, setOrdem] = useState({ col: "lucro", dir: "desc" });
  const [ocultas, setOcultas] = useState([]);
  const [painel, setPainel] = useState(null); // "filtros" | "colunas" | null
  const [minimos, setMinimos] = useState({});
  const [favoritas, setFavoritas] = useState([]);
  const [soFav, setSoFav] = useState(false);
  const [lista, setLista] = useState([]);

  useEffect(() => {
    setOcultas(ler("wm-fab-colunas", []));
    setFavoritas(ler("wm-favoritos", []));
    setLista(ler("wm-lista", []));
    setMostrar(ler("wm-fab-mostrar", "precificadas"));
  }, []);

  const temCores = linhas.some((r) => r.cores);
  const colunas = COLUNAS.filter((c) => !ocultas.includes(c.id) && (c.id !== "pericia" || temCores));

  const visiveis = useMemo(() => {
    const q = busca.trim().toLowerCase();
    let v = linhas.filter((r) => {
      if (mostrar === "precificadas" && !r.ok) return false;
      if (mostrar === "lucro" && !(r.lucro > 0 && r.vend > 0)) return false;
      if (periciaAtiva !== "" && !(r.cores && Number(periciaAtiva) < r.cores[3])) return false;
      if (soFav && !favoritas.includes(r.item)) return false;
      if (q && ![r.en, r.pt, ...r.reag.flatMap((g) => [g.en, g.pt])].some((t) => t && t.toLowerCase().includes(q))) return false;
      for (const c of COLUNAS) {
        const m = minimos[c.id];
        if (m === undefined || m === "") continue;
        const val = c.val(r);
        const lim = c.tipo === "ouro" ? Number(m) * 10000 : c.tipo === "pct" ? Number(m) / 100 : Number(m);
        if (val == null || val <= lim) return false;
      }
      return true;
    });
    const col = COLUNAS.find((c) => c.id === ordem.col);
    const s = ordem.dir === "asc" ? 1 : -1;
    v = [...v].sort((a, b) => {
      if (ordem.col === "nome") return s * (a.en || "").localeCompare(b.en || "");
      const x = col.val(a), y = col.val(b);
      if (x == null && y == null) return 0;
      if (x == null) return 1;
      if (y == null) return -1;
      return s * (x - y);
    });
    return v;
  }, [linhas, mostrar, periciaAtiva, busca, ordem, minimos, soFav, favoritas]);

  const escolherMostrar = (m) => { setMostrar(m); gravar("wm-fab-mostrar", m); };
  const ordenar = (id) => setOrdem((o) => (o.col === id ? { col: id, dir: o.dir === "desc" ? "asc" : "desc" } : { col: id, dir: id === "nome" ? "asc" : "desc" }));
  const alternarColuna = (id) => { const n = ocultas.includes(id) ? ocultas.filter((x) => x !== id) : [...ocultas, id]; setOcultas(n); gravar("wm-fab-colunas", n); };
  const alternarFav = (item) => setFavoritas((f) => { const n = f.includes(item) ? f.filter((x) => x !== item) : [...f, item]; gravar("wm-favoritos", n); return n; });
  const naLista = (id) => lista.find((x) => x.id === id);
  const adicionar = (r) => setLista((atual) => {
    const base = ler("wm-lista", atual); // a lista pode ter mudado em outra aba
    const n = base.some((x) => x.id === r.id) ? base.map((x) => (x.id === r.id ? { ...x, n: x.n + 1 } : x)) : [...base, { id: r.id, prof: prof.slug, n: 1 }];
    gravar("wm-lista", n);
    return n;
  });
  const aplicarPericia = (e) => {
    e.preventDefault();
    const p = pericia === "" ? "" : String(Math.min(TETO, Math.max(1, Math.round(Number(pericia)) || 1)));
    setPericia(p);
    setPericiaAtiva(p);
    router.replace(p ? `${pathname}?pericia=${encodeURIComponent(p)}` : pathname, { scroll: false });
  };
  const limparPericia = () => { setPericia(""); setPericiaAtiva(""); router.replace(pathname, { scroll: false }); };
  const celula = (c, r) => {
    const v = c.val(r);
    if (c.id === "pericia") {
      const ch = chance(r.cores, periciaAtiva);
      // o teto da profissão é 300: receita que só ficaria cinza depois disso dá ponto até o fim
      const titulo = r.cores ? `Laranja ${r.cores[0]} · amarela ${r.cores[1]} · verde ${r.cores[2]} · cinza ${v > TETO ? "nunca (o teto é 300)" : r.cores[3]}` : undefined;
      const txt = v == null ? "—" : Math.min(v, TETO);
      return <span title={titulo}>{txt}{ch && <span className={`selo ${ch.cls}`}>{ch.txt}</span>}</span>;
    }
    if (v == null) return <span className="vazio">—</span>;
    if (c.tipo === "ouro") return <span className={c.destaque || c.id === "dia" ? (v > 0 ? "pos" : v < 0 ? "neg" : "") : ""}><Moeda c={Math.abs(v)} semCobre={Math.abs(v) >= 10000}/>{v < 0 ? <small className="neg"> prejuízo</small> : null}</span>;
    if (c.tipo === "pct") return <span className={v > 0 ? "pos" : "neg"}>{v > 0 ? "+" : ""}{(v * 100).toLocaleString("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 1 })}%</span>;
    return v.toLocaleString("pt-BR");
  };

  return (
    <section className="tabela-fab">
      <div className="ctrl-fab">
        <span className="rotulo">Mostrar</span>
        <div className="pilulas">
          {MOSTRAR.map((m) => <button key={m.id} type="button" aria-pressed={mostrar === m.id} onClick={() => escolherMostrar(m.id)}>{m.nome}</button>)}
          <button type="button" aria-pressed={soFav} onClick={() => setSoFav(!soFav)} title="Só as receitas marcadas com estrela">★ Favoritas</button>
        </div>
        {temCores && (
          <form className="pericia" onSubmit={aplicarPericia}>
            <label>Minha perícia em <N en={prof.en} pt={prof.pt}/>
              <input type="number" min="1" max={TETO} inputMode="numeric" value={pericia} onChange={(e) => setPericia(e.target.value)} placeholder="qualquer"/>
            </label>
            <button type="submit" className="btn sec">Mostrar o que ainda dá ponto</button>
          </form>
        )}
      </div>
      {periciaAtiva !== "" && (
        <p className="aviso-pericia">Mostrando receitas que ainda podem dar ponto de perícia com {periciaAtiva}. <button type="button" onClick={limparPericia}>Limpar</button></p>
      )}

      <div className="caixa-tabela">
        <div className="barra-tabela">
          <input type="search" placeholder="Procurar nesta tabela (item ou material)" value={busca} onChange={(e) => setBusca(e.target.value)} aria-label="Procurar nesta tabela"/>
          <button type="button" className="btn sec" aria-expanded={painel === "filtros"} onClick={() => setPainel(painel === "filtros" ? null : "filtros")}>Filtros{Object.values(minimos).some((x) => x !== "" && x != null) ? " •" : ""}</button>
          <button type="button" className="btn sec" aria-expanded={painel === "colunas"} onClick={() => setPainel(painel === "colunas" ? null : "colunas")}>Colunas</button>
          <span className="conta">{visiveis.length.toLocaleString("pt-BR")} {visiveis.length === 1 ? "receita" : "receitas"}</span>
        </div>
        {painel === "filtros" && (
          <div className="painel-fab">
            <label>Ordenar por
              <select value={`${ordem.col}:${ordem.dir}`} onChange={(e) => { const [col, dir] = e.target.value.split(":"); setOrdem({ col, dir }); }}>
                <option value="nome:asc">Nome</option>
                {COLUNAS.filter((c) => c.id !== "pericia" || temCores).map((c) => <option key={c.id} value={`${c.id}:desc`}>{c.nome} (maior primeiro)</option>)}
                {COLUNAS.filter((c) => c.id !== "pericia" || temCores).map((c) => <option key={c.id + "a"} value={`${c.id}:asc`}>{c.nome} (menor primeiro)</option>)}
              </select>
            </label>
            {COLUNAS.filter((c) => c.id !== "pericia" || temCores).map((c) => (
              <label key={c.id}>{c.nome} acima de
                <input type="number" step="any" value={minimos[c.id] ?? ""} placeholder={c.tipo === "ouro" ? "ouro" : c.tipo === "pct" ? "%" : "0"}
                  onChange={(e) => setMinimos({ ...minimos, [c.id]: e.target.value })}/>
              </label>
            ))}
            <button type="button" className="btn sec" onClick={() => setMinimos({})}>Limpar filtros</button>
          </div>
        )}
        {painel === "colunas" && (
          <div className="painel-fab colunas">
            {COLUNAS.filter((c) => c.id !== "pericia" || temCores).map((c) => (
              <label key={c.id} className="marcar"><input type="checkbox" checked={!ocultas.includes(c.id)} onChange={() => alternarColuna(c.id)}/> {c.nome}</label>
            ))}
          </div>
        )}

        <div className="scroll">
          <table className="receitas">
            <thead>
              <tr>
                <th aria-sort={ordem.col === "nome" ? (ordem.dir === "asc" ? "ascending" : "descending") : undefined}>
                  <button type="button" className="ord" onClick={() => ordenar("nome")}>Receita e materiais{ordem.col === "nome" ? (ordem.dir === "asc" ? " ↑" : " ↓") : ""}</button>
                </th>
                {colunas.map((c) => (
                  <th key={c.id} className={c.destaque ? "dest" : undefined} aria-sort={ordem.col === c.id ? (ordem.dir === "asc" ? "ascending" : "descending") : undefined}>
                    <button type="button" className="ord" title={c.titulo} onClick={() => ordenar(c.id)}>{c.nome}{ordem.col === c.id ? (ordem.dir === "asc" ? " ↑" : " ↓") : ""}</button>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {visiveis.map((r) => (
                <tr key={r.id}>
                  <td>
                    <div className="rec">
                      <button type="button" className={`estrela${favoritas.includes(r.item) ? " on" : ""}`} aria-pressed={favoritas.includes(r.item)}
                        aria-label="Marcar como favorita" onClick={() => alternarFav(r.item)}>★</button>
                      <img className="ico-item" src={iconeLongo(r.ic) || "https://wow.zamimg.com/images/wow/icons/medium/inv_misc_questionmark.jpg"} alt="" width="24" height="24" loading="lazy"/>
                      <Link className={`nome-item ${QUALIDADE[r.q] || "q1"}`} href={`/mercado/${casa}/item/${r.item}`} data-item={r.item}><N en={r.en} pt={r.pt}/></Link>
                      {r.qtd > 1 && <span className="cls">×{r.qtd}</span>}
                      {r.cls && <span className="cls">{r.cls}</span>}
                    </div>
                    <div className="mats">
                      {r.reag.map((g) => (
                        <Link key={g.id} href={`/mercado/${casa}/item/${g.id}`} data-item={g.id} className={g.u == null ? "sem-preco" : undefined}
                          title={g.u == null ? "Sem anúncio na casa" : undefined}>
                          <img className="ico-item" src={iconeLongo(g.ic) || "https://wow.zamimg.com/images/wow/icons/medium/inv_misc_questionmark.jpg"} alt="" width="18" height="18" loading="lazy"/>
                          <span>{g.n.toLocaleString("pt-BR")} <N en={g.en} pt={g.pt}/></span>
                          {g.v && <i className="vend" title="Vendido pelo vendedor de profissão" aria-label="vendedor"/>}
                        </Link>
                      ))}
                      <button type="button" className="add-lista" onClick={() => adicionar(r)} title="Somar os materiais desta receita na lista de compras">
                        {naLista(r.id) ? `✓ na lista (${naLista(r.id).n})` : "+ lista"}
                      </button>
                    </div>
                  </td>
                  {colunas.map((c) => <td key={c.id} className={c.destaque ? "dest" : c.id === "pericia" ? "per" : undefined}>{celula(c, r)}</td>)}
                </tr>
              ))}
              {!visiveis.length && <tr><td colSpan={colunas.length + 1} className="vazio">Nenhuma receita com esses filtros.</td></tr>}
            </tbody>
          </table>
        </div>
      </div>
      {lista.length > 0 && (
        <p className="nota"><Link href={`/mercado/${casa}/lista-de-compras`}>Ver a lista de compras ({lista.reduce((s, x) => s + x.n, 0)} fabricações) →</Link></p>
      )}
    </section>
  );
}

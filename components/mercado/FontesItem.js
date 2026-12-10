// Página do item: "Onde conseguir" — quem dropa, quem vende, onde coletar, em que baú ou missão vem.
// Dados de rpc/item_fontes (tabela item_sources: CMaNGOS Classic para as chances, QuestieDB do Forever para zonas e NPCs).
import Link from "next/link";
import { Moeda, NomeItem, IconeItem } from "@/components/mercado/Pecas";

const TIPOS = [
  { id: "drop", nome: "Dropa de", fonte: "Mob" },
  { id: "objeto", nome: "Coleta e baús", fonte: "Objeto" },
  { id: "esfolar", nome: "Esfolando", fonte: "Mob" },
  { id: "carteira", nome: "Bater carteira", fonte: "Mob" },
  { id: "pesca", nome: "Pesca", fonte: "Zona" },
  { id: "contido", nome: "Vem dentro de", fonte: "Item" },
  { id: "vendedor", nome: "Vendido por", fonte: "NPC" },
  { id: "missao", nome: "Recompensa de missão", fonte: "Missão" },
];
const RANK = { 1: "elite", 2: "raro elite", 3: "chefe", 4: "raro" };
const FACCAO = { A: "Aliança", H: "Horda", AH: "ambas" };

const chanceTxt = (c) => {
  if (c == null) return null;
  if (c >= 99.95) return "100%";
  if (c >= 10) return `${c.toLocaleString("pt-BR", { maximumFractionDigits: 1 })}%`;
  if (c >= 1) return `${c.toLocaleString("pt-BR", { maximumFractionDigits: 2 })}%`;
  return `${c.toLocaleString("pt-BR", { maximumSignificantDigits: 2 })}%`;
};
const nivel = (a, b) => (a == null ? "—" : a === b || b == null ? `${a}` : `${a} – ${b}`);

function linkWowhead(tipo, id) {
  const t = tipo === "objeto" ? "object" : tipo === "missao" ? "quest" : tipo === "pesca" ? "zone" : "npc";
  return `https://www.wowhead.com/forever/${t}=${id}`;
}

function Fonte({ tipo, f, casa }) {
  if (tipo === "contido") {
    return (
      <Link className="item" href={`/mercado/${casa.slug}/item/${f.src_id}`} data-item={f.src_id}>
        <IconeItem item={{ icon: f.icon }} tam={22}/><NomeItem item={{ name_en: f.nome, name_pt: f.nome_pt, quality: f.q }} id={f.src_id}/>
      </Link>
    );
  }
  return (
    <span className="fonte-nome">
      <a href={linkWowhead(tipo, f.src_id)} target="_blank" rel="noopener">{f.nome || `#${f.src_id}`}</a>
      {RANK[f.rank] && <span className={`selo-fonte r${f.rank}`}>{RANK[f.rank]}</span>}
      {f.missao && <span className="selo-fonte missao" title="Só cai com a missão ativa">missão</span>}
      {f.sub && <small>{f.sub}</small>}
    </span>
  );
}

export default function FontesItem({ fontes, casa, item, id, compra }) {
  if (!fontes?.length) return null;
  const grupos = TIPOS.map((t) => ({ ...t, l: fontes.filter((f) => f.tipo === t.id) })).filter((g) => g.l.length);
  if (!grupos.length) return null;
  const nome = item?.name_en || "este item";
  return (
    <section className="sec" id="onde-conseguir">
      <p className="chamada">Origem</p>
      <h2>Onde conseguir</h2>
      <div className="fontes">
        {grupos.map((g) => {
          const total = g.l[0].total || g.l.length;
          const temChance = g.l.some((f) => f.chance != null);
          const temNivel = g.l.some((f) => f.lv_min != null);
          return (
            <div key={g.id} className="fonte-grupo">
              <div className="ri-topo">
                <h3>{g.nome}</h3>
                <span>{total > g.l.length ? `os ${g.l.length} principais de ${total.toLocaleString("pt-BR")}` : `${total} ${total === 1 ? "fonte" : "fontes"}`}</span>
              </div>
              <div className="scroll">
                <table className="tab-fontes">
                  <thead>
                    <tr>
                      <th>{g.fonte}</th>
                      {g.id !== "contido" && g.id !== "pesca" && <th>Onde</th>}
                      {temNivel && <th>Nível</th>}
                      {g.id === "vendedor" ? <><th>Facção</th><th>Preço</th></> : temChance ? <th>Chance</th> : null}
                    </tr>
                  </thead>
                  <tbody>
                    {g.l.map((f) => (
                      <tr key={f.pos}>
                        <td><Fonte tipo={g.id} f={f} casa={casa}/></td>
                        {g.id !== "contido" && g.id !== "pesca" && <td className="zona">{f.zonas?.length ? f.zonas.join(", ") : "—"}</td>}
                        {temNivel && <td>{nivel(f.lv_min, f.lv_max)}</td>}
                        {g.id === "vendedor" ? (
                          <>
                            <td>{FACCAO[f.faccao] || "—"}</td>
                            <td>{compra ? <Moeda c={compra}/> : "—"}{f.limite ? <small className="lim"> estoque {f.limite}</small> : null}</td>
                          </>
                        ) : temChance ? <td className="chance">{chanceTxt(f.chance) || "—"}</td> : null}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          );
        })}
      </div>
      <p className="nota">Chances e listas do banco do jogo clássico (CMaNGOS) e zonas do QuestieDB do Forever; no WoW Forever podem ser diferentes.
        Os nomes abrem a página no Wowhead. Mais detalhes de {nome} no <a href={`https://www.wowhead.com/forever/item=${id}`} target="_blank" rel="noopener">Wowhead</a>.</p>
    </section>
  );
}

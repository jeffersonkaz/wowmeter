// Mapa do site para o Google: página inicial, as 3 casas principais (Horda, Aliança e Neutra, Normal),
// fabricação, leveling e a página de cada item anunciado nelas. As casas PvP/RP ficam de fora (conteúdo
// quase igual ao das principais).
import { CASAS, consulta, resumoFabricacao } from "@/lib/mercado";
import { SITE } from "@/lib/seo";

export const revalidate = 21600; // 6 horas

async function itensDaCasa(casaId) {
  const ids = [];
  for (let offset = 0; offset < 50000; offset += 1000) {
    const { dados } = await consulta(`ah_market?house_id=eq.${casaId}&select=item_id&order=item_id&limit=1000&offset=${offset}`, { revalidar: 21600 })
      .catch(() => ({ dados: [] }));
    ids.push(...dados.map((d) => d.item_id));
    if (dados.length < 1000) break;
  }
  return ids;
}

export default async function sitemap() {
  const agora = new Date();
  const url = (caminho, prioridade, freq = "hourly") => ({ url: SITE + caminho, lastModified: agora, changeFrequency: freq, priority: prioridade });
  const lista = [url("/", 1), url("/combate", 0.6, "weekly")];   // a página inicial é o mercado da Horda
  const leveling = await consulta("professions?select=slug,profession_id&profession_id=not.in.(40,186)", { revalidar: 21600 })
    .then((r) => r.dados).catch(() => []);
  for (const casa of CASAS.filter((c) => c.principal)) {
    const base = `/mercado/${casa.slug}`;
    const principal = casa.slug === "horda";
    if (!principal) lista.push(url(base, 0.8));
    lista.push(url(`${base}/fabricacao`, principal ? 0.8 : 0.7));
    const profs = await resumoFabricacao(casa.id).catch(() => []);
    for (const p of profs) lista.push(url(`${base}/fabricacao/${p.slug}`, 0.7));
    for (const p of leveling) lista.push(url(`${base}/fabricacao/${p.slug}/leveling`, 0.7, "daily"));
    for (const id of await itensDaCasa(casa.id)) lista.push(url(`${base}/item/${id}`, principal ? 0.6 : 0.5));
  }
  return lista;
}

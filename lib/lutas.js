// Lê o texto do "/wmc lutas" do addon WoW Meter Combat.
// Formato: a primeira linha "WMC-FIGHTS;1"; depois uma linha "F" por luta e uma "S" por magia dela.
//   F;quando;segundos;zona;personagem;classe;dano;cura;overheal;acertos;críticos;erros;windfury
//   S;magia;d|h;golpes;críticos;total;maior

export function lerLutas(texto) {
  const linhas = String(texto || "").replace(/\r/g, "").split("\n").map(l => l.trim()).filter(Boolean);
  const ini = linhas.findIndex(l => l.startsWith("WMC-FIGHTS;"));
  if (ini < 0) return null;
  const lutas = [];
  let atual = null;
  for (const l of linhas.slice(ini + 1)) {
    const p = l.split(";");
    const n = i => Number(p[i]) || 0;
    if (p[0] === "F") {
      atual = {
        quando: p[1] || "", segs: Math.max(1, n(2)), zona: p[3] || "", quem: p[4] || "", classe: p[5] || "",
        dano: n(6), cura: n(7), overheal: n(8), acertos: n(9), crits: n(10), erros: n(11), wf: n(12), magias: [],
      };
      lutas.push(atual);
    } else if (p[0] === "S" && atual) {
      atual.magias.push({ nome: p[1] || "?", cura: p[2] === "h", golpes: n(3), crits: n(4), total: n(5), maior: n(6) });
    }
  }
  return lutas;
}

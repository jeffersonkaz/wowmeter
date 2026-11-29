// Leitor do WoWCombatLog do WoW Forever (COMBAT_LOG_VERSION 22).
// Função pura: feed(estado, linha). Roda no navegador e no node (para testes).

const EVENTOS_DANO = new Set(["SWING_DAMAGE", "SWING_MISSED", "SPELL_DAMAGE", "SPELL_MISSED",
  "SPELL_PERIODIC_DAMAGE", "SPELL_PERIODIC_MISSED", "RANGE_DAMAGE", "RANGE_MISSED"]);
const EVENTOS_CURA = new Set(["SPELL_HEAL", "SPELL_PERIODIC_HEAL"]);
const EVENTOS_MANA = new Set(["SPELL_ENERGIZE", "SPELL_PERIODIC_ENERGIZE"]);
const TIPOS_FALHA = { MISS: "miss", DODGE: "dodge", PARRY: "parry", BLOCK: "block", RESIST: "resist",
  IMMUNE: "immune", ABSORB: "absorb", EVADE: "other", DEFLECT: "other", REFLECT: "other" };

function splitCSV(s) {
  const out = []; let cur = "", q = false;
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (q) { if (c === '"') q = false; else cur += c; }
    else if (c === '"') q = true;
    else if (c === ",") { out.push(cur); cur = ""; }
    else cur += c;
  }
  out.push(cur);
  return out;
}

// donos: GUID do totem -> jogador que o invocou (vem do evento SPELL_SUMMON)
function novoEstado() { return { jogadores: {}, donos: {}, linhas: 0, inicio: null, fim: null }; }

function novaHab(nome, tipo, escola, spellId) {
  return { nome, tipo, escola: escola || 1, spellId: spellId || 0, tent: 0, acertos: 0, crit: 0, glance: 0, crush: 0,
    miss: 0, dodge: 0, parry: 0, block: 0, resist: 0, immune: 0, absorb: 0, other: 0, bloqParcial: 0,
    dano: 0, danoN: 0, nN: 0, danoC: 0, nC: 0, maxN: 0, maxC: 0 };
}

function novaCura(nome, tipo, escola, spellId) {
  return { nome, tipo, escola: escola || 8, spellId: spellId || 0, n: 0, crit: 0,
    total: 0, efetiva: 0, overheal: 0, absorvido: 0, somaN: 0, nN: 0, somaC: 0, nC: 0 };
}

function jogador(est, guid, nome) {
  let j = est.jogadores[guid];
  if (!j) {
    j = est.jogadores[guid] = { guid, nome, habs: {}, curas: {}, alvos: {},
      contra: novaHab("Golpes recebidos", "contra"), mana: 0, manaPerdida: 0, fontesMana: {},
      eventos: 0, inicio: null, fim: null, ativo: 0, ultimoT: null };
  }
  return j;
}

// "11/28/2026 20:17:14.163-3" -> segundos do dia
function segundos(ts) {
  const p = (ts.split(" ")[1] || "").split("-")[0].split(":");
  return p.length === 3 ? (+p[0]) * 3600 + (+p[1]) * 60 + parseFloat(p[2]) : null;
}

// Tempo ativo: soma os intervalos de até 5 s entre ações do jogador (pausas longas não contam)
function agiu(j, ts) {
  j.eventos++;
  if (!j.inicio) j.inicio = ts;
  j.fim = ts;
  const t = segundos(ts);
  if (t === null) return;
  if (j.ultimoT !== null) {
    let d = t - j.ultimoT;
    if (d < 0) d += 86400;
    if (d <= 5) j.ativo += d;
  }
  j.ultimoT = t;
}

// "Healing Stream Totem II" + "Healing Stream" -> "Healing Stream Totem"; "Searing Totem" + "Attack" -> "Searing Totem: Attack"
function nomeComTotem(totem, magia) {
  const base = String(totem).replace(/\s+[IVX]+$/, "");
  return base.toLowerCase().startsWith(String(magia).toLowerCase()) ? base : `${base}: ${magia}`;
}

// Os 10 últimos campos dos eventos de dano (sem o "ST"/"AOE" final das magias)
function sufixoDano(f) {
  let e = f.length;
  if (f[e - 1] === "ST" || f[e - 1] === "AOE") e--;
  const g = i => f[e - 10 + i];
  return { valor: +g(0) || 0, bloqueado: +g(5) || 0, crit: g(7) === "1", glance: g(8) === "1", crush: g(9) === "1" };
}

function registrar(h, f, ehFalha, idxFalha) {
  h.tent++;
  if (ehFalha) { h[TIPOS_FALHA[f[idxFalha]] || "other"]++; return; }
  const d = sufixoDano(f);
  h.acertos++;
  h.dano += d.valor;
  if (d.bloqueado > 0) h.bloqParcial++;
  if (d.glance) h.glance++;
  if (d.crush) h.crush++;
  if (d.crit) { h.crit++; h.danoC += d.valor; h.nC++; if (d.valor > h.maxC) h.maxC = d.valor; }
  else { h.danoN += d.valor; h.nN++; if (d.valor > h.maxN) h.maxN = d.valor; }
}

function feed(est, linha) {
  const sp = linha.indexOf("  ");
  if (sp < 0) return;
  const corpo = linha.slice(sp + 2);
  const ev = corpo.slice(0, corpo.indexOf(","));
  const ehDano = EVENTOS_DANO.has(ev), ehCura = EVENTOS_CURA.has(ev), ehMana = EVENTOS_MANA.has(ev);
  if (!ehDano && !ehCura && !ehMana && ev !== "SPELL_SUMMON") return;
  const ts = linha.slice(0, sp);
  const f = splitCSV(corpo.trimEnd());
  est.linhas++;
  if (!est.inicio) est.inicio = ts;
  est.fim = ts;

  if (ev === "SPELL_SUMMON") {
    if (f[1].startsWith("Player-")) est.donos[f[5]] = { guid: f[1], nome: f[2], totem: f[6] };
    return;
  }

  // Origem: o próprio jogador ou um totem/criatura invocada por ele
  const dono = est.donos[f[1]];
  const origemGuid = dono ? dono.guid : f[1];
  const origemNome = dono ? dono.nome : f[2];
  const deJogador = origemGuid.startsWith("Player-");

  if (ehMana) {
    if (!f[5].startsWith("Player-")) return;
    const e = f.length;
    if (+f[e - 2] !== 0) return; // só mana (tipo de poder 0)
    const j = jogador(est, f[5], f[6]);
    const valor = +f[e - 4] || 0, perdida = +f[e - 3] || 0, ganho = Math.max(0, valor - perdida);
    j.mana += ganho;
    j.manaPerdida += perdida;
    // Fonte: magia + quem deu. Totem de dono desconhecido vira uma linha só (cada totem tem GUID novo)
    const totemSemDono = !dono && !deJogador;
    const deGuid = totemSemDono ? "npc:" + f[2] : origemGuid;
    const chave = f[10] + "|" + deGuid;
    const m = j.fontesMana[chave] || (j.fontesMana[chave] = { nome: f[10], tipo: "mana", spellId: +f[9] || 0,
      escola: parseInt(f[11], 16) || 1, de: totemSemDono ? f[2] : origemNome, deGuid, n: 0, total: 0, perdida: 0 });
    m.n++;
    m.total += ganho;
    m.perdida += perdida;
    return;
  }

  if (ehCura) {
    if (!deJogador) return;
    const j = jogador(est, origemGuid, origemNome);
    agiu(j, ts);
    let e = f.length;
    if (f[e - 1] === "ST" || f[e - 1] === "AOE") e--;
    const valor = +f[e - 5] || 0, over = +f[e - 3] || 0, absorvido = +f[e - 2] || 0, crit = f[e - 1] === "1";
    const periodica = ev === "SPELL_PERIODIC_HEAL";
    const magia = dono ? nomeComTotem(dono.totem, f[10]) : f[10];
    const nome = periodica && !dono ? magia + " (periódico)" : magia;
    const chave = (periodica ? "p:" : "h:") + nome;
    const h = j.curas[chave] || (j.curas[chave] = novaCura(nome, periodica ? "hot" : "heal", parseInt(f[11], 16), +f[9]));
    const efetiva = Math.max(0, valor - over);
    h.n++; h.total += valor; h.overheal += over; h.efetiva += efetiva; h.absorvido += absorvido;
    if (crit) { h.crit++; h.nC++; h.somaC += valor; } else { h.nN++; h.somaN += valor; }
    const a = j.alvos[f[5]] || (j.alvos[f[5]] = { guid: f[5], nome: f[6], n: 0, total: 0, efetiva: 0, overheal: 0 });
    a.n++; a.total += valor; a.efetiva += efetiva; a.overheal += over;
    return;
  }

  const ehSwing = ev.startsWith("SWING");
  const ehFalha = ev.endsWith("MISSED");
  const idxFalha = ehSwing ? 9 : 12;

  // Ataques feitos por um jogador (ou pelos totens dele)
  if (deJogador) {
    const j = jogador(est, origemGuid, origemNome);
    agiu(j, ts);
    let chave, nome, tipo;
    if (ehSwing) { chave = "melee"; nome = "Ataque corpo a corpo (branco)"; tipo = "melee"; }
    else {
      const magia = dono ? nomeComTotem(dono.totem, f[10]) : f[10];
      if (ev.startsWith("RANGE")) { nome = magia; tipo = "ranged"; chave = "r:" + nome; }
      else if (ev.startsWith("SPELL_PERIODIC")) { nome = magia + " (periódico)"; tipo = "dot"; chave = "p:" + nome; }
      else { nome = magia; tipo = "spell"; chave = "s:" + nome; }
    }
    const escola = ehSwing ? 1 : parseInt(f[11], 16) || 1;
    const h = j.habs[chave] || (j.habs[chave] = novaHab(nome, tipo, escola, ehSwing ? 6603 : +f[9]));
    registrar(h, f, ehFalha, idxFalha);
  }

  // Golpes corpo a corpo de criaturas contra um jogador (defesa)
  if (ehSwing && f[5].startsWith("Player-") && !f[1].startsWith("Player-") && !dono) {
    const j = jogador(est, f[5], f[6]);
    registrar(j.contra, f, ehFalha, idxFalha);
  }
}

if (typeof module !== "undefined") module.exports = { novoEstado, feed, splitCSV, segundos, nomeComTotem };

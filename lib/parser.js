// Leitor do WoWCombatLog do WoW Forever (COMBAT_LOG_VERSION 22).
// Função pura: feed(estado, linha), linha por linha; fecharLeitura(estado) no fim do arquivo.
// Módulo ES: usado pela página e pelos testes.
//
// O que sai dele:
//   segs        os números agregados por "pedaço" do log: "tudo", "trash" (fora dos chefes) e uma
//               chave por luta contra chefe ("e1", "e2"...). Cada um tem os jogadores com dano,
//               cura, dano recebido, lançamentos, interrupções, dissipações, mortes...
//   lutas       as lutas contra chefes (ENCOUNTER_START/END): nome, duração, se matou, o chefe
//   series      por luta: dano e cura por segundo de cada jogador, a mana dos jogadores e a vida
//               do chefe (essas duas vêm do registro avançado)
//   mortes      cada morte de jogador com os últimos eventos antes dela (golpes, curas, escudos),
//               e a vida depois de cada um quando o registro avançado está ligado
//   auras       os períodos de cada buff e debuff: buffs em você, debuffs em você e os debuffs
//               que você pôs nos inimigos (o tempo de cada um é calculado na hora, por luta)
//   fichas      atributos, talentos e equipamento de cada jogador no início de cada chefe
//   lancamentos por luta, a linha do tempo dos feitiços lançados

import { classeDaMagia, votosDeSpec, escolherSpec } from "./classes.js";

const EVENTOS_DANO = new Set(["SWING_DAMAGE", "SWING_MISSED", "SPELL_DAMAGE", "SPELL_MISSED",
  "SPELL_PERIODIC_DAMAGE", "SPELL_PERIODIC_MISSED", "RANGE_DAMAGE", "RANGE_MISSED", "DAMAGE_SHIELD", "DAMAGE_SHIELD_MISSED"]);
const EVENTOS_CURA = new Set(["SPELL_HEAL", "SPELL_PERIODIC_HEAL"]);
const EVENTOS_MANA = new Set(["SPELL_ENERGIZE", "SPELL_PERIODIC_ENERGIZE"]);
const EVENTOS_AURA = new Set(["SPELL_AURA_APPLIED", "SPELL_AURA_REMOVED", "SPELL_AURA_REFRESH",
  "SPELL_AURA_APPLIED_DOSE", "SPELL_AURA_REMOVED_DOSE", "SPELL_AURA_BROKEN", "SPELL_AURA_BROKEN_SPELL"]);
const TIPOS_FALHA = { MISS: "miss", DODGE: "dodge", PARRY: "parry", BLOCK: "block", RESIST: "resist",
  IMMUNE: "immune", ABSORB: "absorb", EVADE: "other", DEFLECT: "other", REFLECT: "other" };
const NADA = "0000000000000000";
const AMBIENTE = { Falling: "Queda", Drowning: "Afogamento", Fatigue: "Fadiga", Fire: "Fogo", Lava: "Lava", Slime: "Gosma" };
const HIST = 30;        // eventos guardados por jogador para o histórico da morte
const ANTES = 12;       // segundos antes da morte que entram no histórico
const PASSO_POS = 0.2;  // posições mais próximas que isso (s) viram uma só
const HOSTIL = 0x40;    // bandeira de "hostil" nas flags das unidades

export const SLOTS = ["Cabeça", "Pescoço", "Ombros", "Camisa", "Peito", "Cintura", "Pernas", "Pés", "Pulsos", "Mãos",
  "Anel", "Anel", "Berloque", "Berloque", "Costas", "Mão principal", "Mão secundária", "À distância", "Tabardo"];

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

// Divide por vírgulas só no nível de fora (o COMBATANT_INFO tem listas entre [ ] e ( ))
function splitTopo(s) {
  const out = []; let cur = "", nivel = 0;
  for (const c of s) {
    if (c === "[" || c === "(") nivel++;
    else if (c === "]" || c === ")") nivel--;
    if (c === "," && nivel === 0) { out.push(cur); cur = ""; } else cur += c;
  }
  out.push(cur);
  return out;
}

// "11/28/2026 20:17:14.163-3" -> segundos do dia
function segundos(ts) {
  const p = (ts.split(" ")[1] || "").split("-")[0].split(":");
  return p.length === 3 ? (+p[0]) * 3600 + (+p[1]) * 60 + parseFloat(p[2]) : null;
}

const ehGuid = s => s === NADA || /^(Player|Creature|Pet|Vehicle|GameObject)-/.test(s || "");
const ehJogador = g => (g || "").startsWith("Player-");

// O bloco do registro avançado começa em f[i]: de quem são os dados, o dono, vida, poder, posição...
function avancado(f, i) {
  if (!ehGuid(f[i]) || !ehGuid(f[i + 1]) || f.length < i + 19) return null;
  return { guid: f[i], dono: f[i + 1], hp: +f[i + 2], hpMax: +f[i + 3], ap: +f[i + 4], sp: +f[i + 5], armadura: +f[i + 6],
    absorcao: +f[i + 7], tipoPoder: +f[i + 10], poder: +f[i + 11], poderMax: +f[i + 12], custo: +f[i + 13],
    x: +f[i + 14], y: +f[i + 15], mapa: +f[i + 16], direcao: +f[i + 17], nivel: +f[i + 18] };
}

function seg(nome) { return { nome, jogadores: {} }; }

function novoEstado() {
  return {
    linhas: 0, inicio: null, fim: null, t0: null, tFim: null, avancado: null,
    _dia: 0, _ultS: null,
    nomes: {}, donos: {},
    segs: { tudo: seg("Tudo"), trash: seg("Fora dos chefes") },
    lutas: [], atual: null,
    series: {}, lancamentos: {}, fichas: { ultima: {} },
    mortes: [], hist: {},
    auras: {}, auraPorAlvo: {},
    zona: null, mapas: {}, posicoes: {}, votosClasse: {}, classes: {}, votosSpec: {}, specs: {},
  };
}

function novaHab(nome, tipo, escola, spellId) {
  return { nome, tipo, escola: escola || 1, spellId: spellId || 0, tent: 0, acertos: 0, crit: 0, glance: 0, crush: 0,
    miss: 0, dodge: 0, parry: 0, block: 0, resist: 0, immune: 0, absorb: 0, other: 0, bloqParcial: 0,
    dano: 0, danoN: 0, nN: 0, danoC: 0, nC: 0, maxN: 0, maxC: 0 };
}

function novaCura(nome, tipo, escola, spellId) {
  return { nome, tipo, escola: escola || 8, spellId: spellId || 0, n: 0, crit: 0,
    total: 0, efetiva: 0, overheal: 0, absorvido: 0, somaN: 0, nN: 0, somaC: 0, nC: 0 };
}

function novoJogador(guid, nome) {
  return { guid, nome, habs: {}, curas: {}, alvos: {},
    contra: novaHab("Golpes recebidos", "contra"), mana: 0, manaPerdida: 0, fontesMana: {},
    recebido: {}, danoRecebido: 0, curaRecebida: 0,
    lancados: {}, nLancados: 0, falhas: {}, interrompeu: {}, nInterrompeu: 0, interrompido: 0,
    dissipou: {}, nDissipou: 0, extras: {}, mortes: 0,
    eventos: 0, inicio: null, fim: null, ativo: 0, ultimoT: null };
}

// Os pedaços do log que este evento alimenta: sempre "tudo", e a luta em andamento ou o "trash"
function segsAgora(est) {
  return [est.segs.tudo, est.atual ? est.segs[est.atual.chave] : est.segs.trash];
}

function jogadorEm(s, guid, nome) {
  return s.jogadores[guid] || (s.jogadores[guid] = novoJogador(guid, nome));
}

// Tempo ativo: soma os intervalos de até 5 s entre ações do jogador (pausas longas não contam)
function agiu(j, ts, t) {
  j.eventos++;
  if (!j.inicio) j.inicio = ts;
  j.fim = ts;
  if (t === null) return;
  if (j.ultimoT !== null) {
    const d = t - j.ultimoT;
    if (d > 0 && d <= 5) j.ativo += d;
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
  return { valor: +g(0) || 0, overkill: Math.max(0, +g(2) || 0), bloqueado: +g(5) || 0, absorvido: +g(6) || 0,
    crit: g(7) === "1", glance: g(8) === "1", crush: g(9) === "1" };
}

function registrar(h, f, ehFalha, idxFalha) {
  h.tent++;
  if (ehFalha) { h[TIPOS_FALHA[f[idxFalha]] || "other"]++; return null; }
  const d = sufixoDano(f);
  h.acertos++;
  h.dano += d.valor;
  if (d.bloqueado > 0) h.bloqParcial++;
  if (d.glance) h.glance++;
  if (d.crush) h.crush++;
  if (d.crit) { h.crit++; h.danoC += d.valor; h.nC++; if (d.valor > h.maxC) h.maxC = d.valor; }
  else { h.danoN += d.valor; h.nN++; if (d.valor > h.maxN) h.maxN = d.valor; }
  return d;
}

// ---------- tempo do arquivo (segundos desde o começo, atravessando a meia-noite)
function tempo(est, ts) {
  const s = segundos(ts);
  if (s === null) return est._ultS === null ? null : est._ultS + est._dia;
  if (est._ultS !== null && s < est._ultS - 43200) est._dia += 86400;
  est._ultS = s;
  const t = s + est._dia;
  if (est.t0 === null) est.t0 = t;
  return t - est.t0;
}

// ---------- quem é o "dono" de uma origem (o próprio jogador, ou quem invocou o totem/pet)
function origem(est, guid, nome) {
  const dono = est.donos[guid];
  if (dono) return { guid: dono.guid, nome: dono.nome || est.nomes[dono.guid] || "?", pet: dono.totem || nome, dono };
  return { guid, nome, pet: null, dono: null };
}

// ---------- histórico para a morte
function historico(est, guid, ev) {
  const h = est.hist[guid] || (est.hist[guid] = []);
  h.push(ev);
  if (h.length > HIST) h.shift();
  return ev;
}

// ---------- séries por luta
function serie(est) {
  const l = est.atual;
  if (!l) return null;
  return est.series[l.chave];
}
function somaSegundo(mapa, guid, dt, valor) {
  const arr = mapa[guid] || (mapa[guid] = []);
  const i = Math.max(0, Math.floor(dt));
  while (arr.length <= i) arr.push(0);
  arr[i] += valor;
}

function usarAvancado(est, adv, nomeDele, t) {
  if (!adv || adv.guid === NADA) return;
  // dono de pets e invocações (vale para todos, não só para os totens com SPELL_SUMMON)
  if (!ehJogador(adv.guid) && ehJogador(adv.dono) && !est.donos[adv.guid]) {
    est.donos[adv.guid] = { guid: adv.dono, nome: est.nomes[adv.dono] || null, totem: nomeDele };
  }
  const sr = serie(est);
  if (!sr || t === null) return;
  const dt = t - est.atual.t0;
  if (ehJogador(adv.guid)) {
    if (adv.tipoPoder === 0 && adv.poderMax > 0) {
      const p = sr.mana[adv.guid] || (sr.mana[adv.guid] = []);
      const u = p[p.length - 1];
      if (!u || dt - u[0] >= 1) p.push([dt, adv.poder, adv.poderMax]);
      else { u[1] = adv.poder; u[2] = adv.poderMax; }
    }
  } else if (adv.hpMax > 0 && adv.dono === NADA) {
    const c = sr.criaturas[adv.guid] || (sr.criaturas[adv.guid] = { nome: nomeDele, max: 0, pts: [] });
    if (adv.hpMax > c.max) c.max = adv.hpMax;
    const u = c.pts[c.pts.length - 1];
    if (!u || dt - u[0] >= 0.5) c.pts.push([dt, adv.hp]);
    else u[1] = adv.hp;
  }
}

// ---------- posições (registro avançado), só nas lutas contra chefes em dungeons e raids
// pts: [dt, x, y, direção, vida %] em sequência (5 números por ponto)
function guardarPosicao(est, adv, f, t) {
  if (adv.guid === NADA || (!adv.x && !adv.y)) return;
  let tipo;
  if (ehJogador(adv.guid)) tipo = "jogador";
  else {
    if (adv.dono !== NADA) return; // pets e totens ficam de fora
    const flags = adv.guid === f[1] ? parseInt(f[3], 16) : adv.guid === f[5] ? parseInt(f[7], 16) : 0;
    if (!(flags & HOSTIL)) return;
    tipo = "inimigo";
  }
  const pos = est.posicoes[est.atual.chave];
  const nome = adv.guid === f[1] ? f[2] : adv.guid === f[5] ? f[6] : (est.nomes[adv.guid] || "?");
  const u = pos[adv.guid] || (pos[adv.guid] = { nome, tipo, pts: [] });
  const dt = t - est.atual.t0;
  const p = u.pts, n = p.length;
  const vida = adv.hpMax > 0 ? Math.round(1000 * adv.hp / adv.hpMax) / 10 : 100;
  if (n && dt - p[n - 5] < PASSO_POS) { p[n - 4] = adv.x; p[n - 3] = adv.y; p[n - 2] = adv.direcao; p[n - 1] = vida; return; }
  p.push(Math.round(dt * 100) / 100, adv.x, adv.y, adv.direcao, vida);
}

// pontos de spec por classe (a classe certa é decidida no fim; os pontos das outras são ignorados)
function votarSpec(est, guid, magia) {
  const vs = votosDeSpec(magia);
  if (!vs) return;
  const v = est.votosSpec[guid] || (est.votosSpec[guid] = {});
  for (const [classe, spec, peso] of vs) {
    const k = classe + "|" + spec;
    const o = v[k] || (v[k] = { fortes: 0, fracas: 0, magias: {} });
    if (peso >= 3) o.fortes++; else o.fracas++;
    o.magias[magia] = (o.magias[magia] || 0) + 1;
  }
}

function votarClasse(est, guid, magia) {
  const c = classeDaMagia(magia);
  if (!c) return;
  const v = est.votosClasse[guid] || (est.votosClasse[guid] = {});
  v[c] = (v[c] || 0) + 1;
  if (v[c] >= 5) est.classes[guid] = c; // 5 magias da mesma classe bastam
}

// ---------- auras: períodos em que cada uma esteve ativa
// cat: "buff" (buff em você), "debuff" (debuff em você), "aplicado" (debuff que você pôs nos inimigos)
function trilha(est, quem, cat, spellId, nome, escola) {
  const k = cat + "|" + spellId;
  const porJog = est.auras[quem] || (est.auras[quem] = {});
  return porJog[k] || (porJog[k] = { chave: k, cat, spellId: +spellId || 0, nome, escola: parseInt(escola, 16) || 1,
    ativos: new Set(), desde: null, intervalos: [], aplicacoes: 0, de: {} });
}
function auraLiga(est, tr, alvo, t, de) {
  if (!tr.ativos.has(alvo)) {
    tr.ativos.add(alvo);
    if (tr.ativos.size === 1) tr.desde = t;
    tr.aplicacoes++;
    if (de) tr.de[de] = (tr.de[de] || 0) + 1;
    const idx = est.auraPorAlvo[alvo] || (est.auraPorAlvo[alvo] = new Set());
    idx.add(tr);
  }
}
function auraDesliga(tr, alvo, t) {
  if (!tr.ativos.delete(alvo)) return;
  if (tr.ativos.size === 0 && tr.desde !== null) { tr.intervalos.push([tr.desde, t]); tr.desde = null; }
}

function eventoAura(est, ev, f, t) {
  const srcG = f[1], dstG = f[5], tipo = f[12];
  if (tipo !== "BUFF" && tipo !== "DEBUFF") return;
  const liga = ev === "SPELL_AURA_APPLIED" || ev === "SPELL_AURA_REFRESH" || ev === "SPELL_AURA_APPLIED_DOSE";
  const desliga = ev === "SPELL_AURA_REMOVED";
  if (!liga && !desliga) return;
  const alvos = [];
  if (ehJogador(dstG)) alvos.push([dstG, tipo === "BUFF" ? "buff" : "debuff", dstG, f[2]]);
  if (tipo === "DEBUFF" && !ehJogador(dstG)) {
    const o = origem(est, srcG, f[2]);
    if (ehJogador(o.guid)) alvos.push([o.guid, "aplicado", dstG, null]);
  }
  for (const [quem, cat, alvo, de] of alvos) {
    const tr = trilha(est, quem, cat, f[9], f[10], f[11]);
    if (liga) auraLiga(est, tr, alvo, t, cat === "debuff" ? de : null);
    else auraDesliga(tr, alvo, t);
  }
}

// ---------- COMBATANT_INFO: atributos, talentos, equipamento e auras no início do chefe
function lerFicha(corpo) {
  const p = splitTopo(corpo);
  const n = i => +p[i] || 0;
  const ficha = { guid: p[1], forca: n(3), agilidade: n(4), vigor: n(5), intelecto: n(6), espirito: n(7),
    esquiva: n(8), aparo: n(9), bloqueio: n(10), critCorpo: n(11), critDistancia: n(12), critMagia: n(13),
    armadura: n(24), spec: n(25), talentos: [], itens: [], auras: [] };
  const lista = s => (s || "").replace(/^\[|\]$/g, "");
  for (const m of lista(p[26]).matchAll(/\((\d+),(\d+),(\d+)\)/g)) ficha.talentos.push({ no: +m[1], entrada: +m[2], pontos: +m[3] });
  // itens: (itemID,nível,(encantamentos),(bônus),(gemas))
  const itens = lista(p[28]);
  let nivel = 0, atual = "", idx = 0;
  for (const c of itens) {
    if (c === "(") nivel++;
    if (nivel > 0) atual += c;
    if (c === ")") {
      nivel--;
      if (nivel === 0) {
        const m = atual.match(/^\((\d+),(\d+),\(([^)]*)\),\(([^)]*)\),\(([^)]*)\)\)$/);
        if (m && +m[1]) ficha.itens.push({ slot: SLOTS[idx] || "", id: +m[1], nivel: +m[2],
          encantos: m[3] ? m[3].split(",").map(Number).filter(Boolean) : [], gemas: m[5] ? m[5].split(",").map(Number).filter(Boolean) : [] });
        idx++;
        atual = "";
      }
    }
  }
  const au = lista(p[29]).split(",");
  for (let i = 0; i + 2 < au.length; i += 3) if (+au[i + 1]) ficha.auras.push({ de: au[i], spellId: +au[i + 1], acumulos: +au[i + 2] || 1 });
  return ficha;
}

// ---------- lutas contra chefes
function comecaLuta(est, f, ts, t) {
  const n = est.lutas.length + 1;
  const repetidas = est.lutas.filter(l => l.nome === f[2]).length;
  const luta = { chave: "e" + n, id: +f[1], nome: f[2], tentativa: repetidas + 1, dificuldade: +f[3], tamanho: +f[4],
    instancia: +f[5], inicio: ts, fim: null, t0: t, t1: null, sucesso: null, duracao: null, chefe: null,
    zona: est.zona ? est.zona.nome : null,
    // replay só para chefes dentro de dungeons e raids (a zona atual é uma instância com dificuldade)
    instanciada: !!(est.zona && est.zona.dif > 0 && est.zona.id > 0 && +f[3] > 0) };
  est.lutas.push(luta);
  est.segs[luta.chave] = seg(f[2]);
  est.series[luta.chave] = { dano: {}, cura: {}, mana: {}, criaturas: {} };
  est.lancamentos[luta.chave] = [];
  est.fichas[luta.chave] = {};
  if (luta.instanciada) est.posicoes[luta.chave] = {};
  est.atual = luta;
}

function terminaLuta(est, ts, t, sucesso, duracaoMs) {
  const l = est.atual;
  if (!l) return;
  l.fim = ts; l.t1 = t;
  l.sucesso = sucesso;
  l.duracao = duracaoMs ? duracaoMs / 1000 : Math.max(1, t - l.t0);
  // o chefe: a criatura com o nome da luta; senão a de mais vida
  const sr = est.series[l.chave];
  let chefe = null;
  for (const [guid, c] of Object.entries(sr.criaturas)) {
    if (!chefe || (c.nome === l.nome && chefe.c.nome !== l.nome) ||
      ((c.nome === l.nome) === (chefe.c.nome === l.nome) && c.max > chefe.c.max)) chefe = { guid, c };
  }
  if (chefe) {
    l.chefe = { guid: chefe.guid, nome: chefe.c.nome, max: chefe.c.max };
    sr.chefe = chefe.c.pts.map(([x, hp]) => [x, chefe.c.max ? 100 * hp / chefe.c.max : 0]);
  } else sr.chefe = [];
  sr.criaturas = null; // só o chefe fica guardado
  const pos = est.posicoes[l.chave];
  if (pos) {
    if (l.chefe && pos[l.chefe.guid]) pos[l.chefe.guid].tipo = "chefe";
    // outras criaturas com o nome do chefe (chefes duplos, fases) também contam como chefe
    for (const u of Object.values(pos)) if (u.tipo === "inimigo" && u.nome === l.nome) u.tipo = "chefe";
    for (const [g, u] of Object.entries(pos)) if (u.pts.length < 10) delete pos[g]; // menos de 2 pontos
  }
  est.atual = null;
}

function feed(est, linha) {
  const sp = linha.indexOf("  ");
  if (sp < 0) return;
  const corpo = linha.slice(sp + 2).trimEnd();
  const ev = corpo.slice(0, corpo.indexOf(","));
  const ts = linha.slice(0, sp);
  const t = tempo(est, ts);
  est.linhas++;
  if (!est.inicio) est.inicio = ts;
  est.fim = ts; est.tFim = t;

  if (ev === "COMBAT_LOG_VERSION") {
    const f = splitCSV(corpo);
    const i = f.indexOf("ADVANCED_LOG_ENABLED");
    if (i >= 0) est.avancado = est.avancado || f[i + 1] === "1";
    return;
  }
  if (ev === "ZONE_CHANGE") { const f = splitCSV(corpo); est.zona = { id: +f[1] || 0, nome: f[2], dif: +f[3] || 0 }; return; }
  if (ev === "MAP_CHANGE") {
    const f = splitCSV(corpo);
    est.mapas[f[1]] = { nome: f[2], x0: +f[3], x1: +f[4], y0: +f[5], y1: +f[6] };
    return;
  }
  if (ev === "ENCOUNTER_START") { if (est.atual) terminaLuta(est, ts, t, false, 0); comecaLuta(est, splitCSV(corpo), ts, t); return; }
  if (ev === "ENCOUNTER_END") { const f = splitCSV(corpo); terminaLuta(est, ts, t, f[5] === "1", +f[6] || 0); return; }
  if (ev === "COMBATANT_INFO") {
    const ficha = lerFicha(corpo);
    est.fichas.ultima[ficha.guid] = ficha;
    if (est.atual) est.fichas[est.atual.chave][ficha.guid] = ficha;
    return;
  }

  const ehDano = EVENTOS_DANO.has(ev), ehCura = EVENTOS_CURA.has(ev), ehMana = EVENTOS_MANA.has(ev);
  const ehAura = EVENTOS_AURA.has(ev);
  const outros = ev === "SPELL_SUMMON" || ev === "SPELL_CAST_SUCCESS" || ev === "SPELL_CAST_FAILED" ||
    ev === "SPELL_INTERRUPT" || ev === "SPELL_DISPEL" || ev === "SPELL_STOLEN" || ev === "SPELL_EXTRA_ATTACKS" ||
    ev === "UNIT_DIED" || ev === "SPELL_ABSORBED" || ev === "SWING_DAMAGE_LANDED" || ev === "ENVIRONMENTAL_DAMAGE";
  if (!ehDano && !ehCura && !ehMana && !ehAura && !outros) return;
  const f = splitCSV(corpo);
  if (ehJogador(f[1])) est.nomes[f[1]] = f[2];
  if (ehJogador(f[5])) est.nomes[f[5]] = f[6];

  if (ev === "SPELL_SUMMON") {
    const o = origem(est, f[1], f[2]);
    if (ehJogador(o.guid)) est.donos[f[5]] = { guid: o.guid, nome: o.nome, totem: f[6] };
    return;
  }
  if (ehAura) { eventoAura(est, ev, f, t); return; }

  if (ev === "UNIT_DIED") {
    const g = f[5];
    const idx = est.auraPorAlvo[g];
    if (idx) { for (const tr of idx) auraDesliga(tr, g, t); delete est.auraPorAlvo[g]; }
    if (!ehJogador(g) || f[f.length - 1] === "1") return;
    for (const s of segsAgora(est)) jogadorEm(s, g, f[6]).mortes++;
    const hist = (est.hist[g] || []).filter(e => e.t >= t - ANTES);
    est.mortes.push({ ts, t, guid: g, nome: f[6], luta: est.atual ? est.atual.chave : null, eventos: hist });
    est.hist[g] = [];
    return;
  }

  // ---------- bloco avançado (vida, mana, dono)
  const semMagia = ev.startsWith("SWING") || ev === "ENVIRONMENTAL_DAMAGE";
  const adv = avancado(f, semMagia ? 9 : 12);
  if (adv) usarAvancado(est, adv, adv.guid === f[1] ? f[2] : adv.guid === f[5] ? f[6] : null, t);
  if (adv && est.atual && est.atual.instanciada && t !== null) guardarPosicao(est, adv, f, t);
  if (ehJogador(f[1]) && (ev === "SPELL_CAST_SUCCESS" || ev === "SPELL_DAMAGE" || ev === "SPELL_HEAL" ||
      ev === "RANGE_DAMAGE" || ev === "SPELL_PERIODIC_DAMAGE")) {
    if (!est.classes[f[1]]) votarClasse(est, f[1], f[10]);
    if (ev === "SPELL_CAST_SUCCESS" || ev === "SPELL_DAMAGE" || ev === "SPELL_HEAL") votarSpec(est, f[1], f[10]);
  }

  if (ev === "SWING_DAMAGE_LANDED") {
    // a vida de quem levou o golpe corpo a corpo (o SWING_DAMAGE logo antes tem a de quem bateu)
    if (adv && ehJogador(f[5]) && adv.guid === f[5]) {
      const h = est.hist[f[5]] || [];
      for (let i = h.length - 1; i >= Math.max(0, h.length - 12); i--) {
        const u = h[i];
        if (Math.abs(u.t - t) > 0.2) break;
        if (u.tipo === "dano" && u.melee && u.hp === null && u.de === f[2]) { u.hp = adv.hp; u.hpMax = adv.hpMax; break; }
      }
    }
    return;
  }

  if (ev === "SPELL_ABSORBED") {
    const e = f.length;
    const absorvedor = f[e - 10], valor = +f[e - 3] || 0;
    const nomeEscudo = f[e - 5], idEscudo = +f[e - 6] || 0, escola = parseInt(f[e - 4], 16) || 2;
    const o = origem(est, absorvedor, f[e - 9]);
    if (ehJogador(o.guid) && valor > 0) {
      for (const s of segsAgora(est)) {
        const j = jogadorEm(s, o.guid, o.nome);
        const chave = "e:" + nomeEscudo;
        const h = j.curas[chave] || (j.curas[chave] = novaCura(nomeEscudo + " (escudo)", "escudo", escola, idEscudo));
        h.n++; h.total += valor; h.efetiva += valor; h.nN++; h.somaN += valor;
        const a = j.alvos[f[5]] || (j.alvos[f[5]] = { guid: f[5], nome: f[6], n: 0, total: 0, efetiva: 0, overheal: 0 });
        a.n++; a.total += valor; a.efetiva += valor;
      }
      const sr = serie(est);
      if (sr && t !== null) somaSegundo(sr.cura, o.guid, t - est.atual.t0, valor);
    }
    if (ehJogador(f[5])) historico(est, f[5], { t, tipo: "escudo", nome: nomeEscudo, spellId: idEscudo, de: o.nome, valor, hp: null, hpMax: null });
    return;
  }

  if (ev === "SPELL_CAST_SUCCESS") {
    const o = origem(est, f[1], f[2]);
    if (!ehJogador(o.guid)) return;
    const nome = o.pet ? nomeComTotem(o.pet, f[10]) : f[10];
    for (const s of segsAgora(est)) {
      const j = jogadorEm(s, o.guid, o.nome);
      agiu(j, ts, t);
      const k = nome;
      const l = j.lancados[k] || (j.lancados[k] = { nome, spellId: +f[9] || 0, escola: parseInt(f[11], 16) || 1, tipo: "spell", pet: !!o.pet, n: 0 });
      l.n++;
      if (!o.pet) j.nLancados++;
    }
    if (est.atual && t !== null) est.lancamentos[est.atual.chave].push([t - est.atual.t0, o.guid, +f[9] || 0, nome, parseInt(f[11], 16) || 1, !!o.pet]);
    return;
  }
  if (ev === "SPELL_CAST_FAILED") {
    if (!ehJogador(f[1])) return;
    const motivo = f[12] || "?";
    for (const s of segsAgora(est)) {
      const j = jogadorEm(s, f[1], f[2]);
      const m = j.falhas[motivo] || (j.falhas[motivo] = { motivo, n: 0, magias: {} });
      m.n++; m.magias[f[10]] = (m.magias[f[10]] || 0) + 1;
    }
    return;
  }
  if (ev === "SPELL_INTERRUPT") {
    const o = origem(est, f[1], f[2]);
    for (const s of segsAgora(est)) {
      if (ehJogador(o.guid)) {
        const j = jogadorEm(s, o.guid, o.nome);
        const k = f[13];
        const x = j.interrompeu[k] || (j.interrompeu[k] = { nome: f[13], spellId: +f[12] || 0, escola: parseInt(f[14], 16) || 1, tipo: "spell", n: 0, com: {} });
        x.n++; x.com[f[10]] = (x.com[f[10]] || 0) + 1; j.nInterrompeu++;
      }
      if (ehJogador(f[5])) jogadorEm(s, f[5], f[6]).interrompido++;
    }
    return;
  }
  if (ev === "SPELL_DISPEL" || ev === "SPELL_STOLEN") {
    const o = origem(est, f[1], f[2]);
    if (!ehJogador(o.guid)) return;
    for (const s of segsAgora(est)) {
      const j = jogadorEm(s, o.guid, o.nome);
      const k = f[13];
      const x = j.dissipou[k] || (j.dissipou[k] = { nome: f[13], spellId: +f[12] || 0, escola: parseInt(f[14], 16) || 1, tipo: "spell", n: 0, alvos: {} });
      x.n++; x.alvos[f[6]] = (x.alvos[f[6]] || 0) + 1; j.nDissipou++;
    }
    return;
  }
  if (ev === "SPELL_EXTRA_ATTACKS") {
    const o = origem(est, f[1], f[2]);
    if (!ehJogador(o.guid)) return;
    for (const s of segsAgora(est)) {
      const j = jogadorEm(s, o.guid, o.nome);
      const x = j.extras[f[10]] || (j.extras[f[10]] = { nome: f[10], spellId: +f[9] || 0, escola: parseInt(f[11], 16) || 1, tipo: "spell", n: 0, ataques: 0 });
      x.n++; x.ataques += +f[12] || 1;
    }
    return;
  }

  // ---------- mana
  if (ehMana) {
    if (!ehJogador(f[5])) return;
    const e = f.length;
    if (+f[e - 2] !== 0) return; // só mana (tipo de poder 0)
    const o = origem(est, f[1], f[2]);
    const valor = +f[e - 4] || 0, perdida = +f[e - 3] || 0, ganho = Math.max(0, valor - perdida);
    // Fonte: magia + quem deu. Totem de dono desconhecido vira uma linha só (cada totem tem GUID novo)
    const totemSemDono = !o.dono && !ehJogador(o.guid);
    const deGuid = totemSemDono ? "npc:" + f[2] : o.guid;
    const chave = f[10] + "|" + deGuid;
    for (const s of segsAgora(est)) {
      const j = jogadorEm(s, f[5], f[6]);
      j.mana += ganho;
      j.manaPerdida += perdida;
      const m = j.fontesMana[chave] || (j.fontesMana[chave] = { nome: f[10], tipo: "mana", spellId: +f[9] || 0,
        escola: parseInt(f[11], 16) || 1, de: totemSemDono ? f[2] : o.nome, deGuid, n: 0, total: 0, perdida: 0 });
      m.n++; m.total += ganho; m.perdida += perdida;
    }
    return;
  }

  // ---------- cura
  if (ehCura) {
    const o = origem(est, f[1], f[2]);
    let e = f.length;
    if (f[e - 1] === "ST" || f[e - 1] === "AOE") e--;
    const valor = +f[e - 5] || 0, over = +f[e - 3] || 0, absorvido = +f[e - 2] || 0, crit = f[e - 1] === "1";
    const efetiva = Math.max(0, valor - over);
    const periodica = ev === "SPELL_PERIODIC_HEAL";
    if (ehJogador(o.guid)) {
      const magia = o.pet ? nomeComTotem(o.pet, f[10]) : f[10];
      const nome = periodica && !o.pet ? magia + " (periódico)" : magia;
      const chave = (periodica ? "p:" : "h:") + nome;
      for (const s of segsAgora(est)) {
        const j = jogadorEm(s, o.guid, o.nome);
        agiu(j, ts, t);
        const h = j.curas[chave] || (j.curas[chave] = novaCura(nome, periodica ? "hot" : "heal", parseInt(f[11], 16), +f[9]));
        h.n++; h.total += valor; h.overheal += over; h.efetiva += efetiva; h.absorvido += absorvido;
        if (crit) { h.crit++; h.nC++; h.somaC += valor; } else { h.nN++; h.somaN += valor; }
        const a = j.alvos[f[5]] || (j.alvos[f[5]] = { guid: f[5], nome: f[6], n: 0, total: 0, efetiva: 0, overheal: 0 });
        a.n++; a.total += valor; a.efetiva += efetiva; a.overheal += over;
      }
      const sr = serie(est);
      if (sr && t !== null && efetiva > 0) somaSegundo(sr.cura, o.guid, t - est.atual.t0, efetiva);
    }
    if (ehJogador(f[5])) {
      for (const s of segsAgora(est)) jogadorEm(s, f[5], f[6]).curaRecebida += efetiva;
      if (efetiva > 0 || over > 0) {
        const vida = adv && adv.guid === f[5] ? adv : null;
        historico(est, f[5], { t, tipo: "cura", nome: f[10], spellId: +f[9] || 0, de: o.nome, valor: efetiva, over, crit,
          hp: vida ? vida.hp : null, hpMax: vida ? vida.hpMax : null });
      }
    }
    return;
  }

  // ---------- dano (feito e recebido)
  const ehSwing = ev.startsWith("SWING");
  const ehFalha = ev.endsWith("MISSED");
  const ehAmbiente = ev === "ENVIRONMENTAL_DAMAGE";
  const idxFalha = ehSwing ? 9 : 12;
  const o = ehAmbiente ? { guid: NADA, nome: null, pet: null, dono: null } : origem(est, f[1], f[2]);
  const deJogador = ehJogador(o.guid);
  let d = null;

  // Ataques feitos por um jogador (ou pelos totens e pets dele)
  if (deJogador && !ehAmbiente) {
    let chave, nome, tipo, escola, spellId;
    if (ehSwing) {
      if (o.pet) { nome = `${String(o.pet).replace(/\s+[IVX]+$/, "")}: corpo a corpo`; tipo = "pet"; chave = "pm:" + nome; }
      else { chave = "melee"; nome = "Ataque corpo a corpo (branco)"; tipo = "melee"; }
      escola = 1; spellId = o.pet ? 0 : 6603;
    } else {
      const magia = o.pet ? nomeComTotem(o.pet, f[10]) : f[10];
      escola = parseInt(f[11], 16) || 1; spellId = +f[9];
      if (ev.startsWith("RANGE")) { nome = magia; tipo = "ranged"; chave = "r:" + nome; }
      else if (ev.startsWith("DAMAGE_SHIELD")) { nome = magia; tipo = "aura"; chave = "a:" + nome; }
      else if (ev.startsWith("SPELL_PERIODIC")) { nome = magia + " (periódico)"; tipo = "dot"; chave = "p:" + nome; }
      else { nome = magia; tipo = "spell"; chave = "s:" + nome; }
    }
    for (const s of segsAgora(est)) {
      const j = jogadorEm(s, o.guid, o.nome);
      agiu(j, ts, t);
      const h = j.habs[chave] || (j.habs[chave] = novaHab(nome, tipo, escola, spellId));
      d = registrar(h, f, ehFalha, idxFalha) || d;
    }
    const sr = serie(est);
    if (d && sr && t !== null && !ehJogador(f[5])) somaSegundo(sr.dano, o.guid, t - est.atual.t0, d.valor);
  }

  // Dano que um jogador levou (de criaturas, do ambiente e de outros jogadores)
  if (ehJogador(f[5]) && !ehFalha) {
    if (!d) d = sufixoDano(f);
    const nomeGolpe = ehAmbiente ? (AMBIENTE[f[28]] || f[28] || "Ambiente") : ehSwing ? "Corpo a corpo" : f[10];
    const quem = ehAmbiente ? "Ambiente" : (f[2] && f[2] !== "nil" ? f[2] : "?");
    const escola = ehSwing || ehAmbiente ? 1 : parseInt(f[11], 16) || 1;
    const spellId = ehSwing || ehAmbiente ? 0 : +f[9] || 0;
    const chave = (ehSwing ? "m:" : ehAmbiente ? "amb:" : "s:") + nomeGolpe;
    for (const s of segsAgora(est)) {
      const j = jogadorEm(s, f[5], f[6]);
      const r = j.recebido[chave] || (j.recebido[chave] = { nome: nomeGolpe, spellId, escola, tipo: ehSwing ? "melee" : "spell",
        n: 0, total: 0, max: 0, absorvido: 0, crit: 0, de: {} });
      r.n++; r.total += d.valor; r.absorvido += d.absorvido;
      if (d.valor > r.max) r.max = d.valor;
      if (d.crit) r.crit++;
      r.de[quem] = (r.de[quem] || 0) + d.valor;
      j.danoRecebido += d.valor;
    }
    const vida = adv && adv.guid === f[5] ? adv : null;
    historico(est, f[5], { t, tipo: "dano", nome: nomeGolpe, spellId, de: quem, valor: d.valor, overkill: d.overkill, crit: d.crit,
      escola, melee: ehSwing, hp: vida ? vida.hp : null, hpMax: vida ? vida.hpMax : null });
  }

  // Golpes corpo a corpo de criaturas contra um jogador (defesa)
  if (ehSwing && ehJogador(f[5]) && !ehJogador(f[1]) && !o.dono) {
    for (const s of segsAgora(est)) registrar(jogadorEm(s, f[5], f[6]).contra, f, ehFalha, idxFalha);
  }
}

// Fim do arquivo: fecha a luta e as auras que ficaram abertas
function fecharLeitura(est) {
  const t = est.tFim || 0;
  if (est.atual) terminaLuta(est, est.fim, t, null, 0);
  for (const porJog of Object.values(est.auras)) {
    for (const tr of Object.values(porJog)) {
      if (tr.ativos.size && tr.desde !== null) tr.intervalos.push([tr.desde, t]);
      tr.ativos.clear(); tr.desde = null;
    }
  }
  est.auraPorAlvo = {};
  for (const [g, v] of Object.entries(est.votosClasse)) {
    if (est.classes[g]) continue;
    const [c] = Object.entries(v).sort((a, b) => b[1] - a[1])[0] || [];
    if (c) est.classes[g] = c;
  }
  // spec de cada jogador
  const tudo = est.segs.tudo.jogadores;
  for (const [g, classe] of Object.entries(est.classes)) {
    const j = tudo[g];
    const dano = j ? Object.values(j.habs).reduce((a, h) => a + h.dano, 0) : 0;
    const cura = j ? Object.values(j.curas).reduce((a, h) => a + h.efetiva, 0) : 0;
    const pontos = {};
    // as magias exclusivas da árvore decidem; as típicas só desempatam
    for (const [k, o] of Object.entries(est.votosSpec[g] || {})) { const [c, sp] = k.split("|"); if (c === classe) pontos[sp] = o.fortes * 1000 + o.fracas; }
    const spec = escolherSpec(classe, pontos, dano, cura);
    if (spec) est.specs[g] = spec;
  }
  for (const s of Object.values(est.segs)) for (const j of Object.values(s.jogadores)) {
    if (!j.nome || j.nome === "nil") j.nome = est.nomes[j.guid] || j.nome;
  }
  return est;
}

// ---------- consultas usadas pela página

// As janelas de tempo de um pedaço: o arquivo todo, cada luta, ou o que fica fora das lutas
export function janelas(est, chave) {
  const fim = est.tFim || 0;
  if (chave === "tudo") return [[0, fim]];
  const lutas = est.lutas.filter(l => l.t1 !== null).sort((a, b) => a.t0 - b.t0);
  if (chave === "trash") {
    const out = []; let ini = 0;
    for (const l of lutas) { if (l.t0 > ini) out.push([ini, l.t0]); ini = Math.max(ini, l.t1); }
    if (fim > ini) out.push([ini, fim]);
    return out;
  }
  const l = est.lutas.find(x => x.chave === chave);
  return l ? [[l.t0, l.t1 ?? fim]] : [];
}

export function duracaoJanelas(jan) { return jan.reduce((s, [a, b]) => s + Math.max(0, b - a), 0); }

function sobreposicao(intervalos, jan) {
  let s = 0;
  for (const [a, b] of intervalos) for (const [c, d] of jan) {
    const x = Math.max(a, c), y = Math.min(b, d);
    if (y > x) s += y - x;
  }
  return s;
}

// Buffs e debuffs de um jogador num pedaço do log: tempo ativo, % do tempo e aplicações
export function aurasDe(est, chave, guid) {
  const jan = janelas(est, chave);
  const dur = duracaoJanelas(jan) || 1;
  const out = { buff: [], debuff: [], aplicado: [] };
  for (const tr of Object.values(est.auras[guid] || {})) {
    const tempoAtivo = sobreposicao(tr.intervalos, jan);
    if (tempoAtivo <= 0) continue;
    const vezes = tr.intervalos.filter(([a, b]) => jan.some(([c, d]) => b > c && a < d)).length;
    out[tr.cat].push({ nome: tr.nome, spellId: tr.spellId, escola: tr.escola, tipo: "spell", tempo: tempoAtivo,
      pct: 100 * tempoAtivo / dur, vezes, de: tr.de });
  }
  for (const k of Object.keys(out)) out[k].sort((a, b) => b.tempo - a.tempo);
  return out;
}

// Duração usada para o "por segundo": a da luta (chefe) ou o tempo ativo de cada um (tudo/trash)
export function duracaoPara(est, chave, j) {
  const l = est.lutas.find(x => x.chave === chave);
  return l ? l.duracao : j.ativo;
}

export { novoEstado, feed, fecharLeitura, splitCSV, segundos, nomeComTotem, lerFicha };

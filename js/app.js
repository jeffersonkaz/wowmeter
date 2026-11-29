// WoW Meter — página: leitura do arquivo, abas Dano/Cura, tabelas, ícones e tooltips do Wowhead.
// Depende de js/parser.js (novoEstado, feed).
{
const $ = s => document.querySelector(s);
const esc = s => String(s).replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const num = n => Math.round(n).toLocaleString("pt-BR");
const pct = (a, b) => b ? (100 * a / b) : null;
const fpct = v => v === null ? "—" : v.toLocaleString("pt-BR", {minimumFractionDigits: 1, maximumFractionDigits: 1}) + "%";
const nomeCurto = n => String(n).split("-")[0];
const hora = ts => (ts || "").split(" ")[1]?.slice(0, 5) || "";
const minutos = s => s >= 60 ? `${Math.floor(s / 60)} min ${Math.round(s % 60)} s` : `${Math.round(s)} s`;
let estado = null;
let aba = "dano";

const ESCOLAS = [
  {bit: 1,  nome: "físico",   cor: "#a9814f", glifo: "espada"},
  {bit: 2,  nome: "sagrado",  cor: "#d9a516", glifo: "sagrado"},
  {bit: 4,  nome: "fogo",     cor: "#e2531f", glifo: "fogo"},
  {bit: 8,  nome: "natureza", cor: "#2e9e55", glifo: "raio"},
  {bit: 16, nome: "gelo",     cor: "#3e9fd8", glifo: "gelo"},
  {bit: 32, nome: "sombra",   cor: "#7a4bb0", glifo: "sombra"},
  {bit: 64, nome: "arcano",   cor: "#c4549f", glifo: "arcano"}];
const escolaDe = n => ESCOLAS.find(e => n & e.bit) || ESCOLAS[0];
function glifoDe(h) {
  const n = h.nome.toLowerCase();
  if (n.includes("windfury")) return "vento";
  if (n.includes("totem")) return "totem";
  if (n.includes("shield")) return "escudo";
  if (h.tipo === "heal" || h.tipo === "hot" || h.tipo === "mana") return "gota";
  if (h.tipo === "dot" && escolaDe(h.escola).bit === 1) return "gota";
  return escolaDe(h.escola).glifo;
}
// Dano branco (ataque corpo a corpo): cor branca e ícone de duas armas do Wowhead
const BRANCO = "light-dark(#aeb6c0, #f2f4f7)";
const ICONE_BRANCO = "https://wow.zamimg.com/images/wow/icons/medium/ability_dualwield.jpg";
const corDe = h => h.tipo === "melee" ? BRANCO : escolaDe(h.escola).cor;
const imgBranco = `<img alt="" src="${ICONE_BRANCO}" onerror="this.parentNode.classList.remove('img')">`;
const comWowhead = h => h.spellId && h.spellId !== 6603;
const attrCor = h => comWowhead(h) ? ` data-cor="${+h.spellId}"` : "";
const icone = h => h.tipo === "melee"
  ? `<span class="ico img branco" style="--c:${corDe(h)}"><svg viewBox="0 0 24 24"><use href="#g-espada"/></svg>${imgBranco}</span>`
  : `<span class="ico" style="--c:${corDe(h)}"><svg viewBox="0 0 24 24"><use href="#g-${glifoDe(h)}"/></svg><img alt=""></span>`;
const iconeChip = h => h.tipo === "melee"
  ? `<i class="img branco"><svg viewBox="0 0 24 24"><use href="#g-espada"/></svg>${imgBranco}</i>`
  : `<i><svg viewBox="0 0 24 24"><use href="#g-${glifoDe(h)}"/></svg><img alt=""></i>`;
const celulaNome = h => `<td><div class="hab"${comWowhead(h) ? ` data-spell="${+h.spellId}"` : ""}>${icone(h)}<div>${h.spellId
  ? `<a class="wh" target="_blank" rel="noopener" href="https://www.wowhead.com/forever/spell=${+h.spellId}">${esc(h.nome)}</a>`
  : esc(h.nome)}</div></div></td>`;

const totalDano = j => Object.values(j.habs).reduce((s, h) => s + h.dano, 0);
const totalCura = j => Object.values(j.curas).reduce((s, h) => s + h.efetiva, 0);
const curaBruta = j => Object.values(j.curas).reduce((s, h) => s + h.total, 0);

async function lerArquivo(file) {
  $("#estado").textContent = "Lendo " + file.name + "…";
  const est = novoEstado();
  let buf = "", lidos = 0;
  const processa = texto => {
    buf += texto;
    let i, ini = 0;
    while ((i = buf.indexOf("\n", ini)) >= 0) { feed(est, buf.slice(ini, i)); ini = i + 1; }
    buf = buf.slice(ini);
  };
  try {
    if (file.stream && window.TextDecoderStream) {
      const leitor = file.stream().pipeThrough(new TextDecoderStream()).getReader();
      for (;;) {
        const {value, done} = await leitor.read();
        if (done) break;
        lidos += value.length;
        processa(value);
        $("#estado").textContent = "Lendo… " + Math.min(99, Math.round(100 * lidos / file.size)) + "%";
      }
    } else {
      processa(await file.text());
    }
    if (buf) feed(est, buf);
  } catch (e) {
    $("#estado").textContent = "Não consegui ler esse arquivo: " + e.message;
    return;
  }
  const jogadores = Object.values(est.jogadores).filter(j => Object.keys(j.habs).length || Object.keys(j.curas).length);
  if (!jogadores.length) {
    $("#estado").textContent = "Nenhum dano ou cura de jogador encontrado. É mesmo um WoWCombatLog do Forever, gravado com você jogando?";
    return;
  }
  estado = est;
  $("#estado").textContent = file.name + " · " + num(est.linhas) + " eventos de combate";
  montarSeletor(jogadores);
}

function montarSeletor(jogadores) {
  jogadores.sort((a, b) => (totalDano(b) + totalCura(b)) - (totalDano(a) + totalCura(a)));
  let salvo = null;
  try { salvo = localStorage.getItem("relatorio-jogador"); } catch (e) {}
  const sel = $("#jogador");
  sel.innerHTML = jogadores.map(j => `<option value="${esc(j.guid)}">${esc(nomeCurto(j.nome))}</option>`).join("");
  const preferido = jogadores.find(j => nomeCurto(j.nome) === salvo);
  if (preferido) sel.value = preferido.guid;
  $("#resultado").hidden = false;
  // Aba inicial: a do link (#dano/#cura), senão a última usada, senão a que combina com o personagem
  let abaSalva = null;
  try { abaSalva = localStorage.getItem("relatorio-aba"); } catch (e) {}
  const j = estado.jogadores[sel.value];
  const pelaFuncao = j && totalCura(j) > totalDano(j) ? "cura" : "dano";
  aba = ["#dano", "#cura"].includes(location.hash) ? location.hash.slice(1) : (abaSalva || pelaFuncao);
  mostrar();
}

function linhaHab(h, total, maior) {
  const critPct = pct(h.crit, h.acertos);
  const largura = critPct === null ? 0 : Math.min(100, critPct);
  const falha = k => { const v = pct(h[k], h.tent); return `<td class="${v ? "f" : ""}">${fpct(h.tent ? v : null)}</td>`; };
  const w = maior ? Math.max(1, 100 * h.dano / maior) : 0;
  return `<tr class="lin"${attrCor(h)} style="--c:${corDe(h)};--w:${w.toFixed(1)}%">
    ${celulaNome(h)}
    <td>${num(h.tent)}</td>
    <td><span class="barra">${fpct(critPct)}<i style="width:${largura * 0.4}px"></i></span></td>
    ${falha("miss")}${falha("dodge")}${falha("parry")}${falha("block")}
    <td class="${h.resist + h.immune ? "f" : ""}">${fpct(h.tent ? pct(h.resist + h.immune, h.tent) : null)}</td>
    <td>${h.tipo === "melee" ? fpct(pct(h.glance, h.acertos)) : "—"}</td>
    <td>${h.nN ? num(h.danoN / h.nN) : "—"}</td>
    <td>${h.nC ? num(h.danoC / h.nC) : "—"}</td>
    <td>${num(h.dano)}</td>
    <td>${fpct(pct(h.dano, total))}</td>
  </tr>`;
}

function linhaCura(h, total, maior) {
  const critPct = pct(h.crit, h.n);
  const largura = critPct === null ? 0 : Math.min(100, critPct);
  const over = pct(h.overheal, h.total);
  const w = maior ? Math.max(1, 100 * h.efetiva / maior) : 0;
  return `<tr class="lin"${attrCor(h)} style="--c:${corDe(h)};--w:${w.toFixed(1)}%">
    ${celulaNome(h)}
    <td>${num(h.n)}</td>
    <td><span class="barra">${fpct(critPct)}<i style="width:${largura * 0.4}px"></i></span></td>
    <td>${h.nN ? num(h.somaN / h.nN) : "—"}</td>
    <td>${h.nC ? num(h.somaC / h.nC) : "—"}</td>
    <td>${num(h.total)}</td>
    <td class="${over !== null && over >= 30 ? "f" : ""}">${fpct(over)}</td>
    <td>${num(h.efetiva)}</td>
    <td>${fpct(pct(h.efetiva, total))}</td>
  </tr>`;
}

function linhaAlvo(a, total, maior, euGuid) {
  const w = maior ? Math.max(1, 100 * a.efetiva / maior) : 0;
  const over = pct(a.overheal, a.total);
  return `<tr class="lin" style="--c:var(--ouro);--w:${w.toFixed(1)}%">
    <td>${esc(nomeCurto(a.nome))}${a.guid === euGuid ? ' <span class="voce">(você)</span>' : ""}</td>
    <td>${num(a.n)}</td>
    <td>${num(a.efetiva)}</td>
    <td class="${over !== null && over >= 30 ? "f" : ""}">${fpct(over)}</td>
    <td>${fpct(pct(a.efetiva, total))}</td>
  </tr>`;
}

function linhaMana(m, total, maior, euGuid) {
  const w = maior ? Math.max(1, 100 * m.total / maior) : 0;
  const eu = m.deGuid === euGuid;
  return `<tr class="lin"${attrCor(m)} style="--c:${corDe(m)};--w:${w.toFixed(1)}%">
    ${celulaNome(m)}
    <td>${eu ? '<span class="voce">você</span>' : esc(nomeCurto(m.de))}</td>
    <td>${num(m.n)}</td>
    <td>${num(m.total)}</td>
    <td class="${m.perdida && pct(m.perdida, m.total + m.perdida) >= 30 ? "f" : ""}">${m.perdida ? num(m.perdida) : "—"}</td>
    <td>${fpct(pct(m.total, total))}</td>
  </tr>`;
}

// Ícones e tooltips reais do Wowhead. Funciona com a página aberta no seu PC (com internet);
// na versão publicada no Claude o navegador bloqueia e ficam os ícones de escola.
const WH_CACHE = "wh-cache-forever-v1";
let whCache = {};
try { whCache = JSON.parse(localStorage.getItem(WH_CACHE) || "{}"); } catch (e) {}
const whPendente = {};

// Recria o HTML do tooltip do Wowhead só com tags e classes permitidas (nada de scripts, links ou atributos)
const TAGS_OK = new Set(["TABLE", "TBODY", "TR", "TD", "TH", "B", "DIV", "SPAN", "BR", "SMALL"]);
const CLASSES_OK = new Set(["q", "q0", "q1", "q2", "q3", "q4", "q5", "whtt-name", "wowhead-tooltip-requirements"]);
function copiaSegura(origem, destino) {
  for (const n of origem.childNodes) {
    if (n.nodeType === 3) { destino.appendChild(document.createTextNode(n.textContent)); continue; }
    if (n.nodeType !== 1) continue;
    const tag = n.tagName === "A" ? "SPAN" : n.tagName;
    if (!TAGS_OK.has(tag)) { copiaSegura(n, destino); continue; }
    const el = document.createElement(tag);
    for (const c of n.classList) if (CLASSES_OK.has(c)) el.classList.add(c);
    copiaSegura(n, el);
    destino.appendChild(el);
  }
}

function dadosWowhead(id) {
  if (whCache[id]) return Promise.resolve(whCache[id]);
  if (!whPendente[id]) {
    whPendente[id] = fetch(`https://nether.wowhead.com/tooltip/spell/${id}?dataEnv=16&locale=0`)
      .then(r => r.ok ? r.json() : null)
      .then(j => {
        if (!j || !j.icon || !/^[a-z0-9_]+$/i.test(j.icon)) return null;
        const d = {icon: j.icon, nome: String(j.name || ""), html: String(j.tooltip || "")};
        whCache[id] = d;
        try { localStorage.setItem(WH_CACHE, JSON.stringify(whCache)); } catch (e) {}
        return d;
      })
      .catch(() => null);
  }
  return whPendente[id];
}

// Cor que mais se destaca no ícone: média ponderada pelos pixels mais vivos, sem a moldura
function realce(r, g, b) {
  r /= 255; g /= 255; b /= 255;
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, d = mx - mn;
  let hue = 0, s = 0;
  if (d) {
    s = d / (1 - Math.abs(2 * l - 1));
    hue = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
    hue = (hue * 60 + 360) % 360;
  }
  if (s < 0.12) return `hsl(${Math.round(hue)} 8% 62%)`;
  return `hsl(${Math.round(hue)} ${Math.round(Math.max(s, 0.5) * 100)}% ${Math.round(Math.min(Math.max(l, 0.46), 0.6) * 100)}%)`;
}

function corDoIcone(url) {
  return new Promise(res => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      try {
        const S = 24, c = document.createElement("canvas");
        c.width = c.height = S;
        const x = c.getContext("2d");
        x.drawImage(img, 0, 0, S, S);
        const px = x.getImageData(3, 3, S - 6, S - 6).data;
        let r = 0, g = 0, b = 0, w = 0;
        for (let i = 0; i < px.length; i += 4) {
          const mx = Math.max(px[i], px[i + 1], px[i + 2]), mn = Math.min(px[i], px[i + 1], px[i + 2]);
          const p = (mx ? (mx - mn) / mx : 0) ** 2 * (mx / 255) + 0.001;
          r += px[i] * p; g += px[i + 1] * p; b += px[i + 2] * p; w += p;
        }
        res(realce(r / w, g / w, b / w));
      } catch (e) { res(null); }
    };
    img.onerror = () => res(null);
    img.src = url;
  });
}

function salvarCache() {
  try { localStorage.setItem(WH_CACHE, JSON.stringify(whCache)); } catch (e) {}
}

function iconesWowhead() {
  const ids = new Set([...document.querySelectorAll("[data-spell],[data-cor]")].map(e => e.dataset.spell || e.dataset.cor));
  for (const id of ids) {
    dadosWowhead(id).then(async d => {
      if (!d) return;
      const url = `https://wow.zamimg.com/images/wow/icons/medium/${d.icon}.jpg`;
      for (const hab of document.querySelectorAll(`.hab[data-spell="${id}"]`)) {
        const ico = hab.querySelector(".ico"), img = ico && ico.querySelector("img");
        if (img) { img.onload = () => ico.classList.add("img"); img.src = url; }
      }
      for (const chip of document.querySelectorAll(`.chips [data-cor="${id}"] i`)) {
        const img = chip.querySelector("img");
        if (img) { img.onload = () => chip.classList.add("img"); img.src = url; }
      }
      if (!d.cor) { d.cor = await corDoIcone(url); if (d.cor) salvarCache(); }
      if (d.cor) for (const el of document.querySelectorAll(`[data-cor="${id}"]`)) el.style.setProperty("--c", d.cor);
    });
  }
}

const tip = document.createElement("div");
tip.id = "tip";
document.body.appendChild(tip);
function posicionarTip(e) {
  const x = Math.max(56, Math.min(e.clientX + 60, innerWidth - tip.offsetWidth - 8));
  const y = Math.min(e.clientY + 16, innerHeight - tip.offsetHeight - 8);
  tip.style.left = Math.max(8, x) + "px";
  tip.style.top = Math.max(8, y) + "px";
}
document.addEventListener("mouseover", e => {
  const hab = e.target.closest && e.target.closest(".hab[data-spell]");
  if (!hab) return;
  const d = whCache[hab.dataset.spell];
  if (!d) return;
  tip.replaceChildren();
  const ico = document.createElement("div");
  ico.className = "tip-ico";
  ico.style.backgroundImage = `url(https://wow.zamimg.com/images/wow/icons/large/${d.icon}.jpg)`;
  tip.appendChild(ico);
  if (d.html) copiaSegura(new DOMParser().parseFromString(d.html, "text/html").body, tip);
  else { const b = document.createElement("b"); b.className = "whtt-name"; b.textContent = d.nome; tip.appendChild(b); }
  tip.style.display = "block";
  posicionarTip(e);
});
document.addEventListener("mousemove", e => { if (tip.style.display === "block") posicionarTip(e); });
document.addEventListener("mouseout", e => {
  const hab = e.target.closest && e.target.closest(".hab[data-spell]");
  if (hab && !hab.contains(e.relatedTarget)) tip.style.display = "none";
});

const golpes = n => `${num(n)} ${n === 1 ? "golpe" : "golpes"}`;
function fig(rotulo, valor, detalhe) { return `<div class="fig1"><dt>${rotulo}</dt><dd>${valor}</dd>${detalhe ? `<small>${detalhe}</small>` : ""}</div>`; }

function composicao(alvoComp, alvoChips, itens, valorDe, total) {
  const fatias = itens.filter(h => valorDe(h) > 0);
  $(alvoComp).innerHTML = fatias.map(h => `<span${attrCor(h)} title="${esc(h.nome)}: ${fpct(pct(valorDe(h), total))}" style="--c:${corDe(h)};width:${pct(valorDe(h), total)}%"></span>`).join("");
  $(alvoChips).innerHTML = fatias.slice(0, 10).map(h => `<span${attrCor(h)} style="--c:${corDe(h)}">${iconeChip(h)}${esc(h.nome)} ${fpct(pct(valorDe(h), total))}</span>`).join("");
}

function mostrarDano(j) {
  const habs = Object.values(j.habs).sort((a, b) => b.dano - a.dano);
  const total = totalDano(j);
  if (!habs.length) {
    $("#figs").innerHTML = `<div class="fig1"><dd class="vazio">Nenhum dano deste personagem no log.</dd></div>`;
    $("#comp").innerHTML = $("#chips").innerHTML = "";
    $("#tabela").innerHTML = "";
  } else {
    const diretos = habs.filter(h => h.tipo !== "dot");
    const soma = k => diretos.reduce((s, h) => s + h[k], 0);
    const melee = j.habs.melee;
    const falhasMelee = melee ? melee.miss + melee.dodge + melee.parry : 0;
    $("#figs").innerHTML =
      fig("Dano total", num(total), `${esc(nomeCurto(j.nome))} · ${hora(j.inicio)} → ${hora(j.fim)}`) +
      fig("Dano por segundo", j.ativo ? num(total / j.ativo) : "—", `em ${minutos(j.ativo)} de combate`) +
      fig("Crítico geral", fpct(pct(soma("crit"), soma("acertos"))), `${num(soma("acertos"))} acertos diretos`) +
      (melee ? fig("Crítico da arma", fpct(pct(melee.crit, melee.acertos)), `${num(melee.acertos)} golpes brancos`) : "") +
      (melee ? fig("Brancos que falharam", fpct(pct(falhasMelee, melee.tent)), "erraram, esquivados ou aparados") : "");
    composicao("#comp", "#chips", habs, h => h.dano, total);
    $("#tabela").innerHTML = `<thead><tr><th>Habilidade</th><th>Tent.</th><th>Crítico</th><th>Errou</th><th>Esquiva</th><th>Aparo</th><th>Bloqueio</th><th>Resistiu</th><th>Glancing</th><th>Média</th><th>Média crít.</th><th>Dano</th><th>% do total</th></tr></thead><tbody>` +
      habs.map(h => linhaHab(h, total, habs[0].dano)).join("") + "</tbody>";
  }
  const c = j.contra;
  $("#defesa").innerHTML = c.tent ?
    fig("Golpes recebidos", num(c.tent), "corpo a corpo") +
    fig("Inimigo errou", fpct(pct(c.miss, c.tent)), golpes(c.miss)) +
    fig("Esquiva", fpct(pct(c.dodge, c.tent)), golpes(c.dodge)) +
    fig("Aparo", fpct(pct(c.parry, c.tent)), golpes(c.parry)) +
    fig("Bloqueio", fpct(pct(c.block + c.bloqParcial, c.tent)), "total ou parcial") +
    fig("Crítico sofrido", fpct(pct(c.crit, c.acertos)), golpes(c.crit)) :
    `<div class="fig1"><dd class="vazio">Nenhum golpe corpo a corpo recebido neste log.</dd></div>`;
}

function mostrarCura(j) {
  const curas = Object.values(j.curas).sort((a, b) => b.efetiva - a.efetiva);
  const total = totalCura(j), bruta = curaBruta(j);
  const vazio = !curas.length;
  $("#cura-vazia").hidden = !vazio;
  for (const s of ["#figsCura", "#origem-cura", "#curas", "#alvos"]) $(s).hidden = vazio;
  const fontes = Object.values(j.fontesMana).sort((a, b) => b.total - a.total);
  $("#sec-mana").hidden = !fontes.length;
  $("#tabelaMana").innerHTML = `<thead><tr><th>Fonte</th><th>Quem deu</th><th>Vezes</th><th>Mana recuperada</th><th>Desperdiçada</th><th>% do total</th></tr></thead><tbody>` +
    fontes.map(m => linhaMana(m, j.mana, fontes[0] ? fontes[0].total : 0, j.guid)).join("") + "</tbody>";
  if (vazio) return;
  const nCuras = curas.reduce((s, h) => s + h.n, 0), nCrit = curas.reduce((s, h) => s + h.crit, 0);
  const overTotal = curas.reduce((s, h) => s + h.overheal, 0);
  $("#figsCura").innerHTML =
    fig("Cura efetiva", num(total), `de ${num(bruta)} curados no total`) +
    fig("Cura por segundo", j.ativo ? num(total / j.ativo) : "—", `em ${minutos(j.ativo)} de combate`) +
    fig("Overheal", fpct(pct(overTotal, bruta)), `${num(overTotal)} de cura desperdiçada`) +
    fig("Crítico de cura", fpct(pct(nCrit, nCuras)), `${num(nCuras)} curas`) +
    fig("Mana recuperada", num(j.mana), j.manaPerdida ? `${num(j.manaPerdida)} desperdiçada (mana cheia)` : "por totens, talentos e efeitos");
  composicao("#compCura", "#chipsCura", curas, h => h.efetiva, total);
  $("#tabelaCura").innerHTML = `<thead><tr><th>Habilidade</th><th>Curas</th><th>Crítico</th><th>Média</th><th>Média crít.</th><th>Cura total</th><th>Overheal</th><th>Cura efetiva</th><th>% do total</th></tr></thead><tbody>` +
    curas.map(h => linhaCura(h, total, curas[0].efetiva)).join("") + "</tbody>";
  const alvos = Object.values(j.alvos).sort((a, b) => b.efetiva - a.efetiva);
  $("#tabelaAlvos").innerHTML = `<thead><tr><th>Alvo</th><th>Curas</th><th>Cura efetiva</th><th>Overheal</th><th>% do total</th></tr></thead><tbody>` +
    alvos.map(a => linhaAlvo(a, total, alvos[0] ? alvos[0].efetiva : 0, j.guid)).join("") + "</tbody>";
}

function mostrarAba() {
  for (const nome of ["dano", "cura"]) {
    const ativa = nome === aba;
    $(`#aba-${nome}`).setAttribute("aria-selected", ativa);
    $(`#aba-${nome}`).tabIndex = ativa ? 0 : -1;
    $(`#painel-${nome}`).hidden = !ativa;
  }
  try { localStorage.setItem("relatorio-aba", aba); } catch (e) {}
}

function mostrar() {
  if (!estado) return;
  const j = estado.jogadores[$("#jogador").value];
  if (!j) return;
  try { localStorage.setItem("relatorio-jogador", nomeCurto(j.nome)); } catch (e) {}
  $("#periodo").textContent = `${hora(j.inicio)} → ${hora(j.fim)}`;
  mostrarDano(j);
  mostrarCura(j);
  mostrarAba();
  iconesWowhead();
}

function trocarAba(nova, rolar) {
  if (nova !== "dano" && nova !== "cura") return;
  aba = nova;
  if (estado) mostrarAba();
  if (rolar && estado) $("#resultado").scrollIntoView({behavior: "smooth", block: "start"});
}

function copiarResumo() {
  if (!estado) return;
  const j = estado.jogadores[$("#jogador").value];
  const linhas = [`WoW Meter — ${nomeCurto(j.nome)} (${hora(j.inicio)} → ${hora(j.fim)})`];
  if (aba === "cura") {
    linhas.push(`Cura efetiva ${num(totalCura(j))} · overheal ${fpct(pct(curaBruta(j) - totalCura(j), curaBruta(j)))}`);
    for (const h of Object.values(j.curas).sort((a, b) => b.efetiva - a.efetiva)) {
      linhas.push(`${h.nome}: ${h.n} curas, crit ${fpct(pct(h.crit, h.n))}, overheal ${fpct(pct(h.overheal, h.total))}, efetiva ${num(h.efetiva)}`);
    }
    const fontes = Object.values(j.fontesMana).sort((a, b) => b.total - a.total);
    if (fontes.length) linhas.push(`Mana recuperada ${num(j.mana)}: ` + fontes.map(m => `${m.nome} ${num(m.total)}`).join(", "));
  } else {
    for (const h of Object.values(j.habs).sort((a, b) => b.dano - a.dano)) {
      linhas.push(`${h.nome}: ${h.tent} tent., crit ${fpct(pct(h.crit, h.acertos))}, errou ${fpct(pct(h.miss, h.tent))}, esquiva ${fpct(pct(h.dodge, h.tent))}, aparo ${fpct(pct(h.parry, h.tent))}, dano ${num(h.dano)}`);
    }
  }
  navigator.clipboard.writeText(linhas.join("\n")).then(
    () => { $("#copiar").textContent = "Copiado!"; setTimeout(() => $("#copiar").textContent = "Copiar resumo", 1800); },
    () => { $("#copiar").textContent = "Seu navegador bloqueou a cópia"; });
}

const zona = $("#zona"), input = $("#arquivo");
zona.addEventListener("click", () => input.click());
zona.addEventListener("keydown", e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); input.click(); } });
input.addEventListener("change", () => { if (input.files[0]) lerArquivo(input.files[0]); });
["dragenter", "dragover"].forEach(t => document.addEventListener(t, e => { e.preventDefault(); zona.classList.add("sobre"); }));
["dragleave", "drop"].forEach(t => document.addEventListener(t, e => { e.preventDefault(); zona.classList.remove("sobre"); }));
document.addEventListener("drop", e => { const f = e.dataTransfer.files[0]; if (f) lerArquivo(f); });
$("#jogador").addEventListener("change", mostrar);
$("#copiar").addEventListener("click", copiarResumo);
$("#aba-dano").addEventListener("click", () => trocarAba("dano"));
$("#aba-cura").addEventListener("click", () => trocarAba("cura"));
$(".abas").addEventListener("keydown", e => {
  if (e.key === "ArrowRight" || e.key === "ArrowLeft") { trocarAba(aba === "dano" ? "cura" : "dano"); $(`#aba-${aba}`).focus(); }
});
window.addEventListener("hashchange", () => { if (["#dano", "#cura"].includes(location.hash)) trocarAba(location.hash.slice(1), true); });
}

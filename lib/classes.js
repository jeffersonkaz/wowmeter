// A classe de cada jogador, descoberta pelas magias que ele mesmo lança (o código de spec do Forever é próprio).
// Só magias exclusivas da classe e lançadas pelo próprio jogador: nada de procs de totem, auras de dano ou buffs.

const MAGIAS = {
  guerreiro: ["Heroic Strike", "Battle Shout", "Bloodthirst", "Mortal Strike", "Shield Slam", "Sunder Armor", "Revenge",
    "Cleave", "Whirlwind", "Execute", "Rend", "Hamstring", "Overpower", "Shield Block", "Bloodrage", "Commanding Shout",
    "Thunder Clap", "Slam", "Devastate", "Demoralizing Shout", "Shield Bash", "Pummel", "Berserker Rage", "Charge", "Intercept"],
  paladino: ["Judgement", "Seal of Righteousness", "Seal of Command", "Seal of Light", "Seal of Wisdom", "Seal of the Crusader",
    "Seal of Vengeance", "Seal of Corruption", "Holy Light", "Flash of Light", "Consecration", "Crusader Strike", "Holy Shock",
    "Exorcism", "Hammer of Wrath", "Holy Shield", "Divine Storm", "Lay on Hands", "Avenging Wrath", "Hammer of the Righteous",
    "Hammer of Justice", "Righteous Fury", "Divine Shield", "Cleanse", "Purify", "Avenger's Shield", "Holy Wrath"],
  cacador: ["Auto Shot", "Steady Shot", "Serpent Sting", "Multi-Shot", "Aimed Shot", "Arcane Shot", "Kill Command",
    "Hunter's Mark", "Raptor Strike", "Explosive Shot", "Chimera Shot", "Mongoose Bite", "Wing Clip", "Volley", "Viper Sting",
    "Scorpid Sting", "Concussive Shot", "Rapid Fire", "Feign Death", "Kill Shot", "Mend Pet"],
  ladino: ["Sinister Strike", "Eviscerate", "Backstab", "Slice and Dice", "Mutilate", "Envenom", "Rupture", "Kick", "Ambush",
    "Garrote", "Instant Poison", "Deadly Poison", "Wound Poison", "Hemorrhage", "Fan of Knives", "Killing Spree",
    "Blade Flurry", "Adrenaline Rush", "Expose Armor", "Gouge", "Kidney Shot", "Cheap Shot", "Vanish", "Evasion", "Sprint"],
  sacerdote: ["Power Word: Shield", "Renew", "Flash Heal", "Greater Heal", "Prayer of Healing", "Mind Blast", "Shadow Word: Pain",
    "Smite", "Holy Fire", "Mind Flay", "Penance", "Circle of Healing", "Prayer of Mending", "Power Word: Fortitude",
    "Prayer of Fortitude", "Inner Fire", "Vampiric Touch", "Binding Heal", "Heal", "Lesser Heal", "Prayer of Spirit",
    "Divine Spirit", "Shadow Word: Death", "Devouring Plague", "Psychic Scream", "Fade", "Dispel Magic", "Abolish Disease"],
  xama: ["Lightning Bolt", "Chain Lightning", "Earth Shock", "Flame Shock", "Frost Shock", "Stormstrike", "Lava Lash",
    "Healing Wave", "Lesser Healing Wave", "Chain Heal", "Riptide", "Windfury Weapon", "Lightning Shield", "Water Shield",
    "Searing Totem", "Magma Totem", "Fire Nova", "Lava Burst", "Earth Shield", "Flametongue Weapon", "Rockbiter Weapon",
    "Strength of Earth Totem", "Grace of Air Totem", "Windfury Totem", "Mana Spring Totem", "Healing Stream Totem",
    "Tremor Totem", "Grounding Totem", "Fire Nova Totem", "Purge", "Shamanistic Rage", "Ghost Wolf", "Elemental Mastery"],
  mago: ["Fireball", "Frostbolt", "Arcane Missiles", "Arcane Blast", "Arcane Explosion", "Pyroblast", "Scorch", "Fire Blast",
    "Frost Nova", "Blizzard", "Flamestrike", "Ice Lance", "Living Bomb", "Arcane Intellect", "Arcane Brilliance",
    "Evocation", "Cone of Cold", "Counterspell", "Ice Block", "Blink", "Mana Shield", "Ice Barrier", "Dragon's Breath",
    "Blast Wave", "Arcane Barrage", "Frostfire Bolt", "Polymorph", "Conjure Water", "Conjure Food"],
  bruxo: ["Shadow Bolt", "Corruption", "Curse of Agony", "Curse of the Elements", "Curse of Doom", "Immolate", "Incinerate",
    "Life Tap", "Drain Life", "Drain Soul", "Unstable Affliction", "Haunt", "Searing Pain", "Soul Fire", "Chaos Bolt",
    "Conflagrate", "Hellfire", "Rain of Fire", "Seed of Corruption", "Siphon Life", "Curse of Tongues", "Curse of Weakness",
    "Curse of Recklessness", "Fear", "Howl of Terror", "Death Coil", "Shadowburn", "Demon Armor", "Fel Armor", "Shadow Ward"],
  druida: ["Moonfire", "Wrath", "Starfire", "Rejuvenation", "Regrowth", "Lifebloom", "Healing Touch", "Swiftmend",
    "Wild Growth", "Insect Swarm", "Mangle (Cat)", "Mangle (Bear)", "Mangle", "Shred", "Rip", "Ferocious Bite", "Maul",
    "Swipe", "Swipe (Bear)", "Lacerate", "Mark of the Wild", "Gift of the Wild", "Rake", "Starfall", "Tranquility",
    "Cat Form", "Bear Form", "Dire Bear Form", "Moonkin Form", "Tree of Life", "Innervate", "Faerie Fire", "Faerie Fire (Feral)",
    "Entangling Roots", "Hurricane", "Barkskin", "Remove Curse", "Abolish Poison"],
  cavaleiro: ["Death Strike", "Icy Touch", "Plague Strike", "Obliterate", "Heart Strike", "Blood Strike", "Scourge Strike",
    "Frost Strike", "Howling Blast", "Death and Decay", "Rune Strike", "Death Grip", "Blood Boil", "Pestilence"],
};

const PREFIXOS = [["Blessing of ", "paladino"], ["Greater Blessing of ", "paladino"], ["Judgement of ", "paladino"],
  ["Seal of ", "paladino"], ["Aspect of the ", "cacador"], ["Conjure ", "mago"], ["Summon ", null]];

const POR_MAGIA = new Map();
for (const [classe, lista] of Object.entries(MAGIAS)) for (const m of lista) POR_MAGIA.set(m, classe);

export function classeDaMagia(nome) {
  if (!nome) return null;
  const c = POR_MAGIA.get(nome);
  if (c) return c;
  for (const [p, cl] of PREFIXOS) if (nome.startsWith(p)) return cl;
  return null;
}

export const NOMES_CLASSES = { guerreiro: "Guerreiro", paladino: "Paladino", cacador: "Caçador", ladino: "Ladino",
  sacerdote: "Sacerdote", xama: "Xamã", mago: "Mago", bruxo: "Bruxo", druida: "Druida", cavaleiro: "Cavaleiro da Morte" };

// Cores de classe do jogo (o xamã um pouco mais claro, para aparecer no fundo escuro)
export const CORES_CLASSES = { guerreiro: "#C69B6D", paladino: "#F48CBA", cacador: "#AAD372", ladino: "#FFF468",
  sacerdote: "#F2F2F2", xama: "#2F8DFF", mago: "#3FC7EB", bruxo: "#8788EE", druida: "#FF7C0A", cavaleiro: "#C41E3A" };

// Ícone de cada classe (os do jogo, pelo Wowhead)
const EM_INGLES = { guerreiro: "warrior", paladino: "paladin", cacador: "hunter", ladino: "rogue", sacerdote: "priest",
  xama: "shaman", mago: "mage", bruxo: "warlock", druida: "druid", cavaleiro: "deathknight" };
export function iconeClasse(classe) {
  return EM_INGLES[classe] ? `https://wow.zamimg.com/images/wow/icons/medium/classicon_${EM_INGLES[classe]}.jpg` : null;
}

// ---------- spec (no Forever cada classe tem um código de spec só; a spec de verdade é a árvore de talentos)
// Descoberta pelas magias de talento que o jogador usa: "fortes" (exclusivas da árvore, peso 3) e "fracas"
// (típicas, peso 1). Quem cura mais do que bate fica entre as specs de cura da classe.
// Ícones: os das abas de talento do jogo.
export const SPECS = {
  guerreiro: [
    { id: "armas", nome: "Armas", icone: "ability_rogue_eviscerate", fortes: ["Mortal Strike", "Sweeping Strikes", "Bladestorm"], fracas: ["Battle Stance", "Overpower"] },
    { id: "furia", nome: "Fúria", icone: "ability_warrior_innerrage", fortes: ["Bloodthirst", "Rampage", "Death Wish", "Titan's Grip"], fracas: ["Berserker Stance", "Whirlwind"] },
    { id: "protecao", nome: "Proteção", icone: "ability_warrior_defensivestance", fortes: ["Shield Slam", "Devastate", "Concussion Blow", "Last Stand", "Vigilance", "Shockwave"], fracas: ["Defensive Stance", "Revenge", "Shield Block", "Taunt"] },
  ],
  paladino: [
    { id: "sagrado", nome: "Sagrado", icone: "spell_holy_holybolt", cura: true, fortes: ["Holy Shock", "Divine Favor", "Divine Illumination", "Beacon of Light"], fracas: ["Holy Light", "Flash of Light"] },
    { id: "protecao", nome: "Proteção", icone: "spell_holy_devotionaura", fortes: ["Holy Shield", "Avenger's Shield", "Hammer of the Righteous", "Blessing of Sanctuary"], fracas: ["Righteous Fury", "Righteous Defense"] },
    { id: "retribuicao", nome: "Retribuição", icone: "spell_holy_auraoflight", fortes: ["Crusader Strike", "Seal of Command", "Repentance", "Divine Storm", "Sanctity Aura"], fracas: ["Exorcism", "Hammer of Wrath"] },
  ],
  cacador: [
    { id: "feras", nome: "Domínio das Feras", icone: "ability_hunter_beasttaming", fortes: ["Bestial Wrath", "Intimidation", "The Beast Within"], fracas: ["Kill Command", "Mend Pet"] },
    { id: "precisao", nome: "Precisão", icone: "ability_marksmanship", fortes: ["Aimed Shot", "Trueshot Aura", "Scatter Shot", "Silencing Shot", "Chimera Shot", "Readiness"], fracas: ["Steady Shot", "Arcane Shot"] },
    { id: "sobrevivencia", nome: "Sobrevivência", icone: "ability_hunter_swiftstrike", fortes: ["Wyvern Sting", "Counterattack", "Explosive Shot", "Deterrence"], fracas: ["Raptor Strike", "Mongoose Bite"] },
  ],
  ladino: [
    { id: "assassinato", nome: "Assassinato", icone: "ability_rogue_eviscerate", fortes: ["Mutilate", "Cold Blood", "Vendetta", "Hunger for Blood"], fracas: ["Envenom", "Rupture", "Garrote"] },
    { id: "combate", nome: "Combate", icone: "ability_backstab", fortes: ["Blade Flurry", "Adrenaline Rush", "Killing Spree", "Riposte"], fracas: ["Sinister Strike"] },
    { id: "subterfugio", nome: "Subterfúgio", icone: "ability_stealth", fortes: ["Hemorrhage", "Preparation", "Premeditation", "Shadowstep", "Ghostly Strike", "Shadow Dance"], fracas: ["Backstab", "Ambush"] },
  ],
  sacerdote: [
    { id: "disciplina", nome: "Disciplina", icone: "spell_holy_wordfortitude", cura: true, fortes: ["Power Infusion", "Pain Suppression", "Penance", "Inner Focus"], fracas: ["Power Word: Shield"] },
    { id: "sagrado", nome: "Sagrado", icone: "spell_holy_guardianspirit", cura: true, fortes: ["Circle of Healing", "Lightwell", "Guardian Spirit", "Spirit of Redemption"], fracas: ["Prayer of Healing", "Greater Heal", "Renew"] },
    { id: "sombra", nome: "Sombra", icone: "spell_shadow_shadowwordpain", fortes: ["Mind Flay", "Shadowform", "Vampiric Embrace", "Vampiric Touch", "Silence", "Dispersion"], fracas: ["Mind Blast", "Shadow Word: Pain", "Devouring Plague"] },
  ],
  xama: [
    { id: "elemental", nome: "Elemental", icone: "spell_nature_lightning", fortes: ["Elemental Mastery", "Totem of Wrath", "Thunderstorm", "Lightning Overload"], fracas: ["Lightning Bolt", "Chain Lightning", "Lava Burst"] },
    { id: "aperfeicoamento", nome: "Aperfeiçoamento", icone: "spell_nature_lightningshield", fortes: ["Stormstrike", "Shamanistic Rage", "Lava Lash", "Feral Spirit", "Maelstrom Weapon", "Maelstrom Ready!"], fracas: ["Windfury Attack", "Flametongue Attack"] },
    { id: "restauracao", nome: "Restauração", icone: "spell_nature_magicimmunity", cura: true, fortes: ["Earth Shield", "Mana Tide Totem", "Riptide"], fracas: ["Chain Heal", "Healing Wave", "Lesser Healing Wave"] },
  ],
  mago: [
    { id: "arcano", nome: "Arcano", icone: "spell_holy_magicalsentry", fortes: ["Arcane Power", "Presence of Mind", "Slow", "Arcane Barrage"], fracas: ["Arcane Missiles", "Arcane Blast"] },
    { id: "fogo", nome: "Fogo", icone: "spell_fire_firebolt02", fortes: ["Pyroblast", "Blast Wave", "Combustion", "Dragon's Breath", "Living Bomb"], fracas: ["Fireball", "Scorch", "Fire Blast"] },
    { id: "gelido", nome: "Gélido", icone: "spell_frost_frostbolt02", fortes: ["Ice Barrier", "Summon Water Elemental", "Cold Snap", "Icy Veins", "Deep Freeze"], fracas: ["Frostbolt", "Ice Lance"] },
  ],
  bruxo: [
    { id: "suplicio", nome: "Suplício", icone: "spell_shadow_deathcoil", fortes: ["Unstable Affliction", "Haunt", "Siphon Life", "Amplify Curse", "Curse of Exhaustion"], fracas: ["Corruption", "Curse of Agony", "Drain Life"] },
    { id: "demonologia", nome: "Demonologia", icone: "spell_shadow_metamorphosis", fortes: ["Soul Link", "Fel Domination", "Metamorphosis", "Summon Felguard"], fracas: ["Demonic Sacrifice"] },
    { id: "destruicao", nome: "Destruição", icone: "spell_shadow_rainoffire", fortes: ["Conflagrate", "Shadowburn", "Chaos Bolt", "Shadowfury"], fracas: ["Immolate", "Incinerate", "Soul Fire"] },
  ],
  druida: [
    { id: "equilibrio", nome: "Equilíbrio", icone: "spell_nature_starfall", fortes: ["Moonkin Form", "Insect Swarm", "Starfall", "Force of Nature", "Typhoon"], fracas: ["Starfire", "Wrath", "Moonfire"] },
    { id: "feral", nome: "Feral", icone: "ability_racial_bearform", fortes: ["Mangle (Cat)", "Mangle (Bear)", "Mangle", "Feral Charge", "Berserk", "Faerie Fire (Feral)"], fracas: ["Shred", "Rake", "Rip", "Ferocious Bite", "Maul", "Swipe", "Swipe (Bear)", "Lacerate", "Cat Form", "Bear Form", "Dire Bear Form", "Claw", "Tiger's Fury"] },
    { id: "restauracao", nome: "Restauração", icone: "spell_nature_healingtouch", cura: true, fortes: ["Swiftmend", "Tree of Life", "Wild Growth"], fracas: ["Rejuvenation", "Regrowth", "Healing Touch", "Lifebloom"] },
  ],
  cavaleiro: [
    { id: "sangue", nome: "Sangue", icone: "spell_deathknight_bloodpresence", fortes: ["Heart Strike", "Vampiric Blood", "Dancing Rune Weapon"], fracas: ["Blood Strike"] },
    { id: "gelo", nome: "Gelo", icone: "spell_deathknight_frostpresence", fortes: ["Howling Blast", "Frost Strike", "Hungering Cold"], fracas: ["Obliterate", "Icy Touch"] },
    { id: "profano", nome: "Profano", icone: "spell_deathknight_unholypresence", fortes: ["Scourge Strike", "Summon Gargoyle", "Bone Shield"], fracas: ["Death Coil", "Plague Strike"] },
  ],
};

const SPEC_POR_MAGIA = new Map(); // magia -> [[classe, specId, peso], ...]
for (const [classe, lista] of Object.entries(SPECS)) for (const sp of lista) {
  for (const [arr, peso] of [[sp.fortes, 3], [sp.fracas, 1]]) for (const m of arr) {
    if (!SPEC_POR_MAGIA.has(m)) SPEC_POR_MAGIA.set(m, []);
    SPEC_POR_MAGIA.get(m).push([classe, sp.id, peso]);
  }
}
export function votosDeSpec(magia) { return SPEC_POR_MAGIA.get(magia) || null; }

// Escolhe a spec: pontos por magia; quem cura mais que bate fica entre as specs de cura (e o contrário)
export function escolherSpec(classe, pontos, dano, cura) {
  const lista = SPECS[classe];
  if (!lista) return null;
  const curandeiro = cura > dano * 1.2 && lista.some(s => s.cura);
  const candidatas = lista.filter(s => !!s.cura === curandeiro);
  let melhor = null, mp = 0;
  for (const s of candidatas) { const p = (pontos && pontos[s.id]) || 0; if (p > mp) { mp = p; melhor = s; } }
  if (mp < 5) melhor = null; // pouca evidência: 1 magia exclusiva ou 5 típicas
  if (!melhor && curandeiro) melhor = candidatas.length === 1 ? candidatas[0] : null;
  return melhor;
}

export function iconeSpec(spec) {
  return spec ? `https://wow.zamimg.com/images/wow/icons/medium/${spec.icone}.jpg` : null;
}

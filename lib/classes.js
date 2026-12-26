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

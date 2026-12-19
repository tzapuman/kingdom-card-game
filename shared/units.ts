// Armies: unit types, tactic cards, items and hero progression. Pure data + helpers.

export type Faction = 'dawn' | 'choir' | 'wild';

export interface UnitLook {
  body: number;
  trim: number;
  helmet: 'none' | 'cap' | 'kettle' | 'great' | 'hood' | 'mitre' | 'horned' | 'skull';
  weapon: 'spear' | 'sword' | 'bow' | 'crossbow' | 'banner' | 'staff' | 'catapult' | 'dagger' | 'pitchfork' | 'axe' | 'mace' | 'none';
  shield?: number;          // shield colour, if carried
  mounted?: boolean;
  beast?: 'wolf' | 'bear';
  scale?: number;
  cloak?: number;
}

export interface UnitType {
  id: string;
  name: string;
  faction: Faction;
  tier: number;
  attack: number;
  defense: number;
  dmg: [number, number];
  hp: number;
  speed: number;
  shots?: number;
  flying?: boolean;
  noRetaliation?: boolean;  // enemies can't strike back at it
  doubleAttack?: boolean;
  cost: number;             // gold per soldier (0 = can't be recruited)
  text: string;
  look: UnitLook;
}

const T = (u: UnitType) => u;

export const UNITS: Record<string, UnitType> = Object.fromEntries([
  // ---- Order of the Dawn (recruitable) ----
  T({ id: 'militia', name: 'Militia', faction: 'dawn', tier: 1, attack: 3, defense: 3, dmg: [1, 3], hp: 8, speed: 4, cost: 25,
    text: 'Village levies with pitchforks and courage.', look: { body: 0x8a6a3c, trim: 0x5b4325, helmet: 'cap', weapon: 'pitchfork' } }),
  T({ id: 'spearman', name: 'Spearman', faction: 'dawn', tier: 2, attack: 5, defense: 7, dmg: [2, 4], hp: 14, speed: 4, cost: 60,
    text: 'A wall of shields and spear points.', look: { body: 0x3f5fa8, trim: 0xd8d8d8, helmet: 'kettle', weapon: 'spear', shield: 0x3f5fa8 } }),
  T({ id: 'archer', name: 'Longbowman', faction: 'dawn', tier: 2, attack: 6, defense: 3, dmg: [2, 3], hp: 10, speed: 4, shots: 12, cost: 70,
    text: 'Shoots from afar. Weak when enemies reach them.', look: { body: 0x3e7a3a, trim: 0x7a5a2a, helmet: 'hood', weapon: 'bow', cloak: 0x2f5e2a } }),
  T({ id: 'crossbow', name: 'Crossbowman', faction: 'dawn', tier: 3, attack: 8, defense: 5, dmg: [3, 6], hp: 16, speed: 4, shots: 8, cost: 120,
    text: 'Heavy bolts that pierce mail.', look: { body: 0x7a4a2a, trim: 0xb0b0b0, helmet: 'kettle', weapon: 'crossbow' } }),
  T({ id: 'sergeant', name: 'Sergeant-at-Arms', faction: 'dawn', tier: 3, attack: 9, defense: 9, dmg: [4, 7], hp: 28, speed: 5, cost: 160,
    text: 'Veterans in plate. Strikes twice.', doubleAttack: true, look: { body: 0xb7bec7, trim: 0xb03a2e, helmet: 'great', weapon: 'sword', shield: 0xb03a2e } }),
  T({ id: 'knight', name: 'Knight of the Dawn', faction: 'dawn', tier: 4, attack: 13, defense: 11, dmg: [8, 14], hp: 55, speed: 8, cost: 400,
    text: 'Mounted and armoured. Hits so hard the enemy cannot answer.', noRetaliation: true, look: { body: 0xd8dde4, trim: 0xe0b030, helmet: 'great', weapon: 'spear', shield: 0xe0b030, mounted: true } }),
  T({ id: 'priest', name: 'Sun Priest', faction: 'dawn', tier: 4, attack: 10, defense: 8, dmg: [7, 11], hp: 40, speed: 5, shots: 10, cost: 350,
    text: 'Calls down holy light from afar.', look: { body: 0xf0e8d0, trim: 0xe0b030, helmet: 'mitre', weapon: 'staff', cloak: 0xe0b030 } }),
  T({ id: 'catapult', name: 'Trebuchet', faction: 'dawn', tier: 5, attack: 14, defense: 6, dmg: [15, 25], hp: 80, speed: 2, shots: 6, cost: 900,
    text: 'Slow, huge, devastating.', look: { body: 0x7a5a36, trim: 0x4a4a4a, helmet: 'none', weapon: 'catapult' } }),
  T({ id: 'templar', name: 'Dawn Templar', faction: 'dawn', tier: 6, attack: 18, defense: 16, dmg: [18, 30], hp: 120, speed: 6, cost: 1800,
    text: 'Champions of the Sun, sworn unto death.', look: { body: 0xf4f0e8, trim: 0xc9302a, helmet: 'great', weapon: 'sword', shield: 0xf4f0e8, cloak: 0xf4f0e8, scale: 1.2 } }),

  // ---- Hollow Choir and turncoat lords (enemies) ----
  T({ id: 'brigand', name: 'Brigand', faction: 'wild', tier: 1, attack: 4, defense: 2, dmg: [1, 4], hp: 8, speed: 5, cost: 0,
    text: 'Highway robbers.', look: { body: 0x5a4a3a, trim: 0x2a2a2a, helmet: 'hood', weapon: 'dagger' } }),
  T({ id: 'cutthroat', name: 'Cutthroat', faction: 'wild', tier: 2, attack: 7, defense: 3, dmg: [2, 4], hp: 12, speed: 6, doubleAttack: true, cost: 0,
    text: 'Quick blades. Strikes twice.', look: { body: 0x2b2b30, trim: 0x8a1e1e, helmet: 'hood', weapon: 'dagger', cloak: 0x1a1a1e } }),
  T({ id: 'wolf', name: 'Grey Wolf', faction: 'wild', tier: 2, attack: 6, defense: 4, dmg: [2, 5], hp: 14, speed: 8, cost: 0,
    text: 'Hunts in packs.', look: { body: 0x7a7a80, trim: 0x5a5a60, helmet: 'none', weapon: 'none', beast: 'wolf' } }),
  T({ id: 'deserter', name: 'Deserter', faction: 'wild', tier: 2, attack: 6, defense: 6, dmg: [2, 5], hp: 14, speed: 4, cost: 0,
    text: 'Soldiers who broke their oath.', look: { body: 0x5a5a40, trim: 0x8a8a70, helmet: 'kettle', weapon: 'axe', shield: 0x5a4a2a } }),
  T({ id: 'zealot', name: 'Choir Zealot', faction: 'choir', tier: 2, attack: 7, defense: 4, dmg: [2, 5], hp: 13, speed: 5, cost: 0,
    text: 'Masked fanatics of the Hollow Choir.', look: { body: 0x3a2a48, trim: 0x9a8ab0, helmet: 'skull', weapon: 'mace', cloak: 0x2a1a38 } }),
  T({ id: 'hollowbow', name: 'Hollow Archer', faction: 'choir', tier: 3, attack: 8, defense: 4, dmg: [3, 5], hp: 14, speed: 4, shots: 10, cost: 0,
    text: 'Their arrows hum with a silent hymn.', look: { body: 0x2a2a38, trim: 0x7a6a9a, helmet: 'hood', weapon: 'bow', cloak: 0x1a1a28 } }),
  T({ id: 'oathbreaker', name: 'Oathbreaker Knight', faction: 'choir', tier: 4, attack: 12, defense: 12, dmg: [7, 12], hp: 50, speed: 7, noRetaliation: true, cost: 0,
    text: 'Fallen knights who now ride for the Pretender.', look: { body: 0x3a3a42, trim: 0x8a1e1e, helmet: 'horned', weapon: 'mace', shield: 0x2a2a30, mounted: true } }),
  T({ id: 'bear', name: 'Cave Bear', faction: 'wild', tier: 4, attack: 12, defense: 10, dmg: [8, 13], hp: 60, speed: 6, cost: 0,
    text: 'Enormous and furious.', look: { body: 0x5a3a24, trim: 0x3a2414, helmet: 'none', weapon: 'none', beast: 'bear' } }),
  T({ id: 'abomination', name: 'Choir Colossus', faction: 'choir', tier: 6, attack: 19, defense: 15, dmg: [20, 32], hp: 140, speed: 5, cost: 0,
    text: 'Stitched together from a hundred silences.', look: { body: 0x4a3a5a, trim: 0xb0a0c8, helmet: 'skull', weapon: 'axe', scale: 1.45 } }),
].map((u) => [u.id, u]));

export const RECRUITABLE = Object.values(UNITS).filter((u) => u.cost > 0);
export const MAX_STACKS = 7;

export interface Stack { unit: string; count: number }

/** Rough strength of an army, used for levels and AI. */
export const armyPower = (army: Stack[]) =>
  army.reduce((a, s) => { const u = UNITS[s.unit]; return a + s.count * u.hp * ((u.dmg[0] + u.dmg[1]) / 2) * (1 + (u.attack + u.defense) / 20); }, 0);

/** The level shown over an enemy on the map. */
export const powerLevel = (army: Stack[]) => Math.max(1, Math.round(Math.sqrt(armyPower(army) / 60)));

// ---------- tactics (the cards) ----------

export type TacticTarget = 'ally' | 'enemy' | 'allAllies' | 'allEnemies';
export interface Tactic { id: string; name: string; target: TacticTarget; text: string; color: number }

export const TACTICS: Record<string, Tactic> = Object.fromEntries([
  { id: 'bless', name: 'Blessing of Dawn', target: 'ally', text: 'Target always deals maximum damage this round.', color: 0xffd84a },
  { id: 'shieldwall', name: 'Shield Wall', target: 'ally', text: '+8 defense for two rounds.', color: 0x6a8ac8 },
  { id: 'haste', name: 'Forced March', target: 'ally', text: '+3 speed for two rounds.', color: 0x5ac8a8 },
  { id: 'warcry', name: 'War Cry', target: 'allAllies', text: '+4 attack to your whole army this round.', color: 0xd8582a },
  { id: 'mend', name: 'Field Surgeon', target: 'ally', text: 'Heals the stack and raises fallen soldiers (60 hp + 15 per level).', color: 0x6ad86a },
  { id: 'holyfire', name: 'Holy Fire', target: 'enemy', text: 'Burns a stack for 40 + 12 per level damage.', color: 0xff8a2a },
  { id: 'volley', name: 'Arrow Storm', target: 'allEnemies', text: 'Every enemy stack takes 15 + 5 per level damage.', color: 0xb0b0b0 },
  { id: 'slow', name: 'Caltrops', target: 'enemy', text: 'Halves a stack\u2019s speed for two rounds.', color: 0x8a7a6a },
  { id: 'curse', name: 'Hymn of Silence', target: 'enemy', text: 'Target deals minimum damage this round. (Choir rite)', color: 0x8a6ab0 },
].map((t) => [t.id, t as Tactic]));

export const STARTING_TACTICS = ['bless', 'shieldwall', 'warcry', 'holyfire', 'mend'];

// ---------- items ----------

export type Slot = 'weapon' | 'armor' | 'helm' | 'trinket';
export type Rarity = 'common' | 'rare' | 'epic' | 'legendary';
export interface Bonus { attack?: number; defense?: number; speed?: number; gold?: number; xp?: number; tactic?: string }
export interface Item { id: string; name: string; slot: Slot; rarity: Rarity; bonus: Bonus; text: string; icon: string }

export const RARITY_COLOR: Record<Rarity, string> = { common: '#d8d0c0', rare: '#4aa8ff', epic: '#c070ff', legendary: '#ff9a2a' };

export const ITEMS: Record<string, Item> = Object.fromEntries([
  { id: 'rusty_sword', name: 'Notched Longsword', slot: 'weapon', rarity: 'common', bonus: { attack: 1 }, text: 'Still sharp enough.', icon: 'sword' },
  { id: 'leather', name: 'Boiled Leather Coat', slot: 'armor', rarity: 'common', bonus: { defense: 1 }, text: 'Smells of the tannery.', icon: 'armor' },
  { id: 'iron_helm', name: 'Iron Nasal Helm', slot: 'helm', rarity: 'common', bonus: { defense: 1 }, text: 'Plain and honest.', icon: 'helm' },
  { id: 'lucky_coin', name: 'Pilgrim\u2019s Coin', slot: 'trinket', rarity: 'common', bonus: { gold: 10 }, text: '+10% gold found.', icon: 'coin' },
  { id: 'warhammer', name: 'Dawnforged Warhammer', slot: 'weapon', rarity: 'rare', bonus: { attack: 3 }, text: 'Blessed at the Sun Chapel.', icon: 'hammer' },
  { id: 'mail', name: 'Templar Mail', slot: 'armor', rarity: 'rare', bonus: { defense: 3 }, text: 'Each ring etched with a prayer.', icon: 'armor' },
  { id: 'scout_boots', name: 'Boots of the Long Road', slot: 'trinket', rarity: 'rare', bonus: { speed: 1, xp: 10 }, text: '+1 speed to your army, +10% experience.', icon: 'boots' },
  { id: 'banner_relic', name: 'Torn Crusade Banner', slot: 'trinket', rarity: 'rare', bonus: { attack: 1, defense: 1, tactic: 'haste' }, text: 'Teaches the Forced March tactic.', icon: 'banner' },
  { id: 'crown_helm', name: 'Helm of the Warden-King', slot: 'helm', rarity: 'epic', bonus: { attack: 2, defense: 3 }, text: 'Worn by the last king of Aurelion.', icon: 'helm' },
  { id: 'sunblade', name: 'Sunblade', slot: 'weapon', rarity: 'epic', bonus: { attack: 5, tactic: 'volley' }, text: 'Teaches Arrow Storm. Glows at dawn.', icon: 'sword' },
  { id: 'gilded_plate', name: 'Gilded Plate of Valor', slot: 'armor', rarity: 'epic', bonus: { defense: 5, attack: 1 }, text: 'Heavy, golden, magnificent.', icon: 'armor' },
  { id: 'reliquary', name: 'Reliquary of Saint Ilse', slot: 'trinket', rarity: 'legendary', bonus: { attack: 3, defense: 3, xp: 25, tactic: 'slow' }, text: 'Teaches Caltrops. +25% experience.', icon: 'relic' },
  { id: 'dawnbreaker', name: 'Dawnbreaker', slot: 'weapon', rarity: 'legendary', bonus: { attack: 8, speed: 1 }, text: 'The sword that ended the Long Night.', icon: 'sword' },
].map((i) => [i.id, i as Item]));

export const ITEMS_BY_RARITY = (r: Rarity) => Object.values(ITEMS).filter((i) => i.rarity === r);

/** Seeded pick of an item, rarer with luck. */
export function rollItem(rand: () => number, minRarity: Rarity = 'common'): Item {
  const order: Rarity[] = ['common', 'rare', 'epic', 'legendary'];
  let i = order.indexOf(minRarity);
  while (i < 3 && rand() < 0.3) i++;
  const pool = ITEMS_BY_RARITY(order[i]);
  return pool[Math.floor(rand() * pool.length)];
}

// ---------- hero progression ----------

/** Total experience needed to reach `level`. */
export const xpForLevel = (level: number) => Math.round(100 * (level - 1) * (level + 2) * 0.75);
export const levelFromXp = (xp: number) => { let l = 1; while (xp >= xpForLevel(l + 1)) l++; return l; };

export interface HeroStats { attack: number; defense: number; speed: number; goldBonus: number; xpBonus: number; tactics: string[] }

export function heroStats(level: number, equipped: Partial<Record<Slot, string>>, extraTactics: string[] = []): HeroStats {
  const s: HeroStats = { attack: Math.floor(level / 2), defense: Math.floor((level - 1) / 2), speed: 0, goldBonus: 0, xpBonus: 0, tactics: [...STARTING_TACTICS, ...extraTactics] };
  for (const id of Object.values(equipped)) {
    const it = id ? ITEMS[id] : null;
    if (!it) continue;
    s.attack += it.bonus.attack ?? 0;
    s.defense += it.bonus.defense ?? 0;
    s.speed += it.bonus.speed ?? 0;
    s.goldBonus += it.bonus.gold ?? 0;
    s.xpBonus += it.bonus.xp ?? 0;
    if (it.bonus.tactic && !s.tactics.includes(it.bonus.tactic)) s.tactics.push(it.bonus.tactic);
  }
  if (level >= 4 && !s.tactics.includes('volley')) s.tactics.push('volley');
  if (level >= 7 && !s.tactics.includes('slow')) s.tactics.push('slow');
  return s;
}

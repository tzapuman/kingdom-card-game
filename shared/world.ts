// The realm of Aurelion: terrain, kingdoms, roaming bands, treasure, landmarks and lore.
// Everything here is deterministic so every client (and the server) sees the same world.
import { powerLevel, type Stack, type Rarity } from './units';

export const WORLD_SIZE = 160;
export const WATER_LEVEL = 2.2;
export const HOME = { x: 80, z: 80 };

// ---------- lore ----------

export const LORE_INTRO = [
  'Twenty winters ago the Warden-King of Aurelion fell at the Battle of Ashen Ford, and the Long Night began.',
  'Out of the grief rose the Hollow Choir, a cult that worships silence and the ending of all things. Its prophet, the Ashen Pretender, took the empty throne of Highcrown. One by one the lords of the realm bent the knee, some from fear, some for gold.',
  'You are the last heir of the Warden-King, anointed by the Order of the Dawn. The Order has sworn its crusade to you. Take back the five kingdoms, break the Choir, and bring the dawn home.',
];

export interface KingdomDef {
  id: string;
  name: string;
  ruler: string;
  x: number;
  z: number;
  color: number;
  garrison: Stack[];
  tactics: string[];
  heroAttack: number;
  heroDefense: number;
  gold: number;
  rewardRarity: Rarity;
  motto: string;
  chapter: string;  // chronicle entry unlocked when conquered
}

export const KINGDOMS: KingdomDef[] = [
  {
    id: 'ashford', name: 'Ashford', ruler: 'Lord Aldric the Mild', x: 42, z: 56, color: 0x3f7a3a,
    garrison: [{ unit: 'militia', count: 30 }, { unit: 'deserter', count: 10 }, { unit: 'archer', count: 6 }],
    tactics: ['shieldwall', 'bless'], heroAttack: 0, heroDefense: 1, gold: 600, rewardRarity: 'common',
    motto: 'A farming lordship that bent the knee for bread when the Choir burned its granaries.',
    chapter: 'Ashford\u2019s people wept when your banners came over the hill. Lord Aldric surrendered his sword and swore he had only wanted his villages fed. The Order gave him bread and a penance.',
  },
  {
    id: 'greywater', name: 'Greywater', ruler: 'Queen Maren of the Fens', x: 118, z: 48, color: 0x3a6fa8,
    garrison: [{ unit: 'spearman', count: 18 }, { unit: 'hollowbow', count: 14 }, { unit: 'archer', count: 12 }, { unit: 'zealot', count: 12 }],
    tactics: ['curse', 'volley', 'shieldwall'], heroAttack: 2, heroDefense: 2, gold: 1100, rewardRarity: 'rare',
    motto: 'The fen-queen let the Choir\u2019s archers nest in her marshes in return for her life.',
    chapter: 'In Greywater you found the Choir\u2019s hymn-books, pages of nothing but blank lines. Queen Maren burned them herself and opened her fens to the Order\u2019s boats.',
  },
  {
    id: 'stonehelm', name: 'Stonehelm', ruler: 'Lord Borin Ironjaw', x: 122, z: 118, color: 0x7a7a82,
    garrison: [{ unit: 'sergeant', count: 10 }, { unit: 'crossbow', count: 12 }, { unit: 'deserter', count: 16 }, { unit: 'catapult', count: 1 }, { unit: 'spearman', count: 12 }],
    tactics: ['shieldwall', 'warcry', 'holyfire'], heroAttack: 3, heroDefense: 5, gold: 1800, rewardRarity: 'rare',
    motto: 'The iron lord who forges the Pretender\u2019s weapons, and is paid in Choir silver.',
    chapter: 'Ironjaw\u2019s forges are yours now. The Order\u2019s smiths say his steel was good; it was only his oath that was brittle.',
  },
  {
    id: 'redmarch', name: 'Redmarch', ruler: 'Lady Seren Blackthorn', x: 44, z: 118, color: 0xa83232,
    garrison: [{ unit: 'oathbreaker', count: 8 }, { unit: 'cutthroat', count: 24 }, { unit: 'hollowbow', count: 18 }, { unit: 'zealot', count: 24 }, { unit: 'sergeant', count: 10 }],
    tactics: ['warcry', 'curse', 'holyfire', 'slow'], heroAttack: 5, heroDefense: 4, gold: 2600, rewardRarity: 'epic',
    motto: 'Once the Order\u2019s finest knight, now captain of the Oathbreakers.',
    chapter: 'Lady Seren would not yield, and fell beneath her own banner. Among her things you found the Warden-King\u2019s letters. She had loved him, and never forgiven the realm for losing him.',
  },
  {
    id: 'highcrown', name: 'Highcrown', ruler: 'The Ashen Pretender', x: 80, z: 22, color: 0x5a3a7a,
    garrison: [{ unit: 'abomination', count: 2 }, { unit: 'oathbreaker', count: 12 }, { unit: 'hollowbow', count: 24 }, { unit: 'zealot', count: 30 }, { unit: 'cutthroat', count: 20 }, { unit: 'bear', count: 4 }],
    tactics: ['curse', 'volley', 'holyfire', 'slow', 'warcry'], heroAttack: 8, heroDefense: 7, gold: 5000, rewardRarity: 'legendary',
    motto: 'The prophet of silence on a stolen throne.',
    chapter: 'The Pretender\u2019s mask hid an old, frightened man who had once been the Warden-King\u2019s chaplain. When the bells of Highcrown rang again, the Choir simply\u2026 stopped singing. The Long Night is over. Long live the Dawn.',
  },
];

export const kingdomLevel = (k: KingdomDef) => powerLevel(k.garrison) + Math.round((k.heroAttack + k.heroDefense) / 3);

// ---------- roaming bands ----------

export interface BandDef { id: string; name: string; x: number; z: number; army: Stack[]; gold: number; itemChance: number }

export const BANDS: BandDef[] = [
  { id: 'b1', name: 'Brigands', x: 66, z: 92, army: [{ unit: 'brigand', count: 12 }], gold: 120, itemChance: 0.1 },
  { id: 'b2', name: 'Wolf pack', x: 98, z: 74, army: [{ unit: 'wolf', count: 6 }], gold: 40, itemChance: 0.05 },
  { id: 'b3', name: 'Deserters', x: 60, z: 66, army: [{ unit: 'deserter', count: 10 }, { unit: 'brigand', count: 8 }], gold: 220, itemChance: 0.15 },
  { id: 'b4', name: 'Choir pilgrims', x: 92, z: 100, army: [{ unit: 'zealot', count: 12 }], gold: 260, itemChance: 0.15 },
  { id: 'b5', name: 'Cutthroats', x: 30, z: 86, army: [{ unit: 'cutthroat', count: 14 }, { unit: 'brigand', count: 16 }], gold: 380, itemChance: 0.2 },
  { id: 'b6', name: 'Wolf pack', x: 134, z: 84, army: [{ unit: 'wolf', count: 16 }], gold: 80, itemChance: 0.08 },
  { id: 'b7', name: 'Choir war-band', x: 104, z: 30, army: [{ unit: 'zealot', count: 20 }, { unit: 'hollowbow', count: 12 }], gold: 520, itemChance: 0.25 },
  { id: 'b8', name: 'Cave bear', x: 140, z: 130, army: [{ unit: 'bear', count: 4 }], gold: 150, itemChance: 0.3 },
  { id: 'b9', name: 'Oathbreaker patrol', x: 60, z: 132, army: [{ unit: 'oathbreaker', count: 6 }, { unit: 'zealot', count: 16 }], gold: 700, itemChance: 0.3 },
  { id: 'b10', name: 'Choir war-band', x: 26, z: 28, army: [{ unit: 'zealot', count: 30 }, { unit: 'hollowbow', count: 20 }, { unit: 'oathbreaker', count: 6 }], gold: 900, itemChance: 0.35 },
  { id: 'b11', name: 'The Silent Colossus', x: 136, z: 22, army: [{ unit: 'abomination', count: 2 }, { unit: 'zealot', count: 24 }], gold: 1500, itemChance: 1 },
  { id: 'b12', name: 'Brigand camp', x: 112, z: 136, army: [{ unit: 'brigand', count: 30 }, { unit: 'cutthroat', count: 12 }, { unit: 'deserter', count: 12 }], gold: 600, itemChance: 0.25 },
];

export const bandLevel = (b: BandDef) => powerLevel(b.army);

// ---------- landmarks ----------

export interface Treasure { id: string; x: number; z: number; kind: 'gold' | 'chest'; gold: number; rarity?: Rarity }
export interface Landmark { id: string; name: string; x: number; z: number; xp: number; text: string; kind: 'shrine' | 'ruin' | 'stones' | 'grave' }

export const LANDMARKS: Landmark[] = [
  { id: 'ford', name: 'Ashen Ford', x: 58, z: 78, xp: 150, kind: 'grave', text: 'Here the Warden-King fell. Someone still leaves wildflowers on the cairn.' },
  { id: 'chapel', name: 'Ruined Sun Chapel', x: 104, z: 92, xp: 150, kind: 'ruin', text: 'The Choir pulled down the bell, but the morning light still comes through the broken rose window.' },
  { id: 'stones', name: 'The Listening Stones', x: 26, z: 104, xp: 200, kind: 'stones', text: 'A ring of standing stones. Older than the Dawn, older than the Choir. The wind does not blow inside the ring.' },
  { id: 'shrine', name: 'Shrine of Saint Ilse', x: 140, z: 56, xp: 200, kind: 'shrine', text: 'Saint Ilse carried the first sunfire across the mountains. Pilgrims\u2019 tokens hang from every branch.' },
  { id: 'watch', name: 'Old Watchtower', x: 82, z: 50, xp: 120, kind: 'ruin', text: 'From here the beacon-fires once ran all the way to Highcrown.' },
  { id: 'barrow', name: 'Barrow of the First Kings', x: 120, z: 148, xp: 250, kind: 'grave', text: 'The first kings of Aurelion sleep here with their swords across their chests.' },
  { id: 'cliff', name: 'Hermit\u2019s Cliff', x: 16, z: 60, xp: 180, kind: 'shrine', text: 'A hermit\u2019s cave, long empty. Carved inside: \u201cSilence is not peace.\u201d' },
];

// ---------- terrain ----------

function hash(x: number, z: number, seed: number): number {
  let h = (x * 374761393 + z * 668265263 + seed * 982451653) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

function valueNoise(x: number, z: number, scale: number, seed: number): number {
  const fx = x / scale, fz = z / scale;
  const x0 = Math.floor(fx), z0 = Math.floor(fz);
  const tx = fx - x0, tz = fz - z0;
  const sx = tx * tx * (3 - 2 * tx), sz = tz * tz * (3 - 2 * tz);
  const a = hash(x0, z0, seed), b = hash(x0 + 1, z0, seed);
  const c = hash(x0, z0 + 1, seed), d = hash(x0 + 1, z0 + 1, seed);
  return a + (b - a) * sx + (c - a) * sz + (a - b - c + d) * sx * sz;
}

const sites = [HOME, ...KINGDOMS];

/** Smooth ground height at any point. */
export function heightAt(x: number, z: number): number {
  const n = valueNoise(x, z, 32, 7) * 0.6 + valueNoise(x, z, 14, 13) * 0.3 + valueNoise(x, z, 6, 29) * 0.1;
  let h = 0.5 + n * 11;
  // scattered mountains, kept away from castles so every keep sits in open country
  const near = Math.min(...sites.map((s) => Math.hypot(x - s.x, z - s.z)));
  const keep = Math.max(0, Math.min(1, (near - 26) / 10));
  h += Math.max(0, valueNoise(x, z, 24, 41) - 0.58) * 34 * keep;
  for (const s of sites) {
    const d = Math.hypot(x - s.x, z - s.z);
    if (d < 21) { const t = Math.max(0, (d - 13) / 8); const e = t * t * (3 - 2 * t); h = 5 * (1 - e) + h * e; }
  }
  const edge = Math.min(x, z, WORLD_SIZE - x, WORLD_SIZE - z);
  if (edge < 12) h = h * (edge / 12) - 1.5 * (1 - edge / 12);
  return h;
}

export type Biome = 'grass' | 'sand' | 'rock' | 'snow' | 'forest';
export function biomeAt(x: number, z: number, h = heightAt(x, z)): Biome {
  if (h <= WATER_LEVEL + 0.4) return 'sand';
  if (h >= 13) return 'snow';
  if (h >= 9.5) return 'rock';
  return valueNoise(x, z, 18, 77) > 0.58 ? 'forest' : 'grass';
}

const clearOf = (x: number, z: number, r: number) =>
  sites.every((s) => Math.hypot(x - s.x, z - s.z) > r) &&
  BANDS.every((b) => Math.hypot(x - b.x, z - b.z) > 5) &&
  LANDMARKS.every((l) => Math.hypot(x - l.x, z - l.z) > 6);

export function treeAt(x: number, z: number): boolean {
  const h = heightAt(x, z);
  const b = biomeAt(x, z, h);
  if (b !== 'grass' && b !== 'forest') return false;
  if (!clearOf(x, z, 22)) return false;
  return hash(x, z, 101) < (b === 'forest' ? 0.1 : 0.012);
}

export const TREASURES: Treasure[] = (() => {
  const out: Treasure[] = [];
  let i = 0;
  for (let tries = 0; out.length < 34 && tries < 4000; tries++) {
    const x = 12 + Math.floor(hash(tries, 1, 555) * (WORLD_SIZE - 24));
    const z = 12 + Math.floor(hash(tries, 2, 555) * (WORLD_SIZE - 24));
    if (heightAt(x, z) < WATER_LEVEL + 0.8 || !clearOf(x, z, 16) || out.some((t) => Math.hypot(t.x - x, t.z - z) < 10)) continue;
    // chests are very rare: only 5 on the whole map, the rest are coin purses
    const chest = out.filter((t) => t.kind === 'chest').length < 5 && hash(tries, 3, 555) < 0.2;
    out.push(chest
      ? { id: `t${i++}`, x, z, kind: 'chest', gold: 100, rarity: hash(tries, 4, 555) < 0.3 ? 'epic' : 'rare' }
      : { id: `t${i++}`, x, z, kind: 'gold', gold: 40 + Math.floor(hash(tries, 5, 555) * 16) * 10 });
  }
  return out;
})();

/** Exploration: the first visit to each 20x20 area gives experience. */
export const REGION = 20;
export const regionId = (x: number, z: number) => `${Math.floor(x / REGION)}:${Math.floor(z / REGION)}`;
export const REGION_XP = 25;

export const STARTING_ARMY: Stack[] = [{ unit: 'militia', count: 20 }, { unit: 'spearman', count: 8 }, { unit: 'archer', count: 6 }];
export const STARTING_GOLD = 300;

// The realm of Aurelion: terrain, kingdoms, roaming bands, treasure, landmarks and lore.
// Everything here is deterministic so every client (and the server) sees the same world.
import { powerLevel, UNITS, type Stack, type Rarity } from './units';

export const WORLD_SIZE = 320;
export const WATER_LEVEL = 2.2;
export const HOME = { x: 160, z: 160 };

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
    id: 'ashford', name: 'Ashford', ruler: 'Lord Aldric the Mild', x: 72, z: 146, color: 0x3f7a3a,
    garrison: [{ unit: 'militia', count: 30 }, { unit: 'deserter', count: 10 }, { unit: 'archer', count: 6 }],
    tactics: ['shieldwall', 'bless'], heroAttack: 0, heroDefense: 1, gold: 600, rewardRarity: 'common',
    motto: 'A farming lordship that bent the knee for bread when the Choir burned its granaries.',
    chapter: 'Ashford\u2019s people wept when your banners came over the hill. Lord Aldric surrendered his sword and swore he had only wanted his villages fed. The Order gave him bread and a penance.',
  },
  {
    id: 'greywater', name: 'Greywater', ruler: 'Queen Maren of the Fens', x: 246, z: 84, color: 0x3a6fa8,
    garrison: [{ unit: 'spearman', count: 18 }, { unit: 'hollowbow', count: 14 }, { unit: 'archer', count: 12 }, { unit: 'zealot', count: 12 }],
    tactics: ['curse', 'volley', 'shieldwall'], heroAttack: 2, heroDefense: 2, gold: 1100, rewardRarity: 'rare',
    motto: 'The fen-queen let the Choir\u2019s archers nest in her marshes in return for her life.',
    chapter: 'In Greywater you found the Choir\u2019s hymn-books, pages of nothing but blank lines. Queen Maren burned them herself and opened her fens to the Order\u2019s boats.',
  },
  {
    id: 'stonehelm', name: 'Stonehelm', ruler: 'Lord Borin Ironjaw', x: 250, z: 236, color: 0x7a7a82,
    garrison: [{ unit: 'sergeant', count: 10 }, { unit: 'crossbow', count: 12 }, { unit: 'deserter', count: 16 }, { unit: 'catapult', count: 1 }, { unit: 'spearman', count: 12 }],
    tactics: ['shieldwall', 'warcry', 'holyfire'], heroAttack: 3, heroDefense: 5, gold: 1800, rewardRarity: 'rare',
    motto: 'The iron lord who forges the Pretender\u2019s weapons, and is paid in Choir silver.',
    chapter: 'Ironjaw\u2019s forges are yours now. The Order\u2019s smiths say his steel was good; it was only his oath that was brittle.',
  },
  {
    id: 'redmarch', name: 'Redmarch', ruler: 'Lady Seren Blackthorn', x: 76, z: 246, color: 0xa83232,
    garrison: [{ unit: 'oathbreaker', count: 8 }, { unit: 'cutthroat', count: 24 }, { unit: 'hollowbow', count: 18 }, { unit: 'zealot', count: 24 }, { unit: 'sergeant', count: 10 }],
    tactics: ['warcry', 'curse', 'holyfire', 'slow'], heroAttack: 5, heroDefense: 4, gold: 2600, rewardRarity: 'epic',
    motto: 'Once the Order\u2019s finest knight, now captain of the Oathbreakers.',
    chapter: 'Lady Seren would not yield, and fell beneath her own banner. Among her things you found the Warden-King\u2019s letters. She had loved him, and never forgiven the realm for losing him.',
  },
  {
    id: 'highcrown', name: 'Highcrown', ruler: 'The Ashen Pretender', x: 160, z: 40, color: 0x5a3a7a,
    garrison: [{ unit: 'abomination', count: 2 }, { unit: 'oathbreaker', count: 12 }, { unit: 'hollowbow', count: 24 }, { unit: 'zealot', count: 30 }, { unit: 'cutthroat', count: 20 }, { unit: 'bear', count: 4 }],
    tactics: ['curse', 'volley', 'holyfire', 'slow', 'warcry'], heroAttack: 8, heroDefense: 7, gold: 5000, rewardRarity: 'legendary',
    motto: 'The prophet of silence on a stolen throne.',
    chapter: 'The Pretender\u2019s mask hid an old, frightened man who had once been the Warden-King\u2019s chaplain. When the bells of Highcrown rang again, the Choir simply\u2026 stopped singing. The Long Night is over. Long live the Dawn.',
  },
];

export const kingdomLevel = (k: KingdomDef) => powerLevel(k.garrison) + Math.round((k.heroAttack + k.heroDefense) / 3);

// ---------- biomes ----------

export type BiomeId = 'heartland' | 'darkwood' | 'fens' | 'frost' | 'barrens' | 'ashlands';

export interface BiomeDef {
  id: BiomeId;
  name: string;
  x: number;
  z: number;
  ground: [number, number];   // two grass/soil tones blended by noise
  high: number;               // colour of high ground
  fog: number;
  roster: string[];           // enemy units found here, weakest first
  wildlife: string[];         // harmless animals that roam here
  birds: string;
  blurb: string;
}

export const BIOMES: BiomeDef[] = [
  { id: 'heartland', name: 'The Heartland', x: 160, z: 160, ground: [0x6aa83e, 0x8cbc4a], high: 0x8a8478, fog: 0xb8d8f0,
    roster: ['brigand', 'wolf', 'boar', 'deserter'], wildlife: ['deer', 'rabbit'], birds: 'crow', blurb: 'Rolling fields around Dawnhold, where the crusade begins.' },
  { id: 'darkwood', name: 'Darkwood', x: 70, z: 140, ground: [0x3f7a32, 0x4f8a38], high: 0x6a6458, fog: 0x8aa890,
    roster: ['wolf', 'boar', 'cutthroat', 'bear'], wildlife: ['deer', 'boar'], birds: 'crow', blurb: 'An old forest of oak and pine. Things with tusks live here.' },
  { id: 'fens', name: 'Greywater Fens', x: 250, z: 85, ground: [0x6a8a4a, 0x7a8a5a], high: 0x7a7a6a, fog: 0xa8b8b0,
    roster: ['zealot', 'fenspider', 'hollowbow', 'bogtoad'], wildlife: ['toad', 'rabbit'], birds: 'heron', blurb: 'Reeds, black water and the hum of the Choir\u2019s archers.' },
  { id: 'frost', name: 'The Frostpeaks', x: 255, z: 240, ground: [0x8aa088, 0xc8d4d0], high: 0xf2f4f8, fog: 0xd8e4ee,
    roster: ['goatrider', 'snowwolf', 'bear', 'icetroll'], wildlife: ['goat', 'rabbit'], birds: 'eagle', blurb: 'Snowfields and granite. The trolls do not like visitors.' },
  { id: 'barrens', name: 'The Red Barrens', x: 70, z: 250, ground: [0xc88a52, 0xb8744a], high: 0x9a5a3a, fog: 0xe8c8a0,
    roster: ['raider', 'scorpion', 'cutthroat', 'lancer'], wildlife: ['rabbit', 'goat'], birds: 'vulture', blurb: 'Red mesas and dust. Riders come out of the haze.' },
  { id: 'ashlands', name: 'The Ashlands', x: 160, z: 38, ground: [0x4a4644, 0x5a524a], high: 0x2a2626, fog: 0x8a7a78,
    roster: ['zealot', 'ashhound', 'hollowbow', 'oathbreaker', 'abomination'], wildlife: [], birds: 'crow', blurb: 'Grey cinders around Highcrown. Nothing sings here.' },
];

export const biomeDef = (id: BiomeId) => BIOMES.find((b) => b.id === id)!;

// ---------- noise ----------

function hash(x: number, z: number, seed: number): number {
  let h = (x * 374761393 + z * 668265263 + seed * 982451653) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

export function valueNoise(x: number, z: number, scale: number, seed: number): number {
  const fx = x / scale, fz = z / scale;
  const x0 = Math.floor(fx), z0 = Math.floor(fz);
  const tx = fx - x0, tz = fz - z0;
  const sx = tx * tx * (3 - 2 * tx), sz = tz * tz * (3 - 2 * tz);
  const a = hash(x0, z0, seed), b = hash(x0 + 1, z0, seed);
  const c = hash(x0, z0 + 1, seed), d = hash(x0 + 1, z0 + 1, seed);
  return a + (b - a) * sx + (c - a) * sz + (a - b - c + d) * sx * sz;
}
const smooth = (a: number, b: number, x: number) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/** How strongly each biome applies at a point (sums to 1). Borders wobble with noise. */
export function biomeWeights(x: number, z: number): number[] {
  const d = BIOMES.map((b, i) => Math.hypot(x - b.x, z - b.z) * (b.id === 'heartland' ? 1.25 : 1) + (valueNoise(x, z, 40, 300 + i) - 0.5) * 50);
  const m = Math.min(...d);
  const w = d.map((v) => Math.exp(-(v - m) / 9));
  const t = w.reduce((a, b) => a + b, 0);
  return w.map((v) => v / t);
}

function biomeHeight(id: BiomeId, x: number, z: number, n: number): number {
  switch (id) {
    case 'heartland': return 2.6 + n * 6;
    case 'darkwood': return 3 + n * 9;
    case 'fens': return 1.5 + n * 2.4;
    case 'frost': return 4 + n * 8 + Math.max(0, valueNoise(x, z, 20, 41) - 0.42) * 46;
    case 'barrens': return 3 + n * 3 + smooth(0.56, 0.62, valueNoise(x, z, 26, 52)) * 8; // flat-topped mesas
    case 'ashlands': return 3 + n * 6 + Math.abs(valueNoise(x, z, 9, 63) - 0.5) * 10;
  }
}

const sites = [HOME, ...KINGDOMS];

function rawHeight(x: number, z: number): number {
  const n = valueNoise(x, z, 34, 7) * 0.6 + valueNoise(x, z, 14, 13) * 0.3 + valueNoise(x, z, 6, 29) * 0.1;
  const w = biomeWeights(x, z);
  let h = 0;
  BIOMES.forEach((b, i) => { if (w[i] > 0.01) h += w[i] * biomeHeight(b.id, x, z, n); });
  // level ground around every castle
  for (const s of sites) {
    const d = Math.hypot(x - s.x, z - s.z);
    if (d < 24) { const e = smooth(14, 24, d); h = 5 * (1 - e) + h * e; }
  }
  const edge = Math.min(x, z, WORLD_SIZE - x, WORLD_SIZE - z);
  if (edge < 16) h = h * (edge / 16) - 1.5 * (1 - edge / 16);
  return h;
}

// Heights are sampled once on a grid and interpolated, so lookups are cheap.
let grid: Float32Array | null = null;
let biomeGrid: Uint8Array | null = null;
const G = WORLD_SIZE + 1;
function ensureGrid() {
  if (grid) return;
  grid = new Float32Array(G * G);
  biomeGrid = new Uint8Array(G * G);
  for (let z = 0; z < G; z++) for (let x = 0; x < G; x++) {
    grid[z * G + x] = rawHeight(x, z);
    const w = biomeWeights(x, z);
    biomeGrid[z * G + x] = w.indexOf(Math.max(...w));
  }
}

export function heightAt(x: number, z: number): number {
  ensureGrid();
  const cx = Math.max(0, Math.min(WORLD_SIZE - 0.001, x)), cz = Math.max(0, Math.min(WORLD_SIZE - 0.001, z));
  const x0 = Math.floor(cx), z0 = Math.floor(cz), tx = cx - x0, tz = cz - z0;
  const g = grid!;
  const a = g[z0 * G + x0], b = g[z0 * G + x0 + 1], c = g[(z0 + 1) * G + x0], d = g[(z0 + 1) * G + x0 + 1];
  return a + (b - a) * tx + (c - a) * tz + (a - b - c + d) * tx * tz;
}

/** Which biome a point belongs to. */
export function biomeAt(x: number, z: number): BiomeId {
  ensureGrid();
  const xi = Math.max(0, Math.min(WORLD_SIZE, Math.round(x))), zi = Math.max(0, Math.min(WORLD_SIZE, Math.round(z)));
  return BIOMES[biomeGrid![zi * G + xi]].id;
}

export type Surface = 'grass' | 'sand' | 'rock' | 'snow' | 'forest' | 'marsh' | 'dust' | 'ash';
export function surfaceAt(x: number, z: number, h = heightAt(x, z)): Surface {
  const b = biomeAt(x, z);
  if (h <= WATER_LEVEL + 0.35) return b === 'fens' ? 'marsh' : b === 'ashlands' ? 'ash' : 'sand';
  switch (b) {
    case 'frost': return h > 11 ? 'snow' : h > 8 ? 'rock' : 'grass';
    case 'barrens': return h > 8.5 ? 'rock' : 'dust';
    case 'ashlands': return 'ash';
    case 'fens': return 'marsh';
    case 'darkwood': return 'forest';
    default: return h > 10 ? 'rock' : 'grass';
  }
}

// ---------- placement helpers ----------

const awayFromSites = (x: number, z: number, r: number) => sites.every((s) => Math.hypot(x - s.x, z - s.z) > r);

/** Deterministic list of spots inside one biome. */
function scatter(seed: number, count: number, ok: (x: number, z: number) => boolean, minGap: number, taken: { x: number; z: number }[] = []): { x: number; z: number }[] {
  const out: { x: number; z: number }[] = [];
  for (let t = 0; out.length < count && t < count * 400; t++) {
    const x = 18 + Math.floor(hash(t, 1, seed) * (WORLD_SIZE - 36));
    const z = 18 + Math.floor(hash(t, 2, seed) * (WORLD_SIZE - 36));
    if (!ok(x, z)) continue;
    if ([...out, ...taken].some((p) => Math.hypot(p.x - x, p.z - z) < minGap)) continue;
    out.push({ x, z });
  }
  return out;
}
const dry = (x: number, z: number) => heightAt(x, z) > WATER_LEVEL + 0.6;

// ---------- landmarks ----------

export interface Landmark { id: string; name: string; x: number; z: number; xp: number; text: string; kind: 'shrine' | 'ruin' | 'stones' | 'grave' }

export const LANDMARKS: Landmark[] = [
  { id: 'ford', name: 'Ashen Ford', x: 124, z: 168, xp: 150, kind: 'grave', text: 'Here the Warden-King fell. Someone still leaves wildflowers on the cairn.' },
  { id: 'watch', name: 'Old Watchtower', x: 168, z: 108, xp: 120, kind: 'ruin', text: 'From here the beacon-fires once ran all the way to Highcrown.' },
  { id: 'stones', name: 'The Listening Stones', x: 40, z: 180, xp: 200, kind: 'stones', text: 'A ring of standing stones in the heart of Darkwood. The wind does not blow inside the ring.' },
  { id: 'cliff', name: 'Hermit\u2019s Cliff', x: 34, z: 104, xp: 180, kind: 'shrine', text: 'A hermit\u2019s cave, long empty. Carved inside: \u201cSilence is not peace.\u201d' },
  { id: 'chapel', name: 'Ruined Sun Chapel', x: 212, z: 120, xp: 150, kind: 'ruin', text: 'The Choir pulled down the bell, but the morning light still comes through the broken rose window.' },
  { id: 'bell', name: 'The Drowned Bell', x: 284, z: 56, xp: 220, kind: 'ruin', text: 'The fen swallowed this chapel whole. On still nights the bell rings under the water.' },
  { id: 'shrine', name: 'Shrine of Saint Ilse', x: 290, z: 196, xp: 200, kind: 'shrine', text: 'Saint Ilse carried the first sunfire across the mountains. Pilgrims\u2019 tokens hang from every branch.' },
  { id: 'barrow', name: 'Barrow of the First Kings', x: 226, z: 290, xp: 250, kind: 'grave', text: 'The first kings of Aurelion sleep here with their swords across their chests.' },
  { id: 'gate', name: 'The Sun-Scorched Gate', x: 36, z: 214, xp: 220, kind: 'ruin', text: 'A gate with no walls, standing alone in the dust. Old crusaders say it once led somewhere else.' },
  { id: 'salt', name: 'Saltpan Stones', x: 112, z: 292, xp: 200, kind: 'stones', text: 'White stones on a white salt flat. The Barrens riders swear oaths here.' },
  { id: 'choirhall', name: 'The Silent Choirhall', x: 112, z: 30, xp: 260, kind: 'ruin', text: 'Where the Choir first sang its hymn of nothing. The pews still face an empty altar.' },
  { id: 'rest', name: 'Pilgrim\u2019s Last Rest', x: 214, z: 32, xp: 240, kind: 'grave', text: 'A pilgrim\u2019s grave at the edge of the cinders. The candle on it never seems to go out.' },
];

// ---------- roaming bands ----------

export interface BandDef { id: string; name: string; x: number; z: number; biome: BiomeId; army: Stack[]; gold: number; itemChance: number; boss?: boolean }

const BAND_NAMES: Record<string, string> = {
  brigand: 'Brigands', wolf: 'Wolf pack', boar: 'Boar sounder', deserter: 'Deserters', cutthroat: 'Forest outlaws', bear: 'Bear den',
  zealot: 'Choir pilgrims', fenspider: 'Spider nest', hollowbow: 'Hollow archers', bogtoad: 'Bog lurkers', goatrider: 'Goatherd raiders',
  snowwolf: 'Frost wolves', icetroll: 'Troll lair', raider: 'Barrens raiders', scorpion: 'Scorpion brood', lancer: 'Lancer warband',
  ashhound: 'Ash hound pack', oathbreaker: 'Oathbreaker patrol', abomination: 'Colossus',
};

const BOSSES: Omit<BandDef, 'gold' | 'itemChance'>[] = [
  { id: 'boss-heart', name: 'Captain Varn\u2019s Deserters', x: 196, z: 196, biome: 'heartland', boss: true, army: [{ unit: 'deserter', count: 30 }, { unit: 'crossbow', count: 10 }, { unit: 'sergeant', count: 6 }] },
  { id: 'boss-wood', name: 'Old Tusk\u2019s Sounder', x: 52, z: 120, biome: 'darkwood', boss: true, army: [{ unit: 'boar', count: 36 }, { unit: 'bear', count: 6 }] },
  { id: 'boss-fen', name: 'The Bog Mother', x: 272, z: 108, biome: 'fens', boss: true, army: [{ unit: 'bogtoad', count: 7 }, { unit: 'fenspider', count: 24 }] },
  { id: 'boss-frost', name: 'Troll King of the Frostpeaks', x: 280, z: 268, biome: 'frost', boss: true, army: [{ unit: 'icetroll', count: 7 }, { unit: 'snowwolf', count: 24 }] },
  { id: 'boss-barrens', name: 'The Scorpion Queen', x: 46, z: 276, biome: 'barrens', boss: true, army: [{ unit: 'scorpion', count: 36 }, { unit: 'lancer', count: 10 }] },
  { id: 'boss-ash', name: 'The Silent Colossus', x: 206, z: 54, biome: 'ashlands', boss: true, army: [{ unit: 'abomination', count: 3 }, { unit: 'ashhound', count: 24 }, { unit: 'zealot', count: 30 }] },
];

/** Build an army from a biome's roster that reaches the wanted strength level. */
function buildArmy(roster: string[], level: number, r: (k: number) => number): Stack[] {
  // stronger bands draw on the tougher end of the roster
  const reach = Math.min(roster.length, 1 + Math.floor(level / 3));
  const types = [...new Set([roster[Math.floor(r(1) * reach)], roster[Math.floor(r(2) * reach)], roster[Math.min(roster.length - 1, reach - 1)]])].slice(0, 1 + Math.floor(r(3) * 3));
  const army: Stack[] = types.map((u) => ({ unit: u, count: 1 }));
  for (let i = 0; i < 400 && powerLevel(army) < level; i++) {
    const s = army[i % army.length];
    s.count += Math.max(1, Math.round(6 / UNITS[s.unit].tier));
  }
  return army;
}

export const BANDS: BandDef[] = (() => {
  const out: BandDef[] = BOSSES.map((b) => ({ ...b, gold: 300 * powerLevel(b.army), itemChance: 1 }));
  const taken: { x: number; z: number }[] = [...LANDMARKS, ...out];
  BIOMES.forEach((bio, bi) => {
    const per = bio.id === 'heartland' ? 8 : 9;
    const spots = scatter(1000 + bi, per, (x, z) => biomeAt(x, z) === bio.id && dry(x, z) && awayFromSites(x, z, 26), 18, taken);
    spots.forEach((p, i) => {
      const dist = Math.hypot(p.x - HOME.x, p.z - HOME.z);
      const r = (k: number) => hash(p.x * 7 + k, p.z * 13 + i, 777);
      const level = Math.max(2, Math.round(1 + dist / 16 + r(9) * 3));
      const army = buildArmy(bio.roster, level, r);
      out.push({ id: `${bio.id}-${i}`, name: BAND_NAMES[army[0].unit] ?? 'War-band', x: p.x, z: p.z, biome: bio.id, army, gold: Math.round(25 * Math.pow(level, 1.35)), itemChance: Math.min(0.5, 0.06 + level * 0.015) });
      taken.push(p);
    });
  });
  return out;
})();

export const bandLevel = (b: BandDef) => powerLevel(b.army);

// ---------- wildlife ----------

export interface Critter { id: string; kind: string; x: number; z: number }
export const WILDLIFE: Critter[] = BIOMES.flatMap((bio, bi) =>
  bio.wildlife.length ? scatter(2000 + bi, 16, (x, z) => biomeAt(x, z) === bio.id && dry(x, z) && awayFromSites(x, z, 16), 10)
    .map((p, i) => ({ id: `${bio.id}-w${i}`, kind: bio.wildlife[i % bio.wildlife.length], x: p.x, z: p.z })) : []);

// ---------- trees ----------

export function treeAt(x: number, z: number): boolean {
  const h = heightAt(x, z);
  if (h <= WATER_LEVEL + 0.3 || !awayFromSites(x, z, 24)) return false;
  const b = biomeAt(x, z);
  const density = { heartland: 0.012, darkwood: 0.11, fens: 0.025, frost: h > 11 ? 0.004 : 0.04, barrens: 0.012, ashlands: 0.02 }[b];
  return hash(x, z, 101) < density * (0.5 + valueNoise(x, z, 20, 55));
}

// ---------- treasure ----------

export interface Treasure { id: string; x: number; z: number; kind: 'gold' | 'chest'; gold: number; rarity?: Rarity }

export const TREASURES: Treasure[] = (() => {
  const spots = scatter(555, 70, (x, z) => dry(x, z) && awayFromSites(x, z, 18), 14, [...LANDMARKS, ...BANDS]);
  // chests are very rare: only 8 in the whole realm, the rest are coin purses
  return spots.map((p, i) => i % 9 === 4 && i < 72
    ? { id: `t${i}`, x: p.x, z: p.z, kind: 'chest' as const, gold: 150, rarity: (hash(i, 4, 555) < 0.35 ? 'epic' : 'rare') as Rarity }
    : { id: `t${i}`, x: p.x, z: p.z, kind: 'gold' as const, gold: 40 + Math.floor(hash(i, 5, 555) * 16) * 10 + Math.floor(Math.hypot(p.x - HOME.x, p.z - HOME.z) / 2) });
})();

/** Exploration: the first visit to each 32x32 area gives experience. */
export const REGION = 32;
export const regionId = (x: number, z: number) => `${Math.floor(x / REGION)}:${Math.floor(z / REGION)}`;
export const REGION_XP = 30;

export const STARTING_ARMY: Stack[] = [{ unit: 'militia', count: 20 }, { unit: 'spearman', count: 8 }, { unit: 'archer', count: 6 }];
export const STARTING_GOLD = 300;

// World definition shared by client and server: map size, terrain, kingdoms.
import { recipe } from './cards';

export const WORLD_SIZE = 160; // blocks per side
export const WATER_LEVEL = 3;

export interface KingdomDef {
  id: string;
  name: string;
  ruler: string;
  x: number; // castle centre (block coords)
  z: number;
  color: number;
  skill: number; // AI skill 0..1
  deck: string[];
  motto: string;
}

export const HOME = { x: 80, z: 80 };

export const KINGDOMS: KingdomDef[] = [
  {
    id: 'ashford', name: 'Ashford', ruler: 'King Aldric the Mild', x: 42, z: 56, color: 0x3f7a3a, skill: 0.25,
    motto: 'A farmer\u2019s kingdom with more pitchforks than swords.',
    deck: recipe({ levy: 3, footman: 4, shield: 2, banner: 2, archer: 3, ranger: 2, engineer: 2, catapult: 1, priest: 1, mud: 1, clear: 1 }),
  },
  {
    id: 'greywater', name: 'Greywater', ruler: 'Queen Maren of the Fens', x: 118, z: 48, color: 0x3a6fa8, skill: 0.45,
    motto: 'Fog rolls off the marsh, and their archers know the way through.',
    deck: recipe({ footman: 3, shield: 2, archer: 3, ranger: 3, xbow: 2, drummer: 1, marksman: 1, priest: 1, ballista: 1, fog: 2, decree: 1, clear: 1 }),
  },
  {
    id: 'stonehelm', name: 'Stonehelm', ruler: 'King Borin Ironjaw', x: 122, z: 118, color: 0x7a7a82, skill: 0.6,
    motto: 'Walls of granite, engines of war.',
    deck: recipe({ footman: 3, shield: 3, knight: 2, xbow: 2, engineer: 3, catapult: 2, ballista: 2, priest: 1, storm: 1, decree: 1, plague: 1 }),
  },
  {
    id: 'redmarch', name: 'Redmarch', ruler: 'Lady Seren Blackthorn', x: 44, z: 118, color: 0xa83232, skill: 0.75,
    motto: 'Cavalry that never stops charging.',
    deck: recipe({ banner: 2, footman: 2, knight: 4, champion: 1, turncoat: 2, archer: 2, xbow: 2, drummer: 1, catapult: 1, priest: 1, mud: 1, decree: 1, plague: 1 }),
  },
  {
    id: 'highcrown', name: 'Highcrown', ruler: 'Emperor Valerian IV', x: 80, z: 22, color: 0x8a4fb0, skill: 0.9,
    motto: 'The oldest throne, and the hardest to take.',
    deck: recipe({ footman: 2, shield: 2, banner: 1, knight: 3, champion: 1, turncoat: 1, ranger: 3, marksman: 1, drummer: 1, catapult: 2, ballista: 1, priest: 2, decree: 1, plague: 1, clear: 1 }),
  },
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

/** Integer block height of the ground column at (x, z). */
export function heightAt(x: number, z: number): number {
  const n = valueNoise(x, z, 28, 7) * 0.6 + valueNoise(x, z, 12, 13) * 0.3 + valueNoise(x, z, 5, 29) * 0.1;
  let h = 1 + n * 13;
  // Flatten a plateau around every castle so it sits on level ground.
  for (const s of sites) {
    const d = Math.hypot(x - s.x, z - s.z);
    if (d < 18) {
      const t = Math.max(0, (d - 11) / 7);
      h = 6 * (1 - t) + h * t;
    }
  }
  // Sink the map edges into the sea.
  const edge = Math.min(x, z, WORLD_SIZE - 1 - x, WORLD_SIZE - 1 - z);
  if (edge < 10) h = h * (edge / 10) + 0.5 * (1 - edge / 10);
  return Math.max(0, Math.floor(h));
}

export type Biome = 'grass' | 'sand' | 'stone' | 'snow';
export function biomeAt(x: number, z: number, h = heightAt(x, z)): Biome {
  if (h <= WATER_LEVEL) return 'sand';
  if (h >= 12) return 'snow';
  if (h >= 10) return 'stone';
  return 'grass';
}

/** Deterministic tree placement. */
export function treeAt(x: number, z: number): boolean {
  const h = heightAt(x, z);
  if (biomeAt(x, z, h) !== 'grass') return false;
  for (const s of sites) if (Math.hypot(x - s.x, z - s.z) < 21) return false;
  return hash(x, z, 101) < 0.025 + valueNoise(x, z, 20, 55) * 0.05;
}

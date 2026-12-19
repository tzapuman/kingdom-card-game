// The player's saved progress: level, gold, army, backpack, and what they've found.
import { heroStats, levelFromXp, MAX_STACKS, ITEMS, type Slot, type Stack } from '../../shared/units';
import { STARTING_ARMY, STARTING_GOLD } from '../../shared/world';

export interface Progress {
  version: 2;
  name: string;
  color: number;
  xp: number;
  gold: number;
  army: Stack[];
  backpack: string[];
  equipped: Partial<Record<Slot, string>>;
  bands: string[];       // defeated roaming bands
  looted: string[];      // treasure collected
  landmarks: string[];   // landmarks discovered
  regions: string[];     // map regions explored
  conquered: string[];   // kingdoms taken by this player
  pos?: { x: number; z: number };
}

const KEY = (name: string) => `kcg-save-${name.toLowerCase()}`;

export function load(name: string, color: number): Progress {
  try {
    const raw = localStorage.getItem(KEY(name));
    if (raw) {
      const p = JSON.parse(raw) as Omit<Progress, 'version'> & { version: number };
      if (p.version === 2) return { ...(p as Progress), color };
      // the realm doubled in size: keep the king, forget old map positions
      if (p.version === 1) return { ...(p as Progress), version: 2, color, pos: undefined, looted: [], regions: [], bands: [] };
    }
  } catch { /* fresh start */ }
  return { version: 2, name, color, xp: 0, gold: STARTING_GOLD, army: STARTING_ARMY.map((s) => ({ ...s })), backpack: ['rusty_sword'], equipped: {}, bands: [], looted: [], landmarks: [], regions: [], conquered: [] };
}

export function save(p: Progress) { try { localStorage.setItem(KEY(p.name), JSON.stringify(p)); } catch { /* storage off */ } }

export const level = (p: Progress) => levelFromXp(p.xp);
export const hero = (p: Progress) => heroStats(level(p), p.equipped);

/** Add experience (with item bonuses). Returns levels gained. */
export function gainXp(p: Progress, amount: number): { gained: number; amount: number } {
  const before = level(p);
  const amt = Math.round(amount * (1 + hero(p).xpBonus / 100));
  p.xp += amt;
  return { gained: level(p) - before, amount: amt };
}

export function gainGold(p: Progress, amount: number): number {
  const amt = Math.round(amount * (1 + hero(p).goldBonus / 100));
  p.gold += amt;
  return amt;
}

/** Add soldiers, merging with an existing stack of the same type. Returns false if no free slot. */
export function addTroops(p: Progress, unit: string, count: number): boolean {
  const s = p.army.find((a) => a.unit === unit);
  if (s) { s.count += count; return true; }
  if (p.army.length >= MAX_STACKS) return false;
  p.army.push({ unit, count });
  return true;
}

export function equip(p: Progress, itemId: string) {
  const it = ITEMS[itemId];
  const i = p.backpack.indexOf(itemId);
  if (!it || i < 0) return;
  p.backpack.splice(i, 1);
  const old = p.equipped[it.slot];
  if (old) p.backpack.push(old);
  p.equipped[it.slot] = itemId;
}

export function unequip(p: Progress, slot: Slot) {
  const old = p.equipped[slot];
  if (!old) return;
  delete p.equipped[slot];
  p.backpack.push(old);
}

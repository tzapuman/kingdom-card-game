// Heroes-style tactical battle on a hex grid. Pure and seeded, shared by client and server.
//
// Each side is an army of stacks (a unit type + a count). Every round, stacks act in order of
// speed: move, strike in melee (the target strikes back once per round), shoot, wait or defend.
// Before every activation the commander must pick one of three command cards (a buff on an
// ally or a debuff on an enemy). Once per round the commander may also play a tactic card.

import { UNITS, TACTICS, COMMANDS, boonPower, type Stack, type UnitType } from './units';

export const COLS = 13;
export const ROWS = 9;

export type Side = 0 | 1;
export interface Hex { x: number; y: number }

export interface Effects { atk: number; def: number; spd: number; spdMul: number; bless: boolean; curse: boolean; dmgMul: number; noRet: boolean; extraRet: number; fear: boolean; until: number; label?: string }

export interface BStack {
  id: number;
  side: Side;
  unit: string;
  count: number;
  startCount: number;
  hpLeft: number;       // hit points of the top soldier
  x: number;
  y: number;
  shots: number;
  retLeft: number;      // counter-attacks left this round
  defending: boolean;
  waited: boolean;
  fx: Effects[];
}

export interface Commander { name: string; attack: number; defense: number; speed: number; level: number; hand: string[]; played: boolean; commands: string[] }

export interface BattleEvent {
  kind: 'command' | 'move' | 'melee' | 'retaliate' | 'shoot' | 'damage' | 'death' | 'tactic' | 'heal' | 'round' | 'wait' | 'defend' | 'end';
  stack?: number;
  target?: number;
  path?: Hex[];
  amount?: number;
  killed?: number;
  text: string;
}

export interface BattleState {
  stacks: BStack[];
  obstacles: Hex[];
  cmd: [Commander, Commander];
  round: number;
  queue: number[];      // stack ids still to act this round, in order
  active: number | null;
  offer: string[];      // command cards offered to the active stack's commander
  commanded: boolean;   // has the active stack's command been chosen?
  winner: Side | null;
  seed: number;
  log: string[];
}

export type Action =
  | { type: 'command'; card: string; target: number }
  | { type: 'move'; to: Hex }
  | { type: 'melee'; target: number; from: Hex }
  | { type: 'shoot'; target: number }
  | { type: 'wait' }
  | { type: 'defend' }
  | { type: 'tactic'; side: Side; card: string; target?: number };

// ---------- helpers ----------

function rand(st: BattleState) {
  let t = (st.seed = (st.seed + 0x6d2b79f5) | 0);
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

export const unitOf = (s: BStack): UnitType => UNITS[s.unit];
const key = (h: Hex) => h.y * COLS + h.x;
export const inBounds = (h: Hex) => h.x >= 0 && h.y >= 0 && h.x < COLS && h.y < ROWS;

// "odd-r" offset layout: odd rows are shifted half a hex to the right.
function toCube(h: Hex) { const q = h.x - (h.y - (h.y & 1)) / 2; return { q, r: h.y, s: -q - h.y }; }
export function hexDist(a: Hex, b: Hex) { const A = toCube(a), B = toCube(b); return Math.max(Math.abs(A.q - B.q), Math.abs(A.r - B.r), Math.abs(A.s - B.s)); }
export function neighbors(h: Hex): Hex[] {
  const odd = h.y & 1;
  const d = odd ? [[1, 0], [-1, 0], [0, -1], [1, -1], [0, 1], [1, 1]] : [[1, 0], [-1, 0], [-1, -1], [0, -1], [-1, 1], [0, 1]];
  return d.map(([dx, dy]) => ({ x: h.x + dx, y: h.y + dy })).filter(inBounds);
}

export const alive = (st: BattleState) => st.stacks.filter((s) => s.count > 0);
export const stackAt = (st: BattleState, h: Hex) => st.stacks.find((s) => s.count > 0 && s.x === h.x && s.y === h.y);
export const getStack = (st: BattleState, id: number) => st.stacks.find((s) => s.id === id)!;
const isObstacle = (st: BattleState, h: Hex) => st.obstacles.some((o) => o.x === h.x && o.y === h.y);

export function fxSum(s: BStack) {
  const r = { atk: 0, def: 0, spd: 0, spdMul: 1, bless: false, curse: false, dmgMul: 1, noRet: false, extraRet: 0, fear: false };
  for (const f of s.fx) {
    r.atk += f.atk; r.def += f.def; r.spd += f.spd; r.spdMul *= f.spdMul; r.bless ||= f.bless; r.curse ||= f.curse;
    r.dmgMul *= f.dmgMul; r.noRet ||= f.noRet; r.extraRet += f.extraRet; r.fear ||= f.fear;
  }
  return r;
}

const FX0: Omit<Effects, 'until'> = { atk: 0, def: 0, spd: 0, spdMul: 1, bless: false, curse: false, dmgMul: 1, noRet: false, extraRet: 0, fear: false };
const mkfx = (o: Partial<Effects>, until: number): Effects => ({ ...FX0, until, ...o });

/** Can this stack strike back right now? */
export const canRetaliate = (s: BStack) => s.retLeft > 0 && !fxSum(s).fear;
/** Do this stack's attacks go unanswered? */
export const unanswered = (s: BStack) => !!unitOf(s).noRetaliation || fxSum(s).noRet;

export function speedOf(st: BattleState, s: BStack) {
  const f = fxSum(s);
  return Math.max(1, Math.round((unitOf(s).speed + f.spd + st.cmd[s.side].speed) * f.spdMul));
}

// ---------- setup ----------

export interface ArmySetup { name: string; attack: number; defense: number; speed?: number; level: number; army: Stack[]; tactics: string[]; commands?: string[]; boon?: { stack: number; id: string } }

export function createBattle(a: ArmySetup, b: ArmySetup, seed = Date.now()): BattleState {
  const st: BattleState = {
    stacks: [], obstacles: [], round: 0, queue: [], active: null, offer: [], commanded: true, winner: null, seed: seed | 0, log: [],
    cmd: [
      { name: a.name, attack: a.attack, defense: a.defense, speed: a.speed ?? 0, level: a.level, hand: [], played: false, commands: (a.commands ?? []).filter((c) => COMMANDS[c]) },
      { name: b.name, attack: b.attack, defense: b.defense, speed: b.speed ?? 0, level: b.level, hand: [], played: false, commands: (b.commands ?? []).filter((c) => COMMANDS[c]) },
    ],
  };
  let id = 1;
  ([a, b] as ArmySetup[]).forEach((side, si) => {
    const list = side.army.filter((s) => s.count > 0 && UNITS[s.unit]).slice(0, 7);
    // spread stacks down the side edge like Heroes does
    const rowsFor = [[4], [2, 6], [1, 4, 7], [0, 2, 6, 8], [0, 2, 4, 6, 8], [0, 1, 3, 5, 7, 8], [0, 1, 2, 4, 6, 7, 8]][list.length - 1] ?? [];
    list.forEach((s, i) => {
      const u = UNITS[s.unit];
      st.stacks.push({
        id: id++, side: si as Side, unit: s.unit, count: s.count, startCount: s.count, hpLeft: u.hp,
        x: si === 0 ? 0 : COLS - 1, y: rowsFor[i], shots: u.shots ?? 0, retLeft: 1, defending: false, waited: false, fx: [],
      });
    });
  });
  // the commander's blessing on one company, for the whole battle
  ([a, b] as ArmySetup[]).forEach((side, si) => {
    if (!side.boon) return;
    const st0 = st.stacks.filter((x) => x.side === si)[side.boon.stack];
    if (st0) applyBoon(st0, side.boon.id, side.level);
  });
  // a few rocks and stumps in the middle of the field
  const n = 3 + Math.floor(rand(st) * 4);
  for (let i = 0; i < n * 3 && st.obstacles.length < n; i++) {
    const h = { x: 3 + Math.floor(rand(st) * (COLS - 6)), y: Math.floor(rand(st) * ROWS) };
    if (!isObstacle(st, h)) st.obstacles.push(h);
  }
  // hand: up to 4 random known tactics each
  ([a, b] as ArmySetup[]).forEach((side, si) => {
    const pool = side.tactics.filter((t) => TACTICS[t]);
    for (let i = pool.length - 1; i > 0; i--) { const j = Math.floor(rand(st) * (i + 1)); [pool[i], pool[j]] = [pool[j], pool[i]]; }
    st.cmd[si].hand = pool.slice(0, 4);
  });
  newRound(st);
  return st;
}

export function applyBoon(s: BStack, id: string, level: number) {
  const n = boonPower(level), forever = 1e9;
  const label = id;
  switch (id) {
    case 'might': s.fx.push(mkfx({ atk: n, label }, forever)); break;
    case 'ward': s.fx.push(mkfx({ def: n, label }, forever)); break;
    case 'swift': s.fx.push(mkfx({ spd: 2, label }, forever)); break;
    case 'wrath': s.fx.push(mkfx({ dmgMul: 1.2, label }, forever)); break;
    case 'riposte': s.fx.push(mkfx({ extraRet: 1, label }, forever)); break;
    case 'unstoppable': s.fx.push(mkfx({ noRet: true, label }, forever)); break;
    case 'quiver': s.shots *= 2; s.fx.push(mkfx({ label }, forever)); break;
  }
}

function newRound(st: BattleState) {
  st.round++;
  for (const s of st.stacks) {
    s.defending = false;
    s.fx = s.fx.filter((f) => f.until >= st.round);
    s.retLeft = 1 + fxSum(s).extraRet;
  }
  st.cmd[0].played = st.cmd[1].played = false;
  st.queue = alive(st)
    .sort((p, q) => speedOf(st, q) - speedOf(st, p) || p.side - q.side || p.y - q.y)
    .map((s) => s.id);
  st.log.push(`Round ${st.round} begins.`);
  nextActive(st);
}

function nextActive(st: BattleState) {
  while (st.queue.length && getStack(st, st.queue[0]).count <= 0) st.queue.shift();
  if (!st.queue.length) { if (st.winner === null) newRound(st); return; }
  st.active = st.queue[0];
  offerCommands(st);
}

/** Deal three command cards to the commander of the stack about to act. */
function offerCommands(st: BattleState) {
  const side = getStack(st, st.active!).side;
  const pool = [...st.cmd[side].commands];
  for (let i = pool.length - 1; i > 0; i--) { const j = Math.floor(rand(st) * (i + 1)); [pool[i], pool[j]] = [pool[j], pool[i]]; }
  const buff = pool.find((c) => COMMANDS[c].kind === 'buff'), debuff = pool.find((c) => COMMANDS[c].kind === 'debuff');
  const pick = [buff, debuff, ...pool].filter((c, i, a): c is string => !!c && a.indexOf(c) === i).slice(0, 3);
  st.offer = pick;
  st.commanded = pick.length === 0;
}

export function commandTargets(st: BattleState, card: string): number[] {
  const c = COMMANDS[card];
  if (!c || st.active === null) return [];
  const side = getStack(st, st.active).side;
  return alive(st).filter((s) => (c.kind === 'buff') === (s.side === side)).map((s) => s.id);
}

// ---------- movement ----------

/** Hexes the stack can reach this turn, with the path to each. */
export function reachable(st: BattleState, s: BStack): Map<number, Hex[]> {
  const sp = speedOf(st, s);
  const out = new Map<number, Hex[]>();
  const start: Hex = { x: s.x, y: s.y };
  out.set(key(start), [start]);
  if (unitOf(s).flying) {
    for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
      const h = { x, y };
      if (hexDist(start, h) <= sp && !stackAt(st, h) && !isObstacle(st, h)) out.set(key(h), [start, h]);
    }
    return out;
  }
  let frontier = [start];
  for (let step = 0; step < sp; step++) {
    const next: Hex[] = [];
    for (const h of frontier) for (const n of neighbors(h)) {
      if (out.has(key(n)) || isObstacle(st, n) || stackAt(st, n)) continue;
      out.set(key(n), [...out.get(key(h))!, n]);
      next.push(n);
    }
    frontier = next;
  }
  return out;
}

const adjacentEnemy = (st: BattleState, s: BStack) => neighbors(s).some((n) => { const o = stackAt(st, n); return o && o.side !== s.side; });
export const canShoot = (st: BattleState, s: BStack) => s.shots > 0 && !adjacentEnemy(st, s);

/** For each enemy reachable in melee, the hexes you could strike from. */
export function meleeOptions(st: BattleState, s: BStack): Map<number, Hex[]> {
  const reach = reachable(st, s);
  const res = new Map<number, Hex[]>();
  for (const e of alive(st)) {
    if (e.side === s.side) continue;
    const from = neighbors(e).filter((n) => reach.has(key(n)));
    if (from.length) res.set(e.id, from);
  }
  return res;
}

// ---------- combat ----------

function attackPower(st: BattleState, s: BStack) { return unitOf(s).attack + st.cmd[s.side].attack + fxSum(s).atk; }
function defensePower(st: BattleState, s: BStack) {
  const d = unitOf(s).defense + st.cmd[s.side].defense + fxSum(s).def;
  return s.defending ? Math.ceil(d * 1.3) : d;
}

/** Expected (or rolled) damage from attacker to defender. */
export function damageRoll(st: BattleState, a: BStack, d: BStack, ranged: boolean, roll = true): number {
  const u = unitOf(a), f = fxSum(a);
  const lo = u.dmg[0], hi = u.dmg[1];
  let per = f.bless ? hi : f.curse ? lo : roll ? lo + rand(st) * (hi - lo + 1) - 0.5 : (lo + hi) / 2;
  per = Math.max(lo, Math.min(hi, per));
  let base = per * a.count * f.dmgMul;
  const diff = attackPower(st, a) - defensePower(st, d);
  const mult = diff >= 0 ? Math.min(4, 1 + 0.05 * diff) : Math.max(0.3, 1 + 0.025 * diff);
  base *= mult;
  if (ranged && hexDist(a, d) > 7) base *= 0.5;                 // long range
  if (!ranged && u.shots) base *= 0.5;                         // shooters are poor brawlers
  return Math.max(1, Math.round(base));
}

const totalHp = (s: BStack) => (s.count - 1) * unitOf(s).hp + s.hpLeft;

function hurt(st: BattleState, s: BStack, dmg: number, ev: BattleEvent[]) {
  const before = s.count;
  const left = totalHp(s) - dmg;
  const hp = unitOf(s).hp;
  if (left <= 0) { s.count = 0; s.hpLeft = 0; }
  else { s.count = Math.ceil(left / hp); s.hpLeft = left - (s.count - 1) * hp; }
  const killed = before - s.count;
  ev.push({ kind: 'damage', target: s.id, amount: dmg, killed, text: `${unitOf(s).name} take ${dmg} damage${killed ? `, ${killed} fall` : ''}.` });
  if (s.count <= 0) ev.push({ kind: 'death', target: s.id, text: `The ${unitOf(s).name} are wiped out.` });
}

function strike(st: BattleState, a: BStack, d: BStack, kind: 'melee' | 'retaliate' | 'shoot', ev: BattleEvent[]) {
  const dmg = damageRoll(st, a, d, kind === 'shoot');
  ev.push({ kind, stack: a.id, target: d.id, text: `${a.count} ${unitOf(a).name} ${kind === 'shoot' ? 'shoot' : kind === 'retaliate' ? 'strike back at' : 'attack'} ${unitOf(d).name}.` });
  hurt(st, d, dmg, ev);
}

// ---------- tactics ----------

export function tacticTargets(st: BattleState, side: Side, card: string): number[] | 'none' {
  const t = TACTICS[card];
  if (!t) return [];
  if (t.target === 'allAllies' || t.target === 'allEnemies') return 'none';
  return alive(st).filter((s) => (t.target === 'ally') === (s.side === side)).map((s) => s.id);
}

export function canPlayTactic(st: BattleState, side: Side, card: string) {
  const c = st.cmd[side];
  return st.winner === null && !c.played && c.hand.includes(card) && st.active !== null && getStack(st, st.active).side === side;
}

function playTactic(st: BattleState, side: Side, card: string, targetId: number | undefined, ev: BattleEvent[]) {
  const c = st.cmd[side], lvl = c.level;
  const tgt = targetId !== undefined ? getStack(st, targetId) : undefined;
  const fx = (o: Partial<Effects>, rounds = 0): Effects => mkfx({ label: card, ...o }, st.round + rounds);
  c.played = true;
  c.hand = c.hand.filter((h) => h !== card);
  ev.push({ kind: 'tactic', stack: tgt?.id, text: `${c.name} plays ${TACTICS[card].name}${tgt ? ` on ${unitOf(tgt).name}` : ''}.` });
  switch (card) {
    case 'bless': tgt!.fx.push(fx({ bless: true })); break;
    case 'curse': tgt!.fx.push(fx({ curse: true })); break;
    case 'shieldwall': tgt!.fx.push(fx({ def: 8 }, 1)); break;
    case 'haste': tgt!.fx.push(fx({ spd: 3 }, 1)); break;
    case 'slow': tgt!.fx.push(fx({ spdMul: 0.5 }, 1)); break;
    case 'warcry': for (const s of alive(st)) if (s.side === side) s.fx.push(fx({ atk: 4 })); break;
    case 'holyfire': hurt(st, tgt!, 40 + 12 * lvl, ev); break;
    case 'volley': for (const s of alive(st)) if (s.side !== side) hurt(st, s, 15 + 5 * lvl, ev); break;
    case 'mend': {
      const s = tgt!, hp = unitOf(s).hp;
      const cap = s.startCount * hp;
      const now = totalHp(s), heal = Math.min(cap - now, 60 + 15 * lvl);
      const left = now + heal;
      s.count = Math.ceil(left / hp); s.hpLeft = left - (s.count - 1) * hp;
      ev.push({ kind: 'heal', target: s.id, amount: heal, text: `${unitOf(s).name} recover ${heal} hp.` });
      break;
    }
  }
}

// ---------- commands ----------

function applyCommand(st: BattleState, card: string, t: BStack, ev: BattleEvent[]) {
  const side = getStack(st, st.active!).side;
  const lvl = st.cmd[side].level, r = st.round, label = card;
  const c = COMMANDS[card];
  ev.push({ kind: 'command', stack: st.active!, target: t.id, text: `${st.cmd[side].name}: ${c.name} on ${unitOf(t).name}.` });
  // the same command on the same company refreshes rather than stacks
  t.fx = t.fx.filter((f) => f.label !== card);
  switch (card) {
    case 'rally': t.fx.push(mkfx({ atk: 3, label }, r)); break;
    case 'brace': t.fx.push(mkfx({ def: 3, label }, r)); break;
    case 'weaken': t.fx.push(mkfx({ atk: -3, label }, r)); break;
    case 'expose': t.fx.push(mkfx({ def: -3, label }, r)); break;
    case 'march': t.fx.push(mkfx({ spd: 2, label }, r)); break;
    case 'hobble': t.fx.push(mkfx({ spd: -2, label }, r)); break;
    case 'bless': t.fx.push(mkfx({ bless: true, label }, r)); break;
    case 'hush': t.fx.push(mkfx({ curse: true, label }, r)); break;
    case 'terror': t.fx.push(mkfx({ fear: true, label }, r)); break;
    case 'fury': t.fx.push(mkfx({ dmgMul: 1.25, label }, r)); break;
    case 'smite': hurt(st, t, 6 + 3 * lvl, ev); break;
    case 'mend': heal(t, 10 + 5 * lvl, ev); break;
  }
}

function heal(s: BStack, amount: number, ev: BattleEvent[]) {
  const hp = unitOf(s).hp;
  const now = totalHp(s), add = Math.min(s.startCount * hp - now, amount);
  if (add <= 0) { ev.push({ kind: 'heal', target: s.id, amount: 0, text: `${unitOf(s).name} are already at full strength.` }); return; }
  const left = now + add;
  s.count = Math.ceil(left / hp); s.hpLeft = left - (s.count - 1) * hp;
  ev.push({ kind: 'heal', target: s.id, amount: add, text: `${unitOf(s).name} recover ${add} hp.` });
}

// ---------- turn flow ----------

export function legal(st: BattleState, a: Action): boolean {
  if (st.winner !== null || st.active === null) return false;
  const s = getStack(st, st.active);
  if (a.type === 'command') return !st.commanded && st.offer.includes(a.card) && commandTargets(st, a.card).includes(a.target);
  if (a.type !== 'tactic' && !st.commanded) return false;
  switch (a.type) {
    case 'tactic': {
      if (!canPlayTactic(st, a.side, a.card)) return false;
      const t = tacticTargets(st, a.side, a.card);
      return t === 'none' || (a.target !== undefined && t.includes(a.target));
    }
    case 'move': return !(a.to.x === s.x && a.to.y === s.y) && reachable(st, s).has(key(a.to));
    case 'melee': {
      const opts = meleeOptions(st, s).get(a.target);
      return !!opts?.some((h) => h.x === a.from.x && h.y === a.from.y);
    }
    case 'shoot': { const t = getStack(st, a.target); return canShoot(st, s) && !!t && t.count > 0 && t.side !== s.side; }
    case 'wait': return st.queue.length > 1 && !s.waited;
    case 'defend': return true;
  }
}

/** Apply an action. Returns what happened, for the renderer to animate. */
export function act(st: BattleState, a: Action): BattleEvent[] {
  if (!legal(st, a)) return [];
  const ev: BattleEvent[] = [];
  const s = getStack(st, st.active!);
  if (a.type === 'command') {
    applyCommand(st, a.card, getStack(st, a.target), ev);
    st.commanded = true;
    finishCheck(st, ev);
    st.log.push(...ev.map((e) => e.text));
    return ev;
  }
  if (a.type === 'tactic') {
    playTactic(st, a.side, a.card, a.target, ev);
    finishCheck(st, ev);
    if (st.winner === null && getStack(st, st.active!).count <= 0) { st.queue.shift(); nextActive(st); }
    st.log.push(...ev.map((e) => e.text));
    return ev;
  }
  switch (a.type) {
    case 'move': {
      const path = reachable(st, s).get(key(a.to))!;
      s.x = a.to.x; s.y = a.to.y;
      ev.push({ kind: 'move', stack: s.id, path, text: `${unitOf(s).name} advance.` });
      break;
    }
    case 'melee': {
      const t = getStack(st, a.target);
      if (a.from.x !== s.x || a.from.y !== s.y) {
        const path = reachable(st, s).get(key(a.from))!;
        s.x = a.from.x; s.y = a.from.y;
        ev.push({ kind: 'move', stack: s.id, path, text: `${unitOf(s).name} charge.` });
      }
      strike(st, s, t, 'melee', ev);
      if (t.count > 0 && canRetaliate(t) && !unanswered(s)) { t.retLeft--; strike(st, t, s, 'retaliate', ev); }
      if (unitOf(s).doubleAttack && s.count > 0 && t.count > 0) strike(st, s, t, 'melee', ev);
      break;
    }
    case 'shoot': {
      const t = getStack(st, a.target);
      s.shots--;
      strike(st, s, t, 'shoot', ev);
      break;
    }
    case 'wait':
      s.waited = true;
      st.queue.push(st.queue.shift()!);
      ev.push({ kind: 'wait', stack: s.id, text: `${unitOf(s).name} wait.` });
      st.log.push(...ev.map((e) => e.text));
      nextActive(st);
      return ev;
    case 'defend':
      s.defending = true;
      ev.push({ kind: 'defend', stack: s.id, text: `${unitOf(s).name} hold their ground.` });
      break;
  }
  s.waited = false;
  st.queue.shift();
  finishCheck(st, ev);
  st.log.push(...ev.map((e) => e.text));
  if (st.winner === null) {
    const r = st.round;
    nextActive(st);
    if (st.round !== r) ev.push({ kind: 'round', text: `Round ${st.round}.` });
  }
  return ev;
}

function finishCheck(st: BattleState, ev: BattleEvent[]) {
  for (const side of [0, 1] as Side[]) {
    if (!alive(st).some((s) => s.side === side)) {
      st.winner = (1 - side) as Side;
      st.active = null;
      ev.push({ kind: 'end', text: `${st.cmd[st.winner].name} is victorious!` });
      return;
    }
  }
}

/** Surviving army of one side, in the shape the overworld uses. */
export function survivors(st: BattleState, side: Side): Stack[] {
  return st.stacks.filter((s) => s.side === side && s.count > 0).map((s) => ({ unit: s.unit, count: s.count }));
}

export function losses(st: BattleState, side: Side): { unit: string; lost: number }[] {
  return st.stacks.filter((s) => s.side === side && s.startCount > s.count).map((s) => ({ unit: s.unit, lost: s.startCount - s.count }));
}

// ---------- AI ----------

const stackValue = (s: BStack) => unitOf(s).hp * unitOf(s).tier;

/** Pick an action for whoever is active. Also used for the player's Auto button. */
export function chooseAction(st: BattleState): Action {
  if (!st.commanded) return chooseCommand(st);
  return chooseMove(st);
}

/** Pick the command card that best supports what this stack is about to do. */
export function chooseCommand(st: BattleState): Action {
  const s = getStack(st, st.active!);
  const side = s.side;
  const probe = structuredClone(st);
  probe.commanded = true;
  const plan = chooseMove(probe, false);
  const tgt = plan.type === 'melee' || plan.type === 'shoot' ? getStack(st, plan.target) : null;
  const attacking = !!tgt;
  const foes = alive(st).filter((o) => o.side !== side), mine = alive(st).filter((o) => o.side === side);
  const threat = foes.slice().sort((p, q) => damageRoll(st, q, s, false, false) - damageRoll(st, p, s, false, false))[0];
  let best: { a: Action; v: number } | null = null;
  const consider = (card: string, target: BStack | undefined, v: number) => {
    if (!target || target.count <= 0) return;
    if (!best || v > best.v) best = { a: { type: 'command', card, target: target.id }, v };
  };
  for (const card of st.offer) {
    switch (card) {
      case 'rally': consider(card, s, attacking ? 6 : 1); break;
      case 'fury': consider(card, s, attacking ? 7 : 1); break;
      case 'bless': consider(card, s, attacking ? 6.5 : 1); break;
      case 'brace': consider(card, s, attacking ? 2 : 5); break;
      case 'march': consider(card, s, plan.type === 'move' ? 5.5 : 1); break;
      case 'mend': { const w = mine.slice().sort((p, q) => p.count / p.startCount - q.count / q.startCount)[0]; consider(card, w, w && w.count < w.startCount * 0.8 ? 6.5 : 0.5); break; }
      case 'expose': consider(card, tgt ?? threat, tgt ? 6 : 2); break;
      case 'terror': consider(card, tgt ?? threat, tgt && plan.type === 'melee' && canRetaliate(tgt) && !unanswered(s) ? 7 : 1.5); break;
      case 'weaken': consider(card, threat, 4.5); break;
      case 'hush': consider(card, threat, 4); break;
      case 'hobble': { const fast = foes.slice().sort((p, q) => speedOf(st, q) - speedOf(st, p))[0]; consider(card, fast, 3); break; }
      case 'smite': { const t = foes.slice().sort((p, q) => totalHp(p) - totalHp(q))[0]; consider(card, t, t && totalHp(t) <= 6 + 3 * st.cmd[side].level ? 8 : 3.5); break; }
    }
  }
  if (best) return (best as { a: Action }).a;
  const card = st.offer[0], tg = commandTargets(st, card)[0];
  return { type: 'command', card, target: tg };
}

function chooseMove(st: BattleState, allowTactic = true): Action {
  const s = getStack(st, st.active!);
  const side = s.side;
  const foes = alive(st).filter((o) => o.side !== side);
  const killValue = (t: BStack, dmg: number) => Math.min(totalHp(t), dmg) / unitOf(t).hp * unitOf(t).tier * unitOf(t).hp;

  // Commander's tactic, once per round, when it is worth it.
  const c = st.cmd[side];
  if (allowTactic && !c.played && c.hand.length) {
    const biggest = foes.slice().sort((p, q) => stackValue(q) * q.count - stackValue(p) * p.count)[0];
    const mine = alive(st).filter((o) => o.side === side);
    const strongest = mine.slice().sort((p, q) => damageRoll(st, q, biggest, false, false) - damageRoll(st, p, biggest, false, false))[0];
    const wounded = mine.find((m) => m.count < m.startCount * 0.6);
    for (const card of c.hand) {
      if (card === 'holyfire' && biggest) return { type: 'tactic', side, card, target: biggest.id };
      if (card === 'volley' && foes.length >= 3) return { type: 'tactic', side, card };
      if (card === 'warcry' && mine.length >= 3) return { type: 'tactic', side, card };
      if (card === 'mend' && wounded) return { type: 'tactic', side, card, target: wounded.id };
      if (card === 'bless' && strongest && st.round > 1) return { type: 'tactic', side, card, target: strongest.id };
      if (card === 'slow' && biggest && speedOf(st, biggest) > 5) return { type: 'tactic', side, card, target: biggest.id };
      if (card === 'shieldwall' && st.round === 1) { const front = mine.find((m) => !unitOf(m).shots); if (front) return { type: 'tactic', side, card, target: front.id }; }
    }
  }

  if (canShoot(st, s)) {
    const t = foes.slice().sort((p, q) => killValue(q, damageRoll(st, s, q, true, false)) - killValue(p, damageRoll(st, s, p, true, false)))[0];
    if (t) return { type: 'shoot', target: t.id };
  }

  const opts = meleeOptions(st, s);
  let best: { a: Action; v: number } | null = null;
  for (const [tid, froms] of opts) {
    const t = getStack(st, tid);
    const dealt = damageRoll(st, s, t, false, false) * (unitOf(s).doubleAttack ? 2 : 1);
    const back = !canRetaliate(t) || unanswered(s) ? 0 : damageRoll(st, t, s, false, false) * 0.5;
    const v = killValue(t, dealt) - killValue(s, back);
    // stand on the hex that keeps us furthest from other enemies
    const from = froms.slice().sort((p, q) => foes.filter((f) => hexDist(f, p) <= 1).length - foes.filter((f) => hexDist(f, q) <= 1).length)[0];
    if (!best || v > best.v) best = { a: { type: 'melee', target: tid, from }, v };
  }
  if (best) return best.a;

  // Shooters with no shots left, or nobody in reach: close the distance (shooters hang back).
  if (unitOf(s).shots && s.shots > 0) return { type: 'defend' };
  const reach = [...reachable(st, s).values()].map((p) => p[p.length - 1]);
  const target = reach.sort((p, q) => Math.min(...foes.map((f) => hexDist(p, f))) - Math.min(...foes.map((f) => hexDist(q, f))))[0];
  if (target && (target.x !== s.x || target.y !== s.y)) return { type: 'move', to: target };
  return { type: 'defend' };
}

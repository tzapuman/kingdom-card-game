// Battle rules engine. Pure and deterministic (seeded), so the server can
// later run or validate battles exactly as the client does.

import { CARDS, card, ROWS, SLOTS_PER_ROW, type Row, type UnitDef } from './cards';

export type SideId = 0 | 1;

export interface CardInst { uid: number; def: string }
export interface BoardUnit { uid: number; def: string; dmg: number }

export interface Side {
  name: string;
  deck: CardInst[];
  hand: CardInst[];
  discard: CardInst[];
  rows: Record<Row, BoardUnit[]>;
  decree: Record<Row, boolean>;
  passed: boolean;
  lives: number;
}

export interface BattleState {
  sides: [Side, Side];
  weather: Record<Row, boolean>;
  turn: SideId;
  round: number;
  winner: SideId | 'draw' | null;
  rounds: { scores: [number, number]; winner: SideId | 'draw' }[];
  log: string[];
  seed: number;
  nextUid: number;
}

export type Target = { side: SideId; row: Row } | { side: 'field' };
export type Action = { type: 'play'; uid: number; target: Target } | { type: 'pass' };

export const START_HAND = 9;
export const DRAW_PER_ROUND = 2;
export const MAX_HAND = 10;
export const LIVES = 2;

// ---------- utilities ----------

function rand(st: BattleState): number {
  // mulberry32
  let t = (st.seed = (st.seed + 0x6d2b79f5) | 0);
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

function shuffle<T>(st: BattleState, a: T[]): T[] {
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand(st) * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

const other = (s: SideId): SideId => (s === 0 ? 1 : 0);
const emptyRows = <T>(f: () => T): Record<Row, T> => ({ melee: f(), ranged: f(), siege: f() });
const isUnit = (id: string): boolean => CARDS[id]?.kind === 'unit';
const unitDef = (id: string) => card(id) as UnitDef;

function draw(st: BattleState, side: SideId, n: number) {
  const s = st.sides[side];
  for (let i = 0; i < n && s.deck.length && s.hand.length < MAX_HAND; i++) s.hand.push(s.deck.pop()!);
}

// ---------- setup ----------

export function createBattle(names: [string, string], decks: [string[], string[]], seed = Date.now()): BattleState {
  const st: BattleState = {
    sides: [null as unknown as Side, null as unknown as Side],
    weather: emptyRows(() => false),
    turn: 0,
    round: 1,
    winner: null,
    rounds: [],
    log: [],
    seed: seed | 0,
    nextUid: 1,
  };
  ([0, 1] as SideId[]).forEach((i) => {
    st.sides[i] = {
      name: names[i],
      deck: shuffle(st, decks[i].map((def) => ({ uid: st.nextUid++, def }))),
      hand: [],
      discard: [],
      rows: emptyRows(() => []),
      decree: emptyRows(() => false),
      passed: false,
      lives: LIVES,
    };
    draw(st, i, START_HAND);
  });
  st.turn = rand(st) < 0.5 ? 0 : 1;
  st.log.push(`${st.sides[st.turn].name} moves first.`);
  return st;
}

// ---------- strength ----------

export function unitStrength(st: BattleState, side: SideId, row: Row, u: BoardUnit): number {
  const d = unitDef(u.def);
  if (d.ability === 'hero') return d.strength;
  const units = st.sides[side].rows[row];
  let v = Math.max(0, d.strength - u.dmg);
  if (st.weather[row] && d.ability !== 'guard') v = Math.min(v, 1);
  if (d.ability === 'bond') v *= units.filter((o) => o.def === u.def).length;
  v += units.filter((o) => o !== u && unitDef(o.def).ability === 'rally').length;
  const horned = st.sides[side].decree[row] || units.some((o) => o !== u && unitDef(o.def).ability === 'horn');
  if (horned) v *= 2;
  return v;
}

export const rowScore = (st: BattleState, side: SideId, row: Row): number =>
  st.sides[side].rows[row].reduce((a, u) => a + unitStrength(st, side, row, u), 0);

export const score = (st: BattleState, side: SideId): number => ROWS.reduce((a, r) => a + rowScore(st, side, r), 0);

// ---------- legality ----------

const hasRoom = (st: BattleState, side: SideId, row: Row) => st.sides[side].rows[row].length < SLOTS_PER_ROW;

export function legalTargets(st: BattleState, side: SideId, uid: number): Target[] {
  const c = st.sides[side].hand.find((h) => h.uid === uid);
  if (!c || st.winner !== null || st.turn !== side) return [];
  const d = card(c.def);
  if (d.kind === 'unit') {
    const tSide = d.ability === 'spy' ? other(side) : side;
    return hasRoom(st, tSide, d.row) ? [{ side: tSide, row: d.row }] : [];
  }
  if (d.ability === 'decree') return ROWS.filter((r) => !st.sides[side].decree[r]).map((row) => ({ side, row }));
  return [{ side: 'field' }];
}

export function legalActions(st: BattleState, side: SideId): Action[] {
  if (st.winner !== null || st.turn !== side) return [];
  const acts: Action[] = [{ type: 'pass' }];
  for (const h of st.sides[side].hand) for (const t of legalTargets(st, side, h.uid)) acts.push({ type: 'play', uid: h.uid, target: t });
  return acts;
}

// ---------- effects ----------

function strongestEnemy(st: BattleState, enemy: SideId, rows: Row[]) {
  let best: { row: Row; u: BoardUnit; v: number } | null = null;
  for (const row of rows)
    for (const u of st.sides[enemy].rows[row]) {
      if (unitDef(u.def).ability === 'hero') continue;
      const v = unitStrength(st, enemy, row, u);
      if (!best || v > best.v) best = { row, u, v };
    }
  return best;
}

function destroy(st: BattleState, side: SideId, row: Row, u: BoardUnit) {
  const s = st.sides[side];
  s.rows[row] = s.rows[row].filter((o) => o !== u);
  s.discard.push({ uid: u.uid, def: u.def });
}

function damage(st: BattleState, side: SideId, row: Row, u: BoardUnit, n: number) {
  u.dmg += n;
  const d = unitDef(u.def);
  st.log.push(`${d.name} takes ${n} damage.`);
  if (d.strength - u.dmg <= 0) {
    destroy(st, side, row, u);
    st.log.push(`${d.name} falls.`);
  }
}

/** Put a unit card onto the board and trigger its ability. `owner` is who played it. */
function deployUnit(st: BattleState, owner: SideId, inst: CardInst, depth = 0) {
  const d = unitDef(inst.def);
  const tSide = d.ability === 'spy' ? other(owner) : owner;
  if (!hasRoom(st, tSide, d.row)) {
    st.sides[owner].discard.push(inst);
    return;
  }
  st.sides[tSide].rows[d.row].push({ uid: inst.uid, def: inst.def, dmg: 0 });
  const enemy = other(owner);
  switch (d.ability) {
    case 'spy':
      draw(st, owner, 2);
      st.log.push(`${st.sides[owner].name}'s ${d.name} slips into enemy lines. +2 cards.`);
      break;
    case 'muster': {
      const me = st.sides[owner];
      const copies = me.deck.filter((c) => c.def === inst.def);
      for (const c of copies) {
        if (!hasRoom(st, owner, d.row)) break;
        me.deck = me.deck.filter((x) => x !== c);
        me.rows[d.row].push({ uid: c.uid, def: c.def, dmg: 0 });
      }
      if (copies.length) st.log.push(`${d.name} musters ${copies.length} more.`);
      break;
    }
    case 'volley': {
      const t = strongestEnemy(st, enemy, ['ranged']);
      if (t) damage(st, enemy, t.row, t.u, 2);
      break;
    }
    case 'pierce': {
      const t = strongestEnemy(st, enemy, ROWS);
      if (t) damage(st, enemy, t.row, t.u, 3);
      break;
    }
    case 'medic': {
      if (depth > 2) break;
      const me = st.sides[owner];
      const pool = me.discard.filter((c) => isUnit(c.def) && unitDef(c.def).ability !== 'hero');
      if (pool.length) {
        const pick = pool[Math.floor(rand(st) * pool.length)];
        me.discard = me.discard.filter((c) => c !== pick);
        st.log.push(`${d.name} revives ${unitDef(pick.def).name}.`);
        deployUnit(st, owner, pick, depth + 1);
      }
      break;
    }
  }
}

function playSpecial(st: BattleState, side: SideId, inst: CardInst, target: Target) {
  const d = card(inst.def);
  if (d.kind !== 'special') return;
  const me = st.sides[side];
  me.discard.push(inst);
  switch (d.ability) {
    case 'mud': st.weather.melee = true; break;
    case 'fog': st.weather.ranged = true; break;
    case 'storm': st.weather.siege = true; break;
    case 'clear': st.weather = emptyRows(() => false); break;
    case 'decree': if (target.side !== 'field') me.decree[target.row] = true; break;
    case 'plague': {
      let max = 0;
      const all: { side: SideId; row: Row; u: BoardUnit; v: number }[] = [];
      for (const sd of [0, 1] as SideId[])
        for (const row of ROWS)
          for (const u of st.sides[sd].rows[row]) {
            if (unitDef(u.def).ability === 'hero') continue;
            const v = unitStrength(st, sd, row, u);
            all.push({ side: sd, row, u, v });
            max = Math.max(max, v);
          }
      const victims = all.filter((a) => a.v === max && max > 0);
      victims.forEach((a) => destroy(st, a.side, a.row, a.u));
      if (victims.length) st.log.push(`Plague claims ${victims.map((a) => unitDef(a.u.def).name).join(', ')}.`);
      break;
    }
  }
}

// ---------- turn flow ----------

export function canAct(st: BattleState, side: SideId): boolean {
  return legalActions(st, side).some((a) => a.type === 'play');
}

export function apply(st: BattleState, side: SideId, action: Action): boolean {
  if (st.winner !== null || st.turn !== side) return false;
  const me = st.sides[side];
  if (action.type === 'pass') {
    me.passed = true;
    st.log.push(`${me.name} passes.`);
  } else {
    const legal = legalTargets(st, side, action.uid).some((t) => JSON.stringify(t) === JSON.stringify(action.target));
    if (!legal) return false;
    const inst = me.hand.find((h) => h.uid === action.uid)!;
    me.hand = me.hand.filter((h) => h !== inst);
    const d = card(inst.def);
    st.log.push(`${me.name} plays ${d.name}.`);
    if (d.kind === 'unit') deployUnit(st, side, inst);
    else playSpecial(st, side, inst, action.target);
  }
  advance(st);
  return true;
}

function advance(st: BattleState) {
  // Players who cannot do anything are passed automatically.
  for (const sd of [0, 1] as SideId[]) {
    const s = st.sides[sd];
    if (!s.passed && !anyPlayable(st, sd)) {
      s.passed = true;
      st.log.push(`${s.name} has no moves left and passes.`);
    }
  }
  const [a, b] = st.sides;
  if (a.passed && b.passed) return endRound(st);
  const next = other(st.turn);
  if (!st.sides[next].passed) st.turn = next;
}

function anyPlayable(st: BattleState, sd: SideId): boolean {
  const saved = st.turn;
  st.turn = sd;
  const ok = canAct(st, sd);
  st.turn = saved;
  return ok;
}

function endRound(st: BattleState) {
  const sc: [number, number] = [score(st, 0), score(st, 1)];
  const w: SideId | 'draw' = sc[0] === sc[1] ? 'draw' : sc[0] > sc[1] ? 0 : 1;
  st.rounds.push({ scores: sc, winner: w });
  if (w === 'draw') { st.sides[0].lives--; st.sides[1].lives--; st.log.push(`Round ${st.round} is a draw (${sc[0]}–${sc[1]}).`); }
  else { st.sides[other(w)].lives--; st.log.push(`${st.sides[w].name} wins round ${st.round} (${sc[0]}–${sc[1]}).`); }

  for (const s of st.sides) {
    for (const row of ROWS) {
      for (const u of s.rows[row]) s.discard.push({ uid: u.uid, def: u.def });
      s.rows[row] = [];
    }
    s.decree = emptyRows(() => false);
    s.passed = false;
  }
  st.weather = emptyRows(() => false);

  const [l0, l1] = [st.sides[0].lives, st.sides[1].lives];
  if (l0 <= 0 || l1 <= 0) {
    st.winner = l0 <= 0 && l1 <= 0 ? 'draw' : l0 <= 0 ? 1 : 0;
    st.log.push(st.winner === 'draw' ? 'The battle ends in a draw.' : `${st.sides[st.winner].name} wins the battle!`);
    return;
  }
  st.round++;
  draw(st, 0, DRAW_PER_ROUND);
  draw(st, 1, DRAW_PER_ROUND);
  // The loser of the round moves first; on a draw, alternate.
  st.turn = w === 'draw' ? other(st.turn) : other(w);
  // If someone starts the new round with nothing to play, resolve that now.
  for (const sd of [0, 1] as SideId[]) if (!anyPlayable(st, sd)) st.sides[sd].passed = true;
  if (st.sides[0].passed && st.sides[1].passed) return endRound(st);
  if (st.sides[st.turn].passed) st.turn = other(st.turn);
}

// ---------- AI ----------

const clone = (st: BattleState): BattleState => structuredClone(st);

/** A simple greedy opponent. `skill` 0..1 adds foresight about saving cards. */
export function chooseAction(st: BattleState, side: SideId, skill = 0.6): Action {
  const acts = legalActions(st, side);
  const foe = other(side);
  const me = st.sides[side], them = st.sides[foe];
  const diffNow = score(st, side) - score(st, foe);

  // Opponent has passed: win cheaply if possible, otherwise pass if hopeless or already ahead.
  if (them.passed) {
    if (diffNow > 0) return { type: 'pass' };
    let best: { a: Action; cost: number } | null = null;
    for (const a of acts) {
      if (a.type !== 'play') continue;
      const sim = clone(st);
      apply(sim, side, a);
      const d = sim.rounds.length > st.rounds.length ? -1 : score(sim, side) - score(sim, foe);
      const cost = cardValue(st, side, a.uid);
      if (d > 0 && (!best || cost < best.cost)) best = { a, cost };
    }
    if (best) return best.a;
    // Can't win this round in one card: keep playing only if this round decides the battle.
    if (me.lives === 1) return greedy(st, side, acts) ?? { type: 'pass' };
    return { type: 'pass' };
  }

  // Comfortably ahead with fewer cards to spare: bank the round.
  if (skill > 0.4 && diffNow > 12 && me.hand.length <= them.hand.length && me.lives > 1) return { type: 'pass' };
  // Losing badly in round 1 with a decent hand: save cards for later rounds.
  if (skill > 0.5 && st.round === 1 && diffNow < -18 && them.lives > 1 && me.hand.length < them.hand.length + 2) return { type: 'pass' };

  return greedy(st, side, acts) ?? { type: 'pass' };
}

function cardValue(st: BattleState, side: SideId, uid: number): number {
  const c = st.sides[side].hand.find((h) => h.uid === uid);
  if (!c) return 0;
  const d = card(c.def);
  return d.kind === 'unit' ? d.strength : 5;
}

function greedy(st: BattleState, side: SideId, acts: Action[]): Action | null {
  const foe = other(side);
  let best: { a: Action; v: number } | null = null;
  for (const a of acts) {
    if (a.type !== 'play') continue;
    const sim = clone(st);
    apply(sim, side, a);
    const v = score(sim, side) - score(sim, foe) + 3 * (sim.sides[side].hand.length - st.sides[side].hand.length + 1) - cardValue(st, side, a.uid) * 0.15;
    if (!best || v > best.v) best = { a, v };
  }
  return best?.a ?? null;
}

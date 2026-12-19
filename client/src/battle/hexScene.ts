// Heroes-style battle: a 3D hex field, animated stacks, and an HTML command bar with tactic cards.
import * as THREE from 'three';
import {
  COLS, ROWS, act, alive, canShoot, chooseAction, createBattle, damageRoll, getStack, legal, meleeOptions, reachable,
  speedOf, tacticTargets, unitOf, canPlayTactic, survivors, losses, hexDist, canRetaliate, unanswered, commandTargets, fxSum,
  type Action, type ArmySetup, type BattleEvent, type BattleState, type BStack, type Hex,
} from '../../../shared/hexBattle';
import { TACTICS, UNITS, COMMANDS, boonDef } from '../../../shared/units';
import { makeUnit, makeKing, type Figure } from '../figures';
import { makeLabel, setLabel } from '../label';
import { paintTex, groundDetailTex } from '../textures';
import { tacticIcon, commandIcon, unitPortrait } from './icons';

const R = 1;                    // hex radius
const W = Math.sqrt(3) * R;     // hex width
export function hexPos(h: Hex): THREE.Vector3 {
  return new THREE.Vector3((h.x + 0.5 * (h.y & 1) - (COLS - 0.5) / 2) * W, 0, (h.y - (ROWS - 1) / 2) * 1.5 * R);
}

interface View { fig: Figure; figs: Figure[]; n: number; badge: THREE.Sprite; base: THREE.Mesh; shown: string }

/** How many figures stand in for a company of this size. */
function squadSize(unit: string, count: number): number {
  const u = UNITS[unit];
  const n = count <= 1 ? 1 : count < 5 ? 2 : count < 15 ? 3 : count < 40 ? 4 : 5;
  if (u.look.weapon === 'catapult' || (u.look.scale ?? 1) >= 1.4) return Math.min(n, 2);
  if (u.look.mounted || u.look.beast === 'bear' || u.look.beast === 'toad') return Math.min(n, 3);
  return n;
}
/** Soldiers are drawn larger on the battlefield than in the overworld so each type reads clearly. */
const BATTLE_SCALE = 1.25;
const FORMATION: [number, number][][] = [
  [[0, 0]], [[-0.3, 0.1], [0.3, -0.1]], [[0, -0.32], [-0.32, 0.22], [0.32, 0.22]],
  [[-0.3, -0.3], [0.3, -0.3], [-0.3, 0.3], [0.3, 0.3]], [[-0.34, -0.32], [0.34, -0.32], [0, 0], [-0.34, 0.32], [0.34, 0.32]],
];

/** The count plate: big soldier count with a health bar for the front soldier. */
function plateTexture(count: number, frac: number, side: 0 | 1, name: string): THREE.CanvasTexture {
  const cv = document.createElement('canvas'); cv.width = 192; cv.height = 84;
  const g = cv.getContext('2d')!;
  g.fillStyle = side === 0 ? 'rgba(30,50,130,0.92)' : 'rgba(130,28,24,0.92)';
  g.beginPath(); g.roundRect(2, 2, 188, 80, 12); g.fill();
  g.strokeStyle = '#e8c060'; g.lineWidth = 3; g.stroke();
  g.fillStyle = '#fff4d8'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.font = '800 32px Alegreya Sans, system-ui, sans-serif';
  g.fillText(`\u00d7${count}`, 96, 24);
  g.font = '700 19px Alegreya Sans, system-ui, sans-serif';
  let label = name;
  while (g.measureText(label).width > 176 && label.length > 4) label = label.slice(0, -2) + '\u2026';
  g.fillText(label, 96, 50);
  g.fillStyle = '#1a0c06'; g.fillRect(16, 66, 160, 8);
  g.fillStyle = frac > 0.5 ? '#6ad84a' : frac > 0.25 ? '#e8c040' : '#e84a3a'; g.fillRect(16, 66, 160 * frac, 8);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
interface Anim { dur: number; t: number; step(k: number): void; done?(): void }

export interface BattleResult { won: boolean; fled: boolean; army: { unit: string; count: number }[]; lost: { unit: string; lost: number }[] }

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

export class HexScene {
  scene = new THREE.Scene();
  camera = new THREE.PerspectiveCamera(42, 1, 0.1, 300);
  st: BattleState;
  private tiles: THREE.Mesh[] = [];
  private tileMat = {
    idle: new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.07, depthWrite: false }),
    move: new THREE.MeshBasicMaterial({ color: 0x9adcff, transparent: true, opacity: 0.28, depthWrite: false }),
    path: new THREE.MeshBasicMaterial({ color: 0xfff0a0, transparent: true, opacity: 0.5, depthWrite: false }),
    enemy: new THREE.MeshBasicMaterial({ color: 0xff5a4a, transparent: true, opacity: 0.45, depthWrite: false }),
    active: new THREE.MeshBasicMaterial({ color: 0xffd040, transparent: true, opacity: 0.6, depthWrite: false }),
    target: new THREE.MeshBasicMaterial({ color: 0x7aff7a, transparent: true, opacity: 0.45, depthWrite: false }),
  };
  private views = new Map<number, View>();
  private anims: Anim[] = [];
  private busy = false;
  private auto = false;
  private ui: HTMLElement;
  private ray = new THREE.Raycaster();
  private hover: { hex: Hex; point: THREE.Vector3 } | null = null;
  private pickedCard: string | null = null;
  private pickedCmd: string | null = null;
  private inspect: BStack | null = null;
  private t = 0;
  private ended = false;

  constructor(me: ArmySetup, foe: ArmySetup, private title: string, private onEnd: (r: BattleResult) => void, private env = { ground: 0x7ab048, fog: 0xb8d8f0, leaf: 0x4f8f34 }) {
    this.st = createBattle(me, foe);
    this.buildField(foe.name);
    for (const s of this.st.stacks) this.spawnView(s);
    this.ui = this.buildUI();
    this.refresh();
    this.toast(title, 'Win the field: destroy every enemy stack.');
    this.next();
  }

  dispose() { this.ui.remove(); }

  // ---------- 3D ----------

  private buildField(foeName: string) {
    const s = this.scene;
    s.background = new THREE.Color(this.env.fog).lerp(new THREE.Color(0x8ab8e8), 0.4);
    s.fog = new THREE.Fog(this.env.fog, 40, 90);
    s.add(new THREE.HemisphereLight(0xdfefff, 0x6a5a3a, 1.3));
    const sun = new THREE.DirectionalLight(0xfff0d8, 2.6);
    sun.position.set(-10, 24, 12);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    Object.assign(sun.shadow.camera, { left: -18, right: 18, top: 14, bottom: -14 });
    s.add(sun);

    const g = new THREE.Mesh(new THREE.CircleGeometry(60, 48), new THREE.MeshStandardMaterial({ color: this.env.ground, map: groundDetailTex(), roughness: 1 }));
    g.rotation.x = -Math.PI / 2;
    g.receiveShadow = true;
    s.add(g);

    const hexGeo = new THREE.CylinderGeometry(R * 0.94, R * 0.94, 0.04, 6);
    const ringGeo = new THREE.RingGeometry(R * 0.86, R * 0.94, 6);
    ringGeo.rotateX(-Math.PI / 2); ringGeo.rotateY(Math.PI / 6 + Math.PI / 2);
    const ringMat = new THREE.MeshBasicMaterial({ color: 0x1a2a10, transparent: true, opacity: 0.35, depthWrite: false });
    for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
      const t = new THREE.Mesh(hexGeo, this.tileMat.idle);
      t.position.copy(hexPos({ x, y })).setY(0.03);
      t.rotation.y = Math.PI / 6 + Math.PI / 2;
      t.userData.hex = { x, y };
      const ring = new THREE.Mesh(ringGeo, ringMat);
      ring.position.copy(t.position).setY(0.06);
      s.add(t, ring);
      this.tiles.push(t);
    }

    // obstacles: boulders and stumps
    const rock = new THREE.MeshStandardMaterial({ map: paintTex(0x8a8478, 0.4), roughness: 0.95, flatShading: true });
    for (const o of this.st.obstacles) {
      const m = new THREE.Mesh(new THREE.DodecahedronGeometry(0.75, 0), rock);
      m.position.copy(hexPos(o)).setY(0.45);
      m.rotation.set(o.x, o.y, 0);
      m.scale.y = 0.8;
      m.castShadow = true;
      s.add(m);
    }

    // scenery: trees in a ring, the two commanders on their hills
    const leaf = new THREE.MeshStandardMaterial({ map: paintTex(this.env.leaf, 0.4), roughness: 0.85 });
    const bark = new THREE.MeshStandardMaterial({ color: 0x6a4a30 });
    for (let i = 0; i < 26; i++) {
      const a = (i / 26) * Math.PI * 2, rad = 19 + (i % 4) * 3;
      const tr = new THREE.Group();
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.4, 2.4, 7), bark); trunk.position.y = 1.2;
      const top = new THREE.Mesh(new THREE.IcosahedronGeometry(1.7, 1), leaf); top.position.y = 3.3;
      trunk.castShadow = top.castShadow = true;
      tr.add(trunk, top);
      tr.position.set(Math.cos(a) * rad * 1.2, 0, Math.sin(a) * rad * 0.9 - 3);
      s.add(tr);
    }
    const mine = makeKing(0xb03a2e); mine.root.position.set(-15, 0, -1); mine.root.rotation.y = Math.PI / 2; mine.root.scale.setScalar(1.5);
    const theirs = makeKing(0x5a3a7a, 0x3a3a3a); theirs.root.position.set(15, 0, -1); theirs.root.rotation.y = -Math.PI / 2; theirs.root.scale.setScalar(1.5);
    const tagA = makeLabel(this.st.cmd[0].name, { height: 0.5, color: '#ffe08a' }); tagA.position.set(-15, 3.6, -1);
    const tagB = makeLabel(foeName, { height: 0.5, color: '#ffb0a0' }); tagB.position.set(15, 3.6, -1);
    s.add(mine.root, theirs.root, tagA, tagB);
  }

  private spawnView(s: BStack) {
    const root = new THREE.Group();
    const figs: Figure[] = [];
    const fig: Figure = { root, animate: (t, m) => figs.forEach((f, i) => f.animate(t + i * 0.37, m)) };
    root.position.copy(hexPos(s));
    root.rotation.y = s.side === 0 ? Math.PI / 2 : -Math.PI / 2;
    root.scale.setScalar(BATTLE_SCALE);
    const badge = new THREE.Sprite(new THREE.SpriteMaterial({ map: plateTexture(s.count, 1, s.side, UNITS[s.unit].name), depthTest: false, transparent: true }));
    badge.scale.set(1.5, 0.66, 1);
    badge.renderOrder = 10;
    const base = new THREE.Mesh(new THREE.RingGeometry(0.55, 0.7, 24), new THREE.MeshBasicMaterial({ color: s.side === 0 ? 0x5a8aff : 0xff5a4a, transparent: true, opacity: 0.8 }));
    base.rotation.x = -Math.PI / 2;
    this.scene.add(root, badge, base);
    const v: View = { fig, figs, n: 0, badge, base, shown: '' };
    this.views.set(s.id, v);
    this.buildSquad(s, v);
  }

  /** Put the right number of figures in a company's hex; called again as soldiers fall. */
  private buildSquad(s: BStack, v: View) {
    const n = squadSize(s.unit, s.count);
    if (n === v.n) return;
    for (const f of v.figs) v.fig.root.remove(f.root);
    v.figs.length = 0;
    const scale = n === 1 ? 1 : UNITS[s.unit].look.mounted ? 0.66 : 0.74;
    FORMATION[n - 1].forEach(([x, z], i) => {
      const f = makeUnit(UNITS[s.unit].look);
      f.root.position.set(x, 0, z);
      f.root.scale.multiplyScalar(scale);
      f.root.rotation.y = (i % 2 ? 0.08 : -0.08);
      v.fig.root.add(f.root);
      v.figs.push(f);
    });
    v.n = n;
  }

  // ---------- flow ----------

  private get active(): BStack | null { return this.st.active !== null ? getStack(this.st, this.st.active) : null; }
  private get myTurn() { return !!this.active && this.active.side === 0 && !this.auto && this.st.winner === null; }

  private next() {
    this.refresh();
    if (this.st.winner !== null) { this.finish(); return; }
    const a = this.active;
    if (!a) return;
    if (a.side === 1 || this.auto) {
      this.busy = true;
      setTimeout(() => { this.busy = false; this.perform(chooseAction(this.st)); }, a.side === 1 ? 650 : 350);
    }
  }

  private perform(a: Action) {
    if (this.busy || this.ended || !legal(this.st, a)) return;
    this.pickedCard = null;
    this.pickedCmd = null;
    const evs = act(this.st, a);
    this.busy = true;
    this.refresh();
    this.play(evs, () => { this.busy = false; this.next(); });
  }

  /** Turn engine events into animations, one after another. */
  private play(evs: BattleEvent[], done: () => void) {
    const queue = [...evs];
    const step = () => {
      const e = queue.shift();
      if (!e) { this.syncViews(); done(); return; }
      this.log(e.text);
      const v = e.stack !== undefined ? this.views.get(e.stack) : undefined;
      const tv = e.target !== undefined ? this.views.get(e.target) : undefined;
      switch (e.kind) {
        case 'move': {
          const pts = e.path!.map(hexPos);
          const total = Math.max(1, pts.length - 1);
          this.anim(0.18 * total, (k) => {
            const f = k * total, i = Math.min(total - 1, Math.floor(f)), r = f - i;
            const a = pts[i], b = pts[Math.min(pts.length - 1, i + 1)];
            v!.fig.root.position.lerpVectors(a, b, r);
            v!.fig.root.rotation.y = Math.atan2(b.x - a.x, b.z - a.z) || v!.fig.root.rotation.y;
            v!.fig.animate(this.t, true);
          }, step);
          return;
        }
        case 'melee': case 'retaliate': {
          const from = v!.fig.root.position.clone(), to = tv!.fig.root.position.clone();
          v!.fig.root.rotation.y = Math.atan2(to.x - from.x, to.z - from.z);
          this.anim(0.36, (k) => {
            const lunge = Math.sin(k * Math.PI) * 0.45;
            v!.fig.root.position.copy(from).lerp(to, lunge / from.distanceTo(to));
            v!.figs.forEach((f) => { if (f.strike) f.strike.rotation.x = -0.45 - Math.sin(k * Math.PI) * 1.4; });
          }, () => { v!.figs.forEach((f) => { if (f.strike) f.strike.rotation.x = -0.45; }); step(); });
          return;
        }
        case 'shoot': {
          const from = v!.fig.root.position.clone().setY(1.6), to = tv!.fig.root.position.clone().setY(1.1);
          v!.fig.root.rotation.y = Math.atan2(to.x - from.x, to.z - from.z);
          const bolt = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 6), new THREE.MeshBasicMaterial({ color: UNITS[getStack(this.st, e.stack!).unit].id === 'priest' ? 0xffe060 : 0xf0e8d0 }));
          this.scene.add(bolt);
          this.anim(0.45, (k) => { bolt.position.lerpVectors(from, to, k); bolt.position.y += Math.sin(k * Math.PI) * from.distanceTo(to) * 0.15; }, () => { this.scene.remove(bolt); step(); });
          return;
        }
        case 'damage': case 'heal': {
          const p = tv!.fig.root.position.clone();
          this.floatText(e.kind === 'heal' ? `+${e.amount}` : `-${e.amount}${e.killed ? ` (${e.killed} \u2020)` : ''}`, p, e.kind === 'heal' ? '#8aff8a' : '#ff8a7a');
          const base = p.clone();
          this.anim(0.22, (k) => { tv!.fig.root.position.copy(base).add(new THREE.Vector3(Math.sin(k * 30) * 0.06 * (1 - k), 0, 0)); }, () => { tv!.fig.root.position.copy(base); this.syncBadge(e.target!); step(); });
          return;
        }
        case 'death': {
          const root = tv!.fig.root;
          this.anim(0.5, (k) => { root.rotation.z = k * 1.4; root.position.y = -k * 0.3; }, () => { this.scene.remove(root, tv!.badge, tv!.base); step(); });
          return;
        }
        case 'tactic': case 'command': {
          const p = tv ? tv.fig.root.position.clone() : new THREE.Vector3(0, 0, 0);
          this.burst(p, e.kind === 'command' ? this.cmdColor(e.text) : 0xffe08a);
          if (e.kind === 'command' && tv) this.floatText(e.text.split(': ')[1]?.split(' on ')[0] ?? '', p, '#ffe8a8');
          setTimeout(step, e.kind === 'command' ? 450 : 350);
          return;
        }
        default: step();
      }
    };
    step();
  }

  private anim(dur: number, fn: (k: number) => void, done?: () => void) { this.anims.push({ dur, t: 0, step: fn, done }); }

  private floatText(text: string, at: THREE.Vector3, color: string) {
    const l = makeLabel(text, { height: 0.5, size: 30, color, bg: 'rgba(0,0,0,0)' });
    l.position.copy(at).setY(2.6);
    this.scene.add(l);
    this.anim(1.1, (k) => { l.position.y = 2.6 + k * 1.2; l.material.opacity = 1 - k * k; }, () => this.scene.remove(l));
  }

  private cmdColor(text: string): number {
    const c = Object.values(COMMANDS).find((c) => text.includes(`: ${c.name} on`));
    return c ? c.color : 0xffe08a;
  }

  private burst(at: THREE.Vector3, color = 0xffe08a) {
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.2, 0.45, 32), new THREE.MeshBasicMaterial({ color, transparent: true, side: THREE.DoubleSide }));
    ring.rotation.x = -Math.PI / 2;
    ring.position.copy(at).setY(0.2);
    this.scene.add(ring);
    this.anim(0.6, (k) => { ring.scale.setScalar(1 + k * 5); (ring.material as THREE.MeshBasicMaterial).opacity = 1 - k; }, () => this.scene.remove(ring));
  }

  private syncBadge(id: number) {
    const s = getStack(this.st, id), v = this.views.get(id);
    if (!v || s.count <= 0) return;
    const frac = s.hpLeft / unitOf(s).hp;
    const key = `${s.count}|${frac.toFixed(2)}`;
    if (v.shown !== key) {
      v.badge.material.map?.dispose();
      v.badge.material.map = plateTexture(s.count, frac, s.side, unitOf(s).name);
      v.badge.material.needsUpdate = true;
      v.shown = key;
      this.buildSquad(s, v);
    }
  }

  private syncViews() {
    for (const s of this.st.stacks) {
      const v = this.views.get(s.id);
      if (!v || s.count <= 0) continue;
      v.fig.root.position.copy(hexPos(s));
      this.syncBadge(s.id);
    }
  }

  // ---------- highlights & input ----------

  private refreshTiles() {
    for (const t of this.tiles) t.material = this.tileMat.idle;
    const a = this.active;
    if (!a || this.busy || this.ended) return;
    const tile = (h: Hex) => this.tiles[h.y * COLS + h.x];
    tile(a).material = this.tileMat.active;
    if (!this.myTurn) return;
    if (this.pickedCard) {
      const tg = tacticTargets(this.st, 0, this.pickedCard);
      if (tg !== 'none') for (const id of tg) tile(getStack(this.st, id)).material = this.tileMat.target;
      return;
    }
    if (!this.st.commanded) {
      if (this.pickedCmd) for (const id of commandTargets(this.st, this.pickedCmd)) tile(getStack(this.st, id)).material = COMMANDS[this.pickedCmd].kind === 'buff' ? this.tileMat.target : this.tileMat.enemy;
      return;
    }
    for (const [k, path] of reachable(this.st, a)) if (path.length > 1) this.tiles[k].material = this.tileMat.move;
    const shoot = canShoot(this.st, a);
    const melee = meleeOptions(this.st, a);
    for (const e of alive(this.st)) if (e.side === 1 && (shoot || melee.has(e.id))) tile(e).material = this.tileMat.enemy;
    // preview the path to the hovered hex
    const plan = this.hover ? this.planAt(this.hover.hex, this.hover.point) : null;
    const dest = plan?.type === 'move' ? plan.to : plan?.type === 'melee' ? plan.from : null;
    if (dest) { const p = reachable(this.st, a).get(dest.y * COLS + dest.x); p?.slice(1).forEach((h) => (tile(h).material = this.tileMat.path)); }
  }

  /** What clicking this hex would do. */
  private planAt(h: Hex, point: THREE.Vector3): Action | null {
    const a = this.active;
    if (!a) return null;
    const occ = alive(this.st).find((s) => s.x === h.x && s.y === h.y);
    if (this.pickedCard) {
      const tg = tacticTargets(this.st, 0, this.pickedCard);
      if (occ && tg !== 'none' && tg.includes(occ.id)) return { type: 'tactic', side: 0, card: this.pickedCard, target: occ.id };
      return null;
    }
    if (!this.st.commanded) {
      if (this.pickedCmd && occ && commandTargets(this.st, this.pickedCmd).includes(occ.id)) return { type: 'command', card: this.pickedCmd, target: occ.id };
      return null;
    }
    if (occ && occ.side === 1) {
      if (canShoot(this.st, a)) return { type: 'shoot', target: occ.id };
      const froms = meleeOptions(this.st, a).get(occ.id);
      if (!froms) return null;
      // strike from the side of the target that the mouse is on
      const from = froms.slice().sort((p, q) => hexPos(p).distanceTo(point) - hexPos(q).distanceTo(point))[0];
      return { type: 'melee', target: occ.id, from };
    }
    if (!occ && reachable(this.st, a).has(h.y * COLS + h.x) && !(h.x === a.x && h.y === a.y)) return { type: 'move', to: h };
    return null;
  }

  pointer(ndc: THREE.Vector2, click: boolean) {
    this.ray.setFromCamera(ndc, this.camera);
    const hit = this.ray.intersectObjects(this.tiles)[0];
    this.hover = hit ? { hex: hit.object.userData.hex as Hex, point: hit.point } : null;
    // hovering a company shows its stats in the card at bottom left
    const over = this.hover ? alive(this.st).find((s) => s.x === this.hover!.hex.x && s.y === this.hover!.hex.y) ?? null : null;
    if (over !== this.inspect) { this.inspect = over; this.refreshCard(); }
    this.updateHint();
    this.refreshTiles();
    if (click && this.hover && this.myTurn && !this.busy) {
      const plan = this.planAt(this.hover.hex, this.hover.point);
      if (plan) this.perform(plan);
    }
  }

  // ---------- HTML ----------

  private buildUI(): HTMLElement {
    const el = document.createElement('div');
    el.id = 'battle-ui';
    el.innerHTML = `
      <div class="order"></div>
      <div class="cmdinfo"></div>
      <div class="hint" hidden></div>
      <aside class="log" hidden><h3>Chronicle of battle</h3><ol></ol></aside>
      <div class="command">
        <div class="unitcard"></div>
        <div class="cmds" hidden><h3></h3><div class="row"></div></div>
        <div class="tactics"><h3>Tactics <small>one per round</small></h3><div class="hand"></div></div>
        <div class="btns"><button class="wait" title="Act later this round">Wait</button><button class="defend" title="Skip and gain 30% defense">Defend</button><button class="autob" title="Let your captains fight">Auto</button><button class="flee">Retreat</button><button class="logb" title="Show the battle log">Log</button></div>
      </div>
      <div class="toast" hidden><h2></h2><p></p></div>`;
    document.body.appendChild(el);
    el.querySelector<HTMLButtonElement>('.wait')!.onclick = () => this.perform({ type: 'wait' });
    el.querySelector<HTMLButtonElement>('.defend')!.onclick = () => this.perform({ type: 'defend' });
    el.querySelector<HTMLButtonElement>('.autob')!.onclick = () => { this.auto = !this.auto; this.refresh(); if (this.auto && !this.busy) this.next(); };
    el.querySelector<HTMLButtonElement>('.flee')!.onclick = () => this.finish(true);
    el.querySelector<HTMLButtonElement>('.logb')!.onclick = () => { const l = this.q('.log'); l.hidden = !l.hidden; };
    return el;
  }

  private q<T extends HTMLElement = HTMLElement>(s: string) { return this.ui.querySelector<T>(s)!; }

  /** The card at bottom left: the hovered company, or the one whose turn it is. */
  private refreshCard() {
    const st = this.st, a = this.inspect ?? this.active;
    if (!a) return;
    const u = unitOf(a);
    const now = a === this.active ? '<em class="now">Acting now</em>' : `<em>${a.side ? 'Enemy' : 'Yours'}</em>`;
    this.q('.unitcard').innerHTML = `<img src="${unitPortrait(a.unit)}" alt=""><div><h3>${esc(u.name)} <small>\u00d7${a.count}</small> ${now}</h3>
      <dl><dt>Attack</dt><dd>${u.attack + st.cmd[a.side].attack}</dd><dt>Defense</dt><dd>${u.defense + st.cmd[a.side].defense}</dd>
      <dt>Damage</dt><dd>${u.dmg[0]}\u2013${u.dmg[1]}</dd><dt>Health</dt><dd>${a.hpLeft}/${u.hp}</dd><dt>Speed</dt><dd>${speedOf(st, a)}</dd>${u.shots ? `<dt>Shots</dt><dd>${a.shots}</dd>` : ''}</dl>
      <p>${esc(u.text)}</p>${this.effectsHtml(a)}</div>`;
    this.q('.unitcard').className = `unitcard ${a.side ? 'foe' : 'me'}`;
  }

  private refresh() {
    const st = this.st, a = this.active;
    // initiative order: rest of this round
    this.q('.order').innerHTML = `<span class="lbl">Round ${st.round}</span>` + st.queue.map((id) => getStack(st, id)).filter((s) => s.count > 0).slice(0, 12).map((s, i) =>
      `<div class="chip ${s.side ? 'foe' : 'me'} ${i === 0 ? 'now' : ''}" title="${esc(unitOf(s).name)}"><img src="${unitPortrait(s.unit)}" alt=""><b>${s.count}</b></div>`).join('');
    this.refreshCard();
    const me = st.cmd[0];
    this.q('.cmdinfo').innerHTML = `<b>${esc(me.name)}</b><span>Attack +${me.attack} \u00b7 Defense +${me.defense}</span><span class="${me.played ? 'used' : 'ready'}">${me.played ? 'Tactic used this round' : 'One tactic per round'}</span>`;
    const canCards = this.myTurn && !this.busy && !me.played;
    this.q('.hand').innerHTML = me.hand.map((c) => {
      const t = TACTICS[c];
      return `<button class="tcard ${this.pickedCard === c ? 'sel' : ''}" data-c="${c}" ${canCards && canPlayTactic(st, 0, c) ? '' : 'disabled'}>
        <img src="${tacticIcon(c)}" alt=""><b>${esc(t.name)}</b><span>${esc(t.text)}</span></button>`;
    }).join('') || '<p class="empty">No tactics left.</p>';
    this.ui.querySelectorAll<HTMLButtonElement>('.tcard').forEach((b) => (b.onclick = () => this.pickCard(b.dataset.c!)));
    const mine = this.myTurn && !this.busy;
    this.q('.wait').toggleAttribute('disabled', !mine || !legal(st, { type: 'wait' }));
    this.q('.defend').toggleAttribute('disabled', !mine);
    this.q('.autob').textContent = this.auto ? 'Stop auto' : 'Auto';
    // step 1 of every turn: choose a buff or a debuff
    const cmds = this.q('.cmds');
    if (this.myTurn && !this.busy && !st.commanded && a) {
      cmds.hidden = false;
      cmds.querySelector('h3')!.textContent = `Step 1 \u00b7 command your ${unitOf(a).name}`;
      const row = cmds.querySelector('.row')!;
      row.innerHTML = st.offer.map((c) => { const d = COMMANDS[c]; return `<button class="ccard ${d.kind} ${this.pickedCmd === c ? 'sel' : ''}" data-c="${c}"><img src="${commandIcon(c)}" alt=""><b>${esc(d.name)}</b><em>${d.kind === 'buff' ? 'Buff \u00b7 your company' : 'Debuff \u00b7 an enemy'}</em><span>${esc(d.text)}</span></button>`; }).join('');
      row.querySelectorAll<HTMLButtonElement>('.ccard').forEach((b) => (b.onclick = () => this.pickCmd(b.dataset.c!)));
    } else cmds.hidden = true;
    this.refreshTiles();
    this.updateHint();
  }

  private effectsHtml(s: BStack): string {
    const names = s.fx.map((f) => f.label && (COMMANDS[f.label]?.name ?? TACTICS[f.label]?.name ?? boonDef(f.label, this.st.cmd[s.side].level)?.name)).filter(Boolean);
    return names.length ? `<div class="fx">${names.map((n) => `<span>${esc(n!)}</span>`).join('')}</div>` : '';
  }

  private pickCmd(c: string) {
    if (!this.myTurn || this.busy || this.st.commanded) return;
    this.pickedCmd = this.pickedCmd === c ? null : c;
    this.pickedCard = null;
    // a buff with only one possible company goes straight on
    const tg = this.pickedCmd ? commandTargets(this.st, this.pickedCmd) : [];
    if (this.pickedCmd && tg.length === 1) { this.perform({ type: 'command', card: this.pickedCmd, target: tg[0] }); return; }
    this.refresh();
  }

  private pickCard(c: string) {
    if (!this.myTurn || this.busy) return;
    const tg = tacticTargets(this.st, 0, c);
    if (tg === 'none') { this.perform({ type: 'tactic', side: 0, card: c }); return; }
    this.pickedCard = this.pickedCard === c ? null : c;
    this.refresh();
  }

  private updateHint() {
    const hint = this.q('.hint');
    const a = this.active;
    if (!a || !this.myTurn || this.busy) { hint.hidden = true; return; }
    const plan = this.hover ? this.planAt(this.hover.hex, this.hover.point) : null;
    let text = this.pickedCard ? `Choose a target for ${TACTICS[this.pickedCard].name}.`
      : !this.st.commanded ? (this.pickedCmd ? `Click ${COMMANDS[this.pickedCmd].kind === 'buff' ? 'one of your companies' : 'an enemy company'} for ${COMMANDS[this.pickedCmd].name}.` : 'First pick one of the three commands at the bottom.')
      : `Your ${unitOf(a).name}: click a blue hex to move, a red enemy to attack.`;
    if (plan?.type === 'command') text = `${COMMANDS[plan.card].name} on ${unitOf(getStack(this.st, plan.target)).name}.`;
    else if (plan && (plan.type === 'melee' || plan.type === 'shoot')) {
      const t = getStack(this.st, plan.target);
      const lo = this.est(a, t, plan.type === 'shoot', 'lo'), hi = this.est(a, t, plan.type === 'shoot', 'hi');
      const hp = unitOf(t).hp;
      const k1 = Math.min(t.count, Math.floor(Math.max(0, lo - t.hpLeft) / hp) + (lo >= t.hpLeft ? 1 : 0));
      const k2 = Math.min(t.count, Math.floor(Math.max(0, hi - t.hpLeft) / hp) + (hi >= t.hpLeft ? 1 : 0));
      const far = plan.type === 'shoot' && hexDist(a, t) > 7 ? ' (long range: half damage)' : '';
      const back = plan.type === 'melee' && canRetaliate(t) && !unanswered(a) ? ' They will strike back.' : '';
      text = `${plan.type === 'shoot' ? 'Shoot' : 'Attack'} ${unitOf(t).name}: ${lo}\u2013${hi} damage, kills ${k1 === k2 ? k1 : `${k1}\u2013${k2}`}${far}.${back}`;
    } else if (plan?.type === 'move') text = 'Move here.';
    else if (this.hover && !this.pickedCard) {
      const o = alive(this.st).find((s) => s.x === this.hover!.hex.x && s.y === this.hover!.hex.y);
      if (o && o.side === 1) { const u = unitOf(o); text = `${o.count} ${u.name} (attack ${u.attack}, defense ${u.defense}, speed ${speedOf(this.st, o)}): out of reach this turn. Move closer, or Wait.`; }
    }
    hint.textContent = text;
    hint.hidden = false;
  }

  private est(a: BStack, t: BStack, ranged: boolean, which: 'lo' | 'hi') {
    // evaluate on a copy so the preview never advances the dice
    const copy = structuredClone(this.st);
    const ca = getStack(copy, a.id), ct = getStack(copy, t.id);
    const u = unitOf(ca);
    const save = u.dmg;
    (u as { dmg: [number, number] }).dmg = which === 'lo' ? [save[0], save[0]] : [save[1], save[1]];
    const v = damageRoll(copy, ca, ct, ranged, false) * (u.doubleAttack && !ranged ? 2 : 1);
    (u as { dmg: [number, number] }).dmg = save;
    return v;
  }

  private log(text: string) {
    const ol = this.q('.log ol');
    const li = document.createElement('li');
    li.textContent = text;
    ol.appendChild(li);
    while (ol.children.length > 60) ol.firstChild!.remove();
    ol.scrollTop = ol.scrollHeight;
  }

  private toast(title: string, text: string, ms = 2200) {
    const b = this.q('.toast');
    b.querySelector('h2')!.textContent = title;
    b.querySelector('p')!.textContent = text;
    b.hidden = false;
    setTimeout(() => (b.hidden = true), ms);
  }

  private finish(fled = false) {
    if (this.ended) return;
    this.ended = true;
    this.busy = true;
    const won = !fled && this.st.winner === 0;
    this.refreshTiles();
    this.onEnd({ won, fled, army: survivors(this.st, 0), lost: losses(this.st, 0) });
  }

  // ---------- frame ----------

  update(dt: number, aspect: number) {
    this.t += dt;
    const back = aspect < 1.4 ? 1.4 / aspect : 1;
    this.camera.position.set(0, 16.5 * back, 19.5 * back);
    this.camera.lookAt(0, 0, 1.9);
    for (const a of [...this.anims]) {
      a.t += dt;
      const k = Math.min(1, a.t / a.dur);
      a.step(k);
      if (k >= 1) { this.anims.splice(this.anims.indexOf(a), 1); a.done?.(); }
    }
    for (const [id, v] of this.views) {
      const s = getStack(this.st, id);
      if (s.count <= 0 && !v.fig.root.parent) continue;
      const p = v.fig.root.position;
      v.badge.position.set(p.x, ((v.n > 1 ? 1.9 : 2.4) * (UNITS[s.unit].look.scale ?? 1) + (UNITS[s.unit].look.mounted ? 0.5 : 0)) * BATTLE_SCALE, p.z + 0.35);
      v.base.position.set(p.x, 0.08, p.z);
      if (!this.anims.length) v.fig.animate(this.t + id, false);
      (v.base.material as THREE.MeshBasicMaterial).opacity = this.st.active === id ? 0.6 + Math.sin(this.t * 6) * 0.4 : 0.8;
    }
  }
}

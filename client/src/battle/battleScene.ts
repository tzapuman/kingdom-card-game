// The card battle: a 3D field with three rows a side (3 slots each) and an HTML hand/HUD on top.
import * as THREE from 'three';
import { card, ROWS, SLOTS_PER_ROW, type Row, type UnitDef } from '../../../shared/cards';
import {
  apply, chooseAction, createBattle, legalTargets, rowScore, score, unitStrength,
  type Action, type BattleState, type SideId, type Target,
} from '../../../shared/battle';
import type { KingdomDef } from '../../../shared/world';
import { makeUnit, makeKing, type Figure } from '../figures';
import { tileTexture } from '../textures';
import { makeLabel, setLabel } from '../label';
import { cardArt } from './cardArt';

const ME: SideId = 0, FOE: SideId = 1;
const ROW_Z: Record<Row, number> = { melee: 1.4, ranged: 3.3, siege: 5.2 };
const SLOT_X = [-2.1, 0, 2.1];
const ROW_NAME: Record<Row, string> = { melee: 'Melee', ranged: 'Ranged', siege: 'Siege' };
const ABILITY_TAG: Record<string, string> = {
  hero: 'Hero', guard: 'Guard', bond: 'Bond', rally: 'Rally', horn: 'Horn', medic: 'Medic', spy: 'Spy', volley: 'Volley', pierce: 'Pierce', muster: 'Muster',
};

const zOf = (side: SideId, row: Row) => (side === ME ? ROW_Z[row] : -ROW_Z[row]);

interface UnitView { fig: Figure; badge: THREE.Sprite; side: SideId; row: Row; shown: string; spawn: number; slot: THREE.Vector3 }

export interface BattleCallbacks { onEnd(won: boolean): void }

export class BattleScene {
  scene = new THREE.Scene();
  camera = new THREE.PerspectiveCamera(50, 1, 0.1, 200);
  st: BattleState;
  private views = new Map<number, UnitView>();
  private lanes: { side: SideId; row: Row; hit: THREE.Mesh; glow: THREE.Mesh; scoreLabel: THREE.Sprite; weather: THREE.Mesh; decree: THREE.Group }[] = [];
  private selected: number | null = null;
  private busy = false;
  private t = 0;
  private ray = new THREE.Raycaster();
  private ui: HTMLElement;
  private kings: Figure[] = [];
  private hail: THREE.Points;

  constructor(private kingdom: KingdomDef, private me: { name: string; color: number; deck: string[] }, private cb: BattleCallbacks) {
    this.st = createBattle([me.name, kingdom.ruler], [me.deck, kingdom.deck]);
    this.buildField();
    this.hail = this.makeHail();
    this.ui = this.buildUI();
    this.sync();
    this.banner(`Battle for ${kingdom.name}`, `${this.st.sides[this.st.turn].name} moves first. Win two rounds to take the crown.`, 2200);
    this.maybeAI();
  }

  dispose() { this.ui.remove(); }

  // ---------- 3D field ----------

  private buildField() {
    const s = this.scene;
    s.background = new THREE.Color(0x87b7e8);
    s.fog = new THREE.Fog(0x87b7e8, 30, 70);
    s.add(new THREE.HemisphereLight(0xdfefff, 0x5a4a30, 1.2));
    const sun = new THREE.DirectionalLight(0xfff1d6, 2.2);
    sun.position.set(8, 20, 6);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    Object.assign(sun.shadow.camera, { left: -12, right: 12, top: 12, bottom: -12 });
    s.add(sun);

    const grass = new THREE.Mesh(new THREE.BoxGeometry(60, 1, 60), new THREE.MeshLambertMaterial({ map: tileTexture('grass_top', 60) }));
    grass.position.y = -0.5;
    grass.receiveShadow = true;
    s.add(grass);

    const plank = tileTexture('plank', 1);
    plank.repeat.set(8, 1);
    const cobble = tileTexture('cobble', 1);
    for (const side of [ME, FOE] as SideId[]) for (const row of ROWS) {
      const z = zOf(side, row);
      const lane = new THREE.Mesh(new THREE.BoxGeometry(7.4, 0.12, 1.6), new THREE.MeshLambertMaterial({ map: plank, color: side === ME ? 0xffffff : 0xd8c8c0 }));
      lane.position.set(0, 0.06, z);
      lane.receiveShadow = true;
      s.add(lane);
      for (const x of SLOT_X) {
        const pad = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.16, 1.3), new THREE.MeshLambertMaterial({ map: cobble }));
        pad.position.set(x, 0.1, z);
        pad.receiveShadow = true;
        s.add(pad);
      }
      const glow = new THREE.Mesh(new THREE.BoxGeometry(7.6, 0.05, 1.8), new THREE.MeshBasicMaterial({ color: 0xffe08a, transparent: true, opacity: 0.45 }));
      glow.position.set(0, 0.2, z);
      glow.visible = false;
      s.add(glow);
      const hit = new THREE.Mesh(new THREE.BoxGeometry(8, 2.5, 1.9), new THREE.MeshBasicMaterial({ visible: false }));
      hit.position.set(0, 1, z);
      s.add(hit);
      const weather = new THREE.Mesh(new THREE.BoxGeometry(7.6, 1.6, 1.7), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.35, depthWrite: false }));
      weather.position.set(0, 0.8, z);
      weather.visible = false;
      s.add(weather);
      const scoreLabel = makeLabel('0', { height: 0.55, size: 32 });
      scoreLabel.position.set(-4.4, 0.6, z);
      s.add(scoreLabel);
      const rowTag = makeLabel(ROW_NAME[row], { height: 0.3, size: 22, bg: 'rgba(0,0,0,0)', color: side === ME ? '#fff3d0' : '#ffd0c8' });
      rowTag.position.set(-4.4, 0.15, z);
      s.add(rowTag);
      const decree = this.decreeBanner();
      decree.position.set(4.3, 0, z);
      decree.visible = false;
      s.add(decree);
      this.lanes.push({ side, row, hit, glow, scoreLabel, weather, decree });
    }

    // centre line
    const line = new THREE.Mesh(new THREE.BoxGeometry(9, 0.14, 0.25), new THREE.MeshLambertMaterial({ map: tileTexture('gold') }));
    line.position.y = 0.07;
    s.add(line);

    // the two kings watching from behind their armies
    const mine = makeKing(this.me.color); mine.root.position.set(0, 0, 7.6); mine.root.rotation.y = Math.PI; mine.root.scale.setScalar(1.3);
    const theirs = makeKing(this.kingdom.color, 0x3a3a3a); theirs.root.position.set(0, 0, -7.6); theirs.root.scale.setScalar(1.3);
    s.add(mine.root, theirs.root);
    this.kings = [mine, theirs];

    // tents and trees frame the field
    const tentMat = (c: number) => new THREE.MeshLambertMaterial({ color: c });
    for (const [x, z, c] of [[-7, 6, this.me.color], [7, 6, this.me.color], [-7, -6, this.kingdom.color], [7, -6, this.kingdom.color]] as const) {
      const tent = new THREE.Mesh(new THREE.ConeGeometry(1.4, 2, 4), tentMat(c));
      tent.position.set(x, 1, z); tent.rotation.y = Math.PI / 4; tent.castShadow = true;
      s.add(tent);
    }
    const log = new THREE.MeshLambertMaterial({ map: tileTexture('log_side') });
    const leaves = new THREE.MeshLambertMaterial({ map: tileTexture('leaves'), alphaTest: 0.5 });
    for (let i = 0; i < 18; i++) {
      const a = (i / 18) * Math.PI * 2, rad = 13 + (i % 3) * 2.5;
      const tr = new THREE.Group();
      const trunk = new THREE.Mesh(new THREE.BoxGeometry(1, 3, 1), log); trunk.position.y = 1.5;
      const top = new THREE.Mesh(new THREE.BoxGeometry(3, 2.5, 3), leaves); top.position.y = 3.6;
      trunk.castShadow = top.castShadow = true;
      tr.add(trunk, top);
      tr.position.set(Math.cos(a) * rad * 1.1, 0, Math.sin(a) * rad);
      s.add(tr);
    }
  }

  private decreeBanner(): THREE.Group {
    const g = new THREE.Group();
    const pole = new THREE.Mesh(new THREE.BoxGeometry(0.1, 2.2, 0.1), new THREE.MeshLambertMaterial({ color: 0x5a3a20 }));
    pole.position.y = 1.1;
    const flag = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.8, 0.7), new THREE.MeshLambertMaterial({ color: 0xe0b030 }));
    flag.position.set(0, 1.7, 0.4);
    g.add(pole, flag);
    return g;
  }

  private makeHail(): THREE.Points {
    const n = 300, pos = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) pos.set([(Math.random() - 0.5) * 7.4, Math.random() * 4, (Math.random() - 0.5) * 1.6], i * 3);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const p = new THREE.Points(geo, new THREE.PointsMaterial({ color: 0xe8f0ff, size: 0.08 }));
    p.position.z = ROW_Z.siege;
    // the mirror copy shares the geometry, so it falls in step over the enemy siege row
    const mirror = new THREE.Points(geo, p.material);
    mirror.position.z = -2 * ROW_Z.siege;
    p.add(mirror);
    p.visible = false;
    this.scene.add(p);
    return p;
  }

  // ---------- board sync ----------

  private sync() {
    const st = this.st;
    const live = new Set<number>();
    for (const side of [ME, FOE] as SideId[]) for (const row of ROWS) {
      st.sides[side].rows[row].forEach((u, i) => {
        live.add(u.uid);
        let v = this.views.get(u.uid);
        const slot = new THREE.Vector3(SLOT_X[i], 0.18, zOf(side, row));
        if (!v || v.side !== side || v.row !== row) {
          if (v) this.scene.remove(v.fig.root, v.badge);
          const d = card(u.def) as UnitDef;
          const fig = makeUnit(d.look);
          fig.root.rotation.y = side === ME ? Math.PI : 0;
          fig.root.position.copy(slot).add(new THREE.Vector3(0, 5, 0));
          const badge = makeLabel('0', { height: 0.42, size: 30 });
          this.scene.add(fig.root, badge);
          v = { fig, badge, side, row, shown: '', spawn: this.t, slot };
          this.views.set(u.uid, v);
        }
        v.slot.copy(slot);
        const d = card(u.def) as UnitDef;
        const val = unitStrength(st, side, row, u);
        const color = d.ability === 'hero' ? '#ffd84a' : val > d.strength ? '#8cff8c' : val < d.strength ? '#ff8c8c' : '#fff3d0';
        const key = `${val}|${color}`;
        if (v.shown !== key) { setLabel(v.badge, String(val), { color, size: 30 }); v.shown = key; }
      });
    }
    for (const [uid, v] of this.views) if (!live.has(uid)) { this.scene.remove(v.fig.root, v.badge); this.views.delete(uid); }

    for (const l of this.lanes) {
      setLabel(l.scoreLabel, String(rowScore(st, l.side, l.row)), { size: 32 });
      l.weather.visible = st.weather[l.row];
      (l.weather.material as THREE.MeshBasicMaterial).color.setHex(l.row === 'melee' ? 0x5a3a1e : l.row === 'ranged' ? 0xe8eef4 : 0x6a7a90);
      l.decree.visible = st.sides[l.side].decree[l.row];
    }
    this.hail.visible = st.weather.siege;
    this.renderUI();
  }

  // ---------- HUD ----------

  private buildUI(): HTMLElement {
    const el = document.createElement('div');
    el.id = 'battle-ui';
    el.innerHTML = `
      <div class="bar foe"><div class="who"></div><div class="lives"></div><div class="meta"></div><div class="total"></div></div>
      <div class="turn"></div>
      <aside class="log"><h3>Battle log</h3><ol></ol></aside>
      <div class="detail" hidden></div>
      <div class="bar me"><div class="who"></div><div class="lives"></div><div class="meta"></div><div class="total"></div>
        <button class="pass">Pass round</button><button class="flee">Retreat</button></div>
      <div class="hand"></div>
      <div class="banner" hidden><h2></h2><p></p></div>`;
    document.body.appendChild(el);
    el.querySelector<HTMLButtonElement>('.pass')!.onclick = () => this.act({ type: 'pass' });
    el.querySelector<HTMLButtonElement>('.flee')!.onclick = () => this.finish(false, true);
    return el;
  }

  private renderUI() {
    const st = this.st, q = (s: string) => this.ui.querySelector<HTMLElement>(s)!;
    for (const [cls, side] of [['.foe', FOE], ['.me', ME]] as const) {
      const sd = st.sides[side];
      q(`${cls} .who`).textContent = sd.name;
      q(`${cls} .lives`).innerHTML = Array.from({ length: 2 }, (_, i) => `<i class="${i < sd.lives ? 'on' : ''}"></i>`).join('');
      q(`${cls} .meta`).textContent = `${sd.hand.length} in hand · ${sd.deck.length} in deck${sd.passed ? ' · passed' : ''}`;
      q(`${cls} .total`).textContent = String(score(st, side));
    }
    const myTurn = st.turn === ME && st.winner === null;
    q('.turn').textContent = st.winner !== null ? '' : myTurn ? `Round ${st.round} · your move` : `Round ${st.round} · ${st.sides[FOE].name} is thinking…`;
    q('.turn').classList.toggle('mine', myTurn);
    q('.pass').toggleAttribute('disabled', !myTurn || this.busy);

    const hand = q('.hand');
    hand.innerHTML = st.sides[ME].hand.map((h) => {
      const d = card(h.def);
      const playable = myTurn && !this.busy && legalTargets(st, ME, h.uid).length > 0;
      const str = d.kind === 'unit' ? `<b class="str ${d.ability === 'hero' ? 'hero' : ''}">${d.strength}</b>` : '';
      const tag = d.kind === 'unit' ? `${ROW_NAME[d.row]}${ABILITY_TAG[d.ability] ? ' · ' + ABILITY_TAG[d.ability] : ''}` : 'Special';
      return `<button class="card ${d.kind} ${this.selected === h.uid ? 'sel' : ''}" data-uid="${h.uid}" ${playable ? '' : 'disabled'} title="${d.name}: ${d.text}">
        ${str}<img src="${cardArt(h.def)}" alt=""><span class="nm">${d.name}</span><span class="tg">${tag}</span></button>`;
    }).join('');
    hand.querySelectorAll<HTMLButtonElement>('.card').forEach((b) => (b.onclick = () => this.pick(Number(b.dataset.uid))));

    const log = q('.log ol');
    log.innerHTML = st.log.slice(-40).map((l) => `<li>${l.replace(/</g, '&lt;')}</li>`).join('');
    log.scrollTop = log.scrollHeight;

    const det = q('.detail');
    const sel = this.selected !== null ? st.sides[ME].hand.find((h) => h.uid === this.selected) : null;
    if (sel) {
      const d = card(sel.def);
      const targets = legalTargets(st, ME, sel.uid);
      const needRow = targets.length > 1;
      det.hidden = false;
      det.innerHTML = `<img src="${cardArt(sel.def)}" alt=""><div><h3>${d.name}</h3><p>${d.text}</p>
        <p class="hint">${needRow ? 'Click one of your glowing rows to choose where it goes.' : 'Click the glowing row, or press Play.'}</p>
        <div class="row">${needRow ? '' : '<button class="play">Play</button>'}<button class="cancel">Cancel</button></div></div>`;
      det.querySelector<HTMLButtonElement>('.play')?.addEventListener('click', () => this.playTo(targets[0]));
      det.querySelector<HTMLButtonElement>('.cancel')!.onclick = () => { this.selected = null; this.highlight(); this.renderUI(); };
    } else det.hidden = true;
  }

  private pick(uid: number) {
    if (this.selected === uid) {
      const t = legalTargets(this.st, ME, uid);
      if (t.length === 1) return this.playTo(t[0]);
    }
    this.selected = uid;
    this.highlight();
    this.renderUI();
  }

  private highlight() {
    const targets = this.selected !== null ? legalTargets(this.st, ME, this.selected) : [];
    for (const l of this.lanes)
      l.glow.visible = targets.some((t) => t.side === 'field' ? l.side === ME : t.side === l.side && t.row === l.row);
  }

  private playTo(t: Target) {
    if (this.selected === null) return;
    const uid = this.selected;
    this.selected = null;
    this.highlight();
    this.act({ type: 'play', uid, target: t });
  }

  /** Click on the 3D field (called by main with normalised device coords). */
  click(ndc: THREE.Vector2) {
    if (this.selected === null || this.busy) return;
    this.ray.setFromCamera(ndc, this.camera);
    const hits = this.ray.intersectObjects(this.lanes.map((l) => l.hit));
    if (!hits.length) return;
    const lane = this.lanes.find((l) => l.hit === hits[0].object)!;
    const targets = legalTargets(this.st, ME, this.selected);
    const t = targets.find((t) => t.side === 'field' || (t.side === lane.side && t.row === lane.row));
    if (t) this.playTo(t);
  }

  // ---------- flow ----------

  private act(a: Action) {
    if (this.busy || this.st.turn !== ME || this.st.winner !== null) return;
    this.step(ME, a);
  }

  private step(side: SideId, a: Action) {
    const roundsBefore = this.st.rounds.length;
    if (!apply(this.st, side, a)) return;
    this.sync();
    if (this.st.rounds.length > roundsBefore) {
      const r = this.st.rounds[this.st.rounds.length - 1];
      const who = r.winner === 'draw' ? 'The round is a draw' : r.winner === ME ? 'You win the round' : `${this.kingdom.ruler} wins the round`;
      this.banner(who, `${r.scores[ME]} – ${r.scores[FOE]}`, 2000);
    }
    if (this.st.winner !== null) {
      setTimeout(() => this.finish(this.st.winner === ME), 2100);
      return;
    }
    this.maybeAI();
  }

  private maybeAI() {
    if (this.st.turn !== FOE || this.st.winner !== null) return;
    this.busy = true;
    this.renderUI();
    setTimeout(() => {
      this.busy = false;
      if (this.st.winner !== null) return;
      this.step(FOE, chooseAction(this.st, FOE, this.kingdom.skill));
    }, 900 + Math.random() * 500);
  }

  private banner(title: string, text: string, ms: number) {
    const b = this.ui.querySelector<HTMLElement>('.banner')!;
    b.querySelector('h2')!.textContent = title;
    b.querySelector('p')!.textContent = text;
    b.hidden = false;
    clearTimeout((b as unknown as { _t: number })._t);
    (b as unknown as { _t: number })._t = window.setTimeout(() => (b.hidden = true), ms);
  }

  private finish(won: boolean, fled = false) {
    this.busy = true;
    const b = this.ui.querySelector<HTMLElement>('.banner')!;
    clearTimeout((b as unknown as { _t: number })._t);
    const draw = this.st.winner === 'draw';
    b.querySelector('h2')!.textContent = fled ? 'You retreat' : won ? 'Victory!' : draw ? 'Stalemate' : 'Defeat';
    b.querySelector('p')!.innerHTML = (fled ? `You leave the field. ${this.kingdom.name} stands, for now.`
      : won ? `${this.kingdom.name} bows to your crown. Its banners now fly your colours.`
      : `${this.kingdom.ruler} holds ${this.kingdom.name}. Regroup and challenge again.`) + '<br><button class="back">Return to the realm</button>';
    b.hidden = false;
    b.querySelector<HTMLButtonElement>('.back')!.onclick = () => this.cb.onEnd(won && !fled);
  }

  // ---------- frame ----------

  update(dt: number, aspect: number) {
    this.t += dt;
    // Pull the camera back on narrow screens so all three slots stay in view.
    const back = aspect < 1 ? 1 / aspect : 1;
    this.camera.position.set(0, 15.5 * back, 9.5 * back);
    this.camera.lookAt(0, 0, 2.3);
    for (const v of this.views.values()) {
      const age = this.t - v.spawn;
      const target = v.slot;
      const p = v.fig.root.position;
      if (age < 0.5) p.set(target.x, target.y + 5 * (1 - age / 0.5) ** 2, target.z);
      else p.lerp(target, Math.min(1, dt * 10));
      v.fig.animate(this.t + v.slot.x, false);
      v.badge.position.set(p.x, p.y + 2.3, p.z);
    }
    this.kings.forEach((k, i) => k.animate(this.t + i, false));
    for (const l of this.lanes) if (l.glow.visible) (l.glow.material as THREE.MeshBasicMaterial).opacity = 0.3 + Math.sin(this.t * 6) * 0.15;
    if (this.hail.visible) {
      const pos = this.hail.geometry.getAttribute('position') as THREE.BufferAttribute;
      for (let i = 0; i < pos.count; i++) { let y = pos.getY(i) - dt * 6; if (y < 0) y = 4; pos.setY(i, y); }
      pos.needsUpdate = true;
    }
  }
}

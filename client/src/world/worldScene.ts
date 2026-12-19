// The overworld: terrain, castles, roaming bands, treasure, landmarks, your king and his army.
import * as THREE from 'three';
import {
  KINGDOMS, BANDS, LANDMARKS, TREASURES, WILDLIFE, BIOMES, HOME, WORLD_SIZE, WATER_LEVEL, heightAt, biomeAt, biomeDef, kingdomLevel, bandLevel, regionId,
  type KingdomDef, type BandDef, type Landmark, type Treasure, type BiomeId,
} from '../../../shared/world';
import { UNITS, powerLevel, type Stack } from '../../../shared/units';
import type { PlayerState } from '../../../shared/protocol';
import { terrainMesh, waterMesh, vegetation, roadDist, groundColor } from './terrain';
import { buildCastle, buildLandmark, buildTreasure, campfire, type Collider } from './structures';
import { makeKing, makeUnit, makeBird, type Figure } from '../figures';
import { makeLabel, setLabel } from '../label';
import type { Progress } from '../state';

export type Target =
  | { kind: 'home' }
  | { kind: 'kingdom'; def: KingdomDef }
  | { kind: 'band'; def: BandDef };

export interface WorldCallbacks {
  onNear(t: Target | null): void;
  onTreasure(t: Treasure): void;
  onLandmark(l: Landmark): void;
  onRegion(id: string): void;
  onBiome(id: BiomeId): void;
  onEncounter(t: Target): void;
  onMove(p: { x: number; y: number; z: number; ry: number; moving: boolean }): void;
}

/** WoW-style difficulty colours for level labels. */
export function levelColor(enemy: number, mine: number): string {
  const d = enemy - mine;
  return d <= -5 ? '#a8a8a8' : d <= -2 ? '#5ad85a' : d <= 1 ? '#ffe04a' : d <= 4 ? '#ff9a3a' : '#ff4a4a';
}

interface CastleView { def: KingdomDef | null; gate: THREE.Vector3; roofs: THREE.Mesh[]; flags: THREE.Mesh[]; ruler?: Figure; label: THREE.Sprite }
interface BandView { def: BandDef; group: THREE.Group; figs: Figure[]; label: THREE.Sprite; home: THREE.Vector3 }
interface Follower { fig: Figure; label: THREE.Sprite; unit: string; last: THREE.Vector3 }
interface Critter { fig: Figure; home: THREE.Vector3; target: THREE.Vector3; wait: number; speed: number }
interface Bird { fig: Figure; center: THREE.Vector3; r: number; h: number; phase: number; speed: number }

export class WorldScene {
  scene = new THREE.Scene();
  camera = new THREE.PerspectiveCamera(55, 1, 0.1, 500);
  player: Figure;
  pos: THREE.Vector3;
  facing = Math.PI;
  camYaw = 0;
  camPitch = 0.5;
  camDist = 12;
  keys = new Set<string>();
  active = true;
  owners: Record<string, string> = {};
  near: Target | null = null;

  private colliders: Collider[] = [];
  private castles: CastleView[] = [];
  private bands = new Map<string, BandView>();
  private treasures = new Map<string, { def: Treasure; group: THREE.Group }>();
  private landmarks: { def: Landmark; label: THREE.Sprite }[] = [];
  private followers: Follower[] = [];
  private trail: THREE.Vector3[] = [];
  private others = new Map<string, { fig: Figure; label: THREE.Sprite; target: THREE.Vector3; ry: number; moving: boolean }>();
  private sun = new THREE.DirectionalLight(0xfff0d8, 2.6);
  private water: THREE.Mesh;
  private t = 0;
  private moveTimer = 0;
  private regionTimer = 0;
  private minimapBase: HTMLCanvasElement;
  private myLevel = 1;
  private critters: Critter[] = [];
  private birds: Bird[] = [];
  private biome: BiomeId | null = null;
  private fogColor = new THREE.Color(0xb8d8f0);

  constructor(private cb: WorldCallbacks, private prog: Progress) {
    const s = this.scene;
    s.background = new THREE.Color(0x9cc8f0);
    s.fog = new THREE.Fog(0xb8d8f0, 80, 260);
    s.add(new THREE.HemisphereLight(0xd8ecff, 0x6a5a3a, 1.25));
    this.sun.position.set(40, 80, 20);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    Object.assign(this.sun.shadow.camera, { left: -45, right: 45, top: 45, bottom: -45, near: 1, far: 220 });
    this.sun.shadow.bias = -0.0005;
    this.sun.shadow.normalBias = 0.04;
    s.add(this.sun, this.sun.target);

    s.add(terrainMesh());
    this.water = waterMesh();
    s.add(this.water, vegetation());
    this.makeSky();

    // castles
    const home = buildCastle(HOME.x, HOME.z, 0xb8b0a0, true);
    s.add(home.group);
    this.colliders.push(...home.colliders);
    const homeLabel = makeLabel('Dawnhold \u00b7 your seat', { height: 0.5, color: '#ffe08a' });
    homeLabel.position.copy(home.gate).add(new THREE.Vector3(0, 3.2, -1));
    s.add(homeLabel);
    this.castles.push({ def: null, gate: home.gate, roofs: home.roofs, flags: home.flags, label: homeLabel });
    for (const k of KINGDOMS) {
      const c = buildCastle(k.x, k.z, k.id === 'highcrown' ? 0x6a6470 : k.id === 'greywater' ? 0x8a9a9a : 0xa39d92, k.id === 'highcrown');
      s.add(c.group);
      this.colliders.push(...c.colliders);
      const ruler = makeKing(k.color, 0x3a3a3a);
      ruler.root.position.copy(c.gate).add(new THREE.Vector3(0, 0, -0.8));
      const label = makeLabel(`${k.name}`, { height: 0.5 });
      label.position.copy(c.gate).add(new THREE.Vector3(0, 3, -0.8));
      s.add(ruler.root, label);
      this.castles.push({ def: k, gate: c.gate, roofs: c.roofs, flags: c.flags, ruler, label });
    }

    for (const l of LANDMARKS) {
      const b = buildLandmark(l.kind, l.x, l.z);
      s.add(b.group);
      this.colliders.push(...b.colliders);
      const label = makeLabel(prog.landmarks.includes(l.id) ? l.name : '?', { height: 0.45, color: '#d8c8ff' });
      label.position.set(l.x, heightAt(l.x, l.z) + 4.6, l.z);
      s.add(label);
      this.landmarks.push({ def: l, label });
    }

    for (const t of TREASURES) {
      if (prog.looted.includes(t.id)) continue;
      const g = buildTreasure(t.kind, t.x, t.z);
      s.add(g);
      this.treasures.set(t.id, { def: t, group: g });
    }

    for (const b of BANDS) if (!prog.bands.includes(b.id)) this.spawnBand(b);

    // harmless wildlife wanders near where it lives; birds circle overhead
    for (const w of WILDLIFE) {
      const look = { deer: { body: 0xa8724a, trim: 0x6a4428 }, rabbit: { body: biomeAt(w.x, w.z) === 'frost' ? 0xf0f0f4 : 0xb8a080, trim: 0x8a7050 }, goat: { body: 0xe0d8c8, trim: 0x8a7a6a }, boar: { body: 0x5a4030, trim: 0x3a2818 }, toad: { body: 0x6a8a3a, trim: 0xc8b85a } }[w.kind as 'deer'] ?? { body: 0x888888, trim: 0x444444 };
      const fig = makeUnit({ ...look, helmet: 'none', weapon: 'none', beast: w.kind as 'deer', scale: w.kind === 'toad' ? 0.35 : w.kind === 'boar' ? 0.8 : 1 });
      const home = new THREE.Vector3(w.x, heightAt(w.x, w.z), w.z);
      fig.root.position.copy(home);
      s.add(fig.root);
      this.critters.push({ fig, home, target: home.clone(), wait: Math.random() * 3, speed: w.kind === 'rabbit' ? 3.5 : w.kind === 'toad' ? 1 : 2.2 });
    }
    for (const b of BIOMES) for (let i = 0; i < 5; i++) {
      const fig = makeBird(b.birds as 'crow');
      s.add(fig.root);
      this.birds.push({ fig, center: new THREE.Vector3(b.x + (i - 2) * 22, 0, b.z + ((i * 37) % 40) - 20), r: 8 + i * 3, h: 16 + i * 2, phase: i * 1.3, speed: 0.25 + (i % 3) * 0.08 });
    }

    this.player = makeKing(prog.color);
    const start = prog.pos ?? { x: HOME.x, z: HOME.z + 16 };
    this.pos = new THREE.Vector3(start.x, heightAt(start.x, start.z), start.z);
    this.player.root.position.copy(this.pos);
    s.add(this.player.root);
    this.setArmy(prog.army);
    this.minimapBase = this.drawMinimapBase();
  }

  // ---------- setup helpers ----------

  private makeSky() {
    const cloudMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, transparent: true, opacity: 0.92 });
    for (let i = 0; i < 30; i++) {
      const c = new THREE.Group();
      for (let j = 0; j < 5; j++) {
        const b = new THREE.Mesh(new THREE.SphereGeometry(2 + Math.random() * 2.5, 10, 8), cloudMat);
        b.scale.y = 0.55;
        b.position.set(j * 2.6 - 5, Math.random() * 0.8, (Math.random() - 0.5) * 3);
        c.add(b);
      }
      c.position.set(Math.random() * WORLD_SIZE * 1.6 - 40, 42 + Math.random() * 10, Math.random() * WORLD_SIZE * 1.6 - 40);
      c.userData.cloud = true;
      this.scene.add(c);
    }
  }

  private spawnBand(b: BandDef) {
    const g = new THREE.Group();
    const y = heightAt(b.x, b.z);
    g.position.set(b.x, y, b.z);
    const fire = campfire();
    g.add(fire);
    const figs: Figure[] = [];
    const units = b.army.map((s) => s.unit);
    for (let i = 0; i < 3; i++) {
      const f = makeUnit(UNITS[units[i % units.length]].look);
      const a = (i / 3) * Math.PI * 2;
      f.root.position.set(Math.cos(a) * 1.8, 0, Math.sin(a) * 1.8);
      f.root.rotation.y = -a - Math.PI / 2;
      g.add(f.root);
      figs.push(f);
    }
    if (b.boss) {
      // bosses camp under a black banner
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 4), new THREE.MeshStandardMaterial({ color: 0x3a2a1a }));
      pole.position.set(-2.6, 2, -1.5);
      const flag = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 1), new THREE.MeshStandardMaterial({ color: 0x1a1218, side: THREE.DoubleSide }));
      flag.position.set(0.7, 1.4, 0);
      pole.add(flag);
      g.add(pole);
      figs.forEach((f) => f.root.scale.multiplyScalar(1.25));
    }
    const label = makeLabel(`${b.name}`, { height: b.boss ? 0.6 : 0.48 });
    label.position.set(b.x, y + (b.boss ? 4.2 : 3.4), b.z);
    this.scene.add(g, label);
    this.bands.set(b.id, { def: b, group: g, figs, label, home: g.position.clone() });
  }

  removeBand(id: string) {
    const v = this.bands.get(id);
    if (!v) return;
    this.scene.remove(v.group, v.label);
    this.bands.delete(id);
    this.resetNear();
  }

  /** Forget what we're standing next to, so the prompt refreshes. */
  resetNear() { this.near = null; this.cb.onNear(null); }

  removeTreasure(id: string) {
    const v = this.treasures.get(id);
    if (v) { this.scene.remove(v.group); this.treasures.delete(id); }
  }

  discoverLandmark(id: string) {
    const l = this.landmarks.find((x) => x.def.id === id);
    if (l) setLabel(l.label, l.def.name, { color: '#d8c8ff' });
  }

  /** Rebuild the soldiers that march behind the king. */
  setArmy(army: Stack[]) {
    for (const f of this.followers) this.scene.remove(f.fig.root, f.label);
    this.followers = army.map((s, i) => {
      const fig = makeUnit(UNITS[s.unit].look);
      fig.root.scale.multiplyScalar(0.85);
      const label = makeLabel(`${s.count} ${UNITS[s.unit].name}`, { height: 0.32, size: 26 });
      const p = this.pos.clone().add(new THREE.Vector3(0, 0, 1.8 * (i + 1)));
      p.y = heightAt(p.x, p.z);
      fig.root.position.copy(p);
      this.scene.add(fig.root, label);
      return { fig, label, unit: s.unit, last: p.clone() };
    });
    this.myLevel = powerLevel(army);
    this.refreshLevels();
  }

  /** Enemy labels show their level, coloured by how they compare with your army. */
  refreshLevels() {
    const my = this.myLevel;
    for (const b of this.bands.values()) { const l = bandLevel(b.def); setLabel(b.label, `${b.def.boss ? '\u2620 ' : ''}${b.def.name} \u00b7 Lv ${l}`, { color: levelColor(l, my) }); }
    for (const c of this.castles) if (c.def) {
      const owner = this.owners[c.def.id];
      if (owner) setLabel(c.label, `${c.def.name} \u00b7 ${owner === this.prog.name ? 'yours' : owner}`, { color: owner === this.prog.name ? '#ffe08a' : '#d8d0c0' });
      else { const l = kingdomLevel(c.def); setLabel(c.label, `${c.def.name} \u00b7 ${c.def.ruler} \u00b7 Lv ${l}`, { color: levelColor(l, my) }); }
    }
  }

  setOwners(owners: Record<string, string>) {
    this.owners = owners;
    for (const c of this.castles) {
      const o = c.def ? owners[c.def.id] : this.prog.name;
      const col = !c.def || o === this.prog.name ? this.prog.color : o ? 0xd4a017 : c.def.color;
      for (const r of c.roofs) (r.material as THREE.MeshStandardMaterial).color.setHex(col);
      for (const f of c.flags) (f.material as THREE.MeshStandardMaterial).color.setHex(col);
      if (c.ruler) c.ruler.root.visible = !o;
    }
    this.refreshLevels();
    this.resetNear();
  }

  // ---------- other players ----------

  syncPlayers(list: PlayerState[], myId: string | null) {
    const seen = new Set<string>();
    for (const p of list) {
      if (p.id === myId) continue;
      seen.add(p.id);
      let o = this.others.get(p.id);
      if (!o) {
        const fig = makeKing(p.color);
        const label = makeLabel(`${p.name}${p.level ? ` \u00b7 Lv ${p.level}` : ''}`, { height: 0.42, color: '#ffe08a' });
        this.scene.add(fig.root, label);
        o = { fig, label, target: new THREE.Vector3(p.x, p.y, p.z), ry: p.ry, moving: p.moving };
        fig.root.position.copy(o.target);
        this.others.set(p.id, o);
      }
      o.target.set(p.x, p.y, p.z); o.ry = p.ry; o.moving = p.moving;
    }
    for (const [id, o] of this.others) if (!seen.has(id)) { this.scene.remove(o.fig.root, o.label); this.others.delete(id); }
  }

  removePlayer(id: string) { const o = this.others.get(id); if (o) { this.scene.remove(o.fig.root, o.label); this.others.delete(id); } }

  // ---------- input ----------

  onKey(e: KeyboardEvent, down: boolean) {
    const k = e.key.toLowerCase();
    if (down) this.keys.add(k); else this.keys.delete(k);
    if (down && k === 'e' && this.near && this.near.kind !== 'home') this.cb.onEncounter(this.near);
  }
  onDrag(dx: number, dy: number) { this.camYaw -= dx * 0.005; this.camPitch = Math.max(0.12, Math.min(1.3, this.camPitch + dy * 0.004)); }
  onWheel(d: number) { this.camDist = Math.max(5, Math.min(40, this.camDist * (1 + Math.sign(d) * 0.1))); }

  // ---------- movement ----------

  private blocked(x: number, z: number, fromX: number, fromZ: number): boolean {
    if (x < 2 || z < 2 || x > WORLD_SIZE - 2 || z > WORLD_SIZE - 2) return true;
    const h = heightAt(x, z);
    if (h < WATER_LEVEL - 1.1) return true; // deep water
    const step = Math.hypot(x - fromX, z - fromZ) || 1e-6;
    if ((h - heightAt(fromX, fromZ)) / step > 1.4) return true; // cliffs
    const r = 0.45;
    for (const c of this.colliders) {
      if (c.kind === 'circle') { if (Math.hypot(x - c.x, z - c.z) < c.r + r) return true; }
      else if (x > c.x0 - r && x < c.x1 + r && z > c.z0 - r && z < c.z1 + r) return true;
    }
    return false;
  }

  update(dt: number) {
    this.t += dt;
    const k = this.keys;
    let fx = 0, fz = 0;
    if (k.has('w') || k.has('arrowup')) fz -= 1;
    if (k.has('s') || k.has('arrowdown')) fz += 1;
    if (k.has('a') || k.has('arrowleft')) fx -= 1;
    if (k.has('d') || k.has('arrowright')) fx += 1;
    const moving = this.active && !!(fx || fz);
    const p = this.pos;
    if (moving) {
      const len = Math.hypot(fx, fz);
      const sin = Math.sin(this.camYaw), cos = Math.cos(this.camYaw);
      const dx = (fx * cos + fz * sin) / len, dz = (-fx * sin + fz * cos) / len;
      const wading = heightAt(p.x, p.z) < WATER_LEVEL;
      const onRoad = roadDist(p.x, p.z) < 2;
      const speed = (k.has('shift') ? 15 : 8) * (wading ? 0.5 : 1) * (onRoad ? 1.15 : 1);
      this.facing = Math.atan2(dx, dz);
      const nx = p.x + dx * speed * dt, nz = p.z + dz * speed * dt;
      if (!this.blocked(nx, p.z, p.x, p.z)) p.x = nx;
      if (!this.blocked(p.x, nz, p.x, p.z)) p.z = nz;
    }
    p.y = Math.max(heightAt(p.x, p.z), WATER_LEVEL - 0.9);

    const fig = this.player;
    fig.root.position.copy(p);
    let dr = this.facing - fig.root.rotation.y;
    dr = Math.atan2(Math.sin(dr), Math.cos(dr));
    fig.root.rotation.y += dr * Math.min(1, dt * 12);
    fig.animate(this.t, moving);

    // army follows along the king's trail
    const lastTrail = this.trail[0];
    if (!lastTrail || lastTrail.distanceTo(p) > 0.25) { this.trail.unshift(p.clone()); if (this.trail.length > 400) this.trail.pop(); }
    this.followers.forEach((f, i) => {
      const want = this.trailPoint(1.9 * (i + 1));
      const fp = f.fig.root.position;
      const prev = fp.clone();
      fp.lerp(want, Math.min(1, dt * 6));
      fp.y = Math.max(heightAt(fp.x, fp.z), WATER_LEVEL - 0.9);
      const v = fp.distanceTo(prev);
      if (v > 0.002) f.fig.root.rotation.y = Math.atan2(fp.x - prev.x, fp.z - prev.z);
      f.fig.animate(this.t + i, v / Math.max(dt, 1e-3) > 0.6);
      f.label.position.set(fp.x, fp.y + 2.4, fp.z);
    });

    // camera
    const target = new THREE.Vector3(p.x, p.y + 1.8, p.z);
    const cp = Math.cos(this.camPitch);
    // pull the camera in if a hill would hide the king
    let dist = this.camDist;
    const dir = new THREE.Vector3(Math.sin(this.camYaw) * cp, Math.sin(this.camPitch), Math.cos(this.camYaw) * cp);
    for (let i = 1; i <= 12; i++) {
      const q = target.clone().addScaledVector(dir, (this.camDist * i) / 12);
      const inWall = q.y < heightAt(q.x, q.z) + 9 && this.colliders.some((c) => c.kind === 'circle' ? Math.hypot(q.x - c.x, q.z - c.z) < c.r + 0.3 : q.x > c.x0 - 0.3 && q.x < c.x1 + 0.3 && q.z > c.z0 - 0.3 && q.z < c.z1 + 0.3);
      if (heightAt(q.x, q.z) + 0.6 > q.y || inWall) { dist = Math.max(3, (this.camDist * (i - 1)) / 12); break; }
    }
    const cam = target.clone().addScaledVector(dir, dist);
    cam.y = Math.max(cam.y, heightAt(cam.x, cam.z) + 1);
    if (this.camera.position.distanceTo(cam) > 25) this.camera.position.copy(cam);
    else this.camera.position.lerp(cam, Math.min(1, dt * 8));
    this.camera.lookAt(target);

    this.sun.position.set(p.x + 35, p.y + 70, p.z + 25);
    this.sun.target.position.copy(p);
    // the air takes on the colour of the land you're in
    const bio = biomeAt(p.x, p.z);
    this.fogColor.lerp(new THREE.Color(biomeDef(bio).fog), Math.min(1, dt * 0.8));
    (this.scene.fog as THREE.Fog).color.copy(this.fogColor);
    (this.scene.background as THREE.Color).copy(this.fogColor).lerp(new THREE.Color(0x8ab8e8), 0.45);
    if (bio !== this.biome) { const first = this.biome === null; this.biome = bio; if (!first || this.active) this.cb.onBiome(bio); }
    for (const c of this.critters) {
      const cp2 = c.fig.root.position;
      if (cp2.distanceTo(p) > 90) continue; // only animate what's nearby
      const flee = cp2.distanceTo(p) < 6;
      if (flee) c.target.copy(cp2).add(cp2.clone().sub(p).setY(0).normalize().multiplyScalar(6));
      const d = Math.hypot(c.target.x - cp2.x, c.target.z - cp2.z);
      if (d < 0.3) {
        c.wait -= dt;
        c.fig.animate(this.t, false);
        if (c.wait <= 0) { c.wait = 2 + Math.random() * 5; c.target.set(c.home.x + (Math.random() - 0.5) * 16, 0, c.home.z + (Math.random() - 0.5) * 16); }
      } else {
        const sp = c.speed * (flee ? 2.2 : 1) * dt;
        const nx = cp2.x + ((c.target.x - cp2.x) / d) * sp, nz = cp2.z + ((c.target.z - cp2.z) / d) * sp;
        if (heightAt(nx, nz) > WATER_LEVEL - 0.2) { cp2.x = nx; cp2.z = nz; } else c.target.copy(cp2);
        c.fig.root.rotation.y = Math.atan2(c.target.x - cp2.x, c.target.z - cp2.z);
        c.fig.animate(this.t, true);
      }
      cp2.y = heightAt(cp2.x, cp2.z);
    }
    for (const b of this.birds) {
      const a = this.t * b.speed + b.phase;
      b.fig.root.position.set(b.center.x + Math.cos(a) * b.r, heightAt(b.center.x, b.center.z) + b.h + Math.sin(a * 2) * 1.5, b.center.z + Math.sin(a) * b.r);
      b.fig.root.rotation.y = -a;
      b.fig.animate(this.t + b.phase, true);
    }
    const wt = (this.water.material as THREE.MeshStandardMaterial).map!;
    wt.offset.set(this.t * 0.004, this.t * 0.002);
    for (const c of this.scene.children) if (c.userData.cloud) { c.position.x += dt * 1.5; if (c.position.x > WORLD_SIZE + 60) c.position.x = -60; }

    for (const c of this.castles) {
      c.flags.forEach((f, i) => { f.rotation.y = Math.sin(this.t * 2.2 + i) * 0.2; });
      if (c.ruler?.root.visible) {
        c.ruler.animate(this.t, false);
        const d = Math.hypot(p.x - c.ruler.root.position.x, p.z - c.ruler.root.position.z);
        const want = d < 16 ? Math.atan2(p.x - c.ruler.root.position.x, p.z - c.ruler.root.position.z) : 0;
        c.ruler.root.rotation.y += (want - c.ruler.root.rotation.y) * Math.min(1, dt * 4);
      }
    }
    for (const b of this.bands.values()) {
      b.figs.forEach((f, i) => {
        // camp members pace around the fire
        const a = this.t * 0.25 + (i / 3) * Math.PI * 2;
        const r = 1.8 + Math.sin(this.t * 0.6 + i) * 0.4;
        f.root.position.set(Math.cos(a) * r, heightAt(b.home.x + Math.cos(a) * r, b.home.z + Math.sin(a) * r) - b.home.y, Math.sin(a) * r);
        f.root.rotation.y = -a;
        f.animate(this.t + i, true);
      });
    }
    for (const t of this.treasures.values()) t.group.rotation.y += dt * (t.def.kind === 'chest' ? 0 : 0.8);
    for (const o of this.others.values()) {
      o.fig.root.position.lerp(o.target, Math.min(1, dt * 10));
      o.fig.root.rotation.y = o.ry;
      o.fig.animate(this.t, o.moving);
      o.label.position.copy(o.fig.root.position).add(new THREE.Vector3(0, 2.8, 0));
    }

    if (!this.active) return;

    // treasure and landmarks are picked up / discovered by walking close
    for (const t of this.treasures.values()) if (Math.hypot(p.x - t.def.x, p.z - t.def.z) < 1.8) this.cb.onTreasure(t.def);
    for (const l of this.landmarks) if (!this.prog.landmarks.includes(l.def.id) && Math.hypot(p.x - l.def.x, p.z - l.def.z) < 7) this.cb.onLandmark(l.def);

    this.regionTimer -= dt;
    if (this.regionTimer <= 0) { this.regionTimer = 0.5; const r = regionId(p.x, p.z); if (!this.prog.regions.includes(r)) this.cb.onRegion(r); }

    // what are we standing next to?
    let near: Target | null = null;
    for (const c of this.castles) if (Math.hypot(p.x - c.gate.x, p.z - c.gate.z) < 4.5) near = c.def ? { kind: 'kingdom', def: c.def } : { kind: 'home' };
    for (const b of this.bands.values()) if (Math.hypot(p.x - b.home.x, p.z - b.home.z) < 5) near = { kind: 'band', def: b.def };
    const id = (t: Target | null) => (t ? (t.kind === 'home' ? 'home' : t.def.id) : '');
    if (id(near) !== id(this.near)) { this.near = near; this.cb.onNear(near); }

    this.moveTimer -= dt;
    if (this.moveTimer <= 0) { this.moveTimer = 0.1; this.cb.onMove({ x: p.x, y: p.y, z: p.z, ry: fig.root.rotation.y, moving }); }
  }

  private trailPoint(dist: number): THREE.Vector3 {
    let acc = 0;
    for (let i = 1; i < this.trail.length; i++) {
      const seg = this.trail[i - 1].distanceTo(this.trail[i]);
      if (acc + seg >= dist) return this.trail[i - 1].clone().lerp(this.trail[i], (dist - acc) / seg);
      acc += seg;
    }
    const last = this.trail[this.trail.length - 1] ?? this.pos;
    return last.clone().add(new THREE.Vector3(0, 0, 0.01));
  }

  // ---------- minimap ----------

  private drawMinimapBase(): HTMLCanvasElement {
    const S = WORLD_SIZE / 2;
    const cv = document.createElement('canvas');
    cv.width = cv.height = S;
    const g = cv.getContext('2d')!;
    const img = g.createImageData(S, S);
    const c = new THREE.Color();
    for (let z = 0; z < S; z++) for (let x = 0; x < S; x++) {
      const wx = x * 2, wz = z * 2, h = heightAt(wx, wz);
      if (h < WATER_LEVEL) c.setRGB(0.2, 0.43, 0.67); else groundColor(wx, wz, h, c);
      const k = 0.85 + Math.min(h, 16) * 0.012;
      img.data.set([c.r * 255 * k, c.g * 255 * k, c.b * 255 * k, 255], (z * S + x) * 4);
    }
    g.putImageData(img, 0, 0);
    return cv;
  }

  drawMinimap(cv: HTMLCanvasElement) {
    const g = cv.getContext('2d')!;
    const s = cv.width / WORLD_SIZE;
    g.drawImage(this.minimapBase, 0, 0, cv.width, cv.height);
    const dot = (x: number, z: number, col: string, r: number) => { g.fillStyle = '#1a1208'; g.fillRect(x * s - r - 1, z * s - r - 1, r * 2 + 2, r * 2 + 2); g.fillStyle = col; g.fillRect(x * s - r, z * s - r, r * 2, r * 2); };
    for (const c of this.castles) {
      const col = (c.roofs[0].material as THREE.MeshStandardMaterial).color.getHexString();
      dot(c.gate.x, c.gate.z - 10, `#${col}`, 5);
    }
    for (const b of this.bands.values()) dot(b.home.x, b.home.z, levelColor(bandLevel(b.def), this.myLevel), 2.5);
    for (const l of this.landmarks) if (this.prog.landmarks.includes(l.def.id)) dot(l.def.x, l.def.z, '#d8c8ff', 2);
    for (const o of this.others.values()) dot(o.fig.root.position.x, o.fig.root.position.z, '#ffe08a', 2);
    const px = this.pos.x * s, pz = this.pos.z * s;
    g.save(); g.translate(px, pz); g.rotate(-this.player.root.rotation.y + Math.PI);
    g.fillStyle = '#fff'; g.strokeStyle = '#000'; g.lineWidth = 1.5;
    g.beginPath(); g.moveTo(0, -7); g.lineTo(5, 6); g.lineTo(-5, 6); g.closePath(); g.fill(); g.stroke();
    g.restore();
  }
}

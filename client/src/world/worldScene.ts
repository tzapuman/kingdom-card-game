// The overworld: terrain, castles, your king, other players, and challenge prompts.
import * as THREE from 'three';
import { KINGDOMS, HOME, WORLD_SIZE, WATER_LEVEL, biomeAt, type KingdomDef } from '../../../shared/world';
import type { PlayerState } from '../../../shared/protocol';
import { VoxelWorld, waterMesh } from './voxels';
import { makeKing, type Figure } from '../figures';
import { makeLabel } from '../label';

interface Castle { def: KingdomDef | null; gate: THREE.Vector3; flags: THREE.Mesh[]; ruler?: Figure; rulerLabel?: THREE.Sprite }

export interface WorldCallbacks {
  onNear(k: KingdomDef | null, mine: boolean, owner: string | null): void;
  onChallenge(k: KingdomDef): void;
  onMove(p: { x: number; y: number; z: number; ry: number; moving: boolean }): void;
}

const BANNER_GOLD = 0xd4a017;

export class WorldScene {
  scene = new THREE.Scene();
  camera = new THREE.PerspectiveCamera(60, 1, 0.1, 400);
  vox = new VoxelWorld();
  player: Figure;
  pos = new THREE.Vector3(HOME.x + 0.5, 7, HOME.z + 12);
  vy = 0;
  grounded = false;
  facing = Math.PI;
  camYaw = 0;
  camPitch = 0.45;
  camDist = 9;
  keys = new Set<string>();
  castles: Castle[] = [];
  others = new Map<string, { fig: Figure; label: THREE.Sprite; target: THREE.Vector3; ry: number; moving: boolean }>();
  owners: Record<string, string> = {};
  myName = '';
  myColor = BANNER_GOLD;
  near: Castle | null = null;
  active = true;
  private sun = new THREE.DirectionalLight(0xfff1d6, 2.2);
  private clouds = new THREE.Group();
  private t = 0;
  private moveTimer = 0;
  private minimapBase: HTMLCanvasElement;

  constructor(private cb: WorldCallbacks, name: string, color: number) {
    this.myName = name;
    this.myColor = color;
    const s = this.scene;
    s.background = new THREE.Color(0x9fd0ff);
    s.fog = new THREE.Fog(0x9fd0ff, 60, 170);
    s.add(new THREE.HemisphereLight(0xcfe8ff, 0x5a4a30, 1.1));
    this.sun.position.set(40, 80, 20);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    Object.assign(this.sun.shadow.camera, { left: -40, right: 40, top: 40, bottom: -40, near: 1, far: 200 });
    this.sun.shadow.bias = -0.0008;
    s.add(this.sun, this.sun.target);

    // Roads from home to every kingdom, then castles, then trees around them.
    for (const k of KINGDOMS) this.vox.addPath(HOME.x, HOME.z + 9, k.x, k.z + 9);
    this.castles.push(this.buildCastle(HOME.x, HOME.z, null));
    for (const k of KINGDOMS) this.castles.push(this.buildCastle(k.x, k.z, k));
    this.vox.populateTrees();
    s.add(this.vox.mesh(), waterMesh());

    this.makeClouds();
    s.add(this.clouds);

    this.player = makeKing(color);
    s.add(this.player.root);
    this.pos.y = this.vox.groundBelow(this.pos.x, this.pos.z, 40);

    this.minimapBase = this.drawMinimapBase();
    this.refreshFlags();
  }

  // ---------- construction ----------

  private buildCastle(cx: number, cz: number, def: KingdomDef | null): Castle {
    const v = this.vox;
    const b = v.height(cx, cz) + 1;
    const R = 7;
    for (let dx = -R; dx <= R; dx++) for (let dz = -R; dz <= R; dz++) {
      const ring = Math.abs(dx) === R || Math.abs(dz) === R;
      const x = cx + dx, z = cz + dz;
      if (Math.abs(dx) < R && Math.abs(dz) < R) v.paths.add(x | (z << 9)); // courtyard
      if (!ring) continue;
      for (let y = b; y < b + 4; y++) v.set(x, y, z, 'brick');
      if ((dx + dz) % 2 === 0) v.set(x, b + 4, z, 'brick');
    }
    // gate in the south wall
    for (let dx = -1; dx <= 1; dx++) for (let y = b; y < b + 3; y++) v.set(cx + dx, y, cz + R, null);
    for (let dx = -2; dx <= 2; dx++) v.set(cx + dx, b + 3, cz + R, 'cobble');
    // corner towers
    const flags: THREE.Mesh[] = [];
    for (const [tx, tz] of [[-R, -R], [R, -R], [-R, R], [R, R]]) {
      for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) {
        for (let y = b; y < b + 7; y++) v.set(cx + tx + dx, y, cz + tz + dz, 'cobble');
        if ((dx + dz) % 2 === 0 && !(dx === 0 && dz === 0)) v.set(cx + tx + dx, b + 7, cz + tz + dz, 'cobble');
      }
      flags.push(this.flagPole(cx + tx + 0.5, b + 7, cz + tz + 0.5));
    }
    // keep with a door and a tiled roof
    for (let dx = -2; dx <= 2; dx++) for (let dz = -2; dz <= 2; dz++) for (let y = b; y < b + 8; y++) v.set(cx + dx, y, cz + dz, 'brick');
    v.set(cx, b, cz + 2, 'gate'); v.set(cx, b + 1, cz + 2, 'gate');
    for (const y of [b + 4, b + 5]) { v.set(cx - 1, y, cz + 2, 'plank'); v.set(cx + 1, y, cz + 2, 'plank'); v.set(cx + 2, y, cz, 'plank'); v.set(cx - 2, y, cz, 'plank'); }
    for (let l = 0; l < 3; l++) {
      const r = 3 - l;
      for (let dx = -r; dx <= r; dx++) for (let dz = -r; dz <= r; dz++) if (Math.max(Math.abs(dx), Math.abs(dz)) === r || l === 2) v.set(cx + dx, b + 8 + l, cz + dz, 'roof');
    }
    v.set(cx, b + 11, cz, 'gold');
    flags.push(this.flagPole(cx + 0.5, b + 12, cz + 0.5, 1.4));

    const gate = new THREE.Vector3(cx + 0.5, b, cz + R + 3);
    const castle: Castle = { def, gate, flags };
    if (def) {
      const ruler = makeKing(def.color, 0x3a3a3a);
      ruler.root.position.set(cx + 0.5, b, cz + R + 2.2);
      this.scene.add(ruler.root);
      const label = makeLabel(`${def.ruler} · ${def.name}`, { height: 0.42 });
      label.position.set(cx + 0.5, b + 2.6, cz + R + 2.2);
      this.scene.add(label);
      castle.ruler = ruler;
      castle.rulerLabel = label;
    } else {
      const label = makeLabel('Your castle', { height: 0.42, color: '#ffe08a' });
      label.position.set(cx + 0.5, b + 3.2, cz + R + 1);
      this.scene.add(label);
    }
    return castle;
  }

  private flagPole(x: number, y: number, z: number, scale = 1): THREE.Mesh {
    const pole = new THREE.Mesh(new THREE.BoxGeometry(0.1, 2.4 * scale, 0.1), new THREE.MeshLambertMaterial({ color: 0x5a3a20 }));
    pole.position.set(x, y + 1.2 * scale, z);
    const flag = new THREE.Mesh(new THREE.BoxGeometry(1.1 * scale, 0.7 * scale, 0.05), new THREE.MeshLambertMaterial({ color: 0xffffff }));
    flag.position.set(0.58 * scale, 0.8 * scale, 0);
    flag.castShadow = true;
    pole.add(flag);
    this.scene.add(pole);
    return flag;
  }

  private makeClouds() {
    const mat = new THREE.MeshLambertMaterial({ color: 0xffffff, transparent: true, opacity: 0.9 });
    for (let i = 0; i < 26; i++) {
      const c = new THREE.Group();
      const n = 2 + Math.floor(Math.random() * 4);
      for (let j = 0; j < n; j++) {
        const m = new THREE.Mesh(new THREE.BoxGeometry(4 + Math.random() * 8, 1.5, 3 + Math.random() * 6), mat);
        m.position.set(j * 4 - n * 2, 0, (Math.random() - 0.5) * 4);
        c.add(m);
      }
      c.position.set(Math.random() * WORLD_SIZE * 1.4 - 20, 34 + Math.random() * 8, Math.random() * WORLD_SIZE * 1.4 - 20);
      this.clouds.add(c);
    }
  }

  // ---------- ownership ----------

  setOwners(owners: Record<string, string>) {
    this.owners = owners;
    this.refreshFlags();
    this.near = null; // re-announce the castle we're standing at, since its owner may have changed
  }

  private flagColor(c: Castle): number {
    if (!c.def) return this.myColor;
    const o = this.owners[c.def.id];
    if (!o) return c.def.color;
    return o === this.myName ? this.myColor : BANNER_GOLD;
  }

  private refreshFlags() {
    for (const c of this.castles) {
      const col = this.flagColor(c);
      for (const f of c.flags) (f.material as THREE.MeshLambertMaterial).color.setHex(col);
      if (c.def && c.ruler) {
        const conquered = !!this.owners[c.def.id];
        c.ruler.root.visible = !conquered;
        if (c.rulerLabel) c.rulerLabel.visible = !conquered;
      }
    }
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
        const label = makeLabel(p.name, { height: 0.4, color: '#ffe08a' });
        this.scene.add(fig.root, label);
        o = { fig, label, target: new THREE.Vector3(p.x, p.y, p.z), ry: p.ry, moving: p.moving };
        fig.root.position.copy(o.target);
        this.others.set(p.id, o);
      }
      o.target.set(p.x, p.y, p.z);
      o.ry = p.ry;
      o.moving = p.moving;
    }
    for (const [id, o] of this.others) if (!seen.has(id)) this.removeOther(id, o);
  }

  removePlayer(id: string) { const o = this.others.get(id); if (o) this.removeOther(id, o); }
  private removeOther(id: string, o: { fig: Figure; label: THREE.Sprite }) { this.scene.remove(o.fig.root, o.label); this.others.delete(id); }

  // ---------- input ----------

  onKey(e: KeyboardEvent, down: boolean) {
    const k = e.key.toLowerCase();
    if (down) this.keys.add(k); else this.keys.delete(k);
    if (down && k === 'e' && this.near?.def && this.owners[this.near.def.id] !== this.myName) this.cb.onChallenge(this.near.def);
  }

  onDrag(dx: number, dy: number) {
    this.camYaw -= dx * 0.005;
    this.camPitch = Math.max(0.05, Math.min(1.35, this.camPitch + dy * 0.004));
  }

  onWheel(d: number) { this.camDist = Math.max(3.5, Math.min(30, this.camDist * (1 + Math.sign(d) * 0.1))); }

  // ---------- simulation ----------

  private blocked(x: number, y: number, z: number): boolean {
    const r = 0.3;
    for (const [ox, oz] of [[-r, -r], [r, -r], [-r, r], [r, r]])
      for (const oy of [0.1, 1.0, 1.7]) if (this.vox.solid(x + ox, y + oy, z + oz)) return true;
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
    const moving = !!(fx || fz);
    const p = this.pos;
    if (moving && this.active) {
      const len = Math.hypot(fx, fz);
      const sin = Math.sin(this.camYaw), cos = Math.cos(this.camYaw);
      const dx = (fx * cos + fz * sin) / len, dz = (-fx * sin + fz * cos) / len;
      const wading = p.y < WATER_LEVEL + 1;
      const speed = (k.has('shift') ? 10 : 5.5) * (wading ? 0.55 : 1);
      this.facing = Math.atan2(dx, dz);
      for (const [ax, az] of [[dx * speed * dt, 0], [0, dz * speed * dt]]) {
        const nx = p.x + ax, nz = p.z + az;
        if (nx < 1 || nz < 1 || nx > WORLD_SIZE - 1 || nz > WORLD_SIZE - 1) continue;
        if (!this.blocked(nx, p.y, nz)) { p.x = nx; p.z = nz; }
        else if (this.grounded && !this.blocked(nx, p.y + 1.05, nz)) { p.x = nx; p.z = nz; p.y += 1.05; } // step up one block
      }
    }
    if (this.active && this.grounded && k.has(' ')) { this.vy = 8.5; this.grounded = false; }
    this.vy -= 26 * dt;
    let ny = p.y + this.vy * dt;
    const ground = this.vox.groundBelow(p.x, p.z, p.y + 0.05);
    if (this.vy > 0 && this.blocked(p.x, ny + 0.2, p.z)) { this.vy = 0; ny = p.y; }
    if (ny <= ground) { ny = ground; this.vy = 0; this.grounded = true; } else this.grounded = false;
    p.y = ny;

    // king
    const fig = this.player;
    fig.root.position.copy(p);
    let dr = this.facing - fig.root.rotation.y;
    dr = Math.atan2(Math.sin(dr), Math.cos(dr));
    fig.root.rotation.y += dr * Math.min(1, dt * 12);
    fig.animate(this.t, moving && this.active);

    // camera
    const target = new THREE.Vector3(p.x, p.y + 1.6, p.z);
    const cp = Math.cos(this.camPitch);
    const cam = new THREE.Vector3(
      target.x + Math.sin(this.camYaw) * cp * this.camDist,
      target.y + Math.sin(this.camPitch) * this.camDist,
      target.z + Math.cos(this.camYaw) * cp * this.camDist,
    );
    const g = this.vox.groundBelow(cam.x, cam.z, cam.y + 20);
    if (cam.y < g + 0.6) cam.y = g + 0.6;
    this.camera.position.lerp(cam, Math.min(1, dt * 10));
    this.camera.lookAt(target);

    // sun follows the player so shadows stay crisp nearby
    this.sun.position.set(p.x + 30, p.y + 60, p.z + 20);
    this.sun.target.position.copy(p);

    for (const c of this.clouds.children) { c.position.x += dt * 1.2; if (c.position.x > WORLD_SIZE + 40) c.position.x = -40; }

    // flags flutter, rulers idle and watch you
    for (const c of this.castles) {
      c.flags.forEach((f, i) => { f.rotation.y = Math.sin(this.t * 2 + i) * 0.25; });
      if (c.ruler) {
        c.ruler.animate(this.t, false);
        const d = Math.hypot(p.x - c.ruler.root.position.x, p.z - c.ruler.root.position.z);
        const want = d < 14 ? Math.atan2(p.x - c.ruler.root.position.x, p.z - c.ruler.root.position.z) : 0;
        c.ruler.root.rotation.y += (want - c.ruler.root.rotation.y) * Math.min(1, dt * 4);
      }
    }

    // other kings glide to their reported positions
    for (const o of this.others.values()) {
      o.fig.root.position.lerp(o.target, Math.min(1, dt * 10));
      o.fig.root.rotation.y = o.ry;
      o.fig.animate(this.t, o.moving);
      o.label.position.copy(o.fig.root.position).add(new THREE.Vector3(0, 2.5, 0));
    }

    // which castle gate are we standing at?
    let near: Castle | null = null;
    for (const c of this.castles) if (Math.hypot(p.x - c.gate.x, p.z - c.gate.z) < 4.5) near = c;
    if (near !== this.near) {
      this.near = near;
      const owner = near?.def ? this.owners[near.def.id] ?? null : null;
      this.cb.onNear(near?.def ?? null, !!near && (!near.def || owner === this.myName), owner);
    }

    this.moveTimer -= dt;
    if (this.moveTimer <= 0) { this.moveTimer = 0.1; this.cb.onMove({ x: p.x, y: p.y, z: p.z, ry: fig.root.rotation.y, moving }); }
  }

  // ---------- minimap ----------

  private drawMinimapBase(): HTMLCanvasElement {
    const cv = document.createElement('canvas');
    cv.width = cv.height = WORLD_SIZE;
    const g = cv.getContext('2d')!;
    const img = g.createImageData(WORLD_SIZE, WORLD_SIZE);
    for (let z = 0; z < WORLD_SIZE; z++) for (let x = 0; x < WORLD_SIZE; x++) {
      const h = this.vox.height(x, z);
      const bio = biomeAt(x, z, h);
      let c = h <= WATER_LEVEL - 1 ? [46, 111, 192] : bio === 'sand' ? [220, 203, 138] : bio === 'snow' ? [240, 244, 250] : bio === 'stone' ? [138, 138, 138] : [95, 158, 58];
      if (this.vox.paths.has(x | (z << 9)) && bio === 'grass') c = [154, 122, 82];
      const k = 0.8 + h * 0.025;
      const i = (z * WORLD_SIZE + x) * 4;
      img.data.set([c[0] * k, c[1] * k, c[2] * k, 255], i);
    }
    g.putImageData(img, 0, 0);
    return cv;
  }

  drawMinimap(cv: HTMLCanvasElement) {
    const g = cv.getContext('2d')!;
    const s = cv.width / WORLD_SIZE;
    g.imageSmoothingEnabled = false;
    g.drawImage(this.minimapBase, 0, 0, cv.width, cv.height);
    for (const c of this.castles) {
      const hex = '#' + this.flagColor(c).toString(16).padStart(6, '0');
      const x = (c.gate.x) * s, z = (c.gate.z - 10) * s;
      g.fillStyle = '#1a1208'; g.fillRect(x - 6, z - 6, 12, 12);
      g.fillStyle = hex; g.fillRect(x - 4, z - 4, 8, 8);
    }
    for (const o of this.others.values()) { g.fillStyle = '#ffe08a'; g.fillRect(o.fig.root.position.x * s - 2, o.fig.root.position.z * s - 2, 4, 4); }
    const px = this.pos.x * s, pz = this.pos.z * s;
    g.save(); g.translate(px, pz); g.rotate(-this.player.root.rotation.y + Math.PI);
    g.fillStyle = '#fff'; g.strokeStyle = '#000'; g.lineWidth = 1.5;
    g.beginPath(); g.moveTo(0, -6); g.lineTo(4.5, 5); g.lineTo(-4.5, 5); g.closePath(); g.fill(); g.stroke();
    g.restore();
  }
}

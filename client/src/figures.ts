// Characters in a chunky, hand-painted style: rounded blocks, big shoulders, smooth shading.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { paintTex, metalTex, woodTex, faceTex, maskTex } from './textures';
import type { UnitLook } from '../../shared/units';

const P = 1 / 16;

// ---------- materials & geometry caches ----------

type Kind = 'cloth' | 'metal' | 'wood' | 'skin' | 'gold' | 'glow' | 'fur';
const mats = new Map<string, THREE.Material>();
export function mat(kind: Kind, color: number): THREE.Material {
  const k = `${kind}-${color}`;
  let m = mats.get(k);
  if (!m) {
    switch (kind) {
      case 'metal': m = new THREE.MeshStandardMaterial({ map: metalTex(color), metalness: 0.65, roughness: 0.35 }); break;
      case 'gold': m = new THREE.MeshStandardMaterial({ map: metalTex(color), metalness: 0.85, roughness: 0.25 }); break;
      case 'wood': m = new THREE.MeshStandardMaterial({ map: woodTex(color), roughness: 0.85 }); break;
      case 'glow': m = new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 1.4, roughness: 0.4 }); break;
      case 'fur': m = new THREE.MeshStandardMaterial({ map: paintTex(color, 0.45), roughness: 1 }); break;
      default: m = new THREE.MeshStandardMaterial({ map: paintTex(color, kind === 'skin' ? 0.1 : 0.28), roughness: 0.85 });
    }
    mats.set(k, m);
  }
  return m;
}

const geos = new Map<string, THREE.BufferGeometry>();
function rgeo(w: number, h: number, d: number, r: number) {
  const k = `${w}|${h}|${d}|${r}`;
  let g = geos.get(k);
  if (!g) { g = new RoundedBoxGeometry(w, h, d, 3, Math.min(w, h, d) * r); geos.set(k, g); }
  return g;
}

function rbox(w: number, h: number, d: number, m: THREE.Material | THREE.Material[], r = 0.3): THREE.Mesh {
  const mesh = new THREE.Mesh(rgeo(w, h, d, r), m);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}
function cyl(rt: number, rb: number, h: number, m: THREE.Material, seg = 12): THREE.Mesh {
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), m);
  mesh.castShadow = true;
  return mesh;
}
function ball(r: number, m: THREE.Material, sx = 1, sy = 1, sz = 1): THREE.Mesh {
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(r, 16, 12), m);
  mesh.scale.set(sx, sy, sz);
  mesh.castShadow = true;
  return mesh;
}
const at = <T extends THREE.Object3D>(o: T, x: number, y: number, z: number): T => { o.position.set(x, y, z); return o; };

function limb(w: number, h: number, d: number, m: THREE.Material, ...extra: THREE.Object3D[]): THREE.Group {
  const g = new THREE.Group();
  g.add(at(rbox(w, h, d, m, 0.4), 0, -h / 2, 0), ...extra);
  return g;
}

export interface Figure { root: THREE.Group; animate(t: number, moving: boolean): void; strike?: THREE.Group }

// ---------- equipment ----------

const STEEL = 0xb8bec8, DARK = 0x3a3a42, WOOD = 0x7a5432, GOLD = 0xe0b030;

function weapon(kind: UnitLook['weapon'] | 'scepter', trim: number): THREE.Group {
  const g = new THREE.Group();
  const steel = mat('metal', STEEL), wood = mat('wood', WOOD);
  switch (kind) {
    case 'spear': case 'pitchfork':
      g.add(at(cyl(0.6 * P, 0.6 * P, 32 * P, wood, 6), 0, 6 * P, 0));
      if (kind === 'spear') { const tip = at(new THREE.Mesh(new THREE.ConeGeometry(1.6 * P, 6 * P, 4), steel), 0, 25 * P, 0); g.add(tip); }
      else for (const dx of [-1.6, 0, 1.6]) g.add(at(cyl(0.35 * P, 0.35 * P, 6 * P, steel, 4), dx * P, 24 * P, 0));
      break;
    case 'sword': case 'dagger': {
      const len = kind === 'sword' ? 15 : 7;
      g.add(at(rbox(1.6 * P, len * P, 0.6 * P, steel, 0.2), 0, (len / 2 + 2) * P, 0));
      g.add(at(rbox(6 * P, 1.2 * P, 1.6 * P, mat('gold', trim === STEEL ? GOLD : trim), 0.4), 0, 1.6 * P, 0));
      g.add(at(ball(1 * P, mat('gold', GOLD)), 0, -1.5 * P, 0));
      break;
    }
    case 'axe':
      g.add(at(cyl(0.7 * P, 0.7 * P, 20 * P, wood, 6), 0, 5 * P, 0));
      g.add(at(rbox(1 * P, 7 * P, 6 * P, steel, 0.25), 0, 13 * P, 3 * P));
      break;
    case 'mace':
      g.add(at(cyl(0.7 * P, 0.7 * P, 14 * P, wood, 6), 0, 3 * P, 0));
      g.add(at(ball(2.6 * P, mat('metal', DARK)), 0, 11 * P, 0));
      for (const [x, y, z] of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, 0, 1], [0, 0, -1]]) g.add(at(new THREE.Mesh(new THREE.ConeGeometry(0.8 * P, 2 * P, 5), steel), x * 3 * P, 11 * P + y * 3 * P, z * 3 * P));
      break;
    case 'bow': {
      const arc = new THREE.Mesh(new THREE.TorusGeometry(11 * P, 0.8 * P, 6, 18, Math.PI * 0.9), mat('wood', 0x6a4424));
      arc.rotation.z = Math.PI / 2 + Math.PI * 0.05;
      arc.position.x = -6 * P;
      g.add(arc, at(cyl(0.15 * P, 0.15 * P, 21 * P, mat('cloth', 0xeeeeee), 4), -6.3 * P, 0, 0));
      g.rotation.y = Math.PI / 2;
      break;
    }
    case 'crossbow':
      g.add(at(rbox(2 * P, 2 * P, 13 * P, wood, 0.3), 0, 0, 5 * P));
      g.add(at(rbox(13 * P, 1.2 * P, 1.4 * P, steel, 0.4), 0, 0, 10 * P));
      g.position.y = -2 * P;
      break;
    case 'banner':
      g.add(at(cyl(0.6 * P, 0.6 * P, 38 * P, wood, 6), 0, 10 * P, 0));
      g.add(at(rbox(0.5 * P, 12 * P, 9 * P, mat('cloth', trim), 0.2), 0, 22 * P, 5 * P));
      g.add(at(new THREE.Mesh(new THREE.ConeGeometry(1.2 * P, 3 * P, 6), mat('gold', GOLD)), 0, 30 * P, 0));
      break;
    case 'staff': case 'scepter': {
      const len = kind === 'staff' ? 30 : 13;
      g.add(at(cyl(0.7 * P, 0.7 * P, len * P, kind === 'staff' ? wood : mat('gold', GOLD), 6), 0, (len / 2 - 4) * P, 0));
      g.add(at(ball(2 * P, mat('glow', kind === 'staff' ? 0xffd860 : 0xff4040)), 0, (len - 3) * P, 0));
      break;
    }
    default: break;
  }
  return g;
}

function shieldMesh(color: number): THREE.Group {
  const g = new THREE.Group();
  const face = rbox(1.2 * P, 13 * P, 10 * P, mat('cloth', color), 0.35);
  g.add(face);
  g.add(at(rbox(1.4 * P, 13.6 * P, 1 * P, mat('metal', STEEL), 0.4), 0, 0, 0));
  g.add(at(ball(2.2 * P, mat('gold', GOLD), 0.5, 1, 1), -0.8 * P, 1.5 * P, 0));
  return g;
}

function helmet(kind: UnitLook['helmet'] | 'crown', trim: number): THREE.Object3D | null {
  const g = new THREE.Group();
  const steel = mat('metal', STEEL);
  switch (kind) {
    case 'cap': g.add(at(rbox(9 * P, 3 * P, 9 * P, mat('cloth', trim), 0.5), 0, 4 * P, 0)); break;
    case 'kettle':
      g.add(at(ball(4.9 * P, steel, 1, 0.75, 1), 0, 3 * P, 0));
      g.add(at(cyl(7.5 * P, 7.5 * P, 0.8 * P, steel, 16), 0, 2.4 * P, 0));
      break;
    case 'great':
      g.add(rbox(9.4 * P, 9.6 * P, 9.4 * P, steel, 0.35));
      g.add(at(rbox(7 * P, 1 * P, 0.6 * P, mat('cloth', 0x111111), 0.2), 0, 0.8 * P, 4.8 * P));
      g.add(at(rbox(1.8 * P, 6 * P, 7 * P, mat('cloth', trim), 0.5), 0, 6 * P, -1 * P));
      break;
    case 'hood':
      g.add(at(rbox(9.6 * P, 9.6 * P, 8 * P, mat('cloth', trim), 0.45), 0, 0.6 * P, -1.4 * P));
      g.add(at(new THREE.Mesh(new THREE.ConeGeometry(3 * P, 5 * P, 6), mat('cloth', trim)), 0, 6 * P, -3.5 * P));
      break;
    case 'mitre':
      g.add(at(cyl(3 * P, 4.4 * P, 10 * P, mat('cloth', 0xf0e8d0), 4), 0, 8 * P, 0));
      g.add(at(cyl(4.5 * P, 4.5 * P, 1.2 * P, mat('gold', GOLD), 4), 0, 3.6 * P, 0));
      break;
    case 'horned':
      g.add(at(ball(5 * P, mat('metal', DARK), 1, 0.85, 1), 0, 2.5 * P, 0));
      for (const s of [-1, 1]) { const h = at(new THREE.Mesh(new THREE.ConeGeometry(1.4 * P, 7 * P, 8), mat('cloth', 0xe8e0c8)), s * 5 * P, 5 * P, 0); h.rotation.z = -s * 0.6; g.add(h); }
      break;
    case 'skull':
      g.add(at(rbox(9.8 * P, 10 * P, 8 * P, mat('cloth', trim), 0.45), 0, 1 * P, -1.2 * P));
      break;
    case 'crown': {
      const gold = mat('gold', GOLD);
      g.add(at(cyl(4.9 * P, 4.9 * P, 2.4 * P, gold, 16), 0, 5.2 * P, 0));
      for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; g.add(at(new THREE.Mesh(new THREE.ConeGeometry(1 * P, 3 * P, 5), gold), Math.sin(a) * 4.5 * P, 7.6 * P, Math.cos(a) * 4.5 * P)); }
      g.add(at(ball(1.1 * P, mat('glow', 0xff3a3a)), 0, 5.2 * P, 5 * P));
      break;
    }
    default: return null;
  }
  return g;
}

// ---------- people ----------

interface HumanOpts {
  body: number; trim: number; legs?: number; skin?: number; beard?: number | null; eyes?: number;
  helmet?: UnitLook['helmet'] | 'crown'; cape?: number | null; weapon?: UnitLook['weapon'] | 'scepter'; shield?: number; armored?: boolean;
}

export function makeHuman(o: HumanOpts): Figure {
  const root = new THREE.Group();
  const skin = o.skin ?? 0xe8b48c;
  const armored = o.armored ?? false;
  const bodyMat = armored ? mat('metal', o.body) : mat('cloth', o.body);
  const legMat = mat('cloth', o.legs ?? 0x4a3a2a);
  const boot = mat('cloth', 0x3a2614);

  const legL = limb(4.4 * P, 11 * P, 4.4 * P, legMat, at(rbox(5 * P, 4 * P, 6 * P, boot, 0.4), 0, -10 * P, 0.6 * P));
  const legR = limb(4.4 * P, 11 * P, 4.4 * P, legMat, at(rbox(5 * P, 4 * P, 6 * P, boot, 0.4), 0, -10 * P, 0.6 * P));
  at(legL, -2.3 * P, 12 * P, 0); at(legR, 2.3 * P, 12 * P, 0);

  const torso = new THREE.Group();
  torso.add(at(rbox(10 * P, 8 * P, 5.6 * P, bodyMat, 0.35), 0, 21 * P, 0));       // chest
  torso.add(at(rbox(9 * P, 5 * P, 5 * P, bodyMat, 0.35), 0, 15 * P, 0));          // belly
  torso.add(at(rbox(9.6 * P, 1.6 * P, 5.6 * P, mat('cloth', 0x3a2614), 0.4), 0, 13 * P, 0));
  torso.add(at(rbox(2 * P, 2 * P, 1 * P, mat('gold', GOLD), 0.3), 0, 13 * P, 2.9 * P));
  torso.add(at(rbox(5 * P, 11 * P, 0.8 * P, mat('cloth', o.trim), 0.3), 0, 16 * P, 3 * P)); // tabard

  const armMat = armored ? mat('metal', o.body) : mat('cloth', o.body);
  const hand = mat('skin', skin);
  const armL = limb(3.8 * P, 11 * P, 3.8 * P, armMat, at(rbox(4 * P, 3.6 * P, 4 * P, armored ? mat('metal', STEEL) : hand, 0.4), 0, -11 * P, 0));
  const armR = limb(3.8 * P, 11 * P, 3.8 * P, armMat, at(rbox(4 * P, 3.6 * P, 4 * P, armored ? mat('metal', STEEL) : hand, 0.4), 0, -11 * P, 0));
  at(armL, -7 * P, 24 * P, 0); at(armR, 7 * P, 24 * P, 0);
  // big pauldrons
  const pmat = armored ? mat('metal', o.trim === STEEL ? o.body : STEEL) : mat('cloth', o.trim);
  for (const [arm, s] of [[armL, -1], [armR, 1]] as const) arm.add(at(ball(3.6 * P, pmat, 1.25, 0.8, 1.15), s * 0.6 * P, 0.4 * P, 0));

  const headMats: THREE.Material[] = [mat('skin', skin), mat('skin', skin), mat('cloth', o.beard ?? 0x5a3a1a), mat('skin', skin), new THREE.MeshStandardMaterial({ map: o.helmet === 'skull' ? maskTex() : faceTex(skin, o.beard ?? null, o.eyes), roughness: 0.8 }), mat('cloth', o.beard ?? 0x5a3a1a)];
  const head = at(rbox(9 * P, 9 * P, 9 * P, headMats, 0.28), 0, 29.5 * P, 0);
  if (o.helmet && o.helmet !== 'none') { const h = helmet(o.helmet, o.trim); if (h) head.add(h); }

  if (o.weapon && o.weapon !== 'none') {
    const w = weapon(o.weapon, o.trim);
    w.position.y += -11 * P; w.position.z += 1 * P;
    armR.add(w);
    armR.rotation.x = -0.45;
  }
  if (o.shield !== undefined) { const s = shieldMesh(o.shield); at(s, -3 * P, -8 * P, 1.5 * P); armL.add(s); }

  let cape: THREE.Group | null = null;
  if (o.cape != null) {
    cape = limb(11 * P, 20 * P, 0.9 * P, mat('cloth', o.cape));
    at(cape, 0, 25 * P, -3.3 * P);
    cape.add(at(rbox(12 * P, 2.6 * P, 3 * P, mat('fur', 0xf4f0e8), 0.5), 0, 0, 0.6 * P));
    root.add(cape);
  }

  root.add(legL, legR, torso, armL, armR, head);
  const baseR = armR.rotation.x;
  return {
    root,
    strike: armR,
    animate(t, moving) {
      const s = moving ? Math.sin(t * 9) * 0.65 : 0;
      const breathe = Math.sin(t * 1.6) * 0.012;
      legL.rotation.x = s; legR.rotation.x = -s;
      armL.rotation.x = -s * 0.7; armR.rotation.x = baseR + s * 0.4;
      torso.position.y = breathe; head.position.y = 29.5 * P + breathe;
      if (cape) cape.rotation.x = 0.12 + (moving ? 0.35 + Math.sin(t * 9) * 0.08 : Math.sin(t * 1.2) * 0.04);
    },
  };
}

// ---------- animals and engines ----------

function makeHorse(coat: number, barding: number): THREE.Group {
  const g = new THREE.Group();
  const m = mat('fur', coat), dark = mat('fur', 0x2a1a10);
  g.add(at(rbox(11 * P, 11 * P, 22 * P, m, 0.4), 0, 17 * P, 0));
  g.add(at(rbox(12 * P, 7 * P, 14 * P, mat('cloth', barding), 0.35), 0, 19 * P, -1 * P));
  const neck = at(rbox(6 * P, 12 * P, 7 * P, m, 0.4), 0, 24 * P, 10 * P); neck.rotation.x = 0.55; g.add(neck);
  g.add(at(rbox(6 * P, 6.5 * P, 12 * P, m, 0.4), 0, 29 * P, 15 * P));
  const mane = at(rbox(2 * P, 12 * P, 6 * P, dark, 0.4), 0, 26 * P, 8.6 * P); mane.rotation.x = 0.55; g.add(mane);
  const tail = at(rbox(2.4 * P, 10 * P, 2.4 * P, dark, 0.4), 0, 17 * P, -12 * P); tail.rotation.x = -0.4; g.add(tail);
  for (const [x, z] of [[-3.5, -8], [3.5, -8], [-3.5, 8], [3.5, 8]]) {
    g.add(at(rbox(3.4 * P, 12 * P, 3.4 * P, m, 0.4), x * P, 6 * P, z * P));
    g.add(at(rbox(3.8 * P, 2 * P, 3.8 * P, dark, 0.4), x * P, 1 * P, z * P));
  }
  return g;
}

function makeBeast(kind: 'wolf' | 'bear', color: number, trim: number): Figure {
  const root = new THREE.Group();
  const m = mat('fur', color), dark = mat('fur', trim);
  const big = kind === 'bear' ? 1.7 : 1;
  const body = new THREE.Group();
  body.add(at(rbox(9 * P, 9 * P, 18 * P, m, 0.45), 0, 11 * P, 0));
  const head = new THREE.Group(); at(head, 0, 14 * P, 10 * P);
  head.add(rbox(8 * P, 7 * P, 7 * P, m, 0.4));
  head.add(at(rbox(4.4 * P, 3.6 * P, 6 * P, dark, 0.4), 0, -1.4 * P, 5 * P));
  head.add(at(ball(0.8 * P, mat('glow', kind === 'wolf' ? 0xffd040 : 0x301000)), -2 * P, 1.4 * P, 3.6 * P), at(ball(0.8 * P, mat('glow', kind === 'wolf' ? 0xffd040 : 0x301000)), 2 * P, 1.4 * P, 3.6 * P));
  for (const s of [-1, 1]) head.add(at(new THREE.Mesh(new THREE.ConeGeometry(1.6 * P, kind === 'wolf' ? 4 * P : 2 * P, 4), m), s * 2.8 * P, 4.5 * P, -1 * P));
  body.add(head);
  if (kind === 'wolf') { const tail = at(rbox(2.6 * P, 2.6 * P, 10 * P, m, 0.45), 0, 13 * P, -12 * P); tail.rotation.x = 0.5; body.add(tail); }
  const legs: THREE.Group[] = [];
  for (const [x, z] of [[-3, -6], [3, -6], [-3, 6], [3, 6]]) { const l = limb(3 * P, 8 * P, 3 * P, m); at(l, x * P, 8 * P, z * P); legs.push(l); body.add(l); }
  root.add(body);
  root.scale.setScalar(big);
  return {
    root, strike: head,
    animate(t, moving) {
      const s = moving ? Math.sin(t * 11) * 0.6 : 0;
      legs.forEach((l, i) => (l.rotation.x = i % 3 === 0 ? s : -s));
      head.rotation.x = Math.sin(t * 1.4) * 0.05;
    },
  };
}

function makeTrebuchet(trim: number): Figure {
  const root = new THREE.Group();
  const wood = mat('wood', 0x7a5432), dark = mat('wood', 0x4a3018);
  root.add(at(rbox(14 * P, 3 * P, 24 * P, wood, 0.25), 0, 4 * P, 0));
  for (const [x, z] of [[-8, -8], [8, -8], [-8, 8], [8, 8]]) { const w = at(cyl(3.5 * P, 3.5 * P, 2 * P, dark, 10), x * P, 3.5 * P, z * P); w.rotation.z = Math.PI / 2; root.add(w); }
  for (const s of [-1, 1]) { const a = at(rbox(2 * P, 22 * P, 2 * P, wood, 0.3), s * 5 * P, 15 * P, -2 * P); a.rotation.x = s * 0; root.add(a); }
  root.add(at(rbox(12 * P, 2 * P, 2 * P, mat('metal', 0x5a5a5a), 0.4), 0, 25 * P, -2 * P));
  const arm = new THREE.Group(); at(arm, 0, 25 * P, -2 * P);
  arm.add(at(rbox(2 * P, 2 * P, 34 * P, wood, 0.3), 0, 0, 6 * P));
  arm.add(at(rbox(7 * P, 7 * P, 7 * P, mat('metal', 0x4a4a52), 0.3), 0, -4 * P, -10 * P));
  arm.add(at(ball(2.5 * P, mat('cloth', 0x8a8a8a)), 0, -3 * P, 23 * P));
  arm.rotation.x = 0.5;
  root.add(arm);
  root.add(at(rbox(4 * P, 6 * P, 0.6 * P, mat('cloth', trim), 0.2), 7 * P, 10 * P, 12 * P));
  return { root, strike: arm, animate(t) { arm.rotation.x = 0.5 + Math.sin(t * 0.8) * 0.03; } };
}

/** Figure for any unit type. */
export function makeUnit(look: UnitLook): Figure {
  let fig: Figure;
  if (look.weapon === 'catapult') fig = makeTrebuchet(look.trim);
  else if (look.beast) fig = makeBeast(look.beast, look.body, look.trim);
  else {
    const armored = ['great', 'kettle', 'horned'].includes(look.helmet) && look.weapon !== 'crossbow';
    const human = makeHuman({
      body: look.body, trim: look.trim, helmet: look.helmet, weapon: look.weapon, shield: look.shield, cape: look.cloak ?? null,
      beard: look.helmet === 'mitre' ? 0xdedede : look.helmet === 'great' || look.helmet === 'skull' ? null : 0x5a3a1a,
      legs: armored ? 0x5a5a62 : undefined, armored,
    });
    if (look.mounted) {
      const g = new THREE.Group();
      const horse = makeHorse(look.helmet === 'horned' ? 0x2a2a2e : 0x8a6040, look.trim);
      human.root.position.set(0, 14 * P, -1 * P);
      g.add(horse, human.root);
      fig = { root: g, strike: human.strike, animate: (t, m) => human.animate(t, m) };
    } else fig = human;
  }
  if (look.scale) fig.root.scale.multiplyScalar(look.scale);
  return fig;
}

export function makeKing(robe: number, beard = 0x6a4a2a): Figure {
  return makeHuman({ body: robe, trim: GOLD, legs: 0x3a2a3a, helmet: 'crown', cape: robe, weapon: 'scepter', beard });
}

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
      g.add(at(cyl(0.7 * P, 0.7 * P, (kind === 'spear' ? 44 : 32) * P, wood, 6), 0, (kind === 'spear' ? 12 : 6) * P, 0));
      if (kind === 'spear') {
        g.add(at(new THREE.Mesh(new THREE.ConeGeometry(1.9 * P, 8 * P, 4), steel), 0, 38 * P, 0));
        g.add(at(rbox(0.4 * P, 4 * P, 6 * P, mat('cloth', trim), 0.2), 0, 31 * P, 3.2 * P));
      }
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
  const face = rbox(1.2 * P, 16 * P, 11 * P, mat('cloth', color), 0.35);
  // kite point at the bottom
  const tip = at(new THREE.Mesh(new THREE.ConeGeometry(5.4 * P, 6 * P, 4), mat('cloth', color)), 0, -10 * P, 0);
  tip.rotation.x = Math.PI; tip.rotation.y = Math.PI / 4; tip.scale.z = 0.15;
  g.add(tip);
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
      g.add(at(cyl(4.2 * P, 4.9 * P, 4 * P, steel, 12), 0, 4.4 * P, 0));
      g.add(at(cyl(6 * P, 6 * P, 0.7 * P, steel, 12), 0, 2.6 * P, 0));
      break;
    case 'nasal':
      // conical helm with a nose guard, the classic spearman's helmet
      g.add(at(new THREE.Mesh(new THREE.ConeGeometry(5.2 * P, 7 * P, 12), steel), 0, 6.2 * P, 0));
      g.add(at(cyl(5 * P, 5 * P, 1.6 * P, steel, 12), 0, 2.8 * P, 0));
      g.add(at(rbox(1.2 * P, 4.5 * P, 0.8 * P, steel, 0.3), 0, 0.6 * P, 4.8 * P));
      g.add(at(rbox(9.2 * P, 4 * P, 1 * P, mat('metal', 0x8a8e96), 0.3), 0, -1.5 * P, -4.4 * P)); // mail neck guard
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
    armR.rotation.x = o.weapon === 'spear' ? -0.2 : -0.45;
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

/** Smaller creatures with their own shapes. */
function makeCritter(kind: 'boar' | 'deer' | 'rabbit' | 'goat' | 'spider' | 'toad' | 'scorpion', color: number, trim: number): Figure {
  const root = new THREE.Group();
  const m = mat('fur', color), dark = mat('fur', trim);
  const legs: THREE.Group[] = [];
  const addLegs = (pts: number[][], w: number, h: number, mm = m, parent: THREE.Object3D = root) => pts.forEach(([x, z]) => { const l = limb(w * P, h * P, w * P, mm); at(l, x * P, h * P, z * P); legs.push(l); parent.add(l); });
  let head: THREE.Object3D = root;
  switch (kind) {
    case 'boar': {
      root.add(at(rbox(10 * P, 9 * P, 16 * P, m, 0.45), 0, 10 * P, 0));
      root.add(at(rbox(2 * P, 4 * P, 12 * P, dark, 0.4), 0, 15 * P, -1 * P)); // bristles
      head = at(new THREE.Group(), 0, 10 * P, 9 * P); root.add(head);
      head.add(rbox(8 * P, 7 * P, 7 * P, m, 0.4), at(rbox(4 * P, 3.5 * P, 3 * P, mat('skin', 0xc8908a), 0.4), 0, -1 * P, 4.5 * P));
      for (const s of [-1, 1]) { const t = at(new THREE.Mesh(new THREE.ConeGeometry(0.6 * P, 4 * P, 6), mat('cloth', 0xf0e8d8)), s * 3 * P, -1 * P, 5 * P); t.rotation.x = -1.1; head.add(t); }
      addLegs([[-3, -5], [3, -5], [-3, 5], [3, 5]], 2.6, 6);
      break;
    }
    case 'deer': case 'goat': {
      const tall = kind === 'deer' ? 1 : 0.8;
      root.add(at(rbox(7 * P, 7 * P, 15 * P, m, 0.45), 0, 15 * P * tall, 0));
      const neck = at(rbox(3.5 * P, 8 * P, 4 * P, m, 0.4), 0, 20 * P * tall, 7 * P); neck.rotation.x = 0.5; root.add(neck);
      head = at(new THREE.Group(), 0, 24 * P * tall, 9.5 * P); root.add(head);
      head.add(rbox(4 * P, 4 * P, 7 * P, m, 0.4));
      if (kind === 'deer') for (const s of [-1, 1]) { const ant = at(new THREE.Group(), s * 1.5 * P, 2 * P, -1 * P); ant.add(at(cyl(0.3 * P, 0.4 * P, 6 * P, mat('wood', 0xd8c8a8), 5), 0, 3 * P, 0)); ant.add(at(cyl(0.3 * P, 0.3 * P, 3 * P, mat('wood', 0xd8c8a8), 5), s * 1 * P, 4 * P, 1 * P)); ant.rotation.z = s * 0.4; head.add(ant); }
      else for (const s of [-1, 1]) { const h = at(new THREE.Mesh(new THREE.TorusGeometry(1.6 * P, 0.6 * P, 5, 8, Math.PI), mat('cloth', 0x8a7a6a)), s * 1.6 * P, 2 * P, -1 * P); h.rotation.y = Math.PI / 2; head.add(h); }
      addLegs([[-2, -5], [2, -5], [-2, 5], [2, 5]], 1.8, 12 * tall);
      break;
    }
    case 'rabbit': {
      root.add(at(ball(3 * P, m, 1, 0.9, 1.3), 0, 3 * P, 0));
      head = at(new THREE.Group(), 0, 5 * P, 3.5 * P); root.add(head);
      head.add(ball(2.2 * P, m));
      for (const s of [-1, 1]) head.add(at(rbox(1.2 * P, 5 * P, 0.8 * P, m, 0.45), s * 1 * P, 3.5 * P, -0.5 * P));
      root.add(at(ball(1.2 * P, mat('fur', 0xf4f0e8)), 0, 3.5 * P, -3.8 * P));
      break;
    }
    case 'spider': {
      root.add(at(ball(5 * P, m, 1, 0.75, 1.2), 0, 7 * P, -4 * P));
      root.add(at(ball(3 * P, dark), 0, 6 * P, 3 * P));
      head = at(new THREE.Group(), 0, 6 * P, 5 * P); root.add(head);
      for (const s of [-1, 1]) for (const e of [0.8, 2]) head.add(at(ball(0.6 * P, mat('glow', 0xc8ff40)), s * e * P, 1.2 * P, 0.4 * P));
      for (let i = 0; i < 8; i++) {
        const side = i < 4 ? -1 : 1, k = i % 4;
        const l = new THREE.Group(); at(l, side * 2 * P, 7 * P, (k - 1.5) * 2.4 * P);
        const up = at(rbox(9 * P, 1.2 * P, 1.2 * P, dark, 0.4), side * 4.5 * P, 2 * P, 0); up.rotation.z = side * 0.5;
        const down = at(rbox(1.2 * P, 9 * P, 1.2 * P, dark, 0.4), side * 9 * P, -2 * P, 0);
        l.add(up, down); legs.push(l); root.add(l);
      }
      break;
    }
    case 'toad': {
      root.add(at(ball(9 * P, m, 1.2, 0.7, 1.1), 0, 7 * P, 0));
      root.add(at(ball(6 * P, mat('fur', trim), 1.1, 0.5, 1), 0, 4.5 * P, 3 * P));
      head = at(new THREE.Group(), 0, 9 * P, 7 * P); root.add(head);
      for (const s of [-1, 1]) head.add(at(ball(2.2 * P, mat('glow', 0xffc040)), s * 4.5 * P, 3 * P, 0));
      for (const [x, z] of [[-8, 4], [8, 4], [-9, -5], [9, -5]]) root.add(at(ball(3 * P, m, 1.2, 0.6, 1.4), x * P, 2 * P, z * P));
      break;
    }
    case 'scorpion': {
      root.add(at(rbox(9 * P, 5 * P, 14 * P, m, 0.45), 0, 6 * P, 0));
      head = at(new THREE.Group(), 0, 6 * P, 8 * P); root.add(head);
      for (const s of [-1, 1]) {
        const arm = at(new THREE.Group(), s * 4 * P, 0, 1 * P);
        arm.add(at(rbox(2 * P, 2 * P, 7 * P, m, 0.4), 0, 0, 3 * P), at(rbox(4 * P, 2 * P, 4 * P, dark, 0.4), 0, 0, 8 * P));
        arm.rotation.y = -s * 0.3; head.add(arm);
      }
      const tail = at(new THREE.Group(), 0, 7 * P, -7 * P); root.add(tail);
      let seg: THREE.Object3D = tail;
      for (let i = 0; i < 4; i++) { const n = at(new THREE.Group(), 0, 3 * P, -1 * P); n.add(rbox(3 * P, 3.5 * P, 3 * P, m, 0.4)); n.rotation.x = -0.45; seg.add(n); seg = n; }
      seg.add(at(new THREE.Mesh(new THREE.ConeGeometry(1.2 * P, 4 * P, 6), dark), 0, 2 * P, 2 * P));
      addLegs([[-5, -4], [5, -4], [-5, 0], [5, 0], [-5, 4], [5, 4]], 1.4, 5, dark);
      break;
    }
  }
  return {
    root, strike: head instanceof THREE.Group ? head : undefined,
    animate(t, moving) {
      const sw = moving ? Math.sin(t * 12) * 0.5 : 0;
      legs.forEach((l, i) => (l.rotation.x = i % 2 ? sw : -sw));
      if (kind === 'rabbit' && moving) root.position.y = Math.abs(Math.sin(t * 10)) * 0.25;
      if (kind === 'toad') root.scale.y = 1 + Math.sin(t * 2) * 0.03;
      if (head !== root) head.rotation.x = Math.sin(t * 1.4) * 0.06;
    },
  };
}

/** A bird for the sky: body, head and two flapping wings. */
export function makeBird(kind: 'crow' | 'heron' | 'eagle' | 'vulture'): Figure {
  const root = new THREE.Group();
  const c = { crow: 0x1a1a20, heron: 0xc8ccd0, eagle: 0x6a4a2a, vulture: 0x3a2a24 }[kind];
  const size = { crow: 0.6, heron: 0.9, eagle: 1.2, vulture: 1.1 }[kind];
  const m = mat('fur', c);
  root.add(at(ball(0.25, m, 0.8, 0.7, 1.6), 0, 0, 0), at(ball(0.14, kind === 'eagle' || kind === 'vulture' ? mat('fur', 0xe8e0d0) : m), 0, 0.05, 0.42));
  root.add(at(new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.18, 5), mat('cloth', 0xe0b030)), 0, 0.03, 0.58).rotateX(Math.PI / 2));
  const wings = [-1, 1].map((s) => { const w = new THREE.Group(); w.add(at(rbox(0.9, 0.04, 0.4, m, 0.3), s * 0.45, 0, 0)); root.add(w); return w; });
  root.scale.setScalar(size);
  return { root, animate(t) { wings.forEach((w, i) => (w.rotation.z = (i ? 1 : -1) * Math.sin(t * 6) * 0.5)); } };
}

/** Figure for any unit type. */
export function makeUnit(look: UnitLook): Figure {
  let fig: Figure;
  if (look.weapon === 'catapult') fig = makeTrebuchet(look.trim);
  else if (look.beast === 'wolf' || look.beast === 'bear') fig = makeBeast(look.beast, look.body, look.trim);
  else if (look.beast) fig = makeCritter(look.beast, look.body, look.trim);
  else {
    const armored = ['great', 'kettle', 'nasal', 'horned'].includes(look.helmet) && look.weapon !== 'crossbow';
    const human = makeHuman({
      body: look.body, trim: look.trim, helmet: look.helmet, weapon: look.weapon, shield: look.shield, cape: look.cloak ?? null, skin: look.skin,
      beard: look.skin ? null : look.helmet === 'mitre' ? 0xdedede : look.helmet === 'great' || look.helmet === 'skull' ? null : 0x5a3a1a,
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

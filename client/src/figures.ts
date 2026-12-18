// Blocky characters: the king, rival kings and every soldier type.
import * as THREE from 'three';
import { tint, faceTex } from './textures';
import type { UnitLook } from '../../shared/cards';

const P = 1 / 16; // one "pixel" in world units at character scale

function box(w: number, h: number, d: number, color: number | THREE.Material[], amt = 0.16): THREE.Mesh {
  const geo = new THREE.BoxGeometry(w, h, d);
  const mat = Array.isArray(color) ? color : new THREE.MeshLambertMaterial({ map: tint(color, amt) });
  const m = new THREE.Mesh(geo, mat);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

/** Group whose origin is at the top, so rotating it swings the limb like a joint. */
function limb(w: number, h: number, d: number, color: number, ...extra: THREE.Object3D[]): THREE.Group {
  const g = new THREE.Group();
  const m = box(w, h, d, color);
  m.position.y = -h / 2;
  g.add(m, ...extra);
  return g;
}

export interface Figure {
  root: THREE.Group;
  animate(t: number, moving: boolean): void;
}

interface HumanOpts {
  body: number;
  trim: number;
  legs?: number;
  skin?: number;
  beard?: number | null;
  helmet?: UnitLook['helmet'] | 'crown';
  cape?: number | null;
  weapon?: UnitLook['weapon'] | 'scepter' | null;
}

function weaponMesh(kind: NonNullable<HumanOpts['weapon']>, trim: number): THREE.Group {
  const g = new THREE.Group();
  const wood = 0x7a5432, steel = 0xc8ccd4;
  switch (kind) {
    case 'spear': case 'pitchfork': {
      const shaft = box(P * 1.5, 30 * P, P * 1.5, wood); shaft.position.y = 6 * P;
      g.add(shaft);
      if (kind === 'spear') { const tip = box(P * 2.5, 5 * P, P * 1.5, steel); tip.position.y = 23 * P; g.add(tip); }
      else for (const dx of [-2, 0, 2]) { const t = box(P, 5 * P, P, steel); t.position.set(dx * P, 23 * P, 0); g.add(t); }
      break;
    }
    case 'sword': case 'dagger': {
      const len = kind === 'sword' ? 14 : 6;
      const blade = box(P * 1.5, len * P, P * 0.8, steel); blade.position.y = (len / 2 + 2) * P;
      const guard = box(5 * P, P, P * 1.5, trim); guard.position.y = 1.5 * P;
      g.add(blade, guard);
      break;
    }
    case 'bow': {
      const parts: [number, number][] = [[0, 0], [1, 5], [1, -5], [2, 9], [2, -9]];
      parts.forEach(([x, y]) => { const b = box(P * 1.5, 5 * P, P * 1.5, wood); b.position.set(x * P, y * P, 0); g.add(b); });
      const string = box(P * 0.4, 22 * P, P * 0.4, 0xeeeeee); string.position.x = 3.5 * P; g.add(string);
      g.rotation.y = Math.PI / 2;
      break;
    }
    case 'crossbow': {
      const stock = box(P * 2, P * 2, 12 * P, wood); stock.position.z = 4 * P;
      const arms = box(12 * P, P * 1.2, P * 1.5, steel); arms.position.z = 9 * P;
      g.add(stock, arms);
      g.position.y = -2 * P;
      break;
    }
    case 'banner': {
      const pole = box(P * 1.5, 36 * P, P * 1.5, wood); pole.position.y = 10 * P;
      const flag = box(P * 0.6, 10 * P, 8 * P, trim, 0.25); flag.position.set(0, 22 * P, 4.5 * P);
      g.add(pole, flag);
      break;
    }
    case 'staff': case 'scepter': {
      const len = kind === 'staff' ? 28 : 12;
      const shaft = box(P * 1.5, len * P, P * 1.5, kind === 'staff' ? wood : 0xe0b030); shaft.position.y = (len / 2 - 4) * P;
      const top = box(P * 3, P * 3, P * 3, kind === 'staff' ? 0xe0b030 : 0xc0303a); top.position.y = (len - 3) * P;
      g.add(shaft, top);
      break;
    }
    case 'shield': {
      const s = box(P, 12 * P, 10 * P, trim, 0.2);
      const boss = box(P * 1.5, P * 3, P * 3, 0xc8ccd4); boss.position.x = -P;
      s.add(boss);
      g.add(s);
      g.position.set(-2 * P, -2 * P, 0);
      break;
    }
    case 'drum': {
      const d = box(8 * P, 6 * P, 8 * P, 0xa8562a); const top = box(8.2 * P, P, 8.2 * P, 0xf0e0b0); top.position.y = 3 * P;
      d.add(top);
      g.add(d);
      break;
    }
    default: break;
  }
  return g;
}

function helmetMesh(kind: NonNullable<HumanOpts['helmet']>, trim: number): THREE.Object3D | null {
  const g = new THREE.Group();
  const steel = 0xb4b8c2;
  switch (kind) {
    case 'cap': { const c = box(8.6 * P, 2.5 * P, 8.6 * P, trim); c.position.y = 3.6 * P; g.add(c); break; }
    case 'kettle': {
      const top = box(8.4 * P, 3 * P, 8.4 * P, steel); top.position.y = 3.6 * P;
      const brim = box(11 * P, P, 11 * P, steel); brim.position.y = 2.2 * P;
      g.add(top, brim); break;
    }
    case 'great': {
      const h = box(8.8 * P, 8.8 * P, 8.8 * P, steel); const slit = box(6 * P, P, 0.4 * P, 0x111111); slit.position.set(0, 0.5 * P, 4.5 * P);
      const plume = box(P * 1.5, 3 * P, 5 * P, trim); plume.position.y = 5.5 * P;
      g.add(h, slit, plume); break;
    }
    case 'hood': {
      // shorter in depth than the head so the face still shows
      const back = box(9 * P, 9 * P, 8 * P, trim); back.position.set(0, 0.5 * P, -1.2 * P);
      g.add(back); break;
    }
    case 'mitre': {
      const a = box(7 * P, 4 * P, 7 * P, 0xe8e2d0); a.position.y = 5 * P;
      const b = box(5 * P, 4 * P, 5 * P, 0xe8e2d0); b.position.y = 8.5 * P;
      const band = box(7.2 * P, P, 7.2 * P, 0xc9a43a); band.position.y = 4 * P;
      g.add(a, b, band); break;
    }
    case 'crown': {
      const band = box(9 * P, 2 * P, 9 * P, 0xe0b030, 0.3); band.position.y = 4.8 * P;
      g.add(band);
      for (const [x, z] of [[-3.5, -3.5], [3.5, -3.5], [-3.5, 3.5], [3.5, 3.5], [0, 3.5], [0, -3.5], [3.5, 0], [-3.5, 0]]) {
        const spike = box(2 * P, 2 * P, 2 * P, 0xe0b030, 0.3); spike.position.set(x * P, 6.6 * P, z * P); g.add(spike);
      }
      const gem = box(2 * P, 1.5 * P, 0.6 * P, 0xc0303a); gem.position.set(0, 4.8 * P, 4.6 * P); g.add(gem);
      break;
    }
    default: return null;
  }
  return g;
}

export function makeHuman(o: HumanOpts): Figure {
  const root = new THREE.Group();
  const skin = o.skin ?? 0xe0ac84;
  const legs = o.legs ?? 0x4a3a2a;

  const legL = limb(4 * P, 12 * P, 4 * P, legs); legL.position.set(-2 * P, 12 * P, 0);
  const legR = limb(4 * P, 12 * P, 4 * P, legs); legR.position.set(2 * P, 12 * P, 0);
  for (const l of [legL, legR]) { const boot = box(4.4 * P, 3 * P, 4.6 * P, 0x3a2614); boot.position.set(0, -10.5 * P, 0.2 * P); l.add(boot); }

  const torso = box(8 * P, 12 * P, 4 * P, o.body); torso.position.y = 18 * P;
  const belt = box(8.4 * P, 1.5 * P, 4.4 * P, o.trim); belt.position.y = -4 * P; torso.add(belt);
  const chest = box(2 * P, 8 * P, 0.6 * P, o.trim); chest.position.set(0, 1 * P, 2.2 * P); torso.add(chest);

  const armL = limb(4 * P, 12 * P, 4 * P, o.body); armL.position.set(-6 * P, 24 * P, 0);
  const armR = limb(4 * P, 12 * P, 4 * P, o.body); armR.position.set(6 * P, 24 * P, 0);
  for (const a of [armL, armR]) { const hand = box(3.6 * P, 3 * P, 3.6 * P, skin); hand.position.y = -11.5 * P; a.add(hand); }

  const headMats = [skin, skin, skin, skin].map((c) => new THREE.MeshLambertMaterial({ map: tint(c, 0.08) }));
  const hair = new THREE.MeshLambertMaterial({ map: tint(o.beard ?? 0x5a3a1a, 0.2) });
  const face = new THREE.MeshLambertMaterial({ map: faceTex(skin, o.beard ?? null) });
  const head = box(8 * P, 8 * P, 8 * P, [headMats[0], headMats[1], hair, headMats[2], face, hair]);
  head.position.y = 28 * P;

  if (o.helmet && o.helmet !== 'none') { const h = helmetMesh(o.helmet, o.trim); if (h) head.add(h); }

  if (o.weapon) {
    const w = weaponMesh(o.weapon, o.trim);
    if (o.weapon === 'shield') { w.position.y += -9 * P; w.position.x += -2.5 * P; armL.add(w); }
    else if (o.weapon === 'drum') { w.position.set(0, 14 * P, 4 * P); root.add(w); }
    else { w.position.y += -11 * P; w.position.z += 1 * P; armR.add(w); armR.rotation.x = -0.5; }
  }

  let cape: THREE.Group | null = null;
  if (o.cape != null) {
    cape = limb(9 * P, 18 * P, 0.8 * P, o.cape);
    cape.position.set(0, 24 * P, -2.6 * P);
    const fur = box(10 * P, 2 * P, 2 * P, 0xf4f0e8, 0.3); fur.position.y = 0; cape.add(fur);
    root.add(cape);
  }

  root.add(legL, legR, torso, armL, armR, head);
  const baseArmR = armR.rotation.x;
  return {
    root,
    animate(t, moving) {
      const s = moving ? Math.sin(t * 9) * 0.7 : Math.sin(t * 1.5) * 0.03;
      legL.rotation.x = s; legR.rotation.x = -s;
      armL.rotation.x = -s * 0.8; armR.rotation.x = baseArmR + s * 0.5;
      if (cape) cape.rotation.x = 0.15 + (moving ? 0.35 + Math.sin(t * 9) * 0.08 : Math.sin(t * 1.2) * 0.04);
    },
  };
}

function makeHorse(color: number, trim: number): THREE.Group {
  const g = new THREE.Group();
  const body = box(10 * P, 10 * P, 20 * P, color); body.position.y = 16 * P;
  const blanket = box(10.6 * P, 6 * P, 10 * P, trim, 0.2); blanket.position.y = 3 * P; body.add(blanket);
  const neck = box(6 * P, 10 * P, 6 * P, color); neck.position.set(0, 22 * P, 10 * P); neck.rotation.x = 0.5;
  const head = box(6 * P, 6 * P, 11 * P, color); head.position.set(0, 27 * P, 15 * P);
  const mane = box(1.5 * P, 10 * P, 6 * P, 0x2a1a10); mane.position.set(0, 23 * P, 8 * P); mane.rotation.x = 0.5;
  g.add(body, neck, head, mane);
  for (const [x, z] of [[-3, -7], [3, -7], [-3, 7], [3, 7]]) { const l = box(3 * P, 11 * P, 3 * P, color); l.position.set(x * P, 5.5 * P, z * P); g.add(l); }
  return g;
}

function makeSiege(kind: 'catapult' | 'ballista', trim: number): Figure {
  const root = new THREE.Group();
  const wood = 0x7a5432, dark = 0x5a3a20;
  const base = box(14 * P, 3 * P, 22 * P, wood); base.position.y = 5 * P; root.add(base);
  for (const [x, z] of [[-8, -7], [8, -7], [-8, 7], [8, 7]]) { const w = box(2 * P, 7 * P, 7 * P, dark); w.position.set(x * P, 3.5 * P, z * P); root.add(w); }
  let arm: THREE.Group;
  if (kind === 'catapult') {
    for (const x of [-5, 5]) { const post = box(2 * P, 14 * P, 2 * P, wood); post.position.set(x * P, 13 * P, -2 * P); root.add(post); }
    const axle = box(12 * P, 2 * P, 2 * P, trim); axle.position.set(0, 18 * P, -2 * P); root.add(axle);
    arm = new THREE.Group(); arm.position.set(0, 10 * P, 4 * P);
    const beam = box(2 * P, 2 * P, 26 * P, wood); beam.position.z = -8 * P;
    const cup = box(6 * P, 3 * P, 6 * P, dark); cup.position.set(0, 1.5 * P, -20 * P);
    const rock = box(4 * P, 4 * P, 4 * P, 0x8a8a8a); rock.position.set(0, 4 * P, -20 * P);
    arm.add(beam, cup, rock); arm.rotation.x = 0.35;
  } else {
    const stand = box(3 * P, 10 * P, 3 * P, wood); stand.position.set(0, 11 * P, 0); root.add(stand);
    arm = new THREE.Group(); arm.position.y = 17 * P;
    const rail = box(3 * P, 3 * P, 24 * P, wood);
    const bow = box(24 * P, 2 * P, 2 * P, trim); bow.position.z = 9 * P;
    const bolt = box(P, P, 20 * P, 0x3a3a3a); bolt.position.y = 2 * P;
    const tip = box(2 * P, 2 * P, 3 * P, 0xc8ccd4); tip.position.set(0, 2 * P, 11 * P);
    arm.add(rail, bow, bolt, tip);
  }
  root.add(arm);
  return { root, animate(t) { if (kind === 'catapult') arm.rotation.x = 0.35 + Math.sin(t * 0.8) * 0.05; else arm.rotation.y = Math.sin(t * 0.6) * 0.1; } };
}

/** Figure for a soldier card. */
export function makeUnit(look: UnitLook): Figure {
  let fig: Figure;
  if (look.weapon === 'catapult' || look.weapon === 'ballista') fig = makeSiege(look.weapon, look.trim);
  else {
    const human = makeHuman({ body: look.body, trim: look.trim, helmet: look.helmet, weapon: look.weapon, beard: look.helmet === 'mitre' ? 0xdddddd : null, legs: look.mounted ? look.body : undefined });
    if (look.mounted) {
      const horse = makeHorse(0x6a4a30, look.trim);
      const g = new THREE.Group();
      human.root.position.set(0, 13 * P, -1 * P);
      human.root.scale.setScalar(0.9);
      g.add(horse, human.root);
      fig = { root: g, animate: (t, m) => human.animate(t, m) };
    } else fig = human;
  }
  if (look.scale) fig.root.scale.multiplyScalar(look.scale);
  return fig;
}

/** A king: crown, cape and scepter in the given colours. */
export function makeKing(robe: number, beard = 0x6a4a2a): Figure {
  return makeHuman({ body: robe, trim: 0xe0b030, legs: 0x3a2a3a, helmet: 'crown', cape: robe, weapon: 'scepter', beard });
}

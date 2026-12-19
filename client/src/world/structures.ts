// Castles, landmarks, treasure and camps, built from painted meshes.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { stoneWallTex, roofTex, woodTex, paintTex, metalTex } from '../textures';
import { heightAt } from '../../../shared/world';

export type Collider = { kind: 'box'; x0: number; x1: number; z0: number; z1: number } | { kind: 'circle'; x: number; z: number; r: number };

function wallMat(repeatX: number, repeatY: number, tone?: number) {
  const t = stoneWallTex(tone).clone();
  t.repeat.set(repeatX, repeatY);
  t.needsUpdate = true;
  return new THREE.MeshStandardMaterial({ map: t, roughness: 0.9 });
}
const shadowed = <T extends THREE.Mesh>(m: T) => { m.castShadow = true; m.receiveShadow = true; return m; };
const place = <T extends THREE.Object3D>(o: T, x: number, y: number, z: number) => { o.position.set(x, y, z); return o; };

export interface CastleParts { group: THREE.Group; roofs: THREE.Mesh[]; flags: THREE.Mesh[]; colliders: Collider[]; gate: THREE.Vector3 }

export function buildCastle(cx: number, cz: number, tone = 0xa39d92, grand = false): CastleParts {
  const g = new THREE.Group();
  const base = heightAt(cx, cz) - 0.3;
  const R = grand ? 9.5 : 8, H = grand ? 6 : 5, T = 1.6;
  const roofs: THREE.Mesh[] = [], flags: THREE.Mesh[] = [], colliders: Collider[] = [];
  const roofMat = new THREE.MeshStandardMaterial({ map: roofTex(0xffffff), roughness: 0.7, color: 0xb03a2e });
  const flagMat = () => new THREE.MeshStandardMaterial({ map: paintTex(0xffffff, 0.15), roughness: 0.8, side: THREE.DoubleSide });

  const wall = (x0: number, z0: number, x1: number, z1: number) => {
    const len = Math.hypot(x1 - x0, z1 - z0);
    const m = shadowed(new THREE.Mesh(new RoundedBoxGeometry(len, H, T, 2, 0.25), wallMat(len / 4, H / 4, tone)));
    place(m, (x0 + x1) / 2, base + H / 2, (z0 + z1) / 2);
    m.rotation.y = -Math.atan2(z1 - z0, x1 - x0);
    g.add(m);
    // merlons along the top
    const n = Math.floor(len / 1.4);
    for (let i = 0; i < n; i += 2) {
      const t = (i + 0.5) / n;
      const mer = shadowed(new THREE.Mesh(new RoundedBoxGeometry(0.75, 0.8, T * 0.9, 2, 0.12), wallMat(0.3, 0.25, tone)));
      place(mer, x0 + (x1 - x0) * t, base + H + 0.35, z0 + (z1 - z0) * t);
      mer.rotation.y = m.rotation.y;
      g.add(mer);
    }
    colliders.push({ kind: 'box', x0: Math.min(x0, x1) - T / 2, x1: Math.max(x0, x1) + T / 2, z0: Math.min(z0, z1) - T / 2, z1: Math.max(z0, z1) + T / 2 });
  };

  const tower = (x: number, z: number, r: number, h: number) => {
    const body = shadowed(new THREE.Mesh(new THREE.CylinderGeometry(r, r * 1.08, h, 16), wallMat(2.5, h / 4, tone)));
    place(body, x, base + h / 2, z);
    const ring = shadowed(new THREE.Mesh(new THREE.CylinderGeometry(r * 1.18, r * 1.18, 0.6, 16), wallMat(2.5, 0.2, tone)));
    place(ring, x, base + h + 0.1, z);
    const roof = shadowed(new THREE.Mesh(new THREE.ConeGeometry(r * 1.35, r * 1.8, 16), roofMat.clone()));
    place(roof, x, base + h + 0.3 + r * 0.9, z);
    roofs.push(roof);
    const pole = place(new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.6), new THREE.MeshStandardMaterial({ color: 0x5a3a20 })), x, base + h + r * 1.8 + 0.9, z);
    const flag = place(new THREE.Mesh(new THREE.PlaneGeometry(1.1, 0.65, 6, 1), flagMat()), 0.58, 0.45, 0);
    pole.add(flag);
    flags.push(flag);
    g.add(body, ring, roof, pole);
    colliders.push({ kind: 'circle', x, z, r: r + 0.2 });
  };

  // curtain walls with a gate gap in the south wall
  const gw = 2.2;
  wall(cx - R, cz - R, cx + R, cz - R);
  wall(cx - R, cz - R, cx - R, cz + R);
  wall(cx + R, cz - R, cx + R, cz + R);
  wall(cx - R, cz + R, cx - gw, cz + R);
  wall(cx + gw, cz + R, cx + R, cz + R);
  for (const [x, z] of [[-R, -R], [R, -R], [-R, R], [R, R]]) tower(cx + x, cz + z, 1.9, H + 3);
  // gatehouse
  for (const s of [-1, 1]) tower(cx + s * (gw + 0.6), cz + R + 0.4, 1.2, H + 1.5);
  const arch = shadowed(new THREE.Mesh(new RoundedBoxGeometry(gw * 2 + 1, 1.4, T + 0.4, 2, 0.2), wallMat(1, 0.4, tone)));
  place(arch, cx, base + H - 0.2, cz + R);
  const door = shadowed(new THREE.Mesh(new RoundedBoxGeometry(gw * 2, H - 1.4, 0.4, 2, 0.1), new THREE.MeshStandardMaterial({ map: woodTex(0x6a4424), roughness: 0.8 })));
  place(door, cx, base + (H - 1.4) / 2, cz + R - 0.3);
  for (const y of [0.25, 0.7]) g.add(place(shadowed(new THREE.Mesh(new THREE.BoxGeometry(gw * 2, 0.18, 0.5), new THREE.MeshStandardMaterial({ map: metalTex(0x3a3a3e), metalness: 0.6, roughness: 0.5 }))), cx, base + (H - 1.4) * y, cz + R - 0.15));
  colliders.push({ kind: 'box', x0: cx - gw, x1: cx + gw, z0: cz + R - 0.6, z1: cz + R });
  g.add(arch, door);

  // keep
  const kw = grand ? 7 : 5.5, kh = grand ? 11 : 9;
  const keep = shadowed(new THREE.Mesh(new RoundedBoxGeometry(kw, kh, kw, 2, 0.3), wallMat(kw / 4, kh / 4, tone)));
  place(keep, cx, base + kh / 2, cz - 1.5);
  const keepRoof = shadowed(new THREE.Mesh(new THREE.ConeGeometry(kw * 0.82, kw * 0.8, 4), roofMat.clone()));
  keepRoof.rotation.y = Math.PI / 4;
  place(keepRoof, cx, base + kh + kw * 0.4, cz - 1.5);
  roofs.push(keepRoof);
  g.add(keep, keepRoof);
  colliders.push({ kind: 'box', x0: cx - kw / 2, x1: cx + kw / 2, z0: cz - 1.5 - kw / 2, z1: cz - 1.5 + kw / 2 });
  // big hanging banners on the keep
  for (const s of [-1, 1]) {
    const b = place(new THREE.Mesh(new THREE.PlaneGeometry(1.3, 3.4), flagMat()), cx + s * 1.4, base + kh - 2.6, cz - 1.5 + kw / 2 + 0.03);
    flags.push(b);
    g.add(b);
  }
  // windows
  for (const s of [-1, 0, 1]) g.add(place(new THREE.Mesh(new THREE.PlaneGeometry(0.5, 1), new THREE.MeshStandardMaterial({ color: 0x1a1208, emissive: 0xffa040, emissiveIntensity: 0.35 })), cx + s * 1.6, base + kh - 4.6, cz - 1.5 + kw / 2 + 0.02));

  return { group: g, roofs, flags, colliders, gate: new THREE.Vector3(cx, heightAt(cx, cz + R + 3), cz + R + 3) };
}

// ---------- landmarks ----------

export function buildLandmark(kind: 'shrine' | 'ruin' | 'stones' | 'grave', x: number, z: number): { group: THREE.Group; colliders: Collider[] } {
  const g = new THREE.Group();
  const y = heightAt(x, z);
  const stone = new THREE.MeshStandardMaterial({ map: paintTex(0x9a958a, 0.35), roughness: 0.95 });
  const colliders: Collider[] = [];
  const rb = (w: number, h: number, d: number, m: THREE.Material = stone) => shadowed(new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 2, Math.min(w, h, d) * 0.25), m));
  if (kind === 'stones') {
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2, s = rb(0.9, 2.6 + (i % 3) * 0.5, 0.6);
      place(s, x + Math.cos(a) * 4, y + 1.2, z + Math.sin(a) * 4);
      s.rotation.y = -a; s.rotation.z = (i % 2 ? 0.06 : -0.05);
      g.add(s);
      colliders.push({ kind: 'circle', x: x + Math.cos(a) * 4, z: z + Math.sin(a) * 4, r: 0.6 });
    }
    const altar = rb(1.8, 0.7, 1.2); place(altar, x, y + 0.35, z); g.add(altar);
  } else if (kind === 'ruin') {
    const wm = wallMat(1, 1);
    for (const [dx, dz, w, h, r] of [[-2, 0, 4, 3.5, 0], [2.5, -1, 3, 2, 0.5], [0, -3, 5, 1.2, 1.57], [-3.5, -2.5, 2, 4.5, 1.57]] as const) {
      const m = shadowed(new THREE.Mesh(new RoundedBoxGeometry(w, h, 0.9, 2, 0.2), wm));
      place(m, x + dx, y + h / 2 - 0.2, z + dz); m.rotation.y = r; g.add(m);
    }
    const archL = rb(0.8, 4, 0.8), archR = rb(0.8, 4, 0.8), top = rb(3, 0.8, 0.9);
    place(archL, x + 1, y + 2, z + 2); place(archR, x + 3.4, y + 2, z + 2); place(top, x + 2.2, y + 4.2, z + 2);
    g.add(archL, archR, top);
    colliders.push({ kind: 'circle', x, z, r: 2.5 });
  } else if (kind === 'grave') {
    for (let i = 0; i < 14; i++) { const s = rb(0.7 + (i % 3) * 0.2, 0.5, 0.6); place(s, x + Math.cos(i) * (1 - i / 20), y + 0.25 + Math.floor(i / 6) * 0.4, z + Math.sin(i * 1.7) * (1 - i / 20)); s.rotation.y = i; g.add(s); }
    const blade = shadowed(new THREE.Mesh(new RoundedBoxGeometry(0.16, 2, 0.05, 1, 0.02), new THREE.MeshStandardMaterial({ map: metalTex(0xc8ccd4), metalness: 0.8, roughness: 0.3 })));
    place(blade, x, y + 2, z); blade.rotation.z = 0.12;
    const guard = shadowed(new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.1, 0.1), new THREE.MeshStandardMaterial({ color: 0xe0b030, metalness: 0.8, roughness: 0.3 })));
    place(guard, x + 0.12, y + 2.95, z); guard.rotation.z = 0.12;
    for (let i = 0; i < 7; i++) g.add(place(new THREE.Mesh(new THREE.SphereGeometry(0.09, 6, 4), new THREE.MeshStandardMaterial({ color: [0xffffff, 0xffd84a, 0xc878e8][i % 3] })), x + Math.cos(i * 2) * 1.3, y + 0.1, z + Math.sin(i * 2) * 1.3));
    g.add(blade, guard);
    colliders.push({ kind: 'circle', x, z, r: 1.2 });
  } else {
    const plinth = rb(2.4, 0.6, 2.4); place(plinth, x, y + 0.3, z);
    for (const [dx, dz] of [[-0.8, -0.8], [0.8, -0.8], [-0.8, 0.8], [0.8, 0.8]]) { const p = rb(0.35, 2.4, 0.35); place(p, x + dx, y + 1.8, z + dz); g.add(p); }
    const top = shadowed(new THREE.Mesh(new THREE.ConeGeometry(1.7, 1.2, 4), new THREE.MeshStandardMaterial({ map: roofTex(0xd8b040), roughness: 0.6 })));
    top.rotation.y = Math.PI / 4; place(top, x, y + 3.6, z);
    const orb = new THREE.Mesh(new THREE.SphereGeometry(0.35, 16, 12), new THREE.MeshStandardMaterial({ color: 0xffe08a, emissive: 0xffc040, emissiveIntensity: 2 }));
    place(orb, x, y + 1.3, z);
    const light = place(new THREE.PointLight(0xffc060, 6, 8), x, y + 1.6, z);
    g.add(plinth, top, orb, light);
    colliders.push({ kind: 'circle', x, z, r: 1.4 });
  }
  return { group: g, colliders };
}

// ---------- treasure ----------

export function buildTreasure(kind: 'gold' | 'chest', x: number, z: number): THREE.Group {
  const g = new THREE.Group();
  const y = heightAt(x, z);
  const gold = new THREE.MeshStandardMaterial({ map: metalTex(0xe8b830), metalness: 0.9, roughness: 0.25, emissive: 0x402800, emissiveIntensity: 0.3 });
  if (kind === 'gold') {
    const sack = shadowed(new THREE.Mesh(new THREE.SphereGeometry(0.35, 12, 10), new THREE.MeshStandardMaterial({ map: paintTex(0x8a6a40, 0.3), roughness: 1 })));
    sack.scale.set(1, 0.8, 1); place(sack, 0, 0.28, 0);
    g.add(sack);
    for (let i = 0; i < 8; i++) { const c = shadowed(new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.04, 12), gold)); place(c, Math.cos(i * 2.4) * 0.45, 0.03 + (i % 3) * 0.04, Math.sin(i * 2.4) * 0.45); c.rotation.x = (i % 2) * 0.3; g.add(c); }
  } else {
    const wood = new THREE.MeshStandardMaterial({ map: woodTex(0x7a4a24), roughness: 0.8 });
    const body = shadowed(new THREE.Mesh(new RoundedBoxGeometry(1, 0.6, 0.7, 2, 0.06), wood));
    place(body, 0, 0.3, 0);
    const lid = shadowed(new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, 1, 12, 1, false, 0, Math.PI), wood));
    lid.rotation.z = Math.PI / 2; place(lid, 0, 0.6, 0);
    for (const dx of [-0.38, 0.38]) { const band = shadowed(new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.62, 0.74), gold)); place(band, dx, 0.3, 0); g.add(band); }
    const lock = place(new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.2, 0.06), gold), 0, 0.5, 0.36);
    // a pillar of light so rare chests can be spotted from afar
    const beam = place(new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.6, 14, 12, 1, true), new THREE.MeshBasicMaterial({ color: 0xffe08a, transparent: true, opacity: 0.16, depthWrite: false, side: THREE.DoubleSide })), 0, 7, 0);
    g.add(body, lid, lock, beam);
  }
  g.position.set(x, y, z);
  return g;
}

export function campfire(): THREE.Group {
  const g = new THREE.Group();
  for (let i = 0; i < 5; i++) { const l = shadowed(new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.9, 6), new THREE.MeshStandardMaterial({ color: 0x4a3018 }))); l.rotation.z = Math.PI / 2; l.rotation.y = (i / 5) * Math.PI; place(l, 0, 0.1, 0); g.add(l); }
  const flame = new THREE.Mesh(new THREE.ConeGeometry(0.3, 0.8, 8), new THREE.MeshStandardMaterial({ color: 0xff8a20, emissive: 0xff6a00, emissiveIntensity: 2 }));
  place(flame, 0, 0.5, 0);
  g.add(flame, place(new THREE.PointLight(0xff8a30, 5, 7), 0, 1, 0));
  return g;
}

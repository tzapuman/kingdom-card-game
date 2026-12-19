// Smooth painted terrain blended between biomes, water, and biome vegetation.
import * as THREE from 'three';
import { WORLD_SIZE, WATER_LEVEL, HOME, KINGDOMS, BIOMES, heightAt, biomeAt, biomeWeights, treeAt, valueNoise } from '../../../shared/world';
import { groundDetailTex, waterTex, barkTex, paintTex } from '../textures';

const ROADS: [number, number, number, number][] = KINGDOMS.map((k) => [HOME.x, HOME.z + 12, k.x, k.z + 13]);

/** Distance from a point to the nearest road. */
export function roadDist(x: number, z: number): number {
  let best = Infinity;
  for (const [x0, z0, x1, z1] of ROADS) {
    const dx = x1 - x0, dz = z1 - z0;
    const t = Math.max(0, Math.min(1, ((x - x0) * dx + (z - z0) * dz) / (dx * dx + dz * dz)));
    const wob = Math.sin(t * Math.PI * 4) * 5;
    const len = Math.hypot(dx, dz);
    const px = x0 + dx * t - (dz / len) * wob, pz = z0 + dz * t + (dx / len) * wob;
    best = Math.min(best, Math.hypot(x - px, z - pz));
  }
  return best;
}

const col = (c: number) => new THREE.Color(c);
const BIO_COLORS = BIOMES.map((b) => ({ a: col(b.ground[0]), b: col(b.ground[1]), high: col(b.high), id: b.id }));
const ROAD = col(0xa88a5c), PLAZA = col(0xb0a080), SAND = col(0xd8c490), MUD = col(0x5a5a3a), SNOW = col(0xf2f4f8), CINDER = col(0x2a2424);

export function groundColor(x: number, z: number, h: number, out = new THREE.Color()): THREE.Color {
  const w = biomeWeights(x, z);
  out.setRGB(0, 0, 0);
  const tmp = new THREE.Color();
  const n = valueNoise(x, z, 9, 91);
  BIO_COLORS.forEach((c, i) => {
    if (w[i] < 0.01) return;
    tmp.copy(c.a).lerp(c.b, n);
    // high ground turns to rock, snow or cinder depending on the biome
    const hi = c.id === 'frost' ? 10 : c.id === 'barrens' ? 7.5 : c.id === 'ashlands' ? 7 : 9;
    if (h > hi) tmp.lerp(c.high, Math.min(1, (h - hi) / 2));
    if (c.id === 'frost' && h > 12) tmp.lerp(SNOW, Math.min(1, (h - 12) / 1.5));
    if (c.id === 'ashlands' && valueNoise(x, z, 5, 92) > 0.7) tmp.lerp(CINDER, 0.5);
    out.r += tmp.r * w[i]; out.g += tmp.g * w[i]; out.b += tmp.b * w[i];
  });
  if (h < WATER_LEVEL + 0.5) out.lerp(biomeAt(x, z) === 'fens' ? MUD : SAND, Math.min(1, (WATER_LEVEL + 0.5 - h) / 0.6));
  const rd = roadDist(x, z);
  if (rd < 2.4 && h > WATER_LEVEL) out.lerp(ROAD, Math.min(1, (2.4 - rd) / 1.2));
  for (const s of [HOME, ...KINGDOMS]) { const d = Math.hypot(x - s.x, z - s.z); if (d < 12) out.lerp(PLAZA, Math.min(1, (12 - d) / 3) * 0.75); }
  return out;
}

export function terrainMesh(): THREE.Mesh {
  const N = WORLD_SIZE;
  const geo = new THREE.PlaneGeometry(N, N, N, N);
  geo.rotateX(-Math.PI / 2);
  geo.translate(N / 2, 0, N / 2);
  const pos = geo.getAttribute('position') as THREE.BufferAttribute;
  const colors = new Float32Array(pos.count * 3);
  const c = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i);
    const h = heightAt(x, z);
    pos.setY(i, h);
    groundColor(x, z, h, c);
    colors.set([c.r, c.g, c.b], i * 3);
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  const tex = groundDetailTex();
  tex.repeat.set(80, 80);
  const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, map: tex, roughness: 0.95 }));
  m.receiveShadow = true;
  return m;
}

export function waterMesh(): THREE.Mesh {
  const tex = waterTex();
  tex.repeat.set(60, 60);
  const m = new THREE.Mesh(
    new THREE.PlaneGeometry(WORLD_SIZE + 600, WORLD_SIZE + 600),
    new THREE.MeshStandardMaterial({ map: tex, transparent: true, opacity: 0.84, roughness: 0.15, metalness: 0.1 }),
  );
  m.rotation.x = -Math.PI / 2;
  m.position.set(WORLD_SIZE / 2, WATER_LEVEL, WORLD_SIZE / 2);
  m.receiveShadow = true;
  return m;
}

type Kind = 'oak' | 'pine' | 'snowpine' | 'dead' | 'ashdead' | 'cactus' | 'spire' | 'reeds' | 'ember';
interface Spot { x: number; z: number; h: number; s: number; r: number }

function pickKind(x: number, z: number, h: number, r: number): Kind {
  switch (biomeAt(x, z)) {
    case 'heartland': return r < 0.8 ? 'oak' : 'pine';
    case 'darkwood': return r < 0.45 ? 'oak' : 'pine';
    case 'fens': return r < 0.5 ? 'dead' : 'oak';
    case 'frost': return h > 9 || r < 0.6 ? 'snowpine' : 'pine';
    case 'barrens': return r < 0.6 ? 'cactus' : 'spire';
    case 'ashlands': return r < 0.7 ? 'ashdead' : 'ember';
  }
}

/** Instanced trees, cacti, rock spires, reeds and glowing cinders. */
export function vegetation(): THREE.Group {
  const g = new THREE.Group();
  const spots: Record<Kind, Spot[]> = { oak: [], pine: [], snowpine: [], dead: [], ashdead: [], cactus: [], spire: [], reeds: [], ember: [] };
  for (let z = 4; z < WORLD_SIZE - 4; z++) for (let x = 4; x < WORLD_SIZE - 4; x++) {
    const j = Math.sin(x * 12.9898 + z * 78.233) * 43758.5453, r = j - Math.floor(j);
    const h = heightAt(x, z);
    // reeds fringe the fens' pools
    if (biomeAt(x, z) === 'fens' && h > WATER_LEVEL - 0.3 && h < WATER_LEVEL + 0.4 && r < 0.18) { spots.reeds.push({ x: x + r, z: z + (1 - r), h, s: 0.7 + r, r }); continue; }
    if (!treeAt(x, z) || roadDist(x, z) < 4) continue;
    spots[pickKind(x, z, h, r)].push({ x: x + r * 0.6, z: z + (1 - r) * 0.6, h, s: 0.8 + r * 0.6, r });
  }
  const m = (c: number, amt = 0.35, extra: THREE.MeshStandardMaterialParameters = {}) => new THREE.MeshStandardMaterial({ map: paintTex(c, amt), roughness: 0.9, ...extra });
  const bark = new THREE.MeshStandardMaterial({ map: barkTex(), roughness: 0.9 });
  const parts: Record<Kind, [THREE.BufferGeometry, THREE.Material][]> = {
    oak: [[cyl(0.18, 0.3, 1.8, 0.9), bark], [ico(1.25, 2.6), m(0x4f8f34, 0.4)], [ico(0.9, 3.3, 0.5, 0.2), m(0x5a9a3a, 0.4)]],
    pine: [[cyl(0.16, 0.26, 1.6, 0.8), bark], [cone(1.2, 2.6, 2.4), m(0x2f6a3a)], [cone(0.85, 2, 3.5), m(0x2f6a3a)]],
    snowpine: [[cyl(0.16, 0.26, 1.6, 0.8), bark], [cone(1.2, 2.6, 2.4), m(0x3a6a4a)], [cone(0.85, 2, 3.5), m(0xeef2f6, 0.1)]],
    dead: [[cyl(0.12, 0.28, 3.2, 1.6), m(0x5a4a3a)], [branch(0.08, 1.4, 2.4, 0.9), m(0x5a4a3a)], [branch(0.07, 1.1, 2.9, -0.8), m(0x5a4a3a)]],
    ashdead: [[cyl(0.12, 0.3, 3.4, 1.7), m(0x1e1a18, 0.2)], [branch(0.08, 1.5, 2.6, 0.8), m(0x1e1a18, 0.2)], [branch(0.07, 1.2, 3, -0.9), m(0x1e1a18, 0.2)]],
    cactus: [[cyl(0.32, 0.36, 2.6, 1.3), m(0x5a8a3a, 0.25)], [arm(0.6, 1.5), m(0x5a8a3a, 0.25)], [arm(-0.6, 1.1), m(0x5a8a3a, 0.25)]],
    spire: [[spire(), m(0xa85a3a, 0.35, { flatShading: true })]],
    reeds: [[reeds(), m(0x8a9a4a, 0.3)]],
    ember: [[new THREE.DodecahedronGeometry(0.9, 0), m(0x2a2422, 0.3, { flatShading: true })], [new THREE.DodecahedronGeometry(0.35, 0).translate(0.4, 0.5, 0.3), new THREE.MeshStandardMaterial({ color: 0xff6a20, emissive: 0xff5010, emissiveIntensity: 1.6 })]],
  };
  const o = new THREE.Object3D();
  for (const k of Object.keys(parts) as Kind[]) {
    const list = spots[k];
    if (!list.length) continue;
    for (const [geo, mat] of parts[k]) {
      const im = new THREE.InstancedMesh(geo, mat, list.length);
      list.forEach((s, i) => { o.position.set(s.x, s.h - 0.1, s.z); o.scale.setScalar(s.s); o.rotation.set(0, s.r * 6.28, 0); o.updateMatrix(); im.setMatrixAt(i, o.matrix); });
      im.castShadow = k !== 'reeds';
      im.receiveShadow = true;
      g.add(im);
    }
  }
  return g;
}

const cyl = (rt: number, rb: number, h: number, y: number) => new THREE.CylinderGeometry(rt, rb, h, 7).translate(0, y, 0);
const ico = (r: number, y: number, x = 0, z = 0) => new THREE.IcosahedronGeometry(r, 1).translate(x, y, z);
const cone = (r: number, h: number, y: number) => new THREE.ConeGeometry(r, h, 8).translate(0, y, 0);
function branch(r: number, len: number, y: number, tilt: number) { const b = new THREE.CylinderGeometry(r * 0.5, r, len, 5); b.translate(0, len / 2, 0); b.rotateZ(tilt); b.translate(0, y, 0); return b; }
function arm(side: number, y: number) {
  const a = new THREE.CylinderGeometry(0.18, 0.2, 1, 6).translate(side * 0.55, y + 0.5, 0);
  const b = new THREE.CylinderGeometry(0.18, 0.18, 0.5, 6).rotateZ(Math.PI / 2).translate(side * 0.3, y, 0);
  return mergeSimple([a, b]);
}
function spire() { return new THREE.CylinderGeometry(0.5, 1.3, 4.5, 6, 3).translate(0, 2.2, 0); }
function reeds() {
  const list: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 7; i++) list.push(new THREE.CylinderGeometry(0.02, 0.04, 1.2 + (i % 3) * 0.3, 4).translate(Math.cos(i * 2.3) * 0.3, 0.6, Math.sin(i * 2.3) * 0.3));
  return mergeSimple(list);
}
/** Minimal geometry merge (positions, normals, uvs) so a few parts can share one instanced mesh. */
function mergeSimple(geos: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const parts = geos.map((g) => (g.index ? g.toNonIndexed() : g));
  const out = new THREE.BufferGeometry();
  for (const name of ['position', 'normal', 'uv']) {
    const arrays = parts.map((p) => p.getAttribute(name).array as Float32Array);
    const merged = new Float32Array(arrays.reduce((a, b) => a + b.length, 0));
    let off = 0;
    for (const a of arrays) { merged.set(a, off); off += a.length; }
    out.setAttribute(name, new THREE.BufferAttribute(merged, name === 'uv' ? 2 : 3));
  }
  return out;
}

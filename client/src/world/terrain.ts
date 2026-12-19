// Smooth painted terrain, water, trees and rocks.
import * as THREE from 'three';
import { WORLD_SIZE, WATER_LEVEL, HOME, KINGDOMS, heightAt, biomeAt, treeAt } from '../../../shared/world';
import { groundDetailTex, waterTex, barkTex, paintTex } from '../textures';

const ROADS: [number, number, number, number][] = KINGDOMS.map((k) => [HOME.x, HOME.z + 10, k.x, k.z + 11]);

/** Distance from a point to the nearest road. */
export function roadDist(x: number, z: number): number {
  let best = Infinity;
  for (const [x0, z0, x1, z1] of ROADS) {
    const dx = x1 - x0, dz = z1 - z0;
    const t = Math.max(0, Math.min(1, ((x - x0) * dx + (z - z0) * dz) / (dx * dx + dz * dz)));
    // gentle curve so roads look walked rather than ruled
    const wob = Math.sin(t * Math.PI * 3) * 3;
    const len = Math.hypot(dx, dz);
    const px = x0 + dx * t - (dz / len) * wob, pz = z0 + dz * t + (dx / len) * wob;
    best = Math.min(best, Math.hypot(x - px, z - pz));
  }
  return best;
}

const C = {
  grass: new THREE.Color(0x6aa83e), grass2: new THREE.Color(0x8cbc4a), forest: new THREE.Color(0x3f7a32),
  sand: new THREE.Color(0xdcc890), rock: new THREE.Color(0x8a8478), snow: new THREE.Color(0xf2f4f8), road: new THREE.Color(0xa88a5c),
  plaza: new THREE.Color(0xb8a890),
};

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
    const b = biomeAt(x, z, h);
    c.copy(b === 'sand' ? C.sand : b === 'snow' ? C.snow : b === 'rock' ? C.rock : b === 'forest' ? C.forest : C.grass);
    if (b === 'grass') c.lerp(C.grass2, (Math.sin(x * 0.21) + Math.cos(z * 0.17)) * 0.25 + 0.25);
    // soft transitions near biome edges
    if (h > 8.5 && h < 9.5) c.lerp(C.rock, h - 8.5);
    if (h > 12 && h < 13) c.lerp(C.snow, h - 12);
    const rd = roadDist(x, z);
    if (rd < 2.2 && h > WATER_LEVEL) c.lerp(C.road, Math.min(1, (2.2 - rd) / 1.2));
    for (const s of [HOME, ...KINGDOMS]) { const d = Math.hypot(x - s.x, z - s.z); if (d < 10) c.lerp(C.plaza, Math.min(1, (10 - d) / 3) * 0.8); }
    colors.set([c.r, c.g, c.b], i * 3);
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, map: groundDetailTex(), roughness: 0.95 }));
  m.receiveShadow = true;
  return m;
}

export function waterMesh(): THREE.Mesh {
  const tex = waterTex();
  const m = new THREE.Mesh(
    new THREE.PlaneGeometry(WORLD_SIZE + 400, WORLD_SIZE + 400),
    new THREE.MeshStandardMaterial({ map: tex, transparent: true, opacity: 0.82, roughness: 0.15, metalness: 0.1 }),
  );
  m.rotation.x = -Math.PI / 2;
  m.position.set(WORLD_SIZE / 2, WATER_LEVEL, WORLD_SIZE / 2);
  m.receiveShadow = true;
  return m;
}

/** Instanced stylised trees (round leafy and tall pine) and boulders. */
export function forest(): THREE.Group {
  const g = new THREE.Group();
  const spots: { x: number; z: number; h: number; pine: boolean; s: number; r: number }[] = [];
  for (let z = 2; z < WORLD_SIZE - 2; z += 1) for (let x = 2; x < WORLD_SIZE - 2; x += 1) {
    if (!treeAt(x, z) || roadDist(x, z) < 3.5) continue;
    const h = heightAt(x, z);
    const j = Math.sin(x * 12.9898 + z * 78.233) * 43758.5453;
    const r = j - Math.floor(j);
    spots.push({ x: x + r * 0.6, z: z + (1 - r) * 0.6, h, pine: biomeAt(x, z, h) === 'forest' ? r < 0.6 : r < 0.25, s: 0.8 + r * 0.6, r });
  }
  const trunkGeo = new THREE.CylinderGeometry(0.18, 0.3, 1.8, 7); trunkGeo.translate(0, 0.9, 0);
  const leafGeo = new THREE.IcosahedronGeometry(1.25, 1); leafGeo.translate(0, 2.6, 0);
  const leaf2Geo = new THREE.IcosahedronGeometry(0.9, 1); leaf2Geo.translate(0.5, 3.3, 0.2);
  const pineGeo = new THREE.ConeGeometry(1.2, 2.6, 8); pineGeo.translate(0, 2.4, 0);
  const pine2Geo = new THREE.ConeGeometry(0.85, 2, 8); pine2Geo.translate(0, 3.5, 0);
  const trunkMat = new THREE.MeshStandardMaterial({ map: barkTex(), roughness: 0.9 });
  const leafMat = new THREE.MeshStandardMaterial({ map: paintTex(0x4f8f34, 0.4), roughness: 0.85 });
  const pineMat = new THREE.MeshStandardMaterial({ map: paintTex(0x2f6a3a, 0.35), roughness: 0.9 });
  const make = (geo: THREE.BufferGeometry, m: THREE.Material, list: typeof spots) => {
    const im = new THREE.InstancedMesh(geo, m, list.length);
    const o = new THREE.Object3D();
    list.forEach((s, i) => { o.position.set(s.x, s.h - 0.1, s.z); o.scale.setScalar(s.s); o.rotation.y = s.r * 6.28; o.updateMatrix(); im.setMatrixAt(i, o.matrix); });
    im.castShadow = true; im.receiveShadow = true;
    return im;
  };
  const leafy = spots.filter((s) => !s.pine), pines = spots.filter((s) => s.pine);
  g.add(make(trunkGeo, trunkMat, spots), make(leafGeo, leafMat, leafy), make(leaf2Geo, leafMat, leafy), make(pineGeo, pineMat, pines), make(pine2Geo, pineMat, pines));

  // boulders on rocky ground
  const rocks: typeof spots = [];
  for (let i = 0; i < 260; i++) {
    const x = 6 + ((i * 97.3) % (WORLD_SIZE - 12)), z = 6 + ((i * 61.7 + (i * i) % 37) % (WORLD_SIZE - 12));
    const h = heightAt(x, z);
    const b = biomeAt(x, z, h);
    if ((b === 'rock' || b === 'snow' || (b === 'grass' && i % 5 === 0)) && roadDist(x, z) > 3) rocks.push({ x, z, h, pine: false, s: 0.4 + (i % 7) * 0.15, r: i * 0.37 });
  }
  const rockGeo = new THREE.DodecahedronGeometry(1, 0);
  g.add(make(rockGeo, new THREE.MeshStandardMaterial({ map: paintTex(0x8a8478, 0.35), roughness: 0.95, flatShading: true }), rocks));
  return g;
}

export function treeSpotsNear(x: number, z: number, r: number): { x: number; z: number }[] {
  const out: { x: number; z: number }[] = [];
  for (let zz = Math.floor(z - r); zz <= z + r; zz++) for (let xx = Math.floor(x - r); xx <= x + r; xx++) if (treeAt(xx, zz)) out.push({ x: xx + 0.3, z: zz + 0.3 });
  return out;
}

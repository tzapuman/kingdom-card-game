// Voxel world: terrain columns from the shared height function plus placed blocks
// (castles, trees, paths), meshed into one geometry with hidden faces culled.
import * as THREE from 'three';
import { WORLD_SIZE, WATER_LEVEL, heightAt, biomeAt, treeAt } from '../../../shared/world';
import { atlas, tileUV, tileTexture } from '../textures';

export type Block =
  | 'grass' | 'dirt' | 'stone' | 'sand' | 'snow' | 'cobble' | 'brick' | 'plank'
  | 'log' | 'leaves' | 'roof' | 'gate' | 'gold' | 'path';

const FACES: Record<Block, { top: string; side: string; bottom: string }> = {
  grass: { top: 'grass_top', side: 'grass_side', bottom: 'dirt' },
  dirt: { top: 'dirt', side: 'dirt', bottom: 'dirt' },
  stone: { top: 'stone', side: 'stone', bottom: 'stone' },
  sand: { top: 'sand', side: 'sand', bottom: 'sand' },
  snow: { top: 'snow', side: 'snow_side', bottom: 'stone' },
  cobble: { top: 'cobble', side: 'cobble', bottom: 'cobble' },
  brick: { top: 'brick', side: 'brick', bottom: 'brick' },
  plank: { top: 'plank', side: 'plank', bottom: 'plank' },
  log: { top: 'log_top', side: 'log_side', bottom: 'log_top' },
  leaves: { top: 'leaves', side: 'leaves', bottom: 'leaves' },
  roof: { top: 'roof', side: 'roof', bottom: 'roof' },
  gate: { top: 'plank', side: 'gate', bottom: 'plank' },
  gold: { top: 'gold', side: 'gold', bottom: 'gold' },
  path: { top: 'path', side: 'dirt', bottom: 'dirt' },
};

const key = (x: number, y: number, z: number) => (x + 64) | ((z + 64) << 9) | (y << 18);

export class VoxelWorld {
  readonly size = WORLD_SIZE;
  heights = new Int16Array(WORLD_SIZE * WORLD_SIZE);
  placed = new Map<number, Block | null>(); // null = carved air
  paths = new Set<number>();

  constructor() {
    for (let z = 0; z < WORLD_SIZE; z++) for (let x = 0; x < WORLD_SIZE; x++) this.heights[z * WORLD_SIZE + x] = heightAt(x, z);
  }

  height(x: number, z: number): number {
    if (x < 0 || z < 0 || x >= WORLD_SIZE || z >= WORLD_SIZE) return -1;
    return this.heights[z * WORLD_SIZE + x];
  }

  set(x: number, y: number, z: number, b: Block | null) { this.placed.set(key(x, y, z), b); }

  get(x: number, y: number, z: number): Block | null {
    const p = this.placed.get(key(x, y, z));
    if (p !== undefined) return p;
    const h = this.height(x, z);
    if (y > h || h < 0 || y < 0) return null;
    const bio = biomeAt(x, z, h);
    if (y === h) {
      if (this.paths.has(x | (z << 9)) && bio === 'grass') return 'path';
      return bio === 'grass' ? 'grass' : bio === 'snow' ? 'snow' : bio === 'stone' ? 'stone' : 'sand';
    }
    return y > h - 3 && bio !== 'stone' && bio !== 'snow' ? (bio === 'sand' ? 'sand' : 'dirt') : 'stone';
  }

  solid(x: number, y: number, z: number): boolean {
    const b = this.get(Math.floor(x), Math.floor(y), Math.floor(z));
    return b !== null && b !== 'leaves';
  }

  /** Highest standable surface at or below `fromY` in column (x, z). */
  groundBelow(x: number, z: number, fromY: number): number {
    const bx = Math.floor(x), bz = Math.floor(z);
    for (let y = Math.floor(fromY); y >= 0; y--) if (this.solid(bx, y, bz)) return y + 1;
    return 0;
  }

  addTree(x: number, z: number) {
    const h = this.height(x, z);
    const tall = 4 + ((x * 7 + z * 13) % 3);
    for (let y = 1; y <= tall; y++) this.set(x, h + y, z, 'log');
    for (let dy = tall - 2; dy <= tall + 1; dy++) {
      const r = dy >= tall ? 1 : 2;
      for (let dx = -r; dx <= r; dx++) for (let dz = -r; dz <= r; dz++) {
        if (Math.abs(dx) === r && Math.abs(dz) === r && (dx + dz + dy) % 2) continue;
        if (dx === 0 && dz === 0 && dy <= tall) continue;
        if (this.get(x + dx, h + dy, z + dz) === null) this.set(x + dx, h + dy, z + dz, 'leaves');
      }
    }
  }

  addPath(x0: number, z0: number, x1: number, z1: number) {
    const n = Math.ceil(Math.hypot(x1 - x0, z1 - z0));
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      // gentle wobble so roads look walked rather than ruled
      const wob = Math.sin(t * Math.PI * 3) * 3;
      const nx = -(z1 - z0) / n, nz = (x1 - x0) / n;
      const x = Math.round(x0 + (x1 - x0) * t + nx * wob), z = Math.round(z0 + (z1 - z0) * t + nz * wob);
      for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) this.paths.add((x + dx) | ((z + dz) << 9));
    }
  }

  populateTrees() {
    for (let z = 2; z < WORLD_SIZE - 2; z++) for (let x = 2; x < WORLD_SIZE - 2; x++)
      if (treeAt(x, z) && !this.paths.has(x | (z << 9))) this.addTree(x, z);
  }

  /** Build the whole world into one mesh. */
  mesh(): THREE.Mesh {
    const pos: number[] = [], uv: number[] = [], col: number[] = [], nrm: number[] = [], idx: number[] = [];
    const face = (verts: number[][], n: number[], tile: string, light: number) => {
      const [u0, v0, u1, v1] = tileUV(tile);
      const base = pos.length / 3;
      verts.forEach((v) => { pos.push(v[0], v[1], v[2]); nrm.push(n[0], n[1], n[2]); col.push(light, light, light); });
      uv.push(u0, v0, u1, v0, u1, v1, u0, v1);
      idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
    };
    const transparent = (b: Block | null) => b === null || b === 'leaves';

    const emit = (x: number, y: number, z: number, b: Block) => {
      const f = FACES[b];
      const nb = (dx: number, dy: number, dz: number) => this.get(x + dx, y + dy, z + dz);
      const open = (dx: number, dy: number, dz: number) => { const o = nb(dx, dy, dz); return transparent(o) && !(b === 'leaves' && o === 'leaves'); };
      // Darker sides lower down give a cheap sense of depth.
      const ao = (dx: number, dz: number) => (this.solid(x + dx, y + 1, z + dz) ? 0.78 : 1);
      if (open(0, 1, 0)) face([[x, y + 1, z + 1], [x + 1, y + 1, z + 1], [x + 1, y + 1, z], [x, y + 1, z]], [0, 1, 0], f.top, 1);
      if (open(0, -1, 0)) face([[x, y, z], [x + 1, y, z], [x + 1, y, z + 1], [x, y, z + 1]], [0, -1, 0], f.bottom, 0.5);
      if (open(0, 0, 1)) face([[x, y, z + 1], [x + 1, y, z + 1], [x + 1, y + 1, z + 1], [x, y + 1, z + 1]], [0, 0, 1], f.side, 0.86 * ao(0, 1));
      if (open(0, 0, -1)) face([[x + 1, y, z], [x, y, z], [x, y + 1, z], [x + 1, y + 1, z]], [0, 0, -1], f.side, 0.72 * ao(0, -1));
      if (open(1, 0, 0)) face([[x + 1, y, z + 1], [x + 1, y, z], [x + 1, y + 1, z], [x + 1, y + 1, z + 1]], [1, 0, 0], f.side, 0.8 * ao(1, 0));
      if (open(-1, 0, 0)) face([[x, y, z], [x, y, z + 1], [x, y + 1, z + 1], [x, y + 1, z]], [-1, 0, 0], f.side, 0.66 * ao(-1, 0));
    };

    const S = WORLD_SIZE;
    for (let z = 0; z < S; z++) for (let x = 0; x < S; x++) {
      const h = this.height(x, z);
      const lo = Math.max(0, Math.min(h, this.height(x - 1, z), this.height(x + 1, z), this.height(x, z - 1), this.height(x, z + 1)));
      for (let y = Math.max(0, lo); y <= h; y++) {
        if (this.placed.has(key(x, y, z))) continue;
        const b = this.get(x, y, z);
        if (b) emit(x, y, z, b);
      }
    }
    for (const [k, b] of this.placed) {
      if (!b) continue;
      const x = (k & 511) - 64, z = ((k >> 9) & 511) - 64, y = k >> 18;
      emit(x, y, z, b);
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    geo.setIndex(idx);
    geo.computeBoundingSphere();
    const mat = new THREE.MeshLambertMaterial({ map: atlas(), vertexColors: true, alphaTest: 0.5, side: THREE.FrontSide });
    const m = new THREE.Mesh(geo, mat);
    m.receiveShadow = true;
    m.castShadow = true;
    return m;
  }
}

export function waterMesh(): THREE.Mesh {
  const t = tileTexture('water', WORLD_SIZE + 200);
  const m = new THREE.Mesh(
    new THREE.PlaneGeometry(WORLD_SIZE + 200, WORLD_SIZE + 200),
    new THREE.MeshLambertMaterial({ map: t, transparent: true, opacity: 0.8 }),
  );
  m.rotation.x = -Math.PI / 2;
  m.position.set(WORLD_SIZE / 2, WATER_LEVEL + 0.85, WORLD_SIZE / 2);
  return m;
}

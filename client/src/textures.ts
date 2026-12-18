// Procedural pixel-art textures. Everything is painted on canvases at start-up,
// so the repo has no image assets and the look stays consistent.
import * as THREE from 'three';

export const TILE = 32;          // pixels per block face: Minecraft-like, with a bit more detail
const COLS = 8;

let seed = 1234;
const rnd = () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);

type RGB = [number, number, number];
const hex = (c: number): RGB => [(c >> 16) & 255, (c >> 8) & 255, c & 255];
const shade = ([r, g, b]: RGB, k: number): string =>
  `rgb(${Math.max(0, Math.min(255, r * k)) | 0},${Math.max(0, Math.min(255, g * k)) | 0},${Math.max(0, Math.min(255, b * k)) | 0})`;

type Painter = (g: CanvasRenderingContext2D) => void;

function px(g: CanvasRenderingContext2D, x: number, y: number, c: string) { g.fillStyle = c; g.fillRect(x, y, 1, 1); }

/** Fill with a base colour and per-pixel brightness noise. */
function noisy(g: CanvasRenderingContext2D, base: number, amt = 0.18, x0 = 0, y0 = 0, w = TILE, h = TILE) {
  const c = hex(base);
  for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) px(g, x, y, shade(c, 1 - amt / 2 + rnd() * amt));
}

const paint: Record<string, Painter> = {
  grass_top: (g) => {
    noisy(g, 0x5f9e3a, 0.25);
    for (let i = 0; i < 60; i++) px(g, rnd() * TILE | 0, rnd() * TILE | 0, rnd() < 0.5 ? '#78b84a' : '#4a8230');
    for (let i = 0; i < 3; i++) px(g, rnd() * TILE | 0, rnd() * TILE | 0, rnd() < 0.5 ? '#e8e070' : '#f0f0f0');
  },
  grass_side: (g) => {
    paint.dirt(g);
    const c = hex(0x5f9e3a);
    for (let x = 0; x < TILE; x++) {
      const d = 5 + (rnd() * 5 | 0);
      for (let y = 0; y < d; y++) px(g, x, y, shade(c, 0.85 + rnd() * 0.3));
    }
  },
  dirt: (g) => {
    noisy(g, 0x7a5434, 0.25);
    for (let i = 0; i < 25; i++) { const x = rnd() * TILE | 0, y = rnd() * TILE | 0; px(g, x, y, '#5a3c22'); px(g, x + 1, y, '#5a3c22'); }
    for (let i = 0; i < 8; i++) px(g, rnd() * TILE | 0, rnd() * TILE | 0, '#9a9088');
  },
  stone: (g) => {
    noisy(g, 0x8a8a8a, 0.2);
    for (let i = 0; i < 14; i++) {
      let x = rnd() * TILE | 0, y = rnd() * TILE | 0;
      for (let k = 0; k < 5; k++) { px(g, x, y, '#6a6a6a'); x += rnd() < 0.5 ? 1 : 0; y += rnd() < 0.5 ? 1 : -1; }
    }
  },
  sand: (g) => { noisy(g, 0xdccb8a, 0.14); for (let i = 0; i < 30; i++) px(g, rnd() * TILE | 0, rnd() * TILE | 0, '#c4b070'); },
  snow: (g) => { noisy(g, 0xf2f6fa, 0.06); for (let i = 0; i < 20; i++) px(g, rnd() * TILE | 0, rnd() * TILE | 0, '#dbe6f0'); },
  snow_side: (g) => {
    paint.stone(g);
    for (let x = 0; x < TILE; x++) { const d = 6 + (rnd() * 4 | 0); for (let y = 0; y < d; y++) px(g, x, y, shade(hex(0xf2f6fa), 0.95 + rnd() * 0.05)); }
  },
  cobble: (g) => {
    noisy(g, 0x6e6e6e, 0.1);
    for (let by = 0; by < TILE; by += 8) for (let bx = (by / 8) % 2 ? -4 : 0; bx < TILE; bx += 8 + (rnd() * 3 | 0)) {
      noisy(g, rnd() < 0.5 ? 0x8c8c8c : 0x7c7c7c, 0.2, Math.max(0, bx + 1), by + 1, 6, 6);
    }
  },
  brick: (g) => {
    noisy(g, 0x5a5a5e, 0.08);
    for (let by = 0; by < TILE; by += 8) {
      const off = (by / 8) % 2 ? 8 : 0;
      for (let bx = -off; bx < TILE; bx += 16) noisy(g, 0xa3a3a8, 0.16, Math.max(0, bx + 1), by + 1, Math.min(14, TILE - bx - 1), 6);
    }
  },
  plank: (g) => {
    noisy(g, 0xa77b48, 0.12);
    for (let y = 0; y < TILE; y += 8) { g.fillStyle = '#6e4c2a'; g.fillRect(0, y, TILE, 1); }
    for (let i = 0; i < 40; i++) px(g, rnd() * TILE | 0, rnd() * TILE | 0, '#8e6638');
  },
  log_side: (g) => {
    for (let x = 0; x < TILE; x++) { const k = 0.8 + rnd() * 0.35; for (let y = 0; y < TILE; y++) px(g, x, y, shade(hex(0x6a4a2a), k * (0.92 + rnd() * 0.1))); }
  },
  log_top: (g) => {
    noisy(g, 0xb08a58, 0.1);
    for (let r = 3; r < 16; r += 3) { g.strokeStyle = '#8a6438'; g.beginPath(); g.arc(16, 16, r, 0, 7); g.stroke(); }
    g.strokeStyle = '#6a4a2a'; g.lineWidth = 3; g.strokeRect(1, 1, 30, 30); g.lineWidth = 1;
  },
  leaves: (g) => {
    g.clearRect(0, 0, TILE, TILE);
    for (let y = 0; y < TILE; y++) for (let x = 0; x < TILE; x++) if (rnd() < 0.82) px(g, x, y, shade(hex(0x3f7a2a), 0.7 + rnd() * 0.5));
  },
  roof: (g) => {
    noisy(g, 0x8a2a22, 0.1);
    for (let y = 0; y < TILE; y += 6) for (let x = (y / 6) % 2 ? -4 : 0; x < TILE; x += 8) {
      noisy(g, 0xb03a2e, 0.18, Math.max(0, x + 1), y + 1, 6, 4);
    }
  },
  gate: (g) => {
    noisy(g, 0x4e3420, 0.12);
    for (let x = 0; x < TILE; x += 6) { g.fillStyle = '#2e1e10'; g.fillRect(x, 0, 1, TILE); }
    g.fillStyle = '#3a3a3e'; g.fillRect(0, 6, TILE, 3); g.fillRect(0, 23, TILE, 3);
    for (let x = 3; x < TILE; x += 8) { px(g, x, 7, '#9a9aa0'); px(g, x, 24, '#9a9aa0'); }
  },
  gold: (g) => { noisy(g, 0xe0b030, 0.2); for (let i = 0; i < 20; i++) px(g, rnd() * TILE | 0, rnd() * TILE | 0, '#fff0a0'); },
  water: (g) => { noisy(g, 0x2e6fc0, 0.12); for (let i = 0; i < 30; i++) { const x = rnd() * TILE | 0, y = rnd() * TILE | 0; g.fillStyle = '#5a94e0'; g.fillRect(x, y, 3, 1); } },
  path: (g) => { noisy(g, 0x9a7a52, 0.2); for (let i = 0; i < 30; i++) px(g, rnd() * TILE | 0, rnd() * TILE | 0, '#7e7e7e'); },
};

export const TILES = Object.keys(paint);
export type TileName = keyof typeof paint;

let atlasTex: THREE.CanvasTexture | null = null;
export const ATLAS_ROWS = Math.ceil(TILES.length / COLS);

export function atlas(): THREE.CanvasTexture {
  if (atlasTex) return atlasTex;
  const cv = document.createElement('canvas');
  cv.width = COLS * TILE; cv.height = ATLAS_ROWS * TILE;
  const g = cv.getContext('2d')!;
  TILES.forEach((name, i) => {
    const t = document.createElement('canvas'); t.width = t.height = TILE;
    paint[name](t.getContext('2d')!);
    g.drawImage(t, (i % COLS) * TILE, Math.floor(i / COLS) * TILE);
  });
  atlasTex = pixelTex(cv);
  return atlasTex;
}

/** UV rectangle [u0, v0, u1, v1] for a tile in the atlas (with a tiny inset against bleeding). */
export function tileUV(name: string): [number, number, number, number] {
  const i = TILES.indexOf(name);
  const W = COLS * TILE, H = ATLAS_ROWS * TILE, e = 0.01;
  const x = (i % COLS) * TILE, y = Math.floor(i / COLS) * TILE;
  return [(x + e) / W, 1 - (y + TILE - e) / H, (x + TILE - e) / W, 1 - (y + e) / H];
}

/** One atlas tile as its own repeatable texture. */
export function tileTexture(name: string, repeat = 1): THREE.CanvasTexture {
  const src = atlas().image as HTMLCanvasElement;
  const i = TILES.indexOf(name);
  const cv = document.createElement('canvas'); cv.width = cv.height = TILE;
  cv.getContext('2d')!.drawImage(src, (i % COLS) * TILE, Math.floor(i / COLS) * TILE, TILE, TILE, 0, 0, TILE, TILE);
  const t = pixelTex(cv);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repeat, repeat);
  return t;
}

export function pixelTex(cv: HTMLCanvasElement): THREE.CanvasTexture {
  const t = new THREE.CanvasTexture(cv);
  t.magFilter = THREE.NearestFilter;
  t.minFilter = THREE.NearestMipmapNearestFilter;
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

const tintCache = new Map<string, THREE.CanvasTexture>();
/** A small noisy texture in one colour, for character parts. */
export function tint(color: number, amt = 0.16, size = 8): THREE.CanvasTexture {
  const key = `${color}-${amt}-${size}`;
  let t = tintCache.get(key);
  if (!t) {
    const cv = document.createElement('canvas'); cv.width = cv.height = size;
    const g = cv.getContext('2d')!;
    const c = hex(color);
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) px(g, x, y, shade(c, 1 - amt / 2 + rnd() * amt));
    t = pixelTex(cv);
    tintCache.set(key, t);
  }
  return t;
}

/** A face for a blocky head. */
export function faceTex(skin: number, beard: number | null, eyes = 0x2a3a6a): THREE.CanvasTexture {
  const cv = document.createElement('canvas'); cv.width = cv.height = 8;
  const g = cv.getContext('2d')!;
  const s = hex(skin);
  for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) px(g, x, y, shade(s, 0.94 + rnd() * 0.1));
  g.fillStyle = '#ffffff'; g.fillRect(1, 3, 2, 1); g.fillRect(5, 3, 2, 1);
  g.fillStyle = shade(hex(eyes), 1); g.fillRect(2, 3, 1, 1); g.fillRect(5, 3, 1, 1);
  g.fillStyle = shade(s, 0.75); g.fillRect(3, 4, 2, 1);
  if (beard !== null) { g.fillStyle = shade(hex(beard), 1); g.fillRect(1, 5, 6, 3); g.fillStyle = shade(s, 0.6); g.fillRect(3, 6, 2, 1); }
  else { g.fillStyle = shade(s, 0.7); g.fillRect(3, 6, 2, 1); }
  return pixelTex(cv);
}

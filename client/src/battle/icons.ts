// Painted icons for tactic cards, items and unit portraits.
import * as THREE from 'three';
import { TACTICS, UNITS, ITEMS, RARITY_COLOR, COMMANDS } from '../../../shared/units';
import { makeUnit } from '../figures';

const cache = new Map<string, string>();

function draw(size: number, f: (g: CanvasRenderingContext2D, s: number) => void): string {
  const c = document.createElement('canvas'); c.width = c.height = size;
  f(c.getContext('2d')!, size);
  return c.toDataURL();
}

const glyphs: Record<string, (g: CanvasRenderingContext2D, s: number) => void> = {
  sun(g, s) { g.fillStyle = '#ffe08a'; g.beginPath(); g.arc(s / 2, s / 2, s * 0.18, 0, 7); g.fill(); g.strokeStyle = '#ffe08a'; g.lineWidth = s * 0.05; for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; g.beginPath(); g.moveTo(s / 2 + Math.cos(a) * s * 0.26, s / 2 + Math.sin(a) * s * 0.26); g.lineTo(s / 2 + Math.cos(a) * s * 0.38, s / 2 + Math.sin(a) * s * 0.38); g.stroke(); } },
  shield(g, s) { g.fillStyle = '#d8e0f0'; g.beginPath(); g.moveTo(s * 0.25, s * 0.22); g.lineTo(s * 0.75, s * 0.22); g.lineTo(s * 0.72, s * 0.55); g.quadraticCurveTo(s * 0.5, s * 0.85, s * 0.5, s * 0.85); g.quadraticCurveTo(s * 0.5, s * 0.85, s * 0.28, s * 0.55); g.fill(); g.fillStyle = '#3a5a9a'; g.fillRect(s * 0.47, s * 0.26, s * 0.06, s * 0.5); g.fillRect(s * 0.32, s * 0.4, s * 0.36, s * 0.06); },
  boot(g, s) { g.fillStyle = '#f0e0c0'; g.beginPath(); g.moveTo(s * 0.35, s * 0.2); g.lineTo(s * 0.55, s * 0.2); g.lineTo(s * 0.55, s * 0.6); g.lineTo(s * 0.8, s * 0.68); g.lineTo(s * 0.8, s * 0.8); g.lineTo(s * 0.3, s * 0.8); g.closePath(); g.fill(); g.strokeStyle = '#fff'; g.lineWidth = s * 0.03; for (const y of [0.3, 0.4, 0.5]) { g.beginPath(); g.moveTo(s * 0.12, s * y); g.lineTo(s * 0.26, s * y); g.stroke(); } },
  horn(g, s) { g.fillStyle = '#f0d8a0'; g.beginPath(); g.moveTo(s * 0.2, s * 0.62); g.quadraticCurveTo(s * 0.45, s * 0.7, s * 0.78, s * 0.28); g.lineTo(s * 0.84, s * 0.4); g.quadraticCurveTo(s * 0.5, s * 0.82, s * 0.22, s * 0.74); g.fill(); g.strokeStyle = '#fff'; g.lineWidth = s * 0.03; for (const r of [0.12, 0.2]) { g.beginPath(); g.arc(s * 0.82, s * 0.3, s * r, -1.2, 0.6); g.stroke(); } },
  cross(g, s) { g.fillStyle = '#f4f4f4'; g.fillRect(s * 0.42, s * 0.18, s * 0.16, s * 0.64); g.fillRect(s * 0.18, s * 0.42, s * 0.64, s * 0.16); },
  flame(g, s) { const gr = g.createLinearGradient(0, s * 0.2, 0, s * 0.85); gr.addColorStop(0, '#fff0a0'); gr.addColorStop(1, '#ff5a1a'); g.fillStyle = gr; g.beginPath(); g.moveTo(s * 0.5, s * 0.15); g.bezierCurveTo(s * 0.85, s * 0.45, s * 0.75, s * 0.85, s * 0.5, s * 0.85); g.bezierCurveTo(s * 0.25, s * 0.85, s * 0.15, s * 0.5, s * 0.42, s * 0.35); g.quadraticCurveTo(s * 0.45, s * 0.55, s * 0.5, s * 0.15); g.fill(); },
  arrows(g, s) { g.strokeStyle = '#f0f0f0'; g.fillStyle = '#f0f0f0'; g.lineWidth = s * 0.035; for (let i = 0; i < 4; i++) { const x = s * (0.25 + i * 0.16); g.beginPath(); g.moveTo(x, s * 0.15); g.lineTo(x - s * 0.06, s * 0.8); g.stroke(); g.beginPath(); g.moveTo(x - s * 0.08, s * 0.75); g.lineTo(x - s * 0.06, s * 0.88); g.lineTo(x - s * 0.01, s * 0.76); g.fill(); } },
  caltrop(g, s) { g.strokeStyle = '#d8d0c0'; g.lineWidth = s * 0.06; g.lineCap = 'round'; for (let i = 0; i < 3; i++) { const a = (i / 3) * Math.PI * 2 - Math.PI / 2; g.beginPath(); g.moveTo(s / 2, s / 2); g.lineTo(s / 2 + Math.cos(a) * s * 0.3, s / 2 + Math.sin(a) * s * 0.3); g.stroke(); } g.beginPath(); g.arc(s / 2, s / 2, s * 0.06, 0, 7); g.fillStyle = '#d8d0c0'; g.fill(); },
  mask(g, s) { g.fillStyle = '#e8e2d4'; g.beginPath(); g.ellipse(s / 2, s / 2, s * 0.26, s * 0.32, 0, 0, 7); g.fill(); g.fillStyle = '#1a1020'; g.beginPath(); g.ellipse(s * 0.4, s * 0.45, s * 0.06, s * 0.08, 0, 0, 7); g.ellipse(s * 0.6, s * 0.45, s * 0.06, s * 0.08, 0, 0, 7); g.fill(); g.fillRect(s * 0.42, s * 0.66, s * 0.16, s * 0.03); },
  sword(g, s) { g.save(); g.translate(s / 2, s / 2); g.rotate(-0.78); g.fillStyle = '#e0e4ea'; g.fillRect(-s * 0.04, -s * 0.38, s * 0.08, s * 0.5); g.fillStyle = '#e0b030'; g.fillRect(-s * 0.16, s * 0.12, s * 0.32, s * 0.06); g.fillStyle = '#6a4424'; g.fillRect(-s * 0.03, s * 0.18, s * 0.06, s * 0.14); g.restore(); },
  hammer(g, s) { g.save(); g.translate(s / 2, s / 2); g.rotate(-0.6); g.fillStyle = '#7a5432'; g.fillRect(-s * 0.03, -s * 0.2, s * 0.06, s * 0.55); g.fillStyle = '#c8ccd4'; g.fillRect(-s * 0.2, -s * 0.32, s * 0.4, s * 0.16); g.restore(); },
  armor(g, s) { g.fillStyle = '#c8ccd4'; g.beginPath(); g.moveTo(s * 0.3, s * 0.2); g.lineTo(s * 0.42, s * 0.28); g.lineTo(s * 0.58, s * 0.28); g.lineTo(s * 0.7, s * 0.2); g.lineTo(s * 0.82, s * 0.35); g.lineTo(s * 0.7, s * 0.42); g.lineTo(s * 0.68, s * 0.82); g.lineTo(s * 0.32, s * 0.82); g.lineTo(s * 0.3, s * 0.42); g.lineTo(s * 0.18, s * 0.35); g.fill(); g.fillStyle = '#e0b030'; g.fillRect(s * 0.47, s * 0.32, s * 0.06, s * 0.46); },
  helm(g, s) { g.fillStyle = '#c8ccd4'; g.beginPath(); g.arc(s / 2, s * 0.52, s * 0.28, Math.PI, 0); g.lineTo(s * 0.78, s * 0.78); g.lineTo(s * 0.22, s * 0.78); g.fill(); g.fillStyle = '#1a1a1a'; g.fillRect(s * 0.3, s * 0.52, s * 0.4, s * 0.05); g.fillStyle = '#c8ccd4'; g.fillRect(s * 0.47, s * 0.5, s * 0.06, s * 0.24); },
  coin(g, s) { g.fillStyle = '#e8b830'; g.beginPath(); g.arc(s / 2, s / 2, s * 0.3, 0, 7); g.fill(); g.strokeStyle = '#fff0a0'; g.lineWidth = s * 0.03; g.beginPath(); g.arc(s / 2, s / 2, s * 0.22, 0, 7); g.stroke(); },
  boots(g, s) { glyphs.boot(g, s); },
  banner(g, s) { g.fillStyle = '#7a5432'; g.fillRect(s * 0.3, s * 0.15, s * 0.05, s * 0.7); g.fillStyle = '#c83a2e'; g.beginPath(); g.moveTo(s * 0.35, s * 0.18); g.lineTo(s * 0.75, s * 0.18); g.lineTo(s * 0.65, s * 0.36); g.lineTo(s * 0.75, s * 0.54); g.lineTo(s * 0.35, s * 0.54); g.fill(); },
  relic(g, s) { g.fillStyle = '#e0b030'; g.fillRect(s * 0.3, s * 0.4, s * 0.4, s * 0.4); g.beginPath(); g.moveTo(s * 0.26, s * 0.42); g.lineTo(s * 0.5, s * 0.2); g.lineTo(s * 0.74, s * 0.42); g.fill(); g.fillStyle = '#ff5a5a'; g.beginPath(); g.arc(s / 2, s * 0.58, s * 0.07, 0, 7); g.fill(); },
};

const COMMAND_GLYPH: Record<string, string> = { rally: 'horn', brace: 'shield', mend: 'cross', weaken: 'sword', expose: 'shield', smite: 'flame', march: 'boot', bless: 'sun', hobble: 'caltrop', hush: 'mask', terror: 'mask', fury: 'sword' };

export function commandIcon(id: string): string {
  const k = `c-${id}`;
  if (!cache.has(k)) {
    const c = COMMANDS[id];
    cache.set(k, draw(96, (g, s) => {
      const col = `#${c.color.toString(16).padStart(6, '0')}`;
      const gr = g.createRadialGradient(s / 2, s * 0.4, 4, s / 2, s / 2, s * 0.7);
      gr.addColorStop(0, col); gr.addColorStop(1, c.kind === 'buff' ? '#0c1a0c' : '#1a0606');
      g.fillStyle = gr; g.fillRect(0, 0, s, s);
      glyphs[COMMAND_GLYPH[id] ?? 'sun'](g, s);
      if (c.kind === 'debuff') { g.strokeStyle = 'rgba(255,60,40,0.85)'; g.lineWidth = s * 0.06; g.beginPath(); g.moveTo(s * 0.15, s * 0.85); g.lineTo(s * 0.85, s * 0.15); g.stroke(); }
      else { g.fillStyle = 'rgba(120,255,120,0.9)'; g.beginPath(); g.moveTo(s * 0.82, s * 0.08); g.lineTo(s * 0.94, s * 0.24); g.lineTo(s * 0.7, s * 0.24); g.fill(); }
    }));
  }
  return cache.get(k)!;
}

const TACTIC_GLYPH: Record<string, string> = { bless: 'sun', shieldwall: 'shield', haste: 'boot', warcry: 'horn', mend: 'cross', holyfire: 'flame', volley: 'arrows', slow: 'caltrop', curse: 'mask' };

export function tacticIcon(id: string): string {
  const k = `t-${id}`;
  if (!cache.has(k)) {
    const t = TACTICS[id];
    cache.set(k, draw(96, (g, s) => {
      const c = `#${t.color.toString(16).padStart(6, '0')}`;
      const gr = g.createRadialGradient(s / 2, s * 0.4, 4, s / 2, s / 2, s * 0.7);
      gr.addColorStop(0, c); gr.addColorStop(1, '#1a1208');
      g.fillStyle = gr; g.fillRect(0, 0, s, s);
      glyphs[TACTIC_GLYPH[id] ?? 'sun'](g, s);
    }));
  }
  return cache.get(k)!;
}

export function itemIcon(id: string): string {
  const k = `i-${id}`;
  if (!cache.has(k)) {
    const it = ITEMS[id];
    cache.set(k, draw(80, (g, s) => {
      const gr = g.createRadialGradient(s / 2, s / 2, 2, s / 2, s / 2, s * 0.7);
      gr.addColorStop(0, '#3a2c1c'); gr.addColorStop(1, '#120c06');
      g.fillStyle = gr; g.fillRect(0, 0, s, s);
      (glyphs[it.icon] ?? glyphs.coin)(g, s);
      g.strokeStyle = RARITY_COLOR[it.rarity]; g.lineWidth = 4; g.strokeRect(2, 2, s - 4, s - 4);
    }));
  }
  return cache.get(k)!;
}

// Unit portraits are rendered once from the 3D figure.
let r: THREE.WebGLRenderer | null = null;
export function unitPortrait(id: string): string {
  const k = `u-${id}`;
  if (cache.has(k)) return cache.get(k)!;
  const W = 96, H = 96;
  if (!r) { r = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true }); r.setSize(W, H, false); r.setPixelRatio(1); r.outputColorSpace = THREE.SRGBColorSpace; }
  const scene = new THREE.Scene();
  scene.add(new THREE.HemisphereLight(0xffffff, 0x665533, 1.8));
  const d = new THREE.DirectionalLight(0xffffff, 2.2); d.position.set(2, 3, 4); scene.add(d);
  const fig = makeUnit(UNITS[id].look);
  fig.animate(0.3, false);
  fig.root.rotation.y = -0.55;
  scene.add(fig.root);
  const bb = new THREE.Box3().setFromObject(fig.root);
  const size = bb.getSize(new THREE.Vector3()), mid = bb.getCenter(new THREE.Vector3());
  // frame the upper body for people, the whole thing for beasts and engines
  const tall = size.y > size.z * 1.1 && !UNITS[id].look.mounted;
  const focus = tall ? new THREE.Vector3(mid.x, bb.max.y - size.y * 0.32, mid.z) : mid;
  const span = tall ? size.y * 0.62 : Math.max(size.x, size.y, size.z) * 0.95;
  const cam = new THREE.PerspectiveCamera(30, 1, 0.1, 50);
  const dist = (span / 2) / Math.tan((15 * Math.PI) / 180) * 1.1;
  cam.position.set(focus.x + dist * 0.2, focus.y + dist * 0.1, focus.z + dist);
  cam.lookAt(focus);
  r.setClearColor(0x000000, 0);
  r.render(scene, cam);
  const url = r.domElement.toDataURL();
  cache.set(k, url);
  return url;
}

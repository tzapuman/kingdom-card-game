// Painted textures, generated on canvases at start-up. The look is "hand-painted fantasy":
// soft colour variation, worn edges and chunky shapes, filtered smoothly (no pixel grid).
import * as THREE from 'three';

let seed = 1234;
const rnd = () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);

type RGB = [number, number, number];
export const hexRGB = (c: number): RGB => [(c >> 16) & 255, (c >> 8) & 255, c & 255];
export const css = ([r, g, b]: RGB, k = 1, a = 1) =>
  `rgba(${Math.max(0, Math.min(255, r * k)) | 0},${Math.max(0, Math.min(255, g * k)) | 0},${Math.max(0, Math.min(255, b * k)) | 0},${a})`;

function canvas(w: number, h = w) { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')!] as const; }

/** Soft blotches of lighter and darker paint over a base colour. */
function blotches(g: CanvasRenderingContext2D, w: number, h: number, base: RGB, n: number, amt: number, size: number) {
  for (let i = 0; i < n; i++) {
    const x = rnd() * w, y = rnd() * h, r = size * (0.4 + rnd());
    const k = 1 + (rnd() - 0.5) * amt;
    const gr = g.createRadialGradient(x, y, 0, x, y, r);
    gr.addColorStop(0, css(base, k, 0.5));
    gr.addColorStop(1, css(base, k, 0));
    g.fillStyle = gr;
    // draw wrapped so the texture tiles seamlessly
    for (const ox of [-w, 0, w]) for (const oy of [-h, 0, h]) { g.save(); g.translate(ox, oy); g.fillRect(x - r, y - r, r * 2, r * 2); g.restore(); }
  }
}

export function smoothTex(cv: HTMLCanvasElement, repeat = 1): THREE.CanvasTexture {
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repeat, repeat);
  t.anisotropy = 4;
  return t;
}

const cache = new Map<string, THREE.Texture>();
const memo = (k: string, f: () => THREE.Texture) => { let t = cache.get(k); if (!t) { t = f(); cache.set(k, t); } return t; };

/** Painted cloth / leather / skin: a base colour with soft variation and a light top. */
export function paintTex(color: number, amt = 0.25): THREE.Texture {
  return memo(`paint-${color}-${amt}`, () => {
    const [c, g] = canvas(64);
    const b = hexRGB(color);
    g.fillStyle = css(b); g.fillRect(0, 0, 64, 64);
    blotches(g, 64, 64, b, 26, amt, 14);
    // fine brush strokes
    for (let i = 0; i < 60; i++) { g.strokeStyle = css(b, 1 + (rnd() - 0.5) * amt * 0.8, 0.35); g.lineWidth = 1; g.beginPath(); const x = rnd() * 64, y = rnd() * 64; g.moveTo(x, y); g.lineTo(x + (rnd() - 0.5) * 10, y + rnd() * 6); g.stroke(); }
    return smoothTex(c);
  });
}

/** Brushed metal with soft streaks. */
export function metalTex(color: number): THREE.Texture {
  return memo(`metal-${color}`, () => {
    const [c, g] = canvas(64);
    const b = hexRGB(color);
    const gr = g.createLinearGradient(0, 0, 0, 64);
    gr.addColorStop(0, css(b, 1.25)); gr.addColorStop(0.5, css(b, 1)); gr.addColorStop(1, css(b, 0.7));
    g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
    for (let i = 0; i < 40; i++) { g.fillStyle = css(b, 0.8 + rnd() * 0.5, 0.25); g.fillRect(0, rnd() * 64, 64, 1 + rnd() * 2); }
    return smoothTex(c);
  });
}

/** Large rounded stone blocks for castle walls. */
export function stoneWallTex(tone = 0x9a958c): THREE.Texture {
  return memo(`wall-${tone}`, () => {
    const S = 256, [c, g] = canvas(S);
    const b = hexRGB(tone);
    g.fillStyle = css(b, 0.55); g.fillRect(0, 0, S, S);
    const rows = 6, rh = S / rows;
    for (let r = 0; r < rows; r++) {
      let x = r % 2 ? -rh * 0.7 : 0;
      while (x < S) {
        const w = rh * (1.2 + rnd() * 0.9);
        const k = 0.85 + rnd() * 0.3;
        const x0 = x + 3, y0 = r * rh + 3, ww = w - 6, hh = rh - 6;
        const gr = g.createLinearGradient(0, y0, 0, y0 + hh);
        gr.addColorStop(0, css(b, k * 1.15)); gr.addColorStop(1, css(b, k * 0.8));
        g.fillStyle = gr;
        g.beginPath(); g.roundRect(x0, y0, ww, hh, 9); g.fill();
        g.strokeStyle = css(b, k * 1.3, 0.5); g.lineWidth = 2;
        g.beginPath(); g.moveTo(x0 + 6, y0 + 3); g.lineTo(x0 + ww - 6, y0 + 3); g.stroke();
        for (let i = 0; i < 4; i++) { g.fillStyle = css(b, 0.7 + rnd() * 0.5, 0.3); g.beginPath(); g.arc(x0 + rnd() * ww, y0 + rnd() * hh, 2 + rnd() * 5, 0, 7); g.fill(); }
        x += w;
      }
    }
    // moss creeping up from the bottom
    for (let i = 0; i < 30; i++) { g.fillStyle = `rgba(80,110,50,${0.15 + rnd() * 0.2})`; g.beginPath(); g.arc(rnd() * S, S - rnd() * 40, 4 + rnd() * 10, 0, 7); g.fill(); }
    return smoothTex(c);
  });
}

/** Scalloped roof tiles. */
export function roofTex(color: number): THREE.Texture {
  return memo(`roof-${color}`, () => {
    const S = 128, [c, g] = canvas(S);
    const b = hexRGB(color);
    g.fillStyle = css(b, 0.6); g.fillRect(0, 0, S, S);
    const rh = 16, tw = 16;
    for (let y = -rh; y < S + rh; y += rh) for (let x = (y / rh) % 2 ? -tw / 2 : 0; x < S + tw; x += tw) {
      const k = 0.85 + rnd() * 0.3;
      const gr = g.createLinearGradient(0, y, 0, y + rh * 1.2);
      gr.addColorStop(0, css(b, k * 0.8)); gr.addColorStop(1, css(b, k * 1.2));
      g.fillStyle = gr;
      g.beginPath(); g.moveTo(x, y); g.lineTo(x, y + rh * 0.7); g.quadraticCurveTo(x + tw / 2, y + rh * 1.35, x + tw, y + rh * 0.7); g.lineTo(x + tw, y); g.fill();
    }
    return smoothTex(c);
  });
}

/** Wooden planks. */
export function woodTex(color = 0x8a6038): THREE.Texture {
  return memo(`wood-${color}`, () => {
    const S = 128, [c, g] = canvas(S);
    const b = hexRGB(color);
    for (let y = 0; y < S; y += 21) {
      const k = 0.85 + rnd() * 0.3;
      g.fillStyle = css(b, k); g.fillRect(0, y, S, 21);
      for (let i = 0; i < 12; i++) { g.strokeStyle = css(b, k * (0.75 + rnd() * 0.4), 0.6); g.beginPath(); const yy = y + 2 + rnd() * 17; g.moveTo(0, yy); g.bezierCurveTo(40, yy + rnd() * 4 - 2, 80, yy + rnd() * 4 - 2, S, yy); g.stroke(); }
      g.fillStyle = css(b, 0.45); g.fillRect(0, y + 19, S, 2);
    }
    return smoothTex(c);
  });
}

/** Bark for trunks. */
export function barkTex(): THREE.Texture {
  return memo('bark', () => {
    const [c, g] = canvas(64);
    const b = hexRGB(0x6a4a30);
    g.fillStyle = css(b); g.fillRect(0, 0, 64, 64);
    for (let i = 0; i < 26; i++) { g.strokeStyle = css(b, 0.6 + rnd() * 0.7, 0.8); g.lineWidth = 1 + rnd() * 2; g.beginPath(); const x = rnd() * 64; g.moveTo(x, 0); g.bezierCurveTo(x + 4, 20, x - 4, 44, x + 2, 64); g.stroke(); }
    return smoothTex(c);
  });
}

/** Ground detail: a soft grey noise multiplied over the terrain's painted vertex colours. */
export function groundDetailTex(): THREE.Texture {
  return memo('ground', () => {
    const S = 256, [c, g] = canvas(S);
    g.fillStyle = '#c8c8c8'; g.fillRect(0, 0, S, S);
    blotches(g, S, S, [200, 200, 200], 140, 0.35, 22);
    // grass-like flecks
    for (let i = 0; i < 2400; i++) { g.strokeStyle = `rgba(${rnd() < 0.5 ? '255,255,255' : '60,60,60'},${0.08 + rnd() * 0.12})`; g.beginPath(); const x = rnd() * S, y = rnd() * S; g.moveTo(x, y); g.lineTo(x + (rnd() - 0.5) * 3, y - 2 - rnd() * 4); g.stroke(); }
    return smoothTex(c, 40);
  });
}

export function waterTex(): THREE.Texture {
  return memo('water', () => {
    const S = 256, [c, g] = canvas(S);
    const b: RGB = [46, 110, 170];
    g.fillStyle = css(b); g.fillRect(0, 0, S, S);
    blotches(g, S, S, b, 60, 0.35, 30);
    for (let i = 0; i < 90; i++) { g.strokeStyle = `rgba(220,240,255,${0.1 + rnd() * 0.25})`; g.lineWidth = 1.5; g.beginPath(); const x = rnd() * S, y = rnd() * S; g.moveTo(x, y); g.quadraticCurveTo(x + 8, y - 3, x + 16, y); g.stroke(); }
    return smoothTex(c, 30);
  });
}

/** A painted face for the front of a head. */
export function faceTex(skin: number, beard: number | null, eyes = 0x3a5a9a): THREE.Texture {
  return memo(`face-${skin}-${beard}-${eyes}`, () => {
    const S = 64, [c, g] = canvas(S);
    const s = hexRGB(skin);
    const gr = g.createLinearGradient(0, 0, 0, S);
    gr.addColorStop(0, css(s, 1.08)); gr.addColorStop(1, css(s, 0.88));
    g.fillStyle = gr; g.fillRect(0, 0, S, S);
    // cheeks
    g.fillStyle = 'rgba(220,90,80,0.18)'; g.beginPath(); g.arc(14, 40, 7, 0, 7); g.arc(50, 40, 7, 0, 7); g.fill();
    // brows
    g.fillStyle = css(beard !== null ? hexRGB(beard) : s, beard !== null ? 1 : 0.55);
    g.fillRect(10, 20, 16, 4); g.fillRect(38, 20, 16, 4);
    // eyes
    g.fillStyle = '#f4f0e8'; g.beginPath(); g.ellipse(18, 30, 6, 4, 0, 0, 7); g.ellipse(46, 30, 6, 4, 0, 0, 7); g.fill();
    g.fillStyle = css(hexRGB(eyes)); g.beginPath(); g.arc(19, 30, 3, 0, 7); g.arc(45, 30, 3, 0, 7); g.fill();
    g.fillStyle = '#111'; g.beginPath(); g.arc(19, 30, 1.4, 0, 7); g.arc(45, 30, 1.4, 0, 7); g.fill();
    // nose
    g.fillStyle = css(s, 0.8); g.beginPath(); g.moveTo(32, 30); g.lineTo(27, 44); g.lineTo(36, 44); g.fill();
    if (beard !== null) {
      const bb = hexRGB(beard);
      g.fillStyle = css(bb);
      g.beginPath(); g.moveTo(4, 38); g.quadraticCurveTo(8, 66, 32, 66); g.quadraticCurveTo(56, 66, 60, 38); g.lineTo(52, 46); g.quadraticCurveTo(32, 40, 12, 46); g.fill();
      g.fillStyle = css(s, 0.55); g.fillRect(25, 50, 14, 3);
    } else { g.fillStyle = css(s, 0.6); g.fillRect(24, 51, 16, 3); }
    return smoothTex(c);
  });
}

/** A bone-white mask for Choir cultists. */
export function maskTex(): THREE.Texture {
  return memo('mask', () => {
    const S = 64, [c, g] = canvas(S);
    g.fillStyle = '#e8e2d4'; g.fillRect(0, 0, S, S);
    g.fillStyle = '#111'; g.beginPath(); g.ellipse(18, 28, 7, 9, 0, 0, 7); g.ellipse(46, 28, 7, 9, 0, 0, 7); g.fill();
    g.fillStyle = '#6a5a8a'; g.fillRect(28, 8, 8, 52);
    g.strokeStyle = '#b8b0a0'; g.lineWidth = 2; for (let y = 46; y < 60; y += 4) { g.beginPath(); g.moveTo(14, y); g.lineTo(50, y); g.stroke(); }
    return smoothTex(c);
  });
}

import * as THREE from 'three';

/** A camera-facing text label drawn on a canvas. */
export function makeLabel(text: string, opts: { color?: string; bg?: string; size?: number; height?: number } = {}): THREE.Sprite {
  const size = opts.size ?? 28;
  const cv = document.createElement('canvas');
  const g = cv.getContext('2d')!;
  const font = `600 ${size}px "Pixelify Sans", system-ui, sans-serif`;
  g.font = font;
  const w = Math.ceil(g.measureText(text).width) + size;
  cv.width = w; cv.height = Math.ceil(size * 1.6);
  g.font = font;
  g.fillStyle = opts.bg ?? 'rgba(20,14,8,0.72)';
  g.fillRect(0, 0, cv.width, cv.height);
  g.fillStyle = opts.color ?? '#fff3d0';
  g.textBaseline = 'middle';
  g.textAlign = 'center';
  g.fillText(text, cv.width / 2, cv.height / 2 + 1);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.minFilter = THREE.LinearFilter;
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest: false, transparent: true }));
  const h = opts.height ?? 0.45;
  sp.scale.set((h * cv.width) / cv.height, h, 1);
  sp.renderOrder = 10;
  return sp;
}

/** Replace a label's text in place. */
export function setLabel(sp: THREE.Sprite, text: string, opts: Parameters<typeof makeLabel>[1] = {}) {
  const fresh = makeLabel(text, { ...opts, height: sp.scale.y });
  (sp.material.map as THREE.Texture).dispose();
  sp.material.map = fresh.material.map;
  sp.scale.copy(fresh.scale);
  sp.material.needsUpdate = true;
}

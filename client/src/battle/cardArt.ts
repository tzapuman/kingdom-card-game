// Card portraits: soldiers are rendered once from their 3D figure; specials get pixel icons.
import * as THREE from 'three';
import { card, type CardDef } from '../../../shared/cards';
import { makeUnit } from '../figures';

const cache = new Map<string, string>();
let r: THREE.WebGLRenderer | null = null;

const W = 120, H = 140;

function renderer(): THREE.WebGLRenderer {
  if (!r) {
    r = new THREE.WebGLRenderer({ antialias: false, alpha: true, preserveDrawingBuffer: true });
    r.setSize(W, H, false);
    r.setPixelRatio(1);
    r.outputColorSpace = THREE.SRGBColorSpace;
  }
  return r;
}

function unitArt(def: Extract<CardDef, { kind: 'unit' }>): string {
  const scene = new THREE.Scene();
  scene.add(new THREE.HemisphereLight(0xffffff, 0x66553a, 1.6));
  const d = new THREE.DirectionalLight(0xffffff, 2);
  d.position.set(2, 3, 4);
  scene.add(d);
  const fig = makeUnit(def.look);
  fig.animate(0.3, false);
  fig.root.rotation.y = -0.5;
  scene.add(fig.root);
  const bb = new THREE.Box3().setFromObject(fig.root);
  const size = bb.getSize(new THREE.Vector3()), mid = bb.getCenter(new THREE.Vector3());
  const cam = new THREE.PerspectiveCamera(30, W / H, 0.1, 50);
  const dist = (Math.max(size.y, size.x * (H / W)) / 2) / Math.tan((15 * Math.PI) / 180) * 1.08;
  cam.position.set(mid.x + dist * 0.15, mid.y + dist * 0.12, mid.z + dist);
  cam.lookAt(mid);
  const rr = renderer();
  rr.setClearColor(0x000000, 0);
  rr.render(scene, cam);
  return rr.domElement.toDataURL();
}

// Each special gets a 16x16 pixel icon: a character per pixel, '.' is empty.
const ICONS: Record<string, { pal: Record<string, string>; px: string[] }> = {
  mud: { pal: { a: '#5a3a1e', b: '#7a5232', c: '#9a7250', d: '#3a2410' }, px: [
    '................', '................', '................', '................', '................', '.......cc.......', '.....cbbbc......', '...cbbaabbbc....', '..bbaaddaabbc...', '.bbaadddddabbc..', 'cbaaddaadddabbc.', 'baadddaaaddaab..', 'aadddaadddddaab.', 'addddddaadddda..', 'dddddddddddddd..', '................'] },
  fog: { pal: { a: '#e8eef4', b: '#c4ccd6', c: '#9aa4b0' }, px: [
    '................', '................', '....aaaa........', '..aaaaaaaa......', '.aaaaaaaaaaa....', '................', '......bbbbbbb...', '....bbbbbbbbbbb.', '................', '.ccccccc........', 'ccccccccccc.....', '................', '.....aaaaaaaa...', '...aaaaaaaaaaaa.', '................', '................'] },
  storm: { pal: { a: '#5a6472', b: '#7a8494', c: '#e8f0ff', d: '#ffd84a' }, px: [
    '................', '.....bbbb.......', '...bbbaaabbb....', '..baaaaaaaaab...', '.baaaaaaaaaaab..', '.aaaaaaaaaaaaa..', '..aaaaaaaaaaa...', '....c..dd..c....', '..c....d...c....', '....c.dd.c...c..', '..c..dd....c....', '.....d..c....c..', '...c.d......c...', '.....c..c.......', '................', '................'] },
  clear: { pal: { a: '#ffd84a', b: '#ffb020', c: '#fff4a0' }, px: [
    '.......a........', '.......a........', '..a....a....a...', '...a.......a....', '.....bbbbb......', '....bbcccbb.....', '....bcccccb.....', 'aaa.bcccccb.aaa.', '....bcccccb.....', '....bbcccbb.....', '.....bbbbb......', '...a.......a....', '..a....a....a...', '.......a........', '.......a........', '................'] },
  decree: { pal: { a: '#f0e0b0', b: '#c9a870', c: '#8a1e1e', d: '#3a2a1a' }, px: [
    '................', '..bbbbbbbbbbbb..', '.baaaaaaaaaaaab.', '..baaaaaaaaaab..', '..badddddddab...', '..baaaaaaaaab...', '..badddddddab...', '..baaaaaaaaab...', '..baddddddab....', '..baaaaaaaab....', '..baaaaaccab....', '..baaaacccab....', '.baaaaaccaaab...', '.bbbbbbbbbbbb...', '................', '................'] },
  plague: { pal: { a: '#e8e2d0', b: '#b8b2a0', c: '#1a1a1a', d: '#6a9a3a' }, px: [
    '................', '.....aaaaaa.....', '....aaaaaaaa....', '...aaaaaaaaaa...', '...accaaaacca...', '...accaaaacca...', '...aaaaccaaaa...', '....aaaaaaaa....', '.....abababa....', '.....aaaaaa.....', '..d.........d...', '.d.d..d..d.d.d..', 'd...dd.dd.d...d.', '................', '................', '................'] },
};

function specialArt(id: string): string {
  const ic = ICONS[id];
  const cv = document.createElement('canvas');
  cv.width = 16; cv.height = 16;
  const g = cv.getContext('2d')!;
  ic?.px.forEach((row, y) => [...row].forEach((ch, x) => { if (ch !== '.') { g.fillStyle = ic.pal[ch]; g.fillRect(x, y, 1, 1); } }));
  return cv.toDataURL();
}

export function cardArt(id: string): string {
  let url = cache.get(id);
  if (!url) {
    const d = card(id);
    url = d.kind === 'unit' ? unitArt(d) : specialArt(d.ability);
    cache.set(id, url);
  }
  return url;
}

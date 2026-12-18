// Entry point: title screen → overworld ↔ card battles.
import * as THREE from 'three';
import './style.css';
import { WorldScene } from './world/worldScene';
import { BattleScene } from './battle/battleScene';
import { Net } from './net';
import { KINGDOMS, type KingdomDef } from '../../shared/world';
import { STARTER_DECK } from '../../shared/cards';
import type { ServerMsg } from '../../shared/protocol';

const $ = <T extends HTMLElement = HTMLElement>(s: string) => document.querySelector<T>(s)!;
const store = {
  get(k: string) { try { return localStorage.getItem(k); } catch { return null; } },
  set(k: string, v: string) { try { localStorage.setItem(k, v); } catch { /* private mode */ } },
};

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
$('#game').appendChild(renderer.domElement);

let world: WorldScene | null = null;
let battle: BattleScene | null = null;
let me = { name: '', color: 0xb03a2e };
let owners: Record<string, string> = JSON.parse(store.get('kcg-owners') ?? '{}');

// ---------- title screen ----------

const COLORS = [0xb03a2e, 0x2f4fa0, 0x3f7a3a, 0x8a4fb0, 0xd4a017, 0x2b2b30, 0xd86a1e, 0x2a8a8a];
let pickedColor = Number(store.get('kcg-color') ?? COLORS[0]);
$('#swatches').innerHTML = COLORS.map((c) => `<button type="button" class="sw" data-c="${c}" style="background:#${c.toString(16).padStart(6, '0')}" aria-label="Banner colour"></button>`).join('');
const markSwatch = () => document.querySelectorAll<HTMLElement>('.sw').forEach((b) => b.classList.toggle('on', Number(b.dataset.c) === pickedColor));
document.querySelectorAll<HTMLButtonElement>('.sw').forEach((b) => (b.onclick = () => { pickedColor = Number(b.dataset.c); markSwatch(); }));
markSwatch();
$<HTMLInputElement>('#name').value = store.get('kcg-name') ?? '';

$('#title form').addEventListener('submit', (e) => {
  e.preventDefault();
  const name = $<HTMLInputElement>('#name').value.trim() || 'King Nameless';
  me = { name, color: pickedColor };
  store.set('kcg-name', name);
  store.set('kcg-color', String(pickedColor));
  $('#title').hidden = true;
  $('#hud').hidden = false;
  startWorld();
});

// ---------- networking ----------

const net = new Net(onServer, (online) => {
  $('#status').textContent = online ? 'Online' : 'Offline · conquests saved in this browser';
  $('#status').classList.toggle('on', online);
});

function onServer(m: ServerMsg) {
  switch (m.t) {
    case 'welcome': case 'owners':
      owners = m.owners;
      world?.setOwners(owners);
      renderRealm();
      break;
    case 'players':
      world?.syncPlayers(m.players, net.id);
      $('#online').textContent = `${m.players.length} king${m.players.length === 1 ? '' : 's'} in the realm`;
      break;
    case 'leave': world?.removePlayer(m.id); break;
    case 'chat': chat(m.from, m.text); break;
  }
}

// ---------- world ----------

function startWorld() {
  world = new WorldScene({
    onNear: (k, mine, owner) => {
      const p = $('#prompt');
      if (!k) { p.hidden = !mine; p.innerHTML = mine ? '<b>Your castle</b><span>Rest here, then ride out to conquer.</span>' : ''; return; }
      p.hidden = false;
      p.innerHTML = mine
        ? `<b>${k.name}</b><span>This kingdom flies your banner.</span>`
        : `<b>${k.name}</b><span>${k.ruler}${owner ? ` (held by ${escapeHtml(owner)})` : ''}</span><span class="motto">${k.motto}</span>
           <span class="diff">Strength ${'◆'.repeat(Math.round(k.skill * 5))}${'◇'.repeat(5 - Math.round(k.skill * 5))}</span>
           <button id="challenge">Challenge (E)</button>`;
      $('#challenge')?.addEventListener('click', () => startBattle(k));
    },
    onChallenge: (k) => startBattle(k),
    onMove: (p) => net.send({ t: 'move', ...p }),
  }, me.name, me.color);
  world.setOwners(owners);
  renderRealm();
  net.connect(me.name, me.color);
  chat('Herald', 'Welcome, your majesty. Follow the roads to the rival castles and challenge their rulers.');
}

function renderRealm() {
  const mine = KINGDOMS.filter((k) => owners[k.id] === me.name).length;
  $('#realm').innerHTML = `<h2>The realm <small>${mine}/${KINGDOMS.length} conquered</small></h2><ul>${KINGDOMS.map((k) => {
    const o = owners[k.id];
    const hex = '#' + (o === me.name ? me.color : o ? 0xd4a017 : k.color).toString(16).padStart(6, '0');
    return `<li><i style="background:${hex}"></i><span>${k.name}</span><em>${o ? (o === me.name ? 'Yours' : escapeHtml(o)) : k.ruler.split(' ').slice(0, 2).join(' ')}</em></li>`;
  }).join('')}</ul>`;
}

// ---------- battle ----------

function startBattle(k: KingdomDef) {
  if (battle || !world) return;
  world.active = false;
  world.keys.clear();
  $('#hud').hidden = true;
  battle = new BattleScene(k, { ...me, deck: STARTER_DECK }, {
    onEnd: (won) => {
      battle?.dispose();
      battle = null;
      $('#hud').hidden = false;
      if (world) world.active = true;
      if (won) {
        owners = { ...owners, [k.id]: me.name };
        store.set('kcg-owners', JSON.stringify(owners));
        world?.setOwners(owners);
        net.send({ t: 'conquer', kingdom: k.id });
        renderRealm();
        chat('Herald', `${k.name} is yours!`);
      }
    },
  });
}

// ---------- chat ----------

function escapeHtml(s: string) { return s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`); }
function chat(from: string, text: string) {
  const log = $('#chatlog');
  const li = document.createElement('li');
  li.innerHTML = `<b>${escapeHtml(from)}</b> ${escapeHtml(text)}`;
  log.appendChild(li);
  while (log.children.length > 30) log.firstChild!.remove();
  log.scrollTop = log.scrollHeight;
}
$('#chat').addEventListener('submit', (e) => {
  e.preventDefault();
  const inp = $<HTMLInputElement>('#chatin');
  const text = inp.value.trim();
  if (text) { if (net.online) net.send({ t: 'chat', text }); else chat(me.name, text); }
  inp.value = '';
  inp.blur();
});

// ---------- input ----------

const typing = () => document.activeElement instanceof HTMLInputElement;
addEventListener('keydown', (e) => {
  if (typing()) return;
  if (e.key === 'Enter' && world && !battle) { e.preventDefault(); $<HTMLInputElement>('#chatin').focus(); return; }
  if (e.key === ' ') e.preventDefault();
  if (!battle) world?.onKey(e, true);
});
addEventListener('keyup', (e) => world?.onKey(e, false));
addEventListener('blur', () => world?.keys.clear());

const cv = renderer.domElement;
let drag: { x: number; y: number; moved: number } | null = null;
cv.addEventListener('pointerdown', (e) => { drag = { x: e.clientX, y: e.clientY, moved: 0 }; cv.setPointerCapture(e.pointerId); });
cv.addEventListener('pointermove', (e) => {
  if (!drag) return;
  const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
  drag.moved += Math.abs(dx) + Math.abs(dy);
  drag.x = e.clientX; drag.y = e.clientY;
  if (!battle) world?.onDrag(dx, dy);
});
cv.addEventListener('pointerup', (e) => {
  if (drag && drag.moved < 6 && battle) {
    const r = cv.getBoundingClientRect();
    battle.click(new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1));
  }
  drag = null;
});
cv.addEventListener('wheel', (e) => { e.preventDefault(); if (!battle) world?.onWheel(e.deltaY); }, { passive: false });
cv.addEventListener('contextmenu', (e) => e.preventDefault());

// Dev-only console hooks, e.g. __kcg.battle('ashford') or __kcg.world.pos.set(40, 8, 70)
if (import.meta.env.DEV) {
  (window as unknown as Record<string, unknown>).__kcg = {
    get world() { return world; },
    get battleScene() { return battle; },
    battle: (id: string) => { const k = KINGDOMS.find((k) => k.id === id); if (k) startBattle(k); },
  };
}

// ---------- loop ----------

const clock = new THREE.Clock();
const mini = $<HTMLCanvasElement>('#minimap');
function frame() {
  const dt = Math.min(clock.getDelta(), 0.05);
  const w = innerWidth, h = innerHeight;
  if (cv.width !== Math.floor(w * renderer.getPixelRatio()) || cv.height !== Math.floor(h * renderer.getPixelRatio())) renderer.setSize(w, h);
  if (battle) {
    battle.camera.aspect = w / h; battle.camera.updateProjectionMatrix();
    battle.update(dt, w / h);
    renderer.render(battle.scene, battle.camera);
  } else if (world) {
    world.camera.aspect = w / h; world.camera.updateProjectionMatrix();
    world.update(dt);
    renderer.render(world.scene, world.camera);
    world.drawMinimap(mini);
  }
  requestAnimationFrame(frame);
}
frame();

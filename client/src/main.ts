// Entry point: title screen, overworld, Heroes-style battles, and the HUD around them.
import * as THREE from 'three';
import './style.css';
import { WorldScene, levelColor, type Target } from './world/worldScene';
import { HexScene, type BattleResult } from './battle/hexScene';
import { Net } from './net';
import { KINGDOMS, HOME, REGION_XP, kingdomLevel, bandLevel, biomeDef, biomeAt, type KingdomDef, type BandDef } from '../../shared/world';
import { RARITY_COLOR, UNITS, RANDOM_BOONS, powerLevel, rollItem, xpForLevel, commandsForLevel, boonDef, type Stack } from '../../shared/units';
import type { ServerMsg } from '../../shared/protocol';
import { load, save, level, hero, gainXp, gainGold, type Progress } from './state';
import { dialog, closeDialog, dialogOpen, toast, armyHtml, openBackpack, openArmy, openChronicle, openIntro, esc } from './ui/panels';
import { itemIcon, unitPortrait as unitPortraitUrl } from './battle/icons';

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
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
$('#game').appendChild(renderer.domElement);

let world: WorldScene | null = null;
let battle: HexScene | null = null;
let prog: Progress;
let owners: Record<string, string> = JSON.parse(store.get('kcg-owners') ?? '{}');

// ---------- title ----------

const COLORS = [0xb03a2e, 0x2f4fa0, 0x3f7a3a, 0x8a4fb0, 0xd4a017, 0x2b2b30, 0xd86a1e, 0x2a8a8a];
let pickedColor = Number(store.get('kcg-color') ?? COLORS[0]);
$('#swatches').innerHTML = COLORS.map((c) => `<button type="button" class="sw" data-c="${c}" style="background:#${c.toString(16).padStart(6, '0')}" aria-label="Banner colour"></button>`).join('');
const markSwatch = () => document.querySelectorAll<HTMLElement>('.sw').forEach((b) => b.classList.toggle('on', Number(b.dataset.c) === pickedColor));
document.querySelectorAll<HTMLButtonElement>('.sw').forEach((b) => (b.onclick = () => { pickedColor = Number(b.dataset.c); markSwatch(); }));
markSwatch();
$<HTMLInputElement>('#name').value = store.get('kcg-name') ?? '';

$('#title form').addEventListener('submit', (e) => {
  e.preventDefault();
  const name = $<HTMLInputElement>('#name').value.trim() || 'King Aurelian';
  store.set('kcg-name', name);
  store.set('kcg-color', String(pickedColor));
  prog = load(name, pickedColor);
  const fresh = prog.xp === 0 && prog.regions.length === 0;
  $('#title').hidden = true;
  $('#hud').hidden = false;
  startWorld();
  if (fresh) openIntro(() => toast('Your crusade begins. Follow the roads to the rival castles.'));
});

// ---------- networking ----------

const net = new Net(onServer, (online) => {
  $('#status').textContent = online ? 'Online' : 'Offline \u00b7 progress saved in this browser';
  $('#status').classList.toggle('on', online);
});

function onServer(m: ServerMsg) {
  switch (m.t) {
    case 'welcome': case 'owners':
      owners = { ...owners, ...m.owners };
      world?.setOwners(owners);
      renderHud();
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
    onNear: (t) => showPrompt(t),
    onTreasure: (t) => {
      prog.looted.push(t.id);
      world!.removeTreasure(t.id);
      const g = gainGold(prog, t.gold);
      if (t.kind === 'chest') {
        const it = rollItem(Math.random, t.rarity);
        prog.backpack.push(it.id);
        toast(`You open an old chest: <b style="color:${RARITY_COLOR[it.rarity]}">${esc(it.name)}</b> and ${g} gold!`, 'item');
        xp(60, 'treasure');
      } else toast(`+${g} gold`, 'gold');
      save(prog); renderHud();
    },
    onLandmark: (l) => {
      prog.landmarks.push(l.id);
      world!.discoverLandmark(l.id);
      dialog(`<h2>${esc(l.name)}</h2><section class="lore"><p>${esc(l.text)}</p></section><p class="sub">Discovered. Recorded in your chronicle.</p>`, 'lorebook');
      xp(l.xp, 'discovery');
      save(prog);
    },
    onRegion: (r) => { prog.regions.push(r); xp(REGION_XP, 'exploration'); save(prog); },
    onBiome: (id) => {
      const b = biomeDef(id), z = $('#zone');
      z.innerHTML = `<h2>${esc(b.name)}</h2><p>${esc(b.blurb)}</p>`;
      z.classList.remove('show'); void z.offsetWidth; z.classList.add('show');
    },
    onEncounter: (t) => encounter(t),
    onMove: (p) => { net.send({ t: 'move', ...p }); prog.pos = { x: p.x, z: p.z }; },
  }, prog);
  world.setOwners(owners);
  renderHud();
  net.connect(prog.name, prog.color, level(prog));
  chat('Herald', 'Welcome, your majesty. The Order of the Dawn rides with you.');
  setInterval(() => save(prog), 5000);
}

function xp(amount: number, why: string) {
  const r = gainXp(prog, amount);
  toast(`+${r.amount} experience <small>${why}</small>`, 'xp');
  if (r.gained) {
    const h = hero(prog);
    toast(`<b>Level ${level(prog)}!</b> Your army now fights with +${h.attack} attack and +${h.defense} defense.`, 'level');
    net.send({ t: 'level', level: level(prog) });
  }
  renderHud();
}

function renderHud() {
  if (!prog) return;
  const lv = level(prog), cur = xpForLevel(lv), nxt = xpForLevel(lv + 1);
  const armyLv = powerLevel(prog.army);
  $('#hero').innerHTML = `
    <div class="crest" style="background:#${prog.color.toString(16).padStart(6, '0')}">${lv}</div>
    <div class="who"><b>${esc(prog.name)}</b><span>Level ${lv} \u00b7 army strength ${armyLv}</span>
      <div class="xpbar" title="${prog.xp - cur} / ${nxt - cur} experience"><i style="width:${Math.min(100, ((prog.xp - cur) / (nxt - cur)) * 100)}%"></i></div></div>
    <div class="gold">${prog.gold}</div>`;
  const mine = KINGDOMS.filter((k) => owners[k.id] === prog.name).length;
  $('#realm').innerHTML = `<h2>The realm <small>${mine}/${KINGDOMS.length}</small></h2><ul>${KINGDOMS.map((k) => {
    const o = owners[k.id], l = kingdomLevel(k);
    return `<li><i style="background:#${(o === prog.name ? prog.color : o ? 0xd4a017 : k.color).toString(16).padStart(6, '0')}"></i><span>${k.name}</span>
      <em style="color:${o ? '#d6c49a' : levelColor(l, armyLv)}">${o ? (o === prog.name ? 'Yours' : esc(o)) : `Lv ${l}`}</em></li>`;
  }).join('')}</ul>`;
}

// ---------- prompts & encounters ----------

type Foe = Exclude<Target, { kind: 'home' }>;

function canRecruitHere(t: Target | null) {
  return !!t && (t.kind === 'home' || (t.kind === 'kingdom' && owners[t.def.id] === prog.name));
}

function showPrompt(t: Target | null) {
  const p = $('#prompt');
  if (!t) { p.hidden = true; return; }
  p.hidden = false;
  const myLv = powerLevel(prog.army);
  if (canRecruitHere(t)) {
    const name = t.kind === 'home' ? 'Dawnhold' : t.def.name;
    p.innerHTML = `<b>${name}</b><span>Your banners fly here. Hire soldiers and rest your army.</span><button id="pbtn">Barracks (R)</button>`;
    $('#pbtn').onclick = () => openArmy(prog, true, afterArmyChange);
    return;
  }
  if (t.kind === 'home') return;
  if (t.kind === 'kingdom') {
    const l = kingdomLevel(t.def);
    const o = owners[t.def.id];
    p.innerHTML = `<b>${t.def.name} <span class="lv" style="color:${levelColor(l, myLv)}">Lv ${l}</span></b><span>${t.def.ruler}${o ? ` \u00b7 held by ${esc(o)}` : ''}</span><span class="motto">${esc(t.def.motto)}</span><button id="pbtn">Lay siege (E)</button>`;
  } else {
    const l = bandLevel(t.def);
    p.innerHTML = `<b>${t.def.name} <span class="lv" style="color:${levelColor(l, myLv)}">Lv ${l}</span></b><span>${t.def.army.map((s) => `${s.count} ${esc(unitName(s.unit))}`).join(', ')}</span><button id="pbtn">Attack (E)</button>`;
  }
  $('#pbtn').onclick = () => encounter(t);
}

function enemyOf(t: Foe): { name: string; army: Stack[]; attack: number; defense: number; level: number; tactics: string[] } {
  if (t.kind === 'kingdom') return { name: t.def.ruler, army: t.def.garrison, attack: t.def.heroAttack, defense: t.def.heroDefense, level: Math.max(1, Math.round(kingdomLevel(t.def) / 3)), tactics: t.def.tactics };
  const b = t.def as BandDef;
  const l = bandLevel(b);
  return { name: b.name, army: b.army, attack: Math.floor(l / 6), defense: Math.floor(l / 6), level: Math.max(1, Math.round(l / 3)), tactics: l > 8 ? ['curse', 'warcry'] : [] };
}

function encounter(t: Target) {
  if (t.kind === 'home' || battle) return;
  encounterFoe(t);
}

function encounterFoe(t: Foe) {
  if (!prog.army.length) { toast('You have no army! Return to Dawnhold and recruit soldiers.'); return; }
  const foe = enemyOf(t);
  // three blessings: attack, defense and one at random that suits this army
  const shooters = prog.army.some((s) => UNITS[s.unit].shots);
  const pool = RANDOM_BOONS.filter((b) => b !== 'quiver' || shooters);
  const boons = ['might', 'ward', pool[Math.floor(Math.random() * pool.length)]].map((id) => boonDef(id, level(prog)));
  const l = t.kind === 'kingdom' ? kingdomLevel(t.def) : bandLevel(t.def as BandDef);
  const myLv = powerLevel(prog.army);
  const el = dialog(`
    <h2>${t.kind === 'kingdom' ? `Siege of ${esc(t.def.name)}` : esc(foe.name)} <span class="lv" style="color:${levelColor(l, myLv)}">Lv ${l}</span></h2>
    ${t.kind === 'kingdom' ? `<p class="sub">${esc((t.def as KingdomDef).motto)}</p>` : ''}
    <div class="versus"><div><h3>Your army</h3>${armyHtml(prog.army)}</div><div><h3>${esc(foe.name)}</h3>${armyHtml(foe.army)}</div></div>
    ${l - myLv >= 5 ? '<p class="warn">Your captains warn that this enemy is far stronger than your host.</p>' : ''}
    <h3>Your blessing before battle <small>choose one, then the company that receives it</small></h3>
    <div class="boons">${boons.map((b) => `<button class="boon" data-b="${b.id}" style="--c:#${b.color.toString(16).padStart(6, '0')}"><b>${esc(b.name)}</b><span>${esc(b.text)}</span></button>`).join('')}</div>
    <div class="army pickarmy">${prog.army.map((s, i) => `<button class="stack ${i === 0 ? 'on' : ''}" data-i="${i}"><img src="${unitPortraitUrl(s.unit)}" alt=""><b>${s.count}</b><span>${esc(UNITS[s.unit].name)}</span></button>`).join('')}</div>
    <div class="row"><button class="fight" disabled>To battle!</button><button class="back">Withdraw</button></div>`, 'wide');
  let boon: string | null = null, target = 0;
  el.querySelectorAll<HTMLButtonElement>('.boon').forEach((b) => (b.onclick = () => {
    boon = b.dataset.b!;
    el.querySelectorAll('.boon').forEach((x) => x.classList.toggle('on', x === b));
    el.querySelector<HTMLButtonElement>('.fight')!.disabled = false;
  }));
  el.querySelectorAll<HTMLButtonElement>('.pickarmy .stack').forEach((b) => (b.onclick = () => {
    target = Number(b.dataset.i);
    el.querySelectorAll('.pickarmy .stack').forEach((x) => x.classList.toggle('on', x === b));
  }));
  el.querySelector<HTMLButtonElement>('.back')!.onclick = closeDialog;
  el.querySelector<HTMLButtonElement>('.fight')!.onclick = () => { if (!boon) return; closeDialog(); startBattle(t, foe, { stack: target, id: boon }); };
}

function startBattle(t: Foe, foe: ReturnType<typeof enemyOf>, boon?: { stack: number; id: string }) {
  if (!world) return;
  world.active = false;
  world.keys.clear();
  $('#hud').hidden = true;
  const h = hero(prog);
  const title = t.kind === 'kingdom' ? `Siege of ${t.def.name}` : `Battle with ${foe.name}`;
  battle = new HexScene(
    { name: prog.name, attack: h.attack, defense: h.defense, speed: h.speed, level: level(prog), army: prog.army, tactics: h.tactics, commands: h.commands, boon },
    { ...foe, commands: commandsForLevel(foe.level + 1), boon: { stack: Math.floor(Math.random() * foe.army.length), id: ['might', 'ward', ...RANDOM_BOONS][Math.floor(Math.random() * 7)] } },
    title, (r) => endBattle(t, r), battleEnv());
}

function endBattle(t: Foe, r: BattleResult) {
  prog.army = r.army;
  let html = '';
  if (r.won) {
    const isK = t.kind === 'kingdom';
    const l = isK ? kingdomLevel(t.def) : bandLevel(t.def as BandDef);
    const gold = gainGold(prog, isK ? (t.def as KingdomDef).gold : (t.def as BandDef).gold);
    const xpAmt = Math.round((isK ? 120 : 45) * Math.pow(l, 1.15));
    let item = null;
    if (isK || Math.random() < (t.def as BandDef).itemChance) item = rollItem(Math.random, isK ? (t.def as KingdomDef).rewardRarity : 'common');
    if (item) prog.backpack.push(item.id);
    if (isK) {
      const k = t.def as KingdomDef;
      owners = { ...owners, [k.id]: prog.name };
      store.set('kcg-owners', JSON.stringify(owners));
      if (!prog.conquered.includes(k.id)) prog.conquered.push(k.id);
      net.send({ t: 'conquer', kingdom: k.id });
      world!.setOwners(owners);
    } else {
      prog.bands.push(t.def.id);
      world!.removeBand(t.def.id);
    }
    html = `<h2>Victory!</h2>
      ${isK ? `<section class="lore"><p>${esc((t.def as KingdomDef).chapter)}</p></section>` : ''}
      <div class="rewards"><div class="rw gold">+${gold} gold</div><div class="rw xp">+${Math.round(xpAmt * (1 + hero(prog).xpBonus / 100))} experience</div>
      ${item ? `<div class="rw item" style="border-color:${RARITY_COLOR[item.rarity]}"><img src="${itemIcon(item.id)}" alt=""><span><b style="color:${RARITY_COLOR[item.rarity]}">${esc(item.name)}</b><small>${item.rarity} \u00b7 ${esc(item.text)}</small></span></div>` : ''}</div>
      ${r.lost.length ? `<p class="sub">Fallen: ${r.lost.map((l) => `${l.lost} ${esc(unitName(l.unit))}`).join(', ')}.</p>` : '<p class="sub">Not a single soldier lost.</p>'}
      ${isK ? '<p class="sub">You can now recruit at this castle, and stronger soldiers are available in your barracks.</p>' : ''}`;
    setTimeout(() => xp(xpAmt, 'victory'), 50);
  } else {
    if (!prog.army.length) {
      prog.army = [{ unit: 'militia', count: 12 }];
      world!.pos.set(HOME.x, 0, HOME.z + 14);
      const lostGold = Math.floor(prog.gold * 0.2);
      prog.gold -= lostGold;
      html = `<h2>${r.fled ? 'Retreat' : 'Defeat'}</h2><p>Your host is broken. Loyal villagers carry you back to Dawnhold, and a few militia rally to your banner.</p><p class="sub">You lost ${lostGold} gold.</p>`;
    } else html = `<h2>${r.fled ? 'You retreat' : 'Defeat'}</h2><p>You pull back what remains of your army.</p>${r.lost.length ? `<p class="sub">Fallen: ${r.lost.map((l) => `${l.lost} ${esc(unitName(l.unit))}`).join(', ')}.</p>` : ''}`;
  }
  save(prog);
  setTimeout(() => {
    battle?.dispose();
    battle = null;
    $('#hud').hidden = false;
    world!.active = true;
    world!.setArmy(prog.army);
    renderHud();
    const el = dialog(html + '<div class="row"><button class="ok">Onward</button></div>', 'wide result');
    el.querySelector<HTMLButtonElement>('.ok')!.onclick = closeDialog;
  }, r.fled ? 0 : 1200);
}

const unitName = (id: string) => UNITS[id]?.name ?? id;

/** The battlefield looks like the land you're fighting in. */
function battleEnv() {
  const b = biomeDef(biomeAt(world!.pos.x, world!.pos.z));
  const leaf = { heartland: 0x4f8f34, darkwood: 0x2f6a3a, fens: 0x6a7a3a, frost: 0xdfe8ee, barrens: 0x6a8a3a, ashlands: 0x2a2422 }[b.id];
  return { ground: b.ground[0], fog: b.fog, leaf };
}

function afterArmyChange() { world?.setArmy(prog.army); renderHud(); }

// ---------- chat ----------

function chat(from: string, text: string) {
  const log = $('#chatlog');
  const li = document.createElement('li');
  li.innerHTML = `<b>${esc(from)}</b> ${esc(text)}`;
  log.appendChild(li);
  while (log.children.length > 30) log.firstChild!.remove();
  log.scrollTop = log.scrollHeight;
}
$('#chat').addEventListener('submit', (e) => {
  e.preventDefault();
  const inp = $<HTMLInputElement>('#chatin');
  const text = inp.value.trim();
  if (text) { if (net.online) net.send({ t: 'chat', text }); else chat(prog.name, text); }
  inp.value = '';
  inp.blur();
});

// ---------- buttons & keys ----------

$('#btn-bag').onclick = () => openBackpack(prog, renderHud);
$('#btn-army').onclick = () => openArmy(prog, canRecruitHere(world?.near ?? null), afterArmyChange);
$('#btn-lore').onclick = () => openChronicle(prog);

const typing = () => document.activeElement instanceof HTMLInputElement;
addEventListener('keydown', (e) => {
  if (typing()) return;
  if (e.key === 'Escape') { closeDialog(); return; }
  if (!world || battle) return;
  const k = e.key.toLowerCase();
  if (k === 'b' || k === 'i') { openBackpack(prog, renderHud); return; }
  if (k === 'r') { openArmy(prog, canRecruitHere(world.near), afterArmyChange); return; }
  if (k === 'c') { openChronicle(prog); return; }
  if (e.key === 'Enter') { e.preventDefault(); $<HTMLInputElement>('#chatin').focus(); return; }
  if (e.key === ' ') e.preventDefault();
  if (dialogOpen()) return;
  world.onKey(e, true);
});
addEventListener('keyup', (e) => world?.onKey(e, false));
addEventListener('blur', () => world?.keys.clear());

const cv = renderer.domElement;
let drag: { x: number; y: number; moved: number } | null = null;
const ndc = (e: PointerEvent) => { const r = cv.getBoundingClientRect(); return new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1); };
cv.addEventListener('pointerdown', (e) => { drag = { x: e.clientX, y: e.clientY, moved: 0 }; cv.setPointerCapture(e.pointerId); });
cv.addEventListener('pointermove', (e) => {
  if (battle) battle.pointer(ndc(e), false);
  if (!drag) return;
  const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
  drag.moved += Math.abs(dx) + Math.abs(dy);
  drag.x = e.clientX; drag.y = e.clientY;
  if (!battle) world?.onDrag(dx, dy);
});
cv.addEventListener('pointerup', (e) => { if (drag && drag.moved < 6 && battle) battle.pointer(ndc(e), true); drag = null; });
cv.addEventListener('wheel', (e) => { e.preventDefault(); if (!battle) world?.onWheel(e.deltaY); }, { passive: false });
cv.addEventListener('contextmenu', (e) => e.preventDefault());

if (import.meta.env.DEV) {
  (window as unknown as Record<string, unknown>).__kcg = {
    get world() { return world; }, get battle() { return battle; }, get prog() { return prog; },
    encounter, renderHud,
    fight: (id: string) => { const k = KINGDOMS.find((k) => k.id === id); if (k) startBattle({ kind: 'kingdom', def: k }, enemyOf({ kind: 'kingdom', def: k })); },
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

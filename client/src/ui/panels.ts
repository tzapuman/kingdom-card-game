// HTML panels: dialogs, backpack, army & recruiting, chronicle, toasts.
import { ITEMS, RARITY_COLOR, RECRUITABLE, TACTICS, COMMANDS, UNITS, MAX_STACKS, powerLevel, type Slot, type Stack } from '../../../shared/units';
import { KINGDOMS, LANDMARKS, LORE_INTRO } from '../../../shared/world';
import { itemIcon, tacticIcon, commandIcon, unitPortrait } from '../battle/icons';
import { equip, unequip, hero, level, addTroops, save, type Progress } from '../state';

export const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const $ = <T extends HTMLElement = HTMLElement>(s: string, root: ParentNode = document) => root.querySelector<T>(s)!;

// ---------- generic dialog ----------

let openDialog: HTMLElement | null = null;
export const dialogOpen = () => !!openDialog;

export function dialog(html: string, cls = ''): HTMLElement {
  closeDialog();
  const el = document.createElement('div');
  el.className = 'dlg-wrap';
  el.innerHTML = `<div class="dlg ${cls}" role="dialog"><button class="x" aria-label="Close">\u2715</button>${html}</div>`;
  document.body.appendChild(el);
  $('.x', el).onclick = closeDialog;
  el.addEventListener('pointerdown', (e) => { if (e.target === el) closeDialog(); });
  openDialog = el;
  return el;
}

export function closeDialog() { openDialog?.remove(); openDialog = null; }

// ---------- toasts ----------

export function toast(text: string, kind: 'xp' | 'gold' | 'item' | 'level' | 'info' = 'info') {
  const box = $('#toasts');
  const t = document.createElement('div');
  t.className = `toast-msg ${kind}`;
  t.innerHTML = text;
  box.appendChild(t);
  setTimeout(() => t.classList.add('out'), 2600);
  setTimeout(() => t.remove(), 3200);
}

// ---------- army list ----------

export function armyHtml(army: Stack[], withLevel = true): string {
  return `<div class="army">${army.map((s) => `<div class="stack" title="${esc(UNITS[s.unit].text)}"><img src="${unitPortrait(s.unit)}" alt=""><b>${s.count}</b><span>${esc(UNITS[s.unit].name)}</span></div>`).join('')}</div>${withLevel ? `<p class="lvl">Army strength: level ${powerLevel(army)}</p>` : ''}`;
}

// ---------- backpack ----------

const SLOTS: Slot[] = ['helm', 'weapon', 'armor', 'trinket'];
const SLOT_NAME: Record<Slot, string> = { helm: 'Helm', weapon: 'Weapon', armor: 'Armour', trinket: 'Trinket' };

function itemTip(id: string) {
  const it = ITEMS[id];
  const b = it.bonus;
  const parts = [b.attack && `+${b.attack} attack`, b.defense && `+${b.defense} defense`, b.speed && `+${b.speed} speed`, b.gold && `+${b.gold}% gold`, b.xp && `+${b.xp}% experience`, b.tactic && `teaches ${TACTICS[b.tactic].name}`].filter(Boolean);
  return `<b style="color:${RARITY_COLOR[it.rarity]}">${esc(it.name)}</b><em>${it.rarity} ${SLOT_NAME[it.slot].toLowerCase()}</em><span>${parts.join(', ')}</span><i>${esc(it.text)}</i>`;
}

export function openBackpack(p: Progress, onChange: () => void) {
  const render = () => {
    const h = hero(p);
    const el = dialog(`
      <h2>Backpack</h2>
      <div class="bp">
        <section class="equip">${SLOTS.map((s) => {
          const id = p.equipped[s];
          return `<button class="slot" data-slot="${s}" ${id ? '' : 'disabled'}>${id ? `<img src="${itemIcon(id)}" alt="">` : `<span>${SLOT_NAME[s]}</span>`}</button>${id ? `<div class="tip">${itemTip(id)}</div>` : '<div class="tip empty">Empty</div>'}`;
        }).join('')}</section>
        <section class="stats">
          <h3>Level ${level(p)} king</h3>
          <dl><dt>Army attack</dt><dd>+${h.attack}</dd><dt>Army defense</dt><dd>+${h.defense}</dd><dt>Army speed</dt><dd>+${h.speed}</dd><dt>Gold found</dt><dd>+${h.goldBonus}%</dd><dt>Experience</dt><dd>+${h.xpBonus}%</dd><dt>Gold</dt><dd class="gold">${p.gold}</dd></dl>
          <h3>Tactics you know</h3>
          <div class="known">${h.tactics.map((t) => `<img src="${tacticIcon(t)}" alt="${esc(TACTICS[t].name)}" title="${esc(TACTICS[t].name)}: ${esc(TACTICS[t].text)}">`).join('')}</div>
          <h3>Commands <small>(a buff or debuff before every company acts)</small></h3>
          <div class="known">${h.commands.map((c) => `<img src="${commandIcon(c)}" alt="${esc(COMMANDS[c].name)}" title="${esc(COMMANDS[c].name)}: ${esc(COMMANDS[c].text)}">`).join('')}</div>
        </section>
      </div>
      <h3>Carried <small>(click to equip)</small></h3>
      <div class="bag">${Array.from({ length: 16 }, (_, i) => {
        const id = p.backpack[i];
        return id ? `<button class="item" data-i="${i}" style="border-color:${RARITY_COLOR[ITEMS[id].rarity]}"><img src="${itemIcon(id)}" alt=""><div class="tip">${itemTip(id)}</div></button>` : '<div class="item empty"></div>';
      }).join('')}</div>`, 'wide');
    el.querySelectorAll<HTMLButtonElement>('.bag .item').forEach((b) => (b.onclick = () => { equip(p, p.backpack[Number(b.dataset.i)]); save(p); onChange(); render(); }));
    el.querySelectorAll<HTMLButtonElement>('.slot').forEach((b) => (b.onclick = () => { unequip(p, b.dataset.slot as Slot); save(p); onChange(); render(); }));
  };
  render();
}

// ---------- army & recruiting ----------

/** Highest unit tier you can hire: grows with each kingdom you conquer. */
export const recruitTier = (p: Progress) => 2 + p.conquered.length;

export function openArmy(p: Progress, canRecruit: boolean, onChange: () => void) {
  const render = (msg = '') => {
    const tier = recruitTier(p);
    const el = dialog(`
      <h2>${canRecruit ? 'Barracks' : 'Your army'}</h2>
      <p class="sub">${p.army.length}/${MAX_STACKS} companies \u00b7 <span class="gold">${p.gold} gold</span>${canRecruit ? '' : ' \u00b7 Visit Dawnhold or a castle you hold to recruit.'}</p>
      <div class="roster">${p.army.map((s, i) => `<div class="stack big"><img src="${unitPortrait(s.unit)}" alt=""><b>${s.count}</b><span>${esc(UNITS[s.unit].name)}</span>${p.army.length > 1 ? `<button class="dismiss" data-i="${i}" title="Dismiss this company">Dismiss</button>` : ''}</div>`).join('')}</div>
      ${msg ? `<p class="msg">${esc(msg)}</p>` : ''}
      ${canRecruit ? `<h3>Recruit</h3><div class="recruit">${RECRUITABLE.map((u) => {
        const locked = u.tier > tier;
        const max = Math.floor(p.gold / u.cost);
        return `<div class="rec ${locked ? 'locked' : ''}">
          <img src="${unitPortrait(u.id)}" alt="">
          <div><b>${esc(u.name)}</b> <small>tier ${u.tier}</small>
          <span class="st">Atk ${u.attack} \u00b7 Def ${u.defense} \u00b7 Dmg ${u.dmg[0]}\u2013${u.dmg[1]} \u00b7 HP ${u.hp} \u00b7 Spd ${u.speed}${u.shots ? ` \u00b7 ${u.shots} shots` : ''}</span>
          <span class="tx">${esc(u.text)}</span></div>
          ${locked ? `<em>Conquer ${u.tier - tier} more kingdom${u.tier - tier > 1 ? 's' : ''}</em>` : `<div class="buy"><span class="gold">${u.cost}g each</span>
            ${[1, 5, 10].map((n) => `<button data-u="${u.id}" data-n="${n}" ${max >= n ? '' : 'disabled'}>+${n}</button>`).join('')}
            <button data-u="${u.id}" data-n="${max}" ${max >= 1 ? '' : 'disabled'}>Max (${max})</button></div>`}
        </div>`;
      }).join('')}</div>` : ''}`, 'wide');
    el.querySelectorAll<HTMLButtonElement>('.buy button').forEach((b) => (b.onclick = () => {
      const u = UNITS[b.dataset.u!], n = Number(b.dataset.n);
      if (n < 1 || p.gold < u.cost * n) return;
      if (!addTroops(p, u.id, n)) { render('All seven company slots are full. Dismiss a company first.'); return; }
      p.gold -= u.cost * n;
      save(p); onChange(); render(`${n} ${u.name} join your army.`);
    }));
    el.querySelectorAll<HTMLButtonElement>('.dismiss').forEach((b) => (b.onclick = () => { p.army.splice(Number(b.dataset.i), 1); save(p); onChange(); render(); }));
  };
  render();
}

// ---------- chronicle ----------

export function openChronicle(p: Progress) {
  const found = LANDMARKS.filter((l) => p.landmarks.includes(l.id));
  const taken = KINGDOMS.filter((k) => p.conquered.includes(k.id));
  dialog(`
    <h2>The Chronicle of the Dawn</h2>
    <section class="lore">${LORE_INTRO.map((t) => `<p>${esc(t)}</p>`).join('')}</section>
    <h3>Conquests <small>${taken.length}/${KINGDOMS.length}</small></h3>
    ${taken.length ? taken.map((k) => `<article><h4>${esc(k.name)}</h4><p>${esc(k.chapter)}</p></article>`).join('') : '<p class="sub">No kingdom has yet returned to the Dawn.</p>'}
    <h3>Places of the realm <small>${found.length}/${LANDMARKS.length}</small></h3>
    ${found.length ? found.map((l) => `<article><h4>${esc(l.name)}</h4><p>${esc(l.text)}</p></article>`).join('') : '<p class="sub">Ride out and explore. Ruins and shrines hold the realm\u2019s memory.</p>'}
  `, 'wide lorebook');
}

export function openIntro(onGo: () => void) {
  const el = dialog(`<h2>The Long Night</h2><section class="lore">${LORE_INTRO.map((t) => `<p>${esc(t)}</p>`).join('')}</section><button class="go">Ride out</button>`, 'lorebook');
  $('.go', el).onclick = () => { closeDialog(); onGo(); };
}

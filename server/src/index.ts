// Game server: shares player positions and kingdom ownership between browsers.
// Battles currently run in the browser; the shared rules engine (shared/battle.ts)
// lets the server take them over later for cheat-proof play.
import { WebSocketServer, WebSocket } from 'ws';
import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { ClientMsg, PlayerState, ServerMsg } from '../../shared/protocol';
import { KINGDOMS } from '../../shared/world';

const PORT = Number(process.env.PORT ?? 8787);
const DATA = join(dirname(fileURLToPath(import.meta.url)), '..', 'data', 'state.json');

// kingdom id -> owner name (names identify players for now; accounts come later)
let owners: Record<string, string> = {};
if (existsSync(DATA)) {
  try { owners = JSON.parse(readFileSync(DATA, 'utf8')).owners ?? {}; } catch { /* start fresh */ }
}
const save = () => {
  mkdirSync(dirname(DATA), { recursive: true });
  writeFileSync(DATA, JSON.stringify({ owners }, null, 2));
};

const players = new Map<WebSocket, PlayerState>();
let nextId = 1;

const send = (ws: WebSocket, m: ServerMsg) => ws.readyState === WebSocket.OPEN && ws.send(JSON.stringify(m));
const broadcast = (m: ServerMsg) => { const s = JSON.stringify(m); for (const ws of players.keys()) if (ws.readyState === WebSocket.OPEN) ws.send(s); };
const ownerNames = () => owners;

const wss = new WebSocketServer({ port: PORT });
wss.on('connection', (ws) => {
  ws.on('message', (raw) => {
    let m: ClientMsg;
    try { m = JSON.parse(String(raw)); } catch { return; }
    const me = players.get(ws);
    switch (m.t) {
      case 'join': {
        const name = String(m.name || 'Nameless King').slice(0, 24);
        const p: PlayerState = { id: `p${nextId++}`, name, color: Number(m.color) || 0xd4a017, x: 80, y: 7, z: 94, ry: 0, moving: false, level: Number(m.level) || 1 };
        players.set(ws, p);
        send(ws, { t: 'welcome', id: p.id, owners, ownerNames: ownerNames() });
        broadcast({ t: 'chat', from: 'Herald', text: `${name} has entered the realm.` });
        console.log(`+ ${name} (${players.size} online)`);
        break;
      }
      case 'move':
        if (!me) return;
        Object.assign(me, { x: +m.x || 0, y: +m.y || 0, z: +m.z || 0, ry: +m.ry || 0, moving: !!m.moving });
        break;
      case 'level':
        if (me) me.level = Number(m.level) || 1;
        break;
      case 'conquer': {
        if (!me || !KINGDOMS.some((k) => k.id === m.kingdom)) return;
        owners[m.kingdom] = me.name;
        save();
        broadcast({ t: 'owners', owners, ownerNames: ownerNames() });
        const k = KINGDOMS.find((k) => k.id === m.kingdom)!;
        broadcast({ t: 'chat', from: 'Herald', text: `${me.name} has conquered ${k.name}!` });
        break;
      }
      case 'chat':
        if (!me) return;
        broadcast({ t: 'chat', from: me.name, text: String(m.text).slice(0, 200) });
        break;
    }
  });
  ws.on('close', () => {
    const p = players.get(ws);
    players.delete(ws);
    if (p) { broadcast({ t: 'leave', id: p.id }); console.log(`- ${p.name} (${players.size} online)`); }
  });
});

// 10 snapshots per second
setInterval(() => broadcast({ t: 'players', players: [...players.values()] }), 100);

console.log(`Kingdom server listening on ws://localhost:${PORT}`);

// Soak test: AI vs AI hex battles must always finish, with legal actions only.
import { createBattle, act, chooseAction, legal, alive } from './hexBattle';
import { STARTING_TACTICS, TACTICS, commandsForLevel, RANDOM_BOONS } from './units';
import { BANDS, KINGDOMS, STARTING_ARMY } from './world';

const armies = [STARTING_ARMY, ...BANDS.map((b) => b.army), ...KINGDOMS.map((k) => k.garrison)];
let n = 0, wins = 0;
for (let seed = 1; seed <= 300; seed++) {
  const a = armies[seed % armies.length], b = armies[(seed * 7 + 3) % armies.length];
  const st = createBattle(
    { name: 'A', attack: 2, defense: 1, level: 3, army: a, tactics: Object.keys(TACTICS), commands: commandsForLevel(8), boon: { stack: 0, id: RANDOM_BOONS[seed % RANDOM_BOONS.length] } },
    { name: 'B', attack: 1, defense: 2, level: 2, army: b, tactics: STARTING_TACTICS, commands: commandsForLevel(2), boon: { stack: 1, id: 'might' } }, seed);
  let guard = 0;
  while (st.winner === null && guard++ < 2000) {
    const a = chooseAction(st);
    if (!legal(st, a)) throw new Error(`illegal AI action seed ${seed}: ${JSON.stringify(a)}`);
    act(st, a);
  }
  if (st.winner === null) throw new Error(`battle stuck on seed ${seed} (round ${st.round}, ${alive(st).length} stacks)`);
  if (st.winner === 0) wins++;
  n++;
}
console.log(`ok: ${n} hex battles finished (${wins} won by side A)`);

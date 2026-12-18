// Quick self-check: AI vs AI battles must always finish legally.
import { STARTER_DECK } from './cards';
import { createBattle, apply, chooseAction, score, type SideId } from './battle';

let finished = 0;
for (let seed = 1; seed <= 200; seed++) {
  const st = createBattle(['A', 'B'], [STARTER_DECK, STARTER_DECK], seed);
  let guard = 0;
  while (st.winner === null && guard++ < 500) {
    const side = st.turn as SideId;
    const a = chooseAction(st, side, seed % 2 ? 0.8 : 0.3);
    if (!apply(st, side, a)) throw new Error(`Illegal action on seed ${seed}: ${JSON.stringify(a)}`);
    if (score(st, 0) < 0 || score(st, 1) < 0) throw new Error('Negative score');
  }
  if (st.winner === null) throw new Error(`Battle did not finish on seed ${seed}`);
  finished++;
}
console.log(`ok: ${finished} AI-vs-AI battles finished`);

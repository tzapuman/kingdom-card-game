# Kingdom Card Game

A blocky medieval world you roam as a king. Ride to rival castles, challenge their rulers at the gate, and win their kingdoms in a row-based card battle.

## Run it locally

Requires Node.js 20 or newer.

```bash
npm install
npm run dev
```

Then open http://localhost:5173. This starts both:

- **client**: Vite dev server on port 5173 (Three.js + TypeScript)
- **server**: WebSocket game server on port 8787 (Node + `ws`), proxied through `/ws`

Open a second browser tab to see two kings in the same realm. If the server is down, the game still runs offline and saves conquests in the browser.

Other scripts:

| Command | What it does |
|---|---|
| `npm test` | Plays 200 AI-vs-AI battles to check that the rules engine always finishes legally |
| `npm run typecheck` | Type-checks the client and server |
| `npm run build` | Production build of the client into `client/dist` |

## Controls

**Overworld**: WASD or the arrow keys to move, Shift to run, Space to jump, drag to look around, scroll to zoom, E to challenge a ruler at their gate, Enter to chat.

**Battle**: click a card to select it, then click the glowing row (or press Play, or click the card again). Pass ends your part of the round.

## The battle rules

- Each side has three rows (**melee**, **ranged**, **siege**) with **3 slots per row**, so the board itself is a resource.
- You draw 9 cards and 2 more at the start of each new round.
- On your turn, play one card or pass. When both sides have passed, the higher total wins the round.
- Win 2 rounds to win the battle. A drawn round costs both sides a life.

**Unit abilities**

| Ability | Effect |
|---|---|
| Hero | Ignores every buff, debuff and damage |
| Guard | Immune to weather |
| Bond | x2 for each other copy in the same row |
| Rally | +1 to every other unit in its row |
| Horn | Doubles every other unit in its row |
| Medic | Revives a random non-hero unit from your discard pile |
| Spy | Plays on the enemy's side; you draw 2 cards |
| Volley | 2 damage to the strongest enemy ranged unit |
| Pierce | 3 damage to the strongest enemy unit |
| Muster | Pulls every copy from your deck onto the board |

**Special cards**: Deep Mud, Thick Fog and Hailstorm drop a row type to 1 on both sides. Clear Skies removes weather. Royal Decree doubles one of your rows. Plague destroys the strongest unit(s) on the field.

## Project layout

```
shared/            Code both sides use
  cards.ts         Card catalogue: stats, abilities, how each unit looks
  battle.ts        Pure, seeded rules engine + AI opponent
  battle.test.ts   AI-vs-AI soak test
  world.ts         Map size, terrain height function, kingdoms and their decks
  protocol.ts      Client/server message types
client/src/
  main.ts          Title screen, HUD, switching between world and battle
  textures.ts      Procedural 32px pixel textures (no image files)
  figures.ts       Blocky king and soldier models built from boxes
  world/           Voxel terrain, castles, roads, trees, player controller, minimap
  battle/          3D battlefield, hand UI, card portraits
  net.ts           WebSocket client
server/src/
  index.ts         Player presence, kingdom ownership (saved to server/data/state.json), chat
```

All art is generated in code: textures are painted onto canvases at start-up, and card portraits are rendered from the same 3D figures you see on the field. To add a soldier, add an entry to `CARDS` in `shared/cards.ts` with its stats, ability and look.

## Roadmap ideas

- Deck building and earning new cards from conquered kingdoms
- Leader abilities for each king
- Player-vs-player challenges, with the server running `shared/battle.ts` so results can't be faked
- Accounts instead of name-based ownership
- Defending your kingdoms when other kings challenge them
- Richer world: villages, interiors, day and night

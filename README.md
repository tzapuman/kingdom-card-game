# Kingdom Card Game: The Crusade of the Dawn

A medieval kingdom-conquest game in the browser. You ride across the realm of Aurelion as its last rightful heir, with your army marching behind you. You fight roaming war-bands, find treasure, explore ruins and shrines, and lay siege to five rival castles. Battles are turn-based on a hex grid, in the style of Heroes of Might and Magic III, and you play tactic cards during the fight.

## Run it locally

Requires Node.js 20 or newer.

```bash
npm install
npm run dev
```

Then open http://localhost:5173. This starts both:

- **client**: Vite dev server on port 5173 (Three.js + TypeScript)
- **server**: WebSocket game server on port 8787 (Node + `ws`), proxied through `/ws`

Open a second browser tab to see two kings in the same realm. If the server is down, the game still runs offline. Your progress (level, gold, army, backpack, discoveries) is saved in the browser under your king's name.

| Command | What it does |
|---|---|
| `npm test` | Plays 300 AI-vs-AI hex battles to check that the battle engine always finishes legally |
| `npm run typecheck` | Type-checks the client and server |
| `npm run build` | Production build of the client into `client/dist` |

## Controls

**Overworld**: WASD to move, Shift to gallop, drag to look, scroll to zoom. **E** attacks a band or lays siege to a castle when you stand at it. **B** opens the backpack, **R** the army and barracks, **C** the chronicle. Enter opens chat.

**Before a battle**: pick one of three blessings (attack, defense, or a random one such as Fleet Boots, Riposte or Unstoppable) and the company that receives it for the whole fight.

**Battle**: the company with the gold ring is acting. Each turn has two steps:
1. **Command**: pick one of three cards: a buff for one of your companies (Rally, Brace, Bind Wounds, Battle Fury...) or a debuff for an enemy (Weaken, Expose, Smite, Terror...). You must pick one, and the enemy commander does the same.
2. **Act**: blue hexes are where the company can move and red enemies are what it can attack. Hover an enemy to preview the damage and kills, then click.

Tactic cards (Holy Fire, War Cry, Shield Wall...) are still there on top of this, one per round. Every company is shown as a squad of figures that thins out as soldiers fall, with a plate showing the exact soldier count and the front soldier's health.

## How it plays

- **Army**: up to 7 companies, each a unit type and a head-count, just as in Heroes. Recruit with gold at Dawnhold (your seat) or at any castle you have conquered. Every conquest unlocks the next tier of soldiers, all the way up to Knights of the Dawn and Dawn Templars.
- **Battles**: stacks act in speed order each round. A melee attack draws one counter-attack per round, unless the attacker is a unit like the Knight that ignores counter-attacks. Archers shoot until an enemy stands next to them, and do half damage at long range or in melee. Damage follows the Heroes formula: attack versus defense, multiplied by the number of soldiers in the stack.
- **Tactics (the cards)**: Blessing of Dawn, Shield Wall, War Cry, Holy Fire, Field Surgeon, and more that you learn from levels and items.
- **Experience**: explore new areas of the map, discover landmarks, open chests and win battles. Each level adds attack and defense to your whole army.
- **Loot**: coin purses are scattered across the map. Chests are very rare, only five in the realm, and you can spot them by their pillar of light. Bands sometimes drop items, and every castle you conquer guarantees one. Items come in common, rare, epic and legendary.
- **Levels on the map**: each band and castle shows its strength level, coloured by danger WoW-style: grey, green, yellow, orange, red. Bands get stronger the further they are from Dawnhold.
- **A 320×320 realm with six biomes**, each with its own terrain, plants, wildlife, enemies and a boss marked ☠:

| Biome | Land | Wildlife | Enemies | Boss |
|---|---|---|---|---|
| The Heartland | Rolling fields around Dawnhold | Deer, rabbits, crows | Brigands, wolves, boars, deserters | Captain Varn’s Deserters |
| Darkwood | Dense oak and pine | Deer, boars | Wolves, boars, outlaws, bears | Old Tusk’s Sounder |
| Greywater Fens | Pools, reeds, dead trees | Toads, herons | Choir pilgrims, fen spiders, hollow archers, bog lurkers | The Bog Mother |
| The Frostpeaks | Snowy peaks and pines | Goats, snow hares, eagles | Goatherds, frost wolves, bears, ice trolls | Troll King of the Frostpeaks |
| The Red Barrens | Red mesas, cacti, rock spires | Goats, hares, vultures | Raiders, giant scorpions, lancers | The Scorpion Queen |
| The Ashlands | Cinders and glowing embers | Ravens | Zealots, ash hounds, oathbreakers, colossi | The Silent Colossus |

## Lore

Twenty winters ago the Warden-King fell at Ashen Ford. The Hollow Choir, a cult that worships silence and the ending of all things, put its prophet, the Ashen Pretender, on the throne of Highcrown. As the anointed heir of the Order of the Dawn, you lead a crusade to take back Ashford, Greywater, Stonehelm, Redmarch and finally Highcrown. All the realms, faiths and characters are invented.

## Project layout

```
shared/              Rules and data both sides use (pure, deterministic)
  units.ts           Unit types, tactic cards, items, levels and hero stats
  hexBattle.ts       Hex battle engine and AI
  hexBattle.test.ts  AI-vs-AI soak test
  world.ts           Terrain, kingdoms and garrisons, bands, treasure, landmarks, lore
  protocol.ts        Client/server messages
client/src/
  main.ts            Title, HUD, encounters, rewards, input
  state.ts           Saved progress (XP, gold, army, backpack)
  textures.ts        Hand-painted textures generated on canvases
  figures.ts         Rounded, chunky characters, horses, beasts and siege engines
  world/             Smooth terrain, forests, castles, landmarks, treasure, army following
  battle/            3D hex battlefield, command bar, card and unit icons
  ui/panels.ts       Backpack, barracks, chronicle, dialogs
server/src/index.ts  Player presence, levels, kingdom ownership, chat
```

All art is generated in code, so the repo contains no image files.

## Roadmap ideas

- Player-vs-player sieges, with the server running `shared/hexBattle.ts` so results can't be faked
- Accounts and a server-side save instead of browser storage
- Neutral dwellings, mines and weekly income
- Castle defenses (walls and towers) in siege battles
- Spell schools and more tactic cards

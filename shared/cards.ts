// Card catalogue. Pure data, shared by client and server.

export type Row = 'melee' | 'ranged' | 'siege';
export const ROWS: Row[] = ['melee', 'ranged', 'siege'];
export const SLOTS_PER_ROW = 3;

export type UnitAbility =
  | 'none'
  | 'hero'    // ignores every buff, debuff and damage
  | 'guard'   // immune to weather
  | 'bond'    // x2 strength for each other copy in the same row
  | 'rally'   // +1 to every other unit in its row
  | 'horn'    // doubles every other unit in its row
  | 'medic'   // revives a random unit from your discard pile
  | 'spy'     // goes to the enemy's row; you draw 2 cards
  | 'volley'  // 2 damage to the strongest enemy ranged unit
  | 'pierce'  // 3 damage to the strongest enemy unit anywhere
  | 'muster'; // pulls every copy from your deck onto the board

export type SpecialAbility =
  | 'mud'     // melee rows on both sides drop to 1
  | 'fog'     // ranged rows on both sides drop to 1
  | 'storm'   // siege rows on both sides drop to 1
  | 'clear'   // removes all weather
  | 'decree'  // doubles one of your rows
  | 'plague'; // destroys the strongest unit(s) on the battlefield

export interface UnitDef {
  id: string;
  kind: 'unit';
  name: string;
  row: Row;
  strength: number;
  ability: UnitAbility;
  text: string;
  look: UnitLook;
}

export interface SpecialDef {
  id: string;
  kind: 'special';
  name: string;
  ability: SpecialAbility;
  text: string;
}

export type CardDef = UnitDef | SpecialDef;

/** How a unit's blocky figure is drawn. Colours are hex numbers. */
export interface UnitLook {
  body: number;      // tunic / armour colour
  trim: number;      // accent colour
  helmet: 'none' | 'cap' | 'kettle' | 'great' | 'hood' | 'mitre';
  weapon: 'spear' | 'sword' | 'bow' | 'crossbow' | 'banner' | 'drum' | 'staff' | 'catapult' | 'ballista' | 'dagger' | 'pitchfork' | 'shield';
  mounted?: boolean;
  scale?: number;
}

const u = (id: string, name: string, row: Row, strength: number, ability: UnitAbility, text: string, look: UnitLook): UnitDef =>
  ({ id, kind: 'unit', name, row, strength, ability, text, look });
const s = (id: string, name: string, ability: SpecialAbility, text: string): SpecialDef =>
  ({ id, kind: 'special', name, ability, text });

export const CARDS: Record<string, CardDef> = Object.fromEntries(
  [
    // Melee
    u('levy', 'Peasant Levy', 'melee', 2, 'muster', 'Muster: brings every Peasant Levy from your deck.', { body: 0x8a6a3c, trim: 0x5b4325, helmet: 'cap', weapon: 'pitchfork' }),
    u('footman', 'Footman', 'melee', 4, 'none', 'A dependable soldier of the line.', { body: 0x3f5fa8, trim: 0xc9c9c9, helmet: 'kettle', weapon: 'spear' }),
    u('shield', 'Shieldbearer', 'melee', 3, 'guard', 'Guard: weather has no effect on it.', { body: 0x6b4a8f, trim: 0xd8b24a, helmet: 'kettle', weapon: 'shield' }),
    u('banner', 'Banner Bearer', 'melee', 2, 'rally', 'Rally: +1 to every other unit in this row.', { body: 0xb03a2e, trim: 0xf1d36b, helmet: 'cap', weapon: 'banner' }),
    u('knight', 'Knight', 'melee', 7, 'none', 'Heavy horse and heavier steel.', { body: 0xb7bec7, trim: 0x2f4fa0, helmet: 'great', weapon: 'sword', mounted: true }),
    u('champion', 'Royal Champion', 'melee', 10, 'hero', 'Hero: ignores every buff, debuff and damage.', { body: 0xe4c25a, trim: 0x8b1e1e, helmet: 'great', weapon: 'sword', scale: 1.15 }),
    u('turncoat', 'Turncoat', 'melee', 4, 'spy', 'Spy: joins the enemy melee row. You draw 2 cards.', { body: 0x2b2b30, trim: 0x6a6a72, helmet: 'hood', weapon: 'dagger' }),
    // Ranged
    u('archer', 'Archer', 'ranged', 3, 'volley', 'Volley: 2 damage to the strongest enemy ranged unit.', { body: 0x3e7a3a, trim: 0x7a5a2a, helmet: 'hood', weapon: 'bow' }),
    u('xbow', 'Crossbowman', 'ranged', 5, 'none', 'Slow to reload, hard to stop.', { body: 0x7a4a2a, trim: 0xb0b0b0, helmet: 'kettle', weapon: 'crossbow' }),
    u('ranger', 'Forest Ranger', 'ranged', 4, 'bond', 'Bond: x2 for each other Forest Ranger in this row.', { body: 0x2f5e36, trim: 0xa3c06a, helmet: 'hood', weapon: 'bow' }),
    u('drummer', 'War Drummer', 'ranged', 1, 'horn', 'Horn: doubles every other unit in this row.', { body: 0xa8562a, trim: 0xf0e0b0, helmet: 'cap', weapon: 'drum' }),
    u('marksman', 'Royal Marksman', 'ranged', 8, 'hero', 'Hero: ignores every buff, debuff and damage.', { body: 0xe4c25a, trim: 0x245a2a, helmet: 'hood', weapon: 'crossbow', scale: 1.1 }),
    // Siege
    u('priest', 'Field Priest', 'siege', 2, 'medic', 'Medic: revives a random non-hero unit from your discard pile.', { body: 0xe8e2d0, trim: 0xc9a43a, helmet: 'mitre', weapon: 'staff' }),
    u('catapult', 'Catapult', 'siege', 8, 'none', 'Hurls stone over the walls.', { body: 0x7a5a36, trim: 0x4a4a4a, helmet: 'none', weapon: 'catapult' }),
    u('ballista', 'Ballista', 'siege', 6, 'pierce', 'Pierce: 3 damage to the strongest enemy unit.', { body: 0x6a4a2a, trim: 0x9a9a9a, helmet: 'none', weapon: 'ballista' }),
    u('engineer', 'Siege Engineer', 'siege', 3, 'bond', 'Bond: x2 for each other Siege Engineer in this row.', { body: 0x8a7a5a, trim: 0x3a3a3a, helmet: 'cap', weapon: 'spear' }),
    // Specials
    s('mud', 'Deep Mud', 'mud', 'Every melee unit on both sides drops to 1 (Guard and Heroes ignore it).'),
    s('fog', 'Thick Fog', 'fog', 'Every ranged unit on both sides drops to 1.'),
    s('storm', 'Hailstorm', 'storm', 'Every siege unit on both sides drops to 1.'),
    s('clear', 'Clear Skies', 'clear', 'Removes all weather from the battlefield.'),
    s('decree', 'Royal Decree', 'decree', 'Doubles the strength of one of your rows.'),
    s('plague', 'Plague', 'plague', 'Destroys the strongest non-hero unit(s) on the battlefield.'),
  ].map((c) => [c.id, c]),
);

export const card = (id: string): CardDef => {
  const c = CARDS[id];
  if (!c) throw new Error(`Unknown card ${id}`);
  return c;
};

/** Build a deck list from a compact recipe like { footman: 3, archer: 2 }. */
export const recipe = (r: Record<string, number>): string[] =>
  Object.entries(r).flatMap(([id, n]) => Array(n).fill(id));

export const STARTER_DECK = recipe({
  levy: 3, footman: 3, shield: 2, banner: 1, knight: 2, champion: 1, turncoat: 1,
  archer: 2, xbow: 2, ranger: 2, drummer: 1,
  priest: 1, catapult: 1, ballista: 1,
  mud: 1, fog: 1, clear: 1, decree: 1, plague: 1,
});

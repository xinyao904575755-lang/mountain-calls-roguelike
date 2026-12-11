// config.js — every constant the game shares: map size, region names,
// tile glyphs and colours, gear, weapons, consumables and enemy stats.
// Nothing here touches the DOM; render.js owns all presentation.
export const MAP_W = 63;
export const MAP_H = 27;

/** The nine regions, in reading order. row/col locate the room on the map. */
export const REGIONS = [
  { n: 1, name: 'Trailhead', row: 0, col: 0, blurb: 'The last warm fire.' },
  { n: 2, name: 'Pinewood', row: 0, col: 1, blurb: 'Needles underfoot, bells in the trees.' },
  { n: 3, name: 'Bramble Hollow', row: 0, col: 2, blurb: 'Thorns drink the light.' },
  { n: 4, name: 'Scree Slope', row: 1, col: 0, blurb: 'Loose stone, patient goats.' },
  { n: 5, name: 'Chasm Crossing', row: 1, col: 1, blurb: 'The pass narrows to a rope.' },
  { n: 6, name: 'Dark Caves', row: 1, col: 2, blurb: 'No light but your own.' },
  { n: 7, name: 'Weeping Shrine', row: 2, col: 0, blurb: 'Four shrines weep. One is the anchor.' },
  { n: 8, name: 'Wind Shelf', row: 2, col: 1, blurb: 'Ice and a wind that steals heat.' },
  { n: 9, name: 'The Summit', row: 2, col: 2, blurb: 'The mountain keeps its word here.' },
];

/** Tile glyphs. */
export const T = {
  WALL: '#',
  FLOOR: '.',
  CHASM: '~',
  BRAMBLE: 'T',
  ICE: 'I',
  RUBBLE: 'X',
  SHRINE: '&',
};

/** Glyph colours, used by render.js. */
export const TILE_COLORS = {
  '#': '#8a6d4b',
  '.': '#5c5c66',
  '~': '#4a90d9',
  T: '#4caf50',
  I: '#7fd4e8',
  X: '#c0392b',
  '&': '#c678dd',
};

export const PLAYER_HP = 20;
export const PLAYER_DMG = 2;

/** Gear: found in the pass, each one opens a danger the brief names. */
export const GEAR = {
  rope: { name: 'Rope', glyph: '?', desc: 'Cross the chasm' },
  torch: { name: 'Torch', glyph: '?', desc: 'Burn bramble, drive off wolves' },
  lantern: { name: 'Lantern', glyph: '?', desc: 'See in the Dark Caves' },
  crampons: { name: 'Crampons', glyph: '?', desc: 'Walk the ice without sliding' },
  cloak: { name: 'Warm Cloak', glyph: '?', desc: 'The Wind Shelf cannot chill you' },
};

export const WEAPONS = {
  dagger: { name: 'Dagger', dmg: 2, reach: 1, tier: 1 },
  bow: { name: 'Bow', dmg: 2, reach: 5, tier: 2 },
  hatchet: { name: 'Hatchet', dmg: 3, reach: 1, tier: 3 },
  spear: { name: 'Silver Spear', dmg: 3, reach: 2, tier: 4 },
};

export const CONSUMABLES = {
  draught: { name: 'Healing Draught', glyph: '!', desc: '+8 HP' },
  flask: { name: 'Fire Flask', glyph: '!', desc: '3 dmg, burns the Beast' },
  smoke: { name: 'Smoke Bomb', glyph: '!', desc: 'Foes wander 4 turns' },
  food: { name: 'Trail Food', glyph: '%', desc: 'Drop it: wolves are distracted' },
};

/** Enemy kinds. `ai` names the behaviour in enemies.js. */
export const ENEMIES = {
  bat: { name: 'Cave Bat', glyph: 'b', color: '#b39ddb', hp: 3, dmg: 1, ai: 'erratic' },
  goat: { name: 'Stone Goat', glyph: 'g', color: '#d7ccc8', hp: 6, dmg: 2, ai: 'charge' },
  wolf: { name: 'Snow Wolf', glyph: 'w', color: '#90caf9', hp: 5, dmg: 2, ai: 'hunt' },
  wraith: { name: 'Rock Wraith', glyph: 'W', color: '#ce93d8', hp: 8, dmg: 3, ai: 'slow' },
  beast: { name: 'Mountain Beast', glyph: 'M', color: '#ff7043', hp: 18, dmg: 2, ai: 'boss' },
};

export const QUESTS = {
  relic: {
    title: 'Recover the Relic',
    goal: 'Recover the Sunken Bell from the Summit and return to the Trailhead.',
    clue: 'TRUE CLUE — The true Bell rings cold and clear. It waits on the Summit, past the chasm. The cracked bell in the Pinewood is a lie — leave it.',
  },
  curse: {
    title: 'Break the Curse',
    goal: 'Break the anchor shrine — the one that weeps BLACK WATER — and return to the Trailhead.',
    clue: 'TRUE CLUE — Four shrines weep in the west. Only the one that weeps BLACK WATER is the anchor. Break it; the others wake wraiths.',
  },
  beast: {
    title: 'Drive Out the Beast',
    goal: 'Drive the Mountain Beast from the Summit and return to the Trailhead.',
    clue: 'TRUE CLUE — The Beast fears fire and silver. Bring the Silver Spear from the Dark Caves, or burn it with a Fire Flask.',
  },
};

export const CREDITS = 'Original ASCII roguelike — all glyphs drawn in code, no external art. Font: monospace.';

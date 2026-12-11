// world.js — builds the seeded mountain: nine connected regions, terrain,
// gear caches, the quest and its true clue, enemies and items.
// Pure data: no DOM, no input. engine.js plays on what this returns.
import { MAP_W, MAP_H, REGIONS, T, QUESTS } from './config.js';
import { createRandom } from './random.js';

/** Room rectangle for a region: {x0, y0, x1, y1, cx, cy}. */
function roomRect(region) {
  const x0 = 2 + region.col * 21;
  const y0 = 1 + region.row * 8;
  return { x0, y0, x1: x0 + 16, y1: y0 + 6, cx: x0 + 8, cy: y0 + 3 };
}

export function regionAt(x, y) {
  for (const r of REGIONS) {
    const rect = roomRect(r);
    if (x >= rect.x0 && x <= rect.x1 && y >= rect.y0 && y <= rect.y1) return r.n;
  }
  // Corridors belong to the nearer region: split the gap between rooms.
  if (y >= 1 && y <= 7) return x < 21 ? 1 : x < 42 ? 2 : 3;
  if (y >= 9 && y <= 15) return x < 21 ? 4 : x < 42 ? 5 : 6;
  return x < 21 ? 7 : x < 42 ? 8 : 9;
}

export function regionName(n) {
  return REGIONS[n - 1].name;
}

/** Build the whole world for `seed`. Returns the world object engine.js uses. */
export function generateWorld(seed) {
  const rng = createRandom(seed);
  const grid = [];
  for (let y = 0; y < MAP_H; y += 1) grid.push(new Array(MAP_W).fill(T.WALL));

  const carve = (x, y, tile = T.FLOOR) => {
    if (x >= 0 && x < MAP_W && y >= 0 && y < MAP_H) grid[y][x] = tile;
  };
  const rects = REGIONS.map(roomRect);

  // Rooms: floor inside, rock border.
  for (const r of rects) {
    for (let y = r.y0 + 1; y < r.y1; y += 1) {
      for (let x = r.x0 + 1; x < r.x1; x += 1) carve(x, y);
    }
  }
  // Corridors: horizontal between neighbours in a row (1 wide — a choke point),
  // vertical between rows. The 4→5 corridor crosses the chasm: rope or no way over.
  for (let row = 0; row < 3; row += 1) {
    for (let col = 0; col < 2; col += 1) {
      const left = rects[row * 3 + col];
      const right = rects[row * 3 + col + 1];
      const chasm = row === 1 && col === 0;
      for (let x = left.x1; x <= right.x0; x += 1) carve(x, left.cy, chasm ? T.CHASM : T.FLOOR);
    }
  }
  for (let row = 0; row < 2; row += 1) {
    for (let col = 0; col < 3; col += 1) {
      const top = rects[row * 3 + col];
      const bottom = rects[(row + 1) * 3 + col];
      for (let y = top.y1; y <= bottom.y0; y += 1) carve(top.cx, y);
    }
  }

  // Terrain, seeded but placed away from the doors so the pass stays open.
  const r3 = rects[2];
  let placed = 0;
  while (placed < 9) {
    const x = rng.int(r3.x0 + 1, r3.x1 - 1);
    const y = rng.int(r3.y0 + 1, r3.y1 - 1);
    if (y === r3.cy || grid[y][x] !== T.FLOOR) continue;
    carve(x, y, T.BRAMBLE);
    placed += 1;
  }
  const r5 = rects[4];
  for (const [x, y] of [[r5.x0 + 2, r5.cy - 1], [r5.x0 + 2, r5.cy + 1], [r5.x0 + 3, r5.cy]]) carve(x, y, T.CHASM);
  const r8 = rects[7];
  placed = 0;
  while (placed < 10) {
    const x = rng.int(r8.x0 + 1, r8.x1 - 1);
    const y = rng.int(r8.y0 + 1, r8.y1 - 1);
    if (y === r8.cy || x === r8.cx || grid[y][x] !== T.FLOOR) continue;
    carve(x, y, T.ICE);
    placed += 1;
  }

  // The quest: one per seed, never two.
  const questKey = ['relic', 'curse', 'beast'][seed % 3];
  const quest = QUESTS[questKey];

  // Shrines in region 7: four of them, one anchor that weeps black water.
  const r7 = rects[6];
  const shrineSpots = [
    [r7.x0 + 3, r7.y0 + 1],
    [r7.x0 + 13, r7.y0 + 1],
    [r7.x0 + 3, r7.y0 + 5],
    [r7.x0 + 13, r7.y0 + 5],
  ];
  const anchorIndex = rng.int(0, 3);
  const shrines = shrineSpots.map(([x, y], i) => {
    carve(x, y, T.SHRINE);
    return { x, y, anchor: i === anchorIndex, broken: false };
  });

  const items = [];
  const addItem = (kind, id, region, dx, dy, extra = {}) => {
    const r = rects[region - 1];
    items.push({ kind, id, x: r.cx + dx, y: r.cy + dy, taken: false, ...extra });
  };
  // Gear, each placed before the danger it opens.
  addItem('gear', 'rope', 2, -4, 0);
  addItem('gear', 'torch', 2, 4, -1);
  addItem('gear', 'lantern', 4, -3, 1);
  addItem('gear', 'crampons', 7, 5, 0);
  addItem('gear', 'cloak', 6, -4, 1);
  addItem('weapon', 'hatchet', 3, 6, -1);
  addItem('weapon', 'spear', 6, 5, -1);
  addItem('weapon', 'bow', 4, 4, -1);
  addItem('consumable', 'draught', 1, 3, 1);
  addItem('consumable', 'draught', 3, -6, 1);
  addItem('consumable', 'draught', 5, -5, 1);
  addItem('consumable', 'draught', 6, -5, -1);
  addItem('consumable', 'flask', 2, -2, 2);
  addItem('consumable', 'flask', 6, 3, 1);
  addItem('consumable', 'smoke', 4, -5, -1);
  addItem('consumable', 'smoke', 7, -5, 1);
  addItem('consumable', 'food', 1, -3, -1);
  addItem('consumable', 'food', 2, 2, 2);
  addItem('consumable', 'food', 5, 5, -1);
  // The relic: the true Bell on the Summit, a cracked false one in the Pinewood.
  const r9 = rects[8];
  items.push({ kind: 'relic', id: 'bell', x: r9.cx, y: r9.cy - 1, taken: false });
  items.push({ kind: 'false-relic', id: 'cracked-bell', x: rects[1].cx - 1, y: rects[1].cy + 1, taken: false });

  const enemies = [];
  const addEnemy = (kind, region, dx, dy) => {
    const r = rects[region - 1];
    enemies.push({ kind, x: r.cx + dx, y: r.cy + dy, hp: 0, stunned: 0, smokeTurns: 0, foodTarget: null, id: enemies.length });
  };
  addEnemy('bat', 6, -4, -1);
  addEnemy('bat', 6, 4, 1);
  addEnemy('bat', 6, 0, 2);
  addEnemy('goat', 4, -5, 0);
  addEnemy('goat', 4, 5, 1);
  addEnemy('goat', 5, -4, -1);
  addEnemy('goat', 5, 4, 1);
  addEnemy('wolf', 3, -5, -1);
  addEnemy('wolf', 3, 5, 1);
  addEnemy('wolf', 8, -5, 1);
  addEnemy('wolf', 8, 5, -1);
  addEnemy('wolf', 9, -5, 1);
  addEnemy('beast', 9, 0, 1);

  const start = { x: rects[0].cx, y: rects[0].cy };
  return {
    seed, rng, grid, questKey, quest, shrines, anchorIndex,
    items, enemies, start, changed: false,
    // Corridors the rockfall seals on the return, and the shortcut it opens.
    returnChanges: {
      block: [[18, 12], [19, 12], [20, 12], [21, 12], [22, 12], [23, 12], [39, 12], [40, 12], [41, 12], [42, 12], [43, 12], [44, 12]],
      open: [[52, 16], [52, 17], [52, 18], [52, 19], [52, 20], [52, 21], [52, 22]],
    },
  };
}

/** Tile at (x, y); out of bounds is rock. */
export function tileAt(world, x, y) {
  if (x < 0 || x >= MAP_W || y < 0 || y >= MAP_H) return T.WALL;
  return world.grid[y][x];
}

/** Can the player step on (x, y) with this gear? Chasm needs rope, bramble needs torch. */
export function playerPassable(world, x, y, gear) {
  const t = tileAt(world, x, y);
  if (t === T.WALL || t === T.RUBBLE) return false;
  if (t === T.CHASM && !gear.rope) return false;
  if (t === T.BRAMBLE && !gear.torch) return false;
  return true;
}

/** Enemies treat chasm, bramble and rubble as walls; ice and shrines are floor to them. */
export function enemyPassable(world, x, y) {
  const t = tileAt(world, x, y);
  return t !== T.WALL && t !== T.RUBBLE && t !== T.CHASM && t !== T.BRAMBLE;
}

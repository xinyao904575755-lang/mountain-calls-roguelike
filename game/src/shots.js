// shots.js — stages the four screenshots from real play, not a mock-up.
// Each scene runs the real engine forward from a fresh seeded world with a
// deterministic autopilot (BFS through the pass, collecting what it needs),
// so the frame is what a short game really looks like and the same seed
// always gives the same frame.
import { MAP_W, MAP_H } from './config.js';
import { playerPassable } from './world.js';
import { act } from './engine.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const MAX_STEPS = 900;

function key(x, y) {
  return `${x},${y}`;
}

/**
 * BFS path (list of [dx,dy] steps) from the player to the first tile where
 * `isTarget(x, y)` is true, through tiles the player can step on with their
 * current gear and not occupied by a living enemy. Null when unreachable.
 */
function findPath(game, isTarget) {
  const { world, player, gear } = game;
  const start = key(player.x, player.y);
  const prev = new Map([[start, null]]);
  const queue = [[player.x, player.y]];
  while (queue.length > 0) {
    const [x, y] = queue.shift();
    if (isTarget(x, y)) {
      const steps = [];
      let cur = key(x, y);
      while (prev.get(cur)) {
        const [px, py, dx, dy] = prev.get(cur);
        steps.unshift([dx, dy]);
        cur = key(px, py);
      }
      return steps;
    }
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx;
      const ny = y + dy;
      if (nx < 0 || nx >= MAP_W || ny < 0 || ny >= MAP_H) continue;
      if (prev.has(key(nx, ny))) continue;
      if (!playerPassable(world, nx, ny, gear)) continue;
      if (world.grid[ny][nx] === 'T') continue;
      // Foes do NOT block the path: the walk fights whatever stands on its
      // next step. Excluding them makes a goat camping a one-wide pass send
      // the walker on a fifty-step detour through wolf country instead.
      prev.set(key(nx, ny), [x, y, dx, dy]);
      queue.push([nx, ny]);
    }
  }
  return null;
}

/**
 * Walk the BFS path, one engine turn per step. Stops early if the run ends
 * or a step does not land where it should (a foe stepped in the way and the
 * move became a bump, or the way closed): the caller re-plans from there.
 */
function walkPath(game, steps) {
  for (const [dx, dy] of steps) {
    if (game.over) return false;
    const wantX = game.player.x + dx;
    const wantY = game.player.y + dy;
    act(game, { type: 'move', dx, dy });
    if (game.player.x !== wantX || game.player.y !== wantY) return false;
  }
  return !game.over;
}

function adjacentTo(tx, ty) {
  return (x, y) => Math.max(Math.abs(x - tx), Math.abs(y - ty)) === 1;
}

function onTile(tx, ty) {
  return (x, y) => x === tx && y === ty;
}

/**
 * Go to a tile (or beside a target) and stop there. Only fights a foe that
 * stands on the next step of the planned path — walking past a nearby foe
 * is fine, and picking a fight with every adjacent creature gets the runner
 * killed (the Beast guards the Bell; the Bell is the job, not the Beast).
 * Commits to a computed path for several steps: re-planning every single
 * step lets a foe pacing a one-wide pass flip the "shortest" route back and
 * forth forever, and the walk dances in place.
 */
function goTo(game, tx, ty, adjacent = false) {
  let guard = 0;
  let lastDist = Infinity;
  let stall = 0;
  while (guard < MAX_STEPS) {
    guard += 1;
    if (game.over) return false;
    const d = Math.max(Math.abs(game.player.x - tx), Math.abs(game.player.y - ty));
    if (adjacent ? d <= 1 : d === 0) return true;
    if (d < lastDist) {
      lastDist = d;
      stall = 0;
    } else {
      stall += 1;
    }
    // Fight what is beside us — a foe left standing follows and bites every
    // turn — except the Beast when it is not our quest: the Bell is the job,
    // not the Beast, so grab and go. Wolves crowding in get the torch.
    const beside = game.world.enemies.find(
      (e) => e.alive && Math.max(Math.abs(e.x - game.player.x), Math.abs(e.y - game.player.y)) === 1,
    );
    if (beside && !(beside.kind === 'beast' && game.world.questKey !== 'beast')) {
      const wolves = game.world.enemies.filter(
        (e) => e.alive && e.kind === 'wolf' && Math.max(Math.abs(e.x - game.player.x), Math.abs(e.y - game.player.y)) <= 1,
      ).length;
      if (wolves >= 1 && game.gear.torch && game.torchUses > 0 && game.torchActive === 0) {
        act(game, { type: 'use', key: '4' });
      } else {
        act(game, { type: 'move', dx: beside.x - game.player.x, dy: beside.y - game.player.y });
      }
      continue;
    }
    const path = findPath(game, adjacent ? adjacentTo(tx, ty) : onTile(tx, ty));
    if (!path || path.length === 0) return false;
    const [sdx, sdy] = path[0];
    const blocker = game.world.enemies.find(
      (e) => e.alive && e.x === game.player.x + sdx && e.y === game.player.y + sdy,
    );
    if (blocker) {
      // The Beast in a one-wide pass, when it is not our quest, is not a
      // fight: smoke lets us slip past; fire at least hurts it.
      if (blocker.kind === 'beast' && game.world.questKey !== 'beast' && game.inv.smoke > 0) {
        act(game, { type: 'use', key: '3' });
      } else if (blocker.kind === 'beast' && game.world.questKey !== 'beast' && game.inv.flask > 0) {
        game.player.face = [sdx, sdy];
        act(game, { type: 'use', key: '2' });
      } else {
        act(game, { type: 'move', dx: sdx, dy: sdy });
      }
      continue;
    }
    if (stall > 12) {
      // Something is pacing the pass: step toward the nearest foe and clear
      // it instead of dancing, one step at a time.
      const near = game.world.enemies
        .filter((e) => e.alive)
        .sort((a, b) => (Math.abs(a.x - game.player.x) + Math.abs(a.y - game.player.y))
          - (Math.abs(b.x - game.player.x) + Math.abs(b.y - game.player.y)))[0];
      if (!near) return false;
      const p = findPath(game, adjacentTo(near.x, near.y));
      if (!p || p.length === 0) return false;
      walkPath(game, p.slice(0, 1));
      stall = 0;
      lastDist = Infinity;
      continue;
    }
    // Follow this path for a few steps before re-planning.
    if (!walkPath(game, path.slice(0, 6))) {
      if (game.over) return false;
      continue;
    }
  }
  return false;
}

/** Go to an item by kind/id and stand on it (auto-pickup). */
function goToItem(game, kind, id) {
  const item = game.world.items.find((it) => !it.taken && it.kind === kind && (!id || it.id === id));
  if (!item) return false;
  return goTo(game, item.x, item.y);
}

/** Go beside the nearest living enemy of `kind` and stop. */
function goToEnemy(game, kind) {
  let best = null;
  let bestD = Infinity;
  for (const e of game.world.enemies) {
    if (!e.alive || (kind && e.kind !== kind)) continue;
    const d = Math.abs(e.x - game.player.x) + Math.abs(e.y - game.player.y);
    if (d < bestD) {
      bestD = d;
      best = e;
    }
  }
  if (!best) return false;
  // The enemy moves while we walk: re-aim each step until we are adjacent.
  let guard = 0;
  while (guard < MAX_STEPS) {
    guard += 1;
    if (game.over) return false;
    if (!best.alive) return true;
    const d = Math.max(Math.abs(game.player.x - best.x), Math.abs(game.player.y - best.y));
    if (d <= 1) return true;
    const foe = game.world.enemies.find(
      (e) => e.alive && Math.max(Math.abs(e.x - game.player.x), Math.abs(e.y - game.player.y)) === 1,
    );
    if (foe) {
      act(game, { type: 'move', dx: foe.x - game.player.x, dy: foe.y - game.player.y });
      continue;
    }
    const path = findPath(game, adjacentTo(best.x, best.y));
    if (!path || path.length === 0) return false;
    walkPath(game, path.slice(0, 3));
  }
  return false;
}

/** Play the seed's quest through, the way a careful player would. */
function completeQuest(game) {
  const { world } = game;
  goToItem(game, 'gear', 'rope');
  goToItem(game, 'gear', 'torch');
  goToItem(game, 'gear', 'lantern');
  if (game.over) return;
  if (world.questKey === 'relic') {
    goToItem(game, 'weapon', 'spear');
    goToItem(game, 'consumable', 'flask');
    const bell = world.items.find((it) => it.kind === 'relic');
    goTo(game, bell.x, bell.y);
  } else if (world.questKey === 'curse') {
    const anchor = world.shrines.find((s) => s.anchor);
    goTo(game, anchor.x, anchor.y, true);
    act(game, { type: 'use', key: 'x' });
  } else {
    goToItem(game, 'weapon', 'spear');
    const beast = world.enemies.find((e) => e.kind === 'beast');
    let guard = 0;
    while (beast.alive && !game.over && guard < 60) {
      guard += 1;
      const d = Math.max(Math.abs(game.player.x - beast.x), Math.abs(game.player.y - beast.y));
      if (d > 1) {
        if (!goTo(game, beast.x, beast.y, true)) break;
        continue;
      }
      if (game.player.hp <= 6 && game.inv.draught > 0) act(game, { type: 'use', key: '1' });
      else if (game.inv.smoke > 0 && game.player.hp < 14 && beast.hp > 6) act(game, { type: 'use', key: '3' });
      else act(game, { type: 'move', dx: beast.x - game.player.x, dy: beast.y - game.player.y });
    }
  }
}

/**
 * Set `game` to the named scene and return the screen to draw.
 * start: the title over a fresh mountain. encounter: beside a wolf, torch in
 * hand, a real choice on screen. return: quest done, the pass changed, a few
 * steps down the changed road. end: slain by the Beast — the run's outcome.
 */
export function stageShot(name, game) {
  if (name === 'encounter') {
    goToItem(game, 'gear', 'torch');
    goToItem(game, 'gear', 'rope');
    goToEnemy(game, 'wolf');
    return { screen: game.over ? SCREEN_OVER : SCREEN_PLAY };
  }
  if (name === 'return') {
    completeQuest(game);
    if (!game.over && game.questDone) {
      // A few steps down the changed road home.
      let guard = 0;
      while (guard < 6 && !game.over) {
        guard += 1;
        const path = findPath(game, onTile(game.world.start.x, game.world.start.y));
        if (!path || path.length === 0) break;
        walkPath(game, path.slice(0, 1));
      }
    }
    return { screen: game.over ? SCREEN_OVER : SCREEN_PLAY };
  }
  if (name === 'end') {
    // A doomed climb: straight at the Beast with a dagger, no spear.
    const beast = game.world.enemies.find((e) => e.kind === 'beast');
    let guard = 0;
    while (!game.over && beast.alive && guard < 120) {
      guard += 1;
      const d = Math.max(Math.abs(game.player.x - beast.x), Math.abs(game.player.y - beast.y));
      if (d > 1) {
        if (!goTo(game, beast.x, beast.y, true)) break;
        continue;
      }
      act(game, { type: 'move', dx: beast.x - game.player.x, dy: beast.y - game.player.y });
    }
    return { screen: SCREEN_OVER };
  }
  return { screen: SCREEN_TITLE };
}

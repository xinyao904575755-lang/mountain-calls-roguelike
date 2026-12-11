// enemies.js — what the mountain's creatures do on their turn.
// Each kind has one clear behaviour, so an ordinary encounter is a real
// choice: sidestep a charging goat, drive wolves off with fire, let a bat
// come to you, or fall back to a one-wide pass and meet them one at a time.
import { ENEMIES } from './config.js';
import { tileAt, enemyPassable } from './world.js';
import { T } from './config.js';

function dist(ax, ay, bx, by) {
  return Math.max(Math.abs(ax - bx), Math.abs(ay - by));
}

function clearLine(world, ax, ay, bx, by) {
  if (ax === bx) {
    const step = by > ay ? 1 : -1;
    for (let y = ay + step; y !== by; y += step) {
      if (tileAt(world, ax, y) === T.WALL) return false;
    }
    return true;
  }
  if (ay === by) {
    const step = bx > ax ? 1 : -1;
    for (let x = ax + step; x !== bx; x += step) {
      if (tileAt(world, x, ay) === T.WALL) return false;
    }
    return true;
  }
  return false;
}

/** One greedy step toward (tx, ty) that stays passable and unoccupied. */
function stepToward(world, e, tx, ty, occupied) {
  const options = [
    [Math.sign(tx - e.x), 0],
    [0, Math.sign(ty - e.y)],
    [Math.sign(tx - e.x), Math.sign(ty - e.y)],
    [-Math.sign(tx - e.x), 0],
    [0, -Math.sign(ty - e.y)],
  ];
  for (const [dx, dy] of options) {
    if (dx === 0 && dy === 0) continue;
    const nx = e.x + dx;
    const ny = e.y + dy;
    if (enemyPassable(world, nx, ny) && !occupied(nx, ny)) return [nx, ny];
  }
  return [e.x, e.y];
}

function stepAway(world, e, tx, ty, occupied) {
  let best = [e.x, e.y];
  let bestD = dist(e.x, e.y, tx, ty);
  for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
    const nx = e.x + dx;
    const ny = e.y + dy;
    if (!enemyPassable(world, nx, ny) || occupied(nx, ny)) continue;
    if (dist(nx, ny, tx, ty) > bestD) {
      bestD = dist(nx, ny, tx, ty);
      best = [nx, ny];
    }
  }
  return best;
}

/**
 * Move one enemy for its turn. Returns {attacked: bool} when it bites the player.
 * `ctx` carries the world, the player, the rng and the live game state
 * (torchActive, droppedFood, smokeTurns) the AI reads.
 */
export function enemyTurn(world, e, ctx) {
  const def = ENEMIES[e.kind];
  const { player, rng } = ctx;
  const occupied = (x, y) => ctx.enemies.some((o) => o !== e && o.alive && o.x === x && o.y === y);
  if (e.stunned > 0) {
    e.stunned -= 1;
    return { attacked: false };
  }
  if (e.smokeTurns > 0) {
    e.smokeTurns -= 1;
    // Blinded: wander one step at random.
    const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
    const [dx, dy] = rng.pick(dirs);
    if (enemyPassable(world, e.x + dx, e.y + dy) && !occupied(e.x + dx, e.y + dy)) {
      e.x += dx;
      e.y += dy;
    }
    return { attacked: false };
  }
  const d = dist(e.x, e.y, player.x, player.y);
  let nx = e.x;
  let ny = e.y;
  let moves = 1;

  if (e.kind === 'bat') {
    // Erratic: half the time it blunders toward you, half it flutters at random;
    // sometimes it is quick enough to move twice.
    if (d <= 5 && rng.chance(0.5)) [nx, ny] = stepToward(world, e, player.x, player.y, occupied);
    else {
      const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]];
      const [dx, dy] = rng.pick(dirs);
      if (enemyPassable(world, e.x + dx, e.y + dy) && !occupied(e.x + dx, e.y + dy)) {
        nx = e.x + dx;
        ny = e.y + dy;
      }
    }
    if (rng.chance(0.3)) moves = 2;
  } else if (e.kind === 'goat') {
    // Charges in a straight line when you are lined up with it. Sidestep and
    // it slams into the rock behind you and is stunned.
    if ((e.x === player.x || e.y === player.y) && d <= 6 && clearLine(world, e.x, e.y, player.x, player.y)) {
      const dx = Math.sign(player.x - e.x);
      const dy = Math.sign(player.y - e.y);
      let cx = e.x;
      let cy = e.y;
      let slammed = false;
      for (let s = 0; s < 2; s += 1) {
        const tx = cx + dx;
        const ty = cy + dy;
        if (tx === player.x && ty === player.y) break; // reaches you: attack below
        if (!enemyPassable(world, tx, ty) || occupied(tx, ty)) {
          slammed = true;
          break;
        }
        cx = tx;
        cy = ty;
      }
      nx = cx;
      ny = cy;
      if (slammed) e.stunned = 1;
    } else if (d <= 8) {
      [nx, ny] = stepToward(world, e, player.x, player.y, occupied);
    }
  } else if (e.kind === 'wolf') {
    // Fire drives it off; dropped food holds it; otherwise it hunts, and a
    // pack of two beside you hits harder.
    if (ctx.torchActive > 0 && d <= 4) {
      [nx, ny] = stepAway(world, e, player.x, player.y, occupied);
    } else if (ctx.droppedFood && dist(e.x, e.y, ctx.droppedFood.x, ctx.droppedFood.y) <= 5) {
      [nx, ny] = stepToward(world, e, ctx.droppedFood.x, ctx.droppedFood.y, occupied);
      if (nx === ctx.droppedFood.x && ny === ctx.droppedFood.y) {
        e.foodTarget = ctx.droppedFood;
      }
    } else if (d <= 7) {
      [nx, ny] = stepToward(world, e, player.x, player.y, occupied);
    }
  } else if (e.kind === 'wraith') {
    // Slow: it only moves every other turn, but it never loses your scent.
    if (ctx.turn % 2 === 0) [nx, ny] = stepToward(world, e, player.x, player.y, occupied);
  } else if (e.kind === 'beast') {
    if (d <= 8) [nx, ny] = stepToward(world, e, player.x, player.y, occupied);
  }

  for (let m = 0; m < moves; m += 1) {
    if (nx === player.x && ny === player.y) {
      return { attacked: true, dmg: def.dmg };
    }
    e.x = nx;
    e.y = ny;
    // A second bat step re-rolls toward the player.
    if (m === 0 && moves === 2 && e.kind === 'bat' && dist(e.x, e.y, player.x, player.y) <= 5) {
      [nx, ny] = stepToward(world, e, player.x, player.y, occupied);
      if (nx === player.x && ny === player.y) return { attacked: true, dmg: def.dmg };
    }
  }
  return { attacked: false };
}

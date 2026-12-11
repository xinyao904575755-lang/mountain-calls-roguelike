// engine.js — one keyboard turn at a time: the player's action, then the
// mountain answers. Owns HP, gear, inventory, the quest, the changed pass
// on the way back, and how a run ends. Pure logic: no DOM, no input.
import { ENEMIES, WEAPONS, PLAYER_HP, PLAYER_DMG, T } from './config.js';
import { generateWorld, tileAt, playerPassable, regionAt, regionName } from './world.js';
import { enemyTurn } from './enemies.js';

export function createGame(seed) {
  const world = generateWorld(seed);
  for (const e of world.enemies) {
    e.hp = ENEMIES[e.kind].hp;
    e.alive = true;
  }
  const game = {
    world,
    seed,
    player: {
      x: world.start.x, y: world.start.y,
      hp: PLAYER_HP, maxHp: PLAYER_HP,
      weapon: 'dagger', arrows: 6, face: [0, 1],
    },
    gear: {},
    inv: { draught: 0, flask: 0, smoke: 0, food: 0 },
    torchUses: 0,
    torchActive: 0,
    droppedFood: null,
    turn: 0,
    kills: 0,
    regionsVisited: new Set([1]),
    log: [],
    questDone: false,
    changed: false,
    won: false,
    dead: false,
    cause: '',
    over: false,
    outcome: '',
  };
  say(game, `Seed ${seed} — ${world.quest.title}. ${world.quest.goal}`);
  say(game, `Clue: ${world.quest.clue}`);
  return game;
}

export function say(game, text) {
  game.log.push(text);
  if (game.log.length > 40) game.log.shift();
}

export function regionOf(game) {
  return regionAt(game.player.x, game.player.y);
}

export function viewRadius(game) {
  let r = 9;
  if (regionOf(game) === 6 && !game.gear.lantern) r = 3;
  else if (game.gear.lantern) r = 10;
  if (game.changed) r = Math.max(3, r - 2);
  return r;
}

/** The nearest living enemy within `range` of the player, for the tactics panel. */
export function nearestEnemy(game, range = 3) {
  let best = null;
  let bestD = Infinity;
  for (const e of game.world.enemies) {
    if (!e.alive) continue;
    const d = Math.max(Math.abs(e.x - game.player.x), Math.abs(e.y - game.player.y));
    if (d <= range && d < bestD) {
      bestD = d;
      best = e;
    }
  }
  return best ? { enemy: best, dist: bestD } : null;
}

function enemyAt(game, x, y) {
  return game.world.enemies.find((e) => e.alive && e.x === x && e.y === y) || null;
}

function hurtPlayer(game, dmg, cause) {
  game.player.hp -= dmg;
  game.cause = cause;
  if (game.player.hp <= 0) {
    game.player.hp = 0;
    game.dead = true;
    game.over = true;
    game.outcome = `Slain by ${cause}. The mountain keeps you.`;
    say(game, game.outcome);
  }
}

function attackEnemy(game, e, dmg, how) {
  const def = ENEMIES[e.kind];
  let dealt = dmg;
  if (e.kind === 'beast' && game.player.weapon !== 'spear' && how !== 'fire') {
    dealt = 1;
    say(game, `Your ${WEAPONS[game.player.weapon].name} barely scratches the Beast — it fears silver and fire!`);
  }
  if (e.stunned > 0) dealt += 1;
  e.hp -= dealt;
  say(game, `You hit the ${def.name} (${how}) for ${dealt}. ${Math.max(0, e.hp)} HP left.`);
  if (e.hp <= 0) {
    e.alive = false;
    game.kills += 1;
    say(game, `The ${def.name} falls. (${game.kills} slain)`);
    if (e.kind === 'beast') finishQuest(game, 'The Mountain Beast is driven from the Summit!');
  }
}

function finishQuest(game, line) {
  if (game.questDone) return;
  game.questDone = true;
  say(game, line);
  say(game, 'QUEST DONE — now get back to the Trailhead alive.');
  // Catch your breath for the journey home.
  game.player.hp = Math.min(game.player.maxHp, game.player.hp + 4);
  say(game, `You catch your breath. (+4 HP, now ${game.player.hp}/${game.player.maxHp}.)`);
  changePass(game);
}

/** The return journey: rockfall seals the old road, a new way opens, the fog thickens. */
function changePass(game) {
  const { world } = game;
  if (world.changed) return;
  world.changed = true;
  game.changed = true;
  for (const [x, y] of world.returnChanges.block) world.grid[y][x] = T.RUBBLE;
  for (const [x, y] of world.returnChanges.open) world.grid[y][x] = T.FLOOR;
  // Fresh hunger moves into the pass behind you.
  const spots = [[10, 12], [30, 4]];
  for (const [x, y] of spots) {
    world.enemies.push({
      kind: 'wolf', x, y, hp: ENEMIES.wolf.hp, alive: true,
      stunned: 0, smokeTurns: 0, foodTarget: null, id: world.enemies.length,
    });
  }
  say(game, 'THE PASS HAS CHANGED — rockfall seals the old road! A new way opens below the Summit. Fog rolls in.');
}

function pickupTile(game) {
  const { player, world } = game;
  const item = world.items.find((it) => !it.taken && it.x === player.x && it.y === player.y);
  if (!item) return;
  if (item.kind === 'false-relic') {
    say(game, 'A cracked bell lies here. The clue says it is a lie — press G to take it anyway.');
    return;
  }
  item.taken = true;
  if (item.kind === 'gear') {
    game.gear[item.id] = true;
    if (item.id === 'torch') game.torchUses = 5;
    const names = { rope: 'Rope', torch: 'Torch (5 uses)', lantern: 'Lantern', crampons: 'Crampons', cloak: 'Warm Cloak' };
    say(game, `You take the ${names[item.id]}.`);
  } else if (item.kind === 'weapon') {
    // A lesser weapon never silently replaces a better one: stepping on the
    // Bow while carrying the Silver Spear must not disarm you for the Beast.
    if (WEAPONS[item.id].tier <= WEAPONS[game.player.weapon].tier) {
      item.taken = false;
      say(game, `You leave the ${WEAPONS[item.id].name} — your ${WEAPONS[game.player.weapon].name} is better.`);
    } else {
      game.player.weapon = item.id;
      say(game, `You take the ${WEAPONS[item.id].name}.`);
    }
  } else if (item.kind === 'consumable') {
    game.inv[item.id] += 1;
    say(game, `You take a ${item.id === 'draught' ? 'Healing Draught' : item.id === 'flask' ? 'Fire Flask' : item.id === 'smoke' ? 'Smoke Bomb' : 'Trail Food'}.`);
  } else if (item.kind === 'relic') {
    say(game, 'The Sunken Bell rings cold and clear in your hands. It is the true one.');
    finishQuest(game, 'RELIC RECOVERED — the Sunken Bell is yours!');
  }
}

function breakShrine(game) {
  const { player, world } = game;
  // The shrine nearest you; a tie goes to the one you face. (The shrines
  // stand far enough apart that no tile is within reach of two of them.)
  const near = world.shrines
    .filter((s) => !s.broken)
    .map((s) => ({ s, d: Math.max(Math.abs(s.x - player.x), Math.abs(s.y - player.y)) }))
    .filter((o) => o.d <= 1)
    .sort((a, b) => a.d - b.d || ((b.s.x - player.x) * player.face[0] + (b.s.y - player.y) * player.face[1])
      - ((a.s.x - player.x) * player.face[0] + (a.s.y - player.y) * player.face[1]));
  const shrine = near.length > 0 ? near[0].s : null;
  if (!shrine) {
    say(game, 'No shrine within reach.');
    return;
  }
  shrine.broken = true;
  world.grid[shrine.y][shrine.x] = T.FLOOR;
  if (shrine.anchor) {
    say(game, 'The anchor shrine shatters. Black water runs clear — the curse breaks!');
    finishQuest(game, 'CURSE BROKEN — the anchor shrine is dust!');
  } else {
    say(game, 'A false shrine! Something wakes in the stone…');
    world.enemies.push({
      kind: 'wraith', x: shrine.x, y: shrine.y, hp: ENEMIES.wraith.hp, alive: true,
      stunned: 0, smokeTurns: 0, foodTarget: null, id: world.enemies.length,
    });
  }
}

function useRanged(game) {
  const { player } = game;
  const [dx, dy] = player.face;
  if (player.weapon === 'bow') {
    if (player.arrows <= 0) {
      say(game, 'No arrows left.');
      return;
    }
    player.arrows -= 1;
    for (let step = 1; step <= 5; step += 1) {
      const x = player.x + dx * step;
      const y = player.y + dy * step;
      if (tileAt(game.world, x, y) === T.WALL) {
        say(game, 'The arrow clatters off the rock.');
        return;
      }
      const e = enemyAt(game, x, y);
      if (e) {
        attackEnemy(game, e, 2, 'arrow');
        return;
      }
    }
    say(game, 'The arrow flies into the dark.');
  } else if (player.weapon === 'spear') {
    for (let step = 1; step <= 2; step += 1) {
      const e = enemyAt(game, player.x + dx * step, player.y + dy * step);
      if (e) {
        attackEnemy(game, e, 3, 'spear thrust');
        return;
      }
    }
    say(game, 'The spear finds only air.');
  } else {
    say(game, 'You have no reach weapon — find a Spear or a Bow.');
  }
}

function throwFlask(game) {
  if (game.inv.flask <= 0) {
    say(game, 'No Fire Flask to throw.');
    return;
  }
  game.inv.flask -= 1;
  const [dx, dy] = game.player.face;
  const e = enemyAt(game, game.player.x + dx, game.player.y + dy);
  if (e) {
    say(game, 'The flask bursts into flame!');
    attackEnemy(game, e, 3, 'fire');
  } else {
    say(game, 'The flask shatters on the stone, burning nothing.');
  }
}

function afterPlayerAction(game) {
  if (game.over) return;
  game.turn += 1;
  if (game.torchActive > 0) game.torchActive -= 1;
  if (game.droppedFood) {
    game.droppedFood.turns -= 1;
    if (game.droppedFood.turns <= 0) game.droppedFood = null;
  }
  // The Wind Shelf steals heat from the uncloaked.
  if (regionOf(game) === 8 && !game.gear.cloak && game.turn % 12 === 0) {
    say(game, 'The wind on the Shelf bites through you. (-1 HP)');
    hurtPlayer(game, 1, 'the cold wind');
    if (game.over) return;
  }
  // The mountain moves.
  for (const e of game.world.enemies) {
    if (!e.alive || game.over) continue;
    const res = enemyTurn(game.world, e, {
      player: game.player,
      rng: game.world.rng,
      enemies: game.world.enemies,
      turn: game.turn,
      torchActive: game.torchActive,
      droppedFood: game.droppedFood,
    });
    if (res.attacked) {
      const def = ENEMIES[e.kind];
      let dmg = res.dmg;
      if (e.kind === 'wolf') {
        const pack = game.world.enemies.filter((o) => o.alive && o.kind === 'wolf' && Math.max(Math.abs(o.x - game.player.x), Math.abs(o.y - game.player.y)) <= 1).length;
        if (pack >= 2) {
          dmg += 1;
          say(game, `The pack hunts as one! (+1)`);
        }
      }
      say(game, `The ${def.name} hits you for ${dmg}.`);
      hurtPlayer(game, dmg, def.name);
      if (game.over) return;
    }
  }
  // Home again, quest done: the run is won.
  if (game.questDone && game.player.x === game.world.start.x && game.player.y === game.world.start.y) {
    game.won = true;
    game.over = true;
    game.outcome = `VICTORY — ${game.world.quest.title}! You came down the mountain alive.`;
    say(game, game.outcome);
  }
}

/**
 * One player action. `action` is {type:'move',dx,dy} or {type:'wait'} or
 * {type:'use',key} where key is one of 1 2 3 4 5 f x g. Returns false when the
 * action did nothing (no turn passes); true when a turn passed.
 */
export function act(game, action) {
  if (game.over) return false;
  const p = game.player;
  if (action.type === 'move') {
    const { dx, dy } = action;
    p.face = [dx, dy];
    const nx = p.x + dx;
    const ny = p.y + dy;
    const foe = enemyAt(game, nx, ny);
    if (foe) {
      const w = WEAPONS[p.weapon];
      attackEnemy(game, foe, w.dmg, w.name.toLowerCase());
      afterPlayerAction(game);
      return true;
    }
    if (!playerPassable(game.world, nx, ny, game.gear)) {
      const t = tileAt(game.world, nx, ny);
      if (t === T.CHASM) say(game, 'The chasm yawns below. You need a Rope to cross.');
      else if (t === T.BRAMBLE) say(game, 'Thorns bar the way. A Torch would burn them.');
      else if (t === T.RUBBLE) say(game, 'Rockfall. The old road is sealed.');
      else say(game, 'Solid rock.');
      return false;
    }
    p.x = nx;
    p.y = ny;
    // Ice without crampons: you slide one tile further.
    if (tileAt(game.world, p.x, p.y) === T.ICE && !game.gear.crampons) {
      const sx = p.x + dx;
      const sy = p.y + dy;
      if (playerPassable(game.world, sx, sy, game.gear) && !enemyAt(game, sx, sy)) {
        p.x = sx;
        p.y = sy;
        say(game, 'You slide across the ice!');
      }
    }
    // Bramble with a torch: it burns as you pass.
    if (tileAt(game.world, p.x, p.y) === T.BRAMBLE && game.gear.torch && game.torchUses > 0) {
      game.torchUses -= 1;
      game.world.grid[p.y][p.x] = T.FLOOR;
      say(game, 'Your torch burns the bramble away.');
    }
    game.regionsVisited.add(regionAt(p.x, p.y));
    pickupTile(game);
    afterPlayerAction(game);
    return true;
  }
  if (action.type === 'wait') {
    say(game, 'You hold still and listen.');
    afterPlayerAction(game);
    return true;
  }
  if (action.type === 'use') {
    const key = action.key;
    if (key === '1') {
      if (game.inv.draught <= 0) { say(game, 'No Healing Draught.'); return false; }
      game.inv.draught -= 1;
      p.hp = Math.min(p.maxHp, p.hp + 8);
      say(game, `You drink. Warmth spreads. HP ${p.hp}/${p.maxHp}.`);
    } else if (key === '2') {
      throwFlask(game);
    } else if (key === '3') {
      if (game.inv.smoke <= 0) { say(game, 'No Smoke Bomb.'); return false; }
      game.inv.smoke -= 1;
      for (const e of game.world.enemies) if (e.alive) e.smokeTurns = 4;
      say(game, 'Smoke blooms. The mountain loses sight of you.');
    } else if (key === '4') {
      if (!game.gear.torch) { say(game, 'You carry no Torch.'); return false; }
      if (game.torchUses <= 0) { say(game, 'Your torch is spent.'); return false; }
      game.torchUses -= 1;
      game.torchActive = 4; // the same turn's upkeep takes one: 3 turns of fear
      say(game, 'You raise the torch high. The wolves give ground!');
    } else if (key === '5') {
      if (game.inv.food <= 0) { say(game, 'No Trail Food.'); return false; }
      game.inv.food -= 1;
      game.droppedFood = { x: p.x, y: p.y, turns: 4 }; // the same turn's upkeep takes one: 3 turns of distraction
      say(game, 'You drop food and step back. Something hungry notices.');
    } else if (key === 'f') {
      useRanged(game);
    } else if (key === 'x') {
      breakShrine(game);
    } else if (key === 'g') {
      const item = game.world.items.find((it) => !it.taken && it.kind === 'false-relic' && it.x === p.x && it.y === p.y);
      if (!item) { say(game, 'Nothing to take here.'); return false; }
      item.taken = true;
      p.maxHp -= 2;
      p.hp = Math.max(1, p.hp - 2);
      say(game, 'The cracked bell is cold and wrong. Your strength ebbs. (-2 max HP)');
    } else {
      return false;
    }
    afterPlayerAction(game);
    return true;
  }
  return false;
}

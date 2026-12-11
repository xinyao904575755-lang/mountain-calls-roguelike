// render.js — paints the mountain and its panels into the DOM.
// The map is a <pre> of coloured spans; the side panel names the seed,
// the region, the quest, the clue and the gear, so the game reads at a glance
// even when a screenshot is shrunk. Title and end screens are overlays.
import { MAP_W, MAP_H, TILE_COLORS, ENEMIES, WEAPONS, GEAR, CONSUMABLES, CREDITS } from './config.js';
import { tileAt, regionAt, regionName } from './world.js';
import { regionOf, viewRadius, nearestEnemy } from './engine.js';
import { T } from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_OVER = 'over';

function esc(s) {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function hpBar(hp, max) {
  const n = 12;
  const full = Math.round((hp / max) * n);
  return '█'.repeat(full) + '░'.repeat(n - full);
}

export function createRenderer() {
  const mapEl = document.getElementById('map');
  const sideEl = document.getElementById('side');
  const overlayEl = document.getElementById('overlay');
  const statusEl = document.getElementById('status');

  const DIM_COLORS = {
  '#': '#2e2620',
  '.': '#232328',
  '~': '#1d2a3a',
  T: '#1e2e1e',
  I: '#1e2e33',
  X: '#331a1a',
  '&': '#232328',
};

function drawMap(game) {
    const { world, player } = game;
    const radius = viewRadius(game);
    const px = player.x;
    const py = player.y;
    const itemAt = (x, y) => world.items.find((it) => !it.taken && it.x === x && it.y === y);
    const enemyHere = (x, y) => world.enemies.find((e) => e.alive && e.x === x && e.y === y);
    const shrineHere = (x, y) => world.shrines.find((s) => !s.broken && s.x === x && s.y === y);
    const lines = [];
    for (let y = 0; y < MAP_H; y += 1) {
      let line = '';
      for (let x = 0; x < MAP_W; x += 1) {
        const d = Math.max(Math.abs(x - px), Math.abs(y - py));
        if (x === px && y === py) {
          line += '<span style="color:#ffd54f;font-weight:bold">@</span>';
          continue;
        }
        // Beyond sight the mountain is only a rumour: the rock shows, dimly,
        // but no creature, cache or shrine gives itself away.
        if (d > radius) {
          const t = tileAt(world, x, y);
          const glyph = t === T.SHRINE ? '.' : t;
          line += `<span style="color:${DIM_COLORS[t] || '#232328'}">${esc(glyph)}</span>`;
          continue;
        }
        const e = enemyHere(x, y);
        if (e) {
          line += `<span style="color:${ENEMIES[e.kind].color};font-weight:bold">${ENEMIES[e.kind].glyph}</span>`;
          continue;
        }
        const it = itemAt(x, y);
        if (it) {
          const color = it.kind === 'relic' ? '#ffd54f' : it.kind === 'false-relic' ? '#9e9e9e' : it.kind === 'gear' ? '#81d4fa' : it.kind === 'weapon' ? '#ffb74d' : '#a5d6a7';
          const glyph = it.kind === 'relic' || it.kind === 'false-relic' ? '$' : it.kind === 'gear' ? '?' : it.kind === 'weapon' ? '/' : it.kind === 'consumable' && it.id === 'food' ? '%' : '!';
          line += `<span style="color:${color};font-weight:bold">${glyph}</span>`;
          continue;
        }
        if (shrineHere(x, y)) {
          line += '<span style="color:#c678dd;font-weight:bold">&amp;</span>';
          continue;
        }
        const t = tileAt(world, x, y);
        const dim = d > radius - 3;
        const color = TILE_COLORS[t] || '#888';
        line += dim ? `<span style="color:#3a3a42">${esc(t)}</span>` : `<span style="color:${color}">${esc(t)}</span>`;
      }
      lines.push(line);
    }
    mapEl.innerHTML = lines.join('\n');
  }

  function drawSide(game) {
    const { world, player } = game;
    const region = regionOf(game);
    const near = nearestEnemy(game, 3);
    const gearLine = Object.keys(GEAR)
      .map((id) => `${game.gear[id] ? '☑' : '☐'} ${GEAR[id].name}`)
      .join('  ');
    const invLine = `Draught ×${game.inv.draught}  Flask ×${game.inv.flask}  Smoke ×${game.inv.smoke}  Food ×${game.inv.food}  Arrows ×${player.arrows}`;
    let tactics = '';
    if (near && !game.over) {
      const def = ENEMIES[near.enemy.kind];
      const lines = [`ENCOUNTER — ${def.name}  HP ${Math.max(0, near.enemy.hp)}/${def.hp}  (${near.dist === 1 ? 'beside you' : `${near.dist} away`})`];
      lines.push('1 Fight it — bump into it.  F Reach weapon (spear/bow).');
      if (game.gear.torch && game.torchUses > 0) lines.push(`4 Raise torch — wolves give ground (${game.torchUses} uses left).`);
      if (game.inv.food > 0) lines.push('5 Drop food — wolves are distracted, you slip past.');
      if (game.inv.flask > 0) lines.push('2 Throw a Fire Flask — 3 damage, burns the Beast.');
      if (game.inv.smoke > 0) lines.push('3 Smoke Bomb — foes wander blind for 4 turns.');
      lines.push('Or fall back: the passes are one wide — meet them one at a time.');
      tactics = `<div class="panel tactics"><div class="panel-title">TACTICAL CHOICE</div>${lines.map((l) => `<div>${esc(l)}</div>`).join('')}</div>`;
    }
    const changed = game.changed && !game.won
      ? '<div class="panel changed">⚠ THE PASS HAS CHANGED — rockfall seals the old road! A new way opens below the Summit. Fog rolls in; fresh wolves prowl behind you.</div>'
      : '';
    const logLines = game.log.slice(-6).map((l) => `<div>${esc(l)}</div>`).join('');
    sideEl.innerHTML = `
      <div class="panel"><div class="panel-title">SEED ${game.seed} &nbsp;·&nbsp; REGION ${region}/9 — ${esc(regionName(region))} &nbsp;·&nbsp; TURN ${game.turn}</div>
      <div>${esc(regionName(region))} — ${esc(world.quest.title)}</div></div>
      <div class="panel"><div class="panel-title">QUEST — ${esc(world.quest.title)} ${game.questDone ? '✓ DONE — RETURN!' : ''}</div>
      <div>${esc(world.quest.goal)}</div></div>
      <div class="panel"><div class="panel-title">CLUE</div><div>${esc(world.quest.clue)}</div></div>
      <div class="panel"><div class="panel-title">GEAR — what opens the way</div><div>${esc(gearLine)}</div>
      <div>Weapon: ${esc(WEAPONS[player.weapon].name)} &nbsp;·&nbsp; ${esc(invLine)}</div></div>
      <div class="panel"><div class="panel-title">ADVENTURER @</div>
      <div>HP ${player.hp}/${player.maxHp} ${hpBar(player.hp, player.maxHp)} &nbsp;·&nbsp; Slain ${game.kills} &nbsp;·&nbsp; Regions ${game.regionsVisited.size}/9</div></div>
      ${changed}
      ${tactics}
      <div class="panel log"><div class="panel-title">LOG</div>${logLines}</div>`;
  }

  function drawOverlay(game, screen) {
    if (screen === SCREEN_TITLE) {
      overlayEl.style.display = 'flex';
      overlayEl.innerHTML = `<div class="card">
        <pre class="mountain">          /\\
         /  \\      /\\
        / /\\ \\    /  \\
       / /  \\ \\  / /\\ \\
      /_/    \\_\\/ /  \\ \\_
      WHEN THE MOUNTAIN CALLS</pre>
        <div class="card-body">
        <div><b>An original ASCII roguelike.</b> Nine seeded regions, one @ adventurer, one quest per seed.</div>
        <div>Seed <b>${game.seed}</b> — Quest: <b>${esc(game.world.quest.title)}</b></div>
        <div>${esc(game.world.quest.goal)}</div>
        <div class="dim">${esc(game.world.quest.clue)}</div>
        <div><b>Press ENTER to climb.</b> Move: arrows / HJKL · Wait . · Use 1–5, F, X · G take · R new run</div>
        <div class="dim">${esc(CREDITS)}</div>
        </div></div>`;
    } else if (screen === SCREEN_OVER) {
      overlayEl.style.display = 'flex';
      const win = game.won;
      overlayEl.innerHTML = `<div class="card">
        <pre class="mountain">${win ? '  ★  THE SUMMIT LETS YOU GO  ★' : '  ✕  THE MOUNTAIN KEEPS YOU  ✕'}</pre>
        <div class="card-body">
        <div class="big">${esc(game.outcome)}</div>
        <div>Seed ${game.seed} &nbsp;·&nbsp; Quest: ${esc(game.world.quest.title)} — ${game.questDone ? 'done' : 'unfinished'}</div>
        <div>Turns ${game.turn} &nbsp;·&nbsp; Foes slain ${game.kills} &nbsp;·&nbsp; Regions seen ${game.regionsVisited.size}/9 &nbsp;·&nbsp; HP ${game.player.hp}/${game.player.maxHp}</div>
        <div>${game.changed ? 'The pass changed behind you — rockfall, fog, fresh wolves.' : 'The pass never changed: the quest was left undone.'}</div>
        <div><b>Press R for a new run</b> (same seed) or N for a new seed.</div>
        <div class="dim">${esc(CREDITS)}</div>
        </div></div>`;
    } else {
      overlayEl.style.display = 'none';
      overlayEl.innerHTML = '';
    }
  }

  function announce(message) {
    statusEl.textContent = message;
  }

  return {
    draw(game, screen) {
      drawMap(game);
      drawSide(game);
      drawOverlay(game, screen);
    },
    announce,
  };
}

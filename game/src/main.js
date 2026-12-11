// main.js — boot and the one loop. The game runs on keyboard turns:
// ?seed=N fixes the mountain; ?shot=start|encounter|return|end (with
// &seed=N) stages that scene instead of running the loop, paints it twice
// and sets window.__shotReady for a screenshot.
import { createGame, act } from './engine.js';
import { createRenderer, SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { createInput, ACTION_CONFIRM, ACTION_RESTART, ACTION_NEW_SEED } from './input.js';
import { stageShot } from './shots.js';

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

let game = createGame(seed);
let screen = SCREEN_TITLE;
const renderer = createRenderer();

function redraw() {
  renderer.draw(game, screen);
}

function startGame() {
  screen = SCREEN_PLAY;
  renderer.announce(`Playing. Seed ${game.seed}. ${game.world.quest.title}.`);
  redraw();
}

function restart(sameSeed) {
  game = createGame(sameSeed ? game.seed : Math.floor(Math.random() * 4294967296));
  screen = SCREEN_PLAY;
  renderer.announce(`New run. Seed ${game.seed}.`);
  redraw();
}

function runShot(name) {
  const scene = stageShot(name, game);
  screen = scene.screen;
  let painted = 0;
  function paint() {
    redraw();
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  createInput(
    (action) => {
      if (screen !== SCREEN_PLAY) return;
      if (act(game, action)) {
        if (game.over) {
          screen = SCREEN_OVER;
          renderer.announce(game.outcome);
        }
        redraw();
      }
    },
    (flag) => {
      if (flag & ACTION_CONFIRM && (screen === SCREEN_TITLE || screen === SCREEN_OVER)) {
        if (screen === SCREEN_TITLE) startGame();
        else restart(true);
      } else if (flag & ACTION_RESTART) {
        restart(true);
      } else if (flag & ACTION_NEW_SEED) {
        restart(false);
      }
    },
  );
  renderer.announce('When the Mountain Calls. Press Enter to climb.');
  redraw();
}

if (shot) runShot(shot);
else runGame();

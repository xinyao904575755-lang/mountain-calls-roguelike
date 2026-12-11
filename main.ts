// main.ts — the entry program (Node 22, standard library only).
// It hands the game in: copies game/ (the game as static files, no build
// step: game/index.html opens in desktop Chrome and plays with no network
// request) and screenshots/ (4 JPEG screenshots of the game, the first by
// name the cover) to /output, and writes /output/dossier.json with
// buildDossier from make.fun's game library (vendor/makefun-game.ts).
// Run it locally with MAKEFUN_OUTPUT_DIR set:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

// The gate's own caps (from the kit's competition bundle): the dossier's
// source text is capped at 160 KiB, at most 4 screenshots of 256 KiB each,
// game/ at most 993 files and 48 MiB, every game path at most 1000 bytes.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

try {
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
  console.log(`dossier written to ${join(out, 'dossier.json')}`);
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  console.error(`main.ts: no dossier.json written: ${err.message}`);
  process.exitCode = 1;
}

// Self-check what the gate will look for: the page, and 3 to 4 screenshots.
if (process.exitCode !== 1) {
  const problems: string[] = [];
  const index = join(out, 'game', 'index.html');
  if (!existsSync(index) || !statSync(index).isFile()) problems.push('game/index.html is missing');
  const shots = existsSync(join(out, 'screenshots'))
    ? readdirSync(join(out, 'screenshots')).filter((n) => !n.startsWith('.'))
    : [];
  if (shots.length < 3 || shots.length > 4) problems.push(`screenshots/ holds ${shots.length} images (need 3 or 4)`);
  for (const name of shots) {
    const bytes = statSync(join(out, 'screenshots', name)).size;
    if (bytes > 262144) problems.push(`screenshots/${name} is ${bytes} bytes (max 262144)`);
  }
  if (problems.length > 0) {
    for (const p of problems) console.error(`main.ts: ${p}`);
    process.exitCode = 1;
  } else {
    console.log(`self-check ok: game/index.html + ${shots.length} screenshots (${shots.join(', ')})`);
  }
}

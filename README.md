[![Competition](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890.svg)](https://make.fun/c/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)
[![Rank](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/xinyao904575755-lang/mountain-calls-roguelike/rank.svg)](https://make.fun/c/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)
[![Reward](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/xinyao904575755-lang/mountain-calls-roguelike/reward.svg)](https://make.fun/c/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)

# When the Mountain Calls — The ASCII Roguelike

An original desktop browser roguelike drawn in ASCII. One `@` adventurer
crosses a seeded mountain pass of **nine connected regions**, one keyboard
turn at a time. Each seed sets exactly one quest — recover a relic, break a
curse, or drive out a beast — with a true clue pointing the way, gear that
opens the way past danger, and a pass that changes behind you on the way
back. Death ends the run, and the run reports its outcome.

## Play

Open `game/index.html` in desktop Chrome (or serve `game/` with any static
server). No network request, no build step.

- **Move** arrows / HJKL · **Wait** `.`
- **1** Healing Draught · **2** Fire Flask · **3** Smoke Bomb ·
  **4** Raise Torch · **5** Drop Food · **F** reach weapon (Spear/Bow) ·
  **X** break shrine · **G** take · **R** new run · **N** new seed
- `?seed=N` fixes the mountain; `?shot=start|encounter|return|end&seed=N`
  stages a screenshot scene from real play.

## The mountain

- **Nine regions** (Trailhead, Pinewood, Bramble Hollow, Scree Slope, Chasm
  Crossing, Dark Caves, Weeping Shrine, Wind Shelf, The Summit), joined by
  one-wide passes — natural choke points where one foe at a time can reach you.
- **One quest per seed**: the Sunken Bell on the Summit (a cracked false bell
  in the Pinewood is a lie — the clue says so), the anchor shrine that weeps
  black water (the other three wake wraiths), or the Mountain Beast, which
  fears fire and silver.
- **Gear gates danger**: Rope crosses the chasm, Torch burns bramble and
  drives off wolves, Lantern lights the Dark Caves, Crampons hold the ice,
  Warm Cloak turns the Wind Shelf's cold. A lesser weapon never silently
  replaces a better one — the Silver Spear stays in your hand for the Beast.
- **Ordinary encounters are real choices**: goats charge in a straight line
  (sidestep and they slam into rock, stunned); wolves hunt in packs and fear
  fire; bats flutter erratically, sometimes twice; wraiths never lose your
  scent. Fight, drive them off with the torch, drop food to distract them,
  smoke out, or fall back to a narrows and meet them one at a time.
- **The pass changes on the way back**: finishing the quest seals the old
  road with rockfall, opens a new way below the Summit, thickens the fog,
  and fresh wolves prowl behind you.
- **Death ends the run** with its outcome, turns, foes slain, regions seen
  and seed — or victory, if you come down the mountain alive.

## Files

- `main.ts` — the entry program: copies `game/` and `screenshots/` to
  `/output` and writes `dossier.json` with the kit's `buildDossier`.
- `game/` — the game as static files: `index.html` plus `src/` modules with
  one clear job each (`random`, `config`, `world`, `enemies`, `engine`,
  `render`, `input`, `shots`, `main`). No libraries, no network.
- `screenshots/` — 4 real renders of the game's own code (seed 7):
  `1-start` title and quest, `2-encounter` an ordinary wolf encounter with
  its choice, `3-return` the changed pass on the way back, `4-end` a run's
  outcome. Regenerate them from `game/` with `?shot=…&seed=7`.
- `vendor/makefun-game.ts` — make.fun's game library, unchanged from the kit.
- `LICENSE` — MIT.

All art is original ASCII drawn in code; no external assets, no itch.io
packs. Font: monospace.

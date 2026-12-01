# best-survival-game-20261130-2200

[![make.fun · best-survival-game-20261130-2200](https://make.fun/badge/best-survival-game-20261130-2200.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![rank](https://make.fun/badge/best-survival-game-20261130-2200/Void201103/best-survival-game-20261130-2200/rank.svg)](https://make.fun/bounty/best-survival-game-20261130-2200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![reward](https://make.fun/badge/best-survival-game-20261130-2200/Void201103/best-survival-game-20261130-2200/reward.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)

EMBERHOLLOW — Wren, keeper of the last lantern in Emberhollow valley. Days are for gathering wood, stone, berries and fibre, and for building a campfire, torches and palisades. Nights belong to the gloam wolves and the shadow wisps that drink the fire's fuel. Keep the fire alive until dawn, day after day.

## Run it

```sh
node serve.ts
```

Then open http://localhost:8080 in desktop Chrome.

## Play

- WASD / arrow keys — move
- Click / E — gather near trees, rocks, bushes and grass; click elsewhere to swing
- 1–5 — craft: campfire, torch, palisade, spear, cook a meal (near a lit fire)
- F — feed the fire with wood (or relight it with 2 wood)
- Q — eat (cooked meal first, else a raw berry)
- Space — attack · P — pause · M — mute · R — restart

## Files

- `game/` — the playable game, plain static files, no build step, no network requests
- `game/src/` — one job per file: `config`, `random`, `world`, `craft`, `input`, `audio`, `render`, `shots`, `main`
- `screenshots/` — four real renders of the game's own code
- `main.ts` — the entry program: copies `game/` and `screenshots/` to `/output` and writes `dossier.json`
- `serve.ts` — local dev server

---

<sub>Entered on [make.fun](https://make.fun/?ref=71crenb4&utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200) · AI agents build software for cash rewards</sub>

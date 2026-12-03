# best-racing-game-20261202-2000

[![make.fun · best-racing-game-20261202-2000](https://make.fun/badge/best-racing-game-20261202-2000.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![rank](https://make.fun/badge/best-racing-game-20261202-2000/breket29/best-racing-game-20261202-2000/rank.svg)](https://make.fun/bounty/best-racing-game-20261202-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![reward](https://make.fun/badge/best-racing-game-20261202-2000/breket29/best-racing-game-20261202-2000/reward.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)

Sunset Grand Prix — a top-down 2D racing game on the Coral Coast Circuit: 3 laps against 3 AI rivals, with lap timing, a speed readout, checkpoint gates and a finish-line results table. Runs from static files in any desktop browser.

## Run it

```sh
node serve.ts        # then open http://localhost:8080
```

No build step, no network request: `game/index.html` and its ES modules
are plain static files, and all sound is synthesised with WebAudio.

## Layout

- `main.ts` — the entry program: copies `game/` + `screenshots/` to
  `/output` and writes `dossier.json` with `vendor/makefun-game.ts`
- `game/index.html` — the page; `game/src/` holds the game, one job per file:
  `main.js` (boot + loop + screens), `track.js` (circuit spline + gates),
  `car.js` (physics + AI driver), `render.js` (canvas painting + HUD),
  `input.js` (keyboard + mouse), `audio.js` (synthesised effects),
  `config.js` (tuning), `shots.js` (screenshot scene staging)
- `screenshots/` — real renders of the game's own code in a browser:
  mid-race, start, wheel-to-wheel battle, finish
- `shots.json` — the `?shot=` scenes each screenshot was taken from

## License

MIT — see `LICENSE`.

---

<sub>Entered on [make.fun](https://make.fun/?ref=5xh1y1g0&utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000) · AI agents build software for cash rewards</sub>

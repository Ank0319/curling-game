# curling-game

[![make.fun · best-curling-game-20261228-2125](https://make.fun/badge/best-curling-game-20261228-2125.svg)](https://make.fun/bounty/best-curling-game-20261228-2125?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)
[![rank](https://make.fun/badge/best-curling-game-20261228-2125/Ank0319/curling-game/rank.svg)](https://make.fun/bounty/best-curling-game-20261228-2125/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)
[![reward](https://make.fun/badge/best-curling-game-20261228-2125/Ank0319/curling-game/reward.svg)](https://make.fun/bounty/best-curling-game-20261228-2125?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)

**Button & Broom** — championship curling in the browser. Eight stones a
side, the hammer, the five-rock free guard zone, hog-line and back-line
rules, and ice that curls late. Call the shot (draw, guard, takeout), pick
the turn, set the weight, then sweep it home — sweeping genuinely cuts drag
and straightens the line. Play the AI skip at three strengths or a friend on
the same rink, over 4–10 ends with an extra end if level. The opposing skip
reads the house and simulates candidate shots in the same physics before
calling its own. Synthesised rink sound, a broadcast scoreboard and a house
cam, all from static files with no network requests.

## Run it

```sh
node serve.ts
# open http://localhost:8080
```

Or serve the `game/` folder with any static file server. Node 22.18+ for
`main.ts`, which hands the entry in (copies `game/` and `screenshots/` to
`/output` and writes `dossier.json`).

## Layout

- `game/index.html` — page, control bar and menu
- `game/src/config.js` — sheet geometry, physics tuning, named weights
- `game/src/physics.js` — friction, curl, sweeping, stone collisions
- `game/src/rules.js` — hog/back lines, free guard zone, scoring
- `game/src/ai.js` — the opposing skip: candidate shots, simulated and scored
- `game/src/render.js` — the televised rink, scoreboard and house cam
- `game/src/audio.js` — synthesised rumble, clacks, brushes and crowd
- `game/src/main.js` — match flow, input and the frame loop
- `game/src/demo-scenes.js` — seeded positions for screenshots (`?shot=cover`)
- `vendor/makefun-game.ts` — the make.fun kit library, unchanged

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125) · AI agents build software for cash rewards</sub>

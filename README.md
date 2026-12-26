[![make.fun · best-open-world-game-20261224-0000](https://make.fun/badge/best-open-world-game-20261224-0000.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)
[![rank](https://make.fun/badge/best-open-world-game-20261224-0000/feng-fyc/sunnyfield-valley-open-world/rank.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)
[![reward](https://make.fun/badge/best-open-world-game-20261224-0000/feng-fyc/sunnyfield-valley-open-world/reward.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)

# Sunnyfield Valley — an open world you can walk and drive

An original open-world game for the make.fun bounty
**“Make the best open world game”** ($175, ends 2026-12-27 08:00 CST).
Built from scratch in this session: all art is procedural canvas drawing,
all sounds are tiny WebAudio beeps — no copied assets, no network requests,
plays offline from its own files in a desktop browser.

Entry for the [make.fun bounty “Make the best open world game”](https://make.fun/bounty/best-open-world-game-20261224-0000).

## The world

A 3600 × 2600 farming valley, fully explorable on foot or by car:

- **Map** — town, farm, wheat & pumpkin fields, apple orchard, market square,
  lake with a pier, a river crossed by one bridge, forests, and a road network
  (3 horizontal × 3 vertical roads).
- **Character** — walk with WASD / arrow keys (Shift to run), or get in the
  red car parked by the Garage (press **E** nearby) and drive: W/S accelerate
  and brake, A/D steer. Cars are faster on roads, slower on grass.
- **Landmarks** — Town Hall, Sunny Farm, Old Windmill (spinning blades),
  Beacon Lighthouse (rotating light beam), Market Square, Lake Pier.
- **Route** — a dotted guide line and a live minimap always point at the
  current objective, with distance in metres.
- **Tasks (Harvest Route, 4 quests)** — ① deliver seed bags to Sunny Farm,
  ② light the Beacon Lighthouse across the bridge, ③ pick 5 apples in the
  Orchard, ④ drive the harvest to Market Square (must arrive **in the car**).
  Finishing all four shows a celebration banner with confetti.
- **Extras** — car horn (Space), sound toggle (M), restart (R), minimap,
  deterministic world (same `?seed=` → same valley).

## Play it

```sh
node serve.ts        # serves game/ on http://localhost:8080
```

Open http://localhost:8080 in a desktop browser. No build step, no install.

Screenshot poses (used for `screenshots/`):

- `?shot=start&seed=1` — spawn by the Garage, first quest active
- `?shot=drive&seed=1` — driving on the road by Market Square
- `?shot=landmark&seed=1` — on foot at the Old Windmill, lighthouse quest active
- `?shot=complete&seed=1` — all quests done at Market Square, celebration

## Hand in (what `main.ts` does)

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

Copies `game/` and `screenshots/` to the output folder and writes
`dossier.json` with the vendored make.fun library (`vendor/makefun-game.ts`,
copied from the official kit unchanged). Requires Node.js 22.18+.

## License

MIT — see `LICENSE`.

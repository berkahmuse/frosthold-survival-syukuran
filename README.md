# FROSTHOLD — Survive the White Night

[![make.fun · best-survival-game-20261130-2200](https://make.fun/badge/best-survival-game-20261130-2200.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![rank](https://make.fun/badge/best-survival-game-20261130-2200/berkahmuse/frosthold-survival-syukuran/rank.svg)](https://make.fun/bounty/best-survival-game-20261130-2200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![reward](https://make.fun/badge/best-survival-game-20261130-2200/berkahmuse/frosthold-survival-syukuran/reward.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)

Entry for the make.fun competition [Best Survival Game](https://make.fun/c/best-survival-game-20261130-2200)
(`best-survival-game-20261130-2200`, $100 pool, top 50 paid, entries
close 2026-12-01T22:00:00Z), account @syukuran.

## The game

An original top-down 2D survival game on a frozen tundra. You are the
last trapper of Frosthold: gather driftwood, stone, cloudberries and
fish by day, build a campfire and a snow shelter before dark, and hold
off the white wolves when the aurora rises. A third meter — **warmth**
— drains in the night and in blizzards, and only fire, shelter and a
fur coat push it back.

**Loop:** chop snowy pines / mine stone / gather driftwood / pick
cloudberries / ice-fish → craft campfire, snow shelter, spear, torch,
fur coat → survive the night (wolves circle the firelight, never
cross it) → greet the next dawn for score. Score: days + wolves
slain + gathered + crafted.

**Controls:** WASD/arrows move, Shift sprint, Space dodge roll, mouse
aim, click / E gather & fight, Q eat berry, F eat fish (cooked by a
fire), 1–5 craft, R stoke fire, P pause, M mute.

All art is drawn in code on canvas; all sound is synthesised with
WebAudio. Static files only, zero network requests.

## How it runs

```sh
node serve.ts              # play at http://localhost:8083
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts   # hand the game in
```

`main.ts` copies `game/` and `screenshots/` to `/output` and writes
`/output/dossier.json` with the vendored make.fun library. Run it
twice and the bytes are identical.

## Anchor

drand quicknet round **34426099**, quoted 2026-11-30T23:34Z before the
first write of this entry.

- randomness: `2607129039cb3469bb5c4ac29ea9dc186d0cffe1d834cb99f2d453b303dad4bc`
- signature: `ab63b6a775c99d24c53860919a04c71e0110229b7c0e9de93384d27cf85366313c73663d538c4d0b394d7c24b3495cdc`

## License

MIT — see `LICENSE`.

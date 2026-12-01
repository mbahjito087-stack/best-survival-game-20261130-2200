# Emberfall — Survive the Ashen Vale

[![make.fun](https://make.fun/badge/best-survival-game-20261130-2200.svg)](https://make.fun/bounty/best-survival-game-20261130-2200)
[![rank](https://make.fun/badge/best-survival-game-20261130-2200/mbahjito087-stack/best-survival-game-20261130-2200/rank.svg)](https://make.fun/bounty/best-survival-game-20261130-2200)
[![reward](https://make.fun/badge/best-survival-game-20261130-2200/mbahjito087-stack/best-survival-game-20261130-2200/reward.svg)](https://make.fun/bounty/best-survival-game-20261130-2200)

A complete, polished browser survival game. You are the ember-keeper of a
vale where the light is dying. Gather by day, build by night, and do not
let the cold — or the shadow wolves — take you.

## Play

Open `game/index.html` in a desktop browser, or serve it locally:

```
node serve.ts
# then open http://localhost:8080
```

## Controls

| Input | Action |
| --- | --- |
| WASD / arrows | Move (Shift to sprint) |
| Mouse click | Walk there — or gather / swing when something is near |
| E or Space | Gather the nearest node / swing the axe |
| Q | Eat berries (a cooked meal by a campfire heals more) |
| 1 | Build a campfire — 5 wood, 3 stone |
| 2 | Craft a torch — 2 wood, 1 fiber |
| 3 | Build a shelter — 8 wood, 4 fiber |
| R | Try again after the vale claims you |

## Survive

- **Day** (90 seconds a day): chop pines for wood, mine boulders for
  stone, pick berry bushes for food, cut flax for fiber. Berry bushes
  regrow.
- **Night**: shadow wolves hunt in packs. They shy away from firelight.
  Without a campfire or a torch, the cold drains your health.
- **Hunger** drains as you work and faster when you sprint. Starving
  drains health. Eat berries; eat them by a campfire for a cooked meal.
- **Shelter** slowly mends your wounds while you stand near it.
- Campfires burn down after a while — rekindle them with 2 wood (E).

## Score

Days survived × 100, gathering × 2, each wolf repelled × 25, each pelt
× 10, each structure built × 50. The game ends when your health reaches
zero; the final tally is shown on the game-over screen.

## Tech

Plain ES modules and Canvas 2D — no libraries, no network requests, no
assets to download. All sound is synthesized live with WebAudio. The
world is seeded (`?seed=`), so a world, a night and a screenshot can be
reproduced exactly. Screenshots are staged deterministically with
`?shot=start|day|night|build`.

## Files

- `game/index.html` — the page
- `game/src/main.js` — game loop and state
- `game/src/render.js` — all drawing, lighting and HUD
- `game/src/world.js` — seeded terrain and the day/night cycle
- `game/src/player.js` — movement, hunger, warmth, gathering
- `game/src/creatures.js` — the shadow wolves
- `game/src/crafting.js` — campfire, torch, shelter
- `game/src/audio.js` — synthesized sound
- `game/src/input.js` — keyboard and mouse
- `game/src/shots.js` — deterministic screenshot staging
- `game/src/config.js` — every tunable number
- `game/src/random.js` — seeded random
- `main.ts` — hands the entry in (copies game/ + screenshots/, writes
  dossier.json)
- `serve.ts` — tiny local static server for development

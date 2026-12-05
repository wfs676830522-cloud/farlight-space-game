# FARLIGHT — Deep Survey of the Aurel System

[![make.fun · best-space-exploration-game-20261204-1200](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/wfs676830522-cloud/farlight-space-game/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/wfs676830522-cloud/farlight-space-game/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)

A complete, original space exploration game that plays offline in a desktop
browser from its own static files. Fly a survey ship through the Aurel
system, scan six worlds, mine what they hide, sell the cargo at Haven
Station, and bring the survey home before the fuel — or the hull — runs out.

## Play

- **W / ↑** thrust (burns fuel) · **A / D / ← / →** steer · **S / ↓** brake
- **E** hold to mine a nearby world or asteroid (slow down first)
- **Q** scan a nearby world (reveals its deposits in the log)
- **Click** a world on the map to set course — the autopilot flies you there
- **Dock at Haven** (fly close and slow) to refuel, refine He-3 into fuel,
  sell cargo and repair the hull: **F** refuel · **R** refine · **G** sell ·
  **H** repair · **T** rescue tug when stranded out of fuel. **R** also works
  anywhere as crude emergency refining (He-3 → fuel at 3:1, worse than
  Haven's 5:1) — it saves a ship that would otherwise drift.
- **P** pause · **Space** start / play again

Win by scanning all six worlds (Cinder, Thessa, Kryos, Pyre, Nadir and the
derelict SS Meridian) and docking at Haven. Lose the ship to the rocks, the
sun's corona, or an empty tank far from home.

## Run it

```
node serve.ts
# open http://localhost:8080
```

## Hand it in

```
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

Screenshots are staged by the game itself (`?shot=start|play|survey|end`
with `&seed=7`); see `shots.json`.

# Counter Strafe Trainer

A Windows app for practising counter strafing. Strafe with A or D, stop, and shoot. Scenarios cover short and long peeks, hidden spots, two enemies, enemies who peek you, and a mix. There is also a step by step tutorial, a simple left and right practice, and a 3 by 3 aim grid. Each shot is timed in milliseconds. It is an unofficial fan project and is not connected to Riot Games.

## Install

[Download the installer](https://github.com/seboarton-cmyk/counter-strafe-trainer/raw/main/download/Counter-Strafe-Trainer-Setup.exe) and open it. The app isn't signed, so Windows may ask you to choose "More info", then "Run anyway".

## Where the numbers come from

| Number | Value | Source |
| --- | --- | --- |
| Run speed, Phantom and Vandal | 5.4 m/s | [Valorant wiki](https://wiki.playvalorant.com/en-us/Vandal) |
| Accurate below | 27.5% of run speed | [Patch 3.0 notes](https://playvalorant.com/en-gb/news/game-updates/valorant-patch-notes-3-0) |
| Counter strafe to 61%, 25% and 0% speed | 55, 104, 160 ms | Riot developer test, 2020, [copied by a developer post tracker](https://devtrackers.gg/valorant/p/f29d0021-walking-running-accuracy-too-high) |
| Letting go to 61%, 25% and 0% speed | 65, 110, 170 ms | Same test |
| Walking speed (Shift) | 61% of run speed | Same test |
| Time to reach full speed | 264 ms | Estimate. No published figure found. Adjustable in the menu |

The movement code is in `app/model.js`.

## Build

```
npm install
npm start           # run it
npm test            # check the movement timings
npm run unpacked    # build the Windows app
npm run installer   # needs NSIS (makensis)
```

## Put out an update

1. Change the files in `app/`.
2. Run `npm run release -- 1.2.0` with the new version number. This rewrites `update.json`.
3. Commit and push everything to `main`.

Installed apps check `update.json` when they open and show an Update button. This needs the repository to be public. Changes in `shell/` need a new installer: raise `SHELL` in `shell/updater.cjs` and `shell` in `release.mjs`, then build the installer again.

## Copyright

Copyright (c) 2026 seboarton-cmyk. All rights reserved. See [LICENSE](LICENSE) and [THIRD-PARTY.md](THIRD-PARTY.md).

## Maps and graphics

Six original maps (Practice yard, Sandstone market, Frozen harbour, Canal town, Rooftops at dusk, Jungle ruins) or a random one. None of them copies a real game map. **Settings > Graphics** switches between full graphics (planar reflections, volumetric fog, bloom, color grading) and a fast setting. Automatic picks the fast one if full graphics can't keep up.

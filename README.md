# Counter Strafe Trainer

A Windows app for practising counter strafing. Peek from the pillar with A or D, stop, and shoot. Each shot is timed in milliseconds. It is an unofficial fan project and is not connected to Riot Games.

## Install

Open `Counter-Strafe-Trainer-Setup.exe`. It is too big to keep in this repository, so build it with the steps below or get it from the Releases page if one has been published. The app isn't signed, so Windows may ask you to choose "More info", then "Run anyway".

## Where the numbers come from

| Number | Value | Source |
| --- | --- | --- |
| Run speed, Phantom and Vandal | 5.4 m/s | [Valorant wiki](https://wiki.playvalorant.com/en-us/Vandal) |
| Accurate below | 27.5% of run speed | [Patch 3.0 notes](https://playvalorant.com/en-gb/news/game-updates/valorant-patch-notes-3-0) |
| Counter strafe to 61%, 25% and 0% speed | 55, 104, 160 ms | Riot developer test, 2020, [reported second-hand](https://turbosmurfs.gg/article/how-to-improve-aim-in-valorant) |
| Letting go to 61%, 25% and 0% speed | 65, 110, 170 ms | Same test |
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

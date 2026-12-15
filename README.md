# Disc Golf

A 3D disc golf game for the browser, built with Three.js. Eight 9-hole courses
(72 holes), a guided tutorial, and full flight physics: disc choice, aim,
disc angle, throw angle and a hold-and-release power meter.

## Play

- **Double-click `Rebuild and Play.bat`** (Windows). It builds `Disc Golf.html`
  one folder up and opens it. That file is the whole game; it runs from disk
  with no server.
- Or run `npm start` (needs Node.js), which builds the same file and serves the
  game at http://127.0.0.1:8788.

## Develop

| Command | What it does |
| --- | --- |
| `npm run serve` | Live dev server on port 8788 (refresh to see edits) |
| `npm run playtest` | Dev server with the playtest panel open |
| `npm test` | Course layout, flight physics, music and platform tests |
| `npm run build:single` | Builds the one-file `Disc Golf.html` |
| `npm run build:wavedash` | Builds `dist/` and the Wavedash upload zip |

In game, press <kbd>`</kbd> for the playtest panel (jump to any hole, putt
tests, wind). Quick-start links work too: `/?course=brook&hole=3&skip`.

## Layout

- `src/` game modules: `game.js` (loop, UI, input), `world.js` (scenery),
  `course.js` (hole layouts), `flight.js` (disc physics), `music.js`,
  `platform.js` (save data and the Wavedash SDK adapter)
- `vendor/three.module.js` Three.js 0.170
- `fonts/` bundled fonts for the offline build (SIL Open Font License)
- `scripts/` build scripts; `test/` tests; `wavedash-submission/` store art

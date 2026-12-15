// The aim preview steps in coarse visible segments while the live flight steps
// finely. stepFlight subdivides internally so both walk the same trajectory --
// otherwise the line the player aims along is not the flight they get.
import { createFlight, stepFlight, MAX_SUBSTEP } from '../src/flight.js';

function land(dt, opts) {
  const f = createFlight({ y: 1.4, dist: 130, ...opts });
  for (let i = 0; i < 200000; i++) if (stepFlight(f, dt) === 'stop') break;
  return f.pos;
}

const cases = [
  { name: 'drive p88 l13 hyz-6', power: 88, loftDeg: 13, hyzerDeg: -6 },
  { name: 'flat p100 l14', power: 100, loftDeg: 14, hyzerDeg: 0 },
  { name: 'lob p100 l45', power: 100, loftDeg: 45, hyzerDeg: 0 },
  { name: 'anny p80 l14 +20', power: 80, loftDeg: 14, hyzerDeg: 20 },
];

// Rates the game actually calls stepFlight at: preview line, carry estimate,
// power solver, and the live flight loop.
const rates = [1 / 26, 1 / 30, 1 / 60, 1 / 125];

let worstSpread = 0;
let worstError = 0;
console.log('case                    spread   vs fine');
for (const c of cases) {
  const fine = land(1 / 4000, c);
  const pts = rates.map((dt) => land(dt, c));
  let spread = 0;
  for (const a of pts)
    for (const b of pts) spread = Math.max(spread, Math.hypot(a.x - b.x, a.z - b.z));
  const err = Math.max(...pts.map((p) => Math.hypot(p.x - fine.x, p.z - fine.z)));
  worstSpread = Math.max(worstSpread, spread);
  worstError = Math.max(worstError, err);
  console.log(c.name.padEnd(22) + `${spread.toFixed(3)} m`.padStart(9) + `${err.toFixed(2)} m`.padStart(10));
}

console.log(`\ncaller step rate changes the landing point by at most ${worstSpread.toFixed(3)} m`);
console.log(`absolute error at the ${(1 / MAX_SUBSTEP).toFixed(0)} Hz substep floor: ${worstError.toFixed(2)} m`);

let failed = 0;
if (worstSpread > 0.15) {
  console.error('FAIL preview and live flight disagree');
  failed = 1;
}
if (worstError > 0.9) {
  console.error('FAIL integration error at the substep floor is too high');
  failed = 1;
}
if (failed) process.exit(1);
console.log('ok every caller walks the same trajectory');

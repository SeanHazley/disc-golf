// Carry as a function of release speed, used to check that each power bucket
// in speedFor can actually cover the range it is selected for.
import { createFlight, stepFlight, speedFor } from '../src/flight.js';

function carryFor(speed, loftDeg, y0 = 1.4) {
  const f = createFlight({ y: y0, loftDeg, power: 58, dist: 80 });
  const sp = Math.hypot(f.vel.x, f.vel.y, f.vel.z);
  f.vel.x *= speed / sp;
  f.vel.y *= speed / sp;
  f.vel.z *= speed / sp;
  for (let i = 0; i < 4000; i++) if (stepFlight(f, 1 / 120) === 'stop') break;
  return Math.hypot(f.pos.x, f.pos.z);
}

console.log('speed  loft12_m  loft20_m  loft30_m');
for (const s of [4, 6, 8, 10, 12, 14, 17, 20, 22, 24, 26]) {
  console.log(
    String(s).padStart(5) +
      carryFor(s, 12).toFixed(1).padStart(10) +
      carryFor(s, 20).toFixed(1).padStart(10) +
      carryFor(s, 30).toFixed(1).padStart(10)
  );
}

console.log('\nbucket ceiling (power 100) vs bucket range:');
for (const [d, range] of [[8, '<11 m'], [20, '11-28 m'], [60, '28+ m'], [130, '28+ m']]) {
  const sp = speedFor(100, d);
  console.log(`  dist ${String(d).padStart(3)} m  ${range.padEnd(9)} speed ${sp.toFixed(1)}  carry ${carryFor(sp, 14).toFixed(1)} m`);
}
console.log('\nat the defaults applyShotDefaults picks:');
for (const [d, p] of [[8, 24], [20, 38], [60, 58], [100, 78], [130, 88]]) {
  const sp = speedFor(p, d);
  console.log(`  dist ${String(d).padStart(3)} m  power ${String(p).padStart(3)}  speed ${sp.toFixed(1)}  carry ${carryFor(sp, 14).toFixed(1)} m`);
}

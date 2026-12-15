// Characterises the flight model: carry, apex, hang time and lateral finish
// across the throw envelope. Run before and after physics changes to see what
// actually moved.
import { createFlight, simulateUntilStop } from '../src/flight.js';

const FT = 3.28084;

function shot(opts) {
  const f = createFlight({ x: 0, y: 1.4, z: 0, yaw: 0, dist: 140, ...opts });
  const dt = 1 / 120;
  let maxY = f.pos.y;
  let steps = 0;
  let status = 'fly';
  let carryZ = 0;
  let firstGround = -1;
  for (; steps < 20000; steps++) {
    status = simulateUntilStopStep(f, dt);
    if (f.pos.y > maxY) maxY = f.pos.y;
    if (firstGround < 0 && f.pos.y <= 0.061) {
      firstGround = steps;
      carryZ = Math.hypot(f.pos.x, f.pos.z);
    }
    if (status === 'stop') break;
  }
  return {
    carry: (firstGround < 0 ? Math.hypot(f.pos.x, f.pos.z) : carryZ) * FT,
    total: Math.hypot(f.pos.x, f.pos.z) * FT,
    apex: maxY,
    hang: (firstGround < 0 ? steps : firstGround) * dt,
    lateral: f.pos.x * FT,
    skips: f.skips || 0,
    status,
  };
}

// simulateUntilStop steps internally; we need per-step access, so re-import the
// stepper through a one-step call.
import { stepFlight } from '../src/flight.js';
function simulateUntilStopStep(f, dt) {
  return stepFlight(f, dt);
}
void simulateUntilStop;

const rows = [];
for (const power of [40, 60, 80, 100]) {
  for (const loft of [6, 14, 26, 45]) {
    const r = shot({ power, loft: 0, loftDeg: loft, hyzerDeg: 0 });
    rows.push({ shot: `p${power} l${loft}`, ...r });
  }
}
// Short game: speedFor buckets on distance to pin, so these use real ranges.
rows.push({ shot: 'putt 8m', ...shot({ power: 24, loftDeg: 20, hyzerDeg: 0, dist: 8 }) });
rows.push({ shot: 'putt 10m', ...shot({ power: 40, loftDeg: 20, hyzerDeg: 0, dist: 10 }) });
rows.push({ shot: 'appr 20m', ...shot({ power: 38, loftDeg: 16, hyzerDeg: -4, dist: 20 }) });
rows.push({ shot: 'appr 26m', ...shot({ power: 60, loftDeg: 16, hyzerDeg: -4, dist: 26 }) });
rows.push({ shot: 'drive 58p', ...shot({ power: 58, loftDeg: 13, hyzerDeg: -6, dist: 60 }) });
rows.push({ shot: 'drive 88p', ...shot({ power: 88, loftDeg: 13, hyzerDeg: -6, dist: 130 }) });
for (const hyzer of [-30, -15, 0, 15, 30]) {
  const r = shot({ power: 85, loftDeg: 14, hyzerDeg: hyzer });
  rows.push({ shot: `hyz ${hyzer}`, ...r });
}
for (const [name, w] of [
  ['head 6m/s', { x: 0, y: 0, z: -6 }],
  ['tail 6m/s', { x: 0, y: 0, z: 6 }],
  ['cross 6m/s', { x: 6, y: 0, z: 0 }],
]) {
  const f = createFlight({ x: 0, y: 1.4, z: 0, yaw: 0, loftDeg: 14, power: 85, dist: 140 });
  let steps = 0;
  let status = 'fly';
  let maxY = f.pos.y;
  for (; steps < 20000; steps++) {
    status = stepFlight(f, 1 / 120, w);
    if (f.pos.y > maxY) maxY = f.pos.y;
    if (status === 'stop') break;
  }
  rows.push({
    shot: name,
    carry: Math.hypot(f.pos.x, f.pos.z) * FT,
    total: Math.hypot(f.pos.x, f.pos.z) * FT,
    apex: maxY,
    hang: steps / 120,
    lateral: f.pos.x * FT,
    skips: f.skips || 0,
    status,
  });
}

const pad = (s, n) => String(s).padStart(n);
console.log('shot        carry_ft  total_ft  apex_m  hang_s  lat_ft  skips');
for (const r of rows) {
  console.log(
    r.shot.padEnd(12) +
      pad(r.carry.toFixed(0), 8) +
      pad(r.total.toFixed(0), 10) +
      pad(r.apex.toFixed(1), 8) +
      pad(r.hang.toFixed(2), 8) +
      pad(r.lateral.toFixed(0), 8) +
      pad(r.skips, 7)
  );
}

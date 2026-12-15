import {
  createFlight,
  stepFlight,
  simulateUntilStop,
  coefficients,
  rollRate,
  speedFor,
  powerForDistance,
  MAX_FLIGHT_SECONDS,
  SKIP_CAP,
} from '../src/flight.js';

let failed = 0;
function assert(cond, msg) {
  if (!cond) {
    failed += 1;
    console.error('FAIL', msg);
  } else {
    console.log('ok', msg);
  }
}

const sky = createFlight({
  x: 0,
  y: 1.2,
  z: 0,
  yaw: 0,
  loftDeg: 58,
  hyzerDeg: 0,
  power: 100,
  dist: 140,
});
const skyR = simulateUntilStop(sky, 1 / 30, 2400);
assert(skyR.status === 'stop', `max-power high-loft stops (got ${skyR.status} after ${skyR.steps} steps)`);
assert(Number.isFinite(skyR.maxY), `peak height is finite (got ${skyR.maxY})`);
assert(skyR.maxY < 40, `peak height stays bounded (got ${skyR.maxY.toFixed(2)} m)`);
assert(skyR.steps < 2400, `lands before step cap (got ${skyR.steps})`);
assert(skyR.pos.y <= 0.06, `comes to rest on ground (y=${skyR.pos.y})`);

const flat = createFlight({
  x: 0, y: 1.2, z: 0, yaw: 0, loftDeg: 12, hyzerDeg: 0, power: 88, dist: 140,
});
const flatR = simulateUntilStop(flat, 1 / 30, 2400);
assert(flatR.status === 'stop', `hard-flat stops (got ${flatR.status})`);
assert(flatR.pos.x < 0, `RHBH hard-flat finishes left of +Z line (x=${flatR.pos.x.toFixed(2)})`);

const hyzer = createFlight({
  x: 0, y: 1.2, z: 0, yaw: 0, loftDeg: 14, hyzerDeg: -20, power: 80, dist: 140,
});
const anny = createFlight({
  x: 0, y: 1.2, z: 0, yaw: 0, loftDeg: 14, hyzerDeg: 20, power: 80, dist: 140,
});
const hyzerR = simulateUntilStop(hyzer, 1 / 30, 2400);
const annyR = simulateUntilStop(anny, 1 / 30, 2400);
assert(hyzerR.status === 'stop' && annyR.status === 'stop', 'hyzer and anhyzer both stop');
assert(
  hyzerR.pos.x < annyR.pos.x,
  `hyzer finishes left of anhyzer (hyzer x=${hyzerR.pos.x.toFixed(2)}, anny x=${annyR.pos.x.toFixed(2)})`
);

const skip = createFlight({
  x: 0, y: 0.2, z: 0, yaw: 0, loftDeg: -4, hyzerDeg: -25, power: 100, dist: 80,
});
skip.vel.y = -9;
skip.vel.z = 14;
skip.vel.x = 0;
let skipStatus = 'fly';
let skipSteps = 0;
for (; skipSteps < 400; skipSteps++) {
  skipStatus = stepFlight(skip, 1 / 30);
  if (skipStatus === 'stop') break;
}
assert(skipStatus === 'stop', `skip sequence stops (got ${skipStatus} after ${skipSteps})`);
assert(skip.skips <= SKIP_CAP + 1, `skips stay within cap (skips=${skip.skips}, cap=${SKIP_CAP})`);


// --- aerodynamics ----------------------------------------------------------

function carry(opts) {
  const f = createFlight({ x: 0, y: 1.4, z: 0, yaw: 0, dist: 130, ...opts });
  let turn = 0;
  for (let i = 0; i < 8000; i++) {
    if (stepFlight(f, 1 / 120, opts.wind) === 'stop') break;
    turn = Math.min(turn, f.hyzer);
  }
  return { x: f.pos.x, z: f.pos.z, d: Math.hypot(f.pos.x, f.pos.z), turn, endBank: f.hyzer };
}

// Lift goes as the square of airspeed, so carry has to grow faster than release
// speed does -- under the old model, where lift was merely linear in speed, it
// did not.
const slow = carry({ power: 50, loftDeg: 13 });
const fast = carry({ power: 100, loftDeg: 13 });
const speedRatio = speedFor(100, 130) / speedFor(50, 130);
const carryRatio = fast.d / slow.d;
assert(
  carryRatio > speedRatio * 1.10,
  `carry outgrows speed (speed x${speedRatio.toFixed(2)}, carry x${carryRatio.toFixed(2)}: ` +
    `${slow.d.toFixed(1)} m -> ${fast.d.toFixed(1)} m)`
);

// Angle of attack drives the coefficients: more lift and more drag as it rises,
// then the stall blend takes lift back off.
const a0 = coefficients(0);
const a10 = coefficients(0.17);
const a70 = coefficients(1.22);
assert(a10.cl > a0.cl && a10.cd > a0.cd, 'lift and drag both rise with angle of attack');
assert(a70.cl < a10.cl && a70.cd > 1, 'past the stall lift collapses and drag takes over');

// A throw lofted steeply stalls out instead of gaining range.
const lofted = carry({ power: 100, loftDeg: 45 });
const driven = carry({ power: 100, loftDeg: 13 });
assert(lofted.d < driven.d * 0.75, `steep loft costs distance (${lofted.d.toFixed(1)} vs ${driven.d.toFixed(1)} m)`);

// Wind acts through the air the disc is moving in, so a headwind adds airspeed
// and turns a RHBH disc over while a tailwind lets it hold its bank. Measured
// on the bank angle, which is the thing the wind actually acts on -- the ground
// track also shortens under a headwind, which muddies a test on x alone.
const still = carry({ power: 85, loftDeg: 13, hyzerDeg: 0 });
const head = carry({ power: 85, loftDeg: 13, hyzerDeg: 0, wind: { x: 0, y: 0, z: -4 } });
const tail = carry({ power: 85, loftDeg: 13, hyzerDeg: 0, wind: { x: 0, y: 0, z: 4 } });
assert(head.turn < still.turn, `headwind turns the disc over (head ${head.turn.toFixed(3)}, still ${still.turn.toFixed(3)} rad)`);
assert(tail.turn > still.turn, `tailwind keeps it out of the turn (tail ${tail.turn.toFixed(3)} rad)`);
assert(head.x > still.x, `headwind finishes right of the still-air line (${head.x.toFixed(1)} vs ${still.x.toFixed(1)} m)`);
assert(head.z < still.z, `headwind costs ground distance (${head.z.toFixed(1)} vs ${still.z.toFixed(1)} m)`);
// The wind's effect on stability, stated as the law rather than as an emergent
// integral: at matched spin and attitude, slower air means a more fade-ward
// roll rate. The bank a flight *ends* on also depends on how long it stayed up,
// which pulls the other way under a tailwind, so it is not a clean invariant.
assert(
  rollRate(18, 1.1, 0.05) > rollRate(26, 1.1, 0.05),
  `less airspeed rolls further towards fade (${rollRate(18, 1.1, 0.05).toFixed(3)} vs ${rollRate(26, 1.1, 0.05).toFixed(3)} rad/s)`
);
assert(
  rollRate(22, 1.1, 0.4) > rollRate(22, 1.1, 0.0),
  'nosing up into the float adds fade at matched speed'
);
assert(
  rollRate(22, 0.8, 0.05) < rollRate(22, 1.3, 0.05),
  'less spin means a higher advance ratio, so the disc turns over rather than fading'
);

// A flight that never turns still has to end on the fade.
assert(still.endBank > 0.15, `a flat throw finishes banked into the fade (${still.endBank.toFixed(3)} rad)`);
assert(still.endBank < 1.25, `fade dies with airspeed instead of pinning the bank (${still.endBank.toFixed(3)} rad)`);

// Every speed bucket has to be able to cover the range it is chosen for.
for (const [d, ceiling] of [[10, 11], [27, 28]]) {
  const f = createFlight({ x: 0, y: 1.4, z: 0, yaw: 0, loftDeg: 16, power: 100, dist: d });
  for (let i = 0; i < 8000; i++) if (stepFlight(f, 1 / 120) === 'stop') break;
  const reach = Math.hypot(f.pos.x, f.pos.z);
  assert(reach > ceiling, `full power at ${d} m reaches past its bucket (${reach.toFixed(1)} m > ${ceiling} m)`);
}

// The suggested power should land near the pin, not short of it.
for (const d of [8, 20, 45, 70]) {
  const loft = d < 11 ? 20 : d < 28 ? 16 : 13;
  const hyz = d < 11 ? 0 : d < 28 ? -4 : -6;
  const got = carry({ power: powerForDistance(d, loft, hyz), loftDeg: loft, hyzerDeg: hyz, dist: d });
  assert(
    Math.abs(got.d - d) < d * 0.22 + 1.5,
    `default power for ${d} m lands near the pin (carried ${got.d.toFixed(1)} m)`
  );
}


// The aim preview and carry estimate pre-simulate for MAX_FLIGHT_SECONDS. If any
// shot in the envelope outlasts that budget the preview line stops short and the
// landing marker lands somewhere the disc never goes.
let longest = 0;
let longestShot = '';
for (const power of [40, 60, 80, 100])
  for (const loftDeg of [-8, 0, 13, 26, 40, 58])
    for (const hyzerDeg of [-40, -20, 0, 20, 40])
      for (const w of [undefined, { x: 0, y: 0, z: 3 }, { x: 0, y: 0, z: -3 }, { x: 3, y: 0, z: 0 }]) {
        const f = createFlight({ x: 0, y: 1.5, z: 0, yaw: 0, power, loftDeg, hyzerDeg, dist: 130 });
        let t = 0;
        for (let i = 0; i < 6000; i++) {
          t += 1 / 120;
          if (stepFlight(f, 1 / 120, w) === 'stop') break;
        }
        if (t > longest) {
          longest = t;
          longestShot = `p${power} l${loftDeg} h${hyzerDeg}${w ? ' wind' : ''}`;
        }
      }
assert(
  longest < MAX_FLIGHT_SECONDS,
  `longest flight fits the preview budget (${longest.toFixed(2)} s of ${MAX_FLIGHT_SECONDS} s, worst: ${longestShot})`
);

console.log(
  JSON.stringify(
    {
      sky: { status: skyR.status, steps: skyR.steps, maxY: skyR.maxY, skips: skyR.skips },
      flat: { x: flatR.pos.x, z: flatR.pos.z },
      hyzer: { x: hyzerR.pos.x },
      anny: { x: annyR.pos.x },
      skip: { status: skipStatus, skips: skip.skips, steps: skipSteps },
    },
    null,
    2
  )
);

if (failed) {
  console.error(`${failed} assertion(s) failed`);
  process.exit(1);
}
console.log('all flight physics assertions passed');

import {
  DISC_MOULDS,
  recommendedDisc,
  createFlight,
  stepFlight,
  powerForDistance,
  MAX_FLIGHT_SECONDS,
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

function runThrow(opts) {
  const f = createFlight({ x: 0, y: 1.4, z: 0, yaw: 0, dist: 120, ...opts });
  const dt = 1 / 120;
  let t = 0;
  let status = 'fly';
  let minBank = f.hyzer;
  const maxSteps = Math.ceil((MAX_FLIGHT_SECONDS + 2) / dt);
  for (let i = 0; i < maxSteps; i++) {
    t += dt;
    status = stepFlight(f, dt, opts.wind);
    if (f.hyzer < minBank) minBank = f.hyzer;
    if (status === 'stop') break;
  }
  return {
    status,
    t,
    x: f.pos.x,
    z: f.pos.z,
    d: Math.hypot(f.pos.x, f.pos.z),
    minBank,
  };
}

// 1. DISC_MOULDS contract (Pro 6-Disc Bag) & recommendedDisc
const ALL_IDS = ['putter', 'approach', 'midrange', 'understable', 'fairway', 'driver'];
const mouldIds = Object.keys(DISC_MOULDS);
assert(
  mouldIds.length === 6 && ALL_IDS.every((k) => k in DISC_MOULDS),
  `DISC_MOULDS exports all 6 pro moulds (${mouldIds.join(', ')})`
);
assert(recommendedDisc(10) === 'putter', `recommendedDisc(10) === 'putter'`);
assert(recommendedDisc(28) === 'approach', `recommendedDisc(28) === 'approach'`);
assert(recommendedDisc(46) === 'midrange', `recommendedDisc(46) === 'midrange'`);
assert(recommendedDisc(68) === 'fairway', `recommendedDisc(68) === 'fairway'`);
assert(recommendedDisc(95) === 'driver', `recommendedDisc(95) === 'driver'`);

// 2. All 6 moulds settle cleanly within MAX_FLIGHT_SECONDS
const results = {};
for (const id of ALL_IDS) {
  const r = runThrow({ discId: id, power: 88, loftDeg: 13, hyzerDeg: 0 });
  results[id] = r;
  assert(
    r.status === 'stop' && r.t < MAX_FLIGHT_SECONDS,
    `${id} (${DISC_MOULDS[id].name}) settles cleanly (${r.d.toFixed(1)}m, x=${r.x.toFixed(1)}m in ${r.t.toFixed(2)}s)`
  );
}

// 3. Driver carries farthest, Putter carries shortest
const maxCarryId = ALL_IDS.reduce((best, id) => (results[id].d > results[best].d ? id : best), ALL_IDS[0]);
const minCarryId = ALL_IDS.reduce((best, id) => (results[id].d < results[best].d ? id : best), ALL_IDS[0]);
assert(
  maxCarryId === 'driver',
  `Driver carries farthest (${results.driver.d.toFixed(1)}m, max=${maxCarryId})`
);
assert(
  minCarryId === 'putter',
  `Putter carries shortest (${results.putter.d.toFixed(1)}m, min=${minCarryId})`
);
assert(
  results.driver.d > results.putter.d + 25,
  `Driver carries significantly farther than Putter (${results.driver.d.toFixed(1)}m vs ${results.putter.d.toFixed(1)}m)`
);

// 4. Midrange has noticeably less lateral fade than Driver
assert(
  Math.abs(results.midrange.x) < Math.abs(results.driver.x),
  `Midrange has less lateral fade than Driver (|mid x|=${Math.abs(results.midrange.x).toFixed(1)}m < |driver x|=${Math.abs(results.driver.x).toFixed(1)}m)`
);

// 5. Understable (River) turns right on a flat RHBH drive (power 80, loft 13)
const flat80 = {};
for (const id of ['approach', 'understable', 'fairway', 'driver']) {
  flat80[id] = runThrow({ discId: id, power: 80, loftDeg: 13, hyzerDeg: 0 });
}
assert(
  flat80.understable.x > 0 &&
    flat80.understable.x > flat80.approach.x + 15 &&
    flat80.understable.x > flat80.fairway.x + 15 &&
    flat80.understable.x > flat80.driver.x + 15,
  `Understable (River) finishes right of approach/fairway/driver on flat RHBH (river x=${flat80.understable.x.toFixed(1)}m vs approach ${flat80.approach.x.toFixed(1)}m, fairway ${flat80.fairway.x.toFixed(1)}m, driver ${flat80.driver.x.toFixed(1)}m)`
);

// 6. Approach (Zone) resists headwind turnover far better than Understable (River)
const headwind = { x: 0, y: 0, z: -4.5 };
const zoneHead = runThrow({ discId: 'approach', power: 82, loftDeg: 13, hyzerDeg: 0, wind: headwind });
const riverHead = runThrow({ discId: 'understable', power: 82, loftDeg: 13, hyzerDeg: 0, wind: headwind });
assert(
  zoneHead.x < 0 && zoneHead.minBank > riverHead.minBank + 0.15 && riverHead.x > zoneHead.x + 25,
  `Approach (Zone) resists headwind turnover vs Understable (Zone x=${zoneHead.x.toFixed(1)}m minBank=${zoneHead.minBank.toFixed(2)} vs River x=${riverHead.x.toFixed(1)}m minBank=${riverHead.minBank.toFixed(2)})`
);

// 7. Forehand (RHFH) mirrors RHBH symmetrically across moulds
for (const id of ['approach', 'understable', 'fairway', 'driver']) {
  const bh = runThrow({ discId: id, hand: 'rhbh', power: 84, loftDeg: 13, hyzerDeg: 0 });
  const fh = runThrow({ discId: id, hand: 'rhfh', power: 84, loftDeg: 13, hyzerDeg: 0 });
  assert(
    bh.status === 'stop' && fh.status === 'stop' &&
      Math.abs(bh.x + fh.x) < 0.05 && Math.abs(bh.z - fh.z) < 0.05,
    `RHFH mirrors RHBH symmetrically on ${id} (BH [${bh.x.toFixed(2)}, ${bh.z.toFixed(2)}] vs FH [${fh.x.toFixed(2)}, ${fh.z.toFixed(2)}])`
  );
}

// 8. powerForDistance returns realistic drive power and guards non-finite y
const pFairway82 = powerForDistance(82, 13, -6, 1.4, 'fairway', 'rhbh');
assert(
  pFairway82 >= 45 && pFairway82 <= 95,
  `powerForDistance(82, 13, -6, 1.4, 'fairway', 'rhbh') returns realistic drive power (got ${pFairway82})`
);
const pNanGuard = powerForDistance(82, 13, -6, NaN, 'fairway', 'rhbh');
assert(
  pNanGuard === pFairway82,
  `powerForDistance guards non-finite y to default 1.4m (got ${pNanGuard})`
);

if (failed) {
  console.error(`${failed} disc-bag assertion(s) failed`);
  process.exit(1);
}
console.log('all disc-bag assertions passed');

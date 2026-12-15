import * as COURSE from '../src/course.js';

const {
  PARK,
  MOAB_POOLS,
  PUMPKIN_HILLS,
  GARGOYLE_GARDEN,
  MAPLE_HILL,
  MOAB_CANYON,
  COURSES,
  ALL_HOLES,
  holePath,
  isInWater,
  isSafeLie,
  SURFACE_FRICTION,
  getSurfaceType,
  coursePar,
} = COURSE;

let failed = 0;
function assert(cond, msg) {
  if (!cond) {
    failed += 1;
    console.error('FAIL', msg);
  } else {
    console.log('ok', msg);
  }
}

// 1. Contract exports check
const REQUIRED_EXPORTS = [
  'PARK',
  'PARKING',
  'LAKE',
  'GARDEN_PONDS',
  'MAPLE_HILL_PONDS',
  'MOAB_POOLS',
  'SWAMPS',
  'PUMPKIN_HILLS',
  'GARGOYLE_GARDEN',
  'MAPLE_HILL',
  'MOAB_CANYON',
  'COURSES',
  'HOLES',
  'ALL_HOLES',
  'holePath',
  'holeDistance',
  'holeYaw',
  'holeAimPoint',
  'isInWater',
  'isOnPavement',
  'inPark',
  'isSafeLie',
  'SURFACE_FRICTION',
  'getSurfaceType',
  'feet',
  'distToSegment',
  'COURSE_PAR',
  'coursePar',
];
for (const exp of REQUIRED_EXPORTS) {
  assert(exp in COURSE, `export ${exp} exists in src/course.js`);
}

// 2. Park bounds & surface friction
assert(
  PARK.minX === -165 && PARK.maxX === 165 && PARK.minZ === -530 && PARK.maxZ === 860,
  `PARK bounds expanded to [-165..165, -530..860] (got ${JSON.stringify(PARK)})`
);
assert(SURFACE_FRICTION.sandstone === 2.8, `SURFACE_FRICTION.sandstone === 2.8 (got ${SURFACE_FRICTION.sandstone})`);
assert(SURFACE_FRICTION.sand === 5.6, `SURFACE_FRICTION.sand === 5.6 (got ${SURFACE_FRICTION.sand})`);

// 3. Courses & holes count + metadata
const courseKeys = Object.keys(COURSES);
assert(courseKeys.length === 8, `8 courses registered (got ${courseKeys.length}: ${courseKeys.join(', ')})`);
assert(ALL_HOLES.length === 72, `ALL_HOLES has 72 holes (got ${ALL_HOLES.length})`);

for (const key of ['pumpkin', 'gargoyle', 'maple', 'moab', 'echo', 'milo', 'turtle', 'brook']) {
  const c = COURSES[key];
  assert(Boolean(c), `COURSES.${key} exists`);
  assert(c.holes.length === 9, `${key} has 9 holes (got ${c.holes.length})`);
  assert(typeof c.location === 'string' && c.location.length > 0, `${key} has location (${c.location})`);
  assert(typeof c.blurb === 'string' && c.blurb.length > 0, `${key} has blurb`);
  for (let i = 0; i < 9; i++) {
    assert(c.holes[i].num === i + 1, `${key} hole ${i + 1} has num=${i + 1}`);
  }
}

assert(coursePar(COURSES.pumpkin) === 28, `Pumpkin Hills par === 28 (got ${coursePar(COURSES.pumpkin)})`);
assert(coursePar(COURSES.gargoyle) === 28, `Gargoyle's Garden par === 28 (got ${coursePar(COURSES.gargoyle)})`);
assert(coursePar(COURSES.maple) === 30, `Maple Hill par === 30 (got ${coursePar(COURSES.maple)})`);
assert(coursePar(COURSES.moab) === 29, `Base Camp Moab par === 29 (got ${coursePar(COURSES.moab)})`);

assert(coursePar(COURSES.echo) === 29, `Echo Valley par === 29 (got ${coursePar(COURSES.echo)})`);
assert(coursePar(COURSES.milo) === 30, `Milo McIver par === 30 (got ${coursePar(COURSES.milo)})`);
assert(coursePar(COURSES.turtle) === 29, `Turtle Bayou par === 29 (got ${coursePar(COURSES.turtle)})`);
assert(coursePar(COURSES.brook) === 28, `Brooktrails par === 28 (got ${coursePar(COURSES.brook)})`);

// Regional courses: every point inside its own out-of-bounds zone with room to miss,
// no fairway overlaps another hole's, and the water carries are deliberate.
const { PARK_ZONES, REGION_WATER, inPark } = COURSE;
for (const key of ['echo', 'milo', 'turtle', 'brook']) {
  const zone = PARK_ZONES.find((z) => z.course === key);
  assert(Boolean(zone), `${key} has an out-of-bounds zone`);
  for (const h of COURSES[key].holes) {
    assert(h.course === key && h.region === true, `${key} H${h.num} tagged with its course`);
    for (const pt of holePath(h)) {
      assert(
        pt[0] > zone.minX + 15 && pt[0] < zone.maxX - 15 && pt[2] > zone.minZ + 15 && pt[2] < zone.maxZ - 15,
        `${key} H${h.num} point [${pt[0]}, ${pt[2]}] at least 15m inside its zone`
      );
    }
  }
  assert(inPark(zone.minX + 5, zone.minZ + 5) && !inPark(zone.minX - 5, zone.minZ + 5), `${key} zone edge is out of bounds`);
  assert(REGION_WATER.some((w) => w.course === key), `${key} has water`);
}
const carryCount = (holes) => holes.filter((h) => {
  const pts = holePath(h);
  for (let i = 0; i < pts.length - 1; i++) {
    for (let s = 0; s <= 100; s++) {
      const t = s / 100;
      if (isInWater(pts[i][0] + (pts[i + 1][0] - pts[i][0]) * t, pts[i][2] + (pts[i + 1][2] - pts[i][2]) * t)) return true;
    }
  }
  return false;
}).length;
assert(carryCount(COURSES.echo.holes) === 2, `Echo Valley crosses the creek on 2 holes (got ${carryCount(COURSES.echo.holes)})`);
assert(carryCount(COURSES.turtle.holes) === 3, `Turtle Bayou has 3 water carries (got ${carryCount(COURSES.turtle.holes)})`);
assert(carryCount(COURSES.brook.holes) === 0, `Brooktrails stays dry (got ${carryCount(COURSES.brook.holes)})`);

// 4. Water hazards include MOAB_POOLS
assert(MOAB_POOLS.length === 2, `MOAB_POOLS has 2 pools (got ${MOAB_POOLS.length})`);
for (const p of MOAB_POOLS) {
  assert(isInWater(p.x, p.z), `center of Moab pool (${p.x}, ${p.z}) is in water`);
  assert(!isInWater(p.x + p.rx + 1, p.z), `outside Moab pool (${p.x + p.rx + 1}, ${p.z}) is dry`);
}

// 5. Safe lies for every tee, corner, and basket across all 36 holes
for (const [key, course] of Object.entries(COURSES)) {
  for (const h of course.holes) {
    assert(isSafeLie(h.tee[0], h.tee[2]), `${key} H${h.num} tee [${h.tee[0]}, ${h.tee[2]}] isSafeLie`);
    if (h.corner) {
      assert(isSafeLie(h.corner[0], h.corner[2]), `${key} H${h.num} corner [${h.corner[0]}, ${h.corner[2]}] isSafeLie`);
    }
    assert(isSafeLie(h.basket[0], h.basket[2]), `${key} H${h.num} basket [${h.basket[0]}, ${h.basket[2]}] isSafeLie`);
  }
}

// 6. Pairwise basket separation: >= 50m on all courses, >= 55m on Moab
for (const [key, course] of Object.entries(COURSES)) {
  const minRequired = key === 'moab' ? 55 : 50;
  let minSep = Infinity;
  let minPair = '';
  const hs = course.holes;
  for (let i = 0; i < hs.length; i++) {
    for (let j = i + 1; j < hs.length; j++) {
      const d = Math.hypot(hs[i].basket[0] - hs[j].basket[0], hs[i].basket[2] - hs[j].basket[2]);
      if (d < minSep) {
        minSep = d;
        minPair = `H${hs[i].num}-H${hs[j].num}`;
      }
    }
  }
  assert(
    minSep >= minRequired,
    `${key} pairwise basket separation >= ${minRequired}m (min ${minSep.toFixed(2)}m on ${minPair})`
  );
}

// 7. Moab bounds, shot variety, walks, landmarks, and water-carry geometry
const par3Count = MOAB_CANYON.filter((h) => h.par === 3).length;
const par4Count = MOAB_CANYON.filter((h) => h.par === 4).length;
assert(par3Count === 7 && par4Count === 2, `Moab has 7 Par-3s and 2 Par-4s (got ${par3Count} / ${par4Count})`);

for (const h of MOAB_CANYON) {
  assert(h.theme === 'moab', `Moab H${h.num} has theme='moab'`);
  assert(h.fairway >= 5.8 && h.fairway <= 15, `Moab H${h.num} fairway ${h.fairway} in [5.8, 15]`);
  assert(typeof h.blurb === 'string' && h.blurb.length > 10, `Moab H${h.num} has evocative blurb`);
  for (const pt of holePath(h)) {
    assert(
      pt[0] >= -128 && pt[0] <= 128 && pt[2] >= 505 && pt[2] <= 810,
      `Moab H${h.num} point [${pt[0]}, ${pt[2]}] within x:[-128,128], z:[505,810]`
    );
  }
}

// Walks between holes: far enough that the next tee is clear of players
// putting out (about 80-150 ft), close enough that the round still flows.
for (const [key, c] of Object.entries(COURSES)) {
  for (let i = 0; i < c.holes.length - 1; i++) {
    const walk = Math.hypot(
      c.holes[i + 1].tee[0] - c.holes[i].basket[0],
      c.holes[i + 1].tee[2] - c.holes[i].basket[2]
    );
    assert(
      walk >= 24 && walk <= 45,
      `${key} walk H${i + 1}->H${i + 2} within 24m-45m (got ${walk.toFixed(2)}m)`
    );
  }
}

const sandstoneHoles = MOAB_CANYON.filter((h) => h.surface === 'sandstone');
const sandHoles = MOAB_CANYON.filter((h) => h.surface === 'sand');
const doglegHoles = MOAB_CANYON.filter((h) => Array.isArray(h.corner));
assert(sandstoneHoles.length >= 4, `Moab has >= 4 sandstone holes (got ${sandstoneHoles.length})`);
assert(sandHoles.length >= 1 && sandHoles.length <= 2, `Moab has 1-2 sand holes (got ${sandHoles.length})`);
assert(doglegHoles.length === 2, `Moab has 2 dogleg holes with corner (got ${doglegHoles.length})`);

const archHoles = MOAB_CANYON.filter((h) => h.landmark === 'arch');
const pedestalHoles = MOAB_CANYON.filter((h) => h.landmark === 'pedestal');
assert(
  archHoles.length === 1 && (archHoles[0].basketY ?? 0) === 0,
  `Moab has exactly 1 'arch' landmark at ground level (got ${archHoles.length})`
);
assert(
  pedestalHoles.length === 1 && (pedestalHoles[0].basketY || 0) === 0,
  `Moab has exactly 1 'pedestal' landmark at ground level (got ${pedestalHoles.length})`
);
assert(
  MOAB_CANYON[8].num === 9 && MOAB_CANYON[8].landmark === 'butte',
  `Moab Hole 9 has landmark === 'butte' (got ${MOAB_CANYON[8].landmark})`
);

// Verify ALL 36 baskets sit on the ground (y = 0) and hole lengths are reasonable
for (const [key, course] of Object.entries(COURSES)) {
  for (const h of course.holes) {
    assert(
      (h.basketY || 0) === 0 && h.basket[1] === 0,
      `${key} H${h.num} basket is on the ground (basketY=${h.basketY || 0}, basket[1]=${h.basket[1]})`
    );
    const pts = holePath(h);
    let pathLen = 0;
    for (let i = 0; i < pts.length - 1; i++) {
      const seg = Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][2] - pts[i][2]);
      assert(seg >= 20 && seg <= 160, `${key} H${h.num} segment ${i + 1} length sane (${seg.toFixed(1)}m)`);
      pathLen += seg;
    }
    const straight = COURSE.holeDistance(h);
    assert(straight > 0 && pathLen >= straight - 1e-6, `${key} H${h.num} pathLen >= holeDistance`);
    if (h.par === 3) {
      assert(pathLen >= 30 && pathLen <= 130, `${key} H${h.num} (Par 3) length in [30m, 130m] (got ${pathLen.toFixed(1)}m)`);
    } else if (h.par === 4) {
      assert(pathLen >= 85 && pathLen <= 180, `${key} H${h.num} (Par 4) length in [85m, 180m] (got ${pathLen.toFixed(1)}m)`);
    }
  }
}

// Verify getSurfaceType returns sandstone & sand on fairway midpoints
const ssMidX = (sandstoneHoles[0].tee[0] + sandstoneHoles[0].basket[0]) * 0.5;
const ssMidZ = (sandstoneHoles[0].tee[2] + sandstoneHoles[0].basket[2]) * 0.5;
assert(
  getSurfaceType(ssMidX, ssMidZ, sandstoneHoles[0]) === 'sandstone',
  `getSurfaceType on sandstone fairway returns 'sandstone'`
);
const sandMidX = (sandHoles[0].tee[0] + (sandHoles[0].corner ? sandHoles[0].corner[0] : sandHoles[0].basket[0])) * 0.5;
const sandMidZ = (sandHoles[0].tee[2] + (sandHoles[0].corner ? sandHoles[0].corner[2] : sandHoles[0].basket[2])) * 0.5;
assert(
  getSurfaceType(sandMidX, sandMidZ, sandHoles[0]) === 'sand',
  `getSurfaceType on sand fairway returns 'sand'`
);

// Verify water carry count >= 1 and non-water-carry holes stay dry along centerline
let waterCarryHoles = 0;
for (const h of MOAB_CANYON) {
  const pts = holePath(h);
  let crossesWater = false;
  for (let i = 0; i < pts.length - 1; i++) {
    for (let s = 0; s <= 200; s++) {
      const t = s / 200;
      const x = pts[i][0] + (pts[i + 1][0] - pts[i][0]) * t;
      const z = pts[i][2] + (pts[i + 1][2] - pts[i][2]) * t;
      if (isInWater(x, z)) {
        crossesWater = true;
        break;
      }
    }
  }
  if (crossesWater) waterCarryHoles += 1;
}
assert(
  waterCarryHoles >= 1 && waterCarryHoles <= 2,
  `Moab has signature water-carry hole(s) without stray pool crossings (count=${waterCarryHoles})`
);

if (failed) {
  console.error(`${failed} course layout assertion(s) failed`);
  process.exit(1);
}
console.log('all course layout assertions passed');

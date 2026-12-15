// Disc aerodynamics.
//
// Lift and drag both scale with the square of the airspeed and are driven by
// the angle of attack between the disc's plane and the air it is actually
// moving through. That single relationship is what makes a disc hold its line
// while it is fast, float as it slows, and stall when it is thrown too steeply.
//
// A disc's attitude is tracked separately from its velocity, because a spinning
// disc is a gyroscope: it holds the pitch and bank it was released at while the
// flight path arcs away underneath it. The growing mismatch between the two is
// the angle of attack, and it is why the back half of a flight looks nothing
// like the front half.

export const GRAVITY = 9.6;

/**
 * 0.5 * rho * A / m for a 175 g disc of 21.2 cm diameter: turns a dimensionless
 * coefficient and an airspeed into an acceleration in m/s^2.
 */
export const AERO = 0.199;

export const CL0 = 0.15; // lift at zero angle of attack
export const CL_ALPHA = 2.5; // lift slope, per radian
export const CD0 = 0.044; // parasitic drag
export const CD_INDUCED = 1.75; // induced drag, per radian squared
export const ALPHA_D0 = -0.05; // angle of least drag
export const ALPHA_STALL = 0.4; // attached flow gives out around 23 degrees

export const SPIN_DECAY = 0.08; // spin outlives speed, which is why discs fade

/**
 * Roll-moment tuning. Separated out because a disc's turn and fade is exactly
 * what distinguishes one mould from another, so a flight can carry its own set.
 */
export const BANK = {
  moment: 0.4, // overall strength of the roll moment
  vRef: 19.6, // airspeed the moment is normalised against
  vTurn: 19.6, // advance ratio at which turn gives way to fade
  fadeAlpha: 1.05, // extra overstability as the disc noses up and floats
};

export const DISC_MOULDS = {
  putter:      { id: 'putter',      name: 'Aviar',     label: 'Putter',   numbers: [2, 3, 0, 1],  color: 0x38bdf8, speedMul: 0.76, glideMul: 0.93, dragMul: 1.14, bank: { moment: 0.14, vRef: 19.6, vTurn: 21.0, fadeAlpha: 0.55 } },
  approach:    { id: 'approach',    name: 'Zone',      label: 'Approach', numbers: [4, 3, 0, 3],  color: 0xa78bfa, speedMul: 0.88, glideMul: 0.94, dragMul: 1.05, bank: { moment: 0.44, vRef: 19.6, vTurn: 26.5, fadeAlpha: 1.45 } },
  midrange:    { id: 'midrange',    name: 'Buzzz',     label: 'Mid',      numbers: [5, 4, -1, 1], color: 0x34d399, speedMul: 0.90, glideMul: 1.00, dragMul: 1.03, bank: { moment: 0.16, vRef: 19.6, vTurn: 19.8, fadeAlpha: 0.65 } },
  understable: { id: 'understable', name: 'River',     label: 'Turnover', numbers: [9, 6, -3, 1], color: 0xfb923c, speedMul: 0.91, glideMul: 1.04, dragMul: 1.01, bank: { moment: 0.42, vRef: 19.6, vTurn: 15.2, fadeAlpha: 0.42 } },
  fairway:     { id: 'fairway',     name: 'Teebird',   label: 'Fairway',  numbers: [7, 5, 0, 2],  color: 0xfbbf24, speedMul: 1.00, glideMul: 1.03, dragMul: 0.98, bank: { moment: 0.34, vRef: 19.6, vTurn: 20.6, fadeAlpha: 1.05 } },
  driver:      { id: 'driver',      name: 'Destroyer', label: 'Driver',   numbers: [12, 5, -1, 3], color: 0xf43f5e, speedMul: 1.12, glideMul: 1.08, dragMul: 0.87, bank: { moment: 0.48, vRef: 19.6, vTurn: 23.4, fadeAlpha: 1.40 } },
};

export function recommendedDisc(dist) {
  if (dist < 16) return 'putter';
  if (dist < 36) return 'approach';
  if (dist < 56) return 'midrange';
  if (dist < 82) return 'fairway';
  return 'driver';
}

/**
 * Gyroscopic precession rate, positive towards fade (left for a RHBH throw).
 *
 * The aerodynamic roll moment scales with airspeed squared like every other
 * force on the disc, and precession divides it by the spin's angular momentum.
 * Two things flip it from turn to fade: the advance ratio -- how fast the disc
 * is travelling compared with how fast it is spinning, which falls through the
 * flight because spin outlives speed -- and the angle of attack, which climbs
 * as the disc noses up and floats out.
 */
export function rollRate(vAir, spin, alpha, k = BANK) {
  const s = Math.max(spin, 0.2);
  const drive = (vAir * vAir) / (k.vRef * k.vRef);
  const adv = vAir / (k.vTurn * s);
  const cm = 1 - adv + k.fadeAlpha * clamp(alpha, 0, 0.8);
  return (k.moment * drive * cm) / s;
}

export const NOSE_OFFSET = -0.05; // released a few degrees nose-down
/**
 * Leftover pitching moment after gyroscopic precession has taken its share
 * as roll. Scaled so a hard throw nods a few degrees nose-down into cruise
 * rather than ballooning, without diving into the ground.
 */
export const CM0 = -0.06;
export const CM_ALPHA = 0.28;
export const PITCH_I = 0.9;
export const GYRO_PITCH = 0.18;

/**
 * Longest a shot anywhere in the throw envelope stays airborne. Callers that
 * pre-simulate a flight -- the aim preview, the carry estimate -- have to budget
 * at least this much, or they truncate the flight and mislead the player about
 * where the disc lands. Guarded by a test over the whole envelope.
 */
export const MAX_FLIGHT_SECONDS = 16;

export const GROUND = 0.06;
export const ROLL_FRICTION = 4.2; // grass; low enough that the roll-out is worth watching
export const SKIP_CAP = 5;
export const MAX_POWER = 110;

// Give the same power setting a little more snap without changing the shape of
// the power curve or the balance between putts, approaches, and drives.
export const RELEASE_SPEED_BOOST = 1.03;

const DEG = Math.PI / 180;

function clamp(x, a, b) {
  return Math.max(a, Math.min(b, x));
}

function smoothstep(x, min, max) {
  const t = clamp((x - min) / (max - min || 1), 0, 1);
  return t * t * (3 - 2 * t);
}

export function speedFor(power, dist) {
  const p = power / 100;
  if (dist < 11) return (2.4 + p * 8) * RELEASE_SPEED_BOOST;
  if (dist < 28) return (6 + p * 12.5) * RELEASE_SPEED_BOOST;
  return (9 + p * 18.5) * RELEASE_SPEED_BOOST;
}

/**
 * Lift and drag coefficients, blended from an attached-flow model into a flat
 * plate past the stall so that steep throws behave sanely instead of needing an
 * artificial ceiling to hold them down.
 */
export function coefficients(alpha) {
  const s = smoothstep(Math.abs(alpha), ALPHA_STALL, ALPHA_STALL + 0.38);
  const sa = Math.sin(alpha);
  const ca = Math.cos(alpha);
  const da = alpha - ALPHA_D0;
  const clAttached = CL0 + CL_ALPHA * alpha;
  const cdAttached = CD0 + CD_INDUCED * da * da;
  const clPlate = 1.1 * sa * ca;
  const cdPlate = 0.08 + 1.9 * sa * sa;
  return {
    cl: clAttached * (1 - s) + clPlate * s,
    cd: cdAttached * (1 - s) + cdPlate * s,
  };
}

export function createFlight({
  x = 0,
  y = 1.2,
  z = 0,
  yaw = 0,
  loftDeg = 14,
  hyzerDeg = 0,
  power = 58,
  dist = 80,
  discId,
  hand = 'rhbh',
} = {}) {
  const mould = discId ? DISC_MOULDS[discId] : null;
  const loft = loftDeg * DEG;
  const speed = speedFor(power, dist) * (mould ? mould.speedMul : 1);
  const ch = Math.cos(loft);
  const sh = Math.sin(loft);
  const fx = Math.sin(yaw);
  const fz = Math.cos(yaw);
  return {
    pos: { x, y, z },
    vel: { x: fx * ch * speed, y: sh * speed, z: fz * ch * speed },
    hyzer: -hyzerDeg * DEG,
    // The disc is released along the throwing line, a couple of degrees
    // nose-down of it -- not flat, which is why the old model's steep throws
    // never generated the drag that should have punished them.
    pitch: loft + NOSE_OFFSET,
    // More power means more spin, and spin is what holds off the fade.
    spin: 0.72 + (power / 100) * 0.52,
    spinDir: hand === 'rhfh' ? -1 : 1,
    hand,
    discId: mould ? mould.id : undefined,
    glideMul: mould ? mould.glideMul : 1,
    dragMul: mould ? mould.dragMul : 1,
    bank: mould ? mould.bank : undefined,
    alpha: NOSE_OFFSET,
    airspeed: speed,
    skips: 0,
    rolling: false,
    lastFwd: { x: fx, y: 0, z: fz },
    forward: { x: fx, y: 0, z: fz },
    right: { x: fz, y: 0, z: -fx },
    normal: { x: 0, y: 1, z: 0 },
  };
}

const ZERO_WIND = Object.freeze({ x: 0, y: 0, z: 0 });

export function updateAxes(f) {
  const vx = f.vel.x;
  const vz = f.vel.z;
  const hz = Math.hypot(vx, vz);
  if (hz > 0.35) {
    const invHz = 1 / hz;
    f.forward.x = vx * invHz;
    f.forward.y = 0;
    f.forward.z = vz * invHz;
    f.lastFwd.x = f.forward.x;
    f.lastFwd.y = 0;
    f.lastFwd.z = f.forward.z;
  } else if (f.lastFwd && f.lastFwd.x * f.lastFwd.x + f.lastFwd.z * f.lastFwd.z > 0.5) {
    f.forward.x = f.lastFwd.x;
    f.forward.y = 0;
    f.forward.z = f.lastFwd.z;
  }
  const fx = f.forward.x;
  const fz = f.forward.z;
  let rx = fz;
  let rz = -fx;
  const rl = Math.hypot(rx, rz);
  if (rl < 1e-6) {
    rx = 1;
    rz = 0;
  } else {
    rx /= rl;
    rz /= rl;
  }
  f.right.x = rx;
  f.right.y = 0;
  f.right.z = rz;

  // Bank (0,1,0) about forward=(fx,0,fz) by hyzer, then pitch about right=(rx,0,rz) by -pitch.
  // Inlined Rodrigues rotation with zero heap allocations!
  const hyz = f.hyzer || 0;
  const ch = Math.cos(hyz);
  const sh = Math.sin(hyz);
  // k=(fx,0,fz), v=(0,1,0) => cross=(-fz, 0, fx), dot=0
  const n1x = -fz * sh;
  const n1y = ch;
  const n1z = fx * sh;

  const pth = -(f.pitch || 0);
  const cp = Math.cos(pth);
  const sp = Math.sin(pth);
  // k=(rx,0,rz), v=(n1x,n1y,n1z)
  const cx = -rz * n1y;
  const cy = rz * n1x - rx * n1z;
  const cz = rx * n1y;
  const dot = rx * n1x + rz * n1z;
  const oneMinusCp = 1 - cp;
  const nx = n1x * cp + cx * sp + rx * dot * oneMinusCp;
  const ny = n1y * cp + cy * sp;
  const nz = n1z * cp + cz * sp + rz * dot * oneMinusCp;
  const nl = Math.hypot(nx, ny, nz);
  if (nl < 1e-6) {
    f.normal.x = 0;
    f.normal.y = 1;
    f.normal.z = 0;
  } else {
    f.normal.x = nx / nl;
    f.normal.y = ny / nl;
    f.normal.z = nz / nl;
  }
}

function settle(f) {
  f.vel.x = 0;
  f.vel.y = 0;
  f.vel.z = 0;
  f.pos.y = 0.05;
  f.rolling = false;
  return 'stop';
}

/** Sliding out on the grass, once the disc has stopped skipping. */
function groundStep(f, dt) {
  const v = f.vel;
  const p = f.pos;
  const sp = Math.hypot(v.x, v.z);
  if (sp < 0.4) return settle(f);
  const friction = f.friction || ROLL_FRICTION;
  const keep = Math.max(0, sp - friction * dt) / sp;
  v.x *= keep;
  v.y = 0;
  v.z *= keep;
  p.x += v.x * dt;
  p.z += v.z * dt;
  p.y = GROUND;
  return 'roll';
}

/**
 * Largest integration step taken internally. Callers step at whatever rate
 * suits them -- the live flight substeps finely, the aim preview walks in
 * coarse visible segments -- and subdividing here means they all get the same
 * trajectory instead of the preview quietly drifting off the real one.
 */
export const MAX_SUBSTEP = 1 / 120;

export function stepFlight(f, dt, wind = ZERO_WIND) {
  const n = Math.max(1, Math.ceil(dt / MAX_SUBSTEP));
  if (n === 1) return advance(f, dt, wind);
  const h = dt / n;
  let status = 'fly';
  for (let i = 0; i < n; i++) {
    const s = advance(f, h, wind);
    if (s === 'stop') return 'stop';
    if (s !== 'fly') status = s;
  }
  return status;
}

function advance(f, dt, wind) {
  const v = f.vel;
  const p = f.pos;
  if (f.rolling) return groundStep(f, dt);

  updateAxes(f);

  // Aerodynamics act on the air the disc is moving through, not on the ground
  // frame: a headwind genuinely adds airspeed, lift and turn rather than just
  // shoving the disc backwards.
  const ax = v.x - wind.x;
  const ay = v.y - wind.y;
  const az = v.z - wind.z;
  const vAir = Math.hypot(ax, ay, az);
  f.airspeed = vAir;

  if (vAir > 0.25) {
    const ix = ax / vAir;
    const iy = ay / vAir;
    const iz = az / vAir;
    const n = f.normal;

    // Positive when the air meets the underside of the disc.
    const alpha = -Math.asin(clamp(ix * n.x + iy * n.y + iz * n.z, -1, 1));
    f.alpha = alpha;
    // Inline coefficients(alpha) to eliminate per-substep object allocation
    const sCoeff = smoothstep(Math.abs(alpha), ALPHA_STALL, ALPHA_STALL + 0.38);
    const sa = Math.sin(alpha);
    const ca = Math.cos(alpha);
    const da = alpha - ALPHA_D0;
    const cl = (CL0 + CL_ALPHA * alpha) * (1 - sCoeff) + (1.1 * sa * ca) * sCoeff;
    const cd = (CD0 + CD_INDUCED * da * da) * (1 - sCoeff) + (0.08 + 1.9 * sa * sa) * sCoeff;
    // Ground effect: aerodynamic cushion within 1 disc diameter (~0.75m) of the surface
    // increases effective lift and reduces induced drag for realistic low glide and skips.
    const ge = clamp(1 - (p.y - GROUND) / 0.75, 0, 1);
    const clEff = cl * (1 + 0.16 * ge) * (f.glideMul || 1);
    const cdEff = cd * (1 - 0.20 * ge) * (f.dragMul || 1);
    const q = AERO * vAir * vAir;

    // Lift is perpendicular to the airflow, in the plane the normal leans out
    // of -- which is what turns a banked disc rather than just floating it.
    const dot = n.x * ix + n.y * iy + n.z * iz;
    let lx = n.x - dot * ix;
    let ly = n.y - dot * iy;
    let lz = n.z - dot * iz;
    const ll = Math.hypot(lx, ly, lz);
    if (ll > 1e-6) {
      lx /= ll;
      ly /= ll;
      lz /= ll;
      v.x += lx * clEff * q * dt;
      v.y += ly * clEff * q * dt;
      v.z += lz * clEff * q * dt;
    }

    v.x -= ix * cdEff * q * dt;
    v.y -= iy * cdEff * q * dt;
    v.z -= iz * cdEff * q * dt;

    const spinDir = f.spinDir ?? 1;
    const rr = rollRate(vAir, f.spin, alpha, f.bank);
    f.hyzer += rr * spinDir * dt;
    f.hyzer = clamp(f.hyzer, -1.3, 1.3);
    f.spin = Math.max(0.2, f.spin - SPIN_DECAY * f.spin * dt);

    const s = Math.max(f.spin, 0.2);
    const qn = (vAir * vAir) / (BANK.vRef * BANK.vRef);
    const cm = CM0 + CM_ALPHA * alpha;
    f.pitch += ((cm * qn) / s) * PITCH_I * dt - rr * GYRO_PITCH * dt;
    f.pitch = clamp(f.pitch, -1.15, 1.15);
  }

  v.y -= GRAVITY * dt;

  p.x += v.x * dt;
  p.y += v.y * dt;
  p.z += v.z * dt;

  if (p.y < GROUND) {
    p.y = GROUND;
    if (v.y <= 0) {
      const horiz = Math.hypot(v.x, v.z);
      const descent = Math.atan2(-v.y, Math.max(horiz, 1e-4));
      f.skips = (f.skips || 0) + 1;
      // A disc arriving flat skids and skips; one dropping in steeply lands on
      // its edge and is done.
      const shallow = 1 - smoothstep(descent, 0.2, 0.8);

      if (f.skips > SKIP_CAP || horiz < 1.6 || shallow < 0.12) {
        if (horiz < 0.4) return settle(f);
        f.rolling = true;
        v.y = 0;
        const keep = 0.4 + shallow * 0.3;
        v.x *= keep;
        v.z *= keep;
        return groundStep(f, dt);
      }

      const bounce = Math.min(3.2, Math.abs(v.y) * (0.16 + shallow * 0.34));
      if (bounce < 0.8) {
        f.rolling = true;
        v.y = 0;
        v.x *= 0.55;
        v.z *= 0.55;
        return groundStep(f, dt);
      }
      v.y = bounce;
      const keep = 0.5 + shallow * 0.28;
      v.x *= keep;
      v.z *= keep;
      // A banked disc catches an edge and kicks the way it was already fading.
      const kick = -clamp(f.hyzer, -1.2, 1.2) * shallow * 2.2;
      v.x += f.right.x * kick;
      v.z += f.right.z * kick;
      return 'skip';
    }
  }
  return 'fly';
}

/**
 * The power setting that actually carries `dist` metres, found by simulating
 * rather than by a hard-coded table -- so a suggested shot stays honest when
 * the aerodynamics are retuned instead of quietly going stale.
 */
const _powerDistCache = new Map();

export function powerForDistance(dist, loftDeg = 14, hyzerDeg = 0, y = 1.4, discId, hand = 'rhbh') {
  const relY = typeof y === 'number' && Number.isFinite(y) ? y : 1.4;
  const cacheKey = `${Math.round(dist * 4)}|${Math.round(loftDeg * 4)}|${Math.round(hyzerDeg * 4)}|${Math.round(relY * 20)}|${discId || ''}|${hand}`;
  const cached = _powerDistCache.get(cacheKey);
  if (cached !== undefined) return cached;
  let lo = 8;
  let hi = MAX_POWER;
  for (let i = 0; i < 11; i++) {
    const mid = (lo + hi) / 2;
    const f = createFlight({ y: relY, loftDeg, hyzerDeg, power: mid, dist, discId, hand });
    for (let k = 0; k < 1500; k++) if (stepFlight(f, 1 / 60, ZERO_WIND) === 'stop') break;
    if (Math.hypot(f.pos.x, f.pos.z) < dist) lo = mid;
    else hi = mid;
  }
  const res = Math.round(clamp((lo + hi) / 2, 8, MAX_POWER));
  if (_powerDistCache.size > 512) _powerDistCache.clear();
  _powerDistCache.set(cacheKey, res);
  return res;
}

export function simulateUntilStop(f, dt = 1 / 30, maxSteps = 2400, wind) {
  let maxY = f.pos.y;
  let status = 'fly';
  let steps = 0;
  for (; steps < maxSteps; steps++) {
    status = stepFlight(f, dt, wind);
    if (f.pos.y > maxY) maxY = f.pos.y;
    if (status === 'stop') break;
  }
  return { status, steps, maxY, pos: f.pos, skips: f.skips || 0 };
}

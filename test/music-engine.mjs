import { COURSE_TRACKS, createMusicEngine } from '../src/music.js';

let failed = 0;
function assert(cond, msg) {
  if (!cond) {
    failed += 1;
    console.error('FAIL:', msg);
  } else {
    console.log('ok:', msg);
  }
}

function createMockAudioContext() {
  const violations = [];
  const stats = {
    gains: 0,
    oscillators: 0,
    buffers: 0,
    bufferSources: 0,
    filters: 0,
    delays: 0,
    compressors: 0,
    mergers: 0,
    starts: 0,
    stops: 0,
    disconnects: 0,
    ramps: [],
  };
  const activeSources = [];

  function checkFinite(val, label) {
    if (!Number.isFinite(val)) {
      violations.push(`Non-finite ${label}: ${val}`);
    }
  }

  function makeParam(name, initialValue, { allowNegative = false } = {}) {
    const param = {
      value: initialValue,
      events: [],
      setValueAtTime(val, t) {
        checkFinite(val, `${name}.setValueAtTime.val`);
        checkFinite(t, `${name}.setValueAtTime.t`);
        if (!allowNegative && val < 0) violations.push(`Negative ${name} setValueAtTime: ${val}`);
        if (t < 0) violations.push(`Negative time in ${name}.setValueAtTime: ${t}`);
        param.value = val;
        param.events.push({ type: 'set', val, t });
      },
      linearRampToValueAtTime(val, t) {
        checkFinite(val, `${name}.linearRamp.val`);
        checkFinite(t, `${name}.linearRamp.t`);
        if (!allowNegative && val < 0) violations.push(`Negative ${name} linearRamp: ${val}`);
        if (t < 0) violations.push(`Negative time in ${name}.linearRamp: ${t}`);
        param.value = val;
        param.events.push({ type: 'linear', val, t });
        stats.ramps.push({ name, type: 'linear', val, t });
      },
      exponentialRampToValueAtTime(val, t) {
        checkFinite(val, `${name}.expRamp.val`);
        checkFinite(t, `${name}.expRamp.t`);
        if (val <= 0) violations.push(`Non-positive ${name} exponentialRamp: ${val}`);
        if (t < 0) violations.push(`Negative time in ${name}.expRamp: ${t}`);
        param.value = val;
        param.events.push({ type: 'exp', val, t });
        stats.ramps.push({ name, type: 'exp', val, t });
      },
      setTargetAtTime(val, t, tc) {
        checkFinite(val, `${name}.setTarget.val`);
        checkFinite(t, `${name}.setTarget.t`);
        checkFinite(tc, `${name}.setTarget.tc`);
        if (!allowNegative && val < 0) violations.push(`Negative ${name} setTarget: ${val}`);
        if (t < 0 || tc <= 0) violations.push(`Invalid timing in ${name}.setTarget: t=${t}, tc=${tc}`);
        param.value = val;
        param.events.push({ type: 'target', val, t, tc });
      },
      cancelScheduledValues(t) {
        checkFinite(t, `${name}.cancelScheduledValues.t`);
        if (t < 0) violations.push(`Negative time in ${name}.cancelScheduledValues: ${t}`);
        param.events.push({ type: 'cancel', t });
      },
    };
    return param;
  }

  function makeNode(kind) {
    return {
      kind,
      context: ctx,
      connected: true,
      connect(dest) {
        if (!dest) violations.push(`connect() called with null destination on ${kind}`);
        return dest;
      },
      disconnect() {
        this.connected = false;
        stats.disconnects += 1;
      },
    };
  }

  const ctx = {
    currentTime: 0,
    sampleRate: 44100,
    state: 'running',
    destination: { kind: 'destination' },
    resumeCalls: 0,
    resume() {
      ctx.resumeCalls += 1;
      ctx.state = 'running';
      return Promise.resolve();
    },
    createGain() {
      stats.gains += 1;
      return { ...makeNode('gain'), gain: makeParam('gain', 1) };
    },
    createOscillator() {
      stats.oscillators += 1;
      const node = {
        ...makeNode('oscillator'),
        type: 'sine',
        frequency: makeParam('frequency', 440),
        onended: null,
        startTime: null,
        stopTime: null,
        start(t = 0) {
          checkFinite(t, 'osc.start');
          if (t < 0) violations.push(`Negative osc.start: ${t}`);
          this.startTime = t;
          stats.starts += 1;
          activeSources.push(this);
        },
        stop(t = 0) {
          checkFinite(t, 'osc.stop');
          if (t < 0) violations.push(`Negative osc.stop: ${t}`);
          if (this.startTime !== null && t < this.startTime) {
            violations.push(`osc.stop (${t}) < osc.start (${this.startTime})`);
          }
          this.stopTime = t;
          stats.stops += 1;
        },
      };
      return node;
    },
    createBiquadFilter() {
      stats.filters += 1;
      return {
        ...makeNode('filter'),
        type: 'lowpass',
        frequency: makeParam('frequency', 350),
        Q: makeParam('Q', 1),
        gain: makeParam('filterGain', 0, { allowNegative: true }),
      };
    },
    createDelay(maxDelayTime = 1) {
      stats.delays += 1;
      checkFinite(maxDelayTime, 'createDelay.maxDelayTime');
      return {
        ...makeNode('delay'),
        delayTime: makeParam('delayTime', 0),
      };
    },
    createDynamicsCompressor() {
      stats.compressors += 1;
      return {
        ...makeNode('compressor'),
        threshold: makeParam('threshold', -24, { allowNegative: true }),
        knee: makeParam('knee', 30),
        ratio: makeParam('ratio', 12),
        attack: makeParam('attack', 0.003),
        release: makeParam('release', 0.25),
      };
    },
    createChannelMerger(inputs = 2) {
      stats.mergers += 1;
      return { ...makeNode('merger'), numberOfInputs: inputs };
    },
    createBuffer(channels, length, sampleRate) {
      stats.buffers += 1;
      const data = new Float32Array(length);
      return {
        numberOfChannels: channels,
        length,
        sampleRate,
        getChannelData() {
          return data;
        },
      };
    },
    createBufferSource() {
      stats.bufferSources += 1;
      const node = {
        ...makeNode('bufferSource'),
        buffer: null,
        onended: null,
        startTime: null,
        stopTime: null,
        start(t = 0) {
          checkFinite(t, 'bufSrc.start');
          if (t < 0) violations.push(`Negative bufSrc.start: ${t}`);
          this.startTime = t;
          stats.starts += 1;
          activeSources.push(this);
        },
        stop(t = 0) {
          checkFinite(t, 'bufSrc.stop');
          if (t < 0) violations.push(`Negative bufSrc.stop: ${t}`);
          if (this.startTime !== null && t < this.startTime) {
            violations.push(`bufSrc.stop (${t}) < bufSrc.start (${this.startTime})`);
          }
          this.stopTime = t;
          stats.stops += 1;
        },
      };
      return node;
    },
    flushEndedSources() {
      let ended = 0;
      for (let i = activeSources.length - 1; i >= 0; i -= 1) {
        const src = activeSources[i];
        if (src.stopTime !== null && src.stopTime <= ctx.currentTime) {
          activeSources.splice(i, 1);
          if (typeof src.onended === 'function') src.onended();
          ended += 1;
        }
      }
      return ended;
    },
    stats,
    violations,
  };

  return ctx;
}

// Intercept setInterval/clearInterval for deterministic scheduler pumping
const realSetInterval = globalThis.setInterval;
const realClearInterval = globalThis.clearInterval;
const activeIntervals = new Map();
let nextIntervalId = 1;

globalThis.setInterval = (fn, ms) => {
  const id = nextIntervalId++;
  activeIntervals.set(id, { fn, ms });
  return id;
};
globalThis.clearInterval = (id) => {
  activeIntervals.delete(id);
};

function pumpScheduler(ctx, seconds, stepSec = 0.05) {
  const ticks = Math.ceil(seconds / stepSec);
  for (let i = 0; i < ticks; i += 1) {
    ctx.currentTime += stepSec;
    for (const entry of activeIntervals.values()) {
      entry.fn();
    }
    ctx.flushEndedSources();
  }
}

try {
  // 1. Contract check: COURSE_TRACKS
  const expectedIds = ['pumpkin', 'gargoyle', 'maple', 'moab', 'echo', 'milo', 'turtle', 'brook', 'menu'];
  const courseIds = ['pumpkin', 'gargoyle', 'maple', 'moab', 'echo', 'milo', 'turtle', 'brook'];
  assert(
    expectedIds.every((id) => COURSE_TRACKS[id] && COURSE_TRACKS[id].id === id),
    'COURSE_TRACKS contains all 5 required tracks (4 courses + menu)'
  );
  assert(COURSE_TRACKS.pumpkin.title === 'Sunlit Live Oaks' && COURSE_TRACKS.pumpkin.bpm === 92, 'pumpkin metadata matches contract');
  assert(COURSE_TRACKS.gargoyle.title === 'Tradewind Canopy' && COURSE_TRACKS.gargoyle.bpm === 96, 'gargoyle metadata matches contract');
  assert(COURSE_TRACKS.maple.title === 'October Gold' && COURSE_TRACKS.maple.bpm === 84, 'maple metadata matches contract');
  assert(COURSE_TRACKS.moab.title === 'Red Rock Horizon' && COURSE_TRACKS.moab.bpm === 80, 'moab metadata matches contract');
  assert(COURSE_TRACKS.menu.title === 'Golden Fairway' && COURSE_TRACKS.menu.bpm === 78, 'menu metadata matches contract');

  // 2. Engine API & idempotent attach
  const engine = createMusicEngine();
  assert(engine.getCurrentTrack() === null, 'getCurrentTrack() is null initially');
  assert(engine.isMuted() === false, 'isMuted() is false initially');

  const ctx = createMockAudioContext();
  engine.attach(ctx);
  const compressorsAfterFirstAttach = ctx.stats.compressors;
  const delaysAfterFirstAttach = ctx.stats.delays;
  assert(compressorsAfterFirstAttach === 1, 'attach() builds master compressor');
  assert(delaysAfterFirstAttach === 2, 'attach() builds stereo feedback delay/reverb bus');

  engine.attach(ctx);
  assert(ctx.stats.compressors === compressorsAfterFirstAttach, 'attach() is idempotent for same AudioContext');

  // 3. Play all 4 courses through a full 16+ bar loop each
  for (const id of expectedIds) {
    const oscBefore = ctx.stats.oscillators;
    const discBefore = ctx.stats.disconnects;
    const track = engine.playCourse(id);
    assert(track && track.id === id, `playCourse('${id}') returns matching track`);
    assert(engine.getCurrentTrack().id === id, `getCurrentTrack() reports '${id}'`);

    // 16 bars at 80 BPM is 48s; pump 52s to verify full 16-bar cycle + wraparound
    pumpScheduler(ctx, 52, 0.05);

    const oscDelta = ctx.stats.oscillators - oscBefore;
    const discDelta = ctx.stats.disconnects - discBefore;
    assert(oscDelta > 200, `'${id}' synthesized rich multi-instrument audio over 16+ bars (${oscDelta} oscillators)`);
    assert(discDelta > 200, `'${id}' cleanly disconnected finished voice nodes (${discDelta} disconnects)`);
  }

  // 4. Seamless hole transitions: calling playCourse with already-active course does not restart
  const gainsBeforeSame = ctx.stats.gains;
  engine.playCourse('menu');
  assert(ctx.stats.gains === gainsBeforeSame, 'playCourse(sameCourse) does not recreate song bus or restart');

  // 5. Crossfade switching between courses
  const rampsBeforeSwitch = ctx.stats.ramps.length;
  engine.playCourse('pumpkin');
  const newRamps = ctx.stats.ramps.slice(rampsBeforeSwitch);
  const hasFadeOut = newRamps.some((r) => r.name === 'gain' && r.type === 'linear' && r.val <= 0.001);
  const hasFadeIn = newRamps.some((r) => r.name === 'gain' && r.type === 'linear' && r.val === 1);
  assert(hasFadeOut && hasFadeIn, 'switching courses schedules smooth fade-out and fade-in ramps');
  assert(engine.getCurrentTrack().id === 'pumpkin', 'getCurrentTrack() updates immediately on crossfade');

  // 6. Mute / Unmute & Volume control
  engine.setMuted(true);
  assert(engine.isMuted() === true, 'setMuted(true) sets muted state');
  engine.setMuted(false);
  assert(engine.isMuted() === false, 'setMuted(false) clears muted state');
  engine.setVolume(0.18);
  engine.setVolume(NaN); // should be safely ignored
  engine.setVolume(-5);  // should be safely clamped to 0

  // 7. Course-keyed celebration stingers & ducking across all 4 courses
  const stingerKinds = ['ace', 'eagle', 'birdie', 'par', 'round_complete', 'parked', 'throw_in', 'streak', 'star_win'];
  const unattachedEngine = createMusicEngine();
  unattachedEngine.playStinger('ace'); // safely no-ops before attach
  unattachedEngine.duck(0.45, 1.2);    // safely no-ops before attach
  unattachedEngine.setWindIntensity(10); // safely stores wind before attach
  unattachedEngine.setAmbienceVolume(0.6); // safely stores ambience before attach
  unattachedEngine.playUiClick('tick'); // safely no-ops before attach
  unattachedEngine.setTimeOfDay('glow'); // safely remembers mode before attach
  const preAttachCtx = createMockAudioContext();
  unattachedEngine.attach(preAttachCtx);
  assert(
    preAttachCtx.violations.length === 0,
    'setTimeOfDay() before attach() applies cleanly upon attach() with 0 violations'
  );
  unattachedEngine.stop();

  for (const id of courseIds) {
    engine.playCourse(id);
    for (const kind of stingerKinds) {
      const oscBefore = ctx.stats.oscillators;
      engine.duck(0.45, 1.4);
      engine.playStinger(kind);
      const oscDelta = ctx.stats.oscillators - oscBefore;
      assert(oscDelta > 0, `playStinger('${kind}') on '${id}' synthesizes harmonic flourish (${oscDelta} oscillators)`);
      pumpScheduler(ctx, 2.2, 0.05);
    }
  }

  // 7b. Wind-reactive air bed: setWindIntensity(0 / 6 / 14) + edge cases
  const rampsBeforeWind = ctx.stats.ramps.length;
  engine.setWindIntensity(0);
  const calmRamps = ctx.stats.ramps.slice(rampsBeforeWind);
  assert(
    calmRamps.some((r) => r.name === 'gain' && r.val <= 0.001),
    'setWindIntensity(0) keeps wind bed silent'
  );

  const rampsBeforeWind6 = ctx.stats.ramps.length;
  engine.setWindIntensity(6);
  const breezeRamps = ctx.stats.ramps.slice(rampsBeforeWind6);
  const breezeGain = breezeRamps.find((r) => r.name === 'gain')?.val ?? 0;
  assert(breezeGain > 0.01 && breezeGain < 0.09, `setWindIntensity(6) gently raises breeze bed (${breezeGain.toFixed(4)})`);

  const rampsBeforeWind14 = ctx.stats.ramps.length;
  engine.setWindIntensity(14);
  const gustRamps = ctx.stats.ramps.slice(rampsBeforeWind14);
  const gustGain = gustRamps.find((r) => r.name === 'gain')?.val ?? 0;
  assert(gustGain > breezeGain && gustGain <= 0.085, `setWindIntensity(14) increases wind bed over 6 mph (${gustGain.toFixed(4)})`);

  engine.setWindIntensity(NaN);
  engine.setWindIntensity(-10);
  engine.setWindIntensity(99);
  engine.setWindIntensity(0);

  // 7c. Time-of-day tone & reverb modulation (day / sunset / glow + fallback)
  engine.setTimeOfDay('day');
  engine.setTimeOfDay('sunset');
  engine.setTimeOfDay('glow');
  engine.setTimeOfDay('invalid-mode'); // safely falls back to 'day'
  engine.setTimeOfDay('day');
  assert(ctx.violations.length === 0, 'setTimeOfDay(day | sunset | glow | invalid) schedules clean filter/reverb targets');

  // 7d. Ambience volume & tactile UI micro-cues
  engine.setAmbienceVolume(0.8);
  engine.setAmbienceVolume(0.0);
  const oscUiSilent = ctx.stats.oscillators;
  engine.playUiClick('tick');
  assert(ctx.stats.oscillators === oscUiSilent, 'playUiClick() stays silent when ambienceVolume is 0');
  engine.setAmbienceVolume(0.8);
  engine.setAmbienceVolume(NaN);
  engine.setAmbienceVolume(-2);
  engine.setAmbienceVolume(0.8);

  for (const clickKind of ['tick', 'disc', 'mode']) {
    const oscBefore = ctx.stats.oscillators;
    engine.playUiClick(clickKind);
    assert(ctx.stats.oscillators > oscBefore, `playUiClick('${clickKind}') synthesizes brief tactile cue`);
  }
  const oscUiUnknown = ctx.stats.oscillators;
  engine.playUiClick('unknown');
  assert(ctx.stats.oscillators === oscUiUnknown, 'playUiClick() safely ignores unknown kind');
  pumpScheduler(ctx, 0.25, 0.05);

  // Edge cases for duck() and playStinger()
  const rampsBeforeDuck = ctx.stats.ramps.length;
  engine.duck(0.45, 1.2);
  const duckRamps = ctx.stats.ramps.slice(rampsBeforeDuck);
  assert(
    duckRamps.some((r) => r.name === 'gain' && r.type === 'linear' && Math.abs(r.val - 0.45) < 0.01) &&
    duckRamps.some((r) => r.name === 'gain' && r.type === 'linear' && r.val === 1),
    'duck() smoothly dips gain and ramps back to 1.0'
  );
  engine.duck(NaN, -5); // safely clamped/defaulted without violations

  // Stinger respects muted state and suspended AudioContext
  engine.setMuted(true);
  const oscMutedBefore = ctx.stats.oscillators;
  engine.playStinger('ace');
  assert(ctx.stats.oscillators === oscMutedBefore, 'playStinger() respects isMuted()');
  engine.setMuted(false);

  ctx.state = 'suspended';
  const oscSuspBefore = ctx.stats.oscillators;
  engine.playStinger('birdie');
  assert(ctx.stats.oscillators === oscSuspBefore, 'playStinger() no-ops when AudioContext is suspended');
  ctx.state = 'running';

  const oscUnknownBefore = ctx.stats.oscillators;
  engine.playStinger('bogey');
  assert(ctx.stats.oscillators === oscUnknownBefore, 'playStinger() safely ignores unknown kind');

  // 8. Tab-visibility suspend() & resume() hygiene (zero burst notes on backgrounding)
  engine.playCourse('pumpkin');
  pumpScheduler(ctx, 0.5, 0.05);
  const rampsBeforeSuspend = ctx.stats.ramps.length;
  engine.suspend();
  engine.suspend(); // idempotent repeated suspend preserves wasPlaying state
  assert(activeIntervals.size === 0, 'suspend() stops the lookahead scheduler interval');
  const suspendRamps = ctx.stats.ramps.slice(rampsBeforeSuspend);
  assert(
    suspendRamps.some((r) => r.name === 'gain' && r.type === 'linear' && r.val <= 0.001),
    'suspend() smoothly ramps output gain to near-zero'
  );
  const oscWhileSuspended = ctx.stats.oscillators;
  pumpScheduler(ctx, 5.0, 0.05); // simulate 5s backgrounded tab
  assert(ctx.stats.oscillators === oscWhileSuspended, 'zero oscillators scheduled while suspended');

  const rampsBeforeResume = ctx.stats.ramps.length;
  const oscBeforeResume = ctx.stats.oscillators;
  engine.resume();
  assert(activeIntervals.size === 1, 'resume() restarts the lookahead scheduler interval');
  const resumeRamps = ctx.stats.ramps.slice(rampsBeforeResume);
  assert(
    resumeRamps.some((r) => r.name === 'gain' && r.type === 'linear' && r.val > 0.05),
    'resume() smoothly fades output gain back up'
  );
  const oscImmediatelyAfterResume = ctx.stats.oscillators - oscBeforeResume;
  assert(
    oscImmediatelyAfterResume < 40,
    `resume() resets nextStepTime cleanly with no backlog burst (${oscImmediatelyAfterResume} oscillators)`
  );
  pumpScheduler(ctx, 1.0, 0.05);
  assert(ctx.stats.oscillators > oscBeforeResume, 'resume() continues synthesizing music smoothly');

  // Suspend/resume while muted stays muted
  engine.setMuted(true);
  engine.suspend();
  engine.resume();
  assert(engine.isMuted() === true, 'suspend()/resume() preserves muted state');
  engine.setMuted(false);

  // 9. Stop clears scheduler interval and halts note generation
  engine.stop();
  assert(activeIntervals.size === 0, 'stop() clears scheduler interval');
  engine.suspend();
  engine.resume();
  assert(activeIntervals.size === 0, 'suspend()/resume() while stopped does not restart playback');
  const oscAtStop = ctx.stats.oscillators;
  pumpScheduler(ctx, 2.0, 0.05);
  assert(ctx.stats.oscillators === oscAtStop, 'no new oscillators scheduled after stop()');

  // 10. Zero Web Audio violations across the entire test suite
  assert(ctx.violations.length === 0, `zero Web Audio NaN/negative/range violations (found ${ctx.violations.length})`);
  if (ctx.violations.length > 0) {
    console.error('Violations:', ctx.violations.slice(0, 10));
  }
} finally {
  globalThis.setInterval = realSetInterval;
  globalThis.clearInterval = realClearInterval;
}

if (failed > 0) {
  console.error(`\nFAILED: ${failed} test(s) failed`);
  process.exit(1);
} else {
  console.log('\nALL MUSIC ENGINE TESTS PASSED');
}

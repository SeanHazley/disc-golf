/**
 * Wavedash SDK adapter + resilient local/cloud persistence.
 * Safe in standard browsers, sandboxed iframes (throwing localStorage), and Node tests.
 */

const SAVE_KEY = 'dg_save_v1';
const CLOUD_FILE = 'disc-golf-save.json';
const COURSE_IDS = ['pumpkin', 'gargoyle', 'maple', 'moab', 'echo', 'milo', 'turtle', 'brook'];

function defaultSave() {
  return {
    v: 1,
    bests: {},
    stars: {},
    // Per-hole records: holes[courseId][holeNum] = { best: strokes, stars: 0..3 }
    holes: {},
    // Completed full rounds per course, and the per-hole scores of the best one.
    courseRounds: {},
    bestRounds: {},
    stats: {
      rounds: 0,
      aces: 0,
      eagles: 0,
      birdies: 0,
      longestDriveFt: 0,
      longestThrowInFt: 0,
    },
    settings: {
      musicVol: 75,
      sfxVol: 80,
      camSens: 100,
      quality: 'high',
      tod: 'day',
      wind: 'standard',
      musicMuted: false,
    },
    activeRound: null,
  };
}

function clone(obj) {
  if (!obj || typeof obj !== 'object') return obj;
  const holes = {};
  if (obj.holes) {
    for (const cid in obj.holes) {
      const byHole = obj.holes[cid];
      if (!byHole) continue;
      const copyCid = {};
      for (const num in byHole) {
        const rec = byHole[num];
        copyCid[num] = rec ? { best: rec.best, stars: rec.stars } : rec;
      }
      holes[cid] = copyCid;
    }
  }
  const bestRounds = {};
  if (obj.bestRounds) {
    for (const cid in obj.bestRounds) {
      const arr = obj.bestRounds[cid];
      bestRounds[cid] = Array.isArray(arr) ? arr.slice() : arr;
    }
  }
  const ar = obj.activeRound;
  return {
    v: obj.v,
    bests: { ...(obj.bests || {}) },
    stars: { ...(obj.stars || {}) },
    holes,
    courseRounds: { ...(obj.courseRounds || {}) },
    bestRounds,
    stats: { ...(obj.stats || {}) },
    settings: { ...(obj.settings || {}) },
    activeRound: ar ? { ...ar, scores: Array.isArray(ar.scores) ? ar.scores.slice() : [] } : null,
  };
}

function safeStorageGet(key) {
  try {
    if (typeof localStorage === 'undefined') return null;
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function safeStorageSet(key, val) {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(key, val);
  } catch {
    // Sandboxed iframe or private mode — silently fall back to in-memory state.
  }
}

function getSdk() {
  if (typeof window !== 'undefined' && window && window.Wavedash) return window.Wavedash;
  if (typeof globalThis !== 'undefined' && globalThis.window && globalThis.window.Wavedash) {
    return globalThis.window.Wavedash;
  }
  return null;
}

function mergeSaveData(base, incoming) {
  const out = defaultSave();
  const a = base || {};
  const b = incoming || {};

  // Bests: lower (more negative / fewer strokes relative to par) is better.
  const bests = { ...(a.bests || {}) };
  for (const [k, v] of Object.entries(b.bests || {})) {
    if (typeof v === 'number' && Number.isFinite(v)) {
      bests[k] = typeof bests[k] === 'number' ? Math.min(bests[k], v) : v;
    }
  }
  out.bests = bests;

  // Stars: higher (1..3) is better.
  const stars = { ...(a.stars || {}) };
  for (const [k, v] of Object.entries(b.stars || {})) {
    if (typeof v === 'number' && Number.isFinite(v)) {
      stars[k] = typeof stars[k] === 'number' ? Math.max(stars[k], v) : v;
    }
  }
  out.stars = stars;

  // Hole records: fewer strokes and more stars win, field by field.
  const holes = {};
  for (const src of [a.holes, b.holes]) {
    for (const [cid, byHole] of Object.entries(src || {})) {
      if (!byHole || typeof byHole !== 'object') continue;
      holes[cid] = holes[cid] || {};
      for (const [num, rec] of Object.entries(byHole)) {
        if (!rec || typeof rec !== 'object') continue;
        const cur = holes[cid][num] || {};
        const best = Number.isFinite(rec.best) ? rec.best : null;
        const stars = Number.isFinite(rec.stars) ? Math.max(0, Math.min(3, Math.floor(rec.stars))) : 0;
        holes[cid][num] = {
          best: best === null ? cur.best ?? null : cur.best == null ? best : Math.min(cur.best, best),
          stars: Math.max(cur.stars || 0, stars),
        };
      }
    }
  }
  out.holes = holes;

  // Rounds completed per course: higher wins (counts only grow).
  const courseRounds = { ...(a.courseRounds || {}) };
  for (const [k, v] of Object.entries(b.courseRounds || {})) {
    if (Number.isFinite(v)) courseRounds[k] = Math.max(courseRounds[k] || 0, v);
  }
  out.courseRounds = courseRounds;

  // Best round scorecard: the one with fewer total strokes wins.
  const total = (r) => (Array.isArray(r) ? r.reduce((x, y) => x + (Number(y) || 0), 0) : Infinity);
  const bestRounds = { ...(a.bestRounds || {}) };
  for (const [k, v] of Object.entries(b.bestRounds || {})) {
    if (!Array.isArray(v) || v.some((n) => !Number.isFinite(n))) continue;
    if (!Array.isArray(bestRounds[k]) || total(v) < total(bestRounds[k])) bestRounds[k] = [...v];
  }
  out.bestRounds = bestRounds;

  // Career stats: higher is better.
  const statsA = a.stats || {};
  const statsB = b.stats || {};
  for (const k of Object.keys(out.stats)) {
    const va = typeof statsA[k] === 'number' && Number.isFinite(statsA[k]) ? statsA[k] : 0;
    const vb = typeof statsB[k] === 'number' && Number.isFinite(statsB[k]) ? statsB[k] : 0;
    out.stats[k] = Math.max(va, vb);
  }

  // Settings: overlay incoming over base over defaults.
  out.settings = {
    ...out.settings,
    ...(a.settings || {}),
    ...(b.settings || {}),
  };

  // Active round: prefer incoming if defined, else base.
  if (b.activeRound !== undefined) out.activeRound = b.activeRound;
  else if (a.activeRound !== undefined) out.activeRound = a.activeRound;

  return out;
}

function hydrateFromLocalStorage() {
  let state = defaultSave();
  const raw = safeStorageGet(SAVE_KEY);
  let hasV1 = false;
  if (raw) {
    try {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') {
        state = mergeSaveData(state, parsed);
        hasV1 = true;
      }
    } catch {
      // Ignore corrupt JSON
    }
  }

  // Only scan legacy keys on first boot before dg_save_v1 exists
  if (hasV1) return state;

  // Migrate legacy keys if present
  for (const cid of COURSE_IDS) {
    const bRaw = safeStorageGet(`dg_best_${cid}`);
    if (bRaw !== null && bRaw !== '') {
      const n = Number(bRaw);
      if (Number.isFinite(n)) {
        state.bests[cid] = typeof state.bests[cid] === 'number' ? Math.min(state.bests[cid], n) : n;
      }
    }
    const sRaw = safeStorageGet(`dg_stars_${cid}`);
    if (sRaw !== null && sRaw !== '') {
      const n = Number(sRaw);
      if (Number.isFinite(n)) {
        state.stars[cid] = typeof state.stars[cid] === 'number' ? Math.max(state.stars[cid], n) : n;
      }
    }
  }

  const careerRaw = safeStorageGet('dg_career_stats');
  if (careerRaw) {
    try {
      const c = JSON.parse(careerRaw);
      if (c && typeof c === 'object') {
        for (const k of Object.keys(state.stats)) {
          if (typeof c[k] === 'number' && Number.isFinite(c[k])) {
            state.stats[k] = Math.max(state.stats[k], c[k]);
          }
        }
      }
    } catch {
      // ignore
    }
  }

  const tod = safeStorageGet('dg_tod');
  if (tod) state.settings.tod = tod;
  const wind = safeStorageGet('dg_wind');
  if (wind) state.settings.wind = wind;
  const muted = safeStorageGet('dg_music_muted');
  if (muted !== null) state.settings.musicMuted = muted === '1' || muted === 'true';
  const mVol = safeStorageGet('dg_music_vol');
  if (mVol !== null && Number.isFinite(Number(mVol))) state.settings.musicVol = Number(mVol);
  const sVol = safeStorageGet('dg_sfx_vol');
  if (sVol !== null && Number.isFinite(Number(sVol))) state.settings.sfxVol = Number(sVol);
  const cSens = safeStorageGet('dg_cam_sens');
  if (cSens !== null && Number.isFinite(Number(cSens))) state.settings.camSens = Number(cSens);
  const qual = safeStorageGet('dg_quality');
  if (qual) state.settings.quality = qual;

  return state;
}

export function createPlatform() {
  let save = hydrateFromLocalStorage();
  let readyCalled = false;
  let cloudTimer = null;
  let cloudInFlight = false;
  let cloudPending = false;

  function isWavedash() {
    return !!getSdk();
  }

  function reportProgress(p) {
    const clamped = Math.max(0, Math.min(1, Number.isFinite(p) ? p : 0));
    try {
      getSdk()?.updateLoadProgressZeroToOne?.(clamped);
    } catch {
      // never throw
    }
    return clamped;
  }

  function ready() {
    if (readyCalled) return false;
    readyCalled = true;
    reportProgress(1);
    try {
      const sdk = getSdk();
      sdk?.init?.({ debug: false });
      sdk?.loadComplete?.();
    } catch {
      // never throw
    }
    return true;
  }

  function getUser() {
    try {
      return getSdk()?.getUser?.() || null;
    } catch {
      return null;
    }
  }

  function persistLocal(data, patch = null) {
    safeStorageSet(SAVE_KEY, JSON.stringify(data));
    // Only mirror legacy per-course keys when bests/stars changed (or full sync)
    if (!patch || patch.bests) {
      const bestSrc = patch && patch.bests ? patch.bests : data.bests;
      for (const cid in bestSrc || {}) {
        const val = data.bests[cid];
        if (typeof val === 'number' && Number.isFinite(val)) {
          safeStorageSet(`dg_best_${cid}`, String(val));
        }
      }
    }
    if (!patch || patch.stars) {
      const starSrc = patch && patch.stars ? patch.stars : data.stars;
      for (const cid in starSrc || {}) {
        const val = data.stars[cid];
        if (typeof val === 'number' && Number.isFinite(val)) {
          safeStorageSet(`dg_stars_${cid}`, String(val));
        }
      }
    }
  }

  async function flushCloud() {
    const sdk = getSdk();
    if (!sdk || typeof sdk.writeLocalFile !== 'function' || typeof sdk.uploadRemoteFile !== 'function') {
      return false;
    }
    if (cloudInFlight) {
      cloudPending = true;
      return true;
    }
    cloudInFlight = true;
    try {
      do {
        cloudPending = false;
        const payload = JSON.stringify(save);
        await sdk.writeLocalFile(CLOUD_FILE, payload);
        await sdk.uploadRemoteFile(CLOUD_FILE);
      } while (cloudPending);
      return true;
    } catch {
      return false;
    } finally {
      cloudInFlight = false;
    }
  }

  function scheduleCloudUpload(immediate = false) {
    const sdk = getSdk();
    if (!sdk || typeof sdk.writeLocalFile !== 'function' || typeof sdk.uploadRemoteFile !== 'function') {
      return;
    }
    if (cloudTimer) {
      clearTimeout(cloudTimer);
      cloudTimer = null;
    }
    if (immediate) {
      void flushCloud();
    } else {
      cloudTimer = setTimeout(() => {
        cloudTimer = null;
        void flushCloud();
      }, 400);
    }
  }

  function getSave() {
    return clone(save);
  }

  function saveState(patch = {}, opts = {}) {
    if (patch && typeof patch === 'object') {
      save = mergeSaveData(save, patch);
    }
    persistLocal(save, patch);
    scheduleCloudUpload(Boolean(opts && opts.flush));
    return getSave();
  }

  async function syncFromCloud(onMerged) {
    const sdk = getSdk();
    if (!sdk || typeof sdk.downloadRemoteFile !== 'function' || typeof sdk.readLocalFile !== 'function') {
      return getSave();
    }
    try {
      await sdk.downloadRemoteFile(CLOUD_FILE);
      const raw = await sdk.readLocalFile(CLOUD_FILE);
      if (raw) {
        const text = typeof raw === 'string' ? raw : new TextDecoder().decode(raw);
        const parsed = JSON.parse(text);
        if (parsed && typeof parsed === 'object') {
          save = mergeSaveData(save, parsed);
          persistLocal(save);
          onMerged?.(getSave());
        }
      }
    } catch {
      // Cloud file may not exist yet for first-time players — stay resilient.
    }
    return getSave();
  }

  function submitCourseScore(courseId, strokes, par) {
    try {
      const sdk = getSdk();
      if (sdk && typeof sdk.uploadLeaderboardScore === 'function') {
        sdk.uploadLeaderboardScore(`course_${courseId}`, strokes, true);
        return true;
      }
    } catch {
      // never throw
    }
    return false;
  }

  return {
    isWavedash,
    reportProgress,
    ready,
    getUser,
    getSave,
    saveState,
    syncFromCloud,
    submitCourseScore,
  };
}

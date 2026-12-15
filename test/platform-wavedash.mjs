import { createPlatform } from '../src/platform.js';

let failed = 0;
function assert(cond, msg) {
  if (!cond) {
    failed += 1;
    console.error('FAIL', msg);
  } else {
    console.log('ok', msg);
  }
}

// --- 1. Local / restricted-localStorage environment (throwing storage, no Wavedash) ---
const prevWindow = globalThis.window;
const prevStorage = globalThis.localStorage;

globalThis.window = undefined;
globalThis.localStorage = {
  getItem() { throw new Error('SecurityError: sandboxed'); },
  setItem() { throw new Error('SecurityError: sandboxed'); },
};

const localPlat = createPlatform();
assert(localPlat.isWavedash() === false, 'isWavedash() is false without window.Wavedash');
assert(localPlat.getUser() === null, 'getUser() returns null without SDK');
assert(localPlat.reportProgress(1.5) === 1, 'reportProgress clamps >1 to 1');
assert(localPlat.reportProgress(-0.3) === 0, 'reportProgress clamps <0 to 0');
assert(localPlat.ready() === true, 'ready() succeeds on first call');
assert(localPlat.ready() === false, 'ready() is idempotent on second call');
const savedLocal = localPlat.saveState({ bests: { moab: -3 }, stars: { moab: 3 }, stats: { birdies: 4 } });
assert(savedLocal.bests.moab === -3 && savedLocal.stars.moab === 3, 'saveState works in-memory when localStorage throws');
assert(localPlat.submitCourseScore('moab', 26, 29) === false, 'submitCourseScore safely returns false without SDK');

// --- 2. Mock window.Wavedash environment ---
const calls = { progress: [], init: 0, loadComplete: 0, writes: [], uploads: [], downloads: [], scores: [] };
const mockFiles = {
  'disc-golf-save.json': JSON.stringify({
    v: 1,
    bests: { moab: -5, pumpkin: -2 },
    stars: { moab: 3, pumpkin: 2 },
    stats: { rounds: 7, aces: 1, birdies: 22 },
  }),
};

const memStore = new Map();
globalThis.localStorage = {
  getItem(k) { return memStore.has(k) ? memStore.get(k) : null; },
  setItem(k, v) { memStore.set(k, String(v)); },
};
globalThis.window = {
  Wavedash: {
    updateLoadProgressZeroToOne(p) { calls.progress.push(p); },
    init(opts) { calls.init += 1; },
    loadComplete() { calls.loadComplete += 1; },
    getUser() { return { id: 'wd_123', name: 'DiscPro' }; },
    async writeLocalFile(name, data) { calls.writes.push(name); mockFiles[name] = data; },
    async uploadRemoteFile(name) { calls.uploads.push(name); },
    async downloadRemoteFile(name) { calls.downloads.push(name); },
    async readLocalFile(name) { return mockFiles[name] || null; },
    uploadLeaderboardScore(board, score, lowerIsBetter) { calls.scores.push({ board, score, lowerIsBetter }); },
  },
};

const wdPlat = createPlatform();
assert(wdPlat.isWavedash() === true, 'isWavedash() is true when window.Wavedash exists');
assert(wdPlat.getUser()?.name === 'DiscPro', 'getUser() returns Wavedash user');
wdPlat.reportProgress(0.45);
assert(calls.progress[0] === 0.45, 'reportProgress forwards to Wavedash SDK');
assert(wdPlat.ready() === true && wdPlat.ready() === false, 'Wavedash ready() handshake is idempotent');
assert(calls.init === 1 && calls.loadComplete === 1, 'Wavedash init() and loadComplete() called exactly once');

// Local better score on pumpkin (-4 vs cloud -2), worse on moab (-1 vs cloud -5)
wdPlat.saveState({ bests: { pumpkin: -4, moab: -1 }, stars: { pumpkin: 3, moab: 1 }, stats: { rounds: 3, birdies: 10 } }, { flush: true });
await new Promise((r) => setTimeout(r, 20));
assert(calls.writes.includes('disc-golf-save.json') && calls.uploads.includes('disc-golf-save.json'), 'saveState flushes to Wavedash cloud');

// Restore cloud file for merge test
mockFiles['disc-golf-save.json'] = JSON.stringify({
  v: 1,
  bests: { moab: -5, pumpkin: -2 },
  stars: { moab: 3, pumpkin: 2 },
  stats: { rounds: 7, aces: 1, birdies: 22 },
});

let mergedCb = null;
const merged = await wdPlat.syncFromCloud((m) => { mergedCb = m; });
assert(calls.downloads.includes('disc-golf-save.json'), 'syncFromCloud downloads disc-golf-save.json');
assert(mergedCb !== null, 'syncFromCloud invokes onMerged callback');
assert(merged.bests.pumpkin === -4 && merged.bests.moab === -5, 'cloud merge keeps lower (better) best scores');
assert(merged.stars.pumpkin === 3 && merged.stars.moab === 3, 'cloud merge keeps higher stars');
assert(merged.stats.rounds === 7 && merged.stats.aces === 1 && merged.stats.birdies === 22, 'cloud merge keeps higher career stats');

assert(wdPlat.submitCourseScore('moab', 24, 29) === true, 'submitCourseScore returns true with Wavedash SDK');
assert(
  calls.scores.length === 1 && calls.scores[0].board === 'course_moab' && calls.scores[0].score === 24 && calls.scores[0].lowerIsBetter === true,
  'submitCourseScore calls uploadLeaderboardScore(course_moab, 24, true)'
);

globalThis.window = prevWindow;
globalThis.localStorage = prevStorage;

// Progress records merge field by field: best strokes go down, stars go up.
const progPlat = createPlatform();
progPlat.saveState({ holes: { maple: { 3: { best: 4, stars: 1 } } } });
progPlat.saveState({ holes: { maple: { 3: { best: 3, stars: 2 } } } });
progPlat.saveState({ holes: { maple: { 3: { best: 5, stars: 0 } } } });
const rec = progPlat.getSave().holes.maple[3];
assert(rec.best === 3 && rec.stars === 2, `hole record keeps best 3 and 2 stars (got ${JSON.stringify(rec)})`);
progPlat.saveState({ courseRounds: { maple: 2 } });
progPlat.saveState({ courseRounds: { maple: 1 } });
assert(progPlat.getSave().courseRounds.maple === 2, 'course round count never goes down');
progPlat.saveState({ bestRounds: { maple: [3, 3, 3, 3, 3, 3, 3, 3, 3] } });
progPlat.saveState({ bestRounds: { maple: [4, 4, 4, 4, 4, 4, 4, 4, 4] } });
assert(progPlat.getSave().bestRounds.maple[0] === 3, 'best round keeps the lower-total scorecard');

if (failed) {
  console.error(`${failed} platform-wavedash assertion(s) failed`);
  process.exit(1);
}
console.log('all platform-wavedash assertions passed');

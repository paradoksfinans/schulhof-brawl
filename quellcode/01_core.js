'use strict';
/* ═══════════════════════════════════════════════════════════════
   SCHULHOF BRAWL — ULTIMATE EDITION
   01 CORE: canvas, utils, save, audio, music
   ═══════════════════════════════════════════════════════════════ */
const cv = document.getElementById('c');
const wctx = cv.getContext('2d', { alpha: false });          // world layer (goes through the light engine)
const hudCv = document.getElementById('hud'), hctx = hudCv.getContext('2d'); // crisp overlay layer: HUD, texts, controls
let ctx = wctx, RS = 2;                                       // RS = render scale of the world layer
const HUD_RS = 2;
const wrapEl = document.getElementById('wrap');
let W = 480, H = 854, SAFE_TOP = 0, SAFE_BOT = 0, CSS_SCALE = 1;

function resize() {
  const r = wrapEl.getBoundingClientRect();
  W = 480;
  H = Math.round(clamp(480 * r.height / Math.max(1, r.width), 760, 1120));
  cv.width = Math.round(W * RS); cv.height = Math.round(H * RS); wctx.setTransform(RS, 0, 0, RS, 0, 0);
  hudCv.width = W * HUD_RS; hudCv.height = H * HUD_RS; hctx.setTransform(HUD_RS, 0, 0, HUD_RS, 0, 0); hctx.imageSmoothingEnabled = false;
  CSS_SCALE = W / r.width;
  const probe = document.getElementById('safeprobe');
  const ps = probe ? getComputedStyle(probe) : null;
  SAFE_TOP = ps ? Math.round(parseFloat(ps.paddingTop) * CSS_SCALE) : 0;
  SAFE_BOT = ps ? Math.round(parseFloat(ps.paddingBottom) * CSS_SCALE) : 0;
  wctx.imageSmoothingEnabled = false;
  if (typeof onResizeHooks !== 'undefined') onResizeHooks.forEach(f => f());
}
const onResizeHooks = [];

/* ── math ── */
function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
const lerp = (a, b, k) => a + (b - a) * k;
const rnd = (a = 1, b) => b === undefined ? Math.random() * a : a + Math.random() * (b - a);
const rint = (a, b) => Math.floor(rnd(a, b + 1));
const pick = arr => arr[Math.floor(Math.random() * arr.length)];
const dist = (ax, ay, bx, by) => Math.hypot(ax - bx, ay - by);
const normA = a => { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; };
const easeOut = k => 1 - Math.pow(1 - k, 3);
const easeOutBack = k => { const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(k - 1, 3) + c1 * Math.pow(k - 1, 2); };
function mkR(seed) { let s = seed >>> 0 || 1; return () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; }; }
function hashStr(str) { let h = 2166136261; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
const FONT = s => `${s}px PS2P, "Courier New", monospace`;
const fmt = n => { n = Math.floor(n); return n >= 10000 ? (n / 1000).toFixed(n >= 100000 ? 0 : 1).replace('.', ',') + 'k' : String(n).replace(/\B(?=(\d{3})+(?!\d))/g, '.'); };

/* ── color ── */
function hex2rgb(h) { h = h.replace('#', ''); if (h.length === 3) h = h.split('').map(c => c + c).join(''); const n = parseInt(h, 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }
function rgb2hex(r, g, b) { return '#' + [r, g, b].map(v => clamp(Math.round(v), 0, 255).toString(16).padStart(2, '0')).join(''); }
/* amt -1..1 : negative darkens (with slight hue shift toward blue/purple), positive lightens (toward warm) */
function shade(hex, amt) {
  const [r, g, b] = hex2rgb(hex);
  if (amt < 0) { const k = 1 + amt; return rgb2hex(r * k + 6 * -amt, g * k, b * k + 22 * -amt); }
  return rgb2hex(r + (255 - r) * amt, g + (255 - g) * amt * 0.95, b + (255 - b) * amt * 0.85);
}
function mixHex(a, b, k) { const A = hex2rgb(a), B = hex2rgb(b); return rgb2hex(lerp(A[0], B[0], k), lerp(A[1], B[1], k), lerp(A[2], B[2], k)); }
function rgba(hex, a) { const [r, g, b] = hex2rgb(hex); return `rgba(${r},${g},${b},${a})`; }
function newCanvas(w, h) { const c = document.createElement('canvas'); c.width = Math.max(1, w | 0); c.height = Math.max(1, h | 0); const g = c.getContext('2d'); g.imageSmoothingEnabled = false; return [c, g]; }

/* ── date ── */
function todayStr(d = new Date()) { return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
function dayDiff(a, b) { const pa = a.split('-').map(Number), pb = b.split('-').map(Number); return Math.round((Date.UTC(pb[0], pb[1] - 1, pb[2]) - Date.UTC(pa[0], pa[1] - 1, pa[2])) / 864e5); }

/* ═══════════════════ SAVE ═══════════════════ */
const SAVE_KEY = 'schulhofBrawl_ultimate_v3';
function defaultSave() {
  return {
    v: 3, name: '', created: Date.now(),
    coins: 150, earned: 0, xp: 0, level: 1,
    stats: { kraft: 1, ausdauer: 1, tempo: 1, technik: 1 },
    tier: 0, ladder: 0, champion: false,
    items: { riegel: 2, cola: 1, chili: 0, schoner: 0, pfeife: 0 },
    upgrades: {},
    specials: { owned: ['wirbel'], eq: 'wirbel' },
    look: { skin: '#f0b98a', hair: '#5a2c12', hairStyle: 'stachel', top: '#5f7a2e', topStyle: 'jacke', pants: '#2a2f45', shoes: '#6a3a1c', acc: 'none' },
    owned: { hairStyle: ['kurz', 'stachel', 'locken'], hair: ['#5a2c12', '#1a1410', '#c8a050', '#8a3a18'], topStyle: ['jacke', 'shirt'], top: ['#5f7a2e', '#2e5ea8', '#a83030', '#3a3a44'], pants: ['#2a2f45', '#2e2e2e', '#4a3a2a'], acc: ['none'] },
    trophies: [0, 0, 0, 0, 0],
    rec: { wins: 0, losses: 0, ko: 0, bestCombo: 0, perfects: 0, counters: 0, specialHits: 0, specialKO: 0, hits: 0, fights: 0, marathonBest: 0, cups: 0, trainings: 0, flawless: 0, styleBuys: 0, questsDone: 0, bestStreak: 0 },
    streak: 0,
    board: [],
    daily: { last: '', day: 0, best: 0 },
    quests: { date: '', list: [], chest: false },
    ach: {},
    settings: { music: true, sfx: true, vib: true, range: true, diff: 1 },
    tutorialDone: false,
  };
}
let save;
function deepMerge(base, add) {
  for (const k in add) {
    if (add[k] && typeof add[k] === 'object' && !Array.isArray(add[k]) && base[k] && typeof base[k] === 'object' && !Array.isArray(base[k])) deepMerge(base[k], add[k]);
    else if (add[k] !== undefined) base[k] = add[k];
  }
  return base;
}
function loadSave() {
  save = defaultSave();
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (raw) { deepMerge(save, JSON.parse(raw)); return; }
    // migrate older career save (Karriere-Edition)
    const old = localStorage.getItem('schulhofBrawlKarriere_v1');
    if (old) {
      const o = JSON.parse(old);
      save.coins += Math.min(3000, o.coins || 0);
      save.tier = clamp(o.tier || 0, 0, 4);
      if (o.stats) for (const k in save.stats) save.stats[k] = clamp(o.stats[k] || 1, 1, 30);
      if (o.rec) { save.rec.wins = o.rec.wins || 0; save.rec.losses = o.rec.losses || 0; save.rec.ko = o.rec.ko || 0; }
      save.tutorialDone = true; save.name = 'CHAMP';
    }
  } catch (e) { save = defaultSave(); }
}
let _saveT = 0;
function persist() { try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch (e) { } }
loadSave();

/* ═══════════════════ AUDIO ═══════════════════ */
let AC = null, sfxG = null, musG = null, _noise = null;
function initAudio() {
  if (AC) { if (AC.state === 'suspended') AC.resume(); return; }
  try {
    AC = new (window.AudioContext || window.webkitAudioContext)();
    const master = AC.createGain(); master.gain.value = 0.9;
    const comp = AC.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 4;
    master.connect(comp); comp.connect(AC.destination);
    sfxG = AC.createGain(); sfxG.connect(master);
    musG = AC.createGain(); musG.connect(master);
    applyVolumes();
    // crowd bed
    const src = AC.createBufferSource(); src.buffer = noiseBuf(); src.loop = true;
    const bp = AC.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 480; bp.Q.value = 0.5;
    crowdG = AC.createGain(); crowdG.gain.value = 0;
    src.connect(bp); bp.connect(crowdG); crowdG.connect(sfxG); src.start();
    Music.start();
  } catch (e) { AC = null; }
}
let crowdG = null;
function setCrowd(v) { if (crowdG) crowdG.gain.setTargetAtTime(v, AC.currentTime, 0.4); }
function applyVolumes() { if (!AC) return; sfxG.gain.value = save.settings.sfx ? 0.55 : 0; musG.gain.value = save.settings.music ? 0.32 : 0; }
function noiseBuf() {
  if (_noise) return _noise;
  _noise = AC.createBuffer(1, AC.sampleRate, AC.sampleRate);
  const d = _noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  return _noise;
}
function env(dest, peak, a, d, t0) {
  const g = AC.createGain(), n = t0 || AC.currentTime;
  g.gain.setValueAtTime(0.0001, n);
  g.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), n + a);
  g.gain.exponentialRampToValueAtTime(0.0001, n + a + d);
  g.connect(dest); return g;
}
function osc(type, f, dest, peak, a, d, t0, f2, glide) {
  const n = t0 || AC.currentTime, o = AC.createOscillator(); o.type = type;
  o.frequency.setValueAtTime(f, n); if (f2) o.frequency.exponentialRampToValueAtTime(f2, n + (glide || d));
  o.connect(env(dest, peak, a, d, n)); o.start(n); o.stop(n + a + d + 0.05); return o;
}
function noise(dest, peak, a, d, t0, ftype, f, f2, q) {
  const n = t0 || AC.currentTime, s = AC.createBufferSource(); s.buffer = noiseBuf();
  const fl = AC.createBiquadFilter(); fl.type = ftype || 'highpass'; fl.frequency.setValueAtTime(f || 1000, n);
  if (f2) fl.frequency.exponentialRampToValueAtTime(f2, n + a + d); if (q) fl.Q.value = q;
  s.connect(fl); fl.connect(env(dest, peak, a, d, n)); s.start(n, Math.random() * 0.5); s.stop(n + a + d + 0.05);
}
const sfx = {
  ui() { if (!AC) return; osc('square', 880, sfxG, 0.06, 0.003, 0.05, 0, 1320, 0.04); },
  back() { if (!AC) return; osc('square', 660, sfxG, 0.05, 0.003, 0.06, 0, 440, 0.05); },
  error() { if (!AC) return; osc('square', 140, sfxG, 0.08, 0.004, 0.18); },
  swing() { if (!AC) return; noise(sfxG, 0.12, 0.005, 0.09, 0, 'bandpass', 2600, 700, 1.2); },
  whoosh() { if (!AC) return; noise(sfxG, 0.16, 0.02, 0.2, 0, 'bandpass', 400, 2400, 0.8); },
  hit(kind, combo) {
    if (!AC) return; const c = Math.min(combo || 0, 6);
    const big = kind === 'kick' || kind === 'special';
    osc('square', (big ? 120 : 180) * (1 + c * 0.05), sfxG, big ? 0.32 : 0.25, 0.003, big ? 0.17 : 0.1, 0, big ? 36 : 60);
    noise(sfxG, big ? 0.26 : 0.18, 0.002, big ? 0.09 : 0.05, 0, 'highpass', 800);
    if (kind === 'special') osc('sawtooth', 70, sfxG, 0.2, 0.005, 0.35, 0, 30);
  },
  crit() { if (!AC) return; osc('square', 1400, sfxG, 0.08, 0.002, 0.08, 0, 2400); this.hit('special', 4); },
  cheer(v) { if (!AC) return; noise(sfxG, 0.05 + v * 0.18, 0.06, 0.7 + v * 0.4, 0, 'bandpass', 900, 1400, 0.7); },
  bell() { if (!AC) return; const n = AC.currentTime; [880, 1320, 1760].forEach((f, i) => osc('sine', f, sfxG, [0.16, 0.08, 0.04][i], 0.004, 1.1, n)); },
  beep(f, d = 0.09, g = 0.1) { if (!AC) return; osc('square', f, sfxG, g, 0.003, d); },
  coin() { if (!AC) return; const n = AC.currentTime; osc('square', 1046, sfxG, 0.06, 0.002, 0.06, n); osc('square', 1568, sfxG, 0.06, 0.002, 0.12, n + 0.06); },
  ko() { if (!AC) return; osc('sine', 110, sfxG, 0.4, 0.004, 0.7, 0, 26); this.hit('special', 6); this.cheer(1); },
  power() { if (!AC) return; const n = AC.currentTime; [523, 659, 784, 1046].forEach((f, i) => osc('square', f, sfxG, 0.05, 0.002, 0.08, n + i * 0.05)); },
  charge() { if (!AC) return; osc('sawtooth', 110, sfxG, 0.09, 0.05, 0.3, 0, 660, 0.3); },
  special() { if (!AC) return; noise(sfxG, 0.22, 0.01, 0.35, 0, 'bandpass', 300, 3000, 0.6); osc('square', 220, sfxG, 0.1, 0.005, 0.3, 0, 880); },
  perfect() { if (!AC) return; const n = AC.currentTime; osc('sine', 1760, sfxG, 0.12, 0.003, 0.3, n); osc('sine', 2637, sfxG, 0.07, 0.003, 0.4, n + 0.05); },
  whistle() { if (!AC) return; const n = AC.currentTime; const o = AC.createOscillator(); o.type = 'square'; o.frequency.value = 2300; const lfo = AC.createOscillator(); lfo.frequency.value = 28; const lg = AC.createGain(); lg.gain.value = 120; lfo.connect(lg); lg.connect(o.frequency); const f = AC.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 2400; o.connect(f); f.connect(env(sfxG, 0.12, 0.01, 0.75, n)); o.start(n); lfo.start(n); o.stop(n + 0.8); lfo.stop(n + 0.8); },
  levelup() { if (!AC) return; const n = AC.currentTime; [523, 659, 784, 1046, 1318].forEach((f, i) => osc('square', f, sfxG, 0.06, 0.003, 0.14, n + i * 0.07)); },
  eat() { if (!AC) return; const n = AC.currentTime; for (let i = 0; i < 3; i++) noise(sfxG, 0.12, 0.004, 0.05, n + i * 0.09, 'bandpass', 1200, 900, 2); osc('sine', 660, sfxG, 0.06, 0.01, 0.2, n + 0.3, 990); },
  step() { if (!AC) return; noise(sfxG, 0.03, 0.002, 0.03, 0, 'lowpass', 600); },
  dizzy() { if (!AC) return; const n = AC.currentTime; for (let i = 0; i < 4; i++) osc('sine', 1200 - i * 150, sfxG, 0.05, 0.003, 0.09, n + i * 0.08); },
};
let _lastVib = 0;
function buzz(p) { if (!save.settings.vib) return; const now = performance.now(); if (now - _lastVib < 40) return; _lastVib = now; try { navigator.vibrate && navigator.vibrate(p); } catch (e) { } }

/* ═══════════════════ MUSIC (procedural chiptune) ═══════════════════ */
const mtof = m => 440 * Math.pow(2, (m - 69) / 12);
const TRACKS = {
  menu: { bpm: 100, chords: [[57, 'm'], [53, 'M'], [48, 'M'], [55, 'M']], drums: ['k.......s.......', 'k.....k.s.......'], hat: 'x.x.x.x.x.x.x.x.', bassPat: 'r...r.o.r...r.o.', lead: [76, 0, 0, 72, 0, 74, 0, 0, 76, 0, 79, 0, 76, 0, 74, 0, 72, 0, 0, 69, 0, 72, 0, 0, 74, 0, 72, 0, 69, 0, 0, 0, 67, 0, 0, 72, 0, 76, 0, 0, 79, 0, 76, 0, 74, 0, 72, 0, 74, 0, 0, 71, 0, 67, 0, 0, 71, 0, 74, 0, 0, 0, 0, 0], leadVol: 0.035, arp: true },
  fight: { bpm: 140, chords: [[52, 'm'], [52, 'm'], [48, 'M'], [50, 'M']], drums: ['k...s...k.k.s...', 'k...s...k.k.s.s.'], hat: 'xxxxxxxxxxxxxxxx', bassPat: 'rorororororororo', lead: [64, 0, 67, 0, 71, 0, 72, 71, 0, 67, 0, 64, 0, 0, 62, 0, 64, 0, 67, 0, 71, 0, 74, 72, 0, 71, 0, 67, 0, 0, 0, 0, 72, 0, 71, 0, 67, 0, 64, 0, 67, 0, 69, 0, 67, 0, 64, 0, 66, 0, 69, 0, 74, 0, 72, 0, 71, 0, 69, 0, 66, 0, 62, 0], leadVol: 0.04 },
  boss: { bpm: 150, chords: [[50, 'm'], [46, 'M'], [43, 'm'], [45, 'M']], drums: ['k.k.s...k.k.s..k', 'k.k.s.k.k.k.s.ss'], hat: 'x.xxx.xxx.xxx.xx', bassPat: 'rrorrrorrrorrror', lead: [74, 0, 0, 77, 0, 0, 81, 0, 80, 0, 77, 0, 74, 0, 73, 0, 70, 0, 0, 74, 0, 0, 77, 0, 76, 0, 74, 0, 70, 0, 69, 0, 67, 0, 0, 70, 0, 0, 74, 0, 72, 0, 70, 0, 67, 0, 65, 0, 69, 0, 73, 0, 76, 0, 79, 0, 81, 0, 79, 0, 76, 0, 73, 0], leadVol: 0.04 },
};
const Music = {
  name: null, step: 0, next: 0, iv: null, pend: null,
  start() { if (this.iv) return; this.iv = setInterval(() => this.tick(), 25); if (this.pend) { const p = this.pend; this.pend = null; this.play(p); } },
  play(name) {
    if (!AC) { this.pend = name; return; }
    if (this.name === name) return;
    this.name = name; this.step = 0; this.next = AC.currentTime + 0.08;
  },
  stop() { this.name = null; },
  tick() {
    if (!AC || !this.name || AC.state !== 'running') return;
    const tr = TRACKS[this.name]; const sd = 60 / tr.bpm / 4;
    if (this.next < AC.currentTime - 0.3) this.next = AC.currentTime + 0.05;
    while (this.next < AC.currentTime + 0.15) { this.sched(tr, this.step, this.next, sd); this.next += sd; this.step++; }
  },
  sched(tr, st, t0, sd) {
    if (!save.settings.music) return;
    const bar = Math.floor(st / 16) % 4, s = st % 16, ch = tr.chords[bar];
    const d = tr.drums[Math.floor(st / 64) % tr.drums.length][s];
    if (d === 'k') osc('sine', 150, musG, 0.55, 0.002, 0.16, t0, 42, 0.12);
    if (d === 's') noise(musG, 0.22, 0.002, 0.11, t0, 'highpass', 1400);
    if (tr.hat[s] === 'x') noise(musG, 0.05, 0.001, 0.025, t0, 'highpass', 7500);
    const bp = tr.bassPat[s];
    if (bp !== '.') osc('triangle', mtof(ch[0] - 12 + (bp === 'o' ? 12 : 0)), musG, 0.28, 0.004, sd * 0.85, t0);
    if (tr.arp && s % 2 === 0) { const iv = ch[1] === 'm' ? [0, 3, 7, 12] : [0, 4, 7, 12]; osc('square', mtof(ch[0] + 12 + iv[(s / 2) % 4]), musG, 0.018, 0.003, sd * 1.4, t0); }
    const ln = tr.lead[st % 64];
    if (ln) osc('square', mtof(ln), musG, tr.leadVol, 0.004, sd * 1.8, t0);
  },
  stinger(kind) {
    if (!AC || !save.settings.music) return;
    const n = AC.currentTime + 0.02; this.name = null;
    const seq = kind === 'win' ? [60, 64, 67, 72, 76, 79, 84] : kind === 'promo' ? [60, 64, 67, 72, 67, 72, 76, 79, 84, 88] : [67, 63, 60, 55];
    seq.forEach((m, i) => { osc('square', mtof(m), musG, 0.06, 0.003, kind === 'lose' ? 0.32 : 0.16, n + i * (kind === 'lose' ? 0.26 : 0.09)); osc('triangle', mtof(m - 12), musG, 0.15, 0.003, 0.16, n + i * (kind === 'lose' ? 0.26 : 0.09)); });
  },
};
document.addEventListener('visibilitychange', () => { if (!AC) return; if (document.hidden) AC.suspend(); else AC.resume(); });


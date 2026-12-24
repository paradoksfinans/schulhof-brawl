/* ═══════════════════════════════════════════════════════════════
   03b GFX: HD arenas, cast shadows, weather, dynamic lights and
   the WebGL light engine (bloom, depth of field, shockwaves, grading)
   ═══════════════════════════════════════════════════════════════ */
const WINTER = (() => { const d = new Date(), m = d.getMonth(), q = d.getDate(); return m === 11 || (m === 0 && q <= 15); })();
const XMAS = (() => { const d = new Date(); return d.getMonth() === 11 && d.getDate() <= 26; })();
const isSnowy = i => WINTER && (i === 0 || i === 1);

/* ── value noise ── */
const _nz = (() => { const r = mkR(4711), a = new Float32Array(4096); for (let i = 0; i < 4096; i++) a[i] = r(); return a; })();
function vnoise(x, y) {
  const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi, u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
  const h = (a, b) => _nz[(a * 57 + b * 131) & 4095];
  return lerp(lerp(h(xi, yi), h(xi + 1, yi), u), lerp(h(xi, yi + 1), h(xi + 1, yi + 1), u), v);
}

/* ═══ HD ARENA PASS: 2x edge-aware upscale + relief light + material detail ═══ */
const WALL_H = [79, 72, 70, 74, 77]; // texel height of the backdrop
function hdArena(src, idx) {
  const w = src.width, h = src.height, Wd = w * 2, Hd = h * 2;
  const s32 = new Uint32Array(src.getContext('2d').getImageData(0, 0, w, h).data.buffer);
  const [c, g] = newCanvas(Wd, Hd), id = g.createImageData(Wd, Hd), o = id.data;
  const out = new Uint32Array(o.buffer);
  const near = (a, b) => { const dr = (a & 255) - (b & 255), dg = ((a >> 8) & 255) - ((b >> 8) & 255), db = ((a >> 16) & 255) - ((b >> 16) & 255); return dr * dr + dg * dg + db * db < 620; };
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x, p = s32[i], u = y ? s32[i - w] : p, d = y < h - 1 ? s32[i + w] : p, l = x ? s32[i - 1] : p, r = x < w - 1 ? s32[i + 1] : p;
    let a = p, b = p, e = p, f = p;
    if (!near(u, d) && !near(l, r)) { if (near(l, u)) a = l; if (near(u, r)) b = r; if (near(l, d)) e = l; if (near(d, r)) f = r; }
    const k = y * 2 * Wd + x * 2; out[k] = a; out[k + 1] = b; out[k + Wd] = e; out[k + Wd + 1] = f;
  }
  const L = new Float32Array(Wd * Hd); for (let i = 0; i < L.length; i++) L[i] = (o[i * 4] * 0.3 + o[i * 4 + 1] * 0.59 + o[i * 4 + 2] * 0.11);
  const rng = mkR(900 + idx), wall = WALL_H[idx] * 2, snow = isSnowy(idx);
  for (let y = 0; y < Hd; y++) for (let x = 0; x < Wd; x++) {
    const i = y * Wd + x, k = i * 4;
    const x0 = x > 0 ? i - 1 : i, x1 = x < Wd - 1 ? i + 1 : i, y0 = y > 0 ? i - Wd : i, y1 = y < Hd - 1 ? i + Wd : i;
    let f = 1, add = 0;
    f += clamp(((L[i] - L[x0]) + (L[i] - L[y0]) - (L[x1] - L[i]) * 0.4 - (L[y1] - L[i]) * 0.4) * 0.0034, -0.2, 0.2); // relief
    const n = rng() - 0.5;
    if (y >= wall) {
      const big = vnoise(x * 0.018, y * 0.018) * 0.65 + vnoise(x * 0.06, y * 0.06) * 0.35 - 0.5;
      if (idx === 0) { f += n * 0.13 + big * 0.26; if (rng() < 0.012) f += 0.22; const cr = Math.abs(vnoise(x * 0.022 + 40, y * 0.022) - 0.5); if (cr < 0.006) f -= 0.3; }
      else if (idx === 1) { const bl = _nz[(x * 7 + (y >> 2) * 31 + ((x * 13) & 7) * 17) & 4095]; f += (bl - 0.5) * 0.3 + n * 0.08 + big * 0.24; if (bl > 0.93) add = 12; }
      else if (idx === 2) { f += (_nz[(y * 19 + ((x + _nz[y & 4095] * 60) >> 4) * 3) & 4095] - 0.5) * 0.09 + n * 0.035 + big * 0.12; const gl = vnoise(x * 0.012 + 9, y * 0.03); if (gl > 0.62) add = (gl - 0.62) * 60; }
      else if (idx === 3) { f += n * 0.12 + big * 0.34; const wet = vnoise(x * 0.016 + 77, y * 0.028 + 5); if (wet > 0.54) { const q = Math.min(1, (wet - 0.54) * 9); f -= 0.3 * q; o[k + 2] = Math.min(255, o[k + 2] + 16 * q); o[k] = Math.min(255, o[k] + 7 * q); } }
      else { f += n * 0.07 + big * 0.2; if (((x >> 1) + (y >> 1)) % 6 === 0) f += 0.05; }
      f *= 0.72 + 0.28 * Math.min(1, (y - wall) / 60);                                  // contact shadow under the wall
    } else f += n * 0.05;
    let R = o[k] * f + add, G = o[k + 1] * f + add, B = o[k + 2] * f + add * 0.8;
    if (snow) {
      // snow drifts: thick outside of the ring, trampled inside
      const X = x / 2 - TCX, Y = y / 2 - TCY, d = Math.hypot(X, Y);
      if (y >= wall) {
        const v = vnoise(x * 0.028 + 3, y * 0.028) * 0.6 + vnoise(x * 0.09, y * 0.09) * 0.3 + n * 0.12;
        let q = clamp((v - 0.52 + clamp((d - 74) / 60, -0.12, 0.42)) * 5, 0, 1);
        if (q > 0) { const v2 = vnoise(x * 0.028 + 3 - 0.06, y * 0.028 - 0.06) * 0.6 + vnoise(x * 0.09 - 0.12, y * 0.09 - 0.12) * 0.3; const sh = clamp((v - n * 0.12 - v2) * 3.4, -0.2, 0.14); const b = 0.9 + sh + n * 0.05; q *= 0.94; R = lerp(R, 214 * b, q); G = lerp(G, 226 * b, q); B = lerp(B, 246 * b, q); if (rng() < 0.004) R = G = B = 255; }
      } else if (idx === 0) { const top = y < 5 + vnoise(x * 0.08, 3) * 5; const sill = (y > wall - 14 && rng() < 0.5 - (wall - y) / 30); if (top || sill) { R = 222; G = 232; B = 248; } }
    }
    o[k] = R; o[k + 1] = G; o[k + 2] = B;
  }
  g.putImageData(id, 0, 0);
  const T = { R(x, y, a, b, col) { g.fillStyle = col; g.fillRect(x | 0, y | 0, a, b); }, D(x, y, r, col, ry) { ry = ry || r; g.fillStyle = col; for (let j = -Math.ceil(ry); j <= ry; j++) { const q = r * Math.sqrt(Math.max(0, 1 - j * j / (ry * ry))); g.fillRect(Math.round(x - q), Math.round(y + j), Math.round(q * 2), 1); } } };
  (src._trees || []).forEach(([x, y, r]) => foliage(T, x * 2, y * 2, r * 2, rng, snow));
  if (idx === 0) {
    // glowing class rooms
    for (const [x, on] of [[6, 1], [44, 1], [83, 0], [198, 1], [236, 0]]) if (on) { const q = g.createLinearGradient(0, 30, 0, 86); q.addColorStop(0, 'rgba(255,210,120,0.20)'); q.addColorStop(1, 'rgba(255,190,90,0.42)'); g.fillStyle = q; g.fillRect(x * 2, 28, 40, 58); }
  }
  if (idx === 4) { // brushed ring canvas + scuffs
    g.globalAlpha = 0.10; for (let k = 0; k < 90; k++) { const a = rng() * 6.28, d = rng() * 120; g.fillStyle = rng() < 0.5 ? '#000' : '#aab'; g.save(); g.translate(TCX * 2 + Math.cos(a) * d, TCY * 2 + Math.sin(a) * d); g.rotate(rng() * 3); g.fillRect(0, 0, 8 + rng() * 18, 1); g.restore(); } g.globalAlpha = 1;
  }
  return c;
}
function foliage(T, cx, cy, r, rng, snow) {
  T.D(cx + 10, cy + 16, r * 1.04, 'rgba(8,10,24,0.34)');
  const tones = snow ? ['#1c2c2c', '#2c4440', '#4a6660', '#a8bccc', '#e8f1fc'] : ['#1b3a1c', '#28562a', '#3a7434', '#5a9a40', '#8cc458'];
  for (let l = 0; l < 5; l++) {
    const n = [46, 52, 46, 34, 22][l], sp = r * [0.92, 0.82, 0.7, 0.55, 0.42][l], ox = -l * r * 0.075, oy = -l * r * 0.095;
    for (let k = 0; k < n; k++) { const a = rng() * 6.28, d = Math.sqrt(rng()) * sp, s = r * (0.17 - l * 0.022) * (0.7 + rng() * 0.6); T.D(cx + ox + Math.cos(a) * d, cy + oy + Math.sin(a) * d, s, tones[l], s * 0.8); }
  }
  for (let k = 0; k < r * 5; k++) { const a = rng() * 6.28, d = Math.sqrt(rng()) * r; T.R(cx + Math.cos(a) * d, cy + Math.sin(a) * d, 2, 1, tones[Math.floor(rng() * 5)]); }
}

/* ═══ LIGHT MOODS ═══  amb: ambient light, sh/hi: shadow/highlight tint, th: bloom threshold */
const MOOD = [
  { amb: [1.0, 0.985, 0.95], sh: [0.03, 0.035, 0.07], hi: [1.03, 1.0, 0.95], sat: 1.14, vig: 0.42, th: 0.80, bloom: 0.55, cloud: 0.20, ray: [1.0, 0.92, 0.75, 0.10], shx: 0.62, shy: 0.40, sa: 0.34, refl: 0 },
  { amb: [0.98, 0.80, 0.66], sh: [0.07, 0.03, 0.10], hi: [1.08, 0.98, 0.86], sat: 1.05, vig: 0.50, th: 0.74, bloom: 0.75, cloud: 0.12, ray: [1.0, 0.62, 0.28, 0.24], shx: -0.95, shy: 0.46, sa: 0.42, refl: 0 },
  { amb: [0.90, 0.90, 0.93], sh: [0.03, 0.03, 0.06], hi: [1.05, 1.02, 0.96], sat: 1.10, vig: 0.44, th: 0.84, bloom: 0.55, cloud: 0, ray: [1.0, 0.95, 0.82, 0.20], shx: 0.30, shy: 0.30, sa: 0.30, refl: 0.13 },
  { amb: [0.50, 0.46, 0.76], sh: [0.04, 0.02, 0.11], hi: [1.02, 0.97, 1.07], sat: 1.24, vig: 0.52, th: 0.60, bloom: 1.05, cloud: 0, ray: [0, 0, 0, 0], shx: 0.45, shy: 0.32, sa: 0.40, refl: 0.24 },
  { amb: [0.47, 0.50, 0.74], sh: [0.02, 0.025, 0.09], hi: [1.06, 1.0, 0.94], sat: 1.20, vig: 0.56, th: 0.64, bloom: 1.0, cloud: 0, ray: [0.72, 0.8, 1.0, 0.13], shx: 0.0, shy: 0.34, sa: 0.42, refl: 0.13 },
];
if (WINTER) { Object.assign(MOOD[0], { vig: 0.34, amb: [0.98, 1.02, 1.13], ray: [0, 0, 0, 0], th: 0.93, bloom: 0.6, cloud: 0.10, hi: [1.02, 1.0, 1.0] }); Object.assign(MOOD[1], { th: 0.92, amb: [1.04, 0.95, 1.0], hi: [1.07, 1.0, 0.94], sh: [0.05, 0.03, 0.11], ray: [1.0, 0.62, 0.34, 0.16], sat: 1.06 }); }

const GFX = {
  gl: null, lv: 2, auto: true, arena: 0, cx: 0, cy: 0, z: 1, ox: 0, oy: 0, focusY: 0.43,
  L: [], timed: [], shocks: [], ca: 0, satK: 1, bolt: 0, cut: null, drops: [], splash: [], flakes: [], prints: [],
  M() { return MOOD[this.arena]; },

  /* ── quality ── 2 full · 1 medium · 0 plain canvas */
  applySetting() { const s = save.settings.gfx || 0; this.auto = s === 0; this.lv = s === 2 ? 0 : 2; this.meas = null; this.lock = false; resize(); },
  _fit() { RS = this.lv === 2 ? 2 : this.lv === 1 ? 1.5 : 1; },
  measure(dt) {
    if (!this.auto || this.lock || dt > 200 || document.hidden) return;
    const m = this.meas || (this.meas = { n: 0, s: 0, prev: null });
    m.n++; if (m.n <= 40) return; m.s += dt; if (m.n < 130) return;          // skip warm-up frames
    const avg = m.s / (m.n - 40);
    if (m.prev !== null && avg > m.prev * 0.88) { this.lv++; this.lock = true; this.meas = null; resize(); return; } // lower quality did not help (e.g. 30 fps power saving) => go back
    if (avg > 23 && this.lv > 0) { this.lv--; this.meas = { n: 0, s: 0, prev: avg }; resize(); return; }
    this.meas = { n: -600, s: 0, prev: null };                                   // fine: look again later
  },
  preload() { let i = 0; const go = () => { if (i < 5) { arenaBG(i++); setTimeout(go, 350); } }; setTimeout(go, 900); },

  /* ── camera / projection ── */
  begin(arena, cx, cy, z, ox, oy) { this.arena = arena; Doll.env = arena; Doll.budget = 3; if (this._pa !== arena) { this._pa = arena; this._pt = t + 400; } if (this._pt && t > this._pt) { this._pt = 0; Doll.purge(arena); } this.cx = cx; this.cy = cy; this.z = z; this.ox = ox; this.oy = oy; this.L.length = 0; this.focusY = 0.43; },
  camera() { ctx.translate(this.ox, this.oy); ctx.scale(this.z, this.z); ctx.translate(-this.cx, -this.cy); },
  sx(x) { return (x - this.cx) * this.z + this.ox; }, sy(y) { return (y - this.cy) * this.z + this.oy; },

  /* ── lights (world coords) ── */
  light(x, y, r, col, i) { this.L.push([this.sx(x), this.sy(y), r * this.z, i, hex2rgb(col)]); },
  flashLight(x, y, r, col, i, life) { this.timed.push({ x, y, r, col, i, life, max: life }); if (this.timed.length > 8) this.timed.shift(); },
  shock(x, y, p) { this.shocks.push({ x, y, p, t: 0 }); if (this.shocks.length > 3) this.shocks.shift(); },
  hit(x, y, kind, crit, counter) {
    const sp = kind === 'special', col = sp ? '#c080ff' : crit ? '#ff5040' : kind === 'kick' ? '#ff9a40' : '#ffe0a0';
    this.flashLight(x, y, sp ? 190 : crit ? 150 : kind === 'kick' ? 115 : 85, col, sp ? 1.8 : crit ? 1.4 : 0.8, sp ? 24 : 13);
    if (sp || crit || counter) this.shock(x, y, sp ? 1.1 : 0.6); else if (kind === 'kick') this.shock(x, y, 0.22);
    this.ca = Math.max(this.ca, sp ? 1 : crit ? 0.8 : kind === 'kick' ? 0.3 : 0.12);
    for (let i = 0; i < (sp ? 14 : kind === 'kick' ? 7 : 4); i++) { const a = rnd(6.28), s = rnd(3, sp ? 9 : 6); Fight.fx.push({ k: 'streak', x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: rint(8, 15), max: 15, c: pick([col, '#ffffff']) }); }
  },
  koFx(b) { this.shock(b.x, b.y - 20, 1.7); this.flashLight(b.x, b.y - 20, 260, '#ffe8c0', 3, 40); this.ca = 1.6; this.satK = 0.12; this.cut = null; Fight.texts = Fight.texts.filter(x => !x.comic); },
  special(f) {
    this.flashLight(f.x, f.y - 26, 170, '#b56cff', 1.8, 34); this.ca = Math.max(this.ca, 0.5);
    if (f.isP || f.boss) this.cut = { t: 0, look: f.look, isP: f.isP, name: SPECIALS[f.mvId] ? SPECIALS[f.mvId].name : f.mvId === 'stomp' ? 'BEBENSCHLAG' : 'SPEZIAL' };
  },
  fightLights(F) {
    for (const f of [F.p, F.e]) {
      if (f.pow >= 100 && !f.down) this.light(f.x, f.y - 26, 62, '#a860ff', 0.55 + Math.sin(t * 0.15) * 0.15);
      if (f.enraged && !f.down) this.light(f.x, f.y - 26, 78, '#ff4a2a', 0.6 + Math.random() * 0.2);
      if (f.chili) this.light(f.x, f.y - 30, 66, '#ff7a20', 0.6 + Math.random() * 0.25);
      if (f.st === 'atk' && f.mv && f.mv.kind === 'special') this.light(f.x, f.y - 26, 120, '#c070ff', 1.2);
      if (f.st === 'block') this.light(f.x, f.y - 30, 70, '#60d8ff', 0.8);
    }
  },
  arenaLights() {
    const a = this.arena, fl = _nz[(t >> 2) & 4095];
    if (a === 0 && WINTER) { this.light(-190, -300, 170, '#ffb860', 0.7); this.light(190, -300, 170, '#ffb860', 0.55); }
    if (a === 0 && XMAS) this.light(TREE.x, TREE.y - 50, 110, ['#ff6050', '#ffcf60', '#60d080'][(t >> 6) % 3], 0.55);
    if (a === 1) this.light(150, -350, 280, '#ff9040', 0.8);
    if (a === 3) { const on = (t % 420 < 6 || (t % 420 > 11 && t % 420 < 15)) ? 0.25 : 1; this.light(-154, -330, 250, '#ff4ab8', 1.25 * on); this.light(0, 10, 150, '#8a90ff', 0.34); this.light(-230, 60, 210, '#30d0ff', 0.75); this.light(235, 130, 210, '#ff50c0', 0.6 + fl * 0.05); }
    if (a === 4) { const s = t * 0.012; this.light(0, -6, 175, '#fff0d0', 1.05); this.light(Math.cos(s) * 150, Math.sin(s * 1.3) * 130, 85, '#ff5080', 0.8); this.light(Math.cos(s + 2.1) * 150, Math.sin(s * 1.3 + 2.1) * 130, 85, '#40b8ff', 0.8); this.light(Math.cos(s + 4.2) * 150, Math.sin(s * 1.3 + 4.2) * 130, 85, '#ffc040', 0.7); }
  },

  /* ── shadows & reflections ── */
  cast(L, x, y, dir, pose, ph, sc, flip, small) {
    const M = this.M();
    if (this.lv < 1 && small) { ctx.fillStyle = 'rgba(0,0,0,0.22)'; ctx.beginPath(); ctx.ellipse(x, y + 1, 11, 4, 0, 0, 7); ctx.fill(); return; }
    const ri = M.refl && this.lv > 0 && !(small && this.lv < 2) ? (small ? Doll.soft(L, dir, pose, ph) : Doll.get(L, dir, pose, ph, '', this.arena)) : null;
    if (ri) { ctx.save(); ctx.globalAlpha = M.refl; ctx.translate(x, y); ctx.scale(flip ? -1 : 1, -0.8); ctx.drawImage(ri, -13 * sc, -35.5 * sc, HTW * sc, HTH * sc); ctx.restore(); }
    if (!small) { ctx.fillStyle = 'rgba(6,4,18,0.34)'; ctx.beginPath(); ctx.ellipse(x, y + 0.5, 7.5 * sc, 2.5 * sc, 0, 0, 7); ctx.fill(); }
    Doll.shadow(ctx, L, x, y + 1, dir, pose, ph, sc, flip, -M.shx * (M.shy > 0 ? 1 : -1), M.shy * -1 * -1, M.sa * (small ? 0.75 : 1));
    ctx.globalAlpha = 1;
  },
  castCrowd(m) {
    if (this.sy(m.y) < -60 || this.sy(m.y - 70) > H || this.sx(m.x) < -60 || this.sx(m.x) > W + 60) return;
    this.cast(m.look, m.x, m.y, m.dir === 'W' ? 'E' : m.dir, m.react > 0 ? 'cheer' : 'calm', m.react > 0 ? ((m.react >> 3) & 1) : ((t >> 6) + (m.bob * 3 | 0)) & 1, m.sc, m.dir === 'W', true);
  },
  castFighter(f) {
    if (f.down) { ctx.fillStyle = 'rgba(6,4,18,0.4)'; ctx.beginPath(); ctx.ellipse(f.x, f.y + 2, 38, 11, 0, 0, 7); ctx.fill(); return; }
    const [pose, ph] = f.pose(); let d = dirFromAngle(f.ang + (f.st === 'atk' && f.mv && f.mv.spin && f.ph === 'ac' ? f.spinA : 0)); const flip = d === 'W'; if (flip) d = 'E';
    this.cast(f.look, f.x, f.y, d, pose, ph, f.scale, flip);
  },

  /* ── crowd extras: phone lights, glow sticks, santa hats, breath ── */
  crowdExtra(m, y, cheer) {
    const id = m._id === undefined ? (m._id = CROWD.indexOf(m)) : m._id, s = m.sc;
    if (XMAS && id % 3 === 0 && this.arena !== 2) {
      const hx = m.x, hy = y - s * 33.5; ctx.fillStyle = '#8a1418'; ctx.fillRect(hx - 5.2 * s, hy - 2 * s, 10.4 * s, 3 * s); ctx.fillStyle = '#bc2026'; ctx.fillRect(hx - 5 * s, hy - 3.5 * s, 10 * s, 3.5 * s); ctx.fillRect(hx - 3.4 * s, hy - 6 * s, 7.6 * s, 3 * s); ctx.fillRect(hx - 0.6 * s, hy - 8 * s, 6 * s, 2.4 * s); ctx.fillStyle = '#e04a48'; ctx.fillRect(hx - 4 * s, hy - 3.5 * s, 2 * s, 2.6 * s); ctx.fillRect(hx - 2.4 * s, hy - 6 * s, 2 * s, 2.5 * s);
      ctx.fillStyle = '#dfe6f4'; ctx.fillRect(hx - 5.8 * s, hy - 0.6 * s, 11.6 * s, 2.2 * s); ctx.fillRect(hx + 4.6 * s, hy - 7.4 * s, 2.6 * s, 2.6 * s);
    }
    if (this.arena === 4 && id % 2 === 0) {
      const sw = Math.sin(t * 0.06 + m.bob) * 0.5, col = ['#ff4a9a', '#40e0ff', '#ffe040', '#70ff70'][id % 4 + (id >> 3) % 2 & 3];
      ctx.save(); ctx.translate(m.x + 9, y - s * 20); ctx.rotate(sw); ctx.fillStyle = col; ctx.fillRect(-1.5, -16, 3, 14); ctx.fillStyle = '#fff'; ctx.fillRect(-0.5, -15, 1, 12); ctx.restore();
    }
    if (this.arena === 3 && id % 5 === 0) { ctx.fillStyle = '#101018'; ctx.fillRect(m.x + 6, y - s * 24, 6, 9); ctx.fillStyle = (t + id * 37) % 260 < 5 ? '#ffffff' : '#a8d8ff'; ctx.fillRect(m.x + 7, y - s * 24 + 1, 4, 7); if ((t + id * 37) % 260 < 5) { ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = 'rgba(255,255,255,.7)'; ctx.fillRect(m.x + 1, y - s * 26, 16, 14); ctx.globalCompositeOperation = 'source-over'; } }
    if (isSnowy(this.arena) && m.dir !== 'N') { const p = (t * 0.7 + m.bob * 40) % 130; if (p < 34) { ctx.globalAlpha = (1 - p / 34) * 0.30; ctx.fillStyle = '#e8f2ff'; const q = 2 + p * 0.09; ctx.fillRect(m.x + (m.dir === 'W' ? -9 - p * 0.2 : m.dir === 'E' ? 7 + p * 0.2 : 0), y - s * 22 - p * 0.18, q, q); ctx.globalAlpha = 1; } }
  },

  /* ── animated backdrop: lights, tree, puddle ripples, footprints ── */
  ground() {
    const a = this.arena;
    if (isSnowy(a)) { for (const f of this.prints) { ctx.globalAlpha = Math.min(0.3, f.life / 700); ctx.fillStyle = '#3a4664'; ctx.fillRect(f.x - 2.5, f.y - 1, 5, 3); } ctx.globalAlpha = 1; }
    if (a === 3) { ctx.strokeStyle = '#a8b8ff'; ctx.lineWidth = 0.8; for (const s of this.splash) { const k = 1 - s.life / 16; ctx.globalAlpha = (1 - k) * 0.5; ctx.beginPath(); ctx.ellipse(s.x, s.y, 1 + k * 7, 0.6 + k * 3, 0, 0, 7); ctx.stroke(); } ctx.globalAlpha = 1; this.bulbs(-256, -238, 256, -238, 26, 17, ['#ffd890']); this.bulbs(-256, -205, 256, -215, 30, 17, ['#ffd890']); }
    if (a === 0 && WINTER) { this.bulbs(-258, -372, 258, -372, 12, 21, ['#ff5040', '#ffd040', '#50d070', '#50a0ff']); if (XMAS) xmasTree(); }
    if (a === 2) this.bulbs(-256, -262, 256, -262, 10, 19, ['#ff5a4d', '#ffcf3a', '#5be36a', '#3fa9ff'], true);
    if (a === 4) { // pulsing ring edge + moving floor beams
      ctx.globalCompositeOperation = 'lighter'; const p = 0.35 + Math.sin(t * 0.08) * 0.2;
      ctx.strokeStyle = `rgba(255,190,80,${p})`; ctx.lineWidth = 2.5; ctx.beginPath(); for (let k = 0; k <= 8; k++) { const q = Math.PI / 8 + k * Math.PI / 4; ctx.lineTo(Math.cos(q) * 153, Math.sin(q) * 153); } ctx.stroke(); ctx.globalCompositeOperation = 'source-over';
    }
  },
  bulbs(x0, y0, x1, y1, sag, n, cols, flags) {
    ctx.strokeStyle = 'rgba(10,8,20,0.8)'; ctx.lineWidth = 1; ctx.beginPath(); const P = [];
    for (let i = 0; i <= n; i++) { const k = i / n, s = Math.sin((k * 4 % 1) * Math.PI) * sag; P.push([lerp(x0, x1, k), lerp(y0, y1, k) + s]); }
    P.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)); ctx.stroke();
    P.forEach(([x, y], i) => { const c = cols[i % cols.length]; if (flags) { ctx.fillStyle = c; ctx.beginPath(); ctx.moveTo(x - 6, y); ctx.lineTo(x + 6, y); ctx.lineTo(x, y + 12); ctx.fill(); return; }
      const on = cols.length < 2 || ((t >> 5) + i) % cols.length !== 0; ctx.fillStyle = on ? c : shade(c, -0.55); ctx.fillRect(x - 2.5, y, 5, 6); if (on) { ctx.fillStyle = '#fff'; ctx.fillRect(x - 1, y + 1.5, 2, 3); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.2; ctx.fillStyle = c; ctx.fillRect(x - 6, y - 3, 12, 13); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; } });
  },
  weather() {
    const a = this.arena, x0 = this.cx - this.ox / this.z, y0 = this.cy - this.oy / this.z, vw = W / this.z, vh = H / this.z;
    if (isSnowy(a)) for (const f of this.flakes) { const x = x0 + ((((f.x - x0 * f.d) % vw) + vw) % vw), y = y0 + ((((f.y - y0 * f.d) % vh) + vh) % vh); ctx.globalAlpha = f.d * 0.62; ctx.fillStyle = '#f4f8ff'; const s = f.s; ctx.fillRect(x, y, s, s); }
    if (a === 3) { ctx.strokeStyle = '#b8c8ff'; ctx.lineWidth = 0.7; ctx.globalAlpha = 0.30; ctx.beginPath(); for (const f of this.drops) { const x = x0 + ((((f.x - x0) % vw) + vw) % vw), y = y0 + ((((f.y - y0) % vh) + vh) % vh); ctx.moveTo(x, y); ctx.lineTo(x - 2.6, y + f.l); } ctx.stroke(); }
    ctx.globalAlpha = 1;
  },

  tick() {
    CROWD.forEach(m => { if (m.react > 0) m.react--; });
    for (const l of this.timed) l.life--; this.timed = this.timed.filter(l => l.life > 0);
    for (const s of this.shocks) s.t++; this.shocks = this.shocks.filter(s => s.t < 34);
    this.ca *= 0.88; if (this.bolt > 0) this.bolt--;
    const ko = Game.mode === 'fight' && Fight.phase === 'ko'; this.satK = lerp(this.satK, ko && Fight.pt < 60 ? 0.35 : 1, 0.05);
    if (this.cut && (++this.cut.t > 46 || Game.mode !== 'fight')) this.cut = null;
    const a = this.arena;
    if (isSnowy(a)) { const n = this.lv === 2 ? 130 : 60; while (this.flakes.length < n) this.flakes.push({ x: rnd(600), y: rnd(900), d: rnd(0.45, 1.25), s: pick([1, 1.5, 2, 2.5]), w: rnd(6.28) }); for (const f of this.flakes) { f.y += 0.45 * f.d + 0.12 * f.s; f.x += Math.sin(t * 0.016 + f.w) * 0.35 - 0.22; } }
    if (a === 3) {
      while (this.drops.length < (this.lv === 2 ? 90 : 45)) this.drops.push({ x: rnd(600), y: rnd(900), l: rnd(7, 15) }); for (const d of this.drops) { d.y += 11; d.x -= 2.2; }
      if (this.splash.length < 40) for (let k = 0; k < 2; k++) this.splash.push({ x: this.cx + rnd(-170, 170), y: this.cy + rnd(-240, 260), life: 16 });
      for (const s of this.splash) s.life--; this.splash = this.splash.filter(s => s.life > 0);
      if (Math.random() < 0.0009) { this.bolt = 20; if (Game.mode === 'fight' && AC) setTimeout(() => { noise(sfxG, 0.16, 0.05, 1.6, 0, 'lowpass', 260, 60, 0.6); }, 500); }
    }
    if (Game.mode === 'fight' && Fight.p) for (const f of [Fight.p, Fight.e]) {
      const v = Math.hypot(f.vx, f.vy); f._st = (f._st || 0) + v;
      if (f._st > 17 && !f.down && f.st === 'idle') {
        f._st = 0; f._sd = !f._sd; const px = f.x + (f._sd ? 4 : -4);
        if (isSnowy(a)) { this.prints.push({ x: px, y: f.y, life: 700 }); if (this.prints.length > 90) this.prints.shift(); }
        const col = isSnowy(a) ? '#eef4ff' : a === 3 ? '#a8b8f0' : a === 1 ? '#7ab050' : '#c8c0b0';
        for (let k = 0; k < 2; k++) Fight.fx.push({ k: 'sp', x: px, y: f.y, vx: -f.vx * 0.2 + rnd(-.5, .5), vy: -rnd(0.4, 1.1), life: 14, max: 14, sz: 2, c: col });
      }
    }
    for (const p of this.prints) p.life--; if (this.prints.length && this.prints[0].life <= 0) this.prints.shift();
    if (Game.mode === 'fight') for (const f of Fight.fx) if (f.k === 'streak') { f.x += f.vx; f.y += f.vy; f.vx *= 0.9; f.vy *= 0.9; }
  },

  /* ── special attack cut-in ── */
  cutHide() { return 0; },
  drawCutin() {
    const c = this.cut; if (!c || Game.mode !== 'fight') return;
    const kIn = easeOut(Math.min(1, c.t / 8)), kOut = c.t > 34 ? (c.t - 34) / 12 : 0, dirS = c.isP ? 1 : -1, y = H * 0.215, h = 118 * kIn * (1 - kOut);
    if (h < 2) return;
    ctx.save(); ctx.translate(W / 2, y); ctx.transform(1, -0.12 * dirS, 0, 1, 0, 0);
    ctx.fillStyle = '#000'; ctx.fillRect(-W, -h / 2 - 4, W * 2, h + 8);
    const g = ctx.createLinearGradient(-W / 2, 0, W / 2, 0), A = c.isP ? ['#2a0c5a', '#8a3af0', '#e0a8ff'] : ['#4a0808', '#e02a18', '#ffb060']; const st = dirS > 0 ? [0, 0.55, 1] : [1, 0.45, 0]; A.forEach((q, i) => g.addColorStop(st[i], q));
    ctx.fillStyle = g; ctx.fillRect(-W, -h / 2, W * 2, h); ctx.beginPath(); ctx.rect(-W, -h / 2, W * 2, h); ctx.clip();
    ctx.fillStyle = '#ffffff'; for (let i = 0; i < 16; i++) { const yy = -60 + (_nz[i * 7] * 120), l = 60 + _nz[i * 11] * 160, sp = 16 + _nz[i * 13] * 26, xx = ((_nz[i * 5] * 900 + c.t * sp) % 900) - 450; ctx.globalAlpha = 0.12 + _nz[i * 3] * 0.22; ctx.fillRect(xx * dirS, yy, l, 1.5 + _nz[i] * 2.5); }
    ctx.globalAlpha = 1;
    const px = (c.isP ? -1 : 1) * (112 + (1 - kIn) * 260 - c.t * 0.5), img = Doll.get(c.look, 'S', 'charge', 0, '', 3);
    ctx.save(); ctx.translate(px, 0); ctx.transform(1, 0.12 * dirS, 0, 1, 0, 0); ctx.imageSmoothingEnabled = false; ctx.drawImage(img, 0, 0, HDW, 44, -HDW * 2.1, -88, HDW * 4.2, 44 * 4.2); ctx.restore();
    const words = c.name.split(/[- ]/), tx = (c.isP ? 1 : -1) * (88 + (1 - kIn) * 200 - c.t * 0.35);
    words.forEach((w, i) => { let s = 25; ctx.font = FONT(s); const m = ctx.measureText(w).width; if (m > 215) s = Math.floor(s * 215 / m); outlineText(w, tx, (i - (words.length - 1) / 2) * 32 + 9, s, '#ffffff', '#12041e', 3); });
    ctx.restore();
  },

  /* ═══ WEBGL ═══ */
  init() {
    this.el = document.getElementById('gl');
    this.el.addEventListener('webglcontextlost', e => { e.preventDefault(); this.gl = null; this.rt = null; this.el.style.display = 'none'; });
    this.el.addEventListener('webglcontextrestored', () => { this._setup(); resize(); });
    const s = save.settings.gfx || 0; this.auto = s === 0; this.lv = s === 2 ? 0 : 2;
    this._setup(); this._fit();
    const base = resize; resize = function () { GFX._fit(); base(); GFX._size(); }; // eslint-disable-line no-func-assign
  },
  _setup() {
    try {
      const gl = this.el.getContext('webgl', { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: 'high-performance' }); if (!gl || gl.isContextLost()) return;
      const VS = 'attribute vec2 p;varying vec2 v;void main(){v=p*.5+.5;gl_Position=vec4(p,0.,1.);}';
      const pr = fs => { const mk = (ty, s) => { const o = gl.createShader(ty); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o)); return o; }; const q = gl.createProgram(); gl.attachShader(q, mk(gl.VERTEX_SHADER, VS)); gl.attachShader(q, mk(gl.FRAGMENT_SHADER, fs)); gl.bindAttribLocation(q, 0, 'p'); gl.linkProgram(q); if (!gl.getProgramParameter(q, gl.LINK_STATUS)) throw new Error('link'); const U = {}; const n = gl.getProgramParameter(q, gl.ACTIVE_UNIFORMS); for (let i = 0; i < n; i++) { const nm = gl.getActiveUniform(q, i).name; U[nm.replace('[0]', '')] = gl.getUniformLocation(q, nm); } return { q, U }; };
      this.pDown = pr('precision mediump float;varying vec2 v;uniform sampler2D s;uniform vec2 d;void main(){gl_FragColor=(texture2D(s,v+d)+texture2D(s,v-d)+texture2D(s,v+vec2(d.x,-d.y))+texture2D(s,v+vec2(-d.x,d.y)))*.25;}');
      this.pBright = pr('precision mediump float;varying vec2 v;uniform sampler2D s;uniform float th;void main(){vec3 c=texture2D(s,v).rgb;float m=max(c.r,max(c.g,c.b)),n=min(c.r,min(c.g,c.b));float k=smoothstep(th,1.,m*.72+(m-n)*.42);gl_FragColor=vec4(c*k,1.);}');
      this.pBlur = pr('precision mediump float;varying vec2 v;uniform sampler2D s;uniform vec2 d;void main(){vec3 c=texture2D(s,v).rgb*.227;c+=(texture2D(s,v+d*1.385).rgb+texture2D(s,v-d*1.385).rgb)*.316;c+=(texture2D(s,v+d*3.231).rgb+texture2D(s,v-d*3.231).rgb)*.0703;gl_FragColor=vec4(c,1.);}');
      this.pMain = pr(`precision highp float;varying vec2 v;uniform sampler2D s,b1,b2,df;uniform vec2 R,cam;uniform float z,T,ca,foc,vig,bl,sat,cloud,bolt;uniform vec3 amb,sh,hi;uniform vec4 ray;uniform vec4 L[14];uniform vec3 C[14];uniform vec4 S[3];
float h(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x*37.);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
void main(){vec2 P=vec2(v.x,1.-v.y)*R;vec2 o=vec2(0.);float rim=0.;
for(int i=0;i<3;i++){if(S[i].w>0.){vec2 d=P-S[i].xy;float q=length(d)+.001,w=exp(-pow((q-S[i].z)/(15.+S[i].z*.12),2.));o+=d/q*w*S[i].w;rim+=w*S[i].w*.012;}}
vec2 q=P-o*20.;vec2 u=vec2(q.x,R.y-q.y)/R;vec2 e=(v-.5)*ca*.012;
vec3 c=vec3(texture2D(s,u+e).r,texture2D(s,u).g,texture2D(s,u-e).b);
float yy=P.y/R.y-foc;float D=smoothstep(.27,.50,abs(yy));c=mix(c,texture2D(df,u).rgb,D*.9);
vec3 li=amb;float cl=1.;vec2 wp=(P-cam)/z;
if(cloud>0.){float k=n(wp*.006+vec2(T*.035,T*.012))*.65+n(wp*.015+vec2(T*.05,0.))*.35;li*=1.-cloud*smoothstep(.45,.68,k);}
vec3 gl=vec3(0.);for(int i=0;i<14;i++){float I=L[i].w;if(I<=0.)continue;vec2 d=P-L[i].xy;d.y*=1.25;float a=max(0.,1.-dot(d,d)/(L[i].z*L[i].z));a*=a;li+=C[i]*a*I;gl+=C[i]*a*I;}
li+=bolt*vec3(.75,.85,1.25);
vec3 r=c*li+gl*.045;
r+=(texture2D(b1,u).rgb*.62+texture2D(b2,u).rgb*.75)*bl;
if(ray.w>0.){vec2 g=vec2(P.x*.83+P.y*.42,P.y*.83-P.x*.42);float k=n(vec2(g.x*.016-T*.05,1.7))*n(vec2(g.x*.041+T*.03,8.3))*2.2;k*=smoothstep(R.y*.95,0.,g.y+60.)*(.75+.5*n(wp*.03+T*.12));r+=ray.rgb*ray.w*k;}
r+=rim;
float lu=dot(r,vec3(.3,.59,.11));r=mix(vec3(lu),r,sat);r=mix(r+sh*(1.-min(lu*1.6,1.)),r*hi,min(lu*1.3,1.));
r=r*(1.+r*.10)/(1.+max(r-.82,0.)*.62);r=mix(r,r*r*(3.-2.*r),.24);
vec2 V=(v-vec2(.5,1.-foc))*vec2(1.,.82);r*=1.-vig*smoothstep(.10,.62,dot(V,V)*2.);
r+=(h(P+fract(T)*61.)-.5)*.018;gl_FragColor=vec4(r,1.);}`);
      const vb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
      this.gl = gl; this.src = this._tex();
    } catch (err) { console.warn('GFX fallback: ' + err.message); this.gl = null; }
  },
  _tex() { const gl = this.gl, x = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, x); for (const [a, b] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, a, b); return x; },
  _rt(w, h) { const gl = this.gl, x = this._tex(), f = gl.createFramebuffer(); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, x, 0); return { x, f, w, h }; },
  _size() {
    const on = this.gl && this.lv > 0; this.el.style.display = on ? 'block' : 'none'; if (!on) return;
    const w = cv.width, h = cv.height, gl = this.gl; if (this.el.width !== w || this.el.height !== h || !this.rt) {
      this.el.width = w; this.el.height = h; if (this.rt) this.rt.forEach(r => { gl.deleteTexture(r.x); gl.deleteFramebuffer(r.f); });
      const q = k => [Math.max(8, Math.round(W / k)), Math.max(8, Math.round(H / k))]; const a = q(2), b = q(4), c = q(12);
      this.rt = [this._rt(...a), this._rt(...a), this._rt(...b), this._rt(...b), this._rt(...c), this._rt(...c)];
    }
  },
  present() {
    const gl = this.gl;
    if (!gl || this.lv < 1 || !this.rt) { drawOverlay(this.arena); ctx = hctx; return; }
    this.arenaLights(); const M = this.M();
    const pass = (p, src, dst, set) => { gl.useProgram(p.q); gl.bindFramebuffer(gl.FRAMEBUFFER, dst ? dst.f : null); gl.viewport(0, 0, dst ? dst.w : this.el.width, dst ? dst.h : this.el.height); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, src); gl.uniform1i(p.U.s, 0); if (set) set(p.U); gl.drawArrays(gl.TRIANGLES, 0, 3); };
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.src); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, cv); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    const [a, a2, b, b2, c, c2] = this.rt;
    pass(this.pDown, this.src, a, U => gl.uniform2f(U.d, 0.25 / a.w, 0.25 / a.h));
    pass(this.pBright, a.x, b, U => gl.uniform1f(U.th, M.th));
    const blur = (p, q, n) => { for (let i = 0; i < n; i++) { pass(this.pBlur, p.x, q, U => gl.uniform2f(U.d, 1 / p.w, 0)); pass(this.pBlur, q.x, p, U => gl.uniform2f(U.d, 0, 1 / p.h)); } };
    blur(a, a2, 1); blur(b, b2, 1); pass(this.pDown, b.x, c, U => gl.uniform2f(U.d, 1 / b.w, 1 / b.h)); blur(c, c2, 2);
    const L = new Float32Array(56), C = new Float32Array(42), S = new Float32Array(12), list = this.L.slice();
    this.timed.forEach(l => { const k = l.life / l.max; list.unshift([this.sx(l.x), this.sy(l.y), l.r * this.z * (1.15 - k * 0.15), l.i * k * k, hex2rgb(l.col)]); });
    list.slice(0, 14).forEach((l, i) => { L.set([l[0], l[1], l[2], l[3]], i * 4); C.set(l[4].map(q => q / 255), i * 3); });
    this.shocks.forEach((s, i) => { const k = s.t / 34; S.set([this.sx(s.x), this.sy(s.y), (8 + easeOut(k) * 130 * (0.6 + s.p * 0.5)) * this.z / 1.6, s.p * (1 - k) * (1 - k)], i * 4); });
    [[1, b.x], [2, c.x], [3, a.x]].forEach(([u, x]) => { gl.activeTexture(gl.TEXTURE0 + u); gl.bindTexture(gl.TEXTURE_2D, x); });
    const bz = this.bolt; const bolt = bz > 0 ? (bz > 16 || (bz < 12 && bz > 8) ? 0.9 : bz * 0.03) : 0;
    pass(this.pMain, this.src, null, U => {
      gl.uniform1i(U.b1, 1); gl.uniform1i(U.b2, 2); gl.uniform1i(U.df, 3); gl.uniform2f(U.R, W, H); gl.uniform2f(U.cam, this.ox - this.cx * this.z, this.oy - this.cy * this.z); gl.uniform1f(U.z, this.z); gl.uniform1f(U.T, (t % 36000) / 60);
      gl.uniform1f(U.ca, this.ca); gl.uniform1f(U.foc, this.focusY); gl.uniform1f(U.vig, M.vig); gl.uniform1f(U.bl, M.bloom); gl.uniform1f(U.sat, M.sat * this.satK); gl.uniform1f(U.cloud, M.cloud); gl.uniform1f(U.bolt, bolt);
      gl.uniform3fv(U.amb, M.amb); gl.uniform3fv(U.sh, M.sh); gl.uniform3fv(U.hi, M.hi); gl.uniform4fv(U.ray, M.ray); gl.uniform4fv(U.L, L); gl.uniform3fv(U.C, C); gl.uniform4fv(U.S, S);
    });
    ctx = hctx;
  },
};
/* christmas tree on the school yard */
const TREE = { x: 0, y: -222 };
let _treeC = null;
function xmasTree() {
  if (!_treeC) {
    const [c, g] = newCanvas(120, 170), r = mkR(24); g.fillStyle = '#3a2412'; g.fillRect(53, 146, 14, 20); g.fillStyle = '#5a3a1c'; g.fillRect(55, 146, 4, 20);
    for (let l = 0; l < 6; l++) { const y0 = 14 + l * 22, w = 18 + l * 7.6; for (let j = 0; j < 34; j++) { const q = w * j / 34; for (let x = -q; x <= q; x++) { const e = Math.abs(x) / (q + 1); const n = r(); if (e > 0.86 && n < 0.45) continue; const b = 0.75 - j / 34 * 0.42 - (x > 0 ? e * 0.25 : -e * 0.12) + (n - .5) * .3; const sn = j < 9 + n * 7 && n < 0.62 && l > 0 || (e > 0.7 && x < 0 && n < .4); g.fillStyle = sn ? `rgb(${205 + b * 50 | 0},${218 + b * 36 | 0},250)` : `rgb(${20 + b * 46 | 0},${62 + b * 92 | 0},${40 + b * 34 | 0})`; g.fillRect(60 + x, y0 + j, 1, 1); } } }
    _treeC = c;
  }
  const { x, y } = TREE; ctx.fillStyle = 'rgba(6,4,18,0.35)'; ctx.beginPath(); ctx.ellipse(x + 8, y - 2, 46, 11, 0, 0, 7); ctx.fill(); ctx.drawImage(_treeC, x - 60, y - 168);
  for (let i = 0; i < 26; i++) { const l = i % 6, w = (14 + l * 7) * (((i * 37) % 21) / 10 - 1), yy = y - 168 + 34 + l * 22 + (i * 13) % 8, on = ((t >> 5) + i) % 3 !== 0, c = ['#ff4a3a', '#ffcf40', '#50b0ff', '#ff70d0'][i % 4]; ctx.fillStyle = on ? c : shade(c, -0.5); ctx.fillRect(x + w - 2, yy, 4, 4); if (on) { ctx.fillStyle = '#fff'; ctx.fillRect(x + w - 1, yy, 2, 2); } }
  ctx.fillStyle = '#ffe060'; ctx.fillRect(x - 2, y - 166, 4, 14); ctx.fillRect(x - 7, y - 161, 14, 4); ctx.fillStyle = '#fff'; ctx.fillRect(x - 1, y - 161, 2, 4);
}

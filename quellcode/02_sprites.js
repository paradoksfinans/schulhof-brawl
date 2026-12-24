/* ═══════════════════════════════════════════════════════════════
   02 SPRITES: procedural pixel-doll renderer + pixel icon set
   Doll canvas 24x36, feet anchor at (12,35). Outline pass only
   fills transparent pixels (never overwrites base colors).
   ═══════════════════════════════════════════════════════════════ */
const DW = 24, DH = 36;
function p32(hex) { const [r, g, b] = hex2rgb(hex); return (255 << 24 | b << 16 | g << 8 | r) >>> 0; }
const OUTLINE32 = p32('#140f0d');

function dollPalette(L) {
  const S = L.skin, Hh = L.hair, T = L.top, P = L.pants, F = L.shoes || '#5a3418', A = L.accCol || '#d8382c';
  const inner = L.inner || (L.topStyle === 'jacke' ? '#2a2733' : shade(T, -0.3));
  const pal = {
    S, s: shade(S, -0.16), S2: shade(S, -0.32), Sh: shade(S, 0.22), M: shade(S, -0.5),
    H: Hh, h: shade(Hh, -0.32), hH: shade(Hh, 0.28),
    T, t: shade(T, -0.26), tt: shade(T, -0.45), tH: shade(T, 0.24),
    I: inner, i: shade(inner, -0.3),
    P, p: shade(P, -0.3), pH: shade(P, 0.2),
    F, f: shade(F, -0.35), fH: shade(F, 0.3),
    B: '#3b2412', K: '#e2b844', E: '#1a1214', W: '#ffffff', D: '#1c1c24', Dh: '#4a4a5c',
    A1: A, a1: shade(A, -0.3), A1h: shade(A, 0.3),
    Au: '#ffcf3a', au: '#c4861a', Rb: '#e0304a', Ln: '#a8d8ff', R: '#e0505a', W2: '#f2f2f2', V: '#ffffff',
  };
  const out = {}; for (const k in pal) out[k] = p32(pal[k]); return out;
}

function poseParams(pose, ph) {
  const p = { by: 0, cr: 0, hx: 0, hy: 0, legL: 0, legR: 0, legLx: 0, legRx: 0, armL: 0, armR: 0, face: 'norm' };
  switch (pose) {
    case 'idle': p.by = ph % 2; p.face = 'fight'; break;
    case 'calm': p.by = ph % 2; break;
    case 'walk': {
      const f = ph % 4;
      if (f === 1) { p.legL = -2; p.armL = 1; p.armR = -1; p.legLx = 2; p.legRx = -2; p.by = -1; }
      if (f === 3) { p.legR = -2; p.armR = 1; p.armL = -1; p.legRx = 2; p.legLx = -2; p.by = -1; }
      p.face = 'fight'; break;
    }
    case 'punchW': p.cr = 1; p.face = 'fight'; break;
    case 'punchA': p.hx = 0; p.face = 'shout'; break;
    case 'kickW': p.face = 'fight'; break;
    case 'kickA': p.hy = -1; p.face = 'shout'; break;
    case 'hurt': p.hx = ph % 2 ? 1 : -1; p.hy = 1; p.face = 'hurt'; break;
    case 'dodge': p.cr = 2; p.face = 'fight'; break;
    case 'victory': p.by = ph % 2 ? -1 : 0; p.face = 'happy'; break;
    case 'cheer': p.by = ph % 2 ? -1 : 0; p.face = 'happy'; break;
    case 'dizzy': p.hx = [0, 1, 0, -1][ph % 4]; p.by = 1; p.face = 'dizzy'; break;
    case 'charge': p.cr = 2; p.face = 'shout'; break;
    case 'dash': p.hx = 1; p.cr = 1; p.face = 'shout'; break;
    case 'sad': p.by = 1; p.hy = 1; p.face = 'sad'; break;
  }
  return p;
}

function renderDoll(L, dir, pose, ph) {
  const buf = new Uint32Array(DW * DH), mat = new Uint8Array(DW * DH);
  const pal = dollPalette(L);
  const P = (x, y, k) => { if (x < 0 || y < 0 || x >= DW || y >= DH) return; const c = pal[k]; if (c !== undefined) { buf[y * DW + x] = c; mat[y * DW + x] = MAT[k] || 9; } };
  const R = (x, y, w, h, k) => { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) P(x + i, y + j, k); };
  const C = (x, y) => { if (x >= 0 && y >= 0 && x < DW && y < DH) { buf[y * DW + x] = 0; mat[y * DW + x] = 0; } };
  const p = poseParams(pose, ph);
  const st = L.topStyle || 'jacke', hs = L.hairStyle || 'kurz', acc = L.acc || 'none';
  const shortSleeve = st === 'shirt' || st === 'trikot';
  const cr = p.cr, by = p.by + cr, bt = 24 + cr, lt = bt + 1, t0 = 15 + by;
  const legEnd = 32; // first shoe row

  /* ───────────── shared parts ───────────── */
  function shoe(x, y, w = 5, side = false) { R(x, y, w, 3, 'F'); R(x, y, w, 1, 'fH'); R(x, y + 2, w, 1, 'f'); if (side) P(x + w - 1, y + 1, 'fH'); }
  function sleeve(x, y, w, h) {
    if (shortSleeve) { R(x, y, w, Math.min(2, h), 'T'); if (h > 2) R(x, y + 2, w, h - 2, 'S'); if (h > 2) R(x + w - 1, y + 2, 1, h - 2, 's'); }
    else { R(x, y, w, h, 'T'); R(x, y, 1, h, 'tH'); R(x + w - 1, y, 1, h, 't'); }
  }
  function fist(x, y, w, h) { R(x, y, w, h, 'S'); R(x, y + h - 1, w, 1, 's'); P(x, y, 'Sh'); if (w > 3) R(x + 1, y + 1, w - 2, 1, 'Sh'); }

  /* ───────────── FRONT (S) ───────────── */
  function faceS(x0, y0) {
    const f = p.face;
    if (f === 'hurt') { R(x0 + 2, y0 + 5, 2, 1, 'E'); R(x0 + 6, y0 + 5, 2, 1, 'E'); P(x0 + 3, y0 + 4, 'E'); P(x0 + 6, y0 + 4, 'E'); R(x0 + 4, y0 + 7, 2, 2, 'M'); return; }
    if (f === 'happy') { P(x0 + 2, y0 + 5, 'E'); P(x0 + 3, y0 + 4, 'E'); P(x0 + 4, y0 + 5, 'E'); P(x0 + 5, y0 + 5, 'E'); P(x0 + 6, y0 + 4, 'E'); P(x0 + 7, y0 + 5, 'E'); R(x0 + 3, y0 + 7, 4, 1, 'M'); R(x0 + 4, y0 + 8, 2, 1, 'R'); P(x0 + 1, y0 + 6, 'Rb'); P(x0 + 8, y0 + 6, 'Rb'); return; }
    if (f === 'dizzy') { R(x0 + 2, y0 + 4, 2, 2, 'W'); R(x0 + 6, y0 + 4, 2, 2, 'W'); P(x0 + 3, y0 + 5, 'E'); P(x0 + 6, y0 + 4, 'E'); R(x0 + 4, y0 + 8, 2, 1, 'M'); P(x0 + 6, y0 + 8, 'M'); return; }
    if (f === 'sad') { R(x0 + 2, y0 + 5, 2, 1, 'E'); R(x0 + 6, y0 + 5, 2, 1, 'E'); P(x0 + 2, y0 + 3, 'h'); P(x0 + 7, y0 + 3, 'h'); P(x0 + 4, y0 + 8, 'M'); P(x0 + 5, y0 + 8, 'M'); P(x0 + 3, y0 + 9, 'M'); P(x0 + 6, y0 + 9, 'M'); return; }
    // eyes 2x2 with highlight
    R(x0 + 2, y0 + 4, 2, 2, 'E'); R(x0 + 6, y0 + 4, 2, 2, 'E'); P(x0 + 2, y0 + 4, 'W'); P(x0 + 6, y0 + 4, 'W');
    if (f === 'fight' || f === 'shout') { P(x0 + 2, y0 + 2, 'h'); P(x0 + 3, y0 + 3, 'h'); P(x0 + 7, y0 + 2, 'h'); P(x0 + 6, y0 + 3, 'h'); }
    else { R(x0 + 2, y0 + 3, 2, 1, 'h'); R(x0 + 6, y0 + 3, 2, 1, 'h'); }
    P(x0 + 5, y0 + 6, 's');
    if (f === 'shout') { R(x0 + 4, y0 + 7, 2, 2, 'M'); P(x0 + 4, y0 + 8, 'R'); }
    else R(x0 + 4, y0 + 8, 2, 1, 'M');
  }
  function hairS(x0, y0, front) {
    if (!front) { // back layer
      if (hs === 'lang') { R(x0 - 1, y0 + 3, 12, 10, 'H'); R(x0 - 1, y0 + 9, 12, 4, 'h'); }
      return;
    }
    switch (hs) {
      case 'glatze':
        for (let yy = 0; yy < 2; yy++) for (let xx = 1; xx < 9; xx++) if ((xx + yy) % 2 === 0) P(x0 + xx, y0 + yy, 'h');
        P(x0 + 3, y0 + 1, 'Sh'); P(x0 + 4, y0 + 1, 'Sh'); break;
      case 'irokese':
        P(x0 + 1, y0 + 1, 'h'); P(x0 + 8, y0 + 1, 'h'); P(x0 + 2, y0, 'h'); P(x0 + 7, y0, 'h');
        R(x0 + 3, y0 - 5, 4, 7, 'H'); R(x0 + 4, y0 - 6, 2, 1, 'H'); R(x0 + 4, y0 - 5, 1, 6, 'hH'); R(x0 + 6, y0 - 4, 1, 5, 'h'); break;
      case 'locken':
        R(x0 - 1, y0 - 2, 12, 5, 'H'); R(x0 - 2, y0 + 1, 2, 5, 'H'); R(x0 + 10, y0 + 1, 2, 5, 'H');
        [1, 2, 5, 6, 8].forEach(xx => P(x0 + xx, y0 - 3, 'H'));
        for (let yy = -2; yy < 3; yy++) for (let xx = -1; xx < 11; xx++) if ((xx * 3 + yy * 2) % 5 === 0) P(x0 + xx, y0 + yy, 'h');
        R(x0 + 2, y0 - 2, 2, 1, 'hH'); P(x0 + 6, y0 - 1, 'hH'); C(x0 - 1, y0 - 2); C(x0 + 10, y0 - 2);
        [0, 2, 3, 6, 7, 9].forEach(xx => P(x0 + xx, y0 + 3, 'H')); break;
      case 'zopf':
        R(x0 - 1, y0 - 1, 12, 3, 'H'); R(x0, y0 - 2, 10, 1, 'H'); R(x0, y0 + 2, 10, 1, 'H'); [1, 4, 7, 8].forEach(xx => P(x0 + xx, y0 + 3, 'H'));
        R(x0 - 1, y0 + 2, 1, 4, 'H'); R(x0 + 10, y0 + 2, 1, 4, 'H');
        R(x0 + 10, y0 - 1, 2, 2, 'A1'); R(x0 + 11, y0 + 1, 2, 5, 'H'); P(x0 + 12, y0 + 5, 'h');
        R(x0 + 2, y0 - 1, 3, 1, 'hH'); C(x0 - 1, y0 - 1); break;
      case 'lang':
        R(x0 - 1, y0 - 1, 12, 4, 'H'); R(x0, y0 - 2, 10, 1, 'H'); R(x0 - 1, y0 + 2, 2, 10, 'H'); R(x0 + 9, y0 + 2, 2, 10, 'H');
        [1, 2, 3, 6, 7].forEach(xx => P(x0 + xx, y0 + 3, 'H')); R(x0 - 1, y0 + 8, 2, 4, 'h'); R(x0 + 9, y0 + 8, 2, 4, 'h');
        R(x0 + 2, y0 - 1, 3, 1, 'hH'); P(x0 + 5, y0 - 1, 'h'); C(x0 - 1, y0 - 1); C(x0 + 10, y0 - 1); break;
      case 'stachel':
        R(x0 - 1, y0 - 1, 12, 4, 'H'); R(x0, y0 - 2, 10, 1, 'H');
        P(x0 + 1, y0 - 3, 'H'); P(x0 + 2, y0 - 3, 'H'); P(x0 + 4, y0 - 4, 'H'); P(x0 + 4, y0 - 3, 'H'); P(x0 + 5, y0 - 3, 'H'); P(x0 + 7, y0 - 3, 'H'); P(x0 + 8, y0 - 4, 'H'); P(x0 + 8, y0 - 3, 'H');
        P(x0 - 2, y0, 'H'); P(x0 - 2, y0 - 1, 'H'); P(x0 + 11, y0, 'H'); P(x0 + 11, y0 - 1, 'H');
        R(x0 - 1, y0 + 3, 1, 3, 'H'); R(x0 + 10, y0 + 3, 1, 3, 'H');
        [0, 1, 3, 4, 7, 8, 9].forEach(xx => P(x0 + xx, y0 + 3, 'H')); P(x0 + 1, y0 + 4, 'H'); P(x0 + 8, y0 + 4, 'H');
        R(x0 + 2, y0 - 1, 3, 1, 'hH'); P(x0 + 4, y0 - 2, 'hH'); P(x0 + 8, y0 - 2, 'hH'); R(x0 - 1, y0 + 2, 12, 1, 'h'); [0, 1, 3, 4, 7, 8, 9].forEach(xx => P(x0 + xx, y0 + 3, 'H'));
        break;
      default: // kurz
        R(x0 - 1, y0 - 1, 12, 4, 'H'); R(x0, y0 - 2, 10, 1, 'H'); R(x0 - 1, y0 + 3, 1, 3, 'H'); R(x0 + 10, y0 + 3, 1, 3, 'H');
        [0, 1, 2, 4, 7, 8, 9].forEach(xx => P(x0 + xx, y0 + 3, 'H'));
        R(x0 + 2, y0 - 1, 3, 1, 'hH'); P(x0 + 6, y0, 'hH'); R(x0 - 1, y0 + 2, 1, 1, 'h'); R(x0 + 10, y0 + 2, 1, 1, 'h'); C(x0 - 1, y0 - 1); C(x0 + 10, y0 - 1);
    }
  }
  function accS(x0, y0) {
    switch (acc) {
      case 'cap': R(x0 - 1, y0 - 3, 12, 4, 'A1'); C(x0 - 1, y0 - 3); C(x0 + 10, y0 - 3); R(x0 + 1, y0 - 2, 4, 1, 'A1h'); R(x0 - 1, y0 + 1, 12, 1, 'a1'); R(x0, y0 + 2, 10, 1, 'a1'); P(x0 + 5, y0 - 1, 'W'); P(x0 + 4, y0 - 1, 'W'); break;
      case 'stirnband': R(x0 - 1, y0 + 1, 12, 2, 'A1'); R(x0 - 1, y0 + 1, 12, 1, 'A1h'); P(x0 + 5, y0 + 2, 'W'); break;
      case 'brille': R(x0 + 1, y0 + 3, 4, 1, 'D'); R(x0 + 5, y0 + 3, 4, 1, 'D'); R(x0 + 1, y0 + 6, 4, 1, 'D'); R(x0 + 5, y0 + 6, 4, 1, 'D'); R(x0 + 1, y0 + 4, 1, 2, 'D'); R(x0 + 4, y0 + 4, 2, 1, 'D'); R(x0 + 8, y0 + 4, 1, 2, 'D'); break;
      case 'sonnenbrille': R(x0 + 1, y0 + 4, 8, 2, 'D'); P(x0 + 2, y0 + 4, 'Dh'); P(x0 + 6, y0 + 4, 'Dh'); P(x0 + 0, y0 + 4, 'D'); P(x0 + 9, y0 + 4, 'D'); break;
      case 'kopfhoerer': R(x0, y0 - 3, 10, 1, 'D'); P(x0 - 1, y0 - 2, 'D'); P(x0 + 10, y0 - 2, 'D'); R(x0 - 2, y0 - 1, 1, 4, 'D'); R(x0 + 11, y0 - 1, 1, 4, 'D'); R(x0 - 2, y0 + 3, 2, 4, 'A1'); R(x0 + 10, y0 + 3, 2, 4, 'A1'); P(x0 - 2, y0 + 3, 'A1h'); P(x0 + 10, y0 + 3, 'A1h'); break;
      case 'krone': R(x0 + 1, y0 - 4, 8, 2, 'Au'); P(x0 + 1, y0 - 5, 'Au'); P(x0 + 4, y0 - 6, 'Au'); P(x0 + 5, y0 - 6, 'Au'); P(x0 + 4, y0 - 5, 'Au'); P(x0 + 5, y0 - 5, 'Au'); P(x0 + 8, y0 - 5, 'Au'); R(x0 + 1, y0 - 3, 8, 1, 'au'); P(x0 + 4, y0 - 4, 'Rb'); P(x0 + 5, y0 - 4, 'Rb'); break;
      case 'pflaster': R(x0 + 6, y0 + 7, 3, 1, 'W2'); P(x0 + 7, y0 + 7, 'Sh'); break;
      case 'bandana': R(x0 - 1, y0 - 2, 12, 4, 'A1'); C(x0 - 1, y0 - 2); C(x0 + 10, y0 - 2); P(x0 + 2, y0 - 1, 'W'); P(x0 + 6, y0, 'W'); P(x0 + 8, y0 - 1, 'W'); P(x0 + 4, y0 + 1, 'W'); break;
    }
  }
  function torsoS() {
    if (st === 'hoodie') R(6, t0 - 2, 12, 3, 't');
    R(5, t0, 14, 2, 'T'); R(5, t0, 14, 1, 'tH'); R(6, t0 + 2, 12, bt - t0 - 2, 'T');
    R(6, t0 + 2, 1, bt - t0 - 2, 'tH'); R(17, t0 + 2, 1, bt - t0 - 2, 't'); R(6, bt - 1, 12, 1, 't');
    if (st === 'jacke') { R(10, t0, 4, bt - t0, 'I'); R(10, t0, 1, bt - t0, 'i'); R(9, t0 + 2, 1, bt - t0 - 2, 'tt'); R(14, t0 + 2, 1, bt - t0 - 2, 'tt'); P(9, t0, 'tH'); P(9, t0 + 1, 'tH'); P(14, t0, 'tH'); P(14, t0 + 1, 'tH'); }
    if (st === 'hoodie') { R(8, t0, 8, 1, 't'); P(10, t0 + 1, 'W2'); P(10, t0 + 2, 'W2'); P(13, t0 + 1, 'W2'); P(13, t0 + 2, 'W2'); R(8, bt - 4, 8, 2, 't'); R(8, bt - 4, 8, 1, 'tt'); }
    if (st === 'shirt') { R(10, t0, 4, 1, 'S'); P(11, t0 + 1, 's'); P(12, t0 + 1, 's'); }
    if (st === 'trikot') { R(10, t0, 4, 1, 'S'); R(6, t0 + 4, 12, 2, 'W2'); R(6, t0 + 5, 12, 1, 'I'); P(11, t0 + 7, 'W2'); P(12, t0 + 7, 'W2'); P(12, t0 + 8, 'W2'); P(11, t0 + 9, 'W2'); P(12, t0 + 9, 'W2'); }
    if (acc === 'kette') { P(8, t0, 'Au'); P(9, t0 + 1, 'Au'); P(10, t0 + 2, 'Au'); P(13, t0 + 2, 'Au'); P(14, t0 + 1, 'Au'); P(15, t0, 'Au'); R(11, t0 + 3, 2, 2, 'Au'); P(11, t0 + 3, 'W'); }
    R(6, bt, 12, 1, 'B'); R(11, bt, 2, 1, 'K');
    R(10, t0 - 1, 4, 1, 's');
  }
  function legsS() {
    R(7, lt, 10, 2, 'P'); R(11, lt + 1, 2, 1, 'p');
    const lL = p.legL, lR = p.legR;
    if (pose === 'kickA') {
      R(7, lt + 2, 4, 5, 'P'); R(7, lt + 2, 1, 5, 'pH'); R(10, lt + 2, 1, 5, 'p'); shoe(6, legEnd);
      R(13, lt + 1, 5, 6, 'P'); R(17, lt + 1, 1, 6, 'p'); R(13, lt + 1, 1, 6, 'pH');
      R(12, lt + 7, 8, 4, 'F'); R(12, lt + 7, 8, 1, 'fH'); R(12, lt + 10, 8, 1, 'f'); return;
    }
    if (pose === 'kickW') {
      R(7, lt + 2, 4, 5, 'P'); R(7, lt + 2, 1, 5, 'pH'); R(10, lt + 2, 1, 5, 'p'); shoe(6, legEnd);
      R(13, lt, 4, 3, 'P'); R(13, lt - 1, 4, 1, 'pH'); shoe(13, lt + 3); return;
    }
    R(7, lt + 2, 4, legEnd - lt - 2 + lL, 'P'); R(7, lt + 2, 1, legEnd - lt - 2 + lL, 'pH'); R(10, lt + 2, 1, legEnd - lt - 2 + lL, 'p');
    R(13, lt + 2, 4, legEnd - lt - 2 + lR, 'P'); R(16, lt + 2, 1, legEnd - lt - 2 + lR, 'p'); R(13, lt + 2, 1, legEnd - lt - 2 + lR, 'p');
    shoe(6, legEnd + lL); shoe(13, legEnd + lR);
  }
  function armsS() {
    const a0 = t0 + 1;
    switch (pose) {
      case 'punchW': sleeve(3, a0, 3, 4); fist(5, a0 - 2, 3, 3); sleeve(18, a0 - 1, 3, 4); fist(17, a0 - 4, 4, 3); return;
      case 'punchA': sleeve(3, a0, 3, 4); fist(5, a0 - 2, 3, 3); sleeve(16, a0, 4, 8); R(19, a0, 1, 8, 't'); fist(14, a0 + 7, 7, 5); R(15, a0 + 8, 5, 1, 'S2'); return;
      case 'kickA': case 'kickW': sleeve(1, a0, 4, 3); fist(0, a0 + 2, 3, 3); sleeve(19, a0, 4, 3); fist(21, a0 + 2, 3, 3); return;
      case 'hurt': sleeve(2, a0 - 3, 3, 5); fist(1, a0 - 5, 3, 2); sleeve(19, a0 - 3, 3, 5); fist(20, a0 - 5, 3, 2); return;
      case 'victory': case 'cheer': sleeve(3, a0 - 10, 3, 11); fist(3, a0 - 12, 3, 3); sleeve(18, a0 - 10, 3, 11); fist(18, a0 - 12, 3, 3); return;
      case 'dodge': sleeve(4, a0, 3, 5); fist(6, a0 + 2, 3, 3); sleeve(17, a0, 3, 5); fist(15, a0 + 2, 3, 3); return;
      case 'charge': sleeve(3, a0, 3, 6); fist(2, a0 + 6, 4, 3); sleeve(18, a0, 3, 6); fist(18, a0 + 6, 4, 3); return;
      case 'dash': sleeve(7, a0 + 1, 10, 3); fist(15, a0 + 1, 3, 3); sleeve(3, a0, 3, 5); return;
      case 'sad': sleeve(4, a0 + 1, 3, 8); fist(4, a0 + 9, 3, 2); sleeve(17, a0 + 1, 3, 8); fist(17, a0 + 9, 3, 2); return;
    }
    sleeve(3, a0, 3, 7 + p.armL); fist(3, a0 + 7 + p.armL, 3, 2);
    sleeve(18, a0, 3, 7 + p.armR); fist(18, a0 + 7 + p.armR, 3, 2);
  }
  function headS() {
    const x0 = 7 + p.hx, y0 = 4 + by + p.hy;
    hairS(x0, y0, false);
    R(x0, y0, 10, 10, 'S'); C(x0, y0); C(x0 + 9, y0); C(x0, y0 + 9); C(x0 + 9, y0 + 9);
    R(x0 + 9, y0 + 1, 1, 8, 's'); R(x0 + 1, y0 + 9, 8, 1, 's'); R(x0 + 8, y0 + 2, 1, 6, 's');
    R(x0 - 1, y0 + 4, 1, 3, 'S'); P(x0 - 1, y0 + 5, 's'); R(x0 + 10, y0 + 4, 1, 3, 's');
    hairS(x0, y0, true);
    faceS(x0, y0);
    accS(x0, y0);
  }

  /* ───────────── BACK (N) ───────────── */
  function headN() {
    const x0 = 7 + p.hx, y0 = 4 + by + p.hy;
    R(x0, y0, 10, 10, 'S'); C(x0, y0); C(x0 + 9, y0); C(x0, y0 + 9); C(x0 + 9, y0 + 9);
    R(x0 - 1, y0 + 4, 1, 3, 'S'); R(x0 + 10, y0 + 4, 1, 3, 's');
    switch (hs) {
      case 'glatze': for (let yy = 0; yy < 8; yy++) for (let xx = 1; xx < 9; xx++) if ((xx + yy) % 2 === 0) P(x0 + xx, y0 + yy, 'h'); break;
      case 'irokese': R(x0 + 3, y0 - 5, 4, 13, 'H'); R(x0 + 4, y0 - 5, 1, 12, 'hH'); for (let yy = 1; yy < 8; yy++) { P(x0 + 1, y0 + yy, 'h'); P(x0 + 8, y0 + yy, 'h'); } break;
      default:
        R(x0, y0 - 1, 10, 9, 'H'); R(x0 - 1, y0 + 1, 12, 6, 'H'); R(x0, y0 - 2, 10, 1, 'H'); R(x0 + 1, y0 + 7, 8, 1, 'h'); R(x0 + 2, y0 - 1, 4, 1, 'hH'); R(x0 + 3, y0 + 1, 2, 1, 'hH');
        if (hs === 'stachel') { [1, 4, 5, 8].forEach(xx => { P(x0 + xx, y0 - 3, 'H'); }); P(x0 + 4, y0 - 4, 'H'); P(x0 - 2, y0, 'H'); P(x0 + 11, y0, 'H'); }
        if (hs === 'locken') { [0, 3, 6, 9].forEach(xx => P(x0 + xx, y0 - 3, 'H')); for (let yy = -1; yy < 8; yy++) for (let xx = 0; xx < 10; xx++) if ((xx * 3 + yy * 2) % 5 === 0) P(x0 + xx, y0 + yy, 'h'); }
        if (hs === 'lang') { R(x0 - 1, y0 + 1, 12, 13, 'H'); R(x0, y0 + 10, 10, 4, 'h'); R(x0 + 3, y0 + 2, 1, 10, 'hH'); }
        if (hs === 'zopf') { R(x0 + 4, y0 + 7, 2, 2, 'A1'); R(x0 + 4, y0 + 9, 2, 6, 'H'); P(x0 + 5, y0 + 14, 'h'); R(x0 + 3, y0 + 10, 1, 3, 'H'); }
    }
    if (acc === 'cap') { R(x0 - 1, y0 - 3, 12, 5, 'A1'); C(x0 - 1, y0 - 3); C(x0 + 10, y0 - 3); R(x0 + 2, y0 + 1, 6, 1, 'a1'); R(x0 + 4, y0 + 1, 2, 1, 'K'); }
    if (acc === 'stirnband') { R(x0 - 1, y0 + 1, 12, 2, 'A1'); R(x0 + 4, y0 + 3, 1, 3, 'A1'); R(x0 + 6, y0 + 3, 1, 2, 'A1'); }
    if (acc === 'bandana') { R(x0 - 1, y0 - 2, 12, 4, 'A1'); R(x0 + 4, y0 + 2, 2, 2, 'a1'); }
    if (acc === 'kopfhoerer') { R(x0, y0 - 3, 10, 1, 'D'); R(x0 - 2, y0 + 3, 2, 4, 'A1'); R(x0 + 10, y0 + 3, 2, 4, 'A1'); }
    if (acc === 'krone') { R(x0 + 1, y0 - 4, 8, 2, 'Au'); P(x0 + 1, y0 - 5, 'Au'); P(x0 + 4, y0 - 6, 'Au'); P(x0 + 5, y0 - 6, 'Au'); P(x0 + 8, y0 - 5, 'Au'); R(x0 + 1, y0 - 3, 8, 1, 'au'); }
  }
  function torsoN() {
    R(5, t0, 14, 2, 'T'); R(5, t0, 14, 1, 'tH'); R(6, t0 + 2, 12, bt - t0 - 2, 'T'); R(17, t0 + 2, 1, bt - t0 - 2, 't'); R(6, t0 + 2, 1, bt - t0 - 2, 'tH'); R(6, bt - 1, 12, 1, 't');
    R(11, t0 + 3, 2, bt - t0 - 4, 't');
    if (st === 'hoodie') { R(7, t0 - 1, 10, 5, 't'); R(8, t0 + 3, 8, 1, 'tt'); R(8, t0 - 1, 8, 1, 'T'); }
    if (st === 'trikot') { R(6, t0 + 4, 12, 2, 'W2'); R(10, t0 + 1, 1, 3, 'W2'); R(13, t0 + 1, 1, 3, 'W2'); R(11, t0 + 1, 2, 1, 'W2'); R(12, t0 + 2, 1, 1, 'W2'); R(11, t0 + 3, 2, 1, 'W2'); }
    if (st === 'shirt') R(10, t0, 4, 1, 's');
    R(6, bt, 12, 1, 'B');
    R(10, t0 - 1, 4, 1, 's');
  }
  function legsN() {
    R(7, lt, 10, 2, 'P');
    if (pose === 'kickA' || pose === 'kickW') {
      R(7, lt + 2, 4, 5, 'P'); R(7, lt + 2, 1, 5, 'pH'); shoe(6, legEnd);
      R(13, lt - 1, 4, 4, 'P'); shoe(13, lt - 4); R(13, lt - 4, 5, 1, 'f'); return;
    }
    const lL = p.legL, lR = p.legR;
    R(7, lt + 2, 4, legEnd - lt - 2 + lL, 'P'); R(10, lt + 2, 1, legEnd - lt - 2 + lL, 'p'); R(7, lt + 2, 1, legEnd - lt - 2 + lL, 'pH');
    R(13, lt + 2, 4, legEnd - lt - 2 + lR, 'P'); R(13, lt + 2, 1, legEnd - lt - 2 + lR, 'p'); R(16, lt + 2, 1, legEnd - lt - 2 + lR, 'p');
    shoe(6, legEnd + lL); shoe(13, legEnd + lR); R(6, legEnd + lL, 5, 1, 'f'); R(13, legEnd + lR, 5, 1, 'f');
  }
  function armsN() {
    const a0 = t0 + 1;
    switch (pose) {
      case 'punchW': sleeve(3, a0, 3, 5); sleeve(18, a0 + 1, 3, 6); fist(18, a0 + 7, 3, 2); return;
      case 'punchA': sleeve(3, a0, 3, 6); fist(3, a0 + 6, 3, 2); sleeve(17, a0 - 9, 3, 10); fist(16, a0 - 12, 5, 4); return;
      case 'victory': case 'cheer': sleeve(3, a0 - 10, 3, 11); fist(3, a0 - 12, 3, 3); sleeve(18, a0 - 10, 3, 11); fist(18, a0 - 12, 3, 3); return;
      case 'hurt': sleeve(2, a0 - 3, 3, 5); fist(1, a0 - 5, 3, 2); sleeve(19, a0 - 3, 3, 5); fist(20, a0 - 5, 3, 2); return;
      case 'kickA': case 'kickW': sleeve(1, a0, 4, 3); fist(0, a0 + 2, 3, 3); sleeve(19, a0, 4, 3); fist(21, a0 + 2, 3, 3); return;
      case 'charge': case 'dodge': sleeve(3, a0, 3, 5); fist(3, a0 + 5, 3, 2); sleeve(18, a0, 3, 5); fist(18, a0 + 5, 3, 2); return;
    }
    sleeve(3, a0, 3, 7 + p.armL); fist(3, a0 + 7 + p.armL, 3, 2);
    sleeve(18, a0, 3, 7 + p.armR); fist(18, a0 + 7 + p.armR, 3, 2);
  }

  /* ───────────── SIDE (E, facing right) ───────────── */
  function headE() {
    const x0 = 8 + p.hx, y0 = 4 + by + p.hy;
    if (hs === 'lang') R(x0 - 1, y0 + 2, 5, 11, 'H');
    if (hs === 'zopf') { R(x0 - 4, y0 + 1, 3, 2, 'A1'); R(x0 - 5, y0 + 3, 3, 7, 'H'); P(x0 - 4, y0 + 10, 'h'); }
    R(x0, y0, 9, 10, 'S'); C(x0, y0); C(x0 + 8, y0); C(x0, y0 + 9); C(x0 + 8, y0 + 9);
    R(x0 + 1, y0 + 9, 7, 1, 's'); R(x0, y0 + 1, 1, 8, 's');
    P(x0 + 9, y0 + 5, 'S'); P(x0 + 9, y0 + 6, 's');
    R(x0 + 2, y0 + 4, 2, 3, 'S'); P(x0 + 3, y0 + 5, 'S2'); P(x0 + 2, y0 + 4, 's');
    // hair
    switch (hs) {
      case 'glatze': for (let yy = 0; yy < 4; yy++) for (let xx = 0; xx < 7; xx++) if ((xx + yy) % 2 === 0) P(x0 + xx, y0 + yy, 'h'); P(x0 + 4, y0 + 1, 'Sh'); break;
      case 'irokese': R(x0, y0 - 4, 7, 5, 'H'); R(x0 + 1, y0 - 5, 5, 1, 'H'); R(x0 + 1, y0 - 4, 5, 1, 'hH'); for (let yy = 1; yy < 5; yy++) P(x0 + 1, y0 + yy, 'h'); break;
      default:
        R(x0 - 1, y0 - 1, 10, 3, 'H'); R(x0, y0 - 2, 8, 1, 'H'); R(x0 - 1, y0 + 2, 3, 6, 'H'); R(x0 + 6, y0 + 2, 3, 1, 'H'); P(x0 + 8, y0 + 3, 'H');
        R(x0 + 1, y0 - 1, 4, 1, 'hH'); R(x0 - 1, y0 + 6, 3, 2, 'h');
        if (hs === 'stachel') { P(x0 - 2, y0 - 2, 'H'); P(x0 - 3, y0 - 3, 'H'); P(x0 + 1, y0 - 3, 'H'); P(x0 + 2, y0 - 4, 'H'); P(x0 + 5, y0 - 3, 'H'); P(x0 + 6, y0 - 4, 'H'); P(x0 + 9, y0 + 1, 'H'); P(x0 - 2, y0 + 3, 'H'); }
        if (hs === 'locken') { [0, 3, 6].forEach(xx => P(x0 + xx, y0 - 3, 'H')); R(x0 - 2, y0 + 1, 1, 6, 'H'); for (let yy = -1; yy < 7; yy++) for (let xx = -1; xx < 8; xx++) if ((xx * 3 + yy * 2) % 5 === 0 && buf[(y0 + yy) * DW + x0 + xx] === pal.H) P(x0 + xx, y0 + yy, 'h'); }
        if (hs === 'lang') R(x0 - 1, y0 + 2, 4, 9, 'H');
    }
    // face
    const f = p.face;
    if (f === 'hurt') { R(x0 + 6, y0 + 5, 2, 1, 'E'); R(x0 + 7, y0 + 7, 1, 2, 'M'); }
    else if (f === 'happy') { P(x0 + 6, y0 + 5, 'E'); P(x0 + 7, y0 + 4, 'E'); R(x0 + 6, y0 + 7, 3, 1, 'M'); P(x0 + 7, y0 + 8, 'R'); }
    else if (f === 'dizzy') { R(x0 + 6, y0 + 4, 2, 2, 'W'); P(x0 + 7, y0 + 5, 'E'); P(x0 + 7, y0 + 8, 'M'); }
    else {
      R(x0 + 6, y0 + 4, 2, 2, 'E'); P(x0 + 6, y0 + 4, 'W');
      if (f === 'fight' || f === 'shout') { P(x0 + 6, y0 + 2, 'h'); P(x0 + 7, y0 + 3, 'h'); } else R(x0 + 6, y0 + 3, 2, 1, 'h');
      if (f === 'shout') { R(x0 + 7, y0 + 7, 2, 2, 'M'); } else R(x0 + 7, y0 + 8, 2, 1, 'M');
    }
    switch (acc) {
      case 'cap': R(x0 - 1, y0 - 3, 10, 4, 'A1'); C(x0 - 1, y0 - 3); R(x0 + 1, y0 - 2, 3, 1, 'A1h'); R(x0 + 6, y0 + 1, 5, 1, 'a1'); R(x0 + 6, y0, 3, 1, 'a1'); break;
      case 'stirnband': R(x0 - 1, y0 + 1, 10, 2, 'A1'); R(x0 - 3, y0 + 2, 2, 1, 'A1'); P(x0 - 4, y0 + 3, 'A1'); P(x0 - 3, y0 + 4, 'a1'); break;
      case 'bandana': R(x0 - 1, y0 - 2, 10, 4, 'A1'); R(x0 - 3, y0 + 1, 2, 2, 'A1'); P(x0 + 2, y0 - 1, 'W'); P(x0 + 5, y0, 'W'); break;
      case 'brille': R(x0 + 5, y0 + 3, 4, 1, 'D'); R(x0 + 5, y0 + 6, 4, 1, 'D'); P(x0 + 5, y0 + 4, 'D'); P(x0 + 5, y0 + 5, 'D'); P(x0 + 8, y0 + 4, 'D'); P(x0 + 8, y0 + 5, 'D'); R(x0 + 2, y0 + 3, 3, 1, 'D'); break;
      case 'sonnenbrille': R(x0 + 5, y0 + 4, 4, 2, 'D'); P(x0 + 6, y0 + 4, 'Dh'); R(x0 + 2, y0 + 4, 3, 1, 'D'); break;
      case 'kopfhoerer': R(x0, y0 - 3, 8, 1, 'D'); R(x0 + 1, y0 + 3, 4, 5, 'A1'); R(x0 + 1, y0 + 3, 4, 1, 'A1h'); break;
      case 'krone': R(x0 + 1, y0 - 4, 7, 2, 'Au'); P(x0 + 1, y0 - 5, 'Au'); P(x0 + 4, y0 - 6, 'Au'); P(x0 + 4, y0 - 5, 'Au'); P(x0 + 7, y0 - 5, 'Au'); R(x0 + 1, y0 - 3, 7, 1, 'au'); P(x0 + 4, y0 - 4, 'Rb'); break;
      case 'pflaster': R(x0 + 5, y0 + 7, 2, 1, 'W2'); break;
    }
  }
  function farArmE() {
    const a0 = t0 + 1, dx = -p.armL;
    if (pose === 'punchA' || pose === 'punchW') { R(14, a0 - 1, 3, 3, 'tt'); fist(16, a0 - 2, 3, 3); return; }
    if (pose === 'victory' || pose === 'cheer') { R(13, a0 - 10, 3, 10, 'tt'); fist(13, a0 - 12, 3, 2); return; }
    R(12 + dx, a0, 3, 7, shortSleeve ? 'S2' : 'tt'); R(12 + dx, a0 + 7, 3, 2, 'S2');
  }
  function torsoE() {
    if (st === 'hoodie') { R(6, t0 - 2, 4, 4, 't'); R(6, t0 - 2, 4, 1, 'T'); }
    R(8, t0, 8, bt - t0, 'T'); R(8, t0, 8, 1, 'tH'); R(8, t0 + 1, 1, bt - t0 - 1, 't'); R(8, bt - 1, 8, 1, 't');
    if (st === 'jacke') { R(14, t0, 2, bt - t0, 'I'); R(13, t0 + 1, 1, bt - t0 - 1, 'tt'); }
    if (st === 'shirt' || st === 'trikot') { R(13, t0, 2, 1, 'S'); }
    if (st === 'trikot') R(8, t0 + 4, 8, 2, 'W2');
    if (st === 'hoodie') { R(12, bt - 4, 4, 2, 't'); P(15, t0 + 1, 'W2'); P(15, t0 + 2, 'W2'); }
    R(8, bt, 8, 1, 'B'); P(15, bt, 'K');
    R(11, t0 - 1, 4, 1, 's');
  }
  function legsE() {
    R(9, lt, 6, 2, 'P');
    if (pose === 'kickA') { R(9, lt + 2, 3, 5, 'p'); shoe(7, legEnd, 5, true); R(12, lt - 1, 9, 3, 'P'); R(12, lt - 1, 9, 1, 'pH'); R(20, lt - 3, 4, 6, 'F'); R(20, lt - 3, 1, 6, 'fH'); R(23, lt - 3, 1, 6, 'f'); return; }
    if (pose === 'kickW') { R(9, lt + 2, 3, 5, 'p'); shoe(7, legEnd, 5, true); R(12, lt, 4, 3, 'P'); R(14, lt + 2, 3, 4, 'P'); R(14, lt + 6, 5, 2, 'F'); R(14, lt + 6, 5, 1, 'fH'); return; }
    if (pose === 'dash') { R(8, lt + 2, 3, 5, 'p'); shoe(5, legEnd, 5, true); R(12, lt + 2, 3, 4, 'P'); shoe(13, legEnd - 1, 5, true); return; }
    const bx = p.legLx, fx = p.legRx;
    R(9 + bx, lt + 2, 3, legEnd - lt - 2 + p.legL, 'p'); shoe(8 + bx, legEnd + p.legL, 5, true); R(8 + bx, legEnd + p.legL, 5, 3, 'f'); R(8 + bx, legEnd + p.legL, 5, 1, 'F');
    R(11 + fx, lt + 2, 3, legEnd - lt - 2 + p.legR, 'P'); R(11 + fx, lt + 2, 1, legEnd - lt - 2 + p.legR, 'pH'); shoe(11 + fx, legEnd + p.legR, 5, true);
  }
  function nearArmE() {
    const a0 = t0 + 1;
    switch (pose) {
      case 'punchW': sleeve(5, a0 + 1, 5, 3); fist(3, a0, 3, 3); return;
      case 'punchA': sleeve(11, a0 + 1, 9, 3); R(11, a0 + 3, 9, 1, 't'); fist(19, a0, 5, 5); R(20, a0 + 1, 3, 1, 'Sh'); return;
      case 'kickA': case 'kickW': sleeve(5, a0 - 1, 5, 3); fist(3, a0 - 2, 3, 3); return;
      case 'hurt': sleeve(6, a0 - 4, 3, 5); fist(5, a0 - 6, 3, 2); return;
      case 'victory': case 'cheer': sleeve(10, a0 - 10, 3, 11); fist(10, a0 - 12, 3, 3); return;
      case 'dash': sleeve(12, a0, 5, 5); fist(16, a0 + 1, 3, 3); return;
      case 'charge': case 'dodge': sleeve(9, a0, 3, 5); fist(11, a0 + 4, 3, 3); return;
    }
    const dx = p.armL;
    sleeve(10 + dx, a0, 3, 7); fist(10 + dx, a0 + 7, 3, 2);
  }

  if (dir === 'S') { legsS(); torsoS(); armsS(); headS(); }
  else if (dir === 'N') { legsN(); torsoN(); armsN(); headN(); }
  else { farArmE(); legsE(); torsoE(); nearArmE(); headE(); }

  return { buf, mat };
}

/* material classes: 1 skin 2 hair 3 top 4 inner 5 pants 6 shoes 7 accessory 8 metal 9 detail */
const MAT = { S: 1, s: 1, S2: 1, Sh: 1, H: 2, h: 2, hH: 2, T: 3, t: 3, tt: 3, tH: 3, I: 4, i: 4, P: 5, p: 5, pH: 5, F: 6, f: 6, fH: 6, A1: 7, a1: 7, A1h: 7, Au: 8, au: 8, K: 8, B: 6 };
/* light environments: rim colour/strength/side for each arena; -1 = neutral studio light (UI) */
const DOLL_ENV = {
  '-1': { rim: [255, 244, 220], k: 0.34, side: 1 },
  0: { rim: [190, 220, 255], k: 0.42, side: 1 }, 1: { rim: [255, 170, 80], k: 0.75, side: 1 }, 2: { rim: [255, 250, 235], k: 0.42, side: -1 },
  3: { rim: [255, 90, 200], k: 0.72, side: -1, rim2: [90, 224, 255] }, 4: { rim: [170, 200, 255], k: 0.78, side: 1, rim2: [255, 190, 90] },
};
const PADT = 1, HTW = DW + PADT * 2, HTH = DH + PADT * 2, HDW = HTW * 2, HDH = HTH * 2;
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map(v => v / 16 - 0.47);

/* HD pass: edge-aware 2x upscale, volume lighting from a distance field, AO, texture, rim light, tinted outline */
function hdDoll(r, mode, env) {
  const N = HDW * HDH, buf = new Uint32Array(HTW * HTH), mat = new Uint8Array(HTW * HTH);
  for (let y = 0; y < DH; y++) for (let x = 0; x < DW; x++) { const k = (y + PADT) * HTW + x + PADT; buf[k] = r.buf[y * DW + x]; mat[k] = r.mat[y * DW + x]; }
  const at = (x, y) => (x < 0 || y < 0 || x >= HTW || y >= HTH) ? 0 : buf[y * HTW + x];
  const src = new Int32Array(N).fill(-1);
  for (let y = 0; y < HTH; y++) for (let x = 0; x < HTW; x++) {
    const i = y * HTW + x, c = buf[i], u = at(x, y - 1), d = at(x, y + 1), l = at(x - 1, y), rr = at(x + 1, y);
    const o = [i, i, i, i];
    if (u !== d && l !== rr && mat[i] !== 9) {
      if (l === u) o[0] = i - 1; if (u === rr) o[1] = i + 1; if (l === d) o[2] = i - 1; if (d === rr) o[3] = i + 1;
    }
    for (let k = 0; k < 4; k++) { let q = o[k]; if (k % 2 === 0 && x === 0 && q !== i) q = i; if (k % 2 && x === HTW - 1 && q !== i) q = i; src[(y * 2 + (k >> 1)) * HDW + x * 2 + (k & 1)] = buf[q] ? q : -1; }
  }
  const M = new Uint8Array(N); for (let i = 0; i < N; i++) M[i] = src[i] < 0 ? 0 : mat[src[i]];
  // round off convex corners of clothes, skin and shoes
  { const kill = []; const e = (x, y) => x < 0 || y < 0 || x >= HDW || y >= HDH || !M[y * HDW + x];
    for (let y = 0; y < HDH; y++) for (let x = 0; x < HDW; x++) { const m = M[y * HDW + x]; if (!m || m === 2 || m === 7 || m === 8 || m === 9) continue;
      for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) if (e(x + a, y) && e(x, y + b) && e(x + a, y - b) && e(x - a, y + b)) kill.push(y * HDW + x); }
    kill.forEach(i => { M[i] = 0; }); }
  const grp = m => m === 9 || m === 8 ? 0 : m; // details don't break volumes
  // distance to silhouette / to another material
  const D = new Float32Array(N), E = new Float32Array(N);
  for (let i = 0; i < N; i++) { D[i] = M[i] ? 99 : 0; E[i] = M[i] ? 99 : 0; }
  const relax = (i, j, w, ok) => { if (!ok) { if (w < D[i]) D[i] = w; if (w < E[i]) E[i] = w; return; } if (D[j] + w < D[i]) D[i] = D[j] + w; const a = grp(M[i]), b = grp(M[j]); if (a && b && a !== b) { if (w * 0.8 < E[i]) E[i] = w * 0.8; } else if (E[j] + w < E[i]) E[i] = E[j] + w; };
  for (let y = 0; y < HDH; y++) for (let x = 0; x < HDW; x++) { const i = y * HDW + x; if (!M[i]) continue; relax(i, i - 1, 1, x > 0); relax(i, i - HDW, 1, y > 0); relax(i, i - HDW - 1, 1.41, x > 0 && y > 0); relax(i, i - HDW + 1, 1.41, x < HDW - 1 && y > 0); }
  for (let y = HDH - 1; y >= 0; y--) for (let x = HDW - 1; x >= 0; x--) { const i = y * HDW + x; if (!M[i]) continue; relax(i, i + 1, 1, x < HDW - 1); relax(i, i + HDW, 1, y < HDH - 1); relax(i, i + HDW + 1, 1.41, x < HDW - 1 && y < HDH - 1); relax(i, i + HDW - 1, 1.41, x > 0 && y < HDH - 1); }
  const Hh = new Float32Array(N); for (let i = 0; i < N; i++) if (M[i]) Hh[i] = Math.sqrt(Math.min(E[i], 7)) * 1.5 + Math.sqrt(Math.min(D[i], 9)) * 0.8;
  for (let p = 0; p < 2; p++) { const q = Hh.slice(); for (let y = 1; y < HDH - 1; y++) for (let x = 1; x < HDW - 1; x++) { const i = y * HDW + x; if (!M[i]) continue; let s = q[i] * 2, w = 2; for (const j of [i - 1, i + 1, i - HDW, i + HDW]) if (M[j] && (grp(M[j]) === grp(M[i]) || !grp(M[j]) || !grp(M[i]))) { s += q[j]; w++; } Hh[i] = s / w; } }
  const [cv2, g] = newCanvas(HDW, HDH), id = g.createImageData(HDW, HDH), out = id.data;
  const EN = DOLL_ENV[env] || DOLL_ENV[-1];
  const hv = (x, y, i) => (x < 0 || y < 0 || x >= HDW || y >= HDH) ? 0 : (Hh[y * HDW + x] || Hh[i] * 0.45);
  for (let y = 0; y < HDH; y++) for (let x = 0; x < HDW; x++) {
    const i = y * HDW + x, m = M[i];
    if (!m) {
      // tinted outline ("selective outlining")
      let c = 0; for (const [ox, oy] of [[0, 1], [1, 0], [-1, 0], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]]) { const X = x + ox, Y = y + oy; if (X >= 0 && Y >= 0 && X < HDW && Y < HDH && M[Y * HDW + X]) { c = buf[src[Y * HDW + X]]; break; } }
      if (c) { out[i * 4] = (c & 255) * 0.13 + 13; out[i * 4 + 1] = ((c >> 8) & 255) * 0.09 + 8; out[i * 4 + 2] = ((c >> 16) & 255) * 0.13 + 14; out[i * 4 + 3] = 255; }
      continue;
    }
    const c = buf[src[i]]; let R = c & 255, G = (c >> 8) & 255, B = (c >> 16) & 255;
    {
      let f = 1;
      if (m !== 9) {
        const nx = (hv(x - 1, y, i) - hv(x + 1, y, i)) * 0.62, ny = (hv(x, y - 1, i) - hv(x, y + 1, i)) * 0.62, nl = Math.hypot(nx, ny, 1);
        let ndl = (nx * -0.42 * EN.side + ny * -0.62 + 0.66) / nl;
        const spec = m === 8 ? 0.5 : m === 6 ? 0.25 : m === 2 ? 0.2 : 0.06;
        f = 0.60 + ndl * 0.66 + Math.pow(Math.max(0, ndl), 9) * spec;
        f += (0.5 - y / HDH) * 0.12;
        // ambient occlusion beneath head / belt
        if (m === 3 || m === 4) { for (let k = 1; k <= 5; k++) { const mm = y - k >= 0 ? M[(y - k) * HDW + x] : 0; if (mm === 1 || mm === 2) { f -= 0.24 * (1 - k / 6); break; } } }
        if (m === 1 && y > 2) for (let k = 1; k <= 3; k++) if (M[(y - k) * HDW + x] === 2) { f -= 0.13 * (1 - k / 4); break; }
        if (m === 5) for (let k = 1; k <= 3; k++) { const mm = M[(y - k) * HDW + x]; if (mm === 3 || mm === 6) { f -= 0.16 * (1 - k / 4); break; } }
        // material texture
        const n = ((Math.imul(x * 73 + y * 151 + 7, 2654435761) >>> 24) / 255) - 0.5;
        if (m === 2) f += (((Math.imul(x + (y >> 2) * 3, 40503) >>> 5) & 7) / 7 - 0.5) * 0.17;
        else if (m === 3) f += n * 0.05 + (Math.sin(x * 0.9 + y * 0.55) > 0.8 && E[i] > 2 ? -0.07 : 0);
        else if (m === 5) f += n * 0.11 + (Math.sin(y * 0.8 + x * 0.3) > 0.86 ? -0.07 : 0);
        else if (m === 6) f += n * 0.05;
        // quantise with ordered dither => crisp hand-pixelled shading
        const q = 11; f = Math.round(f * q + BAYER[(y & 3) * 4 + (x & 3)] * 0.55) / q;
        f = clamp(f, 0.42, 1.5);
      }
      if (f < 1) { const k = 1 - f; R *= f; G *= f * (1 - k * 0.04); B = B * (f + k * 0.16) + k * 10; }
      else { const k = f - 1; R += (255 - R) * k * 0.62 + R * k * 0.25; G += (255 - G) * k * 0.52 + G * k * 0.25; B += (255 - B) * k * 0.38 + B * k * 0.2; }
      // rim light
      const e1 = (X, Y) => X < 0 || Y < 0 || X >= HDW || Y >= HDH || !M[Y * HDW + X];
      const s = -EN.side;
      if (y < HDH - 10) {
        if (e1(x - s, y) || (e1(x, y - 1) && !e1(x + s, y - 1))) { const k = EN.k * (y < 30 ? 1 : 0.8); R += (EN.rim[0] - R) * k; G += (EN.rim[1] - G) * k; B += (EN.rim[2] - B) * k; }
        else if (EN.rim2 && e1(x + s, y)) { const k = EN.k * 0.65; R += (EN.rim2[0] - R) * k; G += (EN.rim2[1] - G) * k; B += (EN.rim2[2] - B) * k; }
      }
      if (mode === 'white') { R += (255 - R) * 0.46; G += (246 - G) * 0.40; B += (236 - B) * 0.36; }
      else if (mode === 'red') { R = Math.min(255, R * 0.7 + 95); G *= 0.55; B *= 0.55; }
      else if (mode === 'gold') { const l = (R + G + B) / 3; R = l + 80; G = l * 0.85 + 40; B = l * 0.3; }
      else if (mode === 'ice') { const l = (R + G + B) / 3; R = l * 0.55 + 40; G = l * 0.8 + 60; B = l * 0.9 + 100; }
    }
    out[i * 4] = R; out[i * 4 + 1] = G; out[i * 4 + 2] = B; out[i * 4 + 3] = 255;
  }
  g.putImageData(id, 0, 0);
  return cv2;
}
/* soft silhouette used for cast shadows */
const SHP = 4;
function shadowDoll(r) {
  const w = DW + SHP * 2, h = DH + SHP * 2; let a = new Float32Array(w * h);
  for (let y = 0; y < DH; y++) for (let x = 0; x < DW; x++) if (r.buf[y * DW + x]) a[(y + SHP) * w + x + SHP] = 1;
  for (let p = 0; p < 2; p++) { const b = new Float32Array(w * h); for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) { let s = 0; for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) s += a[(y + j) * w + x + i]; b[y * w + x] = s / 9; } a = b; }
  const [c, g] = newCanvas(w, h), id = g.createImageData(w, h);
  for (let i = 0; i < a.length; i++) { id.data[i * 4 + 2] = 18; id.data[i * 4 + 3] = a[i] * 255; }
  g.putImageData(id, 0, 0); return c;
}

const Doll = {
  cache: new Map(), env: -1,
  key(L) { return L._k || (L._k = hashStr(JSON.stringify([L.skin, L.hair, L.hairStyle, L.top, L.topStyle, L.pants, L.shoes, L.acc, L.accCol, L.inner]))); },
  get(L, dir, pose, ph = 0, mode = '', env = -1) {
    const lk = this.key(L);
    let m = this.cache.get(lk); if (!m) { m = new Map(); this.cache.set(lk, m); if (this.cache.size > 160) { const first = this.cache.keys().next().value; if (first !== lk) this.cache.delete(first); } }
    const fk = dir + pose + ph;
    let b = m.get(fk); if (!b) { b = { r: renderDoll(L, dir, pose, ph) }; m.set(fk, b); }
    const mk = mode === 'shadow' ? 'shadow' : (mode || 'n') + env;
    if (!b[mk]) b[mk] = mode === 'shadow' ? shadowDoll(b.r) : hdDoll(b.r, mode, env);
    return b[mk];
  },
  invalidate(L) { delete L._k; },
  /* crowd sprites: at most `budget` new ones per frame, otherwise show the closest cached variant (no hitches) */
  budget: 0,
  soft(L, dir, pose, ph) {
    const m = this.cache.get(this.key(L)), b = m && m.get(dir + pose + ph), k = 'n' + this.env;
    if (b && b[k]) return b[k];
    if (this.budget > 0) { this.budget--; return this.get(L, dir, pose, ph, '', this.env); }
    const any = q => { if (q) for (const x in q) if (x[0] === 'n') return q[x]; return null; };
    return any(b) || (m && (any(m.get(dir + 'calm0')) || any(m.get(dir + 'calm1')))) || null;
  },
  purge(env) { const keep = 'n' + env; for (const m of this.cache.values()) for (const b of m.values()) for (const k in b) if (k !== 'r' && k !== 'shadow-1' && k !== keep && k !== 'n-1' && k !== 'shadow') delete b[k]; },
  /* draw doll with feet at x,y in current ctx space */
  draw(g, L, x, y, dir, pose, ph, sc, mode, flip, soft) {
    const c = soft ? this.soft(L, dir, pose, ph) : this.get(L, dir, pose, ph, mode, this.env); if (!c) return false;
    if (flip) { g.save(); g.translate(Math.round(x * 4) / 4, 0); g.scale(-1, 1); g.drawImage(c, -13 * sc, Math.round((y - 36 * sc) * 4) / 4, HTW * sc, HTH * sc); g.restore(); }
    else g.drawImage(c, Math.round((x - 13 * sc) * 4) / 4, Math.round((y - 36 * sc) * 4) / 4, HTW * sc, HTH * sc);
  },
  /* sheared, blurred silhouette on the floor */
  shadow(g, L, x, y, dir, pose, ph, sc, flip, shx, shy, alpha) {
    if (pose === 'cheer') ph = 0;
    const c = this.get(L, dir, pose, ph, 'shadow'); g.save(); g.globalAlpha *= alpha; g.imageSmoothingEnabled = true;
    g.translate(x, y); g.transform(1, 0, shx, shy, 0, 0); if (flip) g.scale(-1, 1);
    g.drawImage(c, -(12 + SHP) * sc, -(34 + SHP) * sc, (DW + SHP * 2) * sc, (DH + SHP * 2) * sc); g.restore(); g.imageSmoothingEnabled = false;
  },
  portraitCache: new Map(),
  portrait(L, face) {
    const k = this.key(L) + (face || '');
    if (this.portraitCache.has(k)) return this.portraitCache.get(k);
    const src = this.get(L, 'S', face || 'calm', 0);
    const [c, g] = newCanvas(44, 40);
    g.drawImage(src, 4, 0, 44, 40, 0, 0, 44, 40);
    const url = c.toDataURL();
    const r = { cvs: c, url };
    this.portraitCache.set(k, r); return r;
  },
  fullUrl(L, pose = 'calm', dir = 'S') {
    const k = 'F' + this.key(L) + pose + dir;
    if (this.portraitCache.has(k)) return this.portraitCache.get(k);
    const u = this.get(L, dir, pose, 0).toDataURL(); this.portraitCache.set(k, u); return u;
  },
};
function dirFromAngle(a) {
  const n = ((a % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
  if (n < Math.PI / 4 || n >= 7 * Math.PI / 4) return 'E';
  if (n < 3 * Math.PI / 4) return 'S';
  if (n < 5 * Math.PI / 4) return 'W';
  return 'N';
}

/* ═══════════════════ PIXEL ICONS ═══════════════════ */
const ICON_PAL = { k: '#140f0d', w: '#ffffff', y: '#ffcf3a', Y: '#c4861a', o: '#ff8a1f', r: '#ff4a3d', R: '#a8201c', b: '#3fa9ff', B: '#1c5aa8', g: '#5be36a', G: '#23863a', s: '#f0b98a', S: '#c47a4a', n: '#8a5228', N: '#4a2a12', p: '#b56cff', P: '#6a2ab0', c: '#7ae8ff', l: '#d8d8e0', d: '#8a8a98', D: '#3a3a48', m: '#ff7ac8' };
const ICONS = {
  coin: ['...kkkkk....', '..kyyyyyk...', '.kyywyyyyk..', 'kyywyyyyyYk.', 'kyyyyYYyyYk.', 'kyyyYyyYyYk.', 'kyyyYyyyyYk.', 'kyyyYyyYyYk.', 'kyyyyYYyyYk.', '.kyyyyyyYk..', '..kYYYYYk...', '...kkkkk....'],
  fist: ['............', '..kkkkkkk...', '.kssksksk k.', '.ksskskskk..', '.kssssssssk.', 'kssssssssSk.', 'ksSssssssSk.', 'kssssssssSk.', '.ksssssSSk..', '..kSSSSSk...', '..kbbbbbk...', '..kkkkkkk...'],
  boot: ['....kkkk....', '....kNNk....', '....kNNk....', '....knNk....', '....knnk....', '....knnkk...', '...knnnnnkk.', '..knnnnnnnnk', '..knnnnnnnnk', '..kNNNNNNNNk', '..kwwwwwwwwk', '...kkkkkkkk.'],
  wind: ['............', '.....kkkk...', '....kccccK..', '.kkkkkkkcck.', 'kcccccccck..', '.kkkkkkkk...', '..kkkkkkk...', '.kcccccccck.', '..kkkkkkkcck', '......kcck..', '.......kk...', '............'],
  star: ['.....kk.....', '....kyyk....', '....kyyk....', 'kkkkkyykkkkk', 'kyyyyyyyyyyk', '.kyyyywyyyk.', '..kyyyyyyk..', '..kyyykyyyk.', '.kyyk..kyyk.', '.kyk....kyk.', '.kk......kk.', '............'],
  heart: ['............', '.kkk...kkk..', 'krrrk.krrrk.', 'krwrrkrrrRk.', 'krrrrrrrrRk.', 'krrrrrrrrRk.', '.krrrrrrRk..', '..krrrrRk...', '...krrRk....', '....kRk.....', '.....k......', '............'],
  bolt: ['......kkkk..', '.....kyyyk..', '....kyyyk...', '...kyyyk....', '..kyyyykkk..', '.kyyyyyyyk..', '..kkkyyyk...', '....kyyk....', '...kyyk.....', '...kyk......', '..kyk.......', '..kk........'],
  trophy: ['.kkkkkkkkkk.', 'kkyyyyyyyykk', 'kykywyyyykyk', 'kykyyyyyykyk', '.kkyyyyyykk.', '..kyyyyyYk..', '...kyyyYk...', '....kyYk....', '....kYYk....', '...kyyyyk...', '..kkYYYYkk..', '..kkkkkkkk..'],
  gear: ['....kkkk....', '.kk.kddk.kk.', 'kddkkddkkddk', '.kddddddddk.', '.kddkkkkddk.', 'kkdk....kdkk', 'kddk....kddk', '.kddkkkkddk.', '.kddddddddk.', 'kddkkddkkddk', '.kk.kddk.kk.', '....kkkk....'],
  gift: ['..kk...kk...', '.krrk.krrk..', '..kkrkrkk...', 'kkkkkrkkkkk.', 'kggggrgggGk.', 'kggggrgggGk.', 'kkkkkrkkkkk.', '.kgggrggGk..', '.kgggrggGk..', '.kgggrggGk..', '.kGGGrGGGk..', '.kkkkkkkkk..'],
  scroll: ['.kkkkkkkkk..', 'kllllllllk..', 'klkkkkkllk..', 'kllllllllk..', 'klkkkkkklk..', 'kllllllllk..', 'klkkkkllllk.', 'kllllllllk..', 'klkkkkkllk..', 'kllllllllk..', 'kdddddddddk.', '.kkkkkkkkk..'],
  shirt: ['..kkk..kkk..', '.kbbbkkbbbk.', 'kbbbbwwbbbbk', 'kbbbbbbbbbbk', 'kkkbbbbbbkkk', '..kbbbbbbk..', '..kbbbbbbk..', '..kbbbbbbk..', '..kbbbbbbk..', '..kBBBBBBk..', '..kkkkkkkk..', '............'],
  dumbbell: ['............', '.kk......kk.', 'kddk....kddk', 'kddk....kddk', 'kddkkkkkkddk', 'kddkllllkddk', 'kddkkkkkkddk', 'kddk....kddk', 'kddk....kddk', '.kk......kk.', '............', '............'],
  shop: ['kkkkkkkkkkkk', 'krwrwrwrwrwk', 'krwrwrwrwrwk', 'kkkkkkkkkkkk', '.kllllllllk.', '.kl.kkk..lk.', '.kl.kyk..lk.', '.kl.kkk..lk.', '.kllllllllk.', '.knnnnnnnnk.', '.kNNNNNNNNk.', '.kkkkkkkkkk.'],
  user: ['....kkkk....', '...kssssk...', '..kssssssk..', '..kssssssk..', '..kssssssk..', '...kssssk...', '....kkkk....', '..kkbbbbkk..', '.kbbbbbbbbk.', 'kbbbbbbbbbbk', 'kbbbbbbbbbbk', 'kkkkkkkkkkkk'],
  lock: ['...kkkkk....', '..kdddddk...', '.kdk...kdk..', '.kdk...kdk..', 'kkkkkkkkkkk.', 'kyyyyyyyyYk.', 'kyyyykyyyYk.', 'kyyykkkyyYk.', 'kyyyykyyyYk.', 'kyyyykyyyYk.', 'kYYYYYYYYYk.', 'kkkkkkkkkkk.'],
  crown: ['............', 'k....kk....k', 'kk..kyyk..kk', 'kyk.kyyk.kyk', 'kyyk.kk.kyyk', 'kyyykyykyyyk', 'kyyyyyyyyyyk', 'kyyryyyyryyk', 'kyyyyyyyyyyk', 'kYYYYYYYYYYk', 'kkkkkkkkkkkk', '............'],
  flame: ['.....k......', '....kok.....', '....kook....', '...kooyk.k..', '..kooyyk.kk.', '..koyyyokok.', '.kooyyyyook.', '.koyywyyyok.', '.koyyyyyyok.', '.kooyyyyook.', '..kooooook..', '...kkkkkk...'],
  medal: ['.kk.....kk..', '.kbk...kbk..', '..kbk.kbk...', '...kbkbk....', '....kkkk....', '...kyyyyk...', '..kyywyyyk..', '..kyyyyyYk..', '..kyyyyyYk..', '..kyyyyYYk..', '...kYYYYk...', '....kkkk....'],
  back: ['............', '....kk......', '...kwk......', '..kwwkkkkkk.', '.kwwwwwwwwwk', 'kwwwwwwwwwwk', '.kwwwwwwwwwk', '..kwwkkkkkk.', '...kwk......', '....kk......', '............', '............'],
  pause: ['............', '.kkkk..kkkk.', '.kwwk..kwwk.', '.kwwk..kwwk.', '.kwwk..kwwk.', '.kwwk..kwwk.', '.kwwk..kwwk.', '.kwwk..kwwk.', '.kwwk..kwwk.', '.kwwk..kwwk.', '.kkkk..kkkk.', '............'],
  check: ['............', '..........kk', '.........kgk', '........kggk', 'kk.....kggk.', 'kgk...kggk..', 'kggk.kggk...', '.kggkggk....', '..kgggk.....', '...kgk......', '....k.......', '............'],
  swords: ['k.........kk', 'kl.......kll', '.kl.....kllk', '..kl...kllk.', '...kl.kllk..', '....kllk....', '...kkllk....', '..kNkk.klk..', '.kNNk...klk.', 'kNNk.....kk.', 'kNk.........', 'kk..........'],
  riegel: ['............', '..........kk', '........kkwk', '......kknnwk', '....kkNnnnk.', '..kkNnnnnk..', 'kkNnnnnnk...', 'knNnnnnk....', 'knnNnnk.....', 'kknnNk......', '..kkk.......', '............'],
  cola: ['...kkkkk....', '..kdldddk...', '..kkkkkkk...', '..krrrrrk...', '..krwrrRk...', '..krwrrRk...', '..kwwwwwk...', '..krrrrRk...', '..krrrrRk...', '..krrrrRk...', '..kdldddk...', '...kkkkk....'],
  chili: ['......kk....', '.....kgk....', '....kgk.....', '...kkrkk....', '..krwrrrk...', '..krrrrRk...', '...krrrRk...', '...krrrRk...', '....krrRk...', '.....krRk...', '......kRk...', '.......k....'],
  schoner: ['..kkkkkkkk..', '.kbbbbbbbbk.', 'kbbwbbbbbbBk', 'kbbbbbbbbbBk', 'kbbbkkkkbbBk', 'kbbbkyykbbBk', 'kbbbkyykbbBk', '.kbbbkkbbBk.', '.kbbbbbbbBk.', '..kbbbbbBk..', '...kbbbBk...', '....kkkk....'],
  pfeife: ['............', '............', '..kkkkkkk...', '.klllllllkk.', 'kllwlllllldk', 'klllllllllkk', 'kdlllllldk..', '.kddddddk...', '..kkkkkk.kk.', '........krk.', '.........k..', '............'],
  wirbel: ['...kkkkk....', '..kcccccck..', '.kckkkkkcck.', 'kck.kkkk.ck.', 'kck.kcck.ck.', 'kck.kc.k.ck.', 'kck..kck.ck.', 'kcck.kk.kck.', '.kcck...ck..', '..kcckkcck..', '...kccccck..', '....kkkkk...'],
  donner: ['.......kkk..', '......kyyk..', '..kkkkyyk...', '.kssskyk....', 'kssssskkkk..', 'kssssyyyyyk.', 'ksssskkyyk..', 'kSssssskk...', '.kSSSSSk....', '..kbbbbk....', '..kkkkkk....', '............'],
  rempler: ['.....kk.....', '....kwwk....', '...kwwwwk...', '...kwbbwk...', '...kwwwwk...', '..kwwwwwwk..', '..kkwwwwkk..', '.kr.kwwk.rk.', '.kyrkkkkryk.', '..kyyrryyk..', '...kyooyk...', '....kkkk....'],
  sound: ['............', '.....kk.....', '....kwk..k..', 'kkkkwwk...k.', 'kwwwwwk.k..k', 'kwwwwwk..k.k', 'kwwwwwk..k.k', 'kwwwwwk.k..k', 'kkkkwwk...k.', '....kwk..k..', '.....kk.....', '............'],
  music: ['......kkkkk.', '...kkkwwwwk.', '...kwwwkkwk.', '...kwkk..wk.', '...kwk...wk.', '...kwk...wk.', '...kwk.kkwk.', '...kwkkwwwk.', '.kkkwkkwwwk.', 'kwwwwk.kkk..', 'kwwwwk......', '.kkkk.......'],
  share: ['........kkk.', '.......kwwwk', '.......kwwwk', '......kkwwk.', '.kkk.kk.kk..', 'kwwwkk......', 'kwwwk.......', 'kwwwkk......', '.kkk.kk.kk..', '......kkwwk.', '.......kwwwk', '........kkk.'],
  target: ['...kkkkkk...', '..krrrrrrk..', '.krwwwwwwrk.', 'krwrrrrrrwrk', 'krwrkkkkrwrk', 'krwrkyykrwrk', 'krwrkyykrwrk', 'krwrkkkkrwrk', 'krwrrrrrrwrk', '.krwwwwwwrk.', '..krrrrrrk..', '...kkkkkk...'],
  backpack: ['...kkkkk....', '..kkNNNkk...', '.knnnnnnnk..', 'knnnkkkknnk.', 'knnkyyyyknk.', 'knnkyyyyknk.', 'knnkkkkkknk.', 'knnnnnnnnnk.', 'knnNNNNNnnk.', 'knnnnnnnnnk.', 'kNNNNNNNNNk.', '.kkkkkkkkk..'],
  clover: ['............', '..kkk.kkk...', '.kgggkgggk..', '.kgwggggGk..', '..kgggggk...', 'kkkggkggkkk.', 'kgggkgkgggk.', 'kgwggkgggGk.', '.kgggkgggk..', '..kkkGkkk...', '....kGk.....', '.....kk.....'],
  calendar: ['.k.k..k.k...', 'kkkkkkkkkkk.', 'krrrrrrrrrk.', 'kkkkkkkkkkk.', 'kwwwwwwwwwk.', 'kwkwkwkwkwk.', 'kwwwwwwwwwk.', 'kwkwkwkrkwk.', 'kwwwwwwwwwk.', 'kwkwkwkwkwk.', 'kwwwwwwwwwk.', 'kkkkkkkkkkk.'],
  run: ['......kkk...', '.....kssk...', '.....kssk...', '..kkkkkkk...', '.kbbbbbkbk..', 'kbk.kbbk.kk.', '.k..kbbk....', '...kkbbkk...', '..kbk..kbk..', '.kbk....kk..', 'kkk.........', '............'],
};
const _iconCache = {};
function iconUrl(name) {
  if (_iconCache[name]) return _iconCache[name];
  const g = ICONS[name] || ICONS.star; const h = g.length, w = Math.max(...g.map(r => r.length));
  const [c, x] = newCanvas(w, h);
  for (let j = 0; j < h; j++) for (let i = 0; i < g[j].length; i++) { const ch = g[j][i]; if (ch === '.' || ch === ' ') continue; x.fillStyle = ICON_PAL[ch] || '#f0f'; x.fillRect(i, j, 1, 1); }
  _iconCache[name] = c.toDataURL(); return _iconCache[name];
}
function iconCanvas(name) {
  const k = 'c_' + name; if (_iconCache[k]) return _iconCache[k];
  const img = new Image(); img.src = iconUrl(name); _iconCache[k] = img; return img;
}


/* ═══════════════════════════════════════════════════════════════
   03 ARENAS: 5 hand-painted (procedural) pixel arenas, crowd,
   lighting overlays, ambient particles.
   World: arena center (0,0). Texel = 2 world units.
   ═══════════════════════════════════════════════════════════════ */
const FCR = 122;                 // fight ring radius (world)
const BG_X0 = -260, BG_Y0 = -385, BG_TW = 260, BG_TH = 500; // texel canvas
const TCX = 130, TCY = 192;      // arena center in texels

function painter(seed) {
  const [c, g] = newCanvas(BG_TW, BG_TH);
  const rng = mkR(seed);
  const T = {
    c, g, rng,
    R(x, y, w, h, col) { g.fillStyle = col; g.fillRect(x | 0, y | 0, w | 0, h | 0); },
    P(x, y, col) { g.fillStyle = col; g.fillRect(x | 0, y | 0, 1, 1); },
    noise(x, y, w, h, base, amp, chance = 1) {
      const [r, gg, b] = hex2rgb(base);
      for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
        if (rng() > chance) continue; const d = (rng() - 0.5) * 2 * amp;
        g.fillStyle = `rgb(${r + d | 0},${gg + d | 0},${b + d | 0})`; g.fillRect(x + i, y + j, 1, 1);
      }
    },
    specks(x, y, w, h, cols, n) { for (let k = 0; k < n; k++) { g.fillStyle = cols[Math.floor(rng() * cols.length)]; g.fillRect(x + Math.floor(rng() * w), y + Math.floor(rng() * h), 1, 1); } },
    disc(cx, cy, r, col, ry) { ry = ry || r; g.fillStyle = col; for (let j = -Math.ceil(ry); j <= ry; j++) { const w = Math.floor(r * Math.sqrt(Math.max(0, 1 - (j * j) / (ry * ry)))); g.fillRect(Math.round(cx - w), Math.round(cy + j), w * 2 + 1, 1); } },
    ring(cx, cy, r, col, gap = 0, th = 1) { g.fillStyle = col; const n = Math.ceil(r * 7); for (let k = 0; k < n; k++) { if (gap && (k % gap) < gap / 2) continue; const a = k / n * Math.PI * 2; for (let t = 0; t < th; t++) g.fillRect(Math.round(cx + Math.cos(a) * (r - t)), Math.round(cy + Math.sin(a) * (r - t)), 1, 1); } },
    line(x0, y0, x1, y1, col, skip = 0) { g.fillStyle = col; const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)) | 0; for (let k = 0; k <= n; k++) { if (skip && rng() < skip) continue; g.fillRect(Math.round(lerp(x0, x1, k / n || 0)), Math.round(lerp(y0, y1, k / n || 0)), 1, 1); } },
    rectLine(x, y, w, h, col, skip) { T.line(x, y, x + w, y, col, skip); T.line(x, y + h, x + w, y + h, col, skip); T.line(x, y, x, y + h, col, skip); T.line(x + w, y, x + w, y + h, col, skip); },
    text(str, x, y, col, size = 8, align = 'center') { g.font = `${size}px PS2P, monospace`; g.textAlign = align; g.textBaseline = 'top'; g.fillStyle = col; g.fillText(str, x, y); },
    shadowBand(y, h, a) { const gr = g.createLinearGradient(0, y, 0, y + h); gr.addColorStop(0, `rgba(0,0,0,${a})`); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0, y, BG_TW, h); },
    trees: [],
    tree(cx, cy, r) {
      T.trees.push([cx, cy, r]); c._trees = T.trees;
      T.disc(cx + 4, cy + 5, r, 'rgba(0,0,0,0.25)');
      T.disc(cx, cy, r, '#2f5a26'); T.disc(cx - 2, cy - 2, r - 3, '#3c7030'); T.disc(cx - 4, cy - 4, r - 8, '#4f8a3a');
      for (let k = 0; k < r * 3; k++) { const a = rng() * 6.28, d = rng() * r; T.P(cx + Math.cos(a) * d, cy + Math.sin(a) * d, rng() < .5 ? '#6aa848' : '#28501f'); }
    },
    bag(x, y, col) { T.R(x - 1, y - 1, 9, 8, '#140f0d'); T.R(x, y, 7, 6, col); T.R(x, y, 7, 2, shade(col, .25)); T.R(x + 2, y + 3, 3, 2, shade(col, -.3)); T.R(x + 1, y - 2, 5, 1, '#140f0d'); },
    leaf(x, y) { const col = pick(['#d8822a', '#e8b03a', '#b8501e', '#a8a030']); T.P(x, y, col); T.P(x + 1, y, col); if (rng() < .5) T.P(x, y + 1, shade(col, -.2)); },
  };
  return T;
}

/* ───────────── 0: SCHULHOF ───────────── */
function paintSchulhof() {
  const T = painter(101), { R, P, rng } = T;
  T.noise(0, 0, BG_TW, BG_TH, '#4c4d54', 7);
  T.specks(0, 0, BG_TW, BG_TH, ['#5c5d66', '#3c3d44', '#62636c'], 2600);
  // patched asphalt
  for (let k = 0; k < 9; k++) { const cx = 20 + rng() * 220, cy = 90 + rng() * 380, r = 8 + rng() * 16; for (let n = 0; n < r * r * 2; n++) { const a = rng() * 6.28, d = Math.sqrt(rng()) * r; P(cx + Math.cos(a) * d * 1.4, cy + Math.sin(a) * d, rng() < .5 ? '#47484e' : '#505158'); } }
  // painted court (faded)
  const yel = '#b8a54e';
  T.rectLine(TCX - 64, TCY - 46, 128, 92, yel, 0.18); T.rectLine(TCX - 63, TCY - 45, 126, 90, yel, 0.3);
  T.ring(TCX, TCY, 16, yel, 0, 2); T.line(TCX - 64, TCY, TCX + 64, TCY, yel, 0.2);
  T.ring(TCX, TCY, 56, '#9a9a8a', 6, 1);
  // hopscotch
  const hx = 24, hy = 360;
  [[0, 0], [0, -12], [-6, -24], [6, -24], [0, -36], [-6, -48], [6, -48], [0, -60]].forEach(([dx, dy], i) => { T.rectLine(hx + dx, hy + dy, 11, 11, '#e8e4dc', 0.12); T.text(String(i + 1), hx + dx + 6, hy + dy + 2, 'rgba(232,228,220,0.8)', 8); });
  // chalk art: sun + smiley + tic-tac-toe
  T.ring(214, 380, 9, '#f0d040', 0, 1); for (let k = 0; k < 8; k++) { const a = k / 8 * 6.28; T.line(214 + Math.cos(a) * 11, 380 + Math.sin(a) * 11, 214 + Math.cos(a) * 15, 380 + Math.sin(a) * 15, '#f0d040'); }
  T.ring(40, 150, 7, '#ff8ac8', 0, 1); P(38, 148, '#ff8ac8'); P(42, 148, '#ff8ac8'); T.line(37, 152, 43, 152, '#ff8ac8');
  T.line(210, 140, 210, 160, '#e8e4dc', .1); T.line(217, 140, 217, 160, '#e8e4dc', .1); T.line(203, 147, 224, 147, '#e8e4dc', .1); T.line(203, 154, 224, 154, '#e8e4dc', .1);
  T.text('KAMPF!', 64, 300, 'rgba(255,255,255,0.35)', 8, 'left');
  // drain
  R(196, 300, 14, 8, '#2a2a30'); for (let k = 0; k < 4; k++) R(198 + k * 3, 302, 1, 4, '#141418');
  // leaves (autumn)
  for (let k = 0; k < 130; k++) T.leaf(rng() * BG_TW, 70 + rng() * 420);
  // ── school building ──
  const wb = 62;
  R(0, 0, BG_TW, wb, '#8c4a38');
  for (let y = 4; y < wb - 4; y += 4) { const off = (y / 4) % 2 ? 0 : 4; for (let x = -off; x < BG_TW; x += 8) { R(x, y, 7, 3, mixHex('#9a5242', '#7c3e30', rng())); } R(0, y + 3, BG_TW, 1, '#6a3428'); }
  R(0, 0, BG_TW, 4, '#3a2a28'); R(0, 4, BG_TW, 1, '#5a3a30');
  for (let x = 6; x < BG_TW; x += 32) {
    if (Math.abs(x + 10 - TCX) < 26) continue;
    R(x - 1, 13, 22, 24, '#e2dccc'); R(x, 14, 20, 22, '#22404e'); R(x + 9, 14, 2, 22, '#e2dccc'); R(x, 24, 20, 1, '#e2dccc');
    R(x + 1, 15, 3, 3, '#5a8aa0'); R(x + 11, 15, 2, 2, '#4a7a90'); R(x - 1, 37, 22, 2, '#b8b0a0');
    if (rng() < .5) { R(x + 2, 31, 6, 4, pick(['#d8c060', '#e07050', '#70b0e0'])); }
  }
  // door + sign
  R(TCX - 16, 18, 32, wb - 18, '#3a3a40'); R(TCX - 14, 22, 13, wb - 22, '#5a6a70'); R(TCX + 1, 22, 13, wb - 22, '#5a6a70');
  R(TCX - 12, 24, 9, 16, '#2a4250'); R(TCX + 3, 24, 9, 16, '#2a4250'); R(TCX - 2, 40, 1, 4, '#d8c050'); R(TCX + 1, 40, 1, 4, '#d8c050');
  R(TCX - 22, 7, 44, 9, '#e8e2d2'); R(TCX - 22, 15, 44, 1, '#a8a090'); T.text('SCHULE', TCX, 8, '#2a3a6a', 8);
  // wall base + sidewalk + shadow
  R(0, wb, BG_TW, 5, '#8a8a84'); R(0, wb, BG_TW, 1, '#a4a49c'); for (let x = 0; x < BG_TW; x += 12) R(x, wb, 1, 5, '#6a6a64');
  T.shadowBand(wb + 5, 12, 0.35);
  // props
  T.tree(10, 110, 20); T.tree(252, 128, 22); T.tree(4, 470, 18);
  // bench
  R(18, 420, 30, 12, '#140f0d'); for (let k = 0; k < 3; k++) R(19, 421 + k * 4, 28, 3, k % 2 ? '#a0663a' : '#b8784a');
  // bike rack + bikes
  for (let k = 0; k < 3; k++) { const bx = 214 + k * 10, by = 420; R(bx, by, 2, 18, '#9aa0a8'); T.ring(bx + 1, by + 3, 3, '#202024'); T.ring(bx + 1, by + 15, 3, '#202024'); R(bx, by + 4, 2, 10, pick(['#c03030', '#3060c0', '#30a050'])); }
  // trash bin
  T.disc(244, 292, 7, '#140f0d'); T.disc(244, 292, 6, '#3a6a3a'); T.disc(244, 292, 4, '#2a4a2a');
  // bags scattered
  T.bag(56, 128, '#c03a3a'); T.bag(196, 116, '#3a6ac0'); T.bag(208, 330, '#e0a030'); T.bag(40, 318, '#7a3ac0');
  // football
  T.disc(178, 318, 4, '#140f0d'); T.disc(178, 318, 3, '#e8e8e8'); P(178, 318, '#222'); P(176, 317, '#222'); P(180, 319, '#222');
  return T.c;
}

/* ───────────── 1: BOLZPLATZ (sunset) ───────────── */
function paintBolzplatz() {
  const T = painter(202), { R, P, rng } = T;
  for (let x = 0; x < BG_TW; x += 16) T.noise(x, 0, 16, BG_TH, (x / 16) % 2 ? '#4f8c3c' : '#5a9a44', 6);
  T.specks(0, 60, BG_TW, BG_TH, ['#3e7430', '#6aa850', '#477f36'], 4200);
  for (let k = 0; k < 70; k++) P(rng() * BG_TW, 70 + rng() * 420, pick(['#f0f0e0', '#f0e060', '#e090c0']));
  // trampled dirt in ring
  for (let k = 0; k < 2600; k++) { const a = rng() * 6.28, d = Math.sqrt(rng()) * 52; const x = TCX + Math.cos(a) * d, y = TCY + Math.sin(a) * d * 0.95; if (rng() < 1 - d / 64) P(x, y, mixHex('#8a6a42', '#a08050', rng())); }
  // chalk lines
  const wl = 'rgba(240,240,232,0.85)';
  T.ring(TCX, TCY, 30, wl, 0, 1); T.line(0, TCY, BG_TW, TCY, wl, .05); P(TCX, TCY, '#fff'); P(TCX + 1, TCY, '#fff');
  T.rectLine(TCX - 50, 66, 100, 40, wl, .05); T.rectLine(TCX - 24, 66, 48, 16, wl, .05);
  // sky + horizon
  const sky = T.g.createLinearGradient(0, 0, 0, 34); sky.addColorStop(0, '#4a2a6a'); sky.addColorStop(0.45, '#d0603a'); sky.addColorStop(1, '#f0b050');
  T.g.fillStyle = sky; T.g.fillRect(0, 0, BG_TW, 34);
  T.disc(196, 26, 9, '#ffe080'); T.disc(196, 26, 6, '#fff0b0');
  // houses + trees silhouette
  for (let x = -4; x < BG_TW; x += 18 + rng() * 14) { const h = 8 + rng() * 14, w = 14 + rng() * 10; R(x, 34 - h, w, h + 4, '#3a2440'); R(x + 2, 34 - h - 4, w - 4, 4, '#3a2440'); for (let k = 0; k < 3; k++) if (rng() < .6) R(x + 3 + k * 4, 34 - h + 4, 2, 2, '#ffd070'); }
  for (let x = 0; x < BG_TW; x += 5) { const h = 6 + rng() * 8; R(x, 40 - h, 6, h + 2, '#24301e'); }
  R(0, 38, BG_TW, 20, '#2f5a26');
  // fence
  for (let x = 0; x < BG_TW; x += 2) { P(x, 40 + (x % 8) / 2, 'rgba(200,200,210,0.5)'); }
  for (let y = 40; y < 60; y += 4) for (let x = 0; x < BG_TW; x += 4) { P(x + (y / 4 % 2) * 2, y, 'rgba(210,210,220,0.55)'); P(x + 1 + (y / 4 % 2) * 2, y + 1, 'rgba(210,210,220,0.4)'); }
  for (let x = 0; x < BG_TW; x += 30) { R(x, 36, 2, 26, '#9aa0a8'); R(x, 36, 1, 26, '#c8ccd2'); }
  R(0, 36, BG_TW, 1, '#b8bcc4'); T.shadowBand(60, 10, 0.3);
  // goal
  R(TCX - 32, 64, 64, 2, '#f4f4f4'); R(TCX - 32, 64, 2, 14, '#f4f4f4'); R(TCX + 30, 64, 2, 14, '#f4f4f4');
  for (let y = 66; y < 78; y += 3) T.line(TCX - 30, y, TCX + 30, y, 'rgba(255,255,255,0.35)');
  for (let x = TCX - 30; x < TCX + 30; x += 3) T.line(x, 66, x, 77, 'rgba(255,255,255,0.35)');
  // props: cones, bottles, ball, bags
  [[30, 150], [228, 160], [36, 300], [224, 312]].forEach(([x, y]) => { T.disc(x + 1, y + 2, 4, 'rgba(0,0,0,.25)'); T.disc(x, y, 4, '#e86a1a'); T.disc(x, y, 2, '#f8f0e0'); P(x, y, '#e86a1a'); });
  T.disc(150, 120, 4, '#140f0d'); T.disc(150, 120, 3, '#f0f0f0'); P(150, 120, '#222'); P(148, 119, '#222');
  R(20, 440, 34, 8, '#140f0d'); R(21, 441, 32, 6, '#7a5a3a'); T.bag(208, 430, '#2a6ab0'); T.bag(222, 448, '#d0402a');
  for (let k = 0; k < 4; k++) { R(60 + k * 5, 452, 3, 7, '#140f0d'); R(61 + k * 5, 453, 1, 5, pick(['#4ab0f0', '#f0f0f0'])); }
  T.tree(6, 120, 18); T.tree(256, 250, 20); T.tree(250, 470, 16);
  return T.c;
}

/* ───────────── 2: TURNHALLE ───────────── */
function paintTurnhalle() {
  const T = painter(303), { R, P, rng } = T;
  // planks
  for (let y = 60; y < BG_TH; y += 3) {
    let x = -Math.floor(rng() * 40);
    while (x < BG_TW) { const len = 30 + rng() * 40; const col = pick(['#c8925a', '#bd8650', '#d29c64', '#c48c56']); R(x, y, len, 3, col); R(x, y + 2, len, 1, shade(col, -.12)); R(x + len - 1, y, 1, 3, '#8a5a32'); for (let k = 0; k < 3; k++) R(x + rng() * len, y + 1, 3 + rng() * 6, 1, shade(col, -.06)); x += len; }
  }
  // gloss band
  for (let k = 0; k < 900; k++) { const t = rng(); const x = t * BG_TW + (rng() - .5) * 40; const y = 60 + t * 300 + (rng() - .5) * 40; P(x, y, 'rgba(255,240,210,0.18)'); }
  // lines
  T.ring(TCX, TCY, 34, '#c8302a', 0, 2); T.ring(TCX, TCY, 8, '#c8302a', 0, 1);
  T.line(0, TCY, BG_TW, TCY, '#2a5ac0'); T.line(0, TCY + 1, BG_TW, TCY + 1, '#2a5ac0');
  T.rectLine(8, 74, BG_TW - 16, 420, '#2a5ac0'); T.ring(TCX, 74, 46, '#e0b030', 0, 1);
  T.line(TCX - 22, 74, TCX - 22, 120, '#2a8a40'); T.line(TCX + 22, 74, TCX + 22, 120, '#2a8a40'); T.line(TCX - 22, 120, TCX + 22, 120, '#2a8a40');
  // wall
  R(0, 0, BG_TW, 60, '#8fa8c4'); R(0, 0, BG_TW, 24, '#d8d4c8'); R(0, 24, BG_TW, 2, '#6a7a90');
  for (let x = 8; x < BG_TW; x += 40) { R(x, 4, 30, 14, '#9ad0f0'); R(x, 4, 30, 1, '#ffffff'); R(x + 14, 4, 2, 14, '#d8d4c8'); R(x + 2, 6, 5, 3, '#e8f8ff'); }
  // wall bars (Sprossenwand)
  [[12, 70], [180, 70]].forEach(([x0, w]) => { for (let x = x0; x < x0 + w; x += 10) { R(x, 26, 2, 34, '#9a6a3a'); R(x, 26, 1, 34, '#c89a5a'); } for (let y = 28; y < 58; y += 4) R(x0, y, w - 8, 1, '#d8a868'); });
  // hoop
  R(TCX - 16, 26, 32, 20, '#f4f4f4'); R(TCX - 16, 26, 32, 1, '#d0d0d0'); T.rectLine(TCX - 7, 34, 14, 10, '#e03a2a'); T.ring(TCX, 50, 5, '#ff7a20', 0, 1);
  for (let k = -4; k <= 4; k += 2) T.line(TCX + k, 52, TCX + k * 0.6, 58, 'rgba(255,255,255,0.7)');
  R(0, 58, BG_TW, 2, '#5a6a80'); T.shadowBand(60, 8, 0.25);
  T.text('TURNHALLE', 60, 14, '#2a3a6a', 8);
  // mats
  R(10, 412, 46, 30, '#140f0d'); R(11, 413, 44, 28, '#2a5ac0'); R(11, 413, 44, 3, '#4a7ae0'); R(11, 426, 44, 1, '#1a3a80');
  R(14, 404, 40, 10, '#140f0d'); R(15, 405, 38, 8, '#3a6ad0');
  // vaulting box
  R(204, 404, 40, 36, '#140f0d'); for (let k = 0; k < 4; k++) R(205, 410 + k * 7, 38, 7, k % 2 ? '#b8844a' : '#a8743e'); R(205, 405, 38, 6, '#e8e0d0'); R(205, 410, 38, 1, '#8a5a30');
  // medicine balls
  [[230, 300], [238, 310], [22, 170]].forEach(([x, y]) => { T.disc(x, y, 5, '#140f0d'); T.disc(x, y, 4, '#6a3a20'); P(x - 1, y - 2, '#9a6a40'); });
  // bench along side
  R(2, 200, 8, 80, '#140f0d'); R(3, 201, 6, 78, '#c8925a'); R(3, 201, 2, 78, '#e0b07a');
  R(250, 160, 8, 90, '#140f0d'); R(251, 161, 6, 88, '#c8925a');
  // cones/hula hoops
  T.ring(50, 470, 9, '#e04070', 0, 2); T.ring(66, 476, 9, '#40a0e0', 0, 2);
  return T.c;
}

/* ───────────── 3: DACH (dusk rooftop) ───────────── */
function paintDach() {
  const T = painter(404), { R, P, rng } = T;
  T.noise(0, 60, BG_TW, BG_TH, '#5c5c66', 6);
  for (let y = 64; y < BG_TH; y += 16) R(0, y, BG_TW, 1, '#46464e');
  for (let x = 0; x < BG_TW; x += 16) R(x, 64, 1, BG_TH, '#46464e');
  for (let k = 0; k < 18; k++) { const x = rng() * 240, y = 80 + rng() * 400; T.disc(x, y, 4 + rng() * 10, 'rgba(30,30,40,0.18)', 3 + rng() * 6); }
  // gravel border
  T.noise(0, 64, 14, BG_TH, '#6a645e', 18, 0.9); T.noise(BG_TW - 14, 64, 14, BG_TH, '#6a645e', 18, 0.9);
  // puddles with neon reflections
  [[48, 300, 14, 6], [200, 150, 12, 5], [180, 420, 16, 6]].forEach(([x, y, rx, ry]) => { T.disc(x, y, rx, '#2a2a40', ry); T.disc(x - 2, y - 1, rx - 4, '#3a3a5a', ry - 2); P(x - 4, y - 1, '#ff5ac8'); P(x - 3, y - 1, '#ff5ac8'); P(x + 3, y + 1, '#5ae0ff'); });
  // sky
  const sky = T.g.createLinearGradient(0, 0, 0, 46); sky.addColorStop(0, '#1a1438'); sky.addColorStop(0.55, '#5a2a6a'); sky.addColorStop(1, '#e0705a');
  T.g.fillStyle = sky; T.g.fillRect(0, 0, BG_TW, 46);
  for (let k = 0; k < 40; k++) P(rng() * BG_TW, rng() * 18, rng() < .3 ? '#ffffff' : '#a8a0d0');
  // skyline
  for (let x = -6; x < BG_TW; x += 10 + rng() * 10) { const h = 12 + rng() * 26, w = 10 + rng() * 12; R(x, 50 - h, w, h, '#181428'); for (let yy = 50 - h + 3; yy < 48; yy += 4) for (let xx = x + 2; xx < x + w - 2; xx += 3) if (rng() < .35) P(xx, yy, pick(['#ffd070', '#ffb050', '#a0e0ff'])); }
  R(176, 6, 3, 30, '#181428'); T.disc(177, 12, 3, '#181428'); P(177, 6, '#ff3040');
  // parapet + railing
  R(0, 50, BG_TW, 12, '#4a4a54'); R(0, 50, BG_TW, 2, '#6a6a76'); R(0, 61, BG_TW, 1, '#2a2a32');
  for (let x = 0; x < BG_TW; x += 12) R(x, 44, 1, 7, '#8a8a96'); R(0, 44, BG_TW, 1, '#9a9aa6');
  T.shadowBand(62, 10, 0.4);
  // neon billboard
  R(18, 14, 70, 30, '#140f0d'); R(20, 16, 66, 26, '#22142e'); T.text('BRAWL', 53, 23, '#ff5ac8', 8); T.rectLine(21, 17, 63, 23, '#ff5ac8');
  R(30, 42, 2, 8, '#3a3a44'); R(74, 42, 2, 8, '#3a3a44');
  // AC units
  [[196, 92], [222, 92], [20, 220]].forEach(([x, y]) => { R(x - 1, y - 1, 24, 18, '#140f0d'); R(x, y, 22, 16, '#a8acb4'); R(x, y, 22, 2, '#c8ccd4'); T.disc(x + 11, y + 8, 6, '#3a3a44'); T.line(x + 6, y + 8, x + 16, y + 8, '#8a8a96'); T.line(x + 11, y + 3, x + 11, y + 13, '#8a8a96'); T.disc(x + 13, y + 18, 9, 'rgba(0,0,0,0.2)', 2); });
  // water tank
  T.disc(244, 470, 16, '#140f0d'); T.disc(244, 470, 15, '#6a4a3a'); T.ring(244, 470, 11, '#4a3228', 0, 1); T.ring(244, 470, 6, '#4a3228', 0, 1);
  // vents / pipes
  [[40, 420], [60, 432], [222, 300]].forEach(([x, y]) => { T.disc(x, y, 4, '#140f0d'); T.disc(x, y, 3, '#8a8a96'); P(x, y, '#2a2a32'); });
  T.line(14, 380, 80, 392, '#202028'); T.line(14, 381, 80, 393, '#202028');
  return T.c;
}

/* ───────────── 4: STADION (night) ───────────── */
function paintStadion() {
  const T = painter(505), { R, P, rng } = T;
  T.noise(0, 0, BG_TW, BG_TH, '#1a1a24', 4);
  for (let y = 70; y < BG_TH; y += 20) for (let x = 0; x < BG_TW; x += 20) { R(x, y, 20, 1, '#22222e'); R(x, y, 1, 20, '#22222e'); P(x + 3, y + 3, '#2a2a38'); P(x + 16, y + 16, '#2a2a38'); }
  // octagon mat
  const oct = (r, col) => { T.g.fillStyle = col; T.g.beginPath(); for (let k = 0; k < 8; k++) { const a = Math.PI / 8 + k * Math.PI / 4; T.g.lineTo(TCX + Math.cos(a) * r, TCY + Math.sin(a) * r); } T.g.closePath(); T.g.fill(); };
  oct(86, '#140f0d'); oct(84, '#b02a2a'); oct(79, '#d8a830'); oct(77, '#2a2a3c'); oct(70, '#30304a');
  T.noise(TCX - 60, TCY - 60, 120, 120, '#30304a', 3, 0.25);
  // center emblem: star
  T.g.fillStyle = 'rgba(255,207,58,0.55)'; T.g.beginPath(); for (let k = 0; k < 10; k++) { const r = k % 2 ? 9 : 22, a = -Math.PI / 2 + k * Math.PI / 5; T.g.lineTo(TCX + Math.cos(a) * r, TCY + Math.sin(a) * r); } T.g.closePath(); T.g.fill();
  T.text('WELTLIGA', TCX, TCY + 52, 'rgba(255,207,58,0.75)', 8); T.text('FINALE', TCX, TCY - 60, 'rgba(255,255,255,0.4)', 8);
  // LED strips
  for (let k = 0; k < 16; k++) { const a = k / 16 * 6.28; T.line(TCX + Math.cos(a) * 92, TCY + Math.sin(a) * 92, TCX + Math.cos(a) * 125, TCY + Math.sin(a) * 125, k % 2 ? 'rgba(90,224,255,0.45)' : 'rgba(255,90,200,0.4)'); }
  // stands
  R(0, 0, BG_TW, 70, '#101018');
  for (let y = 4; y < 64; y += 5) { R(0, y + 3, BG_TW, 1, '#22222e'); for (let x = 1; x < BG_TW; x += 3) { if (rng() < .82) { const c = pick(['#e0505a', '#4a8ae0', '#f0c040', '#e8e8e8', '#5ac070', '#c070e0', '#f08a40']); P(x, y + 1, c); P(x, y + 2, shade(c, -.4)); P(x, y, '#d8a070'); } } }
  R(0, 64, BG_TW, 6, '#2a2a38'); R(0, 64, BG_TW, 1, '#5ae0ff');
  // LED screen
  R(TCX - 44, 6, 88, 30, '#140f0d'); R(TCX - 42, 8, 84, 26, '#0a1a3a'); for (let y = 8; y < 34; y += 2) R(TCX - 42, y, 84, 1, 'rgba(255,255,255,0.04)');
  T.text('WELTLIGA', TCX, 12, '#ffcf3a', 8); T.text('LIVE', TCX, 23, '#ff4a3d', 8);
  // light rigs
  [[16, 16], [244, 16]].forEach(([x, y]) => { T.disc(x, y, 9, '#140f0d'); T.disc(x, y, 7, '#3a3a48'); T.disc(x, y, 4, '#fffbe0'); });
  T.shadowBand(70, 10, 0.4);
  // flags
  [[30, 78, '#e0505a'], [228, 78, '#4a8ae0']].forEach(([x, y, c]) => { R(x, y, 1, 22, '#c8c8d0'); R(x + 1, y, 12, 8, c); R(x + 1, y + 3, 12, 2, '#f0f0f0'); });
  return T.c;
}

const ARENAS = [
  { name: 'SCHULHOF', paint: paintSchulhof, mul: '#fff6e8', vig: 0.30, amb: 'leaves', light: null, crowdRingColor: '#4c4d54' },
  { name: 'BOLZPLATZ', paint: paintBolzplatz, mul: '#ffdcb8', vig: 0.36, amb: 'pollen', light: '#ffb060', crowdRingColor: '#4f8c3c' },
  { name: 'TURNHALLE', paint: paintTurnhalle, mul: '#f4f6ff', vig: 0.32, amb: 'dust', light: '#ffffff', shafts: true },
  { name: 'DACH', paint: paintDach, mul: '#c0aee0', vig: 0.48, amb: 'wind', light: '#ff5ac8' },
  { name: 'STADION', paint: paintStadion, mul: '#6e74a0', vig: 0.55, amb: 'flash', light: '#fff4d0', spot: true },
];
const _arenaBG = {};
function arenaBG(i) { if (!_arenaBG[i]) _arenaBG[i] = hdArena(ARENAS[i].paint(), i); return _arenaBG[i]; }
function drawArenaBG(i) { ctx.drawImage(arenaBG(i), BG_X0, BG_Y0, BG_TW * 2, BG_TH * 2); }

/* ── screen-space lighting overlays (rebuilt on resize/arena change) ── */
const _ov = { key: '', mul: null, add: null };
function buildOverlay(i) {
  const key = i + '_' + W + 'x' + H; if (_ov.key === key) return _ov; _ov.key = key;
  const A = ARENAS[i];
  const [mc, mg] = newCanvas(W, H);
  mg.fillStyle = A.mul; mg.fillRect(0, 0, W, H);
  if (A.spot) {
    const sg = mg.createRadialGradient(W / 2, H * 0.42, 40, W / 2, H * 0.42, W * 0.75);
    sg.addColorStop(0, '#ffffff'); sg.addColorStop(0.55, A.mul); sg.addColorStop(1, '#2a2a40');
    mg.fillStyle = sg; mg.fillRect(0, 0, W, H);
  }
  mg.globalCompositeOperation = 'source-over';
  const [ac, ag] = newCanvas(W, H);
  const vg = ag.createRadialGradient(W / 2, H * 0.42, H * 0.22, W / 2, H * 0.45, H * 0.72);
  vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, `rgba(0,0,0,${A.vig})`);
  ag.fillStyle = vg; // vignette drawn normally on top (not additive)
  ag.fillRect(0, 0, W, H);
  if (A.shafts) { ag.globalCompositeOperation = 'lighter'; for (let k = 0; k < 4; k++) { ag.save(); ag.translate(W * (0.1 + k * 0.28), -40); ag.rotate(0.38); const gr = ag.createLinearGradient(0, 0, 0, H * 0.8); gr.addColorStop(0, 'rgba(255,250,230,0.10)'); gr.addColorStop(1, 'rgba(255,250,230,0)'); ag.fillStyle = gr; ag.fillRect(0, 0, 50, H * 0.9); ag.restore(); } }
  if (A.light && !A.spot && !A.shafts) { ag.globalCompositeOperation = 'lighter'; const lg = ag.createRadialGradient(W * 0.2, H * 0.08, 0, W * 0.2, H * 0.08, W * 0.7); lg.addColorStop(0, rgba(A.light, 0.16)); lg.addColorStop(1, rgba(A.light, 0)); ag.fillStyle = lg; ag.fillRect(0, 0, W, H); }
  _ov.mul = mc; _ov.add = ac; return _ov;
}
function drawOverlay(i) {
  const o = buildOverlay(i);
  ctx.globalCompositeOperation = 'multiply'; ctx.drawImage(o.mul, 0, 0);
  ctx.globalCompositeOperation = 'source-over'; ctx.drawImage(o.add, 0, 0);
}

/* ═══════════════════ CROWD ═══════════════════ */
const CROWD_SKINS = ['#f5c58a', '#f0b98a', '#d4915a', '#c07038', '#8a4820', '#f0dab0', '#b87850'];
const CROWD_HAIR = ['#1a0f00', '#2a1800', '#0e0e0e', '#3a2808', '#5a3a10', '#c8a050', '#8a3a18', '#d0c080'];
const CROWD_TOPS = ['#a83030', '#2e5ea8', '#2e8a40', '#5a5a64', '#c08a20', '#6a3aa0', '#c06a2a', '#208a8a', '#c04a80', '#e0e0e0', '#303038'];
const CROWD_PANTS = ['#1e2440', '#1a3020', '#2a2a2a', '#3a2a1a', '#20203a', '#4a4a58'];
const HAIRSTYLES = ['kurz', 'stachel', 'locken', 'lang', 'zopf', 'glatze', 'irokese'];
const TOPSTYLES = ['jacke', 'hoodie', 'shirt', 'trikot'];
function randomLook(r) {
  r = r || Math.random;
  const pk = a => a[Math.floor(r() * a.length)];
  const hs = r() < 0.06 ? 'irokese' : pk(['kurz', 'kurz', 'stachel', 'locken', 'lang', 'zopf', 'glatze']);
  return { skin: pk(CROWD_SKINS), hair: pk(CROWD_HAIR), hairStyle: hs, top: pk(CROWD_TOPS), topStyle: pk(TOPSTYLES), pants: pk(CROWD_PANTS), shoes: pk(['#5a3418', '#e8e8e8', '#202020', '#a83030']), acc: r() < 0.82 ? 'none' : pk(['cap', 'brille', 'stirnband', 'kopfhoerer', 'bandana']), accCol: pk(['#d8382c', '#2e5ea8', '#e0b030', '#2e8a40']) };
}
const CROWD = [];
(function buildCrowd() {
  const r = mkR(777);
  const add = (n, rad, jit, off) => {
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + off + (r() - .5) * 0.08, rr = rad + r() * jit;
      const x = Math.cos(a) * rr, y = Math.sin(a) * rr * 1.02;
      const inward = Math.atan2(-y, -x);
      CROWD.push({ x, y, look: randomLook(r), dir: dirFromAngle(inward), bob: r() * 6.28, spd: 0.6 + r() * 0.9, react: 0, cheerPh: 0, sc: 1.75 + r() * 0.12 });
    }
  };
  add(26, 156, 10, 0.06); add(32, 194, 14, 0.18);
})();
function crowdReact(power, nearX, nearY) {
  CROWD.forEach(m => { const d = nearX === undefined ? 0 : dist(m.x, m.y, nearX, nearY); if (Math.random() < power * (1 - d / 520)) m.react = Math.max(m.react, 18 + Math.random() * 30 | 0); });
}

/* ═══════════════════ AMBIENT PARTICLES ═══════════════════ */
const AMB = [];
function ambientTick(arena, camX, camY) {
  const A = ARENAS[arena].amb; const viewW = W / 1.4, viewH = H / 1.4;
  const max = A === 'flash' ? 6 : 26;
  if (AMB.length < max && Math.random() < 0.25) {
    const x = camX + rnd(-viewW / 2, viewW / 2), y = camY + rnd(-viewH / 2, viewH / 2);
    if (A === 'leaves') AMB.push({ x: camX - viewW / 2 - 10, y: camY + rnd(-viewH / 2, viewH / 3), vx: rnd(0.4, 1.0), vy: rnd(0.15, 0.4), life: 600, max: 600, c: pick(['#d8822a', '#e8b03a', '#b8501e']), w: rnd(0, 6) });
    else if (A === 'pollen') AMB.push({ x, y, vx: rnd(-.15, .15), vy: rnd(-.2, -.05), life: 300, max: 300, c: '#fff4a0', glow: true });
    else if (A === 'dust') AMB.push({ x, y, vx: rnd(.05, .2), vy: rnd(.05, .15), life: 400, max: 400, c: '#fffaf0' });
    else if (A === 'wind') AMB.push({ x: camX - viewW / 2, y, vx: rnd(3, 5), vy: rnd(-.2, .2), life: 120, max: 120, c: 'rgba(255,255,255,0.25)', streak: true });
    else if (A === 'flash' && Math.random() < 0.2) AMB.push({ x: rnd(-240, 240), y: rnd(-430, -320), vx: 0, vy: 0, life: 8, max: 8, c: '#ffffff', flash: true });
  }
  for (let i = AMB.length - 1; i >= 0; i--) {
    const p = AMB[i]; p.life--; p.x += p.vx + (p.w !== undefined ? Math.sin((p.max - p.life) * 0.05 + p.w) * 0.4 : 0); p.y += p.vy;
    if (p.life <= 0) AMB.splice(i, 1);
  }
}
function ambientDraw() {
  for (const p of AMB) {
    const a = Math.min(1, p.life / 40, (p.max - p.life) / 20);
    ctx.globalAlpha = a;
    if (p.streak) { ctx.fillStyle = p.c; ctx.fillRect(p.x | 0, p.y | 0, 18, 1); }
    else if (p.flash) { ctx.fillStyle = '#fff'; ctx.fillRect(p.x - 2, p.y - 2, 4, 4); ctx.globalAlpha = a * 0.3; ctx.fillRect(p.x - 6, p.y - 6, 12, 12); }
    else if (p.glow) { ctx.fillStyle = p.c; ctx.fillRect(p.x | 0, p.y | 0, 2, 2); ctx.globalAlpha = a * 0.25; ctx.fillRect((p.x | 0) - 2, (p.y | 0) - 2, 6, 6); }
    else { ctx.fillStyle = p.c; ctx.fillRect(p.x | 0, p.y | 0, 2, 2); }
  }
  ctx.globalAlpha = 1;
}


/* ═══════════════════════════════════════════════════════════════
   08 MAIN: game state, menu scene, input routing, fixed-step loop
   ═══════════════════════════════════════════════════════════════ */
let t = 0;
const Game = {
  mode: 'menu', menuView: 'title', cheer: 0,
  startFight(cfg) {
    UI.closeAll(); UI.clear(); this.mode = 'vs';
    resetJoy(); for (const k in PTR_BTN) PTR_BTN[k] = 0;
    UI.vs(cfg, () => { Fight.start(cfg); this.mode = 'fight'; });
  },
  toMenu(tab) { UI.hub(tab); },
};

/* post-fight: keep the scene alive behind result dialogs */
Object.assign(Fight, {
  postTick() {
    if (!this.p) return;
    [this.p, this.e].forEach(f => { if (f.st === 'win') f.winT++; for (let i = f.ghosts.length - 1; i >= 0; i--) if (--f.ghosts[i].life <= 0) f.ghosts.splice(i, 1); });
    this.fx.forEach(f => { if (f.k === 'sp') { f.x += f.vx; f.y += f.vy; if (!f.nograv) f.vy += 0.15; } f.life--; }); this.fx = this.fx.filter(f => f.life > 0);
    this.texts.forEach(x => { x.y += x.vy; x.life--; }); this.texts = this.texts.filter(x => x.life > 0);
    this.letter = lerp(this.letter, 0, 0.1); this.shake = 0; this.flash = 0;
    const w = this.p.st === 'win' ? this.p : this.e.st === 'win' ? this.e : this.p;
    this.cam.x = lerp(this.cam.x, w.x, 0.04); this.cam.y = lerp(this.cam.y, w.y - 30, 0.04); this.cam.z = lerp(this.cam.z, 2.1, 0.03);
    if (t % 40 === 0) crowdReact(0.4);
    ambientTick(this.arena, this.cam.x, this.cam.y);
  },
});
const _origDrawControls = Fight.drawControls;
Fight.drawControls = function () { if (Game.mode === 'fight') _origDrawControls.call(this); };
const _origDrawHUD = Fight.drawHUD;
Fight.drawHUD = function () { if (Game.mode === 'fight') _origDrawHUD.call(this); };

/* ═══ MENU SCENE ═══ */
const MenuScene = {
  cam: { x: 0, y: 0, z: 2 }, demo: { t: 0, who: 0 },
  render() {
    const view = Game.menuView;
    const arena = view === 'title' ? (Math.floor(t / 900) % 5) : LEAGUES[save.tier].arena;
    const look = UI.preview || save.look;
    let tx = 0, ty = -6, tz = 2.1, sy = H * 0.355;
    const chars = [];
    if (Game.mode === 'mini') { tz = 1.7; sy = H * 0.45; }
    else if (view === 'title') {
      tx = Math.sin(t * 0.004) * 40; ty = -20 + Math.cos(t * 0.003) * 20; tz = 1.55; sy = H * 0.5;
      const D = this.demo, ph = D.t % 60;
      const aPose = D.who === 0 ? (ph < 12 ? (ph < 6 ? 'punchW' : 'punchA') : 'idle') : (ph > 20 && ph < 30 ? 'hurt' : 'idle');
      const bPose = D.who === 1 ? (ph < 14 ? (ph < 7 ? 'kickW' : 'kickA') : 'idle') : (ph > 20 && ph < 30 ? 'hurt' : 'idle');
      chars.push({ x: -34, y: 0, look: save.look, dir: 'E', pose: aPose === 'hurt' && D.who === 1 ? 'hurt' : aPose, flip: false, sc: 2.3 });
      chars.push({ x: 34, y: 0, look: OPP_DEF[Math.floor(t / 900) % 5][5][2], dir: 'E', pose: bPose, flip: true, sc: 2.3 });
    } else if (view === 'fight') {
      const o = Career.opp() || { look: save.look, boss: false };
      tz = 2.25; tx = 0; sy = H * 0.31;
      chars.push({ x: -36, y: 4, look, dir: 'E', pose: 'idle', ph: (t >> 5) & 1, flip: false, sc: 2.3 });
      chars.push({ x: 38, y: 4, look: o.look, dir: 'E', pose: 'idle', ph: ((t >> 5) + 1) & 1, flip: true, sc: o.boss ? 2.55 : 2.3, boss: o.boss });
    } else if (view === 'style') {
      tz = 2.9; sy = H * 0.33; ty = -26;
      const dirs = ['S', 'E', 'N', 'W']; const d = dirs[Math.floor(t / 70) % 4];
      chars.push({ x: 0, y: 0, look, dir: d === 'W' ? 'E' : d, flip: d === 'W', pose: Game.cheer > 0 ? 'victory' : 'calm', ph: (t >> 4) & 1, sc: 2.3 });
    } else {
      tz = 2.2; sy = H * 0.3;
      chars.push({ x: 0, y: 0, look, dir: 'S', pose: Game.cheer > 0 ? 'victory' : 'calm', ph: (t >> 5) & 1, sc: 2.3 });
    }
    const c = this.cam; c.x = lerp(c.x, tx, 0.06); c.y = lerp(c.y, ty, 0.06); c.z = lerp(c.z, tz, 0.06); this._sy = lerp(this._sy || sy, sy, 0.08);
    GFX.begin(arena, c.x, c.y, c.z, W / 2, this._sy);
    ctx.save(); GFX.camera(); drawArenaBG(arena); GFX.ground();
    CROWD.forEach(m => GFX.castCrowd(m)); chars.forEach(ch => GFX.cast(ch.look, ch.x, ch.y, ch.dir, ch.pose, ch.ph || 0, ch.sc, ch.flip));
    const list = CROWD.map(m => ({ y: m.y, m }));
    chars.forEach(ch => list.push({ y: ch.y, ch }));
    list.sort((a, b) => a.y - b.y);
    for (const o of list) {
      if (o.m) drawCrowdMember(o.m);
      else {
        const ch = o.ch;
        Doll.draw(ctx, ch.look, ch.x, ch.y - (ch.pose === 'victory' ? Math.abs(Math.sin(t * 0.18)) * 6 : 0), ch.dir, ch.pose, ch.ph || 0, ch.sc, '', ch.flip);
        if (ch.boss) { const im = iconCanvas('crown'); if (im.complete) ctx.drawImage(im, ch.x - 9, ch.y - ch.sc * 36 - 20, 18, 18); }
      }
    }
    if (view === 'title' && this.demo.t % 60 === 7) { Fight.fx = Fight.fx || []; }
    ambientDraw(); GFX.weather();
    ctx.restore();
    if (view !== 'title' && chars.length) GFX.light(chars[0].x, chars[0].y - 30, 95, '#fff2dc', 0.35);
    if (view === 'title' && this.demo.t % 60 === 8 && this._lt !== this.demo.t) { this._lt = this.demo.t; GFX.flashLight(0, -30, 110, '#ffd890', 1.4, 14); GFX.shock(0, -30, 0.35); }
    GFX.focusY = view === 'title' ? 0.5 : (this._sy - 30) / H;
    GFX.present();
    ambientTick(arena, c.x, c.y);
  },
  tick() {
    this.demo.t++; if (this.demo.t % 60 === 0) this.demo.who = 1 - this.demo.who;
    if (Game.mode === 'menu' && Game.menuView === 'title' && this.demo.t % 60 === 8) crowdReact(0.35);
    if (Game.cheer > 0) { if (Game.cheer % 20 === 0) crowdReact(0.5); Game.cheer--; }
    if (Game.mode === 'menu' && t % 240 === 0) crowdReact(0.12);
  },
};

/* ═══ CANVAS INPUT ═══ */
function toCanvas(e) { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) * W / r.width, (e.clientY - r.top) * H / r.height]; }
function resetJoy() { JOY.active = false; JOY.pid = -1; JOY.dx = 0; JOY.dy = 0; for (const k in PTR) delete PTR[k]; }
cv.addEventListener('pointerdown', e => {
  e.preventDefault(); initAudio();
  const [x, y] = toCanvas(e);
  if (Game.mode === 'mini') { Mini.tap(x, y); return; }
  if (Game.mode !== 'fight' || !Fight.active || Fight.paused) return;
  if (dist(x, y, PAUSE_BTN.x, PAUSE_BTN.y) < 28) { UI.pause(); return; }
  for (let i = 0; i < Fight.loadout.length; i++) { const s = ITEM_SLOTS[i]; if (dist(x, y, s.x, s.y) < s.r * 1.45) { Fight.useItem(i); return; } }
  let best = null, bd = 1e9;
  for (const id in BTN) { const b = BTN[id]; const d = dist(x, y, b.x, b.y); if (d < b.r * 1.32 && d < bd) { bd = d; best = id; } }
  if (best) { PTR[e.pointerId] = { role: 'btn', id: best }; PTR_BTN[best]++; Fight.press(best); buzz(6); return; }
  if (!JOY.active && x < W * 0.6 && y > H * 0.3) {
    JOY.active = true; JOY.pid = e.pointerId; JOY.cx = x; JOY.cy = y; JOY.kx = x; JOY.ky = y; JOY.dx = 0; JOY.dy = 0;
    PTR[e.pointerId] = { role: 'joy' };
    try { cv.setPointerCapture(e.pointerId); } catch (err) { }
  }
}, { passive: false });
cv.addEventListener('pointermove', e => {
  const p = PTR[e.pointerId]; if (!p || p.role !== 'joy') return;
  e.preventDefault();
  const [x, y] = toCanvas(e);
  let dx = x - JOY.cx, dy = y - JOY.cy, d = Math.hypot(dx, dy);
  if (d > JOY.R) { const k = (d - JOY.R) / d; JOY.cx += dx * k; JOY.cy += dy * k; dx = x - JOY.cx; dy = y - JOY.cy; d = JOY.R; }
  JOY.kx = JOY.cx + dx; JOY.ky = JOY.cy + dy;
  const m = d / JOY.R; const dz = 0.14;
  if (m < dz) { JOY.dx = 0; JOY.dy = 0; } else { const mm = Math.min(1, (m - dz) / (1 - dz)); JOY.dx = dx / d * mm; JOY.dy = dy / d * mm; }
}, { passive: false });
function ptrEnd(e) {
  const p = PTR[e.pointerId]; if (!p) return;
  if (p.role === 'joy') { JOY.active = false; JOY.pid = -1; JOY.dx = 0; JOY.dy = 0; }
  if (p.role === 'btn') PTR_BTN[p.id] = Math.max(0, PTR_BTN[p.id] - 1);
  delete PTR[e.pointerId];
}
cv.addEventListener('pointerup', ptrEnd); cv.addEventListener('pointercancel', ptrEnd); cv.addEventListener('lostpointercapture', ptrEnd);
document.addEventListener('contextmenu', e => e.preventDefault());

/* keyboard (desktop testing) */
document.addEventListener('keydown', e => {
  if (e.target && e.target.tagName === 'INPUT') return;
  initAudio();
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
  if (KEYS[e.code]) return; KEYS[e.code] = true;
  if (Game.mode === 'mini' && (e.code === 'Space' || e.code === 'Enter')) { Mini.tap(W / 2, H / 2); return; }
  if (Game.mode !== 'fight') return;
  const map = { KeyJ: 'punch', KeyZ: 'punch', KeyK: 'kick', KeyX: 'kick', KeyL: 'dodge', Space: 'dodge', ShiftLeft: 'dodge', KeyI: 'special', KeyC: 'special' };
  if (map[e.code]) Fight.press(map[e.code]);
  if (e.code === 'Digit1') Fight.useItem(0); if (e.code === 'Digit2') Fight.useItem(1); if (e.code === 'Digit3') Fight.useItem(2);
  if (e.code === 'Escape' || e.code === 'KeyP') UI.pause();
});
document.addEventListener('keyup', e => { KEYS[e.code] = false; });

/* Android back button (Capacitor) */
try {
  const App = window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.App;
  if (App) App.addListener('backButton', () => {
    const last = UI.modal.lastElementChild;
    if (last && last._close) { last._close(); return; }
    if (Game.mode === 'fight') { UI.pause(); return; }
    if (Game.mode === 'menu' && UI.tab !== 'fight' && Game.menuView !== 'title') { UI.setTab('fight'); return; }
    if (App.minimizeApp) App.minimizeApp();
  });
} catch (e) { }
document.addEventListener('visibilitychange', () => { if (document.hidden) { persist(); if (Game.mode === 'fight' && Fight.active && !Fight.paused) UI.pause(); } });
window.addEventListener('resize', () => { resize(); });

/* ═══ LOOP ═══ */
const STEP = 1000 / 60; let acc = 0, lastT = performance.now();
function tick() {
  t++;
  if (Game.mode === 'fight') Fight.update();
  else if (Game.mode === 'mini') Mini.update();
  else if (Game.mode === 'post') Fight.postTick();
  MenuScene.tick(); GFX.tick();
}
function render() {
  hctx.clearRect(0, 0, W, H); ctx = wctx; ctx.imageSmoothingEnabled = false;
  if (Game.mode === 'fight' || Game.mode === 'post') Fight.render();
  else { MenuScene.render(); if (Game.mode === 'mini') Mini.render(); if (Game.mode === 'vs') { ctx.fillStyle = 'rgba(0,0,0,0.5)'; ctx.fillRect(0, 0, W, H); } }
}
function frame(now) {
  requestAnimationFrame(frame);
  GFX.measure(now - lastT);
  acc += Math.min(120, now - lastT); lastT = now;
  let n = 0; while (acc >= STEP && n < 5) { tick(); acc -= STEP; n++; }
  if (n >= 5) acc = 0;
  try { render(); } catch (err) { console.error(err); }
}

/* ═══ BOOT ═══ */
(async function boot() {
  GFX.init(); resize();
  UI.init();
  try { await Promise.race([document.fonts.load('10px PS2P'), new Promise(r => setTimeout(r, 1500))]); } catch (e) { }
  resize();
  ensureQuests();
  try { const SB = window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.StatusBar; if (SB && window.Capacitor.isNativePlatform()) { SB.hide(); } } catch (e) { }
  UI.title();
  requestAnimationFrame(frame); GFX.preload();
  window.__SB = { Game, Fight, UI, save: () => save, Career, Tourney, Marathon, Mini };
})();
const _origBanners = Fight.drawBanners;
Fight.drawBanners = function () { if (Game.mode === 'fight') _origBanners.call(this); };

/* iOS Safari: stop page scroll/bounce/double-tap zoom while tapping fast */
(function iosLock() {
  const allowScroll = el => el && el.closest && el.closest('.scroll,.dlg,.chips');
  document.addEventListener('touchmove', e => { if (!allowScroll(e.target)) e.preventDefault(); }, { passive: false });
  ['touchstart', 'touchend', 'touchmove'].forEach(ev => cv.addEventListener(ev, e => e.preventDefault(), { passive: false }));
  let lastEnd = 0;
  document.addEventListener('touchend', e => { const n = Date.now(); if (n - lastEnd < 350 && !allowScroll(e.target) && e.target.tagName !== 'INPUT') e.preventDefault(); lastEnd = n; }, { passive: false });
  document.addEventListener('gesturestart', e => e.preventDefault(), { passive: false });
  document.addEventListener('dblclick', e => e.preventDefault(), { passive: false });
  const fix = () => { if (window.scrollX || window.scrollY) window.scrollTo(0, 0); };
  window.addEventListener('scroll', fix, { passive: true });
  if (window.visualViewport) { window.visualViewport.addEventListener('resize', () => { fix(); resize(); }); window.visualViewport.addEventListener('scroll', fix); }
})();


/* ═══════════════════════════════════════════════════════════════
   05 FIGHT: fighters, moves, AI, effects, HUD, controls
   ═══════════════════════════════════════════════════════════════ */
const MOVES = {
  punch: { su: 7, ac: 5, re: 11, range: 44, arc: 0.62, dmg: 8, kb: 3.2, pow: 7, kind: 'punch', lunge: 1.4 },
  kick: { su: 11, ac: 7, re: 15, range: 60, arc: 0.95, dmg: 13, kb: 5.2, pow: 9, kind: 'kick', lunge: 0.8 },
  wirbel: { su: 9, ac: 22, re: 14, range: 70, arc: Math.PI, dmg: 22, kb: 8, pow: 0, kind: 'special', spin: true },
  donner: { su: 22, ac: 6, re: 16, range: 76, arc: 0.72, dmg: 30, kb: 11, pow: 0, kind: 'special', dizzy: true, lunge: 4 },
  rempler: { su: 8, ac: 18, re: 12, range: 36, arc: 1.4, dmg: 21, kb: 10, pow: 0, kind: 'special', dash: 8.5 },
};
const DIFF_MULT = [0.65, 1, 1.25];
const COMIC = ['BAM!', 'POW!', 'WUMMS!', 'ZACK!', 'KRACH!', 'BUMM!', 'PENG!'];
let ATK_SEQ = 1;

class Fighter {
  constructor(o) {
    this.isP = !!o.isP; this.look = o.look; this.name = o.name; this.maxHp = o.maxHp;
    this.dmgM = o.dmgM || 1; this.spd = o.spd || 1; this.tech = o.tech || 1; this.kbRes = o.kbRes || 1;
    this.staRegen = o.staRegen || 0.42; this.special = o.special || 'wirbel'; this.scale = o.scale || 2.6; this.boss = !!o.boss;
    this.r = 20; this.hp = this.maxHp; this.pow = o.pow || 0;
    this.reset(this.isP ? -52 : 52, 0);
  }
  reset(x, y) {
    this.x = x; this.y = y; this.vx = 0; this.vy = 0; this.ang = this.isP ? 0 : Math.PI;
    this.dispHp = this.hp; this.sta = 100;
    this.st = 'idle'; this.mv = null; this.mvId = ''; this.ph = ''; this.pt = 0; this.atkId = 0; this.hitDone = false; this.perfectDone = false;
    this.hurtT = 0; this.dizzyT = 0; this.dizzyCool = 0; this.frozenT = 0; this.dodgeT = 0; this.iframe = 0; this.inv = 0;
    this.combo = 0; this.comboT = 0; this.comboPop = 0; this.hitLog = [];
    this.speedT = 0; this.armorT = 0; this.chili = false; this.enraged = false; this.usedHeal = false;
    this.walkAcc = 0; this.ghosts = []; this.spinA = 0; this.winT = 0; this.landT = 0;
    this.stat = { hits: 0, kicks: 0, maxCombo: 0, perfects: 0, counters: 0, specialHits: 0, dmgTaken: 0, items: 0 };
  }
  get down() { return this.st === 'down'; }
  canAct() { return this.st === 'idle'; }
  attack(id) {
    if (!this.canAct()) return false;
    const mv = MOVES[id]; if (!mv) return false;
    if (mv.kind === 'special') { if (this.pow < 100) return false; this.pow = 0; }
    this.st = 'atk'; this.mv = mv; this.mvId = id; this.ph = 'su'; this.atkId = ATK_SEQ++;
    this.pt = Math.max(3, Math.round(mv.su * this.tech)); this.hitDone = false; this.perfectDone = false; this.spinA = 0;
    if (mv.kind === 'special') { sfx.charge(); Fight.onSpecialStart(this); } else sfx.swing();
    return true;
  }
  dodge(dx, dy) {
    const inRec = this.st === 'atk' && this.ph === 're';
    if (!(this.st === 'idle' || inRec)) return false;
    const cost = inRec ? 40 : (this.dodgeCost || 25);
    if (this.sta < cost) { if (this.isP) Fight.flashSta = 20; return false; }
    this.sta -= cost;
    let l = Math.hypot(dx, dy);
    if (l < 0.3) { dx = -Math.cos(this.ang); dy = -Math.sin(this.ang); l = 1; }
    dx /= l; dy /= l;
    const imp = 7.6 * (0.9 + this.spd * 0.1);
    this.vx = dx * imp; this.vy = dy * imp;
    this.st = 'dodge'; this.dodgeT = 16; this.iframe = 11; this.mv = null;
    sfx.whoosh(); Fight.dust(this.x, this.y, 5);
    return true;
  }
  update(foe) {
    // ghosts
    for (let i = this.ghosts.length - 1; i >= 0; i--) if (--this.ghosts[i].life <= 0) this.ghosts.splice(i, 1);
    if (this.st === 'down') { this.vx *= 0.88; this.vy *= 0.88; this.x += this.vx; this.y += this.vy; this.bound(); return; }
    if (this.st === 'win') { this.winT++; this.vx *= 0.8; this.vy *= 0.8; return; }
    // timers
    if (this.inv > 0) this.inv--;
    if (this.iframe > 0) this.iframe--;
    if (this.comboT > 0 && --this.comboT === 0) this.combo = 0;
    if (this.comboPop > 0) this.comboPop--;
    if (this.speedT > 0) this.speedT--;
    if (this.armorT > 0) this.armorT--;
    if (this.dizzyCool > 0) this.dizzyCool--;
    const regen = this.staRegen * (this.speedT > 0 ? 2 : 1);
    if (this.st !== 'dodge') this.sta = Math.min(100, this.sta + regen);
    // facing
    const ta = Math.atan2(foe.y - this.y, foe.x - this.x);
    let turn = 0;
    if (this.st === 'idle') turn = 0.22; else if (this.st === 'atk') turn = this.ph === 'su' ? 0.14 : this.ph === 're' ? 0.05 : 0;
    this.ang += normA(ta - this.ang) * turn;
    // states
    switch (this.st) {
      case 'atk': {
        const mv = this.mv;
        if (this.ph === 'su' && this.mvId === 'donner' && this.pt % 4 === 0) Fight.chargeFx(this);
        if (--this.pt <= 0) {
          if (this.ph === 'su') {
            this.ph = 'ac'; this.pt = mv.ac;
            if (mv.lunge) { this.vx += Math.cos(this.ang) * mv.lunge; this.vy += Math.sin(this.ang) * mv.lunge; }
            Fight.swoosh(this, mv);
            if (mv.kind === 'special') sfx.special();
          } else if (this.ph === 'ac') {
            if (!this.hitDone && mv.kind !== 'special') this.missT = 10;
            this.ph = 're'; this.pt = Math.max(4, Math.round(mv.re * this.tech) + (this.hitDone ? 0 : 4));
          } else { this.st = 'idle'; this.mv = null; this.ph = ''; }
        }
        if (this.ph === 'ac' && mv.dash) {
          this.vx = Math.cos(this.ang) * mv.dash; this.vy = Math.sin(this.ang) * mv.dash;
          if (t % 2 === 0) this.ghosts.push({ x: this.x, y: this.y, life: 10, dir: dirFromAngle(this.ang), pose: 'dash' });
          if (t % 3 === 0) Fight.dust(this.x, this.y, 1);
        }
        if (this.ph === 'ac' && mv.spin) { this.spinA += (Math.PI * 2) / mv.ac * 1.6; if (t % 2 === 0) this.ghosts.push({ x: this.x, y: this.y, life: 8, dir: dirFromAngle(this.ang + this.spinA), pose: 'kickA' }); }
        break;
      }
      case 'dodge':
        if (t % 2 === 0) this.ghosts.push({ x: this.x, y: this.y, life: 9, dir: dirFromAngle(this.ang), pose: 'dodge' });
        if (--this.dodgeT <= 0) this.st = 'idle';
        break;
      case 'hurt': if (--this.hurtT <= 0) this.st = this.dizzyT > 0 ? 'dizzy' : 'idle'; break;
      case 'dizzy': if (--this.dizzyT <= 0) this.st = 'idle'; if (t % 50 === 0) sfx.dizzy(); break;
      case 'frozen': if (--this.frozenT <= 0) this.st = 'idle'; break;
      case 'block': this.ang += normA(ta - this.ang) * 0.3; if (--this.blockT <= 0) this.st = 'idle'; break;
    }
    // physics
    const fr = this.st === 'dodge' ? 0.86 : (this.missT > 0 ? 0.72 : 0.8);
    if (this.missT > 0) this.missT--;
    this.vx *= fr; this.vy *= fr;
    this.x += this.vx; this.y += this.vy;
    const sp = Math.hypot(this.vx, this.vy);
    this.walkAcc += sp;
    if (sp > 0.5 && this.st === 'idle' && ((this.walkAcc / 7) | 0) % 2 === 0 && this.walkAcc % 14 < sp) { if (Math.random() < 0.3) sfx.step(); }
    this.bound();
    if (this.landT > 0) this.landT--;
  }
  move(dx, dy, mag) {
    if (this.st !== 'idle') return;
    const f = 0.62 * this.spd * (this.speedT > 0 ? 1.45 : 1) * mag;
    this.vx += dx * f; this.vy += dy * f;
  }
  bound() {
    const d = Math.hypot(this.x, this.y), lim = FCR - this.r;
    if (d > lim) {
      const nx = this.x / d, ny = this.y / d, sp = this.vx * nx + this.vy * ny;
      this.x = nx * lim; this.y = ny * lim;
      if (sp > 4.5) { this.vx -= nx * sp * 1.6; this.vy -= ny * sp * 1.6; Fight.shake = Math.max(Fight.shake, 5); crowdReact(0.9, this.x * 1.3, this.y * 1.3); Fight.dust(this.x, this.y, 6); sfx.hit('punch', 0); }
      else { this.vx -= nx * Math.max(0, sp); this.vy -= ny * Math.max(0, sp); }
    }
  }
  pose() {
    switch (this.st) {
      case 'block': return ['dodge', 0];
      case 'down': return ['hurt', 0];
      case 'win': return ['victory', (this.winT >> 4) & 1];
      case 'frozen': return ['calm', 0];
      case 'dizzy': return ['dizzy', (t >> 3) & 3];
      case 'hurt': return ['hurt', (this.hurtT >> 2) & 1];
      case 'dodge': return ['dodge', 0];
      case 'atk': {
        const id = this.mvId;
        if (this.ph === 'su') return [id === 'punch' ? 'punchW' : id === 'kick' || id === 'wirbel' ? 'kickW' : 'charge', 0];
        if (this.ph === 'ac') return [id === 'punch' || id === 'donner' ? 'punchA' : id === 'rempler' ? 'dash' : 'kickA', 0];
        return [this.pt > 5 ? (id === 'punch' || id === 'donner' ? 'punchA' : id === 'rempler' ? 'dash' : 'kickA') : 'idle', 0];
      }
    }
    if (Math.hypot(this.vx, this.vy) > 0.45) return ['walk', ((this.walkAcc / 6) | 0) & 3];
    return ['idle', (t >> 5) & 1];
  }
}

/* ═══════════════════ AI ═══════════════════ */
class AI {
  constructor(f, o) {
    this.f = f; this.o = o; this.think = 30; this.mode = 'approach'; this.modeT = 60; this.sd = Math.random() < .5 ? 1 : -1;
    this.reacted = -1; this.punished = -1;
    this.want = o.trait === 'blitz' || o.trait === 'aggressiv' ? 46 : o.trait === 'panzer' ? 42 : o.trait === 'konter' ? 70 : 56;
    this.passive = false;
  }
  update(foe) {
    const f = this.f, o = this.o; if (this.passive) return;
    if (f.st === 'down' || f.st === 'win') return;
    const dx = foe.x - f.x, dy = foe.y - f.y, d = Math.hypot(dx, dy) || 1, nx = dx / d, ny = dy / d;
    let skill = o.skill + (f.enraged ? 0.12 : 0);
    let aggro = (0.45 + skill * 0.5) * (o.trait === 'aggressiv' ? 1.5 : o.trait === 'konter' ? 0.6 : o.trait === 'ausweicher' ? 0.8 : 1) * (f.enraged ? 1.5 : 1);
    // boss enrage
    if (o.boss && !f.enraged && f.hp < f.maxHp * 0.38) { f.enraged = true; Fight.banner(o.name + ' RASTET AUS!', '#ff4030', 70, 16); sfx.cheer(0.8); f.pow = Math.max(f.pow, 60); }
    // boss heal once
    if (o.boss && !f.usedHeal && f.hp < f.maxHp * 0.22 && f.st === 'idle' && Math.random() < 0.02) { f.usedHeal = true; f.hp = Math.min(f.maxHp, f.hp + f.maxHp * 0.2); Fight.text(f.x, f.y - 70, '+HP', '#5be36a', 1.2); Fight.banner(o.name + ' ISST EINEN RIEGEL!', '#5be36a', 60, 11); sfx.eat(); }
    // react to incoming attack
    if (foe.st === 'atk' && foe.ph === 'su' && foe.atkId !== this.reacted) {
      this.reacted = foe.atkId;
      if (d < foe.mv.range + 34) {
        const pd = skill * (o.trait === 'ausweicher' ? 0.95 : o.trait === 'konter' ? 0.7 : 0.5);
        if (Math.random() < pd && f.st === 'idle') {
          const side = Math.random() < 0.5 ? 1 : -1;
          const ddx = -nx * 0.5 + -ny * side, ddy = -ny * 0.5 + nx * side;
          if (!f.dodge(ddx, ddy)) { f.vx -= nx * 3; f.vy -= ny * 3; }
          return;
        }
      }
    }
    if (f.st !== 'idle') return;
    // punish recovery / dizzy / frozen
    const vulnerable = (foe.st === 'atk' && foe.ph === 're') || foe.st === 'dizzy' || foe.st === 'frozen';
    if (vulnerable && d < 64) {
      const key = foe.st === 'atk' ? foe.atkId : -2 - (t >> 4);
      if (key !== this.punished) {
        this.punished = key;
        const pp = skill * (o.trait === 'konter' ? 1.15 : 0.75) + (foe.st !== 'atk' ? 0.3 : 0);
        if (Math.random() < pp) { this.face(foe); f.attack(d < 46 ? 'punch' : 'kick'); return; }
      }
    }
    // special
    if (f.pow >= 100 && d < (f.special === 'rempler' ? 140 : 78) && Math.random() < 0.03 * (0.6 + skill) * (o.trait === 'techniker' ? 2 : 1)) { this.face(foe); f.attack(f.special); return; }
    // attack decision
    if (--this.think <= 0) {
      this.think = Math.round(rint(5, 14) * (1.5 - skill * 0.8));
      const facing = Math.abs(normA(Math.atan2(dy, dx) - f.ang)) < 0.55;
      if (facing && d < 72 && Math.random() < aggro * 0.6) {
        f.attack(d < 47 ? (Math.random() < 0.7 ? 'punch' : 'kick') : 'kick'); return;
      }
      if (Math.random() < (1 - skill) * 0.05 && d < 110) { f.attack(Math.random() < 0.5 ? 'kick' : 'punch'); return; } // mistake/whiff
    }
    // movement modes
    if (--this.modeT <= 0) {
      const r = Math.random();
      this.mode = r < 0.45 * aggro ? 'approach' : r < 0.8 ? 'strafe' : 'retreat';
      this.modeT = rint(30, 90); if (Math.random() < 0.3) this.sd *= -1;
    }
    let mx = 0, my = 0;
    if (this.mode === 'approach') { if (d > this.want - 6) { mx = nx; my = ny; } else { mx = -ny * this.sd * 0.6; my = nx * this.sd * 0.6; } }
    else if (this.mode === 'strafe') { mx = -ny * this.sd; my = nx * this.sd; const err = d - this.want; mx += nx * clamp(err / 30, -1, 1) * 0.6; my += ny * clamp(err / 30, -1, 1) * 0.6; }
    else { if (d < 110) { mx = -nx; my = -ny; } mx += -ny * this.sd * 0.4; my += nx * this.sd * 0.4; }
    const cd = Math.hypot(f.x, f.y); if (cd > FCR - 42) { mx -= f.x / cd * 0.9; my -= f.y / cd * 0.9; }
    const ml = Math.hypot(mx, my); if (ml > 0.05) f.move(mx / ml, my / ml, 0.85 + skill * 0.15);
  }
  face(foe) { this.f.ang = Math.atan2(foe.y - this.f.y, foe.x - this.f.x); }
}

/* ═══════════════════ CONTROLS ═══════════════════ */
const BTN = {};
let ITEM_SLOTS = [], PAUSE_BTN = {};
function layoutControls() {
  const B = SAFE_BOT + 12;
  BTN.punch = { x: W - 160, y: H - B - 74, r: 42, icon: 'fist', col: '#ffcf3a', dk: '#8a6a10' };
  BTN.kick = { x: W - 66, y: H - B - 116, r: 45, icon: 'boot', col: '#ff7a2a', dk: '#8a3a10' };
  BTN.dodge = { x: W - 176, y: H - B - 172, r: 31, icon: 'wind', col: '#3fa9ff', dk: '#1a4a8a' };
  BTN.special = { x: W - 76, y: H - B - 220, r: 34, icon: 'star', col: '#b56cff', dk: '#4a1a8a' };
  JOY.rx = 96; JOY.ry = H - B - 112;
  ITEM_SLOTS = [0, 1, 2].map(i => ({ x: 30 + i * 46, y: SAFE_TOP + 104, r: 19 }));
  PAUSE_BTN = { x: W / 2, y: SAFE_TOP + 66, r: 16 };
}
onResizeHooks.push(layoutControls);
const JOY = { active: false, pid: -1, cx: 0, cy: 0, kx: 0, ky: 0, dx: 0, dy: 0, rx: 96, ry: 700, R: 58 };
const PTR = {};
const KEYS = {};

/* ═══════════════════ FIGHT ═══════════════════ */
const Fight = {
  active: false, cfg: null, p: null, e: null, ai: null, phase: 'intro', pt: 0, timer: 0, round: 1, wins: [0, 0],
  fx: [], texts: [], bans: [], slowT: 0, slowAcc: 0, hitStop: 0, shake: 0, flash: 0, flashCol: '#fff', letter: 0,
  cam: { x: 0, y: 0, z: 1.6 }, paused: false, tut: null, loadout: [], flashSta: 0, roundWinner: -1, ended: false, koBy: null,
  start(cfg) {
    this.cfg = cfg; this.active = true; this.ended = false;
    const o = cfg.opp;
    const pPow = cfg.pPow !== undefined ? cfg.pPow : (save.upgrades.zweiteluft ? 35 : 0);
    this.p = new Fighter({ isP: true, look: save.look, name: (save.name || 'DU').slice(0, 8), maxHp: pMaxHp(), dmgM: pDmgM(), spd: pSpd(), tech: pTech(), staRegen: pStaRegen(), special: save.specials.eq, pow: pPow });
    if (cfg.pHp !== undefined) this.p.hp = cfg.pHp;
    this.e = new Fighter({ isP: false, look: o.look, name: o.name.split(' ')[0].slice(0, 9), maxHp: o.hp, dmgM: o.dmg * (cfg.mode === 'tutorial' ? 0.4 : 1), spd: o.spd, tech: o.tech, kbRes: o.kbRes, special: o.special, scale: o.scale, boss: o.boss });
    this.ai = new AI(this.e, o);
    this.loadout = (cfg.loadout || []).map(id => ({ id, used: false }));
    this.wins = [0, 0]; this.round = 1; this.stats = { hits: 0, kicks: 0, maxCombo: 0, perfects: 0, counters: 0, specialHits: 0, items: 0, dmgTaken: 0, specialKO: false };
    this.tut = cfg.mode === 'tutorial' ? { step: 0, t: 0, moved: 0 } : null;
    this.arena = cfg.arena !== undefined ? cfg.arena : LEAGUES[o.tier].arena;
    this.beginRound(true);
    Music.play(o.boss ? 'boss' : 'fight');
    setCrowd(0.03);
  },
  beginRound(first) {
    const php = first ? this.p.hp : this.p.maxHp;
    this.p.reset(-52, 0); this.e.reset(52, 0);
    if (!first) { this.p.hp = this.p.maxHp; this.e.hp = this.e.maxHp; }
    this.p.dispHp = this.p.hp; this.e.dispHp = this.e.hp;
    this.fx.length = 0; this.texts.length = 0; this.bans.length = 0;
    this.timer = (this.cfg.time || 60) * 60; this.phase = 'intro'; this.pt = 0; this.hitStop = 0; this.slowT = 0; this.letter = 0;
    this.cam.x = 0; this.cam.y = 0; this.cam.z = 1.9;
    if (this.tut) { this.phase = 'play'; this.pt = 200; this.ai.passive = true; }
    sfx.bell();
  },
  /* ── input helpers ── */
  input() {
    const p = this.p;
    let mx = JOY.dx, my = JOY.dy;
    if (KEYS.ArrowLeft || KEYS.KeyA) mx -= 1; if (KEYS.ArrowRight || KEYS.KeyD) mx += 1;
    if (KEYS.ArrowUp || KEYS.KeyW) my -= 1; if (KEYS.ArrowDown || KEYS.KeyS) my += 1;
    const l = Math.hypot(mx, my);
    if (l > 0.12) { p.move(mx / l, my / l, Math.min(1, l)); if (this.tut) this.tut.moved += Math.min(1, l) * 2; }
    this.joyDir = l > 0.25 ? [mx / l, my / l] : [0, 0];
  },
  press(btn) {
    if (this.phase !== 'play' || this.paused) return;
    const p = this.p;
    if (btn === 'punch') p.attack('punch');
    else if (btn === 'kick') p.attack('kick');
    else if (btn === 'dodge') p.dodge(this.joyDir ? this.joyDir[0] : 0, this.joyDir ? this.joyDir[1] : 0);
    else if (btn === 'special') { if (p.pow < 100) { sfx.error(); this.text(p.x, p.y - 70, 'POWER LEER', '#b56cff', 0.8); } else p.attack(p.special); }
  },
  useItem(i) {
    const it = this.loadout[i]; const p = this.p;
    if (!it || it.used || this.phase !== 'play' || p.down) return;
    if ((save.items[it.id] || 0) <= 0) return;
    it.used = true; save.items[it.id]--; this.stats.items++; questProg('item3', 1); persist();
    if (it.id === 'riegel') { const h = Math.round(p.maxHp * 0.3); p.hp = Math.min(p.maxHp, p.hp + h); this.text(p.x, p.y - 72, '+' + h + ' HP', '#5be36a', 1.3); sfx.eat(); this.burst(p.x, p.y - 30, ['#5be36a', '#b0ffb0'], 14); }
    if (it.id === 'cola') { p.speedT = 360; this.text(p.x, p.y - 72, 'TEMPO!', '#3fa9ff', 1.3); sfx.power(); }
    if (it.id === 'chili') { p.chili = true; this.text(p.x, p.y - 72, 'SCHARF!', '#ff4a3d', 1.3); sfx.charge(); }
    if (it.id === 'schoner') { p.armorT = 480; this.text(p.x, p.y - 72, 'GESCHÜTZT!', '#7ae8ff', 1.2); sfx.power(); }
    if (it.id === 'pfeife') { this.e.st = 'frozen'; this.e.frozenT = 90; this.e.mv = null; sfx.whistle(); this.banner('LEHRER GUCKT!', '#ffcf3a', 70, 18); setCrowd(0.005); setTimeout(() => setCrowd(0.03), 1500); }
    buzz(20);
  },
  /* ── fx ── */
  burst(x, y, cols, n, spd = 4) { for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, s = rnd(1, spd); this.fx.push({ k: 'sp', x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 1, life: rint(14, 28), max: 28, sz: rint(2, 4), c: pick(cols), add: true }); } },
  dust(x, y, n) { for (let i = 0; i < n; i++) this.fx.push({ k: 'dust', x: x + rnd(-8, 8), y: y + rnd(-3, 3), vx: rnd(-.8, .8), vy: rnd(-.5, 0), life: rint(16, 26), max: 26, r: rnd(3, 6) }); },
  swoosh(f, mv) { this.fx.push({ k: 'sw', x: f.x, y: f.y - 22, a: f.ang, r: mv.range * 0.85, arc: Math.min(mv.arc, 1.2), life: 9, max: 9, col: mv.kind === 'special' ? '#e0b0ff' : mv.kind === 'kick' ? '#ffd0a0' : '#ffffff', full: !!mv.spin, owner: f }); },
  chargeFx(f) { const a = Math.random() * 6.28; this.fx.push({ k: 'sp', x: f.x + Math.cos(a) * 34, y: f.y - 28 + Math.sin(a) * 26, vx: -Math.cos(a) * 2.4, vy: -Math.sin(a) * 2, life: 14, max: 14, sz: 3, c: pick(['#ffe080', '#b56cff', '#ffffff']), add: true }); },
  text(x, y, txt, col, sc = 1) { this.texts.push({ x, y, txt, col, sc, life: 46, max: 46, vy: -1.1 }); },
  word(x, y) { this.texts.push({ x: x + rnd(-10, 10), y: y - 40, txt: pick(COMIC), col: pick(['#ffcf3a', '#ff5a3d', '#ffffff']), sc: 1.6, life: 34, max: 34, vy: -0.4, rot: rnd(-0.25, 0.25), comic: true }); },
  banner(txt, col, dur = 50, size = 18) { this.bans.push({ txt, col, t: 0, dur, size }); },
  onSpecialStart(f) {
    GFX.special(f); this.slowT = Math.max(this.slowT, 24); this.flash = 4; this.flashCol = '#b56cff';
    if (f.isP && !GFX.cut) this.banner(SPECIALS[f.mvId] ? SPECIALS[f.mvId].name + '!' : 'SPEZIAL!', '#d8a8ff', 46, 15);
    this.burst(f.x, f.y - 30, ['#b56cff', '#ffffff', '#ffe080'], 18, 3);
  },
  /* ── combat resolution ── */
  checkHit(a, b) {
    if (a.st !== 'atk' || a.ph !== 'ac' || a.hitDone) return;
    const mv = a.mv, dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy);
    const diff = Math.abs(normA(Math.atan2(dy, dx) - a.ang));
    if (d > mv.range + b.r * 0.6) return;
    if (!(mv.arc >= Math.PI || diff <= mv.arc)) return;
    if (b.st === 'down') return;
    if (b.iframe > 0) {
      if (!a.perfectDone) { a.perfectDone = true; this.perfect(b, a); }
      return;
    }
    if (b.inv > 0) return;
    if (b.st === 'block' && this.blockCheck && this.blockCheck(a, b, mv, d)) return;
    this.landHit(a, b, mv, d);
  },
  perfect(b, a) {
    b.pow = Math.min(100, b.pow + (b.isP && this.hasSk && this.hasSk('powerplus') ? 35 : 25));
    if (b.isP) {
      this.stats.perfects++; questProg('perfect3', 1);
      this.slowT = 40; this.banner('PERFEKT!', '#7ae8ff', 50, 20); sfx.perfect(); buzz(15); crowdReact(0.6);
      this.burst(b.x, b.y - 30, ['#7ae8ff', '#ffffff'], 16, 3);
      if (this.tut && this.tut.step === 3) this.tut.perfect = true;
    } else this.text(b.x, b.y - 70, 'AUSGEWICHEN', '#7ae8ff', 0.9);
  },
  landHit(a, b, mv, d) {
    const counter = b.st === 'atk' && (b.ph === 'su' || b.ph === 're');
    a.combo = a.comboT > 0 ? a.combo + 1 : 1; a.comboT = 80; a.comboPop = 10;
    let dmg = mv.dmg * a.dmgM * (1 + Math.min(a.combo - 1, 6) * 0.06) * (counter ? (a.isP && this.hasSk && this.hasSk('konterhaken') ? 1.7 : 1.35) : 1);
    let crit = false;
    if (this.dmgMods) dmg *= this.dmgMods(a, b, mv);
    if (a.isP && a.chili) { dmg *= 2; a.chili = false; crit = true; }
    if (b.armorT > 0) dmg *= 0.5;
    if (!a.isP) dmg *= DIFF_MULT[save.settings.diff];
    if (b.isP && this.tut) dmg *= 0.3;
    dmg = Math.max(1, Math.round(dmg));
    a.hitDone = true;
    b.hp = Math.max(0, b.hp - dmg);
    if (b.isP && b.hp <= 0 && this.hasSk && this.hasSk('zweite') && !this.usedSecond && !this.tut) { this.usedSecond = true; b.hp = 1; this.banner('STEHAUFMÄNNCHEN!', '#5be36a', 50, 15); }
    if (b.isP) this.stats.dmgTaken += dmg;
    if (a.isP) { this.stats.dmgDealt = (this.stats.dmgDealt || 0) + dmg; if (mv.kind === 'kick' && this.hasSk && this.hasSk('doppelkick') && b.hp > 0) (this.delayed = this.delayed || []).push({ t: 9, a, b, dmg: Math.max(1, Math.round(dmg * 0.5)) }); }
    // state
    const wasAtk = b.st === 'atk';
    b.st = 'hurt'; b.mv = null; b.hurtT = mv.kind === 'special' ? 26 : mv.kind === 'kick' ? 16 : 12; b.inv = 8;
    const kx = (b.x - a.x) / (d || 1), ky = (b.y - a.y) / (d || 1);
    const kb = mv.kb * b.kbRes * (b.hp <= 0 ? 1.8 : 1);
    b.vx += kx * kb; b.vy += ky * kb;
    a.pow = Math.min(100, a.pow + (mv.pow + (counter ? 8 : 0)) * (a.isP && this.hasSk && this.hasSk('powerplus') ? 1.4 : 1)); b.pow = Math.min(100, b.pow + 5);
    // dizzy
    b.hitLog.push(t); b.hitLog = b.hitLog.filter(x => t - x < 150);
    if ((mv.dizzy || (b.hitLog.length >= 4 && b.dizzyCool <= 0)) && b.hp > 0) { b.dizzyT = mv.dizzy ? 85 : 70; b.dizzyCool = 320; b.hitLog = []; this.text(b.x, b.y - 78, 'SCHWINDELIG!', '#ffe060', 1); sfx.dizzy(); }
    // stats / quests
    if (a.isP) {
      this.stats.hits++; save.rec.hits++; questProg('hits30', 1);
      if (mv.kind === 'kick') { this.stats.kicks++; questProg('kick15', 1); }
      this.stats.maxCombo = Math.max(this.stats.maxCombo, a.combo);
      if (a.combo === 5) questProg('combo5', 1);
      if (counter) { this.stats.counters++; questProg('counter5', 1); }
      if (mv.kind === 'special') { this.stats.specialHits++; questProg('special3', 1); }
      if (this.tut) this.tutHit(mv);
    }
    // feedback
    const hx = b.x - kx * 8, hy = b.y - 30;
    const big = mv.kind !== 'punch';
    this.hitStop = mv.kind === 'special' ? 11 : big ? 6 : 4;
    this.shake = Math.max(this.shake, mv.kind === 'special' ? 12 : big ? 7 : 4);
    this.cam.z += mv.kind === 'special' ? 0.12 : 0.04;
    this.fx.push({ k: 'star', x: hx, y: hy, life: 10, max: 10, r: big ? 24 : 16, col: crit ? '#ff4a3d' : '#ffffff', a: Math.random() });
    this.fx.push({ k: 'ring', x: hx, y: hy, life: 14, max: 14, r0: 6, r1: big ? 42 : 30 });
    this.burst(hx, hy, crit ? ['#ff4a3d', '#ffcf3a', '#ffffff'] : big ? ['#ff8a1f', '#ffcf3a', '#ffffff'] : ['#ffffff', '#ffe080', '#ffcf3a'], big ? 14 : 9, big ? 5 : 4);
    this.text(hx, hy - 22, (crit ? 'KRIT ' : '') + dmg, crit ? '#ff4a3d' : a.combo >= 4 ? '#ff8a1f' : a.isP ? '#ffffff' : '#ff9a9a', crit ? 1.5 : 1 + Math.min(a.combo, 6) * 0.06);
    if (crit || mv.kind === 'special' || (big && Math.random() < 0.35) || b.hp <= 0) this.word(hx, hy);
    if (counter) { if (a.isP) this.banner('KONTER!', '#ff8a1f', 34, 16); else this.text(hx, hy - 50, 'KONTER', '#ff8a1f', 0.9); }
    if (crit) { this.flash = 5; this.flashCol = '#ff4a3d'; sfx.crit(); } else sfx.hit(mv.kind, a.combo);
    crowdReact(big ? 0.5 : 0.25, hx, hy);
    sfx.cheer(Math.min(0.15 + a.combo * 0.1, 0.7));
    buzz(b.isP ? (big ? 45 : 28) : (big ? 22 : 12));
    GFX.hit(hx, hy, mv.kind, crit, counter);
    if (b.hp <= 0) this.ko(a, b, mv);
  },
  ko(a, b, mv) {
    b.st = 'down'; b.mv = null; this.phase = 'ko'; this.pt = 0; this.koBy = a;
    this.roundWinner = a.isP ? 0 : 1;
    if (a.isP && mv.kind === 'special') this.stats.specialKO = true;
    this.slowT = 90; this.hitStop = 16; this.flash = 10; this.flashCol = '#ffffff'; this.shake = 16;
    GFX.koFx(b);
    sfx.ko(); buzz([60, 40, 90]); crowdReact(1);
    setTimeout(() => sfx.cheer(1), 400);
  },
  tutHit(mv) { const T = this.tut; if (T.step === 1 && mv.kind === 'punch') T.ok = true; if (T.step === 2 && mv.kind === 'kick') T.ok = true; if (T.step === 4 && mv.kind === 'special') T.ok = true; },
  /* ── main step ── */
  step() {
    const p = this.p, e = this.e;
    this.fx.forEach(f => { if (f.k === 'sp') { f.x += f.vx; f.y += f.vy; if (!f.nograv) f.vy += 0.15; f.vx *= 0.96; } if (f.k === 'dust') { f.x += f.vx; f.y += f.vy; f.r += 0.15; } f.life--; });
    this.fx = this.fx.filter(f => f.life > 0);
    if (this.phase === 'play' || this.phase === 'ko') {
      if (this.phase === 'play') { this.input(); this.ai.update(p); }
      p.update(e); e.update(p);
      // body separation
      const dx = e.x - p.x, dy = e.y - p.y, d = Math.hypot(dx, dy) || 1, min = p.r + e.r - 6;
      if (d < min && !p.down && !e.down) { const push = (min - d) / 2, nx = dx / d, ny = dy / d; p.x -= nx * push; p.y -= ny * push; e.x += nx * push; e.y += ny * push; }
      if (this.phase === 'play') { this.checkHit(p, e); this.checkHit(e, p); }
      // power ready cue
      if (p.pow >= 100 && !p._powCue) { p._powCue = true; sfx.power(); this.text(p.x, p.y - 80, 'POWER VOLL!', '#d8a8ff', 1); }
      if (p.pow < 100) p._powCue = false;
    }
    [p, e].forEach(f => { f.dispHp = Math.max(f.hp, f.dispHp - (f.dispHp - f.hp > 30 ? 1.2 : 0.6)); });
  },
  update() {
    if (!this.active || this.paused) return;
    this.pt++;
    this.texts.forEach(x => { x.y += x.vy; x.vy *= 0.95; x.life--; }); this.texts = this.texts.filter(x => x.life > 0);
    this.bans.forEach(b => b.t++); this.bans = this.bans.filter(b => b.t < b.dur);
    if (this.shake > 0) this.shake *= 0.85; if (this.shake < 0.5) this.shake = 0;
    if (this.flash > 0) this.flash--; if (this.flashSta > 0) this.flashSta--;
    // world stepping with hitstop & slowmo
    if (this.hitStop > 0) { this.hitStop--; }
    else if (this.slowT > 0) { this.slowT--; this.slowAcc += this.phase === 'ko' ? 0.3 : 0.4; while (this.slowAcc >= 1) { this.slowAcc -= 1; this.step(); } }
    else this.step();
    // camera
    const p = this.p, e = this.e;
    let tx = (p.x + e.x) / 2, ty = (p.y + e.y) / 2 - 22, tz = 1.62;
    const sep = Math.hypot(p.x - e.x, p.y - e.y); tz -= clamp((sep - 90) / 400, 0, 0.18);
    if (this.phase === 'ko' && this.koBy) { const l = this.koBy === p ? e : p; tx = lerp(tx, l.x, 0.6); ty = lerp(ty, l.y - 20, 0.6); tz = 2.15; }
    if (this.slowT > 0 && this.phase === 'play') tz = 1.8;
    if (this.phase === 'intro') tz = lerp(1.9, 1.62, Math.min(1, this.pt / 120));
    tx = clamp(tx, -50, 50); ty = clamp(ty, -40, 40);
    this.cam.x = lerp(this.cam.x, tx, 0.08); this.cam.y = lerp(this.cam.y, ty, 0.08); this.cam.z = lerp(this.cam.z, tz, 0.07);
    this.letter = lerp(this.letter, this.phase === 'ko' ? 1 : 0, 0.1);
    ambientTick(this.arena, this.cam.x, this.cam.y);
    // phases
    if (this.phase === 'intro') {
      if (this.pt === 50 || this.pt === 80 || this.pt === 110) sfx.beep(600);
      if (this.pt === 140) { sfx.beep(900, 0.2, 0.14); this.phase = 'play'; this.pt = 0; this.banner('LOS!', '#ff5a3d', 32, 34); crowdReact(0.7); }
    } else if (this.phase === 'play') {
      if (!this.tut) {
        this.timer--;
        if (this.timer <= 600 && this.timer % 60 === 0 && this.timer > 0) sfx.beep(this.timer <= 180 ? 1100 : 760, 0.05, 0.06);
        if (this.timer <= 0) { const pr = p.hp / p.maxHp, er = e.hp / e.maxHp; this.roundEnd(pr > er ? 0 : er > pr ? 1 : -1, 'ZEIT!'); }
      } else this.tutUpdate();
    } else if (this.phase === 'ko') {
      if (this.pt === 70 && this.koBy) { this.koBy.st = 'win'; this.koBy.winT = 0; }
      if (this.pt >= 130) this.roundEnd(this.roundWinner, null);
    } else if (this.phase === 'roundEnd') {
      if (this.pt >= 100) {
        const need = this.cfg.rounds || 1;
        if (this.wins[0] >= need || this.wins[1] >= need || this.tut) this.finish();
        else { this.round++; this.beginRound(false); }
      }
    }
  },
  roundEnd(w, label) {
    this.phase = 'roundEnd'; this.pt = 0; this.roundWinner = w;
    if (w >= 0) this.wins[w]++;
    if (label) this.banner(label, '#ffffff', 60, 24);
    const winner = w === 0 ? this.p : w === 1 ? this.e : null;
    if (winner && winner.st !== 'down') { winner.st = 'win'; winner.winT = 0; }
    sfx.bell(); crowdReact(1);
  },
  finish() {
    if (this.ended) return; this.ended = true;
    const won = this.tut ? true : this.wins[0] > this.wins[1];
    const p = this.p;
    const res = Object.assign({}, this.stats, { won, ko: won && this.roundWinner === 0 && this.e.down, hpPct: p.hp / p.maxHp, flawless: won && this.stats.dmgTaken === 0, rounds: this.wins.slice(), pHp: p.hp, pPow: p.pow });
    this.active = false;
    setCrowd(0.012);
    if (this.cfg.onEnd) this.cfg.onEnd(res);
  },
  quit() { this.active = false; this.paused = false; setCrowd(0.012); },

  /* ── tutorial ── */
  TUT: [
    { txt: 'Zieh links den JOYSTICK, um dich zu bewegen.', ctl: 'joy' },
    { txt: 'Lauf zu Tom und tippe BOXEN!', ctl: 'punch' },
    { txt: 'KICK hat mehr Reichweite, ist aber langsamer.', ctl: 'kick' },
    { txt: 'Achtung! Erscheint ein "!" über Tom, greift er an. Tippe AUSWEICHEN im richtigen Moment!', ctl: 'dodge' },
    { txt: 'Deine POWER ist voll! Tippe SPEZIAL!', ctl: 'special' },
    { txt: 'Super! Jetzt zeig, was du kannst: Besiege Tom!', ctl: null },
  ],
  tutUpdate() {
    const T = this.tut, p = this.p, e = this.e; T.t++;
    const next = () => { T.step++; T.t = 0; T.ok = false; sfx.levelup(); this.burst(p.x, p.y - 40, ['#5be36a', '#ffffff'], 14, 3); };
    if (T.step === 0 && T.moved > 70) next();
    else if ((T.step === 1 || T.step === 2) && T.ok) next();
    else if (T.step === 3) {
      if (T.t % 110 === 40 && e.st === 'idle') { this.ai.face(p); const d = dist(p.x, p.y, e.x, e.y); if (d > 70) { e.vx += (p.x - e.x) / d * 6; e.vy += (p.y - e.y) / d * 6; } e.attack('kick'); }
      if (p.st === 'dodge' && e.st === 'atk') T.dodged = (T.dodged || 0) + 1;
      if (T.perfect || T.dodged > 30) next();
    } else if (T.step === 4) { p.pow = Math.max(p.pow, 100); if (T.ok) next(); }
    else if (T.step === 5) { if (T.t === 1) { this.ai.passive = false; this.ai.o = Object.assign({}, this.ai.o, { skill: 0.12 }); e.hp = Math.min(e.hp, 70); } }
    if (T.step < 5) e.hp = Math.max(e.hp, e.maxHp * 0.6);
  },

  /* ═══ RENDER ═══ */
  render() {
    const p = this.p, e = this.e, cam = this.cam;
    const sx = this.shake ? (Math.random() - .5) * this.shake : 0, sy = this.shake ? (Math.random() - .5) * this.shake * 0.7 : 0;
    GFX.begin(this.arena, cam.x, cam.y, cam.z, W / 2 + sx, H * 0.43 + sy);
    ctx.save(); GFX.camera();
    drawArenaBG(this.arena); GFX.ground();
    // danger + range cones
    if (save.settings.range) { this.drawRange(p, false); }
    this.drawRange(e, true);
    // shadows
    CROWD.forEach(m => GFX.castCrowd(m));
    [p, e].forEach(f => GFX.castFighter(f));
    // sorted drawables
    const list = [];
    CROWD.forEach(m => list.push({ y: m.y, m }));
    list.push({ y: p.y, f: p }); list.push({ y: e.y, f: e });
    [p, e].forEach(f => f.ghosts.forEach(g => list.push({ y: g.y - 0.1, g, f })));
    list.sort((a, b) => a.y - b.y);
    for (const o of list) {
      if (o.m) drawCrowdMember(o.m);
      else if (o.g) { ctx.globalAlpha = o.g.life / 22; const d = o.g.dir; Doll.draw(ctx, o.f.look, o.g.x, o.g.y, d === 'W' ? 'E' : d, o.g.pose, 0, o.f.scale, o.f.isP ? 'white' : 'red', d === 'W'); ctx.globalAlpha = 1; }
      else this.drawFighter(o.f);
    }
    this.drawFx();
    ambientDraw(); GFX.weather();
    ctx.restore();
    GFX.fightLights(this);
    GFX.present();
    ctx.save(); GFX.camera(); this.drawTexts(); ctx.restore();
    if (this.flash > 0) { ctx.globalAlpha = this.flash / 14; ctx.fillStyle = this.flashCol; ctx.fillRect(0, 0, W, H); ctx.globalAlpha = 1; }
    if (this.letter > 0.01) { ctx.fillStyle = '#000'; const lh = this.letter * H * 0.09; ctx.fillRect(0, 0, W, lh); ctx.fillRect(0, H - lh, W, lh); }
    this.drawHUD();
    if (this.phase !== 'ko' && GFX.cutHide() < 1) this.drawControls();
    this.drawBanners(); GFX.drawCutin();
    if (this.tut) this.drawTut();
  },
  drawRange(f, danger) {
    if (f.down || f.st === 'win') return;
    const atk = f.st === 'atk';
    if (danger && !(atk && f.ph !== 're')) return;
    const mv = atk ? f.mv : MOVES.kick;
    ctx.save(); ctx.translate(f.x, f.y);
    if (danger) {
      const prog = f.ph === 'su' ? 1 - f.pt / Math.max(1, mv.su) : 1;
      const r = mv.range + 6, arc = Math.min(mv.arc, Math.PI);
      ctx.rotate(f.ang); ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, r, -arc, arc); ctx.closePath();
      ctx.fillStyle = `rgba(255,50,40,${0.08 + prog * 0.18})`; ctx.fill();
      ctx.strokeStyle = `rgba(255,80,60,${0.3 + prog * 0.5})`; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(0, 0, r * (f.ph === 'su' ? 0.4 + prog * 0.6 : 1), -arc, arc); ctx.stroke();
    } else {
      ctx.rotate(f.ang);
      const pr = MOVES.punch.range, kr = MOVES.kick.range;
      ctx.setLineDash([4, 5]); ctx.lineWidth = 1.2;
      ctx.strokeStyle = 'rgba(255,207,58,0.28)'; ctx.beginPath(); ctx.arc(0, 0, pr, -MOVES.punch.arc, MOVES.punch.arc); ctx.stroke();
      ctx.strokeStyle = 'rgba(255,122,42,0.22)'; ctx.beginPath(); ctx.arc(0, 0, kr, -MOVES.kick.arc, MOVES.kick.arc); ctx.stroke();
      ctx.setLineDash([]);
      if (atk && f.ph === 'ac') { ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, f.mv.range, -Math.min(f.mv.arc, Math.PI), Math.min(f.mv.arc, Math.PI)); ctx.closePath(); ctx.fillStyle = 'rgba(255,220,80,0.16)'; ctx.fill(); }
    }
    ctx.restore();
  },
  drawFighter(f) {
    const blink = !f.down && f.inv > 0 && (f.inv >> 1) % 2 === 1;
    let [pose, ph] = f.pose();
    let a = f.ang + (f.st === 'atk' && f.mv && f.mv.spin && f.ph === 'ac' ? f.spinA : 0);
    let dir = dirFromAngle(a);
    const flip = dir === 'W'; if (flip) dir = 'E';
    const bob = f.st === 'win' ? -Math.abs(Math.sin(f.winT * 0.18)) * 8 : 0;
    let mode = f.st === 'hurt' && f.hurtT > 8 ? 'white' : (f.enraged && (t >> 3) % 2 ? 'red' : (f.st === 'frozen' ? 'gold' : ''));
    if (f.armorT > 0 && (t >> 2) % 6 === 0) mode = 'white';
    // power aura
    if (f.pow >= 100 && !f.down && t % 3 === 0) this.fx.push({ k: 'sp', x: f.x + rnd(-14, 14), y: f.y - rnd(0, 50), vx: 0, vy: -rnd(0.8, 1.6), life: 18, max: 18, sz: 2, c: pick(['#b56cff', '#e0b0ff', '#ffffff']), add: true, nograv: true });
    if (f.enraged && !f.down && t % 4 === 0) this.fx.push({ k: 'sp', x: f.x + rnd(-16, 16), y: f.y - rnd(0, 56), vx: 0, vy: -rnd(1, 2), life: 16, max: 16, sz: 3, c: pick(['#ff4a3d', '#ff8a1f']), add: true, nograv: true });
    if (f.speedT > 0 && t % 4 === 0 && Math.hypot(f.vx, f.vy) > 1) f.ghosts.push({ x: f.x, y: f.y, life: 8, dir: dirFromAngle(f.ang), pose: 'walk' });
    if (blink) ctx.globalAlpha = 0.45;
    if (f.down) {
      ctx.save(); ctx.translate(f.x, f.y - 8); ctx.rotate(flip ? -Math.PI / 2 : Math.PI / 2);
      Doll.draw(ctx, f.look, 0, 34, 'S', 'hurt', 0, f.scale, '', false); ctx.restore();
      for (let i = 0; i < 3; i++) { const aa = t * 0.09 + i * 2.09; this.starAt(f.x + Math.cos(aa) * 18, f.y - 30 + Math.sin(aa) * 6); }
    } else {
      Doll.draw(ctx, f.look, f.x, f.y + bob, dir, pose, ph, f.scale, mode, flip);
    }
    ctx.globalAlpha = 1;
    if (f.st === 'dizzy') for (let i = 0; i < 3; i++) { const aa = t * 0.12 + i * 2.09; this.starAt(f.x + Math.cos(aa) * 14, f.y - 78 + Math.sin(aa) * 4); }
    if (f.st === 'frozen') { ctx.font = FONT(12); ctx.textAlign = 'center'; ctx.fillStyle = '#000'; ctx.fillText('!!', f.x + 1, f.y - 81); ctx.fillStyle = '#ffcf3a'; ctx.fillText('!!', f.x, f.y - 82); }
    // telegraph
    if (f.st === 'atk' && f.ph === 'su' && !f.down) {
      const jx = (Math.random() - .5) * 2; ctx.font = FONT(14); ctx.textAlign = 'center';
      ctx.fillStyle = '#000'; ctx.fillText('!', f.x + jx + 2, f.y - 80 + 2); ctx.fillStyle = f.isP ? '#ffe040' : '#ff3a30'; ctx.fillText('!', f.x + jx, f.y - 80);
    }
    if (f.chili && t % 5 === 0) this.fx.push({ k: 'sp', x: f.x + rnd(-10, 10), y: f.y - 40, vx: rnd(-.3, .3), vy: -1.2, life: 14, max: 14, sz: 3, c: pick(['#ff4a3d', '#ffcf3a']), add: true, nograv: true });
    // boss crown marker
    if (f.boss && !f.down) { const img = iconCanvas('crown'); if (img.complete) ctx.drawImage(img, Math.round(f.x - 9), Math.round(f.y - f.scale * 36 - 22), 18, 18); }
  },
  starAt(x, y) { ctx.fillStyle = '#ffe060'; ctx.fillRect(Math.round(x) - 4, Math.round(y) - 1, 8, 2); ctx.fillRect(Math.round(x) - 1, Math.round(y) - 4, 2, 8); ctx.fillStyle = '#fff'; ctx.fillRect(Math.round(x) - 1, Math.round(y) - 1, 2, 2); },
  drawFx() {
    for (const f of this.fx) {
      const a = f.life / f.max;
      if (f.k === 'dust') { ctx.globalAlpha = a * 0.5; ctx.fillStyle = '#d8d0c0'; ctx.beginPath(); ctx.arc(f.x, f.y, f.r, 0, 7); ctx.fill(); continue; }
      if (f.k === 'sw') {
        const o = f.owner; const cx = o ? o.x : f.x, cy = o ? o.y - 24 : f.y;
        ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = a * 0.9; ctx.strokeStyle = f.col; ctx.lineCap = 'round';
        const prog = 1 - a; const start = f.full ? f.a + prog * 6.28 - 2 : f.a - f.arc + prog * f.arc * 0.5, end = f.full ? f.a + prog * 6.28 : f.a + f.arc * (0.2 + prog * 0.8);
        for (let k = 0; k < 3; k++) { ctx.lineWidth = (6 - k * 2) * a + 1; ctx.beginPath(); ctx.arc(cx, cy, f.r - k * 5, start, end); ctx.stroke(); }
        ctx.globalCompositeOperation = 'source-over'; continue;
      }
      if (f.k === 'star') {
        ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = a; ctx.fillStyle = f.col;
        const r = f.r * (1.2 - a * 0.6); ctx.save(); ctx.translate(f.x, f.y); ctx.rotate(f.a);
        ctx.beginPath(); for (let k = 0; k < 16; k++) { const rr = k % 2 ? r * 0.32 : r; const aa = k / 16 * 6.28; ctx.lineTo(Math.cos(aa) * rr, Math.sin(aa) * rr); } ctx.closePath(); ctx.fill(); ctx.restore();
        ctx.globalCompositeOperation = 'source-over'; continue;
      }
      if (f.k === 'streak') { ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = a; ctx.strokeStyle = f.c; ctx.lineWidth = 1 + a * 1.6; ctx.beginPath(); ctx.moveTo(f.x, f.y); ctx.lineTo(f.x - f.vx * 2.2, f.y - f.vy * 2.2); ctx.stroke(); ctx.globalCompositeOperation = 'source-over'; continue; }
      if (f.k === 'ring') { ctx.globalAlpha = a; ctx.strokeStyle = '#fff'; ctx.lineWidth = 2 * a + 0.5; ctx.beginPath(); ctx.arc(f.x, f.y, lerp(f.r1, f.r0, a), 0, 7); ctx.stroke(); continue; }
      if (f.k === 'sp') { if (f.nograv) { f.vy *= 1; } if (f.add) ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = a; ctx.fillStyle = f.c; ctx.fillRect(Math.round(f.x - f.sz / 2), Math.round(f.y - f.sz / 2), f.sz, f.sz); ctx.globalCompositeOperation = 'source-over'; }
    }
    ctx.globalAlpha = 1;
  },
  drawTexts() {
    ctx.textAlign = 'center';
    for (const x of this.texts) {
      const a = Math.min(1, x.life / 14), pop = x.life > x.max - 6 ? 1 + (x.life - (x.max - 6)) * 0.08 : 1;
      ctx.save(); ctx.globalAlpha = a; ctx.translate(Math.round(x.x), Math.round(x.y)); if (x.rot) ctx.rotate(x.rot); ctx.scale(x.sc * pop * 0.5, x.sc * pop * 0.5);
      ctx.font = FONT(x.comic ? 22 : 16);
      ctx.fillStyle = '#000'; [[-2, 0], [2, 0], [0, -2], [0, 2], [2, 2]].forEach(([ox, oy]) => ctx.fillText(x.txt, ox, oy));
      ctx.fillStyle = x.col; ctx.fillText(x.txt, 0, 0);
      ctx.restore();
    }
  },
  drawBanners() {
    for (const b of this.bans) {
      const k = b.t / b.dur; const sc = b.t < 8 ? easeOutBack(b.t / 8) : 1; const a = k > 0.75 ? (1 - k) / 0.25 : 1;
      ctx.save(); ctx.globalAlpha = a; ctx.translate(W / 2, H * 0.3); ctx.scale(sc, sc); outlineText(b.txt, 0, 0, b.size, b.col); ctx.restore();
    }
    if (this.phase === 'intro') {
      ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.fillRect(0, 0, W, H);
      if (this.pt < 50) {
        const k = Math.min(1, this.pt / 10);
        ctx.save(); ctx.translate(W / 2 + (1 - easeOut(k)) * -300, H * 0.33);
        outlineText(this.cfg.rounds > 1 ? 'RUNDE ' + this.round : (this.cfg.title || 'KAMPF'), 0, 0, 22, '#ffcf3a'); ctx.restore();
        ctx.save(); ctx.translate(W / 2 + (1 - easeOut(k)) * 300, H * 0.33 + 34); outlineText('VS ' + this.cfg.opp.name, 0, 0, 10, '#ffffff'); ctx.restore();
      } else if (this.pt < 140) {
        const n = 3 - Math.floor((this.pt - 50) / 30), ph = (this.pt - 50) % 30, sc = 1 + Math.max(0, 8 - ph) / 8 * 0.9;
        ctx.save(); ctx.translate(W / 2, H * 0.35); ctx.scale(sc, sc); outlineText(String(n), 0, 0, 48, '#ffffff'); ctx.restore();
      }
    }
    if (this.phase === 'ko' && this.pt > 6) {
      const k = Math.min(1, (this.pt - 6) / 14), sc = easeOutBack(k) * 1.1;
      ctx.save(); ctx.translate(W / 2 + (Math.random() - .5) * (this.pt < 30 ? 6 : 0), H * 0.32); ctx.rotate(-0.08); ctx.scale(sc, sc);
      outlineText('K.O.!', 0, 0, 52, '#ff3a30', '#000', 4); ctx.restore();
    }
    if (this.phase === 'roundEnd' && this.pt > 10) {
      const w = this.roundWinner, txt = w === 0 ? 'GEWONNEN!' : w === 1 ? 'VERLOREN' : 'UNENTSCHIEDEN';
      ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.fillRect(0, H * 0.27, W, 70);
      outlineText(txt, W / 2, H * 0.27 + 46, 22, w === 0 ? '#5be36a' : w === 1 ? '#ff5a4d' : '#ffffff');
    }
  },
  drawHUD() {
    const p = this.p, e = this.e, top = SAFE_TOP + 8;
    const g = ctx.createLinearGradient(0, 0, 0, top + 120); g.addColorStop(0, 'rgba(6,6,10,0.85)'); g.addColorStop(1, 'rgba(6,6,10,0)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, top + 120);
    const pw = 150;
    this.portrait(8, top, p.look, false, p);
    this.portrait(W - 8 - 46, top, e.look, true, e);
    hpBar(60, top + 4, pw, p, false); hpBar(W - 60 - pw, top + 4, pw, e, true);
    powBar(60, top + 24, pw - 30, p, false); powBar(W - 60 - (pw - 30), top + 24, pw - 30, e, true);
    // stamina
    const sw = pw - 30; ctx.fillStyle = '#000'; ctx.fillRect(59, top + 34, sw + 2, 6);
    ctx.fillStyle = this.flashSta > 0 && (t >> 2) % 2 ? '#ff4a3d' : '#1a2a20'; ctx.fillRect(60, top + 35, sw, 4);
    ctx.fillStyle = p.sta >= 25 ? '#5be36a' : '#c8a030'; ctx.fillRect(60, top + 35, sw * p.sta / 100, 4);
    ctx.font = FONT(8); ctx.textAlign = 'left'; ctx.fillStyle = '#8ec8ff'; shadowText(p.name, 60, top + 54);
    ctx.textAlign = 'right'; ctx.fillStyle = e.boss ? '#ffcf3a' : '#ff9a9a'; shadowText(e.name, W - 60, top + 54);
    // timer
    const tx = W / 2;
    ctx.fillStyle = '#000'; ctx.fillRect(tx - 27, top - 2, 54, 36); ctx.fillStyle = '#16161e'; ctx.fillRect(tx - 25, top, 50, 32); ctx.fillStyle = '#26262f'; ctx.fillRect(tx - 25, top, 50, 2);
    const sec = this.tut ? '∞' : String(Math.max(0, Math.ceil(this.timer / 60)));
    ctx.font = FONT(16); ctx.textAlign = 'center'; ctx.fillStyle = (!this.tut && this.timer < 600 && (t >> 3) % 2) ? '#ff5a4d' : '#f2efe6'; ctx.fillText(sec, tx, top + 25);
    // round pips
    const need = this.cfg.rounds || 1;
    if (need > 1) for (let s = 0; s < 2; s++) for (let i = 0; i < need; i++) { const bx = s === 0 ? tx - 36 - i * 12 : tx + 36 + i * 12; ctx.fillStyle = '#000'; ctx.fillRect(bx - 5, top + 40, 10, 10); ctx.fillStyle = i < this.wins[s] ? '#ffcf3a' : '#2a2a34'; ctx.fillRect(bx - 4, top + 41, 8, 8); }
    // pause
    const pb = PAUSE_BTN; ctx.fillStyle = 'rgba(0,0,0,0.5)'; ctx.fillRect(pb.x - 14, pb.y - 12, 28, 24); const pi = iconCanvas('pause'); if (pi.complete) ctx.drawImage(pi, pb.x - 9, pb.y - 9, 18, 18);
    // items
    this.loadout.forEach((it, i) => {
      const s = ITEM_SLOTS[i]; const used = it.used;
      ctx.fillStyle = '#000'; ctx.beginPath(); ctx.arc(s.x, s.y, s.r + 2, 0, 7); ctx.fill();
      ctx.fillStyle = used ? '#15151b' : '#26262f'; ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, 7); ctx.fill();
      ctx.strokeStyle = used ? '#2a2a34' : (t >> 4) % 2 ? '#ffcf3a' : '#c4861a'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, 7); ctx.stroke();
      const im = iconCanvas(ITEMS[it.id].icon); ctx.globalAlpha = used ? 0.25 : 1; if (im.complete) ctx.drawImage(im, s.x - 12, s.y - 12, 24, 24); ctx.globalAlpha = 1;
    });
    // buffs
    let bx = 26 + this.loadout.length * 46 + 6;
    const buff = (icon, k, col) => { const im = iconCanvas(icon); if (im.complete) ctx.drawImage(im, bx - 9, SAFE_TOP + 95, 18, 18); if (k !== null) { ctx.fillStyle = '#000'; ctx.fillRect(bx - 10, SAFE_TOP + 116, 20, 4); ctx.fillStyle = col; ctx.fillRect(bx - 9, SAFE_TOP + 117, 18 * k, 2); } bx += 26; };
    if (p.speedT > 0) buff('cola', p.speedT / 360, '#3fa9ff'); if (p.armorT > 0) buff('schoner', p.armorT / 480, '#7ae8ff'); if (p.chili) buff('chili', null);
    // combo
    if (p.combo >= 2 && p.comboT > 0) {
      const pop = 1 + p.comboPop / 10 * 0.5;
      ctx.save(); ctx.translate(W - 70, H * 0.36); ctx.rotate(-0.12); ctx.scale(pop, pop);
      outlineText(String(p.combo), 0, 0, 34, p.combo >= 6 ? '#ff4a3d' : p.combo >= 4 ? '#ff8a1f' : '#ffcf3a'); outlineText('KOMBO', 0, 20, 9, '#ffffff');
      ctx.restore();
    }
  },
  portrait(x, y, L, flip, f) {
    const pc = Doll.portrait(L).cvs;
    ctx.fillStyle = '#000'; ctx.fillRect(x - 2, y - 2, 50, 46);
    ctx.fillStyle = f.isP ? '#1c2a44' : (f.boss ? '#44241c' : '#3a1c22'); ctx.fillRect(x, y, 46, 42);
    ctx.save(); if (flip) { ctx.translate(x + 46, y); ctx.scale(-1, 1); ctx.drawImage(pc, 1, 2, 44, 40); } else ctx.drawImage(pc, x + 1, y + 2, 44, 40); ctx.restore();
    if (f.hp < f.maxHp * 0.25 && (t >> 3) % 2) { ctx.fillStyle = 'rgba(255,40,40,0.3)'; ctx.fillRect(x, y, 46, 42); }
    ctx.strokeStyle = f.isP ? '#3fa9ff' : '#ff4a3d'; ctx.lineWidth = 2; ctx.strokeRect(x - 1, y - 1, 48, 44);
  },
  drawControls() {
    // joystick
    const jx = JOY.active ? JOY.cx : JOY.rx, jy = JOY.active ? JOY.cy : JOY.ry;
    ctx.globalAlpha = JOY.active ? 0.9 : 0.5;
    ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.beginPath(); ctx.arc(jx, jy, JOY.R, 0, 7); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.25)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(jx, jy, JOY.R, 0, 7); ctx.stroke();
    for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2; ctx.fillStyle = 'rgba(255,255,255,0.3)'; ctx.beginPath(); ctx.moveTo(jx + Math.cos(a) * (JOY.R - 6), jy + Math.sin(a) * (JOY.R - 6)); ctx.lineTo(jx + Math.cos(a + 0.18) * (JOY.R - 14), jy + Math.sin(a + 0.18) * (JOY.R - 14)); ctx.lineTo(jx + Math.cos(a - 0.18) * (JOY.R - 14), jy + Math.sin(a - 0.18) * (JOY.R - 14)); ctx.fill(); }
    const kx = JOY.active ? JOY.kx : jx, ky = JOY.active ? JOY.ky : jy;
    const kg = ctx.createRadialGradient(kx - 6, ky - 6, 2, kx, ky, 26); kg.addColorStop(0, '#7ab0ff'); kg.addColorStop(1, '#22427a');
    ctx.fillStyle = kg; ctx.beginPath(); ctx.arc(kx, ky, 25, 0, 7); ctx.fill(); ctx.strokeStyle = '#0a1428'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(kx, ky, 25, 0, 7); ctx.stroke();
    ctx.globalAlpha = 1;
    const p = this.p;
    const btn = (b, id, enabled, ready, k) => {
      const pr = PTR_BTN[id] > 0;
      const y = b.y + (pr ? 3 : 0);
      ctx.globalAlpha = enabled ? 1 : 0.45;
      ctx.fillStyle = '#000'; ctx.beginPath(); ctx.arc(b.x, b.y + 5, b.r + 2, 0, 7); ctx.fill();
      ctx.fillStyle = b.dk; ctx.beginPath(); ctx.arc(b.x, b.y + 4, b.r, 0, 7); ctx.fill();
      const g = ctx.createRadialGradient(b.x - b.r * .35, y - b.r * .35, 2, b.x, y, b.r); g.addColorStop(0, shade(b.col, 0.35)); g.addColorStop(1, b.col);
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(b.x, y, b.r, 0, 7); ctx.fill();
      ctx.strokeStyle = '#000'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(b.x, y, b.r, 0, 7); ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,0.45)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(b.x, y, b.r - 4, -2.6, -1.2); ctx.stroke();
      const im = iconCanvas(b.icon); const s = Math.round(b.r * 0.95); if (im.complete) ctx.drawImage(im, Math.round(b.x - s / 2), Math.round(y - s / 2), s, s);
      if (k !== undefined && k < 1) { ctx.strokeStyle = 'rgba(0,0,0,0.6)'; ctx.lineWidth = 6; ctx.beginPath(); ctx.arc(b.x, y, b.r - 3, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (1 - k), false); ctx.stroke(); }
      if (ready) { ctx.strokeStyle = `rgba(255,255,255,${0.5 + Math.sin(t * 0.2) * 0.4})`; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(b.x, y, b.r + 5 + Math.sin(t * 0.2) * 2, 0, 7); ctx.stroke(); }
      ctx.globalAlpha = 1;
    };
    const busy = p.st !== 'idle';
    btn(BTN.punch, 'punch', !busy || p.st === 'atk');
    btn(BTN.kick, 'kick', !busy || p.st === 'atk');
    btn(BTN.dodge, 'dodge', p.sta >= 25, false, p.sta / 100);
    btn(BTN.special, 'special', p.pow >= 100, p.pow >= 100, p.pow / 100);
  },
  drawTut() {
    const T = this.tut; const s = this.TUT[T.step]; if (!s) return;
    const y = SAFE_TOP + 140, w = W - 40;
    ctx.fillStyle = 'rgba(0,0,0,0.78)'; ctx.fillRect(20, y, w, 70); ctx.strokeStyle = '#ffcf3a'; ctx.lineWidth = 2; ctx.strokeRect(20, y, w, 70);
    ctx.font = FONT(7); ctx.textAlign = 'left'; ctx.fillStyle = '#ffcf3a'; ctx.fillText('TUTORIAL ' + (T.step + 1) + '/6', 32, y + 16);
    ctx.font = FONT(9); ctx.fillStyle = '#fff'; wrapText(s.txt, 32, y + 34, w - 24, 14);
    const pulse = 6 + Math.sin(t * 0.2) * 4;
    let c = null; if (s.ctl === 'joy') c = { x: JOY.rx, y: JOY.ry, r: JOY.R }; else if (s.ctl) c = BTN[s.ctl];
    if (c) { ctx.strokeStyle = '#ffcf3a'; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(c.x, c.y, c.r + pulse, 0, 7); ctx.stroke(); ctx.font = FONT(14); ctx.textAlign = 'center'; ctx.fillStyle = '#ffcf3a'; ctx.fillText('▼', c.x, c.y - c.r - 14 - pulse); }
  },
};
const PTR_BTN = { punch: 0, kick: 0, dodge: 0, special: 0 };

/* ═══ HUD helpers ═══ */
function hpBar(x, y, w, f, rtl) {
  const h = 16, k = f.hp / f.maxHp, dk = f.dispHp / f.maxHp;
  ctx.fillStyle = '#000'; ctx.fillRect(x - 2, y - 2, w + 4, h + 4); ctx.fillStyle = '#1a1018'; ctx.fillRect(x, y, w, h);
  const gw = Math.round(w * dk), hw = Math.round(w * k);
  ctx.fillStyle = '#ffffff'; if (rtl) ctx.fillRect(x + w - gw, y, gw, h); else ctx.fillRect(x, y, gw, h);
  const low = k < 0.25;
  const c1 = f.isP ? (low ? '#ff6a3d' : '#3fdc6a') : (low ? '#ff6a3d' : '#ffb03a'), c2 = f.isP ? (low ? '#c02a1a' : '#1a9a4a') : (low ? '#c02a1a' : '#d0701a');
  const g = ctx.createLinearGradient(0, y, 0, y + h); g.addColorStop(0, c1); g.addColorStop(1, c2); ctx.fillStyle = g;
  if (rtl) ctx.fillRect(x + w - hw, y, hw, h); else ctx.fillRect(x, y, hw, h);
  ctx.fillStyle = 'rgba(255,255,255,0.3)'; if (rtl) ctx.fillRect(x + w - hw, y + 2, hw, 3); else ctx.fillRect(x, y + 2, hw, 3);
  ctx.fillStyle = 'rgba(0,0,0,0.25)'; for (let i = 1; i < 10; i++) ctx.fillRect(x + Math.round(w * i / 10), y, 1, h);
  ctx.font = FONT(7); ctx.textAlign = rtl ? 'left' : 'right'; ctx.fillStyle = '#fff'; shadowText(Math.ceil(f.hp) + '', rtl ? x + 4 : x + w - 4, y + 12);
}
function powBar(x, y, w, f, rtl) {
  const h = 7, k = f.pow / 100, full = k >= 1;
  ctx.fillStyle = '#000'; ctx.fillRect(x - 1, y - 1, w + 2, h + 2); ctx.fillStyle = '#1a1028'; ctx.fillRect(x, y, w, h);
  const fw = Math.round(w * k);
  ctx.fillStyle = full ? ((t >> 2) % 2 ? '#e0b0ff' : '#b56cff') : '#7a3ad0';
  if (rtl) ctx.fillRect(x + w - fw, y, fw, h); else ctx.fillRect(x, y, fw, h);
  ctx.fillStyle = '#000'; for (let i = 1; i < 4; i++) ctx.fillRect(x + Math.round(w * i / 4), y, 2, h);
}
function outlineText(txt, x, y, size, col, oc = '#000', th = 3) {
  ctx.font = FONT(size); ctx.textAlign = 'center';
  ctx.fillStyle = oc; for (let ox = -th; ox <= th; ox += th) for (let oy = -th; oy <= th; oy += th) if (ox || oy) ctx.fillText(txt, x + ox, y + oy);
  ctx.fillText(txt, x + th, y + th + 1);
  ctx.fillStyle = col; ctx.fillText(txt, x, y);
}
function shadowText(txt, x, y) { const c = ctx.fillStyle; ctx.fillStyle = '#000'; ctx.fillText(txt, x + 1, y + 1); ctx.fillStyle = c; ctx.fillText(txt, x, y); }
function wrapText(txt, x, y, maxW, lh) { const words = txt.split(' '); let line = ''; for (const w of words) { const test = line ? line + ' ' + w : w; if (ctx.measureText(test).width > maxW && line) { ctx.fillText(line, x, y); y += lh; line = w; } else line = test; } ctx.fillText(line, x, y); return y; }
function drawCrowdMember(m) {
  const cheer = m.react > 0;
  const bob = cheer ? -Math.abs(Math.sin((m.react + m.bob * 10) * 0.35)) * 5 : Math.sin(t * 0.03 * m.spd + m.bob) * 1;
  const d = m.dir === 'W' ? 'E' : m.dir;
  if (Doll.draw(ctx, m.look, m.x, m.y + bob, d, cheer ? 'cheer' : 'calm', cheer ? ((m.react >> 3) & 1) : ((t >> 6) + (m.bob * 3 | 0)) & 1, m.sc, '', m.dir === 'W', true) === false) return;
  GFX.crowdExtra(m, m.y + bob, cheer);
}


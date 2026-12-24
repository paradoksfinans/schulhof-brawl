/* ═══════════════════════════════════════════════════════════════
   06 MODES & PROGRESSION: coins/xp, achievements, quests, daily,
   career, tournament, marathon, sparring, training minigames
   ═══════════════════════════════════════════════════════════════ */
function addCoins(n) { n = Math.round(n); if (n <= 0) return 0; save.coins += n; save.earned += n; return n; }
let pendingLevelUps = [];
function addXP(n) {
  save.xp += Math.round(n);
  while (save.xp >= xpForLevel(save.level)) {
    save.xp -= xpForLevel(save.level); save.level++;
    const coins = 40 + save.level * 25; addCoins(coins);
    pendingLevelUps.push({ level: save.level, coins, title: titleFor(save.level), newTitle: TITLES.some(x => x[0] === save.level) });
  }
}
function checkAch() {
  const got = [];
  for (const [id, name, desc, coins, cond] of ACH) {
    if (save.ach[id]) continue;
    try { if (cond(save)) { save.ach[id] = true; addCoins(coins); got.push({ id, name, coins }); } } catch (e) { }
  }
  if (got.length) { persist(); got.forEach((a, i) => setTimeout(() => UI.toast('ERFOLG: ' + a.name, '+' + a.coins + ' Münzen', 'medal'), 400 + i * 1600)); }
  return got;
}
/* ── daily quests ── */
function ensureQuests() {
  const d = todayStr();
  if (save.quests.date === d) return;
  const r = mkR(hashStr(d + (save.name || '')));
  const pool = QUEST_POOL.slice(); const list = [];
  while (list.length < 3) { const q = pool.splice(Math.floor(r() * pool.length), 1)[0]; list.push({ id: q[0], txt: q[1], goal: q[2], coins: q[3], prog: 0, done: false, claimed: false }); }
  save.quests = { date: d, list, chest: false }; persist();
}
function questProg(id, n) {
  ensureQuests();
  for (const q of save.quests.list) {
    if (q.id !== id || q.done) continue;
    q.prog = Math.min(q.goal, q.prog + n);
    if (q.prog >= q.goal) { q.done = true; setTimeout(() => UI.toast('AUFGABE ERLEDIGT!', q.txt, 'scroll'), 300); }
  }
}
function questsClaimable() { ensureQuests(); return save.quests.list.filter(q => q.done && !q.claimed).length + (save.quests.list.every(q => q.claimed) && !save.quests.chest ? 1 : 0); }
/* ── daily bonus ── */
function dailyAvailable() { return save.daily.last !== todayStr(); }
function claimDaily() {
  const d = todayStr(); if (save.daily.last === d) return null;
  const consec = save.daily.last && dayDiff(save.daily.last, d) === 1;
  save.daily.day = consec ? (save.daily.day % 7) + 1 : 1;
  save.daily.streak = consec ? (save.daily.streak || 0) + 1 : 1;
  save.daily.best = Math.max(save.daily.best || 0, save.daily.streak);
  save.daily.last = d;
  const [c, item] = DAILY_REWARDS[save.daily.day - 1];
  if (c) addCoins(c); if (item) save.items[item] = (save.items[item] || 0) + 1;
  persist(); checkAch();
  return { day: save.daily.day, coins: c, item };
}

/* ── shared reward computation ── */
function fightRewards(res, opp, kind) {
  const lines = []; let total = 0;
  const add = (label, v) => { v = Math.round(v); if (v > 0) { lines.push([label, v]); total += v; } };
  if (res.won) {
    let base = kind === 'free' ? 15 + opp.tier * 14 : 30 + opp.tier * 32 + opp.rank * 7;
    if (opp.boss && kind !== 'free') base *= 2.5;
    if (kind === 'marathon') base = 14 + opp.tier * 10;
    add('SIEGPRÄMIE', base);
    add('TREFFER x' + res.hits, res.hits);
    add('BESTE KOMBO x' + res.maxCombo, res.maxCombo * 3);
    add('PERFEKT AUSGEWICHEN', res.perfects * 6);
    add('KONTER', res.counters * 3);
    if (res.ko) add('K.O.-BONUS', 15 + opp.tier * 5);
    if (res.flawless) add('UNBERÜHRT!', 40 + opp.tier * 10);
    if (save.streak >= 2) add('SIEGESSERIE x' + save.streak, Math.min(60, save.streak * 6));
  } else add('TROSTPREIS', 10 + opp.tier * 6);
  if (save.upgrades.kleeblatt && total) { const b = Math.round(total * 0.2); lines.push(['GLÜCKSKLEE +20%', b]); total += b; }
  const xp = res.won ? (40 + opp.tier * 22 + opp.rank * 4) * (opp.boss ? 2 : 1) : 15 + opp.tier * 6;
  return { lines, total, xp: Math.round(kind === 'free' ? xp * 0.6 : xp) };
}
function applyFightStats(res) {
  save.rec.fights++;
  if (res.won) { save.rec.wins++; save.streak++; save.rec.bestStreak = Math.max(save.rec.bestStreak, save.streak); if (res.ko) { save.rec.ko++; questProg('ko2', 1); } questProg('win3', 1); if (res.hpPct > 0.7) questProg('hp70', 1); if (res.flawless) save.rec.flawless++; }
  else { save.rec.losses++; save.streak = 0; }
  save.rec.bestCombo = Math.max(save.rec.bestCombo, res.maxCombo);
  save.rec.perfects += res.perfects; save.rec.counters += res.counters; save.rec.specialHits += res.specialHits;
  if (res.specialKO && res.won) save.rec.specialKO++;
}

/* ═══ CAREER ═══ */
const Career = {
  opp() { const def = save.ladder >= 6; return makeOpp(save.tier, def ? 5 : save.ladder, def ? 1 + (save.defenses || 0) * 0.6 : 0); },
  start(loadout) {
    const o = this.opp();
    Game.startFight({ mode: o.boss ? 'boss' : 'career', opp: o, rounds: o.boss ? 2 : 1, time: 60, loadout, title: o.boss ? 'BOSSKAMPF' : 'LIGAKAMPF', onEnd: res => this.end(res, o) });
  },
  end(res, o) {
    applyFightStats(res);
    const rw = fightRewards(res, o, 'career');
    addCoins(rw.total); addXP(rw.xp);
    let promo = false, champ = false, defended = false;
    if (res.won) {
      if (save.ladder < 6) { save.ladder++; if (save.ladder === 6) { if (save.tier < 4) promo = true; else { champ = !save.champion; save.champion = true; } } }
      else { save.defenses = (save.defenses || 0) + 1; defended = true; const b = addCoins(300 + save.defenses * 50); rw.lines.push(['TITEL VERTEIDIGT', b]); rw.total += b; }
    }
    persist(); checkAch();
    UI.result({ res, opp: o, rw, kind: 'career', promo, champ, defended });
  },
  promote() {
    const bonus = 150 + save.tier * 120; addCoins(bonus);
    save.tier = Math.min(4, save.tier + 1); save.ladder = 0; persist(); checkAch();
    return bonus;
  },
};

/* ═══ TOURNAMENT ═══ */
const Tourney = {
  st: null,
  fee(tier) { return 50 + tier * 60; },
  prize(tier) { return Math.round(220 * (tier + 1) * Math.pow(1.3, tier)); },
  start(tier) {
    const fee = this.fee(tier); if (save.coins < fee) return false;
    save.coins -= fee; persist();
    const ents = [{ me: true, name: save.name || 'DU', look: save.look, rating: playerRating() }];
    for (let r = 0; r < 6; r++) { const o = makeOpp(tier, r); ents.push({ opp: o, name: o.name, look: o.look, rating: o.rating }); }
    const nt = tier > 0 ? tier - 1 : 1; const o2 = makeOpp(nt, 4); ents.push({ opp: o2, name: o2.name, look: o2.look, rating: o2.rating });
    // shuffle all but keep player at slot 0
    const rest = ents.slice(1).sort(() => Math.random() - 0.5);
    this.st = { tier, rounds: [[ents[0], ...rest]], round: 0, out: false, won: false };
    return true;
  },
  myOpp() { const R = this.st.rounds[this.st.round]; const i = R.findIndex(e => e.me); return R[i % 2 ? i - 1 : i + 1]; },
  fight(loadout) {
    const e = this.myOpp(); const names = ['VIERTELFINALE', 'HALBFINALE', 'FINALE'];
    Game.startFight({ mode: 'tourney', opp: e.opp, rounds: 1, time: 45, loadout, title: names[this.st.round], onEnd: res => this.end(res, e) });
  },
  end(res, e) {
    applyFightStats(res);
    const S = this.st, R = S.rounds[S.round], next = [];
    for (let i = 0; i < R.length; i += 2) {
      const a = R[i], b = R[i + 1];
      if (a.me || b.me) next.push(res.won ? (a.me ? a : b) : (a.me ? b : a));
      else { const pa = a.rating / (a.rating + b.rating); next.push(Math.random() < pa ? a : b); }
    }
    S.lastRes = res;
    let coins = 0, xp = 0;
    if (!res.won) { S.out = true; coins = [20, 60, 140][S.round] * (S.tier + 1); xp = 20 + S.round * 15; }
    else if (S.round === 2) { S.won = true; coins = this.prize(S.tier); xp = 120 + S.tier * 50; save.trophies[S.tier]++; save.rec.cups++; }
    else { coins = 10 + S.tier * 8 + res.hits; xp = 25 + S.tier * 8; }
    if (save.upgrades.kleeblatt) coins = Math.round(coins * 1.2);
    addCoins(coins); addXP(xp);
    S.rounds.push(next); if (res.won && S.round < 2) S.round++;
    if (!res.won) { let cur = next; while (cur.length > 1) { const nx = []; for (let i = 0; i < cur.length; i += 2) { const a = cur[i], b = cur[i + 1]; nx.push(Math.random() < a.rating / (a.rating + b.rating) ? a : b); } S.rounds.push(nx); cur = nx; } }
    S.lastCoins = coins;
    persist(); checkAch();
    UI.tourneyResult();
  },
};

/* ═══ MARATHON ═══ */
const Marathon = {
  st: null,
  oppFor(n) { const tier = Math.min(4, Math.floor(n / 6)); const extra = Math.max(0, Math.floor(n / 6) - 4); return makeOpp(tier, n % 6, extra * 0.8); },
  start(loadout) { this.st = { n: 0, hp: pMaxHp(), pow: save.upgrades.zweiteluft ? 35 : 0, loadout: loadout.map(id => ({ id, used: false })), coins: 0 }; this.fight(); },
  fight() {
    const S = this.st, o = this.oppFor(S.n);
    const lo = S.loadout.filter(x => !x.used).map(x => x.id);
    Game.startFight({ mode: 'marathon', opp: o, rounds: 1, time: 45, loadout: lo, pHp: S.hp, pPow: S.pow, title: 'GEGNER ' + (S.n + 1), onEnd: res => this.end(res, o) });
    // mark items as used across run via Fight.loadout sync on end
  },
  end(res, o, quit) {
    const S = this.st;
    // sync used items
    const usedIds = Fight.loadout.filter(x => x.used).map(x => x.id);
    usedIds.forEach(id => { const it = S.loadout.find(x => x.id === id && !x.used); if (it) it.used = true; });
    if (!quit) applyFightStats(res);
    if (res.won) {
      S.n++; questProg('marathon5', 1);
      const c = Math.round((12 + S.n * 3) * (save.upgrades.kleeblatt ? 1.2 : 1)); S.coins += c; addCoins(c); addXP(20 + S.n * 4);
      S.hp = Math.min(pMaxHp(), res.pHp + pMaxHp() * 0.3); S.pow = res.pPow;
      persist(); UI.marathonNext();
    } else {
      save.rec.marathonBest = Math.max(save.rec.marathonBest, S.n);
      const entry = { score: S.n, date: todayStr(), name: save.name || 'DU' };
      save.board.push(entry); save.board.sort((a, b) => b.score - a.score); save.board = save.board.slice(0, 8);
      const bonus = Math.round(S.n * S.n * 1.5); addCoins(bonus); S.coins += bonus; addXP(S.n * 10);
      persist(); checkAch(); UI.marathonEnd(S, bonus);
    }
  },
};

/* ═══ SPARRING ═══ */
const Sparring = {
  start(loadout) {
    const o = makeOpp(save.tier, rint(0, 4));
    Game.startFight({ mode: 'free', opp: o, rounds: 1, time: 60, loadout, title: 'SPARRING', onEnd: res => { applyFightStats(res); const rw = fightRewards(res, o, 'free'); addCoins(rw.total); addXP(rw.xp); persist(); checkAch(); UI.result({ res, opp: o, rw, kind: 'free' }); } });
  },
};

/* ═══ TUTORIAL ═══ */
function startTutorial() {
  const o = { tier: 0, rank: 0, boss: false, name: 'TRAINER TOM', trait: 'standard', look: L('#e0a070', '#3a2808', 'kurz', '#e8e8e8', 'trikot', '#2a2f45', 'cap', '#2e5ea8'), hp: 140, dmg: 0.5, spd: 0.8, tech: 1.2, kbRes: 1, skill: 0.1, special: 'wirbel', scale: 2.6 };
  Game.startFight({ mode: 'tutorial', opp: o, rounds: 1, time: 999, loadout: [], title: 'TRAINING', arena: 0, onEnd: res => {
    save.tutorialDone = true; addCoins(100); addXP(40); persist(); checkAch();
    UI.result({ res: Object.assign(res, { won: true }), opp: o, rw: { lines: [['TUTORIAL GESCHAFFT', 100]], total: 100, xp: 40 }, kind: 'tutorial' });
  } });
}

/* ═══ TRAINING MINIGAMES (canvas) ═══ */
const MINI_DEF = {
  kraft: { name: 'SANDSACK', help: 'Tippe, wenn der Zeiger im GRÜNEN Bereich ist!', icon: 'fist' },
  ausdauer: { name: 'SEILSPRINGEN', help: 'Tippe so schnell du kannst!', icon: 'heart' },
  tempo: { name: 'HÜTCHEN-SPRINT', help: 'Tippe die Hütchen an, bevor sie verschwinden!', icon: 'run' },
  technik: { name: 'REFLEX-RING', help: 'Tippe, wenn der Ring den Kreis berührt!', icon: 'target' },
};
const Mini = {
  st: null,
  start(stat) {
    if (trainLeft() <= 0 || save.stats[stat] >= STAT_MAX) return false;
    useTraining(); persist();
    const lvl = save.stats[stat];
    this.st = { stat, t: 0, phase: 'intro', score: 0, max: 1, taps: 0, marks: [], anim: 0, lvl, data: {} };
    const S = this.st;
    if (stat === 'kraft') { S.max = 6; S.data = { pos: 0, spd: 0.055 + lvl * 0.0016, n: 0, bag: 0, bagV: 0 }; }
    if (stat === 'ausdauer') { S.max = 40 + lvl; S.data = { left: 420, jumps: 0, h: 0 }; }
    if (stat === 'tempo') { S.max = 14; S.data = { cones: [], spawned: 0, next: 30, life: Math.max(38, 80 - lvl) }; }
    if (stat === 'technik') { S.max = 6; S.data = { n: 0, r: 0, dur: Math.max(34, 70 - lvl * 0.8), wait: 30 }; }
    Game.mode = 'mini'; Music.play('fight');
    return true;
  },
  tap(x, y) {
    const S = this.st; if (!S) return;
    if (S.phase === 'intro') { if (S.t > 20) { S.phase = 'play'; S.t = 0; } return; }
    if (S.phase === 'done') { if (S.t > 40) this.finish(); return; }
    const D = S.data;
    if (S.stat === 'kraft') {
      const ap = Math.abs(Math.sin(D.pos));
      let res = ap < 0.13 ? 'PERFEKT' : ap < 0.34 ? 'GUT' : 'DANEBEN';
      S.score += res === 'PERFEKT' ? 1 : res === 'GUT' ? 0.5 : 0; S.marks.push(res); D.n++; S.anim = 12;
      D.bagV += res === 'PERFEKT' ? 0.32 : res === 'GUT' ? 0.18 : 0.05;
      res === 'DANEBEN' ? sfx.error() : sfx.hit(res === 'PERFEKT' ? 'kick' : 'punch', 2); if (res === 'PERFEKT') buzz(25);
      D.spd *= 1.07;
      if (D.n >= S.max) this.done();
    } else if (S.stat === 'ausdauer') {
      D.jumps++; S.score = D.jumps; S.anim = 8; if (D.jumps % 2) sfx.step(); else sfx.beep(500 + Math.min(D.jumps, 60) * 8, 0.03, 0.04);
    } else if (S.stat === 'tempo') {
      for (const c of D.cones) { if (c.hit || c.gone) continue; if (dist(x, y, c.x, c.y) < 38) { c.hit = true; S.score++; sfx.coin(); buzz(12); return; } }
      sfx.error();
    } else if (S.stat === 'technik') {
      if (D.wait > 0) return;
      const target = 26, diff = Math.abs(D.r - target);
      const res = diff < 6 ? 'PERFEKT' : diff < 16 ? 'GUT' : 'DANEBEN';
      S.score += res === 'PERFEKT' ? 1 : res === 'GUT' ? 0.5 : 0; S.marks.push(res); D.n++; D.wait = 32; D.last = res;
      res === 'DANEBEN' ? sfx.error() : sfx.perfect();
      if (D.n >= S.max) this.done();
    }
  },
  done() {
    const S = this.st; S.phase = 'done'; S.t = 0;
    const pct = clamp(S.score / S.max, 0, 1); S.pct = pct;
    S.gain = 1 + (pct >= 0.55 ? 1 : 0) + (pct >= 0.88 ? 1 : 0);
    S.xpGain = Math.round(S.gain * statNeed(save.stats[S.stat]) * 0.45); S.lvUp = addStatXp(S.stat, S.xpGain, true); save.rec.trainings++; questProg('train2', 1);
    addXP(15 + S.gain * 5); persist(); checkAch();
    sfx.levelup(); crowdReact(0.8);
  },
  finish() { this.st = null; Game.toMenu('train'); },
  update() {
    const S = this.st; if (!S) return; S.t++; if (S.anim > 0) S.anim--;
    if (S.phase !== 'play') return;
    const D = S.data;
    if (S.stat === 'kraft') { D.pos += D.spd; D.bag += D.bagV; D.bagV *= 0.92; D.bag *= 0.9; }
    if (S.stat === 'ausdauer') { D.left--; if (D.left <= 0) this.done(); }
    if (S.stat === 'tempo') {
      if (--D.next <= 0 && D.spawned < S.max) { D.spawned++; D.next = Math.max(14, 34 - D.spawned * 1.3); D.cones.push({ x: rnd(60, W - 60), y: rnd(H * 0.22, H * 0.72), life: D.life, max: D.life }); }
      D.cones.forEach(c => { if (!c.hit && !c.gone && --c.life <= 0) c.gone = true; });
      if (D.spawned >= S.max && D.cones.every(c => c.hit || c.gone)) this.done();
    }
    if (S.stat === 'technik') {
      if (D.wait > 0) { D.wait--; if (D.wait === 0) D.r = 110; }
      else { D.r -= (110 / D.dur); if (D.r < 0) { S.marks.push('DANEBEN'); D.n++; D.wait = 32; D.last = 'DANEBEN'; sfx.error(); if (D.n >= S.max) this.done(); } }
    }
  },
  render() {
    const S = this.st; if (!S) return;
    const def = MINI_DEF[S.stat];
    ctx.fillStyle = 'rgba(8,8,14,0.6)'; ctx.fillRect(0, 0, W, H);
    const top = SAFE_TOP + 40;
    outlineText(def.name, W / 2, top + 10, 18, '#ffcf3a');
    ctx.font = FONT(9); ctx.textAlign = 'center'; ctx.fillStyle = '#fff'; wrapText(def.help, W / 2, top + 44, W - 60, 16);
    ctx.textAlign = 'center';
    const D = S.data, cx = W / 2;
    if (S.stat === 'kraft') {
      // bag
      const by = H * 0.42;
      ctx.save(); ctx.translate(cx + 62, by - 170); ctx.rotate(Math.sin(D.bag) * 0.4);
      ctx.fillStyle = '#888'; ctx.fillRect(-3, 0, 6, 50);
      ctx.fillStyle = '#140f0d'; ctx.fillRect(-36, 48, 72, 150); ctx.fillStyle = '#a83030'; ctx.fillRect(-32, 52, 64, 142); ctx.fillStyle = '#c84040'; ctx.fillRect(-32, 52, 16, 142); ctx.fillStyle = '#7a1e1e'; ctx.fillRect(-32, 90, 64, 8); ctx.fillRect(-32, 150, 64, 8);
      ctx.restore();
      if (S.anim > 6) { ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = 'rgba(255,240,180,0.6)'; ctx.beginPath(); for (let k = 0; k < 16; k++) { const rr = k % 2 ? 10 : 30, a = k / 16 * 6.28; ctx.lineTo(cx + 28 + Math.cos(a) * rr, by - 70 + Math.sin(a) * rr); } ctx.fill(); ctx.globalCompositeOperation = 'source-over'; }
      ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.beginPath(); ctx.ellipse(cx - 50, by + 42, 40, 10, 0, 0, 7); ctx.fill();
      Doll.draw(ctx, save.look, cx - 50, by + 40, 'E', S.anim > 6 ? 'punchA' : S.anim > 0 ? 'punchW' : 'idle', (t >> 5) & 1, 5.6);
      // meter
      const mw = W - 80, mx = 40, my = H * 0.66;
      ctx.fillStyle = '#000'; ctx.fillRect(mx - 3, my - 3, mw + 6, 40); ctx.fillStyle = '#2a1a1a'; ctx.fillRect(mx, my, mw, 34);
      ctx.fillStyle = '#c8a030'; ctx.fillRect(cx - mw * 0.17, my, mw * 0.34, 34); ctx.fillStyle = '#3fdc6a'; ctx.fillRect(cx - mw * 0.065, my, mw * 0.13, 34);
      if (S.phase === 'play') { const px = cx + Math.sin(D.pos) * (mw / 2 - 6); ctx.fillStyle = '#000'; ctx.fillRect(px - 5, my - 10, 10, 54); ctx.fillStyle = '#fff'; ctx.fillRect(px - 3, my - 8, 6, 50); }
      this.marksRow(my + 70);
    }
    if (S.stat === 'ausdauer') {
      const gy = H * 0.58, jump = S.anim > 0 ? Math.sin(S.anim / 8 * Math.PI) * 30 : 0;
      ctx.strokeStyle = '#f0e0b0'; ctx.lineWidth = 3; ctx.beginPath(); const ry = gy - 80 + Math.cos(t * 0.35) * 70; ctx.moveTo(cx - 44, gy - 70 - jump); ctx.quadraticCurveTo(cx, ry + 30, cx + 44, gy - 70 - jump); ctx.stroke();
      ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.beginPath(); ctx.ellipse(cx, gy + 2, 30, 8, 0, 0, 7); ctx.fill();
      Doll.draw(ctx, save.look, cx, gy - jump, 'S', S.anim > 0 ? 'victory' : 'calm', 0, 5.4);
      outlineText(String(D.jumps), cx, H * 0.68, 30, '#ffffff');
      const k = D.left / 420; ctx.fillStyle = '#000'; ctx.fillRect(38, H * 0.72, W - 76, 16); ctx.fillStyle = k < 0.3 ? '#ff4a3d' : '#3fa9ff'; ctx.fillRect(40, H * 0.72 + 2, (W - 80) * k, 12);
      ctx.font = FONT(8); ctx.fillStyle = '#aaa'; ctx.fillText('ZIEL: ' + S.max, cx, H * 0.72 + 38);
    }
    if (S.stat === 'tempo') {
      for (const c of D.cones) {
        if (c.gone && !c.hit) continue;
        if (c.hit) { c.fade = (c.fade || 0) + 1; if (c.fade > 14) continue; ctx.globalAlpha = 1 - c.fade / 14; }
        const k = c.life / c.max;
        ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.beginPath(); ctx.ellipse(c.x, c.y + 18, 26, 8, 0, 0, 7); ctx.fill();
        ctx.fillStyle = '#140f0d'; ctx.beginPath(); ctx.moveTo(c.x, c.y - 30); ctx.lineTo(c.x + 22, c.y + 18); ctx.lineTo(c.x - 22, c.y + 18); ctx.fill();
        ctx.fillStyle = c.hit ? '#5be36a' : '#ff7a1a'; ctx.beginPath(); ctx.moveTo(c.x, c.y - 26); ctx.lineTo(c.x + 18, c.y + 16); ctx.lineTo(c.x - 18, c.y + 16); ctx.fill();
        ctx.fillStyle = '#fff'; ctx.fillRect(c.x - 9, c.y - 2, 18, 5);
        if (!c.hit) { ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(c.x, c.y - 4, 34, -Math.PI / 2, -Math.PI / 2 + 6.28 * k); ctx.stroke(); }
        ctx.globalAlpha = 1;
      }
      outlineText(S.score + ' / ' + S.max, cx, H * 0.84, 16, '#ffffff');
    }
    if (S.stat === 'technik') {
      const cy = H * 0.48;
      ctx.fillStyle = 'rgba(0,0,0,0.4)'; ctx.beginPath(); ctx.arc(cx, cy, 30, 0, 7); ctx.fill();
      ctx.strokeStyle = '#3fdc6a'; ctx.lineWidth = 8; ctx.beginPath(); ctx.arc(cx, cy, 26, 0, 7); ctx.stroke();
      const im = iconCanvas('target'); if (im.complete) ctx.drawImage(im, cx - 18, cy - 18, 36, 36);
      if (D.wait <= 0 && S.phase === 'play') { ctx.strokeStyle = '#fff'; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(cx, cy, Math.max(1, D.r), 0, 7); ctx.stroke(); }
      if (D.wait > 0 && D.last) outlineText(D.last, cx, cy - 70, 14, D.last === 'PERFEKT' ? '#3fdc6a' : D.last === 'GUT' ? '#ffcf3a' : '#ff5a4d');
      this.marksRow(H * 0.68);
    }
    if (S.phase === 'intro') { ctx.fillStyle = 'rgba(0,0,0,0.55)'; ctx.fillRect(0, H * 0.4, W, 90); outlineText('TIPPE ZUM STARTEN', cx, H * 0.4 + 54, 14, (t >> 4) % 2 ? '#ffffff' : '#ffcf3a'); }
    if (S.phase === 'done') {
      ctx.fillStyle = 'rgba(0,0,0,0.72)'; ctx.fillRect(0, H * 0.3, W, 230);
      const stars = S.gain; for (let i = 0; i < 3; i++) { const im = iconCanvas('star'); ctx.globalAlpha = i < stars ? 1 : 0.2; const sc = i < stars && S.t < 20 + i * 8 ? 1 + Math.max(0, (20 + i * 8 - S.t)) / 10 : 1; if (im.complete) ctx.drawImage(im, cx - 90 + i * 60 - 22 * sc + 22, H * 0.3 + 30 - 22 * sc + 22, 44 * sc, 44 * sc); }
      ctx.globalAlpha = 1;
      outlineText('+' + S.xpGain + ' ' + STAT_LABEL[S.stat] + '-EP', cx, H * 0.3 + 120, 16, '#5be36a');
      ctx.font = FONT(9); ctx.fillStyle = '#ccc'; ctx.fillText((S.lvUp ? 'STUFE ' + save.stats[S.stat] + ' ERREICHT!' : STAT_LABEL[S.stat] + ' STUFE ' + save.stats[S.stat]), cx, H * 0.3 + 150);
      if (S.t > 40) { ctx.fillStyle = (t >> 4) % 2 ? '#fff' : '#ffcf3a'; ctx.fillText('TIPPE ZUM FORTFAHREN', cx, H * 0.3 + 200); }
    }
  },
  marksRow(y) {
    const S = this.st; const n = S.max; const w = 34;
    for (let i = 0; i < n; i++) { const m = S.marks[i]; const x = W / 2 - (n - 1) * w / 2 + i * w; ctx.fillStyle = '#000'; ctx.fillRect(x - 12, y - 12, 24, 24); ctx.fillStyle = !m ? '#26262e' : m === 'PERFEKT' ? '#3fdc6a' : m === 'GUT' ? '#ffcf3a' : '#a03030'; ctx.fillRect(x - 10, y - 10, 20, 20); }
  },
};
const STAT_LABEL = { kraft: 'KRAFT', ausdauer: 'AUSDAUER', tempo: 'TEMPO', technik: 'TECHNIK' };
const STAT_DESC = {
  kraft: () => 'Schaden x' + pDmgM().toFixed(2).replace('.', ','),
  ausdauer: () => 'Max HP ' + pMaxHp() + ' • Ausdauer +',
  tempo: () => 'Laufen +' + Math.round((pSpd() - 1) * 100) + '%',
  technik: () => 'Angriffe ' + Math.round((1 - pTech()) * 100) + '% schneller',
};

/* ═══ FRIEND CHALLENGE (code based, no server) ═══ */
const FCODE_CATS = ['hairStyle', 'hair', 'topStyle', 'top', 'pants', 'skin', 'acc'];
function myFighterCode() {
  const idx = FCODE_CATS.map(c => Math.max(0, COSM[c].findIndex(x => x[0] === save.look[c])).toString(16)).join('');
  const st = ['kraft', 'ausdauer', 'tempo', 'technik'].map(k => save.stats[k].toString(36).padStart(2, '0')).join('');
  const sp = Object.keys(SPECIALS).indexOf(save.specials.eq);
  return 'SB-' + idx + st + Math.min(1295, save.level).toString(36).padStart(2, '0') + sp + '-' + (save.name || 'KAEMPFER').replace(/[^A-Z0-9ÄÖÜ]/g, '').slice(0, 10);
}
function parseFighterCode(code) {
  const m = String(code).trim().toUpperCase().match(/SB-([0-9A-F]{7})([0-9A-Z]{8})([0-9A-Z]{2})([0-9])-([A-Z0-9ÄÖÜ]{1,10})/);
  if (!m) return null;
  const look = { shoes: '#4a2c16' };
  for (let i = 0; i < 7; i++) { const c = FCODE_CATS[i], e = COSM[c][parseInt(m[1][i], 16)]; if (!e) return null; look[c] = e[0]; }
  if (!COSM.acc.find(a => a[0] === look.acc)) look.acc = 'none';
  const st = {}; ['kraft', 'ausdauer', 'tempo', 'technik'].forEach((k, i) => st[k] = clamp(parseInt(m[2].slice(i * 2, i * 2 + 2), 36) || 1, 1, STAT_MAX));
  const lvl = clamp(parseInt(m[3], 36) || 1, 1, 999), sp = Object.keys(SPECIALS)[+m[4]] || 'wirbel';
  const o = {
    id: 'friend_' + m[0], tier: Math.min(4, Math.floor(lvl / 9)), rank: 3, boss: false, friend: true, name: m[5], nick: 'LV ' + lvl, trait: 'standard', look,
    line: 'Du hast meinen Code? Dann zeig mal, was du drauf hast!',
    hp: 100 + (st.ausdauer - 1) * 7, dmg: 1 + (st.kraft - 1) * 0.045, spd: 1 + (st.tempo - 1) * 0.012, tech: Math.max(0.68, 1 - (st.technik - 1) * 0.0068), kbRes: 1,
    skill: clamp(0.4 + lvl * 0.012, 0.4, 0.92), special: sp, scale: 2.6,
  };
  o.rating = oppRating(o); return o;
}
const Friend = {
  start(o, loadout) {
    Game.startFight({ mode: 'friend', opp: o, rounds: 2, time: 60, loadout, title: 'HERAUSFORDERUNG', arena: o.tier, onEnd: res => {
      applyFightStats(res);
      const key = todayStr() + o.name; save.friendWins = save.friendWins || {};
      let coins = 0; if (res.won && !save.friendWins[key]) { coins = 60 + o.tier * 30; save.friendWins[key] = 1; }
      const lines = coins ? [['SIEG GEGEN FREUND', coins]] : res.won ? [['(HEUTE SCHON BELOHNT)', 0]] : [['NÄCHSTES MAL!', 0]];
      addCoins(coins); addXP(res.won ? 50 : 20); persist(); checkAch();
      UI.result({ res, opp: o, rw: { lines: lines.filter(l => l[1] > 0).length ? lines : [], total: coins, xp: res.won ? 50 : 20 }, kind: 'friend' });
    } });
  },
};


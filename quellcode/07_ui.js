/* ═══════════════════════════════════════════════════════════════
   07 UI: DOM menus, dialogs, VS splash, share cards, toasts
   ═══════════════════════════════════════════════════════════════ */
const $ = s => document.querySelector(s);
function h(tag, attrs, ...kids) {
  const parts = tag.split('.'); const e = document.createElement(parts[0] || 'div');
  if (parts.length > 1) e.className = parts.slice(1).join(' ');
  if (attrs) for (const k in attrs) {
    const v = attrs[k]; if (v === undefined || v === null || v === false) continue;
    if (k === 'tap') tap(e, v); else if (k === 'style') e.style.cssText = v; else if (k === 'html') e.innerHTML = v;
    else if (k === 'text') e.textContent = v; else if (k === 'cls') e.className += ' ' + v; else e.setAttribute(k, v);
  }
  for (const c of kids.flat(3)) if (c !== null && c !== undefined && c !== false) e.append(c.nodeType ? c : document.createTextNode(String(c)));
  return e;
}
function tap(el, fn) {
  let sx = 0, sy = 0, id = null;
  el.addEventListener('pointerdown', e => { id = e.pointerId; sx = e.clientX; sy = e.clientY; el.classList.add('pressed'); initAudio(); });
  el.addEventListener('pointerup', e => { el.classList.remove('pressed'); if (e.pointerId !== id) return; id = null; if (Math.hypot(e.clientX - sx, e.clientY - sy) < 16) fn(e); });
  el.addEventListener('pointercancel', () => { el.classList.remove('pressed'); id = null; });
  el.addEventListener('pointerleave', () => el.classList.remove('pressed'));
}
const ic = (name, style) => h('img.px', { src: iconUrl(name), style, alt: '' });
const coinTxt = n => h('span.row', { style: 'gap:4px;display:inline-flex' }, ic('coin', 'width:14px;height:14px'), fmt(n));
function lookWith(base, cat, id) { const l = Object.assign({}, base); delete l._k; l[cat] = id; return l; }

const UI = {
  tab: 'fight', shopSeg: 'items', styleCat: 'hairStyle', preview: null, lastLoadout: [], modalStack: 0,
  root: null, modal: null,
  init() { this.root = $('#ui'); this.modal = $('#modal'); },
  clear() { this.root.innerHTML = ''; },
  /* ── TITLE ── */
  title() {
    Game.mode = 'menu'; Game.menuView = 'title'; Music.play('menu');
    this.clear();
    const el = h('div.title', { tap: () => { sfx.ui(); this.afterTitle(); } },
      h('div.logo', null, h('div.a', { text: 'SCHULHOF' }), h('div.b', { text: 'BRAWL' }), h('div.c', { text: 'VOM PAUSENHOF ZUR WELTLIGA' })),
      h('div', { style: 'text-align:center' },
        h('div.t12.sh.blink', { text: 'TIPPEN ZUM STARTEN' }),
        save.rec.fights ? h('div.t7.dim', { style: 'margin-top:16px', text: (save.name || '') + ' • LEVEL ' + save.level + ' • ' + LEAGUES[save.tier].name }) : null));
    this.root.append(el);
  },
  afterTitle() {
    if (!save.name) return this.nameDialog(() => this.afterTitle(), true);
    if (!save.tutorialDone) return this.confirm('TUTORIAL', 'Willst du kurz lernen, wie man kämpft? (Dauert 1 Minute, +100 Münzen)', 'LOS GEHT\'S', () => startTutorial(), 'ÜBERSPRINGEN', () => { save.tutorialDone = true; persist(); this.hub('fight'); if (dailyAvailable()) setTimeout(() => this.daily(), 350); });
    this.hub('fight');
    if (dailyAvailable()) setTimeout(() => this.daily(), 350);
  },
  /* ── HUB ── */
  hub(tab) {
    if (tab) this.tab = tab;
    Game.mode = 'menu'; Game.menuView = this.tab; Music.play('menu'); ensureQuests();
    this.clear();
    const hub = h('div.hub', null, this.topbar(), h('div.scroll', { id: 'scroll' }), this.tabbar());
    this.root.append(hub);
    this.renderTab();
  },
  refresh() { if (Game.mode !== 'menu' || !$('#scroll')) return; const st = $('#scroll').scrollTop; const tb = $('.topbar'); tb.replaceWith(this.topbar()); $('.tabbar').replaceWith(this.tabbar()); this.renderTab(); $('#scroll').scrollTop = st; },
  topbar() {
    const need = xpForLevel(save.level);
    const q = questsClaimable();
    return h('div.topbar', null,
      h('div.lvl', { tap: () => this.setTab('profile') },
        h('div.av', null, h('img.px', { src: Doll.portrait(save.look).url })),
        h('div', { style: 'flex:1;min-width:0' }, h('div.lv.sh', { text: 'LV ' + save.level + ' ' + (save.name || '') }), h('div.ti', { text: titleFor(save.level) }), h('div.bar', { style: 'height:6px' }, h('i', { style: `width:${save.xp / need * 100}%;background:var(--blue)` })))),
      h('div.pill', { id: 'coins' }, ic('coin'), fmt(save.coins)),
      h('div.ib', { tap: () => this.daily() }, ic('gift'), dailyAvailable() ? h('div.dot', { text: '!' }) : null),
      h('div.ib', { tap: () => this.quests() }, ic('scroll'), q ? h('div.dot', { text: q }) : null),
      h('div.ib', { tap: () => this.settings() }, ic('gear')));
  },
  tabbar() {
    const tabs = [['fight', 'swords', 'KAMPF'], ['train', 'dumbbell', 'TRAINING'], ['shop', 'shop', 'KIOSK'], ['style', 'shirt', 'STYLE'], ['profile', 'trophy', 'PROFIL']];
    const canTrain = Object.keys(save.stats).some(s => save.coins >= trainCost(s) && save.stats[s] < STAT_MAX);
    return h('div.tabbar', null, tabs.map(([id, icon, label]) => h('div.tab' + (this.tab === id ? '.on' : ''), { tap: () => this.setTab(id) }, ic(icon), label, id === 'train' && canTrain && this.tab !== 'train' ? h('div.dot') : null)));
  },
  setTab(id) { if (this.tab === id) return; sfx.ui(); this.tab = id; this.preview = null; Game.menuView = id; this.hub(); },
  renderTab() {
    const s = $('#scroll'); s.innerHTML = '';
    const f = { fight: this.tabFight, train: this.tabTrain, shop: this.tabShop, style: this.tabStyle, profile: this.tabProfile }[this.tab];
    f.call(this, s);
  },
  /* ── KAMPF ── */
  tabFight(s) {
    const lg = LEAGUES[save.tier], o = Career.opp(), pr = playerRating(), defending = save.ladder >= 6;
    s.append(h('div.stage', null, h('div.chip', null, h('span', { style: 'color:' + lg.col, text: lg.name }), ' • PLATZ ' + (defending ? 1 : 7 - save.ladder))));
    const nodes = [];
    for (let i = 0; i < 6; i++) {
      const op = makeOpp(save.tier, i);
      const done = i < save.ladder, cur = i === save.ladder || (defending && i === 5);
      nodes.push(h('div.node' + (done ? '.done' : '') + (cur ? '.cur' : '') + (i === 5 ? '.boss' : ''), null, done || cur ? h('img.px', { src: Doll.portrait(op.look).url }) : ic(i === 5 ? 'crown' : 'lock', 'width:18px;height:18px;opacity:.5'), done ? h('img.px.ck', { src: iconUrl('check') }) : null));
      if (i < 5) nodes.push(h('div.link' + (i < save.ladder - 1 || (i < save.ladder && i + 1 <= save.ladder) ? '.done' : '')));
    }
    const diffCol = pr >= o.rating * 1.05 ? 'var(--green)' : pr >= o.rating * 0.9 ? 'var(--gold)' : 'var(--red)';
    s.append(h('div.card.hl', null,
      h('div.row', null, h('div', null, h('div.t12.sh', { style: 'color:' + lg.col, text: lg.name }), h('div.t7.dim', { style: 'margin-top:5px', text: lg.sub.toUpperCase() })), h('div.sp'), h('div.t7.dim', { text: 'LIGA ' + (save.tier + 1) + '/5' })),
      h('div.ladder', null, nodes),
      h('div.opp', null, h('div.pic', null, h('img.px', { src: Doll.portrait(o.look, 'idle').url })),
        h('div', { style: 'flex:1;min-width:0' },
          h('div.t7.dim', { text: defending ? 'TITELVERTEIDIGUNG' : o.boss ? 'BOSS DER LIGA' : 'NÄCHSTER GEGNER' }),
          h('div.t10.sh', { style: 'margin:5px 0;color:' + (o.boss ? 'var(--gold)' : '#fff'), text: o.name + (o.nick ? ' "' + o.nick + '"' : '') }),
          h('div.t7.orange', { text: TRAITS[o.trait].label }),
          h('div.vsr', null, 'KRAFT ', h('span', { style: 'color:var(--blue)', text: pr }), ' VS ', h('span', { style: 'color:' + diffCol, text: o.rating })))),
      h('button.btn.gold.big.wide', { style: 'margin-top:12px', tap: () => { sfx.ui(); this.prefight(o, o.boss ? 'BOSSKAMPF' : 'LIGAKAMPF', lo => Career.start(lo)); } }, ic('swords'), defending ? 'TITEL VERTEIDIGEN' : o.boss ? 'BOSS HERAUSFORDERN' : 'KÄMPFEN!')));
    const best = save.rec.marathonBest;
    s.append(h('div.grid2', null,
      h('div.card.mode', { tap: () => { sfx.ui(); this.tourneySelect(); } }, h('img.px.ic', { src: iconUrl('trophy') }), h('div.nm', { text: 'TURNIER' }), h('div.ds', { text: 'K.O.-System mit 8 Kämpfern. Hol dir den Pokal!' })),
      h('div.card.mode', { tap: () => { sfx.ui(); this.marathonIntro(); } }, h('img.px.ic', { src: iconUrl('run') }), h('div.nm', { text: 'MARATHON' }), h('div.ds', { text: 'Endlos-Modus. Rekord: ' + best })),
      h('div.card.mode', { tap: () => { sfx.ui(); this.prefight(null, 'SPARRING', lo => Sparring.start(lo)); } }, h('img.px.ic', { src: iconUrl('fist') }), h('div.nm', { text: 'SPARRING' }), h('div.ds', { text: 'Freier Kampf für Münzen & Aufgaben.' })),
      h('div.card.mode', { tap: () => { sfx.ui(); this.league(); } }, h('img.px.ic', { src: iconUrl('medal') }), h('div.nm', { text: 'TABELLE' }), h('div.ds', { text: 'Wer steht in deiner Liga oben?' }))));
    if (save.streak >= 2) s.append(h('div.card', { style: 'text-align:center' }, h('div.row', { style: 'justify-content:center' }, ic('flame', 'width:24px;height:24px'), h('span.t9.orange', { text: save.streak + ' SIEGE IN FOLGE!' }))));
  },
  /* ── TRAINING ── */
  tabTrain(s) {
    s.append(h('div', { style: 'height:16px' }));
    s.append(h('div.card.hl', null, h('h3', { text: 'TRAINING' }), h('div.t7.dim.lh', { text: 'Spiele ein kurzes Minispiel: Je besser du bist, desto mehr Stufen bekommst du (1 bis 3)!' }), h('div.t9', { style: 'margin-top:10px' }, 'KAMPFKRAFT: ', h('span.blue', { text: playerRating() }))));
    for (const st of ['kraft', 'ausdauer', 'tempo', 'technik']) {
      const lvl = save.stats[st], cost = trainCost(st), max = lvl >= STAT_MAX;
      s.append(h('div.card', null, h('div.stat', null,
        h('div.ic', null, ic(MINI_DEF[st].icon)),
        h('div', null,
          h('div.row', null, h('span.t10', { text: STAT_LABEL[st] }), h('div.sp'), h('span.t8.gold', { text: lvl + '/' + STAT_MAX })),
          h('div.bar', { style: 'margin:8px 0' }, h('i', { style: `width:${lvl / STAT_MAX * 100}%` })),
          h('div.t7.dim', { text: STAT_DESC[st]() + ' • ' + MINI_DEF[st].name }))),
        h('button.btn.gold.wide' + (max || save.coins < cost ? '.dis' : ''), { style: 'margin-top:10px', tap: () => { if (Mini.start(st)) { sfx.ui(); this.clear(); } } }, max ? 'MAXIMUM' : h('span.row', { style: 'gap:6px' }, 'TRAINIEREN ', coinTxt(cost)))));
    }
  },
  /* ── KIOSK ── */
  tabShop(s) {
    s.append(h('div', { style: 'height:14px' }));
    const seg = h('div.seg', null, [['items', 'ITEMS'], ['tech', 'TECHNIKEN'], ['up', 'UPGRADES']].map(([id, l]) => h('div' + (this.shopSeg === id ? '.on' : ''), { tap: () => { sfx.ui(); this.shopSeg = id; this.renderTab(); }, text: l })));
    s.append(seg);
    if (this.shopSeg === 'items') {
      s.append(h('div.t7.lh', { style: 'padding:6px 9px;margin:0 3px 6px;background:rgba(10,10,18,.82)', text: 'Nimm vor jedem Kampf bis zu ' + (save.upgrades.rucksack ? 3 : 2) + ' Items mit. Taktik gewinnt!' }));
      for (const id of ITEM_IDS) {
        const it = ITEMS[id], locked = save.tier < it.tier;
        s.append(h('div.card', null, h('div.shopi', null, h('div.ic', null, ic(it.icon, locked ? 'filter:grayscale(1) brightness(.4)' : '')),
          h('div', null, h('div.t9', { text: it.name }), h('div.t7.dim.lh', { style: 'margin:6px 0', text: it.desc }), h('div.t7.gold', { text: 'IM BESITZ: ' + (save.items[id] || 0) })),
          locked ? h('div.t7.dim', { style: 'text-align:center;width:70px;line-height:1.6', text: 'AB ' + LEAGUES[it.tier].name }) :
            h('button.btn.gold.small' + (save.coins < it.price ? '.dis' : ''), { tap: () => this.buy(it.price, () => { save.items[id] = (save.items[id] || 0) + 1; }) }, coinTxt(it.price)))));
      }
    } else if (this.shopSeg === 'tech') {
      s.append(h('div.t7.dim.lh', { style: 'padding:0 6px 6px', text: 'Spezialangriffe brauchen eine volle POWER-Leiste. Fülle sie durch Treffer und perfektes Ausweichen.' }));
      for (const id in SPECIALS) {
        const sp = SPECIALS[id], own = save.specials.owned.includes(id), eq = save.specials.eq === id, locked = save.tier < sp.tier;
        let btn;
        if (eq) btn = h('div.t8.green', { style: 'width:80px;text-align:center', text: 'AKTIV' });
        else if (own) btn = h('button.btn.blue.small', { tap: () => { sfx.ui(); save.specials.eq = id; persist(); this.renderTab(); } }, 'WÄHLEN');
        else if (locked) btn = h('div.t7.dim', { style: 'text-align:center;width:70px;line-height:1.6', text: 'AB ' + LEAGUES[sp.tier].name });
        else btn = h('button.btn.gold.small' + (save.coins < sp.price ? '.dis' : ''), { tap: () => this.buy(sp.price, () => { save.specials.owned.push(id); save.specials.eq = id; }) }, coinTxt(sp.price));
        s.append(h('div.card' + (eq ? '.hl' : ''), null, h('div.shopi', null, h('div.ic', null, ic(sp.icon)), h('div', null, h('div.t9', { text: sp.name }), h('div.t7.dim.lh', { style: 'margin-top:6px', text: sp.desc })), btn)));
      }
    } else {
      for (const id in UPGRADES) {
        const u = UPGRADES[id], own = save.upgrades[id];
        s.append(h('div.card', null, h('div.shopi', null, h('div.ic', null, ic(u.icon)), h('div', null, h('div.t9', { text: u.name }), h('div.t7.dim.lh', { style: 'margin-top:6px', text: u.desc })),
          own ? h('div.t8.green', { style: 'width:70px;text-align:center', text: 'GEKAUFT' }) : h('button.btn.gold.small' + (save.coins < u.price ? '.dis' : ''), { tap: () => this.buy(u.price, () => { save.upgrades[id] = true; }) }, coinTxt(u.price)))));
      }
    }
  },
  buy(price, fn) {
    if (save.coins < price) { sfx.error(); return; }
    save.coins -= price; fn(); persist(); sfx.coin(); buzz(15); checkAch(); this.refresh();
  },
  /* ── STYLE ── */
  tabStyle(s) {
    s.append(h('div.stage', { style: 'height:36vh' }));
    const cats = Object.keys(COSM);
    s.append(h('div.chips', null, cats.map(c => h('div' + (this.styleCat === c ? '.on' : ''), { tap: () => { sfx.ui(); this.styleCat = c; this.preview = null; this.renderTab(); }, text: COSM_LABEL[c] }))));
    const cat = this.styleCat, cur = (this.preview || save.look)[cat];
    const tiles = h('div.tiles');
    for (const [id, label, price, req] of COSM[cat]) {
      const own = cosmOwned(cat, id), locked = !own && cosmLocked(cat, id), equipped = save.look[cat] === id, sel = this.preview && cur === id && !equipped;
      let vis;
      if (cat === 'hairStyle' || cat === 'acc' || cat === 'skin' || cat === 'hair') vis = h('img.px.pt', { src: Doll.portrait(lookWith(save.look, cat, id)).url });
      else if (cat === 'topStyle' || cat === 'top' || cat === 'pants') vis = h('img.px', { style: 'width:52%;height:auto', src: Doll.fullUrl(lookWith(save.look, cat, id)) });
      tiles.append(h('div.tile' + (equipped ? '.on' : '') + (sel ? '.sel' : ''), { tap: () => this.styleTap(cat, id, own, locked, price, req) },
        vis, h('div', { text: label }), locked ? h('img.px.lk', { src: iconUrl('lock') }) : (!own ? h('div.pr', null, ic('coin'), fmt(price)) : null)));
    }
    s.append(h('div.card', { style: 'padding:8px' }, tiles));
    if (this.preview) {
      const id = this.preview[cat], def = COSM[cat].find(c => c[0] === id);
      s.append(h('div.buybar.card.hl', null, h('div.row', null, h('div.t8', { text: def[1] }), h('div.sp'),
        h('button.btn.dark.small', { tap: () => { sfx.back(); this.preview = null; this.renderTab(); } }, 'ZURÜCK'),
        h('button.btn.gold.small' + (save.coins < def[2] ? '.dis' : ''), { tap: () => this.buy(def[2], () => { (save.owned[cat] = save.owned[cat] || []).push(id); save.look[cat] = id; delete save.look._k; save.rec.styleBuys++; this.preview = null; Game.cheer = 60; }) }, 'KAUFEN ', coinTxt(def[2])))));
    }
  },
  styleTap(cat, id, own, locked, price, req) {
    if (locked) { sfx.error(); const a = ACH.find(x => x[0] === req); this.toast('GESPERRT', a ? 'Erfolg: ' + a[1] : 'Noch nicht verfügbar', 'lock'); return; }
    sfx.ui();
    if (own) { save.look[cat] = id; delete save.look._k; this.preview = null; persist(); Game.cheer = 30; }
    else { this.preview = lookWith(save.look, cat, id); }
    this.refresh();
  },
  /* ── PROFIL ── */
  tabProfile(s) {
    s.append(h('div', { style: 'height:14px' }));
    const need = xpForLevel(save.level);
    s.append(h('div.card.hl', null, h('div.row', { style: 'gap:12px' },
      h('div', { style: 'width:72px;height:68px;background:#1c2a44;box-shadow:0 0 0 3px #000,0 0 0 5px var(--blue);flex:none' }, h('img.px', { style: 'width:72px;height:66px', src: Doll.portrait(save.look).url })),
      h('div', { style: 'flex:1;min-width:0' },
        h('div.row', null, h('div.t12.sh', { text: save.name || 'DU' }), h('img.px', { src: iconUrl('gear'), style: 'width:16px;height:16px', tap: () => this.nameDialog(() => this.refresh()) })),
        h('div.t7.gold', { style: 'margin:7px 0', text: titleFor(save.level) }),
        h('div.t8', { text: 'LEVEL ' + save.level }),
        h('div.bar', { style: 'margin-top:6px' }, h('i', { style: `width:${save.xp / need * 100}%;background:var(--blue)` })),
        h('div.t7.dim', { style: 'margin-top:5px', text: save.xp + ' / ' + need + ' XP' }))),
      h('button.btn.purple.wide', { style: 'margin-top:12px', tap: () => { sfx.ui(); shareCard('profile'); } }, ic('share'), 'PROFIL TEILEN')));
    s.append(h('div.card', null, h('h3', { text: 'FREUNDE HERAUSFORDERN' }), h('div.t7.dim.lh', { text: 'Teile deinen Kämpfer-Code. Deine Freunde kämpfen dann gegen DEINEN Kämpfer – mit deinen Werten und deinem Style!' }),
      h('div.t8.gold', { style: 'margin:10px 0;word-break:break-all;line-height:1.6;background:#000;padding:8px;box-shadow:0 0 0 2px #2a2a38;-webkit-user-select:text;user-select:text', text: myFighterCode() }),
      h('div.row', null, h('button.btn.purple', { style: 'flex:1', tap: () => { sfx.ui(); shareCode(); } }, ic('share'), 'TEILEN'), h('button.btn.gold', { style: 'flex:1', tap: () => { sfx.ui(); this.codeDialog(); } }, ic('swords'), 'CODE EINGEBEN'))));
    const r = save.rec;
    s.append(h('div.card', null, h('h3', { text: 'STATISTIK' }), h('div.recs', null,
      [['SIEGE', r.wins], ['NIEDERLAGEN', r.losses], ['K.O.-SIEGE', r.ko], ['BESTE KOMBO', r.bestCombo], ['PERFEKT AUSGEW.', r.perfects], ['KONTER', r.counters], ['BESTE SERIE', r.bestStreak], ['KAMPFKRAFT', playerRating()]].map(([a, b]) => h('div', null, h('b', { text: fmt(b) }), a)))));
    s.append(h('div.card', null, h('h3', { text: 'POKALE' }), h('div.trophies', null, LEAGUES.map((l, i) => h('div.trophy' + (save.trophies[i] ? '' : '.off'), null, ic('trophy'), h('div', { style: 'color:' + l.col, text: l.name.slice(0, 7) }), h('div.gold', { text: 'x' + save.trophies[i] }))))));
    if (save.board.length) s.append(h('div.card', null, h('h3', { text: 'MARATHON-BESTENLISTE' }), save.board.map((b, i) => h('div.row.t8', { style: 'padding:6px 2px;border-bottom:2px dashed #22222c' }, h('span.gold', { text: (i + 1) + '.' }), h('span', { text: b.name }), h('div.sp'), h('span.dim.t7', { text: b.date.split('-').reverse().join('.') }), h('span.green', { text: b.score })))));
    const got = ACH.filter(a => save.ach[a[0]]).length;
    s.append(h('div.card', null, h('h3', { text: 'ERFOLGE ' + got + '/' + ACH.length }),
      ACH.map(([id, name, desc, coins]) => h('div.ach' + (save.ach[id] ? '' : '.off'), null, ic(save.ach[id] ? 'medal' : 'lock'), h('div', null, h('div.t8', { text: name }), h('div.t7.dim.lh', { style: 'margin-top:4px', text: desc })), h('div.t7.gold', null, coinTxt(coins))))));
  },

  /* ═══ DIALOGS ═══ */
  open(content, onClose) {
    const back = h('div.back');
    const dlg = h('div.dlg', null, content);
    back.append(dlg); this.modal.append(back); this.modalStack++;
    const close = () => { if (!back.parentNode) return; back.remove(); this.modalStack--; if (onClose) onClose(); };
    back._close = close; return close;
  },
  closeAll() { [...this.modal.children].forEach(c => c._close ? c._close() : c.remove()); this.modalStack = 0; },
  confirm(title, text, yes, onYes, no, onNo) {
    const close = this.open([h('h2', { text: title }), h('div.sub', { text }), h('div.col', null,
      h('button.btn.gold.wide', { tap: () => { sfx.ui(); close(); onYes && onYes(); } }, yes),
      no ? h('button.btn.dark.wide', { tap: () => { sfx.back(); close(); onNo && onNo(); } }, no) : null)]);
  },
  toast(title, text, icon) {
    const t = h('div.toast', null, ic(icon || 'star'), h('div', null, h('b', { text: title }), text));
    $('#toasts').append(t); setTimeout(() => t.remove(), 3000); sfx.power();
  },
  nameDialog(cb, first) {
    const inp = h('input.name', { maxlength: '10', placeholder: 'DEIN NAME', value: save.name || '' });
    const close = this.open([h('h2', { text: first ? 'WIE HEISST DU?' : 'NAME ÄNDERN' }), h('div.sub', { text: 'So nennen dich die anderen auf dem Schulhof.' }), inp,
      h('button.btn.gold.wide', { style: 'margin-top:14px', tap: () => { const v = inp.value.trim().toUpperCase().replace(/[^A-Z0-9ÄÖÜ\- ]/g, '').slice(0, 10); if (!v) { sfx.error(); return; } save.name = v; persist(); sfx.coin(); close(); cb && cb(); } }, 'OK')]);
    setTimeout(() => { try { inp.focus(); } catch (e) { } }, 250);
  },
  settings() {
    sfx.ui();
    const S = save.settings;
    const tog = (label, key, after) => { const sw = h('div.sw2' + (S[key] ? '.on' : ''), null, h('i')); const row = h('div.tog', { tap: () => { S[key] = !S[key]; sw.classList.toggle('on', S[key]); persist(); applyVolumes(); sfx.ui(); after && after(); } }, label, sw); return row; };
    const diff = h('div.seg', null, ['LEICHT', 'NORMAL', 'SCHWER'].map((l, i) => h('div' + (S.diff === i ? '.on' : ''), { text: l, tap: e => { S.diff = i; persist(); sfx.ui(); [...diff.children].forEach((c, j) => c.classList.toggle('on', j === i)); } })));
    const gfxSeg = h('div.seg', null, ['AUTO', 'MAXIMUM', 'SPARSAM'].map((l, i) => h('div' + ((S.gfx || 0) === i ? '.on' : ''), { text: l, tap: () => { S.gfx = i; persist(); sfx.ui(); GFX.applySetting(); [...gfxSeg.children].forEach((c, j) => c.classList.toggle('on', j === i)); } })));
    const close = this.open([h('h2', { text: 'EINSTELLUNGEN' }),
      tog('MUSIK', 'music', () => { if (S.music) { Music.name = null; Music.play(Game.mode === 'fight' ? 'fight' : 'menu'); } }), tog('SOUNDEFFEKTE', 'sfx'), tog('VIBRATION', 'vib'), tog('REICHWEITE ANZEIGEN', 'range'),
      h('div.t8', { style: 'margin:14px 3px 2px', text: 'SCHWIERIGKEIT' }), diff,
      h('div.t8', { style: 'margin:14px 3px 2px', text: 'GRAFIK' }), gfxSeg,
      h('button.btn.dark.wide', { tap: () => { close(); this.nameDialog(() => this.refresh()); } }, 'NAME ÄNDERN'),
      h('button.btn.dark.wide', { tap: () => { close(); startTutorial(); } }, 'TUTORIAL WIEDERHOLEN'),
      h('button.btn.red.wide', { tap: () => { close(); this.confirm('ALLES LÖSCHEN?', 'Dein gesamter Fortschritt geht verloren! Das kann nicht rückgängig gemacht werden.', 'JA, LÖSCHEN', () => { localStorage.removeItem(SAVE_KEY); loadSave(); this.title(); }, 'ABBRECHEN'); } }, 'SPIELSTAND LÖSCHEN'),
      h('button.btn.gold.wide', { style: 'margin-top:10px', tap: () => { sfx.back(); close(); } }, 'FERTIG'),
      h('div.t7.dim', { style: 'text-align:center;margin-top:12px', text: 'SCHULHOF BRAWL • ULTIMATE EDITION' })]);
  },
  daily() {
    const avail = dailyAvailable();
    const consec = save.daily.last && dayDiff(save.daily.last, todayStr()) === 1;
    const nextDay = avail ? (consec ? (save.daily.day % 7) + 1 : 1) : save.daily.day;
    const cal = h('div.cal', null, DAILY_REWARDS.map(([c, item], i) => {
      const d = i + 1, got = avail ? d < nextDay : d <= nextDay, today = avail && d === nextDay;
      return h('div' + (got ? '.got' : '') + (today ? '.today' : ''), null, 'TAG ' + d, ic(item ? ITEMS[item].icon : 'coin'), c ? '+' + c : '+1', got ? ic('check', 'width:14px;height:14px') : null);
    }));
    const close = this.open([h('h2', { text: 'TAGESBONUS' }), h('div.sub', { text: 'Komm jeden Tag wieder! Die Belohnungen werden immer größer. Wer einen Tag verpasst, fängt neu an.' }), cal,
      avail ? h('button.btn.gold.wide.big', { style: 'margin-top:14px', tap: () => { const r = claimDaily(); sfx.coin(); sfx.levelup(); close(); confetti(); this.toast('TAG ' + r.day + ' ABGEHOLT!', (r.coins ? '+' + r.coins + ' Münzen ' : '') + (r.item ? '+1 ' + ITEMS[r.item].name : ''), r.item ? ITEMS[r.item].icon : 'coin'); this.refresh(); } }, ic('gift'), 'ABHOLEN!')
        : h('div.t8.dim', { style: 'text-align:center;margin-top:14px', text: 'Heute schon abgeholt. Bis morgen!' }),
      h('button.btn.dark.wide', { style: 'margin-top:8px', tap: () => { sfx.back(); close(); } }, 'SCHLIESSEN')]);
  },
  quests() {
    sfx.ui(); ensureQuests();
    const Q = save.quests;
    const body = h('div');
    const draw = () => {
      body.innerHTML = '';
      Q.list.forEach(q => body.append(h('div.q', null, h('div.row', null, h('span', { text: q.txt }), h('div.sp'), coinTxt(q.coins)),
        h('div.bar', { style: 'margin:9px 0 6px' }, h('i', { style: `width:${q.prog / q.goal * 100}%;background:${q.done ? 'var(--green)' : 'var(--gold)'}` })),
        h('div.row', null, h('span.t7.dim', { text: q.prog + '/' + q.goal }), h('div.sp'),
          q.claimed ? h('span.t7.green', { text: 'ERLEDIGT ✓' }) : q.done ? h('button.btn.green.small', { tap: () => { q.claimed = true; addCoins(q.coins); addXP(20); save.rec.questsDone++; persist(); sfx.coin(); checkAch(); draw(); this.refresh(); } }, 'ABHOLEN') : null))));
      const all = Q.list.every(q => q.claimed);
      body.append(h('div.card.hl', { style: 'text-align:center;margin-top:12px' }, ic('gift', 'width:36px;height:36px'), h('div.t8', { style: 'margin:8px 0', text: 'BONUS-TRUHE: Alle 3 Aufgaben erledigen' }),
        Q.chest ? h('div.t8.green', { text: 'GEÖFFNET ✓' }) : h('button.btn.gold' + (all ? '' : '.dis'), { tap: () => { Q.chest = true; const it = pick(['riegel', 'cola', 'chili', 'schoner']); save.items[it]++; addCoins(150); persist(); sfx.levelup(); confetti(); this.toast('TRUHE GEÖFFNET!', '+150 Münzen +1 ' + ITEMS[it].name, ITEMS[it].icon); draw(); this.refresh(); } }, 'ÖFFNEN (+150)')));
    };
    draw();
    const close = this.open([h('h2', { text: 'TAGESAUFGABEN' }), h('div.sub', { text: 'Jeden Tag 3 neue Aufgaben.' }), body, h('button.btn.dark.wide', { style: 'margin-top:10px', tap: () => { sfx.back(); close(); } }, 'SCHLIESSEN')]);
  },
  league() {
    const lg = LEAGUES[save.tier]; const rows = [];
    const defending = save.ladder >= 6;
    // table: positions 1..7 ; player position = 7 - ladder (1 if champion)
    const youPos = defending ? 1 : 7 - save.ladder;
    let oi = 5; const opps = [5, 4, 3, 2, 1, 0].map(i => makeOpp(save.tier, i));
    let k = 0;
    for (let pos = 1; pos <= 7; pos++) {
      if (pos === youPos) { rows.push({ me: true }); continue; }
      const o = opps[k++]; rows.push({ o, beaten: o.rank < save.ladder });
    }
    const close = this.open([h('h2', { style: 'color:' + lg.col, text: lg.name }), h('div.sub', { text: 'Besiege den Gegner über dir, um aufzusteigen. Platz 1 bringt den Aufstieg!' }),
      rows.map((r, i) => h('div.row', { style: `padding:7px;margin:5px 2px;background:${r.me ? '#1a3a22' : '#0e0e14'};box-shadow:0 0 0 2px #000${r.me ? ',0 0 0 4px var(--green)' : ''}` },
        h('span.t10', { style: 'width:30px;color:' + (i === 0 ? 'var(--gold)' : 'var(--dim)'), text: i + 1 }),
        h('img.px', { style: 'width:30px;height:28px', src: Doll.portrait(r.me ? save.look : r.o.look).url }),
        h('div', { style: 'flex:1;min-width:0' }, h('div.t8', { text: r.me ? (save.name || 'DU') : r.o.name }), h('div.t7.dim', { style: 'margin-top:4px', text: r.me ? 'KAMPFKRAFT ' + playerRating() : TRAITS[r.o.trait].label + (r.beaten ? ' • BESIEGT' : '') })),
        r.o && r.o.boss ? ic('crown', 'width:20px;height:20px') : null)),
      h('button.btn.dark.wide', { style: 'margin-top:10px', tap: () => { sfx.back(); close(); } }, 'SCHLIESSEN')]);
  },
  /* ── PREFIGHT (opponent intel + loadout) ── */
  prefight(o, label, go, opts = {}) {
    const slots = save.upgrades.rucksack ? 3 : 2;
    let lo = this.lastLoadout.filter(id => (save.items[id] || 0) > 0).slice(0, slots);
    const loEl = h('div.lo');
    const drawLo = () => {
      loEl.innerHTML = '';
      ITEM_IDS.forEach(id => {
        const have = save.items[id] || 0, n = lo.filter(x => x === id).length;
        loEl.append(h('div.it' + (n ? '.on' : '') + (have ? '' : '.none'), { tap: () => { if (!have) { sfx.error(); return; } if (n && (n >= have || lo.length >= slots)) { lo.splice(lo.indexOf(id), 1); sfx.back(); } else if (lo.length < slots && n < have) { lo.push(id); sfx.ui(); } else { lo.splice(lo.indexOf(id), 1); sfx.back(); } drawLo(); } },
          ic(ITEMS[id].icon), ITEMS[id].name.split(' ').pop().slice(0, 8), h('div.n', { text: 'x' + have }), n ? h('div.t7.gold', { text: '✓' + (n > 1 ? n : '') }) : null));
      });
      cnt.textContent = 'ITEMS: ' + lo.length + '/' + slots;
    };
    const cnt = h('div.t8', { style: 'text-align:center;margin:12px 0 4px' });
    const content = [h('h2', { text: label })];
    if (o) {
      const pr = playerRating();
      const bars = [['LEBEN', o.hp / 420], ['SCHADEN', (o.dmg - 0.7) / 1.4], ['TEMPO', (o.spd - 0.8) / 0.8], ['KÖNNEN', o.skill]];
      content.push(h('div.row', { style: 'gap:12px;align-items:flex-start' },
        h('div', { style: 'width:84px;height:120px;background:#2a1418;box-shadow:0 0 0 3px #000;flex:none;display:flex;align-items:flex-end;justify-content:center' }, h('img.px', { style: 'width:80px;height:120px', src: Doll.fullUrl(o.look, 'idle') })),
        h('div', { style: 'flex:1;min-width:0' }, h('div.t12.sh', { style: 'color:' + (o.boss ? 'var(--gold)' : '#fff'), text: o.name }), o.nick ? h('div.t7.gold', { style: 'margin-top:5px', text: '"' + o.nick + '"' }) : null,
          h('div.t7.orange', { style: 'margin:7px 0', text: TRAITS[o.trait].label }),
          h('div.sbars', null, bars.map(([n, v]) => h('div.r', null, n, h('div.bar', { style: 'height:8px' }, h('i', { style: `width:${clamp(v, 0.06, 1) * 100}%;background:${o.boss ? 'var(--red)' : 'var(--orange)'}` }))))))));
      content.push(h('div.bubble', { style: 'margin-top:14px', text: '"' + o.line + '"' }));
      content.push(h('div.tipbox', null, 'TIPP: ' + TRAITS[o.trait].desc + (o.boss ? ' Bosse rasten bei wenig HP aus!' : '')));
      const col = pr >= o.rating * 1.05 ? 'var(--green)' : pr >= o.rating * 0.9 ? 'var(--gold)' : 'var(--red)';
      content.push(h('div.t8', { style: 'text-align:center;margin-top:12px' }, 'DEINE KAMPFKRAFT ', h('span.blue', { text: pr }), ' VS ', h('span', { style: 'color:' + col, text: o.rating })));
      if (pr < o.rating * 0.85) content.push(h('div.t7.red', { style: 'text-align:center;margin-top:8px;line-height:1.7', text: 'Achtung: Gegner ist stärker! Trainiere oder nimm Items mit.' }));
    } else content.push(h('div.sub', { text: 'Zufälliger Gegner aus deiner Liga. Perfekt zum Üben und Münzen sammeln.' }));
    content.push(cnt, loEl);
    content.push(h('div.t7.dim', { style: 'text-align:center;margin:8px 0', text: 'SPEZIAL: ' + SPECIALS[save.specials.eq].name }));
    const close = this.open([...content, h('div.row', { style: 'margin-top:10px' },
      h('button.btn.dark', { style: 'flex:1', tap: () => { sfx.back(); close(); } }, 'ZURÜCK'),
      h('button.btn.gold.big', { style: 'flex:2', tap: () => { sfx.ui(); this.lastLoadout = lo.slice(); close(); go(lo.slice()); } }, ic('swords'), 'LOS!'))]);
    drawLo();
  },
  /* ── VS SPLASH ── */
  vs(cfg, cb) {
    const o = cfg.opp; let done = false;
    const el = h('div.vs', null,
      h('div.half.l', null, h('img', { src: Doll.fullUrl(save.look, 'idle', 'S') }), h('div.nm', { style: 'color:#8ec8ff', text: save.name || 'DU' })),
      h('div.half.r', null, h('img', { src: Doll.fullUrl(o.look, 'idle', 'S') }), h('div.nm', { style: 'color:' + (o.boss ? 'var(--gold)' : '#ff9a9a'), text: o.name })),
      h('div.lg', { text: (cfg.title || '') + (o.tier !== undefined && LEAGUES[o.tier] ? ' • ' + LEAGUES[o.tier].name : '') }),
      h('div.vsx', { text: 'VS' }),
      o.line ? h('div.talk', { text: o.name.split(' ')[0] + ': "' + o.line + '"' }) : null);
    const finish = () => { if (done) return; done = true; el.remove(); cb(); };
    tap(el, finish); this.modal.append(el);
    sfx.whoosh(); setTimeout(() => sfx.hit('special', 0), 300);
    setTimeout(finish, 2600);
  },
  /* ── PAUSE ── */
  pause() {
    if (!Fight.active || Fight.paused) return;
    Fight.paused = true; sfx.ui();
    const close = this.open([h('h2', { text: 'PAUSE' }),
      h('button.btn.gold.wide.big', { tap: () => { close(); } }, 'WEITER'),
      h('button.btn.dark.wide', { tap: () => { close(); this.settings(); Fight.paused = true; } }, 'EINSTELLUNGEN'),
      Fight.cfg.mode !== 'tutorial' ? h('button.btn.red.wide', { tap: () => { close(); Fight.quit(); Fight.paused = false; if (Fight.cfg.mode === 'marathon') { Marathon.end({ won: false, hits: 0, maxCombo: 0, perfects: 0, counters: 0, specialHits: 0, hpPct: 0 }, Fight.cfg.opp); } else if (Fight.cfg.mode === 'tourney') Tourney.end({ won: false, hits: 0, maxCombo: 0, perfects: 0, counters: 0, specialHits: 0, hpPct: 0 }); else { applyFightStats({ won: false, maxCombo: 0, perfects: 0, counters: 0, specialHits: 0 }); persist(); this.hub(); } } }, 'AUFGEBEN')
        : h('button.btn.red.wide', { tap: () => { close(); Fight.quit(); save.tutorialDone = true; persist(); this.hub('fight'); } }, 'TUTORIAL BEENDEN')],
      () => { Fight.paused = false; });
  },
  /* ── RESULT ── */
  result(d) {
    Game.mode = 'post';
    const { res, opp, rw } = d;
    Music.stinger(res.won ? 'win' : 'lose');
    const title = d.kind === 'tutorial' ? 'GESCHAFFT!' : res.won ? (res.ko ? 'K.O.-SIEG!' : 'SIEG!') : 'NIEDERLAGE';
    const stats = h('div.recs', { style: 'margin:6px 0 10px' }, [['TREFFER', res.hits], ['BESTE KOMBO', res.maxCombo], ['PERFEKT', res.perfects], ['KONTER', res.counters]].map(([a, b]) => h('div', null, h('b', { text: b || 0 }), a)));
    const lines = rw.lines.map(([l, v], i) => h('div.rw', { style: `animation-delay:${0.25 + i * 0.12}s` }, h('span', { text: l }), h('span', { text: '+' + v })));
    const total = h('div.row.t12', { style: 'justify-content:space-between;margin:12px 2px' }, h('span', { text: 'GESAMT' }), h('span.gold', null, coinTxt(0)));
    const xpRow = h('div.t8.blue', { style: 'text-align:right;margin:0 2px 10px', text: '+' + rw.xp + ' XP' });
    const tips = !res.won ? h('div.tipbox', null, 'TIPP: ' + pick(['Weiche aus, wenn das rote "!" erscheint – dann kontern!', 'Trainiere AUSDAUER für mehr Leben.', 'Nimm Energieriegel mit in schwere Kämpfe.', 'Verfehlte Schläge machen dich langsam. Schlag erst, wenn du nah dran bist!', 'Spezialangriffe heben sich gut für den Schluss auf.', 'Die LEHRER-PFEIFE friert den Gegner kurz ein.'])) : null;
    const close = this.open([h('div.bigtitle', { style: 'color:' + (res.won ? 'var(--gold)' : 'var(--red)'), text: title }),
      h('div.sub', { text: 'GEGEN ' + opp.name }), stats, lines, total, xpRow, tips,
      h('div.row', { style: 'margin-top:8px' },
        res.won && d.kind !== 'tutorial' ? h('button.btn.purple', { style: 'flex:1', tap: () => { sfx.ui(); shareCard('win', { opp, res }); } }, ic('share')) : null,
        h('button.btn.gold.big', { style: 'flex:3', tap: () => { sfx.ui(); close(); this.afterResult(d); } }, 'WEITER'))]);
    // count up
    let shown = 0; const tgt = rw.total; const step = Math.max(1, Math.ceil(tgt / 40));
    setTimeout(() => { const iv = setInterval(() => { shown = Math.min(tgt, shown + step); total.lastChild.replaceWith(h('span.gold', null, coinTxt(shown))); if (shown % (step * 4) === 0) sfx.beep(1200, 0.02, 0.03); if (shown >= tgt) { clearInterval(iv); if (tgt) sfx.coin(); } }, 30); }, 300 + rw.lines.length * 120);
    if (res.won) setTimeout(() => confetti(), 200);
  },
  afterResult(d) {
    const next = () => this.afterResult(Object.assign(d, { promo: false, champ: false }));
    if (pendingLevelUps.length) { const l = pendingLevelUps.shift(); return this.levelUp(l, () => this.afterResult(d)); }
    if (d.promo) { d.promo = false; return this.promotion(() => this.afterResult(d)); }
    if (d.champ) { d.champ = false; return this.championDlg(() => this.afterResult(d)); }
    this.hub(d.kind === 'tutorial' ? 'fight' : this.tab);
    if (d.kind === 'tutorial' && dailyAvailable()) setTimeout(() => this.daily(), 400);
  },
  levelUp(l, cb) {
    sfx.levelup(); confetti();
    const close = this.open([h('div.bigtitle.gold', { text: 'LEVEL ' + l.level + '!' }), l.newTitle ? h('div.sub', null, 'NEUER TITEL:', h('div.t12.gold', { style: 'margin-top:8px', text: l.title })) : h('div.sub', { text: 'Du wirst immer stärker!' }),
      h('div.t12', { style: 'text-align:center;margin:10px 0' }, coinTxt(l.coins)),
      h('button.btn.gold.wide.big', { tap: () => { close(); cb(); } }, 'SUPER!')]);
  },
  promotion(cb) {
    const from = LEAGUES[save.tier], to = LEAGUES[save.tier + 1];
    Music.stinger('promo'); confetti(80);
    const close = this.open([h('div.bigtitle.gold', { text: 'AUFSTIEG!' }),
      h('div.sub', { text: 'Du hast den Boss besiegt und bist Meister der' }), h('div.t14.sh', { style: 'text-align:center;color:' + from.col, text: from.name }),
      h('div.t18', { style: 'text-align:center;margin:12px 0', text: '▼' }),
      h('div.t18.sh', { style: 'text-align:center;color:' + to.col, text: to.name }), h('div.sub', { style: 'margin-top:8px', text: to.sub.toUpperCase() + ' • NEUE ARENA FREIGESCHALTET' }),
      h('button.btn.gold.wide.big', { style: 'margin-top:12px', tap: () => { const b = Career.promote(); close(); this.toast('AUFSTIEGSBONUS', '+' + b + ' Münzen', 'trophy'); cb(); } }, 'WEITER')]);
  },
  championDlg(cb) {
    Music.stinger('promo'); confetti(120);
    const close = this.open([h('div', { style: 'text-align:center' }, ic('crown', 'width:64px;height:64px')), h('div.bigtitle.gold', { text: 'WELTMEISTER!' }),
      h('div.sub', { text: 'Du hast GOLIATH besiegt und bist der beste Schulhof-Kämpfer der Welt! Freigeschaltet: KRONE und GOLDENES OBERTEIL im Style-Menü.' }),
      h('button.btn.purple.wide', { tap: () => shareCard('champ') }, ic('share'), 'TEILEN'),
      h('button.btn.gold.wide.big', { tap: () => { close(); cb(); } }, 'LEGENDÄR!')]);
  },
  /* ── TOURNAMENT UI ── */
  tourneySelect() {
    const list = LEAGUES.map((lg, i) => {
      const unlocked = i <= save.tier, fee = Tourney.fee(i), prize = Tourney.prize(i);
      return h('div.card', { style: unlocked ? '' : 'opacity:.45' }, h('div.row', null, ic('trophy', 'width:34px;height:34px;' + (save.trophies[i] ? '' : 'filter:grayscale(1)')),
        h('div', { style: 'flex:1' }, h('div.t9', { style: 'color:' + lg.col, text: lg.cup }), h('div.t7.dim', { style: 'margin-top:6px;line-height:1.7' }, 'GEWINN: ', coinTxt(prize), ' • HOLT: ' + save.trophies[i] + 'x')),
        unlocked ? h('button.btn.gold.small' + (save.coins < fee ? '.dis' : ''), { tap: () => { if (Tourney.start(i)) { sfx.coin(); close(); this.bracket(); } } }, coinTxt(fee)) : ic('lock', 'width:20px;height:20px')));
    });
    const close = this.open([h('h2', { text: 'TURNIERE' }), h('div.sub', { text: '8 Kämpfer, 3 Runden, kein Zurück. Startgebühr zahlen und den Pokal holen!' }), list, h('button.btn.dark.wide', { style: 'margin-top:8px', tap: () => { sfx.back(); close(); } }, 'ZURÜCK')]);
  },
  bracket() {
    const S = Tourney.st; const lg = LEAGUES[S.tier];
    const cols = [0, 1, 2, 3].map(r => S.rounds[r] || []);
    const alive = new Set((S.rounds[S.rounds.length - 1] || []).map(e => e.name));
    const ended = S.out || S.won;
    const grid = h('div.bracket', null, [0, 1, 2].map(r => h('div.c', null, (cols[r].length ? cols[r] : Array(8 >> r).fill(null)).map(e => e ? h('div.e' + (e.me ? '.me' : '') + (cols[r + 1] && cols[r + 1].length && !cols[r + 1].includes(e) ? '.out' : ''), { text: e.name }) : h('div.e', { text: '???' })))));
    const champ = cols[3] && cols[3][0];
    const close = this.open([h('h2', { style: 'color:' + lg.col, text: lg.cup }),
      h('div.bracket.t7.dim', { style: 'margin-bottom:8px;text-align:center' }, h('span', { text: 'VIERTEL' }), h('span', { text: 'HALB' }), h('span', { text: 'FINALE' })), grid,
      champ ? h('div.t10', { style: 'text-align:center;margin:14px 0' }, ic('trophy', 'width:24px;height:24px;vertical-align:middle'), ' ' + champ.name) : null,
      ended ? h('button.btn.gold.wide.big', { style: 'margin-top:12px', tap: () => { close(); this.hub(); } }, 'ZURÜCK ZUM MENÜ')
        : h('button.btn.gold.wide.big', { style: 'margin-top:12px', tap: () => { close(); const e = Tourney.myOpp(); this.prefight(e.opp, ['VIERTELFINALE', 'HALBFINALE', 'FINALE'][S.round], lo => Tourney.fight(lo)); } }, ic('swords'), 'NÄCHSTER KAMPF')]);
  },
  tourneyResult() {
    Game.mode = 'post';
    const S = Tourney.st, res = S.lastRes;
    Music.stinger(res.won ? 'win' : 'lose');
    if (res.won) confetti(S.won ? 140 : 30);
    const title = S.won ? 'POKALSIEGER!' : res.won ? 'WEITER!' : 'AUSGESCHIEDEN';
    const close = this.open([h('div.bigtitle', { style: 'color:' + (res.won ? 'var(--gold)' : 'var(--red)'), text: title }),
      S.won ? h('div', { style: 'text-align:center' }, ic('trophy', 'width:72px;height:72px')) : null,
      h('div.sub', { text: S.won ? LEAGUES[S.tier].cup + ' GEWONNEN!' : res.won ? 'Du stehst in der nächsten Runde.' : 'Nächstes Mal klappt es!' }),
      h('div.t12', { style: 'text-align:center;margin:10px' }, '+', coinTxt(S.lastCoins)),
      S.won ? h('button.btn.purple.wide', { tap: () => shareCard('cup', { tier: S.tier }) }, ic('share'), 'TEILEN') : null,
      h('button.btn.gold.wide.big', { tap: () => { close(); if (pendingLevelUps.length) { const l = pendingLevelUps.shift(); this.levelUp(l, () => this.bracket()); } else this.bracket(); } }, 'WEITER')]);
  },
  /* ── MARATHON UI ── */
  marathonIntro() {
    const board = save.board.slice(0, 5);
    const close = this.open([h('h2', { text: 'PAUSEN-MARATHON' }), h('div.sub', { text: 'Ein Gegner nach dem anderen – immer stärker. Nach jedem Sieg heilst du 30%. Items gelten für den ganzen Lauf. Wie weit kommst du?' }),
      h('div.card', null, h('h3', { text: 'BESTENLISTE' }), board.length ? board.map((b, i) => h('div.row.t8', { style: 'padding:5px 2px' }, h('span.gold', { text: (i + 1) + '.' }), h('span', { text: b.name }), h('div.sp'), h('span.green', { text: b.score }))) : h('div.t7.dim', { text: 'Noch keine Läufe.' })),
      h('button.btn.gold.wide.big', { style: 'margin-top:10px', tap: () => { close(); this.prefight(Marathon.oppFor(0), 'MARATHON', lo => Marathon.start(lo)); } }, ic('run'), 'STARTEN'),
      h('button.btn.dark.wide', { tap: () => { sfx.back(); close(); } }, 'ZURÜCK')]);
  },
  marathonNext() {
    Game.mode = 'post';
    const S = Marathon.st, o = Marathon.oppFor(S.n);
    sfx.levelup(); confetti(20);
    const hpPct = S.hp / pMaxHp();
    const close = this.open([h('div.bigtitle.gold', { text: S.n + ' BESIEGT!' }), h('div.sub', { text: 'Du heilst 30%. Weiter geht\'s!' }),
      h('div.t8', { text: 'DEIN LEBEN' }), h('div.bar', { style: 'height:14px;margin:6px 0 14px' }, h('i', { style: `width:${hpPct * 100}%` })),
      h('div.opp', null, h('div.pic', null, h('img.px', { src: Doll.portrait(o.look).url })), h('div', null, h('div.t7.dim', { text: 'NÄCHSTER: GEGNER ' + (S.n + 1) }), h('div.t10', { style: 'margin:5px 0', text: o.name }), h('div.t7.orange', { text: TRAITS[o.trait].label }))),
      h('div.t8.gold', { style: 'text-align:center;margin:12px', text: 'GESAMMELT: ' + S.coins + ' MÜNZEN' }),
      h('button.btn.gold.wide.big', { tap: () => { close(); Marathon.fight(); } }, ic('swords'), 'WEITER'),
      h('button.btn.dark.wide', { tap: () => { close(); Marathon.end({ won: false, hits: 0, maxCombo: 0, perfects: 0, counters: 0, specialHits: 0 }, o, true); } }, 'AUFHÖREN & KASSIEREN')]);
  },
  marathonEnd(S, bonus) {
    Game.mode = 'post'; Music.stinger(S.n >= 5 ? 'win' : 'lose');
    const rank = save.board.findIndex(b => b.score === S.n) + 1;
    if (S.n >= save.rec.marathonBest && S.n > 0) confetti(60);
    const close = this.open([h('div.bigtitle', { style: 'color:var(--gold)', text: S.n + (S.n === 1 ? ' SIEG' : ' SIEGE') }), h('div.sub', { text: S.n >= save.rec.marathonBest && S.n > 0 ? 'NEUER REKORD!' : 'Rekord: ' + save.rec.marathonBest }),
      h('div.rw', { style: 'animation-delay:.2s' }, h('span', { text: 'MARATHON-BONUS' }), h('span', { text: '+' + bonus })),
      h('div.rw', { style: 'animation-delay:.35s' }, h('span', { text: 'GESAMT GESAMMELT' }), h('span', { text: '+' + S.coins })),
      rank ? h('div.t8.green', { style: 'text-align:center;margin:12px', text: 'PLATZ ' + rank + ' IN DER BESTENLISTE' }) : null,
      S.n > 0 ? h('button.btn.purple.wide', { tap: () => shareCard('marathon', { n: S.n }) }, ic('share'), 'REKORD TEILEN') : null,
      h('button.btn.gold.wide.big', { tap: () => { close(); this.afterResult({ kind: 'marathon' }); } }, 'WEITER')]);
  },
  codeDialog() {
    const inp = h('input.name', { placeholder: 'SB-...', style: 'font-size:10px' });
    const err = h('div.t7.red', { style: 'text-align:center;margin-top:8px;min-height:10px' });
    const close = this.open([h('h2', { text: 'CODE EINGEBEN' }), h('div.sub', { text: 'Füge den Kämpfer-Code deines Freundes ein (beginnt mit SB-).' }), inp, err,
      h('button.btn.gold.wide', { style: 'margin-top:12px', tap: () => { const o = parseFighterCode(inp.value); if (!o) { sfx.error(); err.textContent = 'UNGÜLTIGER CODE'; return; } close(); this.prefight(o, 'HERAUSFORDERUNG', lo => Friend.start(o, lo)); } }, 'KÄMPFEN'),
      h('button.btn.dark.wide', { tap: () => { sfx.back(); close(); } }, 'ABBRECHEN')]);
    setTimeout(() => { try { inp.focus(); } catch (e) { } }, 250);
  },
  sharePreview(url, text) {
    const close = this.open([h('h2', { text: 'TEILEN' }), h('img', { src: url, style: 'width:100%;box-shadow:0 0 0 3px #000' }), h('div.sub', { style: 'margin-top:10px', text: 'Halte das Bild gedrückt, um es zu speichern oder zu teilen.' }),
      h('a', { href: url, download: 'schulhof-brawl.png', style: 'text-decoration:none' }, h('button.btn.gold.wide', null, 'BILD SPEICHERN')),
      h('button.btn.dark.wide', { tap: () => close() }, 'SCHLIESSEN')]);
  },
};

function confetti(n = 50) {
  const wrap = $('#modal');
  for (let i = 0; i < n; i++) {
    const c = h('div.confetti', { style: `left:${Math.random() * 100}%;background:${pick(['#ffcf3a', '#ff4a3d', '#3fa9ff', '#4fdc6a', '#b56cff', '#ff8ac8'])};animation-duration:${1.6 + Math.random() * 1.8}s;animation-delay:${Math.random() * 0.5}s;width:${4 + Math.random() * 6}px;height:${4 + Math.random() * 8}px` });
    wrap.append(c); setTimeout(() => c.remove(), 4200);
  }
}

/* ═══ SHARE CARD ═══ */
async function shareCard(kind, data = {}) {
  await document.fonts.ready;
  const [c, g] = newCanvas(1080, 1350);
  const lg = LEAGUES[save.tier];
  // background: arena texture
  g.drawImage(arenaBG(lg.arena), 60, 240, 400, 500, 0, 0, 1080, 1350);
  const gr = g.createLinearGradient(0, 0, 0, 1350); gr.addColorStop(0, 'rgba(0,0,0,.75)'); gr.addColorStop(.45, 'rgba(0,0,0,.2)'); gr.addColorStop(1, 'rgba(0,0,0,.9)');
  g.fillStyle = gr; g.fillRect(0, 0, 1080, 1350);
  const txt = (s, x, y, size, col, al = 'center') => { g.font = size + 'px PS2P, monospace'; g.textAlign = al; g.fillStyle = '#000'; g.fillText(s, x + size / 6, y + size / 6); g.fillStyle = col; g.fillText(s, x, y); };
  txt('SCHULHOF', 540, 130, 64, '#ffcf3a'); txt('BRAWL', 540, 230, 84, '#ff5a2a');
  // spotlight
  const sp = g.createRadialGradient(540, 820, 40, 540, 820, 420); sp.addColorStop(0, 'rgba(255,240,200,.35)'); sp.addColorStop(1, 'rgba(255,240,200,0)'); g.fillStyle = sp; g.fillRect(0, 300, 1080, 900);
  g.fillStyle = 'rgba(0,0,0,.4)'; g.beginPath(); g.ellipse(540, 1020, 170, 40, 0, 0, 7); g.fill();
  if (kind === 'win' && data.opp) {
    g.save(); g.translate(820, 1010); g.rotate(Math.PI / 2); Doll.draw(g, data.opp.look, 0, 0, 'S', 'hurt', 0, 9); g.restore();
    Doll.draw(g, save.look, 400, 1020, 'S', 'victory', 0, 17);
  } else Doll.draw(g, save.look, 540, 1020, 'S', 'victory', 0, 18);
  if (kind === 'champ') g.drawImage(iconCanvas('crown'), 440, 290, 200, 200);
  let head = '', sub = '';
  if (kind === 'win') { head = data.res.ko ? 'K.O.-SIEG!' : 'SIEG!'; sub = 'GEGEN ' + data.opp.name; }
  if (kind === 'profile') { head = 'LEVEL ' + save.level; sub = titleFor(save.level); }
  if (kind === 'marathon') { head = data.n + ' GEGNER'; sub = 'IM PAUSEN-MARATHON BESIEGT'; }
  if (kind === 'cup') { head = 'POKALSIEGER'; sub = LEAGUES[data.tier].cup; }
  if (kind === 'champ') { head = 'WELTMEISTER'; sub = 'DER SCHULHÖFE'; }
  txt(head, 540, 1130, 72, '#ffcf3a'); txt(sub, 540, 1195, 30, '#ffffff');
  txt((save.name || 'ICH') + ' • ' + lg.name + ' • KRAFT ' + playerRating(), 540, 1260, 24, '#9ad0ff');
  txt('SCHAFFST DU MEHR? #SCHULHOFBRAWL', 540, 1320, 22, '#ff8ac8');
  const text = { win: 'Ich habe ' + (data.opp ? data.opp.name : '') + ' bei Schulhof Brawl besiegt! 💥', profile: 'Mein Schulhof-Brawl-Kämpfer: Level ' + save.level + ' – ' + titleFor(save.level) + '!', marathon: 'Ich habe ' + (data.n || 0) + ' Gegner im Pausen-Marathon besiegt! Schaffst du mehr? 🏃', cup: 'Pokalsieger bei Schulhof Brawl! 🏆', champ: 'WELTMEISTER bei Schulhof Brawl! 👑' }[kind] + ' #SchulhofBrawl';
  shareImage(c, text);
}
async function shareCode() {
  const code = myFighterCode();
  const text = 'Kannst du meinen Kämpfer bei SCHULHOF BRAWL besiegen? 🥊 Gib im Profil unter "Code eingeben" ein: ' + code + ' #SchulhofBrawl';
  try { if (navigator.clipboard) await navigator.clipboard.writeText(code); } catch (e) { }
  const Cap = window.Capacitor;
  if (Cap && Cap.isNativePlatform && Cap.isNativePlatform() && Cap.Plugins && Cap.Plugins.Share) { try { await Cap.Plugins.Share.share({ title: 'Schulhof Brawl', text }); return; } catch (e) { return; } }
  if (navigator.share) { try { await navigator.share({ text, title: 'Schulhof Brawl' }); return; } catch (e) { if (e && e.name === 'AbortError') return; } }
  UI.toast('CODE KOPIERT!', 'Schick ihn deinen Freunden.', 'share');
}
async function shareImage(c, text) {
  const url = c.toDataURL('image/png');
  const Cap = window.Capacitor;
  if (Cap && Cap.isNativePlatform && Cap.isNativePlatform() && Cap.Plugins && Cap.Plugins.Share) {
    try {
      if (Cap.Plugins.Filesystem) { const r = await Cap.Plugins.Filesystem.writeFile({ path: 'schulhof-brawl-share.png', data: url.split(',')[1], directory: 'CACHE' }); await Cap.Plugins.Share.share({ title: 'Schulhof Brawl', text, files: [r.uri] }); }
      else await Cap.Plugins.Share.share({ title: 'Schulhof Brawl', text });
      return;
    } catch (e) { if (String(e).includes('cancel')) return; }
  }
  try {
    const blob = await (await fetch(url)).blob();
    const file = new File([blob], 'schulhof-brawl.png', { type: 'image/png' });
    if (navigator.canShare && navigator.canShare({ files: [file] })) { await navigator.share({ files: [file], text, title: 'Schulhof Brawl' }); return; }
  } catch (e) { if (e && e.name === 'AbortError') return; }
  UI.sharePreview(url, text);
}


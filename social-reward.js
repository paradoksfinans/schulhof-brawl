/* Schulhof Brawl – Anbindung an die Social-Reward-Plattform.
 *
 * Läuft das Spiel in der Social-Reward-App (iframe), meldet es Siege, Level-Aufstiege, Erfolge,
 * Turniersiege und Aufstiege in die nächste Liga als Belohnungs-Anfragen. Wie viele SRC es dafür gibt,
 * entscheidet allein der Server (Admin → Spiele → Belohnungsregeln).
 * Wird das Spiel direkt geöffnet (Browser, GitHub Pages), ist sr.connected false und hier passiert nichts.
 *
 * Diese Datei wird nach dem Spielcode geladen und hängt sich an bestehende Funktionen
 * (applyFightStats, addXP, checkAch), ohne sie zu verändern.
 */
(function () {
  'use strict';
  // Only accept the Social Reward host app (web, iOS, Android); the local dev host only when the game itself runs locally.
  const HOST_ORIGINS = ['https://play.socialrewardcoin.com', 'capacitor://localhost', 'https://localhost'].concat(/^(localhost|127\.0\.0\.1)$/.test(location.hostname) ? ['http://localhost:5173'] : []);
  if (!window.SocialReward) return;

  var sr = null;
  function on() { return !!(sr && sr.connected); }

  // Eigene ID pro Spielstand: Wiederholte Meldungen (Neuladen, Netzfehler) zählen nur einmal.
  function sid() {
    if (!save.srId) { save.srId = Date.now().toString(36) + Math.random().toString(36).slice(2, 6); persist(); }
    return save.srId;
  }

  function reward(rule, key, score) {
    if (!on()) return;
    sr.claimReward(rule, { key: ('sb-' + sid() + '-' + key).replace(/[^A-Za-z0-9_.:-]/g, '_').slice(0, 80), score: score })
      .then(function (r) {
        if (r.granted > 0 && !r.replayed) { try { UI.toast('+' + r.granted + ' SRC', 'Social Reward', 'medal'); } catch (e) {} }
      })
      .catch(function () {}); // Tageslimit, Abklingzeit usw. sind normal
  }

  var lastScoreAt = 0;
  function submitWins() {
    if (!on() || Date.now() - lastScoreAt < 60000) return;
    lastScoreAt = Date.now();
    sr.submitScore(save.rec.wins).catch(function () { lastScoreAt = 0; });
  }

  function hook() {
    var origStats = applyFightStats;
    applyFightStats = function (res) {
      var r = origStats.apply(this, arguments);
      try { if (on() && res && res.won) { reward('fight_win', 'w' + save.rec.wins, res.hits); submitWins(); } } catch (e) {}
      return r;
    };

    var origXP = addXP;
    addXP = function () {
      var before = save.level;
      var r = origXP.apply(this, arguments);
      try { for (var lv = before + 1; lv <= save.level; lv++) reward('level_up', 'lv' + lv, lv); } catch (e) {}
      return r;
    };

    // checkAch läuft nach jedem Kampf und jedem Aufstieg: dort Erfolge, Turniersiege und Aufstiege vergleichen
    var seen = null;
    function snap() { return { ach: Object.assign({}, save.ach), cups: save.rec.cups, tier: save.tier, champ: !!save.champion }; }
    try { if (save) seen = snap(); } catch (e) {}
    var origAch = checkAch;
    checkAch = function () {
      if (!seen) seen = snap();
      var r = origAch.apply(this, arguments);
      try {
        if (on()) {
          Object.keys(save.ach).forEach(function (id) { if (save.ach[id] && !seen.ach[id]) reward('achievement', 'a-' + id); });
          for (var c = seen.cups + 1; c <= save.rec.cups; c++) reward('tournament_win', 'c' + c, c);
          for (var t = seen.tier + 1; t <= save.tier; t++) reward('promotion', 't' + t, t);
          if (save.champion && !seen.champ) reward('promotion', 'champion', 5);
        }
        seen = snap();
      } catch (e) {}
      return r;
    };
  }

  try { hook(); } catch (e) { return; }

  window.SocialReward.init({ timeout: 3000, hostOrigins: HOST_ORIGINS }).then(function (client) {
    sr = client;
    if (!on()) return;
    document.documentElement.classList.add('in-platform');
    sr.ready();
  });
})();

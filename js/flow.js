/* ==========================================================================
   ЛЕДОКОЛ // flow
   Экраны, HUD, старт/пауза/финал, рекорд и переключатель звука.
   ========================================================================== */

(function () {
  'use strict';

  var L = window.LEDOKOL;
  if (!L) return;

  var el = L.el;
  var g = L.game;
  var cfg = L.cfg;

  var screens = {
    menu: el.screenMenu,
    paused: el.screenPause,
    over: el.screenOver
  };

  var bannerTimer = null;
  var toastTimer = null;
  var hudCache = {
    score: null,
    best: null,
    integrity: null,
    heat: null,
    wave: null,
    combo: null,
    low: null,
    frost: null,
    heatDisabled: null
  };

  /* ── screens / state ───────────────────────────────────────────────────── */

  function setState(state) {
    g.state = state;
    document.body.dataset.state = state;
    if (state !== 'playing') {
      el.btnPause.setAttribute('aria-pressed', 'false');
    }
    updateHud(true);
  }

  function setScreen(name, focus) {
    for (var key in screens) {
      if (!Object.prototype.hasOwnProperty.call(screens, key)) continue;
      var node = screens[key];
      var on = key === name;
      node.setAttribute('aria-hidden', on ? 'false' : 'true');
      try { node.inert = !on; } catch (err) { /* старые браузеры */ }
    }

    if (name && focus) {
      var target = name === 'paused' ? el.btnResume
        : name === 'over' ? el.btnRestart
          : el.btnStart;
      window.setTimeout(function () {
        if (target && document.body.dataset.state !== 'playing') {
          try { target.focus({ preventScroll: true }); } catch (err) { target.focus(); }
        }
      }, 90);
    }
  }

  L.setState = setState;
  L.setScreen = setScreen;

  /* ── banner / toast ────────────────────────────────────────────────────── */

  L.showBanner = function (title, sub, danger, duration) {
    el.bannerTitle.textContent = title;
    el.bannerSub.textContent = sub || '';
    el.banner.classList.toggle('is-danger', !!danger);
    el.banner.classList.add('is-on');
    if (bannerTimer) window.clearTimeout(bannerTimer);
    bannerTimer = window.setTimeout(function () {
      el.banner.classList.remove('is-on');
    }, duration || 2200);
  };

  L.showToast = function () {
    el.toast.classList.add('is-on');
    if (toastTimer) window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(function () {
      el.toast.classList.remove('is-on');
    }, 9000);
  };

  L.hideToast = function () {
    el.toast.classList.remove('is-on');
    if (toastTimer) {
      window.clearTimeout(toastTimer);
      toastTimer = null;
    }
  };

  /* ── HUD ───────────────────────────────────────────────────────────────── */

  function updateHud(force) {
    var score = L.fmt(g.score);
    if (force || score !== hudCache.score) {
      el.score.textContent = score;
      hudCache.score = score;
    }

    var best = L.fmt(g.best);
    if (force || best !== hudCache.best) {
      el.best.textContent = best;
      hudCache.best = best;
    }

    var integrity = Math.round(g.integrity);
    if (force || integrity !== hudCache.integrity) {
      el.integrityFill.style.width = integrity + '%';
      el.integrityText.textContent = integrity + '%';
      el.integrityBar.setAttribute('aria-valuenow', String(integrity));
      hudCache.integrity = integrity;
    }

    var heat = Math.round(g.heat);
    if (force || heat !== hudCache.heat) {
      el.heatFill.style.width = heat + '%';
      el.heatPct.textContent = heat + '%';
      hudCache.heat = heat;
    }

    var heatDisabled = !(g.state === 'playing' && g.heat >= 100);
    if (force || heatDisabled !== hudCache.heatDisabled) {
      el.heatBtn.disabled = heatDisabled;
      el.heatBtn.setAttribute('aria-label', heatDisabled
        ? 'Тепловой удар: заряжается'
        : 'Тепловой удар: готов. Нажмите, чтобы испарить лёд');
      hudCache.heatDisabled = heatDisabled;
    }

    var wave = 'v1.0.' + g.wave;
    if (force || wave !== hudCache.wave) {
      el.waveLabel.textContent = wave;
      hudCache.wave = wave;
    }

    var combo = g.combo;
    if (force || combo !== hudCache.combo) {
      if (combo >= 2) {
        el.combo.textContent = '×' + combo + ' КОМБО';
        el.combo.classList.add('is-on');
        if (el.combo.animate) {
          el.combo.animate(
            [
              { transform: 'translate(-50%, 4px) scale(1.3)' },
              { transform: 'translate(-50%, 4px) scale(1)' }
            ],
            { duration: 220, easing: 'ease-out' }
          );
        }
      } else {
        el.combo.classList.remove('is-on');
      }
      hudCache.combo = combo;
    }

    var low = g.state === 'playing' && g.integrity <= 30;
    if (force || low !== hudCache.low) {
      document.body.dataset.low = low ? 'true' : 'false';
      hudCache.low = low;
    }

    var frost = Math.round((1 - g.integrity / 100) * 85) / 100;
    if (force || Math.abs(frost - hudCache.frost) > 0.005) {
      if (el.fxFrost) el.fxFrost.style.opacity = frost.toFixed(2);
      hudCache.frost = frost;
    }
  }

  L.updateHud = updateHud;

  function updateBestLabels() {
    var best = L.fmt(g.best);
    el.best.textContent = best;
    el.menuBest.textContent = best;
    el.overBest.textContent = best;
  }

  L.updateBestLabels = updateBestLabels;

  /* ── sound ─────────────────────────────────────────────────────────────── */

  function applyMuted(muted) {
    document.body.dataset.muted = muted ? 'true' : 'false';
    el.btnSound.setAttribute('aria-pressed', muted ? 'true' : 'false');
    el.btnSound.setAttribute('aria-label', muted ? 'Включить звук' : 'Выключить звук');
    if (el.btnSoundMenu) {
      el.btnSoundMenu.textContent = muted ? 'звук: выкл' : 'звук: вкл';
    }
  }

  L.applyMuted = applyMuted;

  L.toggleMute = function () {
    if (L.sfx && L.sfx.init) L.sfx.init();
    var muted = L.sfx.toggleMuted();
    applyMuted(muted);
    if (!muted && L.sfx.click) L.sfx.click();
  };

  /* ── flow ──────────────────────────────────────────────────────────────── */

  function clearOverTimer() {
    if (g.overTimer) {
      window.clearTimeout(g.overTimer);
      g.overTimer = null;
    }
  }

  L.startGame = function () {
    clearOverTimer();

    if (L.sfx && L.sfx.init) L.sfx.init();
    L.resetWorld();
    L.hideToast();

    g.score = 0;
    g.combo = 0;
    g.comboT = 0;
    g.integrity = 100;
    g.wave = 1;
    g.waveT = cfg.waveTime;
    g.heat = 0;
    g.heatReady = false;
    g.elapsed = 0;
    g.spawnT = 0.7;
    g.bossDelay = 0;
    g.newRecord = false;
    g.shake = 0;
    g.flashA = 0;
    g.stats = { patched: 0, shattered: 0, bestCombo: 0, data: 0, clicks: 0 };

    document.body.dataset.low = 'false';
    setState('playing');
    setScreen(null);
    updateHud(true);

    if (!g.tutorialDone) L.showToast();

    L.showBanner('ПАТЧ v1.0.1', 'СПАСИ РЕЛИЗ');
    if (L.sfx) L.sfx.wave();

    if (document.activeElement && document.activeElement.blur) {
      document.activeElement.blur();
    }
  };

  L.pauseGame = function () {
    if (g.state !== 'playing') return;
    setState('paused');
    setScreen('paused', true);
    if (L.sfx) L.sfx.click();
  };

  L.resumeGame = function () {
    if (g.state !== 'paused') return;
    setState('playing');
    setScreen(null);
    if (L.sfx) L.sfx.click();
    if (document.activeElement && document.activeElement.blur) {
      document.activeElement.blur();
    }
  };

  L.toMenu = function () {
    clearOverTimer();
    L.hideToast();
    el.banner.classList.remove('is-on');

    L.resetWorld();
    g.score = 0;
    g.combo = 0;
    g.comboT = 0;
    g.integrity = 100;
    g.heat = 0;
    g.heatReady = false;
    g.wave = 1;
    g.shake = 0;

    document.body.dataset.low = 'false';
    updateBestLabels();
    setState('menu');
    setScreen('menu', true);
  };

  L.endGame = function () {
    if (g.state === 'over') return;

    setState('over');
    setScreen(null);
    clearOverTimer();

    g.combo = 0;
    g.comboT = 0;
    g.shake = 30;
    L.flash(0.85, '#ff4d8d');
    L.hideToast();
    el.banner.classList.remove('is-on');

    if (L.sfx) L.sfx.gameOver();

    g.newRecord = g.score > g.best;
    if (g.newRecord) {
      g.best = g.score;
      L.saveBest(g.best);
    }
    updateBestLabels();

    L.addBurst(L.W / 2, L.damageY, '#ff4d8d', 54, 340, 4);
    L.addBurst(L.W / 2, L.damageY, '#ffcf5c', 20, 210, 2.4);

    g.overTimer = window.setTimeout(function () {
      g.overTimer = null;

      el.overScore.textContent = L.fmt(g.score);
      el.overBest.textContent = L.fmt(g.best);
      el.overPatched.textContent = String(g.stats.patched);
      el.overWave.textContent = String(g.wave);
      el.overMeta.textContent = 'ОСКОЛКОВ: ' + g.stats.shattered +
        ' · КОМБО: ×' + g.stats.bestCombo +
        ' · ' + Math.max(1, Math.round(g.elapsed)) + ' С';

      if (g.newRecord) {
        el.overNote.textContent = 'Новый рекорд! Релиз ещё можно спасти — попробуй прогнать деплой чище.';
      } else if (g.wave >= 6) {
        el.overNote.textContent = 'Сервер ушёл в криосон на волне ' + g.wave +
          '. Тепловой удар и цепные комбо помогут продержаться дольше.';
      } else {
        el.overNote.textContent = 'Релизный сервер ушёл в криосон. Отражай осколки точнее и собирай цепочки — они дают больше очков.';
      }

      setScreen('over', true);
    }, 850);
  };

  /* ── init ──────────────────────────────────────────────────────────────── */

  L.initUI = function () {
    g.best = L.readBest();
    updateBestLabels();
    applyMuted(!!L.sfx.muted);
    setState('menu');
    setScreen('menu', false);
    updateHud(true);
  };
})();

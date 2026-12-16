/* ==========================================================================
   ЛЕДОКОЛ // flow
   Экраны, HUD, старт/пауза/финал, панель башен и волновой цикл.
   ========================================================================== */

(function () {
  'use strict';

  var L = window.LEDOKOL;
  if (!L) return;

  var el = L.el;
  var g = L.game;
  var cfg = L.cfg;

  function clamp(v, min, max) { return v < min ? min : v > max ? max : v; }

  var screens = {
    menu: el.screenMenu,
    levels: el.screenLevels,
    arsenal: el.screenArsenal,
    paused: el.screenPause,
    over: el.screenOver,
    victory: el.screenVictory,
    gacha: el.screenGacha
  };

  var bannerTimer = null;
  var toastTimer = null;
  var panelSig = '';
  var previewSig = '';
  var bossSig = 'off';
  var hudCache = {
    score: null,
    best: null,
    integrity: null,
    wave: null,
    combo: null,
    level: null,
    xp: null,
    coins: null,
    sparks: null,
    shields: null,
    energy: null,
    low: null,
    frost: null
  };

  /* ── screens / state ───────────────────────────────────────────────────── */

  function setState(state) {
    g.state = state;
    document.body.dataset.state = state;
    if (state !== 'playing') {
      el.btnPause.setAttribute('aria-pressed', 'false');
    }
    if (state !== 'playing') hideTowerPanel();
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
      var levelTarget = null;
      if (name === 'levels' && el.levelGrid) {
        levelTarget = el.levelGrid.querySelector('button:not([disabled])');
      }
      var target = name === 'paused' ? el.btnResume
        : name === 'over' ? el.btnRestart
          : name === 'victory' ? el.btnVictoryNext
            : name === 'levels' ? (levelTarget || el.btnLevelsBack)
              : name === 'arsenal' ? el.btnArsenalBack
                : name === 'gacha' ? el.btnGachaPull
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
    }, 8500);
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

    var sectorLabel = 'СЕКТОР ' + (g.level || 1) + '/' + (L.levelCount || 12);
    if (force || sectorLabel !== hudCache.level) {
      el.levelLabel.textContent = sectorLabel;
      hudCache.level = sectorLabel;
    }

    var sparks = L.sparks ? L.sparks() : 0;
    if (force || sparks !== hudCache.sparks) {
      if (el.sparksValue) el.sparksValue.textContent = String(sparks);
      hudCache.sparks = sparks;
    }

    var energy = g.energy || 0;
    if (force || energy !== hudCache.energy) {
      if (el.energyValue) el.energyValue.textContent = String(energy);
      hudCache.energy = energy;
    }

    var coins = g.coins || 0;
    if (force || coins !== hudCache.coins) {
      if (el.coinsValue) el.coinsValue.textContent = String(coins);
      hudCache.coins = coins;
    }

    var rollCost = L.gachaCostValue || 20;
    var xpPct = Math.max(0, Math.min(100, (coins / rollCost) * 100));
    if (force || Math.abs(xpPct - hudCache.xp) > 0.4) {
      el.xpFill.style.width = xpPct.toFixed(1) + '%';
      el.xpBar.setAttribute('aria-valuenow', String(Math.round(xpPct)));
      hudCache.xp = xpPct;
    }

    var shields = g.shields || 0;
    if (force || shields !== hudCache.shields) {
      el.shieldBadge.hidden = shields <= 0;
      el.shieldCount.textContent = '×' + shields;
      hudCache.shields = shields;
    }

    var integrity = Math.round(g.integrity);
    if (force || integrity !== hudCache.integrity) {
      el.integrityFill.style.width = integrity + '%';
      el.integrityText.textContent = integrity + '%';
      el.integrityBar.setAttribute('aria-valuenow', String(integrity));
      hudCache.integrity = integrity;
    }

    var wave;
    var wavesTotal = g.levelWaves || 0;
    var waveNo = g.wave + (wavesTotal ? '/' + wavesTotal : '');
    if (g.phase === 'build') {
      wave = 'ВОЛНА ' + waveNo + ' · ПОДГОТОВКА';
    } else {
      wave = 'ВОЛНА ' + waveNo + ' · ' + g.waveKilled + '/' + Math.max(g.waveKilled, g.waveTotal);
    }
    if (g.event && L.eventInfo && L.eventInfo[g.event]) {
      wave += ' · ' + L.eventInfo[g.event].title;
    }
    if (force || wave !== hudCache.wave) {
      el.waveLabel.textContent = wave;
      hudCache.wave = wave;
    }

    var combo = g.combo;
    if (force || combo !== hudCache.combo) {
      if (combo >= 3) {
        el.combo.textContent = '×' + combo + ' ПОТОК';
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

    updateAction();
    updateBossBar();
    renderWavePreview();
    syncTowerPanel();
  }

  L.updateHud = updateHud;

  function updateAction() {
    var btn = el.actionBtn;
    if (!btn) return;

    if (g.state !== 'playing') {
      btn.disabled = true;
      btn.classList.remove('is-build');
      btn.classList.add('is-heat');
      if (el.actionLabel) el.actionLabel.textContent = 'ТЕПЛОВОЙ ИМПУЛЬС';
      if (el.actionPct) el.actionPct.textContent = '—';
      if (el.actionFill) el.actionFill.style.width = '0%';
      return;
    }

    if (g.phase === 'build') {
      btn.disabled = false;
      btn.classList.add('is-build');
      btn.classList.remove('is-heat');
      if (el.actionLabel && el.actionLabel.dataset.mode !== 'build') {
        el.actionLabel.innerHTML = 'В БОЙ <kbd>SPACE</kbd>';
        el.actionLabel.dataset.mode = 'build';
      }
      if (el.actionPct) el.actionPct.textContent = Math.max(0, Math.ceil(g.buildT)) + 'с';
      if (el.actionFill) el.actionFill.style.width = clamp((g.buildT || 0) / 18, 0, 1) * 100 + '%';
      btn.setAttribute('aria-label', 'Начать волну ' + g.wave);
    } else {
      var heat = Math.round(g.heat);
      btn.classList.remove('is-build');
      btn.classList.add('is-heat');
      btn.disabled = heat < 100;
      if (el.actionLabel && el.actionLabel.dataset.mode !== 'heat') {
        el.actionLabel.textContent = 'ТЕПЛОВОЙ ИМПУЛЬС';
        el.actionLabel.dataset.mode = 'heat';
      }
      if (el.actionPct) el.actionPct.textContent = heat + '%';
      if (el.actionFill) el.actionFill.style.width = heat + '%';
      btn.setAttribute('aria-label', heat < 100
        ? 'Тепловой импульс заряжается: ' + heat + '%'
        : 'Тепловой импульс готов. Испаряет лёд');
    }
  }

  /* Полоска босса в HUD: босс может быть далеко от центра экрана,
     поэтому HP и статус показываем закреплённой панелью, а не над осколком. */
  function updateBossBar() {
    var bar = el.bossBar;
    if (!bar) return;

    var boss = null;
    var list = L.shards || [];
    for (var i = 0; i < list.length; i++) {
      var s = list[i];
      if (s.kind !== 'boss' || s.dead) continue;
      if (!boss || s.dist > boss.dist) boss = s;
    }

    if (!boss || g.state !== 'playing') {
      if (bossSig !== 'off') {
        bar.classList.remove('is-on');
        bar.classList.remove('is-danger');
        bar.setAttribute('aria-hidden', 'true');
        bossSig = 'off';
      }
      return;
    }

    var maxHp = Math.max(1, boss.maxHp || 1);
    var pct = clamp(boss.hp / maxHp, 0, 1);
    var state = '';
    if (boss.bossType === 'warden') state = boss.shieldOpen ? 'УЯЗВИМ' : 'ЩИТ АКТИВЕН';
    else if (boss.bossType === 'iceberg') state = 'СЛАБЫЙ СЕКТОР ×2.5';
    else if (boss.bossType === 'drifter') state = 'ВЕЕР ЛЬДА';

    var sig = boss.name + '|' + Math.round(pct * 100) + '|' + state;
    if (sig === bossSig) return;
    bossSig = sig;

    var hp = Math.max(0, Math.ceil(boss.hp));
    bar.classList.add('is-on');
    bar.classList.toggle('is-danger', pct <= 0.33);
    bar.setAttribute('aria-hidden', 'false');
    bar.setAttribute('aria-valuenow', String(Math.round(pct * 100)));
    bar.setAttribute('aria-label', (boss.name || 'БОСС') + ': ' + hp + ' из ' + Math.round(maxHp) + ' HP');
    if (el.bossName) el.bossName.textContent = boss.name || 'БОСС';
    if (el.bossState) el.bossState.textContent = state;
    if (el.bossHp) el.bossHp.textContent = hp + ' / ' + Math.round(maxHp);
    if (el.bossFill) el.bossFill.style.width = (pct * 100).toFixed(1) + '%';
  }

  L.updateBossBar = updateBossBar;

  var PREVIEW_ICON = {
    ice: '❄', splitter: '⋔', armored: '▣', glitch: '⚠',
    core: '◉', phantom: '◈', repair: '✚', data: '01', boss: '☠', spike: '▲'
  };
  var PREVIEW_ORDER = ['ice', 'splitter', 'armored', 'glitch', 'core', 'phantom', 'repair', 'data', 'boss'];

  function renderWavePreview() {
    var box = el.wavePreview;
    if (!box) return;

    if (g.state !== 'playing') {
      box.classList.remove('is-on');
      previewSig = '';
      return;
    }

    var sig = g.phase + '|' + g.wave + '|' + Math.ceil(g.buildT || 0) + '|' +
      g.waveKilled + '|' + g.waveTotal + '|' + (g.plan ? g.plan.list.length : 0);
    if (sig === previewSig) return;
    previewSig = sig;

    box.classList.add('is-on');

    if (g.phase === 'build') {
      var plan = g.plan || L.makePlan(g.wave);
      var counts = {};
      for (var i = 0; i < plan.list.length; i++) {
        var kind = plan.list[i].kind;
        counts[kind] = (counts[kind] || 0) + 1;
      }

      var html = '<span class="wp__label">ДАЛЬШЕ</span>';
      for (var k = 0; k < PREVIEW_ORDER.length; k++) {
        var id = PREVIEW_ORDER[k];
        if (!counts[id]) continue;
        html += '<span class="wp__chip wp__chip--' + id + '"><b>' +
          (PREVIEW_ICON[id] || '·') + '</b>×' + counts[id] + '</span>';
      }
      if (plan.event && L.eventInfo[plan.event]) {
        html += '<span class="wp__event">' + L.eventInfo[plan.event].title + '</span>';
      }
      html += '<span class="wp__timer">' + Math.max(0, Math.ceil(g.buildT)) + 'с</span>';
      box.innerHTML = html;
    } else {
      var total = Math.max(g.waveTotal, g.waveKilled);
      var pct = total ? clamp(g.waveKilled / total, 0, 1) * 100 : 0;
      box.innerHTML =
        '<span class="wp__label">ПРОГРЕСС</span>' +
        '<span class="wp__bar"><i style="width:' + pct.toFixed(1) + '%"></i></span>' +
        '<span class="wp__count">' + g.waveKilled + ' / ' + total + '</span>';
    }
  }

  /* ── панель площадки ───────────────────────────────────────────────────── */

  function towerLevelPips(level) {
    var out = '';
    for (var i = 0; i < 3; i++) {
      out += '<i class="' + (i < level ? 'is-on' : '') + '"></i>';
    }
    return '<span class="tp__pips">' + out + '</span>';
  }

  function buildPanelHtml() {
    var unlocked = L.unlockedTowerTypes ? L.unlockedTowerTypes() : L.towerOrder.slice();
    var gachaBtn = '<button class="tp__gacha" type="button" data-action="gacha">◈ ГАЧА ТУРЕЛЕЙ</button>';
    var html = '<div class="tp__head">' +
      '<span class="tp__title">НОВАЯ ТУРЕЛЬ</span>' +
      '<span class="tp__hint">ВЫБЕРИ БАШНЮ</span>' +
      '<span class="tp__stats">ОТКРЫТО ' + unlocked.length + '/' + (L.towerOrder ? L.towerOrder.length : 16) + '</span>' +
      '<button class="tp__close" type="button" data-action="close" aria-label="Закрыть">×</button>' +
      '</div><div class="tp__builds">';

    var order = L.towerOrder || [];
    for (var i = 0; i < order.length; i++) {
      var type = order[i];
      if (unlocked.indexOf(type) < 0) continue;
      var def = L.towerTypes[type];
      var afford = (g.energy || 0) >= def.cost;
      var stars = L.gachaStars ? L.gachaStars(type) : 0;
      html += '<button class="build' + (afford ? '' : ' is-off') + '" type="button" ' +
        'data-action="build" data-type="' + type + '"' +
        (afford ? '' : ' disabled') +
        ' style="--tower:' + def.color + '">' +
        '<span class="build__icon">' + def.icon + '</span>' +
        '<span class="build__name">' + def.name + (stars ? ' <b>★' + stars + '</b>' : '') + '</span>' +
        '<span class="build__cost">' + def.cost + ' ⚡</span>' +
        '<span class="build__desc">' + def.desc + '</span>' +
        '</button>';
    }
    return html + '</div><div class="tp__foot">' + gachaBtn + '</div>';
  }

  function towerPanelHtml() {
    if (g.selected == null || g.selected < 0) {
      return g.place ? buildPanelHtml() : '';
    }
    var tower = L.towerAt ? L.towerAt(g.selected) : null;
    if (!tower) return g.place ? buildPanelHtml() : '';

    var def2 = L.towerTypes[tower.type];
    var upCost = L.towerUpgradeCost(tower);
    var sell = L.towerSellValue(tower);
    var maxed = tower.level >= 3;
    var canUp = !maxed && (g.energy || 0) >= upCost;
    var stats = L.towerStats(tower);
    var stars = L.gachaStars ? L.gachaStars(tower.type) : 0;
    var isSupport = def2.role === 'support';

    var statLine = isSupport
      ? 'ПОДДЕРЖКА' +
        (def2.coins
          ? ' · +' + Math.round(def2.coins[clamp(tower.level - 1, 0, 2)] *
            (1 + (L.metaBonus ? L.metaBonus(tower.type).range : 0))) + ' ◈/ВОЛНА'
          : '') +
        (tower.type === 'amp' && L.ampAuraRadius
          ? ' · АУРА ⌀' + Math.round(L.ampAuraRadius(tower) * 2) + ''
          : '')
      : 'УРОН ' + stats.dmg.toFixed(1) + ' · ТЕМП ' + stats.cd.toFixed(2) + 'с';

    return '<div class="tp__head">' +
      '<span class="tp__title" style="color:' + def2.color + '">' + def2.icon + ' ' + def2.name + '</span>' +
      towerLevelPips(tower.level) +
      (stars ? '<span class="tp__stars" title="Звёзды гачи">★' + stars + '</span>' : '') +
      '<span class="tp__stats">' + statLine + '</span>' +
      '<button class="tp__close" type="button" data-action="close" aria-label="Закрыть">×</button>' +
      '</div>' +
      '<div class="tp__actions">' +
      '<button class="tbtn tbtn--up' + (canUp ? '' : ' is-off') + '" type="button" data-action="upgrade"' +
      (canUp ? '' : ' disabled') + '>' +
      (maxed ? 'МАКС. УРОВЕНЬ' : 'УЛУЧШИТЬ <b>' + upCost + ' ⚡</b>') + '</button>' +
      '<button class="tbtn" type="button" data-action="target"' + (isSupport ? ' disabled' : '') + '>ЦЕЛЬ: <b>' +
      (L.targetLabel ? L.targetLabel(tower.mode) : tower.mode) + '</b></button>' +
      '<button class="tbtn tbtn--sell" type="button" data-action="sell">ПРОДАТЬ <b>+' +
      sell + ' ⚡</b></button>' +
      '</div>';
  }

  function renderTowerPanel() {
    if (!el.towerPanel) return;
    if ((g.selected == null || g.selected < 0) && !g.place) {
      panelSig = '';
      return;
    }
    el.towerPanel.innerHTML = towerPanelHtml();
    panelSig = panelSignature();
  }

  function panelSignature() {
    var t = g.selected >= 0 && L.towerAt ? L.towerAt(g.selected) : null;
    var unlocked = L.unlockedTowerTypes ? L.unlockedTowerTypes().length : 0;
    return [
      g.selected,
      g.place ? 'p' : '-',
      unlocked,
      g.energy,
      g.coins,
      g.state,
      g.phase,
      t ? t.type : '-',
      t ? t.level : 0,
      t ? t.mode : '-'
    ].join('|');
  }

  function syncTowerPanel() {
    if (!el.towerPanel) return;
    if ((g.selected == null || g.selected < 0) && !g.place) return;
    var sig = panelSignature();
    if (sig !== panelSig) renderTowerPanel();
  }

  function openTowerPanel() {
    if (!el.towerPanel) return;
    el.towerPanel.classList.add('is-on');
    el.towerPanel.setAttribute('aria-hidden', 'false');
    document.body.dataset.panel = 'true';
    renderTowerPanel();
  }

  function showTowerPanel(slot) {
    if (!el.towerPanel) return;
    g.place = null;
    g.selected = slot;
    openTowerPanel();
  }

  function showBuildPanel(x, y) {
    if (!el.towerPanel) return;
    g.selected = -1;
    g.place = { x: x, y: y };
    openTowerPanel();
  }

  function hideTowerPanel() {
    if (!el.towerPanel) return;
    el.towerPanel.classList.remove('is-on');
    el.towerPanel.setAttribute('aria-hidden', 'true');
    document.body.dataset.panel = 'false';
    g.selected = -1;
    g.place = null;
    panelSig = '';
  }

  L.showTowerPanel = showTowerPanel;
  L.showBuildPanel = showBuildPanel;
  L.hideTowerPanel = hideTowerPanel;

  function onPanelClick(e) {
    var node = e.target;
    while (node && node !== el.towerPanel && !(node.getAttribute && node.getAttribute('data-action'))) {
      node = node.parentNode;
    }
    if (!node || node === el.towerPanel) return;

    e.preventDefault();
    var action = node.getAttribute('data-action');
    var slot = g.selected;

    if (action === 'close') {
      hideTowerPanel();
    } else if (action === 'build') {
      L.buildTower(node.getAttribute('data-type'));
    } else if (action === 'upgrade') {
      if (slot >= 0) L.upgradeTower(slot);
    } else if (action === 'sell') {
      if (slot >= 0) L.sellTower(slot);
    } else if (action === 'target') {
      if (slot >= 0) L.cycleTarget(slot);
    } else if (action === 'gacha') {
      L.openGacha();
    }
  }

  L.action = function () {
    if (g.state !== 'playing') return;
    if (g.phase === 'build') L.startWave();
    else L.useHeat();
  };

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

  L.startGame = function (level) {
    clearOverTimer();

    if (L.sfx && L.sfx.init) L.sfx.init();

    var n = level != null ? (level | 0) : (L.nextLevel ? L.nextLevel() : 1);
    if (L.levelInfo && !L.levelInfo(n)) n = 1;
    if (L.levelUnlocked && !L.levelUnlocked(n)) n = 1;
    var info = L.levelInfo ? L.levelInfo(n) : { name: 'СЕКТОР', waves: 5 };

    g.level = n;
    // У каждого сектора свой маршрут — перестраиваем трассу и площадки.
    if (L.buildPath) L.buildPath();
    L.resetWorld();
    if (L.resetUpgrades) L.resetUpgrades();
    L.hideToast();
    hideTowerPanel();

    g.levelWaves = info.waves;
    g.coins = L.walletCoins ? L.walletCoins() : (g.coins || 0);
    g.bossCount = 0;
    g.coreSeen = false;
    g.phantomSeen = false;
    g.repairSeen = false;
    g.score = 0;
    g.integrity = 100;
    g.phase = 'build';
    g.wave = 1;
    g.buildT = 18;
    g.energy = L.levelStartEnergy ? L.levelStartEnergy(n) : 24;
    g.heat = 0;
    g.heatReady = false;
    g.elapsed = 0;
    g.newRecord = false;
    g.shake = 0;
    g.flashA = 0;
    g.waveKilled = 0;
    g.waveTotal = 0;
    g.waveLeaked = 0;
    g.queue.length = 0;
    g.plan = L.makePlan(1);
    g.stats = { kills: 0, leaks: 0, data: 0, built: 0, upgrades: 0, bestCombo: 0, patched: 0, shattered: 0, clicks: 0 };

    document.body.dataset.low = 'false';
    document.body.dataset.panel = 'false';
    setState('playing');
    setScreen(null);
    updateHud(true);

    if (!g.tutorialDone) L.showToast();

    L.showBanner('СЕКТОР ' + n + ' // ' + info.name,
      info.waves + ' ВОЛН · БОСС КАЖДУЮ 4-Ю · ⚡ ТОЛЬКО НА СЕКТОР', false, 2600);
    if (L.sfx) L.sfx.wave();

    if (document.activeElement && document.activeElement.blur) {
      document.activeElement.blur();
    }
  };

  L.restartLevel = function () {
    L.startGame(g.level || 1);
  };

  L.nextLevelStart = function () {
    var next = (g.level || 1) + 1;
    if (L.levelInfo && L.levelInfo(next) && L.levelUnlocked(next)) {
      L.startGame(next);
    } else if (L.openLevels) {
      L.openLevels();
    }
  };

  function renderModules() {
    var box = el.pauseModules;
    if (!box) return;

    var counts = {};
    for (var t = 0; t < g.towers.length; t++) {
      var id = g.towers[t].type;
      counts[id] = (counts[id] || 0) + 1;
    }

    box.innerHTML = '';

    var title = document.createElement('span');
    title.className = 'modules__title';
    title.textContent = g.towers.length ? 'АКТИВНЫЕ БАШНИ' : 'БАШЕН ПОКА НЕТ';
    box.appendChild(title);

    if (!g.towers.length) {
      var empty = document.createElement('span');
      empty.className = 'module module--empty';
      empty.textContent = 'Построй башню на свободном месте у трассы';
      box.appendChild(empty);
    } else {
      var order = L.towerOrder || [];
      for (var i = 0; i < order.length; i++) {
        var type = order[i];
        if (!counts[type]) continue;
        var def = L.towerTypes[type];
        var chipT = document.createElement('span');
        chipT.className = 'module module--tower';
        chipT.textContent = def.icon + ' ' + def.name + ' ×' + counts[type];
        box.appendChild(chipT);
      }
    }

    var wallet = document.createElement('span');
    wallet.className = 'module module--coin';
    wallet.textContent = '◈ ' + (g.coins || 0) + ' МОНЕТ · ✦ ' + (L.sparks ? L.sparks() : 0) + ' ИСКР';
    box.appendChild(wallet);
  }

  /* ── победа в секторе ─────────────────────────────────────────────────── */

  function starsRow(n) {
    var out = '';
    for (var i = 0; i < 3; i++) {
      out += '<i class="' + (i < n ? 'is-on' : '') + '" aria-hidden="true">★</i>';
    }
    return out;
  }

  L.finishLevel = function () {
    var g2 = L.game;
    if (g2.state !== 'playing') return;

    var n = g2.level || 1;
    var info = L.levelInfo ? L.levelInfo(n) : { name: 'СЕКТОР', waves: g2.levelWaves || 0 };
    var res = L.levelResult ? L.levelResult() : { stars: 3 };
    var reward = L.completeLevel
      ? L.completeLevel(n, res.stars)
      : { stars: res.stars, coins: 0, sparks: 0, first: true };
    var stars = reward.stars || res.stars || 1;
    var campaignDone = n >= (L.levelCount || 12);
    var nextInfo = L.levelInfo && L.levelInfo(n + 1) ? L.levelInfo(n + 1) : null;
    var hasNext = !campaignDone && !!nextInfo && (!L.levelUnlocked || L.levelUnlocked(n + 1));

    g2.newRecord = g2.score > g2.best;
    if (g2.newRecord) {
      g2.best = g2.score;
      L.saveBest(g2.best);
    }
    updateBestLabels();
    clearOverTimer();
    hideTowerPanel();
    L.hideToast();
    el.banner.classList.remove('is-on');

    setState('victory');
    setScreen(null);

    if (el.victoryTitle) {
      var titleText = campaignDone ? 'КАМПАНИЯ ПРОЙДЕНА' : 'СЕКТОР ПРОЙДЕН';
      el.victoryTitle.textContent = titleText;
      el.victoryTitle.setAttribute('data-text', titleText);
    }
    if (el.victoryStars) el.victoryStars.innerHTML = starsRow(stars);
    if (el.victoryCoins) el.victoryCoins.textContent = '+' + reward.coins;
    if (el.victorySparks) el.victorySparks.textContent = '+' + reward.sparks;
    if (el.victoryIntegrity) el.victoryIntegrity.textContent = Math.round(g2.integrity) + '%';
    if (el.victoryScore) el.victoryScore.textContent = L.fmt(g2.score);
    if (el.victoryNote) {
      if (campaignDone) {
        el.victoryNote.textContent = 'Все 12 секторов зачищены. Возвращайся за звёздами, добирай коллекцию и качай арсенал — сектора можно перепроходить.';
      } else if (reward.first) {
        el.victoryNote.textContent = 'Сектор «' + info.name + '» пройден впервые. Награда зачислена, следующий сектор открыт.';
      } else {
        el.victoryNote.textContent = 'Повторный забег по сектору «' + info.name + '». Звёзды и награда за повтор меньше, но искры и монеты капают.';
      }
    }
    if (el.victoryMeta) {
      el.victoryMeta.textContent = 'СЕКТОР ' + n + ' · ' + info.name +
        (reward.first ? ' · ПЕРВОЕ ПРОХОЖДЕНИЕ' : ' · ПОВТОР') +
        (hasNext ? ' · ДАЛЬШЕ: ' + nextInfo.name : '');
    }
    if (el.btnVictoryNext) {
      el.btnVictoryNext.dataset.mode = hasNext ? 'next' : 'levels';
      el.btnVictoryNext.innerHTML = hasNext
        ? '<span class="btn__play" aria-hidden="true">▶</span> СЛЕДУЮЩИЙ СЕКТОР'
        : 'К УРОВНЯМ';
      el.btnVictoryNext.disabled = false;
    }

    L.flash(0.55, '#5cffc0');
    L.addBurst(L.W / 2, L.H * 0.42, '#5cffc0', 44, 320, 3.2);
    L.addBurst(L.W / 2, L.H * 0.42, '#ffcf5c', 26, 250, 2.6);
    if (L.sfx && L.sfx.ultimate) L.sfx.ultimate();
    if (L.refreshMeta) L.refreshMeta();

    setScreen('victory', true);
  };

  L.pauseGame = function () {
    if (g.state !== 'playing') return;
    hideTowerPanel();
    renderModules();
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
    hideTowerPanel();
    el.banner.classList.remove('is-on');

    L.resetWorld();
    if (L.resetUpgrades) L.resetUpgrades();
    g.score = 0;
    g.integrity = 100;
    g.heat = 0;
    g.heatReady = false;
    g.wave = 1;
    g.shake = 0;
    g.phase = 'build';

    g.level = L.nextLevel ? L.nextLevel() : 1;
    g.levelWaves = L.levelInfo && L.levelInfo(g.level) ? L.levelInfo(g.level).waves : 5;

    document.body.dataset.low = 'false';
    document.body.dataset.panel = 'false';
    updateBestLabels();
    if (L.refreshMeta) L.refreshMeta();
    setState('menu');
    setScreen('menu', true);
  };

  L.endGame = function () {
    if (g.state === 'over') return;

    hideTowerPanel();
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

      var info = L.levelInfo && L.levelInfo(g.level) ? L.levelInfo(g.level) : { name: 'СЕКТОР', waves: g.levelWaves || 0 };
      el.overScore.textContent = L.fmt(g.score);
      el.overBest.textContent = L.fmt(g.best);
      el.overPatched.textContent = String(g.stats.kills);
      el.overWave.textContent = g.wave + ' / ' + (g.levelWaves || '?');
      var coll = L.gachaCollectionStats ? L.gachaCollectionStats() : { owned: 0, total: 16 };
      el.overMeta.textContent = 'СЕКТОР ' + g.level + ' «' + info.name + '»' +
        ' · БАШЕН: ' + g.towers.length +
        ' · ПРОРЫВОВ: ' + g.stats.leaks +
        ' · КОЛЛЕКЦИЯ: ' + coll.owned + '/' + coll.total +
        ' · ' + Math.max(1, Math.round(g.elapsed)) + ' С';

      if (g.newRecord) {
        el.overNote.textContent = 'Новый рекорд! В следующий раз попробуй другую связку из коллекции: замедление, яд и огонь вместе держат плотные волны.';
      } else if (g.wave >= (g.levelWaves || 99) - 2) {
        el.overNote.textContent = 'Сектор «' + info.name + '» почти пройден — прорыв на волне ' + g.wave +
          '. Загляни в арсенал: постоянные искры ✦ заметно поднимают урон, темп и радиус.';
      } else {
        el.overNote.textContent = 'Лёд прорвался к firewall на волне ' + g.wave + '. Строй башни вдоль всей трассы, крути гачу за монеты ◈ и добирай искры ✦ в арсенале.';
      }

      setScreen('over', true);
    }, 850);
  };

  /* ── init ──────────────────────────────────────────────────────────────── */

  function updateBestLabels() {
    if (el.menuBest) el.menuBest.textContent = L.fmt(g.best);
    if (el.best) el.best.textContent = L.fmt(g.best);
  }

  L.initUI = function () {
    g.best = L.readBest();
    updateBestLabels();
    applyMuted(!!L.sfx.muted);
    if (el.towerPanel) el.towerPanel.addEventListener('click', onPanelClick);
    document.body.dataset.panel = 'false';
    g.level = (L.nextLevel ? L.nextLevel() : 1);
    g.levelWaves = (L.levelInfo && L.levelInfo(g.level)) ? L.levelInfo(g.level).waves : 5;
    setState('menu');
    setScreen('menu', false);
    updateHud(true);
    if (L.refreshMeta) L.refreshMeta();
  };
})();

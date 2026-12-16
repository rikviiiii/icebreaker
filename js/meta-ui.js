/* ==========================================================================
   ЛЕДОКОЛ // meta-ui
   Экран кампании (12 секторов), арсенал с постоянными улучшениями
   за искры ✦ и обновление мета-показателей в меню/HUD.
   ========================================================================== */

(function () {
  'use strict';

  var L = window.LEDOKOL;
  if (!L) return;

  var el = L.el;
  var g = L.game;

  var RAR = {
    common: { label: 'ОБЫЧНАЯ', color: '#8df0ff' },
    rare: { label: 'РЕДКАЯ', color: '#c9baff' },
    epic: { label: 'ЭПИЧЕСКАЯ', color: '#ffcf5c' },
    legendary: { label: 'ЛЕГЕНДА', color: '#ff6b9d' }
  };

  var selected = null;
  var levelsFrom = 'menu';
  var arsenalFrom = 'menu';
  var arsenalNote = '';

  function rarOf(def) {
    return RAR[def && def.rarity] || RAR.common;
  }

  function pad2(n) {
    return (n < 10 ? '0' : '') + n;
  }

  function starsHtml(n, max) {
    var count = max || 3;
    var out = '';
    for (var i = 0; i < count; i++) {
      out += '<i class="' + (i < n ? 'is-on' : '') + '" aria-hidden="true">★</i>';
    }
    return out;
  }

  function towerUpgradeSum(type) {
    var sum = 0;
    var stats = L.metaStats || [];
    for (var i = 0; i < stats.length; i++) {
      sum += L.metaUpgrade ? L.metaUpgrade(type, stats[i].id) : 0;
    }
    return sum;
  }

  /* ── кампания ──────────────────────────────────────────────────────────── */

  function bossWaves(info) {
    var out = [];
    for (var w = 4; w <= info.waves; w += 4) out.push(w);
    return out;
  }

  function renderLevels() {
    var grid = el.levelGrid;
    if (!grid) return;

    var totalStars = L.totalStars ? L.totalStars() : 0;
    var maxStars = L.maxStars ? L.maxStars() : 36;
    if (el.levelsSparks) el.levelsSparks.textContent = String(L.sparks ? L.sparks() : 0);
    if (el.levelsStars) el.levelsStars.textContent = String(totalStars);
    if (el.levelsStarsMax) el.levelsStarsMax.textContent = String(maxStars);
    if (el.levelsCoins) el.levelsCoins.textContent = String(L.walletCoins ? L.walletCoins() : (g.coins || 0));

    var html = '';
    var next = L.nextLevel ? L.nextLevel() : 1;
    for (var n = 1; n <= (L.levelCount || 12); n++) {
      var info = L.levelInfo(n);
      if (!info) continue;
      var stars = L.levelStars(n);
      var unlocked = L.levelUnlocked(n);
      var current = unlocked && n === next && stars === 0;
      var bosses = bossWaves(info);
      var stateLabel = !unlocked ? 'ЗАКРЫТО'
        : stars > 0 ? '★ ' + stars + ' / 3'
          : current ? 'В БОЙ' : 'В БОЙ';
      var aria = 'Сектор ' + n + ': ' + info.name + '. ' +
        (unlocked ? info.waves + ' волн, звёзд ' + stars + ' из 3' : 'закрыт');

      html += '<button class="lvlcard' +
        (unlocked ? '' : ' is-locked') +
        (stars > 0 ? ' is-done' : '') +
        (current ? ' is-current' : '') +
        '" type="button" data-level="' + n + '"' +
        (unlocked ? '' : ' disabled') +
        ' aria-label="' + aria + '">' +
        '<span class="lvlcard__num">' + pad2(n) + '</span>' +
        '<span class="lvlcard__body">' +
          '<b class="lvlcard__name">' + info.name + '</b>' +
          '<span class="lvlcard__meta">' + info.waves + ' ВОЛН' +
            (bosses.length ? ' · БОСС ' + bosses.join(',') : '') + '</span>' +
          '<span class="lvlcard__stars">' + starsHtml(stars, 3) + '</span>' +
        '</span>' +
        '<span class="lvlcard__state">' + stateLabel + '</span>' +
        '</button>';
    }
    grid.innerHTML = html;
  }

  /* ── арсенал ───────────────────────────────────────────────────────────── */

  function defaultSelected() {
    var order = L.towerOrder || [];
    for (var i = 0; i < order.length; i++) {
      if (L.isTowerUnlocked && L.isTowerUnlocked(order[i])) return order[i];
    }
    return order[0] || null;
  }

  function arsenalGridHtml() {
    var order = L.towerOrder || [];
    var html = '';
    for (var i = 0; i < order.length; i++) {
      var type = order[i];
      var def = L.towerTypes[type];
      if (!def) continue;
      var rar = rarOf(def);
      var unlocked = L.isTowerUnlocked ? L.isTowerUnlocked(type) : true;
      var stars = L.gachaStars ? L.gachaStars(type) : 0;
      var sum = towerUpgradeSum(type);
      var maxSum = (L.metaMaxStat || 10) * (L.metaStats ? L.metaStats.length : 3);

      html += '<button class="acard' +
        (unlocked ? ' is-owned' : ' is-locked') +
        (type === selected ? ' is-sel' : '') +
        '" type="button" data-type="' + type + '"' +
        ' style="--rar:' + rar.color + ';--tower:' + def.color + '"' +
        ' aria-pressed="' + (type === selected ? 'true' : 'false') + '">' +
        '<span class="acard__icon">' + (unlocked ? def.icon : '?') + '</span>' +
        '<span class="acard__name">' + (unlocked ? def.name : '???') + '</span>' +
        '<span class="acard__rar">' + rar.label + '</span>' +
        '<span class="acard__up">' + (unlocked
          ? '★' + stars + ' · ✦' + sum + '/' + maxSum
          : 'ЗАКРЫТА') + '</span>' +
        '</button>';
    }
    return html;
  }

  function arsenalDetailHtml() {
    var type = selected;
    var def = type && L.towerTypes ? L.towerTypes[type] : null;
    if (!def) return '';

    var rar = rarOf(def);
    var unlocked = L.isTowerUnlocked ? L.isTowerUnlocked(type) : true;
    var stars = L.gachaStars ? L.gachaStars(type) : 0;

    if (!unlocked) {
      return '<div class="adetail adetail--locked" style="--rar:' + rar.color + ';--tower:' + def.color + '">' +
        '<div class="adetail__head">' +
          '<span class="adetail__icon">?</span>' +
          '<span class="adetail__id">' +
            '<b class="adetail__name">???' + '</b>' +
            '<span class="adetail__sub">' + rar.label + ' · НЕ ОТКРЫТА</span>' +
          '</span>' +
        '</div>' +
        '<p class="adetail__desc">Эта турель ещё не выпала в гаче. Крути терминал за монеты ◈ — после открытия её можно улучшать искрами ✦.</p>' +
        '<button class="btn btn--primary adetail__gacha" type="button" data-action="gacha">КРУТИТЬ ГАЧУ</button>' +
        '</div>';
    }

    var sparks = L.sparks ? L.sparks() : 0;
    var stats = L.metaStats || [];
    var rows = '';
    for (var i = 0; i < stats.length; i++) {
      var st = stats[i];
      var lvl = L.metaUpgrade(type, st.id);
      var max = L.metaMaxStat || 10;
      var cost = L.metaUpgradeCost(type, st.id);
      var maxed = lvl >= max;
      var afford = !maxed && sparks >= cost;
      var pct = Math.round(lvl * st.per * 100);
      var pips = '';
      for (var p = 0; p < max; p++) {
        pips += '<i class="' + (p < lvl ? 'is-on' : '') + '"></i>';
      }
      rows += '<div class="arow' + (maxed ? ' is-max' : '') + '">' +
        '<span class="arow__label">' + st.label + '</span>' +
        '<span class="arow__pips" aria-hidden="true">' + pips + '</span>' +
        '<span class="arow__val">+' + pct + '%</span>' +
        '<button class="arow__buy' + (maxed ? ' is-max' : afford ? '' : ' is-off') + '" type="button" ' +
          'data-up="' + st.id + '"' + (maxed ? ' disabled' : '') +
          ' aria-label="Улучшить ' + st.label + (maxed ? ', максимум' : ', ' + cost + ' искр') + '">' +
          (maxed ? 'МАКС' : '✦ ' + cost) + '</button>' +
        '</div>';
    }

    var baseDmg = def.dmg ? (+def.dmg[2]).toFixed(1) : '0';
    var baseCd = def.cd ? (+def.cd[2]).toFixed(2) : '1';
    var roleNote = def.role === 'support' ? 'ПОДДЕРЖКА · ' : '';
    var note = arsenalNote
      ? '<div class="adetail__note" role="status">' + arsenalNote + '</div>'
      : '<div class="adetail__note adetail__note--hint">Бонусы арсенала действуют во всех секторах и не сбрасываются.</div>';

    return '<div class="adetail" style="--rar:' + rar.color + ';--tower:' + def.color + '">' +
      '<div class="adetail__head">' +
        '<span class="adetail__icon">' + def.icon + '</span>' +
        '<span class="adetail__id">' +
          '<b class="adetail__name">' + def.name + '</b>' +
          '<span class="adetail__sub">' + rar.label + ' · ' + roleNote +
            '★' + stars + '/5 (+' + (stars * 6) + '% урона)</span>' +
        '</span>' +
      '</div>' +
      '<p class="adetail__desc">' + def.desc + '</p>' +
      '<div class="adetail__base">БАЗА НА 3 УР.: УРОН ' + baseDmg + ' · ТЕМП ' + baseCd + 'с · РАДИУС ' +
        Math.round((def.range || 0) * 100) + '%</div>' +
      '<div class="arows">' + rows + '</div>' +
      note +
      '</div>';
  }

  function renderArsenal() {
    var grid = el.arsenalGrid;
    if (!grid) return;
    var order = L.towerOrder || [];
    if (!selected || order.indexOf(selected) < 0) selected = defaultSelected();

    if (el.arsenalSparks) el.arsenalSparks.textContent = String(L.sparks ? L.sparks() : 0);
    grid.innerHTML = arsenalGridHtml();
    if (el.arsenalDetail) el.arsenalDetail.innerHTML = arsenalDetailHtml();
  }

  /* ── обновление мета-показателей ───────────────────────────────────────── */

  function refreshMeta() {
    var sparks = L.sparks ? L.sparks() : 0;
    if (el.sparksValue) el.sparksValue.textContent = String(sparks);
    if (el.menuSparks) el.menuSparks.textContent = String(sparks);
    if (el.menuStars) {
      el.menuStars.textContent = (L.totalStars ? L.totalStars() : 0) + '/' + (L.maxStars ? L.maxStars() : 36);
    }
    if (el.arsenalSparks) el.arsenalSparks.textContent = String(sparks);
    if (el.levelsSparks) el.levelsSparks.textContent = String(sparks);
    if (el.levelsStars) el.levelsStars.textContent = String(L.totalStars ? L.totalStars() : 0);
    if (el.levelsStarsMax) el.levelsStarsMax.textContent = String(L.maxStars ? L.maxStars() : 36);
    if (el.levelsCoins) el.levelsCoins.textContent = String(L.walletCoins ? L.walletCoins() : (g.coins || 0));

    if (el.btnStartLabel && L.nextLevel) {
      var n = L.nextLevel();
      var info = L.levelInfo ? L.levelInfo(n) : null;
      el.btnStartLabel.textContent = info ? 'В БОЙ · СЕКТОР ' + n : 'В БОЙ';
    }

    if (g.state === 'arsenal') renderArsenal();
    else if (g.state === 'levels') renderLevels();
  }

  L.refreshMeta = refreshMeta;
  L.renderLevels = renderLevels;
  L.renderArsenal = renderArsenal;

  /* ── переходы между экранами ───────────────────────────────────────────── */

  function restore(from) {
    if (from === 'playing') {
      L.setState('playing');
      L.setScreen(null);
    } else if (from === 'paused') {
      L.setState('paused');
      L.setScreen('paused', true);
    } else if (from === 'over') {
      L.setState('over');
      L.setScreen('over', true);
    } else if (from === 'victory') {
      L.setState('victory');
      L.setScreen('victory', true);
    } else if (from === 'levels') {
      L.setState('levels');
      L.setScreen('levels', true);
      renderLevels();
    } else if (from === 'arsenal') {
      L.setState('arsenal');
      L.setScreen('arsenal', true);
      renderArsenal();
    } else {
      L.setState('menu');
      L.setScreen('menu', true);
    }
    if (L.updateHud) L.updateHud(true);
  }

  function openLevels() {
    if (g.state === 'levels') return true;
    if (g.state === 'playing') L.pauseGame();
    if (g.state === 'gacha') return false;
    levelsFrom = g.state;
    L.setState('levels');
    L.setScreen('levels', true);
    renderLevels();
    if (L.sfx) L.sfx.click();
    return true;
  }

  function closeLevels() {
    if (g.state !== 'levels') return false;
    restore(levelsFrom || 'menu');
    if (L.sfx) L.sfx.click();
    return true;
  }

  function openArsenal() {
    if (g.state === 'arsenal') return true;
    if (g.state === 'playing') L.pauseGame();
    if (g.state === 'gacha') return false;
    arsenalFrom = g.state;
    arsenalNote = '';
    L.setState('arsenal');
    L.setScreen('arsenal', true);
    renderArsenal();
    if (L.sfx) L.sfx.click();
    return true;
  }

  function closeArsenal() {
    if (g.state !== 'arsenal') return false;
    arsenalNote = '';
    restore(arsenalFrom || 'menu');
    if (L.sfx) L.sfx.click();
    return true;
  }

  L.openLevels = openLevels;
  L.closeLevels = closeLevels;
  L.openArsenal = openArsenal;
  L.closeArsenal = closeArsenal;

  /* ── события ───────────────────────────────────────────────────────────── */

  if (el.levelGrid) {
    el.levelGrid.addEventListener('click', function (e) {
      var node = e.target;
      while (node && node !== el.levelGrid && !(node.getAttribute && node.getAttribute('data-level'))) {
        node = node.parentNode;
      }
      if (!node || node === el.levelGrid || node.disabled) return;
      e.preventDefault();
      var n = parseInt(node.getAttribute('data-level'), 10);
      if (n >= 1) L.startGame(n);
    });
  }

  if (el.arsenalGrid) {
    el.arsenalGrid.addEventListener('click', function (e) {
      var node = e.target;
      while (node && node !== el.arsenalGrid && !(node.getAttribute && node.getAttribute('data-type'))) {
        node = node.parentNode;
      }
      if (!node || node === el.arsenalGrid) return;
      e.preventDefault();
      selected = node.getAttribute('data-type');
      arsenalNote = '';
      renderArsenal();
      if (L.sfx) L.sfx.click();
    });
  }

  if (el.arsenalDetail) {
    el.arsenalDetail.addEventListener('click', function (e) {
      var node = e.target;
      while (node && node !== el.arsenalDetail && !(node.getAttribute && (node.getAttribute('data-up') || node.getAttribute('data-action')))) {
        node = node.parentNode;
      }
      if (!node || node === el.arsenalDetail) return;
      e.preventDefault();

      var action = node.getAttribute('data-action');
      if (action === 'gacha') {
        openGachaFromArsenal();
        return;
      }

      var stat = node.getAttribute('data-up');
      if (!stat || !selected || !L.buyMetaUpgrade) return;
      if (L.isTowerUnlocked && !L.isTowerUnlocked(selected)) return;

      var max = L.metaMaxStat || 10;
      var lvl = L.metaUpgrade(selected, stat);
      if (lvl >= max) return;
      var cost = L.metaUpgradeCost(selected, stat);
      var st = null;
      var list = L.metaStats || [];
      for (var i = 0; i < list.length; i++) {
        if (list[i].id === stat) { st = list[i]; break; }
      }
      if ((L.sparks ? L.sparks() : 0) < cost) {
        arsenalNote = 'НЕ ХВАТАЕТ ИСКР: НУЖНО ' + cost + ' ✦ · ПРОХОДИ СЕКТОРА';
        if (L.sfx) L.sfx.escape();
        renderArsenal();
        return;
      }
      arsenalNote = (st ? st.label : stat) + ' УЛУЧШЕН: +' + Math.round((lvl + 1) * (st ? st.per : 0) * 100) + '%';
      var ok = L.buyMetaUpgrade(selected, stat);
      if (!ok) {
        arsenalNote = 'НЕ ПОЛУЧИЛОСЬ УЛУЧШИТЬ';
        renderArsenal();
      }
    });
  }

  function openGachaFromArsenal() {
    if (L.openGacha) L.openGacha();
  }

  function wire(id, handler) {
    var node = document.getElementById(id);
    if (node) {
      node.addEventListener('click', function (e) {
        e.preventDefault();
        handler();
      });
    }
  }

  wire('btnCampaign', openLevels);
  wire('btnArsenalMenu', openArsenal);
  wire('btnGachaMenu', function () { if (L.openGacha) L.openGacha(); });
  wire('btnLevelsBack', closeLevels);
  wire('btnLevelsArsenal', openArsenal);
  wire('btnLevelsGacha', function () { if (L.openGacha) L.openGacha(); });
  wire('btnArsenalBack', closeArsenal);
  wire('btnArsenalGacha', function () { if (L.openGacha) L.openGacha(); });
  wire('btnPauseArsenal', openArsenal);
  wire('btnPauseLevels', openLevels);
  wire('btnOverLevels', openLevels);
  wire('btnVictoryReplay', function () { if (L.restartLevel) L.restartLevel(); });
  wire('btnVictoryLevels', openLevels);
  wire('btnVictoryMenu', function () { if (L.toMenu) L.toMenu(); });
  wire('btnVictoryNext', function () {
    if (el.btnVictoryNext && el.btnVictoryNext.dataset.mode === 'levels') openLevels();
    else if (L.nextLevelStart) L.nextLevelStart();
  });

  if (el.arsenalBtn) {
    el.arsenalBtn.addEventListener('click', function (e) {
      e.preventDefault();
      if (g.state === 'playing') openArsenal();
      else if (g.state === 'arsenal') closeArsenal();
    });
  }
})();

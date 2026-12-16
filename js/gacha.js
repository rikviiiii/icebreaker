/* ==========================================================================
   ЛЕДОКОЛ // gacha
   Монеты, крутки турелей, редкости, звёзды и коллекция в localStorage.
   ========================================================================== */

(function () {
  'use strict';

  var L = window.LEDOKOL;
  if (!L) return;

  var g = L.game;
  var el = L.el;
  var COST = 20;
  var KEY = 'ledokol.gacha.v3';
  var MAX_STARS = 5;

  var RARITY = {
    common: { label: 'ОБЫЧНАЯ', color: '#8df0ff', w: 58 },
    rare: { label: 'РЕДКАЯ', color: '#c9baff', w: 28 },
    epic: { label: 'ЭПИЧЕСКАЯ', color: '#ffcf5c', w: 10 },
    legendary: { label: 'ЛЕГЕНДА', color: '#ff6b9d', w: 4 }
  };

  var BASE = ['pulse', 'cryo', 'tesla'];

  var gacha = {
    coins: 32,
    pity: 0,
    rolls: 0,
    owned: {}
  };

  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }

  /* ── сохранение ───────────────────────────────────────────────────────── */

  function load() {
    var raw = null;
    try { raw = window.localStorage.getItem(KEY); } catch (err) { raw = null; }
    if (raw) {
      try {
        var data = JSON.parse(raw);
        if (data && typeof data === 'object') {
          gacha.pity = Math.max(0, data.pity | 0);
          gacha.rolls = Math.max(0, data.rolls | 0);
          gacha.coins = clamp(data.coins != null ? data.coins | 0 : 32, 0, 99999);
          if (data.owned && typeof data.owned === 'object') {
            gacha.owned = data.owned;
          }
        }
      } catch (err) { /* повреждённое сохранение — начинаем заново */ }
    }
    for (var i = 0; i < BASE.length; i++) {
      if (!gacha.owned[BASE[i]]) gacha.owned[BASE[i]] = { stars: 0 };
    }
    g.coins = gacha.coins;
  }

  function save() {
    try {
      window.localStorage.setItem(KEY, JSON.stringify({
        coins: gacha.coins,
        pity: gacha.pity,
        rolls: gacha.rolls,
        owned: gacha.owned
      }));
    } catch (err) { /* приватный режим */ }
  }

  load();

  /* ── публичные хелперы ────────────────────────────────────────────────── */

  L.gachaCost = COST;
  L.gachaStars = function (type) {
    var own = gacha.owned[type];
    return own ? (own.stars | 0) : 0;
  };
  L.isTowerUnlocked = function (type) {
    return !!gacha.owned[type];
  };
  L.unlockedTowerTypes = function () {
    var out = [];
    var order = L.towerOrder || [];
    for (var i = 0; i < order.length; i++) {
      if (gacha.owned[order[i]]) out.push(order[i]);
    }
    return out;
  };
  L.gachaCollectionStats = function () {
    var total = (L.towerOrder || []).length || 16;
    var owned = 0;
    for (var id in gacha.owned) {
      if (Object.prototype.hasOwnProperty.call(gacha.owned, id)) owned++;
    }
    return { owned: owned, total: total, pity: gacha.pity, rolls: gacha.rolls };
  };

  L.walletCoins = function () { return gacha.coins | 0; };

  // Монеты — постоянный кошелёк для гачи: тратятся только на крутки.
  L.addCoins = function (amount, x, y) {
    if (!amount) return gacha.coins;
    var gain = Math.round(amount);
    gacha.coins = clamp(gacha.coins + gain, 0, 99999);
    g.coins = gacha.coins;
    save();
    if (x != null && y != null) {
      L.addText(x, y, '+' + gain + ' ◈', '#ffe066', 10);
    }
    if (L.updateHud) L.updateHud();
    if (L.refreshMeta) L.refreshMeta();
    return gacha.coins;
  };

  /* совместимость со старыми модулями карточек */
  L.upStacks = function () { return 0; };
  L.addXp = function () {};
  L.coreBlast = function () {};
  L.moduleList = function () { return []; };
  L.rollCrit = function () { return Math.random() < 0.07; };
  L.slowMul = function () { return 1; };
  L.heatMul = function () { return 1; };
  L.dataChanceMul = function () { return 1; };

  // Кошелёк монет не сбрасывается вместе с сектором: это постоянная валюта.
  L.gachaNewRun = function () {
    stopReel();
    rolling = false;
    pendingResult = null;
    g.coins = gacha.coins;
    if (el.gachaReveal) el.gachaReveal.innerHTML = '';
    renderCollection();
    updateGachaHud();
  };
  L.resetUpgrades = L.gachaNewRun;

  /* ── крутка ───────────────────────────────────────────────────────────── */

  function rarityList(tier) {
    var order = L.towerOrder || [];
    var out = [];
    for (var i = 0; i < order.length; i++) {
      var def = L.towerTypes[order[i]];
      if (def && def.rarity === tier) out.push(order[i]);
    }
    return out;
  }

  function pick(list) {
    return list[Math.floor(Math.random() * list.length)];
  }

  function rollRarity() {
    var total = 0;
    var key;
    for (key in RARITY) total += RARITY[key].w;
    var roll = Math.random() * total;
    for (key in RARITY) {
      roll -= RARITY[key].w;
      if (roll <= 0) return key;
    }
    return 'common';
  }

  function chooseType(tier) {
    var list = rarityList(tier);
    if (!list.length) list = L.towerOrder.slice();

    // Первая крутка всегда открывает новую турель — приятный старт.
    if (gacha.rolls === 0) {
      var locked = [];
      for (var i = 0; i < list.length; i++) {
        if (!gacha.owned[list[i]]) locked.push(list[i]);
      }
      if (locked.length) return pick(locked);
    }

    return pick(list);
  }

  L.rollGacha = function () {
    if (!g || gacha.coins < COST) {
      if (L.showBanner) L.showBanner('НЕ ХВАТАЕТ МОНЕТ', 'НУЖНО ' + COST + ' ◈ · ПРОХОДИ СЕКТОРА', false, 1800);
      return { ok: false };
    }

    if (rolling) finishRoll();

    gacha.coins -= COST;
    g.coins = gacha.coins;
    gacha.rolls++;
    gacha.pity++;

    var tier;
    if (gacha.rolls === 1) {
      tier = 'rare';
    } else if (gacha.pity >= 10) {
      tier = Math.random() < 0.22 ? 'legendary' : 'epic';
    } else {
      tier = rollRarity();
    }

    if (tier === 'epic' || tier === 'legendary') gacha.pity = 0;

    var type = chooseType(tier);
    var def = L.towerTypes[type];
    var own = gacha.owned[type];
    var isNew = !own;
    var result;

    if (isNew) {
      gacha.owned[type] = { stars: 0 };
      result = { type: type, def: def, tier: tier, isNew: true, stars: 0, refund: 0 };
    } else if ((own.stars | 0) < MAX_STARS) {
      own.stars = (own.stars | 0) + 1;
      result = { type: type, def: def, tier: tier, isNew: false, stars: own.stars, refund: 0 };
    } else {
      gacha.coins = clamp(gacha.coins + 12, 0, 99999);
      g.coins = gacha.coins;
      result = { type: type, def: def, tier: tier, isNew: false, stars: own.stars, refund: 12 };
    }

    save();
    startRoll(tier, result);
    renderCollection();
    updateGachaHud();
    if (L.updateHud) L.updateHud(true);
    if (L.refreshMeta) L.refreshMeta();
    if (L.sfx) L.sfx.data();

    return { ok: true, result: result, coins: gacha.coins };
  };

  /* ── анимация крутки ──────────────────────────────────────────────────── */

  var rolling = false;
  var reelTimer = null;
  var reelInterval = null;
  var pendingResult = null;
  var newCardTimer = null;

  function stopReel() {
    if (reelTimer) { window.clearTimeout(reelTimer); reelTimer = null; }
    if (reelInterval) { window.clearInterval(reelInterval); reelInterval = null; }
  }

  function startRoll(tier, result) {
    stopReel();
    pendingResult = result;
    rolling = true;

    var box = el.gachaReveal;
    var order = L.towerOrder || [];
    var rar = RARITY[tier] || RARITY.common;
    if (!box || !order.length) { finishRoll(); return; }

    var first = L.towerTypes[order[0]];
    box.innerHTML =
      '<div class="gacha-reel gacha-reel--' + tier + '" style="--rar:' + rar.color + '">' +
      '<span class="gacha-reel__stage">' +
      '<span class="gacha-reel__ring"></span>' +
      '<span class="gacha-reel__ring gacha-reel__ring--2"></span>' +
      '<span class="gacha-reel__icon" id="gachaReelIcon" style="color:' + first.color + ';text-shadow:0 0 24px ' + first.color + '">' + first.icon + '</span>' +
      '</span>' +
      '<span class="gacha-reel__label">СИНХРОНИЗАЦИЯ КОЛЛЕКЦИИ</span>' +
      '</div>';

    var icon = document.getElementById('gachaReelIcon');
    var idx = 0;
    var ticks = 0;
    reelInterval = window.setInterval(function () {
      idx = (idx + 1 + Math.floor(Math.random() * 3)) % order.length;
      var def = L.towerTypes[order[idx]];
      if (icon && def) {
        icon.textContent = def.icon;
        icon.style.color = def.color;
        icon.style.textShadow = '0 0 24px ' + def.color;
      }
      ticks++;
      if (L.sfx && ticks % 2 === 0) L.sfx.click();
    }, 60);

    reelTimer = window.setTimeout(finishRoll, 860);
  }

  function finishRoll() {
    stopReel();
    rolling = false;
    var result = pendingResult;
    pendingResult = null;
    if (!result) return;
    renderReveal(result);
    markNewCard(result.type);
    if (L.sfx) L.sfx.patch();
  }

  function markNewCard(type) {
    var box = el.gachaCollection;
    if (!box) return;
    var card = box.querySelector('[data-type="' + type + '"]');
    if (!card) return;
    card.classList.remove('is-new');
    void card.offsetWidth;
    card.classList.add('is-new');
    if (newCardTimer) window.clearTimeout(newCardTimer);
    newCardTimer = window.setTimeout(function () {
      newCardTimer = null;
      card.classList.remove('is-new');
    }, 1600);
  }

  L.gachaRolling = function () { return rolling; };
  L.finishGachaRoll = finishRoll;

  /* ── DOM ──────────────────────────────────────────────────────────────── */

  function starsHtml(n) {
    var out = '';
    for (var i = 0; i < MAX_STARS; i++) {
      out += '<i class="' + (i < n ? 'is-on' : '') + '">★</i>';
    }
    return '<span class="gcard__stars">' + out + '</span>';
  }

  function renderReveal(res) {
    var box = el.gachaReveal;
    if (!box) return;

    var rar = RARITY[res.tier] || RARITY.common;
    var title = res.isNew ? 'НОВАЯ ТУРЕЛЬ' : res.refund ? 'МАКС. ЗВЁЗДЫ' : 'ЗВЕЗДА +1';
    var sub = res.refund
      ? '+' + res.refund + ' ◈ возврат'
      : res.isNew ? 'ДОБАВЛЕНА В КОЛЛЕКЦИЮ' : '★' + res.stars + ' / ' + MAX_STARS + ' — УРОН +' + (res.stars * 6) + '%';

    box.innerHTML =
      '<div class="gacha-result gacha-result--' + res.tier + '" style="--rar:' + rar.color + '">' +
      '<span class="gacha-result__rar">' + rar.label + '</span>' +
      '<span class="gacha-result__icon">' + res.def.icon + '</span>' +
      '<span class="gacha-result__name">' + res.def.name + '</span>' +
      '<span class="gacha-result__title">' + title + '</span>' +
      '<span class="gacha-result__sub">' + sub + '</span>' +
      '</div>';

    box.classList.remove('is-on');
    void box.offsetWidth;
    box.classList.add('is-on');
  }

  function renderCollection() {
    var box = el.gachaCollection;
    if (!box) return;

    var order = L.towerOrder || [];
    var html = '';
    for (var i = 0; i < order.length; i++) {
      var type = order[i];
      var def = L.towerTypes[type];
      if (!def) continue;
      var own = gacha.owned[type];
      var rar = RARITY[def.rarity] || RARITY.common;
      html += '<div class="gcard' + (own ? ' is-owned' : ' is-locked') +
        ' gcard--' + def.rarity + '" data-type="' + type + '" style="--rar:' + rar.color + ';--tower:' + def.color + '">' +
        '<span class="gcard__icon">' + (own ? def.icon : '?') + '</span>' +
        '<span class="gcard__name">' + (own ? def.name : '???') + '</span>' +
        '<span class="gcard__rar">' + rar.label + '</span>' +
        (own ? starsHtml(own.stars | 0) : '<span class="gcard__stars">ЗАКРЫТО</span>') +
        '</div>';
    }
    box.innerHTML = html;
  }

  function updateGachaHud() {
    var stats = L.gachaCollectionStats();
    if (el.gachaCoins) el.gachaCoins.textContent = String(gacha.coins || 0);
    if (el.gachaPity) {
      el.gachaPity.textContent = gacha.pity >= 10
        ? 'ГАРАНТ: ЭПИК+'
        : 'ДО ГАРАНТА: ' + (10 - gacha.pity);
    }
    if (el.gachaOdds) {
      el.gachaOdds.textContent = 'КОЛЛЕКЦИЯ ' + stats.owned + '/' + stats.total +
        ' · КРУТОК ' + gacha.rolls;
    }
    if (el.btnGachaPull) {
      var afford = (gacha.coins || 0) >= COST;
      el.btnGachaPull.disabled = !afford;
      el.btnGachaPull.classList.toggle('is-off', !afford);
      el.btnGachaPull.innerHTML = afford
        ? 'КРУТИТЬ <span class="gacha__cost">' + COST + ' ◈</span>'
        : 'НЕ ХВАТАЕТ <span class="gacha__cost">' + (COST - (gacha.coins || 0)) + ' ◈</span>';
    }
  }

  var GACHA_STATES = { playing: 1, paused: 1, menu: 1, levels: 1, arsenal: 1, victory: 1, over: 1 };

  function openGacha() {
    if (!g || !GACHA_STATES[g.state] || g.state === 'gacha') return false;
    if (g.state === 'playing' && L.hideTowerPanel) L.hideTowerPanel();
    if (L.hideToast) L.hideToast();
    if (el.banner) el.banner.classList.remove('is-on');
    g.gachaFrom = g.state;
    if (L.setState) L.setState('gacha');
    if (L.setScreen) L.setScreen('gacha', true);
    if (el.btnGachaClose) {
      el.btnGachaClose.textContent = g.gachaFrom === 'playing' ? 'ВЕРНУТЬСЯ В БОЙ' : 'НАЗАД';
    }
    updateGachaHud();
    renderCollection();
    if (L.sfx) L.sfx.click();
    return true;
  }

  var RESTORE_SCREEN = {
    menu: 'menu', levels: 'levels', arsenal: 'arsenal',
    paused: 'paused', over: 'over', victory: 'victory'
  };

  function closeGacha() {
    if (!g || g.state !== 'gacha') return false;
    if (rolling) finishRoll();
    var from = g.gachaFrom || 'menu';
    if (L.setState) L.setState(from);
    if (L.setScreen) L.setScreen(RESTORE_SCREEN[from] || null, from !== 'playing');
    if (L.updateHud) L.updateHud(true);
    if (L.refreshMeta) L.refreshMeta();
    if (L.sfx) L.sfx.click();
    return true;
  }

  L.openGacha = openGacha;
  L.closeGacha = closeGacha;
  L.toggleGacha = function () {
    return g.state === 'gacha' ? closeGacha() : openGacha();
  };
  L.gacha = gacha;
  L.gachaCostValue = COST;

  /* ── клики ────────────────────────────────────────────────────────────── */

  if (el.gachaBtn) {
    el.gachaBtn.addEventListener('click', function (e) {
      e.preventDefault();
      openGacha();
    });
  }
  if (el.btnGachaClose) {
    el.btnGachaClose.addEventListener('click', function (e) {
      e.preventDefault();
      closeGacha();
    });
  }
  if (el.btnGachaPull) {
    el.btnGachaPull.addEventListener('click', function (e) {
      e.preventDefault();
      L.rollGacha();
    });
  }
})();

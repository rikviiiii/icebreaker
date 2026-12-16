/* ==========================================================================
   ЛЕДОКОЛ // meta
   Кампания: сектора, звёзды, искры ✦ и постоянные улучшения турелей.
   ========================================================================== */

(function () {
  'use strict';

  var L = window.LEDOKOL;
  if (!L) return;

  var KEY = 'ledokol.meta.v1';
  var MAX_STAT = 10;

  // Осколки HP растут по волнам, а каждый новый сектор начинает «глубже»
  // по шкале сложности — поэтому кампания конечна и предсказуема.
  var LEVEL_WAVE_OFFSET = 2;

  var LEVELS = [
    { name: 'ПОГРАНИЧНЫЙ УЗЕЛ', waves: 5 },
    { name: 'ЛЕДОВЫЙ МОСТ', waves: 6 },
    { name: 'СЕВЕРНЫЙ КЭШ', waves: 6 },
    { name: 'ШТОРМОВОЙ ПРОЛИВ', waves: 7 },
    { name: 'ГЛУБИНА', waves: 7 },
    { name: 'МЕРЗЛОТА', waves: 8 },
    { name: 'АРКТИЧЕСКИЙ ШЛЮЗ', waves: 8 },
    { name: 'ПОЛЯРНАЯ НОЧЬ', waves: 9 },
    { name: 'КРИОГЕННЫЙ ЗАВОД', waves: 9 },
    { name: 'ТОРОСЫ', waves: 10 },
    { name: 'БЕЛЫЙ ПРЕДЕЛ', waves: 10 },
    { name: 'ЯДРО ЗИМЫ', waves: 12 }
  ];

  var STATS = [
    { id: 'dmg', label: 'УРОН', short: 'УРН', per: 0.05 },
    { id: 'rate', label: 'ТЕМП', short: 'ТМП', per: 0.04 },
    { id: 'range', label: 'РАДИУС', short: 'РАД', per: 0.03 }
  ];

  var RARITY_MUL = { common: 1, rare: 1.3, epic: 1.7, legendary: 2.2 };

  var meta = {
    sparks: 0,
    levels: {},   // { '1': 3, '2': 2, ... } — лучшие звёзды за сектор
    upgrades: {}  // { pulse: { dmg: 2, rate: 0, range: 1 } }
  };

  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }

  /* ── сохранение ───────────────────────────────────────────────────────── */

  function load() {
    var raw = null;
    try { raw = window.localStorage.getItem(KEY); } catch (err) { raw = null; }
    if (!raw) return;
    try {
      var data = JSON.parse(raw);
      if (!data || typeof data !== 'object') return;
      meta.sparks = Math.max(0, data.sparks | 0);
      if (data.levels && typeof data.levels === 'object') {
        for (var n in data.levels) {
          if (!Object.prototype.hasOwnProperty.call(data.levels, n)) continue;
          var stars = clamp(data.levels[n] | 0, 0, 3);
          if (stars > 0 && LEVELS[(n | 0) - 1]) meta.levels[n | 0] = stars;
        }
      }
      if (data.upgrades && typeof data.upgrades === 'object') {
        for (var type in data.upgrades) {
          if (!Object.prototype.hasOwnProperty.call(data.upgrades, type)) continue;
          var src = data.upgrades[type];
          if (!src || typeof src !== 'object') continue;
          meta.upgrades[type] = {
            dmg: clamp(src.dmg | 0, 0, MAX_STAT),
            rate: clamp(src.rate | 0, 0, MAX_STAT),
            range: clamp(src.range | 0, 0, MAX_STAT)
          };
        }
      }
    } catch (err) { /* повреждённое сохранение — стартуем заново */ }
  }

  function save() {
    try {
      window.localStorage.setItem(KEY, JSON.stringify({
        sparks: meta.sparks,
        levels: meta.levels,
        upgrades: meta.upgrades
      }));
    } catch (err) { /* приватный режим */ }
  }

  load();

  /* ── уровни кампании ──────────────────────────────────────────────────── */

  L.meta = meta;
  L.metaStats = STATS;
  L.metaMaxStat = MAX_STAT;
  L.metaLevels = LEVELS;
  L.levelCount = LEVELS.length;
  L.levelWaveOffset = LEVEL_WAVE_OFFSET;

  L.levelInfo = function (n) {
    return LEVELS[(n | 0) - 1] || null;
  };

  L.levelStars = function (n) {
    return meta.levels[n | 0] | 0;
  };

  L.levelUnlocked = function (n) {
    n = n | 0;
    if (n <= 1) return true;
    if (n > LEVELS.length) return false;
    return L.levelStars(n - 1) > 0;
  };

  L.nextLevel = function () {
    for (var n = 1; n <= LEVELS.length; n++) {
      if (L.levelUnlocked(n) && L.levelStars(n) === 0) return n;
    }
    return LEVELS.length;
  };

  L.totalStars = function () {
    var out = 0;
    for (var n = 1; n <= LEVELS.length; n++) out += L.levelStars(n);
    return out;
  };

  L.maxStars = function () { return LEVELS.length * 3; };

  /* ── искры и постоянные улучшения ─────────────────────────────────────── */

  L.sparks = function () { return meta.sparks | 0; };

  L.addSparks = function (amount) {
    if (!amount) return meta.sparks;
    meta.sparks = clamp((meta.sparks | 0) + Math.round(amount), 0, 9999);
    save();
    if (L.refreshMeta) L.refreshMeta();
    return meta.sparks;
  };

  function upgradeRow(type) {
    if (!meta.upgrades[type]) meta.upgrades[type] = { dmg: 0, rate: 0, range: 0 };
    return meta.upgrades[type];
  }

  L.metaUpgrade = function (type, stat) {
    return upgradeRow(type)[stat] | 0;
  };

  L.metaUpgradeCost = function (type, stat) {
    var def = L.towerTypes ? L.towerTypes[type] : null;
    if (!def) return 0;
    var lvl = L.metaUpgrade(type, stat);
    if (lvl >= MAX_STAT) return 0;
    var mul = RARITY_MUL[def.rarity] || 1;
    return Math.max(1, Math.round((2 + lvl * 1.2) * mul));
  };

  L.buyMetaUpgrade = function (type, stat) {
    var def = L.towerTypes ? L.towerTypes[type] : null;
    if (!def || !L.isTowerUnlocked || !L.isTowerUnlocked(type)) return false;
    var cost = L.metaUpgradeCost(type, stat);
    if (!cost || meta.sparks < cost) return false;
    meta.sparks -= cost;
    upgradeRow(type)[stat] = L.metaUpgrade(type, stat) + 1;
    save();
    if (L.refreshMeta) L.refreshMeta();
    if (L.sfx) L.sfx.patch();
    return true;
  };

  // Бонусы арсенала для конкретного типа турели (доли, не проценты).
  L.metaBonus = function (type) {
    var row = meta.upgrades[type];
    if (!row) return { dmg: 0, rate: 0, range: 0 };
    var out = { dmg: 0, rate: 0, range: 0 };
    for (var i = 0; i < STATS.length; i++) {
      var st = STATS[i];
      out[st.id] = (row[st.id] | 0) * st.per;
    }
    return out;
  };

  /* ── завершение сектора ───────────────────────────────────────────────── */

  L.levelResult = function () {
    var g = L.game;
    var stars = g.integrity >= 90 ? 3 : g.integrity >= 60 ? 2 : 1;
    return { stars: stars };
  };

  L.completeLevel = function (n, stars) {
    var info = L.levelInfo(n);
    if (!info) return null;
    stars = clamp(stars | 0, 1, 3);

    var prev = L.levelStars(n);
    var first = prev === 0;
    if (stars > prev) meta.levels[n] = stars;

    var coins;
    var sparks;
    if (first) {
      coins = 20 + n * 6 + stars * 4;
      sparks = 4 + n + (stars === 3 ? 2 : 0);
    } else {
      coins = 4 + n + stars * 2;
      sparks = 1 + (stars === 3 ? 1 : 0);
    }

    meta.sparks = clamp(meta.sparks + sparks, 0, 9999);
    save();
    if (L.addCoins) L.addCoins(coins);
    if (L.refreshMeta) L.refreshMeta();

    return {
      first: first,
      stars: stars,
      best: L.levelStars(n),
      coins: coins,
      sparks: sparks,
      unlockedNext: n < LEVELS.length
    };
  };

  /* ── хелперы для UI ───────────────────────────────────────────────────── */

  L.levelTierHp = function (wave, level) {
    var n = Math.max(1, level || L.game.level || 1);
    return (wave | 0) + (n - 1) * LEVEL_WAVE_OFFSET;
  };

  // Стартовая энергия сектора: к концу кампании можно сразу собрать
  // небольшую, но осмысленную оборону.
  L.levelStartEnergy = function (n) {
    return 24 + (Math.max(1, n | 0) - 1) * 4;
  };

  // Первая награда за сектор (для превью в списке уровней).
  L.levelReward = function (n, stars) {
    n = Math.max(1, n | 0);
    stars = clamp(stars == null ? 3 : stars | 0, 1, 3);
    return { coins: 20 + n * 6 + stars * 4, sparks: 4 + n + (stars === 3 ? 2 : 0) };
  };

  L.metaStarsMax = function () { return LEVELS.length * 3; };

  L.levelBossCount = function (n) {
    var info = L.levelInfo(n);
    return info ? Math.floor(info.waves / 4) : 0;
  };

  L.saveMeta = save;
  L.reloadMeta = load;
})();

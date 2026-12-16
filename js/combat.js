/* ==========================================================================
   ЛЕДОКОЛ // combat
   Чистый tower defense: волны, башни, снаряды, боссы и способности.
   ========================================================================== */

(function () {
  'use strict';

  var L = window.LEDOKOL;
  if (!L) return;

  var cfg = L.cfg;

  function clamp(v, min, max) { return v < min ? min : v > max ? max : v; }
  function rand(min, max) { return min + Math.random() * (max - min); }

  /* ── валюта, комбо и тепло ─────────────────────────────────────────────── */

  L.addCombo = function () {
    var g = L.game;
    g.combo++;
    g.comboT = 2.4;
    if (g.combo > g.stats.bestCombo) g.stats.bestCombo = g.combo;
    return g.combo;
  };

  L.addHeat = function (amount) {
    var g = L.game;
    if (g.state !== 'playing') return;
    if (L.heatMul) amount *= L.heatMul();
    g.heat = clamp(g.heat + amount, 0, 100);
    if (g.heat >= 100 && !g.heatReady) {
      g.heatReady = true;
      L.showBanner('ТЕПЛОВОЙ ИМПУЛЬС ГОТОВ', 'SPACE ИЛИ КНОПКА ВНИЗУ');
      if (L.sfx) L.sfx.wave();
    }
  };

  function gainEnergy(amount) {
    var g = L.game;
    g.energy = Math.min(99, (g.energy || 0) + amount);
  }

  /* ── башни ─────────────────────────────────────────────────────────────── */

  var TOWER_TYPES = {
    pulse: {
      id: 'pulse', name: 'ИМПУЛЬС', icon: '▲', cost: 10, rarity: 'common', shape: 'barrel',
      color: '#7de8ff', glow: 'rgba(125,232,255,.9)',
      range: 0.22, cd: [0.72, 0.60, 0.50], dmg: [1, 1.6, 2.3], up: [13, 20],
      desc: 'Быстрый одиночный выстрел. Дёшево и надёжно.'
    },
    sentry: {
      id: 'sentry', name: 'СТРЕЛОК', icon: '≡', cost: 8, rarity: 'common', shape: 'barrel',
      color: '#8df0ff', glow: 'rgba(141,240,255,.85)',
      range: 0.18, cd: [0.38, 0.30, 0.24], dmg: [0.5, 0.75, 1.0], up: [10, 16],
      desc: 'Скорострельная слабая турель. Хороша роем.'
    },
    cryo: {
      id: 'cryo', name: 'КРИО', icon: '❆', cost: 12, rarity: 'common', shape: 'crystal',
      color: '#a8f4ff', glow: 'rgba(168,244,255,.9)',
      range: 0.25, cd: [1.25, 1.05, 0.90], dmg: [0.45, 0.7, 1.0],
      slow: [0.35, 0.45, 0.55], slowDur: [1.6, 1.9, 2.2], up: [15, 23],
      desc: 'Замедляет цель и лёд рядом с ней.'
    },
    shotgun: {
      id: 'shotgun', name: 'ДРОБОВИК', icon: '▦', cost: 14, rarity: 'common', shape: 'shotgun',
      color: '#ffcf5c', glow: 'rgba(255,207,92,.85)',
      range: 0.19, cd: [1.1, 0.95, 0.8], dmg: [0.5, 0.72, 0.98], pellets: [4, 5, 6],
      up: [17, 25],
      desc: 'Веер картечи на близкой дистанции.'
    },
    tesla: {
      id: 'tesla', name: 'ТЕСЛА', icon: 'ϟ', cost: 18, rarity: 'rare', shape: 'coil',
      color: '#5cffc0', glow: 'rgba(92,255,192,.9)',
      range: 0.25, cd: [1.25, 1.05, 0.88], dmg: [0.75, 1.1, 1.5], chain: [2, 3, 4],
      up: [20, 30],
      desc: 'Молния перескакивает по цепочке целей.'
    },
    sniper: {
      id: 'sniper', name: 'СНАЙПЕР', icon: '➤', cost: 22, rarity: 'rare', shape: 'sniper',
      color: '#c9baff', glow: 'rgba(201,186,255,.9)',
      range: 0.40, cd: [2.3, 2.0, 1.7], dmg: [3.2, 4.6, 6.4], bossBonus: 1.5,
      up: [24, 36],
      desc: 'Дальний тяжёлый выстрел. Бьёт сильнейшую цель.'
    },
    flame: {
      id: 'flame', name: 'ПЛАМЯ', icon: '♨', cost: 16, rarity: 'rare', shape: 'nozzle',
      color: '#ff9f43', glow: 'rgba(255,159,67,.9)',
      range: 0.16, cd: [0.55, 0.45, 0.36], dmg: [0.5, 0.75, 1.0],
      burn: [1.2, 1.8, 2.4], burnDur: 2.6, splash: 0.085,
      up: [19, 28],
      desc: 'Струя огня: поджигает цель и соседей.'
    },
    mortar: {
      id: 'mortar', name: 'МОРТИРА', icon: '◍', cost: 24, rarity: 'rare', shape: 'dish',
      color: '#ffb454', glow: 'rgba(255,180,84,.9)',
      range: 0.38, cd: [2.2, 1.9, 1.6], dmg: [2.2, 3.2, 4.4], splash: 0.105,
      up: [26, 38],
      desc: 'Навесной залп с уроном по области.'
    },
    gatling: {
      id: 'gatling', name: 'ГАТЛИНГ', icon: '⋯', cost: 26, rarity: 'epic', shape: 'gatling',
      color: '#ffd166', glow: 'rgba(255,209,102,.9)',
      range: 0.24, cd: [0.55, 0.45, 0.36], dmg: [0.55, 0.8, 1.1], ramp: 8,
      up: [28, 42],
      desc: 'Раскручивается и поливает лёд очередями.'
    },
    venom: {
      id: 'venom', name: 'ТОКСИН', icon: '☣', cost: 20, rarity: 'epic', shape: 'orb',
      color: '#8dff6b', glow: 'rgba(141,255,107,.9)',
      range: 0.27, cd: [1.1, 0.95, 0.8], dmg: [0.4, 0.65, 0.95],
      poison: [1.4, 2.2, 3.1], poisonDur: 4.2,
      up: [22, 34],
      desc: 'Яд разъедает лёд даже после попадания.'
    },
    laser: {
      id: 'laser', name: 'ЛАЗЕР', icon: '✦', cost: 24, rarity: 'epic', shape: 'prism',
      color: '#ff4d8d', glow: 'rgba(255,77,141,.9)',
      range: 0.29, cd: [0.22, 0.18, 0.14], dmg: [0.5, 0.75, 1.05], beam: true,
      up: [26, 40],
      desc: 'Непрерывный луч: очень высокий темп.'
    },
    bank: {
      id: 'bank', name: 'БАНК', icon: '◈', cost: 18, rarity: 'epic', shape: 'cube',
      role: 'support', color: '#ffe066', glow: 'rgba(255,224,102,.85)',
      range: 0.2, cd: [1, 1, 1], dmg: [0, 0, 0],
      coins: [2, 3, 4], energyEvery: [9, 7, 5],
      up: [22, 32],
      desc: 'Даёт монеты за волну и капает энергией.'
    },
    amp: {
      id: 'amp', name: 'АМПЛИФАЕР', icon: '◉', cost: 22, rarity: 'epic', shape: 'antenna',
      role: 'support', color: '#5ce8ff', glow: 'rgba(92,232,255,.85)',
      range: 0.22, cd: [1, 1, 1], dmg: [0, 0, 0],
      auraDmg: [0.16, 0.24, 0.32], auraRange: [0.06, 0.10, 0.14], aura: 0.30,
      up: [26, 38],
      desc: 'Усиливает урон и радиус соседних башен в широкой ауре.'
    },
    rail: {
      id: 'rail', name: 'РЕЛЬСА', icon: '⇉', cost: 30, rarity: 'legendary', shape: 'rail',
      color: '#b9a4ff', glow: 'rgba(185,164,255,.95)',
      range: 0.40, cd: [2.6, 2.3, 1.9], dmg: [2.6, 3.8, 5.2], pierce: true,
      up: [34, 50],
      desc: 'Прошивает весь лёд на линии до цели.'
    },
    nova: {
      id: 'nova', name: 'НОВА', icon: '✺', cost: 32, rarity: 'legendary', shape: 'crystal',
      color: '#ff6b9d', glow: 'rgba(255,107,157,.95)',
      range: 0.28, cd: [3.0, 2.6, 2.2], dmg: [1.4, 2.1, 3.0], nova: true,
      up: [36, 52],
      desc: 'Волна холода бьёт по всему льду в радиусе.'
    },
    singularity: {
      id: 'singularity', name: 'СИНГУЛЯР', icon: '◎', cost: 34, rarity: 'legendary', shape: 'orb',
      color: '#a48bff', glow: 'rgba(164,139,255,.95)',
      range: 0.30, cd: [2.4, 2.1, 1.8], dmg: [0.8, 1.2, 1.7],
      poison: [1.5, 2.4, 3.4], poisonDur: 2.4, slow: [0.45, 0.55, 0.62], slowDur: [1.6, 1.9, 2.2],
      gravity: true, splash: 0.075,
      up: [38, 56],
      desc: 'Гравитационная воронка стягивает и жжёт лёд.'
    }
  };

  var TOWER_ORDER = [
    'pulse', 'sentry', 'cryo', 'shotgun', 'tesla', 'sniper', 'flame', 'mortar',
    'gatling', 'venom', 'laser', 'bank', 'amp', 'rail', 'nova', 'singularity'
  ];
  var TARGET_ORDER = ['first', 'strong', 'close'];

  L.towerTypes = TOWER_TYPES;
  L.towerOrder = TOWER_ORDER;
  L.targetModes = TARGET_ORDER;

  L.towerAt = function (slot) {
    var list = L.game.towers;
    for (var i = 0; i < list.length; i++) {
      if (list[i].slot === slot) return list[i];
    }
    return null;
  };

  L.towerUpgradeCost = function (tower) {
    if (!tower) return 0;
    var def = TOWER_TYPES[tower.type];
    if (!def) return 0;
    if (tower.level >= 3) return 0;
    return def.up[tower.level - 1];
  };

  L.towerSellValue = function (tower) {
    if (!tower) return 0;
    return Math.max(1, Math.round((tower.invested || 0) * 0.7));
  };

  function inRift(x) {
    var g = L.game;
    return !!(g.event === 'rift' && g.riftW > 0 && Math.abs(x - g.riftX) < g.riftW * 0.5);
  }

  function padDims() {
    return Math.max(120, Math.min(L.W, L.H));
  }

  // Постоянные бонусы арсенала (искры ✦): урон, темп, радиус.
  function metaOf(type) {
    if (L.metaBonus) return L.metaBonus(type);
    return { dmg: 0, rate: 0, range: 0 };
  }

  // Радиус ауры амплифаера. При свободной расстановке аура широкая и
  // предсказуемая: ловит турели, поставленные рядом, и растёт с уровнем.
  function ampAuraRadius(tower) {
    var def = TOWER_TYPES[tower.type];
    if (!def || def.role !== 'support' || tower.type !== 'amp') return 0;
    var li = clamp((tower.level || 1) - 1, 0, 2);
    var base = padDims() * (def.aura || 0.3);
    var meta = metaOf(tower.type);
    return clamp((base + base * 0.3 * li) * (1 + meta.range), 100, Math.max(L.W, L.H) * 0.75);
  }

  function ampBonusFor(tower) {
    var out = { dmg: 0, range: 0 };
    if (!tower) return out;
    var def0 = TOWER_TYPES[tower.type];
    if (def0 && def0.role === 'support') return out;

    var pads = L.towerPads();
    var mine = pads[tower.slot];
    if (!mine) return out;

    var list = L.game.towers;
    for (var i = 0; i < list.length; i++) {
      var amp = list[i];
      if (amp === tower || amp.type !== 'amp') continue;
      var pad = pads[amp.slot];
      if (!pad) continue;
      var dx = pad.x - mine.x;
      var dy = pad.y - mine.y;
      var rad = ampAuraRadius(amp);
      if (dx * dx + dy * dy > rad * rad) continue;
      var adef = TOWER_TYPES.amp;
      var li = clamp((amp.level || 1) - 1, 0, 2);
      var ameta = metaOf(amp.type);
      out.dmg += adef.auraDmg[li] * (1 + ameta.dmg + ameta.rate * 0.5);
      out.range += adef.auraRange[li] * (1 + ameta.range + ameta.rate * 0.25);
    }

    // Аура теперь широкая, поэтому несколько амплифаеров не должны
    // разгонять башню до абсурда даже с прокачкой арсенала.
    out.dmg = Math.min(out.dmg, 0.9);
    out.range = Math.min(out.range, 0.55);
    return out;
  }

  L.ampAuraRadius = ampAuraRadius;
  L.ampBonusFor = ampBonusFor;

  L.towerRange = function (tower) {
    if (!tower) return 0;
    var def = TOWER_TYPES[tower.type] || TOWER_TYPES.pulse;
    var base = clamp(padDims() * def.range, 68, 340);
    var amp = ampBonusFor(tower);
    var meta = metaOf(tower.type);
    return base * (1 + meta.range) * (1 + amp.dmg * 0.5 + amp.range) * (inRift(tower.x) ? 1.08 : 1);
  };

  L.towerStats = function (tower) {
    var def = TOWER_TYPES[tower.type] || TOWER_TYPES.pulse;
    var lvl = clamp(tower.level || 1, 1, 3);
    var i = lvl - 1;
    var stars = L.gachaStars ? L.gachaStars(tower.type) : 0;
    var starMul = 1 + stars * 0.06;
    var meta = metaOf(tower.type);

    var range = L.towerRange(tower);
    var cd = def.cd[i] / (1 + meta.rate);
    var dmg = def.dmg[i] * starMul * (1 + meta.dmg);
    var amp = ampBonusFor(tower);

    if (amp.dmg > 0) dmg *= 1 + amp.dmg * 0.6;
    if (inRift(tower.x)) dmg *= 1.4;
    if (L.game.overclockT > 0) { dmg *= 1.2; cd /= 1.8; }

    var slow = 0;
    var slowDur = 0;
    if (def.slow) {
      slow = Math.min(0.72, def.slow[i]);
      slowDur = def.slowDur[i];
    }

    var chain = 0;
    if (def.chain) chain = def.chain[i];

    return {
      def: def,
      level: lvl,
      stars: stars,
      dmg: dmg,
      cd: cd,
      range: range,
      slow: slow,
      slowDur: slowDur,
      chain: chain,
      pellets: def.pellets ? def.pellets[i] : 0,
      splash: def.splash ? clamp(padDims() * def.splash, 26, 130) : 0,
      burn: def.burn ? def.burn[i] : 0,
      burnDur: def.burnDur || 0,
      poison: def.poison ? def.poison[i] : 0,
      poisonDur: def.poisonDur || 0,
      nova: !!def.nova,
      pierce: !!def.pierce,
      beam: !!def.beam,
      gravity: !!def.gravity,
      role: def.role || 'attack'
    };
  };

  /* ── выбор турели, свободная постановка и постройка ────────────────────── */

  // Ближайшая турель под точкой (с запасом под палец).
  L.padIndexAt = function (x, y) {
    var list = L.game.towers || [];
    var padR = L.towerPadRadius();
    var rr = padR + Math.max(12, padR * 0.7);
    var best = null, bestD = rr * rr;
    for (var i = 0; i < list.length; i++) {
      var tw = list[i];
      var dx = x - tw.x, dy = y - tw.y;
      var d = dx * dx + dy * dy;
      if (d <= bestD) { bestD = d; best = tw; }
    }
    return best ? best.slot : -1;
  };

  L.towerAtPoint = function (x, y) {
    var slot = L.padIndexAt(x, y);
    return slot >= 0 ? L.towerAt(slot) : null;
  };

  L.selectTower = function (slot) {
    var tower = L.towerAt(slot);
    if (!tower) return false;
    var g = L.game;
    g.place = null;
    g.selected = slot;
    if (L.showTowerPanel) L.showTowerPanel(slot);
    return true;
  };

  L.selectPad = L.selectTower;

  L.selectTowerByIndex = function (index) {
    var list = L.game.towers || [];
    if (index < 0 || index >= list.length) return false;
    return L.selectTower(list[index].slot);
  };

  L.closeTowerPanel = function () {
    L.game.selected = -1;
    L.game.place = null;
    if (L.hideTowerPanel) L.hideTowerPanel();
  };

  function denyPlace(x, y, reason) {
    var g = L.game;
    g.deny = { x: x, y: y, reason: reason || '', t: 1 };
    if (L.addRipple) L.addRipple(x, y, '#ff4d8d', L.towerPadRadius() * 2.6);
    if (L.sfx && L.sfx.click) L.sfx.click();
  }
  L.denyPlace = denyPlace;

  // Зелёный пакет данных можно забрать тапом: он даёт энергию и монеты.
  L.pickDataAt = function (x, y) {
    var list = L.shards;
    var best = null;
    var bestD = Infinity;
    for (var i = 0; i < list.length; i++) {
      var s = list[i];
      if (!s || s.dead || s.kind !== 'data') continue;
      var dx = s.x - x;
      var dy = s.y - y;
      var d = dx * dx + dy * dy;
      var rr = Math.max(22, s.r * 2.1);
      if (d <= rr * rr && d < bestD) { bestD = d; best = s; }
    }
    return best;
  };

  L.tapCanvas = function (x, y) {
    if (L.game.state !== 'playing') return false;
    var g = L.game;
    var data = L.pickDataAt(x, y);
    if (data) {
      L.collectData(data);
      return true;
    }
    var hit = L.towerAtPoint(x, y);
    if (hit) {
      L.selectTower(hit.slot);
      return true;
    }
    var info = L.snapPlace(x, y);
    if (info.info.ok) {
      g.deny = null;
      g.selected = -1;
      g.place = { x: info.x, y: info.y };
      if (L.showBuildPanel) L.showBuildPanel(info.x, info.y);
      if (L.sfx && L.sfx.click) L.sfx.click();
      return true;
    }
    if (g.place || g.selected >= 0) {
      g.place = null;
      g.selected = -1;
      if (L.hideTowerPanel) L.hideTowerPanel();
    }
    denyPlace(x, y, info.info.label);
    return false;
  };

  // Низкоуровневая постройка в конкретной точке (панель, отладка, тесты).
  L.buildTowerAt = function (x, y, type) {
    var g = L.game;
    if (g.state !== 'playing') return false;
    if (!TOWER_TYPES[type]) return false;
    var info = L.placeInfo(x, y);
    if (!info.ok) {
      denyPlace(x, y, info.label);
      return false;
    }
    if (L.isTowerUnlocked && !L.isTowerUnlocked(type)) {
      if (L.showBanner) L.showBanner('ТУРЕЛЬ ЗАКРЫТА', 'ОТКРОЙ ЕЁ В ГАЧЕ · ◈', false, 1600);
      return false;
    }

    var def = TOWER_TYPES[type];
    if ((g.energy || 0) < def.cost) {
      if (L.updateHud) L.updateHud(true);
      return false;
    }

    // Свободный слот — минимальный незанятый номер.
    var used = {};
    for (var i = 0; i < g.towers.length; i++) used[g.towers[i].slot] = true;
    var slot = 0;
    while (used[slot]) slot++;

    g.energy -= def.cost;
    g.towers.push({
      slot: slot,
      type: type,
      x: x,
      y: y,
      nx: x / Math.max(1, L.W),
      ny: y / Math.max(1, L.H),
      level: 1,
      cd: 0,
      aim: -Math.PI / 2,
      mode: 'first',
      invested: def.cost,
      flash: 0
    });
    L.towerRev = (L.towerRev || 0) + 1;
    g.stats.built++;

    var padR = L.towerPadRadius();
    L.addBurst(x, y, def.color, 18, 170, 2.4);
    L.addRipple(x, y, def.color, padR * 2.8);
    L.addText(x, y - padR - 14, def.name, def.color, 9);
    if (L.sfx) L.sfx.patch();
    g.place = null;
    g.deny = null;
    g.selected = slot;
    if (L.showTowerPanel) L.showTowerPanel(slot);
    if (L.updateHud) L.updateHud(true);
    return true;
  };

  // Постройка в выбранной точке (g.place) из панели.
  L.buildTower = function (type) {
    var g = L.game;
    if (!g.place) return false;
    return L.buildTowerAt(g.place.x, g.place.y, type);
  };

  L.upgradeTower = function (slot) {
    var g = L.game;
    if (g.state !== 'playing') return false;
    var tower = L.towerAt(slot);
    if (!tower || tower.level >= 3) return false;

    var cost = L.towerUpgradeCost(tower);
    var padR = L.towerPadRadius();
    if ((g.energy || 0) < cost) {
      L.addText(tower.x, tower.y - padR - 10, 'НУЖНО ' + cost + ' ⚡', '#ffcf5c', 9);
      return false;
    }

    g.energy -= cost;
    tower.level++;
    tower.invested += cost;
    tower.cd = 0.25;
    g.stats.upgrades++;

    var def = TOWER_TYPES[tower.type];
    L.addBurst(tower.x, tower.y, '#ffcf5c', 18, 170, 2.4);
    L.addRipple(tower.x, tower.y, '#ffcf5c', padR * 2.6);
    L.addText(tower.x, tower.y - padR - 14, 'УРОВЕНЬ ' + tower.level, '#ffcf5c', 10);
    if (L.sfx) L.sfx.patch();
    if (L.showTowerPanel) L.showTowerPanel(slot);
    if (L.updateHud) L.updateHud(true);
    return true;
  };

  L.sellTower = function (slot) {
    var g = L.game;
    if (g.state !== 'playing') return false;
    var tower = L.towerAt(slot);
    if (!tower) return false;

    var refund = L.towerSellValue(tower);
    var padR = L.towerPadRadius();
    var tx = tower.x, ty = tower.y;

    g.energy = Math.min(99, (g.energy || 0) + refund);
    for (var i = g.towers.length - 1; i >= 0; i--) {
      if (g.towers[i] === tower) g.towers.splice(i, 1);
    }
    L.towerRev = (L.towerRev || 0) + 1;
    g.selected = -1;
    g.place = null;

    L.addBurst(tx, ty, '#ffcf5c', 16, 160, 2.2);
    L.addText(tx, ty - padR - 12, '+' + refund + ' ⚡', '#ffcf5c', 10);
    if (L.sfx) L.sfx.click();
    if (L.hideTowerPanel) L.hideTowerPanel();
    if (L.updateHud) L.updateHud(true);
    return true;
  };

  L.cycleTarget = function (slot) {
    var tower = L.towerAt(slot);
    if (!tower) return false;
    var idx = TARGET_ORDER.indexOf(tower.mode);
    tower.mode = TARGET_ORDER[(idx + 1) % TARGET_ORDER.length];
    if (L.showTowerPanel) L.showTowerPanel(slot);
    if (L.sfx) L.sfx.click();
    return tower.mode;
  };

  function targetLabel(mode) {
    return mode === 'strong' ? 'СИЛЬНЫЙ' : mode === 'close' ? 'БЛИЖНИЙ' : 'ПЕРВЫЙ';
  }
  L.targetLabel = targetLabel;

  function validTarget(s) {
    return !!s && !s.dead;
  }

  function pickTarget(pad, range, mode) {
    var list = L.shards;
    var best = null;
    var bestScore = -Infinity;

    for (var i = 0; i < list.length; i++) {
      var s = list[i];
      if (!s || s.dead) continue;
      // Шип, который ещё не показался из-за верхней кромки, не цель:
      // иначе его сбивали бы вне экрана и падение выглядело бы пустым.
      if (s.airborne && s.y < -s.r * 0.5) continue;
      var dx = s.x - pad.x;
      var dy = s.y - pad.y;
      var d2 = dx * dx + dy * dy;
      var rr = range + s.r * 0.4;
      if (d2 > rr * rr) continue;

      var score;
      if (mode === 'strong') {
        score = (s.kind === 'boss' ? 10000 : 0) + s.hp;
      } else if (mode === 'close') {
        score = -Math.sqrt(d2);
      } else {
        score = s.dist || 0;
      }
      if (score > bestScore) { bestScore = score; best = s; }
    }
    return best;
  }

  /* ── выстрелы ──────────────────────────────────────────────────────────── */

  function shotOpts(pad, stats, extra) {
    var out = {
      tower: true,
      originX: pad.x,
      originY: pad.y,
      noSplash: true,
      noChain: true
    };
    if (stats.slow) { out.slow = stats.slow; out.slowDur = stats.slowDur; }
    if (stats.poison) { out.poison = stats.poison; out.poisonDur = stats.poisonDur; }
    if (stats.burn) { out.burn = stats.burn; out.burnDur = stats.burnDur; }
    if (extra) for (var k in extra) out[k] = extra[k];
    return out;
  }

  function fireTower(tower, stats) {
    var pad = L.towerPads()[tower.slot];
    if (!pad) return false;
    if (stats.role === 'support') return false;

    var target = pickTarget(pad, stats.range, tower.mode);
    if (!target) return false;

    tower.cd = stats.cd;
    tower.flash = 1;

    // Гатлинг раскручивается, пока есть цель.
    if (stats.def.ramp) {
      tower.ramp = Math.min(stats.def.ramp, (tower.ramp || 0) + 1);
      tower.rampT = 1.5;
      tower.cd = stats.cd / (1 + tower.ramp * 0.16);
    }

    if (tower.type === 'tesla') {
      fireTesla(tower, pad, stats, target, 1);
    } else if (stats.beam) {
      fireBeam(pad, stats, target);
    } else if (stats.pierce) {
      fireRail(pad, stats, target);
    } else if (stats.nova) {
      fireNova(pad, stats);
    } else if (stats.gravity) {
      fireSingularity(pad, stats, target);
    } else if (tower.type === 'shotgun') {
      fireShotgun(tower, pad, stats, target);
    } else if (tower.type === 'flame') {
      fireFlame(pad, stats, target);
    } else {
      spawnShot(tower, pad, stats, target, stats.dmg, false, 0);
    }

    return true;
  }

  function fireBeam(pad, stats, target) {
    L.addBolt(pad.x, pad.y - pad.r * 0.7, target.x, target.y, stats.def.color);
    L.hitShard(target, stats.dmg, shotOpts(pad, stats));
    L.addBurst(target.x, target.y, stats.def.color, 6, 130, 1.7);
  }

  function fireRail(pad, stats, target) {
    var ang = Math.atan2(target.y - pad.y, target.x - pad.x);
    var reach = stats.range * 1.65;
    var ex = pad.x + Math.cos(ang) * reach;
    var ey = pad.y + Math.sin(ang) * reach;

    L.addBolt(pad.x, pad.y - pad.r * 0.6, ex, ey, stats.def.color);
    L.addBurst(pad.x, pad.y, stats.def.color, 14, 190, 2.1);

    var dx = ex - pad.x;
    var dy = ey - pad.y;
    var len2 = dx * dx + dy * dy || 1;

    var list = L.shards.slice();
    for (var i = 0; i < list.length; i++) {
      var s = list[i];
      if (!s || s.dead) continue;
      var px = s.x - pad.x;
      var py = s.y - pad.y;
      var t = (px * dx + py * dy) / len2;
      if (t < 0 || t > 1.06) continue;
      var cx = pad.x + dx * t;
      var cy = pad.y + dy * t;
      var ox = s.x - cx;
      var oy = s.y - cy;
      if (ox * ox + oy * oy > 22 * 22) continue;
      L.hitShard(s, stats.dmg * (s === target ? 1 : 0.72), shotOpts(pad, stats));
    }
  }

  function fireNova(pad, stats) {
    L.addRipple(pad.x, pad.y, stats.def.color, stats.range);
    L.addBurst(pad.x, pad.y, stats.def.color, 26, 240, 2.8);
    if (L.sfx) L.sfx.crack();

    var list = L.shards.slice();
    for (var i = 0; i < list.length; i++) {
      var s = list[i];
      if (!s || s.dead) continue;
      var dx = s.x - pad.x;
      var dy = s.y - pad.y;
      if (dx * dx + dy * dy > stats.range * stats.range) continue;
      L.hitShard(s, stats.dmg, shotOpts(pad, stats));
    }
  }

  function fireSingularity(pad, stats, target) {
    var radius = Math.max(46, stats.splash || 64);
    L.addRipple(target.x, target.y, stats.def.color, radius * 1.5);
    L.addBurst(target.x, target.y, stats.def.color, 22, 210, 2.5);

    var list = L.shards.slice();
    for (var i = 0; i < list.length; i++) {
      var s = list[i];
      if (!s || s.dead) continue;
      var dx = s.x - target.x;
      var dy = s.y - target.y;
      if (dx * dx + dy * dy > radius * radius) continue;
      L.hitShard(s, s === target ? stats.dmg : stats.dmg * 0.7, shotOpts(pad, stats));
    }
  }

  function fireFlame(pad, stats, target) {
    var radius = Math.max(40, stats.splash * 0.8);
    L.addBurst(target.x, target.y, stats.def.color, 18, 160, 2.3);
    L.addBolt(pad.x, pad.y - pad.r * 0.6, target.x, target.y, 'rgba(255,159,67,.9)');

    var list = L.shards.slice();
    for (var i = 0; i < list.length; i++) {
      var s = list[i];
      if (!s || s.dead) continue;
      var dx = s.x - target.x;
      var dy = s.y - target.y;
      if (dx * dx + dy * dy > radius * radius) continue;
      L.hitShard(s, stats.dmg * (s === target ? 1 : 0.6), shotOpts(pad, stats));
    }
  }

  function fireShotgun(tower, pad, stats, target) {
    var n = Math.max(1, stats.pellets || 4);
    for (var i = 0; i < n; i++) {
      var spread = (i - (n - 1) / 2) * 0.10;
      spawnShot(tower, pad, stats, target, stats.dmg, true, spread);
    }
    L.addBurst(pad.x, pad.y, stats.def.color, 12, 170, 2);
  }

  function spawnShot(tower, pad, stats, target, dmg, secondary, spread) {
    var def = stats.def;
    var speed = def.beam ? 1200
      : def.pierce ? 1000
        : tower.type === 'mortar' ? 460
          : tower.type === 'sniper' ? 1250
            : tower.type === 'venom' ? 620
              : tower.type === 'cryo' ? 560
                : tower.type === 'shotgun' ? 900 : 820;

    var shot = {
      type: tower.type,
      x: pad.x + rand(-3, 3),
      y: pad.y - pad.r * 0.8,
      target: target,
      dmg: dmg,
      speed: speed,
      r: tower.type === 'mortar' ? 6 : tower.type === 'sniper' ? 4 : 4.6,
      life: 3,
      ang: Math.atan2(target.y - pad.y, target.x - pad.x) + (spread || 0),
      color: def.color,
      slow: stats.slow,
      slowDur: stats.slowDur,
      poison: stats.poison,
      poisonDur: stats.poisonDur,
      burn: stats.burn,
      burnDur: stats.burnDur,
      splash: stats.splash || 0,
      splashDmg: stats.def.splash ? 0.55 : 0,
      bossBonus: def.bossBonus || 1,
      originX: pad.x,
      originY: pad.y,
      noSplash: true,
      trail: []
    };
    L.shots.push(shot);
    L.addBurst(shot.x, shot.y, def.color, 6, 120, 1.6);
  }

  function fireTesla(tower, pad, stats, target, mult) {
    var hit = [];
    var current = target;
    var dmg = stats.dmg * mult;
    var chain = Math.max(1, stats.chain + 1);

    for (var n = 0; n < chain && current; n++) {
      hit.push(current);
      L.addBolt(pad.x, pad.y - pad.r * 0.6, current.x, current.y, n === 0 ? '#5cffc0' : '#8dffd8');
      L.hitShard(current, dmg, {
        tower: true,
        originX: pad.x,
        originY: pad.y,
        noSplash: true,
        noChain: true,
        mult: mult
      });
      dmg *= 0.68;

      var next = null;
      var bestD = 120 * 120;
      for (var i = 0; i < L.shards.length; i++) {
        var s = L.shards[i];
        if (!s || s.dead) continue;
        if (hit.indexOf(s) >= 0) continue;
        var dx = s.x - current.x;
        var dy = s.y - current.y;
        var d = dx * dx + dy * dy;
        if (d < bestD) { bestD = d; next = s; }
      }
      current = next;
    }

    L.addBurst(pad.x, pad.y - pad.r * 0.6, '#5cffc0', 10, 150, 1.9);
  }

  function updateShots(dt) {
    var list = L.shots;
    for (var i = list.length - 1; i >= 0; i--) {
      var sh = list[i];
      sh.life -= dt;
      if (sh.life <= 0) { list.splice(i, 1); continue; }

      var target = sh.target;
      if (!target || target.dead) {
        target = null;
        var bestD = 150 * 150;
        for (var k = 0; k < L.shards.length; k++) {
          var cand = L.shards[k];
          if (!cand || cand.dead) continue;
          var cdx = cand.x - sh.x;
          var cdy = cand.y - sh.y;
          var cd = cdx * cdx + cdy * cdy;
          if (cd < bestD) { bestD = cd; target = cand; }
        }
        sh.target = target;
        if (!target) { list.splice(i, 1); continue; }
      }

      var want = Math.atan2(target.y - sh.y, target.x - sh.x);
      var diff = Math.atan2(Math.sin(want - sh.ang), Math.cos(want - sh.ang));
      sh.ang += clamp(diff, -11 * dt, 11 * dt);

      sh.x += Math.cos(sh.ang) * sh.speed * dt;
      sh.y += Math.sin(sh.ang) * sh.speed * dt;

      sh.trail.push({ x: sh.x, y: sh.y, a: 1 });
      if (sh.trail.length > 8) sh.trail.shift();
      for (var ti = 0; ti < sh.trail.length; ti++) sh.trail[ti].a -= dt * 3.4;

      var dx = target.x - sh.x;
      var dy = target.y - sh.y;
      var rr = target.r * 0.82 + sh.r;
      if (dx * dx + dy * dy <= rr * rr) {
        L.hitShard(target, sh.dmg, {
          tower: true,
          originX: sh.originX,
          originY: sh.originY,
          slow: sh.slow,
          slowDur: sh.slowDur,
          poison: sh.poison,
          poisonDur: sh.poisonDur,
          burn: sh.burn,
          burnDur: sh.burnDur,
          bossBonus: sh.bossBonus,
          noSplash: true,
          noChain: true
        });
        if (sh.splash > 0) {
          splashDamage(target.x, target.y, sh.splash, sh.dmg * (sh.splashDmg || 0.55), target);
        }
        L.addBurst(sh.x, sh.y, sh.color, 9, 150, 1.8);
        list.splice(i, 1);
        continue;
      }

      if (sh.y < -50 || sh.x < -40 || sh.x > L.W + 40) list.splice(i, 1);
    }
  }

  function updateTowers(dt) {
    var g = L.game;
    var pads = L.towerPads();

    for (var i = 0; i < g.towers.length; i++) {
      var tower = g.towers[i];
      var pad = pads[tower.slot];
      if (!pad) continue;

      tower.x = pad.x;
      tower.y = pad.y;
      tower.flash = Math.max(0, (tower.flash || 0) - dt * 4);
      tower.cd = Math.max(0, (tower.cd || 0) - dt);

      // Гатлинг остывает, если цель пропала.
      if (tower.rampT > 0) {
        tower.rampT -= dt;
        if (tower.rampT <= 0) tower.ramp = 0;
      }

      var def = TOWER_TYPES[tower.type];

      if (def && def.role === 'support') {
        tower.aim = -Math.PI / 2 + Math.sin((L.time || 0) * 1.2 + i) * 0.2;
        if (g.phase === 'combat' && tower.type === 'bank') {
          tower.bankT = (tower.bankT || 0) - dt;
          var bmeta = metaOf(tower.type);
          var every = def.energyEvery[clamp((tower.level || 1) - 1, 0, 2)] / (1 + bmeta.rate);
          if (tower.bankT <= 0) {
            tower.bankT = every;
            var pulse = 1 + Math.floor(bmeta.dmg * 2 + 1e-6);
            gainEnergy(pulse);
            L.addText(pad.x, pad.y - pad.r - 8, '+' + pulse + ' ⚡', '#ffe066', 9);
          }
        }
        continue;
      }

      var stats = L.towerStats(tower);
      var target = pickTarget(pad, stats.range, tower.mode);
      var want = target ? Math.atan2(target.y - pad.y, target.x - pad.x) : -Math.PI / 2;
      var diff = Math.atan2(Math.sin(want - tower.aim), Math.cos(want - tower.aim));
      tower.aim += clamp(diff, -10 * dt, 10 * dt);

      // Важно: если цели нет, кулдаун НЕ сбрасывается в ноль с задержкой.
      // Башня остаётся заряженной и стреляет в тот же кадр, когда цель вошла в радиус.
      if (g.phase !== 'combat') continue;
      if (tower.cd > 0) continue;
      if (!target) continue;

      fireTower(tower, stats);
    }
  }

  /* ── урон и гибель ─────────────────────────────────────────────────────── */

  L.applySlow = function (s, pct, dur) {
    if (!s || s.dead || s.kind === 'boss' && s.bossType === 'warden' && !s.shieldOpen) return;
    if (s.kind === 'phantom' && s.phased) return;
    if (!pct || !dur) return;
    s.slowPct = Math.max(s.slowPct || 0, pct);
    s.slowT = Math.max(s.slowT || 0, dur);
  };

  function splashDamage(x, y, radius, dmg, source) {
    var list = L.shards.slice();
    for (var i = 0; i < list.length; i++) {
      var s = list[i];
      if (!s || s.dead) continue;
      if (s === source) continue;
      var dx = s.x - x;
      var dy = s.y - y;
      if (dx * dx + dy * dy > radius * radius) continue;
      L.hitShard(s, dmg, {
        tower: true,
        originX: x,
        originY: y,
        noSplash: true,
        noChain: true,
        aoe: true
      });
    }
    L.addRipple(x, y, '#ffcf5c', radius);
  }

  function chainCard(from, baseDmg, originX, originY) {
    var stacks = L.upStacks ? L.upStacks('chain') : 0;
    if (!stacks || !from) return 0;

    var used = [from];
    var x = from.x;
    var y = from.y;
    var dmg = baseDmg * 0.4;
    var hits = 0;

    for (var n = 0; n < stacks; n++) {
      var best = null;
      var bestD = 130 * 130;
      for (var i = 0; i < L.shards.length; i++) {
        var s = L.shards[i];
        if (!s || s.dead) continue;
        if (used.indexOf(s) >= 0) continue;
        var dx = s.x - x;
        var dy = s.y - y;
        var d = dx * dx + dy * dy;
        if (d < bestD) { bestD = d; best = s; }
      }
      if (!best) break;
      used.push(best);
      L.addBolt(x, y, best.x, best.y, '#5cffc0');
      L.hitShard(best, dmg, {
        tower: true,
        originX: originX,
        originY: originY,
        noSplash: true,
        noChain: true
      });
      x = best.x;
      y = best.y;
      dmg *= 0.7;
      hits++;
    }
    return hits;
  }

  L.hitShard = function (s, dmg, opts) {
    if (!s || s.dead || dmg <= 0) return;
    opts = opts || {};
    var g = L.game;

    if (s.kind === 'boss') {
      if (opts.bossBonus && opts.bossBonus > 1) dmg *= opts.bossBonus;
      L.bossHit(s, dmg, opts);
      if (!opts.noSplash && opts.splash !== false) {
        var sp0 = L.upStacks ? L.upStacks('splash') : 0;
        if (sp0 > 0) splashDamage(s.x, s.y, Math.max(44, s.r * 1.7), dmg * (0.25 + sp0 * 0.12), s);
      }
      return;
    }

    var crit = false;
    if (opts.tower && L.rollCrit) {
      crit = L.rollCrit();
      if (crit) dmg *= 2.5;
    }

    if (opts.slow && !(s.kind === 'phantom' && s.phased)) L.applySlow(s, opts.slow, opts.slowDur);

    if (opts.poison && opts.poison > 0) {
      s.poisonT = Math.max(s.poisonT || 0, opts.poisonDur || 3);
      s.poisonDps = Math.max(s.poisonDps || 0, opts.poison);
    }
    if (opts.burn && opts.burn > 0) {
      s.burnT = Math.max(s.burnT || 0, opts.burnDur || 2.4);
      s.burnDps = Math.max(s.burnDps || 0, opts.burn);
    }

    if (s.kind === 'data') {
      s.hp -= dmg;
      s.hitT = 1;
      if (s.hp <= 0) L.collectData(s);
      return;
    }

    if (s.kind === 'core') {
      var power = L.upStacks ? L.upStacks('power') : 0;
      if (power > 0) dmg *= 1 + 0.25 * power;
    }

    // «Мираж» в фазе почти неуязвим: проходит лишь четверть урона.
    if (s.kind === 'phantom' && s.phased) dmg *= 0.25;

    s.hp -= dmg;
    s.hitT = 1;

    if (s.hp <= 0) {
      L.shatter(s, { crit: crit });
    } else {
      var col = L.shardColor(s.kind);
      L.addBurst(s.x, s.y, col.glow, 5, 110, 1.6);
      if (crit) L.addText(s.x, s.y - s.r - 8, 'КРИТ', '#ffcf5c', 10);
      if (L.sfx && Math.random() < 0.5) L.sfx.crack();
    }

    if (opts.tower) {
      if (!opts.noSplash) {
        var sp = L.upStacks ? L.upStacks('splash') : 0;
        if (sp > 0) {
          splashDamage(s.x, s.y, Math.max(36, s.r * 2.1), dmg * (0.3 + sp * 0.12), s);
        }
      }
      if (!opts.noChain) chainCard(s, dmg, opts.originX, opts.originY);
    }
  };

  L.bossHit = function (s, amount, opts) {
    if (!s || s.dead || s.kind !== 'boss') return false;
    opts = opts || {};
    var g = L.game;

    if (s.bossType === 'warden' && !s.shieldOpen && !opts.ignoreShield) {
      s.hitT = 1;
      L.addText(s.x, s.y - s.r * 0.35, 'ЩИТ', '#7de8ff', 11);
      L.addRipple(s.x, s.y, '#7de8ff', s.r * 1.5);
      return false;
    }

    var mult = 1;
    if (s.bossType === 'warden' && s.shieldOpen) {
      mult = 1.5;
      L.addText(s.x, s.y - s.r - 10, 'ЩИТ СНЯТ ×1.5', '#5cffc0', 10);
    }

    if (s.bossType === 'iceberg' && opts.originX != null) {
      var ang = Math.atan2(opts.originY - s.y, opts.originX - s.x);
      var diff = Math.abs(Math.atan2(Math.sin(ang - s.weakA), Math.cos(ang - s.weakA)));
      if (diff < 0.95) {
        mult = 2.5;
        L.addText(s.x, s.y - s.r - 10, 'СЛАБЫЙ СЕКТОР ×2.5', '#ffcf5c', 11);
      }
    }

    if (s.bossType !== 'warden') {
      var p = L.upStacks ? L.upStacks('power') : 0;
      if (p > 0) mult *= 1 + 0.25 * p;
    }

    var dealt = amount * mult;
    s.hp -= dealt;
    s.hitT = 1;

    L.addScore(Math.round(6 * mult), s.x, s.y - s.r * 0.4, '+' + Math.round(6 * mult));
    L.addHeat(0.8);
    L.addBurst(s.x, s.y, mult > 1 ? '#ffcf5c' : '#a48bff', 10, 160, 2.2);
    if (L.sfx) L.sfx.crack();

    if (s.hp <= 0) {
      s.dead = true;
      g.stats.kills++;
      g.waveKilled++;
      var combo = L.addCombo();

      var reward = 420 + g.bossCount * 80;
      var energyReward = 15;
      L.addScore(reward + combo * 5, s.x, s.y - 24, '+' + reward);
      gainEnergy(energyReward * (g.event === 'overload' ? 2 : 1));
      if (L.addCoins) L.addCoins(8 + (g.level || 1) + g.bossCount * 2, s.x, s.y - 44);
      L.addHeat(12);
      if (L.addXp) L.addXp(70, s.x, s.y - 40);
      L.addBurst(s.x, s.y, '#a48bff', 60, 380, 4);
      L.addBurst(s.x, s.y, '#eaffff', 24, 240, 2);
      L.flash(0.5, '#eaffff');
      g.shake = Math.min(28, g.shake + 16);
      L.showBanner((s.name || 'БОСС') + ' РАЗБИТ', '+' + reward + ' · +' + energyReward + '⚡');
      if (L.sfx) L.sfx.shatter(12);

      if (s.bossType === 'drifter') {
        for (var i = 0; i < 3; i++) {
          var gl = L.spawnShardAt('glitch', s.dist - 12 - i * 10, (i - 1) * s.r * 0.5);
          if (!gl) break;
          gl.speed = Math.max(40, s.speed * 1.05);
        }
      }
    }

    return true;
  };

  L.shatter = function (s, opts) {
    if (!s || s.dead) return;
    opts = opts || {};
    var g = L.game;
    s.dead = true;

    g.stats.kills++;
    g.waveKilled++;
    var combo = L.addCombo();

    var points = s.kind === 'core' ? 60
      : s.kind === 'armored' ? 24
        : s.kind === 'repair' ? 24
          : s.kind === 'phantom' ? 18
            : s.kind === 'splitter' ? 14
              : s.kind === 'spike' ? 15 : 10;
    points += Math.min(24, combo * 2);
    if (opts.crit) points = Math.round(points * 2);
    L.addScore(points, s.x, s.y - 8, '+' + points);

    // Монеты гачи — редкий дроп с крупных целей, чтобы кошелёк рос
    // в основном за счёт волн и пройденных секторов, а не каждой льдинки.
    var coinChance = s.kind === 'core' ? 1
      : s.kind === 'armored' ? 0.35
        : s.kind === 'repair' ? 0.3
          : s.kind === 'splitter' ? 0.22
            : s.kind === 'phantom' ? 0.14 : 0.08;
    if (Math.random() < coinChance) {
      L.addCoins(s.kind === 'core' ? 2 : 1, s.x, s.y - 22);
    }

    var energy = s.kind === 'core' ? 4
      : s.kind === 'armored' ? 2
        : s.kind === 'repair' ? 2
          : s.kind === 'splitter' ? 2 : 1;
    if (L.upStacks) energy += L.upStacks('bounty');
    if (g.event === 'overload') energy *= 2;
    gainEnergy(energy);

    var xp = s.kind === 'core' ? 18
      : s.kind === 'armored' ? 10
        : s.kind === 'repair' ? 10
          : s.kind === 'splitter' ? 7
            : s.kind === 'phantom' ? 8
              : s.kind === 'glitch' ? 7 : 5;
    if (L.addXp) L.addXp(xp);

    L.addHeat(s.kind === 'core' ? 4 : s.kind === 'armored' || s.kind === 'repair' ? 2 : 1.2);

    var col = L.shardColor(s.kind);
    L.addBurst(s.x, s.y, col.glow, 14, 190, 2.4);
    if (L.sfx) L.sfx.shatter(Math.min(8, combo));

    if (s.kind === 'core' && L.coreBlast) L.coreBlast(s);

    if (s.kind === 'splitter' && !opts.noSplit) {
      var childR = L.shardR * 0.62;
      for (var k = 0; k < 2; k++) {
        var child = L.spawnShardAt('ice', Math.max(0, s.dist - 20 - k * 14), s.off + (k === 0 ? -11 : 11));
        if (!child) continue;
        child.r = childR;
        child.speed *= 1.14;
        child.spin = rand(-2.4, 2.4);
      }
    }
  };

  L.collectData = function (s, silent) {
    if (!s || s.dead) return;
    var g = L.game;
    s.dead = true;
    g.stats.data++;
    g.waveKilled++;

    var points = 60 + g.wave * 6;
    L.addScore(points, s.x, s.y - 12, '+' + points + ' · КОММИТ');
    L.addHeat(5);
    gainEnergy(g.event === 'overload' ? 12 : 7);
    if (L.addCoins) L.addCoins(2, s.x, s.y - 24);
    if (L.addXp) L.addXp(8);
    g.integrity = Math.min(100, g.integrity + (L.upStacks && L.upStacks('dataRepair') ? 2 : 1));

    L.addBurst(s.x, s.y, '#5cffc0', 22, 220, 2.6);
    L.addRipple(s.x, s.y, '#5cffc0', s.r * 2.6);
    if (!silent && L.sfx) L.sfx.data();
  };

  L.leakShard = function (s) {
    if (!s || s.dead) return;
    var g = L.game;
    s.dead = true;

    g.stats.leaks++;
    g.waveLeaked++;
    g.combo = 0;
    g.comboT = 0;

    if (s.kind === 'data') {
      L.addBurst(s.x, L.damageY, '#5cffc0', 12, 140, 2);
      L.addText(s.x, L.damageY - 24, 'ПАКЕТ ПОТЕРЯН', '#5cffc0', 10);
      return;
    }

    var dmg = s.kind === 'boss' ? 32
      : s.kind === 'core' ? 20
        : s.kind === 'armored' ? 14
          : s.kind === 'repair' ? 12
            : s.kind === 'splitter' ? 10
              : s.kind === 'spike' ? 12
                : s.kind === 'phantom' ? 9 : 8;
    dmg = Math.round((dmg + Math.min(8, g.wave * 0.5)) *
      (L.upStacks && L.upStacks('bastion') ? 0.65 : 1));

    if (g.shields > 0) {
      g.shields--;
      L.addBurst(s.x, L.damageY, '#7de8ff', 20, 200, 2.6);
      L.addRipple(s.x, L.damageY, '#7de8ff', 80);
      L.flash(0.16, '#7de8ff');
      g.shake = Math.min(10, g.shake + 4);
      L.addText(s.x, L.damageY - 26, 'КРИО-ЩИТ', '#7de8ff', 11);
      if (L.sfx) L.sfx.crack();
      return;
    }

    L.addBurst(s.x, L.damageY, '#ff4d8d', 28, 260, 3);
    L.addBurst(s.x, L.damageY, '#ffcf5c', 10, 170, 2);
    L.addRipple(s.x, L.damageY, '#ff4d8d', 90);
    L.addText(s.x, L.damageY - 26, '−' + dmg, '#ff7d9c', 12);
    L.flash(0.3 + Math.min(0.22, dmg / 90), '#ff4d8d');
    g.shake = Math.min(26, g.shake + 12);

    if (s.kind === 'boss') {
      L.showBanner('FIREWALL ПРОБИТ', 'ЦИФРОВОЙ ЛЁД У СЕРВЕРА', true);
    }

    if (L.sfx) L.sfx.damage();
    L.damage(dmg);
  };

  // Совместимость со старым именем.
  L.hitServer = L.leakShard;

  L.damage = function (amount) {
    var g = L.game;
    if (g.state !== 'playing') return;

    g.integrity = clamp(g.integrity - amount, 0, 100);
    document.body.dataset.low = g.integrity <= 30 ? 'true' : 'false';

    var bar = L.el && L.el.integrityBar;
    if (bar) {
      bar.classList.remove('is-hit');
      void bar.offsetWidth;
      bar.classList.add('is-hit');
    }

    if (g.integrity <= 0) {
      if (g.reviveReady) {
        g.reviveReady = false;
        g.integrity = 30;
        g.combo = 0;
        g.comboT = 0;
        document.body.dataset.low = 'false';
        L.flash(0.9, '#5cffc0');
        L.addBurst(L.W / 2, L.H * 0.5, '#5cffc0', 40, 300, 3.2);
        L.showBanner('АВАРИЙНЫЙ РЕБУТ', 'РЕЛИЗ СПАСЁН · 30%', false, 2600);
        if (L.sfx) L.sfx.ultimate();
        if (L.updateHud) L.updateHud();
        return;
      }
      L.endGame();
      return;
    }

    if (L.updateHud) L.updateHud();
  };

  /* ── волны ─────────────────────────────────────────────────────────────── */

  function waveKind(wave) {
    if (wave <= 1) return 'ice';
    var roll = Math.random();
    if (roll < 0.42) return 'ice';
    if (roll < 0.64) return 'splitter';
    if (roll < 0.78) return 'armored';
    if (wave >= 4 && roll < 0.86) return 'glitch';
    if (wave >= 5 && roll < 0.90) return 'core';
    if (wave >= 6 && roll < 0.95) return 'phantom';
    if (wave >= 8) return 'repair';
    return 'ice';
  }

  L.makePlan = function (wave) {
    var g = L.game;
    var tier = L.enemyTier ? L.enemyTier(wave) : wave;
    var boss = wave % 4 === 0;
    var ev = null;
    if (!boss && wave >= 3) ev = wave === 3 ? 'wind' : L.pickEvent();

    var list = [];
    var count = boss
      ? Math.min(24, 7 + Math.round(tier * 0.7))
      : Math.min(36, 6 + Math.round(tier * 1.5));
    for (var i = 0; i < count; i++) {
      list.push({ kind: waveKind(tier), lane: i % 5 });
    }

    var dataCount = Math.max(1, Math.round(tier / 4));
    for (var d = 0; d < dataCount; d++) {
      var at = Math.min(list.length, 2 + Math.floor(Math.random() * Math.max(1, list.length - 2)));
      list.splice(at, 0, { kind: 'data', lane: at % 5 });
    }

    if (boss) list.unshift({ kind: 'boss', lane: -1 });

    var gapBase = Math.max(0.30, 0.86 - tier * 0.015);
    for (var k = 0; k < list.length; k++) {
      list[k].gap = list[k].kind === 'boss' ? 2.0 : gapBase * rand(0.8, 1.25);
    }

    return { list: list, event: ev, boss: boss, tier: tier };
  };

  L.startWave = function () {
    var g = L.game;
    if (g.state !== 'playing' || g.phase !== 'build') return false;

    if (!g.plan) g.plan = L.makePlan(g.wave);
    var plan = g.plan;

    g.phase = 'combat';
    g.queue = plan.list.slice();
    g.spawnT = 0.7;
    g.waveTotal = plan.list.length;
    g.waveKilled = 0;
    g.waveLeaked = 0;
    g.buildT = 0;

    g.event = plan.event;
    if (g.event) g.lastEvent = g.event;
    g.wind = 0;
    g.riftX = 0;
    g.riftW = 0;
    g.spikeWarn = null;
    g.spikeT = 0;
    g.boulderT = 0;
    if (plan.event) {
      applyEvent(plan.event);
      var info = L.eventInfo[plan.event];
      L.showBanner('ВОЛНА ' + g.wave + ' · ' + info.title, info.sub, false, 2600);
    } else {
      L.showBanner('ВОЛНА ' + g.wave, 'СТАРТ', false, 1800);
    }

    if (L.hideTowerPanel) L.hideTowerPanel();
    g.selected = -1;
    if (L.sfx) L.sfx.wave();
    if (L.updateHud) L.updateHud(true);
    return true;
  };

  function spawnNext() {
    var g = L.game;
    if (!g.queue.length) return false;
    var entry = g.queue.shift();
    g.spawnT = entry.gap;

    if (entry.kind === 'boss') {
      L.spawnBoss();
    } else {
      L.spawnShard(entry.kind, entry.lane);
    }
    return true;
  }

  function completeWave() {
    var g = L.game;
    if (g.phase !== 'combat' || g.state !== 'playing') return;

    var cleared = g.wave;
    var reward = 6 + cleared * 2 + Math.round((g.level - 1) * 1.5);
    var interest = 0;
    var interestStacks = L.upStacks ? L.upStacks('interest') : 0;
    if (interestStacks > 0) {
      interest = Math.floor((g.energy || 0) * 0.1 * interestStacks);
    }
    reward += interest;
    gainEnergy(reward);
    L.addScore(40 + cleared * 10);

    // Монеты за очищенную волну + доход банков.
    var bankBonus = 0;
    for (var bt = 0; bt < g.towers.length; bt++) {
      var tw = g.towers[bt];
      if (tw.type === 'bank') {
        var bdef = TOWER_TYPES.bank;
        var bm = metaOf(tw.type);
        bankBonus += Math.round(bdef.coins[clamp((tw.level || 1) - 1, 0, 2)] * (1 + bm.range));
      }
    }
    var coinReward = 1 + Math.floor(cleared / 2) + Math.floor((g.level - 1) / 2) + bankBonus;
    if (L.addCoins) L.addCoins(coinReward, L.W / 2, L.damageY - 60);

    g.phase = 'build';
    g.event = null;
    g.wind = 0;
    g.riftX = 0;
    g.riftW = 0;
    g.spikeWarn = null;
    g.spikeT = 0;
    g.boulderT = 0;
    g.queue.length = 0;

    if (L.shards.length) {
      for (var i = 0; i < L.shards.length; i++) L.shards[i].dead = true;
      L.shards.length = 0;
    }
    L.shots.length = 0;

    // Последняя волна сектора — не следующая волна, а победа уровня.
    if (cleared >= (g.levelWaves || Infinity)) {
      g.waveT = 0;
      g.buildT = 0;
      if (L.updateHud) L.updateHud(true);
      if (L.finishLevel) L.finishLevel();
      return;
    }

    g.wave = cleared + 1;
    g.buildT = 16;
    g.plan = L.makePlan(g.wave);

    L.showBanner('ВОЛНА ' + cleared + ' ОЧИЩЕНА',
      '+' + reward + '⚡' + (interest ? ' (проценты +' + interest + ')' : '') + ' · ГОТОВЬ ОБОРОНУ',
      false, 2600);

    if (L.sfx) L.sfx.wave();
    if (L.updateHud) L.updateHud(true);
  }

  /* ── события волн ──────────────────────────────────────────────────────── */

  function applyEvent(ev) {
    var g = L.game;

    if (ev === 'wind') {
      g.wind = (Math.random() < 0.5 ? -1 : 1) * Math.min(90, 28 + g.wave * 3);
    } else if (ev === 'rift') {
      g.riftX = rand(0.24, 0.76) * L.W;
      g.riftW = clamp(L.W * 0.2, 90, 210);
    } else if (ev === 'spikes') {
      g.spikeT = 1.4;
    } else if (ev === 'avalanche') {
      g.boulderT = 2.6;
    }
  }

  L.forceEvent = function (ev) {
    var g = L.game;
    g.event = ev || null;
    g.wind = 0;
    g.riftX = 0;
    g.riftW = 0;
    g.spikeWarn = null;
    g.spikeT = 0;
    g.boulderT = 0;
    if (ev) {
      g.lastEvent = ev;
      applyEvent(ev);
    }
    if (L.updateHud) L.updateHud(true);
  };

  function updateEvents(dt) {
    var g = L.game;

    if (g.event === 'spikes') {
      if (g.spikeWarn) {
        g.spikeWarn.t -= dt;
        if (g.spikeWarn.t <= 0) {
          L.spawnSpike(g.spikeWarn);
          g.spikeWarn = null;
        }
      } else {
        g.spikeT -= dt;
        if (g.spikeT <= 0) {
          g.spikeT = Math.max(1.9, 3.6 - g.wave * 0.05);
          // Шип падает в случайную колонку поля — линия предупреждения
          // тянется от верхней кромки до firewall.
          g.spikeWarn = {
            x: rand(0.14, 0.86) * L.W,
            t: 0.9,
            total: 0.9
          };
          if (L.sfx) L.sfx.crack();
        }
      }
    }

    if (g.event === 'avalanche') {
      g.boulderT -= dt;
      if (g.boulderT <= 0) {
        g.boulderT = Math.max(3.2, 6.2 - g.wave * 0.08);
        if (L.shards.length < 34) L.spawnBoulder();
      }
    }
  }

  /* ── карточные способности ─────────────────────────────────────────────── */

  L.dronePos = function () {
    var t = L.time || 0;
    return {
      x: L.W * 0.5 + Math.cos(t * 0.6) * Math.min(L.W * 0.22, 120),
      y: L.H * 0.16 + Math.sin(t * 0.9) * 12
    };
  };

  function updateSupport(dt) {
    var g = L.game;
    if (g.phase !== 'combat') return;

    var drone = L.upStacks ? L.upStacks('drone') : 0;
    if (drone > 0) {
      g.droneT = (g.droneT || 0) - dt;
      if (g.droneT <= 0) {
        var target = pickLowest(true);
        if (target) {
          var p = L.dronePos();
          L.addBolt(p.x, p.y, target.x, target.y, '#7de8ff');
          L.addBurst(target.x, target.y, '#7de8ff', 9, 140, 1.8);
          L.hitShard(target, 2, { tower: true, originX: p.x, originY: p.y, noSplash: true, noChain: true });
          g.droneT = Math.max(2.8, 6 - (drone - 1) * 1.5);
        } else {
          g.droneT = 0.4;
        }
      }
    }

    var oc = L.upStacks ? L.upStacks('overclock') : 0;
    if (oc > 0) {
      if (g.overclockT > 0) {
        g.overclockT -= dt;
      } else {
        g.overclockCd = (g.overclockCd || 0) - dt;
        if (g.overclockCd <= 0) {
          g.overclockT = 3.2;
          g.overclockCd = Math.max(12, 19 - oc * 2.5);
          L.addText(L.W / 2, L.H * 0.3, 'ПЕРЕГРУЗКА', '#ffcf5c', 14);
          L.flash(0.16, '#ffcf5c');
        }
      }
    }

    var sniper = L.upStacks ? L.upStacks('sniper') : 0;
    if (sniper > 0) {
      g.sniperT = (g.sniperT || 0) - dt;
      if (g.sniperT <= 0) {
        var strong = pickStrongest();
        if (strong) {
          var sx = clamp(strong.x + rand(-40, 40), 10, L.W - 10);
          L.addBolt(sx, 0, strong.x, strong.y, '#a48bff');
          L.hitShard(strong, 5, { tower: true, originX: sx, originY: 0, noSplash: true, noChain: true });
          g.sniperT = 5.2;
        } else {
          g.sniperT = 0.5;
        }
      }
    }

    var storm = L.upStacks ? L.upStacks('storm') : 0;
    if (storm > 0) {
      g.stormT = (g.stormT || 0) - dt;
      if (g.stormT <= 0) {
        var hits = 0;
        var lows = L.shards.slice().filter(function (s) { return s && !s.dead; });
        lows.sort(function (a, b) { return b.y - a.y; });
        for (var i = 0; i < lows.length && hits < 3; i++) {
          var s = lows[i];
          L.addBolt(s.x + rand(-30, 30), 0, s.x, s.y, '#5cffc0');
          L.hitShard(s, 2, { tower: true, originX: s.x, originY: 0, noSplash: true, noChain: true });
          hits++;
        }
        g.stormT = 8;
      }
    }

    var cryo = L.upStacks ? L.upStacks('cryofield') : 0;
    if (cryo > 0) {
      g.auraT = (g.auraT || 0) - dt;
      if (g.auraT <= 0) {
        g.auraT = 0.5;
        var pads = L.towerPads();
        for (var t = 0; t < g.towers.length; t++) {
          var tower = g.towers[t];
          if (tower.type !== 'cryo') continue;
          var pad = pads[tower.slot];
          var range = L.towerRange(tower);
          for (var j = 0; j < L.shards.length; j++) {
            var sh = L.shards[j];
            if (!sh || sh.dead) continue;
            var dx = sh.x - pad.x;
            var dy = sh.y - pad.y;
            if (dx * dx + dy * dy <= range * range) {
              L.applySlow(sh, 0.12 + cryo * 0.06, 0.9);
            }
          }
        }
      }
    }
  }

  function pickLowest(skipData) {
    var best = null;
    for (var i = 0; i < L.shards.length; i++) {
      var s = L.shards[i];
      if (!s || s.dead) continue;
      if (skipData && s.kind === 'data') continue;
      if (!best || s.y > best.y) best = s;
    }
    return best;
  }

  function pickStrongest() {
    var best = null;
    var score = -Infinity;
    for (var i = 0; i < L.shards.length; i++) {
      var s = L.shards[i];
      if (!s || s.dead) continue;
      var v = (s.kind === 'boss' ? 10000 : 0) + s.hp;
      if (v > score) { score = v; best = s; }
    }
    return best;
  }

  /* ── тепловой импульс ──────────────────────────────────────────────────── */

  L.useHeat = function () {
    var g = L.game;
    if (g.state !== 'playing' || g.phase !== 'combat' || g.heat < 100) return;

    g.heat = 0;
    g.heatReady = false;

    L.flash(0.8, '#ffffff');
    g.shake = Math.min(30, g.shake + 14);
    L.showBanner('ТЕПЛОВОЙ ИМПУЛЬС', 'ЦИФРОВОЙ ЛЁД ИСПАРЁН');
    if (L.sfx) L.sfx.ultimate();

    var melt = L.upStacks ? L.upStacks('melt') : 0;
    var dmg = 6 + melt * 2;

    var list = L.shards.slice();
    for (var i = 0; i < list.length; i++) {
      var s = list[i];
      if (!s || s.dead) continue;
      if (s.kind === 'data') {
        L.collectData(s, true);
        continue;
      }
      L.hitShard(s, dmg, {
        tower: true,
        ignoreShield: true,
        noSplash: true,
        noChain: true,
        originX: s.x,
        originY: 0
      });
    }

    L.addText(L.W / 2, L.H * 0.5, 'HOT DEPLOY', '#ffcf5c', 18);
    if (L.updateHud) L.updateHud(true);
  };

  /* ── главный апдейт ────────────────────────────────────────────────────── */

  function updateBolts(dt) {
    for (var i = L.bolts.length - 1; i >= 0; i--) {
      L.bolts[i].life -= dt;
      if (L.bolts[i].life <= 0) L.bolts.splice(i, 1);
    }
  }

  function updateCombo(dt) {
    var g = L.game;
    if (g.combo > 0) {
      g.comboT -= dt;
      if (g.comboT <= 0) {
        g.combo = 0;
        g.comboT = 0;
      }
    }
  }

  L.update = function (dt) {
    var g = L.game;

    L.time += dt;
    L.updateBg(dt, L.time);
    L.updateParticles(dt);
    L.updateTexts(dt);
    L.updateRipples(dt);
    updateBolts(dt);

    if (g.shake > 0.05) g.shake *= Math.exp(-6 * dt);
    else g.shake = 0;

    if (g.deny && g.deny.t > 0) {
      g.deny.t = Math.max(0, g.deny.t - dt * 1.7);
      if (g.deny.t <= 0) g.deny = null;
    }

    if (g.flashA > 0) {
      g.flashA = Math.max(0, g.flashA - dt * 2.5);
      if (L.el.fxFlash) L.el.fxFlash.style.opacity = g.flashA.toFixed(3);
    } else if (L.el.fxFlash && L.el.fxFlash.style.opacity !== '0') {
      L.el.fxFlash.style.opacity = '0';
    }

    if (g.state === 'playing') {
      g.elapsed += dt;
      updateCombo(dt);

      if (g.phase === 'build') {
        g.buildT -= dt;
        updateTowers(dt);
        if (g.buildT <= 0) L.startWave();
      } else {
        g.spawnT -= dt;
        var guard = 0;
        while (g.queue.length && g.spawnT <= 0 && guard < 6) {
          spawnNext();
          guard++;
        }

        updateEvents(dt);
        updateTowers(dt);

        var list = L.shards.slice();
        for (var i = 0; i < list.length; i++) {
          if (!list[i].dead) list[i].update(dt);
          if (g.state !== 'playing') break;
        }

        updateShots(dt);
        updateSupport(dt);

        L.shards = L.shards.filter(function (s) { return !s.dead; });

        if (g.state === 'playing' && g.phase === 'combat' &&
            !g.queue.length && !L.shards.length && !L.shots.length) {
          completeWave();
        }
      }
    }

    if (L.updateHud) L.updateHud();
  };

  // Совместимость с отладочными вызовами.
  L.nextWave = L.startWave;
  L.spawnInterval = function () { return 0.8; };
  L.towerDeflect = L.buildTower;
})();

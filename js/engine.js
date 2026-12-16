/* ==========================================================================
   ЛЕДОКОЛ // engine
   Состояние мира, фон, осколки, спавн и эффекты.
   ========================================================================== */

(function () {
  'use strict';

  var L = window.LEDOKOL = window.LEDOKOL || {};
  var TAU = Math.PI * 2;

  /* ── utils ─────────────────────────────────────────────────────────────── */

  function clamp(v, min, max) { return v < min ? min : v > max ? max : v; }
  function rand(min, max) { return min + Math.random() * (max - min); }
  function pick(arr) { return arr[Math.floor(Math.random() * arr.length)]; }

  L.TAU = TAU;
  L.clamp = clamp;
  L.rand = rand;
  L.pick = pick;

  L.fmt = function (n) {
    return Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
  };

  L.REDUCED = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);

  L.cfg = {
    comboWindow: 3.2,
    waveTime: 20,
    maxParticles: 560,
    startIntegrity: 100
  };

  var EVENTS = {
    wind: { title: 'ВЕТЕР', sub: 'ПОПУТНЫЙ ПОТОК УСКОРЯЕТ ЛЁД' },
    avalanche: { title: 'ЛАВИНА', sub: 'ТЯЖЁЛЫЕ ГЛЫБЫ И ПАРНЫЕ ОСКОЛКИ' },
    glitch: { title: 'ГЛИТЧ', sub: 'ЛЁД ПРОСКАКИВАЕТ ВПЕРЁД ПО ТРАССЕ' },
    spikes: { title: 'СОСУЛЬКИ', sub: 'БЫСТРЫЕ ШИПЫ В РЯДАХ ЛЬДА' },
    rift: { title: 'РАЗЛОМ', sub: 'БАШНИ В ЗОНЕ БЬЮТ СИЛЬНЕЕ' },
    overload: { title: 'ПЕРЕГРУЗКА', sub: 'БОЛЬШЕ ЭНЕРГИИ, НО ЛЁД БЫСТРЕЕ' }
  };

  L.eventInfo = EVENTS;
  L.modifierInfo = EVENTS;

  L.modifier = function () {
    return L.game.event;
  };

  L.pickEvent = function () {
    var keys = [];
    for (var key in EVENTS) {
      if (Object.prototype.hasOwnProperty.call(EVENTS, key) && key !== L.game.lastEvent) {
        keys.push(key);
      }
    }
    return keys.length ? keys[Math.floor(Math.random() * keys.length)] : null;
  };

  /* ── DOM ───────────────────────────────────────────────────────────────── */

  function $(id) { return document.getElementById(id); }

  var el = L.el = {
    app: $('app'),
    canvas: $('game'),
    score: $('score'),
    combo: $('combo'),
    best: $('best'),
    levelLabel: $('levelLabel'),
    energyValue: $('energyValue'),
    coinsValue: $('coinsValue'),
    sparksValue: $('sparksValue'),
    gachaBtn: $('btnGacha'),
    arsenalBtn: $('btnArsenal'),
    xpBar: $('xpBar'),
    xpFill: $('xpFill'),
    shieldBadge: $('shieldBadge'),
    shieldCount: $('shieldCount'),
    integrityFill: $('integrityFill'),
    integrityBar: $('integrityBar'),
    integrityText: $('integrityText'),
    waveLabel: $('waveLabel'),
    actionBtn: $('actionBtn'),
    actionFill: $('actionFill'),
    actionLabel: $('actionLabel'),
    actionPct: $('actionPct'),
    wavePreview: $('wavePreview'),
    bossBar: $('bossBar'),
    bossName: $('bossName'),
    bossState: $('bossState'),
    bossHp: $('bossHp'),
    bossFill: $('bossFill'),
    towerPanel: $('towerPanel'),
    banner: $('banner'),
    bannerTitle: $('bannerTitle'),
    bannerSub: $('bannerSub'),
    toast: $('toast'),
    screenMenu: $('screenMenu'),
    screenLevels: $('screenLevels'),
    screenArsenal: $('screenArsenal'),
    screenPause: $('screenPause'),
    screenOver: $('screenOver'),
    screenVictory: $('screenVictory'),
    screenGacha: $('screenGacha'),
    levelGrid: $('levelGrid'),
    levelsSparks: $('levelsSparks'),
    levelsStars: $('levelsStars'),
    levelsStarsMax: $('levelsStarsMax'),
    levelsCoins: $('levelsCoins'),
    arsenalGrid: $('arsenalGrid'),
    arsenalDetail: $('arsenalDetail'),
    arsenalSparks: $('arsenalSparks'),
    menuSparks: $('menuSparks'),
    menuStars: $('menuStars'),
    btnStartLabel: $('btnStartLabel'),
    btnCampaign: $('btnCampaign'),
    btnArsenalMenu: $('btnArsenalMenu'),
    btnGachaMenu: $('btnGachaMenu'),
    btnLevelsBack: $('btnLevelsBack'),
    btnLevelsArsenal: $('btnLevelsArsenal'),
    btnLevelsGacha: $('btnLevelsGacha'),
    btnArsenalBack: $('btnArsenalBack'),
    btnArsenalGacha: $('btnArsenalGacha'),
    btnPauseArsenal: $('btnPauseArsenal'),
    btnPauseLevels: $('btnPauseLevels'),
    btnOverLevels: $('btnOverLevels'),
    btnVictoryNext: $('btnVictoryNext'),
    btnVictoryReplay: $('btnVictoryReplay'),
    btnVictoryLevels: $('btnVictoryLevels'),
    btnVictoryMenu: $('btnVictoryMenu'),
    victoryStars: $('victoryStars'),
    victoryCoins: $('victoryCoins'),
    victorySparks: $('victorySparks'),
    victoryIntegrity: $('victoryIntegrity'),
    victoryScore: $('victoryScore'),
    victoryNote: $('victoryNote'),
    victoryMeta: $('victoryMeta'),
    gachaReveal: $('gachaReveal'),
    gachaCollection: $('gachaCollection'),
    gachaCoins: $('gachaCoins'),
    gachaPity: $('gachaPity'),
    gachaOdds: $('gachaOdds'),
    btnGachaPull: $('btnGachaPull'),
    btnGachaClose: $('btnGachaClose'),
    pauseModules: $('pauseModules'),
    menuBest: $('menuBest'),
    overScore: $('overScore'),
    overBest: $('overBest'),
    overPatched: $('overPatched'),
    overWave: $('overWave'),
    overMeta: $('overMeta'),
    overNote: $('overNote'),
    btnStart: $('btnStart'),
    btnPause: $('btnPause'),
    btnSound: $('btnSound'),
    btnSoundMenu: $('btnSoundMenu'),
    btnResume: $('btnResume'),
    btnRestart: $('btnRestart'),
    btnToMenu: $('btnToMenu'),
    fxFlash: $('fxFlash'),
    fxFrost: $('fxFrost')
  };

  L.canvas = el.canvas;
  L.ctx = el.canvas.getContext('2d');

  L.sfx = window.SoundEngine ? new window.SoundEngine() : {
    init: function () {}, setMuted: function () {}, toggleMuted: function () { return false; },
    muted: false, patch: function () {}, crack: function () {}, shatter: function () {},
    data: function () {}, damage: function () {}, wave: function () {}, boss: function () {},
    ultimate: function () {}, gameOver: function () {}, click: function () {}, escape: function () {}
  };

  /* ── world state ───────────────────────────────────────────────────────── */

  L.W = 0;
  L.H = 0;
  L.dpr = 1;
  L.damageY = 0;
  L.baseH = 0;
  L.shardR = 20;
  L.time = 0;
  L.hudScale = 1;
  L.fieldTop = 80;
  L.towerRev = 0;

  L.bg = { stars: [], flakes: [], columns: [], blobs: [] };
  L.shards = [];
  L.shots = [];
  L.particles = [];
  L.texts = [];
  L.ripples = [];
  L.bolts = [];
  L.pointer = { x: 0, y: 0, active: false };

  L.game = {
    state: 'menu',
    phase: 'build',
    score: 0,
    best: 0,
    combo: 0,
    comboT: 0,
    integrity: 100,
    energy: 24,
    coins: 32,
    towers: [],
    selected: -1,
    place: null,
    deny: null,
    wave: 1,
    waveT: 0,
    buildT: 18,
    plan: null,
    queue: [],
    spawnT: 0,
    waveTotal: 0,
    waveKilled: 0,
    waveLeaked: 0,
    heat: 0,
    heatReady: false,
    elapsed: 0,
    shake: 0,
    flashA: 0,
    overTimer: null,
    tutorialDone: false,
    newRecord: false,
    level: 1,
    levelWaves: 5,
    xp: 0,
    xpNeed: 80,
    pendingLevels: 0,
    upgrades: {},
    shields: 0,
    reviveReady: false,
    droneT: 0,
    overclockT: 0,
    overclockCd: 0,
    sniperT: 0,
    stormT: 0,
    stasisT: 0,
    stasisCd: 0,
    waveKilled: 0,
    waveLeaked: 0,
    event: null,
    lastEvent: null,
    wind: 0,
    riftX: 0,
    riftW: 0,
    spikeT: 0,
    spikeWarn: null,
    boulderT: 0,
    bossCount: 0,
    coreSeen: false,
    stats: { kills: 0, leaks: 0, data: 0, built: 0, upgrades: 0, bestCombo: 0, patched: 0, shattered: 0, clicks: 0 }
  };

  function readBest() {
    try {
      var v = parseInt(window.localStorage.getItem('ledokol.best'), 10);
      return isNaN(v) ? 0 : v;
    } catch (err) { return 0; }
  }

  function saveBest(value) {
    try { window.localStorage.setItem('ledokol.best', String(value)); } catch (err) { /* noop */ }
  }

  L.readBest = readBest;
  L.saveBest = saveBest;
  L.game.best = readBest();

  // Абсолютная сложность волны: внутри сектора волны идут подряд, а каждый
  // следующий сектор стартует «глубже» по шкале прочности льда.
  L.enemyTier = function (wave) {
    var g = L.game;
    var w = wave != null ? wave : (g.wave || 1);
    return L.levelTierHp ? L.levelTierHp(w, g.level || 1) : w;
  };

  /* ── background ────────────────────────────────────────────────────────── */

  function buildBg() {
    var W = L.W, H = L.H;
    var area = Math.max(1, W * H);
    var bg = L.bg;

    bg.stars.length = 0;
    var stars = clamp(Math.round(area / 21000), 24, 130);
    for (var i = 0; i < stars; i++) {
      bg.stars.push({
        x: rand(0, W),
        y: rand(0, H * 0.8),
        r: rand(0.5, 1.5),
        tw: rand(0.6, 2.4),
        ph: rand(0, TAU)
      });
    }

    bg.flakes.length = 0;
    var flakes = clamp(Math.round(area / 14500), 30, 130);
    for (var j = 0; j < flakes; j++) {
      var z = rand(0.35, 1);
      bg.flakes.push({
        x: rand(0, W),
        y: rand(0, H),
        r: 0.7 + z * 1.9,
        z: z,
        vy: (12 + z * 40) * (L.REDUCED ? 0.55 : 1),
        drift: rand(6, 22),
        ph: rand(0, TAU)
      });
    }

    bg.columns.length = 0;
    var cols = clamp(Math.round(W / 135), 5, 15);
    for (var k = 0; k < cols; k++) {
      bg.columns.push({
        x: rand(0, W),
        y: rand(-H, H),
        speed: rand(16, 46),
        rows: Math.floor(rand(7, 15)),
        chars: randomChars(Math.floor(rand(8, 15))),
        alpha: rand(0.035, 0.085),
        size: rand(9, 12)
      });
    }

    var blobs = [
      { x: W * 0.24, y: H * 0.2, rx: W * 0.4, ry: H * 0.26, c: '55,182,255', a: 0.2, ph: 0.2, sp: 0.12 },
      { x: W * 0.78, y: H * 0.28, rx: W * 0.34, ry: H * 0.24, c: '164,139,255', a: 0.17, ph: 2.1, sp: 0.09 },
      { x: W * 0.5, y: H * 0.08, rx: W * 0.42, ry: H * 0.18, c: '92,255,192', a: 0.11, ph: 4.2, sp: 0.07 },
      { x: W * 0.62, y: H * 0.6, rx: W * 0.38, ry: H * 0.22, c: '55,140,255', a: 0.09, ph: 1.3, sp: 0.05 }
    ];
    bg.blobs = L.REDUCED ? blobs.slice(0, 2) : blobs;
  }

  function randomChars(n) {
    var alphabet = '01ABCDEF#$%&*<>/\\{}[]=+';
    var out = '';
    for (var i = 0; i < n; i++) out += alphabet[Math.floor(Math.random() * alphabet.length)];
    return out;
  }

  function updateBg(dt, t) {
    var W = L.W, H = L.H;
    var flakes = L.bg.flakes;
    for (var i = 0; i < flakes.length; i++) {
      var f = flakes[i];
      f.y += f.vy * dt;
      f.x += Math.sin(t * 0.5 + f.ph) * f.drift * dt;
      if (f.y > H + 8) {
        f.y = -8;
        f.x = rand(0, W);
      }
      if (f.x < -10) f.x = W + 8;
      if (f.x > W + 10) f.x = -8;
    }

    var cols = L.bg.columns;
    for (var j = 0; j < cols.length; j++) {
      var c = cols[j];
      c.y += c.speed * dt;
      if (c.y > H + c.rows * 14) {
        c.y = -c.rows * 14 - rand(0, H * 0.4);
        c.x = rand(0, W);
        c.chars = randomChars(c.rows);
        c.speed = rand(16, 46);
        c.alpha = rand(0.035, 0.085);
      }
    }
  }

  L.buildBg = buildBg;

  function updateParticles(dt) {
    var arr = L.particles;
    for (var i = arr.length - 1; i >= 0; i--) {
      var p = arr[i];
      p.life -= dt;
      if (p.life <= 0) { arr.splice(i, 1); continue; }
      p.vy += p.grav * dt;
      p.vx *= (1 - 1.6 * dt);
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }
  }

  function updateTexts(dt) {
    var arr = L.texts;
    for (var i = arr.length - 1; i >= 0; i--) {
      var t = arr[i];
      t.life -= dt;
      if (t.life <= 0) { arr.splice(i, 1); continue; }
      t.y += t.vy * dt;
      t.vy *= (1 - 1.2 * dt);
    }
  }

  function updateRipples(dt) {
    var arr = L.ripples;
    for (var i = arr.length - 1; i >= 0; i--) {
      var r = arr[i];
      r.life -= dt;
      if (r.life <= 0) { arr.splice(i, 1); continue; }
      r.r += (r.max - r.r) * Math.min(1, dt * 9);
    }
  }

  /* ── effects ───────────────────────────────────────────────────────────── */

  L.addBurst = function (x, y, color, count, speed, size) {
    var max = L.cfg.maxParticles;
    for (var i = 0; i < count; i++) {
      if (L.particles.length >= max) L.particles.shift();
      var a = rand(0, TAU);
      var sp = rand(speed * 0.18, speed);
      var life = rand(0.32, 0.82);
      L.particles.push({
        x: x, y: y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp - rand(0, 46),
        life: life, max: life,
        size: rand(1, size || 2.2),
        color: color,
        square: Math.random() < 0.55,
        grav: rand(150, 420)
      });
    }
  };

  L.addText = function (x, y, text, color, size) {
    var s = (size || 12) * L.hudScale;
    L.texts.push({
      x: clamp(x, 44, L.W - 44),
      y: y,
      text: text,
      color: color || '#dff4ff',
      size: s,
      life: 0.95,
      max: 0.95,
      vy: -34
    });
  };

  L.addRipple = function (x, y, color, max) {
    L.ripples.push({
      x: x, y: y,
      r: 6,
      max: max || Math.max(26, L.shardR * 1.5),
      color: color || '#7de8ff',
      life: 0.48,
      maxLife: 0.48
    });
  };

  L.addBolt = function (x1, y1, x2, y2, color) {
    L.bolts.push({
      x1: x1, y1: y1, x2: x2, y2: y2,
      color: color || '#5cffc0',
      life: 0.24,
      max: 0.24
    });
    if (L.bolts.length > 40) L.bolts.shift();
  };

  L.flash = function (alpha, color) {
    L.game.flashA = Math.max(L.game.flashA, alpha);
    if (el.fxFlash && color) el.fxFlash.style.background = color;
  };

  L.addScore = function (points, x, y, label) {
    L.game.score += points;
    if (x != null && y != null && label) {
      L.addText(x, y, label, '#dff4ff', 13);
    }
  };

  /* ── shards ────────────────────────────────────────────────────────────── */

  function Shard(opts) {
    this.kind = opts.kind || 'ice';
    this.x = opts.x;
    this.y = opts.y;
    this.vx = opts.vx || 0;
    this.vy = opts.vy || 0;
    this.r = opts.r;
    this.hp = opts.hp || 1;
    this.maxHp = this.hp;
    this.deflected = false;
    this.dead = false;
    this.rot = rand(0, TAU);
    this.spin = rand(-0.9, 0.9);
    this.hitT = 0;
    this.age = 0;
    this.clickCd = 0;
    this.trail = [];
    this.trailT = 0;
    this.ph = rand(0, TAU);
    this.summonT = 4;
    this.blinkT = rand(0.7, 1.5);
    this.splitChild = !!opts.splitChild;
    this.bounces = 0;
    this.bossType = opts.bossType || null;
    this.name = opts.name || null;
    this.weakA = opts.weakA != null ? opts.weakA : rand(0, TAU);
    this.weakSpd = opts.weakSpd || 0;
    this.shieldOpen = false;
    this.shieldT = 3.2;
    this.fireT = 3.6;
    this.baseX = opts.x;
    this.lane = opts.lane != null ? opts.lane : -1;
    this.slowT = 0;
    this.slowPct = 0;
    this.baseSpeed = Math.abs(opts.vy || 0);
    this.dist = opts.dist != null ? opts.dist : 0;
    this.off = opts.off || 0;
    this.speed = opts.speed || this.baseSpeed || L.H * 0.11;
    this.poisonT = 0;
    this.poisonDps = 0;
    this.burnT = 0;
    this.burnDps = 0;
    this.armorPierce = 0;
    // Падающий шип «Сосулек»: летит вертикально по красной пунктирной
    // линии до firewall и не движется по трассе.
    this.airborne = !!opts.airborne;
    this.airX = opts.airX != null ? opts.airX : opts.x;
    this.landY = opts.landY != null ? opts.landY : opts.y;
    this.fallV = opts.fallV || 0;
    // «Мираж»: периодически уходит в фазу и почти не получает урона.
    this.phased = false;
    this.phaseT = rand(1.3, 2.6);
    // «Регенератор»: импульсами лечит повреждённый лёд рядом.
    this.healT = rand(0.8, 1.7);
    this.points = makePoints(this.kind);
  }

  function makePoints(kind) {
    var n = kind === 'boss' ? 12
      : kind === 'data' ? 6
        : kind === 'glitch' ? 8
          : kind === 'core' ? 9
            : kind === 'spike' ? 5
              : kind === 'phantom' ? 8
                : kind === 'repair' ? 6
                  : kind === 'splitter' ? 7 : 7;
    var pts = [];
    for (var i = 0; i < n; i++) {
      var rad;
      if (kind === 'boss') {
        rad = i % 2 === 0 ? rand(1.0, 1.12) : rand(0.68, 0.78);
      } else if (kind === 'glitch' || kind === 'phantom') {
        rad = rand(0.58, 1.08);
      } else if (kind === 'core') {
        rad = i % 3 === 0 ? rand(0.9, 1.05) : rand(0.72, 0.9);
      } else if (kind === 'spike') {
        rad = i === 0 ? rand(1.2, 1.35) : rand(0.42, 0.62);
      } else if (kind === 'repair') {
        rad = i % 2 === 0 ? rand(0.94, 1.04) : rand(0.76, 0.86);
      } else {
        rad = rand(0.72, 1.04);
      }
      pts.push({ a: (i / n) * TAU, rad: rad });
    }
    return pts;
  }

  // Самонаводка больше не нужна: в чистом TD весь урон наносят башни,
  // а осколки только падают к firewall.
  Shard.prototype.home = function () {};

  Shard.prototype.fireFan = function () {
    var g = L.game;
    if (!g || L.shards.length > 34) return;

    for (var i = 0; i < 3; i++) {
      var kind = i === 1 ? 'splitter' : 'ice';
      var r = L.shardR * (i === 1 ? 0.85 : 0.7);
      var s = new Shard({
        kind: kind,
        x: this.x,
        y: this.y,
        r: r,
        dist: this.dist - 12 - i * 10,
        off: (i - 1) * 14,
        speed: this.speed * 0.92
      });
      var pos = L.pathAt(s.dist, s.off);
      s.x = pos.x;
      s.y = pos.y;
      s.spin = rand(-1.4, 1.4);
      L.shards.push(s);
    }

    L.addBurst(this.x, this.y + this.r * 0.6, '#ff4d8d', 16, 180, 2.2);
    if (L.sfx) L.sfx.crack();
  };

  Shard.prototype.update = function (dt) {
    this.age += dt;
    this.hitT = Math.max(0, this.hitT - dt * 3.2);
    this.clickCd = Math.max(0, this.clickCd - dt);
    if (this.dead) return;

    if (this.slowT > 0) {
      this.slowT -= dt;
      if (this.slowT <= 0) {
        this.slowT = 0;
        this.slowPct = 0;
      }
    }
    var slowMul = this.slowT > 0 ? Math.max(0.12, 1 - this.slowPct) : 1;

    // Яд / горение: непрерывный тик урона.
    var dot = 0;
    if (this.poisonT > 0) {
      this.poisonT -= dt;
      dot += this.poisonDps;
    }
    if (this.burnT > 0) {
      this.burnT -= dt;
      dot += this.burnDps;
    }
    if (dot > 0 && this.kind !== 'data') {
      this.hp -= dot * dt;
      this.hitT = Math.max(this.hitT, 0.35);
      if (this.hp <= 0) {
        if (L.shatter) L.shatter(this, { dot: true });
        return;
      }
    }

    // Шип «Сосулек» падает сверху по красной пунктирной линии.
    // Пролетает мимо трассы: сбить его можно только огнём турелей.
    if (this.airborne) {
      this.fallV += 640 * dt;
      this.y += this.fallV * dt;
      this.x = this.airX;
      if (this.y >= this.landY) {
        this.airborne = false;
        this.y = this.landY;
        if (L.leakShard) L.leakShard(this);
        return;
      }
      return;
    }

    if (this.kind === 'glitch') {
      this.blinkT -= dt;
      if (this.blinkT <= 0) {
        this.blinkT = rand(1.8, 3.0);
        var from = L.pathAt(this.dist, this.off);
        this.dist += rand(36, 90);
        var to = L.pathAt(this.dist, this.off);
        L.addBurst(from.x, from.y, '#ff4d8d', 7, 110, 1.8);
        L.addBurst(to.x, to.y, '#ff9db4', 7, 110, 1.8);
      }
    }

    // «Мираж»: на пару секунд уходит в фазу — башни бьют лишь на четверть.
    if (this.kind === 'phantom') {
      this.phaseT -= dt;
      if (this.phaseT <= 0) {
        this.phased = !this.phased;
        this.phaseT = this.phased ? 1.2 : rand(2.2, 3.4);
        if (this.phased) {
          L.addRipple(this.x, this.y, '#c9b6ff', this.r * 2.6);
        }
      }
    }

    // «Регенератор»: раз в 2.6 секунды чинит соседний повреждённый лёд.
    if (this.kind === 'repair') {
      this.healT -= dt;
      if (this.healT <= 0) {
        this.healT = 2.6;
        repairPulse(this);
      }
    }

    if (this.kind === 'boss') {
      if (this.bossType === 'drifter') {
        this.off = Math.sin(this.age * 0.8 + this.ph) * Math.min(L.W * 0.1, 58);

        this.fireT -= dt;
        if (this.fireT <= 0) {
          this.fireT = 5.2;
          this.fireFan();
        }
      } else if (this.bossType === 'warden') {
        this.shieldT -= dt;
        if (this.shieldT <= 0) {
          this.shieldOpen = !this.shieldOpen;
          this.shieldT = this.shieldOpen ? 3.2 : 4.2;
          L.addRipple(this.x, this.y, this.shieldOpen ? '#5cffc0' : '#7de8ff', this.r * 2.2);
          L.addText(this.x, this.y - this.r - 26,
            this.shieldOpen ? 'ЩИТ СНЯТ' : 'ЩИТ АКТИВЕН',
            this.shieldOpen ? '#5cffc0' : '#7de8ff', 10);
        }
      } else {
        this.weakA += this.weakSpd * dt;

        if (this.hp <= this.maxHp * 0.5) {
          this.summonT -= dt;
          if (this.summonT <= 0 && L.shards.length < 34) {
            this.summonT = 6.5;
            var minion = L.spawnShard('glitch');
            if (minion) {
              minion.dist = this.dist + rand(-10, 30);
              minion.off = rand(-22, 22);
              var mp = L.pathAt(minion.dist, minion.off);
              minion.x = mp.x;
              minion.y = mp.y;
              L.addBurst(this.x, this.y, '#ff4d8d', 14, 160, 2);
            }
          }
        }
      }
    }

    var speed = this.speed;
    if (this.kind !== 'boss') {
      if (L.game.event === 'wind') speed *= 1.16;
      if (L.game.event === 'overload') speed *= 1.12;
    }
    speed *= slowMul;

    this.dist += speed * dt;
    this.rot += this.spin * dt;

    var pos = L.pathAt(this.dist, this.off);
    this.x = pos.x;
    this.y = pos.y;

    // Дошёл до firewall. Пакет данных коммитится автоматически,
    // остальной лёд пробивает релиз.
    if (this.dist >= L.path.len - 2) {
      if (this.kind === 'data') L.collectData(this);
      else L.leakShard(this);
    }
  };

  // Импульс ремонта: +1 HP до двум повреждённым осколкам в радиусе.
  function repairPulse(src) {
    var list = L.shards;
    var radius = Math.max(70, L.shardR * 4.2);
    var r2 = radius * radius;
    var healed = 0;
    var targets = [];
    for (var i = 0; i < list.length; i++) {
      var o = list[i];
      if (!o || o === src || o.dead) continue;
      if (o.kind === 'boss' || o.kind === 'data' || o.kind === 'spike') continue;
      if (o.hp >= o.maxHp) continue;
      var dx = o.x - src.x, dy = o.y - src.y;
      if (dx * dx + dy * dy > r2) continue;
      targets.push(o);
    }
    for (var t = 0; t < targets.length && healed < 2; t++) {
      var sh = targets[t];
      sh.hp = Math.min(sh.maxHp, sh.hp + 1);
      sh.hitT = Math.max(sh.hitT || 0, 0.25);
      L.addRipple(sh.x, sh.y, '#8dff8d', sh.r * 2.2);
      L.addText(sh.x, sh.y - sh.r - 10, '+1', '#8dff8d', 9);
      healed++;
    }
    if (healed) {
      L.addRipple(src.x, src.y, '#8dff8d', radius);
      if (L.sfx) L.sfx.data();
    }
  }

  L.Shard = Shard;

  /* ── spawning ──────────────────────────────────────────────────────────── */

  function pickKind() {
    var wave = L.enemyTier ? L.enemyTier() : L.game.wave;
    var mod = L.game.event;
    var roll = Math.random();
    var cum = 0;

    var dataChance = wave < 3 ? 0.05 : 0.07;
    if (L.dataChanceMul) dataChance = Math.min(0.24, dataChance * L.dataChanceMul());
    cum += dataChance;
    if (roll < cum) return 'data';

    cum += (wave >= 4 ? 0.12 : 0) + (mod === 'glitch' ? 0.2 : 0);
    if (roll < cum) return 'glitch';

    cum += wave >= 2 ? 0.18 : 0;
    if (roll < cum) return 'armored';

    cum += wave >= 5 ? 0.08 : 0;
    if (roll < cum) return 'core';

    cum += wave >= 6 ? 0.11 : 0;
    if (roll < cum) return 'phantom';

    cum += wave >= 8 ? 0.08 : 0;
    if (roll < cum) return 'repair';

    cum += wave >= 2 ? 0.2 : 0;
    if (roll < cum) return 'splitter';
    return 'ice';
  }

  function laneX() {
    var p = L.pathAt(0, 0);
    return p.x;
  }

  L.laneX = laneX;

  function shardRadius(kind) {
    var base = L.shardR;
    if (kind === 'data') return base * 0.78;
    if (kind === 'splitter') return base * 1.06;
    if (kind === 'armored') return base * 1.04;
    if (kind === 'core') return base * 1.14;
    if (kind === 'glitch') return base * 0.9;
    if (kind === 'spike') return base * 0.62;
    if (kind === 'phantom') return base * 0.92;
    if (kind === 'repair') return base * 0.98;
    return base;
  }

  // Прочность льда растёт каждые несколько волн, иначе прокачанные башни
  // к середине забега просто перестают замечать осколки.
  function shardHp(kind, wave) {
    var w = Math.max(0, (wave || 1) - 1);
    if (kind === 'data') return 1;
    if (kind === 'core') return 3 + Math.floor(w / 4);
    if (kind === 'armored') return 2 + Math.floor(w / 4);
    if (kind === 'spike') return 1 + Math.floor(w / 6);
    if (kind === 'glitch') return 1 + Math.floor(w / 5);
    if (kind === 'phantom') return 1 + Math.floor((w + 1) / 6);
    if (kind === 'repair') return 2 + Math.floor(w / 4);
    return 1 + Math.floor(w / 4);
  }

  L.spawnShardAt = function (kind, dist, off, speedOverride) {
    var g = L.game;
    if (L.shards.length > 46) return null;

    kind = kind || 'ice';
    var tier = L.enemyTier ? L.enemyTier() : g.wave;
    var r = shardRadius(kind);
    // Скорость — доля трассы в секунду: на любом экране волна идёт
    // примерно одинаковое время.
    var pathLen = Math.max(1, L.path.len);
    var speed = speedOverride || pathLen * (0.032 + Math.min(0.022, tier * 0.0011)) * rand(0.92, 1.08);
    if (L.slowMul) speed *= L.slowMul();
    if (kind === 'data') speed *= 0.9;
    if (kind === 'core') speed *= 0.74;
    if (kind === 'armored') speed *= 0.84;
    if (kind === 'spike') speed *= 1.7;
    if (kind === 'phantom') speed *= 1.02;
    if (kind === 'repair') speed *= 0.8;

    var s = new Shard({
      kind: kind,
      x: 0,
      y: 0,
      r: r,
      dist: dist || 0,
      off: off || 0,
      speed: speed,
      hp: shardHp(kind, tier)
    });

    var pos = L.pathAt(s.dist, s.off);
    s.x = pos.x;
    s.y = pos.y;
    s.spin = kind === 'spike' ? 0 : rand(-0.9, 0.9);

    L.shards.push(s);
    if (kind === 'core' && !g.coreSeen) {
      g.coreSeen = true;
      L.showBanner('ЧЁРНЫЙ ЛЁД', 'ТОЛСТАЯ ЦЕЛЬ · НУЖНЫ БАШНИ');
    }
    if (kind === 'phantom' && !g.phantomSeen) {
      g.phantomSeen = true;
      L.showBanner('МИРАЖ', 'УХОДИТ В ФАЗУ · ТАМ ЛЬЁТСЯ ЛИШЬ 25% УРОНА');
    }
    if (kind === 'repair' && !g.repairSeen) {
      g.repairSeen = true;
      L.showBanner('РЕГЕНЕРАТОР', 'ЛЕЧИТ СОСЕДНИЙ ЛЁД · СБИВАЙ ПЕРВЫМ');
    }
    return s;
  };

  L.spawnShard = function (forcedKind, lane, xOverride) {
    var g = L.game;
    if (L.shards.length > 46) return null;

    var burst = 1;
    if (forcedKind == null && g.event === 'avalanche' && Math.random() < 0.5) burst = 2;
    else if (forcedKind == null && g.wave >= 8 && Math.random() < 0.1) burst = 2;

    var first = null;
    for (var bi = 0; bi < burst; bi++) {
      var kind = forcedKind || pickKind();
      var dist = -shardRadius(kind) * 0.8 - bi * 18 - rand(0, 12);
      var off = rand(-5, 5);
      var s = L.spawnShardAt(kind, dist, off);
      if (!first) first = s;
    }
    return first;
  };

  var BOSSES = {
    iceberg: {
      name: 'АЙСБЕРГ',
      hint: 'СЛАБЫЙ СЕКТОР: ПОПАДАНИЯ В НЕГО БЬЮТ ×2.5',
      hp: function (n) { return 60 + (n - 1) * 26; },
      speed: 0.034
    },
    drifter: {
      name: 'ДРЕЙФ',
      hint: 'СМЕЩАЕТСЯ ПО ТРАССЕ И ВЫПУСКАЕТ ВЕЕР ЛЬДА',
      hp: function (n) { return 52 + (n - 1) * 22; },
      speed: 0.038
    },
    warden: {
      name: 'СТРАЖ',
      hint: 'ЩИТ СНИМАЕТСЯ НА 3 СЕКУНДЫ — КОПИ УРОН',
      hp: function (n) { return 72 + (n - 1) * 30; },
      speed: 0.030
    }
  };

  L.bossTypes = BOSSES;

  L.spawnBoss = function (forcedType) {
    var g = L.game;
    g.bossCount = (g.bossCount || 0) + 1;

    var order = ['iceberg', 'drifter', 'warden'];
    var type = (forcedType && BOSSES[forcedType]) ? forcedType : order[(g.bossCount - 1) % order.length];
    var def = BOSSES[type];
    var r = clamp(Math.min(L.W, L.H) * 0.085, 34, 64);

    var s = new Shard({
      kind: 'boss',
      x: 0,
      y: 0,
      r: r,
      dist: -r,
      off: 0,
      speed: L.path.len * def.speed,
      hp: Math.round(def.hp(g.bossCount) * (1 + ((g.level || 1) - 1) * 0.14)),
      bossType: type,
      name: def.name,
      weakSpd: type === 'iceberg' ? 0.9 : 0
    });
    var pos = L.pathAt(s.dist, s.off);
    s.x = pos.x;
    s.y = pos.y;
    s.spin = type === 'drifter' ? 0.22 : 0.14;
    if (type === 'warden') { s.shieldOpen = false; s.shieldT = 3.8; }

    L.shards.push(s);
    if (L.sfx) L.sfx.boss();
    L.showBanner(def.name + ' // БОСС', def.hint, true);
    return s;
  };

  // Шип падает с верхней кромки экрана строго вниз по красной
  // пунктирной линии и бьёт по firewall, если его не сбить.
  // Раньше он появлялся в середине серпантина и «летел по дороге».
  L.spawnSpike = function (warn) {
    var g = L.game;
    if (L.shards.length > 46) return null;

    var r = Math.max(8, L.shardR * 0.62);
    var x = warn && warn.x != null ? warn.x : rand(0.14, 0.86) * L.W;
    var tier = L.enemyTier ? L.enemyTier() : g.wave;

    var s = new Shard({
      kind: 'spike',
      x: x,
      y: -r * 2,
      r: r,
      // Высокий dist: в режиме «первый» турели воспринимают падающий
      // шип как самую срочную цель.
      dist: L.path.len + 24,
      off: 0,
      speed: 0,
      hp: shardHp('spike', tier),
      airborne: true,
      airX: x,
      landY: L.damageY,
      fallV: Math.max(380, L.H * 0.55)
    });
    s.spin = 0;
    s.rot = Math.PI / 2;

    L.shards.push(s);
    return s;
  };

  L.spawnBoulder = function (lane) {
    var r = L.shardR * 1.55;
    var s = L.spawnShardAt('armored', -r, rand(-8, 8), Math.max(70, L.path.len * 0.02));
    s.r = r;
    s.hp = 4;
    s.maxHp = 4;
    s.boulder = true;
    s.spin = 0.1;
    return s;
  };

  L.shardColor = function (kind) {
    switch (kind) {
      case 'armored':
        return { fill1: '#6a55a8', fill2: '#241a44', fill3: '#120d22', stroke: '#b9a4ff', glow: '#8f6bff' };
      case 'splitter':
        return { fill1: '#eaffff', fill2: '#64b8d8', fill3: '#1d5c78', stroke: '#d8f9ff', glow: '#9fefff' };
      case 'data':
        return { fill1: '#a8ffd8', fill2: '#1a8f66', fill3: '#0a4636', stroke: '#5cffc0', glow: '#5cffc0' };
      case 'glitch':
        return { fill1: '#ffd0dc', fill2: '#b82a52', fill3: '#3a0b19', stroke: '#ff9db4', glow: '#ff4d8d' };
      case 'spike':
        return { fill1: '#ffd9e2', fill2: '#c02045', fill3: '#340610', stroke: '#ffb3c4', glow: '#ff2f6d' };
      case 'core':
        return { fill1: '#ffe9b8', fill2: '#8a5414', fill3: '#1e0f02', stroke: '#ffcf5c', glow: '#ffb454' };
      case 'phantom':
        return { fill1: '#efeaff', fill2: '#6b5bb8', fill3: '#1b1438', stroke: '#d5ccff', glow: '#a98bff' };
      case 'repair':
        return { fill1: '#e6ffe9', fill2: '#2c9a54', fill3: '#08301a', stroke: '#8dff9a', glow: '#6dff8a' };
      case 'boss':
        return { fill1: '#b9a4ff', fill2: '#3d2c72', fill3: '#160f2e', stroke: '#c9baff', glow: '#a48bff' };
      default:
        return { fill1: '#d8fbff', fill2: '#368fb9', fill3: '#123a57', stroke: '#a8f4ff', glow: '#7de8ff' };
    }
  };

  /* ── трасса ────────────────────────────────────────────────────────────
     Классический tower defense: лёд идёт «поровозиком» по серпантину
     от входного портала до firewall. Башни строятся в карманах у трассы.
     ────────────────────────────────────────────────────────────────────── */

  L.path = { pts: [], segs: [], len: 0, rev: 0 };

  // У каждого сектора кампании свой маршрут: число рядов, сторона входа,
  // «усадка» рядов и сторона финального спуска к firewall.
  var ROUTES = [
    { rows: 4, entry: 'left', insets: [0, 0, 0, 0], tail: 'center' },
    { rows: 4, entry: 'right', insets: [0, 0, 0, 0], tail: 'center' },
    { rows: 4, entry: 'left', insets: [0.045, 0.01, 0.045, 0.01], tail: 'right' },
    { rows: 5, entry: 'left', insets: [0, 0, 0, 0, 0], tail: 'center' },
    { rows: 5, entry: 'right', insets: [0.03, 0, 0.03, 0, 0.03], tail: 'left' },
    { rows: 4, entry: 'right', insets: [0.02, 0.055, 0.02, 0.055], tail: 'left' },
    { rows: 5, entry: 'left', insets: [0.04, 0.01, 0.04, 0.01, 0.04], tail: 'right' },
    { rows: 4, entry: 'left', insets: [0.06, 0.015, 0.045, 0], tail: 'left' },
    { rows: 5, entry: 'right', insets: [0.05, 0.01, 0.05, 0.01, 0.05], tail: 'center' },
    { rows: 4, entry: 'right', insets: [0.055, 0.02, 0.055, 0.02], tail: 'right' },
    { rows: 5, entry: 'left', insets: [0.02, 0.055, 0.02, 0.055, 0.02], tail: 'left' },
    { rows: 5, entry: 'left', insets: [0, 0.03, 0.06, 0.03, 0], tail: 'center' }
  ];
  L.routes = ROUTES;

  function buildPath() {
    var W = L.W, H = L.H;
    var top = Math.max(88, H * 0.14);
    var bottom = L.damageY;
    if (bottom - top < H * 0.3) bottom = top + H * 0.3;

    var level = (L.game && L.game.level) | 0;
    var spec = ROUTES[(Math.max(1, level) - 1) % ROUTES.length];
    var left = Math.max(28, W * 0.07);
    var right = W - left;
    var span = right - left;
    var xc = W * 0.5;

    var roadW = clamp(Math.min(W, H) * 0.058, 30, 58);
    // Пять рядов помещаются, только если в коридорах между рядами
    // остаётся место для турели с зазором от трассы — иначе 4 ряда.
    var padR0 = L.towerPadRadius();
    var minGap5 = roadW + padR0 * 2 + 12;
    var rowsN = spec.rows > 4 && ((bottom - top) / 5.55 < minGap5) ? 4 : spec.rows;
    var insets = spec.rows === rowsN ? spec.insets : spec.insets.slice(0, rowsN);
    var gap = (bottom - top) / (rowsN + 0.55);
    // Финальная полка идёт НИЖЕ последнего ряда с зазором в целую ширину
    // трассы плюс просвет: иначе спуск визуально слипается с рядом.
    var drop = roadW + clamp(roadW * 0.2, 6, 12);

    var rows = [];
    for (var i = 0; i < rowsN; i++) rows.push(top + gap * (0.4 + i));

    var pts = [];
    var fromLeft = spec.entry !== 'right';
    // Вход чуть за краем экрана — портал рисуется уже на трассе.
    var stub = Math.min(left * 0.5, 18);
    pts.push({ x: fromLeft ? stub : W - stub, y: rows[0] });

    var lastEndX = 0;
    for (var r = 0; r < rowsN; r++) {
      var inset = (insets[r] || 0) * W;
      var a = fromLeft ? left + inset : right - inset;
      var b = fromLeft ? right - inset : left + inset;
      pts.push({ x: a, y: rows[r] });
      pts.push({ x: b, y: rows[r] });
      lastEndX = b;
      fromLeft = !fromLeft;
    }

    // Финальный спуск: полка под последним рядом и вертикаль к firewall.
    var tailFrac = spec.tail === 'left' ? 0.2 : spec.tail === 'right' ? 0.8 : 0.5;
    var tailX = left + span * tailFrac;
    var shelfY = rows[rowsN - 1] + drop;
    if (Math.abs(tailX - lastEndX) > 10) {
      pts.push({ x: lastEndX, y: shelfY });
      pts.push({ x: tailX, y: shelfY });
    }
    pts.push({ x: tailX, y: bottom + 16 });

    // Убираем совпадающие точки.
    var clean = [];
    for (var p = 0; p < pts.length; p++) {
      var prev = clean[clean.length - 1];
      if (prev && Math.abs(prev.x - pts[p].x) < 0.5 && Math.abs(prev.y - pts[p].y) < 0.5) continue;
      clean.push(pts[p]);
    }
    pts = clean;

    var segs = [];
    var total = 0;
    for (var s = 0; s < pts.length - 1; s++) {
      var pa = pts[s], pb = pts[s + 1];
      var dx = pb.x - pa.x, dy = pb.y - pa.y;
      var len = Math.sqrt(dx * dx + dy * dy);
      if (len < 1) continue;
      segs.push({ x1: pa.x, y1: pa.y, x2: pb.x, y2: pb.y, len: len, start: total });
      total += len;
    }

    L.path.pts = pts;
    L.path.segs = segs;
    L.path.len = total;
    L.path.rows = rows;
    L.path.left = left;
    L.path.right = right;
    L.path.center = xc;
    L.path.top = top;
    L.path.bottom = bottom;
    L.path.entry = spec.entry;
    L.path.tailX = tailX;
    L.path.spec = spec;
    L.path.level = level;
    L.path.rev = (L.path.rev || 0) + 1;
  }

  L.buildPath = buildPath;

  L.pathAt = function (dist, off) {
    var segs = L.path.segs;
    if (!segs.length) return { x: L.W * 0.5, y: L.damageY, ang: 0, nx: 0, ny: 0 };
    dist = clamp(dist, 0, L.path.len);

    var seg = segs[0];
    for (var i = 0; i < segs.length; i++) {
      if (dist <= segs[i].start + segs[i].len) { seg = segs[i]; break; }
      seg = segs[i];
    }

    var t = seg.len ? clamp((dist - seg.start) / seg.len, 0, 1) : 0;
    var x = seg.x1 + (seg.x2 - seg.x1) * t;
    var y = seg.y1 + (seg.y2 - seg.y1) * t;
    var nx = -(seg.y2 - seg.y1) / seg.len;
    var ny = (seg.x2 - seg.x1) / seg.len;
    off = off || 0;

    return {
      x: x + nx * off,
      y: y + ny * off,
      ang: Math.atan2(seg.y2 - seg.y1, seg.x2 - seg.x1),
      nx: nx,
      ny: ny
    };
  };

  L.resetWorld = function () {
    L.shards.length = 0;
    L.shots.length = 0;
    L.particles.length = 0;
    L.texts.length = 0;
    L.ripples.length = 0;
    L.bolts.length = 0;
    L.pointer.active = false;
    L.aim = null;
    var g = L.game;
    g.spikeWarn = null;
    g.shake = 0;
    g.flashA = 0;
    g.phase = 'build';
    g.buildT = 18;
    g.plan = null;
    g.queue.length = 0;
    g.spawnT = 0;
    g.waveT = 0;
    g.waveTotal = 0;
    g.waveKilled = 0;
    g.waveLeaked = 0;
    g.selected = -1;
    g.place = null;
    g.deny = null;
    g.energy = 24;
    g.bossCount = 0;
    g.coreSeen = false;
    g.combo = 0;
    g.comboT = 0;
    g.towers.length = 0;
    L.towerRev = (L.towerRev || 0) + 1;
    g.event = null;
    g.wind = 0;
    g.riftX = 0;
    g.riftW = 0;
    g.spikeT = 0;
    g.boulderT = 0;
    if (el.fxFlash) el.fxFlash.style.opacity = '0';
    if (el.fxFrost) el.fxFrost.style.opacity = '0';
  };

  // Свободная расстановка: турели можно ставить в любом месте поля, но
  // не на конвейер и не поверх других турелей. Радиус турели — её «гнездо»
  // и граница, за которую нельзя заходить соседям.
  L.towerPadRadius = function () {
    return clamp(Math.min(L.W, L.H) * 0.025, 12, 23);
  };

  var TRACK_GAP = 2;   // зазор от кромки трассы до границы турели
  var TOWER_GAP = 4;   // зазор между границами двух турелей
  L.TRACK_GAP = TRACK_GAP;
  L.TOWER_GAP = TOWER_GAP;

  function distToPath(x, y) {
    var segs = L.path.segs;
    var best = Infinity;
    for (var i = 0; i < segs.length; i++) {
      var sg = segs[i];
      var dx = sg.x2 - sg.x1, dy = sg.y2 - sg.y1;
      var len2 = dx * dx + dy * dy;
      var t = len2 > 0 ? ((x - sg.x1) * dx + (y - sg.y1) * dy) / len2 : 0;
      t = t < 0 ? 0 : t > 1 ? 1 : t;
      var px = sg.x1 + dx * t, py = sg.y1 + dy * t;
      var ddx = x - px, ddy = y - py;
      var d = ddx * ddx + ddy * ddy;
      if (d < best) best = d;
    }
    return Math.sqrt(best);
  }

  L.distToPath = distToPath;

  // ── Невидимая сетка поля ────────────────────────────────────────────────
  // Поле делится на квадратные ячейки, турель встаёт в центр ячейки.
  // Размер ячейки S = gap / m подобран так, чтобы ряды сетки точно попадали
  // в центры коридоров между рядами трассы (y0 + i·gap), а сторона ячейки
  // была не меньше диаметра турели с зазором: S ≥ 2r + TOWER_GAP + 1.
  // Поэтому в каждом коридоре есть ряд доступных ячеек, а две турели в
  // соседних ячейках никогда не пересекаются. Сама сетка на экране не
  // рисуется — видны только призрак турели в центре ячейки и отказы.
  var gridCache = null;

  function buildTowerGrid() {
    var W = L.W, H = L.H;
    var r = L.towerPadRadius();
    var top = L.fieldTop != null ? L.fieldTop : 80;
    var bottom = (L.damageY || H) - 4;
    var roadHalf = clamp(Math.min(W, H) * 0.058, 30, 58) * 0.5;
    var rows = (L.path && L.path.rows) || [];
    var gap = rows.length > 1 ? rows[1] - rows[0] : 0;
    // Если трассы ещё нет (меню), берём условный шаг.
    if (!(gap > 0)) gap = Math.max(2 * r + TOWER_GAP + 6, Math.min(W, H) * 0.16);
    var minSide = 2 * r + TOWER_GAP + 1;
    var m = Math.max(1, Math.floor(gap / minSide));
    var S = gap / m;
    var x0 = W * 0.5;
    var y0 = (rows.length > 1) ? rows[0] + gap * 0.5 : top + gap * 0.9;
    var kMin = Math.round((0 - x0) / S), kMax = Math.round((W - x0) / S);
    var jMin = Math.round((0 - y0) / S), jMax = Math.round((H - y0) / S);
    var cols = kMax - kMin + 1, rws = jMax - jMin + 1;
    var cells = new Array(cols * rws);
    var free = [];
    var segs = (L.path && L.path.segs) || [];
    var trackDist = roadHalf + TRACK_GAP + r;
    for (var j = jMin; j <= jMax; j++) {
      for (var k = kMin; k <= kMax; k++) {
        var cx = x0 + k * S, cy = y0 + j * S;
        var status = 'free';
        if (cx < r + 6 || cx > W - r - 6 || cy < top + r || cy > bottom - r) status = 'edge';
        else if (segs.length && distToPath(cx, cy) < trackDist) status = 'track';
        var cell = { k: k, j: j, x: cx, y: cy, status: status };
        cells[(j - jMin) * cols + (k - kMin)] = cell;
        if (status === 'free') free.push(cell);
      }
    }
    gridCache = {
      w: W, h: H, top: top, bottom: bottom, padR: r, roadHalf: roadHalf,
      rev: (L.path && L.path.rev) || 0,
      S: S, m: m, x0: x0, y0: y0, kMin: kMin, kMax: kMax, jMin: jMin, jMax: jMax,
      cols: cols, rows: rws, cells: cells, free: free
    };
    return gridCache;
  }

  L.towerGrid = function () {
    var gc = gridCache;
    if (gc && gc.w === L.W && gc.h === L.H && gc.padR === L.towerPadRadius() &&
      gc.top === (L.fieldTop != null ? L.fieldTop : 80) &&
      gc.bottom === ((L.damageY || L.H) - 4) &&
      gc.rev === ((L.path && L.path.rev) || 0)) {
      return gc;
    }
    return buildTowerGrid();
  };

  // Ячейка сетки, в квадрат которой попадает точка (ближайший центр).
  L.cellAt = function (x, y) {
    if (!isFinite(x) || !isFinite(y)) return null;
    var gr = L.towerGrid();
    var k = Math.round((x - gr.x0) / gr.S);
    var j = Math.round((y - gr.y0) / gr.S);
    if (k < gr.kMin || k > gr.kMax || j < gr.jMin || j > gr.jMax) return null;
    return gr.cells[(j - gr.jMin) * gr.cols + (k - gr.kMin)] || null;
  };

  // Проверка точки: можно ли занять ячейку под точкой? Возвращает и центр
  // ячейки (x, y), куда встанет турель. ignoreTower — сама турель при
  // пересчёте после ресайза.
  L.placeInfo = function (x, y, ignoreTower) {
    var rx = isFinite(x) ? x : 0, ry = isFinite(y) ? y : 0;
    var cell = L.cellAt(x, y);
    if (!cell) return { ok: false, code: 'edge', label: 'КРАЙ ПОЛЯ', x: rx, y: ry };
    if (cell.status === 'edge') return { ok: false, code: 'edge', label: 'КРАЙ ПОЛЯ', x: cell.x, y: cell.y };
    if (cell.status === 'track') return { ok: false, code: 'track', label: 'КОНВЕЙЕР', x: cell.x, y: cell.y };
    var g = L.game;
    var tw = (g && g.towers) || [];
    var need = L.towerPadRadius() * 2 + TOWER_GAP;
    for (var i = 0; i < tw.length; i++) {
      if (tw[i] === ignoreTower) continue;
      var dx = cell.x - tw[i].x, dy = cell.y - tw[i].y;
      if (dx * dx + dy * dy < need * need) {
        return { ok: false, code: 'tower', label: 'МЕСТО ЗАНЯТО', x: cell.x, y: cell.y };
      }
    }
    return { ok: true, code: 'ok', label: '', x: cell.x, y: cell.y };
  };

  // Привязка тапа/курсора к ячейке: центр ячейки под точкой плюс результат
  // проверки. Вся «щедрость» тапа — в размере квадрата ячейки.
  L.snapPlace = function (x, y) {
    var info = L.placeInfo(x, y);
    return { x: info.x != null ? info.x : x, y: info.y != null ? info.y : y, info: info };
  };

  // Активен ли сейчас режим подбора места (для подсветки границ).
  L.placementActive = function () {
    var g = L.game;
    if (!g || g.state !== 'playing') return false;
    if (g.place) return true;
    if (g.deny && g.deny.t > 0) return true;
    if (L.pointer && L.pointer.active) {
      var top = L.fieldTop != null ? L.fieldTop : 80;
      return L.pointer.x >= 0 && L.pointer.x <= L.W &&
        L.pointer.y >= top - 20 && L.pointer.y <= (L.damageY || L.H) + 4;
    }
    return false;
  };

  // Позиции турелей в виде «площадок» по индексу slot — чтобы боевая
  // логика и отрисовка продолжали работать с прежними pad.x / pad.y.
  var padCache = null;

  L.towerPads = function () {
    var g = L.game;
    var tw = (g && g.towers) || [];
    var rev = L.path.rev || 0;
    var ver = L.towerRev || 0;
    if (padCache && padCache.w === L.W && padCache.h === L.H && padCache.rev === rev && padCache.ver === ver) {
      return padCache.pads;
    }
    var padR = L.towerPadRadius();
    var pads = [];
    for (var i = 0; i < tw.length; i++) {
      var t = tw[i];
      pads[t.slot] = { slot: t.slot, x: t.x, y: t.y, r: padR };
    }
    padCache = { w: L.W, h: L.H, rev: rev, ver: ver, pads: pads };
    return pads;
  };

  // После ресайза/поворота экрана возвращаем турели в допустимые ячейки
  // сетки рядом с их прежним относительным положением.
  L.relayoutTowers = function () {
    var g = L.game;
    var tw = (g && g.towers) || [];
    L.towerRev = (L.towerRev || 0) + 1;
    if (!tw.length) return;
    var free = L.towerGrid().free;
    for (var i = 0; i < tw.length; i++) {
      var t = tw[i];
      // Ячейка под прежней точкой (или ближайшая к ней) свободна — встаём в неё.
      var cur = L.placeInfo(t.x, t.y, t);
      if (cur.ok) {
        t.x = cur.x;
        t.y = cur.y;
      } else {
        // Иначе — ближайшая свободная ячейка к прежнему относительному месту.
        var tx = t.nx * L.W, ty = t.ny * L.H;
        var best = null, bestD = Infinity;
        for (var c = 0; c < free.length; c++) {
          var cell = free[c];
          var ddx = cell.x - tx, ddy = cell.y - ty;
          var dd = ddx * ddx + ddy * ddy;
          if (dd >= bestD) continue;
          if (!L.placeInfo(cell.x, cell.y, t).ok) continue;
          bestD = dd;
          best = cell;
        }
        if (best) {
          t.x = best.x;
          t.y = best.y;
        }
      }
      t.nx = t.x / Math.max(1, L.W);
      t.ny = t.y / Math.max(1, L.H);
    }
  };

  /* ── canvas sizing ─────────────────────────────────────────────────────── */

  function refreshFieldTop() {
    // Верхняя граница поля — сразу под HUD, чтобы турели не прятались под ним.
    var boundTop = L.H * 0.115;
    try {
      var hudTop = document.querySelector('.hud__top');
      if (hudTop) {
        var cr = L.canvas.getBoundingClientRect();
        var hr = hudTop.getBoundingClientRect();
        if (hr.height > 0) boundTop = (hr.bottom - cr.top) + 6;
      }
    } catch (err) { /* noop */ }
    L.fieldTop = clamp(boundTop, 64, L.H * 0.3);
  }

  function resize() {
    var rect = L.canvas.getBoundingClientRect();
    L.W = Math.max(1, Math.round(rect.width));
    L.H = Math.max(1, Math.round(rect.height));
    L.dpr = Math.min(2, window.devicePixelRatio || 1);

    L.canvas.width = Math.round(L.W * L.dpr);
    L.canvas.height = Math.round(L.H * L.dpr);
    L.ctx.setTransform(L.dpr, 0, 0, L.dpr, 0, 0);

    L.baseH = clamp(L.H * 0.16, 92, 172);
    L.damageY = L.H - L.baseH;
    L.shardR = clamp(Math.min(L.W, L.H) * 0.033, 14, 27);
    L.hudScale = clamp(Math.min(L.W, L.H) / 760, 0.8, 1.35);
    refreshFieldTop();

    buildPath();
    buildBg();

    if (L.game) {
      L.game.deny = null;
      if (L.game.place) {
        L.game.place = null;
        if (L.hideTowerPanel) L.hideTowerPanel();
      }
      L.relayoutTowers();
    }

    // Пересчитываем позиции льда на новой трассе.
    for (var i = 0; i < L.shards.length; i++) {
      var s = L.shards[i];
      if (s.airborne) { s.landY = L.damageY; continue; }
      var pos = L.pathAt(s.dist, s.off);
      s.x = pos.x;
      s.y = pos.y;
    }
  }

  L.resize = resize;
  L.refreshFieldTop = refreshFieldTop;
  L.updateBg = updateBg;
  L.updateParticles = updateParticles;
  L.updateTexts = updateTexts;
  L.updateRipples = updateRipples;
})();

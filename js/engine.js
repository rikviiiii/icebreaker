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
    waveTime: 26,
    maxParticles: 560,
    startIntegrity: 100
  };

  /* ── DOM ───────────────────────────────────────────────────────────────── */

  function $(id) { return document.getElementById(id); }

  var el = L.el = {
    app: $('app'),
    canvas: $('game'),
    score: $('score'),
    combo: $('combo'),
    best: $('best'),
    integrityFill: $('integrityFill'),
    integrityBar: $('integrityBar'),
    integrityText: $('integrityText'),
    waveLabel: $('waveLabel'),
    heatBtn: $('heatBtn'),
    heatFill: $('heatFill'),
    heatPct: $('heatPct'),
    banner: $('banner'),
    bannerTitle: $('bannerTitle'),
    bannerSub: $('bannerSub'),
    toast: $('toast'),
    screenMenu: $('screenMenu'),
    screenPause: $('screenPause'),
    screenOver: $('screenOver'),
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

  L.bg = { stars: [], flakes: [], columns: [], blobs: [] };
  L.shards = [];
  L.particles = [];
  L.texts = [];
  L.ripples = [];
  L.pointer = { x: 0, y: 0, active: false };

  L.game = {
    state: 'menu',
    score: 0,
    best: 0,
    combo: 0,
    comboT: 0,
    integrity: 100,
    wave: 1,
    waveT: L.cfg.waveTime,
    heat: 0,
    heatReady: false,
    elapsed: 0,
    spawnT: 1.2,
    shake: 0,
    flashA: 0,
    overTimer: null,
    tutorialDone: false,
    newRecord: false,
    stats: { patched: 0, shattered: 0, bestCombo: 0, data: 0, clicks: 0 }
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
    this.points = makePoints(this.kind);
  }

  function makePoints(kind) {
    var n = kind === 'boss' ? 12 : (kind === 'data' ? 6 : 7);
    var pts = [];
    for (var i = 0; i < n; i++) {
      var rad;
      if (kind === 'boss') {
        rad = i % 2 === 0 ? rand(1.0, 1.12) : rand(0.68, 0.78);
      } else {
        rad = rand(0.72, 1.04);
      }
      pts.push({ a: (i / n) * TAU, rad: rad });
    }
    return pts;
  }

  Shard.prototype.update = function (dt) {
    this.age += dt;
    this.hitT = Math.max(0, this.hitT - dt * 3.2);
    this.clickCd = Math.max(0, this.clickCd - dt);
    if (this.dead) return;

    if (this.kind === 'boss') {
      this.x += Math.sin(this.age * 0.9) * 22 * dt;
    }

    this.x += this.vx * dt;
    this.y += this.vy * dt;
    this.rot += this.spin * dt;

    if (this.deflected) {
      this.trailT -= dt;
      if (this.trailT <= 0) {
        this.trailT = 0.025;
        this.trail.push({ x: this.x, y: this.y, r: this.r * 0.75, a: 1 });
        if (this.trail.length > 16) this.trail.shift();
      }
      for (var i = this.trail.length - 1; i >= 0; i--) {
        this.trail[i].a -= dt * 2.6;
        if (this.trail[i].a <= 0) this.trail.splice(i, 1);
      }
      if (this.y + this.r < -36) {
        L.exitTop(this);
        return;
      }
    } else if (this.y + this.r * 0.55 >= L.damageY) {
      L.hitServer(this);
      return;
    }

    var pad = this.r * 0.35;
    if (this.x < pad) { this.x = pad; this.vx = Math.abs(this.vx) * 0.7; }
    if (this.x > L.W - pad) { this.x = L.W - pad; this.vx = -Math.abs(this.vx) * 0.7; }
  };

  L.Shard = Shard;

  /* ── spawning ──────────────────────────────────────────────────────────── */

  function pickKind() {
    var wave = L.game.wave;
    var roll = Math.random();
    if (roll < 0.075) return 'data';
    if (wave >= 3 && roll < 0.2) return 'armored';
    if (wave >= 2 && roll < 0.33) return 'splitter';
    return 'ice';
  }

  L.spawnShard = function (forcedKind) {
    var g = L.game;
    if (L.shards.length > 34) return null;

    var kind = forcedKind || pickKind();
    var base = L.shardR;
    var r = base;
    if (kind === 'data') r = base * 0.78;
    else if (kind === 'splitter') r = base * 1.08;
    else if (kind === 'armored') r = base * 1.04;

    var speed = L.H * (0.085 + g.wave * 0.006) * rand(0.85, 1.2);
    speed = Math.min(speed, L.H * 0.175);
    if (kind === 'data') speed *= 0.84;

    var x = rand(r * 1.5, Math.max(r * 1.6, L.W - r * 1.5));
    var s = new Shard({
      kind: kind,
      x: x,
      y: -r - 14,
      vx: kind === 'ice' ? rand(-12, 12) : kind === 'data' ? rand(-8, 8) : 0,
      vy: speed,
      r: r,
      hp: kind === 'armored' ? 2 : 1
    });

    L.shards.push(s);
    return s;
  };

  L.spawnBoss = function () {
    var r = clamp(Math.min(L.W, L.H) * 0.1, 42, 78);
    var s = new Shard({
      kind: 'boss',
      x: rand(r + 30, Math.max(r + 31, L.W - r - 30)),
      y: -r * 1.5,
      vy: L.H * 0.05,
      r: r,
      hp: 9
    });
    s.spin = 0.14;
    L.shards.push(s);
    if (L.sfx) L.sfx.boss();
    L.showBanner('АЙСБЕРГ // БОСС', 'ПРОБЕЙ 9 СЛОЁВ ЛЬДА', true);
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
      case 'boss':
        return { fill1: '#b9a4ff', fill2: '#3d2c72', fill3: '#160f2e', stroke: '#c9baff', glow: '#a48bff' };
      default:
        return { fill1: '#d8fbff', fill2: '#368fb9', fill3: '#123a57', stroke: '#a8f4ff', glow: '#7de8ff' };
    }
  };

  L.resetWorld = function () {
    L.shards.length = 0;
    L.particles.length = 0;
    L.texts.length = 0;
    L.ripples.length = 0;
    L.pointer.active = false;
    L.game.shake = 0;
    L.game.flashA = 0;
    if (el.fxFlash) el.fxFlash.style.opacity = '0';
    if (el.fxFrost) el.fxFrost.style.opacity = '0';
  };

  /* ── canvas sizing ─────────────────────────────────────────────────────── */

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

    buildBg();

    // Не даём осколкам оказаться под firewall после смены ориентации.
    for (var i = 0; i < L.shards.length; i++) {
      var s = L.shards[i];
      if (!s.deflected && s.y > L.damageY - s.r) {
        s.y = L.damageY - s.r - 6;
      }
    }
  }

  L.resize = resize;
  L.updateBg = updateBg;
  L.updateParticles = updateParticles;
  L.updateTexts = updateTexts;
  L.updateRipples = updateRipples;
})();

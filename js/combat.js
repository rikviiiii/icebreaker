/* ==========================================================================
   ЛЕДОКОЛ // combat
   Отражение, цепные реакции, урон, волны, босс и тепловой удар.
   ========================================================================== */

(function () {
  'use strict';

  var L = window.LEDOKOL;
  if (!L) return;

  var cfg = L.cfg;

  L.addCombo = function () {
    var g = L.game;
    g.combo++;
    g.comboT = cfg.comboWindow;
    if (g.combo > g.stats.bestCombo) g.stats.bestCombo = g.combo;
    return g.combo;
  };

  L.addHeat = function (amount) {
    var g = L.game;
    if (g.state !== 'playing') return;
    g.heat = L.clamp(g.heat + amount, 0, 100);
    if (g.heat >= 100 && !g.heatReady) {
      g.heatReady = true;
      L.showBanner('ТЕПЛОВОЙ УДАР ГОТОВ', 'SPACE ИЛИ КНОПКА ВНИЗУ');
      if (L.sfx) L.sfx.wave();
    }
  };

  /* ── click / patch ─────────────────────────────────────────────────────── */

  L.patchAt = function (x, y) {
    var g = L.game;
    if (g.state !== 'playing') return false;

    g.stats.clicks++;

    var target = null;
    var bestDist = Infinity;

    for (var i = 0; i < L.shards.length; i++) {
      var s = L.shards[i];
      if (s.dead || s.deflected) continue;

      var reach = s.kind === 'boss'
        ? s.r * 1.06
        : s.r + Math.max(13, s.r * 0.7);

      var dx = s.x - x;
      var dy = s.y - y;
      var dist = Math.sqrt(dx * dx + dy * dy);

      if (dist <= reach && dist < bestDist) {
        bestDist = dist;
        target = s;
      }
    }

    if (!target) {
      L.addRipple(x, y, 'rgba(125,232,255,.55)', Math.max(20, L.shardR));
      return false;
    }

    if (g.combo > 0 && g.comboT <= 0) g.combo = 0;

    if (target.kind === 'boss') {
      if (target.clickCd > 0) return true;
      target.clickCd = 0.11;
      L.bossHit(target, 1);
      return true;
    }

    if (target.kind === 'data') {
      L.collectData(target);
      return true;
    }

    if (target.kind === 'armored' && target.hp > 1) {
      target.hp--;
      target.hitT = 1;
      target.clickCd = 0.08;
      L.addBurst(target.x, target.y, '#a48bff', 10, 130, 2);
      L.addText(target.x, target.y - target.r - 8, 'БРОНЯ −1', '#b9a4ff', 10);
      if (L.sfx) L.sfx.crack();
      L.game.shake = Math.min(10, L.game.shake + 1.5);
      return true;
    }

    target.deflected = true;
    target.vy = -Math.max(Math.abs(target.vy) * 1.25, L.H * 0.19);
    target.vx = L.clamp((x - target.x) * 1.5 + target.vx * 0.1, -190, 190);
    target.spin += (x < target.x ? -1 : 1) * 3;
    target.hitT = 1;
    target.clickCd = 0.1;

    g.stats.patched++;

    L.addBurst(target.x, target.y, '#7de8ff', 12, 160, 2.2);
    L.addRipple(x, y, '#5cffc0', target.r * 2);
    L.addText(target.x, target.y - target.r - 8, 'PATCH ↑', '#8df0ff', 11);
    if (L.sfx) L.sfx.patch();

    if (!g.tutorialDone) {
      g.tutorialDone = true;
      L.hideToast();
    }

    return true;
  };

  L.collectData = function (s, silent) {
    if (!s || s.dead) return;
    var g = L.game;
    s.dead = true;
    g.stats.data++;

    var points = 75 + g.wave * 5;
    L.addScore(points, s.x, s.y - 12, '+' + points + ' · КОММИТ');
    L.addHeat(20);
    g.integrity = Math.min(100, g.integrity + 5);

    L.addBurst(s.x, s.y, '#5cffc0', 22, 220, 2.6);
    L.addRipple(s.x, s.y, '#5cffc0', s.r * 2.6);
    if (!silent && L.sfx) L.sfx.data();
  };

  L.bossHit = function (s, amount) {
    if (!s || s.dead || s.kind !== 'boss') return;
    var g = L.game;

    s.hp -= amount;
    s.hitT = 1;

    L.addScore(15, s.x, s.y - s.r * 0.6, '+15');
    L.addHeat(3);
    L.addBurst(s.x, s.y, '#a48bff', 12, 170, 2.4);
    if (L.sfx) L.sfx.crack();

    if (s.hp <= 0) {
      s.dead = true;
      g.stats.shattered++;

      L.addScore(500, s.x, s.y - 24, '+500');
      L.addHeat(30);
      L.addBurst(s.x, s.y, '#a48bff', 60, 380, 4);
      L.addBurst(s.x, s.y, '#eaffff', 24, 240, 2);
      L.flash(0.5, '#eaffff');
      g.shake = Math.min(28, g.shake + 16);
      L.showBanner('АЙСБЕРГ РАЗБИТ', '+500 · ПРОТОКОЛ ВЫПОЛНЕН');
      if (L.sfx) L.sfx.shatter(14);
    }
  };

  L.exitTop = function (s) {
    var g = L.game;
    s.dead = true;
    var points = 25 + Math.min(50, g.combo * 5);
    L.addScore(points, s.x, 34, '↑ +' + points);
    L.addHeat(3);
    L.addBurst(s.x, 4, '#5cffc0', 8, 120, 2);
    if (L.sfx && L.sfx.escape) L.sfx.escape();
  };

  /* ── destruction ───────────────────────────────────────────────────────── */

  L.shatter = function (s, opts) {
    if (!s || s.dead) return;
    opts = opts || {};
    var g = L.game;

    s.dead = true;
    g.stats.shattered++;

    var col = L.shardColor(s.kind);
    L.addBurst(s.x, s.y, col.glow, 14, 190, 2.4);

    if (s.kind === 'splitter' && !opts.noSplit) {
      var childR = L.shardR * 0.62;
      for (var k = 0; k < 2; k++) {
        var child = new L.Shard({
          kind: 'ice',
          x: s.x + (k === 0 ? -1 : 1) * childR * 0.8 + L.rand(-4, 4),
          y: s.y - childR * 0.2,
          vx: (k === 0 ? -1 : 1) * L.rand(28, 66),
          vy: L.rand(L.H * 0.12, L.H * 0.17),
          r: childR
        });
        child.spin = L.rand(-2.4, 2.4);
        L.shards.push(child);
      }
    }
  };

  L.hitServer = function (s) {
    if (!s || s.dead) return;
    var g = L.game;

    s.dead = true;

    if (s.kind === 'data') {
      L.addBurst(s.x, L.damageY, '#5cffc0', 14, 150, 2);
      L.addText(s.x, L.damageY - 24, 'ПАКЕТ ПОТЕРЯН', '#5cffc0', 10);
      return;
    }

    var dmg = s.kind === 'boss' ? 45
      : s.kind === 'armored' ? 16
        : s.kind === 'splitter' ? 13 : 11;
    dmg = Math.round(dmg + Math.min(6, g.wave * 0.5));

    L.addBurst(s.x, L.damageY, '#ff4d8d', 28, 260, 3);
    L.addBurst(s.x, L.damageY, '#ffcf5c', 10, 170, 2);
    L.addRipple(s.x, L.damageY, '#ff4d8d', 90);
    L.flash(0.3 + Math.min(0.22, dmg / 90), '#ff4d8d');
    g.shake = Math.min(26, g.shake + 12);
    g.combo = 0;
    g.comboT = 0;

    if (s.kind === 'boss') {
      L.showBanner('FIREWALL ПРОБИТ', 'АЙСБЕРГ ДОБРАЛСЯ ДО СЕРВЕРА', true);
    }

    if (L.sfx) L.sfx.damage();
    L.damage(dmg);
  };

  L.damage = function (amount) {
    var g = L.game;
    g.integrity = L.clamp(g.integrity - amount, 0, 100);
    document.body.dataset.low = g.integrity <= 30 ? 'true' : 'false';
    if (g.integrity <= 0) L.endGame();
  };

  /* ── collisions ────────────────────────────────────────────────────────── */

  L.collide = function (def, other) {
    if (def.dead || other.dead) return;
    var g = L.game;

    if (other.kind === 'boss') {
      L.bossHit(other, 1);
      L.shatter(def, { noSplit: true });
      return;
    }

    if (other.kind === 'armored' && other.hp > 1) {
      other.hp--;
      other.hitT = 1;
      L.addBurst(other.x, other.y, '#a48bff', 12, 140, 2);
      L.addText(other.x, other.y - other.r - 8, 'БРОНЯ −1', '#b9a4ff', 10);
      L.shatter(def, { noSplit: true });
      if (L.sfx) L.sfx.crack();
      return;
    }

    var combo = L.addCombo();
    var points = 10 * Math.min(combo, 12);

    L.addScore(points, other.x, other.y - 8, '+' + points);
    L.addHeat(2);
    L.addBurst(other.x, other.y, L.shardColor(other.kind).glow, 16, 210, 2.6);
    L.addBurst(def.x, def.y, '#5cffc0', 12, 180, 2.2);
    L.addRipple(other.x, other.y, '#5cffc0', other.r * 2.2);
    L.shatter(other);
    L.shatter(def, { noSplit: true });

    if (L.sfx) L.sfx.shatter(combo);
    if (combo >= 3) {
      L.addText(def.x, def.y - 28, 'ЦЕПЬ ×' + combo, '#5cffc0', 14);
    }

    g.shake = Math.min(16, g.shake + 2.5);
  };

  function resolveCollisions() {
    var arr = L.shards;
    for (var i = 0; i < arr.length; i++) {
      var def = arr[i];
      if (def.dead || !def.deflected) continue;

      for (var j = 0; j < arr.length; j++) {
        var other = arr[j];
        if (other === def || other.dead || other.deflected) continue;

        var dx = def.x - other.x;
        var dy = def.y - other.y;
        var rr = def.r * 0.86 + other.r * 0.9;
        if (dx * dx + dy * dy <= rr * rr) {
          L.collide(def, other);
          if (def.dead) break;
        }
      }
    }
  }

  /* ── waves / ultimate ──────────────────────────────────────────────────── */

  function spawnInterval() {
    var g = L.game;
    var base = Math.max(0.36, 1.55 - g.wave * 0.1);
    var density = Math.sqrt(Math.max(0.75, L.W / 900));
    return (base / density) * L.rand(0.72, 1.3);
  }

  function nextWave() {
    var g = L.game;
    g.wave++;
    g.waveT = cfg.waveTime;
    g.spawnT = Math.min(g.spawnT, 0.7);

    if (g.wave % 4 === 0) {
      L.showBanner('ПАТЧ v1.0.' + g.wave, 'ОБНАРУЖЕН БОЛЬШОЙ ОБЪЁМ ЛЬДА');
      g.bossDelay = 1.15;
    } else {
      L.showBanner('ПАТЧ v1.0.' + g.wave, 'ВОЛНА УСИЛЕНА');
      if (L.sfx) L.sfx.wave();
    }
  }

  L.useHeat = function () {
    var g = L.game;
    if (g.state !== 'playing' || g.heat < 100) return;

    g.heat = 0;
    g.heatReady = false;

    L.flash(0.8, '#ffffff');
    g.shake = Math.min(30, g.shake + 14);
    L.showBanner('ТЕПЛОВОЙ УДАР', 'ЦИФРОВОЙ ЛЁД ИСПАРЁН');
    if (L.sfx) L.sfx.ultimate();

    var list = L.shards.slice();
    for (var i = 0; i < list.length; i++) {
      var s = list[i];
      if (s.dead) continue;

      if (s.kind === 'boss') {
        L.bossHit(s, 4);
        continue;
      }
      if (s.kind === 'data') {
        L.collectData(s, true);
        continue;
      }

      s.dead = true;
      g.stats.shattered++;
      L.addScore(15, s.x, s.y, '+15');
      L.addBurst(s.x, s.y, '#ffcf5c', 12, 210, 2.8);
    }

    L.addText(L.W / 2, L.H * 0.5, 'HOT DEPLOY', '#ffcf5c', 18);
  };

  /* ── main update ───────────────────────────────────────────────────────── */

  L.update = function (dt) {
    var g = L.game;

    L.time += dt;
    L.updateBg(dt, L.time);
    L.updateParticles(dt);
    L.updateTexts(dt);
    L.updateRipples(dt);

    if (g.shake > 0.05) {
      g.shake *= Math.exp(-6 * dt);
    } else {
      g.shake = 0;
    }

    if (g.flashA > 0) {
      g.flashA = Math.max(0, g.flashA - dt * 2.5);
      if (L.el.fxFlash) L.el.fxFlash.style.opacity = g.flashA.toFixed(3);
    } else if (L.el.fxFlash && L.el.fxFlash.style.opacity !== '0') {
      L.el.fxFlash.style.opacity = '0';
    }

    if (g.state === 'playing') {
      g.elapsed += dt;

      if (g.bossDelay > 0) {
        g.bossDelay -= dt;
        if (g.bossDelay <= 0) L.spawnBoss();
      }

      if (g.combo > 0) {
        g.comboT -= dt;
        if (g.comboT <= 0) {
          g.combo = 0;
          g.comboT = 0;
        }
      }

      g.waveT -= dt;
      if (g.waveT <= 0) nextWave();

      g.spawnT -= dt;
      if (g.spawnT <= 0) {
        L.spawnShard();
        g.spawnT = spawnInterval();
      }

      var list = L.shards.slice();
      for (var i = 0; i < list.length; i++) {
        if (!list[i].dead) list[i].update(dt);
      }

      resolveCollisions();

      L.shards = L.shards.filter(function (s) { return !s.dead; });
    }

    if (L.updateHud) L.updateHud();
  };

  L.nextWave = nextWave;
  L.spawnInterval = spawnInterval;
})();

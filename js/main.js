/* ==========================================================================
   ЛЕДОКОЛ // main
   Ввод, кнопки, клавиатура, ресайз и игровой цикл.
   ========================================================================== */

(function () {
  'use strict';

  var L = window.LEDOKOL;
  if (!L || !L.canvas) return;

  var canvas = L.canvas;
  var el = L.el;

  /* ── pointer ───────────────────────────────────────────────────────────── */

  function pointerPos(e) {
    var rect = canvas.getBoundingClientRect();
    var sx = rect.width > 0 ? L.W / rect.width : 1;
    var sy = rect.height > 0 ? L.H / rect.height : 1;
    return {
      x: (e.clientX - rect.left) * sx,
      y: (e.clientY - rect.top) * sy
    };
  }

  canvas.addEventListener('pointermove', function (e) {
    if (e.pointerType === 'touch') return;
    var p = pointerPos(e);
    L.pointer.x = p.x;
    L.pointer.y = p.y;
    L.pointer.active = true;
    var playing = L.game.state === 'playing';
    var overData = playing && L.pickDataAt && L.pickDataAt(p.x, p.y);
    var overTower = playing && L.padIndexAt && L.padIndexAt(p.x, p.y) >= 0;
    canvas.style.cursor = (overData || overTower) ? 'pointer' : (playing ? 'crosshair' : '');
  }, { passive: true });

  canvas.addEventListener('pointerleave', function () {
    L.pointer.active = false;
  });

  canvas.addEventListener('pointerdown', function (e) {
    if (L.sfx) L.sfx.init();

    var p = pointerPos(e);
    L.pointer.x = p.x;
    L.pointer.y = p.y;
    // На тач-экранах нет наведения: активный «призрак» показывает только
    // выбранную точку под постройку (g.place).
    L.pointer.active = e.pointerType !== 'touch';

    // В чистом TD тап выбирает турель, свободное место под башню или пакет.
    if (L.tapCanvas) L.tapCanvas(p.x, p.y);

    if (e.pointerType === 'touch') e.preventDefault();
  }, { passive: false });

  canvas.addEventListener('contextmenu', function (e) {
    e.preventDefault();
  });

  /* ── buttons ───────────────────────────────────────────────────────────── */

  function on(id, handler) {
    var node = document.getElementById(id);
    if (node) {
      node.addEventListener('click', function (e) {
        e.preventDefault();
        handler();
      });
    }
  }

  on('btnStart', function () { L.startGame(); });
  on('btnResume', function () { L.resumeGame(); });
  on('btnRestart', function () { L.restartLevel(); });
  on('btnPauseRestart', function () { L.restartLevel(); });
  on('btnPauseMenu', function () { L.toMenu(); });
  on('btnToMenu', function () { L.toMenu(); });

  on('btnPause', function () {
    if (L.game.state === 'playing') L.pauseGame();
    else if (L.game.state === 'paused') L.resumeGame();
    else if (L.game.state === 'over') L.toMenu();
  });

  on('btnSound', function () { L.toggleMute(); });
  on('btnSoundMenu', function () { L.toggleMute(); });
  on('actionBtn', function () { L.action(); });

  /* ── keyboard ──────────────────────────────────────────────────────────── */

  document.addEventListener('keydown', function (e) {
    var code = e.code;
    var active = document.activeElement;
    var onButton = active && active.tagName === 'BUTTON';

    if (code === 'KeyM') {
      e.preventDefault();
      L.toggleMute();
      return;
    }

    // Space/Enter на кнопке должны нажимать саму кнопку.
    if (onButton && (code === 'Space' || code === 'Enter')) return;

    if (L.game.state === 'menu') {
      if (code === 'Enter' || code === 'Space') {
        e.preventDefault();
        L.startGame();
      } else if (code === 'KeyL') {
        e.preventDefault();
        L.openLevels();
      } else if (code === 'KeyA') {
        e.preventDefault();
        L.openArsenal();
      } else if (code === 'KeyG') {
        e.preventDefault();
        L.openGacha();
      }
      return;
    }

    if (L.game.state === 'levels') {
      if (code === 'Escape' || code === 'KeyL') {
        e.preventDefault();
        L.closeLevels();
      } else if (code === 'KeyA') {
        e.preventDefault();
        L.openArsenal();
      } else if (code === 'KeyG') {
        e.preventDefault();
        L.openGacha();
      }
      return;
    }

    if (L.game.state === 'arsenal') {
      if (code === 'Escape' || code === 'KeyA') {
        e.preventDefault();
        L.closeArsenal();
      } else if (code === 'KeyG') {
        e.preventDefault();
        L.openGacha();
      }
      return;
    }

    if (L.game.state === 'victory') {
      if (code === 'Enter' || code === 'Space') {
        if (!onButton) {
          e.preventDefault();
          L.nextLevelStart();
        }
      } else if (code === 'Escape') {
        e.preventDefault();
        L.openLevels();
      } else if (code === 'KeyR') {
        e.preventDefault();
        L.restartLevel();
      } else if (code === 'KeyG') {
        e.preventDefault();
        L.openGacha();
      }
      return;
    }

    if (L.game.state === 'gacha') {
      if (code === 'KeyG' || code === 'Escape') {
        e.preventDefault();
        L.closeGacha();
      } else if (code === 'Space' || code === 'Enter') {
        e.preventDefault();
        L.rollGacha();
      }
      return;
    }

    if (L.game.state === 'playing') {
      if (code === 'Space') {
        e.preventDefault();
        L.action();
      } else if (code === 'KeyG') {
        e.preventDefault();
        L.openGacha();
      } else if (code === 'KeyP' || code === 'Escape') {
        e.preventDefault();
        if (L.game.selected >= 0 || L.game.place) L.closeTowerPanel();
        else L.pauseGame();
      } else if (/^Digit[1-9]$/.test(code) || /^Numpad[1-9]$/.test(code)) {
        e.preventDefault();
        L.selectTowerByIndex(parseInt(code.slice(-1), 10) - 1);
      } else if (code === 'Digit0' || code === 'Numpad0') {
        e.preventDefault();
        L.selectTowerByIndex(9);
      }
      return;
    }

    if (L.game.state === 'paused') {
      if (code === 'KeyP' || code === 'Escape') {
        e.preventDefault();
        L.resumeGame();
      } else if (code === 'KeyR') {
        e.preventDefault();
        L.restartLevel();
      } else if (code === 'KeyA') {
        e.preventDefault();
        L.openArsenal();
      } else if (code === 'KeyL') {
        e.preventDefault();
        L.openLevels();
      } else if (code === 'KeyG') {
        e.preventDefault();
        L.openGacha();
      }
      return;
    }

    if (L.game.state === 'over') {
      if (code === 'Enter' || code === 'KeyR') {
        e.preventDefault();
        L.restartLevel();
      } else if (code === 'Escape') {
        e.preventDefault();
        L.toMenu();
      } else if (code === 'KeyL') {
        e.preventDefault();
        L.openLevels();
      } else if (code === 'KeyG') {
        e.preventDefault();
        L.openGacha();
      }
    }
  });

  document.addEventListener('keydown', function () {
    if (L.sfx && L.sfx.init) L.sfx.init();
  });

  document.addEventListener('pointerdown', function () {
    if (L.sfx && L.sfx.init) L.sfx.init();
  }, { passive: true });

  /* ── pause when hidden ─────────────────────────────────────────────────── */

  document.addEventListener('visibilitychange', function () {
    if (document.hidden) L.pauseGame();
  });

  /* ── resize ────────────────────────────────────────────────────────────── */

  var resizeTimer = null;

  function scheduleResize() {
    if (resizeTimer) window.clearTimeout(resizeTimer);
    resizeTimer = window.setTimeout(function () {
      resizeTimer = null;
      L.resize();
      L.updateHud(true);
    }, 60);
  }

  window.addEventListener('resize', scheduleResize);
  window.addEventListener('orientationchange', scheduleResize);

  if (window.ResizeObserver) {
    var ro = new ResizeObserver(function () {
      scheduleResize();
    });
    ro.observe(canvas);
  }

  /* ── loop ──────────────────────────────────────────────────────────────── */

  var last = 0;

  function frame(now) {
    if (!last) last = now;
    var dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
    last = now;

    L.update(dt);
    L.draw(now / 1000);

    window.requestAnimationFrame(frame);
  }

  /* ── boot ──────────────────────────────────────────────────────────────── */

  function boot() {
    L.resize();
    L.initUI();
    if (L.refreshFieldTop) L.refreshFieldTop();

    // После загрузки шрифтов HUD может стать выше — уточняем границу поля.
    if (document.fonts && document.fonts.ready && document.fonts.ready.then) {
      document.fonts.ready.then(function () {
        if (L.refreshFieldTop) L.refreshFieldTop();
      });
    }

    // Небольшой отладочный API — удобно для скриншотов и проверки механик.
    L.debug = {
      spawn: function (kind) { return L.spawnShard(kind); },
      boss: function (type) { return L.spawnBoss(type); },
      event: function (name) { L.forceEvent(name); },
      wave: function () { L.startWave(); },
      build: function (x, y, type) { return L.buildTowerAt(x, y, type); },
      buildAt: function (x, y, type) { return L.buildTowerAt(x, y, type); },
      buildTap: function (x, y, type) { return L.tapCanvas(x, y) && L.buildTower(type); },
      tap: function (x, y) { return L.tapCanvas(x, y); },
      placeInfo: function (x, y) { return L.placeInfo(x, y); },
      pads: function () { return L.towerPads(); },
      select: function (slot) { return L.selectTower(slot); },
      upgrade: function (slot) { return L.upgradeTower(slot); },
      sell: function (slot) { return L.sellTower(slot); },
      energy: function (n) { L.game.energy = n; L.updateHud(true); },
      coins: function (n) { return L.addCoins(n == null ? 50 : n); },
      sparks: function (n) { return L.addSparks ? L.addSparks(n == null ? 10 : n) : 0; },
      roll: function () { return L.rollGacha(); },
      gacha: function () { return L.openGacha(); },
      level: function (n) { L.startGame(n); },
      levels: function () { return L.openLevels(); },
      arsenal: function () { return L.openArsenal(); },
      buy: function (type, stat) { return L.buyMetaUpgrade ? L.buyMetaUpgrade(type, stat) : false; },
      heat: function () { L.game.heat = 100; L.game.heatReady = true; },
      game: L.game,
      meta: L.meta,
      state: function () { return L.game.state; }
    };

    window.requestAnimationFrame(frame);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();

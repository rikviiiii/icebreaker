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
  });

  canvas.addEventListener('pointerleave', function () {
    L.pointer.active = false;
  });

  canvas.addEventListener('pointerdown', function (e) {
    if (L.sfx) L.sfx.init();

    if (e.pointerType === 'touch') {
      L.pointer.active = false;
    } else {
      var pp = pointerPos(e);
      L.pointer.x = pp.x;
      L.pointer.y = pp.y;
      L.pointer.active = true;
    }

    var p = pointerPos(e);
    L.patchAt(p.x, p.y);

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
  on('btnRestart', function () { L.startGame(); });
  on('btnPauseRestart', function () { L.startGame(); });
  on('btnPauseMenu', function () { L.toMenu(); });
  on('btnToMenu', function () { L.toMenu(); });

  on('btnPause', function () {
    if (L.game.state === 'playing') L.pauseGame();
    else if (L.game.state === 'paused') L.resumeGame();
    else if (L.game.state === 'over') L.toMenu();
  });

  on('btnSound', function () { L.toggleMute(); });
  on('btnSoundMenu', function () { L.toggleMute(); });
  on('heatBtn', function () { L.useHeat(); });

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
      }
      return;
    }

    if (L.game.state === 'playing') {
      if (code === 'Space') {
        e.preventDefault();
        L.useHeat();
      } else if (code === 'KeyP' || code === 'Escape') {
        e.preventDefault();
        L.pauseGame();
      }
      return;
    }

    if (L.game.state === 'paused') {
      if (code === 'KeyP' || code === 'Escape') {
        e.preventDefault();
        L.resumeGame();
      } else if (code === 'KeyR') {
        e.preventDefault();
        L.startGame();
      }
      return;
    }

    if (L.game.state === 'over') {
      if (code === 'Enter' || code === 'KeyR') {
        e.preventDefault();
        L.startGame();
      } else if (code === 'Escape') {
        e.preventDefault();
        L.toMenu();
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

    // Небольшой отладочный API — удобно для скриншотов и проверки механик.
    L.debug = {
      spawn: function (kind) { return L.spawnShard(kind); },
      boss: function () { return L.spawnBoss(); },
      patch: function (x, y) { return L.patchAt(x, y); },
      heat: function () { L.useHeat(); },
      game: L.game,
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

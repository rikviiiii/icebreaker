/* ==========================================================================
   ЛЕДОКОЛ // render
   Canvas 2D: фон, метель, цифровой дождь, осколки, firewall и эффекты.
   ========================================================================== */

(function () {
  'use strict';

  var L = window.LEDOKOL;
  if (!L) return;

  var ctx = L.ctx;
  var TAU = L.TAU;

  function roundRect(x, y, w, h, r) {
    var rr = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + rr, y);
    ctx.arcTo(x + w, y, x + w, y + h, rr);
    ctx.arcTo(x + w, y + h, x, y + h, rr);
    ctx.arcTo(x, y + h, x, y, rr);
    ctx.arcTo(x, y, x + w, y, rr);
    ctx.closePath();
  }

  /* ── background ────────────────────────────────────────────────────────── */

  function drawBackground(t) {
    var W = L.W, H = L.H;

    // Аврора.
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (var i = 0; i < L.bg.blobs.length; i++) {
      var b = L.bg.blobs[i];
      var bx = b.x + Math.sin(t * b.sp + b.ph) * W * 0.035;
      var by = b.y + Math.cos(t * b.sp * 0.8 + b.ph) * H * 0.022;

      ctx.save();
      ctx.translate(bx, by);
      ctx.scale(b.rx, b.ry);
      var grad = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
      grad.addColorStop(0, 'rgba(' + b.c + ',' + b.a + ')');
      grad.addColorStop(0.55, 'rgba(' + b.c + ',' + (b.a * 0.38) + ')');
      grad.addColorStop(1, 'rgba(' + b.c + ',0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(0, 0, 1, 0, TAU);
      ctx.fill();
      ctx.restore();
    }
    ctx.restore();

    // Звёзды.
    for (var s = 0; s < L.bg.stars.length; s++) {
      var st = L.bg.stars[s];
      var tw = 0.25 + 0.55 * (0.5 + 0.5 * Math.sin(t * st.tw + st.ph));
      ctx.fillStyle = 'rgba(198,240,255,' + tw.toFixed(3) + ')';
      ctx.beginPath();
      ctx.arc(st.x, st.y, st.r, 0, TAU);
      ctx.fill();
    }

    // Гигантская снежинка-водяной знак.
    drawWatermark(t);

    // Цифровой дождь.
    ctx.save();
    ctx.font = '10px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    for (var c = 0; c < L.bg.columns.length; c++) {
      var col = L.bg.columns[c];
      ctx.font = col.size + 'px "JetBrains Mono", monospace';
      for (var row = 0; row < col.chars.length; row++) {
        var y = col.y + row * 15;
        if (y < -20 || y > H + 20) continue;
        ctx.fillStyle = 'rgba(125,232,255,' + col.alpha + ')';
        ctx.fillText(col.chars[row], col.x, y);
      }
    }
    ctx.restore();

    // Снегопад.
    for (var f = 0; f < L.bg.flakes.length; f++) {
      var fl = L.bg.flakes[f];
      var alpha = 0.16 + fl.z * 0.55;
      ctx.fillStyle = 'rgba(214,245,255,' + alpha.toFixed(3) + ')';
      ctx.beginPath();
      ctx.arc(fl.x, fl.y, fl.r, 0, TAU);
      ctx.fill();
    }
  }

  function drawWatermark(t) {
    var W = L.W, H = L.H;
    var r = Math.min(W, H) * 0.31;
    ctx.save();
    ctx.translate(W / 2, H * 0.4);
    ctx.rotate(t * 0.018);
    ctx.strokeStyle = 'rgba(125,232,255,.035)';
    ctx.lineWidth = 1.5;

    for (var i = 0; i < 6; i++) {
      var a = (i / 6) * TAU;
      var cos = Math.cos(a);
      var sin = Math.sin(a);

      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(cos * r, sin * r);
      ctx.stroke();

      for (var b = 0; b < 2; b++) {
        var at = r * (0.55 + b * 0.24);
        var branch = r * (0.2 - b * 0.05);
        var px = cos * at;
        var py = sin * at;
        for (var d = -1; d <= 1; d += 2) {
          var ang = a + d * 0.62;
          ctx.beginPath();
          ctx.moveTo(px, py);
          ctx.lineTo(px + Math.cos(ang) * branch, py + Math.sin(ang) * branch);
          ctx.stroke();
        }
      }

      ctx.beginPath();
      ctx.arc(cos * r, sin * r, 4, 0, TAU);
      ctx.stroke();
    }

    ctx.beginPath();
    ctx.arc(0, 0, r * 0.16, 0, TAU);
    ctx.stroke();
    ctx.restore();
  }

  /* ── зимний ландшафт ───────────────────────────────────────────────────── */

  var sceneryCache = null;
  var sceneryLights = [];
  var scenerySparkles = [];

  function seeded(seed) {
    var s = seed >>> 0;
    return function () {
      s = (s + 0x6D2B79F5) >>> 0;
      var t = Math.imul(s ^ (s >>> 15), 1 | s);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function drawPine(g, x, y, h, dim) {
    var tiers = 4;
    var w = h * 0.56;
    var base = y;
    var alpha = dim ? 0.72 : 1;

    // Ствол.
    g.fillStyle = 'rgba(9, 20, 34, ' + (0.92 * alpha) + ')';
    g.fillRect(x - Math.max(1.2, h * 0.045), base - h * 0.16, Math.max(2.4, h * 0.09), h * 0.18);

    for (var i = 0; i < tiers; i++) {
      var k = i / tiers;
      var ty = base - h * 0.12 - k * h * 0.66;
      var tw = w * (1 - k * 0.58);
      var th = h * 0.36;

      var grad = g.createLinearGradient(x - tw * 0.5, ty - th, x + tw * 0.5, ty);
      grad.addColorStop(0, 'rgba(11, 40, 66, ' + alpha + ')');
      grad.addColorStop(0.55, 'rgba(15, 54, 86, ' + alpha + ')');
      grad.addColorStop(1, 'rgba(22, 74, 112, ' + alpha + ')');
      g.fillStyle = grad;
      g.beginPath();
      g.moveTo(x, ty - th);
      g.lineTo(x + tw * 0.52, ty);
      g.lineTo(x + tw * 0.2, ty - th * 0.08);
      g.lineTo(x - tw * 0.2, ty - th * 0.08);
      g.lineTo(x - tw * 0.52, ty);
      g.closePath();
      g.fill();

      // Снежная шапка на ярусе.
      g.fillStyle = 'rgba(216, 244, 255, ' + ((0.46 + k * 0.26) * alpha) + ')';
      g.beginPath();
      g.moveTo(x, ty - th + 1);
      g.lineTo(x + tw * 0.3, ty - th * 0.42);
      g.quadraticCurveTo(x + tw * 0.04, ty - th * 0.56, x - tw * 0.1, ty - th * 0.46);
      g.quadraticCurveTo(x - tw * 0.16, ty - th * 0.3, x - tw * 0.28, ty - th * 0.44);
      g.closePath();
      g.fill();

      // Тонкая снежная кромка снизу.
      g.fillStyle = 'rgba(190, 232, 255, ' + (0.16 * alpha) + ')';
      g.beginPath();
      g.ellipse(x, ty - th * 0.02, tw * 0.44, Math.max(1.4, th * 0.07), 0, 0, TAU);
      g.fill();
    }

    // Мягкое свечение-иней у основания.
    var under = g.createRadialGradient(x, base, 0, x, base, h * 0.5);
    under.addColorStop(0, 'rgba(150, 215, 255, ' + (0.16 * alpha) + ')');
    under.addColorStop(1, 'rgba(150, 215, 255, 0)');
    g.fillStyle = under;
    g.beginPath();
    g.ellipse(x, base, h * 0.5, h * 0.14, 0, 0, TAU);
    g.fill();
  }

  function drawDrift(g, x, y, w, h) {
    var grad = g.createLinearGradient(0, y - h, 0, y + h * 0.35);
    grad.addColorStop(0, 'rgba(198, 236, 255, .24)');
    grad.addColorStop(0.55, 'rgba(128, 196, 238, .11)');
    grad.addColorStop(1, 'rgba(40, 90, 140, 0)');
    g.fillStyle = grad;
    g.beginPath();
    g.moveTo(x - w * 0.5, y + h * 0.3);
    g.bezierCurveTo(x - w * 0.38, y - h * 0.74, x - w * 0.1, y - h * 0.98, x + w * 0.06, y - h * 0.55);
    g.bezierCurveTo(x + w * 0.2, y - h * 0.94, x + w * 0.42, y - h * 0.5, x + w * 0.5, y + h * 0.3);
    g.closePath();
    g.fill();

    g.strokeStyle = 'rgba(226, 248, 255, .24)';
    g.lineWidth = 1.2;
    g.beginPath();
    g.moveTo(x - w * 0.36, y - h * 0.26);
    g.quadraticCurveTo(x - w * 0.14, y - h * 0.86, x + w * 0.05, y - h * 0.52);
    g.stroke();
  }

  function drawPond(g, cx, cy, rx, ry, rng) {
    var grad = g.createRadialGradient(cx - rx * 0.22, cy - ry * 0.25, rx * 0.08, cx, cy, rx);
    grad.addColorStop(0, 'rgba(104, 204, 244, .32)');
    grad.addColorStop(0.55, 'rgba(44, 120, 174, .22)');
    grad.addColorStop(1, 'rgba(14, 48, 84, .06)');
    g.fillStyle = grad;
    g.beginPath();
    g.ellipse(cx, cy, rx, ry, 0, 0, TAU);
    g.fill();

    // Снежная кромка вокруг полыньи.
    g.strokeStyle = 'rgba(214, 243, 255, .36)';
    g.lineWidth = 1.6;
    g.beginPath();
    g.ellipse(cx, cy, rx, ry, 0, 0, TAU);
    g.stroke();

    // Трещины на льду.
    g.strokeStyle = 'rgba(196, 238, 255, .4)';
    g.lineWidth = 1;
    for (var i = 0; i < 5; i++) {
      var a = rng() * TAU;
      var px = cx + Math.cos(a) * rx * (0.12 + rng() * 0.4);
      var py = cy + Math.sin(a) * ry * (0.12 + rng() * 0.4);
      g.beginPath();
      g.moveTo(px, py);
      for (var k = 0; k < 3; k++) {
        px = L.clamp(px + (rng() - 0.5) * rx * 0.36, cx - rx * 0.9, cx + rx * 0.9);
        py = L.clamp(py + (rng() - 0.5) * ry * 0.6, cy - ry * 0.8, cy + ry * 0.8);
        g.lineTo(px, py);
      }
      g.stroke();
    }

    // Блик на льду.
    g.strokeStyle = 'rgba(236, 252, 255, .5)';
    g.lineWidth = 1.6;
    g.beginPath();
    g.ellipse(cx - rx * 0.24, cy - ry * 0.18, rx * 0.3, ry * 0.3, -0.2, Math.PI * 0.9, Math.PI * 1.6);
    g.stroke();
  }

  function drawLamp(g, x, y, h) {
    var col = 'rgba(10, 24, 40, .96)';
    g.strokeStyle = col;
    g.lineCap = 'round';

    // Основание и столб.
    g.fillStyle = col;
    g.beginPath();
    g.ellipse(x, y, h * 0.1, h * 0.03, 0, 0, TAU);
    g.fill();
    g.lineWidth = Math.max(2, h * 0.055);
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x, y - h);
    g.stroke();

    // Кронштейн с фонарём.
    var lx = x + h * 0.24;
    var ly = y - h - h * 0.02;
    g.lineWidth = Math.max(1.6, h * 0.04);
    g.beginPath();
    g.moveTo(x, y - h);
    g.quadraticCurveTo(x + h * 0.06, y - h - h * 0.14, lx, ly);
    g.stroke();

    // Плафон.
    g.fillStyle = col;
    g.beginPath();
    g.moveTo(lx - h * 0.075, ly + h * 0.01);
    g.lineTo(lx + h * 0.075, ly + h * 0.01);
    g.lineTo(lx + h * 0.05, ly + h * 0.085);
    g.lineTo(lx - h * 0.05, ly + h * 0.085);
    g.closePath();
    g.fill();

    // Тёплый огонёк.
    var lg = g.createRadialGradient(lx, ly + h * 0.06, 0, lx, ly + h * 0.06, h * 0.11);
    lg.addColorStop(0, 'rgba(255, 240, 200, .98)');
    lg.addColorStop(0.45, 'rgba(255, 208, 120, .85)');
    lg.addColorStop(1, 'rgba(255, 180, 80, 0)');
    g.fillStyle = lg;
    g.beginPath();
    g.arc(lx, ly + h * 0.06, h * 0.1, 0, TAU);
    g.fill();

    // Снег на козырьке.
    g.fillStyle = 'rgba(228, 248, 255, .92)';
    g.beginPath();
    g.ellipse(lx, ly - h * 0.005, h * 0.095, h * 0.036, 0, 0, TAU);
    g.fill();

    // Снежный сугроб у столба.
    g.fillStyle = 'rgba(206, 240, 255, .28)';
    g.beginPath();
    g.ellipse(x, y + 1, h * 0.2, h * 0.055, 0, 0, TAU);
    g.fill();

    sceneryLights.push({ x: lx, y: ly + h * 0.06, r: h * 1.15, ph: Math.random() * TAU });
  }

  function drawFootprints(g, x0, y0, x1, y1, n) {
    for (var i = 0; i < n; i++) {
      var k = n > 1 ? i / (n - 1) : 0;
      var x = x0 + (x1 - x0) * k + Math.sin(k * 8.5) * 4;
      var y = y0 + (y1 - y0) * k;
      var side = i % 2 ? 1 : -1;
      g.fillStyle = 'rgba(6, 22, 42, .45)';
      g.beginPath();
      g.ellipse(x + side * 2.2, y, 2.6, 1.3, 0.3, 0, TAU);
      g.fill();
      g.fillStyle = 'rgba(214, 242, 255, .22)';
      g.beginPath();
      g.ellipse(x + side * 2.2 - 0.6, y - 0.8, 1.6, 0.7, 0.3, 0, TAU);
      g.fill();
    }
  }

  function drawMountainRidge(g, W, yBase, amp, seed, alpha) {
    var rng = seeded(seed);
    var grad = g.createLinearGradient(0, yBase - amp, 0, yBase + 6);
    grad.addColorStop(0, 'rgba(38, 78, 120, ' + alpha + ')');
    grad.addColorStop(1, 'rgba(10, 28, 50, 0)');
    g.fillStyle = grad;
    g.beginPath();
    g.moveTo(0, yBase + 6);
    var x = 0;
    var y = yBase - amp * (0.25 + rng() * 0.4);
    g.lineTo(0, y);
    while (x < W) {
      var step = W * (0.05 + rng() * 0.08);
      var nx = x + step;
      var ny = yBase - amp * (0.12 + rng() * 0.88);
      var midX = x + step * (0.35 + rng() * 0.3);
      var midY = (y + ny) * 0.5 + amp * (rng() * 0.12);
      g.lineTo(midX, midY);
      g.lineTo(nx, ny);
      // Снежная вершина.
      g.strokeStyle = 'rgba(226, 246, 255, ' + (alpha * 1.6) + ')';
      g.lineWidth = 1.4;
      g.beginPath();
      g.moveTo(nx - step * 0.12, ny + amp * 0.16);
      g.lineTo(nx, ny);
      g.lineTo(nx + step * 0.1, ny + amp * 0.14);
      g.stroke();
      x = nx;
      y = ny;
    }
    g.lineTo(W, yBase + 6);
    g.closePath();
    g.fill();
  }

  function buildScenery() {
    var W = L.W, H = L.H;
    var dpr = L.dpr || 1;
    var c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(W * dpr));
    c.height = Math.max(1, Math.round(H * dpr));
    var g = c.getContext('2d');
    g.setTransform(dpr, 0, 0, dpr, 0, 0);

    sceneryLights = [];
    scenerySparkles = [];

    var rng = seeded(20261215);
    var rows = (L.path && L.path.rows) || [];
    var width = L.clamp(Math.min(W, H) * 0.058, 30, 58);
    var pathLen = (L.path && L.path.len) || 0;
    var small = W < 560;
    var bottom = L.damageY;
    var r1 = rows[0] || H * 0.14;
    var r4 = rows.length > 1 ? rows[rows.length - 1] : H * 0.56;
    var gap = rows.length > 1 ? (r4 - r1) / (rows.length - 1) : H * 0.14;
    var left = (L.path && L.path.left) || W * 0.07;

    // 1. Дальние заснеженные хребты у верхней кромки (за HUD, видны по краям).
    drawMountainRidge(g, W, r1 - width * 0.55, Math.min(gap * 0.5, 46), 17, 0.5);
    drawMountainRidge(g, W, r1 - width * 0.4, Math.min(gap * 0.36, 34), 41, 0.4);

    // 2. Большие сугробы в нижних открытых зонах (слева и справа от финального спуска).
    var zoneTop = r4 + width * 0.62;
    var zoneH = Math.max(24, bottom - zoneTop - 2);
    var driftW = Math.min(W * 0.26, 260);
    drawDrift(g, W * 0.1, bottom - 2, driftW, zoneH * 0.9);
    drawDrift(g, W * 0.3, bottom - 1, driftW * 0.7, zoneH * 0.62);
    drawDrift(g, W * 0.9, bottom - 2, driftW, zoneH * 0.9);
    drawDrift(g, W * 0.7, bottom - 1, driftW * 0.7, zoneH * 0.62);

    // 3. Ледяные полыньи с трещинами.
    var pondR = small ? 0.09 * W : 0.105 * W;
    drawPond(g, W * 0.735, zoneTop + zoneH * 0.52, Math.min(pondR, 150), Math.max(8, zoneH * 0.26), rng);
    if (!small) drawPond(g, W * 0.135, zoneTop + zoneH * 0.6, Math.min(pondR * 0.62, 92), Math.max(6, zoneH * 0.19), rng);

    // 4. Следы на снегу от фонаря к полынье.
    drawFootprints(g, W * 0.63, bottom - 10, W * 0.7, zoneTop + zoneH * 0.52, 9);

    // 5. Фонари с тёплым светом.
    var lampH = L.clamp(zoneH * 0.82, 30, 86);
    drawLamp(g, W * 0.6, bottom - 3, lampH);
    drawLamp(g, W * 0.4, bottom - 3, lampH);

    // 6. Ели в нижних зонах.
    var bigH = L.clamp(zoneH * 0.98, 30, 96);
    var big = small
      ? [[0.045, 0.78], [0.115, 1.0], [0.94, 0.82]]
      : [[0.035, 0.72], [0.082, 1.0], [0.135, 0.86], [0.185, 0.6], [0.955, 0.74], [0.9, 1.0], [0.85, 0.84]];
    for (var b = 0; b < big.length; b++) {
      var bx = W * big[b][0];
      var bh = bigH * big[b][1];
      var by = bottom - 2;
      drawPine(g, bx, by, bh, false);
      g.fillStyle = 'rgba(208, 240, 255, .2)';
      g.beginPath();
      g.ellipse(bx, by, bh * 0.34, bh * 0.075, 0, 0, TAU);
      g.fill();
      if (!L.REDUCED) {
        scenerySparkles.push({ x: bx + (rng() - 0.5) * bh * 0.4, y: by - rng() * bh * 0.8, s: 0.7 + rng() * 1.1, sp: 1.4 + rng() * 2.4, ph: rng() * TAU });
      }
    }

    // 7. Маленькие ели в свободных «карманах» между рядами трассы.
    var pocketH = L.clamp(gap * 0.5, 24, 56);
    var pockets = [];
    for (var gr = 0; gr < rows.length - 1; gr++) {
      var gy = (rows[gr] + rows[gr + 1]) * 0.5;
      var mid = gr > 0 && gr < rows.length - 2;
      if (small) {
        if (mid) pockets.push([0.26, gy, 0.85]);
      } else {
        pockets.push([0.27, gy, gr % 2 === 0 ? 0.9 : 0.8]);
        pockets.push([0.73, gy, gr % 2 === 0 ? 0.86 : 0.95]);
        if (mid) pockets.push([0.5, gy, 1.0]);
      }
    }
    for (var p = 0; p < pockets.length; p++) {
      var px = W * pockets[p][0];
      var py = pockets[p][1] + pocketH * 0.34;
      var ph = pocketH * pockets[p][2];
      drawPine(g, px, py, ph, true);
      g.fillStyle = 'rgba(204, 238, 255, .16)';
      g.beginPath();
      g.ellipse(px, py, ph * 0.36, ph * 0.075, 0, 0, TAU);
      g.fill();
    }

    // 8. Снежные обочины вдоль трассы — рваные мягкие наносы.
    for (var d = 0; d < pathLen; d += 30) {
      for (var side = -1; side <= 1; side += 2) {
        if (rng() < 0.42) continue;
        var off = side * (width * 0.5 + 1.5 + rng() * 5);
        var pt = L.pathAt(d + rng() * 18, off);
        var bw = 14 + rng() * 26;
        var bhh = 2.2 + rng() * 3.4;
        var a = 0.07 + rng() * 0.1;
        g.save();
        g.translate(pt.x, pt.y);
        g.rotate(pt.ang);
        g.fillStyle = 'rgba(190, 232, 255, ' + a.toFixed(3) + ')';
        g.beginPath();
        g.ellipse(0, 0, bw * 0.5, bhh, 0, 0, TAU);
        g.fill();
        if (rng() < 0.5) {
          g.fillStyle = 'rgba(232, 250, 255, ' + (a * 0.9).toFixed(3) + ')';
          g.beginPath();
          g.ellipse(-bw * 0.06, -side * 1.2, bw * 0.24, Math.max(0.7, bhh * 0.4), 0, 0, TAU);
          g.fill();
        }
        g.restore();
      }
    }

    // 9. Сосульки и снежная кромка у верхнего края экрана.
    var topGrad = g.createLinearGradient(0, 0, 0, 14);
    topGrad.addColorStop(0, 'rgba(208, 240, 255, .28)');
    topGrad.addColorStop(1, 'rgba(208, 240, 255, 0)');
    g.fillStyle = topGrad;
    g.fillRect(0, 0, W, 14);

    // Снежные надувы на верхней кромке.
    for (var tx = 0; tx < W; tx += 22 + rng() * 44) {
      g.fillStyle = 'rgba(214, 244, 255, ' + (0.1 + rng() * 0.1).toFixed(3) + ')';
      g.beginPath();
      g.ellipse(tx, 0, 16 + rng() * 26, 5 + rng() * 8, 0, 0, TAU);
      g.fill();
    }

    // Группы сосулек с промежутками.
    var ix = 10 + rng() * 30;
    while (ix < W - 12) {
      var cluster = 2 + Math.floor(rng() * 4);
      for (var ci = 0; ci < cluster && ix < W - 8; ci++) {
        var iw = 3.5 + rng() * 6.5;
        var il = 5 + rng() * rng() * 24;
        var aTop = 0.3 + rng() * 0.24;
        var ig = g.createLinearGradient(0, 0, 0, il);
        ig.addColorStop(0, 'rgba(214, 242, 255, ' + aTop.toFixed(3) + ')');
        ig.addColorStop(0.55, 'rgba(150, 214, 248, ' + (aTop * 0.6).toFixed(3) + ')');
        ig.addColorStop(1, 'rgba(150, 214, 248, 0)');
        g.fillStyle = ig;
        g.beginPath();
        g.moveTo(ix, 0);
        g.lineTo(ix + iw, 0);
        g.quadraticCurveTo(ix + iw * 0.62, il * 0.6, ix + iw * 0.5, il);
        g.quadraticCurveTo(ix + iw * 0.32, il * 0.55, ix, 0);
        g.closePath();
        g.fill();
        ix += iw + 1.5 + rng() * 3;
      }
      ix += 22 + rng() * 54;
    }

    // 10. Искры-снежинки, мерцающие на снегу.
    var sparkCount = L.REDUCED ? 0 : L.clamp(Math.round(W * H / 15000), 10, 70);
    for (var s = 0; s < sparkCount; s++) {
      var onBottom = rng() < 0.72;
      var sx, sy;
      if (onBottom) {
        sx = rng() < 0.5 ? W * rng() * 0.45 : W * (0.58 + rng() * 0.42);
        sy = zoneTop + rng() * zoneH;
      } else {
        sx = rng() * W;
        sy = r1 + rng() * (r4 - r1);
      }
      scenerySparkles.push({ x: sx, y: sy, s: 0.6 + rng() * 1.1, sp: 1.2 + rng() * 2.6, ph: rng() * TAU });
    }

    sceneryCache = { w: W, h: H, dpr: dpr, rev: (L.path && L.path.rev) || 0, canvas: c };
  }

  function drawScenery(t) {
    var W = L.W, H = L.H, dpr = L.dpr || 1;
    var rev = (L.path && L.path.rev) || 0;
    if (!sceneryCache || sceneryCache.w !== W || sceneryCache.h !== H ||
      sceneryCache.dpr !== dpr || sceneryCache.rev !== rev) {
      buildScenery();
    }
    if (sceneryCache && sceneryCache.canvas) {
      ctx.drawImage(sceneryCache.canvas, 0, 0, W, H);
    }

    // Тёплый свет фонарей.
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (var i = 0; i < sceneryLights.length; i++) {
      var li = sceneryLights[i];
      var flick = 0.86 + Math.sin(t * 3.1 + li.ph) * 0.08 + Math.sin(t * 11.7 + li.ph * 2) * 0.04;
      var r = li.r * (L.REDUCED ? 1.5 : 2.1);
      var grad = ctx.createRadialGradient(li.x, li.y, 0, li.x, li.y, r);
      grad.addColorStop(0, 'rgba(255, 214, 130,' + (0.34 * flick).toFixed(3) + ')');
      grad.addColorStop(0.35, 'rgba(255, 186, 96,' + (0.14 * flick).toFixed(3) + ')');
      grad.addColorStop(1, 'rgba(255, 170, 80, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(li.x, li.y, r, 0, TAU);
      ctx.fill();

      // Световое пятно на снегу под фонарём.
      var gy = li.y + li.r * 0.72;
      var pool = ctx.createRadialGradient(li.x, gy, 0, li.x, gy, li.r * 1.25);
      pool.addColorStop(0, 'rgba(255, 204, 120,' + (0.12 * flick).toFixed(3) + ')');
      pool.addColorStop(1, 'rgba(255, 204, 120, 0)');
      ctx.fillStyle = pool;
      ctx.beginPath();
      ctx.ellipse(li.x, gy, li.r * 1.25, li.r * 0.42, 0, 0, TAU);
      ctx.fill();
    }

    // Мерцание снежинок.
    for (var s = 0; s < scenerySparkles.length; s++) {
      var sp = scenerySparkles[s];
      var a = 0.5 + 0.5 * Math.sin(t * sp.sp + sp.ph);
      if (a < 0.25) continue;
      var alpha = (a - 0.25) * 0.9;
      ctx.fillStyle = 'rgba(224, 248, 255,' + alpha.toFixed(3) + ')';
      ctx.beginPath();
      ctx.arc(sp.x, sp.y, sp.s, 0, TAU);
      ctx.fill();
    }
    ctx.restore();

    // Позёмка — тонкие снежные струи ветра.
    if (!L.REDUCED) {
      ctx.save();
      ctx.lineCap = 'round';
      for (var w = 0; w < 7; w++) {
        var seedY = ((w * 0.173 + 0.07) % 1) * (L.damageY - 40) + 30;
        var len = W * (0.1 + (w % 3) * 0.045);
        var speed = 34 + (w % 4) * 16;
        var span = W + len * 2;
        var x0 = ((t * speed + w * 263) % span) - len;
        var y0 = seedY + Math.sin(t * 0.6 + w * 1.7) * 9;
        var wg = ctx.createLinearGradient(x0, y0, x0 + len, y0 + 4);
        wg.addColorStop(0, 'rgba(214, 242, 255, 0)');
        wg.addColorStop(0.5, 'rgba(214, 242, 255, .1)');
        wg.addColorStop(1, 'rgba(214, 242, 255, 0)');
        ctx.strokeStyle = wg;
        ctx.lineWidth = 1 + (w % 2) * 0.6;
        ctx.beginPath();
        ctx.moveTo(x0, y0);
        ctx.quadraticCurveTo(x0 + len * 0.5, y0 - 5, x0 + len, y0 + 3);
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  /* ── firewall + server deck ────────────────────────────────────────────── */

  /* ── трасса ─────────────────────────────────────────────────────────────── */

  function tracePath() {
    var segs = L.path && L.path.segs;
    if (!segs || !segs.length) return false;
    ctx.beginPath();
    ctx.moveTo(segs[0].x1, segs[0].y1);
    for (var i = 0; i < segs.length; i++) {
      ctx.lineTo(segs[i].x2, segs[i].y2);
    }
    return true;
  }

  // Контур запретной зоны вокруг конвейера (граница, за которую нельзя
  // ставить турели). Рисуем один раз в offscreen-канвас как тонкую линию:
  // широкий штрих минус внутренний — остаётся только внешняя кромка.
  var zoneArt = null;

  function getZoneArt() {
    var padR = L.towerPadRadius();
    var rev = (L.path && L.path.rev) || 0;
    if (zoneArt && zoneArt.w === L.W && zoneArt.h === L.H && zoneArt.rev === rev && zoneArt.r === padR) {
      return zoneArt.canvas;
    }
    var cv = document.createElement('canvas');
    cv.width = Math.max(1, Math.round(L.W));
    cv.height = Math.max(1, Math.round(L.H));
    var c = cv.getContext('2d');
    var segs = L.path && L.path.segs;
    if (c && segs && segs.length) {
      var width = L.clamp(Math.min(L.W, L.H) * 0.058, 30, 58);
      var gap = L.TRACK_GAP != null ? L.TRACK_GAP : 2;
      var outer = width + (gap + padR) * 2 + 2;
      var trace = function () {
        c.beginPath();
        c.moveTo(segs[0].x1, segs[0].y1);
        for (var i = 0; i < segs.length; i++) c.lineTo(segs[i].x2, segs[i].y2);
      };
      c.lineCap = 'round';
      c.lineJoin = 'round';
      trace();
      c.strokeStyle = 'rgba(255,77,141,.95)';
      c.lineWidth = outer;
      c.stroke();
      c.globalCompositeOperation = 'destination-out';
      trace();
      c.strokeStyle = '#000';
      c.lineWidth = outer - 3.4;
      c.stroke();
      c.globalCompositeOperation = 'source-over';
      zoneArt = { w: L.W, h: L.H, rev: rev, r: padR, canvas: cv };
    }
    return cv;
  }

  function drawTrack(t) {
    if (!L.path || !L.path.segs.length) return;

    var width = L.clamp(Math.min(L.W, L.H) * 0.058, 30, 58);

    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    // Дальнее свечение и «наледь» по краям дороги.
    if (!tracePath()) { ctx.restore(); return; }
    ctx.strokeStyle = 'rgba(125,232,255,.06)';
    ctx.lineWidth = width + 12;
    ctx.shadowColor = 'rgba(125,232,255,.35)';
    ctx.shadowBlur = 18;
    ctx.stroke();
    ctx.shadowBlur = 0;

    // Основание трассы: тёмный лёд с голубой кромкой.
    tracePath();
    ctx.strokeStyle = '#113a5e';
    ctx.lineWidth = width;
    ctx.stroke();

    tracePath();
    ctx.strokeStyle = '#05111f';
    ctx.lineWidth = Math.max(8, width - 5);
    ctx.stroke();

    // Режим выбора места: тонкий пульсирующий контур запретной зоны
    // вокруг конвейера — граница, за которую турель не поставить.
    if (L.placementActive && L.placementActive()) {
      ctx.save();
      ctx.globalAlpha = 0.62 + 0.24 * Math.sin(t * 3.4);
      ctx.drawImage(getZoneArt(), 0, 0, L.W, L.H);
      ctx.restore();
    }

    // Бегущая разметка по центру — лёд едет «поровозиком».
    ctx.setLineDash([7, 17]);
    ctx.lineDashOffset = -t * 38;
    ctx.strokeStyle = 'rgba(125,232,255,.23)';
    ctx.lineWidth = 1.6;
    tracePath();
    ctx.stroke();
    ctx.setLineDash([]);

    // Шевроны по направлению движения.
    var step = Math.max(46, width * 1.2);
    for (var d = width * 0.9; d < L.path.len - 10; d += step) {
      var p = L.pathAt(d, 0);
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.ang);
      ctx.globalAlpha = 0.2 + 0.1 * (0.5 + 0.5 * Math.sin(t * 2.4 - d * 0.022));
      ctx.strokeStyle = '#9fefff';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(-7, -8);
      ctx.lineTo(5, 0);
      ctx.lineTo(-7, 8);
      ctx.stroke();
      ctx.restore();
    }
    ctx.globalAlpha = 1;

    // Входной портал.
    var pc = L.pathAt(width * 0.55, 0);
    var pr = width * 0.62;

    var portal = ctx.createRadialGradient(pc.x, pc.y, pr * 0.1, pc.x, pc.y, pr * 1.9);
    portal.addColorStop(0, 'rgba(125,232,255,.34)');
    portal.addColorStop(0.45, 'rgba(125,232,255,.13)');
    portal.addColorStop(1, 'rgba(125,232,255,0)');
    ctx.fillStyle = portal;
    ctx.beginPath();
    ctx.arc(pc.x, pc.y, pr * 1.9, 0, TAU);
    ctx.fill();

    ctx.globalCompositeOperation = 'lighter';

    ctx.strokeStyle = 'rgba(125,232,255,.62)';
    ctx.lineWidth = 2;
    ctx.setLineDash([10, 13]);
    ctx.lineDashOffset = -t * 36;
    ctx.beginPath();
    ctx.arc(pc.x, pc.y, pr, 0, TAU);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(92,255,192,.42)';
    ctx.lineWidth = 1.4;
    ctx.setLineDash([4, 9]);
    ctx.lineDashOffset = t * 26;
    ctx.beginPath();
    ctx.arc(pc.x, pc.y, pr * 0.74, 0, TAU);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.fillStyle = 'rgba(236,252,255,' + (0.65 + Math.sin(t * 4) * 0.12).toFixed(3) + ')';
    ctx.beginPath();
    ctx.arc(pc.x, pc.y, pr * 0.18, 0, TAU);
    ctx.fill();

    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 0.65;
    ctx.fillStyle = '#8fd9ef';
    ctx.font = '700 8px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('ВХОД', pc.x, pc.y - pr - 13);

    ctx.restore();
  }

  function drawFirewall(t) {
    var W = L.W, H = L.H, y = L.damageY;
    var low = L.game.integrity <= 30;
    var hot = low ? '255,77,141' : '125,232,255';

    // Палуба сервера.
    var deck = ctx.createLinearGradient(0, y, 0, H);
    deck.addColorStop(0, 'rgba(10,27,52,.9)');
    deck.addColorStop(0.5, 'rgba(6,17,34,.94)');
    deck.addColorStop(1, 'rgba(3,8,17,.98)');
    ctx.fillStyle = deck;
    ctx.fillRect(0, y, W, H - y);

    // Сетка палубы.
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, y, W, H - y);
    ctx.clip();
    ctx.strokeStyle = 'rgba(125,232,255,.055)';
    ctx.lineWidth = 1;
    for (var x = 0; x < W; x += 64) {
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + 26, H);
      ctx.stroke();
    }
    for (var yy = y + 22; yy < H; yy += 22) {
      ctx.beginPath();
      ctx.moveTo(0, yy);
      ctx.lineTo(W, yy);
      ctx.stroke();
    }

    var scanY = y + ((t * 46) % (H - y));
    var scan = ctx.createLinearGradient(0, scanY - 26, 0, scanY + 26);
    scan.addColorStop(0, 'rgba(125,232,255,0)');
    scan.addColorStop(0.5, 'rgba(125,232,255,.06)');
    scan.addColorStop(1, 'rgba(125,232,255,0)');
    ctx.fillStyle = scan;
    ctx.fillRect(0, scanY - 26, W, 52);
    ctx.restore();

    // Стойки с LED.
    var count = L.clamp(Math.floor(W / 78), 4, 20);
    var gap = L.clamp(W * 0.018, 7, 16);
    var mw = Math.max(38, (W - gap * (count + 1)) / count);
    var mh = Math.max(16, Math.min(24, L.baseH * 0.2));
    var my = y + Math.max(10, L.baseH * 0.12);

    for (var i = 0; i < count; i++) {
      var mx = gap + i * (mw + gap);
      if (mx + mw > W - gap * 0.5) break;

      roundRect(mx, my, mw, mh, 3);
      ctx.fillStyle = 'rgba(14,36,66,.72)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(125,232,255,.14)';
      ctx.lineWidth = 1;
      ctx.stroke();

      for (var d = 0; d < 3; d++) {
        var on = Math.sin(t * (1.4 + d * 0.5) + i * 0.9 + d) > 0.15;
        ctx.fillStyle = on
          ? (d === 1 ? 'rgba(92,255,192,.85)' : 'rgba(125,232,255,.8)')
          : 'rgba(90,130,170,.22)';
        ctx.fillRect(mx + 6 + d * 6, my + mh - 6, 2.5, 2.5);
      }

      ctx.fillStyle = 'rgba(160,215,255,.18)';
      ctx.fillRect(mx + 6, my + 5, mw - 12, 2);

      // Снежные шапки на стойках.
      ctx.fillStyle = 'rgba(212,242,255,.42)';
      ctx.beginPath();
      ctx.ellipse(mx + mw * 0.28, my, mw * 0.2, 2.6, 0, 0, TAU);
      ctx.fill();
      ctx.fillStyle = 'rgba(228,248,255,.34)';
      ctx.beginPath();
      ctx.ellipse(mx + mw * 0.7, my - 0.4, mw * 0.14, 2, 0, 0, TAU);
      ctx.fill();
    }

    // Подписи палубы.
    ctx.font = '9px "JetBrains Mono", monospace';
    ctx.textAlign = 'left';
    ctx.fillStyle = 'rgba(150,205,235,.5)';
    ctx.fillText('RELEASE SERVER // PROD-01', 14, y - 9);

    ctx.textAlign = 'right';
    ctx.fillStyle = 'rgba(' + hot + ',.65)';
    ctx.fillText(low ? 'FIREWALL: КРИТИЧЕСКИЙ УРОВЕНЬ' : 'FIREWALL: ACTIVE', W - 14, y - 9);

    // Линия firewall.
    ctx.save();
    var lineGrad = ctx.createLinearGradient(0, 0, W, 0);
    lineGrad.addColorStop(0, 'rgba(' + hot + ',0)');
    lineGrad.addColorStop(0.16, 'rgba(' + hot + ',.6)');
    lineGrad.addColorStop(0.5, low ? 'rgba(255,110,160,.95)' : 'rgba(150,255,224,.95)');
    lineGrad.addColorStop(0.84, 'rgba(' + hot + ',.6)');
    lineGrad.addColorStop(1, 'rgba(' + hot + ',0)');

    ctx.strokeStyle = lineGrad;
    ctx.lineWidth = 1.6;
    ctx.shadowColor = 'rgba(' + hot + ',.85)';
    ctx.shadowBlur = 22;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(W, y);
    ctx.stroke();

    // Бегущие импульсы.
    ctx.globalCompositeOperation = 'lighter';
    for (var k = 0; k < 6; k++) {
      var px = ((t * 74 + k * (W / 6)) % (W + 60)) - 30;
      var pulse = ctx.createRadialGradient(px, y, 0, px, y, 18);
      pulse.addColorStop(0, 'rgba(' + hot + ',.75)');
      pulse.addColorStop(1, 'rgba(' + hot + ',0)');
      ctx.fillStyle = pulse;
      ctx.beginPath();
      ctx.arc(px, y, 18, 0, TAU);
      ctx.fill();
    }
    ctx.restore();

    // Основание под кнопкой HUD.
    ctx.fillStyle = 'rgba(125,232,255,.05)';
    ctx.fillRect(W * 0.5 - Math.min(W * 0.2, 240), y + 2, Math.min(W * 0.4, 480), 2);
  }

  /* ── shards ────────────────────────────────────────────────────────────── */

  function shardColors(s) {
    if (s.deflected) {
      return { fill1: '#dcfff2', fill2: '#2ed39a', fill3: '#0b5a44', stroke: '#a8ffdc', glow: '#5cffc0' };
    }
    if (s.kind === 'boss') {
      if (s.bossType === 'drifter') {
        return { fill1: '#ffd6e2', fill2: '#8a2448', fill3: '#2a0814', stroke: '#ffb3c8', glow: '#ff4d8d' };
      }
      if (s.bossType === 'warden') {
        return { fill1: '#c9fbff', fill2: '#1f6d84', fill3: '#06202c', stroke: '#9ff4ff', glow: '#5ce8ff' };
      }
    }
    return L.shardColor(s.kind);
  }

  function traceShard(s, scale) {
    var k = scale == null ? 1 : scale;
    ctx.beginPath();
    for (var i = 0; i < s.points.length; i++) {
      var p = s.points[i];
      var x = Math.cos(p.a) * s.r * p.rad * k;
      var y = Math.sin(p.a) * s.r * p.rad * k;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
  }

  function drawShard(s, t) {
    var col = shardColors(s);

    // Падающий шип «Сосулек»: световой след вдоль красной линии
    // и метка удара на firewall.
    if (s.airborne) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';

      var streak = ctx.createLinearGradient(0, Math.max(0, s.y - s.r * 7), 0, s.y);
      streak.addColorStop(0, 'rgba(255,47,109,0)');
      streak.addColorStop(0.7, 'rgba(255,47,109,.25)');
      streak.addColorStop(1, 'rgba(255,120,160,.6)');
      ctx.strokeStyle = streak;
      ctx.lineWidth = Math.max(2, s.r * 0.7);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(s.x, Math.max(0, s.y - s.r * 7));
      ctx.lineTo(s.x, s.y);
      ctx.stroke();

      ctx.strokeStyle = 'rgba(255,47,109,.45)';
      ctx.lineWidth = 1.6;
      ctx.setLineDash([4, 6]);
      ctx.lineDashOffset = -t * 30;
      ctx.beginPath();
      ctx.ellipse(s.airX, s.landY, s.r * 1.8, s.r * 0.7, 0, 0, TAU);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
    }

    if (s.deflected && s.trail.length) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';

      if (s.trail.length > 1) {
        ctx.beginPath();
        ctx.moveTo(s.trail[0].x, s.trail[0].y);
        for (var li = 1; li < s.trail.length; li++) {
          ctx.lineTo(s.trail[li].x, s.trail[li].y);
        }
        ctx.strokeStyle = 'rgba(92,255,192,.2)';
        ctx.lineWidth = s.r * 0.62;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.stroke();
      }

      for (var ti = 0; ti < s.trail.length; ti++) {
        var tp = s.trail[ti];
        var a = Math.max(0, tp.a);

        ctx.fillStyle = 'rgba(60,255,190,' + (a * 0.12).toFixed(3) + ')';
        ctx.beginPath();
        ctx.arc(tp.x, tp.y, tp.r * (0.6 + a * 0.55), 0, TAU);
        ctx.fill();

        ctx.fillStyle = 'rgba(150,255,220,' + (a * 0.3).toFixed(3) + ')';
        ctx.beginPath();
        ctx.arc(tp.x, tp.y, tp.r * (0.22 + a * 0.34), 0, TAU);
        ctx.fill();

        ctx.fillStyle = 'rgba(235,255,250,' + (a * 0.45).toFixed(3) + ')';
        ctx.beginPath();
        ctx.arc(tp.x, tp.y, 2.2 + a * 1.4, 0, TAU);
        ctx.fill();
      }
      ctx.restore();
    }

    // Аура ядра: опасная цель, которую нельзя отразить кликом.
    if (s.kind === 'core') {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      var coreGlow = ctx.createRadialGradient(s.x, s.y, s.r * 0.2, s.x, s.y, s.r * 1.9);
      coreGlow.addColorStop(0, 'rgba(255,196,92,.22)');
      coreGlow.addColorStop(0.55, 'rgba(255,159,67,.1)');
      coreGlow.addColorStop(1, 'rgba(255,159,67,0)');
      ctx.fillStyle = coreGlow;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r * 1.9, 0, TAU);
      ctx.fill();
      ctx.restore();
    }

    // Аура «Мифажа»: в фазе — холодное мерцание и пунктирные кольца.
    if (s.kind === 'phantom') {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      var phAura = ctx.createRadialGradient(s.x, s.y, s.r * 0.2, s.x, s.y, s.r * (s.phased ? 2.0 : 1.6));
      phAura.addColorStop(0, s.phased ? 'rgba(201,182,255,.06)' : 'rgba(169,139,255,.2)');
      phAura.addColorStop(1, 'rgba(169,139,255,0)');
      ctx.fillStyle = phAura;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r * 2.0, 0, TAU);
      ctx.fill();
      ctx.restore();

      if (s.phased) {
        ctx.save();
        ctx.strokeStyle = 'rgba(201,182,255,.75)';
        ctx.lineWidth = 1.3;
        ctx.setLineDash([3, 6]);
        ctx.lineDashOffset = t * 24;
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.r * 1.42, 0, TAU);
        ctx.stroke();
        ctx.globalAlpha = 0.4;
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.r * 1.86, 0, TAU);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();
      }
    }

    // Аура «Регенератора»: зелёный пульс и крест.
    if (s.kind === 'repair') {
      var rp = 0.5 + 0.5 * Math.sin(t * 4.2 + s.ph);
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      var repAura = ctx.createRadialGradient(s.x, s.y, s.r * 0.2, s.x, s.y, s.r * (1.6 + rp * 0.35));
      repAura.addColorStop(0, 'rgba(109,255,138,' + (0.14 + rp * 0.08).toFixed(3) + ')');
      repAura.addColorStop(1, 'rgba(109,255,138,0)');
      ctx.fillStyle = repAura;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r * 2, 0, TAU);
      ctx.fill();
      ctx.restore();
    }

    // Аура и механики босса.
    if (s.kind === 'boss') {
      var auraRGB = s.bossType === 'drifter' ? '255,77,141'
        : s.bossType === 'warden' ? '92,232,255' : '164,139,255';

      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      var aura = ctx.createRadialGradient(s.x, s.y, s.r * 0.3, s.x, s.y, s.r * 1.7);
      aura.addColorStop(0, 'rgba(' + auraRGB + ',.18)');
      aura.addColorStop(1, 'rgba(' + auraRGB + ',0)');
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r * 1.7, 0, TAU);
      ctx.fill();
      ctx.restore();

      // АЙСБЕРГ: вращающееся слабое место.
      if (s.bossType === 'iceberg') {
        ctx.save();
        ctx.translate(s.x, s.y);
        ctx.globalCompositeOperation = 'lighter';

        var weakGrad = ctx.createRadialGradient(0, 0, s.r * 0.5, 0, 0, s.r * 1.35);
        weakGrad.addColorStop(0, 'rgba(255,207,92,.34)');
        weakGrad.addColorStop(1, 'rgba(255,207,92,0)');
        ctx.fillStyle = weakGrad;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.arc(0, 0, s.r * 1.35, s.weakA - 0.72, s.weakA + 0.72);
        ctx.closePath();
        ctx.fill();

        ctx.globalAlpha = 0.7 + Math.sin(t * 6) * 0.2;
        ctx.strokeStyle = '#ffcf5c';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.arc(0, 0, s.r * 1.05, s.weakA - 0.55, s.weakA + 0.55);
        ctx.stroke();

        ctx.fillStyle = '#fff3cc';
        ctx.beginPath();
        ctx.arc(Math.cos(s.weakA) * s.r * 1.05, Math.sin(s.weakA) * s.r * 1.05, 3.4, 0, TAU);
        ctx.fill();
        ctx.restore();
      }

      // СТРАЖ: щит-кольцо.
      if (s.bossType === 'warden') {
        ctx.save();
        ctx.translate(s.x, s.y);
        ctx.setLineDash(s.shieldOpen ? [5, 9] : [11, 5]);
        ctx.lineDashOffset = -t * (s.shieldOpen ? 24 : 46);
        ctx.strokeStyle = s.shieldOpen ? 'rgba(92,255,192,.9)' : 'rgba(125,232,255,.75)';
        ctx.lineWidth = s.shieldOpen ? 1.4 : 3;
        ctx.beginPath();
        ctx.arc(0, 0, s.r * 1.24, 0, TAU);
        ctx.stroke();
        ctx.setLineDash([]);

        if (!s.shieldOpen) {
          ctx.globalAlpha = 0.18;
          ctx.fillStyle = '#7de8ff';
          ctx.beginPath();
          ctx.arc(0, 0, s.r * 1.24, 0, TAU);
          ctx.fill();
        }
        ctx.restore();
      }

      // ДРЕЙФ: жерла веерного залпа.
      if (s.bossType === 'drifter') {
        ctx.save();
        ctx.translate(s.x, s.y);
        ctx.rotate(s.rot);
        ctx.fillStyle = 'rgba(255,77,141,.8)';
        for (var gi = -1; gi <= 1; gi++) {
          var gx = gi * s.r * 0.34;
          var gy = s.r * 0.74;
          ctx.beginPath();
          ctx.arc(gx, gy, Math.max(2.2, s.r * 0.07), 0, TAU);
          ctx.fill();
        }
        ctx.restore();
      }
    }

    ctx.save();
    ctx.translate(s.x, s.y);
    ctx.rotate(s.rot);
    if (s.kind === 'phantom' && s.phased) ctx.globalAlpha = 0.42;

    ctx.shadowColor = col.glow;
    ctx.shadowBlur = s.kind === 'boss' ? 34 : 18;

    traceShard(s);
    var grad = ctx.createLinearGradient(-s.r, -s.r, s.r, s.r);
    grad.addColorStop(0, col.fill1);
    grad.addColorStop(0.42, col.fill2);
    grad.addColorStop(1, col.fill3);
    ctx.fillStyle = grad;
    ctx.fill();

    ctx.lineWidth = Math.max(1.1, s.r * 0.055);
    ctx.strokeStyle = col.stroke;
    ctx.stroke();

    // Внутренние грани.
    ctx.shadowBlur = 0;
    ctx.globalAlpha = 0.3;
    ctx.lineWidth = 1;
    ctx.strokeStyle = col.stroke;
    for (var f = 0; f < 3; f++) {
      var p = s.points[f * 2 % s.points.length];
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(p.a) * s.r * p.rad * 0.88, Math.sin(p.a) * s.r * p.rad * 0.88);
      ctx.stroke();
    }

    traceShard(s, 0.46);
    ctx.globalAlpha = 0.42;
    ctx.stroke();

    // Раскалённое ядро внутри.
    if (s.kind === 'core') {
      ctx.globalAlpha = 0.55 + Math.sin(t * 4 + s.ph) * 0.12;
      ctx.strokeStyle = '#ffcf5c';
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.arc(0, 0, s.r * 0.42, 0, TAU);
      ctx.stroke();

      ctx.globalAlpha = 0.9;
      ctx.fillStyle = '#ffe9b8';
      ctx.beginPath();
      ctx.arc(0, 0, s.r * 0.17, 0, TAU);
      ctx.fill();
    }

    // Блик.
    ctx.globalAlpha = 0.16;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.ellipse(-s.r * 0.24, -s.r * 0.3, s.r * 0.34, s.r * 0.22, -0.6, 0, TAU);
    ctx.fill();

    // Трещины брони.
    if (s.kind === 'armored' && s.hp < s.maxHp) {
      ctx.globalAlpha = 0.7;
      ctx.strokeStyle = '#e2d9ff';
      ctx.lineWidth = 1.4;
      var a1 = s.points[0].a;
      var a2 = s.points[3].a;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a1) * s.r * 0.8, Math.sin(a1) * s.r * 0.8);
      ctx.lineTo(-Math.cos(a2) * s.r * 0.1, -Math.sin(a2) * s.r * 0.12);
      ctx.lineTo(Math.cos(a2) * s.r * 0.75, Math.sin(a2) * s.r * 0.75);
      ctx.stroke();
    }

    // Вспышка попадания.
    if (s.hitT > 0) {
      ctx.globalAlpha = s.hitT * 0.85;
      ctx.fillStyle = '#ffffff';
      traceShard(s);
      ctx.fill();
    }

    ctx.restore();

    // Код на data-осколке.
    if (s.kind === 'data') {
      ctx.save();
      ctx.font = '700 ' + Math.max(8, s.r * 0.55) + 'px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = 'rgba(4,32,24,.8)';
      ctx.fillText('01', s.x, s.y + 1);
      ctx.restore();

      // Пакет можно забрать тапом или сбить башней.
      var near = L.pointer && L.pointer.active &&
        Math.abs(L.pointer.x - s.x) < s.r * 2.6 && Math.abs(L.pointer.y - s.y) < s.r * 2.6;

      ctx.save();
      ctx.translate(s.x, s.y);
      ctx.rotate(t * 1.5);
      ctx.setLineDash([5, 7]);
      ctx.strokeStyle = 'rgba(92,255,192,' + (near ? 0.95 : 0.42) + ')';
      ctx.lineWidth = near ? 2.2 : 1.2;
      ctx.beginPath();
      ctx.arc(0, 0, s.r * (near ? 1.62 : 1.45), 0, TAU);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();

      ctx.save();
      ctx.globalAlpha = near ? 0.95 : 0.5 + Math.sin(t * 3 + s.ph) * 0.12;
      ctx.fillStyle = '#a9ffdc';
      ctx.font = '700 8px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(near ? 'ЗАБРАТЬ' : 'ДАННЫЕ', s.x, s.y - s.r - 12);
      ctx.restore();
    }

    // Ядро: тяжёлый лёд, который нельзя отразить кликом.
    if (s.kind === 'core') {
      ctx.save();
      ctx.textAlign = 'center';
      ctx.font = '700 9px "JetBrains Mono", monospace';
      ctx.fillStyle = 'rgba(255,207,92,.92)';
      ctx.fillText('ЯДРО', s.x, s.y - s.r - 16);

      var cpips = s.maxHp;
      for (var ci = 0; ci < cpips; ci++) {
        var cx = s.x + (ci - (cpips - 1) / 2) * 9;
        var cy = s.y - s.r - 7;
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(Math.PI / 4);
        ctx.fillStyle = ci < s.hp ? 'rgba(255,207,92,.95)' : 'rgba(255,180,84,.2)';
        ctx.fillRect(-2.5, -2.5, 5, 5);
        ctx.restore();
      }
      ctx.restore();
    }

    // Мираж: подпись состояния фазы.
    if (s.kind === 'phantom') {
      ctx.save();
      ctx.textAlign = 'center';
      ctx.font = '700 9px "JetBrains Mono", monospace';
      ctx.fillStyle = s.phased ? 'rgba(226,216,255,.95)' : 'rgba(201,182,255,.42)';
      ctx.fillText(s.phased ? 'ФАЗА' : 'МИРАЖ', s.x, s.y - s.r - 15);
      ctx.restore();
    }

    // Регенератор: крест и пульсирующее кольцо ремонта.
    if (s.kind === 'repair') {
      ctx.save();
      ctx.translate(s.x, s.y);
      var beat = 0.5 + 0.5 * Math.sin(t * 4.2 + s.ph);
      ctx.strokeStyle = 'rgba(141,255,154,' + (0.35 + beat * 0.4).toFixed(3) + ')';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(0, 0, s.r * (1.36 + beat * 0.14), 0, TAU);
      ctx.stroke();

      var arm = s.r * 0.5;
      var th = s.r * 0.2;
      ctx.fillStyle = 'rgba(5,44,22,.8)';
      ctx.fillRect(-arm, -th, arm * 2, th * 2);
      ctx.fillRect(-th, -arm, th * 2, arm * 2);
      ctx.strokeStyle = '#b6ffc2';
      ctx.lineWidth = Math.max(1, s.r * 0.055);
      ctx.strokeRect(-arm, -th, arm * 2, th * 2);
      ctx.strokeRect(-th, -arm, th * 2, arm * 2);

      ctx.textAlign = 'center';
      ctx.font = '700 9px "JetBrains Mono", monospace';
      ctx.fillStyle = 'rgba(182,255,194,.9)';
      ctx.fillText('РЕМОНТ', 0, -s.r - 15);
      ctx.restore();
    }

    // Кольцо-подсказка «кликни меня».
    if (!s.deflected && s.kind !== 'boss' && s.kind !== 'core' && s.kind !== 'data') {
      ctx.save();
      ctx.globalAlpha = 0.1 + Math.sin(t * 3 + s.x * 0.01) * 0.03;
      ctx.strokeStyle = col.glow;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r * 1.32, 0, TAU);
      ctx.stroke();
      ctx.restore();
    }
  }

  function drawShards(t) {
    var list = L.shards.slice();
    list.sort(function (a, b) {
      var pa = a.kind === 'boss' ? 0 : a.deflected ? 2 : 1;
      var pb = b.kind === 'boss' ? 0 : b.deflected ? 2 : 1;
      return pa - pb;
    });

    for (var i = 0; i < list.length; i++) {
      if (!list[i].dead) drawShard(list[i], t);
    }
  }

  /* ── fx ────────────────────────────────────────────────────────────────── */

  function drawParticles() {
    var arr = L.particles;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (var i = 0; i < arr.length; i++) {
      var p = arr[i];
      var a = Math.max(0, p.life / p.max);
      ctx.globalAlpha = a;
      ctx.fillStyle = p.color;
      if (p.square) {
        ctx.fillRect(p.x - p.size * 0.5, p.y - p.size * 0.5, p.size, p.size);
      } else {
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * 0.7, 0, TAU);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  function drawTexts() {
    var arr = L.texts;
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (var i = 0; i < arr.length; i++) {
      var t = arr[i];
      var a = Math.min(1, (t.life / t.max) * 1.8);
      ctx.globalAlpha = a;
      ctx.font = '700 ' + t.size + 'px "JetBrains Mono", monospace';
      ctx.lineWidth = 3;
      ctx.strokeStyle = 'rgba(2,8,16,.75)';
      ctx.strokeText(t.text, t.x, t.y);
      ctx.fillStyle = t.color;
      ctx.fillText(t.text, t.x, t.y);
    }
    ctx.restore();
  }

  function drawRipples() {
    var arr = L.ripples;
    ctx.save();
    for (var i = 0; i < arr.length; i++) {
      var r = arr[i];
      var a = Math.max(0, r.life / r.maxLife);
      ctx.globalAlpha = a * 0.65;
      ctx.strokeStyle = r.color;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(r.x, r.y, r.r, 0, TAU);
      ctx.stroke();

      ctx.globalAlpha = a * 0.25;
      ctx.beginPath();
      ctx.arc(r.x, r.y, r.r * 0.62, 0, TAU);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawBolts() {
    if (!L.bolts.length) return;

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.lineCap = 'round';

    for (var i = 0; i < L.bolts.length; i++) {
      var b = L.bolts[i];
      var a = Math.max(0, b.life / b.max);
      ctx.globalAlpha = a * 0.9;
      ctx.strokeStyle = b.color;
      ctx.lineWidth = 1 + a * 1.6;

      var dx = b.x2 - b.x1;
      var dy = b.y2 - b.y1;
      var len = Math.sqrt(dx * dx + dy * dy) || 1;
      var px = -dy / len;
      var py = dx / len;
      var j1 = (i % 2 === 0 ? 1 : -1) * Math.min(9, len * 0.12);
      var j2 = (i % 3 === 0 ? 1 : -1) * Math.min(6, len * 0.08);

      ctx.beginPath();
      ctx.moveTo(b.x1, b.y1);
      ctx.lineTo(b.x1 + dx * 0.35 + px * j1, b.y1 + dy * 0.35 + py * j1);
      ctx.lineTo(b.x1 + dx * 0.7 + px * j2, b.y1 + dy * 0.7 + py * j2);
      ctx.lineTo(b.x2, b.y2);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawEventHints(t) {
    var g = L.game;

    // КРИО-СТАЗИС: лёгкая ледяная пелена.
    if (g.stasisT > 0) {
      ctx.save();
      ctx.globalAlpha = 0.07 + Math.sin(t * 7) * 0.015;
      ctx.fillStyle = '#7de8ff';
      ctx.fillRect(0, 0, L.W, L.H);
      ctx.restore();
    }

    // РАЗЛОМ: вертикальная зона повышенного урона.
    if (g.event === 'rift' && g.riftW > 0) {
      var x = g.riftX;
      var w = g.riftW;
      ctx.save();
      var grad = ctx.createLinearGradient(x - w * 0.5, 0, x + w * 0.5, 0);
      grad.addColorStop(0, 'rgba(255,77,141,0)');
      grad.addColorStop(0.5, 'rgba(255,77,141,.12)');
      grad.addColorStop(1, 'rgba(255,77,141,0)');
      ctx.fillStyle = grad;
      ctx.fillRect(x - w * 0.5, 0, w, L.damageY);

      ctx.globalAlpha = 0.4 + Math.sin(t * 3) * 0.12;
      ctx.strokeStyle = '#ff7d9c';
      ctx.lineWidth = 1.2;
      ctx.setLineDash([10, 12]);
      ctx.lineDashOffset = -t * 20;
      ctx.beginPath();
      ctx.moveTo(x - w * 0.5, 0);
      ctx.lineTo(x - w * 0.5, L.damageY);
      ctx.moveTo(x + w * 0.5, 0);
      ctx.lineTo(x + w * 0.5, L.damageY);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
    }

    // ВЕТЕР: полосы вдоль потока.
    if (g.event === 'wind' && g.wind) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = 'rgba(125,232,255,.22)';
      ctx.lineWidth = 1;
      for (var i = 0; i < 7; i++) {
        var wy = L.H * (0.12 + i * 0.11) + Math.sin(t * 1.6 + i) * 8;
        var off = (t * Math.abs(g.wind) * 2.4 + i * 173) % (L.W + 220) - 110;
        var wx = g.wind > 0 ? off : L.W - off;
        ctx.beginPath();
        ctx.moveTo(wx, wy);
        ctx.lineTo(wx + (g.wind > 0 ? 70 : -70), wy);
        ctx.stroke();
      }
      ctx.restore();
    }

    // СОСУЛЬКИ: предупреждение о падении шипа.
    // Линия ведёт от верхней кромки до firewall — именно по ней
    // пролетит шип, если его не сбить.
    if (g.spikeWarn) {
      var sx = g.spikeWarn.x;
      var sy = g.spikeWarn.y != null ? g.spikeWarn.y : L.damageY;
      var total = g.spikeWarn.total || 0.9;
      var p = 1 - Math.max(0, g.spikeWarn.t) / total;
      ctx.save();
      ctx.globalAlpha = 0.35 + p * 0.55;
      ctx.strokeStyle = '#ff2f6d';
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 7]);
      ctx.lineDashOffset = -t * 40;
      ctx.beginPath();
      ctx.moveTo(sx, 0);
      ctx.lineTo(sx, sy);
      ctx.stroke();
      ctx.setLineDash([]);

      // Метка на firewall в точке удара.
      ctx.globalAlpha = 0.45 + p * 0.5;
      ctx.beginPath();
      ctx.arc(sx, sy, 9 + p * 9, 0, TAU);
      ctx.stroke();
      ctx.fillStyle = '#ff2f6d';
      ctx.beginPath();
      ctx.arc(sx, sy, 3.2, 0, TAU);
      ctx.fill();

      ctx.globalAlpha = 0.35 + p * 0.55;
      ctx.fillStyle = 'rgba(255,47,109,.8)';
      ctx.beginPath();
      ctx.moveTo(sx, 16);
      ctx.lineTo(sx - 8, 4);
      ctx.lineTo(sx + 8, 4);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    // ДРЕЙФ: подсказка о залпе.
    if (g.event === 'avalanche' && g.boulderT > 0 && g.boulderT < 1.2) {
      ctx.save();
      ctx.globalAlpha = 0.5;
      ctx.fillStyle = '#c9baff';
      ctx.textAlign = 'center';
      ctx.font = '700 11px "JetBrains Mono", monospace';
      ctx.fillText('ЛАВИНА', L.W / 2, L.H * 0.1);
      ctx.restore();
    }
  }

  function drawDrone(t) {
    var stacks = L.upStacks ? L.upStacks('drone') : 0;
    if (!stacks || L.game.state !== 'playing' || !L.dronePos) return;

    var p = L.dronePos();
    var r = L.clamp(Math.min(L.W, L.H) * 0.016, 7, 12);

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';

    ctx.strokeStyle = 'rgba(125,232,255,.25)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(p.x, p.y, r * 2.4, 0, TAU);
    ctx.stroke();

    ctx.fillStyle = 'rgba(125,232,255,.85)';
    ctx.beginPath();
    ctx.moveTo(p.x, p.y - r);
    ctx.lineTo(p.x + r, p.y);
    ctx.lineTo(p.x, p.y + r);
    ctx.lineTo(p.x - r, p.y);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#eaffff';
    ctx.beginPath();
    ctx.arc(p.x, p.y, r * 0.32, 0, TAU);
    ctx.fill();

    ctx.globalAlpha = 0.4 + Math.sin(t * 6) * 0.2;
    ctx.strokeStyle = 'rgba(125,232,255,.9)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(p.x, p.y, r * 1.5, 0, TAU);
    ctx.stroke();
    ctx.restore();
  }

  /* ── снаряды башен ─────────────────────────────────────────────────────── */

  function drawShots() {
    if (!L.shots || !L.shots.length) return;

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.lineCap = 'round';

    for (var i = 0; i < L.shots.length; i++) {
      var sh = L.shots[i];

      if (sh.trail && sh.trail.length > 1) {
        ctx.beginPath();
        ctx.moveTo(sh.trail[0].x, sh.trail[0].y);
        for (var ti = 1; ti < sh.trail.length; ti++) {
          ctx.lineTo(sh.trail[ti].x, sh.trail[ti].y);
        }
        ctx.globalAlpha = 0.45;
        ctx.strokeStyle = sh.color;
        ctx.lineWidth = sh.r * 0.7;
        ctx.stroke();
      }

      ctx.globalAlpha = 0.3;
      ctx.fillStyle = sh.color;
      ctx.beginPath();
      ctx.arc(sh.x, sh.y, sh.r * 2.1, 0, TAU);
      ctx.fill();

      ctx.globalAlpha = 1;
      ctx.fillStyle = '#efffff';
      ctx.beginPath();
      ctx.arc(sh.x, sh.y, sh.r * 0.85, 0, TAU);
      ctx.fill();
    }
    ctx.restore();
  }

  /* ── башни ─────────────────────────────────────────────────────────────── */

  function drawCryo(def, pad, t) {
    ctx.save();
    ctx.translate(0, 0);
    ctx.rotate(t * 0.9);

    ctx.strokeStyle = def.color;
    ctx.lineWidth = 1.3;
    ctx.globalAlpha = 0.65;
    for (var i = 0; i < 3; i++) {
      var a = i * Math.PI / 3;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * pad.r * 0.42, Math.sin(a) * pad.r * 0.42);
      ctx.lineTo(Math.cos(a) * pad.r * 0.95, Math.sin(a) * pad.r * 0.95);
      ctx.stroke();
    }

    ctx.globalAlpha = 1;
    ctx.fillStyle = 'rgba(125,232,255,.24)';
    ctx.strokeStyle = def.color;
    ctx.beginPath();
    for (var k = 0; k < 6; k++) {
      var ang = k * Math.PI / 3;
      var x = Math.cos(ang) * pad.r * 0.5;
      var y = Math.sin(ang) * pad.r * 0.5;
      if (k === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  function drawTesla(def, pad, t) {
    ctx.save();
    ctx.strokeStyle = def.color;
    ctx.fillStyle = def.color;

    ctx.globalAlpha = 0.85;
    var orb = pad.r * 0.3;
    ctx.beginPath();
    ctx.arc(0, 0, orb, 0, TAU);
    ctx.fill();

    ctx.globalAlpha = 0.55;
    ctx.lineWidth = 1.4;
    for (var i = 0; i < 2; i++) {
      var s = i === 0 ? -1 : 1;
      ctx.beginPath();
      ctx.moveTo(s * orb, 0);
      ctx.lineTo(s * pad.r * 0.85, -pad.r * 0.32);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(s * pad.r * 0.85, -pad.r * 0.32, 2.2, 0, TAU);
      ctx.fill();
    }

    // Маленькие дуги вокруг катушки.
    ctx.globalAlpha = 0.5 + Math.sin(t * 9) * 0.25;
    ctx.lineWidth = 1;
    for (var a = 0; a < 3; a++) {
      var ang = t * 2.2 + a * 2.1;
      var r1 = pad.r * 0.48;
      var r2 = pad.r * 0.82;
      ctx.beginPath();
      ctx.moveTo(Math.cos(ang) * r1, Math.sin(ang) * r1);
      ctx.lineTo(Math.cos(ang + 0.22) * r2, Math.sin(ang + 0.22) * r2);
      ctx.stroke();
    }
    ctx.restore();
  }

  /* ── фигуры башен ─────────────────────────────────────────────────────── */

  function muzzleGlow(x, y, r, color) {
    ctx.save();
    ctx.fillStyle = color;
    ctx.shadowColor = color;
    ctx.shadowBlur = r * 5;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, TAU);
    ctx.fill();
    ctx.restore();
  }

  function drawBarrelTower(def, pad, tower) {
    var lvl = tower.level || 1;
    var recoil = (tower.flash || 0) * pad.r * 0.15;
    ctx.fillStyle = def.color;
    ctx.globalAlpha = 0.95;

    if (tower.type === 'sentry') {
      for (var s = -1; s <= 1; s += 2) {
        roundRect(s * 3.4 - 1.5, -pad.r - 4 + recoil, 3, pad.r * 0.68, 1.5);
        ctx.fill();
        muzzleGlow(s * 3.4, -pad.r - 3 + recoil, 1.5, def.color);
      }
      ctx.globalAlpha = 0.55;
      roundRect(-5, -pad.r * 0.32, 10, 4, 2);
      ctx.fill();
      return;
    }

    var len = pad.r * 0.7 + lvl * 1.5;
    var bw = 3 + lvl * 0.7;
    roundRect(-bw / 2, -pad.r - len * 0.35 + recoil, bw, len, bw / 2);
    ctx.fill();

    ctx.globalAlpha = 0.5;
    ctx.strokeStyle = def.color;
    ctx.lineWidth = 1;
    for (var k = 0; k < 2; k++) {
      var yy = -pad.r + len * (0.1 + k * 0.22) + recoil;
      ctx.beginPath();
      ctx.moveTo(-bw * 0.85, yy);
      ctx.lineTo(bw * 0.85, yy);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    muzzleGlow(0, -pad.r - len * 0.35 + recoil + len, 2 + lvl * 0.3, '#eaffff');
  }

  function drawShotgunTower(def, pad, tower) {
    var recoil = (tower.flash || 0) * pad.r * 0.12;
    ctx.fillStyle = def.color;
    ctx.globalAlpha = 0.94;
    for (var i = -1; i <= 1; i++) {
      roundRect(i * 3.4 - 1.5, -pad.r - 5 + recoil, 3, pad.r * 0.7, 1.5);
      ctx.fill();
    }
    ctx.globalAlpha = 0.55;
    roundRect(-6.5, -pad.r * 0.34, 13, 4.5, 2);
    ctx.fill();
    ctx.globalAlpha = 1;
    for (var k = -1; k <= 1; k++) muzzleGlow(k * 3.4, -pad.r - 4 + recoil, 1.4, def.color);
  }

  function drawSniperTower(def, pad, tower) {
    var lvl = tower.level || 1;
    var recoil = (tower.flash || 0) * pad.r * 0.1;
    var top = -pad.r - 9 - lvl * 1.4 + recoil;
    ctx.fillStyle = def.color;
    ctx.globalAlpha = 0.96;
    roundRect(-1.3, top, 2.6, pad.r + 8 - recoil, 1.3);
    ctx.fill();

    ctx.globalAlpha = 0.75;
    ctx.strokeStyle = def.color;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, -pad.r * 0.52, 4.2, 0, TAU);
    ctx.stroke();
    ctx.globalAlpha = 0.38;
    ctx.beginPath();
    ctx.moveTo(-4.2, -pad.r * 0.52);
    ctx.lineTo(4.2, -pad.r * 0.52);
    ctx.stroke();

    ctx.globalAlpha = 0.8;
    roundRect(-3.2, top + 2, 6.4, 3, 1.2);
    ctx.fill();
    ctx.globalAlpha = 1;
    muzzleGlow(0, top, 1.8, '#f0eaff');
  }

  function drawNozzleTower(def, pad, t, tower) {
    var recoil = (tower.flash || 0) * pad.r * 0.1;
    ctx.fillStyle = def.color;
    ctx.globalAlpha = 0.32;
    ctx.beginPath();
    ctx.arc(0, 0, pad.r * 0.52, 0, TAU);
    ctx.fill();

    ctx.globalAlpha = 0.96;
    ctx.beginPath();
    ctx.moveTo(-pad.r * 0.3, -pad.r * 0.2);
    ctx.lineTo(pad.r * 0.3, -pad.r * 0.2);
    ctx.lineTo(pad.r * 0.2, -pad.r * 0.96 + recoil);
    ctx.lineTo(-pad.r * 0.2, -pad.r * 0.96 + recoil);
    ctx.closePath();
    ctx.fill();

    ctx.globalAlpha = 0.5;
    ctx.strokeStyle = '#ffe6a0';
    ctx.lineWidth = 1.2;
    for (var i = 0; i < 3; i++) {
      var a = i * TAU / 3;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * pad.r * 0.24, Math.sin(a) * pad.r * 0.24);
      ctx.lineTo(Math.cos(a) * pad.r * 0.4, Math.sin(a) * pad.r * 0.4);
      ctx.stroke();
    }

    ctx.globalAlpha = 0.8;
    var flame = 2.6 + Math.sin(t * 13) * 0.9;
    muzzleGlow(0, -pad.r * 1.06 + recoil, flame, '#ffcf5c');
  }

  function drawDishTower(def, pad, t, tower) {
    var lvl = tower.level || 1;
    var recoil = (tower.flash || 0) * pad.r * 0.08;
    ctx.globalAlpha = 0.55;
    ctx.fillStyle = def.color;
    ctx.beginPath();
    ctx.ellipse(0, -pad.r * 0.16, pad.r * (0.58 + lvl * 0.02), pad.r * 0.44, -0.22, 0, TAU);
    ctx.fill();

    ctx.globalAlpha = 0.95;
    ctx.strokeStyle = def.color;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(0, -pad.r * 0.16, pad.r * (0.58 + lvl * 0.02), pad.r * 0.44, -0.22, 0, TAU);
    ctx.stroke();

    ctx.globalAlpha = 0.5;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.ellipse(0, -pad.r * 0.16, pad.r * 0.34, pad.r * 0.25, -0.22, 0, TAU);
    ctx.stroke();

    ctx.globalAlpha = 0.9;
    ctx.fillStyle = def.color;
    ctx.beginPath();
    ctx.arc(-pad.r * 0.16, -pad.r * 0.38, 2.4 + Math.sin(t * 4) * 0.5, 0, TAU);
    ctx.fill();
    muzzleGlow(0, -pad.r * 0.68 + recoil, 2, '#ffe6a0');
  }

  function drawGatlingTower(def, pad, t, tower) {
    var spin = t * (3.6 + (tower.ramp || 0) * 3.2);
    var r = pad.r;
    ctx.strokeStyle = def.color;
    ctx.lineWidth = 2.1;
    ctx.globalAlpha = 0.9;
    for (var i = 0; i < 5; i++) {
      var a = spin + i * TAU / 5;
      var ox = Math.cos(a) * r * 0.28;
      var oy = Math.sin(a) * r * 0.28;
      ctx.beginPath();
      ctx.moveTo(ox, oy - r * 0.18);
      ctx.lineTo(ox, oy - r * 0.82);
      ctx.stroke();
    }

    ctx.globalAlpha = 0.7;
    ctx.fillStyle = def.color;
    ctx.beginPath();
    ctx.arc(0, -r * 0.22, r * 0.26, 0, TAU);
    ctx.fill();
    ctx.globalAlpha = 0.45;
    ctx.beginPath();
    ctx.arc(0, -r * 0.22, r * 0.38, 0, TAU);
    ctx.stroke();
    if ((tower.flash || 0) > 0.2) muzzleGlow(0, -r * 1.02, 2.6, '#ffe6a0');
  }

  function drawOrbTower(def, pad, t, tower) {
    var r = pad.r * (tower.type === 'singularity' ? 0.34 : 0.4);
    var cy = -pad.r * 0.28;

    ctx.save();
    ctx.translate(0, cy);
    ctx.globalAlpha = 0.85;

    var grad = ctx.createRadialGradient(-r * 0.3, -r * 0.3, r * 0.1, 0, 0, r);
    grad.addColorStop(0, '#ffffff');
    grad.addColorStop(0.35, def.color);
    grad.addColorStop(1, 'rgba(4,12,24,.9)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, TAU);
    ctx.fill();

    ctx.strokeStyle = def.color;
    ctx.lineWidth = 1.4;
    ctx.globalAlpha = 0.55;
    for (var k = 0; k < 3; k++) {
      var a0 = t * (0.8 + k * 0.25) + k * 2.1;
      ctx.beginPath();
      ctx.arc(0, 0, r * (1.25 + k * 0.22), a0, a0 + 1.2);
      ctx.stroke();
    }

    if (tower.type === 'singularity') {
      ctx.fillStyle = '#05030c';
      ctx.globalAlpha = 0.9;
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.55, 0, TAU);
      ctx.fill();
      ctx.globalAlpha = 0.7;
      ctx.fillStyle = def.color;
      for (var d = 0; d < 3; d++) {
        var ad = -t * 1.7 + d * TAU / 3;
        ctx.beginPath();
        ctx.arc(Math.cos(ad) * r * 1.55, Math.sin(ad) * r * 1.55, 1.6, 0, TAU);
        ctx.fill();
      }
    } else {
      ctx.globalAlpha = 0.65;
      ctx.fillStyle = '#d8ffcc';
      for (var b = 0; b < 3; b++) {
        var ab = t * 1.4 + b * TAU / 3;
        ctx.beginPath();
        ctx.arc(Math.cos(ab) * r * 1.4, Math.sin(ab) * r * 1.4, 1.5, 0, TAU);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  function drawPrismTower(def, pad, t, tower) {
    var r = pad.r;
    ctx.globalAlpha = 0.28;
    ctx.fillStyle = def.color;
    ctx.beginPath();
    ctx.moveTo(0, -r * 1.02);
    ctx.lineTo(r * 0.5, r * 0.18);
    ctx.lineTo(-r * 0.5, r * 0.18);
    ctx.closePath();
    ctx.fill();

    ctx.globalAlpha = 0.95;
    ctx.strokeStyle = def.color;
    ctx.lineWidth = 1.7;
    ctx.stroke();

    ctx.globalAlpha = 0.8;
    ctx.beginPath();
    ctx.moveTo(0, -r * 0.72);
    ctx.lineTo(r * 0.24, r * 0.02);
    ctx.lineTo(-r * 0.24, r * 0.02);
    ctx.closePath();
    ctx.stroke();

    ctx.globalAlpha = 0.45;
    ctx.beginPath();
    ctx.moveTo(-r * 0.5, r * 0.18);
    ctx.lineTo(r * 0.5, r * 0.18);
    ctx.stroke();

    ctx.globalAlpha = 1;
    muzzleGlow(0, -r * 1.02, 2 + Math.sin(t * 8) * 0.5, '#ffe0ec');
  }

  function drawBankTower(def, pad, t, tower) {
    var lvl = tower.level || 1;
    var r = pad.r * (0.4 + lvl * 0.02);
    ctx.save();
    ctx.rotate(Math.sin(t * 0.8) * 0.12);
    ctx.globalAlpha = 0.3;
    ctx.fillStyle = def.color;
    roundRect(-r, -r, r * 2, r * 2, 4);
    ctx.fill();

    ctx.globalAlpha = 0.9;
    ctx.strokeStyle = def.color;
    ctx.lineWidth = 1.7;
    roundRect(-r, -r, r * 2, r * 2, 4);
    ctx.stroke();

    ctx.globalAlpha = 0.72;
    ctx.beginPath();
    ctx.moveTo(-r * 0.55, 0);
    ctx.lineTo(0, -r * 0.55);
    ctx.lineTo(r * 0.55, 0);
    ctx.lineTo(0, r * 0.55);
    ctx.closePath();
    ctx.stroke();
    ctx.restore();

    var a = t * 1.35;
    ctx.globalAlpha = 0.9;
    ctx.fillStyle = '#ffe066';
    ctx.beginPath();
    ctx.arc(Math.cos(a) * pad.r * 0.68, Math.sin(a) * pad.r * 0.42 - pad.r * 0.12, 2.1, 0, TAU);
    ctx.fill();
  }

  function drawAmpTower(def, pad, t, tower) {
    var r = pad.r;
    ctx.globalAlpha = 0.9;
    ctx.strokeStyle = def.color;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(0, r * 0.2);
    ctx.lineTo(0, -r * 0.62);
    ctx.stroke();

    ctx.globalAlpha = 0.8;
    ctx.fillStyle = def.color;
    ctx.beginPath();
    ctx.arc(0, -r * 0.68, 2.6, 0, TAU);
    ctx.fill();

    ctx.globalAlpha = 0.5;
    ctx.lineWidth = 1.2;
    for (var k = 0; k < 3; k++) {
      var pulse = ((t * 0.55 + k / 3) % 1);
      ctx.globalAlpha = 0.42 * (1 - pulse);
      ctx.beginPath();
      ctx.arc(0, -r * 0.58, r * (0.26 + pulse * 0.72), -2.45, -0.69);
      ctx.stroke();
    }
    ctx.globalAlpha = 0.6;
    ctx.fillStyle = def.color;
    for (var s = -1; s <= 1; s += 2) {
      ctx.beginPath();
      ctx.arc(s * r * 0.48, r * 0.08, 1.8, 0, TAU);
      ctx.fill();
    }
  }

  function drawRailTower(def, pad, t, tower) {
    var lvl = tower.level || 1;
    var recoil = (tower.flash || 0) * pad.r * 0.12;
    var top = -pad.r - 12 - lvl * 1.6 + recoil;
    ctx.fillStyle = def.color;
    ctx.globalAlpha = 0.94;
    for (var s = -1; s <= 1; s += 2) {
      roundRect(s * 3.4 - 1.2, top, 2.4, pad.r + 10 - recoil, 1.2);
      ctx.fill();
    }
    ctx.globalAlpha = 0.55;
    ctx.strokeStyle = def.color;
    ctx.lineWidth = 1.6;
    for (var k = 0; k < 3; k++) {
      var yy = top + 5 + k * pad.r * 0.26;
      ctx.beginPath();
      ctx.moveTo(-4.2, yy);
      ctx.lineTo(4.2, yy);
      ctx.stroke();
    }
    ctx.globalAlpha = 0.85;
    ctx.fillStyle = '#e8e0ff';
    ctx.beginPath();
    ctx.arc(0, -pad.r * 0.34, 2.2, 0, TAU);
    ctx.fill();
    ctx.globalAlpha = 1;
    muzzleGlow(0, top, 2, '#e8e0ff');
  }

  function towerFigure(def, pad, t, tower) {
    switch (tower.type) {
      case 'pulse':
      case 'sentry':
        drawBarrelTower(def, pad, tower);
        break;
      case 'cryo':
      case 'nova':
        drawCryo(def, pad, t);
        break;
      case 'tesla':
        drawTesla(def, pad, t);
        break;
      case 'shotgun':
        drawShotgunTower(def, pad, tower);
        break;
      case 'sniper':
        drawSniperTower(def, pad, tower);
        break;
      case 'flame':
        drawNozzleTower(def, pad, t, tower);
        break;
      case 'mortar':
        drawDishTower(def, pad, t, tower);
        break;
      case 'gatling':
        drawGatlingTower(def, pad, t, tower);
        break;
      case 'venom':
      case 'singularity':
        drawOrbTower(def, pad, t, tower);
        break;
      case 'laser':
        drawPrismTower(def, pad, t, tower);
        break;
      case 'bank':
        drawBankTower(def, pad, t, tower);
        break;
      case 'amp':
        drawAmpTower(def, pad, t, tower);
        break;
      case 'rail':
        drawRailTower(def, pad, t, tower);
        break;
      default:
        drawBarrelTower(def, pad, tower);
    }
  }

  function drawTowerRange(tower, types) {
    var isAmp = tower.type === 'amp';
    var range = isAmp && L.ampAuraRadius
      ? L.ampAuraRadius(tower)
      : (L.towerRange ? L.towerRange(tower) : 0);
    if (!(range > 0)) return;
    var auraCol = types[tower.type] ? types[tower.type].color : '#7de8ff';
    ctx.save();
    ctx.globalAlpha = isAmp ? 0.05 : 0.1;
    ctx.fillStyle = auraCol;
    ctx.beginPath();
    ctx.arc(tower.x, tower.y, range, 0, TAU);
    ctx.fill();
    ctx.globalAlpha = isAmp ? 0.16 : 0.4;
    ctx.strokeStyle = auraCol;
    ctx.lineWidth = isAmp ? 0.9 : 1.1;
    ctx.setLineDash([5, 8]);
    ctx.beginPath();
    ctx.arc(tower.x, tower.y, range, 0, TAU);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
  }

  function drawTowerFigure(tower, t, types) {
    var def = types[tower.type] || { color: '#7de8ff', name: 'БАШНЯ' };
    var stats = L.towerStats ? L.towerStats(tower) : { cd: 1, dmg: 1 };
    var lvl = tower.level || 1;
    var pad = { x: tower.x, y: tower.y, r: L.towerPadRadius() };

    ctx.save();

    // Гнездо.
    ctx.beginPath();
    ctx.arc(pad.x, pad.y, pad.r, 0, TAU);
    ctx.fillStyle = 'rgba(7,24,40,.9)';
    ctx.fill();
    ctx.strokeStyle = def.color;
    ctx.globalAlpha = 0.72;
    ctx.lineWidth = 1.4;
    ctx.stroke();

    ctx.globalAlpha = 0.45;
    ctx.beginPath();
    ctx.arc(pad.x, pad.y, pad.r * 0.66, 0, TAU);
    ctx.strokeStyle = def.color;
    ctx.lineWidth = 1;
    ctx.stroke();

    // Башня смотрит в сторону цели.
    ctx.save();
    ctx.translate(pad.x, pad.y);
    ctx.rotate((tower.aim || -Math.PI / 2) + Math.PI / 2);
    ctx.globalCompositeOperation = 'lighter';
    towerFigure(def, pad, t, tower);
    ctx.restore();

    // Кольцо перезарядки: ровно по фактическому кулдауну башни.
    var cdTotal = Math.max(0.01, stats.cd || 0.01);
    var ready = 1 - Math.max(0, Math.min(1, (tower.cd || 0) / cdTotal));
    ctx.globalAlpha = 0.75;
    ctx.strokeStyle = def.color;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(pad.x, pad.y, pad.r + 3.5, -Math.PI / 2, -Math.PI / 2 + TAU * ready);
    ctx.stroke();

    // Пипсы уровня.
    for (var p = 0; p < 3; p++) {
      ctx.globalAlpha = p < lvl ? 1 : 0.22;
      ctx.fillStyle = p < lvl ? (lvl >= 3 ? '#ffcf5c' : def.color) : 'rgba(164,139,255,.7)';
      ctx.beginPath();
      ctx.arc(pad.x + (p - 1) * 6, pad.y + pad.r + 7, 1.7, 0, TAU);
      ctx.fill();
    }

    ctx.restore();
  }

  function drawTowers(t) {
    var g = L.game;
    if (g.state === 'menu' || g.state === 'over') return;

    var types = L.towerTypes || {};
    var list = g.towers || [];
    var padR = L.towerPadRadius ? L.towerPadRadius() : 16;

    // Аура/радиус выбранной турели.
    for (var i = 0; i < list.length; i++) {
      if (g.selected === list[i].slot) drawTowerRange(list[i], types);
    }

    for (var j = 0; j < list.length; j++) {
      var tower = list[j];
      drawTowerFigure(tower, t, types);
      if (g.selected === tower.slot) {
        ctx.save();
        ctx.globalAlpha = 0.95;
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(tower.x, tower.y, padR, 0, TAU);
        ctx.stroke();
        ctx.restore();
      }
    }

    if (!list.length && g.elapsed < 20) {
      ctx.save();
      ctx.globalAlpha = 0.72 + Math.sin(t * 3) * 0.12;
      ctx.fillStyle = '#8df0ff';
      ctx.font = '700 9px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('ТАП ПО СВОБОДНОМУ МЕСТУ · ВЫБЕРИ БАШНЮ', L.W / 2, (L.fieldTop || 80) + 26);
      ctx.restore();
    }
  }

  function drawPlaceTag(x, y, text) {
    ctx.save();
    ctx.font = '700 8px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    var w = ctx.measureText(text).width + 12;
    var bx = L.clamp(x - w / 2, 4, Math.max(4, L.W - 4 - w));
    var by = Math.min(L.H - 18, y - 8);
    ctx.fillStyle = 'rgba(4,10,22,.86)';
    roundRect(bx, by, w, 16, 5);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,77,141,.5)';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = '#ff9dbb';
    ctx.fillText(text, bx + w / 2, by + 8);
    ctx.restore();
  }

  function drawGhost(x, y, info, strong, t) {
    var r = L.towerPadRadius();
    ctx.save();
    // Подсветка квадратной ячейки невидимой сетки, в которую встанет турель.
    // Саму сетку не рисуем — только ячейку под курсором/выбранную точку.
    var gr = L.towerGrid ? L.towerGrid() : null;
    if (gr && gr.S > 0) {
      var half = gr.S * 0.5 - 1.5;
      ctx.globalAlpha = strong ? 0.85 : 0.5;
      ctx.fillStyle = info.ok ? 'rgba(92,255,192,.07)' : 'rgba(255,77,141,.06)';
      ctx.strokeStyle = info.ok ? 'rgba(92,255,192,.7)' : 'rgba(255,77,141,.55)';
      ctx.lineWidth = 1.2;
      roundRect(x - half, y - half, half * 2, half * 2, Math.min(7, gr.S * 0.18));
      ctx.fill();
      ctx.stroke();
    }
    if (info.ok) {
      ctx.globalAlpha = strong ? 0.95 : 0.62;
      ctx.fillStyle = 'rgba(92,255,192,.14)';
      ctx.beginPath();
      ctx.arc(x, y, r, 0, TAU);
      ctx.fill();
      ctx.strokeStyle = '#5cffc0';
      ctx.lineWidth = strong ? 2.2 : 1.5;
      ctx.setLineDash([5, 5]);
      ctx.lineDashOffset = strong ? -t * 16 : 0;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, TAU);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.lineDashOffset = 0;
      ctx.globalAlpha = strong ? 0.55 : 0.34;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(x, y, r * 0.62, 0, TAU);
      ctx.stroke();
      ctx.globalAlpha = strong ? 0.95 : 0.7;
      ctx.fillStyle = '#5cffc0';
      ctx.font = '700 ' + Math.max(12, Math.round(r * 0.95)) + 'px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('+', x, y);
      if (strong) {
        ctx.globalAlpha = 0.3 + 0.16 * Math.sin(t * 4);
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.arc(x, y, r + 5 + Math.sin(t * 4) * 1.6, 0, TAU);
        ctx.stroke();
      }
    } else {
      ctx.globalAlpha = strong ? 0.95 : 0.72;
      ctx.fillStyle = 'rgba(255,77,141,.16)';
      ctx.beginPath();
      ctx.arc(x, y, r, 0, TAU);
      ctx.fill();
      ctx.strokeStyle = '#ff4d8d';
      ctx.lineWidth = strong ? 2.2 : 1.5;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.arc(x, y, r, 0, TAU);
      ctx.stroke();
      ctx.setLineDash([]);
      var k = r * 0.4;
      ctx.beginPath();
      ctx.moveTo(x - k, y - k);
      ctx.lineTo(x + k, y + k);
      ctx.moveTo(x + k, y - k);
      ctx.lineTo(x - k, y + k);
      ctx.stroke();
      if (info.label) drawPlaceTag(x, y + r + 14, info.label);
    }
    ctx.restore();
  }

  function drawPlacement(t) {
    var g = L.game;
    if (g.state !== 'playing') return;
    var top = L.fieldTop != null ? L.fieldTop : 80;
    var inField = L.pointer && L.pointer.active &&
      L.pointer.x >= 0 && L.pointer.x <= L.W &&
      L.pointer.y >= top - 20 && L.pointer.y <= L.damageY + 4;
    var showBounds = !!(g.place || inField || (g.deny && g.deny.t > 0));
    if (!showBounds) return;

    var r = L.towerPadRadius();
    var list = g.towers || [];
    var pulse = 0.55 + 0.25 * Math.sin(t * 3.2);

    ctx.save();

    // Границы уже стоящих турелей — сюда нельзя ставить новые.
    for (var i = 0; i < list.length; i++) {
      var tw = list[i];
      ctx.globalAlpha = pulse * 0.55;
      ctx.strokeStyle = 'rgba(125,232,255,.8)';
      ctx.lineWidth = 1.2;
      ctx.setLineDash([3, 5]);
      ctx.beginPath();
      ctx.arc(tw.x, tw.y, r + 2, 0, TAU);
      ctx.stroke();
    }
    ctx.setLineDash([]);

    // Призрак под курсором (мышь/трекпад).
    if (inField) {
      var overData = L.pickDataAt && L.pickDataAt(L.pointer.x, L.pointer.y);
      var overTower = L.padIndexAt && L.padIndexAt(L.pointer.x, L.pointer.y) >= 0;
      if (!overData && !overTower) {
        var snap = L.snapPlace ? L.snapPlace(L.pointer.x, L.pointer.y) : { x: L.pointer.x, y: L.pointer.y, info: L.placeInfo(L.pointer.x, L.pointer.y) };
        var dx = g.place ? snap.x - g.place.x : 100;
        var dy = g.place ? snap.y - g.place.y : 100;
        if (!g.place || dx * dx + dy * dy > 144) {
          drawGhost(snap.x, snap.y, snap.info, false, t);
        }
      }
    }

    // Выбранная точка под будущую турель.
    if (g.place) {
      drawGhost(g.place.x, g.place.y, L.placeInfo(g.place.x, g.place.y), true, t);
    }

    // Вспышка отказа: тап пришёлся на конвейер, турель или край поля.
    if (g.deny && g.deny.t > 0) {
      var d = g.deny;
      var kk = 1 - d.t;
      ctx.globalAlpha = Math.min(1, d.t) * 0.85;
      ctx.strokeStyle = '#ff4d8d';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(d.x, d.y, r * (1 + kk * 0.9), 0, TAU);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(d.x - r * 0.4, d.y - r * 0.4);
      ctx.lineTo(d.x + r * 0.4, d.y + r * 0.4);
      ctx.moveTo(d.x + r * 0.4, d.y - r * 0.4);
      ctx.lineTo(d.x - r * 0.4, d.y + r * 0.4);
      ctx.stroke();
      if (d.reason) drawPlaceTag(d.x, d.y + r + 14, d.reason);
    }

    ctx.restore();
  }


  /* ── frame ─────────────────────────────────────────────────────────────── */

  L.draw = function (t) {
    var W = L.W, H = L.H, g = L.game;

    ctx.clearRect(0, 0, W, H);
    drawBackground(t);
    drawScenery(t);
    drawTrack(t);

    ctx.save();
    if (g.shake > 0.1 && !L.REDUCED) {
      var amp = Math.min(14, g.shake);
      ctx.translate(L.rand(-amp, amp), L.rand(-amp, amp));
      ctx.rotate(L.rand(-0.002, 0.002));
    }

    drawFirewall(t);
    drawEventHints(t);
    drawShards(t);
    drawTowers(t);
    drawPlacement(t);
    drawShots();
    drawParticles();
    drawBolts();
    drawTexts();
    drawRipples();
    drawDrone(t);

    ctx.restore();
  };
})();

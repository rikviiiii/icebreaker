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

  /* ── firewall + server deck ────────────────────────────────────────────── */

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

    // Аура босса.
    if (s.kind === 'boss') {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      var aura = ctx.createRadialGradient(s.x, s.y, s.r * 0.3, s.x, s.y, s.r * 1.7);
      aura.addColorStop(0, 'rgba(164,139,255,.16)');
      aura.addColorStop(1, 'rgba(164,139,255,0)');
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r * 1.7, 0, TAU);
      ctx.fill();
      ctx.restore();
    }

    ctx.save();
    ctx.translate(s.x, s.y);
    ctx.rotate(s.rot);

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
    }

    // Кольцо-подсказка «кликни меня».
    if (!s.deflected && s.kind !== 'boss') {
      ctx.save();
      ctx.globalAlpha = 0.1 + Math.sin(t * 3 + s.x * 0.01) * 0.03;
      ctx.strokeStyle = col.glow;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r * 1.32, 0, TAU);
      ctx.stroke();
      ctx.restore();
    }

    // Полоска HP босса.
    if (s.kind === 'boss') {
      var total = s.maxHp;
      var pips = 9;
      var spacing = 10;
      var startX = s.x - ((pips - 1) * spacing) / 2;
      var py = s.y - s.r - 18;

      ctx.save();
      ctx.textAlign = 'center';
      ctx.font = '700 9px "JetBrains Mono", monospace';
      ctx.fillStyle = 'rgba(201,186,255,.9)';
      ctx.fillText('АЙСБЕРГ', s.x, py - 8);

      for (var i = 0; i < pips; i++) {
        var filled = i < Math.max(0, s.hp);
        ctx.fillStyle = filled ? 'rgba(201,186,255,.95)' : 'rgba(164,139,255,.18)';
        ctx.save();
        ctx.translate(startX + i * spacing, py + 4);
        ctx.rotate(Math.PI / 4);
        ctx.fillRect(-2.5, -2.5, 5, 5);
        ctx.restore();
      }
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

  function drawPointer(t) {
    if (!L.pointer.active || L.game.state !== 'playing') return;
    var p = L.pointer;
    var r = 13 + Math.sin(t * 5) * 1.5;

    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = 'rgba(125,232,255,.42)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, TAU);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(125,232,255,.6)';
    ctx.beginPath();
    ctx.moveTo(-2, 0);
    ctx.lineTo(2, 0);
    ctx.moveTo(0, -2);
    ctx.lineTo(0, 2);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(92,255,192,.22)';
    for (var i = 0; i < 4; i++) {
      var a = i * Math.PI / 2 + Math.PI / 4;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * (r - 4), Math.sin(a) * (r - 4));
      ctx.lineTo(Math.cos(a) * (r + 5), Math.sin(a) * (r + 5));
      ctx.stroke();
    }
    ctx.restore();
  }

  /* ── frame ─────────────────────────────────────────────────────────────── */

  L.draw = function (t) {
    var W = L.W, H = L.H, g = L.game;

    ctx.clearRect(0, 0, W, H);
    drawBackground(t);

    ctx.save();
    if (g.shake > 0.1 && !L.REDUCED) {
      var amp = Math.min(14, g.shake);
      ctx.translate(L.rand(-amp, amp), L.rand(-amp, amp));
      ctx.rotate(L.rand(-0.002, 0.002));
    }

    drawFirewall(t);
    drawShards(t);
    drawParticles();
    drawTexts();
    drawRipples();
    drawPointer(t);

    ctx.restore();
  };
})();

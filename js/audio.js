/* ==========================================================================
   ЛЕДОКОЛ // audio engine
   Вся музыка и SFX синтезируются на лету через Web Audio API.
   Внешних аудиофайлов нет — проект остаётся полностью статическим.
   ========================================================================== */

(function () {
  'use strict';

  var STORAGE_KEY = 'ledokol.muted';

  function readMuted() {
    try {
      return window.localStorage.getItem(STORAGE_KEY) === '1';
    } catch (err) {
      return false;
    }
  }

  function writeMuted(value) {
    try {
      window.localStorage.setItem(STORAGE_KEY, value ? '1' : '0');
    } catch (err) { /* storage может быть недоступен */ }
  }

  var CHORDS = [
    [110.00, 164.81, 220.00, 261.63], // Am
    [87.31, 130.81, 174.61, 220.00],  // F
    [98.00, 146.83, 196.00, 246.94],  // G
    [130.81, 196.00, 261.63, 329.63]  // C
  ];

  var SCALE = [
    440.00, 523.25, 587.33, 659.25, 783.99, 880.00,
    1046.50, 1174.66
  ];

  function SoundEngine() {
    this.ctx = null;
    this.master = null;
    this.ambientGain = null;
    this.noiseBuffer = null;
    this.muted = readMuted();
    this.nextBeat = 0;
    this.beat = 0;
    this.padIndex = 0;
    this.timer = null;
    this.ready = false;
  }

  SoundEngine.prototype.init = function () {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') {
        this.ctx.resume();
      }
      return;
    }

    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;

    try {
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.muted ? 0 : 0.6;
      this.master.connect(this.ctx.destination);

      this.ambientGain = this.ctx.createGain();
      this.ambientGain.gain.value = 0.55;
      this.ambientGain.connect(this.master);

      this.noiseBuffer = this.makeNoiseBuffer();
      this.startAmbient();
      this.ready = true;
    } catch (err) {
      this.ctx = null;
      this.ready = false;
    }
  };

  SoundEngine.prototype.makeNoiseBuffer = function () {
    var length = Math.floor(this.ctx.sampleRate * 2);
    var buffer = this.ctx.createBuffer(1, length, this.ctx.sampleRate);
    var data = buffer.getChannelData(0);
    for (var i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    return buffer;
  };

  /* ── ambient ───────────────────────────────────────────────────────────── */

  SoundEngine.prototype.startAmbient = function () {
    var ctx = this.ctx;

    // Ветер / шум дата-центра.
    var wind = ctx.createBufferSource();
    wind.buffer = this.noiseBuffer;
    wind.loop = true;

    var windFilter = ctx.createBiquadFilter();
    windFilter.type = 'lowpass';
    windFilter.frequency.value = 360;
    windFilter.Q.value = 0.7;

    var windGain = ctx.createGain();
    windGain.gain.value = 0.045;

    wind.connect(windFilter);
    windFilter.connect(windGain);
    windGain.connect(this.ambientGain);
    wind.start();

    // Медленное дыхание фильтра.
    var lfo = ctx.createOscillator();
    var lfoGain = ctx.createGain();
    lfo.frequency.value = 0.05;
    lfoGain.gain.value = 140;
    lfo.connect(lfoGain);
    lfoGain.connect(windFilter.frequency);
    lfo.start();

    this.nextBeat = ctx.currentTime + 0.15;
    this.beat = 0;
    this.schedulePad(ctx.currentTime + 0.15);

    var self = this;
    this.timer = window.setInterval(function () {
      self.scheduler();
    }, 130);
  };

  SoundEngine.prototype.scheduler = function () {
    if (!this.ctx || this.ctx.state !== 'running') return;

    var horizon = this.ctx.currentTime + 0.65;
    var guard = 0;

    while (this.nextBeat < horizon && guard < 12) {
      this.playBeat(this.nextBeat, this.beat);
      this.nextBeat += 0.5;
      this.beat++;
      guard++;
    }
  };

  SoundEngine.prototype.playBeat = function (time, index) {
    // Разреженное арпеджио — «дыхание» зимнего сервера.
    if (index % 2 === 0 && Math.random() < 0.42) {
      var freq = SCALE[Math.floor(Math.random() * SCALE.length)];
      this.tone({
        freq: freq,
        dur: 1.4,
        type: 'triangle',
        vol: 0.022,
        attack: 0.02,
        time: time
      });
    }

    if (index % 8 === 4) {
      this.tone({
        freq: index % 16 === 4 ? 55 : 65.41,
        dur: 2.6,
        type: 'sine',
        vol: 0.032,
        attack: 0.3,
        time: time
      });
    }
  };

  SoundEngine.prototype.schedulePad = function (time) {
    var chord = CHORDS[this.padIndex % CHORDS.length];
    this.padIndex++;

    for (var i = 0; i < chord.length; i++) {
      for (var d = -1; d <= 1; d += 2) {
        this.padVoice(chord[i], time, 8.4, d * 5, 0.016);
      }
    }

    var self = this;
    window.setTimeout(function () {
      if (!self.ctx) return;
      self.schedulePad(self.ctx.currentTime + 0.05);
    }, 8000);
  };

  SoundEngine.prototype.padVoice = function (freq, time, dur, detune, vol) {
    var ctx = this.ctx;
    var osc = ctx.createOscillator();
    var gain = ctx.createGain();
    var filter = ctx.createBiquadFilter();

    osc.type = 'triangle';
    osc.frequency.value = freq;
    osc.detune.value = detune;

    filter.type = 'lowpass';
    filter.frequency.value = 900;
    filter.Q.value = 0.4;

    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.linearRampToValueAtTime(vol, time + 2.2);
    gain.gain.linearRampToValueAtTime(0.0001, time + dur);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.ambientGain);

    osc.start(time);
    osc.stop(time + dur + 0.1);
  };

  /* ── primitive voices ──────────────────────────────────────────────────── */

  SoundEngine.prototype.tone = function (opts) {
    if (!this.ctx) return;
    var ctx = this.ctx;
    var t0 = (opts.time || ctx.currentTime) + (opts.delay || 0);
    var dur = opts.dur || 0.15;
    var vol = opts.vol || 0.1;

    var osc = ctx.createOscillator();
    var gain = ctx.createGain();

    osc.type = opts.type || 'sine';
    osc.frequency.setValueAtTime(Math.max(20, opts.freq || 440), t0);
    if (opts.freq2) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, opts.freq2), t0 + dur);
    }
    if (opts.detune) osc.detune.value = opts.detune;

    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol), t0 + (opts.attack || 0.006));
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);

    osc.connect(gain);
    gain.connect(this.master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.03);
  };

  SoundEngine.prototype.noise = function (opts) {
    if (!this.ctx) return;
    var ctx = this.ctx;
    var t0 = (opts.time || ctx.currentTime) + (opts.delay || 0);
    var dur = opts.dur || 0.15;

    var src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    src.loop = true;

    var filter = ctx.createBiquadFilter();
    filter.type = opts.filter || 'bandpass';
    filter.frequency.setValueAtTime(opts.freq || 1200, t0);
    if (opts.freq2) {
      filter.frequency.exponentialRampToValueAtTime(Math.max(40, opts.freq2), t0 + dur);
    }
    filter.Q.value = opts.q || 0.9;

    var gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, opts.vol || 0.08), t0 + (opts.attack || 0.005));
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.master);
    src.start(t0);
    src.stop(t0 + dur + 0.03);
  };

  /* ── game SFX ──────────────────────────────────────────────────────────── */

  SoundEngine.prototype.patch = function () {
    this.tone({ freq: 520, freq2: 960, dur: 0.09, type: 'square', vol: 0.055 });
    this.tone({ freq: 1560, dur: 0.05, type: 'sine', vol: 0.035, delay: 0.02 });
  };

  SoundEngine.prototype.crack = function () {
    this.noise({ dur: 0.07, vol: 0.06, freq: 2400, q: 1.4, filter: 'highpass' });
  };

  SoundEngine.prototype.shatter = function (combo) {
    var step = Math.min(combo || 1, 14);
    this.noise({ dur: 0.16, vol: 0.075, freq: 1200 + step * 90, q: 1.1 });
    this.tone({
      freq: 300 + step * 55,
      freq2: 600 + step * 80,
      dur: 0.12,
      type: 'triangle',
      vol: 0.06
    });
    this.tone({
      freq: 900 + step * 60,
      dur: 0.16,
      type: 'sine',
      vol: 0.035,
      delay: 0.03
    });
  };

  SoundEngine.prototype.escape = function () {
    this.tone({ freq: 780, freq2: 1320, dur: 0.11, type: 'sine', vol: 0.03 });
  };

  SoundEngine.prototype.data = function () {
    this.tone({ freq: 880, dur: 0.09, type: 'sine', vol: 0.06 });
    this.tone({ freq: 1318.5, dur: 0.14, type: 'sine', vol: 0.05, delay: 0.07 });
  };

  SoundEngine.prototype.damage = function () {
    this.tone({ freq: 150, freq2: 48, dur: 0.34, type: 'sawtooth', vol: 0.11 });
    this.noise({ dur: 0.3, vol: 0.1, freq: 300, freq2: 90, q: 0.7, filter: 'lowpass' });
  };

  SoundEngine.prototype.wave = function () {
    this.tone({ freq: 440, dur: 0.1, type: 'triangle', vol: 0.06 });
    this.tone({ freq: 659.25, dur: 0.16, type: 'triangle', vol: 0.06, delay: 0.1 });
  };

  SoundEngine.prototype.boss = function () {
    this.tone({ freq: 82, freq2: 54, dur: 0.9, type: 'sawtooth', vol: 0.09 });
    this.noise({ dur: 0.8, vol: 0.07, freq: 240, freq2: 80, filter: 'lowpass' });
  };

  SoundEngine.prototype.ultimate = function () {
    if (!this.ctx) return;
    this.noise({ dur: 0.7, vol: 0.12, freq: 900, freq2: 3200, q: 0.8 });
    this.tone({ freq: 220, freq2: 880, dur: 0.55, type: 'sawtooth', vol: 0.06 });
    this.tone({ freq: 440, dur: 0.5, type: 'triangle', vol: 0.06, delay: 0.1 });
    this.tone({ freq: 659.25, dur: 0.7, type: 'sine', vol: 0.05, delay: 0.16 });
  };

  SoundEngine.prototype.gameOver = function () {
    var self = this;
    [330, 261.63, 196, 130.81].forEach(function (freq, i) {
      self.tone({ freq: freq, dur: 0.5, type: 'triangle', vol: 0.07, delay: i * 0.17 });
    });
    this.noise({ dur: 0.9, vol: 0.05, freq: 500, freq2: 100, filter: 'lowpass', delay: 0.1 });
  };

  SoundEngine.prototype.click = function () {
    this.tone({ freq: 620, dur: 0.04, type: 'square', vol: 0.035 });
  };

  /* ── mute ──────────────────────────────────────────────────────────────── */

  SoundEngine.prototype.setMuted = function (value) {
    this.muted = !!value;
    writeMuted(this.muted);
    if (this.master && this.ctx) {
      var now = this.ctx.currentTime;
      this.master.gain.cancelScheduledValues(now);
      this.master.gain.setTargetAtTime(this.muted ? 0 : 0.6, now, 0.04);
    }
  };

  SoundEngine.prototype.toggleMuted = function () {
    this.setMuted(!this.muted);
    return this.muted;
  };

  window.SoundEngine = SoundEngine;
})();

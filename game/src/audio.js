// SKYWEAVE synthesized audio: zero audio files, all WebAudio.
// Engine hum follows speed; a closed loop plays a rising arpeggio
// whose length grows with the number of stars captured.
(function (root) {
  'use strict';
  var ctx = null, master = null, engine = null, engineGain = null;
  var muted = false;

  function ensure() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return true; }
    var AC = root.AudioContext || root.webkitAudioContext;
    if (!AC) return false;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = muted ? 0 : 0.5;
    master.connect(ctx.destination);
    return true;
  }

  function tone(freq, dur, type, vol, slideTo, delay) {
    if (!ensure()) return;
    var t0 = ctx.currentTime + (delay || 0);
    var o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type || 'sine';
    o.frequency.setValueAtTime(freq, t0);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    g.gain.setValueAtTime(0, t0);
    g.gain.linearRampToValueAtTime(vol || 0.2, t0 + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g); g.connect(master);
    o.start(t0); o.stop(t0 + dur + 0.05);
  }

  function noise(dur, vol, freq) {
    if (!ensure()) return;
    var n = Math.floor(ctx.sampleRate * dur);
    var buf = ctx.createBuffer(1, n, ctx.sampleRate);
    var ch = buf.getChannelData(0);
    for (var i = 0; i < n; i++) ch[i] = (Math.random() * 2 - 1) * (1 - i / n);
    var src = ctx.createBufferSource(); src.buffer = buf;
    var f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = freq || 900;
    var g = ctx.createGain(); g.gain.value = vol || 0.25;
    src.connect(f); f.connect(g); g.connect(master);
    src.start();
  }

  var api = {
    unlock: function () { ensure(); },
    setMuted: function (m) {
      muted = m;
      if (master) master.gain.value = m ? 0 : 0.5;
    },
    isMuted: function () { return muted; },
    engineStart: function () {
      if (!ensure() || engine) return;
      engine = ctx.createOscillator();
      engine.type = 'sawtooth';
      engine.frequency.value = 72;
      var f = ctx.createBiquadFilter();
      f.type = 'lowpass'; f.frequency.value = 420;
      engineGain = ctx.createGain(); engineGain.gain.value = 0.045;
      engine.connect(f); f.connect(engineGain); engineGain.connect(master);
      engine.start();
    },
    engineSet: function (speed01, slowmo) {
      if (!engine) return;
      var f = 62 + speed01 * 58;
      engine.frequency.setTargetAtTime(slowmo ? f * 0.55 : f, ctx.currentTime, 0.08);
    },
    engineStop: function () {
      if (!engine) return;
      try { engine.stop(); } catch (e) { /* already stopped */ }
      engine = null; engineGain = null;
    },
    loopClosed: function (stars, combo) {
      var base = 440 * Math.pow(2, Math.min(combo, 8) / 12);
      var notes = [1, 1.25, 1.5, 2, 2.5, 3];
      var count = Math.min(notes.length, 3 + stars);
      for (var i = 0; i < count; i++) {
        tone(base * notes[i], 0.34, 'sine', 0.22, null, i * 0.055);
        tone(base * notes[i] * 2, 0.2, 'triangle', 0.06, null, i * 0.055);
      }
      noise(0.25, 0.05, 3200);
    },
    star: function () { tone(1180, 0.16, 'sine', 0.14, 1760); },
    ring: function (perfect) {
      tone(perfect ? 880 : 660, 0.3, 'triangle', 0.2, perfect ? 1320 : 880);
      if (perfect) tone(1760, 0.4, 'sine', 0.14, null, 0.08);
    },
    hit: function () { noise(0.35, 0.3, 700); tone(140, 0.35, 'sawtooth', 0.16, 60); },
    ui: function () { tone(720, 0.09, 'triangle', 0.12, 960); },
    over: function () {
      [523, 659, 784, 1046].forEach(function (f, i) {
        tone(f, 0.42, 'triangle', 0.18, null, i * 0.13);
      });
    },
  };
  root.SkyAudio = api;
})(window);

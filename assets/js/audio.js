/* ============================================================
   audio.js — 《时间列车》声音引擎
   ------------------------------------------------------------
   · BGM：巴赫《G 弦上的咏叹调》(assets/audio/bach-bed.mp3 裁剪版 2.6MB，
           加载失败自动回退到完整录音 assets/audio/bach.mp3)
   · 氛围音：每一站一组持续音色，切站时交叉淡化
   · 动作音效：拆信封 / 出车票 / 水瓶 / 碰杯 / 擦窗 / 推唱片 /
               符纸 / 划火柴 / 吹灭 / 烛灭 / 贺卡弹出 …
               全部用 Web Audio 实时合成，不需要任何额外音频文件
   · 默认静音：点「声音」按钮才创建 AudioContext
   · 任何环节失败都静默降级，绝不影响页面流程
   ============================================================ */
(function () {
  if (window.__TT_AUDIO_READY) return;
  window.__TT_AUDIO_READY = true;

  var TT = window.TT = window.TT || {};
  var CFG = TT.CONFIG || {};
  var doc = document;
  var AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;                       /* 浏览器不支持 → 交回原来的 <audio> 方案 */

  var A = {
    on: false, ctx: null, master: null, sfxBus: null,
    loopBuf: null, introBuf: null, loopSrc: null, introSrc: null,
    loopGain: null, introGain: null,
    amb: null, ambKey: '', scene: '',
    noise: {}, crackleBuf: null, loading: false, mobile: false,
    vol: { master: 0.9, bgm: 0.26, amb: 0.16, sfx: 0.5 }
  };

  A.mobile = (navigator.maxTouchPoints || 0) > 0 || (window.innerWidth || 0) < 860;
  try {
    var vc = (CFG.audio && CFG.audio.volume) || {};
    ['master', 'bgm', 'amb', 'sfx'].forEach(function (k) {
      if (typeof vc[k] === 'number') A.vol[k] = vc[k];
    });
  } catch (e) {}
  if (A.mobile) { A.vol.bgm *= 0.78; A.vol.amb *= 0.75; A.vol.sfx *= 0.85; }

  function say(msg) {
    try { if (TT.App && TT.App.toast) TT.App.toast(msg); } catch (e) {}
  }
  function ctx() {
    if (A.ctx) return A.ctx;
    try {
      A.ctx = new AC();
      A.master = A.ctx.createGain();
      A.master.gain.value = 0.0001;
      A.master.connect(A.ctx.destination);
      A.sfxBus = A.ctx.createGain();
      A.sfxBus.gain.value = 1;
      A.sfxBus.connect(A.master);
    } catch (e) { A.ctx = null; }
    return A.ctx;
  }
  function now() { return A.ctx ? A.ctx.currentTime : 0; }

  function makeNoise(kind) {
    var c = ctx(); if (!c) return null;
    var len = Math.floor(c.sampleRate * 3);
    var buf = c.createBuffer(1, len, c.sampleRate);
    var d = buf.getChannelData(0), i;
    if (kind === 'brown') {
      var last = 0;
      for (i = 0; i < len; i++) { var w = Math.random() * 2 - 1; last = (last + 0.02 * w) / 1.02; d[i] = last * 3.2; }
    } else if (kind === 'pink') {
      var b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
      for (i = 0; i < len; i++) {
        var w2 = Math.random() * 2 - 1;
        b0 = 0.99886 * b0 + w2 * 0.0555179; b1 = 0.99332 * b1 + w2 * 0.0750759;
        b2 = 0.96900 * b2 + w2 * 0.1538520; b3 = 0.86650 * b3 + w2 * 0.3104856;
        b4 = 0.55000 * b4 + w2 * 0.5329522; b5 = -0.7616 * b5 - w2 * 0.0168980;
        d[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w2 * 0.5362) * 0.11; b6 = w2 * 0.115926;
      }
    } else {
      for (i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    }
    return buf;
  }
  function noise(kind) {
    if (!A.noise[kind]) A.noise[kind] = makeNoise(kind);
    return A.noise[kind];
  }

  function bed(out, o) {
    var c = ctx(); if (!c) return null;
    var src = c.createBufferSource();
    src.buffer = noise(o.kind || 'white'); src.loop = true;
    var f = c.createBiquadFilter();
    f.type = o.filter || 'bandpass';
    f.frequency.value = o.freq || 800;
    f.Q.value = o.q == null ? 0.7 : o.q;
    var g = c.createGain();
    g.gain.value = o.gain == null ? 0.3 : o.gain;
    src.connect(f); f.connect(g); g.connect(out);
    var lfos = [];
    if (o.lfo) {
      var lo = c.createOscillator(); lo.type = 'sine'; lo.frequency.value = o.lfo;
      var lg = c.createGain(); lg.gain.value = (o.depth == null ? 0.4 : o.depth) * g.gain.value;
      lo.connect(lg); lg.connect(g.gain); lo.start(); lfos.push(lo);
    }
    if (o.lfoFreq) {
      var lo2 = c.createOscillator(); lo2.type = 'sine'; lo2.frequency.value = o.lfoFreq;
      var lg2 = c.createGain(); lg2.gain.value = o.lfoDepth || 200;
      lo2.connect(lg2); lg2.connect(f.frequency); lo2.start(); lfos.push(lo2);
    }
    src.start();
    return { stop: function () { try { src.stop(); } catch (e) {} lfos.forEach(function (l) { try { l.stop(); } catch (e) {} }); } };
  }
  function hum(out, freq, gain, type) {
    var c = ctx(); if (!c) return null;
    var o = c.createOscillator(); o.type = type || 'sine'; o.frequency.value = freq;
    var g = c.createGain(); g.gain.value = gain;
    o.connect(g); g.connect(out); o.start();
    return { stop: function () { try { o.stop(); } catch (e) {} } };
  }
  function crackleBuffer() {
    var c = ctx(); if (!c) return null;
    if (A.crackleBuf) return A.crackleBuf;
    var len = Math.floor(c.sampleRate * 4);
    var b = c.createBuffer(1, len, c.sampleRate);
    var d = b.getChannelData(0), i;
    for (i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * 0.03;
    for (var k = 0; k < 170; k++) {
      var pos = Math.floor(Math.random() * len);
      var amp = 0.18 + Math.random() * 0.45;
      var dec = 0.0006 + Math.random() * 0.0024;
      for (var j = 0; j < 300; j++) {
        var idx = pos + j; if (idx >= len) break;
        d[idx] += amp * Math.exp(-j * dec) * (Math.random() * 2 - 1);
      }
    }
    A.crackleBuf = b; return b;
  }
  function crackle(out, gain) {
    var c = ctx(); if (!c) return null;
    var src = c.createBufferSource(); src.buffer = crackleBuffer(); src.loop = true;
    var g = c.createGain(); g.gain.value = gain;
    src.connect(g); g.connect(out); src.start();
    return { stop: function () { try { src.stop(); } catch (e) {} } };
  }
  function insects(out, gain) {
    var c = ctx(); if (!c) return null;
    var src = c.createBufferSource(); src.buffer = noise('white'); src.loop = true;
    var f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 5200; f.Q.value = 7;
    var g = c.createGain(); g.gain.value = gain;
    var am = c.createOscillator(); am.type = 'sine'; am.frequency.value = 24;
    var amg = c.createGain(); amg.gain.value = gain * 0.8;
    am.connect(amg); amg.connect(g.gain);
    src.connect(f); f.connect(g); g.connect(out);
    src.start(); am.start();
    return { stop: function () { try { src.stop(); am.stop(); } catch (e) {} } };
  }
  function sea(out, gain) {
    var nodes = [];
    nodes.push(bed(out, { kind: 'brown', filter: 'lowpass', freq: 420, q: 0.6, gain: gain, lfo: 0.075, depth: 0.5, lfoFreq: 0.075, lfoDepth: 190 }));
    nodes.push(bed(out, { kind: 'white', filter: 'bandpass', freq: 2600, q: 0.5, gain: gain * 0.22, lfo: 0.06, depth: 0.6 }));
    return { stop: function () { nodes.forEach(function (n) { if (n) n.stop(); }); } };
  }
  function trainBed(out, gain) {
    var c = ctx(); if (!c) return null;
    var nodes = [];
    nodes.push(bed(out, { kind: 'brown', filter: 'lowpass', freq: 170, q: 0.8, gain: gain, lfo: 0.11, depth: 0.4 }));
    var timer = null;
    function clack() {
      if (!A.on) return;
      var cc = ctx(); if (!cc) return;
      var s = cc.createBufferSource(); s.buffer = noise('white');
      var f = cc.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 1100; f.Q.value = 2.4;
      var g = cc.createGain();
      var t = cc.currentTime;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(gain * 0.22, t + 0.008);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.1);
      s.connect(f); f.connect(g); g.connect(out);
      s.start(t, Math.random() * 2); s.stop(t + 0.14);
    }
    timer = setInterval(clack, 1750);
    return { stop: function () { if (timer) clearInterval(timer); nodes.forEach(function (n) { if (n) n.stop(); }); } };
  }

  function burst(dur, peak, filter, freq, q, dest) {
    var c = ctx(); if (!c) return;
    var s = c.createBufferSource(); s.buffer = noise('white');
    var f = c.createBiquadFilter();
    f.type = filter || 'bandpass'; f.frequency.value = freq || 1500; f.Q.value = q == null ? 1 : q;
    var g = c.createGain();
    var t = c.currentTime;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f); f.connect(g); g.connect(dest || A.sfxBus);
    s.start(t, Math.random() * 2); s.stop(t + dur + 0.05);
    return { src: s, filter: f, gain: g, t: t };
  }
  function tone(freq, dur, peak, type, dest, freq2) {
    var c = ctx(); if (!c) return;
    var o = c.createOscillator(); o.type = type || 'sine'; o.frequency.value = freq;
    var g = c.createGain();
    var t = c.currentTime;
    if (freq2) o.frequency.exponentialRampToValueAtTime(freq2, t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(dest || A.sfxBus);
    o.start(t); o.stop(t + dur + 0.05);
    return { osc: o, gain: g };
  }
  function bell(base, dur, peak) {
    tone(base, dur || 2.4, (peak || 0.16) * 0.9, 'sine');
    tone(base * 2.0, (dur || 2.4) * 0.62, (peak || 0.16) * 0.42, 'sine');
    tone(base * 2.99, (dur || 2.4) * 0.38, (peak || 0.16) * 0.2, 'sine');
  }
  function paper(peak, delay) {
    setTimeout(function () { burst(0.3, peak, 'highpass', 2600, 0.7); }, delay || 0);
    setTimeout(function () { burst(0.18, peak * 0.6, 'highpass', 3600, 0.7); }, (delay || 0) + 110);
  }
  function whistle(dur, f1, f2, peak) {
    tone(f1, dur || 0.9, peak || 0.15, 'sine', null, f2);
    tone(f1 * 1.5, dur || 0.9, (peak || 0.15) * 0.5, 'sine');
  }
  function breath() {
    var c = ctx(); if (!c) return;
    var s = c.createBufferSource(); s.buffer = noise('white');
    var f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 1100; f.Q.value = 0.6;
    var g = c.createGain();
    var t = c.currentTime;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(0.13, t + 0.12);
    g.gain.linearRampToValueAtTime(0.05, t + 0.55);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.9);
    s.connect(f); f.connect(g); g.connect(A.sfxBus);
    s.start(t); s.stop(t + 1);
  }

  var SFX = {
    'envelope-open': function () { paper(0.26, 0); },
    'board-train': function () { whistle(0.9, 620, 900, 0.14); burst(0.7, 0.09, 'lowpass', 900, 0.7); },
    'flower-touch': function () { burst(0.2, 0.12, 'bandpass', 1900, 0.8); },
    'flower-water': function () { tone(1760, 0.26, 0.13, 'sine'); tone(2640, 0.18, 0.08, 'sine'); },
    'lab-noodle': function () { burst(0.55, 0.07, 'bandpass', 3200, 0.9); setTimeout(function () { tone(1240, 0.12, 0.07, 'sine'); }, 60); },
    'lab-wine': function () { tone(2400, 0.55, 0.14, 'sine'); tone(3300, 0.4, 0.09, 'sine'); tone(1420, 0.3, 0.06, 'sine'); },
    'train-next': function () { whistle(1.1, 700, 520, 0.12); burst(1.0, 0.1, 'lowpass', 700, 0.7); },
    'record-open': function () {
      var b = burst(0.85, 0.14, 'bandpass', 1400, 1.2);
      if (b) { try { b.filter.frequency.setValueAtTime(1800, b.t); b.filter.frequency.exponentialRampToValueAtTime(420, b.t + 0.8); } catch (e) {} }
      setTimeout(function () { tone(320, 0.22, 0.1, 'sine'); burst(0.1, 0.08, 'bandpass', 2600, 2); }, 780);
    },
    'sweep-once': function () {
      for (var i = 0; i < 4; i++) {
        (function (k) { setTimeout(function () { burst(0.22, 0.06 + Math.random() * 0.04, 'highpass', 2200 + Math.random() * 1800, 0.6); }, k * 95); })(i);
      }
    },
    'talisman-open': function () { paper(0.2, 0); setTimeout(function () { burst(0.26, 0.14, 'highpass', 3100, 0.7); }, 260); },
    'match-strike': function () {
      burst(0.16, 0.2, 'bandpass', 3400, 1.6);
      var c = ctx();
      if (c) {
        var s = c.createBufferSource(); s.buffer = noise('brown');
        var f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 900;
        var g = c.createGain();
        var t = c.currentTime + 0.14;
        g.gain.setValueAtTime(0.0001, t);
        g.gain.linearRampToValueAtTime(0.16, t + 0.1);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 0.85);
        s.connect(f); f.connect(g); g.connect(A.sfxBus);
        s.start(t); s.stop(t + 0.9);
      }
    },
    'blow-button': function () { breath(); },
    'blow-mic': function () { breath(); },
    'wish': function () {
      breath();
      setTimeout(function () { bell(784, 2.6, 0.15); }, 320);
      setTimeout(function () { tone(1568, 1.4, 0.05, 'sine'); }, 520);
    },
    'save-card': function () { tone(660, 0.24, 0.12, 'sine', null, 1320); setTimeout(function () { burst(0.22, 0.08, 'highpass', 2800, 0.7); }, 90); },
    'card-save': function () { tone(1320, 0.16, 0.1, 'sine'); },
    'copy-wish': function () { tone(880, 0.1, 0.09, 'sine'); setTimeout(function () { tone(1320, 0.14, 0.08, 'sine'); }, 120); },
    'replay': function () { whistle(1.0, 880, 520, 0.13); },
    'talisman-keep': function () { paper(0.14, 0); },
    'flower-next': function () { tone(523, 0.3, 0.08, 'sine'); tone(784, 0.4, 0.06, 'sine'); },
    'lab-next': function () { tone(523, 0.3, 0.08, 'sine'); tone(784, 0.4, 0.06, 'sine'); },
    'record-next': function () { tone(523, 0.3, 0.08, 'sine'); tone(784, 0.4, 0.06, 'sine'); },
    'baiyun-next': function () { tone(523, 0.3, 0.08, 'sine'); tone(784, 0.4, 0.06, 'sine'); },
    'stuck-back': function () { tone(420, 0.14, 0.07, 'sine'); }
  };

  var AMB = {
    envelope: function (out) { return [bed(out, { kind: 'pink', filter: 'lowpass', freq: 340, q: 0.6, gain: 0.32, lfo: 0.05, depth: 0.5 }), hum(out, 58, 0.045)]; },
    ticket:   function (out) { return [bed(out, { kind: 'white', filter: 'bandpass', freq: 900, q: 0.45, gain: 0.55, lfo: 0.075, depth: 0.55, lfoFreq: 0.075, lfoDepth: 260 }), crackle(out, 0.045)]; },
    flower:   function (out) { return [bed(out, { kind: 'pink', filter: 'bandpass', freq: 1100, q: 0.4, gain: 0.45, lfo: 0.09, depth: 0.5 }), insects(out, 0.04)]; },
    lab:      function (out) { return [hum(out, 120, 0.03), bed(out, { kind: 'pink', filter: 'lowpass', freq: 700, q: 0.5, gain: 0.18, lfo: 0.04, depth: 0.4 })]; },
    train:    function (out) { return [trainBed(out, 0.5)]; },
    record:   function (out) { return [crackle(out, 0.1), bed(out, { kind: 'white', filter: 'bandpass', freq: 1500, q: 0.4, gain: 0.16, lfo: 0.06, depth: 0.5 })]; },
    baiyun:   function (out) { return [bed(out, { kind: 'pink', filter: 'bandpass', freq: 800, q: 0.5, gain: 0.5, lfo: 0.05, depth: 0.55, lfoFreq: 0.05, lfoDepth: 220 }), insects(out, 0.03)]; },
    match:    function (out) { return [hum(out, 72, 0.035), bed(out, { kind: 'brown', filter: 'lowpass', freq: 200, q: 0.7, gain: 0.24, lfo: 0.03, depth: 0.4 })]; },
    cake:     function (out) { return [sea(out, 0.45)]; },
    ending:   function (out) { return [sea(out, 0.36), hum(out, 58, 0.025)]; }
  };

  function setScene(id) {
    if (!id) return;
    A.scene = id;
    if (!A.on) return;
    if (A.ambKey === id) return;
    A.ambKey = id;
    var c = ctx(); if (!c) return;
    var t = c.currentTime;
    if (A.amb) {
      var old = A.amb;
      try {
        old.gain.gain.cancelScheduledValues(t);
        old.gain.gain.setValueAtTime(old.gain.gain.value, t);
        old.gain.gain.linearRampToValueAtTime(0.0001, t + 1.1);
      } catch (e) {}
      setTimeout(function () { try { old.stop(); } catch (e) {} }, 1500);
      A.amb = null;
    }
    var recipe = AMB[id];
    if (!recipe) return;
    var g = c.createGain();
    g.gain.value = 0.0001;
    g.connect(A.master);
    var nodes = recipe(g) || [];
    A.amb = { gain: g, stop: function () { nodes.forEach(function (n) { if (n && n.stop) n.stop(); }); } };
    g.gain.linearRampToValueAtTime(A.vol.amb, t + 1.8);
  }

  var DEFAULT_SEG = { introStart: 6, introLen: 26, loopStart: 146, loopLen: 80, xfade: 3 };
  function segmentsFor(key) {
    var a = (CFG.audio && CFG.audio.segments) || {};
    return a[key] || DEFAULT_SEG;
  }
  function buildBuffers(ab, seg) {
    seg = seg || DEFAULT_SEG;
    var c = ctx(); if (!c) return;
    var sr = ab.sampleRate, len = ab.length, ch = ab.numberOfChannels;
    var introAt = Math.floor(sr * seg.introStart);
    var introLen = Math.min(len - introAt, Math.floor(sr * seg.introLen));
    var intro = c.createBuffer(ch, introLen, sr);
    for (var c1 = 0; c1 < ch; c1++) intro.getChannelData(c1).set(ab.getChannelData(c1).subarray(introAt, introAt + introLen));
    var start = Math.floor(sr * seg.loopStart);
    var X = Math.floor(sr * seg.xfade);
    var L = Math.floor(sr * seg.loopLen);
    if (start + L + X > len) { L = Math.max(0, len - start - X); }
    var loop = c.createBuffer(ch, L, sr);
    for (var c2 = 0; c2 < ch; c2++) {
      var src = ab.getChannelData(c2), dst = loop.getChannelData(c2);
      for (var i = 0; i < L; i++) dst[i] = src[start + i];
      for (var j = 0; j < X && start + L + j < len; j++) {
        var w = j / X;
        dst[j] = src[start + j] * w + src[start + L + j] * (1 - w);
      }
    }
    A.loopBuf = loop; A.introBuf = intro;
  }
  function startLoop() {
    var c = ctx(); if (!c || !A.loopBuf) return;
    if (!A.loopSrc) {
      var s = c.createBufferSource();
      s.buffer = A.loopBuf; s.loop = true;
      A.loopGain = c.createGain(); A.loopGain.gain.value = 0.0001;
      s.connect(A.loopGain); A.loopGain.connect(A.master);
      A.loopSrc = s; s.start();
    }
    var t = c.currentTime;
    try {
      A.loopGain.gain.cancelScheduledValues(t);
      A.loopGain.gain.setValueAtTime(A.loopGain.gain.value, t);
      A.loopGain.gain.linearRampToValueAtTime(A.vol.bgm, t + 2.4);
    } catch (e) {}
  }
  function bachMoment() {
    var c = ctx(); if (!c || !A.introBuf) return;
    if (A.introSrc) { try { A.introSrc.onended = null; A.introSrc.stop(); } catch (e) {} A.introSrc = null; }
    var s = c.createBufferSource();
    s.buffer = A.introBuf;
    A.introGain = c.createGain(); A.introGain.gain.value = 0.0001;
    s.connect(A.introGain); A.introGain.connect(A.master);
    A.introSrc = s;
    var t = c.currentTime;
    s.start(t);
    try { A.introGain.gain.linearRampToValueAtTime(A.vol.bgm * 1.3, t + 2.2); } catch (e) {}
    if (A.loopGain) {
      try {
        A.loopGain.gain.cancelScheduledValues(t);
        A.loopGain.gain.setValueAtTime(A.loopGain.gain.value, t);
        A.loopGain.gain.linearRampToValueAtTime(A.vol.bgm * 0.3, t + 1.2);
      } catch (e) {}
    }
    s.onended = function () {
      var t2 = c.currentTime;
      try { A.introGain.gain.linearRampToValueAtTime(0.0001, t2 + 1.4); } catch (e) {}
      if (A.loopGain) {
        try {
          A.loopGain.gain.cancelScheduledValues(t2);
          A.loopGain.gain.setValueAtTime(A.loopGain.gain.value, t2);
          A.loopGain.gain.linearRampToValueAtTime(A.vol.bgm, t2 + 2.2);
        } catch (e) {}
      }
    };
  }
  function loadMusic() {
    if (A.loading || A.loopBuf) return;
    var a = CFG.audio || {};
    var bed = a.bed || '';                       /* 裁剪版：2.6MB，首访更快 */
    var full = a.bach || 'assets/audio/bach.mp3'; /* 完整录音：兜底 */
    if (!bed && !full) return;
    A.loading = true;
    say('音乐加载中…');
    var attempt = function (url, key) {
      fetch(url, { cache: 'force-cache' })
        .then(function (r) { if (!r.ok) throw new Error('http ' + r.status); return r.arrayBuffer(); })
        .then(function (buf) { var c = ctx(); if (!c) return null; return c.decodeAudioData(buf); })
        .then(function (ab) {
          if (!ab) throw new Error('空音频');
          buildBuffers(ab, segmentsFor(key));
          A.loading = false;
          if (A.on) startLoop();
          say('巴赫的音乐已就绪');
        })
        .catch(function (err) {
          if (key === 'bed' && full && full !== url) { attempt(full, 'bach'); return; }
          A.loading = false;
          try { console.warn('音乐加载失败：', err); } catch (e) {}
          say('音乐加载失败，已保留音效。');
        });
    };
    if (bed) attempt(bed, 'bed'); else attempt(full, 'bach');
  }

  function setBtn(on) {
    var btn = doc.getElementById('audioBtn');
    var lab = doc.getElementById('audioLabel');
    if (btn) {
      btn.setAttribute('aria-pressed', on ? 'true' : 'false');
      btn.setAttribute('aria-label', on ? '关闭声音' : '开启声音');
    }
    if (lab) lab.textContent = on ? '静音' : '声音';
  }
  function enable() {
    var c = ctx(); if (!c) return;
    A.on = true;
    if (c.state === 'suspended' && c.resume) { try { c.resume(); } catch (e) {} }
    var t = c.currentTime;
    try {
      A.master.gain.cancelScheduledValues(t);
      A.master.gain.setValueAtTime(A.master.gain.value, t);
      A.master.gain.linearRampToValueAtTime(A.vol.master, t + 1.2);
    } catch (e) {}
    setBtn(true);
    say('声音已开启');
    setScene(A.scene || currentScene());
    startLoop();
    loadMusic();
  }
  function disable() {
    A.on = false;
    var c = A.ctx;
    if (c) {
      var t = c.currentTime;
      try {
        A.master.gain.cancelScheduledValues(t);
        A.master.gain.setValueAtTime(A.master.gain.value, t);
        A.master.gain.linearRampToValueAtTime(0.0001, t + 0.6);
      } catch (e) {}
    }
    setTimeout(function () {
      if (A.on) return;
      if (A.amb) { try { A.amb.stop(); } catch (e) {} A.amb = null; A.ambKey = ''; }
    }, 800);
    setBtn(false);
    say('已静音');
  }
  function toggle() { if (A.on) disable(); else enable(); }
  function currentScene() {
    var el = doc.querySelector('.scene.is-active');
    return el ? el.id.replace('scene-', '') : 'envelope';
  }
  function playSfx(name) {
    if (!A.on) return;
    var f = SFX[name];
    if (!f) return;
    try { f(); } catch (e) {}
  }

  function setupButton() {
    var btn = doc.getElementById('audioBtn');
    if (!btn) return;
    btn.addEventListener('click', function (e) {
      e.stopImmediatePropagation();
      toggle();
    }, true);
  }
  function setupActions() {
    doc.addEventListener('click', function (e) {
      if (!A.on) return;
      var el = e.target && e.target.closest ? e.target.closest('[data-act]') : null;
      if (!el) return;
      var act = el.getAttribute('data-act');
      if (!act) return;
      if (act === 'record-open') { playSfx(act); bachMoment(); return; }
      playSfx(act);
    }, false);
  }
  function setupCanvas() {
    var fog = doc.getElementById('fogCanvas');
    if (fog) {
      var last = 0;
      fog.addEventListener('pointermove', function (e) {
        if (!A.on) return;
        if (e.pointerType === 'mouse' && !e.buttons) return;
        var t = Date.now();
        if (t - last < 70) return;
        last = t;
        burst(0.13, 0.05, 'bandpass', 3000 + Math.random() * 900, 0.8);
      }, { passive: true });
    }
    var sweep = doc.getElementById('sweepCanvas');
    if (sweep) {
      var last2 = 0;
      sweep.addEventListener('pointermove', function (e) {
        if (!A.on) return;
        if (e.pointerType === 'mouse' && !e.buttons) return;
        var t = Date.now();
        if (t - last2 < 160) return;
        last2 = t;
        burst(0.2, 0.05 + Math.random() * 0.03, 'highpass', 2000 + Math.random() * 1600, 0.6);
      }, { passive: true });
    }
  }
  function watchScenes() {
    var scenes = doc.querySelectorAll('.scene');
    if (!scenes.length) return;
    function sync() {
      var act = doc.querySelector('.scene.is-active');
      if (act) setScene(act.id.replace('scene-', ''));
    }
    if (window.MutationObserver) {
      var mo = new MutationObserver(sync);
      for (var i = 0; i < scenes.length; i++) mo.observe(scenes[i], { attributes: true, attributeFilter: ['class'] });
    } else {
      setInterval(sync, 800);
    }
    sync();
  }

  function boot() {
    setBtn(false);
    setupButton();
    setupActions();
    setupCanvas();
    watchScenes();
  }

  TT.Audio = {
    state: A,
    enable: enable,
    disable: disable,
    toggle: toggle,
    sfx: playSfx,
    bach: bachMoment,
    scene: setScene
  };

  if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', boot);
  else boot();
})();

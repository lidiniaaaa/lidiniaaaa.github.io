/* ============================================================
   particles.js — 每站独立环境粒子（花瓣 / 星光 / 雪 / 雾 / 火星 / 烛光）
   ============================================================ */
(function(){
  var TT = window.TT = window.TT || {};

  var reduceQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  var reduced = reduceQuery.matches;
  if (reduceQuery.addEventListener) {
    reduceQuery.addEventListener('change', function(e){ reduced = e.matches; sync(); });
  }

  var engines = [];
  var rafId = null;
  var last = 0;

  function quality(){
    var w = window.innerWidth;
    var mobile = w < 860;
    var q = mobile ? 0.42 : 1;
    if (window.devicePixelRatio > 2) q *= 0.85;
    if (navigator.hardwareConcurrency && navigator.hardwareConcurrency <= 4) q *= 0.7;
    return q;
  }

  var TYPES = {
    petal: function(p, w, h){
      p.r = 4 + Math.random() * 7;
      p.x = Math.random() * w;
      p.y = -20 - Math.random() * h * 0.6;
      p.vy = 22 + Math.random() * 42;
      p.sway = 18 + Math.random() * 52;
      p.phase = Math.random() * Math.PI * 2;
      p.spin = (Math.random() - 0.5) * 1.6;
      p.rot = Math.random() * Math.PI;
      p.hue = Math.random() < 0.62 ? '214,74,74' : '240,138,125';
      p.alpha = 0.55 + Math.random() * 0.4;
    },
    star: function(p, w, h){
      p.r = 0.8 + Math.random() * 2.1;
      p.x = Math.random() * w;
      p.y = Math.random() * h;
      p.vy = -(3 + Math.random() * 12);
      p.vx = (Math.random() - 0.5) * 6;
      p.phase = Math.random() * Math.PI * 2;
      p.tw = 0.6 + Math.random() * 1.4;
      p.alpha = 0.3 + Math.random() * 0.6;
      p.hue = '246,228,190';
    },
    snow: function(p, w, h){
      p.r = 1 + Math.random() * 3.2;
      p.x = Math.random() * w;
      p.y = -12 - Math.random() * h * 0.5;
      p.vy = 26 + Math.random() * 74;
      p.wind = 14 + Math.random() * 46;
      p.sway = 8 + Math.random() * 22;
      p.phase = Math.random() * Math.PI * 2;
      p.alpha = 0.35 + Math.random() * 0.55;
      p.hue = '232,242,252';
    },
    mist: function(p, w, h){
      p.r = 120 + Math.random() * 240;
      p.x = Math.random() * w;
      p.y = h * (0.35 + Math.random() * 0.55);
      p.vx = (Math.random() < 0.5 ? -1 : 1) * (3 + Math.random() * 11);
      p.vy = (Math.random() - 0.5) * 3;
      p.alpha = 0.035 + Math.random() * 0.055;
      p.hue = Math.random() < 0.55 ? '226,236,250' : '244,226,196';
    },
    ember: function(p, w, h){
      p.r = 1 + Math.random() * 2.6;
      p.x = Math.random() * w;
      p.y = h + 10;
      p.vy = -(38 + Math.random() * 74);
      p.vx = (Math.random() - 0.5) * 22;
      p.sway = 6 + Math.random() * 20;
      p.phase = Math.random() * Math.PI * 2;
      p.life = 1;
      p.alpha = 0.5 + Math.random() * 0.5;
      p.hue = Math.random() < 0.5 ? '255,160,70' : '255,214,140';
    },
    spark: function(p, w, h){
      p.r = 1 + Math.random() * 3.2;
      p.x = Math.random() * w;
      p.y = Math.random() * h;
      p.vy = -(4 + Math.random() * 18);
      p.vx = (Math.random() - 0.5) * 10;
      p.phase = Math.random() * Math.PI * 2;
      p.tw = 0.5 + Math.random();
      p.alpha = 0.25 + Math.random() * 0.55;
      p.hue = '244,220,180';
    }
  };

  function spawn(type, w, h, initial){
    var p = {};
    TYPES[type](p, w, h);
    if (!initial) {
      if (type === 'petal' || type === 'snow') p.y = -20;
      else if (type === 'ember') p.y = h + 10;
      else { p.x = Math.random() * w; p.y = Math.random() * h; }
    }
    return p;
  }

  function setupCanvas(engine){
    var canvas = engine.canvas;
    var rect = canvas.getBoundingClientRect();
    var w = Math.max(1, Math.round(rect.width));
    var h = Math.max(1, Math.round(rect.height));
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    var ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    engine.ctx = ctx;
    engine.w = w; engine.h = h;
    engine.count = Math.max(6, Math.round(engine.base * quality()));
    engine.particles = [];
    for (var i = 0; i < engine.count; i++) engine.particles.push(spawn(engine.type, w, h, true));
  }

  function draw(engine, dt){
    var ctx = engine.ctx, w = engine.w, h = engine.h;
    ctx.clearRect(0, 0, w, h);
    var list = engine.particles;
    for (var i = 0; i < list.length; i++){
      var p = list[i];
      if (engine.type === 'petal'){
        p.phase += dt * 1.2;
        p.x += Math.sin(p.phase) * p.sway * dt;
        p.y += p.vy * dt;
        p.rot += p.spin * dt;
        if (p.y > h + 24){ p.y = -20; p.x = Math.random() * w; }
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.globalAlpha = p.alpha;
        ctx.fillStyle = 'rgba(' + p.hue + ',1)';
        ctx.beginPath();
        ctx.ellipse(0, 0, p.r, p.r * 0.52, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      } else if (engine.type === 'star'){
        p.phase += dt * p.tw;
        p.x += p.vx * dt; p.y += p.vy * dt;
        if (p.y < -8){ p.y = h + 8; p.x = Math.random() * w; }
        if (p.x < -8) p.x = w + 8; if (p.x > w + 8) p.x = -8;
        var a = p.alpha * (0.45 + 0.55 * Math.abs(Math.sin(p.phase)));
        ctx.globalAlpha = a;
        ctx.fillStyle = 'rgba(' + p.hue + ',1)';
        ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
        ctx.globalAlpha = a * 0.32;
        ctx.beginPath(); ctx.arc(p.x, p.y, p.r * 3.4, 0, Math.PI * 2); ctx.fill();
        ctx.globalAlpha = 1;
      } else if (engine.type === 'snow'){
        p.phase += dt * 0.9;
        p.y += p.vy * dt;
        p.x += (p.wind + Math.sin(p.phase) * p.sway) * dt;
        if (p.y > h + 10){ p.y = -10; p.x = Math.random() * w; }
        if (p.x > w + 12) p.x = -12;
        ctx.globalAlpha = p.alpha;
        ctx.fillStyle = 'rgba(' + p.hue + ',1)';
        ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
        ctx.globalAlpha = 1;
      } else if (engine.type === 'mist'){
        p.x += p.vx * dt; p.y += p.vy * dt;
        if (p.x < -p.r * 2) p.x = w + p.r; if (p.x > w + p.r * 2) p.x = -p.r;
        var g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.r);
        g.addColorStop(0, 'rgba(' + p.hue + ',' + p.alpha + ')');
        g.addColorStop(1, 'rgba(' + p.hue + ',0)');
        ctx.fillStyle = g;
        ctx.fillRect(p.x - p.r, p.y - p.r, p.r * 2, p.r * 2);
      } else if (engine.type === 'ember'){
        p.phase += dt * 2.2;
        p.y += p.vy * dt;
        p.x += (Math.sin(p.phase) * p.sway + p.vx) * dt;
        p.life -= dt * 0.34;
        if (p.life <= 0 || p.y < -20){ p = spawn('ember', w, h, false); list[i] = p; continue; }
        ctx.globalAlpha = Math.max(0, p.life) * p.alpha;
        ctx.fillStyle = 'rgba(' + p.hue + ',1)';
        ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
        ctx.globalAlpha = Math.max(0, p.life) * p.alpha * 0.3;
        ctx.beginPath(); ctx.arc(p.x, p.y, p.r * 3.6, 0, Math.PI * 2); ctx.fill();
        ctx.globalAlpha = 1;
      } else { /* spark */
        p.phase += dt * p.tw;
        p.y += p.vy * dt;
        p.x += (Math.sin(p.phase) * 8 + p.vx) * dt;
        if (p.y < -10){ p.y = h + 10; p.x = Math.random() * w; }
        var sa = p.alpha * (0.3 + 0.7 * Math.abs(Math.sin(p.phase)));
        ctx.globalAlpha = sa;
        ctx.fillStyle = 'rgba(' + p.hue + ',1)';
        ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
        ctx.globalAlpha = 1;
      }
    }
  }

  function loop(now){
    rafId = requestAnimationFrame(loop);
    var dt = Math.min(0.05, (now - last) / 1000 || 0.016);
    last = now;
    for (var i = 0; i < engines.length; i++){
      var e = engines[i];
      if (!e.active || reduced || document.hidden){ if (e.dirty) { e.ctx.clearRect(0,0,e.w,e.h); e.dirty = false; } continue; }
      draw(e, dt);
      e.dirty = true;
    }
  }

  function ensureLoop(){
    if (rafId === null) rafId = requestAnimationFrame(loop);
  }

  function sync(){
    if (reduced) {
      engines.forEach(function(e){ if (e.ctx) e.ctx.clearRect(0,0,e.w,e.h); e.dirty = false; });
    }
  }

  var resizeTimer = null;
  window.addEventListener('resize', function(){
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(function(){
      engines.forEach(function(e){
        if (!e.canvas.isConnected) return;
        setupCanvas(e);
      });
    }, 220);
  });

  TT.Particles = {
    attach: function(canvas, type, base){
      var engine = { canvas: canvas, ctx: null, type: type, base: base || 46, particles: [], active: false, w: 1, h: 1, dirty: false };
      setupCanvas(engine);
      engines.push(engine);
      ensureLoop();
      return {
        setActive: function(v){ engine.active = !!v; if (!v && engine.ctx) engine.ctx.clearRect(0,0,engine.w,engine.h); },
        destroy: function(){ var i = engines.indexOf(engine); if (i >= 0) engines.splice(i,1); }
      };
    },
    reduced: function(){ return reduced; }
  };
})();

/* ============================================================
   scenes.js — 七段记忆的交互逻辑
   ============================================================ */
(function(){
  var TT = window.TT = window.TT || {};
  var CFG = TT.CONFIG;
  var S = {};

  function q(root, sel){ return root ? root.querySelector(sel) : null; }
  function el(tag, cls){ var e = document.createElement(tag); if (cls) e.className = cls; return e; }
  function reduced(){ return window.matchMedia('(prefers-reduced-motion: reduce)').matches; }

  function showDialogue(scene, text){
    var d = q(scene, '[data-dialogue]');
    if (!d) return;
    q(d, '.dialogue__text').textContent = text;
    d.hidden = false;
    requestAnimationFrame(function(){ d.classList.add('is-on'); });
  }
  function setHint(scene, text){
    var h = q(scene, '[data-hint]');
    if (h) h.textContent = text;
  }
  function relRect(scene, node){
    var a = node.getBoundingClientRect(), s = scene.getBoundingClientRect();
    return { x: a.left - s.left + a.width/2, y: a.top - s.top + a.height/2, w: a.width, h: a.height };
  }

  /* ───────── 第一站：孤挺花田 ───────── */
  S.flower = {
    init: function(){
      var scene = q(document, '#scene-flower');
      if (!scene) return;
      var next = q(scene, '[data-act="flower-next"]');
      var opened = false;

      function open(withWater){
        if (opened) return; opened = true;
        showDialogue(scene, CFG.copy.flowerLine);
        setHint(scene, '初见已翻开。');
        next.disabled = false;
        q(scene, '.hotspot--flower').classList.add('is-done');
        q(scene, '.hotspot--water').classList.add('is-done');
        makePetalLink(scene);
        if (withWater) makeWaterGlow(scene);
        TT.App.markDone('flower');
      }

      q(scene, '[data-act="flower-touch"]').addEventListener('click', function(){ open(false); });
      q(scene, '[data-act="flower-water"]').addEventListener('click', function(){ open(true); });
      next.addEventListener('click', function(){ TT.App.goTo('lab'); });
    }
  };

  function makePetalLink(scene){
    var layer = q(scene, '[data-layer]');
    var a = relRect(scene, q(scene, '.hotspot--flower'));
    var b = relRect(scene, q(scene, '.hotspot--water'));
    var dx = a.x - b.x, dy = a.y - b.y;
    var len = Math.sqrt(dx*dx + dy*dy);
    var ang = Math.atan2(dy, dx) * 180 / Math.PI;
    var line = el('span', 'fx-line');
    line.style.left = b.x + 'px';
    line.style.top = b.y + 'px';
    line.style.width = len + 'px';
    line.style.transform = 'rotate(' + ang + 'deg)';
    line.appendChild(el('span', 'fx-line__petals'));
    layer.appendChild(line);
    setTimeout(function(){ line.classList.add('is-gone'); }, 7200);
  }
  function makeWaterGlow(scene){
    var layer = q(scene, '[data-layer]');
    var p = relRect(scene, q(scene, '.hotspot--water'));
    var g = el('span', 'water-glow');
    g.style.left = p.x + 'px'; g.style.top = p.y + 'px';
    layer.appendChild(g);
    setTimeout(function(){ g.remove(); }, 6000);
  }

  /* ───────── 第二站：实验室晚餐 ───────── */
  function makeSteam(canvas){
    var ctx = canvas.getContext('2d');
    var parts = [], w = 0, h = 0, raf = null, anchor = { x: 0, y: 0 }, on = false;

    function resize(){
      var r = canvas.getBoundingClientRect();
      if (!r.width || !r.height) return false;
      var dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(r.width * dpr);
      canvas.height = Math.round(r.height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      w = r.width; h = r.height; return true;
    }
    function spawn(){
      parts.push({
        x: anchor.x + (Math.random()-0.5)*54,
        y: anchor.y,
        r: 12 + Math.random()*26,
        life: 1,
        vy: -(22 + Math.random()*34),
        sway: 6 + Math.random()*16,
        phase: Math.random()*Math.PI*2
      });
    }
    function frame(){
      raf = requestAnimationFrame(frame);
      ctx.clearRect(0,0,w,h);
      for (var i = parts.length - 1; i >= 0; i--){
        var p = parts[i];
        p.phase += 0.05;
        p.x += Math.sin(p.phase) * p.sway * 0.02;
        p.y += p.vy * 0.016;
        p.r += 0.22;
        p.life -= 0.011;
        if (p.life <= 0 || p.y < -40){ parts.splice(i,1); continue; }
        var g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.r);
        g.addColorStop(0, 'rgba(226,214,196,' + (0.14 * p.life).toFixed(3) + ')');
        g.addColorStop(1, 'rgba(226,214,196,0)');
        ctx.fillStyle = g;
        ctx.fillRect(p.x - p.r, p.y - p.r, p.r*2, p.r*2);
      }
      if (on && parts.length < 26 && Math.random() < 0.55) spawn();
    }
    return {
      start: function(x, y){
        if (!resize()) resize();
        anchor.x = x; anchor.y = y; on = true;
        if (!raf) raf = requestAnimationFrame(frame);
      },
      stop: function(){ on = false; setTimeout(function(){ if (raf){ cancelAnimationFrame(raf); raf = null; } ctx.clearRect(0,0,w,h); }, 1200); }
    };
  }

  S.lab = {
    init: function(){
      var scene = q(document, '#scene-lab');
      if (!scene) return;
      var next = q(scene, '[data-act="lab-next"]');
      var noodle = q(scene, '[data-act="lab-noodle"]');
      var wine = q(scene, '[data-act="lab-wine"]');
      var canvas = q(scene, '[data-overlay="steam"]');
      var steam = canvas ? makeSteam(canvas) : null;
      var got = { noodle: false, wine: false };

      function refresh(){
        if (got.noodle && got.wine){
          next.disabled = false;
          setHint(scene, '这一夜已经完整。');
          TT.App.markDone('lab');
        }
      }
      noodle.addEventListener('click', function(){
        if (got.noodle) return; got.noodle = true;
        noodle.classList.add('is-done');
        showDialogue(scene, CFG.copy.labNoodle);
        setHint(scene, '还差一杯酒。');
        if (steam && !reduced()){
          var p = relRect(scene, noodle);
          steam.start(p.x, p.y - 10);
        }
        refresh();
      });
      wine.addEventListener('click', function(){
        if (got.wine) return; got.wine = true;
        wine.classList.add('is-done');
        wine.classList.add('is-clink');
        setTimeout(function(){ wine.classList.remove('is-clink'); }, 900);
        showDialogue(scene, CFG.copy.labWine);
        setHint(scene, got.noodle ? '这一夜已经完整。' : '还差一盘干炒牛河。');
        refresh();
      });
      next.addEventListener('click', function(){ TT.App.goTo('train'); });
    }
  };

  /* ───────── 第三站：雪夜列车 ───────── */
  function makeFog(canvas, onProgress){
    var ctx = canvas.getContext('2d');
    var mask = document.createElement('canvas');
    var mctx = mask.getContext('2d');
    var w = 0, h = 0, drawing = false, last = null, cleared = 0, ratio = 0;

    function resize(){
      var r = canvas.getBoundingClientRect();
      if (!r.width || !r.height) return false;
      var dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(r.width * dpr);
      canvas.height = Math.round(r.height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      w = r.width; h = r.height;
      mask.width = Math.max(1, Math.round(w / 6));
      mask.height = Math.max(1, Math.round(h / 6));
      mctx.setTransform(1, 0, 0, 1, 0, 0);
      paintFog();
      return true;
    }
    function paintFog(){
      ctx.clearRect(0, 0, w, h);
      ctx.fillStyle = 'rgba(150,176,212,0.72)';
      ctx.fillRect(0, 0, w, h);
      for (var i = 0; i < 46; i++){
        var x = Math.random() * w, y = Math.random() * h, r = 40 + Math.random() * 130;
        var g = ctx.createRadialGradient(x, y, 0, x, y, r);
        g.addColorStop(0, 'rgba(214,230,250,' + (0.2 + Math.random()*0.3).toFixed(2) + ')');
        g.addColorStop(0.55, 'rgba(186,208,238,' + (0.08 + Math.random()*0.12).toFixed(2) + ')');
        g.addColorStop(1, 'rgba(226,238,250,0)');
        ctx.fillStyle = g; ctx.fillRect(x - r, y - r, r*2, r*2);
      }
      /* 竖向水痕 */
      for (var t = 0; t < 16; t++){
        var tx = Math.random() * w;
        var tg = ctx.createLinearGradient(tx, 0, tx, h);
        tg.addColorStop(0, 'rgba(226,240,255,0)');
        tg.addColorStop(0.4, 'rgba(226,240,255,' + (0.08 + Math.random()*0.12).toFixed(2) + ')');
        tg.addColorStop(1, 'rgba(226,240,255,0)');
        ctx.fillStyle = tg;
        ctx.fillRect(tx, 0, 2 + Math.random()*5, h);
      }
      /* 水汽颗粒 */
      for (var k = 0; k < 1100; k++){
        var px = Math.random() * w, py = Math.random() * h;
        ctx.fillStyle = 'rgba(255,255,255,' + (0.03 + Math.random()*0.1).toFixed(3) + ')';
        ctx.beginPath(); ctx.arc(px, py, Math.random()*1.9 + 0.4, 0, Math.PI*2); ctx.fill();
      }
      /* 遮罩上重绘未擦除区域，用于统计进度 */
      mctx.clearRect(0,0,mask.width,mask.height);
      mctx.fillStyle = '#fff';
      mctx.fillRect(0,0,mask.width,mask.height);
    }
    function erase(x, y, radius){
      var g = ctx.createRadialGradient(x, y, 0, x, y, radius);
      g.addColorStop(0, 'rgba(0,0,0,1)');
      g.addColorStop(0.62, 'rgba(0,0,0,0.85)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.globalCompositeOperation = 'destination-out';
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(x, y, radius, 0, Math.PI*2); ctx.fill();
      ctx.globalCompositeOperation = 'source-over';

      var sx = x / 6, sy = y / 6, sr = radius / 6;
      var mg = mctx.createRadialGradient(sx, sy, 0, sx, sy, sr);
      mg.addColorStop(0, 'rgba(0,0,0,1)');
      mg.addColorStop(0.6, 'rgba(0,0,0,0.9)');
      mg.addColorStop(1, 'rgba(0,0,0,0)');
      mctx.globalCompositeOperation = 'destination-out';
      mctx.fillStyle = mg;
      mctx.beginPath(); mctx.arc(sx, sy, sr, 0, Math.PI*2); mctx.fill();
      mctx.globalCompositeOperation = 'source-over';
    }
    function measure(){
      var d = mctx.getImageData(0, 0, mask.width, mask.height).data;
      var total = mask.width * mask.height, gone = 0;
      for (var i = 3; i < d.length; i += 4) if (d[i] < 40) gone++;
      ratio = gone / total;
      if (onProgress) onProgress(ratio);
    }
    function pos(e){
      var r = canvas.getBoundingClientRect();
      return { x: e.clientX - r.left, y: e.clientY - r.top };
    }
    function down(e){
      drawing = true; last = null;
      canvas.setPointerCapture && canvas.setPointerCapture(e.pointerId);
      var p = pos(e); erase(p.x, p.y, 34); last = p; measure();
      e.preventDefault();
    }
    function move(e){
      if (!drawing) return;
      var p = pos(e);
      if (last){
        var dx = p.x - last.x, dy = p.y - last.y;
        var steps = Math.max(1, Math.ceil(Math.sqrt(dx*dx+dy*dy) / 12));
        for (var i = 1; i <= steps; i++){
          erase(last.x + dx*i/steps, last.y + dy*i/steps, 30);
        }
      } else erase(p.x, p.y, 34);
      last = p; measure();
      e.preventDefault();
    }
    function up(){ drawing = false; last = null; measure(); }

    canvas.addEventListener('pointerdown', down);
    canvas.addEventListener('pointermove', move);
    canvas.addEventListener('pointerup', up);
    canvas.addEventListener('pointercancel', up);
    canvas.addEventListener('pointerleave', up);
    window.addEventListener('resize', function(){ if (resize()) measure(); });

    return { init: function(){ if (!resize()) setTimeout(resize, 120); } };
  }

  S.train = {
    init: function(){
      var scene = q(document, '#scene-train');
      if (!scene) return;
      var canvas = q(scene, '#fogCanvas');
      var secret = q(scene, '#fogSecret');
      var revealed = false;

      var fog = makeFog(canvas, function(ratio){
        if (ratio > 0.16 && !revealed){
          revealed = true;
          secret.hidden = false;
          requestAnimationFrame(function(){ secret.classList.add('is-on'); });
          setHint(scene, '车窗上写着一句话。');
          TT.App.markDone('train');
        }
      });
      fog.init();
      q(scene, '[data-act="train-next"]').addEventListener('click', function(){ TT.App.goTo('record'); });
    }
  };

  /* ───────── 第四站：唱片店扫雪 ───────── */
  function makeSweep(canvas, onProgress, surface){
    function stageCfg(){
      var s = CFG.sweepStage || {};
      return (window.innerWidth < 860 && s.mobile) ? s.mobile : s.desktop;
    }
    var STAGE = stageCfg();
    var ctx = canvas.getContext('2d');
    var off = document.createElement('canvas');
    var octx = off.getContext('2d');
    var mask = document.createElement('canvas');
    var mctx = mask.getContext('2d');
    var w = 0, h = 0, drawing = false, ratio = 0, flecks = [];

    function resize(){
      var r = canvas.getBoundingClientRect();
      if (!r.width || !r.height) return false;
      var dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(r.width * dpr);
      canvas.height = Math.round(r.height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      w = r.width; h = r.height;
      off.width = canvas.width; off.height = canvas.height;
      octx.setTransform(dpr, 0, 0, dpr, 0, 0);
      mask.width = Math.max(1, Math.round(w / 8));
      mask.height = Math.max(1, Math.round(h / 8));
      mctx.setTransform(1,0,0,1,0,0);
      STAGE = stageCfg();
      paintSnow(); return true;
    }
    function paintSnow(){
      octx.clearRect(0, 0, w, h);
      var g = octx.createLinearGradient(0, 0, 0, h);
      g.addColorStop(0, 'rgba(228,238,250,0.05)');
      g.addColorStop(0.45, 'rgba(232,241,252,0.14)');
      g.addColorStop(1, 'rgba(240,247,255,0.34)');
      octx.fillStyle = g; octx.fillRect(0, 0, w, h);
      for (var i = 0; i < 70; i++){
        var x = Math.random()*w, y = h*0.25 + Math.random()*h*0.75, r = 30 + Math.random()*110;
        var rg = octx.createRadialGradient(x,y,0,x,y,r);
        rg.addColorStop(0, 'rgba(255,255,255,' + (0.06 + Math.random()*0.12).toFixed(2) + ')');
        rg.addColorStop(1, 'rgba(255,255,255,0)');
        octx.fillStyle = rg; octx.fillRect(x-r,y-r,r*2,r*2);
      }
      /* 台阶轮廓：舞台区里堆得更厚，扫开后露出画面 */
      for (var s = 0; s < 5; s++){
        var sx = w*(STAGE.x0 + 0.04 + s*0.075), sy = h*(STAGE.y0 + 0.18 + s*0.06);
        var mr = Math.max(w*0.075, h*0.085);
        var mg2 = octx.createRadialGradient(sx, sy, 0, sx, sy, mr);
        mg2.addColorStop(0, 'rgba(236,245,255,0.46)');
        mg2.addColorStop(0.5, 'rgba(236,245,255,0.20)');
        mg2.addColorStop(1, 'rgba(255,255,255,0)');
        octx.fillStyle = mg2;
        octx.fillRect(sx-mr, sy-mr, mr*2, mr*2);
      }
      for (var t = 0; t < 26; t++){
        var tx = w*(STAGE.x0 + Math.random()*(STAGE.x1-STAGE.x0));
        var ty = h*(STAGE.y0 + Math.random()*(STAGE.y1-STAGE.y0));
        var tr = 16 + Math.random()*46;
        var tg = octx.createRadialGradient(tx,ty,0,tx,ty,tr);
        tg.addColorStop(0, 'rgba(228,240,255,' + (0.13 + Math.random()*0.16).toFixed(2) + ')');
        tg.addColorStop(1, 'rgba(255,255,255,0)');
        octx.fillStyle = tg; octx.fillRect(tx-tr,ty-tr,tr*2,tr*2);
      }
      mctx.clearRect(0,0,mask.width,mask.height);
      mctx.fillStyle = '#fff'; mctx.fillRect(0,0,mask.width,mask.height);
    }
    function erase(x, y, radius){
      var g = ctx.createRadialGradient(x,y,0,x,y,radius);
      g.addColorStop(0, 'rgba(0,0,0,1)');
      g.addColorStop(0.55, 'rgba(0,0,0,0.82)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.globalCompositeOperation = 'destination-out';
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x,y,radius,0,Math.PI*2); ctx.fill();
      ctx.globalCompositeOperation = 'source-over';

      var sx = x/8, sy = y/8, sr = radius/8;
      var mg = mctx.createRadialGradient(sx,sy,0,sx,sy,sr);
      mg.addColorStop(0,'rgba(0,0,0,1)');
      mg.addColorStop(0.55,'rgba(0,0,0,0.85)');
      mg.addColorStop(1,'rgba(0,0,0,0)');
      mctx.globalCompositeOperation = 'destination-out';
      mctx.fillStyle = mg; mctx.beginPath(); mctx.arc(sx,sy,sr,0,Math.PI*2); mctx.fill();
      mctx.globalCompositeOperation = 'source-over';

      for (var i = 0; i < 5; i++){
        flecks.push({ x: x + (Math.random()-0.5)*26, y: y + (Math.random()-0.5)*14,
          vx: (Math.random()-0.5)*120, vy: -40 - Math.random()*130, r: 1 + Math.random()*2.6, life: 1 });
      }
    }
    function measure(){
      var d = mctx.getImageData(0,0,mask.width,mask.height).data;
      var x0 = Math.floor(mask.width*STAGE.x0), x1 = Math.ceil(mask.width*STAGE.x1);
      var y0 = Math.floor(mask.height*STAGE.y0), y1 = Math.ceil(mask.height*STAGE.y1);
      var total = 0, gone = 0;
      for (var y = y0; y < y1; y++){
        for (var x = x0; x < x1; x++){
          var i = (y*mask.width + x)*4;
          total++;
          if (d[i+3] < 40) gone++;
        }
      }
      ratio = total ? gone/total : 0;
      if (onProgress) onProgress(Math.min(100, Math.round(ratio*100)));
    }
    var raf = null;
    function frame(){
      raf = requestAnimationFrame(frame);
      ctx.clearRect(0,0,w,h);
      ctx.drawImage(off, 0, 0, w, h);
      for (var i = flecks.length - 1; i >= 0; i--){
        var f = flecks[i];
        f.vy += 320*0.016; f.x += f.vx*0.016; f.y += f.vy*0.016; f.life -= 0.02;
        if (f.life <= 0){ flecks.splice(i,1); continue; }
        ctx.globalAlpha = Math.max(0, f.life) * 0.85;
        ctx.fillStyle = '#ffffff';
        ctx.beginPath(); ctx.arc(f.x, f.y, f.r, 0, Math.PI*2); ctx.fill();
        ctx.globalAlpha = 1;
      }
    }
    function pos(e){ var r = canvas.getBoundingClientRect(); return { x: e.clientX-r.left, y: e.clientY-r.top }; }
    function interactive(t){
      return !!(t && t.closest && t.closest('button, a, input, textarea, select, .rail'));
    }
    function down(e){
      if (interactive(e.target)) return;
      drawing = true;
      var p = pos(e); erase(p.x, p.y, 52); measure();
      if (e.cancelable) e.preventDefault();
    }
    function move(e){
      if (!drawing) return;
      var p = pos(e);
      erase(p.x, p.y, 46);
      measure();
      if (e.cancelable) e.preventDefault();
    }
    function up(){ drawing = false; measure(); }

    var host = surface || canvas;
    host.addEventListener('pointerdown', down);
    host.addEventListener('pointermove', move);
    host.addEventListener('pointerup', up);
    host.addEventListener('pointercancel', up);
    host.addEventListener('pointerleave', up);
    window.addEventListener('resize', function(){ if (resize()) measure(); });

    function sweepOnce(){
      var x = w * (STAGE.x0 + Math.random() * (STAGE.x1 - STAGE.x0));
      var y = h * (STAGE.y0 + Math.random() * (STAGE.y1 - STAGE.y0));
      erase(x, y, 54);
      measure();
    }
    return {
      init: function(){ if (!resize()) setTimeout(resize, 140); if (!raf) raf = requestAnimationFrame(frame); },
      ratio: function(){ return ratio; },
      sweepOnce: sweepOnce
    };
  }

  S.record = {
    init: function(){
      var scene = q(document, '#scene-record');
      if (!scene) return;
      var canvas = q(scene, '#sweepCanvas');
      var meter = q(scene, '#sweepMeter');
      var value = q(scene, '#sweepValue');
      var hotspot = q(scene, '[data-act="record-open"]');
      var card = q(scene, '#recordCard');
      var disc = q(scene, '#recordDisc');
      var next = q(scene, '[data-act="record-next"]');
      var opened = false, finished = false;

      var game = makeSweep(canvas, function(pct){
        value.textContent = pct;
        if (pct > 2) meter.hidden = false;
        if (pct >= 84 && !finished){
          finished = true;
          hotspot.disabled = false;
          hotspot.classList.add('is-ready');
          setHint(scene, '台阶露出来了，他手里的唱片在发光。');
        }
      }, scene);

      game.init();

      var sweepBtn = q(scene, '[data-act="sweep-once"]');
      if (sweepBtn) sweepBtn.addEventListener('click', function(){ game.sweepOnce(); });

      hotspot.addEventListener('click', function(){
        if (opened || hotspot.disabled) return; opened = true;
        card.hidden = false;
        requestAnimationFrame(function(){ card.classList.add('is-on'); });
        setTimeout(function(){ disc.classList.add('is-spin'); }, 300);
        setHint(scene, '巴赫的唱片，慢慢转起来了。');
        next.disabled = false;
        TT.App.markDone('record');
      });
      next.addEventListener('click', function(){ TT.App.goTo('baiyun'); });
    }
  };

  /* ───────── 第五站：白云山 ───────── */
  S.baiyun = {
    init: function(){
      var scene = q(document, '#scene-baiyun');
      if (!scene) return;
      var talisman = q(scene, '#talisman');
      var keep = q(scene, '[data-act="talisman-keep"]');
      var next = q(scene, '[data-act="baiyun-next"]');
      var opened = false, kept = false;

      q(scene, '[data-act="talisman-open"]').addEventListener('click', function(){
        if (opened) return; opened = true;
        talisman.hidden = false;
        requestAnimationFrame(function(){ talisman.classList.add('is-on'); });
        q(scene, '.hotspot--talisman').classList.add('is-done');
        keep.disabled = false;
        next.disabled = false;
        setHint(scene, '符纸上写着他的心愿。');
        TT.App.markDone('baiyun');
      });

      keep.addEventListener('click', function(){
        if (kept) return; kept = true;
        talisman.classList.add('is-flying');
        showDialogue(scene, CFG.copy.talismanKeep);
        setHint(scene, '心愿替记忆留了下来。');
        keep.disabled = true;
        setTimeout(function(){ talisman.classList.remove('is-flying'); talisman.hidden = true; }, 2300);
      });

      next.addEventListener('click', function(){ TT.App.goTo('match'); });
    }
  };

  /* ───────── 第六站：三根火柴 ───────── */
  S.match = {
    init: function(){
      var scene = q(document, '#scene-match');
      if (!scene) return;
      var list = q(scene, '#matches').querySelectorAll('.match');
      var hint = q(scene, '#matchHint');
      var narration = q(scene, '#matchNarration');
      var blow = q(scene, '#blowPanel');
      var meter = q(scene, '#blowLevel');
      var lit = 0;

      var flashbacks = ['flower', 'train', 'baiyun'];

      function flash(key){
        var f = el('div', 'flashback');
        f.style.backgroundImage = 'url("' + CFG.images[key] + '")';
        document.body.appendChild(f);
        requestAnimationFrame(function(){ f.classList.add('is-on'); });
        setTimeout(function(){ f.remove(); }, 1700);
      }

      for (var i = 0; i < list.length; i++){
        (function(idx){
          list[idx].addEventListener('click', function(){
            if (list[idx].disabled) return;
            list[idx].classList.add('is-lit');
            list[idx].disabled = true;
            lit++;
            if (lit < list.length) list[lit].disabled = false;
            showDialogue(scene, CFG.copy.matchLines[idx]);
            flash(flashbacks[idx]);
            if (lit === 1) hint.textContent = '第二根火柴已经备好。';
            if (lit === 2) hint.textContent = '最后一根。';
            if (lit === 3){
              hint.textContent = '';
              blow.hidden = false;
              requestAnimationFrame(function(){ blow.classList.add('is-on'); });
              narration.innerHTML = CFG.copy.matchNarration;
              TT.App.markDone('match');
            }
          });
        })(i);
      }

      function blowOut(){
        if (TT.App.state.match.blown) return;
        TT.App.state.match.blown = true;
        blow.classList.remove('is-on');
        hint.textContent = '';
        var last = list[2];
        last.classList.add('is-blowing');
        list.forEach(function(m){ m.disabled = true; });

        var wisp = el('div', 'smoke-wisp');
        var rect = last.getBoundingClientRect();
        wisp.style.left = (rect.left + rect.width/2) + 'px';
        wisp.style.top = (rect.top - 10) + 'px';
        document.body.appendChild(wisp);

        setTimeout(function(){ scene.classList.add('is-dimmed'); }, 900);
        setTimeout(function(){ TT.App.playFx('black', 2000); }, 1500);
        setTimeout(function(){ TT.App.showQuote(CFG.copy.matchWish, 2800); }, 2500);
        setTimeout(function(){ wisp.remove(); }, 3000);
        setTimeout(function(){ TT.App.goTo('cake', { instant: true }); }, 5400);
      }

      q(scene, '[data-act="blow-button"]').addEventListener('click', blowOut);
      q(scene, '[data-act="blow-mic"]').addEventListener('click', function(){
        TT.App.requestMic(function(level){
          if (meter) meter.style.width = Math.min(100, Math.round(level*100)) + '%';
          if (level > 0.16) blowOut();
        }, function(){ /* 失败时回退到按钮 */ });
      });
    }
  };

  /* ───────── 终章：蛋糕与许愿 ───────── */
  S.cake = {
    init: function(){
      var scene = q(document, '#scene-cake');
      if (!scene) return;
      var candles = q(scene, '#cakeCandles').querySelectorAll('.candle');
      var wishBtn = q(scene, '[data-act="wish"]');
      var wished = false;

      wishBtn.addEventListener('click', function(){
        if (wished) return; wished = true;
        wishBtn.disabled = true;
        candles.forEach(function(c, i){
          setTimeout(function(){ c.classList.add('is-out'); }, 260 + i*420);
        });
        setTimeout(function(){ q(scene, '.cake__glow').classList.add('is-wide'); }, 1500);
        setTimeout(function(){ TT.App.showQuote(CFG.copy.matchWish, 2800); }, 1900);
        setTimeout(function(){ TT.App.goTo('ending'); }, 5000);
        TT.App.markDone('cake');
      });
    }
  };

  /* ───────── 第一面：生日信封 ───────── */
  S.envelope = {
    init: function(){
      var scene = q(document, '#scene-envelope');
      if (!scene) return;
      var opened = false;
      var btn = q(scene, '[data-act="envelope-open"]');
      if (!btn) return;
      btn.addEventListener('click', function(){
        if (opened) return; opened = true;
        scene.classList.add('is-opening');
        setTimeout(function(){
          TT.App.goTo('ticket', { fx:false });
        }, 780);
      });
    }
  };

  /* ───────── 第二面：时间列车车票 ───────── */
  S.ticket = {
    init: function(){
      var scene = q(document, '#scene-ticket');
      if (!scene) return;
      var board = q(scene, '[data-act="board-train"]');
      var decline = q(scene, '[data-act="decline-train"]');
      if (board) board.addEventListener('click', function(){
        board.disabled = true;
        TT.App.goTo('flower');
      });
      if (decline) decline.addEventListener('click', function(){
        showStuck();
      });
      var back = document.querySelector('[data-act="stuck-back"]');
      if (back) back.addEventListener('click', function(){
        hideStuck();
        TT.App.goTo('ticket', { fx:false });
      });
    }
  };

  function showStuck(){
    var ov = document.getElementById('stuckOverlay');
    if (!ov) return;
    ov.hidden = false;
    requestAnimationFrame(function(){ ov.classList.add('is-on'); });
    var b = ov.querySelector('[data-act="stuck-back"]');
    if (b) setTimeout(function(){ try { b.focus(); } catch(e){} }, 380);
  }
  function hideStuck(){
    var ov = document.getElementById('stuckOverlay');
    if (!ov) return;
    ov.classList.remove('is-on');
    setTimeout(function(){ ov.hidden = true; }, 420);
  }

  TT.Scenes = S;
})();

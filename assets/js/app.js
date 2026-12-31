/* ============================================================
   app.js — 状态机 / 导航 / 转场 / 声音 / 麦克风 / 纪念卡片
   ============================================================ */
(function(){
  var TT = window.TT = window.TT || {};
  var CFG = TT.CONFIG;
  var doc = document;

  var state = {
    scene: 'intro',
    done: {},
    match: { lit: 0, blown: false },
    cake: { wished: false },
    ending: false
  };

  var TRANSITIONS = {
    'envelope>ticket': { fx: 'none', dur: 0 },
    'ticket>flower':  { fx: 'train',  dur: 1950 },
    'flower>lab':    { fx: 'petals',   dur: 1500 },
    'lab>train':     { fx: 'streaks',  dur: 1050 },
    'train>record':  { fx: 'snow',     dur: 1600 },
    'record>baiyun': { fx: 'mist',     dur: 1500 },
    'baiyun>match':  { fx: 'smoke',    dur: 1600 },
    'cake>ending':   { fx: 'flash',    dur: 900 }
  };

  var SKIP_NEXT = { flower:'lab', lab:'train', train:'record', record:'baiyun', baiyun:'match', match:'cake' };

  var deck = doc.getElementById('deck');
  var railList = doc.getElementById('railStations');
  var railProgress = doc.getElementById('railProgress');
  var railTrain = doc.getElementById('railTrain');
  var hudStation = doc.getElementById('hudStation');
  var hudCount = doc.getElementById('hudCount');
  var toastEl = doc.getElementById('toast');
  var audioBtn = doc.getElementById('audioBtn');
  var audioLabel = doc.getElementById('audioLabel');

  var sceneEls = {};
  Array.prototype.forEach.call(doc.querySelectorAll('.scene'), function(s){ sceneEls[s.id.replace('scene-','')] = s; });

  /* ── 提示条 ── */
  var toastTimer = null;
  function toast(msg){
    toastEl.textContent = msg;
    toastEl.classList.add('is-on');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function(){ toastEl.classList.remove('is-on'); }, 3200);
  }

  /* ── 转场 ── */
  function playFx(name, dur){
    var layer = doc.querySelector('.fx__layer[data-fx="' + name + '"]');
    if (!layer) return Promise.resolve();
    /* 用户偏好减少动态效果：跳过动画，但转场后的站点切换照常进行 */
    if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches){
      return Promise.resolve();
    }
    layer.classList.remove('is-on');
    void layer.offsetWidth;
    layer.classList.add('is-on');
    return new Promise(function(resolve){
      setTimeout(function(){ layer.classList.remove('is-on'); resolve(); }, dur || 1000);
    });
  }

  /* ── 覆盖式台词 ── */
  function showQuote(text, dur){
    var box = doc.createElement('div');
    box.className = 'quote-overlay';
    box.innerHTML = '<p>' + text.replace(/\n/g, '<br>') + '</p>';
    doc.body.appendChild(box);
    requestAnimationFrame(function(){ box.classList.add('is-on'); });
    setTimeout(function(){
      box.classList.remove('is-on');
      setTimeout(function(){ box.remove(); }, 700);
    }, (dur || 2500));
  }

  /* ── 导航 ── */
  function sceneOrder(id){ return CFG.order.indexOf(id); }

  function goTo(id, opts){
    opts = opts || {};
    var target = sceneEls[id];
    if (!target) return;
    var from = state.scene;
    if (from === id) return;
    var key = from + '>' + id;
    var tr = TRANSITIONS[key];
    var move = function(){
      state.scene = id;
      var top = target.offsetTop;
      /* 滚动吸附容器里，程序化平滑滚动会被强制吸附打断 —— 期间临时关闭吸附，落位后再精确归位 */
      deck.classList.add('is-free');
      if (deck.scrollTo) deck.scrollTo({ top: top, behavior: opts.instant ? 'auto' : 'smooth' });
      else target.scrollIntoView();
      updateHud(id);
      updateRail(id);
      var settle = function(){
        deck.classList.remove('is-free');
        if (Math.abs(deck.scrollTop - top) > 2){
          deck.scrollTo({ top: top, behavior: 'auto' });
        }
      };
      if (opts.instant) settle();
      else setTimeout(settle, 820);
    };
    if (opts.fx !== false && tr) playFx(tr.fx, tr.dur).then(move);
    else move();
  }

  function updateHud(id){
    var el = sceneEls[id];
    hudStation.textContent = (el && el.getAttribute('data-title')) || '序章';
    var idx = CFG.stations.findIndex(function(s){ return s.id === id; });
    if (id === 'ending') idx = CFG.stations.length - 1;
    var shown = idx < 0 ? 0 : idx + 1;
    hudCount.textContent = (shown < 10 ? '0' + shown : shown) + ' / 0' + CFG.stations.length;
  }

  function updateRail(id){
    var idx = CFG.stations.findIndex(function(s){ return s.id === id; });
    if (id === 'ending') idx = CFG.stations.length - 1;
    var pct = idx < 0 ? 0 : (idx / (CFG.stations.length - 1)) * 100;
    railProgress.style.width = pct + '%';
    railTrain.style.left = Math.min(97, Math.max(3, pct)) + '%';
    var items = railList.querySelectorAll('.rail__station');
    for (var i = 0; i < items.length; i++){
      items[i].classList.toggle('is-current', i === idx);
      items[i].classList.toggle('is-done', i < idx);
    }
  }

  function buildRail(){
    CFG.stations.forEach(function(st, i){
      var li = doc.createElement('li');
      li.className = 'rail__station';
      var btn = doc.createElement('button');
      btn.type = 'button';
      btn.className = 'rail__node';
      btn.setAttribute('aria-label', '跳转到' + st.title);
      btn.addEventListener('click', function(){ goTo(st.id); });
      var label = doc.createElement('span');
      label.className = 'rail__label';
      label.textContent = st.nav;
      li.appendChild(btn); li.appendChild(label);
      railList.appendChild(li);
    });
  }

  /* ── 场景激活 / 粒子 ── */
  var particleHandles = {};
  function attachParticles(){
    Array.prototype.forEach.call(doc.querySelectorAll('.scene__fxcanvas'), function(c){
      var scene = c.closest('.scene');
      if (!scene) return;
      var id = scene.id.replace('scene-','');
      var type = c.getAttribute('data-particles') || 'star';
      var base = type === 'mist' ? 14 : (type === 'petal' ? 40 : 52);
      particleHandles[id] = TT.Particles.attach(c, type, base);
    });
  }

  function setActiveScene(id){
    Array.prototype.forEach.call(doc.querySelectorAll('.scene'), function(s){
      s.classList.toggle('is-active', s.id === 'scene-' + id);
    });
    if (id === 'ending') drawPreview();
    if (id === 'ticket'){
      var t = sceneEls.ticket;
      if (t){
        t.classList.remove('is-entering');
        void t.offsetWidth;
        t.classList.add('is-entering');
        setTimeout(function(){ t.classList.remove('is-entering'); }, 1400);
      }
    }
    Object.keys(particleHandles).forEach(function(k){
      if (particleHandles[k]) particleHandles[k].setActive(k === id);
    });
  }

  function setupResize(){
    var t = null;
    window.addEventListener('resize', function(){
      clearTimeout(t);
      t = setTimeout(applyLayout, 180);
    });
  }

  function setupObserver(){
    if (!('IntersectionObserver' in window)) return;
    var io = new IntersectionObserver(function(entries){
      entries.forEach(function(e){
        if (e.isIntersecting && e.intersectionRatio > 0.55){
          var id = e.target.id.replace('scene-','');
          if (id !== state.scene){
            state.scene = id;
            updateHud(id); updateRail(id);
          }
          setActiveScene(id);
        }
      });
    }, { threshold: [0.55, 0.8] });
    Array.prototype.forEach.call(doc.querySelectorAll('.scene'), function(s){ io.observe(s); });
  }

  /* ── 键盘 / 滑动 ── */
  function setupKeys(){
    doc.addEventListener('keydown', function(e){
      var tag = (e.target && e.target.tagName || '').toLowerCase();
      if (tag === 'input' || tag === 'textarea') return;
      var modal = doc.getElementById('cardModal');
      if (modal && !modal.hidden){
        if (e.key === 'Escape'){ e.preventDefault(); closeCardModal(); }
        return;
      }
      var stuck = doc.getElementById('stuckOverlay');
      if (stuck && !stuck.hidden){
        if (e.key === 'Escape'){
          e.preventDefault();
          var back = stuck.querySelector('[data-act="stuck-back"]');
          if (back) back.click();
        }
        return;
      }
      var i = sceneOrder(state.scene);
      if (e.key === 'ArrowDown' || e.key === 'PageDown'){
        e.preventDefault();
        if (i < CFG.order.length - 1) goTo(CFG.order[i+1]);
      } else if (e.key === 'ArrowUp' || e.key === 'PageUp'){
        e.preventDefault();
        if (i > 0) goTo(CFG.order[i-1]);
      } else if (e.key === 'Home'){
        e.preventDefault(); goTo('envelope');
      } else if (e.key === 'End'){
        e.preventDefault(); goTo('ending');
      } else if (e.key === 'Enter' || e.key === ' '){
        var act = doc.activeElement;
        if (act && act.classList && act.classList.contains('btn') && !act.disabled){
          /* 让浏览器原生触发 click */
        }
      }
    });
  }

  function setupSwipe(){
    var sy = null, sx = null;
    deck.addEventListener('touchstart', function(e){
      if (e.touches.length !== 1) return;
      sy = e.touches[0].clientY; sx = e.touches[0].clientX;
    }, { passive: true });
    deck.addEventListener('touchend', function(e){
      if (sy === null) return;
      var t = e.changedTouches[0];
      var dy = t.clientY - sy, dx = t.clientX - sx;
      sy = null;
      if (Math.abs(dy) > 62 && Math.abs(dy) > Math.abs(dx)*1.3){
        var i = sceneOrder(state.scene);
        if (dy < 0 && i < CFG.order.length - 1) goTo(CFG.order[i+1]);
        else if (dy > 0 && i > 0) goTo(CFG.order[i-1]);
      }
    }, { passive: true });
  }

  /* ── 图片加载 / 失败兜底 ── */
  function setupImages(){
    Array.prototype.forEach.call(doc.querySelectorAll('.scene__bg img'), function(img){
      var scene = img.closest('.scene');
      var id = scene ? scene.id.replace('scene-','') : '';
      if (CFG.objPos[id]) img.style.objectPosition = CFG.objPos[id];
      if (CFG.imageFormat === 'webp'){
        var cur = img.getAttribute('src') || '';
        img.setAttribute('src', cur.replace(/\.png$/i, '.webp'));
      }
      img.addEventListener('load', function(){
        img.classList.add('is-loaded');
        var p = (isNarrow() && CFG.objPosMobile && CFG.objPosMobile[id]) || CFG.objPos[id];
        if (p) img.style.objectPosition = p;
      });
      img.addEventListener('error', function(){
        if (scene) scene.classList.add('is-missing');
      });
      if (img.complete && img.naturalWidth > 0) img.classList.add('is-loaded');
      else if (img.complete && img.naturalWidth === 0 && scene) scene.classList.add('is-missing');
    });

    doc.addEventListener('click', function(e){
      var btn = e.target.closest && e.target.closest('[data-act="retry-img"]');
      if (!btn) return;
      var scene = btn.closest('.scene');
      if (!scene) return;
      var img = scene.querySelector('.scene__bg img');
      if (!img) return;
      scene.classList.remove('is-missing');
      img.classList.remove('is-loaded');
      var src = img.getAttribute('src');
      img.setAttribute('src', src.split('?')[0] + '?r=' + Date.now());
      toast('正在重新加载插画…');
    });
  }

  /* ── 声音系统（默认静音，缺文件只提示不影响流程） ── */
  var audio = { on:false, ready:0, els:[] };
  function setupAudio(){
    audioBtn.addEventListener('click', function(){
      if (audio.on){ stopAudio(); return; }
      var sources = [];
      var names = ['train','wind','match','piano','birthday'];
      names.forEach(function(n){
        var a = new Audio();
        a.preload = 'auto';
        a.loop = true;
        a.volume = 0.42;
        a.src = CFG.audio[n];
        a.addEventListener('canplaythrough', function(){
          audio.ready++;
          if (audio.ready === 1) toast('声音已开启');
        });
        a.addEventListener('error', function(){ /* 静默失败 */ });
        sources.push(a);
      });
      audio.els = sources;
      setTimeout(function(){
        if (audio.ready === 0){
          sources.forEach(function(a){ try { a.pause(); } catch(e){} });
          toast('未找到音频文件（assets/audio/），已保持静音，页面不受影响。');
          audioBtn.setAttribute('aria-pressed','false');
          audioBtn.setAttribute('aria-label','开启声音');
          audioLabel.textContent = '声音';
          audio.els = [];
          return;
        }
        audio.on = true;
        audioBtn.setAttribute('aria-pressed','true');
        audioBtn.setAttribute('aria-label','关闭声音');
        audioLabel.textContent = '静音';
        sources.forEach(function(a){
          var p = a.play();
          if (p && p.catch) p.catch(function(){});
        });
      }, 2200);
    });
  }
  function stopAudio(){
    audio.on = false;
    audio.els.forEach(function(a){ try { a.pause(); } catch(e){} });
    audio.els = [];
    audio.ready = 0;
    audioBtn.setAttribute('aria-pressed','false');
    audioBtn.setAttribute('aria-label','开启声音');
    audioLabel.textContent = '声音';
  }

  /* ── 麦克风吹气 ── */
  var micState = { stream:null, ctx:null, analyser:null, raf:null };
  function requestMic(onLevel, onFail){
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia){
      toast('当前浏览器不支持麦克风，请点击“轻轻吹灭”。');
      if (onFail) onFail();
      return;
    }
    navigator.mediaDevices.getUserMedia({ audio:true }).then(function(stream){
      micState.stream = stream;
      var AC = window.AudioContext || window.webkitAudioContext;
      micState.ctx = new AC();
      var src = micState.ctx.createMediaStreamSource(stream);
      var analyser = micState.ctx.createAnalyser();
      analyser.fftSize = 1024;
      analyser.smoothingTimeConstant = 0.72;
      src.connect(analyser);
      micState.analyser = analyser;
      var data = new Uint8Array(analyser.frequencyBinCount);
      var sustained = 0;
      function loop(){
        micState.raf = requestAnimationFrame(loop);
        analyser.getByteFrequencyData(data);
        var low = 0, sum = 0;
        for (var i = 1; i < 12; i++){ low += data[i]; sum += data[i]; }
        low /= 11;
        var level = Math.min(1, (low / 90) * 1.9);
        if (onLevel) onLevel(level);
        if (level > 0.16){ sustained += 1; } else { sustained = Math.max(0, sustained - 1); }
        if (sustained > 14) finish();
      }
      loop();
      toast('请对着麦克风轻轻吹气…');
    }).catch(function(){
      toast('麦克风未授权，已切换为按钮吹灭。');
      if (onFail) onFail();
    });
    function finish(){
      stopMic();
      if (onFail) onFail();
    }
  }
  function stopMic(){
    if (micState.raf) cancelAnimationFrame(micState.raf), micState.raf = null;
    if (micState.stream){ micState.stream.getTracks().forEach(function(t){ t.stop(); }); micState.stream = null; }
    if (micState.ctx && micState.ctx.close){ try { micState.ctx.close(); } catch(e){} micState.ctx = null; }
  }

  /* ── 记忆卡片 ── */
  /* ── 照片素材（生日贺卡用） ── */
  var photoImg = null, photoReady = false, photoFallbackImg = null, photoFallbackTried = false;

  /* 本地文件模式（file://）下，磁盘图片会把画布标记为「污染」，导致贺卡无法导出。
     因此先判断协议：file:// 直接用内嵌的 base64 副本（assets/js/photo-data.js）。 */
  function photoSource(){
    if (location.protocol === 'file:' && window.TT_PHOTO_DATA) return window.TT_PHOTO_DATA;
    return (CFG.photo && CFG.photo !== 'auto') ? CFG.photo : 'assets/images/08-photo.jpg';
  }
  function loadPhoto(){
    if (photoReady) return Promise.resolve(photoImg);
    return new Promise(function(resolve){
      var im = new Image();
      im.onload = function(){ photoImg = im; photoReady = true; resolve(im); };
      im.onerror = function(){ photoReady = true; resolve(null); };
      im.src = photoSource();
    });
  }
  /* 备用：加载内嵌照片副本 */
  function loadFallbackPhoto(){
    if (photoFallbackImg) return Promise.resolve(photoFallbackImg);
    if (!window.TT_PHOTO_DATA) return Promise.resolve(null);
    return new Promise(function(resolve){
      var im = new Image();
      im.onload = function(){ photoFallbackImg = im; resolve(im); };
      im.onerror = function(){ resolve(null); };
      im.src = window.TT_PHOTO_DATA;
    });
  }
  function canvasTainted(canvas){
    try { canvas.getContext('2d').getImageData(0, 0, 1, 1); return false; }
    catch(e){ return true; }
  }
  /* 绘制贺卡；若画布被污染则改用内嵌照片副本重绘 */
  function paintCard(canvas, scale){
    try { drawCard(canvas, scale); } catch(e){ return Promise.resolve(); }
    if (!canvasTainted(canvas)) return Promise.resolve();
    if (photoFallbackTried) return Promise.resolve();
    photoFallbackTried = true;
    return loadFallbackPhoto().then(function(im){
      if (!im) return;
      photoImg = im; photoReady = true;
      try { drawCard(canvas, scale); } catch(e){}
    });
  }

  /* ── 生日贺卡：照片 + 祝福语 ── */
  function drawCard(canvas, scale){
    var W = 600, H = 800;
    canvas.width = W * scale; canvas.height = H * scale;
    var ctx = canvas.getContext('2d');
    ctx.scale(scale, scale);
    ctx.textAlign = 'center';

    var bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, '#0a1c33'); bg.addColorStop(0.52, '#123b5c'); bg.addColorStop(1, '#1c6d8d');
    ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);

    var glow = ctx.createRadialGradient(W/2, 70, 0, W/2, 70, W*0.86);
    glow.addColorStop(0, 'rgba(255,238,206,.24)'); glow.addColorStop(1, 'rgba(255,238,206,0)');
    ctx.fillStyle = glow; ctx.fillRect(0, 0, W, H);

    for (var i = 0; i < 34; i++){
      var bx = Math.random()*W, by = Math.random()*H, br = 1 + Math.random()*4.2;
      ctx.globalAlpha = 0.1 + Math.random()*0.3;
      ctx.strokeStyle = 'rgba(220,244,255,.9)'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.arc(bx, by, br, 0, Math.PI*2); ctx.stroke();
    }
    ctx.globalAlpha = 1;

    /* 照片 */
    var px = 126, py = 40, pw = 348, ph = 441;
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,.55)'; ctx.shadowBlur = 26; ctx.shadowOffsetY = 10;
    roundRect(ctx, px-11, py-11, pw+22, ph+22, 14);
    ctx.fillStyle = '#fbf6ec'; ctx.fill();
    ctx.restore();

    ctx.save();
    roundRect(ctx, px, py, pw, ph, 6); ctx.clip();
    if (photoImg && photoImg.naturalWidth){
      var rr = Math.max(pw/photoImg.naturalWidth, ph/photoImg.naturalHeight);
      var dw = photoImg.naturalWidth*rr, dh = photoImg.naturalHeight*rr;
      ctx.drawImage(photoImg, px+(pw-dw)/2, py+(ph-dh)/2, dw, dh);
    } else {
      var pg = ctx.createLinearGradient(px, py, px+pw, py+ph);
      pg.addColorStop(0, '#1d3450'); pg.addColorStop(1, '#0d1b2e');
      ctx.fillStyle = pg; ctx.fillRect(px, py, pw, ph);
      ctx.fillStyle = 'rgba(240,232,214,.55)';
      ctx.font = '15px "Songti SC", serif';
      ctx.fillText('瑞 法 与 学 长', px+pw/2, py+ph/2);
    }
    ctx.restore();

    /* 祝福语 */
    ctx.fillStyle = '#f4dcb0';
    ctx.font = '600 29px "Songti SC", "Noto Serif SC", serif';
    ctx.fillText('生日快乐，亲爱的瑞法', W/2, 540);

    ctx.fillStyle = 'rgba(246,236,220,.9)';
    ctx.font = '16px "Songti SC", "Noto Serif SC", serif';
    ctx.fillText('愿你被温柔记得，', W/2, 590);
    ctx.fillText('也愿你在每一个新的年纪，', W/2, 616);
    ctx.fillText('都能遇见属于自己的光。', W/2, 642);

    ctx.fillStyle = 'rgba(244,220,176,.92)';
    ctx.font = '16px "Kaiti SC", "STKaiti", serif';
    ctx.fillText('“火柴不仅仅可以用来催眠，也可以许愿哦！”', W/2, 684);

    /* 海浪与小鱼剪影 */
    var wave = ctx.createLinearGradient(0, 706, 0, H);
    wave.addColorStop(0, 'rgba(88,190,224,.5)'); wave.addColorStop(1, 'rgba(18,74,112,.8)');
    ctx.fillStyle = wave;
    ctx.beginPath();
    ctx.moveTo(0, H); ctx.lineTo(0, 740);
    ctx.quadraticCurveTo(W*0.18, 708, W*0.36, 736);
    ctx.quadraticCurveTo(W*0.56, 764, W*0.74, 732);
    ctx.quadraticCurveTo(W*0.88, 708, W, 728);
    ctx.lineTo(W, H); ctx.closePath(); ctx.fill();

    ctx.fillStyle = 'rgba(10,40,66,.75)';
    ctx.beginPath();
    ctx.moveTo(W*0.60, 730);
    ctx.quadraticCurveTo(W*0.68, 700, W*0.79, 708);
    ctx.quadraticCurveTo(W*0.85, 714, W*0.87, 730);
    ctx.closePath(); ctx.fill();
    ctx.beginPath();
    ctx.moveTo(W*0.87, 724); ctx.lineTo(W*0.96, 702); ctx.lineTo(W*0.94, 732); ctx.closePath(); ctx.fill();

    ctx.fillStyle = 'rgba(240,248,255,.66)';
    ctx.font = '12px "Songti SC", serif';
    ctx.fillText('时 间 列 车 · 瑞 法 生 日 回 忆 录', W/2, 776);
  }

  /* ── 贺卡弹层 ── */
  function openCardModal(){
    var modal = doc.getElementById('cardModal');
    if (!modal) return;
    modal.hidden = false;
    requestAnimationFrame(function(){ modal.classList.add('is-on'); });
    var cv = doc.getElementById('modalCardCanvas');
    loadPhoto().then(function(){ paintCard(cv, 2); });
    var close = modal.querySelector('.cardmodal__close');
    if (close) setTimeout(function(){ try { close.focus(); } catch(e){} }, 320);
  }
  function closeCardModal(){
    var modal = doc.getElementById('cardModal');
    if (!modal) return;
    modal.classList.remove('is-on');
    setTimeout(function(){ modal.hidden = true; }, 280);
  }
  function saveCardImage(){
    var cv = doc.createElement('canvas');
    loadPhoto().then(function(){
      return paintCard(cv, 2);
    }).then(function(){
      if (cv.toBlob){
        cv.toBlob(function(blob){
          if (!blob){ toast('保存失败，请重试。'); return; }
          var file = null;
          try { file = new File([blob], '瑞法-生日快乐-时间列车.png', { type:'image/png' }); } catch(e){}
          if (file && navigator.canShare && navigator.canShare({ files:[file] })){
            navigator.share({ files:[file], title:'生日快乐，亲爱的瑞法' }).catch(function(){
              fallbackDownload(blob);
            });
            return;
          }
          fallbackDownload(blob);
        }, 'image/png');
      } else {
        var url = cv.toDataURL('image/png');
        var a = doc.createElement('a'); a.href = url; a.download = '瑞法-生日快乐-时间列车.png';
        doc.body.appendChild(a); a.click(); a.remove();
        toast('生日贺卡已保存。');
      }
    });
  }
  function fallbackDownload(blob){
    var url = URL.createObjectURL(blob);
    var isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent);
    if (isIOS){
      window.open(url, '_blank');
      toast('在新页面长按图片即可保存到相册。');
    } else {
      var a = doc.createElement('a'); a.href = url; a.download = '瑞法-生日快乐-时间列车.png';
      doc.body.appendChild(a); a.click(); a.remove();
      toast('生日贺卡已保存到下载目录。');
    }
    setTimeout(function(){ URL.revokeObjectURL(url); }, 9000);
  }

  function roundRect(ctx, x, y, w, h, r){
    ctx.beginPath();
    ctx.moveTo(x+r, y);
    ctx.arcTo(x+w, y, x+w, y+h, r);
    ctx.arcTo(x+w, y+h, x, y+h, r);
    ctx.arcTo(x, y+h, x, y, r);
    ctx.arcTo(x, y, x+w, y, r);
    ctx.closePath();
  }
  function findImage(key){
    var scene = sceneEls[key];
    if (!scene) return null;
    var img = scene.querySelector('.scene__bg img');
    return img && img.naturalWidth ? img : null;
  }

  function drawPreview(){
    var preview = doc.getElementById('cardCanvas');
    if (!preview) return;
    try { drawCard(preview, 1); } catch(err){ console.warn('卡片预览绘制失败', err); }
    if (!photoReady){
      loadPhoto().then(function(){
        paintCard(preview, 1);
      });
    }
  }
  function copyWish(){
    var text = CFG.copy.blessing.replace(/\n/g, '\n') + '\n\n' + CFG.copy.sign;
    var full = '瑞法，生日快乐！\n' + text + '\n\n“火柴不仅仅可以用来催眠，也可以许愿哦！”';
    function fallback(){
      var ta = doc.createElement('textarea');
      ta.value = full;
      ta.setAttribute('readonly','');
      ta.style.position = 'fixed'; ta.style.opacity = '0';
      doc.body.appendChild(ta); ta.select();
      var ok = false;
      try { ok = doc.execCommand('copy'); } catch(e){ ok = false; }
      ta.remove();
      toast(ok ? '生日祝福已复制。' : '复制失败，请手动选择文字复制。');
    }
    if (navigator.clipboard && navigator.clipboard.writeText){
      navigator.clipboard.writeText(full).then(function(){ toast('生日祝福已复制。'); }, fallback);
    } else fallback();
  }

  /* ── 存档 ── */
  function save(){
    try {
      var keep = { flower:state.done.flower, lab:state.done.lab, train:state.done.train,
                   record:state.done.record, baiyun:state.done.baiyun };
      localStorage.setItem(CFG.storageKey, JSON.stringify(keep));
    } catch(e){}
  }
  function load(){
    try {
      var raw = localStorage.getItem(CFG.storageKey);
      if (!raw) return null;
      var data = JSON.parse(raw);
      var last = null;
      ['flower','lab','train','record','baiyun'].forEach(function(k){
        if (data && data[k]) last = k;
      });
      return last;
    } catch(e){ return null; }
  }
  function clearSave(){ try { localStorage.removeItem(CFG.storageKey); } catch(e){} }

  /* ── 应用热点 / 雾气 / 构图坐标（config.js 可覆盖） ── */
  function isNarrow(){ return window.innerWidth < 860; }

  function applyLayout(){
    var narrow = isNarrow();
    var hs = (CFG.hotspots && (narrow ? CFG.hotspots.mobile : CFG.hotspots.desktop)) || {};
    Object.keys(hs).forEach(function(key){
      var node = doc.querySelector('.hotspot--' + key);
      var c = hs[key];
      if (!node || !c) return;
      if (c.left) node.style.left = c.left;
      if (c.top) node.style.top = c.top;
      if (c.width) node.style.width = c.width;
      if (c.height) node.style.height = c.height;
    });

    /* 车窗雾气 */
    var fogCfg = CFG.fog && (narrow ? CFG.fog.mobile : CFG.fog.desktop);
    var fogEl = doc.getElementById('fogPanel');
    if (fogEl && fogCfg){
      fogEl.style.left = fogCfg.left;
      fogEl.style.top = fogCfg.top;
      fogEl.style.width = fogCfg.width;
      fogEl.style.height = fogCfg.height;
    }

    /* 每张图在窄屏下的取景 */
    Object.keys(CFG.objPos || {}).forEach(function(id){
      var scene = sceneEls[id];
      if (!scene) return;
      var img = scene.querySelector('.scene__bg img');
      if (!img) return;
      var p = (narrow && CFG.objPosMobile && CFG.objPosMobile[id]) || CFG.objPos[id];
      if (p) img.style.objectPosition = p;
    });
  }

  /* ── 行为绑定 ── */
  function setupActions(){
    doc.addEventListener('click', function(e){
      var btn = e.target.closest && e.target.closest('[data-act]');
      if (!btn) return;
      var act = btn.getAttribute('data-act');

      if (act === 'start-train'){
        btn.disabled = true;
        playFx('streaks', 950).then(function(){ goTo('flower', { fx:false }); });
        return;
      }
      if (act === 'skip-intro'){ goTo('flower'); return; }
      if (act === 'skip-scene'){
        var scene = btn.closest('.scene');
        var id = scene ? scene.id.replace('scene-','') : '';
        var next = SKIP_NEXT[id];
        if (next) goTo(next);
        return;
      }
      if (act === 'replay'){
        state.done = {}; state.match = { lit:0, blown:false }; state.cake = { wished:false };
        clearSave();
        goTo('intro');
        toast('列车已回到起点。');
        return;
      }
      if (act === 'save-card'){ openCardModal(); return; }
      if (act === 'card-close'){ closeCardModal(); return; }
      if (act === 'card-save'){ saveCardImage(); return; }
      if (act === 'copy-wish'){ copyWish(); return; }
    });
  }

  /* ── 初始化 ── */
  function boot(){
    buildRail();
    applyLayout();
    setupImages();
    attachParticles();
    setupObserver();
    setupResize();
    setupKeys();
    setupSwipe();
    setupAudio();
    setupActions();

    Object.keys(TT.Scenes).forEach(function(k){
      try { TT.Scenes[k].init(); } catch(err){ console.warn('场景初始化失败：' + k, err); }
    });

    setActiveScene('envelope');
    updateHud('envelope');
    updateRail('envelope');

    var checkpoint = load();
    if (checkpoint){
      var intro = doc.getElementById('scene-envelope');
      if (!intro) return;
      var holder = intro.querySelector('.envelope__text');
      var box = doc.createElement('div');
      box.className = 'actions actions--center';
      var cont = doc.createElement('button');
      cont.type = 'button'; cont.className = 'btn btn--soft';
      var title = (CFG.stations.find(function(s){ return s.id === checkpoint; }) || {}).title || checkpoint;
      cont.textContent = '继续上次的旅程 · ' + title;
      cont.addEventListener('click', function(){ goTo(checkpoint); });
      var reset = doc.createElement('button');
      reset.type = 'button'; reset.className = 'btn btn--text';
      reset.textContent = '重新开始';
      reset.addEventListener('click', function(){ clearSave(); box.remove(); toast('已清除上次的进度。'); });
      box.appendChild(cont); box.appendChild(reset);
      holder.appendChild(box);
    }
  }

  TT.App = {
    state: state,
    goTo: goTo,
    toast: toast,
    playFx: playFx,
    showQuote: showQuote,
    requestMic: requestMic,
    stopMic: stopMic,
    markDone: function(name){
      state.done[name] = true;
      save();
    },
    drawCard: drawCard
  };

  if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', boot);
  else boot();
})();

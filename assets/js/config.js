/* ============================================================
   config.js — 全部可调参数（图片路径 / 文案 / 坐标 / 音频）
   ============================================================ */
window.TT = window.TT || {};

window.TT.CONFIG = {
  /* 六张插画：放入 assets/images/ 目录，文件名保持不变即可自动显示。
     同时会自动尝试加载同名 .webp（体积更小），没有也能正常运行。 */
  images: {
    envelope: 'assets/images/00-envelope.png',
    ticket:   'assets/images/00-ticket.png',
    flower: 'assets/images/01-flower.png',
    lab:    'assets/images/02-lab.png',
    train:  'assets/images/03-train.png',
    record: 'assets/images/04-record.png',
    baiyun: 'assets/images/05-baiyun.png',
    match:  'assets/images/06-match.png'
  },

  /* 每张图里人物所在位置（object-position），避免裁掉脸、手、符纸、唱片 */
  objPos: {
    envelope: '50% 50%',
    ticket:   '50% 50%',
    flower: '50% 50%',
    lab:    '50% 50%',
    train:  '50% 50%',
    record: '52% 50%',
    baiyun: '50% 50%',
    match:  '50% 42%',
    cake:   '50% 46%'
  },
  objPosMobile: {
    cake:   '50% 40%',
    baiyun: '50% 91%',
    record: '52% 50%',
    match:  '36% 45%'
  },


  /* 底部轨道上的站点 */
  stations: [
    { id: 'flower', nav: '初遇', title: '第一站・孤挺花田' },
    { id: 'lab',    nav: '晚餐', title: '第二站・实验室里的晚餐' },
    { id: 'train',  nav: '远行', title: '第三站・开往远方的列车' },
    { id: 'record', nav: '唱片', title: '第四站・巴赫G弦上的咏叹调' },
    { id: 'baiyun', nav: '白云山', title: '第五站・白云山的月色' },
    { id: 'match',  nav: '遗忘', title: '第六站・三根火柴' },
    { id: 'cake',   nav: '许愿', title: '终章・海洋蛋糕与许愿' }
  ],

  /* 交互热点：按你的插画位置微调（left/top 为整幅画面的百分比）
     例：{ left:'58%', top:'30%', width:'92px', height:'92px' } */
  hotspots: {
    desktop: {
      flower:   { left:'87%', top:'52%', width:'112px', height:'112px' },
      water:    { left:'49%', top:'50%', width:'92px',  height:'92px' },
      noodle:   { left:'48%', top:'71%', width:'150px', height:'108px' },
      wine:     { left:'54%', top:'46%', width:'104px', height:'120px' },
      record:   { left:'64%', top:'42%', width:'112px', height:'112px' },
      talisman: { left:'21%', top:'53%', width:'104px', height:'104px' },
      envelope: { left:'48%', top:'33%', width:'38%', height:'50%' }
    },
    mobile: {
      flower:   { left:'28%', top:'50%', width:'64px', height:'64px' },
      water:    { left:'47%', top:'53%', width:'70px', height:'70px' },
      noodle:   { left:'47%', top:'63%', width:'116px', height:'82px' },
      wine:     { left:'53%', top:'45%', width:'80px',  height:'92px' },
      record:   { left:'62%', top:'42%', width:'90px',  height:'90px' },
      talisman: { left:'21%', top:'83%', width:'78px',  height:'78px' },
      envelope: { left:'50%', top:'31%', width:'72%', height:'46%' }
    }
  },

  /* 列车车窗上的雾气区域（可擦） */
  fog: {
    desktop: { left:'76%', top:'8%',  width:'22%', height:'38%' },
    mobile:  { left:'46%', top:'16%', width:'30%', height:'28%' }
  },

  /* 扫雪区域：画面中真正堆着雪、可被推开的部分 */
  sweepStage: {
    desktop: { x0:0.58, y0:0.46, x1:0.88, y1:0.78 },
    mobile:  { x0:0.40, y0:0.44, x1:0.72, y1:0.74 }
  },


  /* 图片格式：'png' 或 'webp'
     若把同名 .webp 放进 assets/images/，把这里改成 'webp' 即可（体积更小、加载更快）。 */
  imageFormat: 'webp',

  /* 生日贺卡里的照片（本地服务器模式直接读这个文件；
     双击 index.html 打开时会自动改用 assets/js/photo-data.js 里的内嵌副本） */
  photo: 'assets/images/08-photo.jpg',

  /* 场景顺序（状态机） */
  order: ['envelope','ticket','flower','lab','train','record','baiyun','match','cake','ending'],

  /* 台词 */
  copy: {
    flowerLine: '“学长，给你，甜的”',
    labNoodle: '“很有锅气，香而不焦”',
    labWine:   '“能吃出米稻上的阳光和芽菜腌制时与盐巴厮磨的岁月”',
    trainSecret: '“如果旅途足够长，是不是就能把所有遗憾都留在路上？”',
    recordQuote: '“学长，我喜欢你很久了，看看我吧”',
    talismanWish: '愿她永远记得花田的风、实验室的灯光、远方的雪，\n也愿她即使忘记一切，仍能被爱温柔地找到。',
    talismanKeep: '“如果记忆一定会消失，\n那就让心愿替我留下来。”',
    matchLines: [
      '第一根，忘掉花田的初见。',
      '第二根，忘掉列车与远方。',
      '第三根，忘掉白云山的月色，\n以及那张没有送出去的心愿。'
    ],
    matchNarration: '第一根，忘掉花田的初见。<br>第二根，忘掉远行与雪。<br>第三根，忘掉月色与心愿。',
    blowPrompt: '“轻轻吹灭最后一根火柴。”',
    matchWish: '“火柴不仅仅可以用来催眠，也可以许愿哦！”',
    endingQuote: '“火柴不仅仅可以用来催眠，也可以许愿哦！”',
    blessing: '愿你被温柔记得，\n也愿你在每一个新的年纪，\n都能遇见属于自己的光。',
    sign: '生日快乐，亲爱的瑞法。'
  },

  /* 记忆卡片上的六段缩略图 */
  cardThumbs: [
    { key: 'flower', name: '初遇' },
    { key: 'lab',    name: '晚餐' },
    { key: 'train',  name: '远行' },
    { key: 'record', name: '唱片' },
    { key: 'baiyun', name: '白云山' },
    { key: 'match',  name: '火柴' }
  ],

  /* 声音：assets/js/audio.js 是声音引擎
     · bach —— 巴赫《G 弦上的咏叹调》：点开唱片时淡入，之后无缝循环
     · bed —— 同一段录音的「裁剪版」，只保留页面用到的两段（2.6MB）；
             优先加载它，加载失败自动回退到完整录音 bach
     · volume —— master 总音量 / bgm 音乐 / amb 氛围音 / sfx 动作音效
     · 每一站的氛围音与所有动作音效都是 Web Audio 实时合成，不需要额外文件
     声音默认静音，点右上角「声音」按钮后才开启。 */
  audio: {
    bach: 'assets/audio/bach.mp3',
    bed: 'assets/audio/bach-bed.mp3',
    segments: {
      bed:  { introStart: 0, introLen: 26, loopStart: 26, loopLen: 80, xfade: 3 },
      bach: { introStart: 6, introLen: 26, loopStart: 146, loopLen: 80, xfade: 3 }
    },
    volume: { master: 0.9, bgm: 0.26, amb: 0.16, sfx: 0.5 }
  },

  storageKey: 'tt-memory-train-v1'
};

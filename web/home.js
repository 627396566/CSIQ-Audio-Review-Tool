'use strict';
(() => {
  const $ = id => document.getElementById(id);
  const copy = {
    product:'复盘工具', brandTitle:'CSIQ Audio 复盘工具', skip:'跳到播放器', story:'开发初衷', guide:'使用说明', close:'关闭回合',
    kicker:'Counter-Strike · Demo 复盘', title1:'让游戏里的声音，', title2:'也能被看见。',
    intro:'打开双声道录音或游戏录像，沿着时间轴查看枪声、脚步和道具声，了解它们从哪个方向传来。识别在本机完成。',
    open:'打开录音或录像', formats:'双声道 WAV · FLAC · MP3 · MP4 · WebM',cancel:'取消',pov:'录像画面',captions:'声音字幕',bearing:'声源方向',saveModel:'保存识别报告',
    sourceTip:'当前打开的是源码版。请同时选择配套的 .csiq 模型和录音，或使用已打包的播放器。', helpLink:'了解使用方式', privacy:'文件只在本机处理，无需联网。', art:'声音图谱',
    prevCue:'上一条提示',nextCue:'下一条提示',review:'回合复盘', change:'更换录音或录像', report:'添加配套文件', play:'播放', mute:'静音',
    current:'此刻的提示', log:'提示记录', index:'查看整回合索引', save:'保存声道报告', image:'添加地图 PNG',
    fileHelp:'可选配同步录像、个人轨迹 CSV、沙二底图 PNG 或同一录音的识别报告。',
    mapHelp:'标记对应发声时刻。渐淡扇形只表示方向，带边框的扇形还表示大致距离。',
    older:'上一页', newer:'下一页', similarTitle:'寻找相似声音', similarHint:'在感兴趣的声音处暂停，将这一小段与本回合其他片段进行比较。', find:'比较这一刻',
    storyTitle:'希望能帮上一点小忙。',
    story1:'我最初做 CSIQ，是想开发一款 CS 的 Demo 分析工具，弄清楚选手在做出决定的那一刻，能掌握哪些信息。后来，当我看见脚步声和枪声出现在屏幕上时，忽然想到，这些提示或许也能让有听力障碍的朋友享受 CS 的乐趣。',
    story2:'我的人生目标，是通过发展科技，为更多的人带来幸福。如果这个项目能给使用它的人带来一点点帮助，我就会很开心。',
    story3:'随着 AI 的发展，越来越多的人能更轻松地把想象变成现实。感谢大语言模型的进步，让我有机会亲手做出这个过去只能在脑海里想象的项目。',
    how:'回看一局比赛。',
    q1:'能直接打开 .dem 文件吗？',a1:'请先录制一个视角的声音或画面。支持 44.1 或 48 kHz、16 位 PCM 双声道 WAV（最大 128 MiB），以及浏览器可解码的双声道 FLAC、MP3、M4A、Ogg、Opus、MP4 或 WebM（最大 180 MiB、5 分钟）。暂不支持直接打开 .dem。',
    q2:'怎样看脚步、枪声和道具？',a2:'两个下载包都内置了 Soundprint 1。打开录音后，可点“下一条提示”查看识别结果。扇形表示发声时相对听者的方向，有足够证据时显示距离范围。可直接打开录像，也可以同时选择起点相同的录像和 WAV。',
    q3:'沙二地图怎么用？',a3:'加载同步的 64 Hz 听者轨迹 CSV 后，声源方向会投影到地图坐标网格上。可选正北向 1024 × 1024 沙二底图 PNG。没有听者坐标和朝向时，只能估算相对方位。标记无法确定玩家阵营或当前位置。',
    q4:'如何不靠听觉复盘？',a4:'播放时默认静音。可以观察两条声道波形，点“上一条提示”或“下一条提示”逐条查看，也可以点击列表中的时间。打开整回合索引能直接跳到想看的时刻。录音只在本机处理，请使用有权复盘的素材。',
    legal:'独立无障碍项目。Counter-Strike 是 Valve Corporation 的商标。',up:'返回顶部 ↑'
  };
  let zh = new URLSearchParams(location.search).get('lang') === 'zh' || /\/zh\.html$/i.test(location.pathname);
  const elements = [...document.querySelectorAll('[data-copy]')].map(e => [e,e.textContent]);
  window.t = (en,cn) => zh ? cn : en;
  function language(chinese) {
    zh = chinese;
    document.documentElement.lang = zh ? 'zh-CN' : 'en';
    document.title = t('CSIQ Audio Review Tool · Counter-Strike', 'CSIQ Audio 复盘工具 · Counter-Strike');
    for (const [e,original] of elements) e.textContent = zh ? copy[e.dataset.copy] : original;
    $('en').setAttribute('aria-pressed',String(!zh));
    $('zh').setAttribute('aria-pressed',String(zh));
    document.querySelector('nav').setAttribute('aria-label',t('Main','导航'));
    for (const [id,en,cn] of [
      ['scrub','Seek','播放进度'],['back','Back 5 seconds','后退 5 秒'],['forward','Forward 5 seconds','前进 5 秒'],
      ['speed','Playback speed','播放速度'],['log','Cue history','提示记录'],['filters','Filter cues','声音筛选'],
      ['filelist','Loaded files','已加载文件'],['radar','Dust II sound estimates','沙二声源估计图'],['direction','Sound direction at onset','发声时的声源方向']
    ]) $(id).setAttribute('aria-label',t(en,cn));
    window.dispatchEvent(new Event('csiq-language'));
  }
  $('en').onclick=()=>language(false);
  $('zh').onclick=()=>language(true);
  language(zh);
  // Original abstract illustration. It is decorative, contains no predictions or fabricated readings.
  const draw = (parent, tag, attributes) => {
    const node=document.createElementNS('http://www.w3.org/2000/svg',tag);
    for(const [k,v] of Object.entries(attributes)) node.setAttribute(k,String(v));
    $(parent).append(node);
  };
  for(const r of [55,96,137,180,222]) draw('rings','circle',{cx:280,cy:197.5,r});
  for(let i=0;i<120;i++){
    let a=Math.PI*i/60;
    const p = r => [280+Math.cos(a)*r,197.5+Math.sin(a)*r];
    draw('rings','path',{d:'M'+p(175)+'L'+p(i%5===0?187:181),'stroke-opacity':'.6'});
  }
  for(let i=0;i<63;i++) {
    let d='';
    for(let x=-10;x<572;x+=3) {
      const z=(x-277)/98, f=(i-31)/31;
      const y=197.5+Math.exp(-z*z*.49)*(104*Math.sin(4*z-f*2-1.2)+22*Math.sin(7*z+f*1.7)+f*45)+f*8;
      d+=(x===-10?'M':'L')+x+' '+y.toFixed(2);
    }
    draw('waves','path',{d,opacity:.28+(i%6===0?.43:0),'stroke-width':i%6===0?1.4:.84});
  }
})();

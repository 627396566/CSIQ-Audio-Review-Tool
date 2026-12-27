'use strict';
(() => {
  const $ = id => document.getElementById(id);
  const copy = {
    product:'复盘工具', brandTitle:'CSIQ Audio 复盘工具', skip:'跳到播放器', story:'开发初衷', guide:'使用说明', close:'关闭回合',
    kicker:'Counter-Strike · Demo 复盘', title1:'让游戏里的声音，', title2:'也能被看见。',
    intro:'从选手视角回看一局比赛。打开双声道录音，添加配套报告，沿时间轴查看脚步、枪声和道具交互。',
    open:'打开双声道 WAV', helpLink:'了解使用方式', privacy:'文件只在本机处理，无需联网。', art:'声音图谱',
    prevCue:'上一条提示',nextCue:'下一条提示',review:'回合复盘', change:'更换 WAV', report:'添加报告或地图', play:'播放', mute:'静音',
    current:'此刻的提示', log:'提示记录', index:'查看整回合索引', save:'保存声道报告', image:'添加地图 PNG',
    fileHelp:'可添加匹配的 JSON 声音报告、64 Hz 个人轨迹 CSV 或自己的沙二底图 PNG。支持一次选中这四个文件。',
    mapHelp:'标记表示发声时的估计位置。扇形只表示方向，连线起点是听者当时的位置。',
    older:'上一页', newer:'下一页', similarTitle:'寻找相似声音', similarHint:'在感兴趣的声音处暂停，将这一小段与本回合其他片段进行比较。', find:'比较这一刻',
    storyTitle:'希望能帮上一点小忙。',
    story1:'我最初做 CSIQ，是想开发一款 CS 的 Demo 分析工具，弄清楚选手在做出决定的那一刻，能掌握哪些信息。后来，当我看见脚步声和枪声出现在屏幕上时，忽然想到，这些提示或许也能让有听力障碍的朋友享受 CS 的乐趣。',
    story2:'我的人生目标，是通过发展科技，为更多的人带来幸福。如果这个项目能给使用它的人带来一点点帮助，我就会很开心。',
    story3:'随着 AI 的发展，越来越多的人能更轻松地把想象变成现实。感谢大语言模型的进步，让我有机会亲手做出这个过去只能在脑海里想象的项目。',
    how:'回看一局比赛。',
    q1:'能直接打开 .dem 文件吗？',a1:'请先准备从一名选手的 Demo 视角录制的 WAV。支持 44.1 或 48 kHz、16 位 PCM 双声道，最大 128 MiB。播放器读取录音和可选的配套文件，暂不支持直接打开 .dem。',
    q2:'怎样看脚步、枪声和道具？',a2:'单独打开 WAV 可查看声音起点和左右声道差异。添加同一录音的 CSIQ Audio 2.0 JSON 报告后，可以查看声音分类、估计方位和位置。播放器会核对录音指纹。此版本不包含模型权重。',
    q3:'沙二地图怎么用？',a3:'坐标网格会显示报告中的估计位置。可以加载兼容的 1024 × 1024 沙二底图 PNG 和听者本人同步的 64 Hz 轨迹 CSV。没有底图也可复盘。标记无法确定玩家阵营，也无法确认发声者之后去了哪里。',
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
      ['filelist','Loaded files','已加载文件'],['radar','Dust II sound estimates','沙二声源估计图']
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

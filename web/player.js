'use strict';
(() => {
  const $ = id=>document.getElementById(id);
  const A=ReviewAudio, audio=$('audio'), files=$('files'), slider=$('scrub');
  const frame=$('timeline').getContext('2d'), background=document.createElement('canvas');
  const messages={
    wav:['Choose a complete 16-bit PCM stereo WAV at 44.1 or 48 kHz, up to 128 MiB.','请选择完整的 44.1 或 48 kHz、16 位 PCM 双声道 WAV，大小不超过 128 MiB。'],
    files:['Choose one recording and at most one of each companion file.','请选择一份录音或录像，每类配套文件最多一个。'],
    format:['Use a supported stereo audio file, up to 180 MiB and five minutes.','请使用浏览器支持的双声道音频，最大 180 MiB、5 分钟。'],
    ready:['Model loaded. Open a recording.','模型已加载，请打开录音或录像。'],
    source:['Model missing. Add the matching .csiq file for recognition. Only stereo levels are shown.','缺少配套 .csiq 模型，当前只能看声道响度。请添加模型文件。'],
    weights:['Model verification failed. Use the intact package with this version.','权重校验失败，请用此版本的完整安装包或免安装包。'],
    video:['Choose a playable local MP4 or WebM up to 180 MiB. Standalone videos must be under five minutes.','请选择浏览器可播放的本机 MP4 或 WebM，最大 180 MiB，单独导入时不超过 5 分钟。'],
    sync:['The picture and audio differ by over 0.3 s. Use files with a shared start and duration.','影音时长相差超过 0.3 秒，请选择起点和时长一致的文件。'],
    decode:['Could not decode stereo audio. Try a 16-bit stereo WAV.','无法解码双声道音轨，请尝试 16 位双声道 WAV。'],
    pair:['The recording fingerprint does not match the report. Keep the original audio unchanged.','录音指纹与报告不符。请使用未经改动的配套录音。'],
    report:['Check the report format, duration and cue order. Use CSIQ Audio JSON under 16 MiB.','请检查报告格式、时长和时间顺序。支持不超过 16 MiB 的 CSIQ Audio JSON。'],
    scope:['This report contains information outside one listener’s audio observations.','报告中有超出单名听者声音观测范围的内容。'],
    csv:['Use a continuous 64 Hz CSV beginning at 0, with header time_s,x,y,yaw_deg,vx,vy.','个人轨迹应从第 0 秒起以 64 Hz 连续记录，表头为 time_s,x,y,yaw_deg,vx,vy。'],
    length:['The motion track and recording have different lengths.','个人轨迹和录音时长不一致。'],
    perspective:['The motion track and the report disagree. Check the listener and start time.','个人轨迹与报告不符，请核对听者和起始时间。'],
    revision:['An update has no previous cue or reuses a cue ID.','更新没有对应的原始提示，或重复使用了提示编号。'],
    png:['Use an unrotated 1024 × 1024 Dust II overview PNG under 8 MiB.','请使用未旋转的 1024 × 1024 沙二底图 PNG，大小不超过 8 MiB。'],
    play:['This browser could not play the file.','浏览器无法播放该文件。'],
    crypto:['Use a browser with SHA-256 support to match reports.','请用支持 SHA-256 校验的浏览器核对报告。'],
    read:['Could not read that file. Please try the original.','文件无法读取，请检查原文件。'],
    loading:['Reading local files…','正在读取本机文件…']
  };
  const labels={all:['All','全部'],gun:['Weapons','枪械'],foot:['Movement','移动'],tool:['Utility & impacts','道具与碰撞'],c4:['C4','C4'],other:['Other','其他']};
  const groupTitle=k=>t(...labels[k]);
  const strTitle=e=>t(e.title_en,e.title);
  const fmt=n=>{
    const c=Math.floor(n*100+1e-6), two=i=>String(i).padStart(2,'0');
    return two(Math.floor(c/6000))+':'+two(Math.floor(c/100)%60)+'.'+two(c%100);
  };
  const tag=(name,text,cl='')=>{
    const el=document.createElement(name);
    if (cl) el.className=cl;
    if (text!=null) el.textContent=text;
    return el;
  };
  let generation=0, active=null, issue=null, group='all', zoom=false, cache='', listKey='', lastDraw=0;
  let raf=null, page=0, fullIndex=[], cursor=0, mapFrame='', searchId=0;
  const pageSize=75;
  const currentTime=()=>active ? Math.max(0,Math.min(active.clip.seconds,audio.currentTime)) : 0;

  function show(key) {
    issue=key;
    $('notice').hidden=!key;
    $('notice').textContent=key?t(...messages[key]):'';
  }
  function clearFile() {
    audio.pause();
    setVideo(null);
    if(active?.picture)URL.revokeObjectURL(active.picture.url);
    audio.removeAttribute('src');
    audio.load();
    if (active) {
      URL.revokeObjectURL(active.url);
      active.texture?.image.close();
    }
    active=null;
    searchId++;
    $('find').disabled=false;
    $('matches').hidden=true;
    $('matchList').replaceChildren();
    $('allTimes').checked=false;
    $('quiet').checked=true; audio.muted=true;
    $('speed').value='1';
    zoom=false;page=0;group='all';
    fullIndex=[];
    $('log').replaceChildren();
    $('cues').replaceChildren();
    $('captions').replaceChildren();
    $('readout').textContent='';
    $('direction').getContext('2d').clearRect(0,0,640,512);
    $('filters').replaceChildren();
    document.querySelector('.skip').href='#open';
    $('filelist').replaceChildren();
    $('name').textContent='';
    $('radar').getContext('2d').clearRect(0,0,1024,1024);
    frame.clearRect(0,0,frame.canvas.width,frame.canvas.height);
    background.width=1;
  }
  function close() {
    generation++;$('job').hidden=true;
    clearFile(); show(null);
    $('player').hidden=true; $('start').hidden=false; $('leave').hidden=true;
    document.body.classList.remove('reviewing','with-video');
    $('open').focus(); window.scrollTo(0,0);
  }

  function readJSON(body) {
    try {return JSON.parse(body.replace(/^\uFEFF/,''));}
    catch {throw Error('report');}
  }

  const video=$('video'), embedded=$('model-data').textContent.trim();
  $('sourceTip').hidden=!!embedded;
  let network=null, statusFraction=0;
  const fileTypes='.wav,.mp4,.webm,.csv,.json,.png,.csiq,.'+ReviewRecording.extensions.join(',.');
  let adding=false;
  function progress(fraction) {
    statusFraction=fraction;
    $('job').hidden=false;
    $('progress').value=fraction;
    $('jobText').textContent=t('Analyzing locally','正在本机识别')+' · '+Math.floor(fraction*100)+'%';
  }
  $('cancelJob').onclick=()=>{
    generation++;$('job').hidden=true;show(null);
  };
  function setVideo(next) {
    video.pause();
    if (next) video.src=next.url;
    else video.removeAttribute('src');
    video.muted=true;video.load();
    $('footage').hidden=!next;
  }
  function analyzeMode(next,doc) {
    next.events=doc?A.report(doc,next.clip,next.hash):next.inferred||next.scan.events;
    next.offline=doc?doc.receiver===ReviewModel.receiver:!!next.inferred;
    next.model=next.offline||doc?.receiver==='audio-2.0';
  }
  // Validate the entire selection before committing it. A failed addition leaves the previous round intact.
  async function load(selection, companion=false) {
    if (!selection.length) return;
    const id=++generation;
    audio.pause(); show('loading');$('job').hidden=true;
    let texture=null,picture=null,committed=false;
    try {
      const picks={};
      for (const file of selection) {
        let ext=file.name.toLowerCase().split('.').pop();
        if (!fileTypes.split(',').includes('.'+ext))throw Error('files');
        if(ext==='mp4'||ext==='webm')ext='video';
        if(ReviewRecording.extensions.includes(ext))ext='audio';
        if(picks[ext]) throw Error('files');
        picks[ext]=file;
      }
      if(picks.wav && picks.audio)throw Error('files');
      const solo=picks.video&&!picks.wav&&!picks.audio&&(!active||!companion);
      const fresh=!!(picks.wav||picks.audio||solo);
      let model=network;
      if(picks.csiq){
        if(picks.csiq.size!==ReviewModel.BYTES)throw Error('weights');
        model=await ReviewModel.weights(await picks.csiq.arrayBuffer());
        if(id!==generation)return;
        if(selection.length===1 && !active){
          network=model;$('sourceTip').hidden=true;show('ready');return;
        }
      }
      if(!fresh && !active)throw Error('files');
      const next=fresh?{}:{...active};
      if(picks.video){
        picture=await ReviewRecording.video(picks.video,solo);
        next.picture=picture;next.videoName=picks.video.name;
        if(id!==generation)return;
      }
      if(fresh){
        if(picks.wav?.size>A.MAX_WAV)throw Error('wav');
        const bytes=solo?await ReviewRecording.audioTrack(picks.video):picks.audio?
          await ReviewRecording.audio(picks.audio,picks.audio.name.toLowerCase().split('.').pop()):await picks.wav.arrayBuffer();
        if(id!==generation)return;
        next.clip=A.decode(bytes);
        next.scan=A.scan(next.clip);
        next.hash=globalThis.crypto?.subtle ? await A.hash(next.clip.samples) : null;
        next.name=(picks.wav||picks.audio||picks.video).name;
        next.recording=picks.wav||new Blob([bytes],{type:'audio/wav'});
      }
      if(next.picture && Math.abs(next.picture.seconds-next.clip.seconds)>.3)throw Error('sync');
      if(fresh||picks.csiq){
        if(!model&&embedded) model=await ReviewModel.weights(embedded);
        if(id!==generation)return;
        if(model){
          show(null);progress(0);
          next.inferred=await ReviewModel.recognize(next.clip,model,async f=>{
            if(id!==generation)return false;
            progress(f);
            await new Promise(done=>setTimeout(done,0));
            return id===generation;
          });
          if(id!==generation||!next.inferred)return;
        }
        if(!next.report)analyzeMode(next,null);
      }
      if (picks.json) {
        if (!next.hash) throw Error('crypto');
        if (picks.json.size>16777216) throw Error('report');
        const doc=readJSON(await picks.json.text());
        if(!doc) throw Error('report');
        analyzeMode(next,doc);
        next.report=picks.json.name;
      }
      if (picks.csv) {
        if (picks.csv.size>12*1024*1024) throw Error('csv');
        next.csv=await picks.csv.text();
        next.motionName=picks.csv.name;
      }
      if (next.csv && (picks.csv||picks.json)) next.track=A.motion(next.csv,next.clip,next.events);
      if (picks.png) {
        texture=await ReviewMap.readImage(picks.png);
        next.texture=texture;
        next.mapName=picks.png.name;
      }
      if(id!==generation)return;
      if(fresh){
        next.url=URL.createObjectURL(next.recording);
        clearFile();
        audio.src=next.url;
        slider.max=Math.ceil(next.clip.seconds*1000);
      }else{
        if(texture)active.texture?.image.close();
        if(picture&&active.picture)URL.revokeObjectURL(active.picture.url);
      }
      network=model;
      $('sourceTip').hidden=!!(network||embedded);
      if(picture)setVideo(picture);
      committed=true;
      active=next;page=0;group='all';
      $('player').hidden=false; $('start').hidden=true; $('leave').hidden=false;
      document.body.classList.add('reviewing');
      document.querySelector('.skip').href='#play';
      $('name').textContent=active.name;
      $('play').focus();
      show(!network&&!next.report?'source':null);render();
      window.scrollTo(0,0);
    }catch(e){
      if(id===generation){
        show(Object.hasOwn(messages,e.message)?e.message:'read');
        $('notice').scrollIntoView({block:'nearest'});
      }
    }finally{
      if(!committed){texture?.image.close();if(picture)URL.revokeObjectURL(picture.url);}
      if(id===generation)$('job').hidden=true;
    }
  }

  function remove(type) {
    generation++;$('job').hidden=true;
    show(null);audio.pause();
    if (type==='report') {
      analyzeMode(active,null);active.report=null;
    } else if(type==='videoName'){
      setVideo(null);URL.revokeObjectURL(active.picture.url);active.picture=null;active.videoName=null;
    } else if (type==='motionName') {
      active.track=active.motionName=active.csv=null;
    } else {
      active.texture?.image.close(); active.texture=active.mapName=null;
    }
    group='all'; page=0; render();
  }
  function fileInfo() {
    const m=active, panel=$('filelist');
    panel.replaceChildren(tag('span', (m.clip.rate/1000)+' kHz · '+t('Stereo','双声道')));
    for (const [key,label] of [
      ['videoName',t('Video','录像')],
      ['report',m.offline?'Soundprint 1':m.model?'Audio 2.0':t('Stereo report','声道报告')],
      ['motionName',t('Listener · 64 Hz','听者 · 64 Hz')],
      ['mapName',m.texture?.original?t('Dust II','沙二底图'):t('Custom map · Check alignment','自选底图 · 请核对对齐')]
    ]) {
      if (!m[key]) continue;
      const b=tag('button',label+'  ×');
      b.title=t('Remove ','移除 ')+m[key];
      b.setAttribute('aria-label',t('Remove ','移除 ')+label);
      b.onclick=()=>remove(key);
      panel.append(b);
    }
    $('export').hidden=!m.hash;
    $('saveModel').hidden=!(m.hash&&m.offline);
    $('compass').hidden=!m.model;
    $('captionSwitch').hidden=!m.picture||!m.model;
    $('theater').classList.toggle('has-video',!!m.picture);
    $('theater').classList.toggle('has-estimates',!!m.model);
    $('engine').textContent=m.offline?t('Soundprint 1 · Offline estimates','Soundprint 1 · 离线识别'):m.model?t('Audio 2.0 · Dust II estimates','Audio 2.0 · 沙二声源估计'):t('Stereo · Channel levels','双声道 · 声道响度');
    $('spatial').hidden=!((m.model&&!m.offline)||m.track||m.texture);
    const docked=m.model&&!m.picture&&$('spatial').hidden;
    if(docked) document.querySelector('.history').before($('compass'));
    else $('theater').append($('compass'));
    document.querySelector('.columns').classList.toggle('with-map',!$('spatial').hidden||docked);
    document.body.classList.toggle('with-video',!!m.picture);
    $('loadMap').hidden=!!m.texture;
    $('mapTitle').textContent=m.texture?t('Dust II','沙二'):t('Dust II · Grid','沙二 · 坐标网格');
    $('zoom').setAttribute('aria-pressed',String(zoom));
    $('zoom').textContent=zoom?'1×':'2×';
    $('legend').textContent=m.offline?t('Angles are relative to the listener at each sound. Your own sounds are included. Decoys can sound like gunfire. Range uses game units. Sounds can go undetected.',
      '角度相对每次发声时听者的朝向。包含本人的声音。诱饵弹可能听起来像枪声。距离使用游戏单位，声音也可能漏检。'):m.model?t('Numbers match the map. Bearings are positive to the right. Range is in game units. A sound does not identify a team or a player’s current location.',
      '编号与地图对应。角度正值向右，负值向左。距离使用游戏单位。提示无法确认阵营或发声者的当前位置。'):
      t('The level difference compares right with left. It includes the listener’s own sounds and cannot determine distance, weapon or front versus back.',
        '响度差为右声道减左声道，包含听者本人的声音。仅凭响度差无法判断距离、武器或前后。');
  }
  function details(e) {
    const items=[t(e.place_en,e.place),t(e.height_en,e.height),t(e.caution_en,e.caution)];
    if (Number.isFinite(e.relative_deg)) items.push((e.relative_deg>0?'+':'')+Math.round(e.relative_deg)+'°');
    if (Number.isFinite(e.range_max))items.push(e.range_min+'–'+e.range_max+' u');
    if (Number.isFinite(e.distance_u)) items.push(Math.round(e.distance_u)+' u');
    if (Number.isFinite(e.balance_db)) items.push((e.balance_db>0?'+':'')+e.balance_db.toFixed(1)+' dB');
    return items.filter(Boolean).join(' · ') || t('Location unknown','位置未知');
  }
  function chip(e,label) {
    return tag('span',label,'badge '+e.group);
  }
  function chosen(e) {return group==='all'||e.group===group;}
  function filters() {
    const section=$('filters');
    section.hidden=!active.model;
    section.replaceChildren();
    if (!active.model) return;
    for (const key of ['all',...A.groups]) {
      if (key!=='all' && !active.events.some(e=>e.group===key && e.kind!=='cancel')) continue;
      const b=tag('button',groupTitle(key),key);
      b.setAttribute('aria-pressed',String(group===key));
      b.onclick=()=>{
        group=key;page=0;
        for(const item of section.children)item.setAttribute('aria-pressed',String(item===b));
        rebuild();
      };
      section.append(b);
    }
  }

  // Collapse only repeated fire with similar bearings and ranges, without inventing player identities.
  function displayCues(indexes) {
    const rows=[];
    let number=0;
    for (const id of indexes) {
      const e=active.events[id];
      if (!chosen(e)) continue;
      const near=rows.find(({e:a})=>a.kind==='fire' && e.kind==='fire' && a.title_en===e.title_en &&
        a.place===e.place && [a.relative_deg,e.relative_deg].every(Number.isFinite) &&
        Math.abs(((a.relative_deg-e.relative_deg+540)%360)-180)<19 &&
        ((active.offline && (a.range_max==null||e.range_max==null||
          Math.max(a.range_min,e.range_min)<Math.min(a.range_max,e.range_max))) ||
          (Number.isFinite(a.distance_u)&&Number.isFinite(e.distance_u)&&
          Math.abs(a.distance_u-e.distance_u)<Math.max(96,a.distance_u*.2))));
      if (near) near.ids.push(id);
      else rows.push({e,id:(e.point||Number.isFinite(e.relative_deg)||Number.isFinite(e.az))?++number:null,ids:[id]});
    }
    return rows;
  }

  function bearingName(angle) {
    if(!Number.isFinite(angle))return '';
    const sectors=[['Front','前方'],['Front right','右前'],['Right','右侧'],['Back right','右后'],
      ['Back','后方'],['Back left','左后'],['Left','左侧'],['Front left','左前']];
    return t(...sectors[(Math.round(angle/45)+8)%8]);
  }
  function captions(rows) {
    const panel=$('captions');
    panel.replaceChildren();
    if (!active.picture||!active.model||!$('captionEnable').checked) return;
    const shown=new Set();
    // One subtitle per sound family, leaving individual observations in the history.
    for (const {e,id} of rows) {
      if (shown.has(e.kind)) continue;
      const side=bearingName(e.relative_deg);
      const line=tag('span',null,e.group);
      line.append(chip(e,side?id:'·'),tag('strong',strTitle(e)));
      if(side) line.append(tag('span',side));
      panel.append(line);
      shown.add(e.kind);
      if(shown.size===3)break;
    }
  }
  function renderCues(rows) {
    captions(rows);
    const node=$('cues');
    node.replaceChildren();
    if (!rows.length) node.append(tag('p',t('No cue at this moment.','此刻没有提示。'),'small'));
    for (const {e,id,ids} of rows) {
      const article=tag('article',null,e.group), h=tag('div',null,'cue-title');
      if (active.model) h.append(chip(e,e.point||Number.isFinite(e.relative_deg)?id:'·'));
      h.append(tag('b', strTitle(e)+(ids.length>1?t(' · Repeated',' · 连续'):'')));
      article.append(h,tag('p',details(e)));
      const lines=[t('Sound ','发声 ')+fmt(e.observed),t('Shown ','提示 ')+fmt(e.available)];
      if (Number.isFinite(e.radius)) lines.push('± '+Math.round(e.radius)+' u');
      if(active.offline&&Number.isFinite(e.score))lines.push(t('Score ','分值 ')+e.score.toFixed(2));
      article.append(tag('small',lines.join('  /  ')));
      node.append(article);
    }
    $('cues').scrollTop=0;
  }

  function renderList(time,ids) {
    const browse=$('allTimes').checked;
    const pos=browse?active.events.length:A.cutoff(active.events,time);
    if (cursor!==pos) {
      cursor=pos;
      fullIndex=A.finalIndex(active.events,browse?Infinity:time).filter(i=>chosen(active.events[i]));
      if (!browse) fullIndex.reverse();
      drawMarkers(fullIndex);
      page=Math.min(page,Math.max(0,Math.ceil(fullIndex.length/pageSize)-1));
      listKey='';
    }
    const key=page+'/'+pos+'/'+Number(browse)+'/'+group;
    const list=$('log');
    if (key!==listKey) {
      const previousTop=list.scrollTop;
      const focused=list.contains(document.activeElement)?document.activeElement.id:'';
      listKey=key;
      const frag=document.createDocumentFragment();
      const slice=fullIndex.slice(page*pageSize,(page+1)*pageSize);
      for (const i of slice) {
        const e=active.events[i], b=tag('button',null,e.group);
        b.id='event'+i;
        b.append(tag('time',fmt(e.available)),tag('strong',strTitle(e)),tag('span',details(e)));
        b.title=t('Sound ','发声 ')+fmt(e.observed)+t(' · Shown ',' · 提示 ')+fmt(e.available)+
          (e.replaces?t(' · Revised cue',' · 已修正'):'');
        b.onclick=()=>{seek(e.available+0.0001);};
        frag.append(b);
      }
      if (!slice.length) {
        frag.append(tag('p',browse?t('No matching cues.','没有符合筛选的提示。'):
          t('Press Play or browse the entire round.','点击播放，或查看整回合索引。'),'small'));
      }
      list.replaceChildren(frag);
      if (focused) $(focused)?.focus({preventScroll:true});
      list.scrollTop=focused||list.matches(':hover')?previousTop:0;
      $('total').textContent=t(fullIndex.length+(fullIndex.length===1?' cue':' cues'),fullIndex.length+' 条');
      $('pages').hidden=fullIndex.length<=pageSize;
      $('pageCount').textContent=(page+1)+' / '+Math.ceil(fullIndex.length/pageSize);
      $('older').disabled=page===0;
      $('newer').disabled=(page+1)*pageSize>=fullIndex.length;
    }
    for (const b of list.querySelectorAll('.active')) b.classList.remove('active');
    for (const i of ids) $('event'+i)?.classList.add('active');
  }

  function drawBase() {
    const w=background.width=frame.canvas.width=Math.max(300,Math.round(frame.canvas.clientWidth*2));
    const h=background.height=frame.canvas.height=228;
    const c=background.getContext('2d'), peaks=active.scan.peaks, n=peaks.length/2;
    const bars=Math.min(n,Math.max(64,Math.floor((w-50)/6)));
    c.textBaseline='middle';
    c.font='600 22px "Segoe UI",sans-serif';
    for (let side=0;side<2;side++) {
      const mid=side?146:55;
      c.fillStyle=side?'#ffdc9b':'#9ff1d7';
      c.fillText(side?'R':'L',4,mid);
      for (let i=0;i<bars;i++) {
        let peak=0;
        for(let j=Math.floor(i*n/bars);j<(i+1)*n/bars&&j<n;j++)peak=Math.max(peak,peaks[2*j+side]);
        const amplitude=Math.max(2,Math.sqrt(peak)*81);
        c.fillRect(37+i*(w-42)/bars,mid-amplitude/2,Math.max(1,(w-42)/bars*.64),amplitude);
      }
    }
    cursor=-1;
  }
  // Use the same as-of index as the history panel. Even in a narrow view,
  // a later event sharing a pixel with the current time cannot color it early.
  function drawMarkers(indexes) {
    const c=background.getContext('2d'), w=background.width;
    c.clearRect(0,202,w,26);
    if (!active.model) return;
    for (const i of indexes) {
      const e=active.events[i];
      c.fillStyle=ReviewMap.colors[e.group];
      c.fillRect(37+e.available/active.clip.seconds*(w-42),204,3,17);
    }
  }
  function paint(time) {
    const {width:w,height:h}=frame.canvas;
    const x=37+time/active.clip.seconds*(w-42);
    frame.clearRect(0,0,w,h);
    frame.drawImage(background,0,0);
    frame.fillStyle='#0e252880';
    frame.fillRect(x,0,w-x,h);
    frame.fillStyle='#fffceb';
    frame.fillRect(x-1,0,3,h);
  }

  function update(force=false) {
    if (!active) return;
    const time=currentTime();
    if ($('stepMessage').textContent) $('stepMessage').textContent='';
    const clock=fmt(time);
    $('clock').textContent=clock+' / '+fmt(active.clip.seconds);
    slider.value=Math.round(time*1000);
    slider.setAttribute('aria-valuetext',clock);
    const ids=A.current(active.events,time);
    const key=ids.join('-')+'/'+A.cutoff(active.events,time);
    if (cache!==key || force) {
      cache=key;
      const rows=displayCues(ids);
      active.display=rows;
      renderCues(rows);
      if(active.model){
        const bearings=ReviewMap.compass($('direction'),rows);
        $('directionCount').textContent=t(bearings.length+(bearings.length===1?' bearing':' bearings'),bearings.length+' 个方向');
        const top=bearings[0]||rows[0];
        $('readout').textContent=top?strTitle(top.e)+'  ·  '+details(top.e):t('Waiting for a sound','等待声音提示');
      }
      renderList(time,ids);
    }
    if(active.picture)ReviewRecording.sync(audio,video,time,force);
    const mapId=key+'@'+Math.floor(time*32);
    if (!$('spatial').hidden && (mapId!==mapFrame || force)) {
      mapFrame=mapId;
      const s=ReviewMap.paint($('radar'),active.texture,active.track,time,active.display||[],zoom);
      const origin=s.hasPose?t('Listener','听者'):s.anchor?t('Listener at onset','发声时听者位置'):t('No listener track','没有个人轨迹');
      $('mapMeta').textContent='● '+origin+t('  ·  '+s.spots+' located  ·  '+s.bearings+' directional','  ·  '+s.spots+' 个位置  ·  '+s.bearings+' 个方向');
    }
    paint(time);
  }

  function seek(time) {
    if (!active) return;
    audio.pause();
    audio.currentTime=Math.min(active.clip.seconds,Math.max(0,time));
    update(true);
  }
  // This is an explicit review seek. The view still resolves all revisions at the destination clock.
  function stepCue(step) {
    if (!active) return;
    const time=currentTime(), list=active.events;
    let i=step>0?A.cutoff(list,time+0.00001):A.cutoff(list,time-0.0005)-1;
    for (;i>=0 && i<list.length;i+=step) {
      const e=list[i];
      if (!chosen(e) || e.kind==='cancel') continue;
      const when=Math.min(active.clip.seconds,e.available+0.0001);
      if (A.current(list,when).includes(i)) {seek(when);return;}
    }
    $('stepMessage').textContent=step>0?t('No later cue','没有更晚的提示'):t('No earlier cue','没有更早的提示');
  }
  function run(tick) {
    raf=null;
    if (!active || audio.paused) return;
    if (tick-lastDraw>=28) {lastDraw=tick; update();}
    raf=requestAnimationFrame(run);
  }
  function playbackLabel() {
    $('play').textContent=audio.paused?t('Play','播放'):t('Pause','暂停');
  }
  function rebuild() {
    cursor=-1; listKey=''; cache=''; mapFrame='';
    drawBase();update(true);
  }
  function render() {
    if (issue) show(issue);
    if (!$('job').hidden)progress(statusFraction);
    if (!active) return;
    fileInfo(); filters(); playbackLabel();renderMatches();rebuild();
  }
  function exportReport(recognized=false) {
    if (!active || !active.hash) return;
    const report=recognized?A.recognitionReport(active.clip,active.events,active.hash):
      A.stereoReport(active.clip,active.scan.events,active.hash);
    const url=URL.createObjectURL(new Blob([JSON.stringify(report)],{type:'application/json'}));
    const a=document.createElement('a');
    a.download=active.name.replace(/\.(wav|mp3|flac|m4a|ogg|opus|mp4|webm)$/i,'')+(recognized?'.soundprint.json':'.stereo.json');
    a.href=url; a.click();
    setTimeout(()=>URL.revokeObjectURL(url),1500);
  }

  function renderMatches() {
    const box=$('matches');
    if (!active || !active.search) {box.hidden=true;return;}
    const result=active.search;
    box.hidden=false;
    $('matchList').replaceChildren();
    if (result.pending) {
      $('matchText').textContent=t('Comparing segments… ','正在比较片段… ')+Math.floor(result.progress*100)+'%';
      return;
    }
    if (!result.matches?.length) {
      $('matchText').textContent=t('No close matches. Choose a clearer or longer sound.','没有找到相似片段，请选择更清晰或更长的声音。');
      return;
    }
    $('matchText').textContent=fmt(result.start)+' – '+fmt(result.end)+
      t(' · Whole-round comparison. Scores describe sound similarity only.',
        ' · 此处比较整回合。分数仅表示声学相似度，无法据此判断事件类型或人物身份。');
    const original=tag('button',t('Original','原片段'),'quiet compact');
    original.onclick=()=>seek(result.at);
    $('matchList').append(original);
    for (const m of result.matches) {
      const b=tag('button',fmt(m.time)+' · '+m.score.toFixed(2),'quiet compact');
      b.onclick=()=>seek(m.time);
      $('matchList').append(b);
    }
  }

  async function match() {
    if (!active) return;
    audio.pause();
    const id=++searchId, target=active, at=currentTime();
    target.search={pending:true,progress:0};
    $('find').disabled=true;
    renderMatches();
    try {
      if (!target.features) {
        target.features=await SoundSearch.prepare(target.clip,async f=>{
          if (id!==searchId || !active) return false;
          target.search.progress=f;
          renderMatches();
          await new Promise(done=>setTimeout(done,0));
          return id===searchId;
        });
      }
      if (id!==searchId || !active || !target.features) return;
      active.search={at,...(SoundSearch.search(target.features,at)||{})};
      renderMatches();
    } finally {if(id===searchId) $('find').disabled=false;}
  }

  function picker(accept,attach=false) {
    adding=attach;
    files.accept=accept;
    files.click();
  }
  for (const id of ['open','another']) $(id).onclick=()=>picker(fileTypes);
  $('load').onclick=()=>picker('.json,.csv,.png,.mp4,.webm,.csiq',true);
  $('loadMap').onclick=()=>picker('.png');
  files.onchange=()=>{const list=Array.from(files.files);files.value='';load(list,adding);};
  $('leave').onclick=$('closeRound').onclick=close;
  $('captionEnable').onchange=()=>captions(active?.display||[]);
  $('quiet').onchange=()=>audio.muted=$('quiet').checked;
  $('speed').onchange=()=>audio.playbackRate=Number($('speed').value);
  $('previousCue').onclick=()=>stepCue(-1);
  $('nextCue').onclick=()=>stepCue(1);
  $('back').onclick=()=>seek(currentTime()-5);
  $('forward').onclick=()=>seek(currentTime()+5);
  slider.oninput=()=>{audio.currentTime=Number(slider.value)/1000;update();};
  $('play').onclick=()=>audio.paused?audio.play().catch(()=>show('play')):audio.pause();
  $('zoom').onclick=()=>{zoom=!zoom;fileInfo();update(true);};
  $('export').onclick=()=>exportReport(false);
  $('saveModel').onclick=()=>exportReport(true);
  video.onloadedmetadata=()=>{if(active)ReviewRecording.sync(audio,video,currentTime(),true);};
  video.onseeked=()=>{if(active?.picture)ReviewRecording.sync(audio,video,currentTime(),false);};
  video.onerror=()=>{if(active?.picture && video.hasAttribute('src'))show('video');};
  $('older').onclick=()=>{page=Math.max(0,page-1);update(true);};
  $('newer').onclick=()=>{page++;update(true);};
  $('allTimes').onchange=()=>{page=0;rebuild();};
  $('find').onclick=match;
  audio.onplay=()=>{playbackLabel();if(active?.picture)ReviewRecording.sync(audio,video,currentTime(),true);if (raf===null) raf=requestAnimationFrame(run);};
  audio.onpause=audio.onended=()=>{
    cancelAnimationFrame(raf);raf=null;video.pause();playbackLabel();update(true);
  };
  audio.onseeked=()=>update(true);
  audio.onloadedmetadata=()=>{audio.playbackRate=Number($('speed').value);update(true);};
  addEventListener('resize',()=>{if(active){drawBase();update(true);}});
  addEventListener('csiq-language',render);
  addEventListener('pagehide',e=>{if(!e.persisted && active)clearFile();});
  addEventListener('dragover',e=>{if (e.dataTransfer?.types.includes('Files')) e.preventDefault();});
  addEventListener('drop',e=>{
    if (!e.dataTransfer?.files.length) return;
    e.preventDefault();
    load(Array.from(e.dataTransfer.files));
  });
})();

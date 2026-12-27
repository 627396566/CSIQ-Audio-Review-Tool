'use strict';

// Offline recognition for one complete recording. The input is interleaved stereo PCM only.
const ReviewModel = (() => {
  const FFT=typeof module!=='undefined'?require('./similar.js'):SoundSearch;
  const SHA='f52ee563a21b7b5fa7453e04b553fbfdd7c3b4feef80bc7428a47ccfc8c22752';
  const BYTES=814100, receiver='soundprint-1';
  const kinds=[
    ['fire','gun','Gunfire','枪声'],
    ['step','foot','Footstep','脚步'],
    ['jump','foot','Jump','起跳'],
    ['land','foot','Landing','落地'],
    ['reload','gun','Reload','换弹'],
    ['bounce','tool','Grenade contact','投掷物碰撞'],
    ['blast','tool','HE blast','高爆手雷爆炸'],
    ['flash','tool','Flashbang','闪光弹爆开'],
    ['smoke','tool','Smoke deployment','烟雾弹爆开'],
    ['ignite','tool','Fire ignition','燃烧起火'],
    ['plant','c4','Plant sound','下包声'],
    ['defuse','c4','Defuse sound','拆包声'],
    ['drop','tool','Drop','掉落'],
    ['impact','tool','Impact','弹着'],
    ['c4_tick','c4','C4 beep','C4 滴声']
  ];
  const weapons=['AK-47','M4A4','M4A1-S','Glock-18','USP-S','AWP','Desert Eagle','MP9','MAC-10',
    'Galil AR','FAMAS','P250','Tec-9','Five-SeveN','P2000',null];
  // Independent gates. The last two research outputs have insufficient validation.
  const thresholds=[.66,.80,.90,.79,.85,.88,.92,.93,.94,.89,.94,.95,Infinity,Infinity];
  const gaps=[5,12,32,24,82,8,40,35,55,60,100,100,40,14,15];
  const tails=[.61,.49,.52,.65,.93,.52,.9,.8,.97,.97,1.25,1.2,.55,.4,.45];
  const wrap=x=>((x+540)%360+360)%360-180;
  const bands=[2,3,4,6,7,8,10,12,13,15,17,20,22,24,27,30,33,36,39,43,47,51,55,60,65,70,76,82,89,
    95,103,111,119,128,137,148,158,170,182,195,209,224,240,257,276,295,316,338,361];
  const read64=text=>Uint8Array.from(atob(text),v=>v.charCodeAt(0));
  async function weights(input) {
    const bytes=typeof input==='string'?read64(input):new Uint8Array(input);
    if (!globalThis.crypto?.subtle || bytes.length!==BYTES) throw Error('weights');
    const digest=await crypto.subtle.digest('SHA-256',bytes);
    if (Array.from(new Uint8Array(digest),v=>v.toString(16).padStart(2,'0')).join('')!==SHA ||
        String.fromCharCode(...bytes.slice(0,8))!=='CSIQFIL1') throw Error('weights');
    const data=new Float32Array(bytes.buffer,bytes.byteOffset+8,(BYTES-8)/4);
    if (!data.every(Number.isFinite)) throw Error('weights');
    let offset=0;
    function slice(count) {
      const start=offset; offset+=count;
      return data.subarray(start,offset);
    }
    function layers(sizes,dilations=[]) {
      return sizes.slice(1).map((width,i)=>{
        const depth=sizes[i], dilation=dilations[i]||0;
        return {width,depth,dilation,bias:slice(width),kernel:slice(width*depth*(dilation?3:1))};
      });
    }
    const event=layers([64,80,80,80,80,80,30],[1,1,2,4,5]);
    const angle=layers([216,144,96,72,24]);
    const range=layers([278,128,96,64,5]);
    if (offset!==data.length) throw Error('weights');
    return {event,angle,range};
  }

  // A 20 ms Hann window centered every 10 ms. A packed FFT preserves interchannel phase.
  function extractor(rate) {
    const fft=FFT.spectrum(rate), hop=rate/100, scale=(48000/rate)**2;
    const remap=v=>Math.round(v*48000/rate);
    const spectral=bands.map(remap), coarse=[3,18,55,130,285].map(remap);
    const fine=Array.from({length:73},(_,i)=>remap(3+4*i));
    const sums=new Float64Array(4*402);
    const tones=[4238.7,7693.4,2564.5,3207.8,3600.8,5340.9,9698,4042.2,4536.8].map(f=>Math.round(f*1024/rate));
    return (samples,i,x,grid)=>{
      const {a,b}=fft(samples,(i-1)*hop);
      let total=0,delta=0,real=0,imag=0;
      for(let f=1;f<spectral[48];f++){
        const lr=(a[f]+a[1024-f])/2, li=(b[f]-b[1024-f])/2;
        const rr=(b[f]+b[1024-f])/2, ri=(a[1024-f]-a[f])/2;
        const l=lr*lr+li*li, r=rr*rr+ri*ri;
        total+=(r+l)*scale; delta+=(r-l)*scale;
        real+=2*(lr*rr+li*ri)*scale; imag+=2*(lr*ri-li*rr)*scale;
        const end=(f+1)*4;
        sums[end]=total; sums[end+1]=delta; sums[end+2]=real; sums[end+3]=imag;
      }
      for(let j=0;j<48;j++){
        const lo=spectral[j],hi=spectral[j+1];
        x[j]=Math.min(3,Math.max(-4,.5*Math.log10((sums[4*hi]-sums[4*lo])/(hi-lo)+1e-8)));
      }
      for(let j=0;j<4;j++){
        const lo=4*coarse[j], hi=4*coarse[j+1], power=sums[hi]-sums[lo];
        x[48+4*j]=.45*Math.log10(power+1e-7);
        for(let k=1;k<4;k++) x[48+4*j+k]=(sums[hi+k]-sums[lo+k])/(power+1e-6);
      }
      for(let j=0;j<72;j++){
        for(let k=0;k<4;k++) grid[4*j+k]=sums[4*fine[j+1]+k]-sums[4*fine[j]+k];
      }
      // Cyclic C4 pulses need two narrow peaks together, never a countdown supplied by the game.
      const p=tones.map(f=>{
        const sum=(l,h)=>sums[4*(f+h)]-sums[4*(f+l)];
        return 10*Math.log10((sum(-1,2)+1e-10)/(.25*(sum(-8,-2)+sum(3,9))+1e-4));
      });
      return Math.max(Math.min(p[0],Math.max(p[1],p[2])),Math.min(p[3],p[4]),
        Math.min(p[5],p[6]),Math.min(p[7],p[8]));
    };
  }

  // Batch normalization is folded into the coefficients during export.
  function network(layers,input,frames=1) {
    let source=input;
    for (const {width,depth,dilation,bias,kernel} of layers) {
      const out=new Float32Array(width*frames);
      const last=width===layers.at(-1).width && kernel===layers.at(-1).kernel;
      for(let i=0;i<frames;i++) {
        let k=0;
        for(let j=0;j<width;j++){
          let s=bias[j];
          const left=dilation?-1:0,right=dilation?1:0;
          for(let h=left;h<=right;h++){
            const index=i+h*dilation;
            if(index<0||index>=frames){k+=depth;continue;}
            const end=(index+1)*depth;
            for(let a=index*depth;a<end;a++) s+=kernel[k++]*source[a];
          }
          out[i*width+j]=last||s>=0?s:.1*s;
        }
      }
      source=out;
    }
    return source;
  }
  function distribution(values,temperature=1) {
    const m=Math.max(...values);
    const p=Array.from(values,v=>Math.exp((v-m)/temperature));
    const total=p.reduce((a,b)=>a+b,0);
    return p.map(v=>v/total);
  }
  function locate(model,grid,x,offset,classId) {
    // The narrow-band beep detector does not establish a spatial source on its own.
    if(classId===14)return {};
    const row=new Float32Array(278), sums=new Float64Array(288);
    let mean=0;
    for(let i=offset;i<offset+5;i++){
      for(let j=0;j<sums.length;j++) sums[j]+=grid[i*288+j];
    }
    for(let j=0;j<288;j+=4) mean+=sums[j]/72;
    let sidePower=0;
    for(let j=0;j<72;j++){
      sidePower+=Math.max(0,sums[4*j]-sums[4*j+2]);
      for(let k=0;k<3;k++) row[3*j+k]=sums[4*j+1+k]/(sums[4*j]+mean*.003+1e-8);
    }
    // Identical channels, empty windows and severe source collapse cannot establish a bearing.
    if (mean<.00001 || sidePower/(mean*72)<.001) return {};
    const p=distribution(network(model.angle,row),1.22);
    const best=p.indexOf(Math.max(...p));
    let vx=0,vy=0,total=0;
    for(let j=0;j<p.length;j++){
      if(Math.abs(wrap((j-best)*15))>30) continue;
      vx+=p[j]*Math.cos(j*Math.PI/12);vy+=p[j]*Math.sin(j*Math.PI/12);total+=p[j];
    }
    if(total<(classId===0 ? .72 : .60)) return {};
    const relative_deg=Math.round(wrap(Math.atan2(vy,vx)*180/Math.PI));
    // A crowded burst is ambiguous. Show wider sectors for less concentrated gunfire.
    const spread=classId===0?(total>.91?25:total>.84?45:60):(total>.91?20:total>.78?35:50);
    const result={relative_deg,spread};
    if(classId>=6 || total<.72) return result;
    for(let j=0;j<48;j++){
      let max=-4;
      for(let i=offset;i<offset+5;i++)max=Math.max(max,x[i*64+j]);
      row[216+j]=max;
    }
    row[264+classId]=2;
    const range=distribution(network(model.range,row),1.3);
    // Prefer one broad range interval to an unsupported point estimate.
    const bounds=[0,250,500,850,1500,4500];
    let sum=0, lo=-1;
    for (let j=0;j<4;j++) if(range[j]+range[j+1]>sum){lo=j;sum=range[j]+range[j+1];}
    if(sum>=.80 && lo>=0 && (classId===0||lo<3)){
      result.range_min=bounds[lo];
      result.range_max=bounds[lo+2];
    }
    return result;
  }

  const sigmoid=x=>1/(1+Math.exp(-x));
  function validCue(e) {
    const k=kinds.findIndex(([kind])=>kind===e.kind);
    if (k<0||k===12||k===13||e.group!==kinds[k][1]||
        Math.abs(e.available-e.observed-.16)>1e-6 || Math.abs(e.until-e.available-tails[k])>1e-6 ||
        Math.abs(e.observed*100-Math.round(e.observed*100))>1e-6) return false;
    if(k===14 ? (e.score!==null || e.relative_deg!=null) : (!Number.isFinite(e.score)||e.score<thresholds[k]))return false;
    if (e.range_min!=null && (k>=6||!['0:500','250:850','500:1500','850:4500'].includes(e.range_min+':'+e.range_max)))return false;
    if(e.title_en===kinds[k][2] && e.title===kinds[k][3])return true;
    return k===0 && weapons.some(w=>w && e.title_en===w+' · Gunfire' && e.title===w+' · 开火');
  }
  // Labels use 13 frames on either side. Two more frames confirm a local maximum.
  // Include the right half of the Hann window. A sound at t cannot be shown until t + 160 ms.
  const CONTEXT=13, PEAK=2, LAG=CONTEXT+PEAK+1;
  const STRIDE=160;
  async function recognize(clip,model,progress=async()=>true) {
    const n=Math.floor(clip.frames/(clip.rate/50))*2;
    if(!model||!(clip.samples instanceof Int16Array)||clip.samples.length!==2*clip.frames||
       ![44100,48000].includes(clip.rate)||clip.samples.byteLength>128*1024*1024) throw Error('wav');
    const transform=extractor(clip.rate), events=[];
    const last=new Int32Array(kinds.length).fill(-200);
    for(let start=0;start+LAG<=n;start+=STRIDE){
      const lo=Math.max(0,start-CONTEXT-PEAK), hi=Math.min(n,start+STRIDE+LAG-1);
      const len=hi-lo, x=new Float32Array(len*64), grid=new Float32Array(len*288);
      const beep=new Float32Array(len);
      for(let i=0;i<len;i++) beep[i]=transform(clip.samples,i+lo,x.subarray(i*64,i*64+64),grid.subarray(i*288,i*288+288));
      const output=network(model.event,x,len);
      for(let time=start;time<start+STRIDE && time+LAG<=n;time++){
        const f=time-lo, p=f*30;
        const level=Math.max(x[f*64+48],x[f*64+52],x[f*64+56],x[f*64+60]);
        if(level< -1.65) continue;
        let chosen=-1, score=0;
        for(let c=0;c<thresholds.length;c++){
          if(time-last[c]<gaps[c]) continue;
          const logit=output[p+c], s=sigmoid(logit);
          if (s<thresholds[c] || s<=score) continue;
          let peak=true;
          for(let d=1;d<=PEAK;d++){
            if((f>=d&&output[p-30*d+c]>=logit)||output[p+30*d+c]>logit){peak=false;break;}
          }
          if(peak){chosen=c;score=s;}
        }
        // A narrow-band beep can coincide with a transient. Keep both observations.
        const tone=time-last[14]>=gaps[14] && beep[f]>13 && beep[f+1]>12 && beep[f+2]>10 &&
            (f===0||beep[f-1]<=13);
        if(chosen<0&&!tone) continue;
        if(chosen>=0) emit(chosen,score);
        if(tone) emit(14,null);
        function emit(k,score) {
          last[k]=time;
          const [kind,group,title_en,title]=kinds[k];
          const observed=time/100, available=(time+LAG)/100;
          const cue={kind,group,title_en,title,observed,available,until:+(available+tails[k]).toFixed(2),
            channel:'Soundprint 1 · stereo',identity:'unknown',affiliation:'unknown',sharing:'none',
            score:score===null?null:Math.round(score*1000)/1000,relative_deg:null,distance_u:null,
            ...locate(model,grid,x,f,k)};
          if(k===0){
            const guns=distribution(output.subarray(p+14,p+30),1.4);
            const w=guns.indexOf(Math.max(...guns));
            if(guns[w]>.72 && weapons[w]){
              cue.title_en=weapons[w]+' · Gunfire';
              cue.title=weapons[w]+' · 开火';
            }
          }
          events.push(cue);
        }
      }
      if(!await progress(Math.min(1,(start+STRIDE)/n))) return null;
    }
    return events;
  }
  return Object.freeze({SHA,BYTES,receiver,weights,recognize,validCue,extractor,network});
})();
if(typeof module!=='undefined') module.exports=ReviewModel;

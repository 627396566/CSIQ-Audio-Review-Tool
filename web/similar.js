'use strict';

// An explicitly retrospective search. It never modifies the onset detector or any report.
const SoundSearch = (() => {
  const N = 1024, frames = 14, margin = 4;
  const edges = [45,100,170,260,400,600,850,1200,1650,2250,3050,4100,5400,7300,9500,12200,15300,20000];
  const bands = edges.length - 1;
  const reverse = new Uint16Array(N), cos = new Float64Array(N/2), sin = new Float64Array(N/2);
  for (let i=0;i<N;i++) {
    reverse[i] = (reverse[i>>1]>>1) | ((i&1)<<9);
    if (i<N/2) {
      cos[i] = Math.cos(2*Math.PI*i/N);
      sin[i] = -Math.sin(2*Math.PI*i/N);
    }
  }

  function spectrum(rate) {
    const width = rate / 50;
    const a = new Float64Array(N), b = new Float64Array(N);
    const window = Float64Array.from({length:N},(_,i)=>i>=width?0:(0.5-0.5*Math.cos(2*Math.PI*i/(width-1)))/32768);
    return (samples, start) => {
      // Pack L and R into the real and imaginary parts. Both mirrored bins contribute to power.
      start *= 2;
      for (let i=0;i<N;i++) {
        a[reverse[i]] = i<width && start+2*i>=0 ? samples[start+2*i] * window[i] : 0;
        b[reverse[i]] = i<width && start+2*i>=0 ? samples[start+2*i+1] * window[i] : 0;
      }
      for (let span=2;span<=N;span*=2) {
        const half=span/2;
        for (let base=0;base<N;base+=span) {
          for (let i=base,j=base+half,k=0;i<base+half;i++,j++,k+=N/span) {
            const r=a[j]*cos[k]-b[j]*sin[k], s=a[j]*sin[k]+b[j]*cos[k];
            a[j]=a[i]-r; b[j]=b[i]-s;
            a[i]+=r; b[i]+=s;
          }
        }
      }
      return {a,b};
    };
  }

  function extractor(rate) {
    const bins = edges.map(f=>Math.ceil(f*N/rate));
    const fft = spectrum(rate);
    return (samples,block,buffer)=>{
      const {a,b} = fft(samples,block*(rate/50));
      for (let band=0;band<bands;band++) {
        let sum=0;
        for (let k=bins[band];k<bins[band+1];k++) {
          sum+=a[k]*a[k]+b[k]*b[k]+a[N-k]*a[N-k]+b[N-k]*b[N-k];
        }
        buffer[block*bands+band]=Math.pow(Math.max(0,sum-0.00001),0.30);
      }
    };
  }

  async function prepare(clip, tick=async()=>true) {
    const n=Math.floor(clip.frames/(clip.rate/50)), values=new Float32Array(n*bands);
    const step=extractor(clip.rate);
    for (let i=0;i<n;i++) {
      step(clip.samples,i,values);
      if ((i+1)%640===0 && !await tick((i+1)/n)) return null;
    }
    return {n,values};
  }

  function search(index,time) {
    const {n,values} = index;
    if (n<frames || time<0 || !Number.isFinite(time)) return null;
    const block = Math.max(0,Math.min(n-frames,Math.floor(time*50)-margin));
    const count = frames*bands, start=block*bands;
    let norm=0;
    for (let i=0;i<count;i++) norm+=values[start+i]**2;
    if (norm<0.01) return null;
    const ranks=[];
    for (let other=0;other<=n-frames;other++) {
      if (Math.abs(block-other)<frames+2) continue;
      const next=other*bands;
      let dot=0, mag=0;
      for (let i=0;i<count;i++) {
        dot+=values[start+i]*values[next+i];
        mag+=values[next+i]**2;
      }
      if (mag>0.01) ranks.push({time:(other+margin)/50,score:Math.min(1,dot/Math.sqrt(norm*mag))});
    }
    ranks.sort((a,b)=>b.score-a.score||a.time-b.time);
    const matches=[];
    for (const r of ranks) {
      if (matches.length===5 || r.score<0.5) break;
      if (!matches.some(m=>Math.abs(m.time-r.time)<0.35)) matches.push(r);
    }
    return {start:block/50,end:(block+frames)/50,matches};
  }
  return Object.freeze({prepare,search,spectrum});
})();
if (typeof module !== 'undefined') module.exports = SoundSearch;

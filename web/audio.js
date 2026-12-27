'use strict';

// File formats and time semantics shared by the web player and the Windows edition.
const ReviewAudio = (() => {
  const SCHEMA = 'csiq.personal-audio/1';
  const MAX_WAV = 128 * 1024 * 1024;
  const MAP_SIZE = 1024;
  const finite = Number.isFinite;
  const str = (x, len = 150) => typeof x === 'string' && x.length <= len && !/[\u0000-\u001f\u202a-\u202e\u2066-\u2069]/u.test(x);
  function check(ok, code) {
    if (!ok) throw new Error(code);
  }
  function decode(buffer) {
    check(buffer.byteLength >= 44 && buffer.byteLength <= MAX_WAV, 'wav');
    const view = new DataView(buffer);
    const name = i => String.fromCharCode(...new Uint8Array(buffer, i, 4));
    const length = view.getUint32(4, true) + 8;
    check(name(0) === 'RIFF' && name(8) === 'WAVE' && length === buffer.byteLength, 'wav');
    let data = 0, frames = 0, rate = 0, p = 12;
    while (p < length) {
      check(p + 8 <= length, 'wav');
      const tag = name(p), size = view.getUint32(p + 4, true), q = p + 8;
      check(q + size <= length, 'wav');
      if (tag === 'fmt ') {
        check(!rate && size >= 16 && view.getUint16(q,true) === 1 &&
          view.getUint16(q+2,true) === 2 && view.getUint16(q+12,true) === 4 &&
          view.getUint16(q+14,true) === 16, 'wav');
        rate = view.getUint32(q+4,true);
        check([44100,48000].includes(rate) && view.getUint32(q+8,true) === rate * 4, 'wav');
      }
      if (tag === 'data') {
        check(rate && !data && size % 4 === 0, 'wav');
        data = q;
        frames = size / 4;
      }
      p = q + size + size % 2;
    }
    check(data && p === length && frames >= rate / 50, 'wav');
    return {samples:new Int16Array(buffer, data, frames * 2), rate, frames, seconds:frames/rate};
  }

  async function hash(view) {
    check(globalThis.crypto && globalThis.crypto.subtle, 'crypto');
    const digest = await globalThis.crypto.subtle.digest('SHA-256', view);
    return Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2, '0')).join('');
  }

  // One causal onset decision per complete 20 ms block. Include any trailing PCM in the fingerprint.
  function scan(clip) {
    const wave = clip.samples, width = clip.rate / 50;
    const blocks = Math.floor(clip.frames / width);
    const peaks = new Float32Array(blocks * 2), events = [];
    let peakDb = -80, floor = -62, last = -1, previous = 0;
    for (let block = 0; block < blocks; block++) {
      let l = 0, r = 0, lp = 0, rp = 0;
      const start = block * width * 2;
      for (let i = start; i < start + width * 2; i += 2) {
        const left = wave[i], right = wave[i+1];
        l += left * left;
        r += right * right;
        lp = Math.max(lp, Math.abs(left));
        rp = Math.max(rp, Math.abs(right));
      }
      peaks[2*block] = lp/32768;
      peaks[2*block+1] = rp/32768;
      l /= width * 1073741824;
      r /= width * 1073741824;
      const level = 10*Math.log10((l+r)/2 + 1e-11);
      const diff = 10*Math.log10((r+1e-11)/(l+1e-11));
      const side = diff > 2.2 ? 1 : diff < -2.2 ? -1 : 0;
      const now = (block + 1) / 50;
      floor += (level > floor ? 0.003 : 0.045) * (level - floor);
      const pulse = level > Math.max(-52, floor + 11) && level > peakDb + 4;
      peakDb = Math.max(level, peakDb - 2.6);
      if (!pulse || now - last < (side === previous ? 0.14 : 0.05)) continue;
      last = now;
      previous = side;
      events.push({
        observed:block/50, available:now, until:now + 0.43, kind:'impulse', group:'other',
        title_en:['Left louder','Balanced','Right louder'][side+1],
        title:['左声道较响','左右接近','右声道较响'][side+1],
        balance_db:+diff.toFixed(2), level_dbfs:+level.toFixed(2), channel:'stereo levels · includes self',
        relative_deg:null, distance_u:null, identity:'unknown', affiliation:'unknown'
      });
    }
    return {events, peaks};
  }

  function stereoReport(clip, events, digest) {
    check(/^[a-f0-9]{64}$/.test(digest), 'crypto');
    return {schema:SCHEMA, receiver:'stereo-onsets', sample_rate:clip.rate, pcm_sha256:digest,
      seconds:clip.seconds, analyzed:Math.floor(clip.frames/(clip.rate/50))/50, pose:null, events};
  }

  function recognitionReport(clip,events,digest) {
    const out={...stereoReport(clip,events,digest),receiver:'soundprint-1'};
    report(out,clip,digest);
    return out;
  }

  const groups = ['gun','foot','tool','c4','other'];
  const fields = new Set(('epoch observed available until kind title key origin az point spread radius score ' +
    'replaces channel affiliation identity sharing tone_site group title_en relative_deg distance_u place place_en ' +
    'height height_en caution caution_en balance_db level_dbfs range_min range_max').split(' '));
  const header = new Set('schema receiver sample_rate pcm_sha256 seconds analyzed pose events'.split(' '));
  const xy = a => Array.isArray(a) && a.length === 2 && a.every(n => finite(n) && Math.abs(n) <= 16384);
  const range = (n, min, max) => n == null || (finite(n) && n >= min && n <= max);

  // Reject cross-file data, private identifiers and unscoped fields before handing records to the renderer.
  function report(raw, clip, digest) {
    check(raw && raw.schema === SCHEMA && Object.keys(raw).every(k => header.has(k)) &&
      ['stereo-onsets','audio-2.0','soundprint-1'].includes(raw.receiver), 'report');
    check(digest && raw.pcm_sha256 === digest, 'pair');
    check(raw.sample_rate === clip.rate &&
      finite(raw.seconds) && Math.abs(raw.seconds - clip.seconds) < 0.00001 &&
      finite(raw.analyzed) && Math.abs(raw.analyzed - Math.floor(clip.frames/(clip.rate/50))/50) < 0.00001 &&
      Array.isArray(raw.events) && raw.events.length <= 25000, 'report');
    const model = raw.receiver === 'audio-2.0', offline=raw.receiver==='soundprint-1';
    check(model ? raw.pose === 'personal-64hz' && clip.rate === 44100 : raw.pose == null, 'report');
    const modelSpec=offline ? (typeof module!=='undefined'?require('./recognize.js'):ReviewModel) : null;
    const keys = new Set();
    let last = 0;
    for (const e of raw.events) {
      check(e && Object.keys(e).every(k => fields.has(k)) &&
        [e.observed,e.available,e.until].every(finite) && e.observed >= 0 && e.observed <= e.available &&
        last <= e.available && e.available <= raw.analyzed + 1e-6 && e.available <= e.until &&
        e.until <= e.available + 6 && str(e.kind,48) && /^[a-z0-9_]+$/.test(e.kind) &&
        str(e.title,128) && str(e.title_en,128) && groups.includes(e.group) &&
        (e.kind === 'cancel' || (e.title && e.title_en)), 'report');
      check(e.identity === 'unknown' && e.affiliation === 'unknown' &&
        (e.sharing == null || e.sharing === 'none') && (e.epoch == null || e.epoch === 0), 'scope');
      for (const k of ['key','replaces','place','place_en','height','height_en','caution','caution_en','channel']) {
        check(e[k] == null || str(e[k]), 'report');
      }
      check((e.origin == null || xy(e.origin)) && (e.point == null || xy(e.point)) &&
        range(e.az,-180,180) && range(e.relative_deg,-180,180) && range(e.spread,0,180) &&
        range(e.radius,0,5500) && range(e.distance_u,0,5500) &&
        range(e.balance_db,-160,160) && range(e.level_dbfs,-160,3) &&
        (range(e.score,0,1) || str(e.score,48)), 'report');
      if (!offline) check(e.range_min==null && e.range_max==null,'scope');
      if (offline) {
        // A recording carries neither world coordinates nor a listener trajectory.
        const hasRange=e.range_min!=null || e.range_max!=null;
        check(['origin','az','point','radius','distance_u','place','place_en','height','height_en',
          'tone_site','key','replaces','balance_db','level_dbfs','caution','caution_en','epoch'].every(k=>e[k]==null) &&
          modelSpec.validCue(e) && e.sharing==='none' && e.channel==='Soundprint 1 · stereo' &&
          (e.score===null||finite(e.score)) &&
          (e.relative_deg==null ? e.spread==null&&!hasRange : finite(e.spread)&&e.spread>0&&e.spread<=90) &&
          (!hasRange||(finite(e.range_min)&&finite(e.range_max)&&e.range_min>=0&&
            e.range_max<=4500&&e.range_min<e.range_max)), 'scope');
      } else if (model) {
        check(xy(e.origin) && e.sharing === 'none' && e.epoch === 0 &&
          (e.point == null || Math.hypot(e.point[0]-e.origin[0],e.point[1]-e.origin[1]) <= 5500.001), 'scope');
        if (e.tone_site != null) {
          check(['A','B'].includes(e.tone_site) && e.kind === 'c4_tick' && e.point == null && e.az == null, 'report');
        }
      } else {
        check(e.kind === 'impulse' && e.group === 'other' && finite(e.balance_db) &&
          ['origin','point','az','distance_u','relative_deg','tone_site','place','place_en','height','height_en','radius','spread'].every(k => e[k] == null), 'scope');
      }
      if (e.replaces) check(keys.delete(e.replaces), 'revision');
      if (e.key) {
        check(!keys.has(e.key), 'revision');
        keys.add(e.key);
      }
      if (e.kind === 'cancel') check(e.replaces, 'revision');
      last = e.available;
    }
    return raw.events;
  }

  function motion(csv, clip, events) {
    const rows = csv.replace(/^\uFEFF/, '').trimEnd().split(/\r?\n/);
    check(rows[0] === 'time_s,x,y,yaw_deg,vx,vy', 'csv');
    const expected = clip.seconds * 64;
    check(rows.length > 1 && Math.abs(rows.length - 1 - expected) <= 1.0001, 'length');
    const samples = new Float64Array((rows.length-1)*3);
    for (let i=1; i<rows.length; i++) {
      const values = rows[i].split(',');
      check(values.length === 6 && values.every(x=>x.trim() && finite(Number(x))), 'csv');
      const [time,x,y,yaw,vx,vy] = values.map(Number);
      check(Math.abs(time - (i-1) / 64) <= 0.00001 && Math.max(Math.abs(x),Math.abs(y)) <= 16384 &&
        Math.abs(yaw) <= 360 && Math.max(Math.abs(vx),Math.abs(vy)) <= 4096, 'csv');
      samples.set([x,y,yaw], (i-1)*3);
    }
    // Reject visibly inconsistent clocks or perspectives. Close agreement alone cannot prove identity.
    for (const e of events) {
      if (!e.origin || e.kind === 'cancel') continue;
      const p = pose(samples,e.observed);
      check(p && Math.hypot(p[0]-e.origin[0],p[1]-e.origin[1]) < 64, 'perspective');
    }
    return samples;
  }

  function pose(samples,time) {
    if (!samples || !finite(time) || time < 0) return null;
    const i = Math.floor(time*64)*3;
    return i >= samples.length ? null : samples.subarray(i,i+3);
  }

  function pixel(point) {
    return [(point[0]+2476)/4.4, (3239-point[1])/4.4];
  }

  // A later correction may only retire a displayed cue once that correction has arrived.
  function cutoff(list,time) {
    let lo=0, hi=list.length;
    while (lo<hi) {
      const mid = (lo+hi)>>>1;
      if (list[mid].available <= time) lo=mid+1;
      else hi=mid;
    }
    return lo;
  }
  function current(list,time) {
    const active=[], removed=new Set();
    for (let i=cutoff(list,time)-1; i>=0 && list[i].available >= time-6; i--) {
      const e=list[i];
      if (e.kind !== 'cancel' && time < e.until && !(e.key && removed.has(e.key))) active.push(i);
      if (e.replaces) removed.add(e.replaces);
    }
    return active;
  }
  function finalIndex(list,time) {
    const keys=new Map(), active=new Set();
    for (let i=0; i<list.length && list[i].available<=time; i++) {
      const e=list[i];
      if (e.replaces) active.delete(keys.get(e.replaces));
      if (e.kind !== 'cancel') active.add(i);
      if (e.key) keys.set(e.key,i);
    }
    return [...active];
  }

  return Object.freeze({SCHEMA,MAX_WAV,MAP_SIZE,decode,hash,scan,stereoReport,recognitionReport,report,motion,pose,pixel,
    cutoff,current,finalIndex,groups});
})();
if (typeof module !== 'undefined') module.exports = ReviewAudio;

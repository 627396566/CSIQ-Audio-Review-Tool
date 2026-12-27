'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const A = require('../web/audio.js');
const S = require('../web/similar.js');

// Only short numerical fixtures, generated in memory. No third-party media required.
function wave(rate=44100, frames=rate) {
  const b=Buffer.alloc(44+frames*4);
  b.write('RIFF');b.writeUInt32LE(b.length-8,4);b.write('WAVEfmt ',8);b.writeUInt32LE(16,16);
  b.writeUInt16LE(1,20);b.writeUInt16LE(2,22);b.writeUInt32LE(rate,24);b.writeUInt32LE(rate*4,28);
  b.writeUInt16LE(4,32);b.writeUInt16LE(16,34);b.write('data',36);b.writeUInt32LE(frames*4,40);
  return b.buffer.slice(b.byteOffset,b.byteOffset+b.length);
}
function impulse(clip,block,left,right) {
  const start=block*clip.rate/50;
  for(let i=start;i<start+60;i++){
    clip.samples[2*i]=left;clip.samples[2*i+1]=right;
  }
}
function csv(x=0, y=0) {
  return 'time_s,x,y,yaw_deg,vx,vy\n'+Array.from({length:64},(_,i)=>[i/64,x,y,i,0,0].join(',')).join('\n');
}
const digest='a'.repeat(64);
const mockClip=A.decode(wave());
const cue=(extra={})=>({
  kind:'fire',group:'gun',epoch:0,observed:0.02,available:0.08,until:0.82,origin:[15,5],
  title:'声音',title_en:'Sound',identity:'unknown',affiliation:'unknown',sharing:'none',...extra
});
const doc=events=>({...A.stereoReport(mockClip,events,digest),receiver:'audio-2.0',pose:'personal-64hz'});
const validate=list=>A.report(doc(list),mockClip,digest);

test('stereo PCM uses the data chunk and fully available frames',()=>{
  for(const rate of [44100,48000]){
    const c=A.decode(wave(rate,rate+213));
    assert.equal(c.frames,rate+213);
    const s=A.scan(c);
    assert.equal(s.peaks.length,100);
    assert.deepEqual(s.events,[]);
    const r=A.stereoReport(c,s.events,digest);
    assert.equal(r.analyzed,1);assert.deepEqual(A.report(r,c,digest),[]);
  }
});
test('reject malformed, mono, non-PCM, incomplete and mistimed data',()=>{
  for(const [offset,value] of [[0,0],[4,1],[8,0],[16,12],[20,3],[22,1],[24,42000],[28,1],[32,1],[34,24],[40,39]]){
    const b=wave();
    new DataView(b).setUint32(offset,value,true);
    assert.throws(()=>A.decode(b),/wav/);
  }
  assert.throws(()=>A.decode(wave().slice(0,-1)),/wav/);
  assert.throws(()=>A.decode(wave(44100,881)),/wav/);
  assert.throws(()=>A.decode(wave(96000)),/wav/);
});
test('stereo onset side, clock and output do not depend on later loud sounds',()=>{
  const c=A.decode(wave());
  impulse(c,2,12000,10);impulse(c,17,13000,13000);
  const before=A.scan(c).events;
  assert.equal(before.length,2);
  assert.equal(before[0].observed,0.04);assert.equal(before[0].available,0.06);
  assert(before[0].balance_db<0);assert.equal(before[1].balance_db,0);
  impulse(c,37,1,32767);
  const after=A.scan(c).events;
  assert.deepEqual(after.slice(0,2),before);assert(after[2].balance_db>0);
  assert(after.every(e=>e.relative_deg===null && e.distance_u===null));
});
test('an exported stereo report round-trips and rejects a changed sample',async()=>{
  const c=A.decode(wave());impulse(c,4,3000,9000);
  const hash=await A.hash(c.samples);
  const r=JSON.parse(JSON.stringify(A.stereoReport(c,A.scan(c).events,hash)));
  assert.deepEqual(A.report(r,c,hash),A.scan(c).events);
  c.samples[99]=1;
  const other=await A.hash(c.samples);
  assert.throws(()=>A.report(r,c,other),/pair/);
  r.events[0].point=[1,1];assert.throws(()=>A.report(r,c,hash),/scope/);
});
test('strict report scope, type, length, sample rate and time ordering',()=>{
  assert.equal(validate([cue()]).length,1);
  for(const bad of [{origin:null},{identity:'id'},{affiliation:'team'},{sharing:'other'},
    {epoch:1},{point:[5600,0]},{observed:.2},{until:.01},{until:7},{distance_u:-1},
    {available:NaN},{relative_deg:181},{title_en:'x\u202ey'},{unrelated:true}]){
    assert.throws(()=>validate([cue(bad)]));
  }
  assert.throws(()=>validate([cue(),cue({available:.04})]),/report/);
  for(const bad of [{seconds:2},{sample_rate:22050},{analyzed:1.01},{pose:null},{events:null},
    {schema:'other'},{receiver:'unknown'},{otherTracks:[]}]){
    assert.throws(()=>A.report({...doc([]),...bad},mockClip,digest));
  }
});
test('corrections and withdrawals take effect at their delivery time only',()=>{
  const events=validate([cue({key:'a'}),cue({key:'b',replaces:'a',available:.20}),
    cue({kind:'cancel',replaces:'b',available:.35})]);
  for (const [at,expected] of [[.079,[]],[.08,[0]],[.199,[0]],[.20,[1]],[.35,[]],[.1,[0]]]){
    assert.deepEqual(A.current(events,at),expected);
    assert.deepEqual(A.finalIndex(events,at),expected);
  }
  assert.deepEqual(A.finalIndex(events,Infinity),[]);
  assert.deepEqual(A.current([cue()],.82),[]);
  assert.deepEqual(A.finalIndex([cue()],.82),[0]);
  assert.throws(()=>validate([cue({replaces:'x'})]),/revision/);
  assert.throws(()=>validate([cue({key:'a'}),cue({key:'a'})]),/revision/);
  assert.throws(()=>validate([cue({kind:'cancel'})]),/revision/);
});
test('an objective site without a localized source cannot be turned into a map point',()=>{
  const tick=cue({kind:'c4_tick',group:'c4',tone_site:'B'});
  assert.equal(validate([tick]).length,1);
  assert.throws(()=>validate([{...tick,point:[0,0]}]));
  assert.throws(()=>validate([cue({tone_site:'B'})]));
});
test('track starts at zero, agrees with observations and never interpolates toward a later pose',()=>{
  const t=A.motion(csv(),mockClip,[cue()]);
  assert.equal(A.pose(t,0.0156)[2],0);assert.equal(A.pose(t,1/64)[2],1);
  assert.equal(A.pose(t,-1),null);assert.equal(A.pose(t,1),null);
  assert.throws(()=>A.motion(csv(200,200),mockClip,[cue()]),/perspective/);
  assert.throws(()=>A.motion(csv().replace('0.015625','0.007'),mockClip,[]),/csv/);
  assert.throws(()=>A.motion(csv().split('\n').slice(0,10).join('\n'),mockClip,[]),/length/);
  assert.throws(()=>A.motion(csv().replace('yaw_deg','z'),mockClip,[]),/csv/);
});
test('Dust II north-up projection',()=>{
  assert.deepEqual(A.pixel([-2476,3239]),[0,0]);
  assert(A.pixel([-2036,2799]).every(v=>Math.abs(v-100)<1e-10));
});
test('spectrum comparison finds a repeated transient, stays separate from observations and ignores silence',async()=>{
  for(const rate of [44100,48000]){
    const c=A.decode(wave(rate,rate*2));
    assert.equal(S.search(await S.prepare(c),.25),null);
    for(const block of [10,60]) {
      impulse(c,block,21000,8000);impulse(c,block+2,11000,2500);
    }
    const before=A.scan(c).events;
    const r=S.search(await S.prepare(c),.2);
    assert(r.matches.length>0);assert.equal(r.matches[0].time,1.2);
    assert(r.matches[0].score>.999);
    assert.deepEqual(A.scan(c).events,before);
  }
});
test('long comparisons stop on cancellation',async()=>{
  const c=A.decode(wave(44100,44100*14));
  assert.equal(await S.prepare(c,async()=>false),null);
});

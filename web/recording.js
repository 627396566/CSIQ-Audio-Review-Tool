'use strict';

// Local media only. The recording's decoded samples are fingerprinted before any companion is used.
const ReviewRecording=(()=>{
  const MAX_VIDEO=180*1024*1024;
  const AUDIO_TYPES={mp3:'audio/mpeg',flac:'audio/flac',m4a:'audio/mp4',ogg:'audio/ogg',opus:'audio/ogg'};
  async function metadata(v,url,code){
    v.muted=true;v.preload='metadata';
    await new Promise((ok,no)=>{
      const timer=setTimeout(()=>no(Error(code)),12000);
      v.onloadedmetadata=()=>{clearTimeout(timer);ok();};
      v.onerror=()=>{clearTimeout(timer);no(Error(code));};
      v.src=url;
    });
  }
  function detach(v){
    v.onerror=v.onloadedmetadata=null;v.removeAttribute('src');v.load();
  }
  async function audio(file,extension) {
    if(!Object.hasOwn(AUDIO_TYPES,extension)||!file.size||file.size>MAX_VIDEO)throw Error('format');
    const v=document.createElement('audio');
    const url=URL.createObjectURL(file.slice(0,file.size,AUDIO_TYPES[extension]));
    try{
      await metadata(v,url,'format');
      if(!Number.isFinite(v.duration)||v.duration<=0||v.duration>300)throw Error('format');
    }finally{detach(v);URL.revokeObjectURL(url);}
    return audioTrack(file);
  }
  async function video(file,solo){
    if(!file.size||file.size>MAX_VIDEO)throw Error('video');
    const header=new Uint8Array(await file.slice(0,12).arrayBuffer());
    const format=String.fromCharCode(...header.slice(4,8))==='ftyp'?'video/mp4':
      header[0]===0x1a&&header[1]===0x45&&header[2]===0xdf&&header[3]===0xa3?'video/webm':null;
    if(!format)throw Error('video');
    const url=URL.createObjectURL(file.slice(0,file.size,format));
    const v=document.createElement('video');
    try {
      await metadata(v,url,'video');
      if(!Number.isFinite(v.duration)||!v.videoWidth||v.duration<=0||v.duration>(solo?300:780)) throw Error('video');
      return {url,seconds:v.duration};
    }catch(err){URL.revokeObjectURL(url);throw err;}
    finally{detach(v);}
  }
  async function audioTrack(file){
    let buffer;
    try{
      const context=new OfflineAudioContext(2,1,48000);
      buffer=await context.decodeAudioData(await file.arrayBuffer());
    }catch{throw Error('decode');}
    if(buffer.numberOfChannels!==2 || buffer.sampleRate!==48000 || buffer.duration>300.2 ||
        buffer.length<960) throw Error('decode');
    const bytes=new ArrayBuffer(44+buffer.length*4),d=new DataView(bytes);
    const ascii=(where,text)=>{for(let i=0;i<text.length;i++) d.setUint8(where+i,text.charCodeAt(i));};
    ascii(0,'RIFF');d.setUint32(4,bytes.byteLength-8,true);ascii(8,'WAVEfmt ');
    d.setUint32(16,16,true);d.setUint16(20,1,true);d.setUint16(22,2,true);
    d.setUint32(24,48000,true);d.setUint32(28,192000,true);d.setUint16(32,4,true);d.setUint16(34,16,true);
    ascii(36,'data');d.setUint32(40,bytes.byteLength-44,true);
    const samples=new Int16Array(bytes,44);
    for(let channel=0;channel<2;channel++){
      const src=buffer.getChannelData(channel);
      for(let i=0;i<src.length;i++)samples[2*i+channel]=Math.max(-32768,Math.min(32767,Math.round(src[i]*32768)));
    }
    return bytes;
  }
  function sync(sound,picture,time,force){
    if(!picture.hasAttribute('src')||picture.readyState<1)return;
    if(picture.playbackRate!==sound.playbackRate) picture.playbackRate=sound.playbackRate;
    const position=Math.min(time,picture.duration);
    if(!picture.seeking && (force||Math.abs(picture.currentTime-position)>(sound.paused?.014:.085))){
      if(Math.abs(picture.currentTime-position)>.002)picture.currentTime=position;
    }
    if(sound.paused||position>=picture.duration){
      picture.pause();
    }else if(picture.paused && !picture.seeking){
      picture.play().catch(()=>{});
    }
  }
  return Object.freeze({video,audio,audioTrack,sync,MAX_VIDEO,extensions:Object.freeze(Object.keys(AUDIO_TYPES))});
})();

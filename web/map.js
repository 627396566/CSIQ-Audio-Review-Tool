'use strict';

// Display only. Dust II overview conversion uses the fixed, north-up 1024 px coordinate system.
const ReviewMap = (() => {
  const size=ReviewAudio.MAP_SIZE, pixel=ReviewAudio.pixel, deg=Math.PI/180;
  const colors={gun:'#ffb45f',foot:'#59edd0',tool:'#cab0ff',c4:'#ffe76d',other:'#d4ebfa'};
  const gold='50f6ff350c3deb778121c47247e7102893fe72c81b7faed2994ff2644b0ee92c';
  async function readImage(file) {
    if (file.size>8*1024*1024 || file.size<40) throw Error('png');
    const bytes=await file.arrayBuffer(), h=new DataView(bytes);
    if (h.getUint32(0)!==0x89504e47 || h.getUint32(4)!==0x0d0a1a0a || h.getUint32(12)!==0x49484452 ||
        h.getUint32(16)!==size || h.getUint32(20)!==size) throw Error('png');
    const original=await ReviewAudio.hash(bytes)===gold;
    let image;
    try {
      image=await createImageBitmap(new Blob([bytes],{type:'image/png'}),{imageOrientation:'none'});
      if (image.width!==size||image.height!==size) throw Error();
    } catch {throw Error('png');}
    return {image,original};
  }

  function grid(c, texture) {
    c.fillStyle='#102e30';
    c.fillRect(0,0,size,size);
    if (texture) {
      c.drawImage(texture.image,0,0,size,size);
      c.fillStyle='rgba(14,35,36,.24)';
      c.fillRect(0,0,size,size);
      return;
    }
    c.strokeStyle='#295052';
    c.lineWidth=1.6;
    c.beginPath();
    for (let p=0;p<=size;p+=64) {
      c.moveTo(p,0); c.lineTo(p,size);
      c.moveTo(0,p); c.lineTo(size,p);
    }
    c.stroke();
    c.lineWidth=2.6; c.strokeStyle='#639393';
    c.fillStyle='#aed2c8';
    c.font='24px Consolas, monospace';
    c.textAlign='left';
    for (let v=-2000;v<=3000;v+=1000) {
      const [x,y]=pixel([v,v]);
      c.beginPath();
      if(x>0 && x<size) {c.moveTo(x,0);c.lineTo(x,size);c.fillText('X '+v,x+7,size-16);}
      if(y>0 && y<size) {c.moveTo(0,y);c.lineTo(size,y);c.fillText('Y '+v,14,y-8);}
      c.stroke();
    }
  }

  function dot(c,x,y,r,color,edge,scale) {
    c.beginPath(); c.arc(x,y,r,0,Math.PI*2);
    c.fillStyle=color; c.fill();
    c.lineWidth=4/scale; c.strokeStyle=edge; c.stroke();
  }

  function paint(canvas,texture,track,time,cues,zoom) {
    const c=canvas.getContext('2d');
    const pose=ReviewAudio.pose(track,time);
    const lastOrigin=cues.find(cue=>cue.e.origin)?.e.origin;
    const center=pose||lastOrigin;
    const scale=zoom?2:1;
    const [cx,cy]=center?pixel(center):[size/2,size/2];
    const offset=v=>Math.min(0,Math.max(-size*(scale-1),size/2-v*scale));
    c.save();
    c.translate(offset(cx),offset(cy));
    c.scale(scale,scale);
    grid(c,texture);

    if (pose) {
      c.beginPath();
      const tick=Math.floor(time*64);
      for (let i=Math.max(0,tick-128);i<=tick;i++) {
        const p=pixel(ReviewAudio.pose(track,i/64));
        c.lineTo(p[0],p[1]);
      }
      c.lineWidth=5/scale;c.strokeStyle='#bfe3ff';c.stroke();
    }

    const points=[], cones=[], regions=[];
    // Rotate a relative estimate only with the listener pose at the sound time.
    // Keep the whole annular sector, never infer a unique point or silently use a later pose.
    for (const cue of cues) {
      const e=cue.e;
      if (!e.origin && Number.isFinite(e.relative_deg)) {
        const at=ReviewAudio.pose(track,e.observed);
        if(at && e.spread){
          const [x,y]=pixel(at);
          const mark={x,y,color:colors[e.group],id:cue.id,angle:(e.relative_deg-at[2])*deg,width:e.spread*deg};
          if(e.range_max)regions.push({...mark,lo:e.range_min/4.4,hi:e.range_max/4.4});
          else cones.push(mark);
        }
        continue;
      }
      if (!e.origin) continue;
      const [x,y]=pixel(e.origin), color=colors[e.group];
      const mark={x,y,color,id:cue.id};
      if (e.point) points.push({...mark,at:pixel(e.point),radius:e.radius});
      else if (Number.isFinite(e.az) && Number.isFinite(e.spread) && e.spread>0 && e.spread<180) cones.push({...mark,angle:-e.az*deg,width:e.spread*deg});
    }
    for(const {x,y,color,angle,width,lo,hi} of regions){
      wedge(c,x,y,lo,hi,angle,width,color,3/scale);
    }
    for (const {x,y,color,angle,width} of cones) {
      const radius=177/scale; // This constant is a symbol size, never a measured distance.
      const gradient=c.createRadialGradient(x,y,0,x,y,radius);
      gradient.addColorStop(0,color+'b3');
      gradient.addColorStop(1,color+'00');
      c.fillStyle=gradient;
      c.beginPath();c.moveTo(x,y);c.arc(x,y,radius,angle-width,angle+width);c.closePath();c.fill();
      c.beginPath();c.arc(x,y,radius*.65,angle-width,angle+width);
      c.lineWidth=5/scale;c.strokeStyle=color;c.stroke();
    }
    for (const {x,y,color,at,radius} of points) {
      const [u,v]=at;
      c.beginPath();c.moveTo(x,y);c.lineTo(u,v);
      c.strokeStyle=color;c.lineWidth=3/scale;
      c.setLineDash([11/scale,8/scale]);c.stroke();c.setLineDash([]);
      if (Number.isFinite(radius) && radius>0) {
        c.beginPath();c.arc(u,v,radius/4.4,0,Math.PI*2);
        c.fillStyle=color+'3a';c.fill();c.strokeStyle=color+'bf';c.stroke();
      }
    }
    if (lastOrigin && !pose) dot(c,cx,cy,14/scale,'#a4d1ff','#123046',scale);
    if (pose) {
      c.save();c.translate(cx,cy);c.rotate(-pose[2]*deg);c.scale(1/scale,1/scale);
      c.beginPath();c.moveTo(35,0);c.lineTo(-20,-20);c.lineTo(-12,0);c.lineTo(-20,20);c.closePath();
      c.lineWidth=6;c.strokeStyle='#0a334b';c.stroke();c.fillStyle='#abddff';c.fill();c.restore();
    }

    for (const {at:[u,v],color,id} of points.reverse()) {
      dot(c,u,v,25/scale,color,'#101f25',scale);
      c.fillStyle='#102829'; c.textAlign='center'; c.textBaseline='middle';
      c.font='bold '+(31/scale)+'px "Segoe UI",sans-serif';
      c.fillText(String(id),u,v-1/scale);
    }
    c.restore();
    canvas.dataset.spots=String(points.length);
    canvas.dataset.sectors=String(regions.length);
    canvas.dataset.bearings=String(cones.length);
    return {hasPose:!!pose,anchor:!!lastOrigin,spots:points.length+regions.length,bearings:cones.length};
  }
  function wedge(c,x,y,inner,outer,angle,half,color,width){
    c.beginPath();
    c.arc(x,y,outer,angle-half,angle+half);
    if(inner>0)c.arc(x,y,inner,angle+half,angle-half,true);
    else c.lineTo(x,y);
    c.closePath();
    c.fillStyle=color+'36';c.fill();
    c.strokeStyle=color;c.lineWidth=width;c.stroke();
  }
  function compass(canvas,rows){
    const c=canvas.getContext('2d'), x=320, y=255;
    const directional=rows.filter(q=>Number.isFinite(q.e.relative_deg));
    c.clearRect(0,0,640,512);
    c.save();c.translate(x,y);
    c.textAlign='center';c.textBaseline='middle';
    c.strokeStyle='#345351';c.lineWidth=1.7;
    for(const r of [72,133,193]){
      c.beginPath();c.arc(0,0,r,0,2*Math.PI);c.stroke();
    }
    for(let i=0;i<72;i++){
      c.rotate(Math.PI/36);
      c.beginPath();c.moveTo(0,-(i%9?201:209));c.lineTo(0,-193);c.stroke();
    }
    c.beginPath();c.moveTo(0,-193);c.lineTo(0,193);c.moveTo(-193,0);c.lineTo(193,0);c.stroke();
    c.fillStyle='#b4d1ca';c.font='600 24px "Segoe UI", sans-serif';
    c.fillText(t('Front','前'),0,-232);c.fillText(t('Back','后'),0,234);
    c.fillText(t('Left','左'),-257,0);c.fillText(t('Right','右'),257,0);
    const drawn=[],visible=[];
    for(const row of directional){
      const {e,id}=row;
      if(drawn.length>=7) break;
      const color=colors[e.group], angle=(e.relative_deg-90)*deg;
      const half=Math.min(70,e.spread||25)*deg;
      // Stack nearby numbers along their bearings. Keep further overlaps in the text list.
      const marker=[159,109,59].map(radius=>({x:radius*Math.cos(angle),y:radius*Math.sin(angle)}))
        .find(p=>!drawn.some(d=>Math.hypot(p.x-d.x,p.y-d.y)<48));
      if(!marker) continue;
      wedge(c,0,0,31,192,angle,half,color,2);
      c.beginPath();c.moveTo(32*Math.cos(angle),32*Math.sin(angle));c.lineTo(193*Math.cos(angle),193*Math.sin(angle));
      c.lineWidth=3;c.strokeStyle=color;c.stroke();
      drawn.push({color,...marker,id});visible.push(row);
    }
    for(const {color,x:a,y:b,id} of drawn.reverse()){
      dot(c,a,b,23,color,'#0d2527',1);
      c.font='bold 25px "Segoe UI",sans-serif';c.fillStyle='#0d2527';c.fillText(String(id),a,b);
    }
    c.beginPath();c.moveTo(0,-23);c.lineTo(-17,16);c.lineTo(0,10);c.lineTo(17,16);c.closePath();
    c.fillStyle='#f1f9f8';c.fill();c.restore();
    canvas.dataset.bearings=String(visible.length);
    return visible;
  }
  return Object.freeze({paint,compass,readImage,colors});
})();

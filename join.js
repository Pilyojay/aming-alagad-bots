/* Joins finished films into one MP4 of any length. joinFilms({films, wide, signal, tick}) reads the films one at a time and
   never changes them. Each film is {name, get: async () => Blob}. Needs Mp4Muxer (muxer.js). */
const JOIN={fps:24,rate:48000,bitrate:4e6,size:55e7};
/* the parts of an MP4 or MOV file that are needed to decode its pictures */
function readFilm(u){const v=new DataView(u.buffer,u.byteOffset,u.byteLength),str=p=>String.fromCharCode(...u.subarray(p,p+4)),hex=n=>n.toString(16).padStart(2,'0');
 const kids=(a,z)=>{const o=[];for(let p=a;p+8<=z;){let n=v.getUint32(p),h=8;if(n==1){n=Number(v.getBigUint64(p+8));h=16}else if(!n)n=z-p;if(n<h||p+n>z)break;o.push({t:str(p+4),a:p+h,z:p+n});p+=n}return o};
 const find=(b,...path)=>{for(const t of path){b=b&&kids(b.a,b.z).find(k=>k.t==t)}return b},top={a:0,z:u.length},moov=find(top,'moov');if(!moov)return null;
 for(const trak of kids(moov.a,moov.z).filter(k=>k.t=='trak')){const h=find(trak,'mdia','hdlr');if(!h||str(h.a+8)!='vide')continue;
  const md=find(trak,'mdia','mdhd'),scale=v.getUint32(md.a+(u[md.a]?20:12)),tk=find(trak,'tkhd'),m=tk.a+(u[tk.a]?52:40),mx=i=>v.getInt32(m+i*4),rot=mx(0)>0?0:mx(0)<0?180:mx(1)>0?90:270;
  const st=find(trak,'mdia','minf','stbl'),B=t=>kids(st.a,st.z).find(k=>k.t==t),sd=B('stsd'),e=kids(sd.a+8,sd.z)[0],cfg=kids(e.a+78,e.z).find(k=>['avcC','hvcC','vpcC','av1C'].includes(k.t));if(!cfg)return null;
  const d=u.slice(cfg.a,cfg.z);let codec;
  if(cfg.t=='avcC')codec='avc1.'+hex(d[1])+hex(d[2])+hex(d[3]);
  else if(cfg.t=='hvcC'){let c=new DataView(d.buffer).getUint32(2),r=0;for(let i=0;i<32;i++){r=r*2+(c&1);c>>>=1}const k=[...d.slice(6,12)];while(k.length&&!k.at(-1))k.pop();codec=`hvc1.${['','A','B','C'][d[1]>>6]}${d[1]&31}.${r.toString(16)}.${d[1]&32?'H':'L'}${d[12]}${k.map(x=>'.'+x.toString(16)).join('')}`}
  else if(cfg.t=='vpcC')codec=`vp09.${hex(d[4]).replace(/^0?/,'0').slice(-2)}.${d[5]}.${String(d[6]>>4).padStart(2,'0')}`;
  else codec=`av01.${d[1]>>5}.${String(d[1]&31).padStart(2,'0')}${d[2]>>7?'H':'M'}.${d[2]&64?'10':'08'}`;
  const sz=B('stsz'),fix=v.getUint32(sz.a+4),n=v.getUint32(sz.a+8),size=i=>fix||v.getUint32(sz.a+12+i*4),co=B('stco')||B('co64'),big=co.t=='co64',nc=v.getUint32(co.a+4),at=i=>big?Number(v.getBigUint64(co.a+8+i*8)):v.getUint32(co.a+8+i*4);
  const S=[],sc=B('stsc'),ns=v.getUint32(sc.a+4);for(let c=0,r=0,i=0;c<nc&&i<n;c++){while(r+1<ns&&v.getUint32(sc.a+8+(r+1)*12)<=c+1)r++;let p=at(c);for(let k=v.getUint32(sc.a+12+r*12);k--&&i<n;i++){S.push({at:p,size:size(i),key:false});p+=S[i].size}}
  const tt=B('stts');let i=0,t=0;for(let k=0;k<v.getUint32(tt.a+4);k++)for(let c=v.getUint32(tt.a+8+k*8),x=v.getUint32(tt.a+12+k*8);c--&&i<S.length;i++){S[i].t=t;S[i].d=x;t+=x}
  const ct=B('ctts');if(ct){i=0;for(let k=0;k<v.getUint32(ct.a+4);k++)for(let c=v.getUint32(ct.a+8+k*8),x=v.getInt32(ct.a+12+k*8);c--&&i<S.length;i++)S[i].t+=x}
  const ss=B('stss');if(ss)for(let k=0;k<v.getUint32(ss.a+4);k++){const s=S[v.getUint32(ss.a+8+k*4)-1];if(s)s.key=true}else S.forEach(s=>s.key=true);
  if(!S.length||S.some(s=>s.t==null||s.at+s.size>u.length))return null;
  let lo=Infinity,hi=0;for(const s of S){lo=Math.min(lo,s.t);hi=Math.max(hi,s.t+s.d)}for(const s of S)s.us=Math.round((s.t-lo)*1e6/scale);
  return{conf:{codec,...(cfg.t=='vpcC'?{}:{description:d}),codedWidth:v.getUint16(e.a+24),codedHeight:v.getUint16(e.a+26)},rot,samples:S,secs:(hi-lo)/scale}}
 return null}
/* the file is put together from pieces as it grows, so a long film does not have to fit in memory in one block */
function pieces(){const P=[],fixes=[];let hold=[],held=0,len=0;const shut=()=>{if(held){P.push(new Blob(hold));hold=[];held=0}};
 return{write(d,pos){if(pos==len){hold.push(d);held+=d.length;len+=d.length;if(held>8e6)shut();return}
   if(pos>len){const gap=new Uint8Array(pos-len);this.write(gap,len);return this.write(d,pos)}
   const over=Math.max(0,pos+d.length-len);fixes.push([pos,d.slice(0,d.length-over)]);if(over)this.write(d.slice(d.length-over),len)},
  done(){shut();let b=new Blob(P,{type:'video/mp4'});for(const[p,d]of fixes)b=new Blob([b.slice(0,p),d,b.slice(p+d.length)],{type:'video/mp4'});return b}}}
async function joinFilms({films,wide=true,signal,tick=()=>{},setup=d=>d}){const W=wide?1920:1080,H=wide?1080:1920,F=JOIN.fps,R=JOIN.rate,nap=()=>new Promise(r=>setTimeout(r,2)),stop=()=>{if(signal?.aborted)throw{code:'cancelled'}};
 if(!('VideoEncoder'in self)||!('VideoDecoder'in self)||!('AudioEncoder'in self))throw{say:'This browser cannot join videos. Open the app in Chrome on a computer.'};
 const pick=async(E,list)=>{for(const[m,c]of list)try{if((await E.isConfigSupported(c)).supported)return[m,c]}catch{}return null};
 const V=await pick(VideoEncoder,['avc1.640028','avc1.4d0028','avc1.42e028'].map(codec=>['avc',{codec,width:W,height:H,bitrate:JOIN.bitrate,framerate:F,avc:{format:'avc'}}]).concat([['vp9',{codec:'vp09.00.40.08',width:W,height:H,bitrate:JOIN.bitrate,framerate:F}]]));
 const A=await pick(AudioEncoder,[['aac','mp4a.40.2'],['opus','opus']].map(([m,codec])=>[m,{codec,sampleRate:R,numberOfChannels:2,bitrate:160000}]));
 if(!V||!A)throw{say:'This browser cannot join videos. Open the app in Chrome on a computer.'};
 /* first look: every film must be readable before the long work starts */
 const info=[];for(const[i,f]of films.entries()){stop();tick(0,`Checking ${f.name}`);let r=null;try{r=readFilm(new Uint8Array(await(await f.get()).arrayBuffer()))}catch(e){if(e?.code=='cancelled')throw e;throw{say:`"${f.name}" could not be loaded. Check your connection, then try again.`}}
  let ok=false;if(r)try{ok=(await VideoDecoder.isConfigSupported(r.conf)).supported}catch{}if(!ok)throw{say:`This browser cannot read "${f.name}". Use an MP4 of it, or open the app in Chrome on a computer.`};info.push({n:Math.max(1,Math.round(r.secs*F))})}
 const all=info.reduce((s,x)=>s+x.n,0);V[1].bitrate=Math.round(Math.max(18e5,Math.min(JOIN.bitrate,JOIN.size*8/(all/F)))); // a 40 minute film stays near 600 MB
 const out=pieces(),mux=new Mp4Muxer.Muxer({target:new Mp4Muxer.StreamTarget({onData:(d,p)=>out.write(d,p)}),video:{codec:V[0],width:W,height:H,frameRate:F},audio:{codec:A[0],numberOfChannels:2,sampleRate:R},fastStart:{expectedVideoChunks:all+8,expectedAudioChunks:Math.ceil(all/F*R/900)+50}});
 let bad=null;const err=e=>bad??=e,venc=new VideoEncoder({output:(c,m)=>mux.addVideoChunk(c,m),error:err}),aenc=new AudioEncoder({output:(c,m)=>mux.addAudioChunk(c,setup(m,A[0])),error:err});venc.configure(V[1]);aenc.configure(A[1]);
 const can=(w,h)=>{const c=document.createElement('canvas');c.width=w;c.height=h;const g=c.getContext('2d');g.imageSmoothingQuality='high';return[c,g]},[c,g]=can(W,H),[s1,g1]=can(96,96),[s2,g2]=can(14,14),[s3,g3]=can(96,96);
 const turned={};const upright=(f,rot)=>{if(!rot)return[f,f.displayWidth,f.displayHeight];const w=rot%180?f.displayHeight:f.displayWidth,h=rot%180?f.displayWidth:f.displayHeight;if(turned.w!=w||turned.h!=h){const[a,b]=can(w,h);Object.assign(turned,{w,h,a,b})}const b=turned.b;b.save();b.translate(w/2,h/2);b.rotate(rot*Math.PI/180);b.drawImage(f,-f.displayWidth/2,-f.displayHeight/2);b.restore();return[turned.a,w,h]};
 const paint=(f,rot)=>{const[im,w,h]=upright(f,rot),k=Math.min(W/w,H/h),dw=w*k,dh=h*k;
  if(dw<W-2||dh<H-2){const q=Math.max(W/w,H/h),sw=W/q,sh=H/q;g1.drawImage(im,(w-sw)/2,(h-sh)/2,sw,sh,0,0,96,96);g2.drawImage(s1,0,0,14,14);g3.drawImage(s2,0,0,96,96);g.drawImage(s3,0,0,W,H);g.fillStyle='rgba(12,9,22,.5)';g.fillRect(0,0,W,H)}
  g.drawImage(im,(W-dw)/2,(H-dh)/2,dw,dh)};
 let G=0,done=0;const marks=[],began=performance.now(),per=R/F;let lock=null;try{lock=await navigator.wakeLock?.request('screen')}catch{}
 try{for(const[i,film]of films.entries()){stop();const blob=await film.get(),u=new Uint8Array(await blob.arrayBuffer()),r=readFilm(u),n=info[i].n;marks.push(G/F);
   let snd=null;try{snd=await new OfflineAudioContext(2,1,R).decodeAudioData(u.buffer.slice(0))}catch{} // a film without sound stays silent
   const L=snd&&[0,1].map(k=>snd.getChannelData(Math.min(k,snd.numberOfChannels-1))),q=[];let at=0,end=false,cur=null,nxt=null;
   const dec=new VideoDecoder({output:f=>q.push(f),error:err});dec.configure(r.conf);
   const next=async()=>{for(;;){if(bad)throw bad;stop();if(q.length)return q.shift();if(end)return null;
     while(at<r.samples.length&&dec.decodeQueueSize<8&&q.length<4){const s=r.samples[at++];dec.decode(new EncodedVideoChunk({type:s.key?'key':'delta',timestamp:s.us,duration:Math.round(s.d),data:u.subarray(s.at,s.at+s.size)}))}
     if(at>=r.samples.length&&end===false){end=null;dec.flush().then(()=>end=true,e=>{err(e);end=true})}await nap()}};
   try{cur=await next();if(!cur)throw{say:`"${film.name}" has no pictures in it.`};nxt=await next();
    for(let k=0;k<n;k++){const t=k/F*1e6;let fresh=!k;while(nxt&&nxt.timestamp<=t+2000){cur.close();cur=nxt;fresh=true;nxt=await next()}if(fresh)paint(cur,r.rot);
     const f=new VideoFrame(c,{timestamp:Math.round(G*1e6/F),duration:Math.round(1e6/F)});venc.encode(f,{keyFrame:!k||k%(F*2)==0});f.close();
     const d=new Float32Array(per*2);if(L)for(let ch=0;ch<2;ch++)for(let x=0;x<per;x++){const p=k*per+x;d[ch*per+x]=(L[ch][p]||0)*Math.min(1,p/480,(n*per-p)/480)}
     const a=new AudioData({format:'f32-planar',sampleRate:R,numberOfFrames:per,numberOfChannels:2,timestamp:Math.round(G*1e6/F),data:d});aenc.encode(a);a.close();G++;done++;
     if(k%12==0){const s=(performance.now()-began)/1000,left=s*(all-done)/done;tick(done/all,`Joining part ${i+1} of ${films.length}`,s>4?left:null,c);await nap()}
     while(venc.encodeQueueSize>10&&!bad)await nap();if(bad)throw bad;stop()}
   }finally{cur?.close();nxt?.close();q.forEach(f=>f.close());if(dec.state!='closed')dec.close()}}
  await venc.flush();await aenc.flush();if(bad)throw bad;mux.finalize();return{blob:out.done(),secs:all/F,marks,h264:V[0]=='avc'&&A[0]=='aac'}}
 finally{lock?.release?.().catch(()=>{});for(const e of[venc,aenc])if(e.state!='closed')e.close()}}

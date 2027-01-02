{
const $=i=>document.getElementById(i),esc=s=>String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const fileURL=window.fileURL||(id=>'/_blob/'+id),wait=ms=>new Promise(r=>setTimeout(r,ms));
const pl=(n,w)=>`${n} ${w}${n==1?'':'s'}`,cut=(t,n=60)=>t.length>n?t.slice(0,n-1)+'…':t;
/* ---------- the bots ---------- */
const BOTS={generate:['Story Bot','Writes the story','#f0654a'],film:['Film Bot','Films and edits it','#f2a03d'],load:['Loader Bot','Takes in your videos','#3fb8b0'],caption:['Caption Bot','Captions and hashtags','#5a8cf0'],schedule:['Scheduler Bot','Picks the times','#a06bea'],check:['Bot Manager','Checks everyone','#45c486'],post:['Posting Bot','Hands the job to Claude','#ef5f96'],album:['Album Bot','Albums and full YouTube videos','#d8cf4a']};
const IDS=Object.keys(BOTS),FACE=Object.fromEntries(IDS.map(k=>[k,botFace(BOTS[k][2])]));$('mface').src=FACE.check;
$('tags').innerHTML=IDS.map(k=>`<button class="tag" data-open="${k}" aria-label="${BOTS[k][0]}"><span hidden></span><i></i><b>${BOTS[k][0].replace(' Bot','').replace('Bot ','')}</b></button>`).join('');
const TAG=Object.fromEntries([...$('tags').children].map(e=>[e.dataset.open,e]));

/* ---------- state ---------- */
const V=new Map(),pending=new Map();let S={slots:['12:00','18:00','20:00'],rules:'',days:[0,1,2,3,4,5,6],platforms:['TikTok','Facebook','Instagram','YouTube']};
let db=null,assets=null,downloads=null,sample=null,mcp=null,ready=false,sReady=false,tab=null,view='office',cur=null,job=null,asking=null;const talk={},skip=new Set();
const toast=t=>{($('wd').open?$('wd'):$('dlg').open?$('dlg'):document.body).append($('toast'));$('toast').textContent=t;$('toast').hidden=false;clearTimeout(toast.t);toast.t=setTimeout(()=>$('toast').hidden=true,4500)};
const queue={};function write(path,data){ // one write at a time for each document
 if(!db)return Promise.resolve();const copy=data&&JSON.parse(JSON.stringify(data));pending.set(path,(pending.get(path)||0)+1);
 return queue[path]=(queue[path]||Promise.resolve()).then(()=>copy?db.doc(path).set(copy):db.doc(path).delete()).catch(()=>toast('That change could not be saved. Check your connection.')).then(()=>{pending.set(path,pending.get(path)-1)})}
const save=v=>{V.set(v.id,v);render();return write('videos/'+v.id,v)};
const saveS=()=>{render();if(sReady)write('settings/main',S)};
const vids=()=>[...V.values()].sort((a,b)=>b.created-a.created),open=()=>vids().filter(v=>!v.posted&&!v.yt);
const nid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,7);
let LOG=[];try{LOG=JSON.parse(localStorage.getItem('alagad-log'))||[]}catch{}
function log(k,t){LOG=[{k,t,at:Date.now()},...LOG].slice(0,60);try{localStorage.setItem('alagad-log',JSON.stringify(LOG))}catch{}drawLog()}
function drawLog(){$('loglist').innerHTML=LOG.filter(e=>BOTS[e.k]).map(e=>`<div class="ev"><img alt="" src="${FACE[e.k]}"><div><b>${BOTS[e.k][0]}</b> <small>${new Date(e.at).toLocaleString('en-PH',{month:'short',day:'numeric',hour:'numeric',minute:'2-digit'})}</small><br>${esc(e.t)}</div></div>`).join('')||'<p class="s">Nothing yet. The bots write here as they work.</p>'}
const slug=v=>((v.title||'video').normalize('NFD').replace(/[^\w ]+/g,'').trim().replace(/\s+/g,'-').toLowerCase().slice(0,50)||'video')+(v.ext||'.mp4');
/* every new set of hashtags carries #fyp, once, however Claude wrote it */
const fyp=t=>['#fyp',...String(t||'').split(/[\s,]+/).filter(x=>x&&!/^#?fyp$/i.test(x))].join(' ');
const full=v=>[v.caption,v.tags].filter(Boolean).join('\n\n');

/* ---------- times, in the viewer's own time zone ---------- */
const when=t=>new Date(t).toLocaleString('en-PH',{weekday:'short',month:'short',day:'numeric',hour:'numeric',minute:'2-digit'});
const clock=s=>new Date('2000-01-01T'+s).toLocaleTimeString('en-PH',{hour:'numeric',minute:'2-digit'});
const p2=n=>String(n).padStart(2,'0'),local=t=>{if(!t)return'';const d=new Date(t);return`${d.getFullYear()}-${p2(d.getMonth()+1)}-${p2(d.getDate())}T${p2(d.getHours())}:${p2(d.getMinutes())}`};
function slotsFrom(days){const o=[],n=new Date();for(let i=0;i<days;i++)for(const s of [...S.slots].sort()){const[h,m]=s.split(':').map(Number),t=new Date(n.getFullYear(),n.getMonth(),n.getDate()+i,h,m).getTime();if(S.days.includes(new Date(t).getDay())&&t>Date.now()+20*6e4)o.push(t)}return o}
function nextSlot(){const used=new Set(vids().map(v=>v.slot));return slotsFrom(120).find(t=>!used.has(t))||null}

/* ---------- the streak: days in a row with a finished video, by Manila time ---------- */
const DAY=864e5,dayOf=t=>new Date(t+8*36e5).toISOString().slice(0,10);
const madeDays=()=>new Set([...(S.made||[]),...vids().filter(v=>v.file||v.source=='upload').map(v=>dayOf(v.done||v.created))]);
function streak(now=Date.now()){const d=madeDays(),run=t=>{let n=0;while(d.has(dayOf(t-n*DAY)))n++;return n},today=d.has(dayOf(now)),n=run(today?now:now-DAY);
 return{n,today,best:Math.max(n,...[...d].map(x=>run(Date.parse(x)+4*36e5))),week:[6,5,4,3,2,1,0].map(i=>({on:d.has(dayOf(now-i*DAY)),l:'SMTWTFS'[new Date(now-i*DAY+8*36e5).getUTCDay()]}))}}
/* keep the days themselves too, so deleting an old video does not break the streak */
function bank(){const all=[...madeDays()].sort().slice(-400);if(all.join()!=(S.made||[]).join()){S={...S,made:all};saveS()}}
const flame=(()=>{const k=document.createElement('canvas');k.width=k.height=12;const g=k.getContext('2d');[['#f0563c',['00000100000','00001100000','00011101000','00111111000','01111111100','01111111110','11111111110','11111111110','01111111100','00111111000']],['#ffc46b',['','','','','00001000000','00011010000','00011110000','00111111000','00111111000','00011110000']]].forEach(([c,r])=>{g.fillStyle=c;r.forEach((l,y)=>[...l].forEach((b,x)=>b=='1'&&g.fillRect(x,y+1,1,1)))});return k.toDataURL()})();
function drawStreak(){const s=streak();put('streak',`<img alt="" src="${flame}" class="${s.today?'':'dim'}"><div><b>${s.n?`${s.n}-day streak`:'No streak yet'}</b><small>${s.today?'Today is done.':s.n?'Finish a video today to keep it.':'Finish a video today to start one.'}${s.best>s.n?` Best: ${s.best} days.`:''}</small></div><span class="week" role="img" aria-label="${s.week.filter(d=>d.on).length} of the last 7 days have a video">${s.week.map(d=>`<i class="${d.on?'on':''}">${d.l}</i>`).join('')}</span>`)}
let filmed=null;const THANKS=['Salamat, boss!','Kaya natin ito!','Isa pa!','Galing natin!','Next video na!','Yehey!'];
const cheer=words=>{if(view!='office')return false;const r=$('office').getBoundingClientRect();const inView=id=>{const t=TAG[id].getBoundingClientRect();return t.left>0&&t.right<innerWidth&&t.top>30&&t.bottom<innerHeight};return off.party(words,inView)&&!$('dlg').open&&!$('wd').open&&r.bottom>120&&r.top<innerHeight-120};
$('praise').onclick=()=>{const w=[...THANKS].sort(()=>Math.random()-.5);if(!cheer(w.slice(0,3)))toast(`The bots say: ${w[0]}`)};

/* ---------- drawing a story ---------- */
const XS=new XMLSerializer(),DP=new DOMParser();
/* The 3D look is switched off: the bots make 2D cartoons only. Set WITH3D to true to bring the choice back */
const WITH3D=false,styleOf=v=>WITH3D&&v?.style||'2d';
/* the 3D look: stage3d.js is about 900 KB, so it loads only when a video uses it */
let D3=null;const NO3D='This phone or browser cannot draw 3D. Choose 2D, then film the video again.';
const load3D=()=>D3??=new Promise((ok,no)=>{const s=document.createElement('script');s.src='stage3d.js';s.onload=()=>ok(window.Stage3D);s.onerror=()=>{D3=null;s.remove();no({say:'The 3D part did not load. Check your connection, then try again.'})};document.head.append(s)});
async function start3D(eng){const m=await load3D();if(!eng.s3)try{eng.s3=m.stage3d(eng)}catch(e){console.error(e);throw{say:NO3D}}return eng.s3}
const end3D=e=>{e?.s3?.dispose();if(e)e.s3=null};
async function picture(eng,t){if(eng.is3D)return(await start3D(eng)).draw(t); // markup goes through an inert parser, then into an image, so nothing in a story can run
 const doc=DP.parseFromString(`<svg xmlns="http://www.w3.org/2000/svg" width="720" height="1280" viewBox="0 0 720 1280">${eng.frame(t)}</svg>`,'text/html');
 const im=new Image();im.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(XS.serializeToString(doc.querySelector('svg')));await im.decode();return im}
const cx=$('cv').getContext('2d');let eng=null,pos=0,playing=false,drawing=false,want=false;
async function draw(){if(!eng)return;if(drawing){want=true;return}drawing=true;try{const im=await picture(eng,pos);cx.drawImage(im,0,0,720,1280)}catch(e){if(eng.is3D&&!job){eng.is3D=false;want=true;toast(e?.say||NO3D)}}drawing=false;$('seek').value=pos/eng.duration*1000;if(want){want=false;draw()}}
function loop(l){if(!playing)return;const n=performance.now();if(!drawing){pos=src?src.from+(ac.currentTime-src.at):pos+Math.min(.25,(n-l)/1000);l=n;if(pos>=eng.duration){pos=0;setPlay(false)}draw()}requestAnimationFrame(()=>loop(l))}
let ac=null,src=null;
function hush(){if(src){try{src.stop()}catch{}src=null}}
function setPlay(p,buf){hush();playing=p&&!!eng;if(playing&&buf){ac??=new AudioContext();ac.resume();src=ac.createBufferSource();src.buffer=buf;src.connect(ac.destination);src.from=pos;src.at=ac.currentTime;src.start(0,Math.min(pos,buf.duration))}$('play').textContent=playing?'Pause':'Play';if(playing)loop(performance.now())}
function show(story,style){const e=storyEngine(story);if(e.errors.length)return e.errors;end3D(eng);eng=e;e.is3D=WITH3D&&style=='3d';pos=Math.min(1,e.duration/2);setPlay(false);draw();return null}
function openVideo(id){cur=id;const v=V.get(id);if(v?.story&&!show(JSON.parse(v.story),v.style))$('pinfo').textContent=`${v.title}, ${Math.round(eng.duration)} seconds, ${v.sound?'with voice':'no voice yet'}`;else{cur=null;show(EXAMPLE_STORY);$('pinfo').textContent=`Example: ${EXAMPLE_STORY.title}, from your pinoy story skill`}drawLines();render()}

/* ---------- filming to MP4 ---------- */
async function codec(bitrate){const base={width:720,height:1280,bitrate,framerate:24};
 if(!('VideoEncoder'in self))return null;
 for(const[c,m]of[['avc1.640028','avc'],['avc1.4d0028','avc'],['avc1.42e028','avc'],['vp09.00.31.08','vp9']]){const conf={...base,codec:c,...(m=='avc'?{avc:{format:'avc'}}:{})};try{if((await VideoEncoder.isConfigSupported(conf)).supported)return{conf,m}}catch{}}return null}
const RATE=48000,decode=async blob=>new OfflineAudioContext(1,1,RATE).decodeAudioData(await blob.arrayBuffer());
async function audioCodec(){if(!('AudioEncoder'in self))return null;for(const[codec,m]of[['mp4a.40.2','aac'],['opus','opus']]){const conf={codec,sampleRate:RATE,numberOfChannels:1,bitrate:128000};try{if((await AudioEncoder.isConfigSupported(conf)).supported)return{conf,m}}catch{}}return null}
/* iPhone hands over the AAC setup wrapped in a whole MPEG-4 descriptor. Players need only the setup inside it (tag 5). */
function aacSetup(d){let b=ArrayBuffer.isView(d)?new Uint8Array(d.buffer,d.byteOffset,d.byteLength):new Uint8Array(d),p=0,end=b.length;
 while(p<end&&(b[p]==3||b[p]==4)){const t=b[p++];while(b[p++]&128);if(t==4)p+=13;else{const f=b[p+2];p+=3;if(f&128)p+=2;if(f&64)p+=1+b[p];if(f&32)p+=2}}
 if(!p)return b.slice();if(b[p]!=5)return null;let n=0,c;p++;do{c=b[p++];n=n<<7|c&127}while(c&128);return n&&p+n<=end?b.slice(p,p+n):null}
/* videos filmed on an iPhone before that was handled: take the wrapping out of the finished file, without filming again */
function mendSound(u){const v=new DataView(u.buffer,u.byteOffset,u.byteLength),name=p=>String.fromCharCode(...u.subarray(p+4,p+8)),kids=(a,z,want)=>{for(let p=a;p+8<=z;){const n=v.getUint32(p);if(n<8||p+n>z)return -1;if(name(p)==want)return p;p+=n}return -1};
 const moov=kids(0,u.length,'moov');if(moov<0)return null;const mz=moov+v.getUint32(moov);
 for(let t=moov+8;t<mz;t+=v.getUint32(t)){if(v.getUint32(t)<8)return null;if(name(t)!='trak')continue;const path=[moov,t];let p=t,ok=true;
  for(const[w,skip]of[['mdia',8],['minf',8],['stbl',8],['stsd',8],['mp4a',16],['esds',36]]){p=kids(p+skip,p+v.getUint32(p),w);if(p<0){ok=false;break}path.push(p)}
  if(!ok)continue;const size=v.getUint32(p),five=p+12+5+3+5+13;if(u[p+12]!=3||u[five]!=5)return null;const at=five+5,n=u[five+4],old=u.subarray(at,at+n);if(old[0]!=3&&old[0]!=4)return null;const s=aacSetup(old);if(!s)return null;const cut=n-s.length;if(cut<8)return null;
  const o=new Uint8Array(u.length),w=new DataView(o.buffer);o.set(u.subarray(0,at));o.set(s,at);o.set(u.subarray(at+n,mz),at+s.length);
  w.setUint32(mz-cut,cut);o.set([102,114,101,101],mz-cut+4);o.set(u.subarray(mz),mz);
  for(const b of path)w.setUint32(b,v.getUint32(b)-cut);o[p+12+4]-=cut;o[p+12+5+3+4]-=cut;o[five+4]=s.length;return o}
 return null}
async function addSound(mux,buf,pick,secs){let bad=null;const enc=new AudioEncoder({output:(c,m)=>{const g=m?.decoderConfig;if(g?.description&&pick.m=='aac'){const{description,...rest}=g,s=aacSetup(description);m={...m,decoderConfig:s?{...rest,description:s}:rest}}mux.addAudioChunk(c,m)},error:x=>bad=x});enc.configure(pick.conf);
 const n=Math.round(secs*RATE),mix=new Float32Array(n);for(let c=0;c<buf.numberOfChannels;c++){const d=buf.getChannelData(c);for(let i=0;i<Math.min(n,d.length);i++)mix[i]+=d[i]/buf.numberOfChannels}
 for(let i=0;i<n;i+=RATE/10){const d=mix.slice(i,i+RATE/10),a=new AudioData({format:'f32-planar',sampleRate:RATE,numberOfFrames:d.length,numberOfChannels:1,timestamp:Math.round(i*1e6/RATE),data:d});enc.encode(a);a.close()}
 await enc.flush();enc.close();if(bad)throw bad}
async function filmStory(e,signal,tick,voice,rate=3e6){
 const pick=await codec(Math.round(Math.min(rate,27e6*8/e.duration)));if(!pick)throw{say:'This browser cannot make videos. Open the app in Chrome on a computer.'};
 const snd=voice&&await audioCodec();if(voice&&!snd)throw{say:'This browser cannot add sound to a video. Open the app in Chrome on a computer.'};
 const target=new Mp4Muxer.ArrayBufferTarget(),mux=new Mp4Muxer.Muxer({target,video:{codec:pick.m,width:720,height:1280,frameRate:24},...(voice?{audio:{codec:snd.m,numberOfChannels:1,sampleRate:RATE}}:{}),fastStart:'in-memory'});
 let bad=null;const enc=new VideoEncoder({output:(c,m)=>mux.addVideoChunk(c,m),error:x=>bad=x});enc.configure(pick.conf);
 const c=document.createElement('canvas');c.width=720;c.height=1280;const g=c.getContext('2d'),n=Math.ceil(e.duration*24);let thumb=null;const ti=Math.floor(Math.min(1.2,e.duration/2)*24);
 try{for(let i=0;i<n;i+=6){ // decode a few frames side by side
   if(signal.aborted)throw{code:'cancelled'};if(bad)throw bad;
   const ims=e.is3D?Array(Math.min(6,n-i)).fill(null):await Promise.all(Array.from({length:Math.min(6,n-i)},(_,k)=>picture(e,(i+k)/24)));
   for(let k=0;k<ims.length;k++){if(e.is3D&&signal.aborted)throw{code:'cancelled'};g.drawImage(ims[k]||await picture(e,(i+k)/24),0,0,720,1280);const f=new VideoFrame(c,{timestamp:Math.round((i+k)*1e6/24),duration:Math.round(1e6/24)});enc.encode(f,{keyFrame:(i+k)%48==0});f.close();if(i+k==ti)thumb=await small(c)}
   cx.drawImage(c,0,0);tick((i+ims.length)/n);while(enc.encodeQueueSize>12&&!bad)await wait(4)}
  await enc.flush();if(bad)throw bad;if(voice)await addSound(mux,voice,snd,e.duration);mux.finalize()}finally{if(enc.state!='closed')enc.close()}
 return{blob:new Blob([target.buffer],{type:'video/mp4'}),thumb,h264:pick.m=='avc'}}
function small(src,w=180,h=320){const c=document.createElement('canvas');c.width=w;c.height=h;const sw=src.videoWidth||src.width,sh=src.videoHeight||src.height,k=Math.max(w/sw,h/sh);c.getContext('2d').drawImage(src,(w-sw*k)/2,(h-sh*k)/2,sw*k,sh*k);return new Promise(r=>c.toBlob(r,'image/jpeg',.8))}

/* ---------- asking Claude ---------- */
const COPY={not_granted:'You need to allow this app to use Claude first. Reload the page and press Allow.',sampling_disabled:'Claude is not available for this account.',rate_limited:'Claude is at its usage limit for now. Try again later.',session_expired:'Sign in to Claude again, then retry.',refused:'Claude would not write that one. Try a different topic.',upstream_error:'The connection to Claude dropped. Try again.'};
const why=e=>e?.say||COPY[e?.code]||'Something went wrong. Try again.';
const need=()=>{if(!sample)throw{say:'The bots can write only when the app is open inside Claude.'}};
const parse=t=>JSON.parse(t.slice(t.indexOf('{'),t.lastIndexOf('}')+1));
const POST=()=>`"post": {"caption": "one or two short Taglish sentences that hook the viewer and invite a comment, no hashtags in it", "tags": "5 to 8 hashtags separated by spaces"}${S.rules?'\nThe owner\'s caption rules: '+S.rules:''}`;
/* a recorded voice reads about 15 letters a second, faster than the engine's own guess, which is for videos with no voice */
const PACE=15,spoken=(st,e,voice)=>voice?st.scenes.flatMap(s=>s.lines).map(l=>l.say).join(' ').length/PACE:e.duration;
async function writeStory(ask,signal,secs=0,voice=true,fresh=true){need();const e0=storyEngine(EXAMPLE_STORY).list,names=Object.entries(e0).map(([k,v])=>k+': '+(Array.isArray(v)?v.join(', '):Object.entries(v).map(([n,d])=>`${n} (${d})`).join(', '))).join('\n');
 const turns=[{role:'user',content:`You write short 2D story cartoons for TikTok, Reels and Shorts. Follow these rules.\n\n${SKILL_RULES}\n\nEvery name the engine knows. Use no others:\n${names}\n\nThe page can only read plain data, so reply with only the story.json object, on as few lines as you can, and nothing else. Plan every scene before you write it. Leave out fields that keep their default.${voice&&$('castvoices').checked?' Every character has a voice of their own, so let the main characters say several of their lines aloud, each such line with "who" and only the words they say, while the narrator tells the rest.':''} Add two more top-level fields:\n"teller": the cast id of whoever tells the story as "ako", or "" when nobody in it does. Whenever the narration says ako, ko, kami or namin, this must be filled in, because the narrator then speaks with a girl's or a boy's voice to match that person\n${POST()}${fresh?LOOKRULE():''}\n\nIf the topic is factual, use only facts you are sure of. You cannot look anything up.\nHere is a short example of the shape, much shorter than what you should write:\n${JSON.stringify(EXAMPLE_STORY)}\n\n${ask}`}];
 let good=null,grew=false,looked=false;const last=secs>90?3:2;for(let go=0;;go++){
  const r=await sample(turns,{signal,cache:false,onText:({text})=>{const n=(text.match(/"say"/g)||[]).length;stage('write',looked?'Matching the pictures to the words':grew?'Making the story longer':go?'Fixing the scenes':n?`Writing the story, line ${n}`:'Thinking of a story',Math.min(.95,n/(secs?secs/2.4:28)))}});
  let story,errs,look=[],took=0;try{story=parse(r.text);if(!story.cast||!story.scenes?.length)throw 0;const e=storyEngine(story);errs=e.errors;if(!errs.length){took=spoken(story,e,voice);look=[...e.look,...e.dress.filter(x=>fresh||!/one outfit for the whole story|at school with no age/.test(x)),...e.hidden()].sort((a,b)=>/WRONG PLACE/.test(b)-/WRONG PLACE/.test(a))}}catch{errs=['The reply was not one complete JSON object. Send the whole story again'+(secs?', with the same number of lines but only the fields it needs.':', shorter if needed.')]}
  const done=s=>{const post=s.post||{};delete s.post;return{story:s,post}};
  if(!errs.length&&secs&&!grew&&took<secs*.9){grew=true;good=story;turns.push({role:'assistant',content:r.text},{role:'user',content:`Every scene works, but this story lasts only about ${Math.round(took)} seconds and it must last ${secs}. Add about ${Math.ceil((secs-took)/(voice?2.4:2.8))} more lines, in new scenes where something new happens before the ending. Do not pad or repeat. Send the whole longer story as JSON only.`});continue}
  if(!errs.length&&(looked&&!/WRONG PLACE/.test(look[0])||go>=last||!look.length))return done(story);
  if(go>=last&&good)return done(good);
  if(!errs.length){good=story;looked=true;turns.push({role:'assistant',content:r.text},{role:'user',content:'Every scene works, but a second look found the points below. Fix each one: show what the line names (unless the line only mentions it), always move a scene marked WRONG PLACE, dress people for the place and occasion, keep faces in view, and give still scenes an action. Change nothing else, keep every line, and send the whole JSON only:\n- '+look.slice(0,30).join('\n- ')});continue}
  if(go>=last)throw{say:'The story came back with scenes that do not work. Press Generate to try again.'};
  turns.push({role:'assistant',content:r.text},{role:'user',content:'The checker found these mistakes. Fix them and send the whole corrected JSON only:\n- '+errs.slice(0,40).join('\n- ')})}}

/* ---------- looks: a new story gets new faces and clothes, the parts of one story keep theirs ---------- */
const LOOKS=['hair','hairColor','skin','top','bottom','shoes','build','jaw','eyes','nose','glasses','beard','blush','freckles','mole','outfit','outfits','print','capColor'];
// names that turn up in every story, so sharing one does not make two stories the same
const ROLE=/^(nanay|tatay|mama|papa|mommy|daddy|inay|itay|lolo|lola|ate|kuya|tito|tita|bunso|anak|ako|narrator|father|padre|pari|sister|madre|ma_?am|sir|boss|bida|lalaki|babae|bata|matanda|kapit_?bahay|kaibigan|pasahero|tindera|tindero|(the_)?(teacher|titser|guro|judge|producer|barista|waiter|waitress|doctor|doktor|nurse|guard|driver|vendor|police|pulis|cook|manager|classmate|friend|neighbor|customer|host|student|man|woman|boy|girl|crowd|fan|kid|child))[_\d]*$/i;
const named=c=>Object.keys(c||{}).filter(k=>!ROLE.test(k)).map(k=>k.toLowerCase());
const partNo=t=>+(/\b(?:part|parte|kabanata|episode|ep)\s*\.?\s*(\d+)/i.exec(t||'')||[])[1]||0;
function sameStory(cast,old,text){const a=named(cast),b=named(old),n=a.filter(x=>b.includes(x)).length;return n>1||n==1&&(partNo(text)>1||a.length==1&&b.length==1)}
const past=(not)=>vids().filter(v=>v.story&&v.id!=not).slice(0,12).flatMap(v=>{try{return[{title:v.title,cast:JSON.parse(v.story).cast||{}}]}catch{return[]}});
const LOOKRULE=()=>{const p=past();return`\n\nLooks: the looks in the short example are only a sample, never copy them. ${p.length?`These characters are in earlier videos:\n${p.map(v=>`- "${v.title}": ${Object.entries(v.cast).map(([k,c])=>`${k} = ${JSON.stringify(Object.fromEntries(['age','sex',...LOOKS].filter(f=>c[f]!=null).map(f=>[f,c[f]])))}`).join('; ')}`).join('\n')}\nIf the topic continues one of those stories with the same people, copy their looks exactly. Otherwise it is a different story, and nobody in it may look like anyone above: `:'Give everyone a look of their own: '}choose another hair, skin, face and build, other "top" and "bottom" colours, and set "outfit" to other everyday clothes (such as tee, polo, jacket, dress, skirt, blouse, longskirt). On \`stage\` people wear barong and Filipiniana by themselves, so for an audition, a concert or a contest give each their own with "outfits":{"stage":"jacket"}. Give a job only to someone who is at work in the story.`};
const hexes=h=>/^#[0-9a-f]{6}$/i.test(h||'')?[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)):null,apart=(a,b)=>{a=hexes(a);b=hexes(b);return a&&b?Math.hypot(...a.map((x,i)=>x-b[i])):999};
const HAIRS={m:['curly','spiky','side','curtain','flat','buzz','short'],f:['bob','ponytail','wavy','bangs','bun','braids','long']},WORN={m:['jacket','tee','polo'],f:['dress','skirt','jacket','longskirt','blouse']};
const TOPS=['#2f9e62','#e0a526','#7a5fb0','#c0563b','#2a9d9a','#8b3a4e','#5b6b2f','#e58a3c','#37415c','#b35a9b','#3a7bbf','#d8607f'],LOWS=['#6b4a35','#2f3b4c','#7a7f86','#8a7a55','#4b3b5e','#33363f'],SKINS=['fair','brown','tan','light','dark'];
/* new faces and clothes for a cast. used: the people of earlier stories; all: everyone changes, not only those who look alike */
function restyle(st,used,all){const words=st.scenes.flatMap(s=>s.lines.map(l=>l.say)).join(' '),keepHair=/\b(buhok|hair|kalbo|kulot)/i.test(words),keepTop=/\b(kulay|pula|asul|berde|dilaw|itim|puti|rosas|lila)/i.test(words),e=storyEngine(st),of=(c,id)=>{const w=id&&e.who(id);return w?w.sex:c.sex||(HAIRS.f.includes(c.hair)?'f':'m')};
 const people=used.map(c=>({c,sex:of(c)})),done=[],changed=[],kid=c=>/child|toddler/.test(c.age),old=c=>c.age=='elder';
 const rare=(list,key,sex)=>{const n=x=>people.filter((p,i)=>p.sex==sex&&p.c[key]==x).length+9*done.filter(p=>p.sex==sex&&p.c[key]==x).length;return[...list].sort((a,b)=>n(a)-n(b))[0]};
 const far=(list,key)=>{const near=x=>Math.min(...done.map(p=>apart(x,p.c[key])),...people.slice(0,10).map(p=>1.6*apart(x,p.c[key])),400);return[...list].sort((a,b)=>near(b)-near(a))[0]};
 const main=Object.keys(st.cast).sort((a,b)=>ROLE.test(a)-ROLE.test(b));
 for(const id of main){const c=st.cast[id],sex=of(c,id),alike=people.some(p=>p.sex==sex&&kid(p.c)==kid(c)&&old(p.c)==old(c)&&(p.c.hair==c.hair)+(apart(p.c.top,c.top)<95)+.5*(p.c.skin==c.skin)>=1.5);
  if(all||alike){changed.push(id);if(!keepHair){if(!/bald/.test(c.hair)){c.hair=rare(HAIRS[sex],'hair',sex);delete c.capColor}if(!old(c))c.hairColor=rare(['#241813','#4a2f1f','#6b4226'],'hairColor',sex)}
   if(!/child|toddler/.test(c.age)||all)c.skin=rare(SKINS.slice(0,old(c)?3:4),'skin',sex);
   if(!keepTop){c.top=far(TOPS,'top');c.bottom=far(LOWS,'bottom')}
   if(!kid(c)&&!old(c)&&c.outfit!='uniform'){c.outfit=rare(WORN[sex],'outfit',sex);delete c.print;if(st.scenes.some(s=>s.place=='stage'&&!s.event)&&!c.job)c.outfits={...c.outfits,stage:sex=='f'?'dress':'jacket'}}
   c.eyes=rare(sex=='f'?['dot','round','narrow']:['round','narrow','dot'],'eyes',sex);c.jaw=rare(sex=='f'?['long','round']:['round','long','square'],'jaw',sex);if(sex=='f')c.blush?delete c.blush:c.blush=true}
  done.push({c,sex})}
 return changed}
/* after a new story is written: the same story keeps the looks it had, a different one gets its own */
function dressStory(st,text){const p=past(),same=p.find(v=>sameStory(st.cast,v.cast,text)),was=JSON.stringify(st.cast);
 if(same)for(const k in st.cast){const from=Object.keys(same.cast).find(x=>x.toLowerCase()==k.toLowerCase()&&!ROLE.test(x));if(from)for(const f of LOOKS){if(same.cast[from][f]!=null)st.cast[k][f]=same.cast[from][f];else delete st.cast[k][f]}}
 else restyle(st,p.flatMap(v=>Object.values(v.cast)));
 if(storyEngine(st).errors.length)st.cast=JSON.parse(was);return st}

/* ---------- the run: write, film, keep, caption, schedule ---------- */
const NAMES={write:'generate',voice:'film',film:'film',keep:'load',caption:'caption',join:'album'};
let partTag='';
function stage(s,text,k){text=partTag+text;for(const b in talk)delete talk[b];talk[NAMES[s]]=text;$('ptext').textContent=text+(s=='film'||s=='join'?'. Keep this page open.':'');$('pbar').style.width=(k*100).toFixed(1)+'%';bubbles()}
async function run(fn){if(job)return;const ctl=job=new AbortController();$('gerr').hidden=true;$('prog').hidden=false;setPlay(false);$('stop').disabled=false;render();
 try{await fn(ctl.signal)}catch(e){if(e?.code!='cancelled'){$('gerr').textContent=why(e);log('check',why(e));$('gerr').hidden=false;if(!e?.say&&!e?.code)console.error(e)}}
 job=null;for(const b in talk)delete talk[b];$('prog').hidden=true;render();draw();const f=filmed;filmed=null;if(f&&$('gerr').hidden&&!ctl.signal.aborted)return cheer(['Good job, bots!','Yehey!','Tapos na!'])}
async function keep(blob,name){if(!assets)return null;try{return(await assets.upload(blob)).id}catch(e){if(e?.code=='store_unavailable'){await wait(1500);return(await assets.upload(blob)).id}throw{say:e?.code=='quota_or_state'?'The app is out of storage. Delete old videos, then press Film again.':e?.code=='too_large'?'That video is over 32 MB, so the app cannot keep it.':'The video could not be saved. Press Film again.'}}}
const local_files=new Map();
async function filmInto(id,signal){let v=V.get(id);if(v.vnew&&!voices.has(id)&&recorded(v)&&mcp){await pullVoice(id,signal);v=V.get(id)}stage('film','Filming',0);
 const voice=v.sound?await getVoice(v).catch(()=>null):null;if(v.sound&&!voice)throw{say:'The voice file is missing. Add it again in the Film Bot panel.'};
 const st=JSON.parse(v.story);if(voice&&!heard(st)){stage('film','Matching the subtitles to the voice',0);await wait(30);if(sync(st,voice)){v={...V.get(id),story:JSON.stringify(st),timed:voice.duration};await save(v)}else log('check',`The app could not hear the pauses in the voice of "${v.title}", so its subtitles may be a little off.`)}
 const e=storyEngine(st),from=v.story,style=styleOf(v);e.is3D=WITH3D&&style=='3d';if(e.is3D){stage('film','Building the 3D places',0);end3D(eng)}let f;
 try{f=await filmStory(e,signal,k=>stage('film',`Filming${e.is3D?' in 3D':''}${voice?' with voice':''}, ${Math.round(k*100)}%`,k),voice,v.yt?15e5:3e6)}finally{end3D(e)}
 local_files.set(id,f.blob);
 stage('keep','Putting the video away',1);const old=[v.file,v.thumb],file=await keep(f.blob),thumb=await keep(f.thumb);const n=V.get(id);if(!n)return;
 const was=streak().today;await save({...n,done:n.done||(n.file?n.created:Date.now()),file,thumb,ext:'.mp4',secs:Math.round(e.duration),stale:n.story!=from||styleOf(n)!=style,vp9:!f.h264,sndok:true,vnew:false,slot:n.slot||(n.yt?null:nextSlot())});
 bank();const day=streak();filmed={id,note:!was&&day.today&&day.n>1?` That is ${day.n} days in a row.`:''};log('film',`Filmed "${n.title}", ${Math.round(e.duration)} seconds.`);if(!was&&day.today)log('check',day.n>1?`Good job, bots! ${day.n} days in a row.`:'Good job, bots! A new streak starts today.');if(!n.slot&&V.get(id).slot)log('schedule',`"${n.title}" goes out ${when(V.get(id).slot)}.`);
 if(assets)old.filter(Boolean).forEach(o=>assets.delete(o).catch(()=>{}));if(!f.h264)toast('Made with VP9. TikTok may refuse it, so use Chrome on a computer.')}
$('gen').onclick=()=>{const topic=$('topic').value.trim();if(!topic){toast('Type a story topic first.');$('topic').focus();return}
 if(forYT)return startWhole(topic);
 $('dlg').close();
 const style=look;let made=false;run(async sig=>{stage('write','Thinking of a story',0);const secs=+$('secs').value;
  const voice=$('withvoice').checked&&!!mcp,own=topic.length>250,n=secs/(voice?2.4:2.8);
  const{story,post}=await writeStory(`Write a new story that lasts ${secs} seconds: ${Math.round(n)} to ${Math.round(n*1.12)} lines of about 36 letters each, in ${Math.max(3,Math.round(secs/8))} or more scenes. This length wins over any other length in the rules. ${secs>90?'Fill it with more events and turns, not with slower telling. ':''}If the person gives their own script, its length wins.${$('mood').value?' Mood: '+$('mood').value.toLowerCase()+'.':''}\nTopic, or the person's own script (then keep their words):\n${topic}`,sig,own?0:secs,voice);dressStory(story,`${story.title||''} ${topic.slice(0,300)}`);
  const id=nid();await save({id,created:Date.now(),source:'story',topic,title:String(story.title||topic).slice(0,90),story:JSON.stringify(story),style,caption:String(post.caption||''),tags:fyp(post.tags),slot:null,posted:false,file:null,thumb:null,stale:true});if($('inalbum').value)putIn(id,$('inalbum').value);
  log('generate',`Finished the story "${V.get(id).title}", ${story.scenes.length} scenes.`);const took=Math.round(spoken(story,storyEngine(story),voice));if(!own&&took<secs*.9)log('check',`"${V.get(id).title}" came out about ${took} seconds, shorter than the ${secs} you chose.`);log('caption',`Caption ready for "${V.get(id).title}".`);openVideo(id);$('topic').value='';keepDraft();let vbad=null;if($('withvoice').checked&&mcp)try{await makeVoice(id,sig);vbad=await addVoice(id,sig)}catch(e){if(e?.code=='cancelled')throw e;vbad=why(e);log('film',vbad)}await filmInto(id,sig);openVideo(id);made=true;if(vbad)filmed=null;toast(vbad||`Good job, bots! Your video is filmed, captioned and scheduled.${filmed?.note||''}`)}).then(async seen=>{if(!made)return;if(seen)await wait(3200);if(!job&&!$('dlg').open&&!$('wd').open)go('film')})};
/* 2D or 3D: one choice for new videos, one for the video that is open */
let look='2d';$('newlook').parentNode.hidden=$('look').parentNode.hidden=$('lookhelp').hidden=!WITH3D;try{if(WITH3D&&localStorage.getItem('alagad-look')=='3d')look='3d'}catch{}
const press=(id,s)=>$(id).querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.look==s));press('newlook',look);
$('newlook').onclick=e=>{const s=e.target.closest('button')?.dataset.look;if(!s)return;look=s;press('newlook',s);try{localStorage.setItem('alagad-look',s)}catch{}if(s=='3d')load3D().catch(e=>toast(e.say))};
$('look').onclick=async e=>{const s=e.target.closest('button')?.dataset.look,v=V.get(cur);if(!s||job||!v?.story||s==styleOf(v))return;await save({...v,style:s,stale:true});if(s=='3d')toast('Building the 3D preview');openVideo(v.id)};
$('stop').onclick=()=>{job?.abort();$('stop').disabled=true};
$('film').onclick=()=>run(async sig=>{const id=cur;await filmInto(id,sig);openVideo(id);toast(`Good job, bots! "${cut(V.get(id).title,40)}" is filmed.${filmed?.note||''}`)});
/* voice: ElevenLabs reads the story and returns word times. The page cannot fetch the MP3, so ElevenLabs' own sandbox makes a small copy and prints it
   as text, 14 bits a letter, which the page turns back into sound. One call returns at most 8,000 letters on each of stdout and stderr. */
const EL='Elevenlabs MCP',voices=new Map(),say=st=>st.scenes.flatMap(s=>s.lines),words=t=>t.trim().split(/\s+/).length;
async function getVoice(v){if(!voices.has(v.id))voices.set(v.id,await decode(await getFile(v)));return voices.get(v.id)}
const noVoice=st=>{say(st).forEach(l=>{delete l.d;delete l.spoken});return{story:JSON.stringify(st),sound:false,timed:0,vlink:null,verr:null,parts:null,partsok:false,vnew:false}};
function fit(st,secs){say(st).forEach(l=>{delete l.d;delete l.spoken});const e=storyEngine(st),k=secs/(e.duration-.6);say(st).forEach((l,i)=>l.d=+((e.lines[i][1]-e.lines[i][0])*k).toFixed(3));return st}
/* ElevenLabs gives no word times for this voice, so find each line in the recording itself: the narrator pauses after every
   sentence. Pauses and quiet dips are the possible line ends; the best path through them keeps every line near its natural length
   and prefers real pauses. near: ElevenLabs' own times where it sends them; they can be more than half a second off, so they only
   lean the choice. Returns [start of speech, end of speech] for each line, or null. */
function hearLines(x,rate,says,near){const F=Math.round(rate/100),n=Math.floor(x.length/F),db=new Float32Array(n);for(let i=0;i<n;i++){let s=0;for(let j=i*F;j<(i+1)*F;j++)s+=x[j]*x[j];db[i]=10*Math.log10(s/F+1e-9)}
 const sorted=[...db].sort((a,b)=>a-b),loud=sorted[Math.floor(n*.9)],quiet=sorted[Math.floor(n*.03)],cut=Math.max(loud-30,Math.min(quiet+8,loud-18)),on=i=>db[i]>cut;
 let a=0,z=n-1;while(a<n&&!(on(a)&&on(a+2)))a++;while(z>a&&!on(z))z--;if(z-a<50||says.length<1)return null;
 const P=[{s:a,e:a,g:0}];for(let i=a;i<z;){if(on(i)){i++;continue}let j=i;while(j<z&&!on(j))j++;if(j-i>=6)P.push({s:i,e:j,g:(j-i)/100});i=j}
 /* a pause with a breath or room noise in it is not silent, only much quieter for a while */
 for(let i=a;i<z;){if(db[i]>loud-17){i++;continue}let j=i;while(j<z&&db[j]<=loud-17)j++;if(j-i>=18&&!P.some(p=>i<=p.e&&j>=p.s))P.push({s:i,e:j,g:(j-i)/200});i=j}
 const sm=i=>(db[i-2]+db[i-1]+db[i]+db[i+1]+db[i+2])/5;for(let i=a+12;i<z-12;i++){let low=sm(i)<loud-9;for(let k=1;low&&k<=10;k++)if(sm(i-k)<sm(i)||sm(i+k)<=sm(i))low=false;if(low&&!P.some(p=>i>=p.s-8&&i<=p.e+8))P.push({s:i,e:i,g:0})}
 P.sort((p,q)=>p.s-q.s);P.push({s:z+1,e:z+1,g:0});const N=says.length,M=P.length;if(M<N+1)return null;
 const w=says.map(t=>(t.toLowerCase().normalize('NFD').match(/[aeiou]/g)||[]).length*2+t.replace(/[^a-z0-9]/gi,'').length+(t.match(/\d/g)||[]).length*5+1),com=says.map(t=>(t.slice(0,-1).match(/[,;:.!?…—]/g)||[]).length*.22),sum=v=>v.reduce((p,c)=>p+c,0);
 let k=(z-a)/100/sum(w)*.85,cutAt=null;
 for(let go=0;go<3;go++){const C=[],B=[];let prev=new Float64Array(M).fill(Infinity);prev[0]=0;
  for(let i=0;i<N;i++){const cur=new Float64Array(M).fill(Infinity),from=new Int32Array(M).fill(-1),ex=w[i]*k+com[i],sd=.13*ex+.12,last=i==N-1;
   for(let q=i+1;q<(last?M:M-1);q++){if(last&&q<M-1)continue;const off=last||!near?0:((P[q].s+P[q].e)/200-(near[i][1]+near[i+1][0])/2)/.35,reward=last?0:(P[q].g?-7*Math.min(P[q].g,.4)/.4:5)+Math.min(off*off,9);for(let p=q-1;p>=i;p--){const d=(P[q].s-P[p].e)/100;if(d>ex*2.2+1)break;if(prev[p]==Infinity||d<.15)continue;const r=(d-ex)/sd,c=prev[p]+r*r+reward;if(c<cur[q]){cur[q]=c;from[q]=p}}}
   B.push(from);prev=cur}
  if(prev[M-1]==Infinity)return cutAt;let q=M-1;const at=[];for(let i=N-1;i>=0;i--){const p=B[i][q];at.unshift([P[p].e/100,P[q].s/100,P[q].g]);q=p}
  cutAt=at;k=(sum(at.map(v=>v[1]-v[0]))-sum(com))/sum(w)}
 return cutAt}
const heard=st=>say(st).every(l=>l.spoken);
/* set every line from the recording: it starts just before its first word. Left as it was if the pauses do not fit the script. */
function sync(st,buf){const L=say(st),x=buf.getChannelData(0),at=hearLines(x,buf.sampleRate,L.map(l=>l.say)),n=L.length;if(!at||at.slice(0,-1).filter(v=>v[2]).length<(n-1)*.8)return false;
 const t=at.map((v,i)=>i?Math.max(0,v[0]-.06):0);L.forEach((l,i)=>{l.d=+((t[i+1]??buf.duration)-t[i]).toFixed(3);l.spoken=+(at[i][1]-t[i]).toFixed(3)});return true}
function align(st,ws,secs){const L=say(st);if(!ws?.length||L.reduce((n,l)=>n+words(l.say),0)!=ws.length)return fit(st,secs);let i=0;const at=L.map(l=>{delete l.spoken;const t=ws[i].start;i+=words(l.say);return t});at[0]=0;L.forEach((l,j)=>l.d=+Math.max(.3,(at[j+1]??secs)-at[j]).toFixed(3));return st}
/* ElevenLabs can refuse inside a normal answer, as {"error": "..."} or as plain words, so read the reason from there too */
const texts=r=>[r?.payload,...(r?.content||[]).filter(c=>c.type=='text').map(c=>c.text)].map(x=>{if(typeof x=='string')try{return JSON.parse(x)}catch{return x}return x});
const refusal=r=>{for(const j of texts(r)){const e=typeof j=='string'?j:j?.error?.message||j?.error;if(typeof e=='string'&&e.trim())return e}return null};
const reply=(r,ok=j=>j.session_ids||j.media)=>{for(const j of texts(r))if(j&&typeof j=='object'&&ok(j))return j;const no=refusal(r);if(no)throw Object.assign(new Error(no),{code:'tool_error'});throw{say:'ElevenLabs sent an answer the app could not read. Check your ElevenLabs history before trying again.'}};
const PART=14000,genId=v=>v?.vlink?.match(/\/content_generation\/[^/]+\/([A-Za-z0-9]+)\//)?.[1];
function unpack(t,n){const o=new Uint8Array(n);let b=0,k=0,i=0;for(const c of t){const x=c.charCodeAt(0)-0x4e00;if(x<0||x>16383)throw 0;b=b<<14|x;k+=14;while(k>=8&&i<n){k-=8;o[i++]=b>>k&255}b&=(1<<k)-1}if(i<n)throw 0;return o}
async function box(args,signal){let p=await mcp.callTool(EL,'creative_execute_sandbox',{wait_seconds:50,...args},{signal});for(let i=0;i<4;i++){p=reply(p,j=>j.run_id||j.errors);if(/credits/i.test((p.errors||[]).join(' ')))throw{say:'ElevenLabs will not add the voice for you while your credits are this low.'};if(p.status!='running')break;p=await mcp.callTool(EL,'creative_get_sandbox_run',{flow_id:p.flow_id,run_id:p.run_id,wait_seconds:50},{signal,cache:false})}
 if(p.status!='done'||p.exit_code)throw{say:'ElevenLabs could not hand over the voice.'};return p}
async function fetchBox(inputs,make,signal){const a=await box({description:'Make a small copy of the voice for the video',inputs,command:`${make} && echo && python3 -c "import hashlib;d=open('v.ogg','rb').read();print(len(d),hashlib.sha256(d).hexdigest())"`},signal);
 const out=a.stdout.trim().split('\n'),[size,sum]=out.at(-1).split(' '),n=+size;if(!(n>0&&n<4e6))throw{say:'ElevenLabs could not hand over the voice.'};const all=new Uint8Array(n);
 for(let at=0;at<n;at+=2*PART){const len=Math.min(2*PART,n-at),one=Math.min(PART,len),args={description:'Send part of the voice to the video app',flow_id:a.flow_id,session_id:a.session_id,command:`PYTHONIOENCODING=utf-8 python3 -c "
import sys
d=open('v.ogg','rb').read()[${at}:${at+len}]
for o,p in((sys.stdout,d[:${PART}]),(sys.stderr,d[${PART}:])):
  n=(len(p)*8+13)//14;x=int.from_bytes(p,'big')<<(n*14-len(p)*8)
  o.write(''.join(chr(0x4e00+(x>>14*(n-1-i)&16383))for i in range(n)))"`};
  for(let t=0;;t++)try{if(signal.aborted)throw{code:'cancelled'};const p=await box(args,signal);all.set(unpack(p.stdout,one),at);if(len>one)all.set(unpack(p.stderr,len-one),at+one);break}catch(e){if(signal.aborted||e?.code=='cancelled')throw{code:'cancelled'};if(t)throw e}
  stage('voice','Adding the voice',.1+.9*(at+len)/n)}
 const got=[...new Uint8Array(await crypto.subtle.digest('SHA-256',all))].map(b=>b.toString(16).padStart(2,'0')).join('');if(got!=sum)throw{say:'The voice arrived damaged.'};
 return{buf:await decode(new Blob([all],{type:'audio/ogg'})),extra:out[0].trim().split(' ')}}
async function pullVoice(id,signal){const v=V.get(id),gen=genId(v);if(v?.partsok)return pullCast(id,signal);if(!mcp||!gen)throw{say:'The app cannot find this voice.'};stage('voice','Adding the voice',.1);
 const{buf}=await fetchBox([{generation_id:gen,filename:'v.mp3'}],'ffmpeg -v error -y -i in/v.mp3 -ac 1 -c:a libopus -b:a 32k v.ogg',signal);voices.set(id,buf);await save({...V.get(id),timed:buf.duration,sound:true,stale:true,vnew:true,verr:null});log('film',`Added the voice to "${v.title}".`)}
async function addVoice(id,signal){try{await pullVoice(id,signal);return null}catch(e){if(signal.aborted||e?.code=='cancelled')throw{code:'cancelled'};const say=(e?.say||elWhy(e).say)+(V.get(id)?.partsok?' The voices are recorded, so press Add the voice to try again. It does not record them again.':' Press Download voice MP3, then Add a voice file. That uses no credits.');if(V.get(id))await save({...V.get(id),verr:say});return say}}
const elWhy=(e,n)=>e?.say||e?.code=='cancelled'?e:/out of credits|quota/i.test(e?.message||'')?{say:'You do not have enough ElevenLabs credits left for this voice, and nothing was charged.'+(n?` It needs about ${n.toLocaleString('en')} credits.`:'')+' Use another ElevenLabs account or make the story shorter, then press Make voice. Or press Add a voice file to use your own recording, free.'}:{say:{server_not_connected:'ElevenLabs is not connected to this page. Connect it in Claude under Settings, Connectors.',needs_reauth:'Sign in to ElevenLabs again in Claude under Settings, Connectors.',approval_required:'ElevenLabs was not allowed, so there is no voice.',not_granted:'ElevenLabs was not allowed, so there is no voice.',not_in_manifest:'ElevenLabs was not allowed, so there is no voice.'}[e?.code]||'ElevenLabs could not make the voice'+(e?.code=='tool_error'&&e.message?': '+cut(String(e.message),160):'. Check your credits, then try again.')};
/* a free ElevenLabs account is sometimes told to wait: that take never started and cost nothing, so asking again is safe */
const BUSY=[15,30,45,60,60],isBusy=e=>/did not start/i.test(e?.message||'')&&/nothing was charged/i.test(e?.message||'');
async function askVoice(args,signal,label='Recording the voice'){for(let t=0;;t++)try{const r=await mcp.callTool(EL,'creative_generate_speech',args,{signal});reply(r);return r}catch(e){if(signal.aborted)throw{code:'cancelled'};if(!isBusy(e))throw e;
 if(t>=BUSY.length)throw{say:'ElevenLabs is too busy for free voices right now, so this video has no sound yet. Nothing was charged. Open the video in a few minutes and press Make voice.'};
 for(let s=BUSY[t];s>0;s--){stage('voice',`ElevenLabs is busy. Trying again in ${s} seconds`,.2);await wait(1000);if(signal.aborted)throw{code:'cancelled'}}stage('voice',label,.2)}}
/* one take: ask, wait, return its link, length and word times */
async function take(args,signal,label,k0,k1){stage('voice',label,k0);const r=reply(await askVoice({model_id:$('model').value,generations_count:1,...args},signal,label));let got=null;
 for(let i=0;i<60&&!got;i++){await wait(Math.max(3,r.poll_after_seconds||3)*1000);if(signal.aborted)throw{code:'cancelled'};stage('voice',label,Math.min(k1,k0+(k1-k0)*(i+1)*.12));const s=reply(await mcp.callTool(EL,'creative_get_flow_run_status',{flow_id:r.flow_id,session_ids:r.session_ids},{signal,cache:false}));if(s.has_failures)throw{say:'ElevenLabs could not record this story. Try another voice.'};if(s.all_completed)got=s.media?.find(m=>m.kind=='audio')||{}}
 const link=got?.master_url||got?.url;if(!/^https:\/\//.test(link||''))throw{say:'The voice is taking long. Look for it in your ElevenLabs history, then add the MP3 here.'};
 return{link,secs:got.duration_secs,words:got.words,flow:r.flow_id}}
async function makeVoice(id,signal){if(!mcp)throw{say:'ElevenLabs works only when the app is open inside Claude.'};
 const v=V.get(id),st=JSON.parse(v.story),plan=casting(st);
 try{if(plan.length>1)return await makeCast(id,signal,plan);
  const got=await take({prompt:say(st).map(l=>l.say).join(' '),voice_id:plan[0].voice},signal,'Recording the voice',.2,.9);
  voices.delete(id);const now=V.get(id);await save({...now,story:JSON.stringify(align(JSON.parse(now.story),got.words,got.secs)),timed:got.secs,vlink:got.link,parts:null,partsok:false,sound:false,stale:true,verr:null});log('film',`Voice recorded for "${v.title}", ${Math.round(got.secs)} seconds.`)}catch(e){const n=V.get(id),kept=plan.length>1&&!n?.partsok?plan.filter(p=>(n?.parts||[]).some(o=>o.voice==p.voice)):[],w=elWhy(e,plan.filter(p=>!kept.includes(p)).flatMap(p=>p.lines).reduce((s,i)=>s+say(st)[i].say.length+1,0));if(w?.say){if(kept.length)w.say+=` Already recorded and kept: ${kept.map(p=>VNAME[p.voice]).join(', ')}.`;if(n)await save({...n,verr:w.say})}throw w}}

/* ---------- girl and boy voices ---------- every character who speaks aloud (a line with "who") has a voice of their own and the
   narrator reads the rest. One recording for each voice, then the page puts the lines back in story order. */
const POOL={f:[['WWjStfhmh4HIKlVxkeVK','Bea'],['BtcCEANLn920ZIoN9grW','Camille'],['N7i46dewZVCb3btZskAp','Liza']],m:[['XfrpynvzEP8gcG1UgOVl','Luigi'],['4RDo9HA0CfaEBwutX76M','Papacoy'],['PU0XItgzyyu0BQV8GHRX','Rey Mark']],
 fe:[['YO4FCJWLoJBiKbw204V3','Aila']],me:[['amWkAwuLby5AbYoVjuYw','Ramon']],n:[['nGQEJmfdSCp6IdIOsyhO','Paolo'],['dnAENevCsYcH48CLVbqv','Trisha']]};
const VNAME=Object.fromEntries(Object.values(POOL).flat()),CASTMAX=5;
/* who tells the story as "ako". A story can forget to say so, and then a man would read a girl's thoughts: when the telling says
   ako, ko or namin, the teller is the person it never calls by name, whoever is seen and heard most. */
function tellerOf(st){const C=st.cast||{};if(C[st.teller])return st.teller;const L=say(st).filter(l=>!C[l.who]).map(l=>l.say.replace(/["“][^"”]*["”]/g,' ')),mine=L.filter(s=>/(^|[^\p{L}])(ako(ng|'y)?|ko(ng)?|akin(g)?|kami(ng)?|namin(g)?|amin(g)?|I|my|me)(?![\p{L}'’-]*\p{L})/u.test(s)||/(^|\s)(Ako|Kami|Akin|My|I'm)\b/.test(s)).length;
 if(mine<2&&mine<L.length*.3)return'';const told=L.join(' ').toLowerCase(),n={};for(const s of st.scenes)for(const l of s.lines){for(const q of s.people||[])if(!C[l.who])n[q.id]=(n[q.id]||0)+1;if(C[l.who])n[l.who]=(n[l.who]||0)+1}
 return Object.keys(C).filter(id=>!told.match(new RegExp(`(^|[^\\p{L}])${id.replace(/[^\p{L}\d]+/gu,'.?')}(?!\\p{L})`,'u'))&&n[id]).sort((a,b)=>n[b]-n[a])[0]||''}
function casting(st){st={...st,teller:tellerOf(st)};const L=say(st),all=L.map((_,i)=>i);let narr=$('voice').value;if(!$('castvoices').checked)return[{voice:narr,lines:all,who:[]}];
 const e=storyEngine(st),me=st.cast?.[st.teller]&&e.who(st.teller),size={};if(me)narr=me.sex!='f'?POOL.n[0][0]:me.age=='elder'?POOL.fe[0][0]:$('girl').value;if(VNAME[st.narr])narr=st.narr;
 for(const l of L)if(st.cast?.[l.who]&&l.who!=st.teller)size[l.who]=(size[l.who]||0)+l.say.length;
 const mine={},used=new Set([narr]);for(const[id,x]of Object.entries(st.vmap||{}))if(size[id]&&VNAME[x]){mine[id]=x;used.add(x)}for(const id of Object.keys(size).filter(id=>!mine[id]).sort((a,b)=>size[b]-size[a])){const c=e.who(id),s=c.sex=='f'?'f':'m',first=$(s=='f'?'girl':'boy').value,list=[...(c.age=='elder'?POOL[s+'e']:[]),...POOL[s].filter(p=>p[0]==first),...POOL[s].filter(p=>p[0]!=first)].map(p=>p[0]);
  const free=list.find(x=>!used.has(x));mine[id]=free&&used.size<CASTMAX?free:list.find(x=>used.has(x))||list[0];used.add(mine[id])}
 const by=new Map();L.forEach((l,i)=>{const x=mine[l.who]||narr;if(!by.has(x))by.set(x,{voice:x,lines:[],who:[]});const p=by.get(x);p.lines.push(i);if(mine[l.who]&&!p.who.includes(l.who))p.who.push(l.who)});
 return[...by.values()].sort((a,b)=>(b.voice==narr)-(a.voice==narr))}
const recorded=v=>!!(genId(v)||v?.partsok);
/* where each line starts and ends in its own recording, from ElevenLabs' word times when it sends them */
function wordEnds(ws,says){if(!ws?.length||ws.some(w=>!(w.start>=0))||says.reduce((n,s)=>n+words(s),0)!=ws.length)return null;let i=0;return says.map(s=>{const a=ws[i];i+=words(s);const z=ws[i-1],nx=ws[i];return[a.start,z.end??Math.min(z.start+.6,(nx?.start??1e9)-.1)]})}
async function makeCast(id,signal,plan){const v=V.get(id),L=say(JSON.parse(v.story)),model=$('model').value,old=v.partsok&&v.sound?[]:v.parts||[],parts=[];let flow;
 for(const[i,p]of plan.entries()){const says=p.lines.map(n=>L[n].say),text=says.join('\n\n'),name=VNAME[p.voice]||'the voice';let one=old.find(o=>o.voice==p.voice&&o.text==text&&o.model==model);
  if(!one){const got=await take({prompt:text,voice_id:p.voice,...(flow?{flow_id:flow}:{})},signal,`Recording ${name}, voice ${i+1} of ${plan.length}`,i/plan.length,(i+.9)/plan.length);flow=got.flow;one={voice:p.voice,text,model,link:got.link,secs:got.secs,at:(wordEnds(got.words,says)||[]).flat()}}
  parts.push({...one,lines:p.lines});await save({...V.get(id),parts:[...parts,...old.filter(o=>!parts.some(x=>x.voice==o.voice))],partsok:false})}
 voices.delete(id);await save({...V.get(id),parts,partsok:true,vlink:null,sound:false,stale:true,verr:null});log('film',`Recorded ${parts.length} voices for "${v.title}".`)}
/* put the lines of all the takes back in story order, with a breath where the speaker changes; sets every line's length too.
   Lines that one voice says straight after each other stay as they were recorded, never cut apart. A shout and a murmur in one
   recording can be 13 dB apart, so every line is brought most of the way to the narrator's usual loudness. */
function weave(st,takes,rate){const L=say(st),N=L.length,seg=Array(N),scene=st.scenes.flatMap((s,i)=>s.lines.map(()=>i));
 const loud=(x,a,z)=>{const F=Math.round(rate/50),v=[];for(let i=Math.round(a*rate);i+F<=z*rate&&i+F<=x.length;i+=F){let s=0;for(let j=0;j<F;j++)s+=x[i+j]**2;v.push(s/F)}const top=Math.max(...v,1e-9),on=v.filter(e=>e>top*.01);return Math.sqrt(on.reduce((p,c)=>p+c,0)/(on.length||1))||.1};
 takes.forEach((k,n)=>k.lines.forEach((l,i)=>{const[a,z]=k.at[i],pz=i?k.at[i-1][1]:0,na=k.at[i+1]?.[0]??k.x.length/rate;seg[l]={n,i,a:Math.max(a-.06,(pz+a)/2),z:Math.min(z+.14,(z+na)/2),say:z,v:loud(k.x,a,z)}}));
 const on=i=>seg[i+1]?.n==seg[i].n&&seg[i+1].i==seg[i].i+1,mid=seg.filter(s=>!s.n).map(s=>s.v).sort((a,b)=>a-b),to=mid[mid.length>>1],at=[];let t=0;
 seg.forEach((s,i)=>{at.push(t);s.g=Math.max(.35,Math.min(2.5,(to/s.v)**.85));if(on(i))s.z=seg[i+1].a;t+=s.z-s.a+(i==N-1?.3:on(i)?0:scene[i+1]!=scene[i]?.42:.24)});
 const out=new Float32Array(Math.ceil(t*rate)),fade=Math.round(rate*.012),slide=Math.round(rate*.03),soft=v=>{const m=Math.abs(v);return m<.7?v:Math.sign(v)*(.7+.28*Math.tanh((m-.7)/.28))};
 seg.forEach((s,i)=>{const k=takes[s.n],a=Math.round(s.a*rate),n=Math.min(Math.round((s.z-s.a)*rate),k.x.length-a),o=Math.round(at[i]*rate),head=i&&on(i-1),tail=on(i),was=head?seg[i-1].g:s.g;for(let j=0;j<n;j++)out[o+j]=soft(k.x[a+j]*(j<slide?was+(s.g-was)*j/slide:s.g)*Math.min(1,head?1:j/fade,tail?1:(n-j)/fade));L[i].d=+((at[i+1]??t)-at[i]).toFixed(3);L[i].spoken=+(s.say-s.a).toFixed(3)});
 return out}
/* no pause found: share the recording out by the length of the lines */
function share(x,rate,says){const w=says.map(s=>s.length+6),all=w.reduce((a,b)=>a+b,0),T=x.length/rate;let t=0;return says.map((_,i)=>{const a=t;t+=T*w[i]/all;return[a+.03,t-.08]})}
async function pullCast(id,signal){const v=V.get(id),P=v.parts;if(!mcp||!P?.every(p=>genId({vlink:p.link})))throw{say:'The app cannot find these voices.'};stage('voice','Adding the voices',.1);
 const{buf,extra}=await fetchBox(P.map((p,i)=>({generation_id:genId({vlink:p.link}),filename:`v${i}.mp3`})),`for i in $(seq 0 ${P.length-1}); do ffmpeg -v error -y -i in/v$i.mp3 -ac 1 -ar ${RATE} -c:a pcm_s16le p$i.wav || exit 1; done; python3 -c "
import wave
o=wave.open('all.wav','wb');o.setparams((1,2,${RATE},0,'NONE',''));n=[]
for i in range(${P.length}):
  w=wave.open('p%d.wav'%i);k=w.getnframes();n.append(k);o.writeframes(w.readframes(k)+bytes(${RATE}))
o.close();open('n.txt','w').write(' '.join(map(str,n)))" && ffmpeg -v error -y -i all.wav -c:a libopus -b:a 40k v.ogg && cat n.txt`,signal);
 const x=buf.getChannelData(0),st=JSON.parse(V.get(id).story),L=say(st);let o=0;const takes=P.map((p,i)=>{const n=+extra[i],y=x.subarray(o,o+n);o+=n+RATE/2;const says=p.lines.map(l=>L[l].say),w=p.at||[],near=w.length==2*says.length?says.map((_,j)=>[w[2*j],w[2*j+1]]):null,at=hearLines(y,RATE,says,near)||near||share(y,RATE,says);return{x:y,lines:p.lines,at}});
 const y=weave(st,takes,RATE),b=new AudioBuffer({length:y.length,numberOfChannels:1,sampleRate:RATE});b.copyToChannel(y,0);voices.set(id,b);
 await save({...V.get(id),story:JSON.stringify(st),timed:b.duration,sound:true,stale:true,vnew:true,verr:null});log('film',`Added ${P.length} voices to "${v.title}".`)}
$('mkvoice').onclick=()=>{const id=cur;run(async sig=>{const v=V.get(id);if(v.sound||!recorded(v))await makeVoice(id,sig);const bad=await addVoice(id,sig);openVideo(id);if(bad)return toast(bad);await filmInto(id,sig);openVideo(id);toast('Done. Your video has sound.')}).then(()=>{if(!$('gerr').hidden)toast($('gerr').textContent)})};
/* who reads what, in one line */
function castLine(v){const st=JSON.parse(v.story),plan=casting(st),nice=id=>id[0].toUpperCase()+id.slice(1).replace(/_/g,' ');return plan.length<2?'':` ${v.sound?'If you make it again':'Voices'}: ${plan.map(p=>`${p.who.map(nice).join(' and ')||'story'} by ${VNAME[p.voice]}`).join(', ')}.`}
for(const[id,k]of[['voice','n'],['girl','f'],['boy','m']]){$(id).innerHTML=POOL[k].map(([i,n])=>`<option value="${i}">${n}</option>`).join('');try{const x=localStorage.getItem('alagad-'+id);if(x&&VNAME[x])$(id).value=x}catch{}if(!$(id).value)$(id).selectedIndex=0;$(id).onchange=()=>{try{localStorage.setItem('alagad-'+id,$(id).value)}catch{}render()}}
const setCast=on=>{$('castvoices').checked=$('newcast').checked=on;$('castpick').hidden=!on};let castWas=true;try{castWas=localStorage.getItem('alagad-cast')!='no'}catch{}setCast(castWas);
$('castvoices').onchange=$('newcast').onchange=e=>{setCast(e.target.checked);try{localStorage.setItem('alagad-cast',e.target.checked?'yes':'no')}catch{}render()};
try{$('model').value=localStorage.getItem('alagad-model')||'eleven_v4'}catch{}if(!$('model').value)$('model').value='eleven_v4';
let forYT=false;const mins=()=>Math.max(1,Math.min(40,Math.round(+$('mins').value)||1)),partsOf=m=>Math.max(1,Math.round(m/2));
const genCost=()=>{$('gcost').textContent=(Math.round((forYT?mins()*60:+$('secs').value)*PACE/50)*50).toLocaleString('en');const n=partsOf(mins());$('ytnote').textContent=`One whole story, ${pl(mins(),'minute')} long${n>1?`. The bots make it in ${n} parts with the same people and voices, then join them into one wide video`:', as one wide video'}. If credits run out or you close the page, the finished parts are kept and you can continue from the Album Bot.`};
function setFor(y){forYT=y;$('forwhat').querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',(b.dataset.for=='youtube')==y));$('minsl').hidden=$('ytnote').hidden=!y;$('secsl').hidden=$('inalbuml').hidden=y;genCost()}
$('forwhat').onclick=e=>{const f=e.target.closest('button')?.dataset.for;if(!f)return;setFor(f=='youtube');try{localStorage.setItem('alagad-for',f)}catch{}};
$('mins').oninput=genCost;$('mins').onchange=()=>{$('mins').value=mins();try{localStorage.setItem('alagad-mins',mins())}catch{}genCost()};
$('model').onchange=()=>{try{localStorage.setItem('alagad-model',$('model').value)}catch{}genCost();render()};
$('secs').onchange=()=>{try{localStorage.setItem('alagad-secs',$('secs').value)}catch{}genCost()};
try{const n=localStorage.getItem('alagad-secs');if([...$('secs').options].some(o=>o.value==n))$('secs').value=n;if(+localStorage.getItem('alagad-mins'))$('mins').value=localStorage.getItem('alagad-mins');setFor(localStorage.getItem('alagad-for')=='youtube')}catch{}genCost();
$('addvoice').onclick=()=>$('vfile').click();
$('vfile').onchange=async e=>{const f=e.target.files[0],id=cur;e.target.value='';if(!f||!V.get(id))return;let b;try{b=await decode(f)}catch{return toast('That file is not a sound file the app can read.')}
 run(async sig=>{const v=V.get(id);voices.set(id,b);let st=JSON.parse(v.story);if(!v.timed||Math.abs(v.timed-b.duration)>1)st=fit(st,b.duration);await save({...v,story:JSON.stringify(st),timed:b.duration,sound:true,stale:true,verr:null,parts:null,partsok:false,vlink:null,vnew:false});openVideo(id);await filmInto(id,sig);openVideo(id);log('film',`"${v.title}" now has a voice.`);toast('Done. Your video has sound.')}).then(()=>{if(!$('gerr').hidden)toast($('gerr').textContent)})};
let before=null;
$('rewrite').onclick=()=>{const c=$('change').value.trim(),v=V.get(cur);if(!c||!v)return;run(async sig=>{stage('write','Changing the story',0);
 const{story}=await writeStory(`Here is a story you wrote:\n${v.story}\n\nChange only what this asks, keep the rest and the same cast, and send the whole story again:\n${c}`,sig,0,true,false);
 before={id:v.id,story:v.story,title:v.title};voices.delete(v.id);await save({...V.get(v.id),...noVoice(story),title:String(story.title||v.title).slice(0,90),stale:true});$('change').value='';log('generate',`Changed "${V.get(v.id).title}". It needs filming again.`);openVideo(v.id);toast('Story changed. Watch it, then press Film again.')})};
$('relook').onclick=()=>{const v=V.get(cur);if(!v?.story||job)return;const st=JSON.parse(v.story),mine=st.cast,kin=past(v.id),used=kin.filter(p=>!sameStory(mine,p.cast,v.title)).flatMap(p=>Object.values(p.cast));used.unshift(...Object.values(JSON.parse(JSON.stringify(mine))));restyle(st,used,true);const bad=storyEngine(st).errors;if(bad.length)return toast('This story could not get a new look.');
 before={id:v.id,story:v.story,title:v.title,look:true,file:v.file,stale:!!v.stale};save({...v,story:JSON.stringify(st),stale:true});log('film',`New looks and clothes for "${v.title}". It needs filming again.`);openVideo(v.id);toast('New looks and clothes. Press Film again to put them in the video. The voice stays.')};
$('undo').onclick=()=>{const v=V.get(before?.id);if(v&&before.look){save({...v,story:before.story,stale:v.file==before.file?before.stale:true});before=null;openVideo(v.id)}else if(v){voices.delete(v.id);save({...v,...noVoice(JSON.parse(before.story)),title:before.title,stale:true});before=null;openVideo(v.id)}};
function drawLines(){const v=V.get(cur);$('lines').innerHTML=v?.story?JSON.parse(v.story).scenes.map((s,i)=>s.lines.map((l,j)=>`<input data-l="${i}.${j}" aria-label="Scene ${i+1}, line ${j+1}" value="${esc(l.say)}">`).join('')).join(''):''}
$('lines').onchange=e=>{const[i,j]=e.target.dataset.l.split('.'),v=V.get(cur),s=JSON.parse(v.story),t=e.target.value.trim();if(!t){e.target.value=s.scenes[i].lines[j].say;return}s.scenes[i].lines[j].say=t;if(v.sound||recorded(v))toast('The words changed, so make the voice again.');voices.delete(v.id);save({...v,...noVoice(s),stale:true});show(s)};
$('play').onclick=async()=>{if(job)return;if(playing)return setPlay(false);const v=V.get(cur);let b=null;if(v?.sound)try{b=await getVoice(v)}catch{}setPlay(true,b)};$('seek').oninput=()=>{if(job||!eng)return;setPlay(false);pos=$('seek').value/1000*eng.duration;draw()};
const copy=async(t,m)=>{try{await navigator.clipboard.writeText(t);toast(m)}catch{toast('Copying was blocked. Select the text and copy it.')}};
$('copyskill').onclick=()=>copy(`Use my pinoy-story-animation skill to make a ${forYT?`${mins()} minute whole story for YouTube, in parts of about 2 minutes joined into one 16:9 video`:`${$('secs').value} second story video`}${$('mood').value?', '+$('mood').value.toLowerCase():''}.\nTopic: ${$('topic').value.trim()||V.get(cur)?.topic||'[your topic]'}\nAdd a Tagalog voice from my ElevenLabs connector and match the lines to it.\nThen write a Taglish caption and hashtags for it, with #fyp first.${S.rules?'\nCaption rules: '+S.rules:''}`,'Copied. Paste it into a Claude chat.');
/* a video filmed on an iPhone before the sound setup was handled is mended once, the first time it is opened */
const silent=v=>!!(v.sound&&v.story&&v.file&&!v.sndok&&!local_files.has(v.id)),mending=new Map();
function mended(v){if(!mending.has(v.id))mending.set(v.id,(async()=>{const old=v.file,r=await fetch(fileURL(old));if(!r.ok)throw 0;const b=mendSound(new Uint8Array(await r.arrayBuffer()));let file=old;
 if(b){const blob=new Blob([b],{type:'video/mp4'});local_files.set(v.id,blob);file=await keep(blob);if(!file)return v}
 const n=V.get(v.id);if(n?.file!=old){if(b)assets.delete(file).catch(()=>{});return n||v}
 await save({...n,file,sndok:true});if(b){/* the old file stays, because a failed save is not reported here */log('film',`Repaired the sound of "${n.title}".`)}return V.get(v.id)})().finally(()=>mending.delete(v.id)));return mending.get(v.id)}
async function getFile(v){if(silent(v))try{v=await mended(v)}catch(e){if(!local_files.has(v.id))throw e}if(local_files.has(v.id))return local_files.get(v.id);const r=await fetch(fileURL(v.file));if(!r.ok)throw 0;return r.blob()}
const NOSAVE={declined:'',host_unavailable:'This app cannot save files. Open claude.ai in Safari or Chrome, open the bots app there, and save it again.',rate_limited:'A save is already waiting for your answer. Finish that one, then try again.',too_large:'This video is too big to save from here. Open the app on a computer.'};
async function download(v){if(!downloads)return toast('This view cannot save files. Open claude.ai in Safari or Chrome, open the bots app there, and save it again.');
 let data=seen?.id==v.id?seen.blob:null;if(!data)try{if(!local_files.has(v.id))toast('Getting the video');data=await getFile(v)}catch{return toast('The video could not be loaded. Check your connection, then try again.')}
 try{await downloads.save({filename:slug(v),data})}catch(e){const m=NOSAVE[e?.code]??`The video was not saved (${e?.code||e?.name||'unknown'}). Try again.`;if(m)toast(m)}}
/* the player: the finished MP4, loaded ahead so that saving starts right at the tap */
let seen=null;
async function watch(v){const el=$('wv');closeSeen();$('wt').textContent=v.title;$('wd').dataset.id=v.id;$('wmsg').textContent=v.story&&!v.sound?'This video has no voice yet. '+(v.verr||'Press Edit to add one.'):v.stale?'The story changed after this was filmed. Press Edit to film it again.':'';$('wmsg').hidden=!$('wmsg').textContent;
 const me=seen={id:v.id,blob:null,url:null};el.poster=v.thumb?fileURL(v.thumb):'';let failed=false;const own=()=>{if(seen!=me||!failed||!me.blob||me.url)return;el.src=me.url=URL.createObjectURL(me.blob)};
 el.onerror=()=>{if(me.url){$('wmsg').textContent='This phone or browser cannot play the video here. You can still save it.';$('wmsg').hidden=false}else{failed=true;own()}};
 $('wd').showModal();if(silent(v)){const was=$('wmsg').textContent;$('wmsg').textContent='Getting the sound ready. The first time takes a moment.';$('wmsg').hidden=false;try{v=await mended(v)}catch{failed=local_files.has(v.id)}if(seen!=me)return;$('wmsg').textContent=was;$('wmsg').hidden=!was}
 if(!failed)el.src=fileURL(v.file);try{me.blob=await getFile(v);own()}catch{}}
function closeSeen(){const el=$('wv');el.onerror=null;el.pause();el.removeAttribute('src');el.load();if(seen?.url)URL.revokeObjectURL(seen.url);seen=null}
$('wd').addEventListener('close',()=>{closeSeen();if($('toast').parentNode==$('wd'))document.body.append($('toast'))});$('wx').onclick=()=>$('wd').close();$('wd').addEventListener('mousedown',e=>{if(e.target==$('wd'))$('wd').close()});
$('wsave').onclick=()=>{const v=V.get($('wd').dataset.id);if(v)download(v)};$('wedit').onclick=()=>{const v=V.get($('wd').dataset.id);$('wd').close();if(v)ACT.open(v)};
$('dl').onclick=()=>download(V.get(cur));

/* ---------- loading and captions ---------- */
async function stills(file){const el=document.createElement('video');el.muted=true;el.playsInline=true;el.preload='auto';const url=URL.createObjectURL(file);
 const ev=(n,ms=8000)=>new Promise((r,j)=>{const t=setTimeout(()=>j(0),ms);el.addEventListener(n,()=>{clearTimeout(t);r()},{once:true});el.addEventListener('error',()=>{clearTimeout(t);j(0)},{once:true})});
 try{const m=ev('loadeddata');el.src=url;await m;const out=[];let thumb;for(const k of[.08,.35,.62,.9]){const s=ev('seeked');el.currentTime=el.duration*k;await s;const w=Math.min(540,el.videoWidth);out.push(await small(el,w,Math.round(w*el.videoHeight/el.videoWidth)));thumb??=await small(el)}return{out,thumb,secs:Math.round(el.duration)}}catch{return{out:[]}}finally{URL.revokeObjectURL(url)}}
async function caption(v,ims,signal){need();const lim=await sample.limits().catch(()=>null),img=lim?.images&&ims?.length;
 const lines=v.story?JSON.parse(v.story).scenes.flatMap(s=>s.lines.map(l=>l.say)).join('\n'):'';
 const r=await sample.json(`Write a social media post for a short vertical video.${img?' The images are stills from it, in order.':''}\nTitle or file name: ${v.title}\n${v.topic?'About: '+v.topic+'\n':''}${lines?'Narration:\n'+lines+'\n':''}Describe only what is given or shown. ${!img&&!lines&&!v.topic?'You know only the file name, so keep the caption general. ':''}\nReply with only one JSON object: {"title": "a short title", ${POST()}}`,{signal,cache:false,...(img?{images:ims.slice(0,lim.images.maxCount)}:{})});
 const p=r.post||r;return{title:String(r.title||v.title).slice(0,90),caption:String(p.caption||''),tags:fyp(p.tags)}}
async function load(files){files=[...files].filter(f=>f.type.startsWith('video/')||/\.(mp4|mov|webm|m4v)$/i.test(f.name));if(!files.length)return;if(job)return toast('The bots are busy. Try again when they finish.');
 const about=$('about').value.trim();let kept=0,noCap=null;await run(async sig=>{for(const[i,f]of files.entries()){if(sig.aborted)return;const n=files.length>1?` ${i+1} of ${files.length}`:'';
  stage('keep','Loading video'+n,i/files.length);$('lmsg').textContent='Loading '+f.name;const st=await stills(f),id=nid(),ext=(f.name.match(/\.\w+$/)||['.mp4'])[0].toLowerCase();let file=null,thumb=null,note='';
  if(['video/mp4','video/webm'].includes(f.type)&&f.size<=32*1048576){try{file=await keep(f)}catch(e){note=why(e)}}else note=f.size>32*1048576?'Over 32 MB':'MOV or another format';
  if(st.thumb)try{thumb=await keep(st.thumb)}catch{}
  local_files.set(id,f);let v={id,created:Date.now(),source:'upload',title:f.name.replace(/\.\w+$/,''),name:f.name,topic:about,caption:'',tags:fyp(''),slot:nextSlot(),posted:false,file,thumb,ext,secs:st.secs||null,note};await save(v);if($('inalbum2').value)putIn(id,$('inalbum2').value);bank();kept++;log('load',`${f.name} added.`+(note?' '+note+', so keep the file yourself.':''));if(v.slot)log('schedule',`"${v.title}" goes out ${when(v.slot)}.`);
  stage('caption','Writing the caption'+n,(i+.6)/files.length);if(!noCap)try{const c=await caption(v,st.out,sig);await save({...V.get(id),...c});log('caption',`Caption ready for "${c.title}".`)}catch(e){if(e?.code=='cancelled')throw e;noCap=e}}});
 $('lmsg').textContent=`${kept} ${kept==1?'video':'videos'} loaded and scheduled.`+(noCap?' No caption: '+why(noCap):'')}
$('pick').onclick=()=>$('files').click();$('files').onchange=e=>{load(e.target.files);e.target.value=''};
for(const n of['dragover','dragleave','drop'])addEventListener(n,e=>{e.preventDefault();$('drop').classList.toggle('on',n=='dragover');if(n=='drop'&&e.dataTransfer?.files.length){go('load');load(e.dataTransfer.files)}});

/* ---------- panels ---------- */
function morph(a,b){ // patch in place, so a field being typed in is never rebuilt
 const A=[...a.childNodes],B=[...b.childNodes];B.forEach((n,i)=>{const o=A[i];if(!o)return a.append(n);
  if(o.nodeType!=n.nodeType||o.nodeName!=n.nodeName||o.dataset?.k!=n.dataset?.k){o.replaceWith(n);return}
  if(o.nodeType==3){if(o.data!=n.data)o.data=n.data;return}
  const was=o.getAttribute('data-v'),now=n.getAttribute('data-v');for(const t of[...o.attributes])if(!n.hasAttribute(t.name)&&!(o.nodeName=='DETAILS'&&t.name=='open'))o.removeAttribute(t.name);for(const t of n.attributes)if(o.getAttribute(t.name)!=t.value)o.setAttribute(t.name,t.value);
  if(now!=null){if(was!=now&&document.activeElement!=o)o.type=='checkbox'?o.checked=now=='1':o.value=now;return}morph(o,n)});A.slice(B.length).forEach(n=>n.remove())}
function put(id,html){const t=document.createElement('template');t.innerHTML=html;t.content.querySelectorAll('[data-v]').forEach(e=>e.type=='checkbox'?e.checked=e.dataset.v=='1':e.value=e.dataset.v);morph($(id),t.content)}
const thumb=v=>v.thumb?`<img class="th" alt="" src="${esc(fileURL(v.thumb))}">`:'<span class="th"></span>';
const hasFile=v=>!!v.file;
function issues(){const o=[],now=Date.now();for(const v of open()){if(v.source=='story'&&!v.file)o.push([v,'is not filmed yet','story','Open']);else if(v.stale)o.push([v,'was changed after filming','story','Open']);if(v.source=='story'&&v.file&&v.sound&&!v.stale&&!heard(JSON.parse(v.story)))o.push([v,'has subtitles that do not follow the voice. Film it again to fix that, free','story','Open']);if(v.source=='story'&&v.file&&!v.sound&&!recorded(v)&&v.verr)o.push([v,'has no sound. Its voice was not made','story','Open']);if((v.vlink||v.partsok)&&!v.sound)o.push([v,'has a voice waiting to be added','story','Add it']);if(!v.caption)o.push([v,'has no caption','caption','Write it']);if(!v.slot)o.push([v,'has no posting time','schedule','Set a time']);else if(v.slot<now)o.push([v,`was due ${when(v.slot)}`,'post','Hand off'])}
 const used=new Set(open().map(v=>v.slot)),gap=slotsFrom(3).filter(t=>!used.has(t));return{o,gap}}
function lines(){const a=open(),st=a.filter(v=>v.source=='story'),up=a.filter(v=>v.source=='upload'),q=issues(),cap=a.filter(v=>v.caption),rd=a.filter(v=>v.caption&&v.slot),n=a.filter(v=>v.slot>Date.now()).sort((x,y)=>x.slot-y.slot)[0];
 return{next:n,rd,q,st,up,cap,a,t:{generate:st[0]?`Last story: ${cut(st[0].title)}`:'Give me a topic.',film:st[0]?st[0].file&&!st[0].stale?`${cut(st[0].title)} is filmed.`:`${cut(st[0].title)} needs filming.`:'Waiting for a story.',load:up[0]?`${cut(up[0].name||up[0].title,34)} added`:'Drop your own videos here.',caption:cap[0]?`Caption ready for ${cut(cap[0].title,40)}: ${cut(cap[0].caption,70)}`:'Nothing to write yet.',schedule:n?`${pl(a.filter(v=>v.slot).length,'video')} scheduled. Next: ${when(n.slot)}`:'No videos to schedule yet.',check:q.o.length?`${pl(q.o.length,'thing')} to fix. ${cut(q.o[0][0].title,30)} ${q.o[0][1]}.`:a.length?'All in order.':'All quiet. Start with a new video.',post:rd.length?`${rd.length} ready to post. Open me.`:'Nothing to hand off yet.',album:joined?`${cut(joined.name,34)} is ready to save.`:albums().length?`${pl(albums().length,'album')}. I can join the parts for YouTube.`:'Create an album for each story.'}}}
function bubbles(){const L=lines(),chip=(x,c='')=>`<span class="${c}">${esc(x)}</span>`,busy=Object.keys(talk);
 const today=S.slots.map(s=>{const[h,m]=s.split(':').map(Number),v=L.a.filter(v=>{const d=new Date(v.slot||0);return v.slot>Date.now()&&d.getHours()==h&&d.getMinutes()==m}).sort((x,y)=>x.slot-y.slot)[0];return chip(clock(s)+(v?' '+cut(v.title,12):''),v?'full':'')}).join('');
 const body={generate:chip('Pinoy story skill'),film:chip(L.st.length?pl(L.st.filter(v=>v.file&&!v.stale).length,'video')+' filmed':'MP4, 9:16'),load:L.up.slice(0,2).map(v=>chip(v.name||v.title)).join('')||chip('No files yet'),caption:S.rules.split(/[,\n]+/).filter(x=>x.trim()).slice(0,4).map(x=>chip(x.trim())).join('')||chip('No custom rules'),schedule:today||chip('No daily times'),check:chip('Captions',L.a.length&&!L.a.some(v=>!v.caption)?'full':'')+chip('Times',L.a.length&&!L.a.some(v=>!v.slot||v.slot<Date.now())?'full':'')+chip('Files',L.a.length&&!L.q.o.some(o=>o[2]=='story')?'full':''),post:S.platforms.map(x=>chip(x)).join(''),album:albums().slice(0,3).map(a=>chip(`${cut(a.name,22)}, ${a.ids.length}`)).join('')||chip('No albums yet')};
 put('cards',IDS.map(k=>`<div class="node n-${k}${talk[k]?' busy':''}" data-n="${k}" data-k="${k}" style="${PLACE[k]}"><div class="bubble">${esc(talk[k]||L.t[k])}</div><button class="card" data-open="${k}"><span class="who"><span><b>${BOTS[k][0]}</b><small>${BOTS[k][1]}</small></span><img class="face" alt="" src="${FACE[k]}"></span><span class="chips">${body[k]}</span></button></div>`).join(''));
 for(const k of IDS)TAG[k].classList.toggle('busy',!!talk[k]);off.work(busy);$('mtext').textContent=L.t.check;drawStreak();$('next').textContent=L.next?`Next post: ${L.next.title}, ${when(L.next.slot)}`:'Tap a bot to open its panel';if(tab)$('dstat').textContent=talk[tab]||L.t[tab];wires()}
/* workflow cards and the lines between them */
const PLACE={generate:'--c:1;--r:1',film:'--c:2;--r:1',load:'--c:1;--r:2',caption:'--c:2;--r:2',schedule:'--c:3;--r:1',check:'--c:4;--r:1',post:'--c:3;--r:2',album:'--c:4;--r:2'};
const LINKS=[['generate','film'],['film','caption'],['load','caption'],['caption','schedule'],['schedule','check'],['check','post',1],['post','album',1]];
function wires(){if(view!='flow')return;const o=$('flow').getBoundingClientRect(),R=k=>{const n=$('cards').querySelector(`[data-n=${k}]`),a=n.getBoundingClientRect(),c=n.querySelector('.card').getBoundingClientRect();return{l:c.left-o.left,r:c.right-o.left,m:(c.top+c.bottom)/2-o.top,b:c.bottom-o.top,t:a.top-o.top,x:(c.left+c.right)/2-o.left}};
 const one=innerWidth<=1000;$('wires').innerHTML=LINKS.map(([a,b,soft])=>{const p=R(a),q=R(b);let d;
  if(one){const far=a=='generate'?0:Math.abs(IDS.indexOf(a)-IDS.indexOf(b))>1;d=far?`M${p.r} ${p.m}C${p.r+26} ${p.m} ${q.r+26} ${q.m} ${q.r+5} ${q.m}`:`M${p.x} ${p.b}L${q.x} ${q.t-5}`}
  else if(q.l>p.r)d=`M${p.r} ${p.m}C${p.r+30} ${p.m} ${q.l-32} ${q.m} ${q.l-6} ${q.m}`;
  else if(q.r<p.l+5)d=`M${p.x} ${p.b}C${p.x} ${p.b+80} ${q.r+60} ${q.m} ${q.r+6} ${q.m}`;
  else d=`M${p.x} ${p.b}L${q.x} ${q.t-6}`;
  return`<path class="${soft?'soft':''}${talk[a]||talk[b]?' on':''}" d="${d}"/>`}).join('')}
new ResizeObserver(wires).observe($('flow'));
/* office */
const off=Office({canvas:$('office'),colors:Object.fromEntries(IDS.map(k=>[k,BOTS[k][2]])),still:matchMedia('(prefers-reduced-motion:reduce)').matches,onmove:l=>{const w=$('world').clientWidth,h=w*OH/OW;for(const b of l){const e=TAG[b.id],s=e.firstChild,t=talk[b.id]||b.say||'';e.style.transform=`translate(${(b.x*w).toFixed(1)}px,${(b.y*h+14).toFixed(1)}px) translateY(-100%)`;e.querySelector('i').style.height=(30*w/OW+4).toFixed(0)+'px';if(s.textContent!=t)s.textContent=t;s.hidden=!t}}});
function setView(v){view=v;$('v-office').hidden=v!='office';$('flow').hidden=v!='flow';document.querySelectorAll('[data-view]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.view==v));v=='office'?off.start():off.stop();bubbles();try{localStorage.setItem('alagad-view',v)}catch{}}
document.querySelectorAll('[data-view]').forEach(b=>b.onclick=()=>setView(b.dataset.view));
let zoom=1;const setZoom=z=>{const s=$('scroll'),c=(s.scrollLeft+s.clientWidth/2)/s.scrollWidth;zoom=Math.max(1,Math.min(2.5,z));$('world').style.setProperty('--zoom',zoom);s.style.maxHeight=zoom>1?s.clientHeight+'px':'';s.scrollLeft=c*s.scrollWidth-s.clientWidth/2};$('zin').onclick=()=>setZoom(zoom+.5);$('zout').onclick=()=>setZoom(zoom-.5);
function handText(){const pick=open().filter(v=>v.caption&&v.slot&&!skip.has(v.id)).sort((a,b)=>a.slot-b.slot);if(!pick.length)return'';
 return`Help me schedule ${pick.length==1?'this video':'these '+pick.length+' videos'} on ${S.platforms.join(', ')||'my accounts'}. I am signed in to them in this Chrome.\n\nFor each video and each platform:\n1. Open that platform's upload page.\n2. Ask me to choose the file named below, and wait until I say it is uploaded.\n3. Fill in the caption exactly as written.\n4. Set the date and time with the platform's own scheduler. If it has none, tell me.\n5. Stop before the final Schedule or Post button, show me what you filled in, and wait for my yes.\nAt the end, list what was scheduled and what was not.\n\nTimes are in ${Intl.DateTimeFormat().resolvedOptions().timeZone}.\n\n`+pick.map((v,i)=>`Video ${i+1}\nFile: ${v.file?slug(v):v.name||slug(v)}\nTitle: ${v.title}\nTime: ${when(v.slot)}, ${new Date(v.slot).getFullYear()}\nCaption:\n${full(v)}`).join('\n\n')}
function render(){for(const k of IDS)$('p-'+k).hidden=k!=tab;bubbles();const all=vids(),a=open(),v=V.get(cur),busy=job?' disabled':'';
 $('gen').disabled=!!job||!ready;$('pick').disabled=!!job||!ready;$('edit').hidden=!v?.story;$('noedit').hidden=!!v?.story;$('film').disabled=$('rewrite').disabled=$('relook').disabled=!!job;$('film').textContent=v?.file?'Film again':'Film it';$('film').classList.toggle('go',!!v?.stale);$('dl').hidden=!v?.file;$('undo').hidden=!before||before.id!=cur;$('mkvoice').disabled=$('addvoice').disabled=!!job;if(v?.story){press('look',styleOf(v));$('look').querySelectorAll('button').forEach(b=>b.disabled=!!job);const n=say(JSON.parse(v.story)).map(l=>l.say).join(' ').length;$('mkvoice').textContent=v.sound?'Make the voice again':recorded(v)?'Add the voice':'Make voice';$('vcost').textContent=v.sound?`This video has a voice.${castLine(v)}`:recorded(v)?'The voice is recorded but not in the video yet. '+(v.verr||'Adding it does not record it again.'):(v.verr?`No sound yet. ${v.verr} `:'')+`This uses about ${n} ElevenLabs credits.${castLine(v)}`;$('vlink').hidden=!v.vlink||v.sound;if(v.vlink?.startsWith('https://'))$('vlink').href=v.vlink;$('mkvoice').classList.toggle('go',recorded(v)&&!v.sound&&!v.verr);$('vlink').classList.toggle('go',!!v.verr)}
 if(document.activeElement!=$('rules'))$('rules').value=S.rules;
 drawAlbums(busy);const shown=albums().find(a=>a.id==inView);put('list',(shown?films(shown):all).map(v=>`<div class="item" data-k="${v.id}"><div class="vid"><button class="pic" data-a="${v.file?'watch':'open'}" data-id="${v.id}" aria-label="${v.file?'Play':'Open'} ${esc(v.title)}">${thumb(v)}${v.file?'<i></i>':''}</button><div><button class="t" data-a="${v.file?'watch':'open'}" data-id="${v.id}">${esc(v.title)}</button><div class="steps"><span class="${v.source=='story'?v.file&&!v.stale?'y':'':'y'}">${v.source=='story'?v.file?v.stale?'Changed':'Filmed':'Not filmed':'Loaded'}</span><span class="${v.caption?'y':''}">${v.caption?'Captioned':'No caption'}</span><span class="${v.posted||v.slot?'y':''}">${v.posted?'Posted':v.slot?esc(when(v.slot)):v.yt?'For YouTube':'No time'}</span></div>${asking==v.id?`<div class="row"><span>Delete for good?</span><button class="b" data-a="del" data-id="${v.id}">Delete</button><button class="b" data-a="nodel">Keep</button></div>`:`<div class="row">${v.file?`<button class="b" data-a="dl" data-id="${v.id}">Save video</button>`:''}<button class="b" data-a="open" data-id="${v.id}">Edit</button>${albums().length?`<select class="alb" data-k="${esc(albums().map(a=>a.id+a.name).join())}" data-alb="${v.id}" data-v="${esc(albumOf(v.id)?.id||'')}" aria-label="Album of ${esc(v.title)}">${albOpts()}</select>`:''}<button class="lnk" data-a="ask" data-id="${v.id}"${busy}>Delete</button></div>`}${stats(v)}</div></div></div>`).join(''));
 const none='<p>No videos yet. Ask the Story Bot for one, or give yours to the Loader Bot.</p>';
 put('caps',a.map(v=>`<div class="item" data-k="${v.id}"><div class="vid">${thumb(v)}<div class="col"><h3>${esc(v.title)}</h3><label>Caption<textarea rows="3" data-f="caption" data-id="${v.id}" data-v="${esc(v.caption)}"></textarea></label><label>Hashtags<input data-f="tags" data-id="${v.id}" data-v="${esc(v.tags)}"></label><div class="row"><button class="b" data-a="recap" data-id="${v.id}"${busy}>${v.caption?'Write again':'Write caption'}</button><button class="b" data-a="copycap" data-id="${v.id}">Copy</button></div></div></div></div>`).join('')||none);
 put('slots',`<div class="col"><p class="s">New videos take the next free time. Times are in your own time zone.</p><div class="row">${S.slots.map((s,i)=>`<span class="row" style="gap:4px"><input type="time" aria-label="Daily time ${i+1}" data-slot="${i}" data-v="${esc(s)}"><button class="lnk" data-a="rmslot" data-i="${i}">Remove</button></span>`).join('')}<button class="b" data-a="addslot">Add a time</button></div><h3>Post on these days</h3><div class="row">${[1,2,3,4,5,6,0].map(d=>`<button class="b day" data-a="day" data-d="${d}" aria-pressed="${S.days.includes(d)}">${['Sun','Mon','Tue','Wed','Thu','Fri','Sat'][d]}</button>`).join('')}</div></div>`);
 put('sched',(a.length?`<div class="row" style="padding-bottom:14px"><button class="b" data-a="arrange">Rearrange all, oldest first</button></div>`:'')+([...a].sort((x,y)=>(x.slot||9e15)-(y.slot||9e15)).map(v=>`<div class="item" data-k="${v.id}"><div class="vid">${thumb(v)}<div class="col"><h3>${esc(v.title)}</h3><label>Post on<input type="datetime-local" data-f="slot" data-id="${v.id}" data-v="${local(v.slot)}"></label></div></div></div>`).join('')||none));
 const rd=a.filter(v=>v.caption&&v.slot).sort((x,y)=>x.slot-y.slot),txt=handText();
 put('post',`<div class="col"><div class="row">${['TikTok','Facebook','Instagram','YouTube'].map(p=>`<label class="tick"><input type="checkbox" data-p="${p}" data-v="${S.platforms.includes(p)?1:0}">${p}</label>`).join('')}</div>${rd.length?`<div>${rd.map(v=>`<div class="item" data-k="${v.id}"><label class="tick"><input type="checkbox" data-pick="${v.id}" data-v="${skip.has(v.id)?0:1}"><span>${esc(v.title)}, ${esc(when(v.slot))}</span></label><div class="row">${hasFile(v)?`<button class="b" data-a="dl" data-id="${v.id}">Save video</button>`:`<span class="s">${v.source=='story'?'Not filmed yet':'Use your own file: '+esc(v.name)}</span>`}<button class="b" data-a="posted" data-id="${v.id}">Mark as posted</button></div></div>`).join('')}</div>`:'<p>Videos appear here once they have a caption and a time.</p>'}${txt?`<div class="row"><button class="b go" data-a="hand">Copy instructions for Claude</button></div><pre>${esc(txt)}</pre>`:''}</div>`);
 const q=issues();put('check',(q.o.length?`<div class="row" style="padding-bottom:14px"><button class="b go" data-a="runall"${busy}>Run all (Manager takes over)</button></div>`:'')+(q.o.length?q.o.map(([v,m,t,b])=>`<div class="item"><p><b>${esc(v.title)}</b> ${esc(m)}.</p><div class="row"><button class="b" data-a="fix" data-t="${t}" data-id="${v.id}">${b}</button></div></div>`).join(''):`<p>${a.length?'Every video has a caption and a time.':'No videos yet, so nothing to check.'}</p>`)+(q.gap.length?`<div class="item"><p><b>${q.gap.length} open ${q.gap.length==1?'time':'times'}</b> in the next 3 days. The first is ${esc(when(q.gap[0]))}.</p><div class="row"><button class="b go" data-a="fix" data-t="generate">Generate a video</button></div></div>`:''))}
function go(t){tab=t;if(t=='film'&&!cur){const v=vids().find(v=>v.story);if(v)openVideo(v.id)}$('dface').src=FACE[t];$('dname').textContent=BOTS[t][0];$('djob').textContent=BOTS[t][1];render();if(!$('dlg').open)$('dlg').showModal();$('dlg').scrollTop=0}
$('dlg').addEventListener('close',()=>{tab=null;setPlay(false);document.body.append($('toast'));render()});$('dx').onclick=()=>$('dlg').close();$('dlg').addEventListener('mousedown',e=>{if(e.target==$('dlg'))$('dlg').close()});
/* the manager does everything that is still open */
function runAll(){$('dlg').close();run(async sig=>{log('check','I am taking over. Doing everything that is open.');let n=0;
 for(const{id}of open()){let v=V.get(id);if(v.source=='story'&&(!v.file||v.stale)){await filmInto(id,sig);n++}v=V.get(id);if(!v)continue;
  if(!v.caption){stage('caption','Writing a caption',.5);let ims=[];if(v.source=='upload')try{ims=(await stills(await getFile(v))).out}catch{}const c=await caption(v,ims,sig);await save({...V.get(id),caption:c.caption,tags:c.tags});log('caption',`Caption ready for "${v.title}".`);n++}
  if(!v.slot||v.slot<Date.now()){const t=nextSlot();if(t){await save({...V.get(id),slot:t});log('schedule',`"${v.title}" goes out ${when(t)}.`);n++}}}
 log('check',n?`Done. ${pl(n,'job')} finished.`:'Nothing was open.');toast(n?'Everything open is done.':'Nothing was open.')})}
document.addEventListener('click',e=>{const b=e.target.closest('[data-open]');if(b)go(b.dataset.open)});
const ACT={watch:v=>watch(v),open:v=>{if(v.story){openVideo(v.id);go('film')}else go('caption')},ask:v=>{asking=v.id;render()},nodel:()=>{asking=null;render()},
 del:v=>{bank();asking=null;V.delete(v.id);if(cur==v.id)openVideo(null);render();write('videos/'+v.id,null);if(assets)[v.file,v.thumb].filter(Boolean).forEach(i=>assets.delete(i).catch(()=>{}))},
 recap:v=>run(async sig=>{stage('caption','Writing the caption',.4);let ims=[];if(v.source=='upload')try{ims=(await stills(await getFile(v))).out}catch{}const c=await caption(v,ims,sig);await save({...V.get(v.id),caption:c.caption,tags:c.tags});log('caption',`New caption for "${v.title}".`)}).then(()=>{if(!$('gerr').hidden)toast($('gerr').textContent)}),
 copycap:v=>copy(full(v),'Caption copied.'),dl:v=>download(v),posted:v=>{save({...v,posted:true});log('post',`"${v.title}" is posted.`);toast('Marked as posted.')},hand:()=>{copy(handText(),'Copied. Paste it into Claude in Chrome.');log('post','Instructions copied for Claude.')},
 addslot:()=>{S={...S,slots:[...S.slots,'09:00']};saveS()},rmslot:(v,d)=>{S={...S,slots:S.slots.filter((_,i)=>i!=d.i)};saveS()},
 day:(v,d)=>{const n=+d.d;S={...S,days:S.days.includes(n)?S.days.filter(x=>x!=n):[...S.days,n]};saveS()},runall:()=>runAll(),
 arrange:()=>{log('schedule','Rearranged every posting time.');const l=open().sort((x,y)=>x.created-y.created),t=slotsFrom(120);l.forEach((v,i)=>save({...v,slot:t[i]||null}))},fix:(v,d)=>d.t=='story'?ACT.open(v):go(d.t),
 newalbum:()=>{go('album');$('alname').focus()},see:(v,d)=>{inView=d.al||null;render()},album:()=>go('album'),
 move:(v,d)=>setAlbums(albums().map(a=>{if(a.id!=d.al)return a;const l=films(a).map(x=>x.id),i=l.indexOf(d.id),j=i+ +d.by;if(j<0||j>=l.length)return a;[l[i],l[j]]=[l[j],l[i]];return{...a,ids:l}})),
 out:v=>putIn(v.id,''),askal:(v,d)=>{asking=d.al;render()},delal:(v,d)=>{asking=null;if(inView==d.al)inView=null;setAlbums(albums().filter(a=>a.id!=d.al));toast('Album deleted. Its videos are still here.')},
 whole:(v,d)=>tellWhole(()=>d.al),choose:v=>{choosing=v.id;$('partfile').click()},join:(v,d)=>joinAlbum(d.al),savefull:()=>saveFull(),copyfull:()=>copy(joined.text,'Title, chapters and hashtags copied.')};
document.addEventListener('click',e=>{const b=e.target.closest('[data-a]');if(b&&!b.disabled)ACT[b.dataset.a](V.get(b.dataset.id),b.dataset)});
document.addEventListener('change',e=>{const d=e.target.dataset,v=V.get(d.id);
 if(d.f&&v)save({...v,[d.f]:d.f=='slot'?(e.target.value?new Date(e.target.value).getTime():null):e.target.value});
 else if(d.slot!=null&&e.target.value){S={...S,slots:S.slots.map((s,i)=>i==d.slot?e.target.value:s)};saveS()}
 else if(d.p){S={...S,platforms:['TikTok','Facebook','Instagram','YouTube'].filter(p=>p==d.p?e.target.checked:S.platforms.includes(p))};saveS()}
 else if(d.story!=null){const n=e.target.value.trim(),m={...S.stories};if(n)m[d.story]=n;else delete m[d.story];S={...S,stories:m};saveS();drawPosts()}
 else if(d.alb){putIn(d.alb,e.target.value)}
 else if(d.inalbum!=null){document.querySelectorAll('[data-inalbum]').forEach(s=>s.value=e.target.value)}
 else if(d.rename!=null){const n=e.target.value.trim();if(n)setAlbums(albums().map(a=>a.id==d.rename?{...a,name:n.slice(0,80)}:a));else render()}
 else if(d.addto){putIn(e.target.value,d.addto)}
 else if(d.shape!=null){wideShape=e.target.value!='tall';try{localStorage.setItem('alagad-shape',wideShape?'wide':'tall')}catch{}}
 else if(d.pick){e.target.checked?skip.delete(d.pick):skip.add(d.pick);render()}
 else if(e.target.id=='rules'){S={...S,rules:e.target.value.trim()};saveS()}});
const F=['topic','mood','secs','mins','change','about'];function keepDraft(){try{localStorage.setItem('alagad-topic',$('topic').value)}catch{}}$('topic').oninput=keepDraft;

/* ---------- albums: kept in the settings as names and lists of video ids, so making one never touches a video ---------- */
let inView=null,choosing=null,joined=null,wideShape=true;try{wideShape=localStorage.getItem('alagad-shape')!='tall'}catch{}
const albums=()=>Array.isArray(S.albums)?S.albums:[],albumOf=id=>albums().find(a=>a.ids.includes(id)),films=a=>a.ids.map(id=>V.get(id)).filter(Boolean),setAlbums=l=>{S={...S,albums:l};saveS()};
const canJoin=v=>!!v.file||local_files.has(v.id);
const albOpts=()=>`<option value="">No album</option>${albums().map(a=>`<option value="${esc(a.id)}">${esc(a.name)}</option>`).join('')}`;
function makeAlbum(name){name=String(name||'').trim().slice(0,80);if(!name)return null;const old=albums().find(a=>a.name.toLowerCase()==name.toLowerCase());if(old)return toast('You already have an album with that name.'),null;const a={id:nid(),name,ids:[]};setAlbums([a,...albums()]);log('album',`Created the album "${name}".`);return a}
/* a video is in one album at most; a part goes in front of the first part with a higher number */
function putIn(id,al){const v=V.get(id);if(!v)return;const was=albumOf(id);if(was&&was.id==al)return;setAlbums(albums().map(a=>{let ids=a.ids.filter(x=>x!=id);if(a.id==al){const n=partNo(v.title),i=n?ids.findIndex(x=>partNo(V.get(x)?.title)>n):-1;ids=i<0?[...ids,id]:[...ids.slice(0,i),id,...ids.slice(i)]}return ids.length==a.ids.length&&a.id!=al?a:{...a,ids}}));const a=albums().find(a=>a.id==al);if(a)log('album',`Put "${v.title}" in "${a.name}".`)}
const len=s=>{s=Math.round(s);const h=Math.floor(s/3600),m=Math.floor(s/60)%60;return`${h?h+':'+String(m).padStart(2,'0'):m}:${String(s%60).padStart(2,'0')}`};
function drawAlbums(busy){const L=albums();
 put('albs',L.length?`<button class="b" data-a="see" aria-pressed="${!L.some(a=>a.id==inView)}">All videos</button>${L.map(a=>`<button class="b" data-a="see" data-al="${esc(a.id)}" data-k="${esc(a.id)}" aria-pressed="${inView==a.id}">${esc(a.name)} (${films(a).length})</button>`).join('')}${L.some(a=>a.id==inView)?'<button class="b go" data-a="album">Make full video</button>':''}`:'');$('albs').hidden=!L.length;
 const opt=L.map(a=>a.id+a.name).join();document.querySelectorAll('[data-inalbum]').forEach(s=>{if(s.dataset.was===opt)return;const x=s.value;s.innerHTML=albOpts();s.value=L.some(a=>a.id==x)?x:'';s.dataset.was=opt});
 put('alblist',L.map(a=>{const F=films(a),no=F.filter(v=>!canJoin(v)),rest=vids().filter(v=>!a.ids.includes(v.id)),secs=F.reduce((s,v)=>s+(v.secs||0),0),mine=joined?.al==a.id&&joined,left=partsLeft(a);
  return`<div class="alb1" data-k="${esc(a.id)}"><label>Album name<input data-rename="${esc(a.id)}" data-v="${esc(a.name)}" maxlength="80"></label>
  <div>${F.map((v,i)=>`<div class="part" data-k="${v.id}">${thumb(v)}<div><b>${i+1}. ${esc(v.title)}</b>${canJoin(v)?'':`<br><small class="s">${v.source=='story'?'Not filmed yet':'The app does not have this file'}</small>`}</div><div class="acts">${canJoin(v)?'':v.source=='story'?`<button class="b" data-a="open" data-id="${v.id}">Open</button>`:`<button class="b" data-a="choose" data-id="${v.id}">Choose file</button>`}<button class="b" data-a="move" data-al="${esc(a.id)}" data-id="${v.id}" data-by="-1" aria-label="Move ${esc(v.title)} up"${i?'':' disabled'}>&uarr;</button><button class="b" data-a="move" data-al="${esc(a.id)}" data-id="${v.id}" data-by="1" aria-label="Move ${esc(v.title)} down"${i<F.length-1?'':' disabled'}>&darr;</button><button class="lnk" data-a="out" data-id="${v.id}">Take out</button></div></div>`).join('')||'<p class="s">Empty. Add a video below.</p>'}</div>
  ${rest.length?`<label>Add a video<select data-addto="${esc(a.id)}" data-v="" data-k="${rest.length+rest[0].id+a.ids.join()}"><option value="">Choose a video</option>${rest.map(v=>`<option value="${v.id}">${esc(cut(v.title))}</option>`).join('')}</select></label>`:''}
  ${left?`<p><b>Whole story:</b> ${a.plan.parts.length-left} of ${a.plan.parts.length} parts are done.</p><div class="row"><button class="b go" data-a="whole" data-al="${esc(a.id)}"${busy}>Continue the story</button></div>`:''}${F.length?`<h3>Full video for YouTube</h3><p class="s">${no.length?`${pl(no.length,'video')} above ${no.length==1?'has':'have'} no film to join yet.`:`Joins ${F.length==1?'this video':`all ${F.length} videos`} in this order into one, about ${len(secs)} long. ${secs<50&&!a.plan?'For YouTube, make the whole story 1 to 40 minutes long by adding more parts. ':secs<2370&&!a.plan?`A whole story can be 1 to 40 minutes, so you can still add about ${pl(Math.round((2400-secs)/60),'minute')} of parts. `:''}Your videos stay as they are.`}</p><div class="row" style="align-items:end"><label>Shape<select data-shape data-v="${wideShape?'wide':'tall'}"><option value="wide">Wide, 16:9</option><option value="tall">Tall, 9:16</option></select></label><button class="b${mine?'':' go'}" style="flex:none" data-a="join" data-al="${esc(a.id)}"${busy||(no.length?' disabled':'')}>${mine?'Make it again':'Make full video'}</button></div>`:''}
  ${mine?`<p><b>Ready:</b> ${len(mine.secs)} long, ${Math.max(1,Math.round(mine.blob.size/1048576))} MB. Save it now, because the app does not keep full videos.</p><div class="row"><button class="b go" data-a="savefull">Save full video</button><button class="b" data-a="copyfull">Copy title and chapters</button></div><pre>${esc(mine.text)}</pre>`:''}
  ${asking==a.id?`<div class="row"><span>Delete the album? The videos stay.</span><button class="b" data-a="delal" data-al="${esc(a.id)}">Delete album</button><button class="b" data-a="nodel">Keep</button></div>`:`<div><button class="lnk" data-a="askal" data-al="${esc(a.id)}">Delete album</button></div>`}</div>`}).join('')||'<p class="s">An album keeps the parts of one story together. Type a name above to create the first one.</p>')}
$('mkalbum').onclick=()=>{if(makeAlbum($('alname').value))$('alname').value='';else if(!$('alname').value.trim())toast('Type a name for the album first.')};$('alname').onkeydown=e=>{if(e.key=='Enter')$('mkalbum').click()};
$('partfile').onchange=e=>{const f=e.target.files[0];e.target.value='';if(f&&V.get(choosing)){local_files.set(choosing,f);render()}};
/* one long film out of the album's finished films. They are only read. */
function joinAlbum(al,wide=wideShape){const a=albums().find(a=>a.id==al);if(!a||job)return;const F=films(a);if(!F.length||F.some(v=>!canJoin(v)))return;joined=null;
 run(async sig=>{const r=await joinFilms({wide,signal:sig,films:F.map(v=>({name:v.title,get:()=>local_files.has(v.id)?local_files.get(v.id):fetch(fileURL(v.file)).then(r=>{if(!r.ok)throw 0;return r.blob()})})),
   setup:(m,k)=>{const g=m?.decoderConfig;if(!g?.description||k!='aac')return m;const{description,...rest}=g,s=aacSetup(description);return{...m,decoderConfig:s?{...rest,description:s}:rest}},
   tick:(k,text,left)=>stage('join',`${text}${k?`, ${Math.round(k*100)}%`:''}${left?`, about ${left>90?Math.round(left/60)+' minutes':Math.max(5,Math.round(left/5)*5)+' seconds'} left`:''}`,k)});
  const tags=[...new Set((a.plan?.tags?[a.plan]:F).flatMap(v=>String(v.tags||'').split(/\s+/)).filter(t=>t.startsWith('#')&&!/^#(fyp|part)/i.test(t)))].slice(0,8).join(' ');
  const cap=(String(a.plan?.caption||F[0].caption||'').match(/[^.!?]+[.!?]*\s*/g)||[]).filter(s=>!/\b(part|abangan|episode)\b/i.test(s)).join('').trim();
  joined={al,name:a.name,blob:r.blob,secs:r.secs,text:`${a.name} (Full Story)\n\n${cap?cap+'\n\n':''}${F.map((v,i)=>`${len(r.marks[i])} ${v.title}`).join('\n')}${tags?'\n\n'+tags:''}`};
  log('album',`Joined ${pl(F.length,'video')} of "${a.name}" into one, ${len(r.secs)} long.`);if(!r.h264)toast('This browser made a less common kind of MP4. YouTube takes it, but Chrome on a computer is safer.')
 }).then(()=>{if(joined?.al==al){go('album');toast('Good job, bots! The full video is ready to save.')}else if(!$('gerr').hidden)toast($('gerr').textContent)})}
async function saveFull(){if(!joined)return;if(!downloads)return toast(NOSAVE.host_unavailable);try{await downloads.save({filename:slug({title:joined.name+' full story'}),data:joined.blob})}catch(e){const m=NOSAVE[e?.code]??`The video was not saved (${e?.code||e?.name||'unknown'}). Try again.`;if(m)toast(m)}}

/* ---------- a whole story for YouTube, 1 to 40 minutes: planned at once, then written, voiced and filmed in parts of about 2 minutes,
   because one file in the app can be 32 MB at most. The plan is kept with the album, so it can stop and go on at any part. ---------- */
const partOf=(a,i)=>films(a).find(v=>v.yt?.al==a.id&&v.yt.i==i),partsLeft=a=>a.plan?a.plan.parts.filter((_,i)=>{const v=partOf(a,i);return!v||!canJoin(v)||v.stale}).length:0;
const setPlan=(al,x)=>setAlbums(albums().map(a=>a.id==al?{...a,plan:{...a.plan,...x}}:a));
function startWhole(topic){const secs0=mins()*60,own=topic.length/PACE>=secs0*.6,secs=own?Math.min(2400,Math.max(60,Math.round(topic.length/PACE))):secs0,n=partsOf(secs/60),mood=$('mood').value.toLowerCase(),voice=$('withvoice').checked;
 tellWhole(async sig=>{need();if(voice&&!mcp)throw{say:'ElevenLabs is not connected, so the story would have no voice. Connect it in Claude under Settings, Connectors, or untick the voice.'};
  const u=await assets?.list?.().then(r=>r.usage,()=>null),want=secs*22e4;if(u&&u.maxBytes-u.bytes<want)throw{say:`The app has room for about ${Math.max(0,Math.floor((u.maxBytes-u.bytes)/22e4/60))} more minutes of video. Delete old videos or choose a shorter story.`};
  stage('write','Planning the whole story',.03);let got=null;
  for(let go=0;!got;go++){const r=await sample([{role:'user',content:`Plan one long Filipino story cartoon for YouTube. It lasts ${Math.round(secs/60)} minutes and is made in exactly ${n} ${n==1?'part':'parts'} of about ${Math.round(secs/n)} seconds, joined into one film.${mood?' Mood: '+mood+'.':''}\nTopic, or the person's own script:\n${topic}\n\n${own?'This is their script: divide it over the parts in order, leave nothing out and add nothing.':'Give it enough story for its length: a goal that matters, trouble that grows, two or three real turns, a low point, and a payoff that comes from something shown early. Every part needs new events in new places. No part repeats another.'} Two to five main people, the same ones from start to end. Everyday Tagalog or Taglish for the titles.\nReply with only this JSON:\n{"title":"the name of the story, up to 50 letters","caption":"one or two short Taglish sentences for the YouTube description","tags":"5 to 8 hashtags separated by spaces","people":"each person: name, age, what they want","parts":[{"title":"short chapter title","what":"3 to 5 sentences: what happens, where, and how it ends"}]}`}],{signal:sig,cache:false});
   try{const j=parse(r.text);if(!Array.isArray(j.parts)||j.parts.length!=n||j.parts.some(p=>!p.what))throw 0;got=j}catch{if(go>1)throw{say:'The plan for the story did not come back right. Press Generate to try again.'}}}
  let name=String(got.title||topic).trim().slice(0,70)||'Kwento';for(let k=2,b=name;albums().some(a=>a.name.toLowerCase()==name.toLowerCase());k++)name=`${b} ${k}`;const al=nid();
  setAlbums([{id:al,name,ids:[],plan:{topic:topic.slice(0,4e4),mood,secs:Math.round(secs/n),own,voice,people:String(got.people||'').slice(0,2000),caption:String(got.caption||'').slice(0,600),tags:String(got.tags||'').slice(0,300),parts:got.parts.map(p=>({title:String(p.title||'').slice(0,60),what:String(p.what).slice(0,1200)})),cast:{},vmap:{}}},...albums()]);
  log('generate',`Planned "${name}", ${pl(n,'part')}.`);$('topic').value='';keepDraft();return al})}
/* find: gives the album to work on. When every part is done, the parts are joined at once. */
function tellWhole(find){if(job)return;$('dlg').close();let done=null;run(async sig=>{let al=null;try{al=await find(sig);await tellParts(al,sig);done=al}catch(e){if(e?.code!='cancelled'&&al)throw{say:why(e)+' The finished parts are kept. Open the Album Bot and press Continue the story when you are ready.'};throw e}finally{partTag='';filmed=null}}).then(()=>{if(done)joinAlbum(done,true);else if(!$('gerr').hidden)toast($('gerr').textContent)})}
async function tellParts(al,sig){const get=()=>albums().find(a=>a.id==al),n=get().plan.parts.length;
 for(let i=0;i<n;i++){let a=get();if(!a)throw{code:'cancelled'};const P=a.plan;let v=partOf(a,i);if(v&&canJoin(v)&&!v.stale)continue;partTag=n>1?`Part ${i+1} of ${n}: `:'';
  if(!v){const before=i?partOf(a,i-1):null,last=before?.story?say(JSON.parse(before.story)).slice(-14).map(l=>l.say).join('\n'):'',lines=P.secs/(P.voice?2.4:2.8);
   const{story,post}=await writeStory(`Write part ${i+1} of ${n} of one long story called "${a.name}". All parts are joined into one YouTube film, so they must run on as one story. These instructions win over the rules above where they differ.\nLength of this part: ${P.secs} seconds, ${Math.round(lines)} to ${Math.round(lines*1.12)} lines of about 36 letters each, in ${Math.max(3,Math.round(P.secs/8))} or more scenes.${P.mood?' Mood: '+P.mood+'.':''}\n${i?'Go straight on from the last lines below. No greeting, no recap, no introducing people again, and no hook that gives away the story.':'Open with the hook.'} ${i<n-1?'The story does not end here: finish on a moment that leads on, and never mention parts or a next part.':'This is the end of the story: finish with the payoff.'}\n\nPeople: ${P.people}\nThe whole plan:\n${P.parts.map((p,k)=>`${k+1}. ${p.title}: ${p.what}`).join('\n')}\n\nTell only number ${i+1} now.${i?`\n\nUse the same cast ids and looks for the people who came before:\n${JSON.stringify(P.cast)}\n"teller" must be "${P.teller||''}"${P.teller?'':' (a narrator outside the story)'}.\n\nThe last lines so far:\n${last}`:''}\n\n${P.own?'The person\'s own script. Keep their words and use only the piece that belongs to this part':'Topic'}:\n${P.topic}`,sig,P.own?0:P.secs,P.voice,!i);
   if(i)likeBefore(story,P);else{dressStory(story,`${a.name} ${P.topic.slice(0,300)}`);story.teller=tellerOf(story)}
   if(P.narr)story.narr=P.narr;story.vmap=P.vmap;const id=nid();a=get();if(!a)throw{code:'cancelled'};
   await save({id,created:Date.now(),source:'story',topic:P.topic.slice(0,300),title:n>1?`Part ${i+1}: ${P.parts[i].title||a.name}`:a.name,story:JSON.stringify(story),style:'2d',caption:String(post.caption||''),tags:fyp(post.tags),slot:null,posted:false,file:null,thumb:null,stale:true,yt:{al,i}});
   setAlbums(albums().map(x=>x.id==al?{...x,ids:[...x.ids,id]}:x));const who=P.voice?casting(story):[];
   setPlan(al,{cast:{...story.cast,...P.cast},teller:i?P.teller:story.teller,narr:P.narr||(who.find(p=>!p.who.length)||{}).voice||'',vmap:{...Object.fromEntries(who.flatMap(p=>p.who.map(w=>[w,p.voice]))),...P.vmap}});
   log('generate',`Wrote part ${i+1} of ${n} of "${a.name}".`);v=V.get(id)}
  if(P.voice&&!v.sound){if(!recorded(v))await makeVoice(v.id,sig);const bad=await addVoice(v.id,sig);if(bad)throw{say:bad}}
  await filmInto(v.id,sig);if(V.get(v.id)?.file)local_files.delete(v.id);voices.delete(v.id)}}
/* the people of earlier parts keep their looks, and the same person goes on telling the story */
function likeBefore(st,P){const was=JSON.stringify(st.cast);for(const k in st.cast){const c=P.cast[k];if(!c)continue;for(const f of['age','sex',...LOOKS]){if(c[f]!=null)st.cast[k][f]=c[f];else delete st.cast[k][f]}}if(storyEngine(st).errors.length)st.cast=JSON.parse(was);st.teller=st.cast[P.teller]?P.teller:''}

/* ---------- TikTok posts: which story each one is, and its views, read from Buffer with the viewer's own connector ---------- */
const BUF='Buffer';let posts=null,postsAt=0,postsMsg='',fetching=false;const LINKED={};try{const c=JSON.parse(localStorage.getItem('alagad-posts'));if(c){posts=c.posts;postsAt=c.at;Object.assign(LINKED,c.links)}}catch{}
/* Buffer can put two JSON objects in one text, so read the first whole one */
function firstJSON(x){if(typeof x!='string')return x;try{return JSON.parse(x)}catch{}let d=0,q=false;const a=x.indexOf('{');for(let i=a;a>=0&&i<x.length;i++){const c=x[i];if(q){if(c=='\\')i++;else if(c=='"')q=false}else if(c=='"')q=true;else if(c=='{')d++;else if(c=='}'&&!--d)try{return JSON.parse(x.slice(a,i+1))}catch{return null}}return null}
const answer=(r,ok)=>[r?.payload,...(r?.content||[]).filter(c=>c.type=='text').map(c=>c.text)].map(firstJSON).find(j=>j&&typeof j=='object'&&ok(j));
function postOf(n){const m=k=>{const x=(n.metrics||[]).find(x=>x.type==k);return x&&Number.isFinite(+x.value)?+x.value:null},first=String(n.text||'').split('\n').find(l=>l.trim())||'No title',part=partNo(first);
 const title=first.replace(/\|.*$/,'').replace(/[([]?\s*\bpart\s*\d+\s*[)\]]?\s*[:.-]?/i,' ').replace(/#\S+/g,'').replace(/\s+/g,' ').trim()||first.trim();return{id:String(n.id),status:n.status,part,title:cut(title,90),at:Date.parse(n.sentAt||n.dueAt)||0,views:m('views'),likes:m('reactions'),comments:m('comments'),fresh:Date.parse(n.metricsUpdatedAt)||0,error:n.status=='error'}}
const keyOf=t=>String(t).normalize('NFD').replace(/[^\w ]+/g,'').replace(/^\s*part\s*\d+\s*/i,'').trim().replace(/\s+/g,' ').toLowerCase();
/* a Part 1 starts a story; a later part belongs to the newest story that has not had that part yet */
function stories(l){const o=[];for(const p of[...l].sort((a,b)=>a.at-b.at)){let s=p.part>1?[...o].reverse().find(s=>s.part>0&&s.part<p.part):null;if(!s)o.push(s={key:keyOf(p.title),part:0,posts:[]});s.part=p.part;s.posts.push(p)}
 return o.reverse().map(s=>({...s,name:(S.stories||{})[s.key]||'',views:s.posts.reduce((n,p)=>n+(p.status=='sent'&&p.views||0),0)}))}
const POSTNO={server_not_connected:'Connect Buffer to Claude to see your TikTok posts and views here.',not_granted:'Allow this app to use Buffer to see your TikTok posts and views.',rate_limited:'Buffer is busy. The views will update again in a few minutes.'};
async function getPosts(byHand){if(fetching||!mcp||!S.buffer?.org)return;fetching=true;drawPosts();try{let all=[],after=null;for(let i=0;i<4;i++){const a={organizationId:S.buffer.org,status:['sent','scheduled','sending','error'],sort:[{field:'dueAt',direction:'desc'}],includeMetrics:true,first:100,...(S.buffer.channel?{channelIds:[S.buffer.channel]}:{}),...(after?{after}:{})};
   const r=answer(await mcp.callTool(BUF,'list_posts',a,{cache:false}),j=>Array.isArray(j.edges));if(!r)throw 0;all.push(...r.edges.map(e=>e.node));if(!r.pageInfo?.hasNextPage)break;after=r.pageInfo.endCursor}
  posts=all.filter(n=>n?.channelService=='tiktok').map(postOf);postsAt=Date.now();postsMsg='';keepPosts();drawPosts();
  for(const p of posts.filter(p=>p.status=='sent'&&!LINKED[p.id]).slice(0,10)){const j=answer(await mcp.callTool(BUF,'get_post',{postId:p.id}),j=>'externalLink'in j||j.post);const u=j?.externalLink||j?.post?.externalLink;if(/^https:\/\/([\w-]+\.)*tiktok\.com\//.test(u||''))LINKED[p.id]=u}keepPosts()
 }catch(e){if(!posts||byHand||e?.code in POSTNO)postsMsg=POSTNO[e?.code]||'The views could not be updated just now. Press Update to try again.'}fetching=false;drawPosts()}
function keepPosts(){try{localStorage.setItem('alagad-posts',JSON.stringify({posts,at:postsAt,links:LINKED}))}catch{}}
/* the numbers under each video come from its TikTok post, found by title */
function stats(v){if(!posts||v.yt)return'';const k=keyOf(v.title),l=posts.filter(p=>keyOf(p.title)==k),s=l.filter(p=>p.status=='sent').sort((a,b)=>b.at-a.at)[0],box=(x,c='')=>`<p class="stat${c}">${x}</p>`;
 if(!s)return box(l.length?'Not posted yet':'Not on TikTok',' s');return s.fresh>s.at?box(`<span>Views: <b>${num(s.views)}</b></span><span>Likes: <b>${num(s.likes)}</b></span>`):box('Views and likes: not counted yet',' s')}
const num=n=>n==null?'0':n.toLocaleString('en-PH');
function drawPosts(){render();const on=!!mcp&&!!S.buffer?.org;$('posts').hidden=!on&&!window.claude?.use;if($('posts').hidden)return;$('pup').hidden=!on;$('pup').disabled=fetching;$('pup').textContent=fetching?'Updating':'Update';
 const l=posts||[],fresh=Math.max(0,...l.filter(p=>p.status=='sent').map(p=>p.fresh)),near=new Map(vids().map(v=>[keyOf(v.title),v]));
 $('pmsg').textContent=!on?'Open the app in Claude, with Buffer connected, to see your TikTok posts and views.':postsMsg||(posts?l.length?fresh?`Views counted ${when(fresh)}. Buffer gets new numbers from TikTok about once a day.`:'Views will show after the first post goes out.':'No TikTok posts in Buffer yet.':'Getting your posts from Buffer');
 put('plist',on?stories(l).map(s=>`<div class="story" data-k="${esc(s.key)}"><div class="sh"><label>Story<input data-story="${esc(s.key)}" data-v="${esc(s.name)}" placeholder="Name this story"></label>${s.posts.some(p=>p.status=='sent')?`<p><b>${num(s.views)}</b> <small>views in all</small></p>`:''}</div>${[...s.posts].reverse().map(p=>{const v=near.get(keyOf(p.title)),u=LINKED[p.id],name=`${p.part?`Part ${p.part}: `:''}${p.title}`;return`<div class="post" data-k="${esc(p.id)}">${v?thumb(v):'<span class="th"></span>'}<div><b>${u?`<a href="${esc(u)}" target="_blank" rel="noopener">${esc(name)}</a>`:esc(name)}</b><small>${p.error?'Did not go out. Check it in Buffer.':p.status=='sent'?`Posted ${esc(when(p.at))}`:p.status=='sending'?'Going out now':`Goes out ${esc(when(p.at))}`}</small></div>${p.status=='sent'?p.fresh>p.at?`<p><b>${num(p.views)}</b> <small>views<br>${num(p.likes)} likes<br>${num(p.comments)} comments</small></p>`:'<p><small>Views not<br>counted yet</small></p>':''}</div>`}).join('')}</div>`).join(''):'')}
$('pup').onclick=()=>getPosts(true);document.addEventListener('visibilitychange',()=>{if(!document.hidden&&Date.now()-postsAt>3e5)getPosts()});setInterval(()=>{if(!document.hidden)getPosts()},6e5);

/* ---------- start ---------- */
async function start(d){try{$('topic').value=localStorage.getItem('alagad-topic')||''}catch{}
 for(const f of F)if(d?.[f])$(f).value=d[f];openVideo(null);drawLog();let vw='office';try{vw=localStorage.getItem('alagad-view')||vw}catch{}setView(vw=='flow'?'flow':'office');$('scroll').scrollLeft=($('scroll').scrollWidth-$('scroll').clientWidth)/2;
 const use=n=>window.claude?.use?window.claude.use(n).catch(()=>null):Promise.resolve(null);
 use('sample').then(s=>sample=s);use('downloads').then(s=>downloads=s);use('mcp').then(s=>{mcp=s;drawPosts();getPosts()});const as=use('assets').then(s=>assets=s);
 const offline=m=>{$('dbmsg').textContent=m;$('dbmsg').hidden=false;ready=true;render()};
 db=await use('db');await as;if(!db)return offline('Saving is not available in this view. Videos you make here are lost when you close the page.');
 const slow=setTimeout(()=>{$('dbmsg').textContent='Still loading your videos. Check your connection.'},10000);
 db.doc('settings/main').onSnapshot(s=>{if(s.exists||!s.metadata?.fromCache)sReady=true;if(s.exists&&!pending.get('settings/main')){const was=S.buffer?.org;S={...S,...s.data()};render();drawPosts();if(!was&&S.buffer?.org)getPosts()}},()=>{});
 db.collection('videos').onSnapshot(s=>{clearTimeout(slow);const seen=new Set();s.docs.forEach(x=>{seen.add(x.id);if(!pending.get('videos/'+x.id))V.set(x.id,{...x.data(),id:x.id})});for(const k of[...V.keys()])if(!seen.has(k)&&!pending.get('videos/'+k))V.delete(k);ready=true;$('dbmsg').textContent=V.size?'':'Nothing here yet. Press New video to start.';$('dbmsg').hidden=!!V.size;render()},()=>{clearTimeout(slow);offline('Your saved videos could not be loaded. Reload the page.')});
}
const hot=window.claude?.hot;hot?.snapshot?.(()=>Object.fromEntries(F.map(f=>[f,$(f).value])));
hot?.ready?hot.ready(start):start(hot?.data);
setInterval(bubbles,60000);
}

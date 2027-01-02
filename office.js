/* The office: a small isometric pixel scene drawn by code. Office({canvas, onmove}) returns {bots, work, party, start, stop}.
   World units are floor tiles: x runs down to the right, y down to the left, z is up in pixels. */
const OW=560,OH=344;
function pixelBot(g,cx,by,c,{t=0,walk=false,sit=false,work=false,look=1,blink=false,cheer=false}={}){ // cx centre, by feet line
 const r=(x,y,w,h,f)=>{g.fillStyle=f;g.fillRect(Math.round(cx+x),Math.round(by+y),w,h)},st=Math.floor(t*8)%2,O='#17141f',d=shade(c,.68),l=shade(c,1.25);
 const b=walk?-st:work?-(Math.floor(t*6)%2):0,z=sit?3:0;
 if(!sit){r(-5,-4-(walk&&st?1:0),4,4,O);r(1,-4-(walk&&!st?1:0),4,4,O)}
 r(-6,-11+z+b,12,8,O);r(-5,-11+z+b,10,7,c);r(2,-11+z+b,3,7,d);r(-2,-9+z+b,3,3,'#fff4d6');
 if(cheer){r(-10,-18+z-st,2,10,c);r(8,-18+z-(1-st),2,10,d)}else if(work){r(-9,-8+z+(st?-1:0),3,3,c);r(6,-8+z+(st?0:-1),3,3,d)}else{r(-8,-10+z+b,2,5,c);r(6,-10+z+b,2,5,d)}
 r(-8,-22+z+b,16,12,O);r(-7,-21+z+b,14,10,c);r(-7,-21+z+b,14,1,l);r(5,-21+z+b,2,10,d);
 const f=look<0?-6:-4;r(f,-19+z+b,10,7,'#1d1a2b');const e='#a9ffe3';
 if(cheer){for(const k of[f+1,f+6]){r(k,-15+z+b,1,1,e);r(k+1,-16+z+b,1,1,e);r(k+2,-15+z+b,1,1,e)}}else if(blink){r(f+2,-15+z+b,2,1,e);r(f+6,-15+z+b,2,1,e)}else{r(f+2,-17+z+b,2,3,e);r(f+6,-17+z+b,2,3,e)}
 r(-11,-23+z+b,22,2,'#8b5d24');r(-9,-25+z+b,18,2,'#d8a14a');r(-6,-27+z+b,12,2,'#e9b863');r(-3,-29+z+b,6,2,'#f6d08a');r(3,-25+z+b,6,2,'#b27a30')}
function shade(c,k){const n=parseInt(c.slice(1),16);return'#'+[n>>16,n>>8&255,n&255].map(v=>Math.max(0,Math.min(255,Math.round(v*k))).toString(16).padStart(2,'0')).join('')}
function botFace(c){const k=document.createElement('canvas');k.width=24;k.height=30;pixelBot(k.getContext('2d'),12,30,c);return k.toDataURL()}

function Office({canvas,colors,still,onmove}){
 canvas.width=OW;canvas.height=OH;const out=canvas.getContext('2d'),X0=256,Y0=62,WALL=42;
 const P=(x,y,z=0)=>[X0+(x-y)*16,Y0+(x+y)*8-z];
 let g,bb;const layer=()=>{const c=document.createElement('canvas');c.width=OW;c.height=OH;g=c.getContext('2d');bb=[OW,OH,0,0];return c};
 function poly(pts,c){g.fillStyle=c;const ys=pts.map(p=>p[1]),a=Math.floor(Math.min(...ys)),b=Math.ceil(Math.max(...ys));
  for(let y=a;y<b;y++){const xs=[];pts.forEach((p,i)=>{const q=pts[(i+1)%pts.length],m=y+.5;if((p[1]<=m)!=(q[1]<=m))xs.push(p[0]+(m-p[1])/(q[1]-p[1])*(q[0]-p[0]))});xs.sort((m,n)=>m-n);
   for(let i=0;i+1<xs.length;i+=2){const u=Math.round(xs[i]),v=Math.round(xs[i+1]);g.fillRect(u,y,v-u,1);bb=[Math.min(bb[0],u),Math.min(bb[1],y),Math.max(bb[2],v),Math.max(bb[3],y+1)]}}}
 const flat=(x,y,w,d,c,z=0)=>poly([P(x,y,z),P(x+w,y,z),P(x+w,y+d,z),P(x,y+d,z)],c);
 const faceY=(x,y,z,w,h,c)=>poly([P(x,y,z),P(x+w,y,z),P(x+w,y,z+h),P(x,y,z+h)],c); // plane facing down-left
 const faceX=(x,y,z,d,h,c)=>poly([P(x,y,z),P(x,y+d,z),P(x,y+d,z+h),P(x,y,z+h)],c); // plane facing down-right
 function box(x,y,z,w,d,h,c){faceY(x,y+d,z,w,h,shade(c,.78));faceX(x+w,y,z,d,h,shade(c,.58));flat(x,y,w,d,c,z+h);
  if(h>3){faceY(x,y+d,z+h-1,w,1,shade(c,1.2))}}
 const wy=(x,z,w,h,c)=>faceY(x,0,z,w,h,c),wx=(y,z,d,h,c)=>faceX(0,y,z,d,h,c);

 /* background: slab, floors, walls and what hangs on them */
 const W=17.5,D=14.5,bg=layer();
 box(-.2,-.2,-10,W+.4,D+.4,9,'#6a4a7c');
 const tile=(x0,y0,x1,y1,a,b,s=1)=>{for(let x=x0;x<x1;x+=s)for(let y=y0;y<y1;y+=s)flat(x,y,Math.min(s,x1-x),Math.min(s,y1-y),(Math.round((x-x0)/s)+Math.round((y-y0)/s))%2?a:b)};
 const plank=(x0,y0,x1,y1,a,b)=>{for(let y=y0,i=0;y<y1;y+=.5,i++)flat(x0,y,x1-x0,.5,i%2?a:b)};
 tile(5.5,4.5,12.5,D,'#c9694b','#d97b58');plank(0,0,5.5,4.5,'#8f4a3a','#9c5441');plank(5.5,0,12,4.5,'#3f6ea3','#4778ae');plank(12,0,W,4.5,'#6a4fa0','#745aac');
 plank(0,4.5,5.5,9.5,'#b9823e','#c48d47');tile(0,9.5,5.5,D,'#2f8580','#38928c');tile(12.5,4.5,W,9.5,'#b04a78','#bb5684');plank(12.5,9.5,W,D,'#3c8a5c','#459665');
 flat(6.6,8.2,4.6,3.6,'#f0d391');for(let i=0;i<9;i++)flat(6.8+i*.5,8.4,.25,3.2,i%2?'#2f9c95':'#d8483c');
 faceY(0,0,0,W,WALL,'#34406e');faceX(0,0,0,D,WALL,'#2a3459');wy(0,WALL-3,W,3,'#8d7bd0');wx(0,WALL-3,D,3,'#7464b8');wy(0,0,W,3,'#232b4d');wx(0,0,D,3,'#1c2340');
 const capizY=(x,w=2)=>{wy(x,14,w,20,'#7a4b28');for(let i=0;i<4;i++)for(let j=0;j<3;j++)wy(x+.12+i*(w-.16)/4,16+j*6,(w-.16)/4-.1,5,(i+j)%2?'#ffeebf':'#f7d98c')};
 const capizX=(y,w=2)=>{wx(y,14,w,20,'#6b4022');for(let i=0;i<4;i++)for(let j=0;j<3;j++)wx(y+.12+i*(w-.16)/4,16+j*6,(w-.16)/4-.1,5,(i+j)%2?'#f3dba0':'#e6c273')};
 capizY(3,2);capizY(9.4,2);capizX(2.4,1.7);capizX(12.2,1.8);
 wx(.4,13,1.6,20,'#f4efe4');[['#e8553f',0],['#3f8fd0',.5],['#f2b63d',1]].forEach(([c,i])=>{wx(.5+i,24,.4,7,c);wx(.5+i,15,.4,7,shade(c,.7))});
 wy(6.2,12,2.7,22,'#8a5a34');wy(6.35,14,2.4,18,'#fdf8ea');[[6.5,26,1.4,'#4a7fe0'],[6.5,22,1.9,'#8b8fa8'],[6.5,18,1.1,'#e8553f'],[8.1,18,.4,'#f2b63d']].forEach(a=>wy(a[0],a[1],a[2],2,a[3]));
 wy(12.4,12,2.4,22,'#fdf8ea');wy(12.4,29,2.4,5,'#e8553f');for(let i=0;i<5;i++)for(let j=0;j<3;j++)wy(12.52+i*.45,14+j*5,.3,3,(i*3+j)%4==1?'#8a5be0':'#d5cfe6');
 const [kx,ky]=P(16,0,25);for(const[r,c]of[[10,'#17141f'],[8,'#fdf8ea']])for(let y=-r;y<=r;y++){const w=Math.round(Math.sqrt(r*r-y*y)*.9);g.fillStyle=c;g.fillRect(kx-w,ky+y,w*2,1)}
 wx(5.2,9,3.6,25,'#17141f');wx(5.35,11,3.3,21,'#27305c');wx(5.6,15,1.1,12,'#f2a03d');wx(6.9,15,1.5,5,'#5fd38a');wx(6.9,22,1.5,5,'#ef5f96');

 /* furniture: each piece is drawn once, then sorted with the bots by depth */
 const things=[],solid=[];
 function put(x,y,w,d,draw,o={}){const c=layer();draw(x,y);if(bb[2]<=bb[0])return;const k=document.createElement('canvas');k.width=bb[2]-bb[0];k.height=bb[3]-bb[1];k.getContext('2d').drawImage(c,-bb[0],-bb[1]);things.push({im:k,sx:bb[0],sy:bb[1],k:x+w/2+y+d/2+(o.k||0)});if(!o.walk)solid.push([x-.12,y-.12,x+w+.12,y+d+.12])}
 const desk=(x,y,c)=>{put(x+.7,y-1.05,.8,.3,(a,b)=>box(a,b,5,.8,.25,15,'#4b4470'),{walk:1});put(x,y,2.3,.9,(a,b)=>{box(a+.05,b+.1,0,.2,.7,9,'#6b4022');box(a+2.05,b+.1,0,.2,.7,9,'#6b4022');box(a,b,9,2.3,.9,3,'#b8763a');box(a+.75,b+.25,12,.85,.12,8,'#cfd3e6');faceY(a+1.05,b+.375,15,.25,2,c);box(a+.15,b+.35,12,.22,.22,4,'#fdf8ea');box(a+1.95,b+.3,12,.12,.12,7,'#6b4022');box(a+1.82,b+.2,19,.36,.36,4,'#ffd873')})};
 const plant=(x,y)=>put(x,y,.6,.6,(a,b)=>{box(a+.1,b+.1,0,.45,.45,7,'#c55a3a');const[p,q]=P(a+.3,b+.3,8);for(const[i,j,w,c]of[[-7,-9,6,'#3f9b4e'],[2,-10,6,'#57b85c'],[-4,-15,8,'#4aa955'],[-9,-4,6,'#37894a'],[4,-5,6,'#3f9b4e'],[-1,-19,4,'#6fcb6a']])poly([[p+i,q+j],[p+i+w,q+j],[p+i+w,q+j+5],[p+i,q+j+5]],c)});
 const shelf=(x,y,w,d,row)=>put(x,y,w,d,(a,b)=>{box(a,b,0,w,d,31,'#7a4b28');for(let z=2;z<30;z+=10)row(a,b,z)});
 desk(2.2,2.7,colors.generate);desk(8,2.7,colors.caption);desk(13.7,2.7,colors.schedule);desk(2.3,7.6,colors.film);desk(2.6,12.6,colors.load);desk(13.9,7.8,colors.post);desk(14,12.6,colors.check);desk(8,12.9,colors.album);put(10.5,13.5,.9,.3,(a,b)=>{box(a+.4,b+.1,0,.12,.12,10,'#17141f');box(a,b,10,.95,.22,12,'#e8332b');for(let i=0;i<5;i++)faceY(a+.36+i*.055,b+.23,13.5+i*.5,.06,5-i,'#fdf8ea')});
 shelf(.7,.1,2,.55,(a,b,z)=>{for(let i=0;i<9;i++)faceY(a+.1+i*.2,b+.56,z,.17,5+(i*7+z)%3,['#e8553f','#f2b63d','#3fb8b0','#5a8cf0','#fdf8ea'][(i+z)%5])});
 shelf(.1,10,.6,2,(a,b,z)=>{for(let i=0;i<3;i++)faceX(a+.61,b+.12+i*.62,z,.5,6,i%2?'#d9a25a':'#c58a42')});
 plant(4.7,.3);plant(11.2,.4);plant(17,.3);plant(.3,8.7);plant(5.9,13.8);plant(11.7,13.8);plant(16.8,14-.2);
 put(4,5.2,.5,.5,(a,b)=>{box(a+.2,b+.2,0,.1,.1,18,'#17141f');box(a,b,18,.5,.55,8,'#3a3550');box(a+.1,b+.55,20,.3,.2,4,'#7fd4ff')});
 put(.8,5.3,.5,.5,(a,b)=>{box(a+.2,b+.2,0,.1,.1,20,'#17141f');box(a-.1,b-.1,20,.7,.7,9,'#fff4d6')});
 put(1.2,13.3,1.1,.9,(a,b)=>{box(a,b,0,.8,.8,9,'#d9a25a');box(a+.1,b+.1,9,.55,.55,7,'#c58a42')});put(4.4,10.2,.8,.7,(a,b)=>{box(a,b,0,.7,.7,8,'#c58a42');faceY(a+.28,b+.7,0,.14,8,'#fdf8ea')});
 /* a jeepney in the posting room */
 put(13.4,5,3.2,1.2,(a,b)=>{box(a+.3,b+.95,0,.5,.3,5,'#17141f');box(a+2.4,b+.95,0,.5,.3,5,'#17141f');box(a,b,4,3.2,1.2,7,'#e9ecf5');faceY(a,b+1.2,6,3.2,2,'#e8553f');box(a+.1,b+.1,11,2.4,1,9,'#4a7fe0');for(let i=0;i<4;i++)faceY(a+.22+i*.57,b+1.1,13,.42,5,'#ffeebf');box(a,b,20,2.7,1.2,3,'#f2b63d');faceX(a+3.2,b+.2,6,.8,3,'#ffd873')});
 /* lounge: karinderya counter, sofas, karaoke */
 put(6.4,5.6,2.8,.8,(a,b)=>{box(a,b,0,2.8,.8,12,'#8a5a34');box(a-.05,b-.05,12,2.9,.9,2,'#f0d391');box(a+.2,b+.2,14,.6,.45,7,'#cfd3e6');for(let i=0;i<4;i++)box(a+1.1+i*.4,b+.3,14,.25,.25,4,['#e8553f','#f2b63d','#5fd38a','#fdf8ea'][i])});
 for(let i=0;i<3;i++)put(6.7+i*.9,6.8,.35,.35,(a,b)=>{box(a+.12,b+.12,0,.1,.1,6,'#17141f');box(a,b,6,.35,.35,2,'#e8553f')});
 put(10.9,5.2,.9,.8,(a,b)=>{box(a,b,0,.9,.8,26,'#a3408a');faceY(a+.1,b+.8,14,.7,8,'#7fd4ff');faceY(a+.1,b+.8,10,.7,2,'#f2b63d');faceY(a+.1,b+.8,2,.7,6,'#17141f')});
 put(7.1,8.3,2.8,.8,(a,b)=>{box(a,b,0,2.8,.25,14,'#2f8580');box(a,b+.25,0,2.8,.6,7,'#3fa8a0');box(a+.2,b+.25,7,.5,.2,5,'#f2b63d');box(a+2.1,b+.25,7,.5,.2,5,'#ef5f96')});
 put(8,9.9,1.4,.8,(a,b)=>{box(a,b,0,1.4,.8,6,'#8a5a34');box(a+.2,b+.2,6,.3,.3,3,'#fdf8ea');box(a+.8,b+.3,6,.4,.3,2,'#e8553f')});
 for(const[x,y,c]of[[10.4,9.2,'#f2a03d'],[10.5,10.8,'#5a8cf0'],[6.8,11.2,'#a06bea']])put(x,y,.8,.8,(a,b)=>{box(a,b,0,.8,.8,5,c);box(a+.08,b+.05,5,.6,.4,4,shade(c,1.12))});
 /* low room dividers, with gaps as doors */
 const rail=(x,y,w,d)=>put(x,y,w,d,(a,b)=>{box(a,b,0,w,d,8,'#6fd0d6');box(a,b,8,w,d,2,'#f4efe4')});
 for(const x of[0,.5,1,1.5,2,2.5,3,3.5,6,6.5,7,7.5,8,8.5,9,9.5,10,12.5,13,13.5,14,14.5,15,15.5,16,17-.05])if(x!=16.5)rail(x,4.4,.5,.12);
 for(const x of[0,.5,1,1.5,2,2.5,3,3.5,4,4.5,5])rail(x,9.4,.5,.12);for(const x of[12.5,13,13.5,14,14.5,15,15.5,16,16.5,17])rail(x,9.4,.5,.12);
 for(const y of[0,.5,1,1.5,2,2.5,3]){rail(5.45,y,.12,.5);rail(11.95,y,.12,.5)}
 for(const y of[4.5,5,5.5,6,8.5,9,9.5,10,10.5,13,13.5,14]){rail(5.45,y,.12,.5);rail(12.45,y,.12,.5)}

 /* walking */
 const N=35,M=29,free=(i,j)=>i>=0&&j>=0&&i<N&&j<M&&!solid.some(s=>i*.5+.25>s[0]&&i*.5+.25<s[2]&&j*.5+.25>s[1]&&j*.5+.25<s[3]);
 const ok=Array.from({length:N},(_,i)=>Array.from({length:M},(_,j)=>free(i,j)));
 const near=(x,y)=>{let b=null,m=1e9;for(let i=0;i<N;i++)for(let j=0;j<M;j++)if(ok[i][j]){const e=(i*.5+.25-x)**2+(j*.5+.25-y)**2;if(e<m){m=e;b=[i,j]}}return b};
 function path(a,b){const s=near(...a),e=near(...b),from=new Map([[s+'',null]]),q=[s];for(const c of q){if(c+''==e+'')break;for(const[u,v]of[[1,0],[0,1],[-1,0],[0,-1]]){const n=[c[0]+u,c[1]+v];if(ok[n[0]]?.[n[1]]&&!from.has(n+'')){from.set(n+'',c);q.push(n)}}}
  if(!from.has(e+''))return null;const o=[b];for(let c=e;c;c=from.get(c+''))o.push([c[0]*.5+.25,c[1]*.5+.25]);return o.reverse()}
 const HOME={generate:[3.35,2.3],caption:[9.15,2.3],schedule:[14.85,2.3],film:[3.45,7.2],load:[3.75,12.2],post:[15.05,7.4],check:[15.15,12.2],album:[9.15,12.5]};
 const SPOTS=[[7,7.4],[8.8,7.5],[10.2,7],[11.4,6.8],[6.3,9.6],[9.8,9.6],[10,12.2],[11.7,9.3],[7.2,13.4]];
 const bots=Object.keys(HOME).map((id,i)=>({id,i,c:colors[id],x:HOME[id][0],y:HOME[id][1],path:[],home:true,until:4+i*2.7,look:1,say:null}));
 const busy=new Set();let raf=0,last=0,T=0;
 const CHAT=[['Kape muna?','Sige, libre mo!'],['Merienda na ba?','Banana cue, tara.'],['Ang ganda ng kwento kanina.','Naiyak nga ako.'],['Kanta tayo mamaya?','Ako sa My Way.'],['May bago bang video?','Hintay lang tayo.'],['Ang lakas ng ulan.','Buti nasa loob tayo.']];
 const goTo=(b,p,home)=>{const q=path([b.x,b.y],p);if(q){b.path=q;b.home=home;b.sit=false}else b.until=T+9};
 let partyEnd=0,bits=[];const glad=b=>T<partyEnd&&!busy.has(b.id);
 const say=(b,t,s)=>{b.say=t;b.sayEnd=T+s};
 /* everyone who is not working stops, cheers and jumps for about three seconds, and the ones in view speak; false when the office is not on screen */
 function party(words,seen=()=>true){if(!raf)return false;partyEnd=T+3.4;bits=still?[]:Array.from({length:90},(_,i)=>({x:Math.random()*OW,y:Math.random()*OH*1.3-OH*.6,v:95+Math.random()*70,w:Math.random()*6,c:['#f0563c','#f2b63d','#5fd38a','#5a8cf0','#ef5f96','#fdf8ea'][i%6]}));
  bots.filter(glad).sort(()=>Math.random()-.5).sort((a,b)=>seen(b.id)-seen(a.id)).slice(0,words.length).forEach((b,i)=>say(b,words[i],3.2));return true}
 function tick(dt){T+=dt;if(T<partyEnd+1.5)for(const p of bits)p.y+=p.v*dt;else bits=[];for(const b of bots){if(b.say&&T>b.sayEnd)b.say=null;if(glad(b)){b.until=Math.max(b.until,partyEnd+2);continue}
   if(busy.has(b.id)&&!b.home&&!b.path.length||busy.has(b.id)&&!b.home)goTo(b,HOME[b.id],true);
   if(b.path.length){const[p,q]=b.path[0],dx=p-b.x,dy=q-b.y,l=Math.hypot(dx,dy),s=dt*(busy.has(b.id)?4.2:1.9);b.look=dx-dy<0?-1:1;if(l<=s){b.x=p;b.y=q;b.path.shift();if(!b.path.length)b.until=T+(b.home?14+Math.random()*22:6+Math.random()*9)}else{b.x+=dx/l*s;b.y+=dy/l*s}continue}
   if(still||busy.has(b.id))continue;
   if(!b.home&&!b.say){const o=bots.find(o=>o!=b&&!o.home&&!o.path.length&&!o.say&&Math.hypot(o.x-b.x,o.y-b.y)<3.2);if(o&&!b.chat){const c=CHAT[Math.floor(Math.random()*CHAT.length)];b.chat=o.chat=true;say(b,c[0],3);b.look=o.x-o.y<b.x-b.y?-1:1;o.look=-b.look;setTimeout(()=>{if(!o.path.length&&!o.home)say(o,c[1],3)},2600);b.until=T+6;o.until=T+7}}
   if(T>b.until){b.chat=false;if(b.home&&bots.filter(o=>!o.home).length<4){const s=SPOTS.filter(s=>!bots.some(o=>Math.hypot((o.path.at(-1)||[o.x])[0]-s[0],(o.path.at(-1)||[0,o.y])[1]-s[1])<.8));goTo(b,s[Math.floor(Math.random()*s.length)],false)}else if(!b.home)goTo(b,HOME[b.id],true);else b.until=T+8}}}
 function paint(){out.clearRect(0,0,OW,OH);out.drawImage(bg,0,0);
  const all=things.concat(bots.map(b=>({b,k:b.x+b.y}))).sort((a,b)=>a.k-b.k);
  for(const o of all){if(o.im){out.drawImage(o.im,o.sx,o.sy);continue}const b=o.b,[x,y]=P(b.x,b.y),fun=glad(b),sit=b.home&&!b.path.length&&!fun,w=sit&&busy.has(b.id),up=fun&&!still?Math.round(Math.abs(Math.sin(T*7+b.i*.8))*9):0;
   if(!sit){out.fillStyle='rgba(20,10,30,.35)';out.fillRect(Math.round(x)-8,Math.round(y)-1,16,3);out.fillRect(Math.round(x)-6,Math.round(y)-2,12,5)}
   pixelBot(out,x,y-(sit?3:0)-up,b.c,{t:T+b.i*.3,cheer:fun,walk:!!b.path.length&&!fun,sit,work:w,look:b.look,blink:(T+b.i*1.3)%3.6<.14});
   if(w){out.fillStyle=Math.floor(T*5)%2?'#a9ffe3':'#7fd4ff';for(let i=0;i<3;i++)if(Math.floor(T*4)%4>i)out.fillRect(Math.round(x)-5+i*4,Math.round(y)-38,2,2)}}
  for(const p of bits){out.fillStyle=p.c;out.fillRect(Math.round(p.x+Math.sin(T*3+p.w)*4),Math.round(p.y),3,Math.floor(T*6+p.w)%2?3:2)}
  onmove(bots.map(b=>{const[x,y]=P(b.x,b.y);return{id:b.id,x:x/OW,y:y/OH,top:(y-33)/OH,say:b.say}}))}
 function loop(n){raf=requestAnimationFrame(loop);if(n-last<66)return;const dt=Math.min(.2,(n-last)/1000);last=n;tick(dt);paint()}
 paint();return{bots,path,HOME,SPOTS,party,work(ids){busy.clear();ids.forEach(i=>busy.add(i));if(!raf)paint()},start(){if(!raf){last=performance.now();raf=requestAnimationFrame(loop)}},stop(){cancelAnimationFrame(raf);raf=0},step(s){for(let i=0;i<s*10;i++)tick(.1);paint()}}
}

/* The story cartoon engine from the pinoy-story-animation skill, wrapped so a page can call it.
   storyEngine(story) returns {errors, look, dress, hidden(), duration, lines, mids, list, frame(seconds), view(seconds)}; frame gives SVG markup, 720 by 1280.
   look lists words, such as payong or tulog, that a line says but the picture does not show. dress lists clothes that do not fit
   the person, place or occasion. hidden() draws every line off screen and lists faces that are cut off or covered. */
function storyEngine(STORY){STORY=JSON.parse(JSON.stringify(STORY));if(!(STORY.cast||{})[STORY.teller])delete STORY.teller; // an unknown teller only means the narrator is nobody in the story
/* base.js: numbers, colours and the small drawing helpers every other part uses */
const INK='#1c1210',W=720,H=1280,GY=1010;
const L=(a,b,k)=>a+(b-a)*k,cl=(x,a=0,b=1)=>Math.min(b,Math.max(a,x)),ez=k=>{k=cl(k);return k*k*(3-2*k)};
const n1=x=>Math.round(x*10)/10;
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const R=(x,y,w,h,f,r=0,o='')=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${f}" ${o}/>`;
const P=(d,f,o='')=>`<path d="${d}" fill="${f}" ${o}/>`;
const C=(x,y,r,f,o='')=>`<circle cx="${x}" cy="${y}" r="${r}" fill="${f}" ${o}/>`;
const E=(x,y,a,b,f,o='')=>`<ellipse cx="${x}" cy="${y}" rx="${a}" ry="${b}" fill="${f}" ${o}/>`;
const T=(x,y,s,t,f,o='')=>`<text x="${x}" y="${y}" font-family="Arial,'Liberation Sans',sans-serif" font-weight="700" font-size="${s}" text-anchor="middle" fill="${f}" ${o}>${esc(t)}</text>`;
const G=(t,s)=>`<g transform="${t}">${s}</g>`;
const SK=`stroke="${INK}" stroke-width="5" stroke-linejoin="round" stroke-linecap="round"`;
const SK3=`stroke="${INK}" stroke-width="3.5" stroke-linejoin="round" stroke-linecap="round"`;
const ln=(d,c=INK,w=4,o='')=>`<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" ${o}/>`;
const inked=s=>`<g ${SK}>${s}</g>`,thin=s=>`<g ${SK3}>${s}</g>`;
const rep=(n,f)=>Array.from({length:n},(_,i)=>f(i)).join('');
// shade('#rrggbb', -0.2) is 20% darker, +0.2 is 20% lighter
const shade=(h,a)=>{if(!/^#[0-9a-f]{6}$/i.test(h))return h;const t=a<0?0:255,k=Math.abs(a);return'#'+[1,3,5].map(i=>Math.round(L(parseInt(h.substr(i,2),16),t,k)).toString(16).padStart(2,'0')).join('')};
// a steady number from a name, so the same person always gets the same small details
const hash=s=>{let h=7;for(const c of String(s))h=(h*31+c.charCodeAt(0))>>>0;return h};
const SKY={day:['#8fd6f5','#d3f0fb'],sunset:['#f6a77a','#fbdcae'],night:['#141c44','#35447c'],rain:['#7f93a3','#b4c2cb']};
const SKIN={light:'#f3d3b8',fair:'#e5b48c',tan:'#c98a56',brown:'#a86b3d',dark:'#7d4b2a'};

/* wardrobe.js: WHAT people wear and WHEN. figure.js draws it; nothing here draws.

An outfit is a list of garments:
  up    tee sando polo button blouse jersey barong butterfly   (button = long-sleeved shirt with buttons)
  full  dress duster gown cassock alb toga habit raincoat patient   (one piece; replaces up and low)
  low   shorts pants skirt longskirt
  feet  tsinelas school sneaker leather heels boots sandals bare
  over  labcoat jacket apron vest suit cardigan
  hat   salakot straw police guard hard gradcap chef veil hood cap party helmet
  add   extras: tie ribbon roman stole idlace steth badge belt towel patch backpack medal headset sash rosary scarf corsage
  print stripes star number checks floral dots camo
  upC lowC fullC overC hatC addC   colours; '@top' and '@bottom' are the person's own, '@school' the story's school colour */
const WEAR={
 // everyday
 home_m:{is:'home clothes',up:'tee',low:'shorts',feet:'tsinelas',upC:'@top',lowC:'@bottom'},
 home_f:{is:'home clothes',up:'tee',low:'shorts',feet:'tsinelas',upC:'@top',lowC:'@bottom',print:'floral'},
 home_mom:{is:'home clothes',up:'blouse',low:'pants',feet:'tsinelas',upC:'@top',lowC:'@bottom',print:'floral'},
 duster:{is:'duster (house dress)',full:'duster',feet:'tsinelas',fullC:'@top',print:'floral'},
 lolo_home:{is:'home clothes',up:'sando',low:'pants',feet:'tsinelas',upC:'#f4f1ea',lowC:'@bottom',add:['towel']},
 sando:{is:'sando and shorts',up:'sando',low:'shorts',feet:'tsinelas',upC:'@top',lowC:'@bottom'},
 tee:{is:'T-shirt and jeans',up:'tee',low:'pants',feet:'sneaker',upC:'@top',lowC:'#3f5679'},
 tee_shorts:{is:'T-shirt and shorts',up:'tee',low:'shorts',feet:'sneaker',upC:'@top',lowC:'@bottom'},
 polo:{is:'polo and trousers',up:'polo',low:'pants',feet:'leather',upC:'@top',lowC:'@bottom',add:['belt']},
 blouse:{is:'blouse and jeans',up:'blouse',low:'pants',feet:'sandals',upC:'@top',lowC:'#3f5679'},
 skirt:{is:'blouse and skirt',up:'blouse',low:'skirt',feet:'sandals',upC:'@top',lowC:'@bottom'},
 longskirt:{is:'blouse and long skirt',up:'blouse',low:'longskirt',feet:'sandals',upC:'@top',lowC:'@bottom'},
 dress:{is:'dress',full:'dress',feet:'sandals',fullC:'@top'},
 jacket:{is:'jacket over everyday clothes',up:'tee',low:'pants',feet:'sneaker',over:'jacket',upC:'#f1eee6',lowC:'#3f5679',overC:'@top'},
 raincoat:{is:'raincoat and boots',full:'raincoat',low:'pants',feet:'boots',hat:'hood',fullC:'#f2c430',hatC:'#f2c430',lowC:'@bottom'},
 pajama:{is:'sleepwear',up:'button',low:'pants',feet:'bare',upC:'@top',lowC:'@top',print:'dots'},
 sleep_shirt:{is:'sleepwear',up:'tee',low:'shorts',feet:'bare',upC:'@top',lowC:'@bottom',print:'dots'},
 beach_m:{is:'beach clothes',up:'sando',low:'shorts',feet:'tsinelas',upC:'@top',lowC:'#2f9fb5',print:'stripes'},
 beach_f:{is:'beach clothes',full:'dress',feet:'tsinelas',hat:'straw',fullC:'@top',print:'floral'},
 gym:{is:'sports clothes',up:'jersey',low:'shorts',feet:'sneaker',upC:'@top',lowC:'@top',print:'number'},
 gym_f:{is:'sports clothes',up:'tee',low:'pants',feet:'sneaker',upC:'@top',lowC:'#33363f'},
 // school
 uniform_m:{is:'school uniform',up:'polo',low:'pants',feet:'school',upC:'#fbfaf5',lowC:'@school',add:['patch','belt','idlace']},
 uniform_boy:{is:'school uniform',up:'polo',low:'shorts',feet:'school',upC:'#fbfaf5',lowC:'@school',add:['patch','belt']},
 uniform_f:{is:'school uniform',up:'blouse',low:'skirt',feet:'school',upC:'#fbfaf5',lowC:'@school',add:['ribbon','patch','idlace'],pleats:1},
 uniform_girl:{is:'school uniform',up:'blouse',low:'skirt',feet:'school',upC:'#fbfaf5',lowC:'@school',add:['ribbon','patch','straps'],pleats:1},
 pe:{is:'PE uniform',up:'tee',low:'pants',feet:'sneaker',upC:'#fbfaf5',lowC:'@school',trim:'@school',add:['patch'],print:'none'},
 toga:{is:'graduation toga',full:'toga',low:'pants',feet:'leather',hat:'gradcap',fullC:'@school',hatC:'@school',lowC:'#2b2b33',add:['stole'],addC:'#f2c94c'},
 // dressed up
 sunday_m:{is:'Sunday best',up:'polo',low:'pants',feet:'leather',upC:'@top',lowC:'#3b3f4c',add:['belt'],print:'none'},
 sunday_f:{is:'Sunday best',full:'dress',feet:'heels',fullC:'@top'},
 formal_m:{is:'barong Tagalog',up:'barong',low:'pants',feet:'leather',upC:'#f3ead2',lowC:'#22242c'},
 formal_f:{is:'Filipiniana',full:'gown',up:'butterfly',feet:'heels',fullC:'@top',upC:'@top'},
 party_f:{is:'party dress',full:'dress',feet:'heels',fullC:'@top',add:['corsage']},
 mourning_m:{is:'mourning clothes',up:'button',low:'pants',feet:'leather',upC:'#f6f4ee',lowC:'#22242c',add:['armband']},
 mourning_f:{is:'mourning clothes',full:'dress',feet:'heels',fullC:'#2a2a31'},
 bride:{is:'wedding gown',full:'gown',feet:'heels',hat:'veil',fullC:'#fbf8f1',hatC:'#ffffff'},
 groom:{is:'wedding barong',up:'barong',low:'pants',feet:'leather',upC:'#f8f1dc',lowC:'#1d1f27',add:['corsage']},
 interview_m:{is:'interview clothes',up:'button',low:'pants',feet:'leather',upC:'#eef2f7',lowC:'#2b3040',add:['tie','belt']},
 interview_f:{is:'interview clothes',up:'blouse',low:'skirt',over:'suit',feet:'heels',upC:'#fbfaf5',lowC:'#2b3040',overC:'#2b3040'},
 suit:{is:'suit and tie',up:'button',low:'pants',over:'suit',feet:'leather',upC:'#f7f7f5',lowC:'#2a3142',overC:'#2a3142',add:['tie']},
 patient:{is:'hospital gown',full:'patient',feet:'bare',fullC:'#cfe6ea'},
 // work
 priest:{is:'black clerical shirt with Roman collar',up:'button',low:'pants',feet:'leather',upC:'#24242a',lowC:'#1d1d22',add:['roman','belt']},
 sutana:{is:'sutana with Roman collar',full:'cassock',feet:'leather',fullC:'#24242a',add:['roman','rosary']},
 vestments:{is:'Mass vestments',full:'alb',feet:'leather',fullC:'#fbf8ef',add:['roman','stole'],addC:'@feast'},
 nun:{is:'nun\'s habit',full:'habit',feet:'leather',hat:'veil',fullC:'#e9e6df',hatC:'#33343c',add:['rosary']},
 sakristan:{is:'altar server robe',full:'alb',feet:'leather',fullC:'#fbf8ef',add:['sash'],addC:'#c0392b'},
 teacher_m:{is:'teacher\'s polo and slacks',up:'polo',low:'pants',feet:'leather',upC:'#8fb3cf',lowC:'#3b3f4c',add:['belt','idlace']},
 teacher_f:{is:'teacher\'s blouse, skirt and cardigan',up:'blouse',low:'skirt',over:'cardigan',feet:'heels',upC:'#fbf6ea',lowC:'#4a4360',overC:'@top',add:['idlace']},
 farmer:{is:'farm clothes and salakot',up:'button',low:'pants',feet:'boots',hat:'salakot',upC:'@top',lowC:'#6b5a42',print:'checks',add:['towel'],roll:1},
 fisherman:{is:'fishing clothes',up:'button',low:'shorts',feet:'tsinelas',hat:'straw',upC:'@top',lowC:'#5a6470',roll:1},
 vendor_m:{is:'vendor\'s apron and towel',up:'tee',low:'shorts',over:'apron',feet:'tsinelas',upC:'@top',lowC:'#4d5262',overC:'#e9dfc8',add:['towel']},
 vendor_f:{is:'vendor\'s apron',up:'blouse',low:'pants',over:'apron',feet:'tsinelas',upC:'@top',lowC:'#4d5262',overC:'#e9dfc8'},
 doctor:{is:'white coat and stethoscope',up:'button',low:'pants',over:'labcoat',feet:'leather',upC:'#9cc3dd',lowC:'#3b3f4c',overC:'#fdfdfb',add:['steth','idlace']},
 nurse:{is:'nurse scrubs',up:'scrubs',low:'pants',feet:'sneaker',upC:'#6fb7b4',lowC:'#6fb7b4',add:['idlace','steth']},
 police:{is:'police uniform',up:'button',low:'pants',feet:'boots',hat:'police',upC:'#3d5a80',lowC:'#1f2a40',hatC:'#1f2a40',add:['badge','belt','epaulet'],short:1},
 guard:{is:'security guard uniform',up:'button',low:'pants',feet:'boots',hat:'guard',upC:'#f4f4f0',lowC:'#20304f',hatC:'#20304f',add:['badge','belt','epaulet'],short:1},
 soldier:{is:'army uniform',up:'button',low:'pants',feet:'boots',hat:'cap',upC:'#6f7a4c',lowC:'#6f7a4c',hatC:'#5f6a40',print:'camo',add:['belt']},
 tanod:{is:'barangay tanod vest',up:'tee',low:'pants',over:'vest',feet:'sneaker',hat:'cap',upC:'#3f4757',lowC:'#3f4757',overC:'#e8772e',hatC:'#e8772e',overText:'TANOD'},
 firefighter:{is:'firefighter gear',up:'button',low:'pants',feet:'boots',hat:'helmet',upC:'#c9a34a',lowC:'#c9a34a',hatC:'#c0392b',add:['belt','reflect']},
 construction:{is:'hard hat and work vest',up:'tee',low:'pants',over:'vest',feet:'boots',hat:'hard',upC:'@top',lowC:'#4a5568',overC:'#f0a63a',hatC:'#f2c430'},
 engineer:{is:'hard hat and polo',up:'polo',low:'pants',over:'vest',feet:'boots',hat:'hard',upC:'#eef2f7',lowC:'#4a5568',overC:'#f0a63a',hatC:'#fbfaf5'},
 driver:{is:'driver\'s shirt, cap and towel',up:'polo',low:'pants',feet:'tsinelas',hat:'cap',upC:'@top',lowC:'#4d5262',hatC:'#a83246',add:['towel']},
 rider:{is:'delivery rider jacket and helmet',up:'tee',low:'pants',over:'jacket',feet:'sneaker',hat:'helmet',upC:'#f1eee6',lowC:'#33363f',overC:'#2f9e62',hatC:'#2f9e62'},
 office_m:{is:'office clothes',up:'button',low:'pants',feet:'leather',upC:'@top',lowC:'#2b3040',add:['belt','idlace','tie']},
 office_f:{is:'office clothes',up:'blouse',low:'skirt',over:'suit',feet:'heels',upC:'#fbfaf5',lowC:'#2b3040',overC:'@top',add:['idlace']},
 agent:{is:'call centre clothes and headset',up:'polo',low:'pants',feet:'sneaker',upC:'@top',lowC:'#3f5679',add:['headset','idlace']},
 cook:{is:'cook\'s whites and hat',up:'button',low:'pants',over:'apron',feet:'sneaker',hat:'chef',upC:'#fbfaf5',lowC:'#3b3f4c',overC:'#fdfdfb'},
 barista:{is:'barista\'s polo and apron',up:'polo',low:'pants',over:'apron',feet:'sneaker',upC:'#2f2a2a',lowC:'#3f4a5c',overC:'#6b4a35'},
 waiter:{is:'waiter\'s uniform',up:'button',low:'pants',over:'apron',feet:'leather',upC:'#fbfaf5',lowC:'#22242c',overC:'#22242c',add:['bow']},
 maid:{is:'kasambahay uniform',full:'dress',over:'apron',feet:'tsinelas',fullC:'#7fa8c9',overC:'#fdfdfb'},
 mechanic:{is:'mechanic\'s coveralls',up:'button',low:'pants',feet:'boots',upC:'#3f5f86',lowC:'#3f5f86',add:['patch','towel'],short:1},
 seaman:{is:'seafarer\'s white uniform',up:'button',low:'pants',feet:'leather',hat:'police',upC:'#fbfaf5',lowC:'#fbfaf5',hatC:'#fbfaf5',add:['epaulet','tie'],short:1},
 kapitan:{is:'polo barong',up:'barong',low:'pants',feet:'leather',upC:'#f3ead2',lowC:'#3b3f4c',short:1},
 judge:{is:'judge\'s robe',full:'toga',low:'pants',feet:'leather',fullC:'#1f1f26',lowC:'#1f1f26',add:['tie']},
 athlete:{is:'team jersey',up:'jersey',low:'shorts',feet:'sneaker',upC:'@top',lowC:'@top',print:'number'}
};
// names from older stories keep working
const OLD={polo:'polo',shirt:'tee',dress:'dress',skirt:'skirt',barong:'formal_m'};

const HOME=['house','kubo','sala','kitchen','bedroom'],SCHOOL=['classroom','school'],CHURCH=['church','altar'],OUT=['park','jeep_road','doorstep','port','terminal','house','kubo','school','street','city','store','market','farm','beach','church','jeepney','court','cemetery'];
// job: [what a man wears, what a woman wears, the places where they are at work]. '*' = wears it everywhere but home
const JOB={
 student:['uniform','uniform',SCHOOL],teacher:['teacher_m','teacher_f',SCHOOL],principal:['formal_m','teacher_f',SCHOOL],
 priest:['priest','nun',['*']],nun:['nun','nun',['*','home']],sakristan:['sakristan','sakristan',CHURCH],
 farmer:['farmer','farmer',['farm','kubo']],fisherman:['fisherman','fisherman',['beach','port']],
 vendor:['vendor_m','vendor_f',['market','store','street','terminal','beach']],doctor:['doctor','doctor',['hospital']],nurse:['nurse','nurse',['hospital']],
 police:['police','police',['*']],guard:['guard','guard',['*']],soldier:['soldier','soldier',['*']],tanod:['tanod','tanod',['street','store','court','house','kubo']],firefighter:['firefighter','firefighter',['*']],
 construction:['construction','construction',['*']],engineer:['engineer','engineer',['*']],driver:['driver','driver',['jeepney','jeep_in','jeep_drive','jeep_road','terminal','street','city','port']],rider:['rider','rider',['*']],
 office:['office_m','office_f',['office','city']],agent:['agent','agent',['office','city']],lawyer:['suit','office_f',['office','city','stage']],boss:['suit','office_f',['*']],
 cook:['cook','cook',['restaurant','kitchen']],waiter:['waiter','waiter',['restaurant','cafe']],barista:['barista','barista',['cafe']],maid:['maid','maid',HOME],mechanic:['mechanic','mechanic',['street','terminal','plain']],
 seaman:['seaman','seaman',['port']],kapitan:['kapitan','office_f',['*']],judge:['judge','judge',['office','stage']],athlete:['athlete','athlete',['court']]
};
// what the occasion asks of everyone who has no special part in it: [man, woman]
const EVENT={
 mass:['sunday_m','sunday_f'],wedding:['formal_m','formal_f'],funeral:['mourning_m','mourning_f'],graduation:['formal_m','sunday_f'],
 baptism:['sunday_m','sunday_f'],birthday:['polo','party_f'],party:['polo','party_f'],christmas:['sunday_m','sunday_f'],fiesta:['polo','dress'],
 ceremony:['formal_m','formal_f'],interview:['interview_m','interview_f'],pe:['pe','pe'],exercise:['gym','gym_f'],swimming:['beach_m','beach_f'],
 sleep:['pajama','pajama'],sick:['pajama','pajama'],work:null,home:null
};
const FEMALE=['long','bob','ponytail','bun','pigtails','wavy','bangs','braids'];
const sexOf=c=>c.sex||(FEMALE.includes(c.hair)||['dress','skirt'].includes(c.outfit)?'f':'m');
const ageOf=c=>c.age||((c.size||1)<.8?'child':'adult');
const SIZE_BY_AGE={toddler:.56,child:.72,teen:.9,adult:1,elder:.94};
const sizeOf=c=>c.size||(c.age?SIZE_BY_AGE[c.age]:1);
// a cast member described by age or job is dressed by the story; one with only the old fields keeps one outfit
const dressed=c=>!!(c.age||c.job);
const schoolWear=c=>{const a=ageOf(c),f=sexOf(c)=='f',kid=a=='child'||a=='toddler';return f?(kid?'uniform_girl':'uniform_f'):(kid?'uniform_boy':'uniform_m')};
const homeWear=c=>{const a=ageOf(c),f=sexOf(c)=='f';return a=='elder'?(f?'duster':'lolo_home'):a=='adult'?(f?'home_mom':'home_m'):(f?'home_f':'home_m')};
const outWear=c=>{const a=ageOf(c),f=sexOf(c)=='f';if(c.outfit&&c.outfit!='uniform')return OLD[c.outfit]||c.outfit;
 return a=='elder'?(f?'longskirt':'polo'):a=='adult'?(f?'blouse':'polo'):a=='teen'?(f?'blouse':'tee'):(f?'dress':'tee_shorts')};
const jobWear=c=>{const j=JOB[c.job];if(!j)return null;return c.job=='student'?schoolWear(c):j[sexOf(c)=='f'?1:0]};

/* The outfit a scene asks for: {wear, why, firm}. firm=false means "whatever they already have on" (a street, a jeepney). */
function wants(c,s,p){
 const i=sexOf(c)=='f'?1:0,j=JOB[c.job],at=j?j[2]:[],ev=s.event,pl=s.place||'plain',home=HOME.includes(pl);
 const own=c.outfits||{};for(const k of[ev,pl,home?'home':SCHOOL.includes(pl)?'school':null])if(k&&own[k])return{wear:own[k],why:`their own clothes for "${k}"`,firm:1};
 const working=j&&(at.includes(pl)||(at.includes('*')&&!home)||(at.includes('home')&&home));
 if(ev&&ev!='work'&&ev!='home'){
  if(c.job=='priest'&&['mass','wedding','funeral','baptism','ceremony'].includes(ev))return{wear:'vestments',why:`leading the ${ev}`,firm:1};
  if(['nun','sakristan'].includes(c.job)&&CHURCH.includes(pl))return{wear:jobWear(c),why:'serving in church',firm:1};
  if(ev=='graduation'&&c.job=='student')return{wear:'toga',why:'graduating',firm:1};
  if(ev=='sleep'||ev=='sick')return{wear:pl=='hospital'?'patient':ageOf(c)=='child'||i==0?'sleep_shirt':'pajama',why:ev=='sick'?'sick in bed':'asleep',firm:1};
  if(ev=='pe'&&c.job!='student')return{wear:jobWear(c)||'gym',why:'PE class',firm:1};
  if(working&&!['student','boss','teacher','principal','kapitan'].includes(c.job))return{wear:jobWear(c),why:`working as ${c.job}`,firm:1};
  if(EVENT[ev]){const w=EVENT[ev][i];return{wear:w=='formal_f'&&ageOf(c)=='child'?'party_f':w,why:`dressed for the ${ev}`,firm:1}}
 }
 if(ev=='home')return{wear:homeWear(c),why:'at home',firm:1};
 if(ev=='work'&&j)return{wear:jobWear(c),why:`working as ${c.job}`,firm:1};
 if(CHURCH.includes(pl)&&c.job=='priest')return pl=='altar'?{wear:'sutana',why:'in his church',firm:1}:{wear:'priest',why:'on duty',firm:1};
 if(working)return{wear:jobWear(c),why:c.job=='student'?'at school':`working as ${c.job}`,firm:1};
 if(pl=='bedroom'&&(s.time=='night'||p.pose=='lie'))return{wear:i&&ageOf(c)!='child'?'pajama':'sleep_shirt',why:'bedtime',firm:1};
 if(home)return{wear:homeWear(c),why:'at home',firm:1};
 if(pl=='hospital'&&p.pose=='lie')return{wear:'patient',why:'a patient',firm:1};
 if(CHURCH.includes(pl))return{wear:EVENT.mass[i],why:'at church',firm:1};
 if(pl=='beach')return{wear:EVENT.swimming[i],why:'at the beach',firm:1};
 if(pl=='court')return{wear:EVENT.exercise[i],why:'playing at the court',firm:1};
 if(pl=='stage')return{wear:EVENT.ceremony[i],why:'on stage',firm:1};
 if(s.time=='rain'&&OUT.includes(pl)&&!c.outfit)return{wear:'jacket',why:'out in the rain',firm:0};
 return{wear:outWear(c),why:'everyday clothes',firm:0};
}
/* Dress the whole story once. On the way somewhere people keep what they have on: a pupil in a jeepney after class is still in
   uniform, and one walking to school in scene 1 already is. A time jump ("fade") lets them change. */
function dressAll(story){
 for(const id in story.cast){const c=story.cast[id],S=story.scenes.map((s,i)=>({s,i,p:(s.people||[]).find(p=>p.id==id)})).filter(x=>x.p);
  S.forEach(x=>{const p=x.p;
   if(p.wear)x.r={wear:p.wear,why:p.why||'set in the scene',firm:1,own:1};
   else if(!dressed(c)){x.r={wear:c.outfit=='uniform'?schoolWear(c):OLD[c.outfit]||c.outfit||'polo',why:'one outfit for the whole story',firm:1,fixed:1}}
   else x.r=wants(c,x.s,p)});
  S.forEach((x,k)=>{if(x.r.firm)return;const a=S[k-1],b=S[k+1];
   const keep=y=>y&&y.r&&y.r.firm&&!/^(home|pajama|sleep|lolo_home|duster|patient|beach|gym)/.test(typeof y.r.wear=='string'?y.r.wear:'');
   if(a&&!x.s.fade&&(keep(a)||a.r.kept))x.r={wear:a.r.wear,why:'still in the same clothes',firm:1,kept:1};
   else if(b&&!b.s.fade&&keep(b)&&!b.r.own)x.r={wear:b.r.wear,why:'already dressed for where they are going',firm:1}});
  S.forEach(x=>{x.p._wear=x.r})}
}
/* the garments with this person's colours filled in */
function outfitOf(c,p,story){
 let w=(p._wear||{}).wear||p.wear||OLD[c.outfit]||c.outfit||'polo',more={};
 if(typeof w=='object'){more=w;w=w.outfit||outWear(c)}
 const g={...(WEAR[OLD[w]||w]||WEAR.polo),...more};
 const ch=ageOf(c)=='child'||ageOf(c)=='toddler';if(ch&&g.low=='pants'&&OLD[c.outfit]&&!dressed(c))g.low='shorts';
 const own={'@top':more.top||c.top||'#2272b4','@bottom':more.bottom||c.bottom||'#4a5064','@school':story.school||'#23407a','@feast':story.feast||'#2f8f5b'};
 for(const k in g)if(own[g[k]])g[k]=own[g[k]];
 if(more.top){if(g.up)g.upC=more.top;if(g.full)g.fullC=more.top}
 if(more.bottom&&g.low)g.lowC=more.bottom;
 if(!dressed(c)&&!p.wear&&c.bottom&&g.low)g.lowC=c.bottom;
 if(c.shoes)g.shoeC=c.shoes;
 if(c.apron&&!g.over){g.over='apron';g.overC=c.apron===true?'#fff':c.apron}
 if(!g.print&&['tee','tee_shorts','dress'].includes(OLD[w]||w)&&!c.plain)g.print=(ch?['stripes','star','dots','none']:ageOf(c)=='teen'?['none','stripes','star','none']:sexOf(c)=='f'?['none','floral','dots']:['none','stripes','none'])[hash((c.id||'')+'p')%(ch||ageOf(c)=='teen'?4:3)];
 if(c.print&&/home|tee|everyday|dress|sando|jacket/i.test(g.is))g.print=c.print;
 return g;
}

/* things.js: objects people hold, use or stand beside */
const PROP={ // drawn around 0,0 = centre bottom, about 110 wide
bag:c=>R(-20,-150,40,30,'none',6,'stroke-width="9"')+R(-55,-125,110,125,c||'#a8561f',8),
sack:c=>P('M-55 -110Q-70 -10 -50 0H50Q70 -10 55 -110Q0 -92 -55 -110z',c||'#f0e5cb'),
box:c=>R(-60,-90,120,90,c||'#c79257',3)+R(-13,-90,26,90,'#e3bd86'),
food:c=>P('M-62 -40H62Q50 0 0 0Q-50 0 -62 -40z',c||'#e0402f')+P('M-54 -42Q-45 -78 0 -80Q45 -78 54 -42z','#f2c65a')+P('M-34 -52q14 -18 28 0t28 0M-20 -64q12 -12 24 0t20 2','none','stroke="#c98a22" stroke-width="4"')+C(20,-62,6,'#6fb04f')+C(-22,-60,6,'#e8772e'),
baon:c=>R(-62,-68,124,68,c||'#e8d15a',8)+R(-68,-84,136,24,'#e0402f',6)+R(-40,-44,20,14,'#4fae4a')+R(18,-30,22,14,'#e8772e'),
gift:c=>R(-55,-90,110,90,c||'#d8508a',4)+R(-10,-90,20,90,'#f7e08a')+P('M0 -90Q-45 -130 -38 -95zM0 -90Q45 -130 38 -95z','#f7e08a'),
phone:c=>R(-24,-88,48,88,c||'#22262e',9)+R(-18,-78,36,62,'#8fd0ea',3),
money:c=>[-12,0,12].map(a=>`<g transform="rotate(${a})">${R(-48,-56,96,48,c||'#7fbf7a',4)}${C(0,-32,13,'#d6efcf')}</g>`).join(''),
letter:c=>R(-55,-76,110,76,c||'#fff',4)+P('M-55 -76L0 -32L55 -76','none'),
book:c=>R(-46,-100,92,100,c||'#3f6fb5',5)+R(-28,-80,56,20,'#fff',3),
flowers:c=>P('M-34 -70L0 0L34 -70z','#7fbf7a')+[[-28,-84],[0,-100],[28,-84],[-10,-74],[14,-72]].map(p=>C(p[0],p[1],17,c||'#e5557c')+C(p[0],p[1],5,'#f7e08a')).join(''),
cake:c=>R(-60,-62,120,62,c||'#f6c6d6',8)+R(-60,-40,120,12,'#fff')+R(-4,-92,8,30,'#4aa3d8')+E(0,-100,6,10,'#f2c23a'),
cup:c=>P('M-28 -62H28L20 0H-20z',c||'#fff')+P('M28 -50q26 4 -4 32','none'),
laptop:c=>R(-60,-88,120,74,c||'#3b4451',6)+R(-50,-79,100,55,'#8fd0ea')+R(-76,-14,152,14,'#9aa4b0',5),
diploma:c=>R(-60,-44,120,32,c||'#fbf3dc',14)+R(-9,-48,18,40,'#d8372f',3),
key:c=>C(-30,-24,20,c||'#f2c23a')+C(-30,-24,7,'#fff')+P('M-10 -24H50V-6M32 -24V-8','none','stroke-width="9"'),
heart:c=>P('M0 0Q-72 -52 -50 -88Q-22 -114 0 -78Q22 -114 50 -88Q72 -52 0 0z',c||'#e0405a'),
table:c=>R(-150,-130,300,24,c||'#a7774a',6)+R(-130,-106,20,106,'#7a5233')+R(110,-106,20,106,'#7a5233'),
umbrella:c=>P('M0 26V-330','none','stroke-width="15"')+P('M0 26V-330','none','style="stroke:#c9ced6;stroke-width:7"')+P('M-200 -300Q-190 -470 0 -480Q190 -470 200 -300Q150 -330 100 -300Q50 -330 0 -300Q-50 -330 -100 -300Q-150 -330 -200 -300z',c||'#d8372f')+P('M-100 -300Q-80 -430 0 -480Q80 -430 100 -300M0 -480V-496','none'),
umbrella_closed:c=>P('M0 -150V-172Q0 -190 16 -186','none','stroke-width="9"')+P('M-15 -148H15L4 -10L0 0L-4 -10z',c||'#d8372f')+R(-13,-116,26,9,'#fff',3),
// drawn at real size: an adult is 560 tall = 165 cm, so 1 cm = 3.4 units
cane:c=>P('M0 0V-250Q0 -286 -30 -280','none',`style="stroke:${INK};stroke-width:15"`)+P('M0 0V-250Q0 -286 -30 -280','none',`style="stroke:${c||'#8a5a34'};stroke-width:8"`),
broom:c=>P('M-34 0L-14 -120H14L34 0Q0 10 -34 0z',c||'#c9a34a')+ln('M-18 -6L-6 -110M0 -2V-110M18 -6L6 -110','#8f6d28',3)+R(-8,-300,16,184,'#b5532f',5)+R(-15,-128,30,14,'#d8372f',3),
backpack:c=>R(-58,-150,116,150,c||'#3f6fb5',26)+R(-40,-72,80,56,shade(c||'#3f6fb5',-.15),10)+P('M-18 -150q18 -26 36 0','none'),
basket:c=>P('M-62 -120Q0 -200 62 -120','none','stroke-width="8"')+P('M-70 -84H70L54 0H-54z',c||'#c9985a')+ln('M-64 -56H64M-60 -28H60M-34 -82L-28 -2M0 -82V-2M34 -82L28 -2','#8f6330',3)+[-44,-14,18,46].map((x,i)=>C(x,-90,17,['#e0402f','#f2c23a','#6fb04f','#e8772e'][i])).join(''),
fish:c=>P('M-64 -26Q-20 -62 40 -30L72 -54V-2L40 -24Q-20 8 -64 -26z',c||'#8fb3c4')+C(-42,-30,4,INK),
plate:c=>E(0,-8,66,13,c||'#fff')+P('M-36 -14Q-30 -46 0 -46Q30 -46 36 -14z','#fdfaf0')+P('M14 -16Q30 -38 52 -18z','#b5532f'),
pot:c=>R(-64,-78,128,78,c||'#9aa4b0',12)+R(-70,-92,140,16,'#c8d0d8',7)+C(0,-98,8,'#3b4451')+P('M-64 -52h-20M64 -52h20','none','stroke-width="9"'),
bottle:c=>P('M-16 0V-58Q-16 -72 -7 -78V-100H7V-78Q16 -72 16 -58V0z',c||'#8fd0ea')+R(-9,-110,18,12,'#3466b0',3),
medicine:c=>R(-24,-60,48,60,c||'#f0a63a',7)+R(-28,-78,56,20,'#fff',5)+R(-24,-44,48,26,'#fff'),
candle:c=>R(-11,-92,22,92,c||'#fbf3dc',4)+P('M0 -92v-9','none')+P('M0 -136Q18 -112 0 -100Q-18 -112 0 -136z','#f6b73c'),
bible:c=>R(-46,-104,92,104,c||'#5a2a2a',5)+P('M0 -82V-28M-18 -64H18','none','style="stroke:#f2c94c;stroke-width:8"'),
trophy:c=>P('M-36 -128H36Q34 -62 0 -58Q-34 -62 -36 -128z',c||'#f2c94c')+P('M-36 -116Q-68 -110 -34 -76M36 -116Q68 -110 34 -76','none','stroke-width="6"')+R(-8,-60,16,28,c||'#f2c94c')+R(-32,-32,64,32,'#7a4a2b',4),
medal:c=>P('M-24 -110L0 -46L24 -110z','#c0392b')+C(0,-30,30,c||'#f2c94c'),
mic:c=>R(-9,-74,18,74,c||'#3b4451',6)+C(0,-88,22,'#c8d0d8'),
ball:c=>C(0,-42,42,c||'#e8772e')+P('M-42 -42H42M0 -84V0M-30 -72Q0 -42 -30 -12M30 -72Q0 -42 30 -12','none','stroke-width="4"'),
guitar:c=>R(-9,-330,18,190,'#5c3720',3)+R(-17,-352,34,34,'#7a4a2b',4)+P('M0 -170Q50 -170 42 -122Q74 -96 66 -50Q54 0 0 0Q-54 0 -66 -50Q-74 -96 -42 -122Q-50 -170 0 -170z',c||'#c9803c')+C(0,-92,20,'#3a2418'),
notebook:c=>R(-40,-94,80,94,c||'#e5b437',4)+R(-24,-76,48,20,'#fff',2),
paper:c=>R(-42,-104,84,104,c||'#fff',2)+ln('M-28 -84H28M-28 -66H28M-28 -48H28M-28 -30H6','#8a94a0',4),
sign:c=>R(-7,-200,14,200,'#8a5a34')+R(-110,-300,220,110,c||'#fff',6),
stool:c=>R(-56,-140,112,20,c||'#e0402f',6)+P('M-44 -120L-54 0M44 -120L54 0M-49 -56H49','none','stroke-width="11"'),
bench:c=>{const w=c||'#a7774a',d=shade(w,-.25);return[-196,180].map(x=>R(x,-268,16,268,d)).join('')+R(-236,-276,472,30,w,6)+R(-236,-234,472,30,w,6)+R(-236,-192,472,30,w,6)+R(-242,-114,484,24,w,6)+R(-206,-90,18,90,d)+R(188,-90,18,90,d)},
camera:(c,p)=>(p&&p.strap?ln('M-60 -66L-40 -150M60 -66L40 -150',INK,13)+ln('M-60 -66L-40 -150M60 -66L40 -150','#c0392b',6):'')+P('M-26 -84L-16 -104H16L26 -84z',c||'#2b2f38')+R(-64,-86,128,86,c||'#2b2f38',12)+R(-64,-86,30,86,shade(c||'#2b2f38',.14),10)+R(-56,-95,20,11,'#d8372f',4)+R(36,-76,18,10,'#8a94a0',2)+C(8,-40,36,'#4a505c')+C(8,-40,25,'#171a20')+C(8,-40,14,'#3f6fb5')+C(1,-47,5,'#fff','stroke="none"'),
meal:c=>E(0,-8,72,14,c||'#fff')+P('M-52 -15Q-50 -50 -22 -52Q6 -50 8 -15z','#fffdf4')+P('M0 -15Q4 -44 30 -42Q56 -38 56 -15z','#a8481f')+C(24,-28,7,'#d9772f','stroke="none"')+C(40,-24,6,'#d9772f','stroke="none"')+P('M-8 -15Q2 -32 14 -15z','#5aa04a'),
spoon:c=>R(-3,-50,6,50,c||'#d5dbe1',3)+E(0,-58,10,14,c||'#d5dbe1'),
bed:c=>R(-320,-250,26,250,'#7a4a2b',8)+R(-300,-128,600,70,'#fff',14)+R(-196,-140,496,86,c||'#c65b6b',16)+R(-290,-168,130,52,'#fff',22)+R(284,-160,26,160,'#7a4a2b',8)+R(-300,-58,600,22,'#8a5a34'),
hospital_bed:c=>R(-320,-240,16,240,'#9fb0b8',6)+R(-300,-130,600,66,'#fff',12)+R(-180,-140,470,80,c||'#7cc0b8',14)+R(-290,-170,126,50,'#fff',22)+R(300,-190,16,190,'#9fb0b8',6)+P('M260 -64V0M-250 -64V0','none','stroke-width="9"'),
wheelchair:c=>R(-60,-270,24,170,c||'#3f6fb5',6)+R(-60,-140,140,26,c||'#3f6fb5',6)+C(-20,-80,78,'none')+C(-20,-80,62,'none')+C(76,-22,22,'none')+P('M70 -114L88 -40H118','none'),
coffin:c=>P('M-280 -130H280L250 -40H-250z',c||'#f4efe2')+P('M-280 -130Q0 -210 280 -130z',shade(c||'#f4efe2',-.08))+R(-200,-40,400,40,'#c9a34a',4)+[-150,0,150].map(x=>R(x-28,-94,56,10,'#c9a34a',5)).join(''),
dog:c=>P('M-70 -96Q-92 -150 -104 -128','none','stroke-width="13"')+R(-72,-112,120,62,c||'#c98a4b',28)+[-58,-34,18,38].map(x=>R(x-8,-62,17,62,c||'#c98a4b',6)).join('')+C(62,-128,36,c||'#c98a4b')+P('M36 -152L30 -112L52 -128zM80 -160L96 -128L76 -138z',shade(c||'#c98a4b',-.3))+E(84,-118,20,14,shade(c||'#c98a4b',.35))+C(98,-124,6,INK)+C(68,-136,5,INK),
cat:c=>P('M-44 -40Q-84 -70 -60 -112','none','stroke-width="12"')+E(-10,-40,44,38,c||'#d9a25a')+C(30,-84,30,c||'#d9a25a')+P('M8 -102L10 -132L30 -112zM52 -102L54 -132L34 -114z',c||'#d9a25a')+C(22,-86,4,INK)+C(42,-86,4,INK)+ln('M28 -74q4 5 8 0',INK,3),
chicken:c=>P('M-52 -52Q-86 -92 -56 -104Q-40 -70 -10 -72Q20 -118 40 -104Q54 -90 38 -70Q40 -24 -4 -22Q-44 -24 -52 -52z',c||'#fff')+P('M26 -106q6 -20 14 -6q12 -10 8 8z','#e0402f')+P('M50 -92l16 6l-16 6z','#f2c23a')+C(38,-92,3.5,INK)+ln('M-10 -22V0M8 -22V0','#e8a23a',5),
carabao:c=>R(-190,-250,330,150,c||'#5f5b5e',66)+[-160,-110,70,110].map(x=>R(x-20,-124,38,124,c||'#5f5b5e',10)).join('')+E(180,-222,62,50,c||'#5f5b5e')+E(216,-200,34,28,'#8a8488')+P('M150 -258Q110 -320 60 -300Q110 -290 132 -244zM196 -266Q246 -318 280 -286Q236 -290 214 -246z','#d9cdb5')+C(186,-232,6,INK)+C(224,-206,4,INK)+P('M-188 -210Q-226 -160 -206 -110','none','stroke-width="9"'),
bicycle:c=>C(-150,-92,88,'none','stroke-width="11"')+C(150,-92,88,'none','stroke-width="11"')+P('M-150 -92L-60 -240H100L10 -92zM-60 -240L10 -92M100 -240L150 -92M84 -290L100 -240M-76 -272L-60 -240','none',`style="stroke:${c||'#d8372f'};stroke-width:13"`)+R(-112,-286,70,15,'#22262e',7)+P('M50 -300H104','none','stroke-width="11"'),
motorcycle:c=>C(-160,-74,72,'#2a2422')+C(-160,-74,28,'#ccc')+C(170,-74,72,'#2a2422')+C(170,-74,28,'#ccc')+P('M-190 -160Q-80 -190 20 -160L100 -220H140L170 -100L60 -60H-110z',c||'#d8372f')+R(-170,-206,190,34,'#22262e',16)+P('M120 -220L86 -300','none','stroke-width="13"')+C(152,-206,20,'#fff3c4'),
tricycle:c=>C(-250,-66,62,'#2a2422')+C(-250,-66,24,'#ccc')+C(250,-66,62,'#2a2422')+C(250,-66,24,'#ccc')+P('M-290 -130H20L60 -180H230L250 -110H60L20 -60H-290z','#33363f')+R(-300,-400,300,300,c||'#3466b0',26)+R(-270,-370,240,110,'#bfe6f2',10)+R(-300,-210,300,26,'#f2c23a')+R(-316,-420,560,28,c||'#3466b0',12)+P('M236 -392V-250L250 -110M190 -260H262','none','stroke-width="11"')+R(110,-216,110,30,'#22262e',14)+C(262,-218,18,'#fff3c4')+T(-150,-136,40,'TODA','#fff',`stroke="${INK}" stroke-width="6" paint-order="stroke"`),
tv:c=>R(-120,-160,240,140,c||'#22262e',8)+R(-108,-148,216,116,'#8fd0ea',3)+R(-36,-20,72,20,'#22262e'),
fan:c=>R(-50,-14,100,14,'#dfe5ea',6)+R(-7,-160,14,150,'#dfe5ea')+C(0,-210,64,c||'#fff')+[0,120,240].map(a=>`<g transform="rotate(${a} 0 -210)">${E(0,-238,16,28,'#8fc4dd')}</g>`).join('')+C(0,-210,11,'#3b4451'),
parol:c=>P('M0 -230L32 -142L124 -142L50 -88L78 0L0 -54L-78 0L-50 -88L-124 -142L-32 -142z',c||'#e0402f')+C(0,-112,34,'#f2c94c')+ln('M0 -230V-262','#8a5a34',4)+[-1,1].map(k=>P(`M${k*78} 0l${k*4} 46M${k*78} 0l${k*18} 40M${k*78} 0l${-k*8} 42`,'none','style="stroke:#f2c94c;stroke-width:6"')).join(''),
balloons:c=>ln('M0 0Q-10 -90 -40 -170M0 0V-200M0 0Q12 -90 46 -176',INK,3)+E(-42,-212,34,42,c||'#e5557c')+E(4,-252,34,42,'#f2c94c')+E(48,-216,34,42,'#4aa3d8'),
bread:c=>P('M-62 0Q-76 -52 -40 -62Q-20 -74 0 -64Q20 -74 40 -62Q76 -52 62 0z',c||'#d99a4e')+ln('M-30 -52L-22 -30M0 -54V-30M30 -52L22 -30','#a86a2c',5),
milk:c=>P('M-30 -84H30V0H-30z','#fff')+P('M-30 -84L-16 -112H16L30 -84z',c||'#4aa3d8')+R(-16,-124,32,13,'#fff',2)+R(-30,-50,60,30,c||'#4aa3d8')+T(0,-29,15,'GATAS','#fff','stroke="none"'),
groceries:c=>G('translate(-22 -84) scale(.62)',PROP.bread())+G('translate(26 -62) scale(.9)',PROP.milk())+P('M-56 -96L-42 -86L-28 -96L-14 -86L0 -96L14 -86L28 -96L42 -86L56 -96V0H-56z',c||'#c99a62'),
shoes:c=>[-34,34].map(x=>G(`translate(${x} 0)`,P('M-26 -46Q-6 -52 6 -44Q14 -26 30 -20Q36 -14 34 -4H-28z',c||'#2a2224')+R(-29,-7,64,9,'#8a5a34',3)+ln('M-2 -38l10 6M4 -30l10 6','#fff',3.5))).join(''),
tsinelas:c=>[-32,32].map(x=>G(`translate(${x} 0)`,E(0,-9,30,10,c||'#3a7bbf')+ln('M-14 -12Q0 -36 18 -12M2 -28V-12',INK,5))).join(''),
shoebox:c=>R(-74,-58,148,58,c||'#c79257',3)+R(-80,-74,160,22,shade(c||'#c79257',-.12),3),
letter_open:(c,p)=>P('M-55 -76L0 -118L55 -76z',shade(c||'#ffffff',-.1))+G(`translate(0 ${n1(-58*((p||{}).u??1))})`,R(-44,-84,88,80,'#fffdf3',2)+ln('M-30 -68H30M-30 -54H30M-30 -40H12','#8a94a0',4))+P('M-55 -76L0 -34L55 -76V0H-55z',c||'#ffffff'),
photo:(c,p)=>R(-66,-158,132,158,c||'#8a5a34',5)+R(-52,-144,104,130,'#e9dcc0',2)+(p&&p.of?bust(p.of,-13,50,66,'happy'):C(0,-92,24,'#a86b3d')+P('M-38 -16Q-34 -62 0 -62Q34 -62 38 -16z','#3f6fb5')),
door:(c,p)=>doorway(p)+doorLeaf(p,0),
pencil:c=>P('M0 0L-9 -20V-92H9V-20z',c||'#f2c23a')+R(-9,-100,18,12,'#e5697c',3),
chair:c=>R(-50,-200,100,110,c||'#a7774a',8)+R(-58,-96,116,20,'#8a5a34',5)+R(-50,-76,14,76,'#7a5233')+R(36,-76,14,76,'#7a5233')
};
// SIZE brings the smaller drawings above up to real size
const SIZE={sack:2.1,box:1.35,bag:1.2,table:1.5,chair:1.35};
// how far below the hand an object hangs from a lowered arm, where a tall one is gripped, and how far below two hands its base is
const HANG={bag:138,umbrella_closed:158,backpack:150,basket:175,lantern:60,bottle:60,medicine:40,fish:50,balloons:0,mic:20},GRIP={phone:46,cane:206,broom:210,guitar:120,sign:120,candle:40,balloons:6},TALL={sack:104,basket:52,box:14,guitar:60,backpack:40,trophy:24,letter_open:34,photo:62};
const TOPS={shoebox:74,box:88,table:128,sack:104,gift:88};   // where "on" puts a second object
const prop=p=>`<g data-p="${esc(p.type||'svg')}" transform="scale(${p.svg?1:SIZE[p.type]||1})"><g ${SK}>${p.svg||PROP[p.type](p.color,p)}</g>${p.on?G(`translate(0 ${-(TOPS[p.type]||80)})`,prop(typeof p.on=='string'?{type:p.on}:p.on)):''}${p.label?T(0,p.type=='sack'?-42:-35,p.label.length>6?18:25,p.label,p.ink||INK):''}</g>`;
// a table that people sit behind, its top 220 above the floor: round in a cafe, long at home or in an eatery
const diningTable=round=>round?thin(E(0,0,70,13,'#3b2a20')+R(-9,-210,18,206,'#3b2a20')+R(-122,-222,244,20,'#7b4b2a',10)+E(0,-222,122,17,'#a86f42'))+G('translate(0 -218)',thin(R(-15,-40,30,40,'#f4ead6',3)+R(-10,-52,20,14,'#fff',2))):thin(R(-116,-206,15,206,'#7a5233')+R(101,-206,15,206,'#7a5233')+P('M-128 -232H128L142 -212H-142z','#e8b04a')+R(-142,-214,284,22,'#d3863a',3)+R(-9,-262,18,40,'#5c2a1a',4)+R(14,-254,17,32,'#f4ead6',4));
/* a door in a wall, 290 x 640. The way out is drawn behind people and the leaf in front, so someone can stand there as it opens */
const doorway=p=>`<g ${SK}>${R(-158,-656,316,656,'#7a5233',4)}${R(-140,-640,280,640,p&&p.time=='night'?'#1d2856':'#bfe3ef')}</g>`+(p&&p.time=='night'?C(70,-540,20,'#fdf3cf'):P('M-138 -130Q-40 -190 138 -140V-2H-138z','#8fbf86'));
const doorLeaf=(p,u)=>`<g transform="translate(-140 0) scale(${n1((1-.86*u)*100)/100} 1)" ${SK}>${R(0,-640,280,640,(p&&p.color)||'#9a653c',3)}${R(34,-600,212,240,shade((p&&p.color)||'#9a653c',.14),4)}${R(34,-320,212,280,shade((p&&p.color)||'#9a653c',.14),4)}${C(252,-330,11,'#f2c94c')}</g>`;

/* figure.js: draws one person. A pose is turned into a "rig" (plain numbers), rigs are blended so people move
   from one pose to the next, and the clothes from wardrobe.js are drawn over the rig. Feet are at 0,0; up is minus. */
const POSES=['stand','wave','point','give','hold','cheer','hips','think','cover','phone','pray','sit','desk','desk_sleep','lie',
 'kneel','mano','hug','crossed','facepalm','clap','salute','read','eat','drink','carry','reach','bow','sweep','write','drive','drive_hurt','slump','chest','knock','open','pat'];
const SEATED=['sit','desk','desk_sleep','drive','drive_hurt','slump'],WHEEL=-206,SEAT=-114;
/* Sitting is a state, not only a pose: whoever sits keeps sitting while they wave, point, drink or talk, until the story
   gives them a pose from STANDS or has them walk. "seated" is chair, desk, wheel or false. */
const STANDS=['stand','kneel','mano','bow','hug','lie','sweep','carry','knock','hips','salute'],SEATKIND=q=>/^(desk|desk_sleep|write)$/.test(q)?'desk':/^(drive|drive_hurt|slump)$/.test(q)?'wheel':q=='sit'?'chair':'',RESTING={chair:'sit',desk:'desk',wheel:'drive'};
function takeSeat(p,was,moved,asked){const k=SEATKIND(p.pose);
 if(asked===false){p.seated=false;if(k)p.pose='stand'}
 else if(asked){p.seated=k||(typeof asked=='string'?asked:was||'chair');if(STANDS.includes(p.pose))p.pose=RESTING[p.seated]}
 else p.seated=k||(moved||STANDS.includes(p.pose)?false:was||false)}
/* hip and shoulder height, head scale and height, half widths of shoulder waist hip, arm and leg thickness, arm bones */
const BODY={
 toddler:{hip:-112,sh:-290,hs:1.12,hy:-408,sw:58,ww:58,hw:56,aw:24,lw:27,ua:56,fa:54},
 child:{hip:-134,sh:-306,hs:1.06,hy:-420,sw:58,ww:52,hw:52,aw:22,lw:25,ua:62,fa:60},
 teen:{hip:-172,sh:-340,hs:.94,hy:-441,sw:62,ww:46,hw:47,aw:21,lw:25,ua:73,fa:70},
 adult:{hip:-184,sh:-356,hs:.88,hy:-451,sw:69,ww:53,hw:52,aw:24,lw:28,ua:78,fa:74},
 elder:{hip:-166,sh:-334,hs:.9,hy:-428,sw:63,ww:56,hw:54,aw:21,lw:25,ua:74,fa:70}
};
function bodyOf(c){const a=ageOf(c),b={...(BODY[a]||BODY.adult)};
 if(sexOf(c)=='f'&&a!='child'&&a!='toddler'){b.sw-=9;b.ww-=7;b.hw+=2;b.aw-=3;b.lw-=2}
 const w={slim:.88,big:1.26,strong:1.12}[c.build]||1;b.sw*=w>1?1+(w-1)*.6:w;b.ww*=c.build=='strong'?1.02:w;b.hw*=c.build=='strong'?1:w;b.aw*=w>1?1.12:.92;return b}
const facing=s=>s.face=='back'?0:Math.sign(+s.face||0);

/* ---------- pose -> numbers ---------- */
function rig(c,s,t,m){
 const B=bodyOf(c),d=facing(s),D=d||1,q=s.pose||'stand',A=B.ua+B.fa,br=Math.sin(t*2.2+m.seed)*2,elder=ageOf(c)=='elder';
 const r={hip:B.hip,hx:0,lean:elder?D*3:0,tilt:0,piv:0,headx:elder?D*6:0,heady:B.hy,seat:0,rot:0,desk:0,wheel:0};
 const leg=(k,kx,ky,fx,fy)=>{const n=k<0?'a':'b';r['k'+n+'x']=kx;r['k'+n+'y']=ky;r['f'+n+'x']=fx;r['f'+n+'y']=fy};
 const hand=(k,x,y)=>{const n=k<0?'a':'b';r['h'+n+'x']=x;r['h'+n+'y']=y};
 const rest=k=>hand(k,k*(B.sw+10),B.sh+16+A*.985+br);
 for(const k of[-1,1]){leg(k,k*B.hw*.5,B.hip/2,k*B.hw*.54,0);rest(k)}
 const ear=102*B.hs,chin=B.hy+100*B.hs,both=(x,y)=>[-1,1].forEach(k=>hand(k,k*x,y));
 if(SEATED.includes(q)||s.seated&&q!='write'){r.hip=SEAT-6;r.seat=1;for(const k of[-1,1])leg(k,k*B.hw*.66+d*34,SEAT+4,k*B.hw*.66+d*38,0)}
 if(s.seated=='desk')r.desk=1;if(s.seated=='wheel')r.wheel=1;
 const drop=r.hip-B.hip;
 // the hand a seated gesture does not use rests on the lap, the desk or the wheel
 if(s.seated&&!SEATED.includes(q))for(const k of[-1,1])s.seated=='desk'?hand(k,k*38,-210-drop):s.seated=='wheel'?hand(k,k*84,WHEEL-drop):hand(k,k*B.hw*.62+d*26,SEAT-drop-10);   // hands are given inside the upper body, which moves down by this much
 ({
  wave(){hand(D,D*(ear+34+12*Math.sin(t*10)),B.sh-A*.36)},
  point(){hand(D,D*(B.sw+A-24),B.sh+8+br)},
  give(){hand(D,D*(B.sw+A*.62),B.sh+58+br);r.lean+=D*2},
  hold(){both(44,B.sh+104+br)},
  cheer(){[-1,1].forEach(k=>hand(k,k*(ear+16),B.sh-A*.66+11*Math.sin(t*10+k)));r.hx=0},
  hips(){both(B.hw+8,B.hip-26)},
  think(){hand(D,D*26,chin+8+br);hand(-D,D*18,B.sh+92);r.tilt=D*4},
  cover(){both(38,B.hy+58*B.hs)},
  phone(){hand(D,D*(ear+2),B.hy+46*B.hs);r.tilt=D*5},
  pray(){both(8,B.sh+62);r.tilt=D*5},
  sit(){both(B.hw*.66,0);hand(-1,-B.hw*.62+d*26,SEAT-drop-10);hand(1,B.hw*.62+d*26,SEAT-drop-10);if(s.attable)for(const k of[-1,1])hand(k,D*62+k*22,-206-drop)},
  desk(){r.desk=1;both(38,-210-drop)},
  write(){},
  desk_sleep(){r.desk=1;r.hip+=26;const y=-210-r.hip+B.hip;hand(-1,34,y);hand(1,-34,y);r.headx=D*16;r.heady=-206-97*B.hs-(r.hip-B.hip)+1.5*Math.sin(t*1.6);r.tilt=D*66;r.piv=1},
  drive(){r.wheel=1;const w=(m.v??1)*7*Math.sin(t*1.7);hand(-1,-84,WHEEL-drop+w);hand(1,84,WHEEL-drop-w);r.heady+=(m.v??1)*2*Math.sin(t*9)},
  drive_hurt(){r.wheel=1;hand(-D,-D*84,WHEEL-drop);hand(D,-D*12,B.sh+66+3*Math.sin(t*7));r.tilt=D*9;r.heady+=12;r.lean+=D*3},
  slump(){r.wheel=1;r.hip+=22;const y=B.sh+16+A*.985;hand(-1,-B.sw-12,y);hand(1,B.sw+12,y);r.headx=D*10;r.heady=WHEEL-66*B.hs-(r.hip-B.hip);r.tilt=D*58;r.piv=1},
  chest(){hand(D,-D*12,B.sh+66+3*Math.sin(t*7));hand(-D,-D*(B.hw+12),B.sh+126);r.tilt=D*10;r.lean+=D*7;r.heady+=8},
  knock(){const w=Math.max(0,Math.sin(t*11))*(Math.sin(t*2.2)>-.3?1:0);hand(D,D*(B.sw+A*.46+20*w),B.sh-6)},
  pat(){hand(D,D*(B.sw+A*.84),B.sh-12+7*Math.sin(t*6));r.lean+=D*3;r.tilt=D*8},
  open(){const u=ez((m.s??9)/.9);hand(-D,-D*34,B.sh+98);hand(D,D*26,B.sh+L(92,18,u));r.tilt=D*4},
  lie(){r.rot=1;r.tilt=0;r.headx=0;r.lean=0},
  kneel(){r.hip=-100;for(const k of[-1,1])leg(k,k*B.hw*.6+d*8,-14,k*B.hw*.6-D*54,-4);both(8,B.sh+62);r.tilt=D*8},
  mano(){r.lean=D*13;r.tilt=D*14;hand(D,D*(ear+12),B.hy+14)},
  bow(){r.lean=D*17;r.tilt=D*12},
  hug(){hand(D,D*(B.sw+66),B.sh+34);hand(-D,D*(B.sw+44),B.sh+76);r.lean=D*5},
  crossed(){hand(-1,34,B.sh+84);hand(1,-34,B.sh+76)},
  facepalm(){hand(D,D*16,B.hy-12);r.tilt=D*9;r.lean+=D*3},
  clap(){both(8+22*Math.abs(Math.sin(t*9)),B.sh+58)},
  salute(){hand(D,D*(ear-2),B.hy+2)},
  read(){both(40,B.sh+84+br);r.tilt=D*4},
  eat(){const u=.5+.5*Math.sin(t*4);hand(-D,-D*30,B.sh+104);hand(D,D*L(44,22,u),L(B.sh+100,B.hy+66*B.hs,u))},
  drink(){const u=ez(cl(1.6*Math.sin(t*1.9)+.5)),low=s.attable?-206-drop:B.sh+104;hand(-D,-D*(s.attable?-34:30),low);hand(D,D*L(62,30,u),L(low,B.hy+112*B.hs,u));r.tilt-=D*5*u},
  carry(){hand(D,D*(B.sw+26),B.sh-34);r.lean-=D*3},
  reach(){hand(D,D*(ear+24),B.sh-A*.5)},
  sweep(){const w=16*Math.sin(t*4);hand(D,D*(B.sw+30)+w,B.sh+78);hand(-D,D*34+w*.6,B.sh+58);r.lean=D*5+w*.1}
 }[q]||(()=>{}))();
 if(q=='write'){r.hip=SEAT-6;r.seat=r.desk=1;for(const k of[-1,1])leg(k,k*B.hw*.66+d*34,SEAT+4,k*B.hw*.66+d*38,0);const y=-210-(r.hip-B.hip);hand(-D,-D*30,y);hand(D,D*(34+7*Math.sin(t*9)),y-3-3*Math.abs(Math.sin(t*13)));r.tilt=D*9}
 if(s.hold&&hold0(s).type=='umbrella'&&!SEATED.includes(q)&&q!='lie')hand(D,D*(B.sw+A*.55),B.sh+58);
 if(s.shake)for(const n of'ab'){r['h'+n+'x']+=5*Math.sin(t*47+(n=='a'?1:0));r['h'+n+'y']+=4*Math.sin(t*53)}
 // how the mood sits in the body
 const mo=s.mood;if(!['lie','slump','desk_sleep','mano','bow'].includes(q)){
  if(mo=='sad'||mo=='cry'||mo=='tired'){r.tilt+=D*7;r.heady+=7;r.lean+=D*2;if(mo=='cry')r.heady+=2*Math.sin(t*14)}
  else if(mo=='laugh'){r.tilt+=Math.sin(t*9)*3;r.lean-=D*2;r.heady+=2*Math.sin(t*18)}
  else if(mo=='shock'){r.lean-=D*4;r.heady-=5}
  else if(mo=='angry'){r.lean+=D*4}
  else if(mo=='shy'){r.tilt+=D*9;r.heady+=4}
  else if(mo=='proud'){r.tilt-=D*4;r.heady-=4}
  else if(mo=='confused')r.tilt-=D*9;
  else if(mo=='sleepy'){r.tilt+=D*(9+8*Math.sin(t*1.5));r.heady+=4}
 }
 // someone who is speaking uses a free hand and nods
 if(m.talk){r.tilt+=Math.sin(t*5)*1.8;if((q=='stand'||q=='sit')&&!s.hold){const u=.5+.5*Math.sin(t*2.6+m.seed);hand(D,D*(B.sw+L(40,60,u)),B.sh+L(88,48,u))}}
 if(m.walk>0){const w=m.w,run=m.run,ph=t*w,st=(run?70:46);
  for(const k of[-1,1]){const a=ph+(k>0?Math.PI:0),fx=d*Math.cos(a)*st*m.walk,up=Math.max(0,-Math.sin(a))*(run?44:20)*m.walk;
   leg(k,fx*.55+d*(8+up*.8)+k*5,B.hip/2-up*.45,fx+k*5-d*up*.3,-up);
   if(!s.hold||(k!=D&&!['hold','carry'].includes(q)))hand(k,k*B.sw*.55-d*Math.cos(a)*(run?74:42)*m.walk,B.sh+A*(run?.62:.9)-Math.abs(Math.cos(a))*10)}
  r.hip-=Math.abs(Math.sin(ph))*6*m.walk;r.lean=d*(run?12:4)*m.walk}
 return r}
const mixRig=(a,b,u)=>{if(u>=1)return b;const o={};for(const k in b)o[k]=L(a[k]??b[k],b[k],u);return o};
const hold0=s=>typeof s.hold=='string'?{type:s.hold}:s.hold;

/* ---------- limbs ---------- */
function elbow(S,Hd,a,b,k){let x=Hd[0]-S[0],y=Hd[1]-S[1],D=Math.hypot(x,y)||1;const m=a+b-1;if(D>m){x*=m/D;y*=m/D;D=m}
 const u=(a*a-b*b+D*D)/(2*D),h=Math.sqrt(Math.max(0,a*a-u*u)),mx=S[0]+x*u/D,my=S[1]+y*u/D,p=[mx-y*h/D,my+x*h/D],q=[mx+y*h/D,my-x*h/D];
 const v=e=>k*e[0]*.6+e[1];return[v(p)>v(q)?p:q,[S[0]+x,S[1]+y]]}
const pt=p=>`${n1(p[0])} ${n1(p[1])}`,along=(a,b,u)=>[L(a[0],b[0],u),L(a[1],b[1],u)];
const tube=(ps,w,c)=>{const d='M'+ps.map(pt).join('L');return ln(d,INK,w+8)+ln(d,c,w)};
// cloth over a limb: round where it is sewn on, straight at the cuff
const sleeve=(ps,w,c)=>{const d='M'+ps.map(pt).join('L'),n=ps.length,a=ps[n-2],b=ps[n-1],l=Math.hypot(b[0]-a[0],b[1]-a[1])||1,e=[b[0]+(b[0]-a[0])/l*4,b[1]+(b[1]-a[1])/l*4],d2='M'+[...ps.slice(0,-1),e].map(pt).join('L');
 const o=(q,k,z)=>`<path d="${q}" fill="none" stroke="${k}" stroke-width="${z}" stroke-linejoin="round"/>`;
 return C(n1(ps[0][0]),n1(ps[0][1]),(w+8)/2,INK)+o(d2,INK,w+8)+C(n1(ps[0][0]),n1(ps[0][1]),w/2,c)+o(d,c,w)};
function shoe(kind,x,y,d,k,c,skin){x=n1(x);y=n1(y);const m=d||k*.55,toe=n1(m*13);
 const sole=(w,h,f)=>P(`M${x-w} ${y-h}H${x+w}Q${x+w+Math.max(0,toe)} ${y-h*.7} ${x+w+Math.max(0,toe)} ${y+2}H${x-w+Math.min(0,toe)}Q${x-w+Math.min(0,toe)} ${y-h*.7} ${x-w} ${y-h}z`,f,SK3);
 if(kind=='bare')return sole(12,15,skin);
 if(kind=='tsinelas')return sole(12,14,skin)+R(x-16+Math.min(0,toe),y-2,32+Math.abs(toe),6,c||'#3a7bbf',3,SK3)+ln(`M${x-9+toe*.5} ${y-3}L${x+toe*.7} ${y-13}L${x+10+toe*.5} ${y-3}`,c||'#3a7bbf',4);
 if(kind=='sandals')return sole(12,14,skin)+ln(`M${x-11} ${y-13}h22M${x-13+toe*.6} ${y-5}h26`,c||'#8a5a34',5);
 if(kind=='heels')return sole(12,16,c||'#7a3040')+ln(`M${x-m*10} ${y-4}v6`,INK,5);
 if(kind=='boots')return R(x-15,y-44,30,34,c||'#4a3527',4,SK3)+sole(15,20,c||'#4a3527');
 if(kind=='sneaker')return sole(14,20,c||'#e9ecef')+ln(`M${x-14+Math.min(0,toe)} ${y-2}H${x+14+Math.max(0,toe)}`,'#fff',4)+ln(`M${x-7} ${y-14}h12`,'#8a94a0',3);
 return sole(14,19,c||'#1f1a1c')+(kind=='school'?ln(`M${x-10} ${y-13}h20`,'#5b5055',3):'')}

/* ---------- cloth patterns ---------- */
function printOn(kind,B,y0,y1,c){const lt=shade(c,.45),dk=shade(c,-.25),w=B.sw+30,H0=y1-y0;
 if(kind=='stripes')return rep(Math.ceil(H0/30),i=>R(-w,y0+22+i*30,w*2,11,lt));
 if(kind=='star')return `<path transform="translate(0 ${y0+66}) scale(1.5)" d="M0 -16L5 -5L16 -4L7 4L10 15L0 9L-10 15L-7 4L-16 -4L-5 -5z" fill="${lt}"/>`;
 if(kind=='number')return R(-w,y1-26,w*2,9,lt)+T(0,y0+94,54,7+B.sw%3|0,'#fff',`stroke="${INK}" stroke-width="5" paint-order="stroke"`);
 if(kind=='checks')return rep(6,i=>R(-w+i*w/3,y0-8,9,H0+30,dk,0,'opacity=".55"'))+rep(Math.ceil(H0/34)+1,i=>R(-w,y0+8+i*34,w*2,9,lt,0,'opacity=".5"'));
 if(kind=='floral')return rep(Math.ceil(H0/34)*4,i=>{const x=-w+14+(i%4)*w*.6+(i>>2)%2*20,y=y0+18+(i>>2)*34;return C(x,y,7,lt)+C(x,y,2.8,'#f2c94c')});
 if(kind=='dots')return rep(Math.ceil(H0/26)*5,i=>C(-w+(i%5)*w*.5+(i/5|0)%2*16,y0+14+(i/5|0)*26,4,lt));
 if(kind=='camo')return rep(Math.ceil(H0/30)*3,i=>E(-w+22+(i%3)*w*.75+(i/3|0)%2*22,y0+16+(i/3|0)*30,20,11,i%2?'#4d5836':'#8f8a5c'));
 return ''}

/* ---------- hair ---------- drawn around a head centred on 0,-428 */
const HAIR=['short','side','spiky','flat','curtain','curly','bald','cap','long','bob','ponytail','bun','pigtails','wavy','bangs','braids','buzz','balding'];
function hairBack(h,c){const o=SK,k=shade(c,-.18);
 return h=='long'||h=='bangs'?P('M-110 -430Q-120 -560 0 -560Q120 -560 110 -430Q112 -330 126 -250Q70 -222 0 -238Q-70 -222 -126 -250Q-112 -330 -110 -430z',k,o)
 :h=='wavy'?P('M-108 -440Q-122 -560 0 -560Q122 -560 108 -440Q140 -400 118 -360Q146 -320 122 -282Q134 -244 92 -236Q40 -226 0 -238Q-40 -226 -92 -236Q-134 -244 -122 -282Q-146 -320 -118 -360Q-140 -400 -108 -440z',k,o)
 :h=='bob'?P('M-112 -430Q-118 -558 0 -558Q118 -558 112 -430Q118 -370 128 -336Q60 -314 0 -326Q-60 -314 -128 -336Q-118 -370 -112 -430z',k,o)
 :h=='ponytail'?P('M70 -520Q178 -540 172 -420Q168 -350 140 -312Q136 -356 112 -396Q96 -440 70 -470z',k,o)
 :h=='bun'?C(0,-560,40,k,o)+ln('M-20 -566q20 -18 40 0',shade(c,.2),4)
 :h=='pigtails'?[-1,1].map(s=>P(`M${s*98} -462Q${s*160} -470 ${s*158} -398Q${s*156} -340 ${s*124} -322Q${s*112} -376 ${s*96} -410z`,k,o)+C(s*104,-446,11,'#e5557c',SK3)).join('')
 :h=='braids'?[-1,1].map(s=>[0,1,2,3].map(i=>E(s*(112+i*3),-392+i*34,19-i*2,22,k,o)).join('')+R(s*121-10,-270,20,10,'#e5557c',3,SK3)).join('')
 :h=='curly'?[-104,-84,-34,26,80,102].map((x,i)=>C(x,[-446,-506,-544,-546,-508,-446][i],38,k,o)).join(''):''}
function hairFront(h,c,d,col){const o=SK,m=d<0?-1:1,hi=shade(c,.22),flip=s=>`<g transform="scale(${m} 1)">${s}</g>`,shine=ln('M-62 -508Q-30 -526 14 -524',hi,6,'opacity=".7"');
 if(h=='bald')return P('M-50 -500q24 -16 54 -14','none','stroke="#fff" stroke-opacity=".45" stroke-width="7" stroke-linecap="round"');
 if(h=='balding')return [-1,1].map(s=>P(`M${s*106} -400Q${s*118} -470 ${s*84} -494Q${s*78} -456 ${s*90} -404z`,c,o)).join('')+ln('M-34 -522q30 -18 62 -6',c,5)+P('M-46 -496q24 -14 50 -12','none','stroke="#fff" stroke-opacity=".4" stroke-width="7" stroke-linecap="round"');
 if(h=='buzz')return P('M-106 -436Q-114 -531 0 -531Q114 -531 106 -436Q92 -478 40 -484H-40Q-92 -478 -106 -436z',c,o+' fill-opacity=".85"');
 if(h=='cap')return P('M-108 -452Q-108 -548 0 -548Q108 -548 108 -452z',col||'#d8372f',o)+P(d<0?'M40 -466H-150Q-160 -440 -130 -440H40z':'M-40 -466H150Q160 -440 130 -440H-40z',shade(col||'#d8372f',-.15),o)+C(0,-548,7,shade(col||'#d8372f',-.15),SK3);
 if(h=='spiky')return P('M-109 -425Q-118 -500 -88 -524L-66 -508L-50 -554L-20 -526L6 -566L30 -528L64 -554L74 -512L104 -500Q116 -470 109 -425L88 -470L56 -446L28 -476L-6 -446L-38 -476L-70 -444L-90 -468z',c,o)+shine;
 if(h=='flat')return P('M-109 -418Q-116 -470 -102 -500Q-104 -546 -70 -550L64 -556Q106 -552 102 -500Q116 -470 109 -418L92 -462Q0 -486 -92 -462z',c,o)+ln('M-70 -530H40',hi,6,'opacity=".6"');
 if(h=='curtain')return P('M-108 -400Q-128 -545 0 -546Q128 -545 108 -400Q100 -440 84 -462Q40 -472 4 -512Q-36 -472 -84 -462Q-100 -440 -108 -400z',c,o)+ln('M4 -512Q0 -530 8 -542',hi,5)+ln('M-80 -500Q-56 -524 -28 -530M40 -528Q66 -520 84 -496',hi,5,'opacity=".6"');
 if(h=='curly')return P('M-107 -430Q-104 -528 0 -528Q104 -528 107 -430Q84 -484 50 -466Q22 -488 -6 -466Q-34 -488 -58 -462Q-88 -476 -107 -430z',c,o)+ln('M-70 -500q10 -14 24 -6M-10 -512q12 -12 24 -2M48 -506q12 -8 22 4',hi,5,'opacity=".7"');
 if(h=='bangs')return P('M-109 -396Q-122 -532 0 -532Q122 -532 109 -396Q104 -436 96 -452Q0 -472 -96 -452Q-104 -436 -109 -396z',c,o)+ln('M-46 -462V-486M0 -466V-494M46 -462V-486',hi,4,'opacity=".6"')+shine;
 if(['long','bob','ponytail','pigtails','bun','wavy','braids'].includes(h))return P('M-109 -400Q-122 -532 0 -532Q122 -532 109 -400Q98 -462 '+(d<0?'-24 -500Q-72 -478 -109 -400':'30 -500Q-60 -486 -109 -400')+'z',c,o)+(['pigtails','braids'].includes(h)?ln('M0 -530V-502',hi,4):shine);
 return flip(P(h=='side'?'M-109 -412Q-124 -532 0 -532Q122 -532 109 -416Q96 -462 74 -458Q-10 -458 -40 -500Q-60 -456 -90 -452Q-104 -440 -109 -412z':'M-109 -420Q-122 -532 0 -532Q122 -532 109 -420Q100 -470 70 -476L46 -454L18 -480L-12 -454L-40 -480L-66 -454L-88 -468Q-104 -452 -109 -420z',c,o)+shine)}
function hatOn(h,c,d){const o=SK,m=d<0?-1:1,k=shade(c||'#888888',-.2);
 return({
 salakot:()=>P('M-168 -462Q-60 -500 0 -616Q60 -500 168 -462Q90 -434 0 -434Q-90 -434 -168 -462z',c||'#d9b56a',o)+ln('M0 -608Q-26 -510 -92 -448M0 -608Q26 -510 92 -448M-112 -484Q0 -456 112 -484M-60 -530Q0 -512 60 -530','#a07c3a',4),
 straw:()=>E(0,-474,156,26,c||'#e6c878',o)+P('M-92 -478Q-88 -566 0 -566Q88 -566 92 -478Q0 -458 -92 -478z',c||'#e6c878',o)+ln('M-91 -490Q0 -470 91 -490','#b5452f',13),
 police:()=>P('M-122 -512Q-60 -572 0 -574Q60 -572 122 -512Q60 -486 0 -486Q-60 -486 -122 -512z',c,o)+R(-100,-508,200,34,k,6,o)+P('M-88 -474Q0 -446 88 -474Q60 -440 0 -440Q-60 -440 -88 -474z','#15161c',o)+P('M0 -548l8 12 14 2 -10 10 2 14 -14 -7 -14 7 2 -14 -10 -10 14 -2z','#f2c94c',SK3),
 guard:()=>hatOn('police',c,d),
 hard:()=>P('M-110 -468Q-106 -566 0 -566Q106 -566 110 -468z',c||'#f2c430',o)+R(-126,-478,252,18,c||'#f2c430',8,o)+ln('M0 -564V-482M-40 -558Q-50 -520 -50 -482M40 -558Q50 -520 50 -482',shade(c||'#f2c430',-.2),6),
 helmet:()=>P('M-120 -420Q-130 -574 0 -574Q130 -574 120 -420L98 -430Q94 -486 0 -486Q-94 -486 -98 -430z',c,o)+ln('M-70 -536Q-30 -556 20 -554','#fff',7,'opacity=".6"'),
 cap:()=>G(`scale(${m} 1)`,P('M-108 -456Q-108 -552 0 -552Q108 -552 108 -456z',c,o)+P('M-30 -472Q60 -486 112 -470Q164 -458 158 -444Q110 -452 60 -446Q10 -442 -30 -472z',k,o)+C(0,-552,7,k,SK3)),
 chef:()=>P('M-84 -474V-530Q-130 -540 -116 -588Q-96 -628 -52 -608Q0 -650 52 -608Q96 -628 116 -588Q130 -540 84 -530V-474z','#fdfdfb',o)+R(-90,-502,180,34,'#fdfdfb',5,o)+ln('M-34 -532V-580M4 -532V-590M42 -532V-580','#cfd4d8',4),
 gradcap:()=>P('M-92 -462V-520H92V-462Q0 -490 -92 -462z',k,o)+P('M-146 -530L0 -578L146 -530L0 -486z',c,o)+ln('M0 -532L112 -520V-456','#f2c94c',5)+R(104,-462,16,30,'#f2c94c',4,SK3),
 party:()=>P('M-48 -512L6 -634L58 -512Q4 -494 -48 -512z','#e5557c',o)+C(6,-634,14,'#f2c94c',SK3)+C(-8,-546,7,'#fff')+C(22,-536,7,'#8fd0ea')+C(8,-578,6,'#fff'),
 hood:()=>P('M-124 -330Q-146 -576 0 -578Q146 -576 124 -330L96 -340Q112 -500 0 -506Q-112 -500 -96 -340z',c,o),
 veil:()=>c=='#ffffff'?[-84,-56,-20,20,56,84].map((x,i)=>C(x,[-494,-520,-535,-535,-520,-494][i],13,i%2?'#f4b6c2':'#fff',SK3)+C(x,[-494,-520,-535,-535,-520,-494][i],4,'#f2c94c')).join(''):P('M-110 -400Q-124 -560 0 -560Q124 -560 110 -400Q104 -470 66 -492Q0 -512 -66 -492Q-104 -470 -110 -400z',c,o)
 }[h]||(()=>''))()}
const hatBack=(h,c)=>h=='veil'?P('M-108 -470Q-120 -566 0 -566Q120 -566 108 -470Q124 -330 150 -214Q0 -176 -150 -214Q-124 -330 -108 -470z',shade(c,-.08),SK):h=='helmet'||h=='hood'?P('M-120 -420Q-130 -574 0 -574Q130 -574 120 -420Q116 -330 0 -322Q-116 -330 -120 -420z',shade(c,-.25),SK):'';

/* ---------- face ---------- */
/* eyes: open wide closed(asleep) arc(laughing) half heart; lid tilts the eyelid; brow [tilt, lift]; mouth name; extras */
const MOOD={
 happy:{mouth:'smile',brow:[0,2],cheek:1},neutral:{mouth:'line',brow:[0,0]},sad:{mouth:'frown',brow:[10,-2],lid:8},cry:{mouth:'wail',brow:[13,0],lid:10,tears:1},
 shock:{eyes:'wide',mouth:'gasp',brow:[3,14],sweat:1},angry:{mouth:'grit',brow:[-13,-5],lid:-10},smug:{eyes:'half',mouth:'smirk',brow:[-4,3]},
 laugh:{eyes:'arc',mouth:'grin',brow:[2,8],cheek:1},worried:{mouth:'wobble',brow:[11,3],sweat:1},love:{eyes:'heart',mouth:'smile',brow:[0,5],cheek:2},
 sleepy:{eyes:'closed',mouth:'small',brow:[2,-3]},proud:{eyes:'arc',mouth:'smirk',brow:[0,6],cheek:1},shy:{mouth:'smallsmile',brow:[8,2],cheek:2,look:[6,7]},
 confused:{mouth:'wobble',brow:[-6,8],odd:1},tired:{eyes:'half',mouth:'line',brow:[7,-2],bags:1},scared:{eyes:'wide',mouth:'wobble',brow:[14,8],sweat:1,small:1},determined:{mouth:'line',brow:[-5,1]}
};
const MOODS=Object.keys(MOOD);
function face(mood,d,talk,t,seed,c,u){
 const M=MOOD[mood]||MOOD.neutral,age=ageOf(c),h=hash(c.id||''),kid=age=='child'||age=='toddler',old=age=='elder',f=sexOf(c)=='f',skin=SKIN[c.skin]||c.skin||SKIN.tan,dk=shade(skin,-.35);
 const style=c.eyes||(old?'narrow':kid||f?'round':['round','narrow','dot'][h%3]),x=d*24,y=kid?-410:-418,gap=kid?39:36;
 const blink=((t+seed*1.7)%3.7)<.11||(u!==undefined&&u<.12);let o='';
 const lash=k=>f&&!old?ln(`M${x+k*(gap+13)} ${y-9}l${k*9} -7M${x+k*(gap+15)} ${y-1}l${k*9} -2`,INK,4):'';
 const eye=k=>{const ex=x+k*gap,sz=kid?1.14:old?.9:1;let e=M.eyes||'open';if(blink&&e!='closed'&&e!='arc')e='closed';
  if(e=='closed')return ln(`M${ex-14} ${y}q14 9 28 0`,INK,6)+lash(k);
  if(e=='arc')return ln(`M${ex-15} ${y+6}q15 -22 30 0`,INK,7);
  if(e=='heart')return `<g transform="translate(${ex} ${y+18}) scale(.36)">${inked(PROP.heart())}</g>`;
  const lk=M.look||[d*5,1],w=(style=='narrow'?14:style=='dot'?12:16)*sz,hh=(style=='narrow'?13:style=='dot'?14:19)*sz*(e=='wide'?1.25:1);
  if(style=='dot'&&e=='open'&&!M.lid)return E(ex+d*2,y,9*sz,13*sz,INK)+C(ex+d*2+3,y-5,3.6,'#fff')+lash(k);
  const pr=(e=='wide'?(M.small?4:5.5):style=='narrow'?7.5:9.5)*sz;
  let g=E(ex,y,w*(e=='wide'?1.15:1),hh,'#fff',`stroke="${INK}" stroke-width="4"`)+C(ex+lk[0],y+lk[1],pr,'#2a1712')+C(ex+lk[0]+3,y+lk[1]-4,pr*.36,'#fff');
  if(e=='half')g+=P(`M${ex-w-3} ${y-hh-4}H${ex+w+3}V${y-1}Q${ex} ${y-6} ${ex-w-3} ${y-1}z`,skin)+ln(`M${ex-w-1} ${y-1}Q${ex} ${y-6} ${ex+w+1} ${y-1}`,INK,5);
  else if(M.lid){const a=k*M.lid;g+=P(`M${ex-w-4} ${y-hh-6}H${ex+w+4}V${y-hh*.45+a*.6}L${ex-w-4} ${y-hh*.45-a*.6}z`,skin)+ln(`M${ex-w-1} ${y-hh*.45-a*.6}L${ex+w+1} ${y-hh*.45+a*.6}`,INK,5)}
  else g+=ln(`M${ex-w} ${y-hh*.55}Q${ex} ${y-hh*1.22} ${ex+w} ${y-hh*.55}`,INK,5.5);
  return g+lash(k)};
 const bc=c.hairColor&&old?c.hairColor:'#241813',bw=f?6:9,by=y-(kid?36:34)-M.brow[1];
 const brow=k=>{const bx=x+k*(gap+1),a=k*M.brow[0],up=M.odd&&k>0?-9:0;return ln(`M${bx-17} ${n1(by-a+up)}Q${bx} ${n1(by-8+up)} ${bx+17} ${n1(by+a+up)}`,bc,bw)};
 const mx=x+d*3,my=y+(kid?50:54);let mo;
 if(talk&&mood!='sleepy'){const v=[[13,4],[17,13],[11,10],[20,8],[15,16],[9,6]][hash('m'+Math.floor(t*9+seed))%6];
  mo=E(mx,my,v[0],v[1],'#6d1a28',`stroke="${INK}" stroke-width="4.5"`)+(v[1]>9?E(mx,my+v[1]*.5,v[0]*.6,v[1]*.38,'#e5697c')+R(mx-v[0]*.6,my-v[1]+2,v[0]*1.2,4,'#fff',2):'')}
 else mo={smile:()=>ln(`M${mx-24} ${my-6}q24 24 48 0`,INK,6)+ln(`M${mx-28} ${my-9}q3 0 5 4M${mx+28} ${my-9}q-3 0 -5 4`,INK,4),smallsmile:()=>ln(`M${mx-13} ${my-2}q13 12 26 0`,INK,6),
  line:()=>ln(`M${mx-15} ${my}q15 3 30 0`,INK,6),frown:()=>ln(`M${mx-20} ${my+8}q20 -18 40 0`,INK,6),
  wail:()=>P(`M${mx-26} ${my+17}q26 -44 52 0q-26 10 -52 0z`,'#6d1a28',SK)+E(mx,my+12,12,5,'#e5697c'),gasp:()=>E(mx,my+8,14,20,'#6d1a28',SK)+E(mx,my+19,8,6,'#e5697c'),
  grit:()=>P(`M${mx-25} ${my+9}Q${mx} ${my-9} ${mx+25} ${my+9}Q${mx} ${my+15} ${mx-25} ${my+9}z`,'#fff',SK)+ln(`M${mx-9} ${my+2}v9M${mx+7} ${my+1}v10`,INK,3),
  smirk:()=>ln(`M${mx-17} ${my+3}q22 9 36 -11`,INK,6),grin:()=>P(`M${mx-34} ${my-12}h68q-4 42 -34 42q-30 0 -34 -42z`,'#6d1a28',SK)+R(mx-27,my-10,54,10,'#fff',3)+E(mx,my+20,15,7,'#e5697c'),
  wobble:()=>ln(`M${mx-21} ${my+3}q7 -10 14 0t14 0t13 -1`,INK,6),small:()=>E(mx,my+3,9,6+3*Math.sin(t*2),'#6d1a28',`stroke="${INK}" stroke-width="4"`)}[M.mouth]();
 const nose=(c.nose||['button','wide','long'][h%3]);
 o+=nose=='wide'?ln(`M${x+d*8-11} ${y+25}q11 9 22 0`,dk,5):nose=='long'?ln(`M${x+d*10} ${y+8}q${(d||1)*8} 15 ${-(d||1)*3} 17`,dk,5):ln(`M${x+d*9-6} ${y+24}q6 6 12 0`,dk,5);
 if(M.cheek||c.blush)o+=[-1,1].map(k=>E(x+k*60,y+31,15,9,'#ef6f78',`opacity="${M.cheek==2||c.blush?.6:.3}"`)).join('');
 if(old)o+=ln(`M${x-gap-26} ${y+2}l-9 -5M${x-gap-26} ${y+9}l-9 2M${x+gap+26} ${y+2}l9 -5M${x+gap+26} ${y+9}l9 2`,dk,3.5)+ln(`M${mx-36} ${my-18}q-7 12 -2 24M${mx+36} ${my-18}q7 12 2 24`,dk,3.5)+ln(`M${x-22} ${y-62}q22 -7 44 0`,dk,3);
 if(M.bags||old)o+=ln(`M${x-gap-11} ${y+20}q11 6 22 0M${x+gap-11} ${y+20}q11 6 22 0`,dk,3.5);
 if(c.freckles)o+=[-1,1].map(k=>C(x+k*54,y+22,3,dk)+C(x+k*64,y+27,3,dk)+C(x+k*50,y+31,3,dk)).join('');
 if(c.mole)o+=C(x+30,my-6,4.5,dk);
 if(M.tears)o+=[-1,1].map(k=>{const q=(t*.9+(k>0?.5:0))%1;return P(`M${x+k*46} ${n1(y+14+q*62)}q-11 18 0 23q11 -5 0 -23z`,'#74c5ea',`stroke="${INK}" stroke-width="2.5" opacity="${(1-q*.7).toFixed(2)}"`)}).join('');
 if(M.sweat)o+=P(`M${d<0?-84:84} ${n1(y-52+4*Math.sin(t*4))}q-13 22 0 28q13 -6 0 -28z`,'#8fd6f5',`stroke="${INK}" stroke-width="3"`);
 const fz=c.beard;if(fz)o+=(fz=='full'?P(`M${x-74} ${my-34}Q${x-70} ${my+58} ${x} ${my+62}Q${x+70} ${my+58} ${x+74} ${my-34}Q${x+44} ${my-10} ${x+34} ${my-18}Q${x} ${my-30} ${x-34} ${my-18}Q${x-44} ${my-10} ${x-74} ${my-34}z`,c.hairColor||'#241813',SK3):fz=='goatee'?P(`M${mx-15} ${my+18}q15 -8 30 0q-2 20 -15 22q-13 -2 -15 -22z`,c.hairColor||'#241813',SK3):P(`M${mx-34} ${my-13}q34 -19 68 0q-34 -4 -68 0z`,c.hairColor||'#241813',SK));
 const gl=c.glasses?`<g stroke="${INK}" stroke-width="5">${C(x-gap,y,27,'none')}${C(x+gap,y,27,'none')}${ln(`M${x-gap+27} ${y}h${gap*2-54}M${x-gap-27} ${y-3}L-100 ${y-10}M${x+gap+27} ${y-3}L100 ${y-10}`,INK,5)}</g>`:'';
 return o+eye(-1)+eye(1)+gl+brow(-1)+brow(1)+mo}

/* ---------- clothes on the body ---------- */
const LONG={dress:-84,duster:-62,gown:-22,cassock:-24,alb:-26,toga:-46,habit:-24,raincoat:-86,patient:-78},LONGSLEEVE=['button','barong','cassock','alb','toga','habit','raincoat'];
function torsoPath(B,hem){const s=B.sh,m=L(B.sh,B.hip,.6),w=B.sw,a=w-15;
 return `M${-a} ${s}Q0 ${s-12} ${a} ${s}Q${w} ${s+3} ${w+1} ${s+28}Q${B.ww+3} ${m-20} ${B.ww} ${m}L${B.hw+3} ${hem}Q0 ${hem+9} ${-B.hw-3} ${hem}L${-B.ww} ${m}Q${-B.ww-3} ${m-20} ${-w-1} ${s+28}Q${-w} ${s+3} ${-a} ${s}z`}
// shoulders to hem in one outline; nipped at the waist for a dress, straight for a robe
function onePiece(B,y1,fl,sway,nip){const s=B.sh,w=B.sw,a=w-15,m=L(s,B.hip,nip?.62:.5),q=nip?B.ww:B.ww+5,b=B.hw+fl;
 return `M${-a} ${s}Q0 ${s-12} ${a} ${s}Q${w} ${s+3} ${w+1} ${s+28}Q${q+4} ${m-24} ${q} ${m}Q${n1(b*.82)} ${n1(L(m,y1,.4))} ${n1(b+sway)} ${y1}Q${n1(sway)} ${y1+13} ${n1(-b+sway)} ${y1}Q${n1(-b*.82)} ${n1(L(m,y1,.4))} ${-q} ${m}Q${-q-4} ${m-24} ${-w-1} ${s+28}Q${-w} ${s+3} ${-a} ${s}z`}
function skirtShape(B,y0,y1,flare,sway,seat,d){const a=B.ww+3,b=B.hw+flare;return seat>.5?`M${-a} ${y0}H${a}Q${b+14+d*20} ${B.hip-6} ${b+12+d*36} ${B.hip+26}L${b+4+d*38} ${B.hip+58}Q${d*36} ${B.hip+70} ${-b-4+d*38} ${B.hip+58}L${-b-12+d*20} ${B.hip+22}Q${-b-6} ${B.hip-10} ${-a} ${y0}z`
 :`M${-a} ${y0}H${a}Q${b*.8} ${L(y0,y1,.35)} ${b+sway} ${y1}Q${sway} ${y1+13} ${-b+sway} ${y1}Q${-b*.8} ${L(y0,y1,.35)} ${-a} ${y0}z`}
function legsOf(B,r,g,d,skin){let o='';const drop=r.hip-B.hip,lowC=g.lowC;
 for(const k of(d<0?[1,-1]:[-1,1])){const n=k<0?'a':'b',Hp=[r.hx+k*B.hw*.5,r.hip+6],K=[r['k'+n+'x'],r['k'+n+'y']],F=[r['f'+n+'x'],r['f'+n+'y']],An=[F[0],F[1]-17];
  o+=tube([Hp,K,An],B.lw-6,skin);
  const f=g.full,covers=f&&LONG[f]>-50;
  if(g.feet=='school'||g.feet=='leather'&&g.low!='pants'&&!covers)o+=sleeve([[L(F[0],K[0],.02),F[1]-12],along(An,K,g.feet=='school'?.42:.25)],B.lw-4,'#fdfdfb');
  if(g.low=='pants')o+=sleeve([Hp,K,along(An,K,.02)],B.lw+7,lowC)+(g.trim?ln(`M${pt(along(Hp,K,.15))}L${pt(K)}L${pt(along(K,An,.95))}`,'#fff',4):'');
  else if(g.low=='shorts')o+=sleeve([Hp,along(Hp,K,1.0),along(K,An,.08)],B.lw+15,lowC);
  o+=shoe(g.feet,F[0],F[1],d,k,g.shoeC,skin)}
 return o}
const NECK=(B,c)=>R(-19,B.sh-26,38,40,c,8,SK3);
function clothes(c,g,B,d,r,t,walk){ // returns the torso with everything sewn or hung on it, drawn in the upper body's own space
 const f=g.full,S=B.sh,H0=B.hip,lag=Math.tan(r.lean*Math.PI/180),sway0=walk?Math.sin(t*9)*8:Math.sin(t*2.2)*1.5,col=f?g.fullC:g.upC,D=d||1,seat=r.seat;let o='';
 const id='c'+hash((c.id||'')+(g.is||'')),mid=L(S,H0,.62),fold=shade(col,-.2),skin=SKIN[c.skin]||c.skin||SKIN.tan,has=x=>(g.add||[]).includes(x);
 const patterned=(path,y0,y1,cc,pr)=>P(path,cc,SK)+(pr&&pr!='none'?`<clipPath id="${id+y0}"><path d="${path}"/></clipPath><g clip-path="url(#${id+y0})">${printOn(pr,{...B,sw:B.sw+(f?20:0)},y0,y1,cc)}</g>`+P(path,'none',SK):'');
 // lower garments that hang from the waist
 if(!f){const w=H0-26;
  if(g.low=='pants'||g.low=='shorts')o+=P(`M${-B.hw-2} ${w}H${B.hw+2}L${B.hw+4} ${H0+14}Q0 ${H0+30} ${-B.hw-4} ${H0+14}z`,g.lowC,SK)+ln(`M0 ${H0+2}V${H0+20}`,shade(g.lowC,-.3),4);
  else if(g.low){const y1=g.low=='longskirt'?-40:Math.max(H0+58,-94),sway=sway0+lag*(y1-H0);o+=P(skirtShape(B,w,y1-(r.hip-B.hip)*0,g.low=='longskirt'?18:26,sway,seat,d),g.lowC,SK)+(seat>.5?'':ln((g.pleats?[-.75,-.45,-.15,.15,.45,.75]:[-.5,.1,.6]).map(q=>`M${n1(q*B.hw)} ${w+16}L${n1(q*(B.hw+24)+sway)} ${y1-2}`).join(''),shade(g.lowC,-.3),3.5))}}
 // the main piece
 if(f){const y1=LONG[f],sway=sway0+lag*(y1-H0),fl={dress:32,duster:26,gown:52,cassock:22,alb:26,toga:36,habit:28,raincoat:24,patient:16}[f],w=L(S,H0,f=='gown'||f=='dress'?.55:.35);
  const body=torsoPath(B,H0+4),sk=skirtShape(B,w,y1,fl,sway,seat,d);
  const whole=seat>.5?null:onePiece(B,y1,fl,sway,f=='gown'||f=='dress');
  o+=whole?patterned(whole,S,y1,col,g.print):patterned(sk,w,y1,col,g.print)+patterned(body,S,H0,col,g.print);
  if(seat<.5)o+=ln([-.55,.05,.6].map(q=>`M${n1(q*B.ww)} ${H0-8}L${n1(q*(B.hw+fl)+sway)} ${y1-4}`).join(''),fold,3.5);
  if(f=='dress')o+=ln(`M${-B.ww} ${w+22}Q0 ${w+30} ${B.ww} ${w+22}`,shade(col,-.3),9)+P(`M-26 ${S-6}Q0 ${S+26} 26 ${S-6}z`,skin,SK3);
  if(f=='gown')o+=P(`M-30 ${S-6}Q0 ${S+34} 30 ${S-6}z`,skin,SK3)+ln(`M${-B.ww} ${w+20}Q0 ${w+30} ${B.ww} ${w+20}`,shade(col,-.12),8);
  if(f=='duster')o+=P(`M-24 ${S-6}Q0 ${S+24} 24 ${S-6}z`,skin,SK3)+ln(`M-${B.sw-12} ${S+44}Q0 ${S+56} ${B.sw-12} ${S+44}`,shade(col,.5),7)+rep(3,i=>C(0,S+70+i*26,4,'#fff',SK3));
  if(f=='cassock')o+=ln(`M0 ${S+18}V${y1-4}`,'#50505a',3)+rep(9,i=>C(0,S+26+i*27,3.6,'#77777f'))+ln(`M${-B.ww} ${H0-42}H${B.ww}`,'#3a3a44',14);
  if(f=='alb')o+=ln(`M${-B.ww} ${H0-40}H${B.ww}`,'#e2d9bf',8);
  if(f=='toga')o+=P(`M-34 ${S-4}L0 ${S+64}L34 ${S-4}z`,'#fbfaf5',SK3)+ln(`M0 ${S+64}V${y1}`,fold,5);
  if(f=='habit')o+=P(`M-46 ${S-4}Q0 ${S+66} 46 ${S-4}z`,'#fff',SK3)+ln(`M${-B.ww} ${H0-40}H${B.ww}`,'#4a4b55',8);
  if(f=='raincoat')o+=ln(`M0 ${S+10}V${y1}`,fold,4)+rep(4,i=>C(9,S+34+i*36,4,'#fff',SK3));
  if(f=='patient')o+=ln(`M-22 ${S-4}L10 ${S+50}V${y1}`,shade(col,-.3),4)+rep(8,i=>C(-34+(i%3)*32,S+48+(i/3|0)*46,3.5,'#7fb0ba'));
 }
 if(!f||g.up=='butterfly'){
  const u=g.up,hem=H0+(u=='barong'?30:u=='tee'||u=='jersey'||u=='sando'||u=='scrubs'?6:g.add&&has('belt')?-20:2);
  if(!f)o+=patterned(torsoPath(B,hem),S,hem,col,g.print);
  if(u=='tee')o+=ln(`M-22 ${S-4}Q0 ${S+17} 22 ${S-4}`,g.trim||shade(col,-.3),6);
  if(u=='scrubs')o+=P(`M-20 ${S-6}L0 ${S+30}L20 ${S-6}z`,skin,SK3)+R(-B.ww+10,H0-46,34,32,shade(col,-.08),3,SK3);
  if(u=='sando')o+=P(`M-24 ${S-8}Q0 ${S+40} 24 ${S-8}z`,skin,SK3)+[-1,1].map(k=>P(`M${k*(B.sw+3)} ${S+44}Q${k*(B.sw-22)} ${S+26} ${k*(B.sw-22)} ${S-3}L${k*(B.sw+3)} ${S+6}z`,skin,SK3)).join('');
  if(u=='jersey')o+=P(`M-20 ${S-6}L0 ${S+24}L20 ${S-6}z`,skin,SK3);
  if(u=='polo'||u=='button'||u=='blouse'){
   if(u=='blouse')o+=P(`M-21 ${S-7}Q0 ${S+20} 21 ${S-7}z`,skin,SK3);
   o+=ln(`M0 ${S+(u=='polo'?14:18)}V${u=='polo'?S+72:hem}`,fold,3.5)+rep(u=='polo'?2:4,i=>C(0,S+34+i*31,3.8,shade(col,.6),`stroke="${INK}" stroke-width="2"`));
   if(!has('roman'))o+=u=='blouse'?[-1,1].map(k=>P(`M${k*3} ${S+13}Q${k*36} ${S+26} ${k*36} ${S-3}L${k*20} ${S-9}Q${k*14} ${S+6} ${k*3} ${S+13}z`,shade(col,.3),SK3)).join(''):[-1,1].map(k=>P(`M0 ${S+17}L${k*28} ${S+25}L${k*31} ${S-5}L${k*17} ${S-12}z`,shade(col,.14),SK3)).join('')}
  if(u=='barong'){o+=P(`M-19 ${S-13}H19V${S+3}H-19z`,col,SK3)+ln(`M0 ${S+3}V${S+96}`,'#b39d62',4)+[-1,1].map(k=>ln(`M${k*22} ${S+16}V${hem-12}`,'#c9b67e',4)+rep(5,i=>P(`M${k*22} ${S+26+i*32}l8 10l-8 10l-8 -10z`,'none','stroke="#b39d62" stroke-width="3"'))).join('')+rep(3,i=>C(0,S+22+i*28,3.6,'#b39d62'))}
 }
 // hung, pinned or tied on
 if(has('ribbon'))o+=P(`M0 ${S+22}L-27 ${S+10}V${S+40}zM0 ${S+22}L27 ${S+10}V${S+40}zM-4 ${S+24}L-13 ${S+66}L0 ${S+56}L13 ${S+66}L4 ${S+24}z`,g.lowC,SK3)+C(0,S+23,7,shade(g.lowC,.15),SK3);
 if(has('bow'))o+=P(`M0 ${S+12}L-22 ${S+1}V${S+24}zM0 ${S+12}L22 ${S+1}V${S+24}z`,'#1f1a1c',SK3);
 if(has('tie'))o+=P(`M-9 ${S+13}H9L6 ${S+27}L14 ${S+102}L0 ${S+118}L-14 ${S+102}L-6 ${S+27}z`,g.addC||(g.over?'#a83246':'#8c2f3f'),SK3);
 if(has('roman'))o+=R(-24,S-15,48,19,'#1b1b20',5,SK3)+R(-10,S-14,20,16,'#fff',2);
 if(has('belt'))o+=R(-B.hw-1,H0-31,B.hw*2+2,13,'#2a1d18',2,SK3)+R(-9,H0-33,18,17,'#e0c060',3,SK3);
 if(has('patch'))o+=P(`M${B.sw*.32} ${S+46}h26v18q-13 12 -26 0z`,g.trim||g.lowC||'#23407a',SK3)+C(B.sw*.32+13,S+56,4,'#f2c94c');
 if(has('straps'))o+=[-1,1].map(k=>ln(`M${k*(B.sw-22)} ${S-1}L${k*(B.ww-8)} ${H0-24}`,INK,15)+ln(`M${k*(B.sw-22)} ${S-1}L${k*(B.ww-8)} ${H0-24}`,g.lowC,8)).join('');
 if(has('stole'))o+=[-1,1].map(k=>P(`M${k*17} ${S-6}L${k*40} ${S-2}L${k*37} ${seat>.5?H0+14:-96}H${k*13}z`,g.addC||'#2f8f5b',SK3)+(seat>.5||!has('roman')?'':P(`M${k*25} ${-150}v28M${k*25-9} ${-141}h18`,'none','stroke="#f2d98a" stroke-width="5"'))).join('');
 if(has('sash'))o+=R(-B.ww-2,H0-48,B.ww*2+4,18,g.addC||'#c0392b',3,SK3)+P(`M${D*24} ${H0-32}l${D*8} 62h${-D*22}z`,g.addC||'#c0392b',SK3);
 if(has('armband'))o+='';
 if(g.over)o+=overOn(g,B,S,H0,d,seat,c);
 if(has('rosary'))o+=ln(`M-24 ${S}Q0 ${S+124} 24 ${S}`,'#7a4a2b',4)+P(`M0 ${S+62}v32M-9 ${S+73}h18`,'none','stroke="#c9a34a" stroke-width="6" stroke-linecap="round"');
 if(has('steth'))o+=ln(`M-27 ${S-4}Q-34 ${S+62} -4 ${S+72}Q24 ${S+64} 27 ${S-4}`,'#3a4658',6)+C(-4,S+82,10,'#c8d0d8',SK3);
 if(has('idlace'))o+=ln(`M-20 ${S-3}L0 ${S+88}L20 ${S-3}`,'#d8a62b',4.5)+R(-14,S+86,28,36,'#fff',4,SK3)+C(0,S+98,6,'#c98a56')+ln(`M-7 ${S+112}h14`,'#8a94a0',3);
 if(has('medal'))o+=ln(`M-22 ${S-3}L0 ${S+72}L22 ${S-3}`,'#c0392b',8)+C(0,S+82,16,'#f2c94c',SK3);
 if(has('badge'))o+=P(`M${B.sw*.45} ${S+34}l8 10 12 2 -9 10 2 13 -13 -6 -13 6 2 -13 -9 -10 12 -2z`,'#f2c94c',SK3)+R(-B.sw*.45-16,S+44,32,11,'#e9e3cc',2,SK3);
 if(has('epaulet'))o+=[-1,1].map(k=>R(k*(B.sw-20)-14,S-4,28,10,'#c9a34a',3,SK3)).join('');
 if(has('reflect'))o+=R(-B.sw+4,S+70,B.sw*2-8,14,'#e8f06a',0,SK3);
 if(has('corsage'))o+=C(-B.sw*.45,S+38,9,'#fff',SK3)+C(-B.sw*.45,S+38,4,'#e5557c')+ln(`M${-B.sw*.45} ${S+47}l-4 13`,'#4f9b4a',4);
 if(has('towel'))o+=P(`M${-D*20} ${S-13}Q${-D*46} ${S-10} ${-D*(B.sw-2)} ${S+6}L${-D*(B.sw-8)} ${S+82}H${-D*(B.sw-42)}Q${-D*30} ${S+30} ${-D*14} ${S+4}z`,'#fdfdfb',SK3)+ln(`M${-D*(B.sw-11)} ${S+68}H${-D*(B.sw-40)}`,'#d8372f',5);
 if(has('scarf'))o+=R(-32,S-16,64,24,g.addC||'#c0392b',10,SK3);
 return o}
function overOn(g,B,S,H0,d,seat,c){const k=g.over,col=g.overC,w=B.sw+3,side=(q,y1,inn)=>P(`M${q*15} ${S-9}L${q*(w-14)} ${S-2}Q${q*(w+2)} ${S+6} ${q*(w+2)} ${S+30}L${q*(B.ww+6)} ${L(S,H0,.6)}L${q*(B.hw+10)} ${y1}H${q*inn}L${q*inn} ${S+58}z`,col,SK);
 if(k=='labcoat')return [-1,1].map(q=>side(q,seat>.5?H0+16:H0+62,13)+P(`M${q*15} ${S-9}L${q*38} ${S+18}L${q*14} ${S+62}z`,shade(col,-.06),SK3)+R(q*(B.hw-10)-15,H0-2,30,24,col,3,SK3)).join('');
 if(k=='jacket')return [-1,1].map(q=>side(q,H0+8,9)+ln(`M${q*22} ${H0-2}H${q*(B.hw+4)}`,shade(col,-.25),7)).join('')+P(`M-34 ${S-2}Q0 ${S+26} 34 ${S-2}L22 ${S-16}H-22z`,shade(col,-.15),SK3);
 if(k=='suit')return [-1,1].map(q=>side(q,H0+20,5)+P(`M${q*15} ${S-9}L${q*42} ${S+24}L${q*28} ${S+34}L${q*6} ${S+84}z`,shade(col,.14),SK3)).join('')+C(5,H0-34,4.5,'#d9c27a',SK3);
 if(k=='cardigan')return [-1,1].map(q=>side(q,H0+12,17)).join('')+rep(2,i=>C(-24,S+92+i*30,4,shade(col,.5),SK3));
 if(k=='vest')return [-1,1].map(q=>P(`M${q*17} ${S-8}L${q*(w-22)} ${S-3}L${q*(w-16)} ${S+48}L${q*(B.ww+4)} ${L(S,H0,.6)}L${q*(B.hw+5)} ${H0-2}H${q*4}V${S+46}z`,col,SK)+ln(`M${q*8} ${S+88}H${q*(B.ww+1)}`,'#f6f3a8',11)).join('')+(g.overText?T(0,H0-18,24,g.overText,'#fff',`stroke="${INK}" stroke-width="5" paint-order="stroke"`):'');
 if(k=='apron')return P(`M-30 ${S+26}H30L36 ${S+76}L${B.ww+6} ${S+92}L${B.hw+8} ${seat>.5?H0+24:H0+66}Q0 ${(seat>.5?H0+24:H0+66)+9} ${-B.hw-8} ${seat>.5?H0+24:H0+66}L${-B.ww-6} ${S+92}L-36 ${S+76}z`,col,SK)+ln(`M-30 ${S+27}L-22 ${S-6}M30 ${S+27}L22 ${S-6}`,shade(col,-.2),6)+R(-24,H0-20,48,32,shade(col,-.07),4,SK3);
 return ''}
/* sleeves follow the arm: none, short or long */
function sleeveOf(g,B,Sh,El,Hd,k){const u=g.up,f=g.full,over=g.over,col=f&&u!='butterfly'?g.fullC:g.upC,wide=B.aw+(['cassock','alb','toga','habit'].includes(f)?26:12);
 const short=n=>sleeve([Sh,along(Sh,El,n||.72)],B.aw+15,col),long=(c,w)=>sleeve([Sh,El,along(El,Hd,.86)],w||B.aw+9,c);
 let o='';
 if(u=='butterfly')o=P(`M${n1(Sh[0]-k*14)} ${Sh[1]+6}Q${n1(Sh[0]-k*2)} ${Sh[1]-62} ${n1(Sh[0]+k*40)} ${Sh[1]-34}Q${n1(Sh[0]+k*60)} ${Sh[1]+6} ${n1(Sh[0]+k*36)} ${Sh[1]+44}Q${n1(Sh[0]+k*8)} ${Sh[1]+40} ${n1(Sh[0]-k*14)} ${Sh[1]+6}z`,shade(col,.25),SK)+ln(`M${n1(Sh[0])} ${Sh[1]+4}L${n1(Sh[0]+k*34)} ${Sh[1]-22}M${n1(Sh[0]+k*4)} ${Sh[1]+12}L${n1(Sh[0]+k*42)} ${Sh[1]+12}`,shade(col,-.1),3.5);
 else if(u=='sando'||u=='jersey')o='';
 else if(g.roll)o=sleeve([Sh,El],B.aw+13,col)+`<path d="M${pt(along(Sh,El,.8))}L${pt(El)}" stroke="${shade(col,.3)}" stroke-width="${B.aw+13}"/>`;
 else if((u=='button'||u=='barong'||LONGSLEEVE.includes(f))&&!g.short)o=long(col,wide);
 else if(f=='gown'||f=='patient'||f=='dress'||f=='duster')o=short(f=='dress'?.5:.62);
 else o=short();
 if((g.add||[]).includes('armband')&&k<0)o+=sleeve([along(Sh,El,.45),along(Sh,El,.75)],B.aw+13,'#1b1b20');
 if(['labcoat','jacket','suit','cardigan'].includes(over))o=long(g.overC,B.aw+13);
 return o}

/* ---------- the whole person ---------- */
const zzz=(x,y,t)=>rep(3,i=>{const q=(t*.4+i/3)%1;return `<text x="${(x+q*46).toFixed(1)}" y="${(y-q*120).toFixed(1)}" font-family="Arial,sans-serif" font-weight="700" font-size="${(26+q*30).toFixed(1)}" fill="#fff" stroke="${INK}" stroke-width="7" paint-order="stroke" opacity="${Math.min(1,4*(1-q),6*q).toFixed(2)}">Z</text>`});
function handAt(c,r,k){const n=k<0?'a':'b',B=bodyOf(c),a=r.lean*Math.PI/180,x=r['h'+n+'x'],y=r['h'+n+'y']-B.hip;return[r.hx+x*Math.cos(a)-y*Math.sin(a),r.hip+x*Math.sin(a)+y*Math.cos(a)]}
// the chair and the school desk, drawn under or around whoever uses them and left standing when they get up
const emptyChair=()=>thin(R(-80,-306,160,30,'#a7774a',8)+R(-74,-262,148,24,'#a7774a',8)+R(-78,-292,14,180,'#8a5a34')+R(64,-292,14,180,'#8a5a34')+R(-76,-106,14,106,'#7a5233')+R(62,-106,14,106,'#7a5233')+R(-88,SEAT+2,176,20,'#8a5a34',6));
const emptyDesk=()=>thin(R(-116,-180,15,180,'#7a5233')+R(101,-180,15,180,'#7a5233')+R(-106,-180,212,70,'#b98a58')+R(-134,-200,268,24,'#d3a56c',6)+ln('M-90 -146H90','#9a7040',4));
function person(c,s,r,g,t,m){
 const B=bodyOf(c),d=facing(s),D=d||1,back=s.face=='back',skin=SKIN[c.skin]||c.skin||SKIN.tan,old=ageOf(c)=='elder',hc=c.hairColor||(old?'#b9b6b2':'#241813');
 const q=s.pose||'stand',drop=r.hip-B.hip,lie=q=='lie',desk=r.desk>.5,nap=q=='desk_sleep'||q=='slump',mood=nap?'sleepy':s.mood||'neutral',asleep=q=='desk_sleep'||(lie&&mood=='sleepy');
 let o=lie?'':E(0,3,(q=='kneel'?92:78),12,'#000','opacity=".2"');
 if(r.wheel>.5)o+=thin(R(-100,-352,200,352,'#7f2436',30)+R(-52,-400,104,66,'#7f2436',18));
 else if(r.seat>.5&&s.seat!==false)o+=emptyChair();
 const legs=legsOf(B,r,g,d,skin),low=r.seat>.5;
 // upper body, in its own space: it sinks with the hips and leans from them
 const arms=[-1,1].map(k=>{const n=k<0?'a':'b',Sh=[k*(B.sw-14),B.sh+19],[El,Hd]=elbow(Sh,[r['h'+n+'x'],r['h'+n+'y']],B.ua,B.fa,k);
  const point=q=='point'&&k==D&&!m.walk,th=Math.atan2(Hd[1]-El[1],Hd[0]-El[0]),hx=n1(Hd[0]+Math.cos(th)*5),hy=n1(Hd[1]+Math.sin(th)*5);
  return{k,Hd,s:tube([Sh,El,Hd],B.aw-5,skin)+sleeveOf(g,B,Sh,El,Hd,k)+(point?ln(`M${hx} ${hy}l${n1(Math.cos(th)*27)} ${n1(Math.sin(th)*27)}`,INK,15)+ln(`M${hx} ${hy}l${n1(Math.cos(th)*27)} ${n1(Math.sin(th)*27)}`,skin,8):'')+C(hx,hy,B.aw*.66,skin,SK3)+ln(`M${n1(hx+Math.cos(th-1.5*k*D)*4)} ${n1(hy+Math.sin(th-1.5*k*D)*4)}l${n1(Math.cos(th-.7*k*D)*9)} ${n1(Math.sin(th-.7*k*D)*9)}`,shade(skin,-.35),3)}});
 let h=s.hold?{...hold0(s)}:null;const real=1/(sizeOf(c)||1);let held='',behind='';
 if(q=='eat'&&s.attable&&!h){const a=arms.find(x=>x.k==D);held=G(`translate(${pt(a.Hd)}) rotate(${-D*74}) scale(.72)`,prop({type:'spoon'}))}
 if(h&&!m.passing){const a=arms.find(x=>x.k==D),two=['hold','sit','read','open'].includes(q)&&h.type!='umbrella',k=(h.scale||.9)*real;if(two&&h.type=='camera')h={...h,strap:q=='hold'};if(q=='open')h={...h,u:ez(((m.s??9)-.15)/.9)};
  if(h.type=='umbrella'&&!h.svg)held=G(`translate(${pt(a.Hd)}) scale(${D*(h.scale||1)*real} ${(h.scale||1)*real}) rotate(${-14-r.lean*D})`,prop(h));
  else if(desk&&(['desk','desk_sleep','write'].includes(q)||/^(laptop|book|notebook|paper|pencil|box)$/.test(h.type)&&!['hold','give','read','open'].includes(q))){held='';h.lies=1}
  else if(q=='carry')behind=G(`translate(${D*(B.sw+40)} ${B.sh+22}) rotate(${D*-9}) scale(${k*.86})`,prop(h));
  else if(two){const by=(arms[0].Hd[1]+arms[1].Hd[1])/2,tall=(TALL[h.type]||0)+(/^(paper|letter|letter_open|book|notebook)$/.test(h.type)&&B.hs>1?26:0);held=G(`translate(${n1((arms[0].Hd[0]+arms[1].Hd[0])/2+(s.attable&&q=='sit'?D*30:0))} ${n1(by+(q=='sit'?6:26)+tall)}) scale(${k})`,prop(h))}
  else{const hang=HANG[h.type],low=['stand'].includes(q)||m.walk;held=G(`translate(${pt(a.Hd)}) scale(${k})`,G(`translate(0 ${GRIP[h.type]??(low?hang??44:6)})`,prop(h)))}}
 const hat=s.hat===null?null:s.hat||g.hat,hatC=s.hatC||g.hatC,covered=['hood','veil','helmet'].includes(hat),hair=c.hair||'short';
 const rear=hatBack(hat,hatC)+(covered&&hat!='veil'?'':hat=='veil'&&g.full=='habit'?'':hairBack(hair,hc));
 let head=[-1,1].map(k=>E(k*102,-414,17,23,skin,SK)+ln(`M${k*104} -422q${k*8} 8 0 16`,shade(skin,-.3),4)).join('');
 const jaw={round:'M-104 -432Q-104 -532 0 -532Q104 -532 104 -432Q104 -325 0 -325Q-104 -325 -104 -432z',long:'M-98 -440Q-100 -532 0 -532Q100 -532 98 -440Q98 -366 44 -330Q0 -308 -44 -330Q-98 -366 -98 -440z',square:'M-102 -436Q-104 -532 0 -532Q104 -532 102 -436L98 -376Q84 -326 36 -324H-36Q-84 -326 -98 -376z'}[c.jaw||(ageOf(c)=='child'||ageOf(c)=='toddler'?'round':sexOf(c)=='f'?['round','long'][hash(c.id||'')%2]:['round','square','long'][hash(c.id||'')%3])];
 head+=P(jaw,back?hc:skin,SK)+(back?'':P(jaw,'url(#shH)'));
 if(back)head+=(hair=='bald'||hair=='balding'?P(jaw,skin,SK):ln('M-60 -500Q-20 -524 30 -518M-70 -400v40M0 -390v46M70 -400v40',shade(hc,.2),5))+(hat?hatOn(hat,hatC,0):'');
 else head+=(hat&&!['party','straw','salakot','veil'].includes(hat)?(covered?'':hatHair(hair,hc)):hat=='veil'&&g.full=='habit'?'':hairFront(hair,hc,D,c.capColor))+face(mood,d,m.talk,t,m.seed,c,m.u)+(hat?hatOn(hat,hatC,d):'')+((g.add||[]).includes('headset')?ln('M-108 -424Q-112 -546 0 -546Q112 -546 108 -424','#2a2f3a',11)+E(-108,-416,15,24,'#2a2f3a',SK3)+E(108,-416,15,24,'#2a2f3a',SK3)+ln(`M${D*106} -398Q${D*90} -346 ${D*44} -352`,'#2a2f3a',6):'');
 const piv=L(-326,-428,r.piv),onHead=x=>G(`translate(${n1(r.headx)} ${n1(r.heady)}) scale(${B.hs}) translate(0 428) rotate(${n1(r.tilt)} 0 ${n1(piv)})`,x),hd=`<g data-h="${esc(c.id||'')}">`+onHead(head)+'</g>'+(back?onHead(rear):'');
 const torso=clothes(c,g,B,d,r,t,m.walk>0),pack=(g.add||[]).includes('backpack')||s.backpack?thin(R(-B.sw-8,B.sh+14,B.sw*2+16,132,s.backpack&&s.backpack!==true?s.backpack:'#3f6fb5',22)):'';
 const up=x=>G(`translate(${n1(r.hx)} ${n1(drop)}) rotate(${n1(r.lean)} 0 ${B.hip})`,x),A=arms.map(a=>a.s).join('');
 const strap=s.backpack?[-1,1].map(k=>ln(`M${k*(B.sw-20)} ${B.sh}Q${k*(B.sw-6)} ${B.sh+50} ${k*(B.ww-2)} ${B.sh+96}`,INK,15)+ln(`M${k*(B.sw-20)} ${B.sh}Q${k*(B.sw-6)} ${B.sh+50} ${k*(B.ww-2)} ${B.sh+96}`,s.backpack===true?'#3f6fb5':s.backpack,8)).join(''):'';
 const bodyS=(back||nap?'':onHead(rear))+NECK(B,shade(skin,-.12))+torso+strap+(s.pocket&&!back?G(`translate(${D*B.sw*.46} ${B.sh+72})`,G('translate(0 6) rotate(-6) scale(.46)',prop(typeof s.pocket=='string'?{type:s.pocket}:s.pocket))+R(-25,-6,50,36,shade(g.over?g.overC:g.full?g.fullC:g.upC,-.12),4,SK3)):'')
  +(s.wet&&!back?rep(7,i=>{const u=(t*.7+i*.37)%1;return P(`M${n1((i-3)*B.sw*.27)} ${n1(L(B.sh+40,B.hip+90,u))}q-7 12 0 16q7 -4 0 -16z`,'#a9dcf3',`stroke="${INK}" stroke-width="2" opacity="${n1((1-u)*10)/10}"`)}):'');
 if(r.wheel>.5&&!lie){const a=(m.v??1)*7*Math.sin(t*1.7),w=G(`translate(0 ${WHEEL+8}) rotate(${q=='drive'?n1(a):0})`,E(0,0,92,58,'none',`stroke="${INK}" stroke-width="22"`)+E(0,0,92,58,'none','stroke="#5b4636" stroke-width="13"')+ln('M-82 0H82M0 4V52',INK,17)+ln('M-82 0H82M0 4V52','#5b4636',9)+E(0,4,25,18,'#c8d0d8',SK3));
  return o+up(pack+bodyS+(nap?'':hd))+w+up(A+(nap?onHead(rear)+hd:''))}
 if(lie){const k=d<0?-1:1;return G(`translate(${k*280*r.rot} ${-92*r.rot}) rotate(${-90*k*r.rot})`,(low?'':legs)+up(pack+bodyS+A+hd))+(asleep?zzz(-k*150,-230,t):'')}
 if(desk){const top=emptyDesk(),
  item=h&&h.lies?G(`translate(${(nap?-1:1)*D*92} -198) scale(${(h.scale||.9)*real})`,prop(h)):q=='write'?thin(R(-46,-204,92,8,'#fff',2)):'';
  return o+up(pack+bodyS+(nap?'':hd))+legs+top+up(held+A+(nap?onHead(rear)+hd:''))+item+(asleep?zzz(D*60,-420,t):'')}
 return o+(low?up(pack+bodyS)+legs+(g.full||['skirt','longskirt'].includes(g.low)?up(lapCloth(g,B,r,d)):'')+up(hd+(s.attable&&['sit','drink'].includes(q)?A+held:held+A)):legs+up((back?'':pack)+behind+bodyS+hd+held+A+(back?pack:'')))}
// a skirt over the lap, drawn above the thighs
const lapCloth=(g,B,r,d)=>{const col=g.full?g.fullC:g.lowC;return P(skirtShape(B,B.hip-34,0,g.full&&LONG[g.full]>-50?34:24,0,1,d),col,SK)};
// under a stiff hat only the sides of the hair show
const hatHair=(h,c)=>['bald'].includes(h)?'':[-1,1].map(s=>P(`M${s*108} -400Q${s*118} -470 ${s*92} -486Q${s*84} -446 ${s*94} -404z`,c,SK)).join('');
/* head and shoulders of someone from the cast, for a photo or a thought: centred on 0, bottom at y, cut to w x 2h */
const plainWear=c=>jobWear(c)||(dressed(c)?outWear(c):null);
function bust(id,y,w,h,mood){const c=STORY.cast[id];if(!c)return'';const s={pose:'stand',face:0,mood,hold:null},B=bodyOf(c),k=h*2/300,key=`b${id}${w}${h}`.replace(/\W/g,'_');
 return`<clipPath id="${key}"><rect x="${-w}" y="${y-h*2}" width="${w*2}" height="${h*2}" rx="4"/></clipPath><g clip-path="url(#${key})"><g stroke="none" stroke-width="1" transform="translate(0 ${n1(y-(B.sh+62)*k)}) scale(${n1(k*1000)/1000})">${person({...c,id:c.id+'_pic'},s,rig(c,s,0,{seed:0,walk:0}),outfitOf(c,{_wear:{wear:plainWear(c)||c.outfit||'polo'}},STORY),1,{seed:0,walk:0}).replace(/data-h=/g,'data-pic=')}</g></g>`}

/* places.js: backgrounds, 720 x 1280, floor from about y 850 down. Everything is painted past the edges for camera moves.
   Colours stay a little softer than the people in front. */
const sky=t=>R(-200,-200,1120,1700,`url(#sky_${t})`);
const floor=(c,y=850)=>R(-200,y,1120,700,c);
const cloud=(x,y,s=1)=>`<g transform="translate(${x} ${y}) scale(${s})" fill="#fff" opacity=".85">${R(0,20,170,34,'#fff',17)}${R(35,0,80,46,'#fff',23)}</g>`;
const tree=(x,y,s=1)=>G(`translate(${x} ${y}) scale(${s})`,P('M-16 0Q-10 -80 -12 -150H12Q10 -80 18 0z','#7a5233')+C(0,-200,78,'#4f9b4a')+C(-48,-160,54,'#458a41')+C(50,-165,56,'#5aa954')+C(-14,-226,34,'#67b45f')+C(-58,-172,20,'#5aa954'));
const palm=(x,y,s=1)=>G(`translate(${x} ${y}) scale(${s})`,P('M-10 0Q10 -150 0 -290L18 -290Q32 -150 16 0z','#8a6239')+ln(rep(8,i=>`M${-6+i} ${-24-i*32}q12 8 24 0`),'#6d4b2a',3)+[-160,-120,-60,-20,20].map(a=>G(`translate(8 -290) rotate(${a})`,P('M0 0Q70 -45 150 10Q70 -10 0 0z','#3f8f49'))).join('')+[0,1,2].map(i=>C(-4+i*12,-280+i%2*8,9,'#7a5233')).join(''));
const banana=(x,y,s=1)=>G(`translate(${x} ${y}) scale(${s})`,R(-11,-150,22,150,'#8fae58',8)+[-150,-115,-65,-30].map(a=>G(`translate(0 -146) rotate(${a})`,P('M0 0Q60 -44 150 -6Q70 26 0 0z','#6db04f')+ln('M4 0Q70 -10 140 -6','#4b8a3a',4))).join(''));
const bush=(x,y,s=1)=>G(`translate(${x} ${y}) scale(${s})`,C(-34,-20,30,'#5a9a4c')+C(0,-34,38,'#67aa56')+C(36,-20,30,'#549047')+[-28,2,30].map(i=>C(i,-34,5,'#e5557c')).join(''));
const win=(x,y,w,h,f='#bfe6f2')=>R(x,y,w,h,f,4,'stroke="#fff" stroke-width="10"')+P(`M${x+w/2} ${y}V${y+h}M${x} ${y+h/2}H${x+w}`,'none','stroke="#fff" stroke-width="7"');
// jalousie window with a flower grille, as in many Filipino houses
const jal=(x,y,w,h,t)=>R(x-6,y-6,w+12,h+12,'#fff',3)+R(x,y,w,h,t=='night'?'#ffdf91':'#a9d3e0')+rep(Math.floor(h/18),i=>R(x,y+6+i*18,w,5,'#ffffff',0,'opacity=".7"'))+ln(`M${x+w/3} ${y}V${y+h}M${x+w*2/3} ${y}V${y+h}M${x} ${y+h/2}q${w/6} ${-h/4} ${w/3} 0t${w/3} 0t${w/3} 0`,'#7a6a5a',3.5);
const curtain=(x,y,w,h,c)=>P(`M${x} ${y}h${w}q-8 ${h*.5} 4 ${h}h${-w-4}q8 ${-h*.5} 0 ${-h}z`,c)+ln([.25,.5,.75].map(q=>`M${x+w*q} ${y+6}v${h-12}`).join(''),shade(c,-.15),3);
const pot=(x,y,s=1,c='#b5532f')=>G(`translate(${x} ${y}) scale(${s})`,[-70,-40,-90,-120,-140].map((a,i)=>G(`translate(0 -44) rotate(${a})`,P('M0 0Q40 -16 82 0Q40 14 0 0z',i%2?'#4f9b4a':'#67b45f'))).join('')+P('M-28 -46H28L20 0H-20z',c)+R(-32,-54,64,12,shade(c,.1),3));
const heaven=(t,f)=>sky(t)+(t=='night'?C(590,170,46,'#fdf3cf')+[60,150,250,330,430,500,680,100,390].map((x,i)=>C(x,60+(i*83)%260,3+i%3,'#fff',`opacity="${(.5+.5*Math.sin(f*2+i)).toFixed(2)}"`)).join(''):t=='rain'?'':C(600,190,62,'#fff',`opacity=".25"`)+C(600,190,50,t=='sunset'?'#fff0c4':'#fff6cf')+cloud(60+n1(f*6),150,1.1)+cloud(390+n1(f*4),260,.8));
const hills=(c='#8bb98a',y=700)=>P(`M-200 ${y+20}Q-40 ${y-130} 130 ${y-10}T440 ${y-40}T920 ${y-20}V${y+260}H-200z`,c);
const wires=(y=330)=>R(28,y-60,15,600,'#75675a')+R(-8,y-30,86,9,'#75675a')+R(0,y+2,70,8,'#75675a')+R(46,y+20,24,42,'#8f9a9d',5)+ln(`M-200 ${y+30}Q-80 ${y+60} 35 ${y-26}Q380 ${y+96} 920 ${y-40}M-200 ${y+50}Q-60 ${y+84} 35 ${y+6}Q400 ${y+140} 920 ${y+4}M35 ${y+6}Q300 ${y+190} 920 ${y+60}`,'#4a4340',3.5);
const roof=(x,y,w,h,c)=>P(`M${x-26} ${y}L${x+w*.12} ${y-h}H${x+w*.88}L${x+w+26} ${y}z`,c,SK3)+ln(rep(Math.floor(w/26),i=>`M${n1(x+i*26)} ${y-3}L${n1(x+w*.12+i*26*.76)} ${y-h+4}`),shade(c,-.2),3);
const planks=(c,y,n=5)=>rep(n,i=>R(-200,y+i*i*9+i*22,1120,4,shade(c,-.14)));
const tiles=(c,y)=>ln([0,1,2,3,4].map(i=>`M-200 ${y+20+i*(26+i*13)}H920`).join('')+rep(11,i=>`M${360+(i-5)*90} ${y}L${360+(i-5)*230} 1400`),shade(c,-.1),3);
const seat=(x,y,s=1)=>G(`translate(${x} ${y}) scale(${s})`,thin(R(-44,-150,88,56,'#c08a52',6)+R(-52,-86,104,14,'#a7774a',4)+R(-46,-72,10,72,'#7a5233')+R(36,-72,10,72,'#7a5233')+P('M36 -118H72V-104H36z','#c08a52')));
const poster=(x,y,w,h,c,inner)=>R(x,y,w,h,c,3,'stroke="#fff" stroke-width="5"')+inner;
const flagPH=(x,y,s=1)=>G(`translate(${x} ${y}) scale(${s})`,R(-5,-10,7,330,'#c9ced6',3)+R(2,0,120,34,'#2456a8')+R(2,34,120,34,'#c8242f')+P('M2 0L62 34L2 68z','#fff')+C(21,34,8,'#f2c23a'));
const pew=(y,s)=>R(360-420*s,y,340*s,20*s,'#8a5a34',3)+R(360-420*s,y+22*s,340*s,70*s,'#a06b3d',3)+R(360+80*s,y,340*s,20*s,'#8a5a34',3)+R(360+80*s,y+22*s,340*s,70*s,'#a06b3d',3);
const bunting=(y=250)=>ln(`M-120 ${y-20}Q180 ${y+90} 360 ${y+6}T840 ${y-20}`,'#6b5a4a',4)+rep(17,i=>{const u=i/16,x=-110+u*940,k=y+Math.abs(Math.sin(u*Math.PI*2))*50+4;return P(`M${n1(x)} ${n1(k)}h42l-21 48z`,['#e0402f','#f2c23a','#3f8fc4','#6fb04f','#e5557c'][i%5])});
/* how far a vehicle has gone in this scene and how fast it is going now (0 to 1). "jeep" on a scene or a line: go, slow, stop */
const PACE={go:1,slow:.4,stop:0};
function ride(s,f){let d=0,v=PACE[s.jeep]??1;for(const k of TL){if(k.s!==s||f<k.t0)continue;const T=k.t1-k.t0,u=Math.min(f,k.t1)-k.t0,w=PACE[k.l.jeep]??v,e=Math.min(T,w<v?T*.85:.9);d+=u<e?v*u+(w-v)*u*u/(2*e):(v+w)/2*e+w*(u-e);const now=u<e?v+(w-v)*u/e:w;if(f<k.t1)return{d,v:now};v=w}return{d,v}}
// a jeepney from the side; scene fields "passengers" (0 to 8) and "driver" (someone from the cast)
const jeepSide=(s,d,n)=>{const N=s.passengers??n,spin=x=>C(x,830,48,'#2a2422')+G(`translate(${x} 830) rotate(${n1(d*500%360)})`,C(0,0,19,'#ccc')+ln('M-15 0H15M0 -15V15','#77808a',4));
 return thin(P('M20 520H610L640 640H700V820H20z','#d8dde2')+R(10,484,620,46,'#3466b0',10)+[60,190,320,450].map((x,i)=>R(x,550,105,85,'#5c6b78',6)+(N>i*2?C(x+34,604,20,'#c98a56'):'')+(N>i*2+1?C(x+76,608,19,'#a86b3d'):'')).join('')+(s.driver?G('translate(502 0)',R(-52,550,105,85,'#8fb7c6',6)+bust(s.driver,634,50,41,'neutral')):'')+P('M590 552H606L630 640H590z','#bfe6f2')+R(20,690,680,30,'#f2c23a')+R(20,740,680,24,'#e0402f')+spin(150)+spin(580)+R(676,690,34,60,'#c8d0d8',5))+T(300,518,30,s.route||'QUIAPO · CUBAO','#fff')+rep(9,i=>P(`M${60+i*70} 728l8 -12l8 12l-8 12z`,['#e0402f','#3f8fc4','#6fb04f'][i%3]))+R(60,770,180,38,'#fff',4,SK3)+T(150,798,24,'GOD BLESS','#d8372f')+ln('M640 640V600M690 640V600','#c8d0d8',6)};
const BG={
park:(t,f)=>{const n=t=='night',lamp=x=>thin(R(x-5,560,10,300,'#3b4451',3)+R(x-16,846,32,16,'#3b4451',4)+C(x,540,24,n?'#ffe9a8':'#f4f1ea')+R(x-14,512,28,10,'#3b4451',3))+(n?C(x,540,120,'#ffe9a8','opacity=".2"'):'');
 return heaven(t,f)+hills('#8fbf8b',690)+rep(10,i=>C(-150+i*115,742+(i%3)*12,72+(i%2)*16,['#6fa968','#7bb573','#649d5e'][i%3]))+R(-200,770,1120,100,'#86bd66')+tree(250,850,.95)+tree(500,846,.85)+tree(60,880,1.7)+tree(690,884,1.8)+floor('#93c86c',850)
 +P('M300 850H372Q380 930 560 1010T840 1300H60Q120 1080 250 990T300 850z','#dccba3')+ln('M300 850Q340 930 250 990T60 1300M372 850Q380 930 560 1010T840 1300','#bfa97c',5)+lamp(170)+lamp(585)+bush(-10,890,1.1)+bush(420,872,.7)+bush(720,900,1.1)
 +[[60,960],[110,1090],[640,960],[690,1090],[30,1180],[600,900]].map(([x,y],i)=>ln(`M${x} ${y}l-7 -17M${x} ${y}l2 -21M${x} ${y}l11 -14`,'#6fa84f',5)+(i%2?C(x+26,y-10,7,'#fff')+C(x+26,y-10,3,'#f2c94c'):C(x-24,y-8,7,'#e5557c')+C(x-24,y-8,3,'#f2c94c'))).join('')},
port:(t,f)=>heaven(t,f)+hills('#7fa79b',690)+R(-200,730,1120,140,'#3f9cc4')+ln('M-100 770q30 -12 60 0t60 0M420 762q30 -12 60 0t60 0','#cfeaf4',5)+thin(R(470,440,80,150,'#e0402f')+R(470,466,80,24,'#fff')+P('M150 570H800V700H150z','#f1ede6')+R(150,620,700,40,'#3a9cc0')+rep(8,i=>C(200+i*70,596,14,'#bfe6f2'))+P('M60 700H900V845H110z','#ece7e0')+P('M93 790H900V845H110z','#e0402f'))+floor('#c9b891',845)+planks('#c9b891',860)+[60,650].map(x=>thin(R(x-20,806,40,50,'#4a4e58',8)+R(x-28,796,56,16,'#4a4e58',6))).join(''),
terminal:(t,f)=>heaven(t,f)+R(-200,470,1120,420,'#d8cdbd')+thin(R(-200,430,1120,50,'#3f7f77')+[60,360,660].map(x=>R(x-10,480,20,370,'#8f8577')).join(''))+R(20,520,190,86,'#17489c',6)+T(115,560,24,'BYAHE','#fff')+T(115,590,20,'CUBAO · BAGUIO','#f2c94c')+inked(R(300,520,520,330,'#d8372f',26)+R(330,556,200,124,'#bfe6f2',8)+R(550,556,250,124,'#bfe6f2',8)+R(300,720,520,36,'#f2c23a')+C(420,850,50,'#2a2422')+C(420,850,20,'#ccc')+C(690,850,50,'#2a2422')+C(690,850,20,'#ccc'))+R(350,570,150,30,'#17489c',4)+T(425,593,22,'BAGUIO','#fff')+floor('#a19a8c',880)+ln('M-200 960H920','#8b8477',6),
house:(t,f)=>heaven(t,f)+hills('#8fbf86',690)+wires(300)+thin(R(120,520,480,330,'#efd3a2')+R(120,800,480,50,'#b98a68')+roof(110,528,500,150,'#a8452f')+R(300,628,116,222,'#7a4a2b',4)+R(312,642,92,90,'#8f5c38',3)+C(400,752,6,'#f2c94c')+R(282,848,152,18,'#cfc7ba'))+jal(158,610,104,110,t)+jal(456,610,104,110,t)+pot(150,866,.9)+pot(560,866,1,'#8a6aa0')+pot(604,872,.75)+thin(ln('M614 640H760M614 650V850','#8a7a66',7))+[640,680,720].map((x,i)=>P(`M${x} 642h34v50h-34z`,['#e5557c','#fff','#4aa3d8'][i],SK3)).join('')+banana(40,870,1.3)+floor('#a9b36f',855)+P('M250 1300L300 866H416L500 1300z','#cfc7ba')+[90,560,650].map((x,i)=>ln(`M${x} ${930+i*40}l-6 -16M${x} ${930+i*40}l3 -19M${x} ${930+i*40}l11 -13`,'#86944f',5)).join(''),
kubo:(t,f)=>heaven(t,f)+hills('#7fb07f',680)+palm(630,850,1.25)+banana(70,850,1.5)+thin([200,330,460,560].map(x=>R(x-9,720,18,140,'#8a6239')).join('')+R(160,560,440,176,'#d9b878')+R(150,724,460,18,'#8a6239')+P('M110 580Q200 420 270 360H490Q560 420 650 580Q380 610 110 580z','#b89352')+R(330,590,96,136,'#5c3f28')+R(200,604,90,74,'#5c3f28')+R(472,604,90,74,'#5c3f28'))+ln(rep(14,i=>`M${140+i*36} 578L${n1(282+i*15)} 368`),'#97743c',4)+ln(rep(10,i=>`M${168+i*46} 566V722`)+'M164 640H596','#b5914f',3)+P('M336 742L300 860H352L370 742z','#8a6239',SK3)+ln('M326 770H362M318 800H358M310 832H354','#5c3f28',6)+P('M200 602L196 566L294 566L290 602z','#c9a663',SK3)+floor('#b3a065',850)+bush(560,880,.9)+[120,430,640].map((x,i)=>E(x,950+i*60,40,8,'#9d8b54')).join(''),
sala:(t,f,s)=>{const D=(s.props||[]).some(p=>p.type=='door');return R(-200,-200,1120,1100,'#f0dcb6')+R(-200,-200,1120,420,'#e8cfa2')+win(60,300,190,220,t=='night'?'#27336a':'#bfe6f2')+curtain(34,284,62,262,'#d98274')+curtain(214,284,62,262,'#d98274')+R(26,276,258,12,'#8a5a34',5)+(D?'':R(420,300,120,150,'#fff',3,'stroke="#8a5a34" stroke-width="10"')+C(462,352,16,'#c98a56')+C(500,352,16,'#c98a56')+P('M436 440Q462 372 480 400Q500 372 526 440z','#3f6fb5')+R(568,320,84,66,'#fff',3,'stroke="#8a5a34" stroke-width="8"')+P('M574 380L600 346L618 364L630 352L648 380z','#86b878'))+P('M344 330V400M324 352H364','none','stroke="#8a5a34" stroke-width="12"')+G(`translate(${D?-170:0} 0)`,thin(R(150,636,420,134,'#4f8a7c',26)+R(120,716,480,114,'#5fa293',26)+R(176,690,180,50,'#6fb3a3',16)+R(364,690,180,50,'#6fb3a3',16)+P('M206 690l44 -46l40 46z','#f2c94c')))+(D?'':pot(646,838,1.4))+R(-200,838,1120,16,'#a97c50')+floor('#cda06d')+planks('#cda06d',862)+E(360,1010,300,54,'#b5674e')+E(360,1010,260,42,'#c97f62')},
kitchen:(t,f)=>R(-200,-200,1120,1100,'#dfe9dc')+ln(rep(6,i=>`M-200 ${560+i*48}H920`)+rep(17,i=>`M${-60+i*52} 560V800`),'#c8d6c5',3)+win(430,280,190,190,t=='night'?'#27336a':'#bfe6f2')+thin(R(40,300,300,24,'#a7774a',3)+[70,120,176,236,290].map((x,i)=>R(x-18,252+(i%2)*8,36,48-(i%2)*8,['#e0402f','#f2c23a','#fff','#6fb04f','#8a5a34'][i],5)).join('')+ln('M70 330v26M130 330v22M196 330v30','#6b5a4a',5)+C(70,384,28,'#6d7680')+C(130,378,24,'#8a949c')+R(178,360,36,60,'#b98a58',6)+R(-40,690,560,26,'#c9b89c',4)+R(-30,716,540,140,'#a7774a')+[60,240,420].map(x=>R(x-70,734,150,104,'#b98a58',5)+C(x+56,786,6,'#f2c94c')).join('')+R(300,660,150,34,'#3b4451',5)+E(340,652,30,8,'#d8e2e8')+R(302,610,78,46,'#9aa4b0',8)+R(544,430,150,426,'#eef2f4',12)+P('M544 580H694M560 540V500M560 640V700','none','stroke-width="6"'))+P(`M330 602q-14 -26 4 -44t-2 -44`,'none',`stroke="#fff" stroke-width="7" opacity="${(.4+.3*Math.sin(f*3)).toFixed(2)}" stroke-linecap="round"`)+R(-200,846,1120,12,'#b9a98c')+floor('#d5c3a0',856)+tiles('#d5c3a0',856),
bedroom:(t,f)=>{const n=t=='night';return R(-200,-200,1120,1100,n?'#4a4f7d':'#c3d0e6')+win(420,290,220,230,n?'#141c44':'#bfe6f2')+(n?C(585,350,22,'#fdf3cf'):'')+curtain(392,276,56,268,n?'#6a5a8c':'#e8a9a0')+curtain(612,276,56,268,n?'#6a5a8c':'#e8a9a0')+R(384,268,292,12,'#8a5a34',5)+poster(90,330,110,140,'#f2c94c',C(145,390,28,'#e0402f')+T(145,452,20,'IDOL',INK))+R(250,350,90,70,'#fff',3,'stroke="#8a5a34" stroke-width="8"')+P('M256 414L280 376L300 398L312 386L334 414z','#6fa77a')+inked(R(20,560,40,290,'#7a4a2b',8)+R(40,690,430,110,'#fff',14)+R(170,680,310,130,'#c65b6b',16)+R(65,650,110,60,'#fff',20))+ln('M200 720H470M200 760H470','#d98a96',5)+thin(R(530,700,130,150,'#a7774a',5)+R(544,722,102,46,'#b98a58',4)+R(544,780,102,46,'#b98a58',4)+P('M570 700L580 668H610L620 700z','#7a5233')+P('M556 668L578 610H612L634 668z',n?'#ffe9a8':'#f3e2b8'))+(n?C(595,650,110,'#ffe9a8','opacity=".16"'):'')+floor(n?'#6b5a5e':'#c9a27a')+planks(n?'#6b5a5e':'#c9a27a',866)+E(330,985,250,40,n?'#5a5f94':'#9fb6d6')},
classroom:(t,f,s)=>R(-200,-200,1120,1100,'#f4e9c8')+R(-200,640,1120,220,'#9cc3a4')+R(-200,632,1120,12,'#7ba886')+((s.people||[]).some(p=>ageOf(STORY.cast[p.id])=='teen')?'':rep(23,i=>T(-10+i*34,292,25,'ABCDEFGHIJKLMNOPQRSTUVW'[i],['#e0402f','#3f6fb5','#4f9b4a'][i%3])))+R(110,320,500,250,'#2f6b4f',4,'stroke="#8a5a34" stroke-width="16"')+ln('M150 372q14 -14 28 0t28 0t28 0t28 0M150 412h170M150 446h130M440 380h110M440 380v96h110v-96M440 476l110 -96','#dfeee2',5)+R(110,574,500,14,'#8a5a34')+R(150,566,34,8,'#fff')+R(560,562,38,12,'#5c6b78',3)+poster(-10,350,86,120,'#fff',C(33,396,24,'#8fd0ea')+P('M18 398q8 -16 20 -6t10 10q-14 12 -30 -4z','#6fb04f')+T(33,452,15,'MAPA',INK))+poster(644,350,90,120,'#fff',[0,1,2,3].map(i=>R(656,366+i*24,66,14,['#e0402f','#f2c23a','#3f8fc4','#6fb04f'][i],3)).join(''))+poster(330,226,60,44,'#2456a8',R(330,248,60,22,'#c8242f')+P('M330 226l28 22l-28 22z','#fff'))+[80,250,470,640].map(x=>seat(x,858,.8)).join('')+floor('#cfae80')+planks('#cfae80',866),
school:(t,f,s)=>heaven(t,f)+hills('#9cc79a',650)+thin(R(-60,470,840,380,'#efe0b4')+R(-60,650,840,18,'#4f8a5c')+R(-80,430,880,46,'#4f8a5c')+R(230,330,260,120,'#efe0b4')+P('M210 336L360 250L510 336z','#4f8a5c')+R(306,700,108,150,'#6e3b22',4)+P('M360 700V850','none'))+T(360,402,n1(Math.min(34,330/(s.name||'PAARALAN').length)),s.name||'PAARALAN','#2f5f3c')+[-10,110,460,580].map(x=>jal(x,520,90,90,t)+jal(x,700,90,90,t)).join('')+flagPH(640,560,.9)+tree(30,880,.9)+bush(560,866,.8)+bush(210,866,.7)+floor('#c9b990')+E(360,1010,420,70,'#d6c8a2'),
church:(t,f)=>heaven(t,f)+tree(20,860,1.2)+tree(700,860,1.1)+thin(R(140,430,440,420,'#dcc9a2')+R(500,300,120,550,'#d2bd93')+P('M490 306L560 210L630 306z','#a8452f')+P('M120 436Q240 420 270 330Q360 270 450 330Q480 420 600 436z','#dcc9a2')+R(130,428,460,16,'#c3ab7c')+[180,270,430].map(x=>R(x-10,444,20,406,'#cdb78c')).join('')+R(120,640,480,14,'#c3ab7c')+P('M300 850V730Q360 660 420 730V850z','#6e3b22')+P('M360 700V850','none')+P('M526 420V372Q560 330 594 372V420z','#5c4a34')+C(560,392,14,'#c9a34a')+C(360,500,40,'#8fc4dd'))+ln('M360 460V540M320 500H400M332 472L388 528M388 472L332 528','#f6f0dd',5)+[210,480].map(x=>P(`M${x} 600V550Q${x+20} 520 ${x+40} 550V600z`,'#8fc4dd',SK3)).join('')+P('M360 326V250M336 274H384','none','stroke="#7a5233" stroke-width="12" stroke-linecap="round"')+P('M560 212V160M544 178H576','none','stroke="#7a5233" stroke-width="9" stroke-linecap="round"')+thin(R(270,850,180,14,'#cdb78c')+R(250,864,220,16,'#c3ab7c'))+floor('#bfb092',872)+tiles('#bfb092',880),
altar:(t,f)=>R(-200,-200,1120,1100,'#f3e8cf')+P('M-200 900V200Q360 -160 920 200V900z','#e9dabb')+thin([30,690].map(x=>R(x-34,250,68,600,'#dccaa3')+R(x-46,236,92,26,'#cdb78c')+R(x-46,810,92,40,'#cdb78c')).join(''))+[120,520].map((x,i)=>P(`M${x} 560V380Q${x+40} 300 ${x+80} 380V560z`,'#8fc4dd','stroke="#c9a34a" stroke-width="8"')+P(`M${x+6} 470h68v-60h-68z`,i?'#e5a437':'#d9737f')+P(`M${x+6} 552h68v-50h-68z`,i?'#7fb38a':'#7f8fd0')+ln(`M${x+40} 340V556M${x+4} 470h72`,'#c9a34a',5)).join('')+thin(P('M236 700V330Q360 170 484 330V700z','#c9a34a')+P('M262 700V344Q360 214 458 344V700z','#7a3040'))+P('M360 270V590M282 372H438','none','stroke="#5c3720" stroke-width="22" stroke-linecap="round"')+ln('M360 360V470M360 372Q324 356 300 368M360 372Q396 356 420 368M360 470L350 540M360 470L368 540','#f0d9b8',13)+C(360,342,17,'#f0d9b8')+thin(R(210,690,300,24,'#fff',3)+P('M222 714H498V840H222z','#fdf8ea')+R(330,740,60,70,'#c9a34a',4))+P('M360 752V800M344 768H376','none','stroke="#fff" stroke-width="7"')+[240,276,444,480].map(x=>R(x-5,650,10,42,'#fff')+C(x,642,n1(7+1.5*Math.sin(f*9+x)),'#f6b73c')).join('')+pot(170,850,1.1,'#c9a34a')+pot(550,850,1.1,'#c9a34a')+R(-200,840,1120,20,'#cdb78c')+floor('#d9c9a4',858)+P('M270 1300L316 858H404L450 1300z','#a83246')+[868,930].map((y,i)=>pew(y,1+i*.22)).join(''),
office:(t,f)=>R(-200,-200,1120,1100,'#e3e8ec')+[40,280,520].map(x=>win(x,270,170,230,t=='night'?'#27336a':'#bfe6f2')+rep(5,i=>R(x+8,284+i*16,154,5,'#fff',2))).join('')+C(660,196,34,'#fff',SK3)+ln('M660 196V174M660 196H676',INK,5)+thin(R(60,700,600,28,'#a7774a',6)+R(90,728,24,120,'#7a5233')+R(606,728,24,120,'#7a5233')+R(480,728,126,110,'#b98a58')+R(270,585,170,112,'#3b4451',8)+R(284,598,142,84,'#8fd0ea')+R(338,696,36,8,'#3b4451')+R(120,650,90,50,'#fff',3)+R(500,664,34,36,'#e0402f',5)+R(-60,560,110,290,'#9aa4b0',5)+[600,680,760].map(y=>R(-46,y-30,82,60,'#aab4be',4)+R(-16,y-6,22,8,'#5c6b78')).join(''))+ln('M132 664H196M132 678H180','#8a94a0',4)+pot(650,850,1.5,'#dfe5ea')+floor('#aeb7bf')+tiles('#aeb7bf',856),
street:(t,f)=>{const n=t=='night';return heaven(t,f)+hills('#9dbb98',640)+thin(R(-60,470,210,390,'#e5b77a')+roof(-60,474,210,70,'#8f6a4a')+R(150,520,190,340,'#8fbab4')+roof(150,524,190,60,'#a8452f')+R(340,430,190,430,'#dba092')+R(340,640,190,14,'#b97868')+R(330,418,210,20,'#b97868')+R(530,500,240,360,'#e8d398')+roof(530,504,240,70,'#5f7f6d'))+jal(-20,560,80,80,n)+jal(190,590,84,80,t)+jal(366,480,60,80,t)+jal(446,480,60,80,t)+jal(570,590,84,80,t)+thin(R(80,700,62,150,'#7a5233',3)+R(290,710,44,140,'#7a5233',3)+R(400,700,66,150,'#6e4a36',3)+R(560,700,170,130,'#3a2a22')+P('M548 712H744L728 672H564z','#e0402f'))+T(646,700,20,'LOAD NA DITO','#fff')+rep(8,i=>R(574+(i%4)*38,722+(i>3?52:0),24,38,['#f2c23a','#4aa3d8','#7bbf5a','#f08cae'][i%4],3))+wires(330)+(n?C(80,380,90,'#ffe9a8','opacity=".18"'):'')+ln('M150 706Q240 740 330 700','#6b5a4a',3.5)+[176,216,258,294].map((x,i)=>R(x,716+(i%2)*6,26,40,['#e5557c','#fff','#4aa3d8','#f2c94c'][i],2,SK3)).join('')+pot(170,852,.7)+pot(500,852,.8)+R(-200,846,1120,40,'#cfc7ba')+R(-200,882,1120,8,'#a39b8e')+floor('#8a8884',888)+[60,520].map((x,i)=>ln(`M${x} ${960+i*90}l40 14l20 -8l44 18`,'#77756f',4)).join('')},
city:(t,f)=>heaven(t,f)+[[-40,300],[90,420],[210,230],[350,370],[470,190],[610,330]].map(([x,y],i)=>R(x,y,125,700,['#7d94b2','#9bafc8','#6d84a4'][i%3])+rep(12,k=>R(x+18+(k%3)*33,y+30+Math.floor(k/3)*62,20,30,t=='night'?'#ffe08a':'#d6e6f3'))).join('')+R(-200,640,1120,26,'#b9b4aa')+rep(5,i=>R(-60+i*190,666,40,180,'#a8a399'))+thin(R(80,596,470,46,'#f4f4f0',12)+rep(6,i=>R(100+i*74,604,52,22,'#8fd0ea',4))+R(80,630,470,8,'#e0402f'))+tree(30,850,.6)+tree(690,850,.6)+R(-200,830,1120,56,'#cfc7ba')+floor('#7f7f82',880)+rep(5,i=>R(-60+i*190,1150,110,14,'#f3e6b5')),
store:(t,f,s)=>heaven(t,f)+hills('#93bd8b',660)+wires(290)+thin(R(80,440,560,410,'#6fa595')+P('M40 470L90 392H650L690 470z','#9aa4a8')+R(130,540,460,190,'#3a2a22')+R(110,726,500,30,'#a7774a',4)+R(110,756,500,94,'#7fb3a3'))+ln(rep(17,i=>`M${62+i*38} 468L${106+i*33} 394`),'#7c878c',4)+R(180,408,360,58,'#d8372f',6,SK3)+T(360,447,n1(Math.min(32,500/(s.name||'SARI-SARI STORE').length)),s.name||'SARI-SARI STORE','#fff')+rep(14,i=>R(150+(i%7)*62,566+(i>6?84:0),36,52,['#e0402f','#f2c23a','#4aa3d8','#7bbf5a','#f08cae'][i%5],5)+R(156+(i%7)*62,580+(i>6?84:0),24,12,'#fff',2))+ln('M136 634H586','#8a5a34',8)+rep(9,i=>ln(`M${160+i*50} 542v18`,'#cfd4d8',3)+R(149+i*50,556,22,34,['#f2c94c','#e5557c','#fff','#6fb04f'][i%4],3))+ln(rep(13,i=>`M${136+i*38} 540V726`),'#cfd4d8',3,'opacity=".7"')+R(130,772,130,60,'#fff',4,SK3)+T(195,796,19,'LOAD · ICE','#2456a8')+T(195,820,17,'BAWAL UTANG','#d8372f')+R(470,772,110,60,'#f2c94c',4,SK3)+T(525,810,22,'SOFTDRINKS',INK,'textLength="96"')+thin(R(20,790,110,14,'#a7774a',4)+R(32,804,10,50,'#7a5233')+R(108,804,10,50,'#7a5233'))+floor('#b9ab91')+E(360,1000,430,60,'#c7ba9f'),
market:(t,f)=>heaven(t,f)+R(-200,380,1120,480,'#cdbb9c')+[[-60,'#e0402f'],[230,'#3f8fc4'],[520,'#e5a437']].map(([x,c],q)=>thin(R(x+10,540,12,300,'#7a5233')+R(x+238,540,12,300,'#7a5233')+P(`M${x-6} 548L${x+26} 450H${x+234}L${x+266} 548z`,c)+[0,1,2].map(i=>P(`M${x+26+i*70} 450h35l${i-1>0?10:i?2:-6} 98h-45z`,'#fff','opacity=".55"')).join('')+R(x+5,726,250,122,'#b97f48')+R(x+5,716,250,20,'#d3a56c',3))+[0,1,2,3,4].map(i=>q==1?G(`translate(${x+34+i*48} ${716}) scale(.42)`,inked(PROP.fish(['#8fb3c4','#c98f86','#a9b8a0'][i%3]))):C(x+32+i*48,704,21,['#6fb04f','#e8772e','#f2c23a','#c0392b','#8f5aa0'][(i+q)%5],SK3)+C(x+55+i*42,684,17,['#e0402f','#f2c23a','#6fb04f'][(i+q)%3],SK3)).join('')+R(x+80,744,96,38,'#fff',3,SK3)+T(x+128,772,24,['₱60/k','₱180','₱45'][q],'#d8372f')+ln(`M${x+130} 548v34`,'#6b5a4a',3)+C(x+130,592,13,'#fff3c4',SK3)).join('')+floor('#ab9f8c')+E(520,990,120,14,'#9a8f7e')+E(120,1080,150,16,'#9a8f7e'),
farm:(t,f)=>heaven(t,f)+P('M-200 640L120 400L330 620L540 440L920 660V900H-200z','#7fae96')+P('M-200 660L20 520L200 650L420 560L920 680V900H-200z','#93bd9a')+R(-200,660,1120,300,'#a9cf6a')+[0,1,2,3,4].map(i=>R(-200,676+i*i*9+i*18,1120,8+i*2,'#8fb655')).join('')+rep(26,i=>ln(`M${-120+i*36} ${n1(812+(i%3)*10)}q${n1(3*Math.sin(f*1.5+i))} -22 ${n1(-6+3*Math.sin(f*1.5+i))} -40M${-120+i*36} ${812+(i%3)*10}q4 -24 12 -36`,i%2?'#c9b84a':'#7fa844',5))+G('translate(150 700) scale(.42)',inked(PROP.carabao()))+thin(P('M500 640L560 570L620 640z','#b89352')+R(516,640,88,56,'#d9b878'))+palm(660,740,.8)+floor('#b99a63',860)+E(200,960,170,14,'#a88a55')+E(560,1060,190,16,'#a88a55')+[60,390,650].map((x,i)=>ln(`M${x} ${900+i*36}l-8 -18M${x} ${900+i*36}l2 -22M${x} ${900+i*36}l12 -15`,'#8fa04a',5)).join(''),
beach:(t,f)=>heaven(t,f)+P('M420 640Q520 560 640 600T920 640z','#6fa58f')+R(-200,620,1120,260,'#3fa9c4')+R(-200,620,1120,60,'#6cc0d4')+[0,1,2].map(i=>P(`M${n1(-200+20*Math.sin(f+i))} ${690+i*50}q60 -14 120 0t120 0t120 0t120 0t120 0t120 0t120 0t120 0t120 0`,'none','stroke="#fff" stroke-opacity=".5" stroke-width="6"')).join('')+G(`translate(520 ${n1(700+4*Math.sin(f*1.3))})`,thin(P('M-120 0H120Q100 34 80 34H-80Q-100 34 -120 0z','#fff')+R(-120,-6,240,10,'#3466b0',4)+P('M-4 -8V-130L80 -20z','#f2c94c')+ln('M-150 40H150M-90 4L-110 40M90 4L110 40','#8a5a34',6)))+floor('#efd9a4',860)+P('M-200 866q80 -16 160 0t160 0t160 0t160 0t160 0t160 0t160 0V850H-200z','#fff','opacity=".7"')+palm(80,890,1.3)+[180,440,640].map((x,i)=>E(x,970+i*50,60,7,'#dfc68d')).join(''),
hospital:(t,f)=>R(-200,-200,1120,1100,'#e2f0ef')+R(-200,600,1120,20,'#7cc0b8')+R(-200,620,1120,240,'#cfe5e2')+win(500,280,160,200,t=='night'?'#27336a':'#bfe6f2')+R(300,290,90,90,'#fff',12,SK3)+R(332,303,26,64,'#e0402f')+R(313,322,64,26,'#e0402f')+thin(R(30,640,30,210,'#9fb0b8',6)+R(40,730,390,60,'#fff',10)+R(150,705,285,70,'#7cc0b8',12)+R(65,690,90,45,'#fff',18)+R(410,780,14,70,'#9fb0b8')+R(476,470,9,380,'#9fb0b8')+P('M456 476H506M466 476V492','none')+R(450,492,38,64,'#d8f0f6',8)+R(540,640,130,90,'#3b4451',8)+R(552,652,106,56,'#123a3a')+R(560,730,90,120,'#c8d6da',4))+ln('M556 684h26l9 -22l13 40l10 -18h40','#6ff2a0',4)+ln('M469 556Q470 640 420 700','#a9c4cc',4)+curtain(-60,250,96,520,'#a9d3cf')+floor('#c4d6d5')+tiles('#c4d6d5',856),
// a coffee shop, indoors: counter with espresso machine and pastry case, chalkboard menu, warm lamps, wooden floor
cafe:(t,f)=>{const n=t=='night',steam=(x,y,k)=>ln(`M${x} ${y}q${n1(9*Math.sin(f*2+k))} -14 0 -28t0 -26`,'#fff',5,`opacity="${n1((.35+.2*Math.sin(f*2.4+k))*100)/100}"`);
 return R(-200,-200,1120,1100,'#d9c3a5')+rep(8,j=>rep(8,i=>R(-200+i*150+(j%2)*75,196+j*42,142,34,['#b9694a','#c27453','#ae6043'][(i*2+j)%3],3)))+R(-200,-200,1120,390,'#5a4034')+R(-200,186,1120,12,'#3b2a20')
 // window to the street
 +R(-60,250,230,290,'#3b2a20',4)+R(-46,264,202,262,n?'#27336a':t=='rain'?'#9fb0bb':t=='sunset'?'#f6b98a':'#bfe6f2')+R(-30,400,70,126,n?'#1b244e':'#a9b8a6')+R(52,360,84,166,n?'#202a58':'#c3b39b')+[66,100].map(x=>R(x,384,22,30,n?'#ffdf91':'#e8efe8')+R(x,434,22,30,n?'#ffdf91':'#e8efe8')).join('')+ln('M55 264V526M-46 350H156','#3b2a20',7)
 // menu
 +thin(R(200,236,300,226,'#8a5a34',5)+R(213,249,274,200,'#26312c',2))+T(350,284,27,'COFFEE','#f7efd9')+ln('M240 298H460','#c9a34a',3)+['AMERICANO  ₱110','LATTE  ₱140','MOCHA  ₱150','TSOKOLATE  ₱120'].map((m,i)=>T(350,328+i*31,19,m,'#f7efd9')).join('')
 // shelf with cups and beans
 +thin(R(528,392,300,16,'#6b4a35')+[552,592,632].map(x=>P(`M${x-14} 366H${x+14}L${x+10} 392H${x-10}z`,'#fff')).join('')+[672,714].map((x,i)=>R(x-16,342,32,50,['#7b4b2a','#3f5f4c'][i],4)+R(x-10,358,20,14,'#f4ead6')).join('')+R(528,300,300,14,'#6b4a35')+[556,604,652,700].map((x,i)=>R(x-15,256,30,44,['#c9a34a','#8a5a34','#e9dcc0','#7b4b2a'][i],5)+R(x-17,248,34,10,'#3b2a20',3)).join(''))
 // counter
 +thin(R(236,640,700,216,'#6b4a35')+R(216,622,740,24,'#a86f42',4))+ln(rep(9,i=>`M${280+i*62} 652V846`),'#5a3d2b',4)
 +thin(R(566,500,170,122,'#c9ced6',9)+R(566,500,170,28,'#a83246',8)+R(584,560,134,14,'#5c6b78')+[610,684].map(x=>R(x-11,572,22,14,'#2a2f3a',3)+P(`M${x-13} 594H${x+13}L${x+9} 616H${x-9}z`,'#fff')).join('')+C(600,543,6,'#f2c94c')+C(622,543,6,'#e0402f'))+steam(612,590,0)+steam(686,590,2)
 +thin(R(270,508,250,114,'#e6f1f2',7)+R(270,560,250,7,'#a9b8bd')+R(270,604,250,18,'#8a5a34'))+[[300,'#d99a4e'],[350,'#c9803a'],[402,'#d99a4e'],[455,'#7b4b2a'],[496,'#e8b0c0']].map(([x,c])=>E(x,550,20,10,c,SK3)+E(x,595,20,10,shade(c,.12),SK3)).join('')
 // lamps
 +[110,350,590].map(x=>R(x-2,-200,4,310,INK)+P(`M${x-44} 158Q${x-38} 104 ${x} 102Q${x+38} 104 ${x+44} 158z`,'#2f2a2a',SK)+E(x,159,40,8,'#ffe9a8')+P(`M${x-40} 162L${x-120} 470H${x+120}L${x+40} 162z`,'#ffe2a0',`opacity="${n?.2:.11}"`)).join('')
 +pot(30,850,1.5,'#e9dcc0')+floor('#a9764b',850)+R(-200,846,1120,10,'#3b2a20')+planks('#a9764b',866)},
restaurant:(t,f)=>R(-200,-200,1120,1100,'#efcf9c')+R(-200,560,1120,290,'#b5704c')+R(-200,552,1120,14,'#8a4f32')+[120,360,600].map(x=>R(x-3,-200,6,470,INK)+P(`M${x-45} 320Q${x} 220 ${x+45} 320z`,'#d8372f',SK)+E(x,322,30,7,'#fff3c4')).join('')+R(60,370,250,150,'#fff',5,SK3)+T(185,406,26,'MENU','#d8372f')+['ADOBO  ₱70','SINIGANG  ₱85','SILOG  ₱65'].map((m,i)=>T(185,440+i*28,20,m,INK)).join('')+thin(R(380,440,300,120,'#dfe9ec',5)+R(380,556,300,24,'#c8d0d8')+[420,490,560,630].map((x,i)=>R(x-28,500,56,40,'#9aa4b0',5)+E(x,500,28,8,['#8a4a26','#c98a22','#6fb04f','#c0392b'][i])).join('')+R(90,730,540,26,'#e0402f',8)+R(140,756,24,94,'#5c3720')+R(556,756,24,94,'#5c3720')+E(250,722,60,12,'#fff')+E(470,722,60,12,'#fff')+R(348,680,24,50,'#8a4a26',5))+floor('#a58365')+tiles('#a58365',856),
jeepney:(t,f,s)=>heaven(t,f)+wires(300)+R(-200,640,1120,220,'#c9c0b2')+jeepSide(s,0,8)+floor('#8a8884',858)+rep(5,i=>R(-60+i*190,1150,110,14,'#f3e6b5')),
// the same jeepney on the road, seen from the side: the street slides by, the wheels turn, "jeep" on a line says go, slow or stop
jeep_road:(t,f,s)=>{const{d,v}=ride(s,f),x=(w,k)=>((-d*k)%w+w)%w;return heaven(t,f)+rep(4,i=>{const n=x(1400,260)+i*350-500;const q=((n+500)%1400)-420;return thin(R(n1(q),460+(i%2)*50,270,400,['#a98f78','#8f9fae','#b59a86','#93a58f'][i],3)+rep(4,j=>R(n1(q+28+(j%2)*124),500+(i%2)*50+(j>>1)*110,86,66,t=='night'?(i+j)%3?'#ffdf91':'#3b4566':'#cfe6ee',3)))})+R(-200,800,1120,60,'#b9b2a6')+rep(3,i=>{const q=((x(1200,420)+i*400)%1200)-240;return R(n1(q),420,12,440,'#5d6470')+R(n1(q),420,84,12,'#5d6470',4)+(t=='night'?P(`M${n1(q+44)} 436L${n1(q-40)} 858H${n1(q+190)}L${n1(q+88)} 436z`,'#ffe9a8','opacity=".22"')+E(n1(q+66),436,26,9,'#fff3c4'):E(n1(q+66),436,26,9,'#dfe5ea'))})+floor('#75747a',858)+rep(6,i=>R(n1(((x(1140,520)+i*190)%1140)-210),1010,110,14,'#f3e6b5'))+G(`translate(0 ${n1(60+2.5*v*Math.sin(f*13))})`,jeepSide(s,d,3))+(t=='night'?P('M712 780L1000 730V930L712 830z','#ffe9a8','opacity=".35"'):'')},
// the driver's seat, seen through the windshield. Driver at x 220, passengers behind at x 480 and 600, y -190, scale .62
jeep_drive:(t,f,s)=>{const{d}=ride(s,f),out=t=='night'?'#27336a':t=='rain'?'#93a6b3':t=='sunset'?'#f6b98a':'#bfe6f2',far=t=='night'?'#1b244e':'#8fa58c',lamp=t=='night'?'#ffdf91':'#dfe8d8';
 const side=(k,n)=>{const X=v=>k<0?v:750-v;return`<clipPath id="jw${n}"><path d="M${X(-200)} 250L${X(285)} 430V570L${X(-200)} 640z"/></clipPath><g clip-path="url(#jw${n})">${R(-300,200,1400,500,out)}${rep(5,i=>{const u=((d*.55+i/5)%1+1)%1,q=1-(1-u)**2,x=L(-260,285,q),z=L(1,.22,q);return R(n1(X(x)-75*z),n1(500-250*z),n1(150*z),n1(420*z),i%2?far:shade(far,.15),3)+C(n1(X(x)),n1(500-110*z),n1(17*z),lamp)})}</g>`+P(`M${X(-200)} 250L${X(285)} 430V570L${X(-200)} 640z`,'none',SK)+ln([20,165].map(v=>{const q=(v+200)/485;return`M${X(v)} ${n1(L(250,430,q))}V${n1(L(640,570,q))}`}).join(''),'#8f99a3',13)};
 return R(-200,-200,1120,1500,'#d9dee3')+P('M-200 -200H920V250L465 430H285L-200 250z','#e6d9bb')+ln('M-200 60L290 370M920 60L460 370M120 -200L330 420M600 -200L420 420','#cbbb95',5)+side(-1,'a')+side(1,'b')
 +thin(R(285,430,180,330,out)+P('M285 610H465V760H285z','#6f6e74'))+rep(4,i=>{const u=((d*.8+i/4)%1+1)%1,z=1-u;return R(n1(375-5*z-1),n1(L(620,752,z*z)),n1(4+9*z),n1(4+20*z),'#f3e6b5')})+rep(3,i=>{const u=((d*.55+i/3)%1+1)%1;return[-1,1].map(k=>C(n1(375+k*L(84,14,u)),n1(L(520,596,u)),n1(L(9,2,u)),lamp)).join('')})
 +thin(P('M-200 700L285 600V680L-200 860z','#a83246')+P('M-200 860L285 680V740L-200 980z','#8a2a3b')+P('M950 700L465 600V680L950 860z','#a83246')+P('M950 860L465 680V740L950 980z','#8a2a3b'))+P('M285 740H465L700 1300H50z','#8f979d')},
// right outside someone's front door
doorstep:(t,f)=>R(-200,-200,1120,1100,t=='night'?'#c9b186':'#efd3a2')+P('M-200 -200H920V210H-200z','#a8452f')+ln(rep(15,i=>`M${-190+i*76} -200V206`),'#8c3725',5)+R(-200,206,1120,20,'#7a4a2b')+R(-200,760,1120,100,'#b98a68')+thin(R(300,300,290,560,'#7a4a2b',4)+R(318,318,254,542,'#9a653c',3)+R(346,350,198,200,'#ad7447',4)+R(346,586,198,240,'#ad7447',4)+C(546,570,11,'#f2c94c'))+jal(40,400,150,180,t)+thin(R(640,380,40,60,'#fff3c4',6)+R(632,368,56,16,'#5c3f28',4))+pot(100,872,1.3)+pot(664,872,1.2,'#8a6aa0')+floor('#c4b8a4',858)+tiles('#c4b8a4',862)+R(290,870,320,60,'#8a5a5a',8)+T(450,910,28,'WELCOME','#f1e3c8'),
jeep_in:(t,f)=>{const s=(f*160)%240;return R(-200,-200,1120,1700,'#c8d0d8')+R(-200,330,1120,250,t=='night'?'#27336a':t=='rain'?'#9fb0bb':'#bfe6f2')+rep(7,i=>R(n1(-260+i*240-s),400,120,180,['#c9b290','#9fbab0','#cf9f90'][((i+Math.floor(f*160/240))%3+3)%3]))+[-40,160,360,560,760].map(x=>R(x-12,320,24,270,'#9aa4b0',4,SK3)).join('')+R(-200,240,1120,90,'#3466b0')+rep(9,i=>P(`M${-60+i*100} 285l16 -24l16 24l-16 24z`,['#f2c23a','#e0402f'][i%2]))+R(-200,336,1120,12,'#dfe5ea',5,SK3)+[60,260,460,660].map(x=>ln(`M${x} 348v34`,'#6b5a4a',5)+C(x,396,14,'none','stroke="#e8edf0" stroke-width="7"')).join('')+thin(R(-200,590,1120,130,'#a83246',10)+R(-200,730,1120,76,'#c0455a',12))+ln([40,240,440,640].map(x=>`M${x} 600V716`).join(''),'#7f2436',4)+R(-200,806,1120,60,'#7f8a92')+floor('#8f979d',860)+ln(rep(8,i=>`M-200 ${880+i*46}H920`),'#7f878d',4)},
court:(t,f)=>heaven(t,f)+hills('#8fbf86',650)+thin(R(-60,440,180,410,'#e0c795')+R(600,480,200,370,'#8fbab4')+ln('M-200 700H920M-200 760H920','#8f9a9d',5)+R(346,470,18,390,'#7d8a92')+R(250,350,210,140,'#fff',5)+R(316,410,78,58,'none',0,'stroke="#d8372f" stroke-width="8"')+E(355,494,42,10,'none','stroke="#e8772e" stroke-width="8"'))+ln('M315 498L330 548M340 503L344 550M370 503L366 550M395 498L380 548M322 522H388M328 544H382','#fff',4)+bunting(240)+floor('#c98a62',850)+ln('M-200 950H920M160 850L60 1300M560 850L660 1300','#fff',8)+E(360,1090,230,60,'none','stroke="#fff" stroke-width="8"'),
stage:(t,f)=>R(-200,-200,1120,1100,'#7a3040')+rep(12,i=>R(-160+i*88,-200,40,1050,'#8a3a4c'))+P('M-200 -200H920V270Q800 330 700 260Q600 340 480 262Q360 340 240 262Q120 340 20 260Q-80 330 -200 270z','#5f2231')+thin(R(130,340,460,170,'#fbf3dc',8))+ln('M150 360H570V490H150z','#c9a34a',5)+flagPH(60,430,1.1)+pot(200,850,1.4,'#c9a34a')+pot(540,850,1.4,'#c9a34a')+R(-200,840,1120,20,'#5c3720')+floor('#a7774a',858)+planks('#a7774a',866),
cemetery:(t,f)=>heaven(t,f)+hills('#8fb58a',640)+tree(640,820,1.3)+thin([[60,640,120],[230,680,100],[420,650,120]].map(([x,y,w])=>R(x,y,w,850-y,'#dfe0dc',4)+P(`M${x+w/2} ${y}v-74M${x+w/2-24} ${y-50}h48`,'none','style="stroke:#c3c5c0;stroke-width:15"')+R(x+18,y+30,w-36,56,'#f4f4f0',3)).join('')+R(-60,820,900,34,'#cfd0ca'))+ln('M84 688h72M84 706h50M252 728h56M444 698h72M444 716h50','#9a9c96',4)+[110,270,470].map(x=>C(x-14,838,10,'#e5557c')+C(x+4,834,11,'#fff')+C(x+20,839,9,'#f2c94c')).join('')+floor('#9dbb78',850),
plain:(t,f,s)=>R(-200,-200,1120,1700,s.color||'#f2c879')+floor('rgba(0,0,0,.12)')
};
// signs of an occasion, added over any place
const DECOR={
 birthday:()=>bunting(210)+[[70,'#e5557c'],[126,'#f2c94c'],[640,'#4aa3d8'],[690,'#6fb04f']].map(([x,c],i)=>ln(`M${x} ${430+i%2*30}Q${x+10} 520 ${x-6} 600`,'#8a7a6a',3)+E(x,390+i%2*30,34,42,c,SK3)).join(''),
 fiesta:()=>bunting(210)+bunting(330),christmas:()=>rep(12,i=>C(-20+i*68,250+Math.abs((i%4)-2)*16,10,['#e0402f','#f2c94c','#6fb04f','#4aa3d8'][i%4],SK3))+G('translate(600 480) scale(.8)',inked(PROP.parol())),
 wedding:()=>P('M-120 214Q100 330 360 214T840 214','none','stroke="#fff" stroke-width="26" stroke-linecap="round" opacity=".9"')+[-20,170,360,550,740].map((x,i)=>C(x-14,232+(i%2)*46,15,'#f4b6c2',SK3)+C(x+12,228+(i%2)*46,17,'#fff',SK3)).join(''),
 graduation:()=>R(110,206,500,74,'#23407a',5,SK3)+T(360,254,34,'ARAW NG PAGTATAPOS','#f2c94c','textLength="450"'),
 funeral:()=>[90,630].map(x=>ln(`M${x} 850L${x-40} 560M${x} 850L${x+40} 560`,'#7a5233',7)+C(x,600,58,'#4f9b4a',SK3)+rep(8,i=>C(n1(x+44*Math.cos(i*.785)),n1(600+44*Math.sin(i*.785)),13,i%2?'#fff':'#f2e3a0'))+R(x-54,650,108,24,'#fff',2,SK3)+T(x,668,15,'CONDOLENCE',INK,'textLength="96"')).join('')
};
DECOR.party=DECOR.birthday;
/* what stands between the camera and the people */
const FRONT={
 jeep_drive:(t,f,s)=>{const{v}=ride(s,f),sw=6*v*Math.sin(f*3);return P('M-200 -200H920V1500H-200zM34 70V900H686V70z','#3466b0','fill-rule="evenodd" '+SK)+P('M34 70H686V120Q360 86 34 120z','#2b5694')+P('M470 120L560 120L300 880H200z','#fff','opacity=".07"')
  +G(`translate(622 104) rotate(${n1(sw)})`,ln('M0 0V120','#7a4a2b',4)+rep(6,i=>C(0,14+i*18,6,i%2?'#c9a34a':'#7a4a2b'))+P('M0 122V176M-17 138H17','none','stroke="#c9a34a" stroke-width="9" stroke-linecap="round"'))
  +P('M-200 900Q360 850 920 900V1500H-200z','#39465c',SK)+P('M-200 926Q360 876 920 926','none','stroke="#5b6b86" stroke-width="8"')+thin(C(470,950,34,'#f4f1ea')+C(552,950,24,'#f4f1ea'))+ln(`M470 950L${n1(470+24*Math.cos(-2.6+2*v))} ${n1(950+24*Math.sin(-2.6+2*v))}`,'#d8372f',5)+thin(R(600,900,70,60,'#c79257',4)+C(620,900,12,'#f2c94c')+C(646,898,12,'#c8d0d8'))
  +(t=='rain'?G(`rotate(${n1(-6+30*Math.sin(f*4))} 520 890)`,ln('M520 890V640',INK,10)):'')}
};

/* stage.js: turns story.json into a timeline and draws any moment of it: camera, moves, handoffs, transitions, captions */
const TL=[];let DUR=0,MODERN=false;
const OUTDOOR=[...OUT,'city','plain'];
function chunk(s){s=s.trim();if(s.length<=46)return s?[s]:[];const w=s.split(/\s+/);let b=1,best=1e9,n=0;w.slice(0,-1).forEach((x,i)=>{n+=x.length+1;const c=Math.abs(n-s.length/2)-(/[,.;:!?…—]["”]?$/.test(x)?9:0);if(c<best){best=c;b=i+1}});return[...chunk(w.slice(0,b).join(' ')),...chunk(w.slice(b).join(' '))]}
function rows(s){if(s.length<=20)return[s];const w=s.split(' ');if(w.length<2)return[s];let b=1,best=1e9;for(let i=1;i<w.length;i++){const m=Math.max(w.slice(0,i).join(' ').length,w.slice(i).join(' ').length);if(m<best){best=m;b=i}}return[w.slice(0,b).join(' '),w.slice(b).join(' ')]}
const seen=p=>!p.hidden&&p.x>-150&&p.x<870,szOf=(id,p)=>sizeOf(STORY.cast[id])*(p.scale||1),copy=x=>JSON.parse(JSON.stringify(x));
const walkTime=(a,b,d)=>{const dist=Math.hypot(a.x-b.x,((a.y||0)-(b.y||0))*1.3);return dist<5?0:Math.min(d,Math.max(.4,dist/(b.run||/run/.test(b.pose||'')?620:330)))};
// people whose "face" was never given look at whoever is nearest
const faceAuto=st=>{const v=Object.values(st).filter(seen);v.forEach(p=>{if(!p._free)return;const o=v.filter(q=>q!==p).sort((a,b)=>Math.abs(a.x-p.x)-Math.abs(b.x-p.x))[0];p.face=o?Math.sign(o.x-p.x)||0:0})};
const STRONG=['shock','cry','angry','scared','love','laugh'];
function autoCam(l,li,st,prev,last,s){if(li==0||Object.values(st).some(p=>p.thought))return'wide';const on=Object.keys(st).filter(id=>seen(st[id]));
 if(Object.keys(l.set||{}).some(id=>l.set[id].x!==undefined)||l.give)return'wide';
 const m=on.find(id=>STRONG.includes(st[id].mood)&&st[id].mood!=prev[id].mood);let c=m?'close:'+m:l.who&&on.includes(l.who)?'medium:'+l.who:on.length==1?'medium:'+on[0]:on.length==2&&/^(close|medium)/.test(last)?`two:${on[0]},${on[1]}`:'wide';
 if(c==last&&c!='wide')c=on.length==2?`two:${on[0]},${on[1]}`:'wide';return c}
const k0Give=(l,id)=>l.give&&l.give.from==id;
/* the table people sit at: always in a cafe, elsewhere with "table":true on the scene; "table":false takes it away */
const mealOf=k=>{const L=TL.filter(x=>x.si==k.si),o={};if(k.s._table)for(const x of L)if(x.li<=k.li)for(const id in x.st){const p=x.st[id];if(!o[id]&&p.attable&&seen(p)&&(k.s.place=='restaurant'||L.some(y=>(y.st[id]||{}).pose=='eat')))o[id]=p.x}return Object.values(o)};
function tableAt(s,seats){if(!(s.table??(/^(cafe|restaurant)$/.test(s.place)&&!s.bgSvg))||!seats.length)return null;const v=seats.sort((a,b)=>a.x-b.x);let best=null;
 for(let i=1;i<v.length;i++){const g=v[i].x-v[i-1].x;if(g<=420&&(!best||g<best.g))best={g,x:(v[i].x+v[i-1].x)/2}}
 return{x:best?best.x:cl(v[0].x+v[0].d*150,110,610),round:s.place=='cafe'}}
const benchOf=(s,x,li)=>(s.props||[]).find(p=>p.type=='bench'&&li>=(p.from||0)&&li<=(p.to??99)&&Math.abs(p.x-x)<235*(p.scale||1));
function settle(s,st,li){for(const id in st){const p=st[id],b=p.seated=='chair'&&benchOf(s,p.x,li);
  if(b){p.seat=false;p.onBench=true;p.y=(b.y||GY+20)-GY-114*(b.scale||1)-SEAT*szOf(id,p)}else if(p.onBench&&!benchOf(s,p.x,li)){delete p.onBench;delete p.seat;p.y=0}
  const h=p.hold&&hold0(p).type;if(h&&(h=='camera'&&/^(stand|phone)$/.test(p.pose)||p.pose=='phone'&&h!='phone'&&HANG[h]===undefined))p.pose='hold'}}
function build(){STORY.scenes.forEach(s=>{if(s.place!='park'||s.bgSvg||(s.props||[]).some(p=>p.type=='bench'))return;const v=(s.people||[]).filter(p=>(p.seated||SEATED.includes(p.pose))&&p.seat!==false&&seen(p));if(v.length)s.props=[...(s.props||[]),{type:'bench',x:v.reduce((a,p)=>a+(p.x??360),0)/v.length}]});let t=0,lastCam='';MODERN=STORY.autocam??Object.values(STORY.cast).some(dressed);dressAll(STORY);
 STORY.scenes.forEach((s,si)=>{const st={},t0=t;(s.people||[]).forEach(p=>st[p.id]={mood:'neutral',pose:'stand',x:360,_free:p.face===undefined,...p,face:p.face??0});
  const seats=[],cups={};
  // the same people at the same place again: whoever was sitting there still sits, in the same seat
  (s.people||[]).forEach(p=>{const o=st[p.id];let was=false;if(si&&!s.fade&&!s.trans&&!s.bgSvg)for(let j=si-1;j>=0;j--){const z=STORY.scenes[j],e=z._end&&z._end[p.id];if(e){if(z.place==s.place&&!z.bgSvg&&seen(e)&&e.seated){was=e.seated;s._again=[...(s._again||[]),p.id];if((z._cups||{})[p.id]&&!p.hold)cups[p.id]=z._cups[p.id];if(p.x===undefined)o.x=e.x;if(p.pose===undefined)o.pose=RESTING[was]}break}if(z.fade||z.trans)break}takeSeat(o,was,false,p.seated)});
  settle(s,st,0);faceAuto(st);let after=null;
  s.lines.forEach((l,li)=>{if(after){after();after=null}const prev=copy(st);
   for(const k in l.set||{}){st[k]={...(st[k]||{}),...l.set[k]};if(l.set[k].face!==undefined)st[k]._free=false;const a=prev[k]||{};takeSeat(st[k],a.seated,a.x!==undefined&&Math.hypot(a.x-st[k].x,(a.y||0)-(st[k].y||0))>5,l.set[k].seated)}
   settle(s,st,li);const d=l.d||Math.max(1.3,l.say.length/14.5+.35)+(l.gap||0);let pass=null;
   if(l.give){const{from,to,what}=l.give,a=st[from],b=st[to];if(a&&b){const item=what||a.hold,dir=Math.sign(b.x-a.x)||1,keep=(l.set||{})[to]||{};a.hold=item;a.pose=b.pose='give';b.hold=null;a.face=dir;b.face=-dir;a._free=b._free=false;prev[from].hold=item;
     const wt=Math.max(walkTime(prev[from],a,d),walkTime(prev[to],b,d)),ta=t+Math.min(d-.5,wt+Math.min(.75,d*.35));pass={from,to,item,ta,tb:ta+.32};after=()=>{a.hold=null;a.pose=RESTING[a.seated]||'stand';b.hold=item;b.pose=keep.pose||RESTING[b.seated]||'hold'}}}
   faceAuto(st);
   const ch=chunk(l.say),tot=ch.reduce((a,c)=>a+c.length+3,0);let q=t;const sp=l.spoken?Math.min(l.spoken,d):d-.12;
   const caps=ch.map(c=>{const e=q+sp*(c.length+3)/tot,r=[q,e,c];q=e;return r});if(caps.length)caps[caps.length-1][1]=t+d;
   const cam=l.cam||s.cam||(MODERN?autoCam(l,li,st,prev,lastCam,s):'wide');lastCam=cam;
   for(const id in st){const p=st[id];if(p.seated=='chair'&&p.seat!==false&&seen(p)&&!(p.y<-60)&&!seats.some(q=>Math.abs(q.x-p.x)<90))seats.push({x:p.x,d:Math.sign(+p.face||0)||(p.x<360?1:-1)});
    if(p.hold&&hold0(p).type=='cup')cups[id]=p.seated?p.hold:null;else if(!p.seated||k0Give(l,id))cups[id]=null}
   TL.push({s,si,li,left:Object.keys(cups).filter(id=>cups[id]&&!st[id].hold).map(id=>({id,cup:cups[id]})),t0:t,t1:t+d,l,caps,prev,st:copy(st),cam,pass});t+=d});
  s._end=copy(st);s._cups=cups;s._table=tableAt(s,seats);
  const old=STORY.scenes[si-1];if(!s._table&&s.table!==false&&!s.bgSvg&&old&&old._table&&old.place==s.place&&!s.fade&&!s.trans)s._table=old._table;
  TL.filter(x=>x.si==si).forEach(x=>{x.s0=t0;x.s1=t;if(s._table)for(const q of[x.st,x.prev])for(const id in q)q[id].attable=q[id].seated=='chair'&&Math.abs(q[id].x-s._table.x)<230})});
 // chairs and desks: there before anyone sits down, and still there when they get up, also in the next scene at the same place
 let left=[];STORY.scenes.forEach((s,si)=>{const L=TL.filter(k=>k.si==si),o=STORY.scenes[si-1],all=o&&o.place==s.place&&!s.fade&&!s.trans&&!s.bgSvg&&!o.bgSvg&&(o.time||'day')==(s.time||'day')?left.slice():[];
  L.forEach(k=>{for(const id in k.st){const p=k.st[id];if(['chair','desk'].includes(p.seated)&&p.seat!==false&&seen(p)&&!all.some(c=>Math.abs(c.x-p.x)<90&&Math.abs(c.y-(p.y||0))<60))all.push({x:p.x,y:p.y||0,sz:szOf(id,p),desk:p.seated=='desk'})}});
  left=all;L.forEach(k=>k.chairs=all)});
 TL.forEach((k,i)=>k.next=TL[i+1]);DUR=t+(STORY.tail??.6)}

/* ---------- camera ---------- wide, medium:id, close:id, two:a,b, item:type */
function headOf(id,p){const c=STORY.cast[id],B=bodyOf(c),r=rig(c,p,0,{seed:0,walk:0}),sc=szOf(id,p);if(p.pose=='lie')return{x:p.x-(p.face<0?-1:1)*165*sc,y:GY+(p.y||0)-95*sc,sc};return{x:p.x+r.headx*sc,y:GY+(p.y||0)+(r.heady+r.hip-B.hip)*sc,sc}}
function shotOf(k){const[shot,who='']=k.cam.split(':'),ids=who.split(',');
 if(shot=='item'){const q=(k.s.props||[]).find(p=>p.type==who&&k.li>=(p.from||0)&&k.li<=(p.to??99));if(q)return{z:1.75,x:q.x,y:(q.y||GY+20)-70*(q.scale||1)};
  const pk=Object.keys(k.st).find(id=>{const p=k.st[id].pocket;return p&&(p.type||p)==who});if(pk){const p=k.st[pk],h=headOf(pk,p);return{z:2.1,x:h.x+20*(facing(p)||1),y:h.y+150*h.sc}}
  const h=Object.keys(k.st).find(id=>k.st[id].hold&&hold0(k.st[id]).type==who)||(k.pass&&k.pass.from);if(h){const p=k.st[h],a=handAt(STORY.cast[h],rig(STORY.cast[h],p,0,{seed:0,walk:0}),facing(p)||1),sc=szOf(h,p);return{z:1.75,x:p.x+a[0]*sc,y:GY+(p.y||0)+a[1]*sc}}}
 if(shot=='two'){const v=ids.filter(id=>k.st[id]).map(id=>headOf(id,k.st[id]));if(v.length){const a=Math.min(...v.map(h=>h.x)),b=Math.max(...v.map(h=>h.x)),y=v.reduce((s,h)=>s+h.y,0)/v.length;return{z:cl(640/(b-a+270),1,1.42),x:(a+b)/2,y:y+120}}}
 if(k.st[ids[0]]&&shot=='feet'){const q=k.st[ids[0]];const z=szOf(ids[0],q);return{z:cl(2.6/z,2.5,3.5),x:q.x,y:GY+(q.y||0)-50*z}}
 if(k.st[ids[0]]&&shot=='hands'){const q=k.st[ids[0]],c=STORY.cast[ids[0]],r=rig(c,q,0,{seed:0,walk:0}),a=handAt(c,r,-1),b=handAt(c,r,1),z=szOf(ids[0],q);return{z:2.6,x:q.x+(a[0]+b[0])/2*z,y:GY+(q.y||0)+(a[1]+b[1])/2*z+45}}
 const p=k.st[ids[0]];if(!p||shot=='wide')return{z:1,x:360,y:640};const h=headOf(ids[0],p);
 return shot=='close'?{z:h.sc<.8?2:1.8,x:h.x,y:h.y+42*h.sc}:{z:h.sc<.8?1.4:1.27,x:p.x,y:h.y+125*h.sc}}
/* never slice a neighbour's face with the edge of the picture: step aside, or take them both in */
function clean(k,a){const[shot,id]=k.cam.split(':');if(!MODERN||!['medium','close'].includes(shot)||!k.st[id])return a;const me=headOf(id,k.st[id]),z=shot=='medium'?Math.max(a.z,1.4):a.z,vis=360/z;
 const near=Object.keys(k.st).filter(q=>q!=id&&seen(k.st[q])).map(q=>headOf(q,k.st[q])).map(h=>({d:h.x-me.x,r:108*h.sc,h})).sort((p,q)=>Math.abs(p.d)-Math.abs(q.d)),n=near.find(q=>Math.abs(q.d)-q.r<vis&&Math.abs(q.d)+q.r>vis);
 if(!n)return a;const s=vis-(Math.abs(n.d)-n.r);if(s<(shot=='close'?62:75)&&!near.some(q=>Math.sign(q.d)!=Math.sign(n.d)&&Math.abs(q.d)<vis+q.r+s))return{...a,z,x:me.x-Math.sign(n.d)*s};
 const zz=cl(700/(Math.abs(n.d)+me.sc*108+n.r+60),1,1.42);return shot=='close'?a:{z:zz,x:me.x+(n.d+Math.sign(n.d)*(n.r-me.sc*108))/2,y:me.y+120}}
function fitShot(a){const vis=360/a.z,m=MODERN?130:30;return{z:a.z,X:cl(a.x,vis-m,720+m-vis),Y:cl(a.y,640/a.z-20,1300-640/a.z)}}
function camera(k,f){const u=(f-k.s0)/(k.s1-k.s0),mv=k.l.move||(k.si%2?'out':'in'),lu=(f-k.t0)/(k.t1-k.t0);let a=clean(k,shotOf(k));
 const i=TL.indexOf(k),b=TL[i-1],cut=!b||b.si!=k.si||/^(close|item|feet|hands)/.test(k.cam)||/^(close|item|feet|hands)/.test(b.cam)||!MODERN;
 if(!cut&&b.cam!=k.cam){const v=ez((f-k.t0)/.55),o=clean(b,shotOf(b));a={z:L(o.z,a.z,v),x:L(o.x,a.x,v),y:L(o.y,a.y,v)}}
 a.z*=k.l.move=='push'?1+.16*ez(lu):1.02+.05*(mv=='out'?1-u:u);
 const c=fitShot(a);c.dx=(mv=='left'?-1:mv=='right'?1:k.si%2?-1:1)*(/left|right/.test(mv)?34:9)*(u-.5);return c}

/* ---------- one moment ---------- */
function actor(k,id,i,f){const c=STORY.cast[id],a=k.prev[id]||k.st[id],b={...k.st[id]},d=k.t1-k.t0,md=walkTime(a,b,d),u=md?cl((f-k.t0)/md):1,mv=u<1&&md>0,x=L(a.x,b.x,u),py=L(a.y||0,b.y||0,u),sz=L(szOf(id,a),szOf(id,b),u),V=/^jeep_(in|drive)$/.test(k.s.place)?ride(k.s,f).v:0;
 const talk=k.l.who==id&&f<(k.l.spoken?k.t0+k.l.spoken:k.t1-.15),m={seed:i*1.7+1,talk,walk:0,v:V,s:a.pose!=b.pose&&k.li>0||k.li==0?f-k.t0-md:9},P0=k.pass;let passing=false;
 if(P0&&(P0.from==id||P0.to==id)){if(f>=P0.ta&&f<P0.tb)passing=true;if(f>=P0.tb)b.hold=P0.to==id?P0.item:null;else if(P0.to==id)b.hold=null}
 let s=b,r;
 if(mv){const go=Math.sign(b.x-a.x),near=Math.abs(b.x-a.x)<110&&(k.l.set?.[id]||{}).face,dir=near||go,v=Math.hypot(b.x-a.x,((b.y||0)-(a.y||0))*1.3)/md/sz;s={...b,seated:false,face:dir,pose:['hold','carry'].includes(b.pose)?b.pose:'stand'};m.run=v*sz>430;m.walk=Math.min(1,(f-k.t0)/.14,(k.t0+md-f)/.14);m.w=v*Math.PI/(m.run?140:92)*(near&&near==-go?-1:1);if(m.walk<=0)m.walk=.001;r=rig(c,s,f,m)}
 else{r=rig(c,b,f,m);const same=a.pose==b.pose&&a.mood==b.mood&&a.face==b.face&&JSON.stringify(a.hold)==JSON.stringify(b.hold),t0=k.t0+md,w=(f-t0)/.34;
  if(!same&&w<1&&k.li+md>0){const from=rig(c,md?{...b,seated:false,pose:'stand',mood:b.mood}:a,f,{...m,talk:false}),e=ez(w);r=mixRig(from,r,e+Math.sin(e*Math.PI)*.06)}
  if(a.mood!=b.mood&&k.li>0)m.u=f-k.t0}
 m.passing=passing;const y=GY+py+(V?V*3*Math.sin(f*13+i):0),g=outfitOf(c,b,STORY);if(b.wet)for(const q of['upC','lowC','fullC','overC'])if(g[q])g[q]=shade(g[q],-.22);
 return{id,x,y,sz,s,r,c,m,depth:py+(b.pose=='hug'?1-sz*.5:0),svg:()=>`<g transform="translate(${n1(x)} ${n1(y)}) scale(${n1(sz*1000)/1000})">${person(c,s,r,g,f,m)}</g>`}}
const LAYERS={};
function put(id,html,tr){LAYERS[id]=`<g id="L${id}"${tr===undefined?"":` transform="${tr}"`}>${html}</g>`}
let VIEW=null,SIGN='',THINK='',PAS=null;function frame(f){SIGN=THINK='';PAS=null;f=cl(f,0,DUR-.001);const k=TL.find(x=>f<x.t1)||TL[TL.length-1],s=k.s,tm=s.time||'day',out=s.bgSvg||OUTDOOR.includes(s.place);
 const cam=camera(k,f),tr=q=>{const z=1+(cam.z-1)*q;return`translate(${n1(360+cam.dx*q)} 640) scale(${z.toFixed(4)}) translate(${n1(-L(360,cam.X,cam.z>1.1?q:0))} ${n1(-L(640,cam.Y,cam.z>1.1?q:0))})`};
 put('defs',`<defs><linearGradient id="sky_${tm}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${SKY[tm][0]}"/><stop offset=".65" stop-color="${SKY[tm][1]}"/></linearGradient><radialGradient id="shH" cx=".42" cy=".38" r=".66"><stop offset=".62" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#3a1200" stop-opacity=".26"/></radialGradient><radialGradient id="vg" cx=".5" cy=".48" r=".78"><stop offset=".6" stop-opacity="0"/><stop offset="1" stop-opacity=".36"/></radialGradient></defs>`);
 let bg=s.bgSvg||BG[s.place](tm,f,s);
 if(tm!='night')bg+=R(-300,-300,1400,1900,tm=='sunset'?'#ffb27a':'#fff',0,`opacity="${tm=='sunset'?.14:.1}"`);
 const dec=s.decor===false?'':DECOR[s.decor||s.event];if(dec&&!(s.decor===undefined&&s.event=='funeral'&&s.place=='cemetery'))bg+=dec();
 if(s.sign){const w=Math.min(600,s.sign.length*30+70),fs=Math.min(46,(w-50)/s.sign.length*1.42),sx=s.signX||360,dy=MODERN?n1(-260*(1-ez((f-k.s0)/.35))):0;bg+=SIGN=G(`translate(0 ${dy})`,R(sx-w/2,95,w,88,s.signColor||'#17489c',8,'stroke="#fff" stroke-width="5"')+T(sx,139+fs*.36,n1(fs),s.sign,'#f4f6fb'))}
 put('bg',bg,tr(.86));
 const live=(s.props||[]).filter(p=>k.li>=(p.from||0)&&k.li<=(p.to??99)),draw=p=>{const st=TL.find(x=>x.si==k.si&&x.li==(p.from||0)).t0,u=f-st;let dy=0,sc=p.scale||1;
  if(p.enter=='drop')dy=u<.32?-900*(1-(u/.32)**2):-22*Math.abs(Math.sin((u-.32)*14))*Math.exp(-(u-.32)*7);if(p.enter=='pop')sc*=u<.3?ez(u/.3)*1.12:1+.12*Math.exp(-(u-.3)*12);
  return`<g transform="translate(${p.x} ${n1((p.y||GY+20)+dy)}) scale(${sc.toFixed(3)})">${prop(p)}</g>`};
 const cast=Object.keys(k.st).map((id,i)=>actor(k,id,i,f)).filter(a=>a.x>-420&&a.x<1140&&!a.s.hidden);
 // a door: the way out behind everyone, its leaf in front of whoever stands in it. "open" is the line on which it opens, or true
 const used=c=>cast.some(a=>a.r.seat>.5&&Math.abs(a.x-c.x)<90&&Math.abs(a.depth-c.y)<60),bare=(c,dy,x)=>({depth:c.y+dy,back:'',svg:()=>G(`translate(${n1(c.x)} ${n1(GY+c.y)}) scale(${c.sz})`,x())}),
  spare=(k.chairs||[]).filter(c=>!used(c)).flatMap(c=>c.desk?[bare(c,-1,emptyChair),bare(c,1,emptyDesk)]:[bare(c,-1,emptyChair)]);
 const doors=live.filter(p=>p.type=='door'),leaf=p=>{const o=p.open===true?1:typeof p.open=='number'&&k.li>=p.open?ez((f-TL.find(x=>x.si==k.si&&x.li==p.open).t0)/.5):0,sc=p.scale||.85,at=x=>G(`translate(${p.x} ${p.y||866}) scale(${sc})`,x),q={time:tm,...p};return{depth:(p.y||866)-GY+34,back:at(doorway(q)),svg:()=>at(doorLeaf(q,o))}},D=[...doors.map(leaf),...spare,...live.filter(p=>p.type=='bench').map(p=>({depth:Math.min(-1,(p.y||GY+20)-GY-40),back:'',svg:()=>draw(p)}))];if(s._table){const q=s._table;D.push({depth:18,back:'',svg:()=>G(`translate(${n1(q.x)} ${GY+24})`,diningTable(q.round))+mealOf(k).map(x=>{const e=q.round?66:88;return G(`translate(${n1(cl(x+(Math.sign(q.x-x)||1)*70,q.x-e,q.x+e))} ${GY-196}) scale(.92)`,prop({type:'meal'}))}).join('')+k.left.map(c=>{const p=k.st[c.id];return G(`translate(${n1(p.x+(Math.sign(q.x-p.x)||1)*62)} ${GY-196}) scale(.9)`,prop(hold0({hold:c.cup})))}).join('')})}
 let fg=D.map(d=>d.back).join('')+live.filter(p=>p.behind&&!/^(door|bench)$/.test(p.type)).map(draw).join('')+[...cast,...D].sort((a,b)=>a.depth-b.depth).map(a=>a.svg()).join('')+live.filter(p=>!p.behind&&!/^(door|bench)$/.test(p.type)).map(draw).join('');
 if(k.pass&&f>=k.pass.ta&&f<k.pass.tb){const w=a=>{const h=handAt(a.c,a.r,facing(a.s)||1);return[a.x+h[0]*a.sz,a.y+h[1]*a.sz]},A=cast.find(a=>a.id==k.pass.from),Z=cast.find(a=>a.id==k.pass.to),h=hold0({hold:k.pass.item});
  if(A&&Z){const u=ez((f-k.pass.ta)/(k.pass.tb-k.pass.ta)),p=along(w(A),w(Z),u);PAS={x:p[0],y:p[1]+6-14*Math.sin(u*Math.PI),k:(h.scale||.9)*(A.s.scale||1),svg:prop(h)};fg+=G(`translate(${n1(p[0])} ${n1(PAS.y)}) scale(${PAS.k})`,PAS.svg)}}
 if(FRONT[s.place]&&!s.bgSvg)fg+=FRONT[s.place](tm,f,s);
 // "thought": what someone is thinking of, an object or someone from the cast ("@miko")
 cast.forEach(a=>{const b=a.s.thought;if(!b)return;const h=headOf(a.id,k.st[a.id]),sd=h.x<360?1:-1,y=Math.max(290,h.y-230),others=Object.keys(k.st).filter(q=>q!=a.id&&seen(k.st[q])).map(q=>headOf(q,k.st[q])),
   spots=[h.x+sd*180,h.x+sd*60,h.x-sd*90,h.x-sd*190].map(v=>cl(v,140,580)),room=v=>Math.min(999,...others.map(o=>Math.hypot(o.x-v,(o.y-y)*1.1)-105*o.sc)),x=spots.find(v=>room(v)>135)??spots.slice().sort((p,q)=>room(q)-room(p))[0],u=ez((k.prev[a.id]||{}).thought&&k.li>0?1:(f-k.t0)/.4),who=typeof b=='string'&&b[0]=='@'?b.slice(1):null,o=who?null:typeof b=='string'?{type:b}:b;
  const pos=`transform="translate(${n1(x)} ${n1(y+4*Math.sin(f*1.8))}) scale(${n1(u*100)/100})"`;fg+=THINK=`<g data-p="thought" ${pos}>${[[-70,10,56],[70,10,56],[-34,-44,58],[38,-42,58],[-30,46,56],[36,46,56]].map(q=>C(q[0],q[1],q[2]+4,INK)).join('')+[[-70,10,56],[70,10,56],[-34,-44,58],[38,-42,58],[-30,46,56],[36,46,56],[0,0,70]].map(q=>C(q[0],q[1],q[2],'#fff')).join('')}</g><g ${pos}>${(who?bust(who,84,72,80,'happy'):G(`translate(0 52) scale(${o.scale||1})`,prop(o)))}</g>`+C(n1(L(x,h.x,.6)),n1(L(y,h.y,.52)),15*u,'#fff',SK3)+C(n1(L(x,h.x,.76)),n1(L(y,h.y,.66)),9*u,'#fff',SK3)});
 put('fg',fg,tr(1));
 let o='';if(tm=='night')o+=R(0,0,W,H,'#101a4a',0,`opacity="${out?.2:.1}"`);
 if(tm=='rain'&&(out||s.place=='jeep_drive'))o+=rep(46,i=>{const y=((i*97+f*1500)%1500)-120,x=(i*61)%760-y*.12+80;return`<path d="M${x.toFixed(0)} ${y.toFixed(0)}l-9 62" stroke="#e6f3fa" stroke-opacity=".5" stroke-width="3"/>`});
 o+=R(0,0,W,H,'url(#vg)');
 if(k.l.sound){const u=f-k.t0,q=.5+.5*Math.abs(Math.sin(u*11));o+=G(`translate(${k.l.soundX||360} ${k.l.soundY||250}) rotate(-6) scale(${n1((.9+.14*q)*100)/100})`,T(0,0,66,k.l.sound,'#f2c94c',`stroke="${INK}" stroke-width="13" stroke-linejoin="round" paint-order="stroke"`))}
 // scene changes: "fade" (time passes), "wipe" (meanwhile, elsewhere), "iris" (a punchline or a memory)
 const kind=x=>x&&(x.trans||(x.fade?'fade':'')),nx=k.next&&k.next.si!=k.si?k.next.s:null,inn=(f-k.s0)/.34,outT=(k.s1-f)/.22;let dark=0;
 if(k.si>0||kind(s)=='fade'){if(inn<1){if(kind(s)=='fade')dark=1-inn;if(kind(s)=='wipe')o+=P(`M${n1(L(-60,820,ez(inn)))} -20H1700V1300H${n1(L(-160,720,ez(inn)))}z`,STORY.accent||'#f2c94c');if(kind(s)=='iris')o+=`<path fill-rule="evenodd" d="M-10 -10H730V1290H-10zM360 640m${n1(-820*ez(inn))} 0a${n1(820*ez(inn))} ${n1(820*ez(inn))} 0 1 0 ${n1(1640*ez(inn))} 0a${n1(820*ez(inn))} ${n1(820*ez(inn))} 0 1 0 ${n1(-1640*ez(inn))} 0z"/>`}}
 if(nx&&outT<1&&MODERN){if(kind(nx)=='fade')dark=Math.max(dark,1-outT);if(kind(nx)=='wipe')o+=P(`M-900 -20H${n1(L(820,-60,cl(outT)))}L${n1(L(720,-160,cl(outT)))} 1300H-900z`,STORY.accent||'#f2c94c');if(kind(nx)=='iris'){const q=n1(820*cl(outT));o+=`<path fill-rule="evenodd" d="M-10 -10H730V1290H-10zM360 640m${-q} 0a${q} ${q} 0 1 0 ${2*q} 0a${q} ${q} 0 1 0 ${-2*q} 0z"/>`}}
 dark=Math.max(dark,cl((f-(DUR-.5))/.5));if(dark>0)o+=R(0,0,W,H,'#000',0,`opacity="${dark.toFixed(2)}"`);
 const c=k.caps.find(c=>f<c[1]);if(c&&f<TL[TL.length-1].t1){const p=1+.06*Math.exp(-(f-c[0])*16),rw=rows(c[2]),fs=Math.min(rw.length>1?52:58,n1(650/(Math.max(...rw.map(x=>x.length))*.56)));o+=`<g id="cap" transform="translate(360 ${STORY.captionY||1110}) scale(${p.toFixed(3)})">${rw.map((x,i)=>T(0,n1((i-(rw.length-1)/2)*fs*1.14),fs,x,'#fff',`stroke="#0b0b0b" stroke-width="13" stroke-linejoin="round" paint-order="stroke"`)).join('')}</g>`}
 put('top',o);VIEW={k,f,pas:PAS,table:s._table||null,left:(s._table&&k.left||[]).map(c=>{const p=k.st[c.id];return{x:p.x+(Math.sign(s._table.x-p.x)||1)*62,svg:prop(hold0({hold:c.cup}))}}),s,tm,out,cam,cast,live,top:o,GY,ride:/^jeep/.test(s.place)?ride(s,f):{d:0,v:0},at:p=>{const st=TL.find(x=>x.si==k.si&&x.li==(p.from||0)).t0,u=f-st;let dy=0,sc=p.scale||1;
  if(p.enter=='drop')dy=u<.32?-900*(1-(u/.32)**2):-22*Math.abs(Math.sin((u-.32)*14))*Math.exp(-(u-.32)*7);if(p.enter=='pop')sc*=u<.3?ez(u/.3)*1.12:1+.12*Math.exp(-(u-.3)*12);return{dy,sc,o:p.open===true?1:typeof p.open=='number'&&k.li>=p.open?ez((f-TL.find(x=>x.si==k.si&&x.li==p.open).t0)/.5):0}}};return k}
/* what someone holds, and where it sits: between both hands, or in the leading hand */
function heldOf(a){const h0=a.s.hold;if(!h0||a.m.passing)return null;const h=hold0(a.s),q=a.s.pose||'stand',real=1/(sizeOf(a.c)||1),two=['hold','sit','read','open'].includes(q)&&h.type!='umbrella',B=bodyOf(a.c),low=q=='stand'||a.m.walk,big=B.hs>1&&/^(paper|letter|letter_open|book|notebook)$/.test(h.type)?26:0;
 return{h,svg:prop(h),two,lies:!!a.r.desk&&(['desk','desk_sleep','write'].includes(q)||/^(laptop|book|notebook|paper|pencil|box)$/.test(h.type)&&!['hold','give','read','open'].includes(q)),dx:a.s.attable&&q=='sit'?(facing(a.s)||1)*30:0,k:(h.scale||(h.type=='umbrella'?1:.9))*real,dy:two?(q=='sit'?6:26)+(TALL[h.type]||0)+big:(GRIP[h.type]??(low?HANG[h.type]??44:6))}}

/* checks.js: what stops the film (check), what needs a second look (look), who wears what (wardrobe),
   and what is hidden or cut off in the real picture (audit) */
const half=(id,p)=>szOf(id,p)*(p.pose=='lie'?280:/^desk|write/.test(p.pose)||p.seated=='desk'?135:102);
const wearName=w=>typeof w=='object'?w.outfit||'own mix':w;
// words in a line that the picture should show: [word, what counts as shown]
const SHOW=[[/\bpayong\b|\bumbrella\b/i,['umbrella','umbrella_closed']],[/\b(naka|na|maka|makaka)?tulog\b|\bnatutulog\b|\basleep\b|\bsleeping\b/i,['lie','desk_sleep']],[/\b(um|na|naka|uma)?upo\b/i,['sit','desk','desk_sleep','write']],[/\bnakahiga\b|\bhumiga\b/i,['lie']],
 [/\bluhod\b|\blumuhod\b|\bnakaluhod\b/i,['kneel']],[/\bnagmano\b|\bmano po\b/i,['mano']],[/\b(ni|na|yu)?yakap\b|\byumakap\b|\bniyakap\b/i,['hug']],[/\bkumakain\b|\bkumain\b|\bkinain\b/i,['eat','food','plate','baon']],[/\bkape\b|\bcoffee\b(?! ?(shop|house))/i,['cup','drink']],[/\b(um)?i?inom\b|\buminom\b/i,['drink','cup','bottle']],[/\bnagsusulat\b|\bnagsulat\b/i,['write']],[/\bnagwawalis\b|\bnagwalis\b|\bwalis\b/i,['sweep','broom']],[/\bnagdasal\b|\bnagdadasal\b|\bnanalangin\b/i,['pray','kneel']],[/\btumakbo\b|\btumatakbo\b/i,['moves']],
 [/\bbigas\b|\bsako\b/i,['sack']],[/\bpera\b|\bbayad\b|\bsweldo\b/i,['money']],[/\bcellphone\b|\bphone\b/i,['phone']],[/\bsulat\b|\bliham\b/i,['letter','letter_open','paper']],[/\blibro\b/i,['book']],[/\bbulaklak\b/i,['flowers']],[/\bregalo\b/i,['gift']],[/\bsusi\b/i,['key']],[/\blaptop\b/i,['laptop']],[/\bcake\b/i,['cake']],[/\bbaon\b/i,['baon']],[/\bdiploma\b/i,['diploma']],[/\bkahon\b/i,['box']],[/\bmedalya\b/i,['medal']],[/\bgamot\b/i,['medicine']],[/\bbisikleta\b/i,['bicycle']],[/\btricycle\b/i,['tricycle']],[/\bkalabaw\b/i,['carabao']],[/\baso\b/i,['dog']],[/\bpusa\b/i,['cat']],[/\bbasket\b/i,['basket']],
 [/\btinapay\b|\bpandesal\b/i,['bread','groceries']],[/\bgatas\b/i,['milk','groceries','bottle']],[/\bsapatos\b/i,['shoes','shoebox','feet']],[/\btsinelas\b/i,['tsinelas','wears tsinelas','feet']],[/\bsobre\b/i,['letter','letter_open']],[/\blitrato\b|\blarawan\b/i,['photo','camera']],[/\b[ck]amera\b|\bdslr\b/i,['camera']],[/\b(bench|bangko)\b/i,['bench']],
 [/\bkumatok\b|\bkumakatok\b/i,['knock']],[/\bpinto\b/i,['door','doorstep']],[/\bmanibela\b/i,['drive','drive_hurt','slump']],[/\bdibdib\b/i,['chest','drive_hurt']],[/\bd[iy]?ya?ket\b|\bjacket\b/i,['wears jacket']],[/\bbinuksan\b.*\bsobre\b/i,['open']]];
// where a line says we are. A place that contradicts it is the first thing a viewer notices
const INDOORS=/\b(pumasok|nakapasok|(na)?sa loob|sala|kusina|kwarto|kuwarto|silid|sopa)\b/i,DRIVING=/\b(pinaandar|(nag|nagma|mag)maneho|manibela|pasahero)\b/i,FEEL=[[/\b(ngumiti|nakangiti|ngumingiti)\b/i,['happy','proud','love','laugh','shy','smug']],[/\b(umiyak|umiiyak|naiyak|luha)\b/i,['cry']],[/\b(nagulat|gulat)\b/i,['shock']],[/\b(natawa|tumawa)\b/i,['laugh','happy']]];
const PARKS=/\b(park|parke|plaza|luneta)\b/i,CAFE=/\b(coffee ?shop|coffee ?house|caf[eé]|kapihan)(?![\wé])/i,EATERY=/\b(karinder[iy]+a|carinderia|turo-?turo)\b/i,
 // words that give someone a reason to get up, and to sit down
 UP=/tayo\b|tumayo|tumindig|bumangon|lumapit|lapit|umalis|aalis|paalis|lumabas|lalabas|pumunta|lumakad|naglakad|tumakbo|sumayaw|sumalubong|salubong|paalam|yakap|yumakap|uuwi|umuwi|stood|stand|left|leave|walk/i,DOWN=/upo\b|umupo|naupo|tabi|sat\b|sit\b|seat/i;
const PEOPLE=[[/\b(titser|teacher|guro|ma'?am)\b/i,['teacher','principal']],[/\b(father|pari|padre)\b/i,['priest']],[/\b(pulis)\b/i,['police']],[/\b(doktor|doktora|doc)\b/i,['doctor']],[/\b(nurse|nars)\b/i,['nurse']],[/\bmagsasaka\b/i,['farmer']],[/\b(tindera|tindero)\b/i,['vendor']],[/\b(guard|gwardya)\b/i,['guard']],[/\btanod\b/i,['tanod']],[/\b(kapitan)\b/i,['kapitan']],[/\b(madre|sister)\b/i,['nun']]];
function look(){const o=[],at=k=>`scene ${k.si+1} line ${k.li+1}`;
 TL.forEach(k=>{const v=[];Object.entries(k.st).forEach(([id,p])=>{v.push(p.pose);if(!seen(p))return;if(p.seated)v.push(p.seated=='desk'?'desk':'sit');for(const h of[p.hold,p.pocket,p.thought])if(h){v.push(h.svg?'svg':h.type||h);if(h.on)v.push(h.on.type||h.on)}const g=outfitOf(STORY.cast[id],p,STORY);v.push('wears '+g.feet,'wears '+(g.over||''));if(k.prev[id]&&k.prev[id].x!=p.x)v.push('moves')});if(k.pass){const h=hold0({hold:k.pass.item});v.push(h.type);if(h.on)v.push(h.on.type||h.on)}v.push(k.cam.split(':')[0],k.s.place);
  (k.s.props||[]).forEach(p=>{if(k.li>=(p.from||0)&&k.li<=(p.to??99)){v.push(p.svg?'svg':p.type);if(p.on)v.push(p.on.type||p.on)}});if(mealOf(k).length)v.push('plate');if(k.s.bgSvg)v.push('svg');if(k.s.place=='farm')v.push('carabao');
  SHOW.forEach(([re,w])=>{const m=k.l.say.match(re);if(m&&!w.some(x=>v.includes(x))&&!(v.includes('svg')&&w.some(x=>PROP[x])))o.push(`${at(k)}: says "${m[0]}" but the picture has no ${w.join(' / ').replace('wears ','one wearing a ')}`)});
  const jobs=Object.keys(k.st).map(id=>STORY.cast[id].job);PEOPLE.forEach(([re,w])=>{const m=k.l.say.match(re);if(m&&!w.some(x=>jobs.includes(x)))o.push(`${at(k)}: says "${m[0]}" but nobody there has the job ${w.join(' / ')}`)});
  const pl=k.s.place,on=Object.values(k.st).filter(seen),say=k.l.say;let m;
  if((m=say.match(INDOORS))&&!k.s.bgSvg&&OUTDOOR.includes(pl)&&pl!='doorstep'&&pl!='plain')o.push(`${at(k)}: WRONG PLACE, says "${m[0]}" but "${pl}" is outdoors; use sala, kitchen, bedroom, classroom or another room`);
  if(pl=='house'&&k.li==0&&on.some(p=>[...SEATED,'write','read','eat','lie'].includes(p.pose)))o.push(`${at(k)}: "house" shows the OUTSIDE of a house, but people sit, read, eat or sleep there; use sala, kitchen or bedroom if they are home`);
  for(const x of new Set([say,k.li==0&&k.s.sign||''])){if((m=x.match(CAFE))&&!k.s.bgSvg&&pl!='cafe')o.push(`${at(k)}: WRONG PLACE, "${m[0]}" but the place is "${pl}"${pl=='restaurant'?', which is drawn as a karinderya':''}; use cafe if they are there now`);
   if((m=x.match(PARKS))&&!k.s.bgSvg&&pl!='park')o.push(`${at(k)}: WRONG PLACE, "${m[0]}" but the place is "${pl}"; use park if they are there now`);
   if((m=x.match(EATERY))&&!k.s.bgSvg&&pl!='restaurant')o.push(`${at(k)}: WRONG PLACE, "${m[0]}" but the place is "${pl}"; use restaurant if they are there now`)}
  Object.entries(k.st).forEach(([id,p])=>{const a=k.prev[id];if(!seen(p))return;const moved=a&&(a.x!=p.x||(a.y||0)!=(p.y||0)),nx=TL[TL.indexOf(k)+1],leaves=nx&&nx.si==k.si&&nx.st[id]&&nx.st[id].x!=p.x;
   if(k.li>0&&a&&!moved&&a.seated&&!p.seated&&p.pose=='stand'&&!leaves&&!UP.test(say))o.push(`${at(k)}: ${id} stands up but the line gives no reason; use pose sit, or a gesture, to keep them in the chair`);
   if(k.li>0&&a&&!moved&&!a.seated&&p.seated&&!DOWN.test(say))o.push(`${at(k)}: ${id} sits down but the line gives no reason; seat them from the first line of the scene`);
   if(k.li==0&&(k.s._again||[]).includes(id)&&!p.seated&&!UP.test(say))o.push(`${at(k)}: ${id} was sitting here in the last scene and now stands; leave "pose" out to keep them seated`);
   if(['eat','drink'].includes(p.pose)&&!p.seated&&['cafe','restaurant','kitchen','sala'].includes(pl)&&(k.li==0||a.pose!=p.pose))o.push(`${at(k)}: ${id} ${p.pose}s standing up; add "seated":true`)});
  if((m=say.match(DRIVING))&&!k.s.bgSvg&&!/^jeep_/.test(pl))o.push(`${at(k)}: WRONG PLACE, says "${m[0]}" but nobody is driving; use place jeep_drive (driver's seat), jeep_in or jeep_road`);
  FEEL.forEach(([re,w])=>{if((m=say.match(re))&&on.length&&!on.some(p=>w.includes(p.mood)))o.push(`${at(k)}: says "${m[0]}" but nobody looks ${w[0]}`)});
  if(k.l.who&&!seen(k.st[k.l.who]))o.push(`${at(k)}: ${k.l.who} speaks from outside the picture`)});
 // stillness: three lines in a row in which nobody moves, turns, changes pose, or picks anything up
 let run=0;TL.forEach((k,i)=>{const p=TL[i-1],key=x=>JSON.stringify(Object.entries(x.st).map(([id,s])=>[id,s.x,s.pose,s.face,s.hold]));run=p&&p.si==k.si&&key(p)==key(k)&&!k.pass?run+1:0;if(run==2)o.push(`${at(k)}: nobody has moved for three lines; give someone an action`)});
 let same=0;TL.forEach((k,i)=>{const p=TL[i-1];same=p&&p.cam==k.cam&&k.cam!='wide'?same+1:0;if(same==2)o.push(`${at(k)}: third shot in a row with the camera on ${k.cam}`)});
 return o}
/* clothes: every outfit must fit the person, the place and the occasion, and every change needs a reason */
const SCANT=['sando','home_m','home_f','sleep_shirt','pajama','lolo_home','beach_m','beach_f','gym','patient','duster'];
function dress(){const o=[],C0=STORY.cast,looks={};
 const plain=Object.keys(C0).filter(id=>!dressed(C0[id]));if(plain.length)o.push(`${plain.join(', ')}: one outfit for the whole story; give "age", "sex" and, if they have one, "job", and their clothes will follow it`);
 for(const id in C0){const c=C0[id];if(!dressed(c))continue;
  if(!c.age)o.push(`cast.${id}: no "age"`);if(!c.sex)o.push(`cast.${id}: no "sex"; drawn as ${sexOf(c)=='f'?'female':'male'} because of the hair`);
  if((c.age=='child'||c.age=='toddler')&&c.job&&!['student','sakristan','athlete'].includes(c.job))o.push(`cast.${id}: a child with the job ${c.job}`);
  const z=c.size;if(z&&c.age&&Math.abs(z-SIZE_BY_AGE[c.age])>.14)o.push(`cast.${id}: size ${z} does not look like ${c.age}; usual is ${SIZE_BY_AGE[c.age]}`);
  const l=[c.hair||'short',c.hairColor||'',c.skin||'tan',ageOf(c),!!c.glasses,c.build||'',c.beard||''].join();if(looks[l])o.push(`cast.${id} and cast.${looks[l]} have the same hair, skin, age and build; change one so viewers can tell them apart in uniform`);looks[l]=id}
 const school=[];STORY.scenes.forEach((s,i)=>(s.people||[]).forEach(p=>{const c=C0[p.id],r=p._wear,w=wearName(r.wear),n=`scene ${i+1} (${s.place||'drawn place'}): ${p.id}`;
  if(!dressed(c)){if(SCHOOL.includes(s.place)&&c.outfit!='uniform')school.push(p.id);return}
  if(!r.own)return;const why=p.why?'':'; if the story says so, add "why"';
  if(c.job=='student'&&SCHOOL.includes(s.place)&&!s.event&&!/uniform|pe|toga/.test(w)&&why)o.push(`${n} is a student in ${w}, not in uniform${why}`);
  if((CHURCH.includes(s.place)||['mass','wedding','funeral','graduation','interview','ceremony'].includes(s.event)||s.place=='office')&&SCANT.includes(w)&&why)o.push(`${n} wears ${w} here${why}`);
  const j=JOB[c.job],a=typeof r.wear=='object'?'':w;if(j&&j[2].includes(s.place)&&!s.event&&a!=jobWear(c)&&c.job!='student'&&why)o.push(`${n} is at work as ${c.job} but wears ${w}${why}`)}));
 if(school.length)o.push(`${[...new Set(school)].join(', ')}: at school with no age or job; pupils need "job":"student" to be in uniform`);
 // changes between neighbouring scenes with no time jump
 const jump={};for(const id in C0){if(!dressed(C0[id]))continue;let a=null;STORY.scenes.forEach((s,i)=>{const p=(s.people||[]).find(p=>p.id==id);if(!p)return;const x=a&&wearName(a.p._wear.wear),y=wearName(p._wear.wear);
  if(a&&x!=y&&i==a.i+1&&!s.fade&&!s.trans&&!p.why&&!(HOME.includes(a.s.place)&&HOME.includes(s.place)))(jump[i+1]=jump[i+1]||[]).push(`${id} (${x} to ${y})`);a={s,p,i}})}
 for(const i in jump)o.push(`scene ${i}: ${jump[i].join(', ')} changed clothes with no time in between; add "fade":true to the scene, or a "why"`);
 return o}
const wardrobe=()=>STORY.scenes.map((s,i)=>`${i+1} ${s.place||'drawn place'}${s.time?', '+s.time:''}${s.event?', '+s.event:''}: `+((s.people||[]).map(p=>{const g=outfitOf(STORY.cast[p.id],p,STORY);return`${p.id} = ${g.is||wearName(p._wear.wear)} (${p._wear.why})`}).join('; ')||'nobody'));
function check(){const e=[],has=(a,v,m)=>{if(v!==undefined&&v!==null&&!a.includes(v))e.push(`${m}: "${v}" is not one of ${a.join(', ')}`)},wearOk=(w,m)=>{const x=wearName(w);if(typeof w=='object'&&!w.outfit)return;if(w)has([...Object.keys(WEAR),...Object.keys(OLD),'uniform'],x,m)},thoughtOk=(p,m)=>{for(const f of['thought','pocket']){const h=p[f];if(!h||h.svg)continue;const t=h.type||h;if(f=='thought'&&t[0]=='@'){if(!STORY.cast[t.slice(1)])e.push(`${m} thought: "${t.slice(1)}" is not in cast`)}else has(Object.keys(PROP),t,`${m} ${f}`)}};
 for(const id in STORY.cast){const c=STORY.cast[id],n='cast.'+id;c.id=id;has(HAIR,c.hair,n+'.hair');has(Object.keys(BODY),c.age,n+'.age');has(Object.keys(JOB),c.job,n+'.job');has(['m','f'],c.sex,n+'.sex');has(['slim','big','strong'],c.build,n+'.build');if(c.outfit)wearOk(c.outfit,n+'.outfit');for(const k in c.outfits||{})wearOk(c.outfits[k],`${n}.outfits.${k}`)}
 if(STORY.teller&&!STORY.cast[STORY.teller])e.push(`teller "${STORY.teller}" is not in cast`);
 STORY.scenes.forEach((s,i)=>{const n=`scene ${i+1}`;if(!s.bgSvg)has(Object.keys(BG),s.place||'(missing)',n+' place');has(Object.keys(SKY),s.time,n+' time');has(Object.keys(EVENT),s.event,n+' event');has(['cut','fade','wipe','iris'],s.trans,n+' trans');if(s.decor)has(Object.keys(DECOR),s.decor,n+' decor');if(!s.lines?.length)e.push(n+': no lines');if(s.sign&&s.sign.length>20)e.push(n+': sign is over 20 characters');
  (s.props||[]).forEach(p=>{if(!p.svg)has(Object.keys(PROP),p.type,n+' prop');if(typeof p.x!='number')e.push(n+' prop needs x')});
  const ids=(s.people||[]).map(p=>p.id);(s.people||[]).forEach(p=>{if(!STORY.cast[p.id])e.push(`${n}: "${p.id}" is not in cast`);if(p.wear)wearOk(p.wear,`${n} ${p.id} wear`);thoughtOk(p,`${n} ${p.id}`)});has(Object.keys(PACE),s.jeep,n+' jeep');if(s.driver&&!STORY.cast[s.driver])e.push(`${n}: driver "${s.driver}" is not in cast`);
  (s.lines||[]).forEach((l,j)=>{const m=`${n} line ${j+1}`;if(!l.say)e.push(m+': say is empty');if(l.who&&!ids.includes(l.who))e.push(`${m}: speaker "${l.who}" is not in people`);for(const d in l.set||{})if(!ids.includes(d))e.push(`${m}: set "${d}" is not in people`);
   has(Object.keys(PACE),l.jeep,m+' jeep');for(const d in l.set||{})thoughtOk(l.set[d],`${m} ${d}`);
   if(l.give){for(const q of['from','to'])if(!ids.includes(l.give[q]))e.push(`${m}: give ${q} "${l.give[q]}" is not in people`);if(l.give.what){const h=hold0({hold:l.give.what});if(!h.svg)has(Object.keys(PROP),h.type,m+' give what')}}
   const[sh,w='']=(l.cam||s.cam||'wide').split(':');has(['wide','medium','close','two','item','feet','hands'],sh,m+' cam');if(sh=='item')has(Object.keys(PROP),w,m+' cam item');else if(w)w.split(',').forEach(x=>{if(!ids.includes(x))e.push(`${m}: cam target "${x}" is not in people`)})})});
 if(e.length)return e;build();
 TL.forEach(k=>{const m=`scene ${k.si+1} line ${k.li+1}`,v=Object.entries(k.st);v.forEach(([id,p])=>{has(MOODS,p.mood,`${m} ${id} mood`);has(POSES,p.pose,`${m} ${id} pose`);if(p.hold){const h=hold0(p);if(!h.svg)has(Object.keys(PROP),h.type,`${m} ${id} hold`)}
   if(seen(p)&&(p.pose=='lie'?Math.abs(p.x-360)>355-280*szOf(id,p):p.x<105||p.x>615))e.push(p.pose=='lie'?`${m}: ${id} lies across the picture and is cut by the edge (use x 360, or a smaller scale)`:`${m}: ${id} at x=${p.x} is cut by the edge (use 120-600, or -200/920 for off screen)`)});
  if(k.pass){const g=Math.abs(k.st[k.pass.from].x-k.st[k.pass.to].x);if(g>400)e.push(`${m}: ${k.pass.from} and ${k.pass.to} are ${g} apart, too far to hand something over (use 240 to 380)`)}
  v.forEach(([a,p],i)=>v.slice(i+1).forEach(([b,q])=>{const skip=!seen(p)||!seen(q),hug=p.pose=='hug'||q.pose=='hug'||p.pose=='mano'||q.pose=='mano',g=(half(a,p)+half(b,q))*(hug?.85:1);if(!skip&&Math.abs((p.y||0)-(q.y||0))<90*Math.min(p.scale||1,q.scale||1)&&Math.abs(p.x-q.x)<g&&Math.abs(p.x)<870&&p.x>-150)e.push(`${m}: ${a} and ${b} overlap (${Math.abs(p.x-q.x)} apart, need ${Math.ceil(g)})`)}))});
 return e}
/* measured on the drawn picture at time t */
function audit(t,box0){const k=frame(t),o=[],m=`scene ${k.si+1} line ${k.li+1}`,box=e=>e.getBoundingClientRect(),area=b=>b.width*b.height,cross=(a,b)=>Math.max(0,Math.min(a.right,b.right)-Math.max(a.left,b.left))*Math.max(0,Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top));
 const F=box(box0),all=[...box0.querySelectorAll('#Lfg [data-h],#Lfg [data-p]')],[shot,w='']=k.cam.split(':'),main=new Set([...w.split(','),k.l.who].filter(Boolean)),cap=box0.querySelector('#cap');
 const heads=all.filter(e=>e.dataset.h),moving=id=>k.prev[id]&&k.prev[id].x!=k.st[id].x;
 heads.forEach(e=>{const id=e.dataset.h,b=box(e),p=k.st[id],key=!/^(feet|hands|item)$/.test(shot)&&(main.has(id)||shot=='wide');if(!key||!seen(p)||moving(id))return;
  const cut=1-cross(b,F)/area(b);if(cut>.14)o.push(`${m}: ${id}'s head is ${Math.round(cut*100)}% outside the picture`);
  if(cap&&cross(b,box(cap))/area(b)>.12)o.push(`${m}: the caption covers ${id}'s face`);
  all.slice(all.indexOf(e)+1).forEach(x=>{if(e.contains(x))return;const c=cross(b,box(x))/area(b),n=x.dataset.h||x.dataset.p;if(c>(x.dataset.h?.3:.34)&&!/umbrella|balloons|broom|guitar|cane/.test(n))o.push(`${m}: ${n} covers ${Math.round(c*100)}% of ${id}'s head`)})});
 return[...new Set(o)]}
const LIST={jobs:Object.keys(JOB),events:Object.keys(EVENT),outfits:Object.fromEntries(Object.entries(WEAR).map(([k,g])=>[k,g.is])),places:Object.keys(BG),decor:Object.keys(DECOR),poses:POSES,moods:MOODS,hair:HAIR,things:Object.keys(PROP)};

let errors;try{errors=check()}catch(e){errors=['The story data is malformed: '+e.message]}
const ok=!errors.length&&DUR>0,mids=ok?TL.map(k=>(k.t0+k.t1*2)/3):[],draw=t=>{frame(t);return Object.values(LAYERS).join('')};
const hidden=()=>{const o=[],h=document.createElement('div');h.setAttribute('aria-hidden','true');h.style.cssText='position:fixed;left:-2000px;top:0;width:360px;height:640px;overflow:hidden;visibility:hidden';document.body.append(h);
 try{for(const t of mids){const p=new DOMParser().parseFromString('<svg xmlns="http://www.w3.org/2000/svg" width="360" height="640" viewBox="0 0 720 1280">'+draw(t)+'</svg>','text/html').querySelector('svg');
  p.querySelectorAll('script,foreignObject,image,use,a,animate,set,iframe').forEach(e=>e.remove());p.querySelectorAll('*').forEach(e=>[...e.attributes].forEach(a=>/^on|href/i.test(a.name)&&e.removeAttribute(a.name)));h.replaceChildren(p);o.push(...audit(t,h))}}finally{h.remove()}return[...new Set(o)]};
return{errors,look:ok?look():[],dress:ok?dress():[],hidden,duration:ok?DUR:0,lines:ok?TL.map(k=>[k.t0,k.t1,k.l.say]):[],mids,list:LIST,frame:draw,story:STORY,defs:()=>LAYERS.defs||'',
 view:t=>{draw(t);const v=VIEW;return{...v,moods:k=>MOOD[k]||MOOD.neutral,sign:SIGN,think:THINK,defs:LAYERS.defs,cast:v.cast.map(a=>({...a,B:bodyOf(a.c),age:ageOf(a.c),sex:sexOf(a.c),g:outfitOf(a.c,a.s,STORY),d:facing(a.s),held:heldOf(a),skin:SKIN[a.c.skin]||a.c.skin||SKIN.tan,mood0:MOOD[a.s.mood]||MOOD.neutral,h:hash(a.c.id||'')}))}},prop,moods:k=>MOOD[k]||MOOD.neutral,who:id=>{const c=STORY.cast[id];if(!c)return null;const s={pose:'stand',face:0,mood:'happy',hold:null};return{id,c,s,B:bodyOf(c),age:ageOf(c),sex:sexOf(c),g:outfitOf(c,{_wear:{wear:plainWear(c)||c.outfit||'polo'}},STORY),rig:rig(c,s,0,{seed:0,walk:0}),skin:SKIN[c.skin]||c.skin||SKIN.tan,h:hash(c.id||'')}}}}
const EXAMPLE_STORY={"title":"Ang Medalya ni Tatay","school":"#23407a","cast":{"ana":{"age":"teen","sex":"f","job":"student","hair":"ponytail","skin":"tan","top":"#d8607f"},"tatay":{"age":"adult","sex":"m","job":"farmer","hair":"buzz","hairColor":"#4a4038","skin":"brown","top":"#c8553d","beard":true,"build":"strong","voice":"im_nicola"},"maam":{"age":"adult","sex":"f","job":"teacher","hair":"bob","skin":"fair","top":"#7a5fb0","glasses":true,"voice":"if_sara"},"carlo":{"age":"teen","sex":"m","job":"student","hair":"curly","skin":"fair","top":"#3a7bbf","voice":"pm_alex"},"father":{"age":"elder","sex":"m","job":"priest","hair":"side","skin":"light"}},"scenes":[{"place":"classroom","sign":"GRADE 10","people":[{"id":"ana","x":190,"pose":"desk","mood":"worried","face":1},{"id":"maam","x":530,"face":-1,"hold":"book"}],"lines":[{"say":"Ikinahiya ko ang tatay ko.","cam":"close:ana"},{"say":"Ana, ano ang trabaho ng tatay mo?","who":"maam","cam":"two:ana,maam","set":{"maam":{"pose":"point"}}},{"say":"Manager po sa bangko!","who":"ana","cam":"medium:ana","set":{"ana":{"mood":"smug"},"maam":{"pose":"stand","mood":"happy"}}}]},{"place":"farm","trans":"wipe","people":[{"id":"tatay","x":-200,"pose":"carry","hold":{"type":"sack","label":"PALAY"},"face":1}],"lines":[{"say":"Ang totoo, magsasaka siya.","cam":"wide","set":{"tatay":{"x":360}}},{"say":"Buong araw siyang nakabilad sa init.","cam":"medium:tatay","set":{"tatay":{"pose":"stand","hold":null,"mood":"tired"}}}]},{"place":"kubo","fade":true,"people":[{"id":"ana","x":210,"wear":"uniform_f","why":"leaving for school","backpack":true},{"id":"tatay","x":920,"hold":"baon","wear":"farmer","why":"leaving for the field"}],"lines":[{"say":"Tuwing umaga, may baon ako sa kanya.","cam":"wide","set":{"tatay":{"x":510,"mood":"happy"}}},{"say":"Anak, may itlog na maalat iyan!","who":"tatay","give":{"from":"tatay","to":"ana","what":"baon"}},{"say":"Tay, huwag n'yo na po akong ihatid.","who":"ana","cam":"medium:ana","set":{"ana":{"mood":"shy","face":-1},"tatay":{"mood":"sad"}}}]},{"place":"school","time":"rain","fade":true,"sign":"UWIAN","people":[{"id":"ana","x":408,"mood":"worried","face":-1},{"id":"carlo","x":600,"face":-1},{"id":"tatay","x":-400,"hold":"umbrella","wear":"farmer","why":"came straight from the field"}],"lines":[{"say":"Isang hapon, bumuhos ang ulan."},{"say":"Dumating si Tatay, dala ang payong.","cam":"wide","set":{"tatay":{"x":170,"mood":"happy"},"ana":{"mood":"shock"}}},{"say":"Uy Ana, sino iyan?","who":"carlo","cam":"two:ana,carlo","set":{"carlo":{"pose":"point","mood":"confused"},"ana":{"face":1}}},{"say":"Ah, tauhan lang namin.","who":"ana","cam":"two:tatay,carlo","set":{"ana":{"mood":"shy"},"carlo":{"pose":"stand"}}},{"say":"Narinig niya. Ngumiti pa rin siya.","cam":"medium:tatay","gap":0.6,"set":{"tatay":{"mood":"shy"},"ana":{"mood":"sad"}}}]},{"place":"sala","time":"night","fade":true,"people":[{"id":"ana","x":200,"face":1}],"props":[{"type":"table","x":500,"y":1020},{"type":"box","x":500,"y":826,"label":"ANA"}],"lines":[{"say":"Noong gabi, may nakita akong kahon."},{"say":"Puno ng resibo ng matrikula ko.","cam":"medium:ana","set":{"ana":{"pose":"read","hold":"paper","mood":"worried"}}},{"say":"Ibinenta pala niya ang kalabaw namin.","cam":"close:ana","gap":0.4,"set":{"ana":{"mood":"cry","pose":"cover","hold":null}}}]},{"place":"altar","event":"mass","fade":true,"people":[{"id":"father","x":375,"y":-120,"scale":0.8,"pose":"pray"},{"id":"ana","x":125,"face":1,"mood":"sad","pose":"pray"},{"id":"tatay","x":585,"face":-1,"pose":"pray"}],"lines":[{"say":"Noong Linggo, nagsimba kami."},{"say":"Patawad po, Tay.","who":"ana","cam":"two:ana,tatay","set":{"ana":{"x":330,"pose":"hug","mood":"cry"},"tatay":{"x":510,"pose":"hug","mood":"love"},"father":{"x":-200}}}]},{"place":"stage","event":"graduation","fade":true,"people":[{"id":"ana","x":160,"face":1,"hold":"medal","mood":"proud"},{"id":"maam","x":600,"y":-130,"scale":0.86,"face":-1,"pose":"clap","mood":"happy"},{"id":"tatay","x":920}],"lines":[{"say":"Nagtapos ako na may medalya."},{"say":"Magsasaka po ang tatay ko!","who":"ana","cam":"medium:ana","set":{"ana":{"mood":"proud","pose":"cheer"}}},{"say":"Umakyat siya sa entablado.","cam":"wide","set":{"tatay":{"x":440,"mood":"shock"},"ana":{"mood":"happy","pose":"stand","hold":"medal"}}},{"say":"Sa kanya ko ibinigay ang medalya.","give":{"from":"ana","to":"tatay","what":"medal"},"cam":"two:ana,tatay","set":{"tatay":{"mood":"cry"}}},{"say":"Dahil siya ang totoong nagtapos.","cam":"close:tatay","gap":0.8,"set":{"tatay":{"mood":"happy"},"ana":{"pose":"clap","mood":"cry"}}}]}]};
const SKILL_RULES=''; /* only used inside Claude */

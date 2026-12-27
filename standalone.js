/* Only used when the page runs outside claude.ai: keeps videos and settings in this browser (IndexedDB) and saves
   downloads the normal way. Claude's writing and the ElevenLabs voice need claude.ai, so they stay unavailable here. */
if(!window.claude){
 const files=new Map(),docs=new Map(),subs=[],fire=()=>subs.forEach(f=>f());
 const opened=new Promise((ok,no)=>{const r=indexedDB.open('aming-alagad',1);r.onupgradeneeded=()=>{r.result.createObjectStore('docs');r.result.createObjectStore('files')};r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)});
 const tx=async(store,fn)=>{const d=await opened;return new Promise((ok,no)=>{const t=d.transaction(store,'readwrite'),q=fn(t.objectStore(store));t.oncomplete=()=>ok(q.result);t.onerror=()=>no(t.error)})};
 const all=async(store,map)=>{const k=await tx(store,s=>s.getAllKeys()),v=await tx(store,s=>s.getAll());k.forEach((x,i)=>map.set(x,v[i]))};
 const ready=Promise.all([all('docs',docs),all('files',files)]).then(()=>true,()=>false);
 const snap=p=>({id:p.split('/').pop(),exists:docs.has(p),data:()=>structuredClone(docs.get(p)||{}),metadata:{fromCache:false}}),listen=(f)=>{subs.push(f);setTimeout(f)};
 const urls=new Map();window.fileURL=id=>{if(!files.has(id))return'';if(!urls.has(id))urls.set(id,URL.createObjectURL(files.get(id)));return urls.get(id)};
 const have={
  db:{doc:p=>({set:async d=>{await tx('docs',s=>s.put(d,p));docs.set(p,d);fire()},delete:async()=>{await tx('docs',s=>s.delete(p));docs.delete(p);fire()},onSnapshot:f=>listen(()=>f(snap(p)))}),collection:c=>({onSnapshot:f=>listen(()=>f({docs:[...docs.keys()].filter(k=>k.startsWith(c+'/')).map(snap)}))})},
  assets:{upload:async b=>{const id=crypto.randomUUID();await tx('files',s=>s.put(b,id));files.set(id,b);return{id}},delete:async id=>{await tx('files',s=>s.delete(id));files.delete(id)}},
  downloads:{save:async({filename,data})=>{ // phones: the share sheet offers Save Video, which a plain download does not
   const f=new File([data],filename,{type:data.type||'video/mp4'});if(matchMedia('(pointer:coarse)').matches&&navigator.canShare?.({files:[f]}))try{return await navigator.share({files:[f]})}catch(e){if(e.name=='AbortError')throw{code:'declined'}}
   const a=document.createElement('a');a.href=URL.createObjectURL(data);a.download=filename;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),6e4)}}};
 window.claude={use:async n=>await ready?have[n]||null:null};
}

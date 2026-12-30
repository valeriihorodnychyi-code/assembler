// ---------- library + assemble ----------
let libItems=[], libDirOk=true, libDirPath="";
async function loadLibrary(){ if(SUB)return;
  try{const r=await fetch(API+"/api/library");const d=await r.json();libItems=d.items||[];libDirOk=(d.dir_ok!==false);libDirPath=d.dir||"";
    renderLib();if(typeof populateMusicLib==="function")populateMusicLib(); libJoinFetch();
    if(!libDirOk)setStatus("Library folder unavailable ("+libDirPath+") — Google Drive not mounted or the folder was renamed. Library is temporarily empty.","err");}
  catch(e){/* backend offline */}
}
// 🅰 ADAM in the Library drawer (2.2.6) — READ-ONLY: search hooks / bodies / assets in ADAM (your own key,
// ⚙ Settings) and pull a video into the Library (body / packshot) or onto the board (hook). Nothing is
// written to ADAM. «🌍 versions» searches the same part in its other languages.
let adamKind="body", adamItems=[], adamTotal=0, adamQ="", adamBusy=false, adamMsg="", adamLang="";
async function adamSearch(q,more){adamQ=q!=null?q:adamQ; if(!adamQ.trim()){adamMsg="Type a number, a project or a name — Enter searches ADAM."; renderLib(); return;}
  adamBusy=true; adamMsg=""; renderLib();
  try{const r=await fetch(API+"/api/adam/search?kind="+adamKind+"&q="+encodeURIComponent(adamQ.trim())+"&offset="+(more?adamItems.length:0)+"&limit=50");
    const d=await r.json(); if(!r.ok)throw new Error(d.detail||"search failed");
    adamItems=more?adamItems.concat(d.items||[]):(d.items||[]); adamTotal=d.total||adamItems.length; adamMsg=adamItems.length?"":"Nothing in ADAM for «"+adamQ+"» ("+d.env+").";}
  catch(e){adamItems=more?adamItems:[]; adamMsg=e.message;}
  adamBusy=false; renderLib();}
async function adamImport(it,to){setStatus("🅰 Downloading «"+it.name+"» from ADAM…","",true);
  try{const r=await fetch(API+"/api/adam/import",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({kind:it.kind,id:it.id,to,file_id:fileId||"",lang:it.lang||"",fmt:""})});
    const d=await r.json(); if(!r.ok)throw new Error(d.detail||"import failed");
    if(to==="hook"){fileId=d.file_id; asmSnap(); if(!hooks.some(h=>h.clip===d.name))hooks.push({name:d.name,clip:d.name,lang:d.lang||langFromName(d.name),src:"added",adam:{id:it.id,kind:it.kind}}); renderHookTiles(); renderBatchStage();
      setStatus("🅰 «"+d.name+"» is a new row on the board.","ok");}
    else {if(typeof loadLibrary==="function")await loadLibrary(); setStatus("🅰 «"+it.name+"» → Library as a "+to+" ("+(it.lang||"?").toUpperCase()+").","ok");}}
  catch(e){setStatus("🅰 ADAM: "+e.message,"err");}}
function adamPaneHTML(){const esc=t=>String(t==null?"":t).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/'/g,"&#39;");
  const langs=[...new Set(adamItems.map(i=>i.lang).filter(Boolean))].sort(), shown=adamItems.filter(i=>!adamLang||i.lang===adamLang);
  return "<div class='adamk'>"+[["hook","Hooks"],["body","Bodies"],["asset","Assets"],["creative","Creatives"]].map(([k,l])=>"<button type='button' data-ak='"+k+"' class='"+(adamKind===k?"on":"")+"'>"+l+"</button>").join("")+"</div>"
    +(langs.length>1?"<div class='adaml'><button type='button' data-al='' class='"+(adamLang?"":"on")+"'>all</button>"+langs.map(l=>"<button type='button' data-al='"+l+"' class='"+(adamLang===l?"on":"")+"' style='border-color:"+langColor(l)+"'>"+l.toUpperCase()+"</button>").join("")+"</div>":"")
    +(adamBusy?"<div class='libempty'>Searching ADAM…</div>":adamMsg?"<div class='libempty'>"+esc(adamMsg)+"</div>":"")
    +shown.map((it,j)=>"<div class='libcard adamc' data-ai='"+adamItems.indexOf(it)+"' title='"+esc(it.name)+"'>"
      +(it.has_thumb?"<img loading='lazy' src='"+API+"/api/adam/thumb/"+it.kind+"/"+encodeURIComponent(it.id)+"'>":"<span class='noth'>🅰</span>")
      +"<div class='lci'><b>"+esc(it.name)+"</b><div class='lcl'>"+(it.lang?"<span style='background:"+langColor(it.lang)+"'>"+it.lang.toUpperCase()+"</span>":"<span class='q'>?</span>")
        +(it.size?"<span class='q'>"+esc(it.size)+"</span>":"")+(it.sub?"<span class='q'>"+esc(it.sub)+"</span>":"")+"</div>"
      +"<div class='adamb'>"+(it.has_media?(it.kind==="hook"?"<button type='button' data-aimp='hook'>＋ Board</button><button type='button' data-aimp='body' class='ghost'>as body</button>"
          :"<button type='button' data-aimp='body'>＋ Body</button><button type='button' data-aimp='packshot' class='ghost'>Packshot</button><button type='button' data-aimp='hook' class='ghost'>Hook</button>"):"<i>no video link</i>")
        +"<button type='button' data-aver='1' class='ghost' title='Search the same part in its other languages'>🌍</button></div></div></div>").join("")
    +(adamItems.length&&adamItems.length<adamTotal?"<button type='button' id='adamMore' class='ghost' style='width:100%;margin-top:6px'>More ("+adamItems.length+" / "+adamTotal+")</button>":"")
    +"<div class='hint' style='margin-top:8px'>Read-only: Assembler only searches and downloads — nothing is written to ADAM. Your own ADAM key (⚙ Settings).</div>";}
function adamWire(list){list.querySelectorAll("[data-ak]").forEach(b=>b.onclick=()=>{adamKind=b.dataset.ak; adamItems=[]; adamLang=""; adamQ.trim()?adamSearch():renderLib();});
  list.querySelectorAll("[data-al]").forEach(b=>b.onclick=()=>{adamLang=b.dataset.al; renderLib();});
  list.querySelectorAll(".adamc").forEach(c=>{const it=adamItems[+c.dataset.ai];
    c.querySelectorAll("[data-aimp]").forEach(b=>b.onclick=ev=>{ev.stopPropagation(); adamImport(it,b.dataset.aimp);});
    const v=c.querySelector("[data-aver]"); if(v)v.onclick=ev=>{ev.stopPropagation(); const q=(it.base||it.name).replace(/\.[a-z0-9]+$/i,""); const q2=q.replace(/_(9x16|16x9|1x1|4x5)/i,"").replace(/_n?sub$/i,""); adamLang=""; $("libQ").value=q2; libQ=q2; adamSearch(q2);};});
  if($("adamMore"))$("adamMore").onclick=()=>adamSearch(null,true);}
let libTab="body", libQ="", libJoin={};
// ⚡ which bodies join instantly (2.1.37): ready = already in our specs · cached = encoded once before
async function libJoinFetch(){try{const r=await fetch(API+"/api/library/join_state?fmt="+encodeURIComponent(ratio||"9:16")); if(!r.ok)return; const d=await r.json(); libJoin=d.state||{}; renderLib();}catch(_){}}
function libGroupJoin(its){const v=its.map(i=>libJoin[i.id]).filter(Boolean); if(!v.length)return null;
  if(v.every(x=>x==="ready"||x==="cached"))return "fast"; if(v.some(x=>x==="ready"||x==="cached"))return "part"; return "first";}
// 🗂 Library (2.1.34): one card per BODY (all its languages together) — thumbnail, length, language
// chips; click = put it on the board (each hook takes its own language at render time).
function renderLib(){
  const list=$("libList"); if(!list)return;
  if(libTab==="adam"){document.querySelectorAll("#libTabs [data-lt]").forEach(b=>b.classList.toggle("on",b.dataset.lt==="adam")); list.innerHTML=adamPaneHTML(); adamWire(list); return;}
  const nB=Object.keys(libAssets("body")).length, nP=Object.keys(libAssets("packshot")).length;
  if($("libNB"))$("libNB").textContent=nB||""; if($("libNP"))$("libNP").textContent=nP||"";
  document.querySelectorAll("#libTabs [data-lt]").forEach(b=>b.classList.toggle("on",b.dataset.lt===libTab));
  if(!libDirOk){list.innerHTML="<div class='libempty'><b style='color:var(--accent)'>⚠ Library folder unavailable</b><br>"+(libDirPath||"—")+"<br>Check that Google Drive is running and the folder is visible in Finder. Assembler keeps working — just without the library.</div>"; populateCompose(); return;}
  const groups=libAssets(libTab), q=libQ.trim().toLowerCase();
  const bases=Object.keys(groups).filter(b=>!q||b.toLowerCase().includes(q)).sort((a,b)=>a.localeCompare(b,undefined,{numeric:true}));
  if(!bases.length){list.innerHTML="<div class='libempty'>"+(q?"Nothing matches «"+q.replace(/</g,"&lt;")+"».":(libTab==="body"?"No bodies yet.":"No packshots yet.")+" ＋ Add to library below.")+"</div>"; populateCompose(); return;}
  const used=new Set(libTab==="body"?bodyParts.filter(Boolean):[$("packAsset")?$("packAsset").value:""]);
  const order=["en","es","fr","de","it","pt"], esc=t=>String(t==null?"":t).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/'/g,"&#39;");
  list.innerHTML=bases.map(b=>{const its=groups[b], langs=[...new Set(its.map(i=>(i.lang||"").toLowerCase()).filter(Boolean))].sort((x,y)=>(order.indexOf(x)+99*(order.indexOf(x)<0))-(order.indexOf(y)+99*(order.indexOf(y)<0)));
    const en=libItemFor(b,"en",libTab), th=libThumbURL(b,libTab), d=en?chronoDur("library",en.id):null, fm=[...new Set(its.map(i=>i.format).filter(Boolean))].join(" · ");
    return "<div class='libcard"+(used.has(b)?" used":"")+"' data-lb='"+esc(b)+"' title='"+esc(b)+(used.has(b)?" · on the board":" · click to put it on the board")+"'>"
      +(th?"<img loading='lazy' src='"+th+"'>":"<span class='noth'>🎬</span>")
      +"<div class='lci'><b>"+esc(b)+"</b><div class='lcm'>"+(d!=null?d.toFixed(1)+" s · ":"")+esc(fm||"")
        +(()=>{const j=libGroupJoin(its); return j==="fast"?" · <span class='ljf' title='Joins in about a second: already in our specs or encoded once before — no re-encode'>⚡ instant</span>"
          :j==="part"?" · <span class='ljp' title='Some languages are instant, the others are encoded once on their first render'>⚡ partly</span>"
          :j==="first"?" · <span class='lj1' title='The first render encodes it once (then it is cached and joins instantly)'>1st render encodes</span>":"";})()+"</div>"
      +"<div class='lcl'>"+(langs.length?langs.map(l=>"<span style='background:"+langColor(l)+"'>"+l.toUpperCase()+"</span>").join(""):"<span class='q'>?</span>")+"</div></div>"
      +(used.has(b)?"<em>✓</em>":"")+"</div>";}).join("");
  list.querySelectorAll(".libcard").forEach(c=>{const b=c.dataset.lb;
    c.draggable=true; c.ondragstart=ev=>{try{ev.dataTransfer.setData("text/x-lib",JSON.stringify({type:libTab,base:b})); ev.dataTransfer.effectAllowed="copy";}catch(_){}};
    c.onclick=()=>{ if(libTab==="body"){ if(bodyParts.includes(b)){setStatus("«"+b+"» is already on the board.","");return;}
        const i=bodyParts.findIndex(x=>!x); if(i>=0)bodyParts[i]=b; else bodyParts.push(b);}
      else $("packAsset").value=b;
      renderBatchStage(); renderLib(); setStatus((libTab==="body"?"Body":"Packshot")+" «"+b+"» on the board — every hook takes its own language.","ok");};
    c.oncontextmenu=e=>{e.preventDefault(); const its=libAssets(libTab)[b]||[];
      ctxMenu(e,[{head:b}].concat(its.map(it=>({label:"✕ Delete "+(it.lang||"?").toUpperCase()+" · "+it.format+(it.size_mb?" · "+it.size_mb+" MB":""),title:"Delete this file from the library folder",
        on:async()=>{if(!confirm("Delete «"+it.name+"» ("+(it.lang||"?").toUpperCase()+") from the library?"))return; await fetch(API+"/api/library/delete",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({id:it.id})}); loadLibrary();}}))));};});
  populateCompose();
}
function libMarkUsed(){const used=new Set(libTab==="body"?bodyParts.filter(Boolean):[$("packAsset")?$("packAsset").value:""]);
  document.querySelectorAll("#libList .libcard").forEach(c=>{const on=used.has(c.dataset.lb); c.classList.toggle("used",on); let m=c.querySelector("em"); if(on&&!m){m=document.createElement("em");m.textContent="✓";c.appendChild(m);} else if(!on&&m)m.remove();});}
(function libWire(){const go=()=>{const T=$("libTabs"); if(!T)return setTimeout(go,300);
  T.querySelectorAll("[data-lt]").forEach(b=>b.onclick=()=>{libTab=b.dataset.lt; renderLib();});
  const q=$("libQ"); if(q){q.oninput=()=>{libQ=q.value; if(libTab!=="adam")renderLib();}; q.onkeydown=e=>{if(e.key==="Enter"&&libTab==="adam"){e.preventDefault(); adamLang=""; adamSearch(q.value);}};}}; go();})();
function refreshAssembleHints(){const b=$("addRenderBtn");if(b)b.disabled=!lastOutputs.length;}
$("refreshLibBtn").onclick=loadLibrary;
$("addRenderBtn").onclick=async()=>{
  if(!lastOutputs.length){setStatus("Render a hook/body first.","err");return;}
  const name=$("libName").value.trim()||"body";
  setStatus("Adding "+lastOutputs.length+" file(s) to library…","");
  try{for(const o of lastOutputs){
      await fetch(API+"/api/library/add",{method:"POST",headers:{"Content-Type":"application/json"},
        body:JSON.stringify({file_id:fileId,name:name,lang:lastRenderLang,format:o.format,output_name:o.name,kind:$("libAddKind").value})});}
    await loadLibrary();setStatus("Added to library ("+lastOutputs.length+" format(s)).","ok");
  }catch(e){setStatus("Library add error: "+e.message,"err");}
};
$("uploadLibBtn").onclick=async()=>{
  const f=$("libFile").files[0];if(!f){setStatus("Choose a body file to upload.","err");return;}
  const fd=new FormData();fd.append("file",f);fd.append("name",$("libUpName").value.trim()||f.name.replace(/\.[^.]+$/,""));
  fd.append("format",$("libUpFmt").value);fd.append("lang",$("libUpLang").value.trim());fd.append("kind",$("libUpKind").value);
  setStatus("Uploading body to library…","");
  try{const r=await fetch(API+"/api/library/upload",{method:"POST",body:fd});if(!r.ok)throw new Error((await r.json()).detail||"failed");
    await loadLibrary();setStatus("Body uploaded to library.","ok");
  }catch(e){setStatus("Upload error: "+e.message,"err");}
};
// ---------- quit ----------
$("quitBtn").onclick=async()=>{
  if(!confirm((rq.active?rq.active+" render(s) are still running and will be stopped.\n\n":"")+"Stop Assembler? The server will close — re-open by running run.command again."))return;
  window._srvQuit=true;   // 2.36.3: stopped on purpose, no «Assembler has stopped» bar
  try{await fetch(API+"/api/shutdown",{method:"POST"});}catch(e){}
  document.body.innerHTML="<div style='display:flex;flex-direction:column;height:100vh;align-items:center;justify-content:center;gap:14px;color:#8a90a0;font-family:-apple-system,sans-serif;text-align:center;padding:20px'>"
    +"<div style='font-size:22px;color:#e8eaf0;font-weight:600'>✓ Assembler stopped</div>"
    +"<div style='font-size:15px'>You can close this tab.</div>"
    +"<div style='font-size:15px'>To continue — <b style='color:#e8eaf0'>reopen Assembler</b> (from the Dock or the Applications folder). It will start on the latest version.</div>"
    +"<div style='font-size:13px;color:#5f6470;margin-top:6px'>Not updating? Run <b style='color:#aeb4c0'>Update Assembler.command</b> from the shared drive.</div>"
    +"</div>";
};

// ---------- batch board ----------
const LANG_COLORS={en:"#888780",es:"#EF9F27",de:"#378ADD",fr:"#D4537E",it:"#97C459",pt:"#D85A30"};
let hooks=[];   // [{name, lang, clip, words?, style?}]
const exportedNames=new Set();   // files exported from Edit — never auto-added to the board as hooks (they'd duplicate the clip you just captioned)
const SESSION_PREFIX="session:";                  // a Body part that points at a session clip (a hook reused as a body) instead of a library asset
const isSessionRef=b=>typeof b==="string"&&b.startsWith(SESSION_PREFIX);
const sessionRefName=b=>isSessionRef(b)?b.slice(SESSION_PREFIX.length):b;
let bodyEdits=[];   // ★ edited bodies of this project: [{name, base, cut:[[in,out,speed?],…]}] (☰ Rows editor, 2.2.4)
let bodyParts=[""];   // body segments on the board (base names; "" = empty slot). Concatenated in order.
let batchFinals={};   // {recipeName: {url, file}} — built creatives, shown on the board
let creativeNames={};   // {finalFile: custom export name} — applied to video + PNG in the export zip
/* 2.22.17 · the creative's name (Val: «no place for the names in Render» + «no captions → _nSub»): your own name of the row
   (h.outName, typed on the Render board, also before the render) or the clip's; «_nSub» at the end when the video goes out without
   captions, never when it has them. Only the delivered file is named so — the queue keeps its key (the row's clip name). */
function hookHasCaps(h){const st=hookCapState(h); return st==="ours"||st==="baked"||st==="burned";}
function deliverName(h){const base=String((h&&h.outName)||clipKey(h)||"creative").replace(/_nSub$/i,"").trim()||"creative"; return hookHasCaps(h)?base:base+"_nSub";}
function creativeName(file){if(creativeNames[file])return creativeNames[file];
  const h=hooks.find(x=>{const f=batchFinals[clipKey(x)]; return f&&f.file===file;}); if(h)return deliverName(h);
  return String(file||"creative").replace(/^batch_/,"").replace(/\.[^.]+$/,"");}
let musicState={name:null};   // optional music bed for the whole batch (session file OR library id)
let lastMusicFile=null;        // last uploaded File, for "save to library"
function langFromName(n){
  // Detect language from a filename: full language words (…-Spanish_…) first, then
  // 2-letter codes as tokens (body_es_9x16.mp4, promo-de.mov). No "caption" heuristic —
  // our own outputs contain "caption" in every language, which used to force EN.
  const KN=new Set(["en","es","fr","de","it","pt","pl","nl","ja","ko","zh","uk","ru","tr"]);
  const NAMES={english:"en",spanish:"es","español":"es",espanol:"es",french:"fr","français":"fr",francais:"fr",
    german:"de",deutsch:"de",italian:"it",italiano:"it",portuguese:"pt","português":"pt",portugues:"pt",brazilian:"pt",
    polish:"pl",dutch:"nl",japanese:"ja",korean:"ko",chinese:"zh",mandarin:"zh",ukrainian:"uk",russian:"ru",turkish:"tr"};
  const low=String(n||"").toLowerCase();
  for(const w in NAMES){if(low.includes(w))return NAMES[w];}
  const toks=[...low.matchAll(/(?:^|[_\-\s.])([a-z]{2})(?=[_\-\s.]|$)/g)].map(m=>m[1]).filter(x=>KN.has(x));
  if(toks.length)return toks[toks.length-1];
  return "";
}
function langColor(l){return LANG_COLORS[l]||"#5F5E5A";}
function srcColor(s){return s==="loc"?"var(--accent)":(s==="edit"?"var(--ok)":"var(--accent2)");}   // logo colors: green=Orig(edit), red=Loc, blue=Add

function renderHookTiles(){
  const box=$("hookTiles");box.innerHTML="";
  if(!hooks.length){box.innerHTML="<div style='color:var(--muted);font-size:12px'>No hooks yet — import files or pull from this session.</div>";renderBatchStage();return;}
  const lg=document.createElement("div");lg.style.cssText="display:flex;gap:12px;font-size:10px;color:var(--muted);margin:0 0 6px 2px";
  lg.innerHTML="<span><b style='color:var(--ok)'>▌</b> Orig</span><span><b style='color:var(--accent)'>▌</b> Loc</span><span><b style='color:var(--accent2)'>▌</b> Add</span>";
  box.appendChild(lg);
  hooks.forEach((h,i)=>{const t=document.createElement("div");
    t.style.cssText="display:flex;align-items:center;gap:8px;padding:7px 9px;margin:4px 0;border-radius:7px;background:var(--panel2);border-left:4px solid "+srcColor(h.src)+";font-size:12px";
    t.innerHTML="<span style='background:"+langColor(h.lang)+";color:#0d0e12;font-weight:700;font-size:10px;padding:2px 6px;border-radius:4px'>"+(h.lang||"?").toUpperCase()+"</span><span style='flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap'>"+h.name+"</span>";
    const mk=(txt,fn)=>{const b=document.createElement("button");b.textContent=txt;b.style.cssText="padding:2px 7px;font-size:11px";b.onclick=fn;return b;};
    t.appendChild(mk("▲",()=>{if(i>0){[hooks[i-1],hooks[i]]=[hooks[i],hooks[i-1]];renderHookTiles();}}));
    t.appendChild(mk("▼",()=>{if(i<hooks.length-1){[hooks[i+1],hooks[i]]=[hooks[i],hooks[i+1]];renderHookTiles();}}));
    t.appendChild(mk("✕",()=>tbRemove([hooks[i]])));
    box.appendChild(t);});
  // 🔗 Merge lives on the board under the hook tiles now (renderBatchStage); the left bar only keeps the hidden state
  if($("asmClipCount"))$("asmClipCount").textContent=hooks.length?String(hooks.length):"";
  renderBatchStage();
}
let mergeSeq=0;
// Merge ALL hooks on the board (in order) into ONE long hook clip. Reuses the
// non-destructive assemble engine: one recipe, every hook a segment. Captions are
// baked per-hook when "Bake captions" is on AND that hook actually has captions.
// 2.13: from ▤ Pack: select, right-click → Merge. `raw` = without our captions
async function mergeHooks(list,raw){list=list&&list.length>=2?list:hooks;
  if(list.length<2){setStatus("Need at least 2 hooks to merge.","err");return;}
  if(!fileId){setStatus("No session.","err");return;}
  const bake=!raw;
  const segs=list.map(h=>{const seg={type:"session",ref:h.clip||h.name};
    if(bake&&h.words&&h.style&&!h.capsOff){seg.words=h.words;seg.style=h.style;if(h.regions)seg.regions=h.regions;   /* 2.22.15: «On video» off = no captions */
      if(h.cap_in!=null)seg.cap_in=h.cap_in;if(h.cap_out!=null)seg.cap_out=h.cap_out;
      if(h.cuts&&h.cuts.length)seg.cuts=h.cuts;}
    if(h.trim)seg.trim=h.trim;                                   // trim always respected
    if(h.overlays&&h.overlays.length)seg.overlays=h.overlays;    // stickers always baked
    {const _hl=hookHeadline(h,h.lang);if(_hl)seg.headline=_hl;}  // titles always baked too (like stickers), independent of the caption toggle
    return seg;});
  const name="Merged_hook"+(++mergeSeq>1?("_"+mergeSeq):"");
  const recipe={name,format:ratio,segments:segs};
  const btn=$("mergeHooksBtn");if(btn){btn.disabled=true;btn.textContent="🔗 Merging…";}
  setStatus("Merging "+list.length+" hooks…","",true);busyStart("Joining "+list.length+" hooks…");
  try{const r=await fetch(API+"/api/batch_assemble",{method:"POST",headers:{"Content-Type":"application/json"},
      body:JSON.stringify({file_id:fileId,recipes:[recipe],card:cardPayload()})});
    const d=await r.json();if(!r.ok)throw new Error(d.detail||"failed");
    const err=d.errors&&d.errors[name];
    if(err)throw new Error(err);
    const out=d.results&&d.results[0];if(!out)throw new Error("no output");
    // add the merged clip to the board as a reusable component…
    window._mergeLink="<a href='"+API+out.url+"' download>⬇ Download merged</a> <span>"+segs.length+" hooks · "+(bake?"with captions":"raw")+"</span>";
    const baked=bake&&list.some(h=>(h.words&&h.words.length&&!h.capsOff)||hookCapState(h)==="burned"||hookCapState(h)==="baked");
    const at=Math.max(...list.map(h=>hooks.indexOf(h)))+1;
    hooks.splice(at,0,{name:"🔗 "+name,clip:out.file,lang:list[0].lang||"",src:"added",capMark:baked?"baked":"clean",mergedFrom:list.map(h=>h.name)});
    rowSel.clear(); renderHookTiles();
    // …and give a download button for it right away
    const box=$("mergeResult");
    if(box)box.innerHTML="<a href='"+API+out.url+"' download style='display:inline-block;background:var(--ok);color:#0d0e12;font-weight:600;font-size:12px;padding:6px 12px;border-radius:7px;text-decoration:none'>⬇ Download merged hook</a> <span style='font-size:11px;color:var(--muted)'>also added to the board ↑</span>";
    setStatus("Merged "+segs.length+" hooks into one clip.","ok");chime("render");busyDone("Joined into one hook");
  }catch(e){setStatus("Merge failed: "+e.message,"err");busyStop();}
  if(btn&&btn.isConnected){btn.disabled=false;renderBatchStage();}
}
// ---------- 2.1.35 · hook tiles: caption status, a frame to look at, select, drag, open in Edit ----------
// ↩ the clip as it was before LipSync (the file was never deleted)
function hookLsUndo(h){const was=h&&h._lsFrom; if(!was)return; h.clip=was.clip; h.name=was.name; h.videoUrl=was.videoUrl; delete h._lsFrom; renderHookTiles(); setStatus("Original restored «"+(h.name||h.clip)+"» — the lip-synced version stays in the session.","ok");}
// 2.6.1 · «9x16_<clip>[_<lang>].mp4» in the session = OUR export of a clip from Edit: captions are burned into it.
// → the clip it was made from (its words are still editable), or null. Found by the name, so it works in old projects too.
function exportOf(clip){const m=/^(?:9x16|1x1|16x9)_(.+)\.mp4$/i.exec(String(clip||"")); if(!m)return null; const stem=c=>String(c||"").replace(/\.[^.]+$/,"");
  const from=editPack.concat(Object.values(variants||{}).filter(v=>v&&v.clip)).filter(h=>h.clip!==clip&&(m[1]===stem(h.clip)||(m[1].startsWith(stem(h.clip)+"_")&&/^[a-z]{2}(-[a-z]{2})?$/i.test(m[1].slice(stem(h.clip).length+1)))));
  return from.sort((a,b)=>stem(b.clip).length-stem(a.clip).length)[0]||null;}
// What we KNOW about captions in a hook file: ours (Edit words, drawn at render) · baked (a merge
// burned them in) · burned (ADAM says: no clean _nSub, or you marked it) · clean · unknown.
function hookCapState(h){
  if(h.capMark==="burned"||(h.jira&&h.jira.burned_in))return "burned";
  if(h.capMark==="baked")return "baked";
  if(h.words&&h.words.length&&!h.capsOff)return "ours";
  if(h.capMark!=="clean"){const s=exportOf(h.clip); if(s&&s.words&&s.words.length&&!s.capsOff)return "baked";}   // our own export: the captions are in the file
  if(h.capMark==="clean"||(h.jira&&!h.jira.burned_in))return "clean";
  return "unknown";}
const CAP_BADGE={ours:["Aa captions","ok","Our captions — drawn at render from Edit"],baked:["Aa baked","ok","Captions are already burned into this file (merged with captions, or exported from Edit)"],
  burned:["⚠ burned-in","warn","The file already has captions burned in — don’t add ours on top"],clean:["clean","muted","No captions in the file — add ours in Edit"],
  unknown:["? check","q","Not known yet — look at the frame (hover it) and click to mark"]};
function hookThumb(h){return fileId&&h.clip?(API+"/session_thumb/"+encodeURIComponent(fileId)+"/"+encodeURIComponent(h.clip)+"?at=0.5"):"";}
// 🖼 2.2.33 · the frame + a sketch of its captions (the board shows WHICH captions a hook has: plain or kinetic,
// font, colour) — drawn once per look in the browser, then every <img> of that frame on the board is swapped
const _capThumbs={}, _capThumbBusy=new Set();
// 🖼 2.2.45 · Rows / Macro show the hook's captions EXACTLY as Edit (the engine's own frame from
// /api/preview_frame: font, colours, plates, kinetic layout) — not a sketch. Cached per look + moment.
function hookCapPayload(h){const F=rowFmt(h), R=[h.words,h.style,h.ctrl,h.regions,h.cuts,F,h.cap_in,h.cap_out];
  if(!h._capRef||h._capRef.some((x,i)=>x!==R[i])){h._capRef=R;
    const st=h.style||toEngineStyle(h.ctrl||readControls()), ws=h.words||[], last=ws.length?+ws[ws.length-1].end||0:0;
    h._capPay={style:st,words:ws,format:F,dur:last+1,regions:h.regions||null,cuts:h.cuts||null,lang:h.lang||"en",cap_in:h.cap_in!=null?h.cap_in:null,cap_out:h.cap_out!=null?h.cap_out:null};
    h._capSig=_crc32(JSON.stringify(h._capPay));}
  return h._capPay;}
const _hcf=new Map();   // key → Promise<img|null>
function hookCapFrame(h,t){if(!h||h.capsOff||!(h.words&&h.words.length))return Promise.resolve(null);
  const pay=hookCapPayload(h), tq=Math.round(t*10)/10, key=h._capSig+"|"+tq;
  if(_hcf.has(key))return _hcf.get(key);
  const pr=(async()=>{try{const r=await fetch(API+"/api/preview_frame",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({...pay,time:tq})});
      if(r.status===204||!r.ok)return null; const b=await r.blob(), u=URL.createObjectURL(b);
      return await new Promise(res=>{const im=new Image(); im.onload=()=>res(im); im.onerror=()=>res(null); im.src=u;});}catch(_){_hcf.delete(key); return null;}})();
  _hcf.set(key,pr); if(_hcf.size>400){const k0=_hcf.keys().next().value; _hcf.delete(k0);}
  return pr;}
function hookCapMid(h){const ws=h.words||[]; if(!ws.length)return 0;   // a moment with a caption on screen, near the middle
  const w=ws[Math.floor(ws.length/2)]; return (+w.start+(+w.end))/2;}
function hookThumbCap(h){const url=hookThumb(h); if(!url||h.capsOff||!(h.words&&h.words.length))return url;
  hookCapPayload(h); const key=url+"|"+h._capSig;
  if(_capThumbs[key])return _capThumbs[key];
  if(!_capThumbBusy.has(key)){_capThumbBusy.add(key);
    const im=new Image(); im.crossOrigin="anonymous";
    im.onload=async()=>{try{const D=DIMS[rowFmt(h)]||[1080,1920], W=480, H=Math.round(W*D[1]/D[0]), cv=document.createElement("canvas"); cv.width=W; cv.height=H; const x=cv.getContext("2d");
        x.drawImage(im,0,0,W,H);
        const ov=await hookCapFrame(h,hookCapMid(h)); if(ov)x.drawImage(ov,0,0,W,H);   // the engine's exact captions over the frame
        const data=cv.toDataURL("image/jpeg",0.85); _capThumbs[key]=data; tbRepaint();   // ▤ Pack draws its own pictures
       
        document.querySelectorAll("img[src='"+url.replace(/'/g,"\\'")+"']").forEach(e=>{e.src=data;});
        document.querySelectorAll("img[data-capthumb='"+url.replace(/'/g,"\\'")+"']").forEach(e=>{e.src=data;});}catch(_){}
      _capThumbBusy.delete(key);};
    im.onerror=()=>_capThumbBusy.delete(key); im.src=url+"&w=480";}   // 2.12: large enough for the cards of ▤ Pack on a Retina screen
  return url;}
async function packAdoptOpen(){   // a single open clip becomes pack item 1 (words, style, trim, cuts, titles kept)
  if(editPack.length||!videoLoaded)return true;
  try{if(typeof ensureSessionClip==="function")await ensureSessionClip();}catch(_){}
  const v=variants.en||variants[activeVar]; if(!v||!v.clip||!fileId){setStatus("The open clip isn’t in the session yet — try again in a second.","err");return false;}
  sharedCtrl=readControls();
  const hk=makePackHook(v.clip,v.videoUrl||enVideoUrl||video.src,v.language||"");
  (typeof CUT_FIELDS!=="undefined"?CUT_FIELDS:[]).forEach(k=>{if(v[k]!=null)hk[k]=JSON.parse(JSON.stringify(v[k]));});
  hk.words=(realWords||v.words)?JSON.parse(JSON.stringify(realWords||v.words)):null; hk.origWords=v.origWords||null; hk.capsOff=!!v.capsOff;
  hk.ctrl=readControls(); hk.style=toEngineStyle(hk.ctrl); hk.titles=cloneTitles(); hk.titlesOn=titlesOn();
  const ex=hooks.find(x=>x.clip===hk.clip); if(ex){Object.assign(ex,hk); editPack=[ex];} else {hooks.push(hk); editPack=[hk];}
  activeHook=0; packMode="orig"; editingHook=null; return true;}
async function openHookInEdit(i){const h=hooks[i]; if(!h)return;
  if(!(await packAdoptOpen()))return;
  if(!h.videoUrl&&fileId)h.videoUrl=API+"/clip/"+fileId+"/"+encodeURIComponent(h.clip);
  if(!h.ctrl){h.ctrl=JSON.parse(JSON.stringify(sharedCtrl||readControls())); h.style=toEngineStyle(h.ctrl,h);}
  if(h.words===undefined)h.words=null;
  const st=hookCapState(h); if(h.capsOff===undefined&&(st==="burned"||st==="baked"))h.capsOff=true;   // captions already in the file → ours off
  let k=editPack.indexOf(h); if(k<0){editPack.push(h); k=editPack.length-1;}
  if(activeHook>=0&&activeHook<editPack.length&&editPack[activeHook]!==h)saveActiveHook();
  setMode("edit"); $("dropzone").style.display="none"; video.hidden=false; canvas.hidden=false; videoLoaded=true;
  activeHook=-1; selectHook(k); renderHookStrip(); updateEditButtons();
  setStatus("✎ «"+h.name+"» is open in Edit"+(h.capsOff?" — our captions are OFF (the file already has them)":(h.words&&h.words.length?"":" — Transcribe it to add captions"))+".","ok");}
function hookCapMenu(ev,i){const h=hooks[i]; if(!h)return;
  ctxMenu(ev,[{head:h.name},
    {label:"⚠ Has captions burned in",on:()=>{h.capMark="burned"; h.capsOff=true; renderHookTiles();}},
    {label:"Clean — no captions",on:()=>{h.capMark="clean"; if(!(h.words&&h.words.length))h.capsOff=undefined; renderHookTiles();}},
    h.capMark?{label:"↺ Don’t know",on:()=>{delete h.capMark; renderHookTiles();}}:null,
    "-",{label:"✎ Open in Edit",on:()=>openHookInEdit(i)}]);}
$("batchFiles").onchange=async e=>{const files=[...e.target.files]; e.target.value=""; await addHookFiles(files);};
// 2.14.2 · the format of a file, read from its small picture: {w,h} → "16:9" / "1:1" / "9:16" (the same limits as in Edit)
const _arOf=new Map();   // picture address → format | "" while it is read
const arName=(w,h)=>Math.abs(w-h)/Math.max(w,h)<0.06?"1:1":w>h?"16:9":"9:16";
function arRead(u){return new Promise(res=>{const im=new Image(); im.onload=()=>res(im.naturalWidth?arName(im.naturalWidth,im.naturalHeight):null); im.onerror=()=>res(null); im.src=u;});}
function arKnown(u){if(!u)return ""; if(!_arOf.has(u)){_arOf.set(u,""); arRead(u).then(r=>{_arOf.set(u,r||""); if(r&&currentMode==="asm")renderBatchStage(); else if(r&&typeof fitVideo==="function")fitVideo();});} return _arOf.get(u);}
// clips dropped straight on the board: the first ones set the format of the project, as opening them in Edit does
async function boardFormat(added,first){const R=(await Promise.all(added.map(h=>arRead(hookThumb(h))))).filter(Boolean); if(!R.length)return; const S=[...new Set(R)]; if(first&&!editPack.length&&!cardOn()&&S.length===1&&S[0]!==ratio){partFit="card"; partLook=partLookNew(); setRatio(S[0]); setStatus("Format: "+S[0]+" (from the clips).","ok"); return;}
  const bad=S.filter(r=>r!==ratio); if(bad.length)setStatus("Different formats in one project ("+S.concat(S.includes(ratio)?[]:[ratio]).join(", ")+"): each video is rendered in its own format.","ok");}
async function addHookFiles(files){   // ＋ add hook · the Rows inbox (drop clips) — each file = a new hook / row
  files=(files||[]).filter(f=>/^video\//.test(f.type||"")||/\.(mp4|mov|m4v)$/i.test(f.name||"")); if(!files.length)return;
  setStatus("Uploading "+files.length+" hook(s)…","",true); const was=hooks.slice();
  for(const f of files){const fd=new FormData();fd.append("file",f);fd.append("file_id",fileId||"");
    try{const r=await fetch(API+"/api/upload_clip",{method:"POST",body:fd});const d=await r.json();
      fileId=d.file_id;hooks.push({name:d.name,clip:d.name,lang:langFromName(d.name),src:"added"});}catch(err){setStatus("Upload failed: "+err.message,"err");}}
  renderHookTiles();setStatus(hooks.length+" hook(s) on the board.","ok"); await boardFormat(hooks.filter(h=>!was.includes(h)),!was.length);
}
async function pullSessionHooks(silent){
  if(!fileId){if(!silent)setStatus("No session yet — transcribe/render or import files first.","err");return;}
  try{const r=await fetch(API+"/api/session_outputs/"+fileId);const d=await r.json();
    let added=0; const empty=!hooks.length; (d.outputs||[]).forEach(n=>{
      if(exportedNames.has(n)||(silent&&goneClips.has(n)))return;                       // a file WE just exported from Edit — not a new hook (it duplicated the clip you were editing)
      const src=exportOf(n);                                // 2.6.1: the same export after the project was closed and opened again (exportedNames is empty then)
      if(src){if(silent&&empty&&editPack.includes(src)&&!hooks.includes(src)){hooks.push(src);added++;} if(silent)return;}   // an empty board gets the clip itself, with live captions
      if(!hooks.some(h=>h.clip===n)){hooks.push({name:n,clip:n,lang:langFromName(n),src:"added"});added++;}});
    renderHookTiles();
    if(added>0)setStatus("Added "+added+" hook(s) from this session to the board.","ok");
    else if(!silent)setStatus("No new rendered hooks to add.","");
  }catch(e){if(!silent)setStatus("Pull failed: "+e.message,"err");}
}
$("pullLocBtn").onclick=()=>pullSessionHooks(false);
if($("mergeHooksBtn"))$("mergeHooksBtn").onclick=()=>mergeHooks();
// ---------- music tracks (timeline-based, up to 2) ----------
let musicTracks=[];            // {name,lib,startSeg,inSec,outSec,vol,duck,dur,peaks}
let timelineOpen=false;
let _musAC=null,musicAudio=null,mixSync=null;
function musAC(){_musAC=_musAC||new (window.AudioContext||window.webkitAudioContext)();return _musAC;}
const ACCENT=(getComputedStyle(document.documentElement).getPropertyValue('--accent')||'#ff3a22').trim();
async function decodePeaks(url){
  try{const buf=await(await fetch(url)).arrayBuffer();const a=await musAC().decodeAudioData(buf);
    const ch=a.getChannelData(0),N=400,bl=Math.floor(ch.length/N)||1,pk=[];
    for(let i=0;i<N;i++){let m=0;for(let j=0;j<bl;j++){const v=Math.abs(ch[i*bl+j]||0);if(v>m)m=v;}pk.push(m);}
    return {dur:a.duration,peaks:pk};}catch(e){return {dur:0,peaks:null};}
}
async function addTrack(name,lib){
  if(musicTracks.length>=2){setStatus("Maximum 2 tracks.","err");return;}
  const url=lib?(API+"/library_audio/"+encodeURIComponent(name)):(API+"/clip/"+fileId+"/"+encodeURIComponent(name));
  const {dur,peaks}=await decodePeaks(url);
  musicTracks.push({name,lib:!!lib,startSeg:0,inSec:0,outSec:dur||0,vol:0.25,duck:true,dur:dur||0,peaks});
  renderTrackList();renderBatchStage();
}
function startOptions(sel){return timelineSegs().map((s,i)=>"<option value='"+i+"' "+(i===sel?"selected":"")+">"+s+"</option>").join("");}
function renderTrackList(){
  const box=$("trackList");if(!box)return;
  if($("asmMusicCount"))$("asmMusicCount").textContent=musicTracks.length?String(musicTracks.length):"";
  if($("asmMusicGrp"))$("asmMusicGrp").style.display=musicTracks.length?"":"none";   // shown only for an older project that still has a creative-wide track
  if(!musicTracks.length){box.innerHTML="";return;}
  box.innerHTML=musicTracks.map((t,i)=>
    "<div style='background:var(--panel2);border:0.5px solid var(--line);border-radius:8px;padding:7px 9px;margin:5px 0'>"
    +"<div style='display:flex;gap:6px;align-items:center'><span style='background:var(--accent);color:#160d08;font-size:9px;font-weight:700;padding:2px 6px;border-radius:4px'>T"+(i+1)+"</span><span style='flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:12px'>"+t.name.split('__').pop()+"</span><span data-trm='"+i+"' style='cursor:pointer;color:var(--accent)'>✕</span></div>"
    +"<div class='row' style='margin:6px 0 0'><label>Start at</label><select data-tseg='"+i+"' style='flex:1.3;font-size:11px'>"+startOptions(t.startSeg)+"</select></div>"
    +"<div class='row' style='margin:4px 0 0'><label>Vol</label><input type='range' data-tvol='"+i+"' data-def='25' min='0' max='100' value='"+Math.round(t.vol*100)+"'><span class='val'>"+Math.round(t.vol*100)+"</span></div>"
    +"<div class='row' style='margin:4px 0 0'><label>Duck under voice</label><label class='switch'><input type='checkbox' data-tduck='"+i+"' "+(t.duck?"checked":"")+"><span class='slider'></span></label></div>"
    +"</div>").join("");
  box.querySelectorAll("[data-trm]").forEach(x=>x.onclick=()=>{musicTracks.splice(+x.dataset.trm,1);renderTrackList();renderBatchStage();});
  box.querySelectorAll("[data-tseg]").forEach(x=>x.onchange=()=>{musicTracks[+x.dataset.tseg].startSeg=+x.value;});
  box.querySelectorAll("[data-tvol]").forEach(x=>x.oninput=()=>{musicTracks[+x.dataset.tvol].vol=(+x.value)/100;x.nextElementSibling.textContent=x.value;});
  box.querySelectorAll("[data-tduck]").forEach(x=>x.onchange=()=>{musicTracks[+x.dataset.tduck].duck=x.checked;});
}
$("musicFile").onchange=async e=>{const f=e.target.files[0];if(!f)return;
  setStatus("Uploading music…","",true);const fd=new FormData();fd.append("file",f);fd.append("file_id",fileId||"");
  try{const r=await fetch(API+"/api/upload_clip",{method:"POST",body:fd});const d=await r.json();fileId=d.file_id;
    lastMusicFile=f;$("musicSaveLib").disabled=false;$("musicLib").value="";
    await addTrack(d.name,false);setStatus("Track added.","ok");
  }catch(err){setStatus("Music upload failed: "+err.message,"err");}};
function populateMusicLib(){const sel=$("musicLib");if(!sel)return;const cur=sel.value;
  const tr=libItems.filter(it=>(it.type||"")==="music");
  sel.innerHTML="<option value=''>— pick a track —</option>"+tr.map(t=>"<option value='"+t.id+"'>"+t.name+"</option>").join("");sel.value=cur;}
$("musicLib").onchange=async()=>{const id=$("musicLib").value;if(!id)return;lastMusicFile=null;$("musicSaveLib").disabled=true;await addTrack(id,true);$("musicLib").value="";setStatus("Track added from library.","ok");};
$("musicSaveLib").onclick=async()=>{
  if(!lastMusicFile){setStatus("Upload a track first.","err");return;}
  setStatus("Saving track to library…","",true);
  try{const fd=new FormData();fd.append("file",lastMusicFile);fd.append("name",lastMusicFile.name.replace(/\.[^.]+$/,""));fd.append("kind","music");fd.append("format","");
    const r=await fetch(API+"/api/library/upload",{method:"POST",body:fd});if(!r.ok)throw new Error((await r.json()).detail||"failed");
    await loadLibrary();populateMusicLib();setStatus("Track saved to library.","ok");$("musicSaveLib").disabled=true;
  }catch(e){setStatus("Save failed: "+e.message,"err");}
};
$("musicClear").onclick=()=>{musicTracks=[];lastMusicFile=null;$("musicFile").value="";$("musicLib").value="";$("musicSaveLib").disabled=true;stopMix();musicAudio=null;renderTrackList();renderBatchStage();};
function musicLabel(){return videoLoaded?"▶ Preview":"▶ Hear track 1";}
function stopMix(){if(musicAudio)musicAudio.pause();
  if(mixSync){video.removeEventListener("timeupdate",mixSync);video.onended=null;mixSync=null;}
  if(videoLoaded&&!video.paused){video.pause();$("playBtn").textContent="▶";}
  const b=$("musicPreview");if(b)b.textContent=musicLabel();}
$("musicPreview").onclick=()=>{
  if(!musicTracks.length){setStatus("Add a track first.","err");return;}
  if(musicAudio&&!musicAudio.paused){stopMix();return;}
  const t=musicTracks[0], off=t.inSec||0;
  const url=t.lib?(API+"/library_audio/"+encodeURIComponent(t.name)):(API+"/clip/"+fileId+"/"+encodeURIComponent(t.name));
  musicAudio=new Audio(url);
  musicAudio.volume=Math.min(1,Math.max(0,t.vol||0.25));
  musicAudio.onerror=()=>{setStatus("Couldn’t load the track for preview (the session may have refreshed — re-upload the track).","err");stopMix();};
  const startMusic=()=>{try{if(off)musicAudio.currentTime=off;}catch(e){}
    const p=musicAudio.play();if(p&&p.catch)p.catch(err=>setStatus("Browser blocked audio: "+err.message,"err"));};
  const withVoice = videoLoaded && variants[activeVar] && variants[activeVar].videoUrl;
  if(withVoice){
    video.currentTime=0;video.play().catch(()=>{});$("playBtn").textContent="❚❚";
    mixSync=()=>{const want=video.currentTime+off;if(Math.abs(musicAudio.currentTime-want)>0.3){try{musicAudio.currentTime=want;}catch(e){}}};
    video.addEventListener("timeupdate",mixSync);video.onended=stopMix;
  }else{
    musicAudio.onended=stopMix;
  }
  startMusic();
  $("musicPreview").textContent="⏸ Stop preview";
  setStatus("▶ Preview "+(withVoice?"(voice + track 1)":"(track 1)")+"…","");
};
// ---------- audio timeline (on the Assemble board, hideable) ----------
function timelineSegs(){const segs=["Hook"];bodyParts.forEach((b,i)=>{if(b)segs.push("Body "+(i+1));});if($("packAsset").value)segs.push("Packshot");return segs;}
function renderTimeline(box){
  if(!box)return;const segs=timelineSegs();const nseg=segs.length;
  const COL=["--accent","--accent2","#7f77dd","#a855f7","#1d9e75","#ef9f27"];
  const cssv=v=>v.startsWith("--")?(getComputedStyle(document.documentElement).getPropertyValue(v)||"#888").trim():v;
  let h="<div style='font-size:11px;color:var(--muted);margin-bottom:8px'>Music tracks under the creative. Drag a block — it snaps to the segment start. Edges = track trim in/out.</div><div style='display:flex;gap:3px;height:38px'>";
  segs.forEach((s,i)=>{h+="<div style='flex:1;border-radius:7px;display:flex;align-items:center;justify-content:center;font-size:11px;font-weight:600;color:#0d0e12;background:"+cssv(COL[i%COL.length])+"'>"+s+"</div>";});
  h+="</div>";
  if(!musicTracks.length)h+="<div class='hint' style='margin-top:8px'>No tracks — add them in the Audio panel on the left.</div>";
  musicTracks.forEach((t,ti)=>h+="<div class='tl-lane' data-lane='"+ti+"' style='position:relative;height:48px;margin-top:7px;border-radius:8px;background:var(--panel2);border:0.5px dashed var(--line);overflow:hidden'></div>");
  box.innerHTML=h;
  musicTracks.forEach((t,ti)=>{
    const lane=box.querySelector("[data-lane='"+ti+"']");if(!lane)return;
    for(let i=1;i<nseg;i++){const g=document.createElement("div");g.style.cssText="position:absolute;top:0;bottom:0;width:1px;background:rgba(255,255,255,.1);left:"+(i/nseg*100)+"%";lane.appendChild(g);}
    const clip=document.createElement("div");const lf=t.startSeg/nseg;
    clip.style.cssText="position:absolute;top:6px;bottom:6px;left:"+(lf*100)+"%;width:"+((1-lf)*100)+"%;border-radius:7px;background:linear-gradient(180deg,#2a6b46,#1c4a30);border:1px solid #2f8a57;cursor:grab;overflow:hidden;display:flex;align-items:center";
    const pk=t.peaks||[];const step=Math.max(1,Math.floor(pk.length/56));let wav="<div style='position:absolute;inset:0;display:flex;align-items:center;gap:1px;padding:0 8px;opacity:.5'>";
    for(let i=0;i<pk.length;i+=step)wav+="<i style='flex:1;background:#cfeede;border-radius:1px;height:"+(15+pk[i]*70)+"%'></i>";wav+="</div>";
    const inF=t.dur?t.inSec/t.dur:0,outF=t.dur?Math.min(1,t.outSec/t.dur):1;
    clip.innerHTML=wav
      +"<div style='position:absolute;left:0;top:0;bottom:0;width:"+(inF*100)+"%;background:rgba(0,0,0,.45)'></div>"
      +"<div style='position:absolute;right:0;top:0;bottom:0;width:"+((1-outF)*100)+"%;background:rgba(0,0,0,.45)'></div>"
      +"<div style='position:relative;z-index:1;font-size:11px;font-weight:600;padding:0 10px;color:#eaffe9;white-space:nowrap'>T"+(ti+1)+" · "+t.name.split('__').pop()+"</div>"
      +"<div class='thd l' style='position:absolute;left:"+(inF*100)+"%;top:0;bottom:0;width:9px;margin-left:-4px;cursor:ew-resize;z-index:2'></div>"
      +"<div class='thd r' style='position:absolute;left:"+(outF*100)+"%;top:0;bottom:0;width:9px;margin-left:-4px;cursor:ew-resize;z-index:2'></div>";
    lane.appendChild(clip);
    clip.addEventListener("pointerdown",ev=>{if(ev.target.classList.contains("thd"))return;ev.preventDefault();
      const lr=lane.getBoundingClientRect();
      const mv=e2=>{let seg=Math.round((e2.clientX-lr.left)/lr.width*nseg);seg=Math.max(0,Math.min(nseg-1,seg));t.startSeg=seg;const f=seg/nseg;clip.style.left=(f*100)+"%";clip.style.width=((1-f)*100)+"%";};
      const up=()=>{document.removeEventListener("pointermove",mv);document.removeEventListener("pointerup",up);renderTimeline(box);};
      document.addEventListener("pointermove",mv);document.addEventListener("pointerup",up);});
    const bindTrim=(sel,isIn)=>{const hd=clip.querySelector(sel);if(!hd)return;hd.addEventListener("pointerdown",ev=>{ev.preventDefault();ev.stopPropagation();
      const cr=clip.getBoundingClientRect();
      const mv=e2=>{let f=Math.max(0,Math.min(1,(e2.clientX-cr.left)/cr.width));const sec=+(f*t.dur).toFixed(1);
        if(isIn)t.inSec=Math.min(sec,t.outSec-0.2);else t.outSec=Math.max(sec,t.inSec+0.2);renderTimeline(box);};
      const up=()=>{document.removeEventListener("pointermove",mv);document.removeEventListener("pointerup",up);};
      document.addEventListener("pointermove",mv);document.addEventListener("pointerup",up);});};
    bindTrim(".thd.l",true);bindTrim(".thd.r",false);
  });
}
// group library files into assets by base name (strip trailing _LANG)
function libAssets(type){const m={};libItems.forEach(it=>{if(type&&(it.type||"body")!==type)return;const base=it.name.replace(/_([a-z]{2})$/i,"");(m[base]=m[base]||[]).push(it);});return m;}
function libItemFor(base,lang,type){const a=libAssets(type)[base]||[];return a.find(it=>it.lang===lang)||a[0]||null;}
function populateCompose(){
  const b=$("bodyAsset"),p=$("packAsset");if(!b||!p)return;
  const bodies=Object.keys(libAssets("body")),packs=Object.keys(libAssets("packshot"));
  const bv=b.value,pv=p.value;
  b.innerHTML="<option value=''>— none —</option>"+bodies.map(x=>"<option value='"+x+"'>"+x+"</option>").join("");
  p.innerHTML="<option value=''>— none —</option>"+packs.map(x=>"<option value='"+x+"'>"+x+"</option>").join("");
  b.value=bv;p.value=pv;
  const hint=$("recipeHint");
  if(hint)hint.innerHTML=bodies.length?"Each hook automatically takes its body (and packshot) in the matching language. Body optional — leave as <b>— none —</b> to just stitch hooks.":"No bodies yet — open <b>Library</b> below to add one (body or packshot). A hook with no body just gets captioned.";
  renderBatchStage();
}
$("bodyAsset").onchange=(...a)=>renderBatchStage(...a);   // defined in 14_board.js
$("packAsset").onchange=(...a)=>renderBatchStage(...a);
// ONE recipe builder for Build — kept separate so anything that needs "the exact segment list that
// will be rendered" (a length check, a preview of the board) reads it from here, not from a guess.
// ☰ Rows (2.2.0): every creative may have its OWN body part(s) / packshot; without them it follows the
// shared ones (the matrix: many hooks × one body). h.row = {body:[…]} / {pack:"…"} = this row's own.
// rowSeq / rowBody / rowPack / rowOwn / rowItem* / rowReset: web/js/12_rows.js (v3 step 1 · a row = a free sequence of parts)
function rowMusic(h){return (h&&h.row&&h.row.music&&h.row.music.name)?h.row.music:null;}
async function rowSetMusic(h,name,lib){const url=lib?(API+"/library_audio/"+encodeURIComponent(name)):(API+"/clip/"+fileId+"/"+encodeURIComponent(name));
  let dur=0; try{dur=(await decodePeaks(url)).dur||0;}catch(_){}
  h.row=h.row||{}; const old=h.row.music||{}; h.row.music={name,lib:!!lib,label:String(name).split("/").pop().replace(/\.[^.]+$/,""),at:old.at||0,in:0,dur,vol:old.vol!=null?old.vol:0.25,duck:old.duck!==false};}
function rowCopy(h){const c=JSON.parse(JSON.stringify(h)); delete c.uid; delete c.vown;   // 2.12: a copy isn't the parent of the original's language versions
 
  c.videoUrl=h.videoUrl; const base=String(h.name||h.clip).replace(/\.mp4$/i,"").replace(/_v\d+$/,""); let k=2; while(hooks.some(x=>x.name===base+"_v"+k+".mp4"||x.name===base+"_v"+k))k++;
  c.name=base+"_v"+k+".mp4"; c.dupOf=h.clip; return c;}
function rowDuplicate(i){const h=hooks[i]; if(!h)return; const c=rowCopy(h), o=tbRoot(h); c.varOf=o.uid=o.uid||newUid(); hooks.splice(i+1,0,c); renderHookTiles();
  setStatus("⧉ «"+c.name+"» — same hook, give it another body / packshot / music.","ok");}
/* 2.27.1 (Val: 3 sizes of one video in a project all came out 1:1) · a project with clips of DIFFERENT formats: every video keeps the
   format of its own clip. Clips of one format: the project's format, as before (a vertical clip may be made 16:9 on purpose). */
function packMixed(){const S=new Set(hooks.map(h=>arKnown(hookThumb(h))).filter(Boolean)); return S.size>1;}
function rowFmt(h){return (!cardOn()&&packMixed()&&arKnown(hookThumb(h)))||ratio;}
const arReady=()=>Promise.all(hooks.map(async h=>{const u=hookThumb(h); if(u&&!arKnown(u)){const r=await arRead(u); if(r)_arOf.set(u,r);}}));
function buildRecipes(){
  const packBase=$("packAsset").value;
  // one place that turns a board clip into a segment — used for the Hook column AND for a hook
  // reused as a Body part, so a reused hook keeps its captions/titles/trim instead of going in raw
  const segFromHook=(h,ref)=>{const s={type:"session",ref:ref||h.clip||h.name};
    if(h.words&&h.style&&!h.capsOff){s.words=h.words;s.style=h.style;if(h.regions)s.regions=h.regions;}  // live clip → bake captions now (+ per-phrase overrides); 2.22.15: not when «On video» is off
    {const _hl=hookHeadline(h,h.lang);if(_hl)s.headline=_hl;}   // THIS clip's own titles, in THIS clip's language
    if(h.cap_in!=null)s.cap_in=h.cap_in;if(h.cap_out!=null)s.cap_out=h.cap_out;  // caption in/out window
    if(h.cuts&&h.cuts.length)s.cuts=h.cuts;   // scene cuts → captions clipped at cuts
    if(h.trim)s.trim=h.trim;                                     // cut clip at assemble
    if(h.overlays&&h.overlays.length)s.overlays=h.overlays;       // PNG/.mov stickers baked on the clip
    return s;};
  const recipes=(arguments[0]||hooks).map(h=>{
    // ▶ row editor (2.2.2): a piece may be trimmed / split in this row → one segment per kept range
    const cut=k=>(h.row&&h.row.cut&&Array.isArray(h.row.cut[k])&&h.row.cut[k].length)?h.row.cut[k]:null;
    const hc=reHookCut(h);
    const sp=r=>(r&&r[2]>0&&Math.abs(r[2]-1)>1e-3)?{speed:+r[2]}:{};   // a piece played faster / slower
    const segs=[]; let packN=0;
    // ☰ v3: the row's parts in their own order — hook / body / packshot, any order, any number
    rowSeq(h).forEach(it=>{
      if(it.ref==="self"){(hc?hc.map(r=>Object.assign(segFromHook(h),{trim:[r[0],r[1]]},sp(r))):[segFromHook(h)]).forEach(x=>segs.push(x)); return;}
      const rs=cut(it.key);
      if(isSessionRef(it.ref)){                                    // another hook of the board (hook + hook + hook)
        const nm=sessionRefName(it.ref), src=hooks.find(x=>(x.clip||x.name)===nm);
        const mk=()=>src?segFromHook(src,nm):{type:"session",ref:nm};
        if(rs)rs.forEach(r=>segs.push(Object.assign(mk(),{trim:[r[0],r[1]]},sp(r)))); else segs.push(mk()); return;}
      if(it.role==="pack"){const p=libItemFor(it.ref,h.lang,"packshot"); if(!p)return; const prs=rs||[null];
        prs.forEach((r,j)=>{const ps=Object.assign({type:"library",ref:p.id},sp(r)); if(r)ps.trim=[r[0],r[1]]; if(!j&&segs.length&&$("packFade")&&$("packFade").checked)ps.fade_in=0.5; segs.push(ps);}); packN++; return;}
      const b=libItemFor(it.ref,h.lang,"body"); if(!b)return;         // a body part, per language
      if(rs)rs.forEach(r=>segs.push(Object.assign({type:"library",ref:b.id,trim:[r[0],r[1]]},sp(r)))); else segs.push({type:"library",ref:b.id});});
    const rec={name:(h.name||h.clip).replace(/\.[^.]+$/,""),format:rowFmt(h),segments:segs};
    const m=rowMusic(h); if(m)rec.music={tracks:[{name:m.name,at:+m.at||0,in:+m.in||0,out:m.out!=null?+m.out:(m.dur?(+m.dur):1e6),volume:m.vol!=null?+m.vol:0.25,duck:m.duck!==false,...(m.fi>0?{fade_in:+m.fi}:{}),...(m.fo>0?{fade_out:+m.fo}:{})}]};
    return rec;});
  return recipes;
}
$("batchAssembleBtn").onclick=()=>runBatch(null);   // runBatch: web/js/12_queue.js

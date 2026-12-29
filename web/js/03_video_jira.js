// ---------- video ----------
// 🎵 2.2.26 · a music / voice file (WAV, MP3…) dropped where a video goes → the server wraps it in a
// black 9:16 clip first, so it behaves like any clip (transcribe, captions, export) and the layout holds.
const AUDIO_RX=/\.(wav|mp3|m4a|aac|flac|ogg|oga|opus|aif|aiff|wma)$/i;
function isAudioFile(f){return !!f&&(AUDIO_RX.test(f.name||"")||/^audio\//.test(f.type||""));}
async function asVideoFiles(files){const out=[];
  for(const f of files){if(!isAudioFile(f)){out.push(f);continue;}
    busyStart("🎵 "+f.name+" → a clip with a black frame…");
    try{const fd=new FormData(); fd.append("file",f); const r=await fetch(API+"/api/audio_as_video",{method:"POST",body:fd});
      if(!r.ok){let d={}; try{d=await r.json();}catch(_){} throw new Error(d.detail||"audio failed");}
      const b=await r.blob(); out.push(new File([b],f.name.replace(/\.[^.]+$/,"")+".mp4",{type:"video/mp4"})); busyDone("🎵 "+f.name+" ready");}
    catch(e){busyStop(); setStatus("🎵 "+f.name+": "+e.message,"err");}}
  return out;}
function loadVideo(file){
  if(isAudioFile(file)){asVideoFiles([file]).then(a=>{if(a[0])loadVideo(a[0]);});return;}editPack=[];activeHook=-1;editingHook=null;packMode="orig";updateEditButtons();if($("capIn")){$("capIn").value="";$("capOut").value="";}if($("language"))$("language").value="";if(typeof setLangSticker==="function")setLangSticker(null);
  videoFile=file;const url=URL.createObjectURL(file);enVideoUrl=url;video.src=url;video.hidden=false;canvas.hidden=false;$("dropzone").style.display="none";
  video.onloadedmetadata=()=>{videoLoaded=true;if($("musicPreview")&&(!musicAudio||musicAudio.paused))$("musicPreview").textContent=musicLabel();updateEditButtons();
    // the clip's REAL fps decides the frame grid (trim, ⟨ ⟩, I / O). Until 2.0.0-b15 a freshly dropped
    // clip used 30 fps until it was uploaded → on a 24 / 25 fps clip In landed one frame EARLY
    // (the render then started on the frame before the one you saw). Upload now, then probe.
    setTimeout(()=>{if(typeof ensureSessionClip==="function")ensureSessionClip().then(()=>{if(typeof loadClipFps==="function"){_fpsKey="";loadClipFps();}
      // ✍ auto-transcribe once the clip is in the session (so Transcribe re-uses it, no second upload)
      if(AUTO_TX()&&!editPack.length&&!realWords&&$("transcribeBtn")&&!$("transcribeBtn").disabled){setStatus("✍ Auto-transcribe… (⚙ Settings to switch off)","",true);$("transcribeBtn").click();}}).catch(()=>{});},50);
    if(typeof AUTO!=="undefined"&&AUTO.cuts&&!editPack.length)setTimeout(()=>autoAnalyze(),400);};$("transcribeBtn").disabled=false;$("renderBtn").disabled=false;realWords=null;fileId=null;
  variants={en:{clip:null,videoUrl:url,words:null,style:readControls(),trim:null}};activeVar="en";$("varTabs").style.display="none";if(typeof renderCaps==="function")renderCaps();$("locResults").innerHTML="";if(typeof updateCutsLabel==="function")updateCutsLabel();
  if(typeof invalidateLayout==="function")invalidateLayout();
  setStatus("Video loaded. Transcribe for captions, or just trim & Send to Compose as-is.","");}
$("loadBtn").onclick=()=>$("videoInput").click();
$("sLocBtn").onclick=()=>sendToCompose("loc");
$("sendPackBtn").onclick=()=>sendPack("loc");
$("sendPackAsmBtn").onclick=()=>sendPack("asm");
$("copyAllBtn").onclick=copyStyleToAll;
if($("capsAllBtn"))$("capsAllBtn").onclick=e=>{ if(e.altKey){captionsUndoAll();return;}
  if(!confirm("⧉ Copy this clip’s captions (style, split, Kinetic positions, accents) to the other "+(editPack.length-1)+" clip(s) in the pack?\n\nTheir current captions will be replaced. To undo: Alt+click ⧉ Captions→all."))return; captionsToAll();};
$("saveHookBtn").onclick=(...a)=>saveEditingHook(...a);   // defined in 13_shell.js
$("saveLocPackBtn").onclick=(...a)=>saveLocPack(...a);   // defined in 13_shell.js
$("addVidBtn").onclick=()=>$("addVideoInput").click();
$("addVideoInput").onchange=e=>{const fs=Array.from(e.target.files||[]); e.target.value=""; if(fs.length)addToPack(fs);};
$("videoInput").onchange=e=>{const fs=e.target.files;if(!fs||!fs.length)return;
  if(fs.length>1){const arr=Array.from(fs);e.target.value="";batchOriginals(arr);}
  else{loadVideo(fs[0]);e.target.value="";}};

// EDIT batch: drop N original hooks → upload each into ONE session → transcribe each →
// put them on the Assemble board captioned with the CURRENT (shared) style. Single clip
// stays the old single path; this kicks in only when 2+ files are chosen.
// 2.1.31: pack progress goes to the LOG (the floating card covered the video / panels)
function batchHint(html){const t=String(html||"").replace(/<br\s*\/?>/gi," · ").replace(/<[^>]+>/g,"").trim(); if(t&&t!==window._bhLast){window._bhLast=t; setStatus(t,"",true);} }
function _batchHintOld(html){let h=$("batchHint");if(!h){h=document.createElement("div");h.id="batchHint";h.className="batch-hint";h.style.cssText+=";position:fixed;right:24px;top:160px;max-width:300px;transform:rotate(-1deg);z-index:135";document.body.appendChild(h);}h.style.display="block";h.innerHTML=html;}
function batchHintHide(){const h=$("batchHint");if(h)h.style.display="none";}
// Phase 1: just UPLOAD the pack (no transcribe). Names never affect anything — the
// user then picks a model and hits "Transcribe pack" (Whisper auto-detects language).
// ✦ 2.2.36 · a localized clip (song / dub / VO) takes the accents, A⁺ and word effects of its original: per
// accented word — a word with the same digits («25th» → «25.»), else the word sung / said at the same time
const LOC_CARRY=["accent","fx","fxa","fxs","fxf","fxo","fxc"];
function locCarryAccents(h){
  if(!h||!h.locOf||!(h.words&&h.words.length))return 0;
  const par=(editPack||[]).concat(typeof hooks!=="undefined"?hooks:[]).find(x=>x&&x.uid===h.locOf&&x!==h); const src=par&&par.words;
  if(!src||!src.length)return 0;
  const marked=src.filter(w=>w.accent||w.fx||w.lrole==="hero"); if(!marked.length)return 0;
  const dig=t=>String(t||"").replace(/\D/g,""); let n=0; const used=new Set();
  marked.forEach(sw=>{const d=dig(sw.word||sw.text); let k=-1;
    if(d)k=h.words.findIndex((w,i)=>!used.has(i)&&dig(w.word||w.text)===d);
    if(k<0){let best=-1,bo=0; h.words.forEach((w,i)=>{if(used.has(i))return; const o=Math.min(+w.end,+sw.end)-Math.max(+w.start,+sw.start); if(o>bo){bo=o;best=i;}}); k=best;}
    if(k<0)return; used.add(k); const w=h.words[k];
    LOC_CARRY.forEach(f=>{if(sw[f]!=null)w[f]=JSON.parse(JSON.stringify(sw[f]));}); if(sw.lrole==="hero"){w.lrole="hero"; if(sw.lcol)w.lcol=sw.lcol;} n++;});
  return n;}
// ✍ 2.2.26 · auto-transcribe fresh clips — only those without captions of their own (burned-in / marked)
function AUTO_TX(){try{const v=localStorage.getItem("cs_autoTx");return v==null?true:v==="1";}catch(_){return true;}}
function autoTxPack(){if(!AUTO_TX()||!editPack.some(h=>(!h.words||!h.words.length)&&!capBurned(h)))return; setTimeout(()=>transcribePack({auto:true}),400);}
function capBurned(h){return !!h&&(h.capsOff===true||h.capMark==="burned"||!!(h.jira&&h.jira.burned_in));}
async function batchOriginals(files){
  if(files.some(isAudioFile)){files=await asVideoFiles(files); if(!files.length)return;}
  editingHook=null;packMode="orig";_packFormats=new Set();
  sharedCtrl=readControls();
  busyStart("Loading pack: "+files.length+"…");editPack=[];let ok=0;
  batchHint(TL("Завантажую пак 🎬<br>next — «① Transcribe pack»","Uploading pack 🎬<br>then hit “① Transcribe pack”"));
  for(let i=0;i<files.length;i++){
    const f=files[i];
    const safe=(i+1)+"_"+(f.name||"hook.mp4").replace(/[^\w.\-]+/g,"_");
    const uniq=new File([f],safe,{type:f.type||"video/mp4"});
    try{
      setStatus("Hook "+(i+1)+"/"+files.length+": loading…","",true);
      batchHint("Hook "+(i+1)+" / "+files.length+" 🎬<br>"+TL("завантажую…","uploading…"));
      let fd=new FormData();fd.append("file",uniq);fd.append("file_id",fileId||"");
      let r=await fetch(API+"/api/upload_clip",{method:"POST",body:fd});let d=await r.json();
      if(!r.ok)throw new Error(d.detail||"upload failed");
      fileId=d.file_id;const clip=d.name;
      const hk=makePackHook(clip,URL.createObjectURL(f),((typeof langFromName==="function"&&langFromName(f.name))||""));
      if(!hooks.some(h=>h.clip===clip))hooks.push(hk);
      editPack.push(hk);ok++;
    }catch(e){setStatus("Hook "+(i+1)+" error: "+e.message,"err");}
  }
  batchHintHide();
  finishPack(ok,0); autoTxPack();
}
// ＋ Add videos (2.1.31): grow the pack instead of starting over. A single open clip first becomes
// pack item 1 (words, style, trim, cuts, titles kept), then the new files join after it.
async function addToPack(files){
  if(files.some(isAudioFile)){files=await asVideoFiles(files); if(!files.length)return;}
  if(!files||!files.length)return;
  if(!editPack.length&&videoLoaded){
    try{if(typeof ensureSessionClip==="function")await ensureSessionClip();}catch(_){}
    const v=variants.en||variants[activeVar]; if(!v||!v.clip||!fileId){setStatus("The open clip isn't in the session yet — try again in a second.","err");return;}
    sharedCtrl=readControls();
    const hk=makePackHook(v.clip,v.videoUrl||enVideoUrl||video.src,v.language||"");
    (typeof CUT_FIELDS!=="undefined"?CUT_FIELDS:[]).forEach(k=>{if(v[k]!=null)hk[k]=JSON.parse(JSON.stringify(v[k]));});
    hk.words=(realWords||v.words||null)&&JSON.parse(JSON.stringify(realWords||v.words)); hk.origWords=v.origWords||null; hk.capsOff=!!v.capsOff;
    hk.ctrl=readControls(); hk.style=toEngineStyle(hk.ctrl); hk.titles=cloneTitles(); hk.titlesOn=titlesOn();
    const ex=hooks.find(h=>h.clip===hk.clip); if(ex){Object.assign(ex,hk); editPack=[ex];} else {hooks.push(hk); editPack=[hk];}
    activeHook=0; packMode="orig"; editingHook=null;
  } else saveActiveHook();
  const keep=Math.max(0,activeHook); let ok=0;
  busyStart("Adding "+files.length+" video(s)…");
  for(let i=0;i<files.length;i++){const f=files[i], n=editPack.length+1;
    const uniq=new File([f],n+"_"+(f.name||"hook.mp4").replace(/[^\w.\-]+/g,"_"),{type:f.type||"video/mp4"});
    try{setStatus("＋ "+(i+1)+"/"+files.length+": uploading «"+f.name+"»…","",true);
      const fd=new FormData(); fd.append("file",uniq); fd.append("file_id",fileId||"");
      const r=await fetch(API+"/api/upload_clip",{method:"POST",body:fd}); const d=await r.json(); if(!r.ok)throw new Error(d.detail||"upload failed");
      fileId=d.file_id; const hk=makePackHook(d.name,URL.createObjectURL(f),((typeof langFromName==="function"&&langFromName(f.name))||""));
      if(!hooks.some(h=>h.clip===d.name))hooks.push(hk); editPack.push(hk); ok++;
    }catch(e){setStatus("＋ «"+f.name+"»: "+e.message,"err");}}
  if(ok){busyDone("+"+ok+" in the pack"); activeHook=-1; renderHookTiles(); selectHook(keep); updateEditButtons();
    setTimeout(()=>{if(typeof autoAnalyze==="function")autoAnalyze();},300);
    setStatus("＋ "+ok+" video(s) added — the pack has "+editPack.length+". New ones need Transcribe (▸ Transcribe pack does only those without words).","ok");}
  else busyStop();
}
// ONE hook shape for every way a clip enters the pack (dropped files, Jira). Everything
// downstream — transcribe, captions, titles, trim, the board — sees no difference.
// WaveSpeed key check in ⚙ Settings: balance in USD (a top-up is needed before the API works)
async function wsCheck(){if(SUB)return; const el=()=>$("wsStat");
  try{const r=await fetch(API+"/api/wavespeed/status");const d=await r.json();if(!el())return;
    el().innerHTML=d.ok?("✓ $"+(d.balance!=null?(+d.balance).toFixed(2):"?")):("<span style='color:#ff8a7a' title='"+String(d.error||"").replace(/'/g,"&#39;")+"'>✕ "+String(d.error||"error").slice(0,60)+"</span>");
  }catch(_){if(el())el().textContent="?";}}
// 🚫 Our captions OFF: per clip. Nothing drawn in the preview, nothing baked in Export / Assemble
// (words go out as []). Words stay in the data — re-voice, Cut sentence, turning it back ON all work.
function capsOffNow(){const h=(typeof openHookRef==="function")?openHookRef():null, v=variants&&variants[activeVar];return !!((h&&h.capsOff)||(!h&&v&&v.capsOff));}
function renderCaps(){const off=capsOffNow(), r=$("capsRow"); if(!r)return;
  r.classList.toggle("off",off); if($("capsOn"))$("capsOn").checked=!off; document.body.classList.toggle("capsoff",off);
  if($("capsNote"))$("capsNote").textContent=off?"off — this clip goes without captions":"in the render";}
if($("capsOn"))$("capsOn").onchange=e=>{const off=!e.target.checked, h=openHookRef(), v=variants[activeVar];
  if(h)h.capsOff=off; if(v)v.capsOff=off; renderCaps(); if(typeof scheduleExact==="function")scheduleExact(); if(typeof renderHookStrip==="function")renderHookStrip();
  setStatus(off?"🚫 Captions off for this clip — in both preview and render. Cuts, music, SFX and parts work without Transcribe.":"Captions turned back on.","ok");};
function makePackHook(clip,videoUrl,lang){
  return {name:clip,clip:clip,lang:lang||"",                 // tile colour only, best-effort
          videoUrl:videoUrl,words:null,ctrl:JSON.parse(JSON.stringify(sharedCtrl||readControls())),
          style:toEngineStyle(sharedCtrl||readControls()),src:"edit",
          titles:(titles.length?cloneTitles():null),titlesOn:titlesOn()};   // titles set up now carry into every clip; edit per clip after
}
function finishPack(ok,focus){
  if(ok){busyDone(ok+" hooks loaded");
    $("dropzone").style.display="none";video.hidden=false;canvas.hidden=false;videoLoaded=true;
    activeHook=-1;renderHookTiles();selectHook(Math.max(0,Math.min(focus||0,editPack.length-1)));updateEditButtons();
    setTimeout(()=>{if(typeof autoAnalyze==="function")autoAnalyze();},300);   // cuts per clip + the Hook | Body boundary, in the background
    setStatus(ok+" hooks loaded. Pick a model (small / medium) and press «① Transcribe pack».","ok");
  } else busyStop();
}

// ---------- ⇩ JIRA: paste tasks → the clean _nSub masters land in the pack ----------
// The server pulls each file from ADAM straight into the session (3 at a time), so the
// browser never carries 200 MB per clip. Accepts keys, task links and asset names, mixed.
let jiraReady=false;
function openJiraPop(){
  let p=$("jiraPop");
  if(p){if(p._close)p._close();else p.remove();return;}
  p=document.createElement("div");p.id="jiraPop";
  {const jb=$("jiraBtn"), r=jb?jb.getBoundingClientRect():{left:16,bottom:56};
   p.style.cssText="position:fixed;z-index:210;top:"+Math.round(r.bottom+8)+"px;left:"+Math.max(8,Math.round(r.left))+"px;width:min(520px,92vw);background:var(--panel);border:1px solid var(--line);border-radius:14px;padding:14px 16px;box-shadow:0 18px 50px rgba(0,0,0,.55)";}
  p.innerHTML="<div style='display:flex;align-items:center;margin-bottom:8px'><b style='font-size:14px'>⇩ Tasks from Jira</b>"
    +"<span id='jiraClose' style='margin-left:auto;cursor:pointer;color:var(--muted);font-size:16px'>✕</span></div>"
    // always rendered, shown/hidden live: saving the key in Settings while this window is open
    // must clear the warning, not leave a stale "add your token" over a working setup
    +"<div id='jiraWarn' class='hint' style='color:var(--accent);margin-bottom:8px;display:"+(jiraReady?"none":"block")+"'>First add your Jira email and API token in <b id='jiraToSettings' style='cursor:pointer;text-decoration:underline'>⚙ Settings</b>.</div>"
    +"<textarea id='jiraText' rows='6' spellcheck='false' style='width:100%;font-family:monospace;font-size:12px' placeholder='YCP-8482\nYCP-8483\nhttps://welltech.atlassian.net/browse/WCP-12016\nYG_104973_99257_WO_EN_tch_YDV_Vid_Var_1080x1920\n\n…по рядку, через кому — як скопіюєш'></textarea>"
    +"<div class='hint' style='margin:6px 0 10px'>Using the clean <b>_nSub</b>-master. If the tasks don’t have it yet — the final with burned-in captions is used, and the clip is marked ⚠. Clips already open in the pack stay — new ones are added at the end.</div>"
    +"<label style='display:flex;gap:8px;align-items:center;margin:0 0 10px;font-size:12px;cursor:pointer' title='For each task, also every language version from ADAM (read-only): the name follows the EN→language, New→Loc rule, and the file’s presence is checked'>"
    +"<input type='checkbox' id='jiraLoc'"+(window._jiraLoc?" checked":"")+"> <b>+ Localizations</b> <span style='color:var(--muted)'>— all task languages (ES, FR, DE, IT, PR…) from ADAM</span></label>"
    +"<div style='display:flex;gap:8px;align-items:center'><button id='jiraGo' class='primary' style='padding:8px 18px'>Import</button>"
    +"<span id='jiraNote' style='font-size:12px;color:var(--muted)'></span></div>"
    +"<div id='jiraOut' style='margin-top:10px;max-height:240px;overflow:auto;font-size:12px'></div>";
  document.body.appendChild(p);
  const close=()=>{p.remove();document.removeEventListener("pointerdown",outside,true);document.removeEventListener("keydown",escK,true);};
  const outside=e=>{if(!p.contains(e.target)&&!(e.target.closest&&e.target.closest("#jiraBtn,#dzJira")))close();};
  const escK=e=>{if(e.key==="Escape")close();};
  setTimeout(()=>{document.addEventListener("pointerdown",outside,true);document.addEventListener("keydown",escK,true);},0);
  p._close=close;
  if(window._jiraLastText&&$("jiraText"))$("jiraText").value=window._jiraLastText;   // a failed import keeps your list
  if(window._jiraLastOut&&$("jiraOut"))$("jiraOut").innerHTML=window._jiraLastOut;
  $("jiraClose").onclick=close;
  if($("jiraToSettings"))$("jiraToSettings").onclick=()=>{p.remove();if($("settingsBtn"))$("settingsBtn").click();};
  $("jiraGo").onclick=jiraImport;
  $("jiraText").focus();
  // ask the server, don't trust a flag set at page load (it showed "add your token" over a working setup)
  fetch(API+"/api/jira/status?check=1").then(r=>r.json()).then(d=>{jiraReady=!!d.configured;
    const w=$("jiraWarn"); if(!w)return;
    if(!d.configured){w.style.display="block";return;}
    if(d.ok===false){w.innerHTML="⚠ "+String(d.error||"Jira isn’t responding").replace(/</g,"&lt;")+" <b id='jiraToSettings2' style='cursor:pointer;text-decoration:underline'>⚙ Settings</b>";w.style.display="block";
      if($("jiraToSettings2"))$("jiraToSettings2").onclick=()=>{p.remove();if($("settingsBtn"))$("settingsBtn").click();};return;}
    w.style.display="block";w.style.color="var(--ok)";w.textContent="✓ Jira: "+(d.name||d.email)+(d.gateway?" (token with scopes)":"");}).catch(()=>{});
}
async function jiraImport(){
  const text=($("jiraText")||{}).value||"";
  if(!text.trim()){setStatus("Paste at least one task.","err");return;}
  window._jiraLoc=!!($("jiraLoc")&&$("jiraLoc").checked);
  {const jp=$("jiraPop"); if(jp){if(jp._close)jp._close();else jp.remove();}}   // the window closes at once — the import runs on its own
  window._jiraLastText=text; window._jiraLastOut="";
  const b=$("jiraGo")||{}, put=(id,k,v)=>{const e=$(id);if(e)e[k]=v;};
  busyStart("Jira → ADAM: fetching creatives…");
  try{
    const r=await fetch(API+"/api/jira/import",{method:"POST",headers:{"Content-Type":"application/json"},
      body:JSON.stringify({text,file_id:fileId||"",localized:!!window._jiraLoc})});
    const d=await r.json();if(!r.ok)throw new Error(apiErr(r,d,"import failed"));
    fileId=d.file_id;
    // APPEND to the pack that's open: re-importing to add one forgotten task must not wipe
    // the transcripts of the five already done. A fresh pack only when none is open.
    const appending=editPack.length&&packMode==="orig";
    if(!appending){editingHook=null;packMode="orig";_packFormats=new Set();editPack=[];}
    sharedCtrl=readControls();
    const first=editPack.length;let ok=0,burned=0;
    (d.items||[]).forEach(it=>{
      if(editPack.some(h=>h.clip===it.clip))return;          // already in this pack
      const hk=makePackHook(it.clip,API+it.url,it.lang||"en");
      hk.jira={key:it.key,loc:it.loc_of?(it.lang||"").toUpperCase():"",link:it.link,asset:it.asset,script:it.script||"",burned_in:!!it.burned_in,
               has_nsub:!!it.has_nsub,langs:it.langs||[],cid:it.cid,baseid:it.baseid,warn:it.warn||""};
      if(it.burned_in)burned++;
      if(!hooks.some(h=>h.clip===hk.clip))hooks.push(hk);
      editPack.push(hk);ok++;
    });
    const esc=t=>String(t==null?"":t).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/'/g,"&#39;");
    let h=(d.items||[]).map(it=>"<div style='padding:4px 0;border-bottom:1px solid var(--line)'>"
      +(it.burned_in?"⚠ ":"✓ ")+"<a href='"+esc(it.link)+"' target='_blank' style='color:var(--accent2)'>"+esc(it.key)+"</a>"+(it.loc_of?" <b>"+esc((it.lang||"").toUpperCase())+"</b>":"")+" "
      +"<span style='color:var(--muted)'>"+esc(it.asset)+"</span>"
      +(it.warn?"<div style='color:var(--accent);font-size:11px'>"+esc(it.warn)+"</div>":"")+"</div>").join("");
    h+=(d.errors||[]).map(e=>"<div style='padding:4px 0;color:var(--accent)'>✗ "+esc(e.input)+" — "+esc(e.error)+"</div>").join("");
    if((d.unrecognized||[]).length)h+="<div style='padding:4px 0;color:var(--muted)'>doesn’t look like a task: "+d.unrecognized.map(esc).join(", ")+"</div>";
    window._jiraLastOut=h; put("jiraOut","innerHTML",h);
    put("jiraNote","textContent",ok?("+"+ok+" to pack"+(burned?(" · "+burned+" with burned-in captions"):"")):"nothing new");
    const nErr=(d.errors||[]).length+((d.unrecognized||[]).length?1:0);
    if(!nErr)window._jiraLastText="";   // all good — next time the box starts empty
    if(nErr)setTimeout(()=>setStatus("Jira: "+(d.errors||[]).length+" not found"+((d.unrecognized||[]).length?" · some lines don’t look like a task":"")+" — open ⇩ JIRA for details.","err"),ok?2500:0);
    if(ok){finishPack(editPack.length,first); autoTxPack();
      setStatus("From Jira: +"+ok+" clip(s)"+(burned?(" — in "+burned+" captions already burned in, marked ⚠"):"")+". Next, «① Transcribe pack» — text from the tasks will fix misheard words.","ok");}
    else busyStop();
  }catch(e){busyStop();window._jiraLastOut="<div style='color:var(--accent)'>✗ "+String(e.message).replace(/</g,"&lt;")+"</div>";put("jiraOut","innerHTML",window._jiraLastOut);
    setStatus("Jira: "+e.message+" — open ⇩ JIRA, the list is saved.","err");}
}
if($("jiraBtn"))$("jiraBtn").onclick=openJiraPop;
if($("dzJira"))$("dzJira").onclick=e=>{e.stopPropagation();openJiraPop();};
// Phase 2: transcribe every not-yet-transcribed hook, on demand, with the chosen
// model. Language is AUTO-DETECTED per clip (reliable on Medium) — no filename guessing.
async function transcribePack(opt){
  const eng=$("engine").value, ms=$("modelSize").value, auto=!!(opt&&opt.auto);
  const todo=editPack.filter(h=>(!h.words||!h.words.length)&&!(auto&&capBurned(h)));   // auto: clips with their own captions are skipped
  if(!todo.length){if(!auto)setStatus("All hooks are already transcribed.","");return;}
  busyStart("Pack transcription: "+todo.length+" ("+ms+")…");let ok=0,fixedTotal=0;
  for(let i=0;i<todo.length;i++){const h=todo[i];
    try{
      setStatus("Transcribe "+(i+1)+"/"+todo.length+"…","",true);
      batchHint("Hook "+(i+1)+" / "+todo.length+" 🎬<br>"+TL("розпізнаю текст…","recognizing text…"));
      const r=await fetch(API+"/api/transcribe_clip",{method:"POST",headers:{"Content-Type":"application/json"},
        body:JSON.stringify({file_id:fileId,clip:(h.mix&&h.mix.base)||h.clip,engine:eng,model_size:ms,language:"",   // "" = auto-detect
                             script:h.script||(h.jira&&h.jira.script)||"",trim:h.trim||null})});   // Jira text fixes misheard words; only the trim zone is transcribed
      const d=await r.json();if(!r.ok)throw new Error(d.detail||"transcribe failed");
      h.txCover=d.cover||null;
      h.words=d.words; h.origWords=JSON.parse(JSON.stringify(d.words)); if(d.language)h.lang=d.language; if(typeof locCarryAccents==="function")locCarryAccents(h);   // ✦ a language version: the original's accents · origWords = the recogniser's own timings, the rescue for ↺
      if(h===editPack[activeHook]){realWords=h.words; if(variants.en){variants.en.words=h.words;variants.en.lang=h.lang;} $("transcript").value=wordsToText(h.words);}   // the open clip shows its words at once (and an autosave can't wipe them)
      h.scriptFixes=(d.script_fixes||[]);fixedTotal+=h.scriptFixes.length;
      if(d.voices&&typeof voicesFor==="function")voicesFor(h,(h.mix&&h.mix.base)||h.clip,true);   // 🗣 free: Scribe diarized in the same call
    ok++;}catch(e){setStatus("Hook "+(i+1)+" error: "+e.message,"err");}
  }
  batchHintHide();
  if(typeof renderHookStrip==="function")renderHookStrip();renderHookTiles();
  // refresh the active hook's transcript view WITHOUT saveActiveHook (its textarea was
  // empty pre-transcribe; saving would wipe the freshly-recognized words).
  const ah=(activeHook>=0)?editPack[activeHook]:null;
  if(ah){realWords=ah.words;if(variants.en){variants.en.words=ah.words;variants.en.lang=ah.lang;}
    $("transcript").value=wordsToText(ah.words);autoGrow();
    if(typeof setLangSticker==="function")setLangSticker(ah.lang);
    // the views and the caption layout must see the new words NOW — until 2.0.0-b17 the text box
    // was filled but the preview / Words / Sentences kept the demo until something else redrew them
    if(typeof invalidateLayout==="function")invalidateLayout();
    if(typeof txtView!=="undefined"){if(txtView==="words"&&typeof renderWordsView==="function")renderWordsView();
      if(txtView==="sents"&&typeof renderSentsView==="function")renderSentsView(true);}
    if(typeof renderVoices==="function")renderVoices();
    if(typeof scheduleExact==="function")scheduleExact();}
  updateEditButtons();
  if(ok){busyDone(ok+" transcribed");if(typeof chime==="function")chime("localize");
    setStatus(ok+" hooks transcribed ("+ms+")"+(fixedTotal?(" · "+fixedTotal+" misheard words fixed from the Jira text"):"")+". Click the strip to adjust.","ok");}
  else busyStop();
}
// --- EDIT pack: per-hook fine-tuning (mirrors the old per-language filmstrip) ---
function saveActiveHook(){
  if(activeHook<0||activeHook>=editPack.length)return;
  const h=editPack[activeHook];
  // the text box is read back only when it really holds THIS clip's text: an empty / stale box (e.g. the
  // 20 s autosave firing mid «Transcribe pack») used to wipe the freshly recognised words of the open clip
  try{const tv=String($("transcript").value||"").trim();
    if(tv&&txtView==="text"&&!(h._txPending)){const rw=parseBreaksToWords($("transcript").value,h.words); if(rw&&(rw.length||!(h.words&&h.words.length)))h.words=rw;}}catch(e){}
  h.ctrl=readControls();h.style=toEngineStyle(h.ctrl);   // h is a board hook → board stays current
  if(splitOn){const ab=styleAB();h.ctrl=ab[0];h.style=toEngineStyle(ab[0]);}   // base = the HOOK style; the body style lives in the regions
  {const v=variants[activeVar];const rg=buildStyleRegions(h.style,(typeof effOverrides==="function")?effOverrides(v,h.words,h):((v&&v.phraseStyles)||[]),splitOn?(h.body!=null?+h.body:splitAt()):null);h.regions=rg||null; h.phraseStyles=(v&&v.phraseStyles&&v.phraseStyles.length)?v.phraseStyles:null;}   // 2.7: a caption's own style lives with its clip. It was kept only while the clip stayed open: open another one and come back = gone
  h.titles=cloneTitles();h.titlesOn=titlesOn();          // titles belong to THIS clip
  h.trim=(variants.en&&variants.en.trim)||h.trim||null;   // and so does the trim
}
// 2.14.1 · another clip opens → a <video> without a file has no size: the preview shrank to a small black box, the timeline went away
// and everything jumped until the file was read. Now the last picture and the size stay until the new clip shows its first frame.
// Every place that changes video.src goes through here (the setter of this one element).
const vidHold={on:false,cv:null,t:0};
function vidHoldStart(){try{const vp=$("viewport"), r=video.getBoundingClientRect(); if(video.hidden||!(video.videoWidth>0)||r.width<10)return; clearTimeout(vidHold.t); vidHold.t=setTimeout(vidHoldEnd,3000); if(vidHold.on)return; vidHold.on=true;
    if(!vp.classList.contains("cardv")){video.style.width=r.width+"px"; video.style.height=r.height+"px"; const k=Math.min(2,devicePixelRatio||1), c=vidHold.cv=document.createElement("canvas"); c.id="vidHold"; c.width=Math.round(r.width*k); c.height=Math.round(r.height*k); const x=c.getContext("2d"); x.drawImage(video,0,0,c.width,c.height); if(!canvas.hidden)try{x.drawImage(canvas,0,0,c.width,c.height);}catch(_){} vp.appendChild(c);}}catch(_){}}
function vidHoldEnd(){clearTimeout(vidHold.t); if(!vidHold.on)return; vidHold.on=false; video.style.width=video.style.height=""; const c=vidHold.cv; vidHold.cv=null; if(c)requestAnimationFrame(()=>requestAnimationFrame(()=>c.remove())); if(!(video.duration>0)&&typeof syncTrim==="function")syncTrim();}
(function(){const D=Object.getOwnPropertyDescriptor(HTMLMediaElement.prototype,"src"); if(!D||!D.set)return;
  Object.defineProperty(video,"src",{configurable:true,get(){return D.get.call(this);},set(v){if(v)vidHoldStart(); D.set.call(this,v);}});
  video.addEventListener("loadeddata",vidHoldEnd); video.addEventListener("error",vidHoldEnd);})();
const _stripPic=new WeakMap();   // hook → its picture in the strip: a redrawn card starts with it, not with an empty one
function selectHook(i){
  if(i<0||i>=editPack.length)return;
  editingHook=null;
  saveActiveHook();
  const h=editPack[i];activeHook=i;_wSel=-1;_wRng=null;
  if(h.jira&&h.jira.burned_in)setTimeout(()=>setStatus("⚠ "+h.jira.key+": the file already has burned-in captions (no clean _nSub in the tasks). Your captions on top will double them.","err"),0);
  if(h.capsOff===undefined&&h.jira&&h.jira.burned_in)h.capsOff=true;   // the file already has captions burned in
  variants={en:{clip:h.clip,videoUrl:h.videoUrl,words:h.words,origWords:h.origWords||null,style:h.ctrl,language:h.lang,cuts:h.cuts||null,trim:h.trim||null,capsOff:!!h.capsOff,phraseStyles:h.phraseStyles||[]}};activeVar="en";
  if(typeof renderCaps==="function")renderCaps();
  if(typeof updateCutsLabel==="function")updateCutsLabel();
  videoFile=null;                                  // in-session clip — re-transcribe targets it, no session fork
  if($("language"))$("language").value=h.lang||""; // force the hook's language on re-transcribe
  enVideoUrl=h.videoUrl;realWords=h.words;
  video.src=h.videoUrl;video.onloadedmetadata=()=>{videoLoaded=true;};
  $("transcript").value=wordsToText(h.words);autoGrow();
  writeControls(h.ctrl);
  loadClipTitles(h);                                     // this clip's own titles (each video in a pack has its own)
  if(typeof loadCapWin==="function"){loadCapWin(h);variants.en.capIn=(h.cap_in!=null?h.cap_in:null);variants.en.capOut=(h.cap_out!=null?h.cap_out:null);}
  if(typeof setLangSticker==="function")setLangSticker(h.lang);
  $("transcribeBtn").disabled=false;$("renderBtn").disabled=false;
  renderHookStrip();renderGroupBar();updateEditButtons();
  if(typeof renderVoices==="function")renderVoices();
  if(typeof syncTrim==="function")syncTrim();                   // this clip's own trim back on the bar
  if(typeof invalidateLayout==="function")invalidateLayout();   // drop the previous clip's caption layout at once
  if(typeof exactOn!=="undefined"&&exactOn)scheduleExact();
}
function renderHookStrip(){
  const fs=$("filmstrip");if(!fs)return;
  const gh=$("groupCol")&&$("groupCol").querySelector(".railhead");
  if(gh)gh.style.display=editPack.length?"":"none";        // an empty "Projects" column costs no width
  {const gcol=$("groupCol"); if(gcol&&gcol.classList.contains("pstrip"))gcol.style.display=editPack.length>1?"":"none"; if(typeof fitVideo==="function")setTimeout(fitVideo,0);}   // the strip only for a pack
  if(!editPack.length){fs.style.display="none";fs.innerHTML="";return;}
  fs.style.display="flex";fs.innerHTML="";
  // EN = the PROJECT, its localizations = sub-items: one column per project, the language
  // versions stacked under it and shown only while that project (or one of its languages) is
  // open. Purely visual — editPack stays flat, so Transcribe pack / Send pack / music don't change.
  const groups=packGroups();
  groups.forEach(g=>{
    const col=document.createElement("div");col.className="fgroup"+(g.idx.length>1&&g.idx.includes(activeHook)?" hasub":"");
    const open=g.idx.includes(activeHook);
    col.appendChild(mkHookCard(g.idx[0],false,g.idx.length-1));
    if(g.idx.length>1&&open){const sub=document.createElement("div");sub.className="fsub";
      g.idx.slice(1).forEach(i=>sub.appendChild(mkHookCard(i,true,0)));col.appendChild(sub);}
    fs.appendChild(col);
  });
}
// [{idx:[parent, ...localizations]}] — a localization joins the project with the same Jira key
// 🌍 a language version made HERE (Localize: song / dub / voice-over) knows its project by uid (locOf);
// older projects without the link: dub / VO → the clip it was made from, song → the project right before it
function newUid(){return "p"+Date.now().toString(36)+Math.random().toString(36).slice(2,6);}
function locLink(hk,par){if(!hk||!par)return; if(par.locOf){const r=editPack.find(x=>x.uid===par.locOf); if(r)par=r;}
  if(par.part){const r=editPack.find(x=>x.uid===par.part.of); if(r)par=r;} par.uid=par.uid||newUid(); hk.locOf=par.uid;}
function isAppLoc(h){return !!h&&!h.part&&!(h.jira&&h.jira.loc)&&!!(h.locOf||h.songOf||h.speechOf);}
function packGroups(){
  const out=[], byKey={}, byUid={}, byIdx={};
  editPack.forEach((h,i)=>{const j=h.jira, isLoc=!!(j&&j.loc);
    if(!isLoc&&!h.part&&!isAppLoc(h)){const g={idx:[i]};out.push(g);byIdx[i]=g;if(j&&j.key)byKey[j.key]=byKey[j.key]||g;if(h.uid)byUid[h.uid]=g;}});
  editPack.forEach((h,i)=>{if(!h.part)return; const g=byUid[h.part.of]; if(g)g.idx.push(i); else out.push({idx:[i]});});   // ⧉ a part lives under its project
  editPack.forEach((h,i)=>{if(!isAppLoc(h))return; let g=h.locOf&&byUid[h.locOf];
    if(!g){let pi=-1; const base=c=>(typeof mixBaseClip==="function")?mixBaseClip(c):c;
      if(h.speechOf){const c=h.speechOf.split("|")[0]; pi=editPack.findIndex((x,k)=>byIdx[k]&&(x.clip===c||base(x.clip)===c));}
      if(pi<0)for(let k=i-1;k>=0;k--)if(byIdx[k]){pi=k;break;}
      if(pi>=0){g=byIdx[pi]; const par=editPack[pi]; par.uid=par.uid||newUid(); byUid[par.uid]=g; h.locOf=par.uid;}}   // remembered from now on
    if(g)g.idx.push(i); else{const g2={idx:[i]};out.push(g2);byIdx[i]=g2;}});
  editPack.forEach((h,i)=>{const j=h.jira; if(!(j&&j.loc)||h.part)return;
    const g=byKey[j.key]; if(g)g.idx.push(i); else out.push({idx:[i]});});   // a language without its EN in the pack stands alone
  return out;
}
function mkHookCard(i,mini,nLoc){
  const h=editPack[i];
  const card=document.createElement("div");card.className="fcard"+(i===activeHook?" active":"")+(mini?" fmini":"");card.title="Edit hook "+(i+1);
  const cv=document.createElement("canvas");cv.width=180;cv.height=320;card.appendChild(cv);
  {const o=_stripPic.get(h); if(o)try{cv.getContext("2d").drawImage(o,0,0,180,320);}catch(_){} _stripPic.set(h,cv);}
  if(!mini){const badge=document.createElement("div");badge.className="fb";badge.textContent=(packGroups().findIndex(g=>g.idx[0]===i)+1)||(i+1);card.appendChild(badge);}   // a language card says its language at the bottom
  if(!mini&&h.titles&&h.titles.length){const tb=document.createElement("div");   // this clip has its own titles
    tb.textContent="T"+(h.titles.length>1?h.titles.length:"");tb.title=h.titles.length+" title(s) on this clip";
    tb.style.cssText="position:absolute;top:4px;right:4px;font:700 9px/1 system-ui;padding:3px 4px;border-radius:5px;background:var(--accent2);color:#08120c";
    card.appendChild(tb);}
  if(h.jira&&!h.part){const jb=document.createElement("div");
    jb.textContent=mini?((h.jira.burned_in?"⚠ ":"")+(h.jira.loc||"")):((h.jira.burned_in?"⚠ ":"")+h.jira.key+(nLoc?" · 🌍"+nLoc:""));
    jb.title=h.jira.key+(h.jira.loc?" · "+h.jira.loc:"")+" · "+(h.jira.asset||"")+(h.jira.warn?("\n"+h.jira.warn):"")+(nLoc?"\n🌍 "+nLoc+" localizations — click to expand":"");
    jb.style.cssText="position:absolute;left:3px;right:3px;bottom:3px;font:700 8px/1.2 system-ui;padding:2px 3px;border-radius:4px;text-align:center;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;"
      +(h.jira.burned_in?"background:var(--accent);color:#fff":"background:rgba(0,0,0,.7);color:#cfe3ff");
    card.appendChild(jb);card.title=jb.title;}
  if(!h.jira&&!h.part&&isAppLoc(h)){const lb=document.createElement("div");
    lb.textContent=((typeof CT_FLAG!=="undefined"&&CT_FLAG[(h.lang||"").toLowerCase()])||(h.songOf?"🎵":"🌍"))+" "+((h.lang||"").toUpperCase()||"LOC"); lb.title=(h.songOf?"Song":"Speech")+" localization · "+(h.lang||"")+" · of project "+(packGroups().findIndex(g=>g.idx.includes(i))+1);
    lb.style.cssText="position:absolute;left:3px;right:3px;bottom:3px;font:700 8px/1.2 system-ui;padding:2px 3px;border-radius:4px;text-align:center;white-space:nowrap;overflow:hidden;background:rgba(0,0,0,.72);color:#cfe3ff";
    card.appendChild(lb);card.title=lb.title;}
  if(!mini&&!h.jira&&nLoc){const nb=document.createElement("div");nb.textContent="🌍"+nLoc+(editPack.indexOf(h)===activeHook||packGroups().some(g=>g.idx[0]===i&&g.idx.includes(activeHook))?" ▾":" ▸");
    nb.title=nLoc+" localization(s) / part(s) — click to "+(packGroups().some(g=>g.idx[0]===i&&g.idx.includes(activeHook))?"see them":"open");
    nb.style.cssText="position:absolute;left:3px;right:3px;bottom:3px;font:700 8px/1.2 system-ui;padding:2px 3px;border-radius:4px;text-align:center;background:var(--accent2);color:#08120c";
    card.appendChild(nb);}
  if(h.part){const pb=document.createElement("div");pb.textContent="⧉ P"+h.part.n;
    pb.title="Part "+h.part.n+" · "+tc(h.part.range[0])+"–"+tc(h.part.range[1])+" from the project";
    pb.style.cssText="position:absolute;left:3px;right:3px;bottom:3px;font:700 8px/1.2 system-ui;padding:2px 3px;border-radius:4px;text-align:center;background:#a78bfa;color:#140b2e";
    card.appendChild(pb);card.title=pb.title;}
  const x=document.createElement("button");x.type="button";x.className="fclose";x.textContent="✕";
  x.title=nLoc?"Close this project with its "+nLoc+" localizations / parts":"Close (remove from pack; session files stay)";
  x.onclick=e=>{e.stopPropagation();closeProject(i);};card.appendChild(x);
  card.onclick=()=>selectHook(i);
  drawThumb(cv,{videoUrl:h.videoUrl,words:h.capsOff?null:h.words,style:h.ctrl},"hook"+i);
  return card;
}
// ✕ on a project card: take a clip loaded by mistake OUT of the pack (files stay in the session).
function closeProject(i){
  const h=editPack[i]; if(!h)return;
  if(editPack.length===1){setStatus("This is the only project in the pack — load another (LOAD VIDEO / JIRA) to replace it.","");return;}
  const g=packGroups().find(x=>x.idx[0]===i), drop=(g&&!(h.jira&&h.jira.loc))?g.idx.slice():[i];   // closing a PROJECT takes its languages too
  if(drop.length>=editPack.length){setStatus("This is the only project in the pack — load another (LOAD VIDEO / JIRA) to replace it.","");return;}
  const name=((h.jira&&h.jira.key)||("Hook "+(i+1)))+(h.jira&&h.jira.loc?" · "+h.jira.loc:"");
  if(!confirm("Close "+name+(drop.length>1?" and "+(drop.length-1)+" localizations":"")+"? Pack edits will be lost, session files stay."))return;
  saveActiveHook();
  const curClip=editPack[activeHook]&&editPack[activeHook].clip, wasActive=drop.includes(activeHook);
  const keep=editPack.filter((_,k)=>!drop.includes(k));
  editPack.length=0; keep.forEach(x=>editPack.push(x));
  if(wasActive){activeHook=-1;selectHook(Math.min(Math.min(...drop),editPack.length-1));}
  else{activeHook=editPack.findIndex(x=>x.clip===curClip);}
  renderHookStrip();updateEditButtons();
  if(typeof hmRenderList==="function")hmRenderList();
  setStatus("Closed "+name+". In pack "+editPack.length+".","ok");
}
function sendPack(target){
  if(!editPack.length)return;
  saveActiveHook();let added=0;
  // UPSERT: a hook already on the board gets the CURRENT trim / words / style. Until 2.0.0-b15 a re-send
  // skipped it, so a second run rendered the old trim and old captions — and the trim never travelled.
  editPack.forEach(h=>{
    const fresh={name:h.clip,clip:h.clip,lang:h.lang,words:h.capsOff?[]:h.words,style:toEngineStyle(h.ctrl,h),src:"edit",regions:h.capsOff?null:(h.regions||null),phraseStyles:h.phraseStyles||null,
                titles:(h.titles!=null?JSON.parse(JSON.stringify(h.titles)):null),titlesOn:(h.titlesOn!==false),
                trim:h.trim?[+h.trim[0],+h.trim[1]]:null,cuts:h.cuts||null,cap_in:(h.cap_in!=null?h.cap_in:null),cap_out:(h.cap_out!=null?h.cap_out:null)};
    const ex=hooks.find(x=>x.clip===h.clip);
    if(ex){if(ex!==h)Object.assign(ex,fresh);}else{hooks.push(fresh);added++;}});
  renderHookTiles();setMode(target==="asm"?"asm":"loc");
  setStatus("Pack ("+editPack.length+") → "+(target==="asm"?"Assemble":"LOC")+".","ok");
}
// ⧉ the captions of this clip → every clip of the pack (same song / script, own timing in each clip).
// Words are matched by their text (LCS, like remapWords): a matched word takes the designer's text
// and everything set on it (breaks, Kinetic roles / moves / tilt / 📌, accents, characters), but keeps
// the TARGET clip's own start / end. A clip with no transcript gets an exact copy.
function _crc32(str){let c,crc=0xFFFFFFFF; for(let i=0;i<str.length;i++){c=(crc^str.charCodeAt(i))&0xFF; for(let k=0;k<8;k++)c=(c&1)?(0xEDB88320^(c>>>1)):(c>>>1); crc=(crc>>>8)^c;} return (crc^0xFFFFFFFF)>>>0;}   // = zlib.crc32
function _capNorm(s){return String(s||"").toLowerCase().replace(/[\u2019\u2018\u02BC`\u00B4]/g,"'").replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu,"");}
function wordsTransfer(src,tgt){
  const A=src.map(w=>_capNorm(w.word||w.text)), B=tgt.map(w=>_capNorm(w.word||w.text)), n=A.length, m=B.length;
  const dp=Array.from({length:n+1},()=>new Int32Array(m+1));
  for(let i=n-1;i>=0;i--)for(let j=m-1;j>=0;j--)dp[i][j]=(A[i]&&A[i]===B[j])?dp[i+1][j+1]+1:Math.max(dp[i+1][j],dp[i][j+1]);
  const out=tgt.map(w=>({...w})), pairs=[]; let hit=0, i=0, j=0;
  const take=(i,j)=>{const s=src[i], t=tgt[j], o={...s, start:+t.start, end:+t.end};
    if(s.cend!=null)o.cend=+(+t.end+(+s.cend-(+s.end))).toFixed(3); out[j]=o;};
  while(i<n&&j<m){ if(A[i]&&A[i]===B[j]){pairs.push([i,j]); take(i,j); hit++; i++; j++;}
    else if(dp[i+1][j]>=dp[i][j+1])i++; else j++;}
  // between two matched words, the same number of words on both sides = the same words, just
  // recognised differently («wakling» / «walking») → the designer's text, the clip's timing
  const b=[[-1,-1],...pairs,[n,m]];
  for(let g=0;g<b.length-1;g++){const si=b[g][0]+1, se=b[g+1][0], ti=b[g][1]+1, te=b[g+1][1];
    if(se-si>0&&se-si===te-ti)for(let k=0;k<se-si;k++)take(si+k,ti+k);}
  return {words:out, ratio:hit/Math.max(1,Math.min(n,m))};
}
function captionsToAll(){
  if(editPack.length<2||activeHook<0)return;
  saveActiveHook(); const me=editPack[activeHook], src=JSON.parse(JSON.stringify(realWords||me.words||[]));
  if(!src.length){setStatus("⧉ First make captions on this clip (Transcribe).","err");return;}
  // ⚡ Kinetic: freeze each block's auto composition (its seed came from the block's start TIME, which
  // differs per clip) — the same seed on the first word → the same layout in every clip
  if(typeof lyricsOn==="function"&&lyricsOn()){const base=+(($("lyrSeed")||{}).value)||0;
    (serverLayout||[]).forEach(ev=>{if(!ev.lyric||!ev.lines||!ev.lines[0]||!ev.lines[0][0])return; const fs=+ev.lines[0][0].start;
      const k=src.findIndex(w=>Math.abs(+w.start-fs)<0.005); if(k>=0&&src[k].lseed==null)src[k].lseed=(_crc32(fs.toFixed(2))+base);});}
  const ctrl=readControls(), done=[], skipped=[], copied=[];
  editPack.forEach((h,k)=>{ if(h===me||h.part)return;
    h._wordsBeforeCopy=h.words?JSON.parse(JSON.stringify(h.words)):null;   // one step back, per clip
    if(h.words&&h.words.length){const r=wordsTransfer(src,h.words);
      if(r.ratio<0.5){skipped.push(k+1);return;}
      h.words=r.words; done.push(k+1);}
    else{h.words=JSON.parse(JSON.stringify(src)); copied.push(k+1);}
    h.ctrl=JSON.parse(JSON.stringify(ctrl));});
  if(typeof renderHookStrip==="function")renderHookStrip(); if(typeof saveActiveHook==="function")saveActiveHook();
  setStatus("⧉ Captions → clips "+[...done,...copied].join(", ")+(copied.length?" (clips "+copied.join(", ")+" no transcript — copied with the same timings)":"")
    +(skipped.length?" · skipped "+skipped.join(", ")+": different text (less than half the words match)":"")+". Open each one and adjust positions to the frame.",(done.length+copied.length)?"ok":"err");
}
function captionsUndoAll(){let n=0; editPack.forEach(h=>{if(h._wordsBeforeCopy!==undefined){h.words=h._wordsBeforeCopy; delete h._wordsBeforeCopy; n++;}});
  if(typeof renderHookStrip==="function")renderHookStrip(); setStatus(n?"↩ Other clips’ captions restored ("+n+").":"Nothing to restore.",n?"ok":"");}
function copyStyleToAll(){
  if(!editPack.length)return;
  saveActiveHook();const ctrl=readControls();
  editPack.forEach(h=>h.ctrl=JSON.parse(JSON.stringify(ctrl)));
  renderHookStrip();setStatus("Active hook’s style copied to all "+editPack.length+" 🎯","ok");
}
function updateEditButtons(){
  if(typeof updateWordTools==="function")updateWordTools();
  {const ab=$("addVidBtn"); if(ab)ab.style.display=(videoLoaded&&!SUB&&(typeof currentMode==="undefined"||currentMode==="edit"))?"inline-flex":"none";}
  const pack=editPack.length>0, editing=!!editingHook, locpack=pack&&packMode==="loc";
  const show=(id,on)=>{const e=$(id);if(e)e.style.display=on?"inline-block":"none";};
  show("renderBtn",!pack&&!editing);show("sLocBtn",!pack&&!editing);
  show("sendPackAsmBtn",pack&&!editing&&!locpack);show("sendPackBtn",false);show("copyAllBtn",pack); show("capsAllBtn",pack&&editPack.length>1);   // Style→all: available whenever a pack is loaded, incl. while editing a hook (that's exactly when you want to propagate)
  show("saveLocPackBtn",locpack&&!editing);
  show("saveHookBtn",editing);
  // Export CTA: ONE current video → the green Export pulses (export it directly);
  // more than one video (a pack) → Export hides and the Assemble button pulses instead.
  // A pack of ONE (a single Jira task) is just one clip — Export stays the main action. In a bigger
  // pack Export is still there for the open clip, just quiet: Assemble is the step that pulses.
  const solo=editPack.length<=1, eb=$("exportBtn"), showExp=(!editing&&videoLoaded);
  show("exportBtn",showExp); if(eb){eb.classList.toggle("pulse-cta",showExp&&solo);eb.textContent=solo?"⬇ Export":"⬇ Export this clip";}
  show("normalizeBtn",showExp);   // same situations as Export: one loaded clip in Edit
  show("srtBtn",showExp&&!!(realWords&&realWords.length));   // needs a transcript to write cues from
  const ap=$("sendPackAsmBtn"); if(ap)ap.classList.toggle("pulse-cta",pack&&!solo&&!editing&&!locpack);
  // Transcribe is the FIRST step, so it has to look like it: filled + pulsing while the loaded
  // clip still has no words, quiet once there's a transcript.
  const tb=$("transcribeBtn");
  // ONE call to action at a time: with a pack to do, the green pack button is THE step and the
  // single one steps back to a quiet "this clip only"; once there's a transcript it goes quiet too.
  const ptb=$("packTranscribeBtn");                                   // pack = all pending, shown only when there's a pack to do
  const pend=editPack.filter(h=>!h.words||!h.words.length).length, showPtb=!!(ptb&&pack&&!editing&&pend>0);
  if(ptb){ptb.style.display=showPtb?"block":"none";
    ptb.classList.remove("primary");ptb.classList.add("go");
    ptb.classList.toggle("txcta",showPtb);ptb.classList.toggle("pulse-cta",showPtb);
    ptb.textContent="① Transcribe pack · "+pend+" clip"+(pend===1?"":(pend<5?"s":"s"));}
  if(tb){const has=!!(realWords&&realWords.length), need=videoLoaded&&!has;
    const lead=need&&!showPtb;
    tb.textContent=showPtb?(need?"① this clip only":"↻ this clip again"):(has?"↻ Transcribe again":"① Transcribe");
    tb.classList.toggle("primary",lead);tb.classList.toggle("txcta",lead);tb.classList.toggle("pulse-cta",lead);
    tb.classList.toggle("txquiet",!lead);
    // ✂ after the first transcript the engine / model rows and the big button make room for the captions:
    // ↻ Transcribe goes small into the Text / Captions row (back to full size when there is no transcript)
    const done=has&&!showPtb&&!SUB_NEEDS_ENGINE(); document.body.classList.toggle("hastx",done);
    const row=document.querySelector("#grpTranscribe .tvrow");
    if(row){ let eg=$("engToggle"); if(!eg){eg=document.createElement("button"); eg.type="button"; eg.id="engToggle"; eg.className="ghost";
        eg.style.cssText="font-size:11px;padding:5px 8px;margin-right:4px"; eg.title="Transcription engine — click to switch Scribe / Whisper (for the next ↻)";
        eg.onclick=()=>{const nx=$("engine").value==="whisper"?"scribe":"whisper"; const bt=$("engineSeg").querySelector("button[data-v="+nx+"]"); if(bt&&!bt.disabled)bt.click(); eg.textContent=($("engine").value==="whisper"?"Whisper":"Scribe")+" ⇄";};}
      eg.textContent=($("engine").value==="whisper"?"Whisper":"Scribe")+" ⇄";
      eg.style.display=(has&&!showPtb&&!window._noWhisper&&!SUB)?"":"none"; if(eg.parentElement!==row)row.insertBefore(eg,row.firstChild);
      if(done&&tb.parentElement!==row){tb._home=tb._home||{p:tb.parentElement,n:tb.nextSibling}; row.insertBefore(tb,row.firstChild); tb.textContent="↻"; tb.title="Transcribe again";}
      else if(done){tb.textContent="↻";}
      else if(!done&&tb._home&&tb.parentElement===row){tb._home.p.insertBefore(tb,tb._home.n); tb.title="";}}}
}
function SUB_NEEDS_ENGINE(){try{return !!document.getElementById("grpTranscribe")&&document.getElementById("grpTranscribe").classList.contains("showeng");}catch(_){return false;}}
const dz=$("dropzone");
dz.addEventListener("dragover",e=>{e.preventDefault();dz.classList.add("drag");});
["dragleave","drop"].forEach(ev=>dz.addEventListener(ev,e=>{e.preventDefault();dz.classList.remove("drag");}));
dz.addEventListener("drop",e=>{const fs=e.dataTransfer.files;if(!fs||!fs.length)return;
  if(/\.zip$/i.test(fs[0].name)){e.preventDefault(); projImport(fs[0]); return;}   // 📦 a project package
  if(fs.length>1)batchOriginals(Array.from(fs));else loadVideo(fs[0]);});
$("playBtn").onclick=()=>{if(!videoLoaded)return;if(video.paused){
    if(video.ended||(video.duration&&video.currentTime>=video.duration-0.02))video.currentTime=0;   // at the very end → from the start
    const pr=video.play(); $("playBtn").textContent="❚❚";
    if(pr&&pr.catch)pr.catch(e=>{$("playBtn").textContent="▶"; console.error("play",e, video.error);
      setStatus("⚠ The video didn’t start: "+String((video.error&&("media error "+video.error.code))||e&&e.message||e).slice(0,120)+" — click ▶ again; if it stays, reopen the clip.","err");});}
  else{video.pause();$("playBtn").textContent="▶";}};
const FPS=30;   // render fps — the fallback grid when the source fps isn't known yet
// The TRUE fps of the clip being edited. A 24 fps source on a 30 fps grid is off by up to a
// frame, which is exactly why "frame-accurate" never landed. Fetched per clip from the server.
let clipFps=FPS;
function fps(){return clipFps>0?clipFps:FPS;}
function frameOf(t){return Math.round((+t||0)*fps());}
// Timecode MM:SS:FF (HH: when needed) — what After Effects / Premiere show, so a time reads the same
// in both. Exact seconds stay in the tooltips.
function tc(t){const r=Math.max(1,Math.round(fps())),f=Math.max(0,frameOf(t)),ff=f%r,s=Math.floor(f/r),ss=s%60,m=Math.floor(s/60)%60,hh=Math.floor(s/3600);
  const p=n=>String(n).padStart(2,"0");return (hh?p(hh)+":":"")+p(m)+":"+p(ss)+":"+p(ff);}
// the frame the playhead is SHOWING (we park on frame centres, so floor — never round)
function curFrame(){return Math.floor(((video&&video.currentTime)||0)*fps()+1e-4);}
function snapFrame(t){return Math.max(0,Math.round((+t||0)*fps()))/fps();}   // quantize to the frame grid
let _fpsKey="";
async function loadClipFps(){
  const v=variants[activeVar];
  const key=(fileId||"")+"|"+((v&&v.clip)||"");
  if(key===_fpsKey)return;            // same clip → don't re-probe
  _fpsKey=key;clipFps=FPS;
  if(!fileId||!v||!v.clip)return;
  try{const r=await fetch(API+"/api/clip_info?file_id="+encodeURIComponent(fileId)+"&clip="+encodeURIComponent(v.clip));
    if(!r.ok)return;const d=await r.json();
    if(d&&d.fps>1&&d.fps<200){clipFps=+d.fps;if(typeof drawTrimBar==="function")drawTrimBar();}
  }catch(e){}
}
function stepFrame(d){
  if(!videoLoaded)return;
  if(!video.paused){video.pause();$("playBtn").textContent="▶";}
  const dur=video.duration||0;
  // land on the CENTRE of the target frame — seeking exactly on a boundary can decode the
  // neighbouring frame, which made stepping feel like it skipped
  // the CURRENT frame is floor(t·fps), not round(): after a step we sit on a frame's centre
  // (f + 0.5), and round() read that as f+1 — so ⟨ landed on the same frame again and got
  // stuck after a couple of clicks (and ⟩ skipped one)
  let f=Math.floor((video.currentTime||0)*fps()+1e-4)+d;
  let t=Math.max(0,f/fps()+0.5/fps());
  if(dur)t=Math.min(dur-0.001,t);
  video.currentTime=t;
  if(typeof scheduleExact==="function")scheduleExact();
}
if($("frameBack"))$("frameBack").onclick=()=>stepFrame(-1);
if($("frameFwd"))$("frameFwd").onclick=()=>stepFrame(1);
// ← / → step one frame (when not typing in a field), so you can land exactly on a cut/trim
document.addEventListener("keydown",(e)=>{
  if(currentMode!=="edit"||!videoLoaded)return;
  const tag=(e.target&&e.target.tagName)||"";
  const _lr=e.key==="ArrowLeft"||e.key==="ArrowRight";
  if(tag==="INPUT"||tag==="TEXTAREA"||(tag==="SELECT"&&!(_lr&&e.target.classList.contains("stepsel")))||e.target.isContentEditable)return;   // a ↑↓ list keeps ← → for the frames
  if(_lr&&typeof _capKb!=="undefined"&&_capKb&&typeof _capWR!=="undefined"&&_capWR&&txtView==="caps")return;   // ← → walk the words in the Captions list
  const k=({KeyI:"i",KeyO:"o"})[e.code]||e.key.toLowerCase();   // by the physical key: works in any keyboard layout (UA too)
  // I / O stamp the playhead into the trim (NLE muscle memory)
  if(e.key==="Escape"&&_wRng&&typeof setWordRange==="function"){e.preventDefault();setWordRange(null);return;}
  if((e.key==="["||e.key==="]")&&(txtView==="words"||txtView==="caps")&&_wSel>=0){e.preventDefault();setWordEdge(e.key==="["?"start":"end");return;}
  if(k==="i"&&$("trimRow")&&$("trimRow").style.display!=="none"){e.preventDefault();setTrimFromPlayhead("in");return;}
  if(k==="o"&&$("trimRow")&&$("trimRow").style.display!=="none"){e.preventDefault();setTrimFromPlayhead("out");return;}
  // Alt + ← / → nudges the ARMED trim handle by a frame (Shift = 10); plain ← / → moves the playhead
  if(e.key==="ArrowLeft"||e.key==="ArrowRight"){
    e.preventDefault();
    const d=(e.key==="ArrowLeft"?-1:1)*(e.shiftKey?10:1);
    if(e.altKey&&$("trimRow")&&$("trimRow").style.display!=="none")nudgeTrim(trimArmed,d);
    else stepFrame(d);
  }
});
$("seek").oninput=e=>{if(videoLoaded)video.currentTime=(e.target.value/100)*(video.duration||0);};
// A click on the timeline / the picture means «I'm done typing»: the caret leaves the text, so the
// next Space plays instead of typing a space into the sentence you were editing.
document.addEventListener("pointerdown",e=>{
  const t=e.target; if(!t||!t.closest)return;
  if(t.closest("input,textarea,select,[contenteditable='true']"))return;   // clicking INTO a field keeps typing
  const a=document.activeElement;
  if(a&&a.tagName==="SELECT"){a.blur();return;}   // a dropdown never keeps the focus once you click elsewhere
  if(!t.closest("#trimRow,#canvas,#exactImg,video,#transport,#viewport"))return;
  if(a&&a!==document.body&&(a.isContentEditable||a.tagName==="TEXTAREA"||(a.tagName==="INPUT"&&!/^(checkbox|radio|range|button|submit|color|file)$/i.test(a.type||""))))a.blur();
},true);
// a picked dropdown value lets go of the focus right away → Space / arrows go back to the player
document.addEventListener("keydown",e=>{const t=e.target; if(!t||t.tagName!=="SELECT"||!t.classList.contains("stepsel")||(e.key!=="ArrowUp"&&e.key!=="ArrowDown")||e.metaKey||e.ctrlKey||e.altKey)return;
  e.preventDefault(); e.stopPropagation(); const o=[...t.options], i=t.selectedIndex, d=e.key==="ArrowDown"?1:-1; let j=i+d;
  while(j>=0&&j<o.length&&o[j].disabled)j+=d; if(j<0||j>=o.length)return; t.selectedIndex=j; t.dispatchEvent(new Event("change",{bubbles:true}));
  if(typeof setStatus==="function")setStatus("↕ "+o[j].textContent.trim()+"  (↑ ↓ — next)","");},true);
document.addEventListener("change",e=>{const t=e.target; if(t&&t.tagName==="SELECT"&&!t.multiple&&!t.classList.contains("stepsel"))setTimeout(()=>{try{if(document.activeElement===t)t.blur();}catch(_){}},0);},true);
// ␣ Space = play / pause, ALWAYS — unless you're typing. Caught before anything else (capture), so a
// focused button / checkbox / slider never eats it (a focused button used to get "clicked" instead).
(function spacePlay(){
  const typing=t=>{if(!t)return false; if(t.isContentEditable)return true; const tag=t.tagName;
    if(tag==="TEXTAREA")return true;   // a dropdown is NOT typing: Space plays (it used to re-open the list)
    if(tag==="INPUT"){const ty=(t.type||"text").toLowerCase();return !["checkbox","radio","range","button","submit","reset","color","file"].includes(ty);}
    return false;};
  const isSpace=e=>(e.code==="Space"||e.key===" ")&&!e.metaKey&&!e.ctrlKey&&!e.altKey;
  document.addEventListener("keydown",e=>{if(!isSpace(e)||typing(e.target))return;
    if(currentMode!=="edit"||!videoLoaded)return;
    e.preventDefault();e.stopPropagation(); if(e.repeat)return;
    if(document.activeElement&&document.activeElement!==document.body&&document.activeElement.blur)document.activeElement.blur();
    $("playBtn").onclick();},true);
  document.addEventListener("keyup",e=>{if(isSpace(e)&&!typing(e.target)&&currentMode==="edit"&&videoLoaded){e.preventDefault();e.stopPropagation();}},true);
})();


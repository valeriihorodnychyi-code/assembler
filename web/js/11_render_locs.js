// ---------- ratio ----------
function setRatio(r){if(!DIMS[r])return;ratio=r; if(typeof libJoinFetch==="function")setTimeout(libJoinFetch,0);
  if($("editStage"))$("editStage").classList.toggle("wide",r==="16:9");   // wide layout only for 16:9
  $("ratioTabs").querySelectorAll("button").forEach(x=>x.classList.toggle("active",x.dataset.r===r));
  const[W,H]=DIMS[r];if(canvas)canvas.style.aspectRatio=W+"/"+H;
  capColUi(); if(typeof invalidateLayout==="function")try{invalidateLayout();}catch(_){} try{cardView(); cardUi();}catch(_){}
  if(typeof drawFrame==="function")try{drawFrame();}catch(e){}
  if(typeof scheduleExact==="function")scheduleExact();
  if(typeof refreshAssembleHints==="function")refreshAssembleHints();
  if(typeof renderBatchStage==="function"&&currentMode==="asm")renderBatchStage();
  if(typeof renderSafeZones==="function")renderSafeZones(); if(typeof fitVideo==="function")fitVideo();}   // re-fit safe-zone bands to the new format
$("ratioTabs").querySelectorAll("button").forEach(b=>{b.onclick=()=>{setRatio(b.dataset.r);setStatus("Format: "+ratio,"");};});
// ▯ caption column controls (16:9 / 1:1 only)
function capColUi(){const vert=(DIMS[ratio]||[1080,1920])[1]>=(DIMS[ratio]||[1080,1920])[0]*1.5, m=$("capCol")?$("capCol").value:"center";
  document.querySelectorAll(".capcolrow").forEach(r=>r.style.display=vert?"none":"flex"); if($("capXRow")&&m==="full")$("capXRow").style.display="none";
  document.querySelectorAll("[data-cc]").forEach(b=>b.classList.toggle("on",b.dataset.cc===m));}
document.querySelectorAll("[data-cc]").forEach(b=>b.onclick=()=>{const m=b.dataset.cc; $("capCol").value=m;
  if(m!=="full"){const v={left:17,center:50,right:83}[m]; $("capX").value=v; if($("capXV"))$("capXV").textContent=v;}
  capColUi(); $("capX").dispatchEvent(new Event("input",{bubbles:true})); if(typeof drawFrame==="function")try{drawFrame();}catch(_){}});
if($("capX"))$("capX").addEventListener("input",()=>{if($("capXV"))$("capXV").textContent=$("capX").value; if(typeof drawFrame==="function")try{drawFrame();}catch(_){}});
setTimeout(capColUi,0);
// Auto-detect format from the loaded video so captions scale to the right aspect.
function autoDetectRatio(){if(!video||!video.videoWidth||!video.videoHeight)return;
  const w=video.videoWidth,h=video.videoHeight;
  if(cardOn()&&w<h*0.9){if(ratio!==cardCfg.fmt)setRatio(cardCfg.fmt); cardView(); return;}   // ▭ the card keeps its 16:9 / 1:1 frame
  const r=(Math.abs(w-h)/Math.max(w,h)<0.06)?"1:1":(w>h?"16:9":"9:16");
  if(r!==ratio){setRatio(r);setStatus("Auto format: "+r+" (from video)","");}
  if(editPack.length>0){_packFormats.add(r);
    if(_packFormats.size>1)setStatus("Different formats in one project ("+[..._packFormats].join(", ")+"): each video is rendered in its own format.","ok");}}
if(typeof video!=="undefined"&&video)video.addEventListener("loadedmetadata",autoDetectRatio);

// ---------- split styling ----------
$("splitOn").onchange=e=>{splitOn=e.target.checked;$("splitControls").style.display=splitOn?"block":"none";
  if(splitOn){window._styleA=readControls();styleB=styleB||readControls();editingSlot="A";setSlot("A");}};
function setSlot(slot){editingSlot=slot;$("slotA").classList.toggle("active",slot==="A");$("slotB").classList.toggle("active",slot==="B");}
$("slotA").onclick=()=>{ if(editingSlot==="B"){styleB=readControls();} writeControls(window._styleA||readControls()); setSlot("A"); };
$("slotB").onclick=()=>{ if(editingSlot==="A"){window._styleA=readControls();} writeControls(styleB||readControls()); setSlot("B"); };
function updateLinesSeg(){const v=String($("maxLines").value);$("linesSeg").querySelectorAll("button").forEach(b=>b.classList.toggle("active",b.dataset.v===v));}
$("linesSeg").querySelectorAll("button").forEach(b=>b.onclick=()=>{$("maxLines").value=b.dataset.v;updateLinesSeg();scheduleExact();});
$("capIn").oninput=applyCapWin;$("capOut").oninput=applyCapWin;
function capWin(){const i=parseFloat($("capIn").value),o=parseFloat($("capOut").value);return {in:isNaN(i)?null:i,out:isNaN(o)?null:o};}
function applyCapWin(){const w=capWin();
  if(variants.en){variants.en.capIn=w.in;variants.en.capOut=w.out;}
  const h=(editPack.length&&activeHook>=0)?editPack[activeHook]:editingHook;
  if(h){h.cap_in=w.in;h.cap_out=w.out;}
  scheduleExact();}
function setLangSticker(lang){const el=$("langSticker");if(!el)return;
  if(!lang){el.style.display="none";return;}
  const c=(typeof LOC_LANGS!=="undefined")?LOC_LANGS[lang]:null;
  el.textContent=(c?c.flag+" ":"🌐 ")+String(lang).toUpperCase();el.style.display="inline-block";}
function loadCapWin(h){const v=h||{};$("capIn").value=(v.cap_in!=null?v.cap_in:(v.capIn!=null?v.capIn:""));$("capOut").value=(v.cap_out!=null?v.cap_out:(v.capOut!=null?v.capOut:""));}
function updateWrapSeg(){const v=$("wrapMode").value;$("wrapSeg").querySelectorAll("button").forEach(b=>b.classList.toggle("active",b.dataset.v===v));if($("wrapLbl"))$("wrapLbl").parentElement.style.display=v==="one"?"none":""; if($("wrapLbl"))$("wrapLbl").textContent=(v==="words")?"Words per line":"Chars per line";const inp=$("maxChars");if(inp)inp.max=(v==="words")?8:40;}
segPick("wrapSeg","wrapMode",v=>{updateWrapSeg();const inp=$("maxChars");if(v==="words"){if(+inp.value>8)inp.value=3;}else{if(+inp.value<=8)inp.value=15;}scheduleExact();});
function segPick(segId,hiddenId,after){$(segId).querySelectorAll("button").forEach(b=>b.onclick=()=>{if(b.disabled)return;$(hiddenId).value=b.dataset.v;$(segId).querySelectorAll("button").forEach(x=>x.classList.toggle("active",x===b));if(after)after(b.dataset.v);});}
segPick("engineSeg","engine",v=>{$("modelRow").style.display=v==="whisper"?"flex":"none";});
segPick("modelSeg","modelSize");
if(SUB){   // Sub_: Scribe only (no local Whisper) — the engine row goes away
  $("engine").value="scribe"; $("engineSeg").querySelectorAll("button").forEach(b=>b.classList.toggle("active",b.dataset.v==="scribe"));
  const er=$("engineSeg").closest(".row"); if(er)er.style.display="none"; if($("modelRow"))$("modelRow").style.display="none";}
$("locProvider").onchange=e=>{$("locProviderHint").textContent=e.target.value==="heygen"?"Lip-sync: new mouth movement + voice (HeyGen). Slower, costs more, clip ≤32MB.":"Voice dub: new voice on the original video. Fast & cheap.";};


// ---------- transcribe ----------
$("transcribeBtn").onclick=async()=>{
  // transcribes ONLY the active clip/hook — one specific video, others untouched
  const curClip=(variants.en&&variants.en.clip)||null;
  if(!videoFile && !(fileId&&curClip)){setStatus("Upload a video.","err");return;}
  setStatus($("engine").value==="whisper"?"Transcribing… (first Whisper run loads the model)":"Transcribing…","",true);busyStart("Transcribing…");$("transcribeBtn").disabled=true;
  try{
    let d;
    if(videoFile&&!(fileId&&curClip)&&variants.en&&variants.en.trim){await ensureSessionClip();}
    const _cc=(variants.en&&variants.en.clip)||curClip;
    if(videoFile&&!(fileId&&_cc)){   // fresh single clip → upload + transcribe (once in the session, re-transcribe THAT clip — it may be cut or re-voiced)
      const fd=new FormData();fd.append("file",videoFile);fd.append("engine",$("engine").value);fd.append("model_size",$("modelSize").value);fd.append("language",$("language").value);
      const r=await fetch(API+"/api/transcribe",{method:"POST",body:fd});d=await r.json();if(!r.ok)throw new Error(d.detail||"failed");
      fileId=d.file_id;
      if(enVideoUrl){video.src=enVideoUrl;video.onloadedmetadata=()=>{videoLoaded=true;};}
      variants={en:{clip:"source.mp4",videoUrl:enVideoUrl,words:d.words,origWords:JSON.parse(JSON.stringify(d.words)),style:readControls(),language:d.language||"en",trim:(variants.en&&variants.en.trim)||null}};activeVar="en";buildVarTabs();
      videoFile=null;   // the clip now lives in the session — re-transcribe must target it, not re-upload (which would fork a new session and orphan localized clips)
      if($("language"))$("language").value=d.language||"";
    }else{           // re-transcribe a clip already in the session (a pack hook / localized hook)
      const r=await fetch(API+"/api/transcribe_clip",{method:"POST",headers:{"Content-Type":"application/json"},
        body:JSON.stringify({file_id:fileId,clip:mixBaseClip(_cc),engine:$("engine").value,model_size:$("modelSize").value,language:$("language").value,
                             script:((activeHook>=0&&editPack[activeHook]&&editPack[activeHook].jira&&editPack[activeHook].jira.script)||""),
                             trim:(variants.en&&variants.en.trim)||null})});
      d=await r.json();if(!r.ok)throw new Error(d.detail||"failed");
      const _ow=()=>JSON.parse(JSON.stringify(d.words));
      if(variants.en)variants.en.txCover=d.cover||null; if(activeHook>=0&&editPack[activeHook])editPack[activeHook].txCover=d.cover||null;
      if(variants.en){variants.en.words=d.words;variants.en.origWords=_ow();}
      if(activeHook>=0&&editPack[activeHook]){editPack[activeHook].words=d.words;editPack[activeHook].origWords=_ow();}
      if(editingHook){editingHook.words=d.words;editingHook.origWords=_ow();}
    }
    realWords=d.words;$("transcript").value=wordsToText(realWords);autoGrow();
    if(typeof setLangSticker==="function")setLangSticker(d.language);
    setStatus("Transcribed "+realWords.length+" words ("+(d.language||"")+").","ok");busyDone("Transcribed");
    $("renderBtn").disabled=false;if($("localizeBtn"))$("localizeBtn").disabled=false;
    if(d.voices&&typeof voicesFor==="function"){const _o=cutHolder(); if(_o)voicesFor(_o,(_o.mix&&_o.mix.base)||_o.clip,true);}   // 🗣 Scribe already split the voices — free
    // Sub_: the scene cuts come with the transcribe (ffmpeg, free) — captions never cross a cut
    {const _v=variants[activeVar]; if(SUB&&_v&&!(_v.cuts&&_v.cuts.length))setTimeout(()=>detectCuts(),50);}
  }catch(e){setStatus("Transcription error: "+e.message,"err");busyStop();}
  $("transcribeBtn").disabled=false;
  updateEditButtons();   // words exist now → the Transcribe CTA stops pulsing
};

// ---------- .srt export: same layout engine as the burned-in captions ----------
// Built server-side from build_timeline, so the cues, the line breaks and the timings are
// exactly what the render bakes — no second subtitle implementation to drift apart.
function srtBaseName(){
  const v=variants[activeVar]||{};
  const src=((videoFile&&videoFile.name)||v.clip||"creative.mp4").replace(/\.[^.]+$/,"");
  return src.replace(/_nSub$/i,"");           // same naming rule as the video export
}
async function downloadSrt(){
  const v=variants[activeVar]||{};
  const words=(v.words&&v.words.length)?v.words:realWords;
  if(!words||!words.length){setStatus("Transcribe first — captions need a source.","err");return;}
  const b=$("srtBtn");if(b)b.disabled=true;
  try{
    const baseEng=toEngineStyle(readControls());
    const regions=buildStyleRegions(baseEng,(typeof effOverrides==="function")?effOverrides(v):(v.phraseStyles||[]))||[{start:0,end:null,style:baseEng}];
    const r=await fetch(API+"/api/srt",{method:"POST",headers:{"Content-Type":"application/json"},
      body:JSON.stringify({words,regions,base_style:baseEng,cuts:v.cuts||null,lang:capLang(),
        duration:(video&&video.duration)||0,trim:v.trim||null,
        cap_in:capWin().in,cap_out:capWin().out,match_case:false})});
    const d=await r.json();if(!r.ok)throw new Error(d.detail||"failed");
    const blob=new Blob([d.srt||""],{type:"application/x-subrip;charset=utf-8"});
    const a=document.createElement("a");a.href=URL.createObjectURL(blob);
    a.download=srtBaseName()+".srt";document.body.appendChild(a);a.click();a.remove();
    setTimeout(()=>URL.revokeObjectURL(a.href),4000);
    setStatus("SRT loaded: "+d.cues+" caption(s) — split as in the video.","ok");
  }catch(e){setStatus("SRT error: "+e.message,"err");}
  if(b)b.disabled=false;
}
if($("srtBtn"))$("srtBtn").onclick=downloadSrt;

// ---------- render ----------
// "Send to Compose" — the single forward action for EN and every localized variant.
// Pushes live hooks (clip + words + style + trim) onto the board. Baking happens once,
// at the final Render in Compose.
async function sendToCompose(target){
  if(!videoFile && !fileId){setStatus("Load a video first.","err");return;}
  // raw clip (not transcribed) → upload it so it can be a Compose segment, no captions needed
  if(variants.en && !variants.en.clip && videoFile){
    setStatus("Uploading clip…","",true);
    try{const fd=new FormData();fd.append("file",videoFile);fd.append("file_id",fileId||"");
      const r=await fetch(API+"/api/upload_clip",{method:"POST",body:fd});const d=await r.json();
      fileId=d.file_id;variants.en.clip=d.name;}catch(e){setStatus("Upload failed: "+e.message,"err");return;}
  }
  // save current edits into the active variant (only if it actually has captions)
  if(variants[activeVar]&&variants[activeVar].words&&variants[activeVar].words.length){
    variants[activeVar].style=readControls();variants[activeVar].words=parseBreaksToWords($("transcript").value,variants[activeVar].words);}
  const langs=Object.keys(variants);let added=0;
  langs.forEach(l=>{const v=variants[l];if(!v||!v.clip||hooks.some(h=>h.clip===v.clip))return;
    const hook={name:(l==="en"?"original":v.clip.replace(/\.[^.]+$/,"")),lang:l,clip:v.clip,trim:v.trim||null,src:"edit",videoUrl:v.videoUrl||null};
    if(v.overlays&&v.overlays.length)hook.overlays=v.overlays.map(o=>({name:o.name,x:o.x,y:o.y,w:o.w,angle:o.angle||0,in:(o.in!=null?o.in:null),out:(o.out!=null?o.out:null)}));
    if(v.words&&v.words.length&&!v.capsOff){hook.words=v.words;hook.ctrl=v.style||null;if(v.style)hook.style=toEngineStyle(v.style);}  // carry words + ctrl so LOC shows a real thumbnail
    {const _ov=(typeof effOverrides==="function")?effOverrides(v,v.words):(v.phraseStyles||[]);
     if(v.words&&v.words.length&&!v.capsOff&&v.style&&_ov&&_ov.length){const _reg=buildStyleRegions(toEngineStyle(v.style),_ov);if(_reg)hook.regions=_reg;}}  // #10 per-phrase overrides travel to the bake
    if(v.capIn!=null)hook.cap_in=v.capIn;if(v.capOut!=null)hook.cap_out=v.capOut;   // caption in/out window
    if(v.cuts&&v.cuts.length)hook.cuts=v.cuts;   // scene cuts travel with the hook
    if(titles.length){hook.titles=cloneTitles();hook.titlesOn=titlesOn();}   // this clip's own titles travel with it
    hooks.push(hook);added++;});
  renderHookTiles();setMode(target==="loc"?"loc":"asm");
  setStatus(added?("Sent "+added+" clip(s) → "+(target==="loc"?"LOC":"Assemble")+"."):"Already on the board.","ok");
}

// Export the ONE current video with its captions (+ per-phrase styles) baked in, and download it.
async function doExport(opt){ opt=opt||{};
  if(!videoFile && !fileId){setStatus("Load a video first.","err");return;}
  const v=variants[activeVar]||(variants[activeVar]={clip:null,words:null,style:readControls(),trim:null});
  if(!v.clip && videoFile){   // raw clip not uploaded yet → push it to the session first
    setStatus("Uploading clip…","",true);
    try{const fd=new FormData();fd.append("file",videoFile);fd.append("file_id",fileId||"");
      const r=await fetch(API+"/api/upload_clip",{method:"POST",body:fd});const d=await r.json();
      fileId=d.file_id;v.clip=d.name;}catch(e){setStatus("Upload failed: "+e.message,"err");return;}
  }
  const baseEng=toEngineStyle(readControls());
  const regions=buildStyleRegions(baseEng,(typeof effOverrides==="function")?effOverrides(v):(v.phraseStyles||[]))||[{start:0,end:null,style:baseEng}];
  const words=capsOffNow()?[]:(opt.words||((v.words&&v.words.length)?v.words:null));   // [] = no captions at all (OFF); same single source as the preview/layout (incl. Words-tab edits + breaks) → render matches
  const eb=$("exportBtn"); if(eb)eb.disabled=true;
  setStatus("Exporting "+ratio+(opt.alpha?" · captions on alpha":"")+" … (ffmpeg)","",true);busyStart(opt.alpha?"Exporting captions on alpha (.mov)…":"Exporting video…");
  try{const r=await fetch(API+"/api/render",{method:"POST",headers:{"Content-Type":"application/json"},
      body:JSON.stringify({file_id:fileId,clip:v.clip||"source.mp4",regions,words,formats:[ratio],
        smart_trim:false,use_body:false,trim:v.trim||null,cuts:v.cuts||null,headline:hlCfg(tLang()),card:opt.alpha?null:cardPayload(),alpha:!!opt.alpha,
        suffix:(()=>{const ho=(typeof cutHolder==="function")?cutHolder():null, cl=opt.lang||(ho&&ho.capCur)||""; return cl&&cl!=="en"?cl:"";})()})});
    const d=await r.json();if(!r.ok)throw new Error(d.detail||"failed");
    // MarTech flow: the _nSub clip comes INTO Assembler for captioning; the subtitled version
    // must be delivered as <name>.mp4 — i.e. the same name with the _nSub suffix removed.
    const srcName=((videoFile&&videoFile.name)||v.clip||"creative.mp4").replace(/\.[^.]+$/,"");
    let outBase=srcName.replace(/_nSub$/i,"")+(opt.alpha?"_captions_alpha":""); const EXT=opt.alpha?".mov":".mp4";
    {const ho=(typeof cutHolder==="function")?cutHolder():null, cl=opt.lang||(ho&&ho.capCur); if(cl&&cl!=="en"){const U=cl.toUpperCase(); outBase=/_EN_/i.test(outBase)?outBase.replace(/_EN_/i,"_"+U+"_"):(outBase+"_"+U);}}   // 🌐 a translated caption version
    (d.outputs||[]).forEach((o,i)=>{const a=document.createElement("a");a.href=API+o.url;a.download=outBase+(i?("_"+i):"")+EXT;document.body.appendChild(a);a.click();a.remove();});
    (d.outputs||[]).forEach(o=>exportedNames.add(o.name));   // remember these so the board doesn't re-add them as duplicate hooks
    // Chrome blocks AUTOMATIC downloads after a few in a row («this site tried to download multiple
    // files») — the file is rendered, only the save was stopped. A click on a real link always works.
    const o0=(d.outputs||[])[0], fname=o0?o0.url.split("/").pop():"", nice=outBase+EXT;
    window._lastExport={url:o0?o0.url:"",name:nice,file:fname};
    setStatus("Exported: "+outBase+EXT+(opt.alpha?"  (ProRes 4444 with alpha + the clip’s sound — for AE / Premiere) 🎞":"  (_nSub suffix removed) 🎬")+(o0?"  · <a href='"+API+o0.url+"?save_as="+encodeURIComponent(nice)+"' download='"+nice.replace(/'/g,"")+"' style='color:inherit;text-decoration:underline'>⬇ didn’t save? Save</a> · <a href='#' data-reveal='"+fname.replace(/'/g,"")+"' style='color:inherit;text-decoration:underline'>📂 in Finder</a>":""),"ok");busyDone("Done");
  }catch(e){setStatus("Export error: "+e.message,"err");busyStop();}
  if(eb)eb.disabled=false;
}
// Normalize: conform a "wild" clip (Kling / Freepik / Higgsfield — 720p, 24fps, odd audio) to the
// project format WITHOUT captions, and drop it on the board ready to assemble. Because it then
// matches the other segments, the board joins it with stream copy instead of re-encoding.
async function doNormalize(){
  if(!videoFile && !fileId){setStatus("Load a video first.","err");return;}
  const v=variants[activeVar]||(variants[activeVar]={clip:null,words:null,style:readControls(),trim:null});
  if(!v.clip && videoFile){
    setStatus("Uploading clip…","",true);
    try{const fd=new FormData();fd.append("file",videoFile);fd.append("file_id",fileId||"");
      const r=await fetch(API+"/api/upload_clip",{method:"POST",body:fd});const d=await r.json();
      fileId=d.file_id;v.clip=d.name;}catch(e){setStatus("Upload failed: "+e.message,"err");return;}
  }
  const nb=$("normalizeBtn"); if(nb)nb.disabled=true;
  setStatus("Normalizing for assembly…","",true);busyStart("Preparing video for assembly…");
  try{const r=await fetch(API+"/api/normalize",{method:"POST",headers:{"Content-Type":"application/json"},
      body:JSON.stringify({file_id:fileId,clip:v.clip||"source.mp4",format:ratio,trim:v.trim||null})});   // trim is applied HERE now → the cut body comes out ready
    const d=await r.json();if(!r.ok)throw new Error(d.detail||"failed");
    exportedNames.add(d.name);                                  // it's ours; don't let the board re-add it twice
    if(!hooks.some(h=>h.clip===d.name))hooks.push({name:d.name,clip:d.name,lang:langFromName(d.name),src:"added"});
    renderHookTiles();
    setStatus(d.already_conformed
      ? ("Clip is already in project format — ready to assemble (" + d.name + ")")
      : ("Done in "+d.seconds+"s → "+d.name+" ("+d.size_mb+" MB). Added to the board, will join without re-encoding."),"ok");
    busyDone("Done");
  }catch(e){setStatus("Normalize error: "+e.message,"err");busyStop();}
  if(nb)nb.disabled=false;
}
$("normalizeBtn").onclick=doNormalize;
$("exportBtn").onclick=ev=>(typeof exportMenu==="function"?exportMenu(ev):doExport());
$("renderBtn").onclick=sendToCompose;

// ---------- localize: STAGE 1 dub (clean clip + editable text), STAGE 2 render ----------
$("langChips").querySelectorAll(".chip").forEach(c=>c.onclick=()=>c.classList.toggle("on"));
const selectedLangs=()=>[...$("langChips").querySelectorAll(".chip.on")].map(c=>c.dataset.l);
const dlLink=(url,label,name)=>{const a=document.createElement("a");a.href=API+url;a.textContent=label;a.download=name;
  a.style.cssText="display:block;padding:7px;margin:4px 0;background:var(--panel2);border-radius:7px;color:var(--ok);text-decoration:none;font-size:12px";return a;};

// Keep edited text on the original timecodes. Unchanged words keep their EXACT time;
// only edited/inserted spans get their time interpolated from neighbours (LCS align).
// So fixing a word or a number no longer makes the whole caption drift.
// @@remapWords:start — extracted verbatim by tests/test_remap.js; keep the markers
// Put edited TEXT back onto WORD TIMINGS. Runs on every keystroke, and again on every save,
// clip switch and send-to-board, so it must be idempotent: the same text on the same words
// changes nothing, however many times it runs.
//
// Alignment is by CONTENT, never by position. (Until 1.9.64, an equal word count meant
// "assign by index" — delete one word and add another elsewhere, and every word between the two
// edits slid by one slot; each later edit then started from the broken timings, so the error
// compounded and only a re-transcribe could undo it.)
//   unchanged word         → keeps its exact time
//   word replaced 1-for-1  → takes the replaced word's exact time (a corrected spelling)
//   N words replace M      → share the replaced words' own time span, weighted by length
//   word inserted          → uses the pause before the next word if there is room, otherwise
//                            the second half of the previous word — never a 0.1 s sliver
function remapWords(text, stored){
  const toks=text.trim().split(/\s+/).filter(Boolean);
  if(!stored||!stored.length){const slot=3/Math.max(toks.length,1);return toks.map((t,i)=>({word:t,start:i*slot,end:(i+1)*slot}));}
  const norm=s=>String(s||"").toLowerCase().replace(/[\u2019\u2018\u02BC`\u00B4]/g,"'").replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu,"");   // ’ (Scribe/Whisper) and ' (keyboard) are the same apostrophe
  const A=toks.map(norm), B=stored.map(w=>norm(w.word||w.text));
  const n=A.length, m=B.length;
  // LCS → the words both versions share, in order: those are the anchors
  const dp=Array.from({length:n+1},()=>new Int32Array(m+1));
  for(let i=n-1;i>=0;i--)for(let j=m-1;j>=0;j--)dp[i][j]=(A[i]===B[j])?dp[i+1][j+1]+1:Math.max(dp[i+1][j],dp[i][j+1]);
  const pairs=[]; {let i=0,j=0;
    while(i<n&&j<m){ if(A[i]===B[j]){pairs.push([i,j]);i++;j++;} else if(dp[i+1][j]>=dp[i][j+1]) i++; else j++; }}
  const out=toks.map(t=>({word:t,start:null,end:null,brk:null}));
  // a kept word keeps EVERYTHING the designer set on it: accent (with its id), character, Kinetic
  // roles / moves / tilt / 📌 hold, a hand-set caption end… (it used to keep only a few of them,
  // so a save / switching clips silently dropped the Kinetic positions)
  const keep=(o,w)=>{for(const k in w){if(k==="word"||k==="text"||k==="start"||k==="end"||k==="brk")continue; o[k]=w[k];}};
  pairs.forEach(([a,b])=>{const w=stored[b];out[a].start=+w.start;out[a].end=+w.end;out[a].brk=w.brk||null;keep(out[a],w);});
  // spread new words over [s,e], longer words get proportionally more time
  const spread=(ns,ne,s,e)=>{let tot=0;for(let k=ns;k<ne;k++)tot+=Math.max(1,toks[k].length);
    let t=s;for(let k=ns;k<ne;k++){const d=(e-s)*Math.max(1,toks[k].length)/tot;out[k].start=t;out[k].end=t+d;t+=d;}};
  // walk the gaps between consecutive anchors (plus the head and the tail)
  const bounds=[[-1,-1],...pairs,[n,m]];
  for(let g=0;g<bounds.length-1;g++){
    const ns=bounds[g][0]+1, ne=bounds[g+1][0];      // new words in this gap
    const os=bounds[g][1]+1, oe=bounds[g+1][1];      // stored words they stand in for
    const nCnt=ne-ns, oCnt=oe-os;
    if(nCnt<=0)continue;                              // pure deletion: nothing to place
    if(oCnt>0){                                       // replacement
      if(nCnt===oCnt){for(let k=0;k<nCnt;k++){const w=stored[os+k];out[ns+k].start=+w.start;out[ns+k].end=+w.end;out[ns+k].brk=w.brk||null;keep(out[ns+k],w);}continue;}
      const s0=+stored[os].start, e0=+stored[oe-1].end;
      spread(ns,ne,s0,Math.max(e0,s0+0.08*nCnt));continue;
    }
    const L=(ns>0)?out[ns-1]:null, R=(ne<n)?out[ne]:null;   // pure insertion
    if(L&&R){
      if(R.start-L.end>=0.12*nCnt){spread(ns,ne,L.end,R.start);}          // fits in the pause
      else{const mid=L.start+(L.end-L.start)/2; L.end=mid; spread(ns,ne,mid,Math.max(R.start,mid+0.08*nCnt));}
    }else if(R){                                                          // inserted at the very start
      if(R.start>=0.12*nCnt) spread(ns,ne,Math.max(0,R.start-0.3*nCnt),R.start);
      else{const mid=R.start+(R.end-R.start)/2; spread(ns,ne,R.start,mid); R.start=mid;}
    }else if(L){ spread(ns,ne,L.end,L.end+0.3*nCnt); }                    // appended at the end
    else spread(ns,ne,0,0.3*nCnt);
  }
  return out;
}
// @@remapWords:end

$("localizeBtn").onclick=async()=>{
  if(!fileId){setStatus("Transcribe (upload) the source first.","err");return;}
  const langs=selectedLangs();if(!langs.length){setStatus("Pick at least one language.","err");return;}
  setStatus("Localizing "+langs.join(", ")+" … this can take several minutes (lip-sync longer), keep this tab open.","",true);
  busyStart(($("locProvider").value==="heygen"?"HeyGen lip sync":"Dubbing")+": "+langs.join(", ")+"…");
  $("localizeBtn").disabled=true;
  try{const r=await fetch(API+"/api/dub",{method:"POST",headers:{"Content-Type":"application/json"},
      body:JSON.stringify({file_id:fileId,target_langs:langs,transcribe_engine:$("engine").value,model_size:$("modelSize").value,provider:$("locProvider").value})});
    const d=await r.json();if(!r.ok)throw new Error(d.detail||"failed");
    // save current edits into the EN variant before adding new ones
    if(variants[activeVar])variants[activeVar].style=readControls();
    const box=$("locResults");box.innerHTML="";
    d.results.forEach(res=>{
      // each language becomes a variant; its style inherits EN by default, edited independently
      variants[res.lang]={clip:res.clip,videoUrl:API+res.url,words:res.words,origWords:JSON.parse(JSON.stringify(res.words||[])),
        style:JSON.parse(JSON.stringify(variants.en?variants.en.style:readControls())),language:res.language};
      box.appendChild(dlLink(res.url,"⬇ "+res.lang.toUpperCase()+" caption-free clip ("+res.clip+")",res.clip));
    });
    buildVarTabs();
    $("renderAllLocBtn").style.display=d.results.length?"block":"none";
    const errs=d.errors&&Object.keys(d.errors).length?(" Errors: "+Object.entries(d.errors).map(([k,v])=>k+": "+v).join("; ")):"";
    setStatus("Dubbed "+d.results.length+" language(s). Edit each via the tabs above the preview, then 'Render all localized hooks'."+errs, errs?"err":"ok");
    if(d.results.length){chime("localize");busyDone("Localized "+d.results.length+" languages");}else busyStop();
  }catch(e){setStatus("Dub error: "+e.message,"err");busyStop();}
  $("localizeBtn").disabled=false;
};

// send every variant (original + localized) to the Compose board as LIVE hooks
// (clip + caption-data). Captions bake only at final assembly — no pre-render.
$("renderAllLocBtn").onclick=sendToCompose;

// ---------- language variants (active tab) ----------
function buildVarTabs(){
  if(editPack.length){$("varTabs").style.display="none";renderHookStrip();return;}   // EDIT batch: show hook strip instead of language tabs
  const keys=Object.keys(variants);
  const tabs=$("varTabs");
  if(keys.length<=1){tabs.style.display="none";tabs.innerHTML="";}
  else{tabs.style.display="flex";tabs.innerHTML="";
    keys.forEach(k=>{const b=document.createElement("button");b.textContent=k.toUpperCase();
      if(k===activeVar)b.classList.add("active");b.onclick=()=>loadVariant(k);tabs.appendChild(b);});}
  buildFilmstrip();
}

// ---------- filmstrip: live mini-previews of every language version ----------
const filmVideos={};
function drawThumbCaption(ctx,W,H,s,words,t){
  if(!s)return;
  const events=buildEvents(ctx._dur||4,s.maxChars||15,s.maxLines||2,words,s.wrapMode,capLang(),null,s.punct);
  if(!events.length)return;
  const ev=events.find(e=>t>=e.start&&t<e.end)||events[0];if(!ev)return;
  const scale=W/1080,fs=(s.fontSize||80)*scale;ctx.font=fs+"px '"+(s.fontFamily||"Arial")+"'";ctx.textBaseline="top";
  const lineH=fs*1.18,lineSp=(s.lineSpacing||0)*scale;
  const lines=ev.lines.map(l=>l.map(w=>({...w,disp:applyCase(w.text,s.textCase)})));
  const totalH=lines.length*lineH+(lines.length-1)*lineSp;
  const startY=(H-(s.marginBottom||320)*scale)-totalH/2,spaceW=ctx.measureText(" ").width;
  let gi=0;const lw=lines.map(l=>l.reduce((a,w)=>a+ctx.measureText(w.disp).width,0)+(l.length-1)*spaceW);
  let y=startY;
  for(let li=0;li<lines.length;li++){let x=W/2-lw[li]/2;
    for(const w of lines[li]){const active=gi===ev.active;
      if(s.strokeOuterW>0){ctx.lineJoin="round";ctx.strokeStyle=rgba(s.strokeOuterColor,255);ctx.lineWidth=s.strokeOuterW*2*scale;ctx.strokeText(w.disp,x,y);}
      ctx.fillStyle=(s.karaokeOn&&active)?rgba(s.karaokeColor,255):rgba(s.textColor||"#ffffff",255);ctx.fillText(w.disp,x,y);
      x+=ctx.measureText(w.disp).width+spaceW;gi++;}
    y+=lineH+lineSp;}
}
function drawThumb(cv,v,lang){
  const ctx=cv.getContext("2d");
  let hv=filmVideos[lang];
  if(!hv){hv=document.createElement("video");hv.muted=true;filmVideos[lang]=hv;}
  const paint=()=>{ctx.fillStyle="#0a0b0f";ctx.fillRect(0,0,cv.width,cv.height);
    try{ctx.drawImage(hv,0,0,cv.width,cv.height);}catch(e){}
    const t=Math.min(1,(hv.duration||2)/2), seq=cv._capSeq=(cv._capSeq||0)+1;   // 2.2.45: the engine's exact captions, not a sketch
    if(v.words&&v.words.length)hookCapFrame({words:v.words,ctrl:v.style||readControls()},t).then(im=>{if(im&&cv._capSeq===seq)try{ctx.drawImage(im,0,0,cv.width,cv.height);}catch(_){}});};
  hv.onseeked=paint;
  const seek=()=>{try{hv.currentTime=Math.min(1,(hv.duration||2)/2);}catch(e){paint();}};
  if(hv.dataset.src!==v.videoUrl){hv.dataset.src=v.videoUrl;hv.src=v.videoUrl;hv.onloadeddata=seek;}
  else seek();
}
function buildFilmstrip(){
  const fs=$("filmstrip");if(!fs)return;
  if(editPack.length){renderHookStrip();return;}   // EDIT batch: the strip is the pack of hooks
  const keys=Object.keys(variants);
  if(keys.length<=1){fs.style.display="none";fs.innerHTML="";return;}
  fs.style.display="flex";fs.innerHTML="";
  keys.forEach(k=>{const v=variants[k];
    const card=document.createElement("div");card.className="fcard"+(k===activeVar?" active":"");card.title="Edit "+k.toUpperCase();
    const cv=document.createElement("canvas");cv.width=180;cv.height=320;card.appendChild(cv);
    const badge=document.createElement("div");badge.className="fb";badge.textContent=k.toUpperCase();badge.style.background=langColor(k);card.appendChild(badge);
    card.onclick=()=>loadVariant(k);
    fs.appendChild(card);drawThumb(cv,v,k);});
}
function loadVariant(key){
  if(key===activeVar||!variants[key])return;
  // save current edits into the outgoing variant
  if(variants[activeVar]){variants[activeVar].style=readControls();variants[activeVar].words=parseBreaksToWords($("transcript").value,variants[activeVar].words);}
  activeVar=key;const v=variants[key];
  realWords=v.words;
  if(v.videoUrl){video.src=v.videoUrl;video.onloadedmetadata=()=>{videoLoaded=true;};}
  writeControls(v.style);
  $("transcript").value=wordsToText(v.words);autoGrow();
  buildVarTabs();renderOverlays();renderOverlayList();
  if(typeof invalidateLayout==="function")invalidateLayout();   // this language's own layout, not the previous one's
  setStatus("Editing "+key.toUpperCase()+" version. Style & text here apply to this language only.","");
}


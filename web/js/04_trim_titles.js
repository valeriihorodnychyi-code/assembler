// ---------- trim (per-clip in/out, baked at assemble) — visual handle bar ----------
function pf(v,d){const n=parseFloat(String(v).replace(",","."));return isNaN(n)?d:n;}
function syncTrim(){
  if(vidHold.on&&!(video.duration>0))return;   // the next clip is being read: the timeline stays, this runs again when its length is known
  const dur=video.duration||0;
  const t=(variants[activeVar]&&variants[activeVar].trim)||null;
  $("trimIn").value=t?t[0]:0;
  $("trimOut").value=t?t[1]:(dur?+dur.toFixed(3):0);
  $("trimRow").style.display=(dur&&$("batchStage").style.display!=="block")?"flex":"none";
  if($("trimAll"))$("trimAll").style.display="none";   // replaced by "Apply to: Pack"
  if(typeof renderScope==="function")renderScope();
  if(typeof loadClipFps==="function")loadClipFps();   // real fps for the frame grid (probed once per clip)
  drawTrimBar();
  // cut ticks need the clip duration: drawn here, once the video knows it — an opened project
  // (or a switched hook) had its cuts in the data but no yellow marks on the bar
  if(typeof updateCutsLabel==="function")updateCutsLabel();
}
// the clip currently open in the editor (a pack hook or a single hook opened with ✎)
function openHookRef(){
  if(typeof activeHook!=="undefined"&&activeHook>=0&&editPack[activeHook])return editPack[activeHook];
  return (typeof editingHook!=="undefined"&&editingHook)?editingHook:null;
}
function writeTrim(){
  const dur=video.duration||0,i=pf($("trimIn").value,0),o=pf($("trimOut").value,dur)||dur;
  const t=(i>0.05||o<dur-0.05)?[i,o]:null;
  if(variants[activeVar])variants[activeVar].trim=t;
  const h=openHookRef();if(h)h.trim=t;      // stick the trim to the CLIP → survives switching clips + goes to the board
  if(typeof scopeHooks==="function")scopeHooks().forEach(o=>{o.trim=t?[t[0],t[1]]:null;});   // Apply to: Project / Pack
  clearTimeout(writeTrim._t);writeTrim._t=setTimeout(()=>{   // words outside the new zone get dimmed
    const box=$("transcriptWords"); if(txtView==="words"&&box&&document.activeElement!==box)renderWordsView();
    if(txtView==="sents"&&typeof renderSentsView==="function")renderSentsView();},150);
}
let trimArmed="in";     // which handle ← / → nudges (click a handle or its ⟨ ⟩ to arm it)
function armTrim(which){
  trimArmed=which;
  if($("trimHIn"))$("trimHIn").classList.toggle("armed",which==="in");
  if($("trimHOut"))$("trimHOut").classList.toggle("armed",which==="out");
}
function trimCuts(){const v=variants[activeVar];return (v&&v.cuts&&v.cuts.length)?v.cuts:[];}
// Magnet to scene cuts is OFF: it fought the user — once a handle stuck to a cut you could no
// longer nudge it one or two frames off it. The cut markers stay drawn on the bar (they're the
// useful part — you aim by eye and land exactly where you want).
function magnet(t){return t;}
function drawTrimBar(){
  const dur=video.duration||0;if(!dur||!$("trimBar"))return;
  const i=pf($("trimIn").value,0),o=pf($("trimOut").value,dur)||dur;
  const li=Math.max(0,Math.min(100,(i/dur)*100)),lo=Math.max(0,Math.min(100,(o/dur)*100));
  $("trimSel").style.left=li+"%";$("trimSel").style.width=Math.max(0,lo-li)+"%";
  $("trimDimL").style.width=li+"%";$("trimDimR").style.width=Math.max(0,100-lo)+"%";   // what gets CUT is dimmed, what stays is clear
  $("trimHIn").style.left=li+"%";$("trimHOut").style.left=lo+"%";
  if(typeof drawCutMark==="function")drawCutMark();
  if(typeof drawBodyMark==="function")drawBodyMark();
  if(typeof drawLanes==="function")drawLanes();
  drawGhost(); if(typeof drawRuler==="function")drawRuler(); if(typeof drawSplits==="function")drawSplits();
  // timecode MM:SS:FF — frame-exact AND readable; exact seconds in the tooltip
  $("trimInLbl").textContent=tc(i);$("trimInLbl").title=i.toFixed(3)+" s · frame "+frameOf(i);
  $("trimOutLbl").textContent=tc(o);$("trimOutLbl").title=o.toFixed(3)+" s · frame "+frameOf(o);
  const cut=(i>0.0005||o<dur-0.0005);
  $("trimDurLbl").innerHTML=(cut?"Kept ":"Length ")+"<b style='color:var(--txt)'>"+tc(o-i)+"</b>";
  $("trimDurLbl").title=(o-i).toFixed(3)+" s · "+(frameOf(o)-frameOf(i))+" frames · "+Math.round(fps())+" fps"+(cut?" · cut off "+tc(dur-(o-i)):"");
  // the transcript covers only the zone it was made for: widening the trim past it needs a re-transcribe
  {const ho=(typeof openHookRef==="function"&&openHookRef())||variants[activeVar], cv=ho&&ho.txCover, w=$("tbStatus");
   if(w&&cv&&(i<cv[0]-0.05||o>cv[1]+0.05))w.textContent="⚠ transcript only "+tc(cv[0])+"–"+tc(cv[1])+" — ↻ Transcribe again";
   else if(w&&/^⚠ transcript/.test(w.textContent))w.textContent="";}
}
function xToTime(clientX){const r=$("trimBar").getBoundingClientRect();const f=Math.min(1,Math.max(0,(clientX-r.left)/r.width));return f*(video.duration||0);}
// Set a handle to an exact time: quantized to the frame grid, magnet-snapped to scene cuts,
// clamped so in < out by at least one frame.
function setTrimEdge(which,t,opts){
  const dur=video.duration||0;const step=1/fps();
  t=snapFrame((opts&&opts.noMagnet)?t:magnet(t));
  if(which==="in"){const o=pf($("trimOut").value,dur)||dur;t=Math.max(0,Math.min(t,o-step));$("trimIn").value=t.toFixed(3);}
  else{const i=pf($("trimIn").value,0);t=Math.min(dur,Math.max(t,i+step));$("trimOut").value=t.toFixed(3);}
  writeTrim();drawTrimBar();armTrim(which);
  if(videoLoaded&&video.paused){                    // always SHOW the frame you just set
    const seek=(which==="out")?Math.max(0,t-step):t;
    video.currentTime=Math.min(Math.max(0,seek+0.5*step),Math.max(0,dur-0.001));
  }
  return t;
}
function nudgeTrim(which,frames){
  const dur=video.duration||0;
  const cur=(which==="in")?pf($("trimIn").value,0):(pf($("trimOut").value,dur)||dur);
  setTrimEdge(which,(frameOf(cur)+frames)/fps(),{noMagnet:true});   // manual nudge must not be pulled back by the magnet
}
// Dragging an edge SHOWS its frame while you drag, and on release the playhead goes back to where
// it was — moving In / Out never loses your place in the clip.
// 🧲 hold SHIFT while dragging = a light magnet: In / Out / the playhead stick to scene cuts,
// splits, the BODY ▸ boundary, the other trim edge and the playhead (within ~10 px).
function magnetT(t,skip){
  const bar=$("trimBar"), dur=video.duration||0; if(!bar||!dur)return {t,hit:null};
  const tol=10/Math.max(1,bar.getBoundingClientRect().width)*dur;
  const o=(typeof cutHolder==="function")?cutHolder():null;
  const c=[];
  (trimCuts()||[]).forEach(x=>c.push([+x,"cut"]));
  ((o&&o.splits)||[]).forEach(x=>c.push([+x,"split"]));
  if(o&&o.body!=null)c.push([+o.body,"body"]);
  if(skip!=="in")c.push([pf($("trimIn").value,0),"In"]);
  if(skip!=="out")c.push([pf($("trimOut").value,dur)||dur,"Out"]);
  if(skip!=="ph")c.push([video.currentTime||0,"playhead"]);
  let best=null; c.forEach(([x,k])=>{const d=Math.abs(x-t); if(d<=tol&&(!best||d<best.d))best={d,x,k};});
  return best?{t:best.x,hit:best.k}:{t,hit:null};
}
function snapNote(hit,t){const el=$("trimBar"); if(!el)return; el.classList.toggle("snapped",!!hit);
  if(hit)setStatus("🧲 "+hit+" · "+tc(t),"");}
function trimDrag(which){return e=>{
  e.preventDefault();e.stopPropagation();armTrim(which);
  const t0=video.currentTime||0, x0=e.clientX; let moved=false;
  const move=ev=>{
    const cx=(ev.touches&&ev.touches[0]?ev.touches[0].clientX:ev.clientX);
    if(!moved&&Math.abs(cx-x0)<2)return; moved=true;
    let t=xToTime(cx), hit=null;
    if(ev.shiftKey){const m=magnetT(t,which);t=m.t;hit=m.hit;} snapNote(hit,t);
    setTrimEdge(which,t,{noMagnet:true});
  };
  const up=()=>{document.removeEventListener("pointermove",move);document.removeEventListener("pointerup",up);snapNote(null);
    if(moved&&videoLoaded){try{video.currentTime=t0;}catch(_){}}};
  document.addEventListener("pointermove",move);document.addEventListener("pointerup",up);
};}
// ↶ where you were: a click on the bar that jumps the playhead leaves a ghost mark — click it to go back
let _phBack=null;
function drawGhost(){const g=$("phGhost"),dur=video.duration||0; if(!g)return;
  if(_phBack==null||!dur){g.style.display="none";return;}
  g.style.display="block"; g.style.left=Math.max(0,Math.min(100,_phBack/dur*100))+"%"; g.title="↶ Go back here ("+tc(_phBack)+")";}
$("trimHIn").addEventListener("pointerdown",trimDrag("in"));
// the bar itself is the SCRUBBER: click / drag anywhere that isn't a handle = move the playhead
$("trimBar").addEventListener("pointerdown",e=>{
  if(e.button===2)return;   // right button → the context menu
  if(!videoLoaded||(e.target.closest&&e.target.closest(".thandle")))return;
  if(e.target.closest&&e.target.closest("#phGhost")){e.preventDefault();const b=_phBack;_phBack=null;drawGhost();video.currentTime=b;return;}
  // near an edge = grab the edge, never jump the playhead (the ears are thin; 14 px of grace)
  {const r=$("trimBar").getBoundingClientRect(), dur=video.duration||0;
   const xi=r.left+pf($("trimIn").value,0)/dur*r.width, xo=r.left+(pf($("trimOut").value,dur)||dur)/dur*r.width;
   const di=Math.abs(e.clientX-xi), dO=Math.abs(e.clientX-xo);
   if(Math.min(di,dO)<=14&&!(e.target.closest&&e.target.closest("#trimPlayhead"))){trimDrag(di<=dO?"in":"out")(e);return;}}
  // 2.0, like Premiere / AE: the PICTURE lane never moves the playhead. Only the white head (drag it)
  // and the time ruler above scrub. A click on the picture selects the piece between splits.
  if(e.target.closest&&e.target.closest("#trimPlayhead")){scrubDrag(e);return;}
  if(typeof selectPieceAt==="function")selectPieceAt(xToTime(e.clientX));
});
// ---------- 🔊 audio scrub: hold Cmd (Ctrl) while dragging the playhead — short grains, like AE ----------
// The clip's own sound as you hear it (the current mix), decoded once per file into Web Audio.
var _scr={ctx:null,url:"",buf:null,busy:null,last:0,lastT:-1};
function scrubAudioLoad(){
  const url=video.currentSrc||video.src; if(!url)return null;
  if(_scr.url===url&&(_scr.buf||_scr.busy))return _scr.busy;
  _scr.url=url; _scr.buf=null;
  try{_scr.ctx=_scr.ctx||new (window.AudioContext||window.webkitAudioContext)();}catch(_){return null;}
  _scr.busy=fetch(url).then(r=>r.arrayBuffer()).then(a=>new Promise((ok,no)=>_scr.ctx.decodeAudioData(a,ok,no)))
    .then(b=>{if(_scr.url===url)_scr.buf=b;}).catch(()=>{}).finally(()=>{if(_scr.url===url)_scr.busy=null;});
  return _scr.busy;
}
function scrubGrain(t){
  if(video.muted)return; const now=performance.now();
  if(now-_scr.last<45||Math.abs(t-_scr.lastT)<0.5/fps())return;   // a grain every ~45 ms, only when the frame changes
  if(!_scr.buf||_scr.url!==(video.currentSrc||video.src)){scrubAudioLoad();return;}
  const c=_scr.ctx; if(c.state==="suspended")c.resume().catch(()=>{});
  _scr.last=now; _scr.lastT=t;
  const src=c.createBufferSource(), g=c.createGain(), L=0.06, at=c.currentTime, v=Math.max(0,Math.min(1,video.volume??1));
  src.buffer=_scr.buf; src.connect(g); g.connect(c.destination);
  g.gain.setValueAtTime(0,at); g.gain.linearRampToValueAtTime(v,at+0.006); g.gain.setValueAtTime(v,at+L-0.012); g.gain.linearRampToValueAtTime(0,at+L);
  try{src.start(at,Math.max(0,Math.min(_scr.buf.duration-L,t)),L);}catch(_){}
}
document.addEventListener("keydown",e=>{if((e.key==="Meta"||e.key==="Control")&&currentMode==="edit"&&videoLoaded)scrubAudioLoad();});   // decode ahead, so the first grain is instant
function scrubDrag(e){
  if(!videoLoaded)return; e.preventDefault();
  const L=$("lanes"); if(L)L._scrub=true;
  const go=ev=>{const cx=(ev.touches&&ev.touches[0]?ev.touches[0].clientX:ev.clientX);
    if(L&&_tlZoom>1){const r=L.getBoundingClientRect(), lh=tlLH();   // zoomed: drag past an edge → the lanes scroll
      if(cx>r.right-16)L.scrollLeft+=Math.min(40,cx-(r.right-16)+6); else if(cx<r.left+lh+16)L.scrollLeft-=Math.min(40,(r.left+lh+16)-cx+6);}
    let x=xToTime(cx), hit=null; if(ev.shiftKey){const m=magnetT(x,"ph");x=m.t+(m.hit?0.0001:0);hit=m.hit;} snapNote(hit,x);
    const t=(Math.floor(x*fps())+0.5)/fps();video.currentTime=Math.min(Math.max(0,t),Math.max(0,(video.duration||0)-0.001));   // frame centre, like ⟨ ⟩
    if(ev.metaKey||ev.ctrlKey)scrubGrain(video.currentTime);
    if(!video.paused){video.pause();$("playBtn").textContent="▶";}
    if(typeof scheduleExact==="function")scheduleExact();};
  go(e);
  const up=()=>{document.removeEventListener("pointermove",go);document.removeEventListener("pointerup",up);snapNote(null);if(L){L._scrub=false;_tlLastT=video.currentTime||0;}};
  document.addEventListener("pointermove",go);document.addEventListener("pointerup",up);
}
$("trimHOut").addEventListener("pointerdown",trimDrag("out"));
// I / O + buttons: park the playhead on the right frame with ⟨ ⟩, then stamp it into the trim
function setTrimFromPlayhead(which){
  if(!videoLoaded)return;
  // In = the frame you SEE becomes the first kept frame; Out = the frame you see is the last kept
  const f=curFrame(), t=setTrimEdge(which,(which==="in"?f:f+1)/fps(),{noMagnet:true});
  setStatus((which==="in"?"In":"Out")+" = "+tc(t)+" ("+t.toFixed(3)+" s, frame "+frameOf(t)+")","ok");
}
if($("trimSetIn"))$("trimSetIn").onclick=()=>setTrimFromPlayhead("in");
if($("trimSetOut"))$("trimSetOut").onclick=()=>setTrimFromPlayhead("out");
document.querySelectorAll("[data-tn]").forEach(b=>b.onclick=()=>{
  const[w,d]=b.dataset.tn.split(":");nudgeTrim(w,+d);});
function playRange(from,secs){
  if(!videoLoaded)return;
  const dur=video.duration||0;
  video.currentTime=Math.max(0,Math.min(from,Math.max(0,dur-0.05)));
  video.play();$("playBtn").textContent="❚❚";
  clearTimeout(playRange._t);
  playRange._t=setTimeout(()=>{video.pause();$("playBtn").textContent="▶";},Math.max(200,secs*1000));
}
if($("trimPlayIn"))$("trimPlayIn").onclick=()=>playRange(pf($("trimIn").value,0),1.5);
if($("trimPlayOut"))$("trimPlayOut").onclick=()=>{
  const o=pf($("trimOut").value,video.duration||0)||(video.duration||0);playRange(Math.max(0,o-1.5),1.5);};
// Trim → every clip of the pack. Dubs are time-aligned to the original, so the same in/out
// normally lands frame-for-frame; each clip can still be tweaked afterwards.
if($("trimAll"))$("trimAll").onclick=()=>{
  if(!editPack.length){setStatus("Pack not loaded.","err");return;}
  const dur=video.duration||0;
  const i=pf($("trimIn").value,0),o=pf($("trimOut").value,dur)||dur;
  const t=(i>0.05||o<dur-0.05)?[i,o]:null;
  editPack.forEach(h=>{h.trim=t?[t[0],t[1]]:null;});
  if(variants[activeVar])variants[activeVar].trim=t;
  renderHookStrip();
  setStatus("Trim "+i.toFixed(3)+"→"+o.toFixed(3)+"s applied to all "+editPack.length+" clips. Check each one with ▶ join.","ok");};
$("trimReset").onclick=()=>{if(variants[activeVar])variants[activeVar].trim=null;
  {const h=openHookRef();if(h)h.trim=null;}
  if(typeof scopeHooks==="function")scopeHooks().forEach(o=>{o.trim=null;});
  syncTrim();};
video.addEventListener("loadedmetadata",syncTrim);
// 🎵 2.2.31 · a clip that is only sound (an older project kept the WAV / MP3 itself) has no picture → the
// player collapses and the layout squashes. Wrap it once on the server (black 9:16 + its sound) and swap it in.
let _aoBusy=null;
video.addEventListener("loadedmetadata",async()=>{
  if(video.videoWidth>0||!fileId)return;
  const v=variants[activeVar], h=(typeof openHookRef==="function")?openHookRef():null, clip=(h&&h.clip)||(v&&v.clip);
  if(!clip||_aoBusy===clip)return; _aoBusy=clip;
  try{setStatus("🎵 This clip is only sound — giving it a black 9:16 picture so it works like a video…","",true);
    const r=await fetch(API+"/api/clip_as_video",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({file_id:fileId,clip})});
    const d=await r.json(); if(!r.ok)throw new Error(d.detail||"failed");
    const url=API+d.url, fix=o=>{if(!o)return; if(o.clip===clip){o.clip=d.clip; o.videoUrl=url; if(o.name===clip)o.name=d.clip;} if(o.mix&&o.mix.base===clip){o.mix.base=d.clip; o.mix.baseUrl=url;}};
    Object.values(variants||{}).forEach(fix); (editPack||[]).forEach(fix); (typeof hooks!=="undefined"?hooks:[]).forEach(fix); fix(h);
    if(enVideoUrl&&v&&v.videoUrl===url)enVideoUrl=url;
    const t=video.currentTime||0; video.src=url; video.addEventListener("loadedmetadata",()=>{try{video.currentTime=t;}catch(_){}},{once:true});
    if(typeof renderHookStrip==="function")renderHookStrip(); if(typeof projSave==="function")setTimeout(()=>{try{projSave(false);}catch(_){}},800);
    setStatus("🎵 Sound-only clip → «"+d.clip+"» (black 9:16 + its sound). The original file stays in the session.","ok");}
  catch(e){setStatus("🎵 "+e.message,"err");}
  finally{_aoBusy=null;}});

// ---------- exact preview: engine-rendered frame, OPTIONAL toggle (default off) ----------
let exactTimer=null, exactOn=false;
function hideExact(){$("exactImg").style.display="none";$("exactBadge").style.display="none";$("canvas").style.opacity="1";}
function scheduleExact(){scheduleLayout();if(!exactOn)return;clearTimeout(exactTimer);exactTimer=setTimeout(fetchExact,300);}

// SINGLE SOURCE OF TRUTH for caption layout: the server (build_timeline) decides word→caption
// chunking + line breaks; the preview only DRAWS those events. Kills preview≠render drift.
// Debounced like exact; the live canvas keeps redrawing from the cached events every frame,
// and styling (colors/stroke/shadow/animation) stays instant client-side.
let serverLayout=null, _layoutTimer=null, _layoutSeq=0, _layoutKey="";
// Which clip/word-set the cached layout belongs to. Switching clips in a pack (or language
// versions) MUST NOT keep drawing the previous clip's captions — the key mismatch drops the
// stale layout instantly and a fresh one is fetched.
function layoutKey(){
  const v=(variants&&variants[activeVar])||{};
  const w=realWords||[];
  return [activeVar,v.clip||v.videoUrl||"",w.length,(w[0]&&w[0].text)||"",(w[w.length-1]&&w[w.length-1].text)||"",ratio].join("|");
}
function curRegions(baseEng){
  if(typeof buildStyleRegions!=="function")return null;
  baseEng=baseEng||toEngineStyle(readControls());
  const ov=(typeof effOverrides==="function")?effOverrides():(typeof curPhraseStyles==="function"?curPhraseStyles():[]);
  return buildStyleRegions(baseEng,ov)||null;
}
function invalidateLayout(){clearTimeout(_layoutTimer);fetchLayout();}   // the last layout stays on screen until the new one lands — no flash of the default style
function scheduleLayout(){clearTimeout(_layoutTimer);_layoutTimer=setTimeout(fetchLayout,250);}
async function fetchLayout(){
  const words=realWords;
  const key=layoutKey();
  if(!words||!words.length){serverLayout=null;_layoutKey="";return;}   // demo/pre-transcription → JS buildEvents fallback
  const baseEng=toEngineStyle(readControls());
  const regions=curRegions(baseEng);   // ✦ phrase / 🗣 voice / Body styles — the same regions the render uses
  const cuts=(variants[activeVar]&&variants[activeVar].cuts)||null;
  const seq=++_layoutSeq;
  try{const r=await fetch(API+"/api/layout",{method:"POST",headers:{"Content-Type":"application/json"},
      body:JSON.stringify({words,regions:regions||null,base_style:baseEng,cuts,lang:capLang(),fmt:ratio,
        duration:((video&&video.duration)||0)})});
    if(!r.ok)return; const d=await r.json(); if(seq!==_layoutSeq)return;   // superseded by a newer request
    if(key!==layoutKey())return;                                          // clip changed while we waited → don't cache it
    serverLayout=(d&&d.events)?d.events:null; _layoutKey=key;
    if(txtView==="caps"&&typeof renderCapsView==="function")renderCapsView();
    if(typeof drawCapLane==="function"){if(txtView!=="caps"&&typeof capsList==="function")_caps=capsList(); drawCapLane();}   // the Captions lane follows the layout
  }catch(e){/* network hiccup → keep last layout (or JS fallback) */}
}
async function fetchExact(){
  if(!exactOn)return;
  if(blMode(styleAt(video.currentTime||0))){hideExact(); return;}   // ◐ 2.37.0: Difference needs the picture under it, the live preview has it
  if($("batchStage").style.display==="block")return;
  if(!videoLoaded||!video.paused)return;   // a settled frame in any format (9:16 / 1:1 / 16:9)
  const v=variants[activeVar];
  const _cw=capsOffNow()?[]:v&&v.words;
  if(!v||((!_cw||!_cw.length)&&!(typeof titlesCfg==="function"&&titlesCfg(tLang()).length))){if(typeof hideExact==="function")hideExact();return;}
  const seq=fetchExact._seq=(fetchExact._seq||0)+1, at=video.currentTime||0;
  try{const r=await fetch(API+"/api/preview_frame",{method:"POST",headers:{"Content-Type":"application/json"},
      body:JSON.stringify({card:cardPayload(),src_w:video.videoWidth||null,src_h:video.videoHeight||null,style:toEngineStyle(readControls()),words:_cw,time:video.currentTime||0,format:ratio,dur:video.duration||0,cap_in:capWin().in,cap_out:capWin().out,lang:capLang(),cuts:v.cuts||null,titles:titlesCfg(tLang()),regions:curRegions()})});
    if(seq!==fetchExact._seq)return;   // a newer request is on its way — an older (slower) answer must never land on top
    if(r.status===204){hideExact();return;}
    if(!r.ok){hideExact(); if(!fetchExact._told){fetchExact._told=1; setStatus("exact: server couldn’t render the frame ("+r.status+") — showing live preview.","err");} return;}
    const blob=await r.blob(); if(seq!==fetchExact._seq||!video.paused||Math.abs((video.currentTime||0)-at)>0.02)return;
    const url=URL.createObjectURL(blob);const img=$("exactImg");
    if(img._u)URL.revokeObjectURL(img._u);img._u=url;img.src=url;
    img.style.display="block";$("exactBadge").style.display="block";$("canvas").style.opacity="0";
  }catch(e){ if(seq===fetchExact._seq)hideExact(); }
}
$("exactToggle").onclick=()=>{exactOn=!exactOn;$("exactToggle").classList.toggle("on",exactOn);if(exactOn)fetchExact();else hideExact();};

// ---------- Titles: static TEXT overlays. Several per creative, each with its own font, look
// and in/out window; the copy is stored PER LANGUAGE, which is what makes them localizable. ----
let titles=[];     // [{texts:{lang:str}, font, size, color, y, stroke, plate, in, out, align}]
let _titleSeq=0;
function newTitle(){return Object.assign({id:++_titleSeq},newTitleBase());}
function newTitleBase(){
  return {texts:{}, font:"", size:110, color:"#ffffff", y:0.16,
          stroke:6, strokeColor:"#000000", plate:false, plateColor:"#000000", plateAlpha:150,
          platePadX:26, platePadY:14, plateRadius:14,
          shadow:false, shX:0, shY:8, shBlur:0, shColor:"#000000",
          in:"", out:"", align:"center", caseMode:"uppercase", lineSpacing:8, maxWidth:0.86, angle:0, x:0.5, fade:0};
}
function titleDefaults(t){const n=newTitleBase(), p=t.preset&&HL_PRESETS[t.preset];   // slider → its default, for a plain title or its look
  return {"data-tsize":p?p.size:n.size,"data-ty":p?(t.preset==="disclaimer"?0.92:0.22):n.y,"data-tx":n.x,"data-tang":n.angle,"data-tstroke":n.stroke,"data-tfade":n.fade,
    "data-tls":n.lineSpacing,"data-tmw":p?p.maxWidth:n.maxWidth,"data-tshb":n.shBlur,"data-tpa":n.plateAlpha,"data-tpr":n.plateRadius};}
function titleText(t,lang){const L=lang||activeVar||"en";
  return (t.texts[L]!=null&&String(t.texts[L]).trim())?t.texts[L]:(t.texts.en||"");}
function titlesOn(){return !!($("hlOn")&&$("hlOn").checked);}
function titleCfg(t,lang){return titleCfgOf(t,lang,titlesOn());}
function titleCfgOf(t,lang,on,capFont){   // capFont = the caption font of the clip it is for («same as captions»)
  const txt=titleText(t,lang);
  if(!on||!String(txt).trim())return null;
  const rgb=hexToRgb(t.color||"#ffffff");
  const font=t.font||capFont||customFontName||(($("fontFamily")?$("fontFamily").value:"Poppins-Bold")+".ttf");
  const sRGB=hexToRgb(t.strokeColor||"#000000"), pRGB=hexToRgb(t.plateColor||"#000000"), shRGB=hexToRgb(t.shColor||"#000000");
  const acc=hexToRgb(t.accent||"#16c828");
  const rgbOf=h=>{if(!h)return null; const v=hexToRgb(h); return [v[0],v[1],v[2]];}, lines={};
  Object.entries(t.lines||{}).forEach(([k,L])=>{if(!L)return; const o={}; if(L.font)o.font_name=L.font; if(L.dx)o.dx=+L.dx; if(L.dy)o.dy=+L.dy; if(L.rot)o.rot=+L.rot; if(L.k)o.k=+L.k; if(L.color)o.color=rgbOf(L.color); if(L.plate)o.plate=rgbOf(L.plate); if(L.caseMode)o.case=L.caseMode; if(Object.keys(o).length)lines[k]=o;});
  return {hl:t.preset?{preset:t.preset,accent:[acc[0],acc[1],acc[2]],roles:t.roles||{},ink:rgbOf(t.ink),plate:rgbOf(t.plateC),lines}:null,line_align:t.lalign||"center",text:txt,size:+t.size||110,color:[rgb[0],rgb[1],rgb[2],255],y:+t.y||0.16,
    in:(t.in===""||t.in==null)?null:parseFloat(t.in),
    out:(t.out===""||t.out==null)?null:parseFloat(t.out),
    case:t.caseMode||"uppercase",line_spacing:(t.lineSpacing!=null?+t.lineSpacing:8),
    max_width:(t.maxWidth!=null?+t.maxWidth:0.86),align:t.align||"center",angle:+(t.angle||0),x:(t.x!=null?+t.x:0.5),
    fade:+(t.fade||0),motion:(t.mIn||t.mOut)?{in:t.mIn||"",out:t.mOut||"",d:+(t.mD||0.35)}:null,
    font_name:font,
    stroke:{width:+t.stroke||0,color:[sRGB[0],sRGB[1],sRGB[2],255]},
    shadow:{enabled:!!t.shadow,offset_x:+(t.shX||0),offset_y:+(t.shY!=null?t.shY:8),
            glow_blur:+(t.shBlur||0),color:[shRGB[0],shRGB[1],shRGB[2],255]},
    plate:{enabled:!!t.plate,color:[pRGB[0],pRGB[1],pRGB[2],(t.plateAlpha!=null?+t.plateAlpha:150)],
           pad_x:+(t.platePadX!=null?t.platePadX:26),pad_y:+(t.platePadY!=null?t.platePadY:14),
           border_radius:+(t.plateRadius!=null?t.plateRadius:14)}};
}
// all titles for a language, ready for the engine (used by preview, Export and the board)
function titlesCfg(lang){return titles.map(t=>titleCfg(t,lang)).filter(Boolean);}
function hlCfg(lang){const l=titlesCfg(lang);return l.length?l:null;}   // back-compat for callers
// --- titles are PER CLIP: each hook carries its own list (h.titles) + its own on/off (h.titlesOn).
// `titles` above is just the working copy of the clip currently open in EDIT.
function cloneTitles(arr){return JSON.parse(JSON.stringify(arr||titles||[]));}
function titlesCfgFrom(arr,lang,on,capFont){return (arr||[]).map(t=>titleCfgOf(t,lang,on!==false,capFont)).filter(Boolean);}
// a localized hook (dub_<stem>_<lang>.mp4) inherits the titles of the clip it came from,
// so translating a title once in LOC covers every language version of that clip.
function locSourceOf(h){
  const c=(h&&h.clip)||"";
  let m=/^dub_(.+)_[a-z]{2}\.[a-z0-9]+$/i.exec(c);
  if(m)return hooks.find(x=>x.src==="edit"&&x.clip&&x.clip.replace(/\.[^.]+$/,"")===m[1])||null;
  if(/^dub_[a-z]{2}\.[a-z0-9]+$/i.test(c))return hooks.find(x=>x.src==="edit"&&x.clip==="source.mp4")||null;
  return null;
}
// the title list that must be baked onto THIS hook (own → its source's → the global working copy)
function titlesForHook(h){
  if(h&&h.titles!=null)return {list:h.titles,on:(h.titlesOn!==false)};
  const src=locSourceOf(h);
  if(src&&src.titles!=null)return {list:src.titles,on:(src.titlesOn!==false)};
  return {list:titles,on:titlesOn()};
}
function hookHeadline(h,lang){
  const{list,on}=titlesForHook(h);
  const cfg=titlesCfgFrom(list,lang||(h&&h.lang)||"en",on,h&&h.style&&h.style.font_name);
  return cfg.length?cfg:null;
}
// which language's title copy the editor is showing/editing (a localized clip edits ITS language,
// even though the editor calls the open variant "en" internally)
let _titleLang=null;
function tLang(){return _titleLang||activeVar||"en";}
// swap the working title list when another clip is opened
function loadClipTitles(h){
  _titleLang=(h&&h.lang)||null;
  const src=(h&&h.titles!=null)?h:locSourceOf(h);
  titles=(src&&src.titles!=null)?JSON.parse(JSON.stringify(src.titles)):[];
  if($("hlOn"))$("hlOn").checked=src?(src.titlesOn!==false):false;
  if(typeof renderTitles==="function")renderTitles();
  if(typeof renderLocTitles==="function")renderLocTitles();
}
// every title tweak lands on the open clip immediately, so the board/Assemble never
// bakes a stale list (no need to switch clips first to "save")
function syncTitlesToClip(){
  const h=(typeof activeHook!=="undefined"&&activeHook>=0&&editPack[activeHook])?editPack[activeHook]
          :((typeof editingHook!=="undefined"&&editingHook)?editingHook:null);
  if(!h)return;
  h.titles=cloneTitles();h.titlesOn=titlesOn();
}
// copy the open clip's titles onto every clip of the pack (the Style→all of titles)
function copyTitlesToAll(){
  if(!editPack.length){setStatus("Pack not loaded — nothing to copy to.","err");return;}
  saveActiveHook();
  const on=titlesOn();
  editPack.forEach(h=>{h.titles=cloneTitles();h.titlesOn=on;});
  renderHookStrip();
  setStatus("Titles ("+titles.length+") copied to all "+editPack.length+" clips 🎯","ok");
}
// canvas preview: draw every title that's inside its window at time t (mirrors render_headline_png)
let _titleBoxes=[];   // {i,x,y,w,h} in canvas px — lets you grab a title right on the preview
function drawTitles(t){
  _titleBoxes=[];
  titlesCfg(tLang()).forEach((c,i)=>{
    if(c.motion){const [W,H]=DIMS[ratio], tm=(Math.floor(t*fps()+1e-4)+0.5)/fps(), dur=video.duration||1e9;   // 🎬 the state at the middle of the frame, as the render
      const n=c.hl&&c.motion.in==="lines"?new Set(hlLayout(c,W,H).rows.map(r=>r.src)).size:1, S=titleMotion(c,tm,dur,n,H); if(!S)return;
      ctx.save(); drawOneTitle(c,i,S); ctx.restore(); return;}
    if((c.in!=null&&t<c.in)||(c.out!=null&&t>c.out))return;
    // mirror the engine's alpha fade so the preview shows the same soft in/out
    let a=1;
    const f=+(c.fade||0);
    if(f>0.01){
      const lo=(c.in!=null?+c.in:0), hi=(c.out!=null?+c.out:(video.duration||0)||1e9);
      const d=Math.min(f,Math.max(0.05,(hi-lo)/2));
      if(t<lo+d)a=Math.max(0,(t-lo)/d);
      else if(hi<1e8&&t>hi-d)a=Math.max(0,(hi-t)/d);
    }
    if(a<=0)return;
    ctx.save();ctx.globalAlpha=a;drawOneTitle(c,i);ctx.restore();
  });
}
function drawOneTitle(c,idx,MS){
  if(c.hl)return drawHeadline(c,idx,MS);
  const[W,H]=DIMS[ratio];
  if(MS&&MS[0]){const [a,dy,s]=MS[0], cx=(c.x!=null?c.x:0.5)*W, cy=c.y*H; ctx.globalAlpha*=a; ctx.translate(cx,cy+dy); ctx.scale(s,s); ctx.translate(-cx,-cy);}   // 🎬 a plain title moves as one
  const fam=(c.font_name||"").replace(/\.(ttf|otf|ttc)$/i,"")||($("fontFamily")?$("fontFamily").value:"Poppins-Bold");
  ctx.save();ctx.font=c.size+'px "'+fam+'"';ctx.textBaseline="alphabetic";
  const maxW=c.max_width*W, lines=[];
  const cased=s=>c.case==="uppercase"?s.toUpperCase():(c.case==="lowercase"?s.toLowerCase():s);
  String(c.text).replace(/\r/g,"").split("\n").forEach(para=>{
    const ws=cased(para).split(/\s+/).filter(Boolean);
    if(!ws.length){lines.push("");return;}
    let cur="";
    ws.forEach(w=>{const cand=(cur?cur+" ":"")+w;
      if(cur&&ctx.measureText(cand).width>maxW){lines.push(cur);cur=w;}else cur=cand;});
    if(cur)lines.push(cur);});
  const m=ctx.measureText("Ag");
  const asc=(m.fontBoundingBoxAscent!=null)?m.fontBoundingBoxAscent:c.size*0.8;
  const lh=asc+((m.fontBoundingBoxDescent!=null)?m.fontBoundingBoxDescent:c.size*0.22);
  const total=lines.length*lh+(lines.length-1)*c.line_spacing;
  let top=c.y*H-total/2;
  const cRGB=a=>"rgb("+a[0]+","+a[1]+","+a[2]+")";
  const _bw0=Math.max(0,...lines.map(l=>ctx.measureText(l).width)), _la=c.line_align||"center";   // 2.17: the lines to one edge of the block
  const lineX=w=>(c.x!=null)?(_la==="left"?c.x*W-_bw0/2:(_la==="right"?c.x*W+_bw0/2-w:c.x*W-w/2)):(c.align==="left"?(W-maxW)/2:(c.align==="right"?(W-(W-maxW)/2-w):(W/2-w/2)));
  if(c.angle){   // tilt around the block's own centre — same pivot as the engine
    const _bw=Math.max(0,...lines.map(l=>ctx.measureText(l).width));
    const _cx=lineX(_bw)+_bw/2, _cy=top+total/2;
    ctx.translate(_cx,_cy);ctx.rotate(c.angle*Math.PI/180);ctx.translate(-_cx,-_cy);
  }
  if(c.plate.enabled){const bw=Math.max(0,...lines.map(l=>ctx.measureText(l).width));
    const px=c.plate.pad_x,py=c.plate.pad_y,pa=(c.plate.color[3]!=null?c.plate.color[3]:150);
    ctx.fillStyle="rgba("+c.plate.color[0]+","+c.plate.color[1]+","+c.plate.color[2]+","+(pa/255).toFixed(2)+")";
    rr(lineX(bw)-px,top-py,bw+px*2,total+py*2,c.plate.border_radius);ctx.fill();}
  if(c.shadow&&c.shadow.enabled){   // same shadow controls as the captions
    ctx.save();ctx.shadowColor=cRGB(c.shadow.color);ctx.shadowBlur=c.shadow.glow_blur||0;
    ctx.shadowOffsetX=c.shadow.offset_x||0;ctx.shadowOffsetY=c.shadow.offset_y||0;
    ctx.fillStyle=cRGB(c.shadow.color);
    let sy=top;lines.forEach(ln=>{ctx.fillText(ln,lineX(ctx.measureText(ln).width),sy+asc);sy+=lh+c.line_spacing;});
    ctx.restore();}
  lines.forEach(ln=>{const w=ctx.measureText(ln).width,x=lineX(w),base=top+asc;
    if(c.stroke.width>0){ctx.lineJoin="round";ctx.strokeStyle=cRGB(c.stroke.color);ctx.lineWidth=c.stroke.width*2;ctx.strokeText(ln,x,base);}
    ctx.fillStyle=cRGB(c.color);ctx.fillText(ln,x,base);
    top+=lh+c.line_spacing;});
  ctx.restore();
  // remember where this title sits, so it can be grabbed and dragged on the preview
  if(idx!=null){const bw=Math.max(0,...lines.map(l=>ctx.measureText(l).width));
    const bx=lineX(bw), by=(c.y*H-total/2);
    _titleBoxes.push({i:idx,x:bx,y:by,w:bw||120,h:total||c.size});}
}
// ✋ 2.19 · a title on the frame is handled with the gestures of Kinetic captions (02_kinetic.js), its smallest part being a line:
//   drag = the title · Shift + drag = this line · Alt + drag = the title
//   S + drag ↑↓ = the size of this line · S + Alt = the whole title     R + drag = the tilt of this line · R + Alt = the whole title
//   double-click a line = one step smaller (A⁺ → A → a) · right-click = one step bigger, then its plate on / off · ⌘Z = undo
var _rKeyT=false;
(function wireTitleDrag(){
  const vp=$("viewport");if(!vp)return;
  const typing=g=>g&&(g.isContentEditable||g.tagName==="TEXTAREA"||(g.tagName==="INPUT"&&!/^(checkbox|radio|range|button|submit|color|file)$/i.test(g.type||"")));
  document.addEventListener("keydown",e=>{if(e.code==="KeyR"&&!e.metaKey&&!e.ctrlKey&&!typing(e.target)){_rKeyT=true; if(titlesOn())e.preventDefault();}},true);
  document.addEventListener("keyup",e=>{if(e.code==="KeyR")_rKeyT=false;},true); window.addEventListener("blur",()=>{_rKeyT=false;});
  const frame=e=>{const r=vp.getBoundingClientRect(), [W,H]=DIMS[ratio]; return {x:(e.clientX-r.left)*(W/r.width),y:(e.clientY-r.top)*(H/r.height),k:H/r.height};};
  const hit=(cx,cy)=>{const p=frame({clientX:cx,clientY:cy});
    for(let k=_titleBoxes.length-1;k>=0;k--){const b=_titleBoxes[k]; const pad=Math.max(18,b.h*0.25);
      if(p.x>=b.x-pad&&p.x<=b.x+b.w+pad&&p.y>=b.y-pad&&p.y<=b.y+b.h+pad)return b;}
    return null;};
  const rowOf=(b,p)=>b&&b.rows?(b.rows.find(r=>p.y>=r.y&&p.y<=r.y+r.h)||b.rows.reduce((a,r)=>Math.abs(p.y-(r.y+r.h/2))<Math.abs(p.y-(a.y+a.h/2))?r:a,b.rows[0])):null;
  const redraw=()=>{if(typeof drawFrame==="function")try{drawFrame();}catch(_){}};
  const setVal=(i,a,v)=>{const el=$("titleList")&&$("titleList").querySelector("["+a+"='"+i+"']"); if(el){el.value=v; const q=el.parentElement.querySelector(".val"); if(q)q.textContent=v;}};
  vp.addEventListener("pointermove",e=>{ if(!_dragT)vp.style.cursor=hit(e.clientX,e.clientY)?(_sKey?"ns-resize":_rKeyT?"alias":"move"):""; });
  let _dragT=null;
  vp.addEventListener("pointerdown",e=>{
    if(e.button!==0)return; const b=hit(e.clientX,e.clientY); if(!b)return;
    const t=titles[b.i]; if(!t)return;
    e.preventDefault(); e.stopPropagation();   // don't let the caption-height drag also start
    const p0=frame(e), row=e.altKey?null:rowOf(b,p0), j=row?row.src:null, L0=row?Object.assign({},(t.lines||{})[j]):null;
    const mode=_sKey?(row?"lsize":"size"):_rKeyT?(row?"lrot":"rot"):(e.shiftKey&&row?"line":"move");
    const pre=typeof txtState==="function"?txtState(true):null, x0=(t.x!=null?+t.x:0.5), y0=(+t.y||0.16), size0=+t.size||110, ang0=+t.angle||0;
    const P=hlParas(titleText(t,tLang())), k0=row?(+(L0.k)||HL_ROLE[hlRole(t.preset,t.roles,j,P.length)]):1;
    const piv=row?{x:row.x+row.w/2,y:row.y+row.h/2}:{x:b.x+b.w/2,y:b.y+b.h/2}, a0=Math.atan2(p0.y-piv.y,p0.x-piv.x);
    _dragT=t; _hlSel=t.id; _hlSig=""; vp.style.cursor=mode.includes("size")?"ns-resize":mode.includes("rot")?"alias":"grabbing"; let moved=false;
    const setLine=fn=>{t.lines=Object.assign({},t.lines); const L=Object.assign({},L0); fn(L); Object.keys(L).forEach(q=>{if(L[q]===""||L[q]==null||L[q]===0)delete L[q];}); if(Object.keys(L).length)t.lines[j]=L; else delete t.lines[j];};
    const mv=e2=>{const p=frame(e2), dx=p.x-p0.x, dy=p.y-p0.y; if(Math.abs(dx)+Math.abs(dy)>2)moved=true; if(!moved)return;
      const f=Math.pow(2,-dy/500), stick=v=>Math.abs(v-1)<0.03?1:v;
      if(mode==="size"){t.size=Math.max(30,Math.min(240,Math.round(size0*f))); setVal(b.i,"data-tsize",t.size); setStatus("⤢ Title: "+t.size,"");}
      else if(mode==="lsize"){const v=+stick(Math.max(0.3,Math.min(2.5,k0*f))).toFixed(2); setLine(L=>{L.k=v;}); setStatus("⤢ Line "+(j+1)+": "+Math.round(v*100)+"%","");}
      else if(mode==="rot"||mode==="lrot"){let da=(Math.atan2(p.y-piv.y,p.x-piv.x)-a0)*180/Math.PI; if(da>180)da-=360; if(da<-180)da+=360; da=Math.round(da*2)/2;
        if(mode==="rot"){t.angle=Math.max(-45,Math.min(45,ang0+da)); setVal(b.i,"data-tang",t.angle); setStatus("↻ Title: "+t.angle+"°","");}
        else{const v=Math.max(-45,Math.min(45,(+L0.rot||0)+da)); setLine(L=>{L.rot=Math.abs(v)<0.25?0:v;}); setStatus("↻ Line "+(j+1)+": "+v+"°","");}}
      else if(mode==="line"){setLine(L=>{L.dx=Math.round((+L0.dx||0)+dx); L.dy=Math.round((+L0.dy||0)+dy);}); setStatus("✋ Line "+(j+1),"");}
      else{t.x=Math.max(0.02,Math.min(0.98,x0+dx/DIMS[ratio][0])); t.y=Math.max(0.02,Math.min(0.98,y0+dy/DIMS[ratio][1])); setVal(b.i,"data-tx",t.x.toFixed(2)); setVal(b.i,"data-ty",t.y.toFixed(2));}
      redraw();};
    const up=()=>{_dragT=null;vp.style.cursor="";document.removeEventListener("pointermove",mv); document.removeEventListener("pointerup",up);
      if(!moved)return; if(pre){pre.label={size:"⤢ title size",lsize:"⤢ line size",rot:"↻ title tilt",lrot:"↻ line tilt",line:"✋ line",move:"✋ title"}[mode]; _txtUndo.push(pre); if(_txtUndo.length>100)_txtUndo.shift(); _txtRedo=[];}
      syncTitlesToClip(); if(mode!=="move")renderTitles(); if(typeof scheduleExact==="function")scheduleExact();
      setStatus({size:"⤢ Title: "+t.size+". S + drag — this line, ⌘Z — undo.",lsize:"⤢ Line "+(j+1)+". S + Alt — the whole title, ⌘Z — undo.",rot:"↻ Title: "+t.angle+"°. R + drag — this line, ⌘Z — undo.",
        lrot:"↻ Line "+(j+1)+". R + Alt — the whole title, ⌘Z — undo.",line:"✋ Line "+(j+1)+" moved. Alt + drag — the whole title, ⌘Z — undo.",move:"✋ Title moved. Shift + drag — one line, S — size, R — tilt, ⌘Z — undo."}[mode],"ok");};
    document.addEventListener("pointermove",mv);document.addEventListener("pointerup",up);
  },true);
})();
// ⊞ 2.17 · align like in After Effects: the block to an edge / the middle of the frame, the lines to an edge of the block
const TICO={L:"<path d='M2.5 2v14'/><rect x='5' y='4' width='10' height='3.5' rx='.6'/><rect x='5' y='10.5' width='6' height='3.5' rx='.6'/>",
  CX:"<path d='M9 2v14'/><rect x='3' y='4' width='12' height='3.5' rx='.6'/><rect x='5.5' y='10.5' width='7' height='3.5' rx='.6'/>",
  R:"<path d='M15.5 2v14'/><rect x='3' y='4' width='10' height='3.5' rx='.6'/><rect x='7' y='10.5' width='6' height='3.5' rx='.6'/>",
  T:"<path d='M2 2.5h14'/><rect x='4' y='5' width='3.5' height='10' rx='.6'/><rect x='10.5' y='5' width='3.5' height='6' rx='.6'/>",
  CY:"<path d='M2 9h14'/><rect x='4' y='3' width='3.5' height='12' rx='.6'/><rect x='10.5' y='5.5' width='3.5' height='7' rx='.6'/>",
  B:"<path d='M2 15.5h14'/><rect x='4' y='3' width='3.5' height='10' rx='.6'/><rect x='10.5' y='7' width='3.5' height='6' rx='.6'/>",
  left:"<path d='M2 4h14M2 9h9M2 14h12'/>",center:"<path d='M2 4h14M4.5 9h9M3 14h12'/>",right:"<path d='M2 4h14M7 9h9M4 14h12'/>"};
const tIco=k=>"<svg viewBox='0 0 18 18' width='17' height='17' fill='none' stroke='currentColor' stroke-width='1.5' stroke-linecap='round'>"+TICO[k].replace(/<rect /g,"<rect fill='currentColor' stroke='none' ")+"</svg>";
function titleAlignHTML(t,i){const b=(k,ti,on)=>"<button type='button' class='tico"+(on?" on":"")+"' data-tal='"+i+":"+k+"' title='"+ti+"'>"+tIco(k)+"</button>", la=t.lalign||"center";
  return "<div class='row tal'><label>Align</label><span class='ticos'>"+b("L","To the left edge of the frame")+b("CX","To the middle, left ↔ right")+b("R","To the right edge of the frame")+"<i class='tsep'></i>"
    +b("T","To the top of the frame")+b("CY","To the middle of the height")+b("B","To the bottom of the frame")+"<i class='tsep'></i>"
    +b("left","Lines: to the left edge of the title",la==="left")+b("center","Lines: centred",la==="center")+b("right","Lines: to the right edge of the title",la==="right")+"</span></div>";}
// 🎬 2.19 · how the title comes in and goes out (= engine title_motion). An old «Fade in/out» shows as Fade / Fade
function titleMotionHTML(t,i){const old=!t.mIn&&!t.mOut&&+t.fade>0.01, mi=old?"fade":(t.mIn||""), mo=old?"fade":(t.mOut||""), d=old?+t.fade:+(t.mD||0.35);
  const sel=(k,v,L,ti)=>"<select data-tmo='"+i+":"+k+"' title='"+ti+"' style='flex:1;min-width:0;font-size:11.5px'>"+L.map(([x,l])=>"<option value='"+x+"'"+(String(v)===String(x)?" selected":"")+">"+l+"</option>").join("")+"</select>";
  return "<div class='row tmot'><label>Motion</label>"+sel("mIn",mi,[["","In: —"],["fade","In: Fade"],["up","In: Up"],["down","In: Down"],["pop","In: Pop"]].concat(t.preset?[["lines","In: Lines"]]:[]),"How it comes in. Lines: one line after another")
    +sel("mOut",mo,[["","Out: —"],["fade","Out: Fade"],["down","Out: Down"],["up","Out: Up"],["pop","Out: Pop"]],"How it goes away")
    +sel("mD",[0.2,0.35,0.5,0.8].includes(d)?d:0.35,[[0.2,"0.2 s"],[0.35,"0.35 s"],[0.5,"0.5 s"],[0.8,"0.8 s"]],"How long it takes")+"</div>";}
// play the start of the title once, to see the motion
function titlePlayIn(i){const t=titles[i]; if(!t||!videoLoaded||!(t.mIn||t.mOut))return; const a=(t.in===""||t.in==null)?0:+t.in, b=(t.out===""||t.out==null)?(video.duration||0):+t.out;
  video.currentTime=Math.max(0,a-0.1); if(typeof _sentStopAt!=="undefined")_sentStopAt=Math.min(b,a+1.2); video.play().catch(()=>{});}
// where the title stands now (canvas px): the last drawn box, or laid out again when it is not on screen at this moment
function titleBoxOf(i){const b=_titleBoxes.find(x=>x.i===i); if(b)return b; const t=titles[i], c=t&&titleCfgOf(t,tLang(),true); if(!c)return null; const [W,H]=DIMS[ratio];
  if(c.hl){const rows=hlLayout(c,W,H).rows; if(!rows.length)return null; const x0=Math.min(...rows.map(r=>r.x)), x1=Math.max(...rows.map(r=>r.x+r.w)); return {x:x0,y:rows[0].y,w:x1-x0,h:rows[rows.length-1].y+rows[rows.length-1].h-rows[0].y};}
  const fam=(c.font_name||"").replace(/\.(ttf|otf|ttc)$/i,""); ctx.save(); ctx.font=c.size+'px "'+fam+'"'; let n=0, bw=0;
  String(c.text).replace(/\r/g,"").split("\n").forEach(p=>{const ws=(c.case==="uppercase"?p.toUpperCase():p).split(/\s+/).filter(Boolean); let cur=""; if(!ws.length){n++; return;}
    ws.forEach(w=>{const cand=(cur?cur+" ":"")+w; if(cur&&ctx.measureText(cand).width>c.max_width*W){bw=Math.max(bw,ctx.measureText(cur).width); n++; cur=w;} else cur=cand;}); bw=Math.max(bw,ctx.measureText(cur).width); n++;});
  ctx.restore(); const h=n*c.size*1.2+(n-1)*c.line_spacing; return {x:c.x*W-bw/2,y:c.y*H-h/2,w:bw,h};}
function titleAlign(i,k){const t=titles[i]; if(!t)return; const [W,H]=DIMS[ratio], mx=0.05, my=0.06, cl=v=>Math.max(0.02,Math.min(0.98,+v.toFixed(3)));
  if(["left","center","right"].includes(k))t.lalign=k;
  else{const b=titleBoxOf(i)||{w:W*0.6,h:H*0.1}, hw=b.w/W/2, hh=b.h/H/2;
    if(k==="L")t.x=cl(mx+hw); else if(k==="R")t.x=cl(1-mx-hw); else if(k==="CX")t.x=0.5;
    else if(k==="T")t.y=cl(my+hh); else if(k==="B")t.y=cl(1-my-hh); else if(k==="CY")t.y=0.5;}
  syncTitlesToClip(); renderTitles(); if(typeof scheduleExact==="function")scheduleExact();}
// ---- Titles UI: one card per title (text for the active language + look + timing) ----
function fontOptionsHTML(sel){
  const src=$("fontSelect");if(!src)return "";
  let html="<option value=''>same as captions</option>";
  [...src.querySelectorAll("option")].forEach(o=>{
    if(!o.value)return;
    const grp=o.parentElement&&o.parentElement.tagName==="OPTGROUP"?(o.parentElement.label+" "):"";
    html+="<option value='"+o.value+"'"+(sel===o.value?" selected":"")+">"+grp+o.textContent+"</option>";});
  return html;
}
function renderTitles(){
  const box=$("titleList");if(!box)return;
  // whose titles are on screen: in a pack each clip has its own list
  {const sc=$("titleScope"), ta=$("titleAll"), inPack=(typeof editPack!=="undefined"&&editPack.length>0);
   if(ta)ta.style.display=inPack?"block":"none";
   if(sc){
     if(inPack&&activeHook>=0){sc.style.display="block";
       sc.textContent="Clip titles "+(activeHook+1)+"/"+editPack.length+" ("+tLang().toUpperCase()+") — each clip has its own.";}
     else if(typeof editingHook!=="undefined"&&editingHook){sc.style.display="block";
       sc.textContent="Titles of clip «"+(editingHook.name||editingHook.clip)+"» ("+tLang().toUpperCase()+").";}
     else{sc.style.display="none";}
   }}
  if(!titles.length){box.innerHTML="<div class='hint'>No titles yet. Click «＋ Add title».</div>";return;}
  const L=tLang().toUpperCase();
  box.innerHTML=titles.map((t,i)=>
    "<div style='padding:10px;border:1px solid var(--line);border-radius:10px;background:var(--panel2)'>"
    +"<div style='display:flex;justify-content:space-between;align-items:center;margin-bottom:6px'>"
    +"<b style='font-size:11.5px;color:var(--accent2)'>Title "+(i+1)+" · text for "+L+"</b>"
    +"<span><span data-tsave='"+i+"' title='Save this title as a template: for other clips here and for ▤ Macro' style='cursor:pointer;color:#fbbf24;font-size:11px;margin-right:9px'>☆ template</span><span data-tcopy='"+i+"' title='Take font/color/outline/shadow/box from the current caption style' style='cursor:pointer;color:var(--accent2);font-size:11px;margin-right:9px'>⧉ style from captions</span>"
    +"<span data-trm='"+i+"' title='Remove title' style='cursor:pointer;color:var(--muted);font-size:13px'>✕</span></span></div>"
    +"<textarea data-ttext='"+i+"' rows='2' placeholder='LIMITED OFFER&#10;ENDS MARCH 14' style='width:100%;background:var(--panel);color:var(--txt);border:1px solid var(--line);border-radius:8px;padding:7px;font-size:13px;font-family:inherit;resize:vertical'>"
    +String(titleText(t,tLang())||"").replace(/</g,"&lt;")+"</textarea>"
    +"<div class='row' style='margin-top:6px'><label>Look</label><select data-thl='"+i+"' style='flex:1.3;font-size:11.5px'><option value=''>Plain text</option>"
    +Object.entries(HL_PRESETS).map(([k,p])=>"<option value='"+k+"'"+(t.preset===k?" selected":"")+">"+p.label+"</option>").join("")+"</select>"
    +"</div>"
    +(t.preset?hlColorsHTML(t,i)+"<div class='hint'>Enter — new line: each line gets its own font, size, colour and plate below · *word* — accent colour · S + drag on the frame — whole size.</div>":"")
    +"<div class='row' style='margin-top:6px'><label>Font</label><select data-tfont='"+i+"' style='flex:1.3;font-size:11.5px'>"+fontOptionsHTML(t.font)+"</select></div>"
    +"<div class='row'><label>Size</label><input type='range' data-tsize='"+i+"' min='30' max='240' value='"+(t.size||110)+"'><span class='val'>"+(t.size||110)+"</span></div>"
    +"<div class='row'><label>Vertical</label><input type='range' data-ty='"+i+"' min='0.03' max='0.95' step='0.01' value='"+(t.y||0.16)+"'><span class='val'>"+(t.y||0.16)+"</span></div>"
    +"<div class='row'><label>Horizontal</label><input type='range' data-tx='"+i+"' min='0.02' max='0.98' step='0.01' value='"+(t.x!=null?t.x:0.5)+"'><span class='val'>"+(t.x!=null?t.x:0.5)+"</span></div>"
    +titleAlignHTML(t,i)+(t.preset?hlLinesHTML(t,i):"")
    +"<div class='row'><label>Tilt °</label><input type='range' data-tang='"+i+"' min='-45' max='45' step='1' value='"+(t.angle||0)+"'><span class='val'>"+(t.angle||0)+"</span></div>"
    +"<div class='row'><label>Color</label><input type='color' data-tcolor='"+i+"' value='"+(t.color||"#ffffff")+"'>"
    +"<label style='flex:0 0 auto;margin-left:10px'>Plate</label><label class='switch'><input type='checkbox' data-tplate='"+i+"'"+(t.plate?" checked":"")+"><span class='slider'></span></label></div>"
    +"<div class='row'><label>Outline</label><input type='range' data-tstroke='"+i+"' min='0' max='24' value='"+(t.stroke||0)+"'><span class='val'>"+(t.stroke||0)+"</span></div>"
    +titleMotionHTML(t,i)
    +"<div class='row'><label>Show from / to (s)</label>"
    +"<input type='number' step='0.1' data-tin='"+i+"' value='"+(t.in!==""&&t.in!=null?t.in:"")+"' placeholder='0' style='flex:1'>"
    +"<input type='number' step='0.1' data-tout='"+i+"' value='"+(t.out!==""&&t.out!=null?t.out:"")+"' placeholder='end' style='flex:1;margin-left:6px'></div>"
    +"<div style='display:flex;gap:5px;margin-top:5px'><button type='button' class='tmini' data-tdur='"+i+":0'>Whole clip</button></div>"
    // full styling, same controls as the captions — collapsed so the card stays readable
    +"<details style='margin-top:6px'><summary style='cursor:pointer;font-size:11.5px;color:var(--muted)'>⚙ More styling</summary><div style='padding-top:6px'>"
    +"<div class='row'><label>Case</label><select data-tcase='"+i+"' style='flex:1;font-size:11.5px'>"
    +["uppercase","lowercase","none"].map(v=>"<option value='"+v+"'"+((t.caseMode||"uppercase")===v?" selected":"")+">"+v+"</option>").join("")+"</select></div>"
    +"<div class='row'><label>Align</label><select data-talign='"+i+"' style='flex:1;font-size:11.5px'>"
    +["center","left","right"].map(v=>"<option value='"+v+"'"+((t.align||"center")===v?" selected":"")+">"+v+"</option>").join("")+"</select></div>"
    +"<div class='row'><label>Line spacing</label><input type='range' data-tls='"+i+"' min='-20' max='60' value='"+(t.lineSpacing!=null?t.lineSpacing:8)+"'><span class='val'>"+(t.lineSpacing!=null?t.lineSpacing:8)+"</span></div>"
    +"<div class='row'><label>Text width</label><input type='range' data-tmw='"+i+"' min='0.3' max='0.98' step='0.02' value='"+(t.maxWidth!=null?t.maxWidth:0.86)+"'><span class='val'>"+(t.maxWidth!=null?t.maxWidth:0.86)+"</span></div>"
    +"<div class='row'><label>Outline color</label><input type='color' data-tsc='"+i+"' value='"+(t.strokeColor||"#000000")+"'></div>"
    +"<div class='row'><label>Shadow</label><label class='switch'><input type='checkbox' data-tsh='"+i+"'"+(t.shadow?" checked":"")+"><span class='slider'></span></label></div>"
    +"<div class='row'><label>Shadow X / Y</label><input type='number' data-tshx='"+i+"' value='"+(t.shX||0)+"' style='flex:1'><input type='number' data-tshy='"+i+"' value='"+(t.shY!=null?t.shY:8)+"' style='flex:1;margin-left:6px'></div>"
    +"<div class='row'><label>Shadow blur</label><input type='range' data-tshb='"+i+"' min='0' max='60' value='"+(t.shBlur||0)+"'><span class='val'>"+(t.shBlur||0)+"</span></div>"
    +"<div class='row'><label>Shadow color</label><input type='color' data-tshc='"+i+"' value='"+(t.shColor||"#000000")+"'></div>"
    +"<div class='row'><label>Plate color / alpha</label><input type='color' data-tpc='"+i+"' value='"+(t.plateColor||"#000000")+"'>"
    +"<input type='range' data-tpa='"+i+"' min='0' max='255' value='"+(t.plateAlpha!=null?t.plateAlpha:150)+"' style='margin-left:6px'></div>"
    +"<div class='row'><label>Plate pad X / Y</label><input type='number' data-tppx='"+i+"' value='"+(t.platePadX!=null?t.platePadX:26)+"' style='flex:1'><input type='number' data-tppy='"+i+"' value='"+(t.platePadY!=null?t.platePadY:14)+"' style='flex:1;margin-left:6px'></div>"
    +"<div class='row'><label>Plate radius</label><input type='range' data-tpr='"+i+"' min='0' max='60' value='"+(t.plateRadius!=null?t.plateRadius:14)+"'><span class='val'>"+(t.plateRadius!=null?t.plateRadius:14)+"</span></div>"
    +"</div></details>"
    +"</div>").join("");
  titles.forEach((t,i)=>{const D=titleDefaults(t); Object.keys(D).forEach(a=>{const el=box.querySelector("["+a+"='"+i+"']"); if(el)el.dataset.def=D[a];});});   // double-click a slider = this
  box.querySelectorAll("[data-tmo]").forEach(el=>el.onchange=()=>{const [i,k]=el.dataset.tmo.split(":"), t=titles[+i]; if(!t)return;
    if(!t.mIn&&!t.mOut&&+t.fade>0.01){t.mIn="fade"; t.mOut="fade"; t.mD=+t.fade;} t[k]=k==="mD"?+el.value:el.value; t.fade=0;   // an old Fade becomes Fade in / Fade out
    syncTitlesToClip(); renderTitles(); if(typeof scheduleExact==="function")scheduleExact(); titlePlayIn(+i);});
  box.querySelectorAll("[data-tal]").forEach(el=>el.onclick=()=>{const [i,ax]=el.dataset.tal.split(":"); titleAlign(+i,ax);});
  const upd=(sel,key,cast)=>box.querySelectorAll("["+sel+"]").forEach(el=>{
    const i=+el.getAttribute(sel);
    const h=()=>{titles[i][key]=cast?cast(el.type==="checkbox"?el.checked:el.value):el.value;
      const v=el.parentElement&&el.parentElement.querySelector(".val");if(v)v.textContent=el.value;
      syncTitlesToClip();
      if(typeof scheduleExact==="function")scheduleExact();};
    el.oninput=h; if(el.tagName==="SELECT")el.onchange=h;});
  box.querySelectorAll("[data-ttext]").forEach(el=>{el.onchange=()=>{if(titles[+el.dataset.ttext]&&titles[+el.dataset.ttext].preset)renderTitles();}; el.oninput=()=>{   // 2.17: a new line → its row below
    titles[+el.dataset.ttext].texts[tLang()]=el.value; const _n=el.closest("div").querySelector(".tlns"); if(_n&&titles[+el.dataset.ttext].preset){const k=hlParas(el.value).length; if(k!==_n.querySelectorAll(".tln").length){clearTimeout(el._rt); el._rt=setTimeout(()=>{const pos=el.selectionStart; renderTitles(); const n=$("titleList").querySelector("[data-ttext='"+el.dataset.ttext+"']"); if(n){n.focus(); n.setSelectionRange(pos,pos);}},500);}}
    syncTitlesToClip();
    if(typeof scheduleExact==="function")scheduleExact();
    if(typeof renderLocTitles==="function")renderLocTitles();};});
  upd("data-tfont","font"); upd("data-tsize","size",Number); upd("data-ty","y",Number);
  upd("data-tcolor","color"); upd("data-tstroke","stroke",Number); upd("data-tang","angle",Number); upd("data-tx","x",Number);
  upd("data-tplate","plate",Boolean); upd("data-tin","in"); upd("data-tout","out"); upd("data-tfade","fade",Number);
  // ⚙ More styling
  upd("data-tcase","caseMode"); upd("data-talign","align");
  upd("data-tls","lineSpacing",Number); upd("data-tmw","maxWidth",Number);
  upd("data-tsc","strokeColor");
  upd("data-tsh","shadow",Boolean); upd("data-tshx","shX",Number); upd("data-tshy","shY",Number);
  upd("data-tshb","shBlur",Number); upd("data-tshc","shColor");
  upd("data-tpc","plateColor"); upd("data-tpa","plateAlpha",Number);
  upd("data-tppx","platePadX",Number); upd("data-tppy","platePadY",Number); upd("data-tpr","plateRadius",Number);
  hlCardWire(box);
  box.querySelectorAll("[data-tcopy]").forEach(x=>x.onclick=()=>{copyCaptionStyleToTitle(+x.dataset.tcopy);});
  box.querySelectorAll("[data-tsave]").forEach(x=>x.onclick=()=>ttplSave(+x.dataset.tsave));
  box.querySelectorAll("[data-trm]").forEach(x=>x.onclick=()=>{titles.splice(+x.dataset.trm,1);syncTitlesToClip();renderTitles();renderLocTitles();
    if(typeof scheduleExact==="function")scheduleExact();});
}
(function(){const d=$("titleList")&&$("titleList").closest("details");
  if(d)d.addEventListener("toggle",()=>{if(d.open)renderTitles();});})();
if($("titleAdd"))$("titleAdd").onclick=()=>{titles.push(newTitle());if($("hlOn"))$("hlOn").checked=true;
  if(activeHook>=0&&editPack[activeHook]){editPack[activeHook].titles=cloneTitles();editPack[activeHook].titlesOn=true;}
  if(editingHook){editingHook.titles=cloneTitles();editingHook.titlesOn=true;}
  renderTitles();renderLocTitles();};
if($("titleAll"))$("titleAll").onclick=copyTitlesToAll;
if($("hlOn"))$("hlOn").addEventListener("change",()=>{syncTitlesToClip();if(typeof scheduleExact==="function")scheduleExact();});
// Make it obvious that only Typewriter survives the render: warn right under the picker when a
// preview-only animation is selected, so nobody ships a creative expecting Pop/Rise to be there.
function updateAnimWarn(){
  const sel=$("animType");if(!sel)return;
  let w=$("animWarn");
  if(!w){w=document.createElement("div");w.id="animWarn";w.className="hint keep";
    w.style.cssText="margin-top:6px;color:var(--accent);font-weight:600";
    (($("animIO")&&$("animIO").closest(".row"))||sel.closest(".row")).insertAdjacentElement("afterend",w);}
  const v=sel.value;
  const io=($("animIn")&&$("animIn").value!=="none")||($("animOut")&&$("animOut").value!=="none");
  w.style.display=(v==="pop"||v==="rise"||v==="pulse"||v==="apple"||LYR_ANIMS.includes(v)||io)?"block":"none";
  w.style.color="var(--muted)";w.style.fontWeight="500";
  w.textContent="Animation renders a few extra frames per caption — rendering takes slightly longer (about +1–2 s per hook).";
}
["animType","animIn","animOut"].forEach(id=>{if($(id))$(id).addEventListener("change",updateAnimWarn);});
// LOC tab: translate every title into every language in one grid (titles × languages)
// Take the look of the CURRENT caption style into a title — one click, then tweak.
// (Captions and titles stay separate objects: captions are word-timed with wrap rules,
// a title is a static block you place yourself.)
function copyCaptionStyleToTitle(i){
  const t=titles[i];if(!t)return;
  const s=readControls();
  t.font=customFontName||((s.fontFamily||"Poppins-Bold")+".ttf");
  t.color=s.textColor; t.caseMode=(s.textCase==="none")?"none":s.textCase;
  t.stroke=(+s.strokeOuterW||+s.strokeW||0); t.strokeColor=(+s.strokeOuterW?s.strokeOuterColor:s.strokeColor)||"#000000";
  t.shadow=!!s.shadowOn; t.shX=+s.shX||0; t.shY=(s.shY!=null?+s.shY:8); t.shBlur=+s.shBlur||0; t.shColor=s.shColor||"#000000";
  t.plate=!!s.plateOn; t.plateColor=s.plateColor||"#000000"; t.plateAlpha=(s.plateAlpha!=null?+s.plateAlpha:150);
  t.platePadX=(s.platePadX!=null?+s.platePadX:26); t.platePadY=(s.platePadY!=null?+s.platePadY:14);
  t.plateRadius=(s.plateRadius!=null?+s.plateRadius:14);
  t.lineSpacing=(s.lineSpacing!=null?+s.lineSpacing:8);
  syncTitlesToClip();
  renderTitles(); if(typeof scheduleExact==="function")scheduleExact();
  setStatus("Caption style copied to Title "+(i+1)+".","ok");
}
// Titles are text, so they must be TRANSLATED — a dub can't do it. This grid lists every clip
// on the LOC board that has titles, and for each title a row per target language. The copy is
// stored on the SOURCE clip (texts{lang}), so every language version of that clip picks its own
// line at render time — nothing to re-apply after localizing.
function renderLocTitles(){
  const box=$("locTitles");if(!box)return;
  const picked=Array.from(document.querySelectorAll('#locLangs .chip.on')).map(c=>c.dataset.l);
  const langs=["en"].concat(picked.length?picked:TARGET_LANGS);
  // the real board objects (locSources() hands out copies — edits must land on the hooks themselves)
  const board=(typeof hooks!=="undefined"?hooks:[]).filter(h=>h.src==="edit");
  board.forEach(h=>{if(h.titles==null&&titles.length){h.titles=cloneTitles();h.titlesOn=titlesOn();}});   // pin the working list per clip → clips stay independent
  const srcs=board.filter(h=>h.titles&&h.titles.length);
  if(!srcs.length){
    box.innerHTML="<div style='margin-top:18px;padding-top:14px;border-top:1px solid var(--line);font-size:12px;color:var(--muted)'>"
      +"📝 <b style='color:var(--txt)'>Title translation</b> — translation fields appear here as soon as a clip in EDIT has at least one title "
      +"(<i>Titles · text overlays</i>). Dubbing doesn’t translate on-screen text — add it yourself.</div>";
    return;}
  const label=s=>String(s.name||s.clip||"").replace(/\.[^.]+$/,"");
  box.innerHTML="<div style='margin-top:18px;padding-top:14px;border-top:1px solid var(--line)'>"
    +"<div style='font-size:12px;color:var(--muted);margin-bottom:10px'>📝 <b style='color:var(--txt)'>Title translation</b> — dubbing doesn’t translate on-screen text. Enter copy for each language; empty field = uses EN.</div>"
    +srcs.map((s,si)=>{
      const list=s.titles;
      return "<div style='margin-bottom:14px;padding:10px;border:1px solid var(--line);border-radius:10px;background:var(--panel2)'>"
      +"<div style='font-size:12px;font-weight:700;margin-bottom:7px'>🎬 "+label(s).replace(/</g,"&lt;")+"</div>"
      +list.map((t,i)=>"<div style='margin-bottom:9px'>"
        +"<div style='font-size:11.5px;color:var(--accent2);margin-bottom:4px'>Title "+(i+1)+" · <span style='color:var(--muted)'>"
        +String(titleText(t,"en")||"—").replace(/</g,"&lt;").replace(/\n/g," / ")+"</span></div>"
        +langs.map(l=>"<div style='display:flex;gap:8px;align-items:center;margin:3px 0'>"
          +"<span style='flex:0 0 46px;font-size:11px;color:var(--muted)'>"+l.toUpperCase()+"</span>"
          +"<input data-ls='"+si+"' data-lt='"+i+"' data-ll='"+l+"' value=\""+String(t.texts[l]||"").replace(/"/g,"&quot;").replace(/\n/g," / ")
          +"\" placeholder='"+(l==="en"?"original text":"same as EN")+"' style='flex:1;font-size:12px'></div>").join("")
        +"</div>").join("")+"</div>";}).join("")
    +"</div>";
  box.querySelectorAll("[data-lt]").forEach(inp=>inp.oninput=()=>{
    const s=srcs[+inp.dataset.ls];if(!s||!s.titles)return;
    const t=s.titles[+inp.dataset.lt];if(!t)return;
    t.texts[inp.dataset.ll]=inp.value;
    // if that clip is the one open in EDIT, keep its working copy in step
    const openH=(activeHook>=0&&editPack[activeHook])?editPack[activeHook]:editingHook;
    if(openH&&openH.clip===s.clip){titles=JSON.parse(JSON.stringify(s.titles));if(typeof renderTitles==="function")renderTitles();}});
}


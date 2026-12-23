// ---------- ☰ render queue (2.6.0) ----------
// Every creative is its own job on the server (engine/render_queue.py). This file sends rows there, asks for
// news once a second while something renders, and shows it: on the rows, in the Matrix / Macro, in the dock.
// The board is NOT rebuilt on every tick (a drag, an open menu or a half-typed name would be lost): rows are
// patched in place, Matrix / Macro are redrawn only when a job changes its state and nobody is in the middle
// of something. `batchFinals` is always derived from the queue: the newest finished job of each creative.
var rq={jobs:[],atOnce:2,active:0,cores:0,tick:null,known:false,runN:0,batch:new Set(),open:false,hide:true,hideT:null,dirty:false,skew:0,measuring:false};
const rqSigs=new WeakMap();   // row → signature of what it would render now (refreshed when the board is drawn)
const rqActive=j=>j.status==="queued"||j.status==="running";
const rqEsc=t=>String(t==null?"":t).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/'/g,"&#39;").replace(/"/g,"&quot;");

function rqShared(){   // what every creative of the board gets on top of its own recipe
  return {music:musicTracks.length?{tracks:musicTracks.map(t=>({name:t.name,startSeg:t.startSeg,in:t.inSec,out:(t.dur&&t.outSec<t.dur-0.05)?t.outSec:1e6,volume:t.vol,duck:t.duck}))}:null,card:cardPayload()};}
function rqSig(rec,sh){const s=JSON.stringify([rec,sh]); return s.length+"-"+_crc32(s).toString(36);}
function rqSigNow(h){let s=""; try{s=rqSig(buildRecipes([h])[0],rqShared());}catch(_){} rqSigs.set(h,s); return s;}
// the row's latest job (a cancelled one doesn't count: the row is back to where it was)
function rqJob(h){const k=clipKey(h); let r=null; rq.jobs.forEach(j=>{if(j.file_id===fileId&&j.name===k&&j.status!=="cancelled")r=j;}); return r;}
function rqJobOn(h){const j=rqJob(h); return j&&rqActive(j)?j:null;}
function rqFinals(){batchFinals={}; rq.jobs.forEach(j=>{if(j.file_id!==fileId)return;
  if(j.status==="done")batchFinals[j.name]={name:j.name,url:j.url,file:j.file,sig:j.sig}; else if(rqActive(j))delete batchFinals[j.name];});}   // being re-rendered → the old file isn't offered

async function rqCall(path,body){const r=await fetch(API+"/api/queue"+path,body?{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body)}:{cache:"no-store"});
  const d=await r.json(); if(!r.ok)throw new Error((typeof d.detail==="string"&&d.detail)||"render queue: error "+r.status); return d;}
// 🎬 Render: all rows (null) or these
async function runBatch(only){
  if(!hooks.length){setStatus("Add hooks first.","err");return;}
  if(!fileId){setStatus("No session.","err");return;}
  const sh=rqShared(), recipes=buildRecipes(only||undefined), n=recipes.length;
  try{const d=await rqCall("/add",{file_id:fileId,items:recipes.map(r=>({recipe:r,sig:rqSig(r,sh)})),music:sh.music,card:sh.card});
    rq.hide=false; rqApply(d);
    rqSay("🎬 "+(n>1?n+" videos":"«"+recipes[0].name+"»")+" in the render queue. Keep editing: each file is ready to download as soon as it is done.","ok");
  }catch(e){setStatus("Render: "+e.message,"err");}}
async function rqCancel(ids){try{rqApply(await rqCall("/cancel",ids?{ids}:{}));}catch(e){setStatus("Cancel: "+e.message,"err");}}
async function rqRefresh(){if(SUB)return; try{rqApply(await rqCall(""));}catch(_){}}
function rqSay(m,c){if(!_lgT0)setStatus(m,c);}   // a busy step (transcribing…) owns the status line: don't close it for it

function rqApply(d){
  const was={}; rq.jobs.forEach(j=>was[j.id]=j.status); const first=!rq.known; rq.known=true;
  rq.jobs=d.jobs||[]; rq.atOnce=d.at_once; rq.active=d.active; rq.cores=d.cores; rq.skew=performance.now();
  const act=rq.jobs.filter(rqActive); if(act.length&&!rq.jobs.some(j=>rq.batch.has(j.id)&&rqActive(j)))rq.batch=new Set();
  act.forEach(j=>rq.batch.add(j.id)); if(act.length){rq.hide=false; clearTimeout(rq.hideT); rq.hideT=null;}
  const turned=rq.jobs.filter(j=>!first&&was[j.id]&&was[j.id]!==j.status), done=turned.filter(j=>j.status==="done"), bad=turned.filter(j=>j.status==="error");
  const changed=turned.length||rq.jobs.length!==Object.keys(was).length;
  rqFinals();
  if(done.length&&act.length)rqSay("✓ Ready: "+done.map(j=>"«"+rqEsc(j.name)+"» · "+fmtElapsed(j.secs*1000)).join(", "),"ok");
  if(bad.length)rqSay("⚠ «"+rqEsc(bad[0].name)+"»: "+rqEsc(rqErr(bad[0]))+(bad.length>1?" (+"+(bad.length-1)+" more)":""),"err");
  const L=d.last_run; if(L&&L.n!==rq.runN){rq.runN=L.n; lastRunStats=L; if($("opBox"))$("opBox").innerHTML=opBreakdownHTML();
    if(!first){setTimeout(libJoinFetch,300);   // bodies just got cached → ⚡
      const v=$("video"); if(!(v&&!v.paused&&!v.ended))chime("render");
      if(!bad.length)rqSay("🎬 "+L.creatives+" video"+(L.creatives>1?"s":"")+" ready in "+fmtElapsed(L.wall_seconds*1000)+(L.errors?" · "+L.errors+" failed":"")+".",L.errors?"err":"ok");}}
  if(changed||first)rq.dirty=true;
  rqPaint();
  if(rq.active&&!rq.tick)rq.tick=setInterval(rqTick,1000);
  if(!rq.active&&rq.tick){clearInterval(rq.tick); rq.tick=null;}
  if(!act.length&&!rq.hide&&!rq.hideT&&!rq.open&&!rq.jobs.some(j=>rq.batch.has(j.id)&&j.status==="error"))rq.hideT=setTimeout(()=>{rq.hide=true; rq.hideT=null; rqDock();},8000);}
let _rqBusy=false;
async function rqTick(){if(_rqBusy)return; _rqBusy=true; try{await rqRefresh();}finally{_rqBusy=false;}}
addEventListener("focus",()=>{if(!rq.tick)rqTick();});   // another tab may have sent something

function rqErr(j){const L=String(j.error||"failed").trim().split("\n").filter(x=>x.trim()); return /^ffmpeg failed/.test(L[0]||"")&&L.length>1?L[L.length-1]:(L[0]||"failed");}
function rqSecs(j){return fmtElapsed(1000*j.secs+(j.status==="running"?Math.min(3000,performance.now()-rq.skew):0));}
// the end of a row's header: where its render is, the file, the button
function rqRowHTML(h,i){
  const j=rqJob(h), fin=batchFinals[clipKey(h)], now=rqSigs.get(h)||"", ch=s=>!!(s&&now&&s!==now);
  const get=fin?"<a class='rdone' href='"+API+fin.url+"' download='"+rqEsc(fin.file)+"' title='Download "+rqEsc(fin.file)+"'>✓ ⬇</a>":"";
  if(j&&rqActive(j))return (j.status==="running"?"<span class='rqs run'><i class='rqspin'></i>rendering <b class='rqt' data-j='"+j.id+"'>"+rqSecs(j)+"</b></span>":"<span class='rqs'>in queue · #"+j.pos+"</span>")
    +(ch(j.sig)?"<button type='button' data-rr='"+i+"' title='The row was changed after it went to the queue. Click: render the new version instead'>⟳ Update</button>":"")
    +"<button type='button' class='ghost' data-rqx='"+j.id+"' title='Stop this render (the previous file stays)'>Cancel</button>";
  if(j&&j.status==="error")return "<span class='rqs err' data-rqe='"+j.id+"' title='"+rqEsc(j.error)+"'>⚠ failed</span>"+get+"<button type='button' data-rr='"+i+"' title='Render the row again, as it is now'>↻ Retry</button>";
  return get+(fin&&ch(fin.sig)?"<span class='rqs ch' title='The row was changed after this file was rendered. Re-render to get the changes in'>changed since</span>":"")
    +"<button type='button' data-rr='"+i+"' title='Render this creative only (the others keep theirs)'>"+(fin?"⟳ Re-render":"⟳ Render")+"</button>";}
// Matrix, column «Final videos»: a creative that is not ready
function rqTileHTML(h){const j=rqJob(h); if(!j)return "<span style='color:var(--muted)'>…</span>";
  if(j.status==="error")return "<span class='rqs err' data-rqe='"+j.id+"' title='"+rqEsc(j.error)+"'>⚠ failed</span><button type='button' class='rqmini' data-rr='"+hooks.indexOf(h)+"' title='Render the row again, as it is now'>↻</button>";
  return (j.status==="running"?"<span class='rqs run'><i class='rqspin'></i><b class='rqt' data-j='"+j.id+"'>"+rqSecs(j)+"</b></span>":"<span class='rqs'>#"+j.pos+"</span>")+"<button type='button' class='rqmini' data-rqx='"+j.id+"' title='Stop this render (the previous file stays)'>✕</button>";}
function rqDone(){return hooks.filter(h=>!macroIsLoc(h)&&batchFinals[clipKey(h)]).length;}
function rqMark(h){const j=rqJob(h); return j?(j.status==="error"?"⚠":(rqActive(j)?"⏳":"✓")):"";}   // Macro
// next to 🎬 Render all: how many at once · stop everything
function rqCtlHTML(){return "<span class='rqctl'>"+rqCtlIn()+"</span>";}
function rqCtlIn(){return "<button type='button' class='ghost' data-rqat='1' title='How many videos render at the same time. More is not always faster: it depends on the Mac'>"+(rq.measuring?"⏱ measuring…":rq.atOnce+" at once ▾")+"</button>"
  +(rq.active?"<button type='button' class='ghost' data-rqall='1' title='Stop everything that renders or waits (finished files stay)'>✕ Cancel all</button>":"");}

function rqBusyHands(){const a=document.activeElement; return !!(window._hDrag!=null||$("ctxm")||$("pickPop")||window._rqDown||(a&&$("batchStage")&&$("batchStage").contains(a)&&/^(TEXTAREA|INPUT|SELECT)$/.test(a.tagName)));}
addEventListener("pointerdown",()=>{window._rqDown=true;},true); addEventListener("blur",()=>{window._rqDown=false;}); ["pointerup","pointercancel","dragend"].forEach(e=>addEventListener(e,()=>{window._rqDown=false; if(rq.dirty)setTimeout(rqPaint,50);},true));
function rqSet(e,html){if(e._rq!==html){e._rq=html; e.innerHTML=html;}}
function rqPaint(){
  if(currentMode==="asm"&&!window._rqDown){
    if(asmView!=="matrix"||!rq.dirty){document.querySelectorAll("#batchStage .rqbox").forEach(b=>{const h=hooks[+b.dataset.rqb]; if(!h)return; const j=rqJob(h);
        const key=JSON.stringify([j&&[j.id,j.status,j.pos],batchFinals[clipKey(h)],rqSigs.get(h),b.dataset.rqb]); if(b._k===key)return; b._k=key; b.innerHTML=rqRowHTML(h,+b.dataset.rqb);});
      document.querySelectorAll("#batchStage .rqm").forEach(b=>{const h=hooks[+b.dataset.rqm]; if(h)b.textContent=rqMark(h);});   // Macro: a redraw would play its entrance again
      if($("mcDone"))$("mcDone").textContent=rqDone();
      if(asmView!=="matrix")rq.dirty=false;}
    else if(!rqBusyHands()){rq.dirty=false; renderBatchStage();}
    document.querySelectorAll(".rqctl").forEach(b=>rqSet(b,rqCtlIn()));}
  document.querySelectorAll(".rqt").forEach(t=>{const j=rq.jobs.find(x=>x.id===t.dataset.j); if(j)t.textContent=rqSecs(j);});
  rqDock();}

// the dock: the queue in one place, whatever tab is open
function rqDock(){
  setTimeout(rpDock,0); let D=$("rqDock"); const mine=rq.jobs.filter(j=>rq.batch.has(j.id)&&j.status!=="cancelled");
  if(rq.hide||!mine.length){if(D)D.classList.remove("show"); return;}
  if(!D){D=document.createElement("div"); D.id="rqDock"; D.innerHTML="<div class='rqlist'></div><div class='rqhead'><i class='rqspin'></i><span class='rqsum'></span><button type='button' class='rqtog'></button><button type='button' class='rqclose' title='Hide'>✕</button></div><div class='rqbar'><i></i></div>";
    document.body.appendChild(D); D.querySelector(".rqtog").onclick=()=>{rq.open=!rq.open; rqDock();}; D.querySelector(".rqclose").onclick=()=>{rq.hide=true; rq.open=false; rqDock();};}
  const n=s=>mine.filter(j=>j.status===s).length, R=n("running"), Q=n("queued"), K=n("done"), E=n("error");
  D.classList.add("show"); D.classList.toggle("open",rq.open); D.classList.toggle("idle",!(R+Q));
  D.querySelector(".rqsum").innerHTML=[R?"<b>"+R+"</b> rendering":"",Q?Q+" waiting":"",K?"<b class='ok'>"+K+"</b> ready":"",E?"<b class='bad'>"+E+"</b> failed":""].filter(Boolean).join(" · ");
  const t=D.querySelector(".rqtog"); t.textContent=rq.open?"▾":"▴"; t.title=rq.open?"Hide the list":"Show the list";
  D.querySelector(".rqclose").style.display=(R+Q)?"none":"";
  D.querySelector(".rqbar i").style.width=Math.round(100*(K+E)/mine.length)+"%";
  if(rq.open)rqSet(D.querySelector(".rqlist"),mine.map(j=>"<div class='rqrow "+j.status+"'><span class='rqn' title='"+rqEsc(j.name)+"'>"+rqEsc(j.name)+(j.file_id!==fileId?" <em>· other project</em>":"")+"</span>"
    +(j.status==="running"?"<b class='rqt' data-j='"+j.id+"'></b>":j.status==="queued"?"<span class='rqs'>#"+j.pos+"</span>":j.status==="error"?"<span class='rqs err' data-rqe='"+j.id+"' title='"+rqEsc(j.error)+"'>⚠ failed</span>":"<a class='rdone' href='"+API+j.url+"' download='"+rqEsc(j.file)+"' title='Download "+rqEsc(j.file)+"'>⬇</a>")
    +(rqActive(j)?"<button type='button' class='rqmini' data-rqx='"+j.id+"' title='Stop this render (the previous file stays)'>✕</button>":"")+"</div>").join("")
    +((R+Q)?"<button type='button' class='ghost rqstop' data-rqall='1' title='Stop everything that renders or waits (finished files stay)'>✕ Cancel all</button>":""));
  D.querySelectorAll(".rqt").forEach(t2=>{const j=rq.jobs.find(x=>x.id===t2.dataset.j); if(j)t2.textContent=rqSecs(j);});}

// one listener for every queue button, wherever it is drawn
document.addEventListener("click",ev=>{const b=ev.target.closest&&ev.target.closest("[data-rr],[data-rqx],[data-rqe],[data-rqall],[data-rqat]"); if(!b)return; const d=b.dataset;
  if(d.rr!=null){const h=hooks[+d.rr]; if(h)runBatch([h]);}
  else if(d.rqx)rqCancel([d.rqx]);
  else if(d.rqe){const j=rq.jobs.find(x=>x.id===d.rqe); if(j)setStatus("⚠ «"+rqEsc(j.name)+"»: "+rqEsc(String(j.error).slice(-600)),"err");}
  else if(d.rqall)rqCancel(null);
  else if(d.rqat&&!rq.measuring)ctxMenu(ev,[{head:"Videos at the same time"}].concat([1,2,3,4,5,6].map(n=>({label:(n===rq.atOnce?"● ":"")+n,on:()=>rqAtOnce(n)})))
    .concat(["-",{label:"⏱ Measure this Mac…",title:"Renders one of your hooks 1, 2, 3 and 4 at a time and picks the fastest. About a minute",on:rqMeasure}]));});
async function rqAtOnce(n){try{rqApply(await rqCall("/config",{at_once:n})); rqSay("🎬 "+n+" video"+(n>1?"s":"")+" at the same time.","ok");}catch(e){setStatus("Render queue: "+e.message,"err");}}
// ⏱ the real answer for THIS machine: the same hook with captions, 1 / 2 / 3 / 4 renders side by side
async function rqMeasure(){
  const h=hooks.find(x=>x.clip&&!x.mergedFrom); if(!h||!fileId){setStatus("Add a hook first.","err");return;}
  if(rq.active){setStatus("Renders are running. Measure when the queue is empty.","err");return;}
  rq.measuring=true; rqPaint(); const res=[];
  try{const one=async(c,rep)=>{const r=await fetch(API+"/api/benchmark",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({file_id:fileId,clip:h.clip,repeat:rep,concurrency:c})});
      const d=await r.json(); if(!r.ok)throw new Error(d.detail||"failed"); return d;};
    setStatus("⏱ Measuring: warming up…","",true); await one(1,1);
    for(const c of [1,2,3,4]){setStatus("⏱ Measuring: "+c+" at once…","",true); const d=await one(c,2); res.push([c,d.clips_per_min]);}
    const pick=rqPick(res); rqApply(await rqCall("/config",{at_once:pick}));
    setStatus("⏱ Videos per minute: "+res.map(([c,v])=>c+" at once: "+v).join(" · ")+". Set to <b>"+pick+" at once</b>.","ok");
  }catch(e){setStatus("Measure: "+e.message,"err");}
  rq.measuring=false; rqPaint();}
// the smallest number within 7 % of the best: the same speed, and the Mac stays free for editing
function rqPick(res){const best=Math.max(...res.map(r=>r[1])); return res.find(r=>r[1]>=best*0.93)[0];}

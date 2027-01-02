// ---------- ♪ Hook music (ElevenLabs): one bed for every hook, not one per shot ----------
let _hm={preset:"drama",track:null,presets:[]};
const HM_LABELS={drama:"Drama",action:"Action",epic:"Epic",sadness:"Sadness",uplifting:"Uplifting",suspense:"Suspense"};
async function hmInit(){ if(SUB)return;
  try{const r=await fetch(API+"/api/hookmusic/presets");const d=await r.json();_hm.presets=d.presets||[];}catch(_){_hm.presets=[];}
  const box=$("hmPresets"); if(!box)return;
  box.innerHTML=_hm.presets.map(p=>"<div class='chip"+(p.id===_hm.preset?" on":"")+"' data-mp='"+p.id+"'>"+(HM_LABELS[p.id]||p.id)+"</div>").join("");
  const cur=_hm.presets.find(p=>p.id===_hm.preset); if(cur&&$("hmPrompt")&&!$("hmPrompt").value)$("hmPrompt").value=cur.prompt;
  box.querySelectorAll("[data-mp]").forEach(c=>c.onclick=()=>{_hm.preset=c.dataset.mp;
    box.querySelectorAll("[data-mp]").forEach(x=>x.classList.toggle("on",x===c));
    const p=_hm.presets.find(x=>x.id===_hm.preset); if(p)$("hmPrompt").value=p.prompt;});
}
function hmHooks(){   // the hooks it goes under: the whole pack, or the one open clip
  if(editPack&&editPack.length)return editPack;
  const v=variants[activeVar]; return v&&v.clip?[v]:[];
}
function hmTargets(o){   // every object holding this hook's clip
  const v=variants[activeVar];
  if(v&&o.clip===v.clip)return rvTargets(o.clip);
  const set=new Set([o]);(hooks||[]).forEach(x=>{if(x.clip===o.clip)set.add(x);});(editPack||[]).forEach(x=>{if(x.clip===o.clip)set.add(x);});return [...set];
}
function hmTop(o){const s=o._rvFrom;return (s&&s.length&&s[s.length-1].kind==="music")?s[s.length-1]:null;}
function hmRefreshUndo(){const any=hmHooks().some(o=>hmTop(o));
  if($("hmUndo"))$("hmUndo").style.display=any?"":"none";}
const hmClean=o=>{if(o.mix&&o.mix.base)return o.mix.base;const t=hmTop(o);return t?t.clip:o.clip;};   // the hook BEFORE any music we laid
// where the music goes: the HOOK — trim In … the BODY ▸ boundary (the body already has its music),
// or trim Out when there's no boundary. null = the whole clip.
function hmZone(o){const tr=o.trim||null, b=(o.body!=null)?+o.body:null;
  const a=tr?+tr[0]:0, e=Math.min(tr?+tr[1]:Infinity, b!=null?b:Infinity);
  return (a>0||isFinite(e))?[a,isFinite(e)?e:1e9]:null;}
// Every Generate is a new TAKE (the model never gives the same thing twice): keep them all per
// hook, flip ◀ ▶ between them, ↻ re-rolls one hook only. Apply uses the take you're on.
// any generated track can go under any hook: a hook's pick is either one of its own takes or a
// track made for another hook (same scene, one vibe). Pool = every take of every hook.
function hmPool(){const out=[];hmHooks().forEach((o,hi)=>{const s=(_hm.tracks||{})[hmClean(o)];if(s)s.takes.forEach((t,ti)=>out.push({t,label:"Hook "+(hi+1)+" · take "+(ti+1)+" · "+t.preset+" · "+tc(t.length)}));});return out;}
function hmCur(o){const s=(_hm.tracks||{})[hmClean(o)];if(!s)return null;if(s.pick)return s.pick;return s.takes&&s.takes.length?s.takes[s.i]:null;}
async function hmGenerate(only){
  if(!editPack.length){try{await ensureSessionClip();}catch(e){setStatus("Hook music: "+e.message,"err");return;}}   // no Transcribe needed
  if(!fileId){setStatus("Hook music: load the video first.","err");return;}
  const all=hmHooks(), list=only?[only]:all; if(!list.length){setStatus("Hook music: no hooks.","err");return;}
  const fromVideo=$("hmFromVideo")?$("hmFromVideo").checked:true;
  const hooksReq=list.map(o=>({clip:hmClean(o),trim:hmZone(o)}));
  busyStart("♪ "+(fromVideo?"Analyzing video and writing":"Generating")+" music for "+list.length+" hook(s) ("+(HM_LABELS[_hm.preset]||"custom")+")…");$("hmGen").disabled=true;
  try{const r=await fetch(API+"/api/hookmusic/generate",{method:"POST",headers:{"Content-Type":"application/json"},
      body:JSON.stringify({file_id:fileId,preset:_hm.preset,prompt:$("hmPrompt").value||"",hooks:hooksReq,from_video:fromVideo,add_sfx:false})});
    const d=await r.json(); if(!r.ok)throw new Error(apiErr(r,d,"music failed"));
    _hm.tracks=_hm.tracks||{}; const errs=[], notes=new Set();
    (d.items||[]).forEach(it=>{if(it.error){errs.push(it.clip+": "+it.error);return;}
      it.preset=HM_LABELS[_hm.preset]||"custom"; if(it.note)notes.add(it.note);
      const slot=(_hm.tracks[it.clip]=_hm.tracks[it.clip]||{takes:[],i:0}); slot.takes.push(it); slot.i=slot.takes.length-1; slot.pick=null;});   // a fresh take for THIS hook becomes its pick
    _hm.track=true; hmRenderList();
    // a fresh take goes straight onto the ♪ Music lane of its hook (no separate Apply step)
    busyStart("♪ Placing on the timeline…");
    for(const o of list){const t=hmCur(o); if(t&&!errs.some(e=>e.startsWith(hmClean(o)+":"))){mixSetMusic(o,t);await mixRun(o);}}
    hmRenderList();
    busyDone("Timeline music");
    setStatus("♪ Music on the ♪ Music lane ("+(d.items.length-errs.length)+"/"+d.items.length+" hook(s), "+d.seconds+" s)."+(notes.size?" "+[...notes].join(" · "):"")+(errs.length?" Errors: "+errs.join(" · "):" Volume, 🔇 and ✕ — on the timeline; other versions — in the list on the left."),errs.length?"err":"ok");
  }catch(e){busyStop();setStatus("Hook music: "+e.message,"err");}
  $("hmGen").disabled=false; $("hmGen").textContent=Object.keys(_hm.tracks||{}).length?"↻ Regenerate for all hooks":"♪ Generate music";
}
// Rows per hook: which take is ON THE TIMELINE (select), ▶ hear the track alone, ↻ one more take.
// Picking another take swaps the ♪ Music lane at once — no Apply.
let _hmPlaying=null;   // {url, row}
function hmTakeLabel(o,t){const s=(_hm.tracks||{})[hmClean(o)];const k=s?s.takes.indexOf(t):-1;return (t.preset||"Music")+(k>=0?" · take "+(k+1):"");}
function hmRenderList(){
  const box=$("hmList"); if(!box)return;
  const list=hmHooks(), pool=hmPool();
  box.innerHTML=list.map((o,i)=>{const t=hmCur(o), on=!!(o.mix&&o.mix.music);
    const playing=_hmPlaying&&t&&_hmPlaying.url===t.url&&!$("hmAudio").paused;
    // off the timeline → «—» is selected, so picking ANY take (even the last one) puts it back
    const sel=pool.length?"<select data-hmsel='"+i+"' class='hmsel' title='Which track is on this hook’s timeline'>"
      +(on?"":"<option value='' selected>— not on the timeline —</option>")+pool.map((p,k)=>"<option value='"+k+"'"+(on&&t&&p.t===t?" selected":"")+">"+p.label+"</option>").join("")+"</select>":"";
    return "<div class='hmrow' data-hmrow='"+i+"'><div class='hmtop'><span class='hmname'><b>Hook "+(i+1)+"</b>"+(on?" · on timeline":(t?"":" · no track yet"))+"</span>"
      +(t?"<button type='button' class='tmini ticon' data-hmplay='"+i+"' title='Listen to the track solo'>"+(playing?"❚❚":"▶")+"</button>":"")
      +(t&&!on?"<button type='button' class='tmini' data-hmadd='"+i+"' title='Put this track back on the hook’s timeline'>＋ Timeline</button>":"")
      +(on?"<button type='button' class='tmini ticon' data-hmoff='"+i+"' title='Take the music off this hook’s timeline (the track stays here)'>✕</button>":"")
      +(t?"<button type='button' class='tmini ticon' data-hmdl='"+i+"' title='Download this track (mp3)'>⬇</button>":"")
      +"<button type='button' class='tmini ticon' data-hmre='"+i+"' title='Another version for this hook only'>↻</button></div>"
      +(sel?"<div style='margin-top:4px'>"+sel+"</div>":"")+"</div>";}).join("")
    // every generated take, whichever hook it was made for: listen · download · put on the open hook
    +(pool.length?"<details class='hmtakes'><summary style='font-size:11px;color:var(--muted);cursor:pointer;margin-top:4px'>All takes · "+pool.length+"</summary>"
      +pool.map((p,k)=>{const pl=_hmPlaying&&_hmPlaying.url===p.t.url&&!$("hmAudio").paused;
        return "<div class='hmtop' style='margin-top:4px'><span class='hmname' style='font-size:11px'>"+p.label+"</span>"
          +"<button type='button' class='tmini ticon' data-hmtplay='"+k+"' title='Listen to the track solo'>"+(pl?"❚❚":"▶")+"</button>"
          +"<button type='button' class='tmini ticon' data-hmtdl='"+k+"' title='Download this track (mp3)'>⬇</button>"
          +"<button type='button' class='tmini' data-hmtadd='"+k+"' title='Put this take on the timeline of the open hook'>＋ Here</button></div>";}).join("")+"</details>":"");
  $("hmTrack").style.display=Object.keys(_hm.tracks||{}).length?"block":"none";
}
function hmPlay(i){
  const a=$("hmAudio"), o=hmHooks()[i], t=o&&hmCur(o); if(!a||!t)return;
  if(_hmPlaying&&_hmPlaying.url===t.url&&!a.paused){a.pause();hmRenderList();return;}
  if(!_hmPlaying||_hmPlaying.url!==t.url)a.src=API+t.url;
  a.volume=0.8; _hmPlaying={url:t.url,row:i}; a.play().catch(()=>{}); hmRenderList();
}
(function wireHm(){
  const box=$("hmList"), a=$("hmAudio"); if(!box)return;
  box.addEventListener("change",async e=>{const s=e.target.closest&&e.target.closest("[data-hmsel]"); if(!s||s.value==="")return;
    const i=+s.dataset.hmsel, o=hmHooks()[i], p=hmPool()[+s.value]; if(!o||!p)return;
    const slot=(_hm.tracks[hmClean(o)]=_hm.tracks[hmClean(o)]||{takes:[],i:0}); slot.pick=p.t;
    if(a&&!a.paused)a.pause(); _hmPlaying=null;
    mixSetMusic(o,p.t); hmRenderList(); await mixRun(o);
    setStatus("♪ Hook "+(i+1)+" ← "+p.label+" — already on the timeline.","ok");});
  box.addEventListener("click",e=>{
    const t=e.target.closest&&e.target.closest("button"); if(!t)return;
    if(t.dataset.hmplay!=null){hmPlay(+t.dataset.hmplay);return;}
    if(t.dataset.hmre!=null){hmGenerate(hmHooks()[+t.dataset.hmre]);return;}
    const keepOpen=()=>{const d=box.querySelector(".hmtakes");return d&&d.open;};
    const putOn=async(o,tk,msg)=>{if(!o||!tk)return; const op=keepOpen(); const s2=(_hm.tracks[hmClean(o)]=_hm.tracks[hmClean(o)]||{takes:[],i:0}); s2.pick=tk;
      if(a&&!a.paused)a.pause(); _hmPlaying=null; mixSetMusic(o,tk); hmRenderList(); if(op){const d=box.querySelector(".hmtakes");if(d)d.open=true;}
      if(typeof drawLanes==="function")drawLanes(); await mixRun(o); setStatus(msg,"ok");};
    if(t.dataset.hmadd!=null){const i=+t.dataset.hmadd,o=hmHooks()[i]; putOn(o,hmCur(o),"♪ Hook "+(i+1)+": music is back on the timeline.");return;}
    if(t.dataset.hmoff!=null){const i=+t.dataset.hmoff,o=hmHooks()[i],m=o&&o.mix; if(!m||!m.music)return; m.music=null;
      if(typeof drawLanes==="function")drawLanes(); hmRenderList(); mixSoon(o,30); setStatus("♪ Hook "+(i+1)+": music off the timeline — the track stays here (＋ Timeline to put it back).","ok");return;}
    const fn=tk=>((tk.preset||"music")+"_"+(tk.name||tk.url.split("/").pop())).replace(/[^\w.\-]+/g,"_").replace(/_+/g,"_");
    const dl=tk=>{if(!tk)return; const n=fn(tk); dlUrl(tk.url,/\.(mp3|wav|m4a)$/i.test(n)?n:n+".mp3");};
    if(t.dataset.hmdl!=null){dl(hmCur(hmHooks()[+t.dataset.hmdl]));return;}
    const P=hmPool();
    if(t.dataset.hmtdl!=null){const p=P[+t.dataset.hmtdl]; dl(p&&p.t);return;}
    if(t.dataset.hmtplay!=null){const p=P[+t.dataset.hmtplay]; if(!p||!a)return; const op=keepOpen();
      if(_hmPlaying&&_hmPlaying.url===p.t.url&&!a.paused)a.pause(); else{if(!_hmPlaying||_hmPlaying.url!==p.t.url)a.src=API+p.t.url; a.volume=0.8; _hmPlaying={url:p.t.url,row:-1}; a.play().catch(()=>{});}
      hmRenderList(); if(op){const d=box.querySelector(".hmtakes");if(d)d.open=true;} return;}
    if(t.dataset.hmtadd!=null){const p=P[+t.dataset.hmtadd]; const L=hmHooks(); const o=(typeof mixHolder==="function"&&mixHolder())||L[0];
      const o2=L.includes(o)?o:(L.find(x=>x.clip===(o&&o.clip))||L[0]); putOn(o2,p&&p.t,"♪ "+(p?p.label:"")+" → on the open hook’s timeline.");return;}
  });
  if(a){a.addEventListener("ended",()=>{_hmPlaying=null;hmRenderList();});
    a.addEventListener("play",()=>{if(!video.paused)video.pause();});}
})();
if($("hmGen"))$("hmGen").onclick=()=>hmGenerate();
if($("hmPrompt"))addMic($("hmPrompt"));
hmInit();
// ---------- Auto: scene cuts + the Hook | Body boundary ----------
// Cuts are detected for every clip as soon as it lands in the session (a cheap decode of a
// 320-px copy); the body boundary is found by comparing the clips of the pack (one shared body,
// different hooks). Both can be switched OFF per designer (remembered in this browser) — then
// they run only from the ▾ menus. Double-click a yellow cut to remove it (L- / J-cuts).
function _pref(k,d){try{const v=localStorage.getItem(k);return v==null?d:v==="1";}catch(_){return d;}}
function _prefSet(k,v){try{localStorage.setItem(k,v?"1":"0");}catch(_){}}
const AUTO={cuts:_pref("cs_autoCuts",true),body:_pref("cs_autoBody",false)};   // body auto-detect OFF by default: a shared packshot was taken for the body   // auto-cuts OFF by default: on AI footage they were more noise than help
let _autoBusy=false;
function cutHolder(){return openHookRef()||variants[activeVar]||null;}
function autoStatus(t){const el=$("tbStatus");if(el)el.textContent=t||"";}
function setCutsFor(o,cuts){o.cuts=cuts;o._cutsDone=true;const v=variants[activeVar];
  if(v&&(v===o||v.clip===o.clip)){_syncCuts(cuts);updateCutsLabel();if(typeof scheduleExact==="function")scheduleExact();}}
async function cutsFor(o){
  const thr=$("cutSens")?+$("cutSens").value:0.3;
  const r=await fetch(API+"/api/detect_cuts",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({file_id:fileId,clip:o.clip,threshold:thr})});
  const d=await r.json(); if(!r.ok)throw new Error(d.detail||"detect failed"); return d.cuts||[];
}
const snapToCut=(t,cuts)=>{if(t==null)return t;let best=null;(cuts||[]).forEach(c=>{if(Math.abs(c-t)<=0.6&&(best==null||Math.abs(c-t)<Math.abs(best-t)))best=c;});return best!=null?+best.toFixed(3):t;};
async function runBody(force){
  if(editPack.length<2){if(force)setStatus("Body: comparison needs ≥2 clips in the pack. You can set it manually — Set body here.","");return;}
  autoStatus("◧ finding body…");
  const r=await fetch(API+"/api/detect_body",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({file_id:fileId,clips:editPack.map(h=>h.clip)})});
  const d=await r.json(); if(!r.ok)throw new Error(d.detail||"body failed");
  const items=d.items||{}; let found=0;
  editPack.forEach(h=>{if(h.bodyManual&&!force)return; const it=items[h.clip];
    h.body=it&&it.body!=null?snapToCut(it.body,h.cuts):null; h.bodyN=it?it.matched:0; h.bodyManual=false; if(h.body!=null)found++;});
  // a localization that matched nobody takes its EN project's boundary (same timeline)
  if(typeof packGroups==="function")packGroups().forEach(g=>{const p=editPack[g.idx[0]];g.idx.slice(1).forEach(i=>{const c=editPack[i];if(c.body==null&&p&&p.body!=null){c.body=p.body;c.bodyN=p.bodyN;}});});
  const v=variants[activeVar],h=openHookRef(); if(v&&h)v.body=h.body;
  if(force||found)setStatus(found?("◧ Body found in "+found+"/"+editPack.length+" clips"+(found<editPack.length?" · rest — Set body here":"")+"."):"◧ No shared body found — the clips have different endings. Set the boundary manually: Body ▾ → Set body here.",found?"ok":"");
}
async function autoAnalyze(what){
  if(_autoBusy)return; _autoBusy=true;
  try{
    if(!editPack.length){try{if(!(await ensureSessionClip()))return;}catch(_){return;}}
    const list=editPack.length?editPack.slice():[variants[activeVar]].filter(Boolean);
    if(what==="cuts"||(!what&&AUTO.cuts)){
      for(let i=0;i<list.length;i++){const o=list[i]; if(!what&&(o._cutsDone||(o.cuts&&o.cuts.length)))continue;
        autoStatus("✂ cuts "+(i+1)+"/"+list.length+"…");
        try{setCutsFor(o,await cutsFor(o));}catch(e){autoStatus("✂ "+e.message);}}
    }
    if(what==="body"||(!what&&AUTO.body&&editPack.length>=2))await runBody(what==="body");
  }catch(e){setStatus("Auto: "+e.message,"err");}
  finally{_autoBusy=false;autoStatus("");renderToolBtns();drawBodyMark();}
}
function renderToolBtns(){
  const o=cutHolder(), n=(variants[activeVar]&&variants[activeVar].cuts||[]).length;
  if($("tbCutsLbl"))$("tbCutsLbl").textContent="Cuts · "+n;
  if($("tbBodyLbl"))$("tbBodyLbl").textContent="Body · "+(o&&o.body!=null?tc(o.body):"—");
  if($("tbCuts"))$("tbCuts").classList.toggle("off",!AUTO.cuts);
  if($("tbBody"))$("tbBody").classList.toggle("off",!AUTO.body);
}
function drawBodyMark(){
  const o=cutHolder(), dur=video.duration||0, m=$("bodyMark"), z=$("bodyZone"); if(!m||!z)return;
  if(!o||o.body==null||!dur){m.style.display="none";z.style.display="none";renderToolBtns();return;}
  const l=Math.max(0,Math.min(100,o.body/dur*100));
  m.style.display="block";m.style.left=l+"%";z.style.display="block";z.style.left=l+"%";z.style.width=(100-l)+"%";
  const bs=bodyStyleOf(o); m.querySelector("b").textContent="BODY ▸"+(bs?" · "+bodyStyleName(bs):"");
  m.title="Hook | Body @ "+tc(o.body)+(o.bodyManual?" (manual)":o.bodyN?" · matches "+o.bodyN+" clip(s)":"")+" — drag to move · click — body caption style";
  renderToolBtns();
}
// ◧ captions RIGHT of BODY ▸ take the body style, LEFT keep the hook (current) style
function bodyStyleOf(o){const B=o&&o.voices&&o.voices.body; return (B&&B.on&&B.style)?B.style:"";}
function bodyStyleName(n){return n==="__plain"?"Plain":n;}
function bodyStyleSet(o,style){if(!o)return;
  o.voices=o.voices||{on:true,list:[],spans:[],fix:{},body:{on:false,style:""}}; o.voices.body=o.voices.body||{on:false,style:""};
  o.voices.body.style=style||""; o.voices.body.on=!!style;
  const v=variants[activeVar]; if(v&&o===cutHolder()&&v!==o)v.voices=o.voices;}
function bodyStylePop(){const o=cutHolder(), b=$("bodyMark").querySelector("b"); if(!o)return; const cur=bodyStyleOf(o), ck=x=>(x===cur?"✓ ":"　");
  const apply=st=>{bodyStyleSet(o,st); if(typeof voicesChanged==="function")voicesChanged(); drawBodyMark();
    setStatus(st?"◧ Captions after BODY ▸ — «"+bodyStyleName(st)+"», before — your current style (hook).":"◧ Body — same style as the hook.","ok");};
  const items=[{label:ck("")+"= Same as the hook",on:()=>apply("")},
    {label:ck("__plain")+"Aa Plain — my style without ⚡ Kinetic",title:"Hook — kinetic captions, body — regular captions in your style",on:()=>apply("__plain")},"-"];
  presetNames().forEach(n=>items.push({label:ck(n)+((savedStyles&&savedStyles[n]&&!(officialNames&&officialNames.has(n)))?"★ ":"")+n,on:()=>apply(n)}));
  if(editPack.length>1)items.push("-",{label:"⧉ This body style for ALL clips",title:"Same body style for all clips in the pack",on:()=>{const st=bodyStyleOf(o);
    editPack.forEach(h=>bodyStyleSet(h,st)); if(typeof voicesChanged==="function")voicesChanged(); drawBodyMark(); setStatus("◧ Body style «"+(st?bodyStyleName(st):"as hook")+"» — for all "+editPack.length+" clips.","ok");}});
  items.push("-",{label:"✕ Remove BODY ▸",on:()=>{setBody(null,true); if(typeof voicesChanged==="function")voicesChanged(); setStatus("◧ Body boundary removed.","ok");}});
  toolPop(b,items);}
function setBody(t,manual){const o=cutHolder(); if(!o)return; o.body=(t==null)?null:+t.toFixed(3); o.bodyManual=!!manual;
  const v=variants[activeVar],h=openHookRef(); if(v&&h){v.body=o.body;h.body=o.body;h.bodyManual=o.bodyManual;}
  drawBodyMark();}
(function wireBodyMark(){
  const m=$("bodyMark"); if(!m)return;
  m.querySelector("b").addEventListener("pointerdown",e=>{e.preventDefault();e.stopPropagation(); const x0=e.clientX; let moved=false;
    const move=ev=>{if(!moved&&Math.abs(ev.clientX-x0)<4)return; moved=true; const t=snapFrame(xToTime(ev.clientX));setBody(t,true);if(videoLoaded&&video.paused)video.currentTime=Math.min(t,(video.duration||t)-0.001);};
    const up=()=>{document.removeEventListener("pointermove",move);document.removeEventListener("pointerup",up);
      if(!moved){bodyStylePop();return;}   // a click (no drag) = pick the body's caption style
      const o=cutHolder(); if(o&&o.body!=null){setStatus("◧ Body from "+tc(o.body)+" (manual)."+(bodyStyleOf(o)?"":" Click BODY ▸ for a separate caption style for the body."),"ok"); if(typeof voicesChanged==="function"&&bodyStyleOf(o))voicesChanged();}};
    document.addEventListener("pointermove",move);document.addEventListener("pointerup",up);});
})();
function toolPop(btn,items){
  const old=$("tpop"); if(old){old.remove(); if(old._for===btn)return;}
  const p=document.createElement("div");p.id="tpop";p.className="tpop";p._for=btn;
  items.forEach(it=>{if(it==="-"){const s=document.createElement("div");s.className="tsep";p.appendChild(s);return;}
    if(it.check!=null){const l=document.createElement("label");l.innerHTML="<input type='checkbox'"+(it.check?" checked":"")+"> "+it.label;
      l.querySelector("input").onchange=e=>{it.on(e.target.checked);};p.appendChild(l);return;}
    const b=document.createElement("button");b.type="button";b.textContent=it.label;if(it.title)b.title=it.title;
    b.onclick=()=>{p.remove();it.on();};p.appendChild(b);});
  document.body.appendChild(p);
  const r=btn.getBoundingClientRect(); p.style.left=Math.min(r.left,innerWidth-p.offsetWidth-8)+"px"; p.style.top=(r.bottom+6)+"px";
  if(r.bottom+6+p.offsetHeight>innerHeight)p.style.top=(r.top-6-p.offsetHeight)+"px";
  setTimeout(()=>document.addEventListener("pointerdown",function off(e){if(!p.contains(e.target)&&e.target!==btn&&!btn.contains(e.target)){p.remove();document.removeEventListener("pointerdown",off);}}),0);
}
if($("tbCuts"))$("tbCuts").onclick=()=>toolPop($("tbCuts"),[
  {label:"↻ Detect cuts now",title:"Recalculate cuts for this clip",on:async()=>{const o=cutHolder();if(!o)return;
    try{await ensureSessionClip();autoStatus("✂ counting…");setCutsFor(o,await cutsFor(o));setStatus("✂ Cuts: "+(o.cuts||[]).length+". Double-click the marker to remove it.","ok");}catch(e){setStatus("Cuts: "+e.message,"err");}autoStatus("");renderToolBtns();}},
  {label:"↻ Detect for all clips",on:()=>{editPack.forEach(h=>h._cutsDone=false);autoAnalyze("cuts");}},
  {label:"✕ Clear cuts of this clip",on:()=>{clearCuts();renderToolBtns();}},
  "-",{label:"Auto-detect when clips load",check:AUTO.cuts,on:v=>{AUTO.cuts=v;_prefSet("cs_autoCuts",v);renderToolBtns();}}]);
// ◧ Body chip: no boundary yet → one click puts BODY ▸ at the playhead; with one → the menu
if($("tbBody"))$("tbBody").onclick=()=>{const o=cutHolder();
  if(o&&o.body==null&&videoLoaded){setBody(curFrame()/fps(),true); setStatus("◧ BODY ▸ at "+tc(curFrame()/fps())+" — drag the flag, click it — body caption style. Click Body — menu.","ok"); return;}
  toolPop($("tbBody"),[
  {label:"⇥ Set body here (playhead)",on:()=>{setBody(curFrame()/fps(),true);setStatus("◧ Body from "+tc(curFrame()/fps())+".","ok");}},
  {label:"↻ Detect body (compare the pack)",title:"Compare pack clips from the end: where the shared tail ends, the body begins",on:()=>autoAnalyze("body")},
  {label:"Aa Body captions style…",title:"Captions right of BODY ▸ get a separate style (e.g. hook ⚡ Kinetic, body regular)",on:()=>{const o=cutHolder(); if(!o||o.body==null){setStatus("Set BODY ▸ first (Set body here or drag the boundary).","err");return;} setTimeout(bodyStylePop,0);}},
  {label:"⧉ Same body for ALL clips (this time)",title:"Set this same boundary for all pack clips — when hooks have the same length",on:()=>{const o=cutHolder();
    if(!o||o.body==null){setStatus("Set a boundary on this clip first (Set body here or drag BODY ▸).","err");return;}
    editPack.forEach(h=>{h.body=o.body;h.bodyManual=true;}); drawBodyMark();
    setStatus("◧ Body from "+tc(o.body)+" — on all "+editPack.length+" clips.","ok");}},
  {label:"✕ No body (whole clip is the hook)",on:()=>{setBody(null,true);}},
  "-",{label:"Auto-detect when a pack loads",check:AUTO.body,on:v=>{AUTO.body=v;_prefSet("cs_autoBody",v);renderToolBtns();}}]);};
// ---------- 📁 Projects: save / open / autosave — a closed tab no longer loses the pack ----------
// State = plain data only. Blob URLs and history (↩ snapshots) are not saved: clips are re-served
// from the session folder, and History starts fresh after opening a project.
let _projName="", _projSavedKey="", _projTimer=null, _projBusy=false;
const PROJ_SKIP=new Set(["videoUrl","peaks","_rvFrom","_rdTo","_cutsDone","pick","_wordsBeforeCopy","_rowBusy"]);   // gen (✨ layer) is saved: base + pieces
function _projClean(o){return JSON.parse(JSON.stringify(o,(k,v)=>{
  if(PROJ_SKIP.has(k))return undefined;
  if(v instanceof Set||v instanceof Map)return undefined;
  return v;}));}
function projState(){
  saveActiveHook&&saveActiveHook();
  const pack=editPack.map(h=>_projClean(h));
  // a board hook that IS a pack hook is saved as a reference, so after opening they are one object again
  const board=hooks.map(h=>{const i=editPack.indexOf(h);return i>=0?{ref:i}:_projClean(h);});
  const v=variants[activeVar];
  return {pack,board,activeHook,packMode,ratio,currentMode,
    single:(!editPack.length&&v&&v.clip)?_projClean(Object.assign({},v,{words:realWords||v.words})):null,
    titles:_projClean(titles),bodyParts:_projClean(bodyParts),bodyEdits:_projClean(bodyEdits),cardCfg:_projClean(cardCfg),packAsset:($("packAsset")?$("packAsset").value:""),creativeNames:_projClean(creativeNames),
    musicTracks:_projClean(musicTracks),gone:[...goneClips],partFit,partLook:_projClean(partLook),
    hookMusic:_hm&&_hm.tracks?_projClean(_hm.tracks):null,
    style:readControls()};
}
function projDefaultName(){
  const h=editPack[0]; if(h&&h.jira&&h.jira.key)return h.jira.key+(editPack.length>1?" +"+(editPack.length-1):"");
  const c=(h&&h.clip)||(variants[activeVar]&&variants[activeVar].clip)||"Project";
  return String(c).replace(/^\d+_/,"").replace(/\.[^.]+$/,"").slice(0,60)+(editPack.length>1?" +"+(editPack.length-1):"");
}
function projHasWork(){return !!fileId&&(editPack.length>0||(typeof hooks!=="undefined"&&hooks.length>0)||!!(variants[activeVar]&&variants[activeVar].clip));}
async function projSave(manual){
  if(_projBusy)return; if(!projHasWork()){if(manual)setStatus("Nothing to save — upload a video first.","");return;}
  const st=projState(), key=JSON.stringify(st);
  if(!manual&&key===_projSavedKey){window._projDirty=false; if(window._saveChip)window._saveChip(); return;}   // nothing changed since the last save
  _projBusy=true;
  try{const r=await fetch(API+"/api/project/save",{method:"POST",headers:{"Content-Type":"application/json"},
      body:JSON.stringify({file_id:fileId,name:_projName||projDefaultName(),state:st})});
    if(!r.ok)throw new Error((await r.json()).detail||"save failed");
    _projSavedKey=key; if(!_projName)_projName=projDefaultName(); window._projSavedAt=Date.now(); window._projDirty=false; if(window._saveChip)window._saveChip();
    const el=$("projBtn"); if(el)el.title="Projects · saved "+new Date().toLocaleTimeString().slice(0,5);
    if(manual)setStatus("📁 Project «"+_projName+"» saved.","ok");
  }catch(e){if(manual)setStatus("Save project: "+e.message,"err");}
  _projBusy=false;
}
_projTimer=setInterval(()=>projSave(false),20000);   // autosave every 20 s when something changed
document.addEventListener("keydown",e=>{if((e.metaKey||e.ctrlKey)&&!e.shiftKey&&!e.altKey&&e.code==="KeyS"){e.preventDefault(); if(projHasWork())projSave(true);}},true);   // ⌘S
// 2.1.51 · close the tab → Assembler quits: ping while open, «bye» when the tab goes (the server
// waits 8 s — a reload pings again — and never quits while a render / localization is running)
(function tabLife(){
  const tab=Math.random().toString(36).slice(2,10);
  // 2.36.3 · the app was closed but its page is still open: say so (it looked like «no pictures of presets»), and go on when it is back
  let miss=0, tm=0; const bar=on=>{if(!!window._srvDown===on)return; window._srvDown=on; let b=$("srvBar"); if(on&&!b){b=document.createElement("div"); b.id="srvBar"; b.setAttribute("role","alert"); b.innerHTML="<b>Assembler has stopped.</b> Open the app again: your work is still on this page, do not close it."; document.body.append(b);} if(b)b.hidden=!on;
    if(!on){setStatus("Assembler is running again.","ok"); if(typeof spPump==="function"){spPump(); spSoon(50);}}};
  const ping=()=>{clearTimeout(tm); fetch(API+"/api/ping",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({tab})}).then(()=>{miss=0; bar(false);}).catch(()=>{if(window._restarting||window._srvQuit)return; if(++miss>1)bar(true); tm=setTimeout(ping,2000);});};
  ping(); setInterval(ping,10000);
  document.addEventListener("visibilitychange",()=>{if(!document.hidden)ping();});
  window.addEventListener("pagehide",()=>{ if(window._restarting)return; try{navigator.sendBeacon(API+"/api/bye",new Blob([JSON.stringify({tab})],{type:"application/json"}));}catch(_){} });
})();
window.addEventListener("beforeunload",()=>{try{if(projHasWork()){const st=projState();if(JSON.stringify(st)!==_projSavedKey)
  navigator.sendBeacon(API+"/api/project/save",new Blob([JSON.stringify({file_id:fileId,name:_projName||projDefaultName(),state:st})],{type:"application/json"}));}}catch(_){}});
async function projOpen(fid){
  const r=await fetch(API+"/api/project/"+encodeURIComponent(fid)); const d=await r.json();
  if(!r.ok){setStatus("Open project: "+(d.detail||"failed"),"err");return;}
  const st=d.state||{}, url=c=>API+"/clip/"+fid+"/"+encodeURIComponent(c);
  fileId=fid; _projName=d.name||""; videoFile=null;
  if(st.style)try{writeControls(st.style);}catch(_){}
  if(st.ratio&&typeof setRatio==="function")setRatio(st.ratio);
  titles=st.titles||[];
  editPack=(st.pack||[]).map(h=>Object.assign(h,{videoUrl:url(h.clip)}));
  hooks=(st.board||[]).map(b=>b&&b.ref!=null?editPack[b.ref]:Object.assign(b,{videoUrl:url(b.clip)})).filter(Boolean);
  bodyParts=st.bodyParts||[""]; creativeNames=st.creativeNames||{}; musicTracks=st.musicTracks||[]; bodyEdits=st.bodyEdits||[]; const cdOn=!!(st.cardCfg&&st.cardCfg.on); partFit=(!st.partLook&&cdOn)?"card":st.partFit||(st.ratio&&st.ratio!=="9:16"?"crop":"card");   // an older 16:9 project opens as it was: cut to fit
  goneClips.clear(); (st.gone||[]).forEach(c=>goneClips.add(c)); asmU.length=0; asmR.length=0; if(st.cardCfg)cardCfg=Object.assign({},cardCfg,st.cardCfg); partLook=st.partLook?Object.assign(partLookNew(),st.partLook):cdOn?partLookHook():partLookNew();   // the card was one for everything before 2.16: such a project keeps it
  setTimeout(()=>{try{cardView();cardUi();}catch(_){}},0);
  if(st.packAsset!=null&&$("packAsset")){const pa=$("packAsset"); if(![...pa.options].some(o=>o.value===st.packAsset)&&st.packAsset){const o=document.createElement("option");o.value=o.textContent=st.packAsset;pa.appendChild(o);} pa.value=st.packAsset;}
  if(st.hookMusic&&typeof _hm!=="undefined"){_hm.tracks=st.hookMusic;_hm.track=true;}
  packMode=st.packMode||"orig";
  _projSavedKey="";
  if(editPack.length){
    activeHook=-1; finishPack(editPack.length,Math.max(0,st.activeHook||0));
  }else if(st.single){
    const v=Object.assign({},st.single,{videoUrl:url(st.single.clip)}); variants={en:v}; activeVar="en";
    $("dropzone").style.display="none";video.hidden=false;canvas.hidden=false;
    video.src=v.videoUrl; video.onloadedmetadata=()=>{videoLoaded=true;if(typeof syncTrim==="function")syncTrim();updateEditButtons();};
    realWords=v.words||null; if(realWords){$("transcript").value=wordsToText(realWords);}
    if(typeof buildVarTabs==="function")buildVarTabs();
  }
  rqFinals(); rqRefresh();   // 2.6.0: this project's finished files (the queue lives in the server)
  if(typeof renderHookTiles==="function")renderHookTiles();
  if(typeof hmRenderList==="function")hmRenderList();
  if(st.currentMode&&st.currentMode!=="edit")setMode(st.currentMode);
  closeProjModal(); setStatus("📁 Opened «"+(_projName||fid)+"». (History ↩ starts over.)","ok");
  window._projSavedAt=(d.saved_at?d.saved_at*1000:Date.now()); setTimeout(()=>{window._projDirty=false; if(window._saveChip)window._saveChip();},800);
}
async function projDelete(fid,name){
  if(!confirm("Delete project «"+name+"»? Its files go to the Assembler trash and are deleted after 14 days."))return;
  await fetch(API+"/api/project/delete",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({file_id:fid})});
  if(fid===fileId)_projSavedKey="__deleted__";
  openProjModal();
}
function closeProjModal(){const m=$("projModal");if(m)m.remove();}
async function openProjModal(){
  closeProjModal();
  const m=document.createElement("div");m.id="projModal";m.className="modal-bg show";
  m.innerHTML="<div class='modal' style='width:560px'><div style='display:flex;align-items:center;margin-bottom:12px'><b style='font-size:15px'>📁 Projects</b>"
    +"<span id='projX' style='margin-left:auto;cursor:pointer;color:var(--muted);font-size:16px'>✕</span></div>"
    +(projHasWork()?"<div style='display:flex;gap:6px;margin-bottom:12px'><input id='projName' value=\""+String(_projName||projDefaultName()).replace(/"/g,"&quot;")+"\" style='flex:1' placeholder='Project name'>"
      +"<button class='primary' id='projSaveBtn'>💾 Save</button></div>":"")
    +"<div class='hint' style='margin:0 0 8px;display:flex;gap:8px;align-items:center'><span style='flex:1'>Projects save automatically every 20 s. Here — the latest, newest on top.</span><button type='button' class='tmini' id='projImpBtn' title='Open a .assembler.zip package (from a colleague or your own backup)'>📦 Import package…</button><input type='file' id='projImpFile' accept='.zip' style='display:none'></div>"
    +"<div id='projList' style='max-height:50vh;overflow:auto;font-size:12px'>…</div></div>";
  document.body.appendChild(m);
  m.onclick=e=>{if(e.target===m)closeProjModal();};
  $("projX").onclick=closeProjModal;
  if($("projImpBtn")){$("projImpBtn").onclick=()=>$("projImpFile").click(); $("projImpFile").onchange=e=>{const f=e.target.files[0]; if(f){closeProjModal(); projImport(f);}};}
  if($("projSaveBtn"))$("projSaveBtn").onclick=async()=>{_projName=$("projName").value.trim()||projDefaultName();await projSave(true);openProjModal();};
  try{const d=await (await fetch(API+"/api/projects")).json(); const esc=t=>String(t==null?"":t).replace(/&/g,"&amp;").replace(/</g,"&lt;");
    const rows=(d.projects||[]).map(p=>"<div style='display:flex;gap:8px;align-items:center;padding:7px 4px;border-bottom:1px solid var(--line)'>"
      +"<div style='flex:1;min-width:0'><b style='color:var(--txt)'>"+esc(p.name)+"</b>"+(p.file_id===fileId?" <span style='color:var(--ok)'>· open</span>":"")
      +"<div style='color:var(--muted);font-size:11px'>"+new Date((p.saved_at||0)*1000).toLocaleString()+" · "+p.clips+" clip(s) · "+p.mb+" MB</div></div>"
      +"<button class='tmini ticon' data-pren='"+esc(p.file_id)+"' data-pname='"+esc(p.name)+"' title='Rename'>✎</button>"
      +"<button class='tmini' data-popen='"+esc(p.file_id)+"'>Open</button>"
      +"<button class='tmini ticon' data-pdel='"+esc(p.file_id)+"' data-pname='"+esc(p.name)+"' title='Delete'>🗑</button></div>").join("");
    $("projList").innerHTML=rows||"<div style='color:var(--muted)'>No saved projects yet.</div>";
    try{const t=await (await fetch(API+"/api/projects?trash=1")).json(); const del=(t.projects||[]);   // 🗑 deleted, still restorable
      if(del.length){const box=document.createElement("div"); box.style.cssText="margin-top:12px;padding-top:8px;border-top:1px dashed var(--line)";
        box.innerHTML="<div style='font-size:11px;color:var(--muted);margin-bottom:4px'>🗑 Deleted — still restorable (removed 14 days after deletion)</div>"
          +del.map(p=>"<div style='display:flex;gap:8px;align-items:center;padding:5px 4px;opacity:.85'><span style='flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap'>"+esc(p.name||p.file_id)+"</span>"
            +"<span style='color:var(--muted);font-size:11px'>"+(p.deleted_at?new Date(p.deleted_at*1000).toLocaleDateString():"")+"</span><button type='button' class='tmini' data-prest='"+esc(p.file_id)+"'>↩ Restore</button></div>").join("");
        $("projList").appendChild(box);
        box.querySelectorAll("[data-prest]").forEach(b=>b.onclick=async()=>{try{const r=await fetch(API+"/api/project/restore",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({file_id:b.dataset.prest})});
          const dd=await r.json(); if(!r.ok)throw new Error(dd.detail||"restore failed"); setStatus("↩ Project restored — it’s back in the list.","ok"); openProjModal();}catch(e){setStatus("Restore: "+e.message,"err");}});}}catch(_){}
    $("projList").querySelectorAll("[data-popen]").forEach(b=>b.onclick=()=>projOpen(b.dataset.popen));
    $("projList").querySelectorAll("[data-pren]").forEach(b=>b.onclick=async()=>{const nm=(prompt("Project name:",b.dataset.pname||"")||"").trim(); if(!nm)return;
      try{const r=await fetch(API+"/api/project/rename",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({file_id:b.dataset.pren,name:nm})}); const d=await r.json(); if(!r.ok)throw new Error(d.detail||"rename failed");
        if(b.dataset.pren===fileId)_projName=nm; setStatus("✎ Project renamed: «"+nm+"».","ok"); openProjModal();}catch(e){setStatus("Rename: "+e.message,"err");}});
    $("projList").querySelectorAll("[data-pdel]").forEach(b=>b.onclick=()=>projDelete(b.dataset.pdel,b.dataset.pname));
    $("projList").querySelectorAll("[data-pdel]").forEach(b=>{const k=document.createElement("button"); k.type="button"; k.className=b.className||"tmini"; k.textContent="📦"; k.title="Download project package (.zip)"; k.onclick=()=>projPackage(b.dataset.pdel); b.parentElement.insertBefore(k,b);});
  }catch(e){$("projList").textContent="Couldn’t read the list: "+e.message;}
}
if($("projBtn"))$("projBtn").onclick=openProjModal;
if($("dzProjects"))$("dzProjects").onclick=e=>{e.stopPropagation();openProjModal();};
// ⇄ setup import (export is a plain download link)
if($("setupImport"))$("setupImport").onclick=()=>$("setupFile").click();
if($("setupFile"))$("setupFile").onchange=async e=>{const f=e.target.files[0]; if(!f)return;
  if(!confirm("Import «"+f.name+"»? Current keys, presets and rules with the same names will be replaced (copies kept as *.before_import)."))return;
  const fd=new FormData();fd.append("file",f);
  try{const r=await fetch(API+"/api/setup/import",{method:"POST",body:fd});const d=await r.json();if(!r.ok)throw new Error(d.detail||"import failed");
    setStatus("⬆ Restored: "+(d.restored.join(", ")||"nothing")+(d.restart?". Restart Assembler to load the keys.":"."),"ok");
    if(typeof loadSettings==="function")loadSettings();}catch(err){setStatus("Import setup: "+err.message,"err");}
  e.target.value="";};
// Keep the video ON SCREEN: the controls under it (transport, timeline, Cuts/Body, Apply to, Cut,
// History, status) grew over time and pushed the preview column past the window — the whole
// centre scrolled and the video slid away. Measure them and give the video exactly what's left.
// ⛶ 2.2.45 · full-screen preview: the page dims and blurs, the viewport is scaled up to the screen height
// (a transform — the same video, canvas, exact frame and overlays, so preview = render keeps holding)
function pvFull(on){const vp=$("viewport"); if(!vp)return; if(on==null)on=!document.body.classList.contains("pvfull");
  if(on&&!videoLoaded){setStatus("Open a clip first.","err");return;}
  let bd=$("pvBack"); if(!bd){bd=document.createElement("div"); bd.id="pvBack"; bd.title="Click — close the full-screen preview"; bd.onclick=()=>pvFull(false); document.body.appendChild(bd);}
  document.body.classList.toggle("pvfull",on); if($("fullToggle"))$("fullToggle").classList.toggle("on",on);
  vp.style.transform=""; if(!on){vp.style.transformOrigin=""; return;}
  const r=vp.getBoundingClientRect(), k=Math.max(1,Math.min((innerHeight-48)/r.height,(innerWidth-48)/r.width));
  vp.style.transformOrigin="0 0"; vp.style.transform="translate("+Math.round(innerWidth/2-r.width*k/2-r.left)+"px,"+Math.round(innerHeight/2-r.height*k/2-r.top)+"px) scale("+k.toFixed(4)+")";}
if($("fullToggle"))$("fullToggle").onclick=()=>pvFull();
document.addEventListener("keydown",e=>{const t=e.target, typing=t&&(t.tagName==="INPUT"||t.tagName==="TEXTAREA"||t.tagName==="SELECT"||t.isContentEditable);
  if(e.key==="Escape"&&document.body.classList.contains("pvfull")){e.preventDefault(); pvFull(false); return;}
  if(!typing&&!e.metaKey&&!e.ctrlKey&&!e.altKey&&(e.key==="f"||e.key==="F")&&currentMode==="edit"&&videoLoaded){e.preventDefault(); pvFull();}});
addEventListener("resize",()=>{if(document.body.classList.contains("pvfull")){pvFull(false); pvFull(true);}});
// ⚡ 2.2.48 · Kinetic on → the Style groups Kinetic doesn't use are dimmed (still open-able); what works
// with it (Scrim, Kinetic, Characters, Accent, Animation) stays bright
const KIN_OFF=["grpBaseText","Stroke","Shadow / glow","Plate (text background)","Gradients","Karaoke (word highlight)"];
function kinDim(){const on=!!($("lyrOn")&&$("lyrOn").checked); document.body.classList.toggle("kinpanel",on);
  document.querySelectorAll("details.grp").forEach(d=>{if(d._kd!=null)return; const sm=d.querySelector(":scope>summary"); const ts=sm?[...sm.querySelectorAll("span")].map(x=>x.textContent.trim()):[];
    d._kd=(KIN_OFF.includes(d.id)||ts.some(t=>KIN_OFF.includes(t)))?1:0; if(d._kd){d.dataset.kin="off"; if(sm&&!sm.querySelector(".kinno")){const n=document.createElement("span"); n.className="kinno"; n.textContent="not in Kinetic"; n.title="Kinetic captions use their own fonts, colours, outline and shadow (⚡ Kinetic). These settings apply to plain captions."; const ch=sm.querySelector(".hdrsw,.chev"); sm.insertBefore(n,ch||null);}}});}
setInterval(kinDim,600); setTimeout(kinDim,500);
function fitVideo(){
  const col=$("previewCol"), vp=$("viewport"); if(!col||!vp)return;
  let ctl=0;
  ["transport","trimRow","status","varTabs"].forEach(id=>{const e=$(id); if(e&&e.offsetParent!==null){const r=e.getBoundingClientRect(); ctl+=r.height+12;}});
  // 2.27.2 (Val: everything jumps between 9:16, 1:1 and 16:9) · the row is as tall as a vertical clip needs and the Projects strip has its own
  // fixed place under the header. 2.28.1: the side panels stand next to the picture of THIS clip (a 9:16 one stood alone in a 16:9 gap)
  {const pk=editPack.length>1, d=DIMS[ratio]||[1080,1920]; document.body.classList.toggle("pack2",pk); if(pk)ctl+=62;
    const own=videoLoaded&&video.videoWidth>0&&video.videoHeight>0&&!vp.classList.contains("cardv"), par=(own?video.videoWidth/video.videoHeight:d[0]/d[1]).toFixed(4);   /* 2.37.0: a 3:2 clip in a 16:9 frame too */
     if(fitVideo._par!==par){fitVideo._par=par; document.documentElement.style.setProperty("--par",par); if(window._saveFollow)window._saveFollow();}}
  const strip=$("filmstrip"), extra=58+36+30+(document.querySelector(".tut-wrap")?0:0);   // header + stage padding + breathing room
  const v=Math.round(ctl+extra+(fitVideo._corr||0));
  if(Math.abs((fitVideo._v||0)-v)>2){fitVideo._v=v;document.documentElement.style.setProperty("--ctlh",v+"px");}
  // the estimate above misses things (lanes, stickers, browser zoom) → measure: if the stage still
  // scrolls, shrink the video by exactly the overflow. No scrollbar in the editor, ever.
  clearTimeout(fitVideo._t); fitVideo._t=setTimeout(()=>{const st=document.querySelector(".stage"); if(!st||!videoLoaded||!(video.videoHeight>0))return;
    const kids=[...st.children].filter(e=>e.offsetParent!==null&&getComputedStyle(e).position!=="absolute"&&getComputedStyle(e).position!=="fixed"); if(!kids.length)return;
    const bottom=Math.max(...kids.map(e=>e.getBoundingClientRect().bottom)), pad=parseFloat(getComputedStyle(st).paddingBottom)||0;
    const over=Math.round(bottom+pad-st.getBoundingClientRect().bottom), c=fitVideo._corr||0;
    // only ever shrinks (a window resize starts over): giving room back made it flip between two sizes — the 100% «double image» flicker
    let n=c; if(over>1)n=Math.min(600,c+over+2);
    if(n!==c){fitVideo._corr=n; fitVideo._v=0; fitVideo();}},250);
  const dk=$("trimRow"), dh=(dk&&dk.offsetParent!==null)?Math.round(dk.getBoundingClientRect().height+12):0;
  if(Math.abs((fitVideo._d||0)-dh)>2){fitVideo._d=dh;document.documentElement.style.setProperty("--dockh",dh+"px");}
}
if(window.ResizeObserver){const ro=new ResizeObserver(()=>fitVideo());["transport","trimRow","status"].forEach(id=>{if($(id))ro.observe($(id));});}
window.addEventListener("resize",()=>{fitVideo._corr=0; fitVideo._v=0; fitVideo();});

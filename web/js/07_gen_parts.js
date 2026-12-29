// ---------- ✨ Seedance 2.5 via WaveSpeed: regenerate the open clip from a prompt ----------
// Takes minutes, so it runs as a job on the server; you keep working (even on other clips). The
// result replaces THAT clip in place (same size, fps, length; the original audio by default), with
// ↩ in History. Sound lanes (music / SFX) stay and are re-mixed on top.
const RG_RATES={"480p":0.11,"720p":0.22,"1080p":0.55};
const rgCost=(d,res)=>+(2*Math.max(4,Math.min(30,d||0))*(RG_RATES[res]||0.22)).toFixed(2);
let _rgJobs=[], _rgTimer=null, _rgBal=null, _rgLast=null;   // _rgLast: the panel keeps your prompt + references between opens
function rgOpen(){if(!videoLoaded){setStatus("Open a clip first.","err");return;}
  const prev=(_rgLast||{});
  laneSelect({kind:"regen",text:prev.text||"",res:prev.res||"720p",keep:prev.keep===true,refs:prev.refs||[]});   // default OFF: Seedance changes the sound AND the picture
  fetch(API+"/api/wavespeed/status").then(r=>r.json()).then(d=>{_rgBal=d;if(_laneSel&&_laneSel.kind==="regen"){const b=$("rgBal");if(b)b.textContent=d.ok?("balance $"+(+d.balance).toFixed(2)):("⚠ "+(d.error==="not set"?"no WaveSpeed key (⚙ Settings)":d.error));}}).catch(()=>{});}
function rgRender(ed,s){
  _rgLast=s;
  const esc=x=>String(x==null?"":x).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/"/g,"&quot;");
  const dur=video.duration||0, a=pf($("trimIn").value,0), b=pf($("trimOut").value,dur)||dur, zone=(a>0.05||b<dur-0.05);
  const cost=rgCost(dur,s.res), long=dur>30.05;
  ed.innerHTML="<b>✨ Seedance 2.5</b> · whole clip "+tc(dur)+(long?" <span style='color:#ff8a7a'>— longer than 30 s: first use ⧉ New part</span>":"")
    +"<textarea id='rgTxt' placeholder='Replace the red car with a black motorcycle. Keep everything else exactly the same.'>"+esc(s.text)+"</textarea>"
    +(zone?"<button type='button' class='tmini' id='rgZone' title='Limit the change to the In–Out area (Seedance understands timecodes in the prompt)'>+ From "+a.toFixed(1)+"–"+b.toFixed(1)+"s</button>":"")
    +"<div class='rgRefs' style='flex-basis:100%;display:flex;gap:6px;flex-wrap:wrap;align-items:center'>"
      +(s.refs||[]).map((r,i)=>"<span style='display:inline-flex;align-items:center;gap:4px;border:1px solid #3a3e4a;border-radius:7px;padding:2px 5px 2px 2px;background:#111319'><img src='"+r.thumb+"' style='width:28px;height:28px;object-fit:cover;border-radius:5px'>"
        +"<b data-rgins='"+(i+1)+"' style='cursor:pointer;font-size:11px' title='Insert into prompt'>@Image "+(i+1)+"</b><span data-rgdel='"+i+"' style='cursor:pointer;color:var(--muted)'>✕</span></span>").join("")
      +"<label class='tmini' style='cursor:pointer;border-radius:6px'>＋ Reference image<input type='file' id='rgRefIn' accept='image/*' multiple hidden></label>"
      +"<span class='lhint' style='flex-basis:auto'>For example: «Replace the woman with the person in @Image 1, keep pose and motion».</span></div>"
    +"<select id='rgRes' title='Generation resolution (the result is fitted to the clip size anyway)'>"+["480p","720p","1080p"].map(r=>"<option"+(r===s.res?" selected":"")+">"+r+"</option>").join("")+"</select>"
    +"<label title='OFF (default) — Seedance changes both sound and picture (says the new words itself). ON — the clip’s sound stays as is, only the picture changes'><input type='checkbox' id='rgKeep'"+(s.keep?" checked":"")+">Keep original audio</label>"
    +"<span>≈ <b>$"+cost.toFixed(2)+"</b> · <span id='rgBal'>"+(_rgBal?(_rgBal.ok?"balance $"+(+_rgBal.balance).toFixed(2):"⚠ "+_rgBal.error):"")+"</span></span>"
    +"<button type='button' class='primary' id='rgGo' style='font-size:11px;padding:5px 12px'"+(long?" disabled":"")+">✨ Regenerate</button><button type='button' class='ghost' id='rgX' style='font-size:11px'>✕</button>"
    +"<span class='lhint'>What to change and what to keep: «Change only the sunglasses to eyeglasses, keep everything else exactly the same». Time range — «From 2–4s, …». Takes ~5–7 min, you can keep working; the result replaces this clip, ↩ in History. Price: (input + output) × "+(RG_RATES[s.res]||0.22)+" $/s, minimum 4 s.</span>";
  ed.style.display="flex";
  $("rgTxt").oninput=e=>{s.text=e.target.value;}; addMic($("rgTxt"));
  $("rgRes").onchange=e=>{s.res=e.target.value;rgRender(ed,s);};
  $("rgKeep").onchange=e=>{s.keep=e.target.checked;};
  if($("rgZone"))$("rgZone").onclick=()=>{s.text="From "+a.toFixed(1)+"–"+b.toFixed(1)+"s, "+(s.text||"");rgRender(ed,s);};
  $("rgX").onclick=()=>{_laneSel=null;drawLanes();};
  $("rgGo").onclick=()=>rgStart(s);
  ed.querySelectorAll("[data-rgins]").forEach(b=>b.onclick=()=>{s.text=((s.text||"").trim()+" @Image "+b.dataset.rgins).trim();rgRender(ed,s);});
  ed.querySelectorAll("[data-rgdel]").forEach(b=>b.onclick=()=>{s.refs.splice(+b.dataset.rgdel,1);rgRender(ed,s);});
  $("rgRefIn").onchange=async e=>{const fs=[...e.target.files]; if(!fs.length)return;
    try{await ensureSessionClip();}catch(er){setStatus("Seedance: "+er.message,"err");return;}
    s.refs=s.refs||[];
    for(const f of fs){if(s.refs.length>=30)break;
      const nm="ref_"+Date.now().toString(36)+"_"+(f.name||"img.png").replace(/[^\w.\-]+/g,"_");
      const fd=new FormData();fd.append("file",new File([f],nm,{type:f.type}));fd.append("file_id",fileId||"");
      try{const r=await fetch(API+"/api/upload_clip",{method:"POST",body:fd});const d=await r.json();if(!r.ok)throw new Error(d.detail||"upload failed");
        s.refs.push({name:d.name,thumb:URL.createObjectURL(f)});}catch(er){setStatus("Reference: "+er.message,"err");}}
    rgRender(ed,s);};
}
async function rgStart(s){
  const txt=(s.text||"").trim(); if(!txt){setStatus("✨ Describe what to change in the frame.","err");return;}
  try{await ensureSessionClip();}catch(e){setStatus("Seedance: "+e.message,"err");return;}
  const o=mixHolder(); if(!o)return;
  const src=(o.mix&&o.mix.base)||o.clip, cost=rgCost(video.duration||0,s.res);
  if(!confirm("Seedance 2.5 · "+s.res+" · ≈ $"+cost.toFixed(2)+" from the WaveSpeed balance.\n\n«"+txt+"»\n\nRun it?"))return;
  try{const r=await fetch(API+"/api/regen/start",{method:"POST",headers:{"Content-Type":"application/json"},
      body:JSON.stringify({file_id:fileId,clip:src,prompt:txt,resolution:s.res,keep_audio:!!s.keep,refs:(s.refs||[]).map(r=>r.name)})});
    const d=await r.json(); if(!r.ok)throw new Error(apiErr(r,d,"seedance failed"));
    _rgJobs.push({job:d.job,o,src,prompt:txt,cost:d.cost});
    _laneSel=null; drawLanes(); rgPoll();
    setStatus("✨ Seedance started (≈ $"+d.cost.toFixed(2)+"). This takes a few minutes — keep working, the result will replace this clip automatically.","ok");
  }catch(e){setStatus("Seedance: "+e.message,"err");}
}
// Auto SFX (video → foley) is PARKED: on real hooks it added stray voices, too loud, low quality.
// The code stays; switch it back on with localStorage cs_foley=1 (or flip FOLEY_ON) to try another model.
const FOLEY_ON=(()=>{try{return localStorage.getItem("cs_foley")==="1";}catch(_){return false;}})();
// 🎙 Dictation for every prompt field: speak in any language → English text (local Whisper,
// translate task — free, no key). Click 🎙 to start, click again (■) to stop; the English lands
// at the end of the field. One recording at a time; auto-stops after 60 s.
let _dict=null;   // {rec, chunks, id, btn, timer}
function addMic(el){
  if(!el||!el.id||el.dataset.mic)return; el.dataset.mic="1";
  const b=document.createElement("button"); b.type="button"; b.className="tmini micbtn"; b.dataset.micFor=el.id;
  b.title="Dictate in any language — it’s inserted in English"; b.textContent="🎙";
  b.onclick=e=>{e.preventDefault();e.stopPropagation(); if(_dict&&_dict.rec&&_dict.rec.state==="recording")dictStop(); else dictStart(el.id,b);};
  el.insertAdjacentElement("afterend",b);
  if(_dict&&_dict.id===el.id&&_dict.rec&&_dict.rec.state==="recording"){b.classList.add("rec");b.textContent="■";}
}
async function dictStart(id,btn){
  if(!navigator.mediaDevices||!window.MediaRecorder){setStatus("🎙 This browser can’t record from the microphone.","err");return;}
  let stream; try{stream=await navigator.mediaDevices.getUserMedia({audio:true});}
  catch(e){setStatus("🎙 No microphone access — allow it for this page in your browser.","err");return;}
  const MR=window.MediaRecorder, rec=new MR(stream), chunks=[];
  rec.ondataavailable=e=>{if(e.data&&e.data.size)chunks.push(e.data);};
  rec.onstop=()=>{stream.getTracks().forEach(t=>t.stop()); dictSend(id,new Blob(chunks,{type:rec.mimeType||"audio/webm"}));};
  _dict={rec,chunks,id,timer:setTimeout(()=>dictStop(),60000)};
  rec.start();
  document.querySelectorAll(".micbtn[data-mic-for='"+id+"']").forEach(x=>{x.classList.add("rec");x.textContent="■";});
  setStatus("🎙 Listening… speak in any language, then ■.","",true);
}
function dictStop(){if(!_dict)return; clearTimeout(_dict.timer); try{_dict.rec.stop();}catch(_){}}
async function dictSend(id,blob){
  document.querySelectorAll(".micbtn").forEach(x=>{x.classList.remove("rec");x.textContent="🎙";});
  _dict=null; if(!blob.size){setStatus("🎙 Nothing was recorded.","err");return;}
  setStatus("🎙 Translating to English…","",true);
  try{const fd=new FormData(); fd.append("file",blob,"dictation"+(blob.type.includes("ogg")?".ogg":blob.type.includes("mp4")?".m4a":".webm"));
    const r=await fetch(API+"/api/dictate",{method:"POST",body:fd}); const d=await r.json(); if(!r.ok)throw new Error(d.detail||"failed");
    const el=$(id); if(!el){setStatus("🎙 «"+d.text+"» — the field is already closed, copy from here.","ok");return;}
    el.value=((el.value||"").trim()?(el.value.trim()+" "):"")+d.text;
    el.dispatchEvent(new Event("input",{bubbles:true})); try{el.focus();}catch(_){}
    setStatus("🎙 "+(d.language&&d.language!=="en"?("("+d.language.toUpperCase()+" → EN"+(d.via==="whisper"?", offline Whisper":"")+") "):"")+"«"+d.text+"»"+(d.original&&d.original!==d.text?" · was: «"+d.original+"»":""),"ok");
  }catch(e){setStatus("🎙 "+e.message,"err");}
}
// 🔊 Auto SFX for a piece: HunyuanVideo-Foley (WaveSpeed) watches that part and writes the sounds
// synced to the action (door, steps, sofa, curtains…) as ONE block on the SFX lane. ~$0.05.
function fyRender(ed,s){
  const esc=x=>String(x==null?"":x).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/"/g,"&quot;");
  const len=s.b-s.a, long=len>30.5;
  ed.innerHTML="🔊 <b>Auto SFX</b> · "+tc(s.a)+"–"+tc(s.b)+" ("+len.toFixed(1)+" s)"+(long?" <span style='color:#ff8a7a'>— up to 30 s at a time</span>":"")
    +"<input type='text' id='fyTxt' placeholder='optional: door opens, woman sits on a sofa, curtains slide open' value='"+esc(s.text||"")+"'>"
    +"<span>≈ <b>$0.05</b></span><button type='button' class='primary' id='fyGo' style='font-size:11px;padding:5px 12px'"+(long?" disabled":"")+">✨ Generate</button><button type='button' class='ghost' id='fyX' style='font-size:11px'>✕</button>"
    +"<span class='lhint'>The model looks at this piece’s picture and writes sounds for the actions, in sync. Use the hint so it doesn’t miss anything important. Result — one block per SFX: volume, ✕, ↻ another version. ~1–2 min.</span>";
  ed.style.display="flex";
  $("fyTxt").oninput=e=>{s.text=e.target.value;}; addMic($("fyTxt"));
  $("fyTxt").onkeydown=e=>{if(e.key==="Enter"){e.preventDefault();fyStart(s);}if(e.key==="Escape"){_laneSel=null;drawLanes();}};
  $("fyX").onclick=()=>{_laneSel=null;drawLanes();};
  $("fyGo").onclick=()=>fyStart(s);
}
async function fyStart(s,replace){
  try{await ensureSessionClip();}catch(e){setStatus("Auto SFX: "+e.message,"err");return;}
  const o=mixHolder(); if(!o)return; const src=(o.mix&&o.mix.base)||o.clip;
  try{const r=await fetch(API+"/api/sfx/foley/start",{method:"POST",headers:{"Content-Type":"application/json"},
      body:JSON.stringify({file_id:fileId,clip:src,zone:[+s.a.toFixed(3),+s.b.toFixed(3)],prompt:s.text||""})});
    const d=await r.json(); if(!r.ok)throw new Error(apiErr(r,d,"foley failed"));
    _rgJobs.push({job:d.job,kind:"foley",o,zone:[s.a,s.b],prompt:s.text||"",replace});
    if(!replace){_laneSel=null;drawLanes();}
    rgPoll(); setStatus("🔊 Generating sounds for the picture "+tc(s.a)+"–"+tc(s.b)+"… (~1–2 min, you can keep working)","",true);
  }catch(e){setStatus("Auto SFX: "+e.message,"err");}
}
function fyApply(j,d){
  const o=j.o, m=mixOf(o,true);
  const item={name:d.name,url:d.url,at:d.at,length:d.length,label:"Auto · "+(j.prompt?j.prompt.slice(0,24):tc(j.zone[0])+"–"+tc(j.zone[1])),
    prompt:j.prompt,foley:{a:j.zone[0],b:j.zone[1],prompt:j.prompt},volume:0.9};
  if(j.replace&&m.sfx.includes(j.replace))Object.assign(j.replace,{name:item.name,url:item.url,length:item.length});
  else{m.sfx.push(item);m.sfx.sort((a,b)=>a.at-b.at);}
  drawLanes(); mixRun(o);
  setStatus("🔊 Auto sounds on the SFX lane ("+tc(j.zone[0])+"–"+tc(j.zone[1])+"). Volume / ✕ / ↻ — click the block.","ok");
}
function rgLabel(){const el=$("tbRegenLbl"), b=$("tbRegen"); if(!el)return;
  const j=_rgJobs.find(x=>x.kind!=="foley"); b.classList.toggle("busy",!!j); b.style.display=j?"":"none";   // the chip shows only while Seedance runs; it opens from Extras
  el.textContent=j?("✨ "+(_rgJobs.length>1?_rgJobs.length+" · ":"")+(j.elapsed!=null?Math.floor(j.elapsed/60)+":"+String(j.elapsed%60).padStart(2,"0"):"…")+" · "+(j.state||"…")):"✨ Seedance";}
function rgPoll(){clearInterval(_rgTimer); if(!_rgJobs.length){rgLabel();return;}
  _rgTimer=setInterval(async()=>{
    for(const j of _rgJobs.slice()){
      try{const r=await fetch(API+"/api/regen/"+j.job);const d=await r.json();
        if(!r.ok)throw new Error(d.detail||"job lost");
        j.state=d.state; j.elapsed=d.elapsed;
        if(d.state==="done"){_rgJobs.splice(_rgJobs.indexOf(j),1); if(j.kind==="foley")fyApply(j,d); else if(j.kind==="piece"){j.grp.done.push({piece:d.piece,a:d.a,b:d.b,audio:d.audio||null});datesMaybeSplice(j.grp);} else rgApply(j,d);}
        else if(d.state==="error"){_rgJobs.splice(_rgJobs.indexOf(j),1); if(j.kind==="piece"){j.grp.failed++;datesMaybeSplice(j.grp);} setStatus((j.kind==="foley"?"🔊 Auto SFX: ":"✨ Seedance: ")+d.error,"err");}
      }catch(e){_rgJobs.splice(_rgJobs.indexOf(j),1); if(j.kind==="piece"){j.grp.failed++;datesMaybeSplice(j.grp);} setStatus("✨ Seedance: "+e.message,"err");}
    }
    rgLabel(); if(!_rgJobs.length)clearInterval(_rgTimer);
  },5000); rgLabel();}
function rgApply(j,d){
  const o=j.o, mm=mixUnwrap(o), isOpen=(o===mixHolder());
  const before={kind:"regen",label:"✨ Seedance «"+j.prompt.slice(0,34)+"»",clip:o.clip,videoUrl:o.videoUrl,
    words:((isOpen?realWords:o.words)||[]).map(w=>({...w})),origWords:(o.origWords||[]).map(w=>({...w}))};
  hmTargets(o).forEach(x=>{pushUndo(x,before);x.clip=d.clip;x.videoUrl=API+d.url;});
  if(typeof exportedNames!=="undefined")exportedNames.add(d.clip);
  if(mm)mixRebase(o); else if(isOpen)rvLoadVideo(API+d.url);
  if(typeof renderHookStrip==="function")renderHookStrip(); if(typeof renderHistory==="function")renderHistory();
  if(typeof chime==="function")try{chime("localize");}catch(_){}
  setStatus("✨ Seedance done in "+Math.round((d.seconds||0)/60)+" min: «"+j.prompt.slice(0,50)+"» — "+(isOpen?"on screen":"in its own clip")+". Not right — ↩ Undo regen in History.","ok");
}
if($("tbRegen"))$("tbRegen").onclick=()=>{if(_laneSel&&_laneSel.kind==="regen"){_laneSel=null;drawLanes();}else rgOpen();};
// ---------- ⧉ New part: the In–Out zone becomes a sub-project under the open project ----------
// A part is a real clip of its own ("<name>_partN", frame-exact from the CLEAN clip — no music or
// SFX of the parent), with the parent's words in that zone, the parent's style, and its own
// trim / cuts / sound / export. It sits under the project in Projects, like a localization.
// A single clip becomes a one-project pack first. The parent's trim resets so the next zone can be marked.
async function newPart(){
  const dur=video.duration||0; let a=pf($("trimIn").value,0), b=pf($("trimOut").value,dur)||dur;
  if(dur&&a<0.05&&b>dur-0.05){const z=partZones().length>1?partZoneAt(video.currentTime||0):null; if(z){a=z[0];b=z[1];}}   // no In–Out → the piece between cuts under the playhead
  if(!dur||(a<0.05&&b>dur-0.05)){setStatus("⧉ Set In and Out — or put the playhead inside a piece between cuts.","err");return;}
  try{await ensureSessionClip();}catch(e){setStatus("Part: "+e.message,"err");return;}
  if(!editPack.length){   // a single clip → a pack of one project, so parts have somewhere to live
    const v=variants[activeVar]; const hk=makePackHook(v.clip,v.videoUrl,v.language||"");
    Object.assign(hk,{words:realWords||v.words||null,origWords:v.origWords||null,trim:v.trim||null,cuts:v.cuts||null,body:v.body!=null?v.body:null,capsOff:!!v.capsOff,
      ctrl:readControls(),style:toEngineStyle(readControls()),titles:cloneTitles(),titlesOn:titlesOn()});
    if(v.mix)hk.mix=v.mix; if(v._rvFrom)hk._rvFrom=v._rvFrom; if(v._rdTo)hk._rdTo=v._rdTo;
    editPack=[hk]; activeHook=-1; editingHook=null; selectHook(0);
  }
  saveActiveHook();
  const par=editPack[activeHook]; if(!par){setStatus("Part: no open project found.","err");return;}
  const root=par.part?(editPack.find(x=>x.uid===par.part.of)||par):par;   // a part of a part goes under the same project
  root.uid=root.uid||("p"+Date.now().toString(36)+Math.random().toString(36).slice(2,6));
  const src=(par.mix&&par.mix.base)||par.clip;
  busyStart("⧉ Making part "+tc(a)+"–"+tc(b)+"…");
  try{const r=await fetch(API+"/api/part",{method:"POST",headers:{"Content-Type":"application/json"},
      body:JSON.stringify({file_id:fileId,clip:src,a,b,words:par.words||realWords||[],orig_words:par.origWords||par.words||[]})});
    const d=await r.json(); if(!r.ok)throw new Error(apiErr(r,d,"part failed"));
    const n=editPack.filter(x=>x.part&&x.part.of===root.uid).length+1;
    const hk=makePackHook(d.clip,API+d.url,par.lang||"");
    Object.assign(hk,{words:d.words&&d.words.length?d.words:null,origWords:d.orig_words&&d.orig_words.length?d.orig_words:null,
      ctrl:JSON.parse(JSON.stringify(par.ctrl||readControls())),style:par.style||toEngineStyle(readControls()),titles:null,titlesOn:false,
      jira:par.jira?Object.assign({},par.jira):undefined,part:{of:root.uid,n,range:[d.a,d.b],from:src},capsOff:!!par.capsOff});
    if(!hk.jira)delete hk.jira;
    if(par.cuts)hk.cuts=par.cuts.filter(t=>t>d.a&&t<d.b).map(t=>+(t-d.a).toFixed(3));
    // after the project's last sub-item, so the Projects column keeps the order
    const g=packGroups().find(x=>x.idx.includes(editPack.indexOf(root))); const at=g?Math.max(...g.idx)+1:editPack.length;
    const curClip=par.clip; editPack.splice(at,0,hk); activeHook=editPack.findIndex(x=>x.clip===curClip);
    if(typeof exportedNames!=="undefined")exportedNames.add(d.clip);
    $("trimIn").value=0;$("trimOut").value=+dur.toFixed(3);writeTrim();drawTrimBar();   // ready for the next zone
    renderHookStrip(); updateEditButtons(); if(typeof hmRenderList==="function")hmRenderList();
    busyDone("Part "+n+" ready");
    setStatus("⧉ Part "+n+" ("+tc(d.a)+"–"+tc(d.b)+", "+tc(d.b-d.a)+") — under the project in Projects. Mark the next In–Out range and hit ⧉ New part again.","ok");
  }catch(e){busyStop();setStatus("Part: "+e.message,"err");}
}
if($("tbPart"))$("tbPart").onclick=newPart;
// ---------- Apply to: This clip · Project · Whole pack ----------
// Time-based edits (trim, ✂ Cut segment) can go to every clip of the open project (EN + its
// localizations — time-aligned) or of the whole pack. Text-based ones (Re-voice, Cut sentence)
// stay per clip: every language says its sentence at a different time.
let applyScope="clip";
// ⧉ parts are NOT time-aligned with their project (another stretch of it) — never in a batch trim / cut
function scopeGroup(){const cur=editPack[activeHook]; if(!cur||cur.part)return null;
  const g=(typeof packGroups==="function"?packGroups():[]).find(x=>x.idx.includes(activeHook));
  return g?{idx:g.idx.filter(i=>!editPack[i].part)}:null;}
function scopeHooks(){
  if(!editPack.length||applyScope==="clip")return [];
  const cur=editPack[activeHook]; if(cur&&cur.part)return [];
  if(applyScope==="pack")return editPack.filter((x,i)=>i!==activeHook&&!x.part);
  const g=scopeGroup();
  return g?g.idx.filter(i=>i!==activeHook).map(i=>editPack[i]):[];
}
function renderScope(){
  const el=$("applyScope"); if(!el)return;
  const g=editPack.length?scopeGroup():null, np=editPack.filter(x=>!x.part).length;
  el.style.display=np>1||(g&&g.idx.length>1)?"inline-flex":"none";
  if(el.parentElement&&el.parentElement.classList.contains("dgrp"))el.parentElement.style.display=(el.style.display==="none")?"none":"flex";
  if(applyScope==="project"&&!(g&&g.idx.length>1))applyScope="clip";
  el.querySelectorAll("button").forEach(b=>{b.classList.toggle("active",b.dataset.sc===applyScope);
    if(b.dataset.sc==="project"){b.disabled=!(g&&g.idx.length>1);b.textContent="Project"+(g&&g.idx.length>1?" · "+g.idx.length:"");}
    if(b.dataset.sc==="pack")b.textContent="Pack · "+np;});
}
if($("applyScope"))$("applyScope").querySelectorAll("button").forEach(b=>b.onclick=()=>{if(b.disabled)return;applyScope=b.dataset.sc;renderScope();
  setStatus(applyScope==="clip"?"Timeline actions — this clip only.":"Trim and ✂ Cut segment now apply to "+(scopeHooks().length+1)+" clip(s). Re-voice and Cut sentence — always one clip at a time.","");});
if($("cutFrom"))$("cutFrom").onclick=()=>cutMarkFromPlayhead("a");
if($("cutTo"))$("cutTo").onclick=()=>cutMarkFromPlayhead("b");
if($("cutClear"))$("cutClear").onclick=()=>{_cut={a:null,b:null};drawCutMark();};
if($("cutGo"))$("cutGo").onclick=async()=>{if(_cut.a==null||_cut.b==null)return;
  const spans=[[_cut.a,_cut.b]], others=scopeHooks();
  await doCut(spans,false);
  if(!others.length)return;
  let ok=0;const fail=[];busyStart("✂ Same removal also in "+others.length+" clip(s)…");
  for(const o of others){try{await cutOtherHook(o,spans);ok++;}catch(e){fail.push((o.jira&&o.jira.loc)||o.clip);}}
  if(typeof renderHookStrip==="function")renderHookStrip();
  fail.length?(busyStop(),setStatus("✂ Batch: "+ok+"/"+others.length+" · failed: "+fail.join(", "),"err")):(busyDone("Cut out"),setStatus("✂ Removed in "+(ok+1)+" clips. ↩ — on each clip separately (History).","ok"));};
if($("cutUndo"))$("cutUndo").onclick=()=>undoRevoice();
// History of THIS clip's versions: Original → ✂ Cut → 🎙 Re-voice → ♪ Music. One ↩, and it says
// exactly which step it takes back (it used to be a nameless "↩ Restore audio" that could undo a cut).
const HIST_NAME={cut:"cut",revoice:"re-voice",music:"music",sfx:"sfx",regen:"regen"};
function renderHistory(){
  const el=$("histRow"); if(!el)return;
  const st=rvUndoStack()||[], rd=rvRedoStack()||[];
  if(!st.length&&!rd.length){el.style.display="none";el.innerHTML="";return;}
  const rtop=rd[rd.length-1];
  const redoBtn=rd.length?"<button type='button' id='histRedo' class='tmini' title='Redo (Cmd+Shift+Z): "+String(rtop.undo.label||"").replace(/'/g,"&#39;")+"'>↪ Redo "+(rtop.undo.undoName||HIST_NAME[rtop.undo.kind]||"re-voice")+"</button>":"";
  const steps=["Original"].concat(st.map(s=>s.label||(s.kind==="cut"?"✂ Cut":s.kind==="music"?"♪ Music":"🎙 Re-voice")));
  const top=st[st.length-1];
  el.style.display="flex";
  const undoBtn=top?"<button type='button' id='histUndo' class='tmini' title='Undo last step (Cmd+Z): "+String(top.label||"").replace(/'/g,"&#39;")+"'>↩ Undo "+(top.undoName||HIST_NAME[top.kind]||"re-voice")+"</button>":"";
  el.innerHTML="<span style='font-weight:600;color:var(--txt)'>History</span>"
    +steps.map((s,i)=>(i?"<span class='harr'>→</span>":"")+"<span class='hstep"+(i===steps.length-1?" cur":"")+"' title='"+String(s).replace(/'/g,"&#39;")+"'>"+s+"</span>").join("")
    +"<span style='flex:1'></span>"+undoBtn+redoBtn;
  if($("histUndo"))$("histUndo").onclick=()=>{undoRevoice();renderHistory();if(typeof hmRefreshUndo==="function")hmRefreshUndo();};
  if($("histRedo"))$("histRedo").onclick=redoStep;
}
if(typeof video!=="undefined"&&video)video.addEventListener("timeupdate",()=>{if(_cut.a!=null&&_cut.b==null)drawCutMark();});

// ---------- Sentences view: edit and re-voice WHOLE SENTENCES ----------
// One place for both: the row text IS the caption text AND what ElevenLabs speaks (⋯ holds an
// optional "how it will sound" for pronunciation only). A sentence — not a caption — is the unit,
// because caption chunks move with the style (size, lines) and can cut a sentence in half;
// a sentence keeps the intonation whole and gives the new line all the room its old words had.
let _sentPick=null, _sentMore=new Set(), _sentStopAt=null, _sentRanges=[], _sentSnap=null;
const sentEnd=w=>/[.!?…]["»”')\]]?$/.test(w.word||w.text||"")||w.brk==="hard";
function splitSentences(ws){
  const out=[]; if(!ws||!ws.length)return out;
  const punct=ws.some(sentEnd);   // no punctuation at all (Punctuation off at transcribe) → split on pauses
  let s=0;
  for(let i=0;i<ws.length;i++){
    const last=i===ws.length-1, gap=last?0:(+ws[i+1].start)-(+ws[i].end);
    if(last||(punct?sentEnd(ws[i]):gap>=0.6)||i-s>=24){out.push([s,i+1]);s=i+1;}
  }
  return out;
}
const _fmtT=t=>tc(t);   // same MM:SS:FF timecode as the timeline
function sentInfo(k){
  const r=_sentRanges[k]; if(!r)return null;
  const W=w=>w.word||w.text||"", ws=(realWords||[]).slice(r[0],r[1]);
  const changes=(changedSpans()||[]).filter(s=>s.ns<r[1]&&s.ne>r[0]);
  return {r,text:ws.map(W).join(" "),start:ws.length?+ws[0].start:0,end:ws.length?+ws[ws.length-1].end:0,changes};
}
function sentMetaHTML(k,esc){
  const v=variants[activeVar], live=(currentMode==="edit"&&fileId&&v&&v.clip&&videoLoaded&&origWordsNow());
  const inf=sentInfo(k); if(!inf||!live)return "";
  if(!inf.changes.length)return "";
  const sp=rangeSpan(inf.r[0],inf.r[1]);
  return "changed: "+inf.changes.map(c=>"<b>"+esc(c.old||"＋")+"</b> → <b>"+esc(c.text||"—")+"</b>").join(", ")
    +(sp?" · position in audio "+Math.max(0,sp.hi-sp.lo).toFixed(2)+" s":"")+" · 🎙 — to change the audio too · "
    +"<span class='tlink' data-srevert='"+k+"' style='cursor:pointer;text-decoration:underline dotted' title='Revert text to what’s actually spoken'>↺ Revert text</span>";
}
// 2.2.44: the Captions / Sentences list is flexible — it takes the free height of the panel below it
// (Voices / re-voice boxes under it keep their room: everything after the list is measured and left free)
function fitTextList(){
  const el=["transcriptCaps","transcriptSents"].map(id=>$(id)).find(e=>e&&e.offsetParent!==null); if(!el)return;
  let c=el.parentElement; while(c&&c!==document.body){const o=getComputedStyle(c).overflowY; if(o==="auto"||o==="scroll")break; c=c.parentElement;}
  if(!c||c===document.body)c=document.scrollingElement||document.documentElement;
  const lim=el.closest("#insLeft")||c, lr=lim.getBoundingClientRect();   // the panel's own frame (its scroller may be only as tall as its content)
  const cr=c.getBoundingClientRect(), er=el.getBoundingClientRect(), cb=Math.min((lr.bottom-(lim===c?0:12))||innerHeight,innerHeight);
  const pb=parseFloat(getComputedStyle(c).paddingBottom)||0;
  let contentBottom=er.bottom; [...c.children].forEach(k=>{if(k.offsetParent===null)return; const b=k.getBoundingClientRect().bottom+(parseFloat(getComputedStyle(k).marginBottom)||0); if(b>contentBottom)contentBottom=b;});   // the real content, not a stretched scroller
  const after=Math.max(0,contentBottom-er.bottom), h=Math.round(Math.max(260,cb-er.top-after-pb-10));
  if(Math.abs((parseFloat(el.style.maxHeight)||0)-h)>4)el.style.maxHeight=h+"px";}
addEventListener("resize",()=>requestAnimationFrame(fitTextList)); setInterval(fitTextList,700);
function renderSentsView(force){
  const box=$("transcriptSents"); if(!box||txtView!=="sents")return;
  const esc=t=>String(t==null?"":t).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/"/g,"&quot;").replace(/'/g,"&#39;");
  const ranges=splitSentences(realWords||[]);
  const focused=box.contains(document.activeElement)&&document.activeElement.classList.contains("stext");
  const v=variants[activeVar], canVoice=!!(currentMode==="edit"&&fileId&&v&&v.clip&&videoLoaded&&origWordsNow());
  // while the caret is in a row, never rebuild the DOM: only refresh the meta lines (if the
  // sentence count is unchanged — a new full stop re-splits on blur)
  if(focused&&!force){
    if(ranges.length===box.querySelectorAll(".srow").length){_sentRanges=ranges;
      box.querySelectorAll(".srow").forEach((row,k)=>{const m=row.querySelector(".smeta");if(m){const hm=sentMetaHTML(k,esc);m.innerHTML=hm;m.style.display=hm?"":"none";}
        const t=row.querySelector(".stime");if(t)t.firstChild.textContent=_fmtT(sentInfo(k).start)+" ";});}
    renderSentBar(canVoice);return;
  }
  _sentRanges=ranges; _sentSnap={words:(realWords||[]).map(w=>({...w})),ranges:ranges.map(r=>[r[0],r[1]])};   // what the rows on screen were built from
  if(!ranges.length){box.innerHTML="<div style='color:var(--muted);font-size:12px;padding:8px'>Run ① Transcribe first — sentences will appear here.</div>";renderSentBar(false);return;}
  box.innerHTML=ranges.map((r,k)=>{const inf=sentInfo(k), meta=sentMetaHTML(k,esc), sig="sent:"+r[0]+":"+r[1], more=_sentMore.has(k);
    const pick=_sentPick&&k>=_sentPick[0]&&k<_sentPick[1];
    const _tr=(variants[activeVar]||{}).trim, _out=!!(_tr&&(inf.end<=_tr[0]||inf.start>=_tr[1]));
    const _V=(typeof voicesOf==="function")?voicesOf():null, _vid=_V&&_V.list&&_V.list.length?voiceForRange(_V,inf.start,inf.end):null, _vo=_vid&&_V.list.find(x=>x.id===_vid);
    const _own=curPhraseStyles().some(m=>Math.abs(m.start-inf.start)<0.06||(inf.start>=m.start&&inf.start<m.end));
    return "<div class='srow"+(pick?" pick":"")+(_out?" otrim":"")+(_sentEdit&&_sentEdit.k===k?" sedit":"")+(_own?" sown":"")+"' data-k='"+k+"' "+(_out?"title='Outside the trim — won’t be in the creative'":"")+(_vo?" style='border-left:3px solid "+_vo.color+"'":"")+">"
      +"<div class='scol'><button type='button' class='stime' data-sk='"+k+"' title='Click — play sentence · Shift+click — select several sentences to voice as one phrase'>"+_fmtT(inf.start)+" <span>▶</span></button>"
      +(_vo?"<button type='button' class='svoicech' data-svch='"+k+"' style='color:"+_vo.color+";border-color:"+_vo.color+"66;background:"+_vo.color+"1f' title='Speaker — click to change"+(_vo.style?" · style: "+esc(_vo.style):"")+"'>"+esc(_vo.name)+"</button>":"")+"</div>"
      +"<div class='stext' contenteditable='true' spellcheck='false' data-k='"+k+"'>"+sentWordsHTML(r,esc)+"</div>"
      +"<div class='sacts'><button type='button' data-svoice='"+k+"' "+((!canVoice||_rvBusy)?"disabled":"")+" title='"+(canVoice?"Re-voice this sentence with the same voice":"Needs a transcribed clip in the session")+"'>🎙</button>"
      +"<button type='button' class='ghost' data-smore='"+k+"' title='How it will sound (pronunciation)'>⋯</button></div>"
      +"<div class='smeta' style='"+(meta?"":"display:none")+"'>"+meta+"</div>"
      +(more?"<div class='smore'>how it will sound:<input data-ssay='"+k+"' placeholder='"+esc(inf.text)+"' value='"+esc(_rvSay[sig]||"")+"' title='Pronunciation for ElevenLabs only. Captions keep the line text. E.g. «Tie Chee» for «Tai Chi».'>"
        +"<button type='button' class='tmini' data-scut='"+k+"' title='Cut this sentence from video and audio; joins fall in pauses'>✂ Cut sentence</button></div>":"")
      +"</div>";}).join("");
  renderSentBar(canVoice); renderDatePanel();
  box.querySelectorAll("[data-svch]").forEach(b=>b.onclick=e=>{e.preventDefault();e.stopPropagation();cycleSentVoice(+b.dataset.svch);});
  if(typeof renderVoices==="function")renderVoices();
}
// ---------- 📅 Dates: find every date the speaker says, replace them all at once ----------
// @@findDates:start
// Plain rules, no AI (instant, free): Month + day ("November 16th", "Nov. sixteenth"), day + month
// ("the 16th of November"), an optional weekday before and a year after, and 11/16 · 16.11.
// "May" / "March" count only next to a day. Same date → one group ("November 16 ×4").
const DT_MONTHS={january:1,jan:1,february:2,feb:2,march:3,mar:3,april:4,apr:4,may:5,june:6,jun:6,july:7,jul:7,
  august:8,aug:8,september:9,sep:9,sept:9,october:10,oct:10,november:11,nov:11,december:12,dec:12};
const DT_WEEK=new Set(["monday","tuesday","wednesday","thursday","friday","saturday","sunday"]);
const DT_UNITS={one:1,two:2,three:3,four:4,five:5,six:6,seven:7,eight:8,nine:9,ten:10,eleven:11,twelve:12,thirteen:13,fourteen:14,
  fifteen:15,sixteen:16,seventeen:17,eighteen:18,nineteen:19,first:1,second:2,third:3,fourth:4,fifth:5,sixth:6,seventh:7,eighth:8,
  ninth:9,tenth:10,eleventh:11,twelfth:12,thirteenth:13,fourteenth:14,fifteenth:15,sixteenth:16,seventeenth:17,eighteenth:18,nineteenth:19,
  twenty:20,twentieth:20,thirty:30,thirtieth:30};
const DT_SMALL={one:1,two:2,three:3,four:4,five:5,six:6,seven:7,eight:8,nine:9,first:1,second:2,third:3,fourth:4,fifth:5,sixth:6,seventh:7,eighth:8,ninth:9};
function _dtNorm(w){return String(w&&(w.word||w.text)||"").toLowerCase().replace(/[’']s$/,"").replace(/^[^a-z0-9]+|[^a-z0-9]+$/g,"");}
// a day at token i → {day, n tokens} ("16", "16th", "sixteenth", "twenty-first", "twenty first")
function _dtDay(T,i){
  const t=T[i]; if(t==null)return null;
  let m=t.match(/^(\d{1,2})(st|nd|rd|th)?$/); if(m){const d=+m[1];return d>=1&&d<=31?{day:d,n:1}:null;}
  m=t.match(/^(twenty|thirty)-?(\w+)$/); if(m&&DT_SMALL[m[2]]!=null){const d=DT_UNITS[m[1]]+DT_SMALL[m[2]];return d<=31?{day:d,n:1}:null;}
  if((t==="twenty"||t==="thirty")&&DT_SMALL[T[i+1]]!=null){const d=DT_UNITS[t]+DT_SMALL[T[i+1]];return d<=31?{day:d,n:2}:null;}
  if(DT_UNITS[t]!=null&&t!=="second"){const d=DT_UNITS[t];return d<=31?{day:d,n:1}:null;}   // "second" is too often a time word
  return null;
}
function findDates(ws){
  const T=(ws||[]).map(_dtNorm), out=[]; let i=0;
  const isYear=t=>/^(19|20)\d\d$/.test(t||"");
  while(i<T.length){
    let s=i, mo=null, dd=null, e=-1;
    if(DT_WEEK.has(T[i])&&(DT_MONTHS[T[i+1]]||(T[i+1]==="the"&&_dtDay(T,i+2))||_dtDay(T,i+1)))s=i, i++;   // "Sunday, November 16"
    if(DT_MONTHS[T[i]]!=null){const d=_dtDay(T,i+1)||(T[i+1]==="the"?(x=>x&&{day:x.day,n:x.n+1})(_dtDay(T,i+2)):null);
      if(d){mo=DT_MONTHS[T[i]];dd=d.day;e=i+d.n;}}
    if(e<0){let j=i; if(T[j]==="the")j++; const d=_dtDay(T,j);
      if(d){let k=j+d.n; if(T[k]==="of")k++; if(DT_MONTHS[T[k]]!=null){mo=DT_MONTHS[T[k]];dd=d.day;e=k;}}}
    if(e<0){const m=(T[i]||"").match(/^(\d{1,2})[\/.](\d{1,2})(?:[\/.](\d{2,4}))?$/);
      if(m&&+m[1]<=31&&+m[2]<=31&&(+m[1]<=12||+m[2]<=12)){mo=+m[1]<=12?+m[1]:+m[2];dd=+m[1]<=12?+m[2]:+m[1];e=i;}}
    if(e<0){i=s+1;continue;}
    if(isYear(T[e+1]))e++;
    const text=(ws||[]).slice(s,e+1).map(w=>w.word||w.text||"").join(" ").replace(/[,.;:!?]+$/,"");
    out.push({i0:s,i1:e,text,key:mo+"-"+dd,start:+ws[s].start,end:+ws[e].end});
    i=e+1;
  }
  return out;
}
// @@findDates:end
let _dateIdxK="", _dateIdx=new Map(), _datePanelOn=false, _dateNew={}, _dateOff=new Set();
function dateAt(i){const ws=realWords||[], k=ws.length+"|"+ws.map(w=>w.word||w.text).join(" ").length;
  if(k!==_dateIdxK){_dateIdxK=k;_dateIdx=new Map();findDates(ws).forEach(d=>{for(let j=d.i0;j<=d.i1;j++)_dateIdx.set(j,d);});
    if(typeof drawDateMarks==="function")setTimeout(drawDateMarks,0);}
  return _dateIdx.get(i)||null;}
function drawDateMarks(){
  const bar=$("trimBar"), dur=video.duration||0; if(!bar)return;
  let box=$("trimDates"); if(!box){box=document.createElement("div");box.id="trimDates";bar.appendChild(box);}
  const D=dur?findDates(realWords||[]):[];
  {const b=$("tbDates"), l=$("tbDatesLbl"); if(b){const on=!document.body.classList.contains("nodates"); b.style.display=D.length?"":"none"; b.classList.toggle("off",!on);
    if(l)l.textContent="Dates · "+D.length+(on?"":" (hidden)");}}
  box.innerHTML=D.map((d,k)=>"<i data-dk='"+k+"' style='left:"+(d.start/dur*100)+"%' title='📅 "+String(d.text).replace(/'/g,"&#39;")+" · "+tc(d.start)+"'></i>").join("");
  box.querySelectorAll("[data-dk]").forEach(el=>{el.onclick=e=>{e.stopPropagation();const d=D[+el.dataset.dk];if(d&&videoLoaded){video.currentTime=Math.max(0,d.start-0.05);}};
    el.onpointerdown=e=>e.stopPropagation();});
}
// 📅 show / hide the date marks (remembered); the chip only appears when the clip has dates
(function wireDatesChip(){ try{if(localStorage.getItem("cs_dates")==="0")document.body.classList.add("nodates");}catch(_){}
  const go=()=>{const b=$("tbDates"); if(!b)return setTimeout(go,400);
    b.onclick=()=>{const off=!document.body.classList.toggle("nodates")?false:true; try{localStorage.setItem("cs_dates",off?"0":"1");}catch(_){}
      drawDateMarks(); setStatus(off?"📅 Date markers hidden (dates and the Dates panel in Sentences still work).":"📅 Date markers shown on the timeline.","ok");};};
  setTimeout(go,0);})();
function dateGroups(){const g=new Map(); findDates(realWords||[]).forEach(d=>{if(!g.has(d.key))g.set(d.key,{key:d.key,label:d.text,list:[]});g.get(d.key).list.push(d);}); return [...g.values()];}
function renderDatePanel(){
  const P=$("datePanel"); if(!P)return;
  const G=(txtView==="sents"&&_datePanelOn)?dateGroups():[];
  if(!G.length){P.style.display="none";P.innerHTML="";if(_datePanelOn&&txtView==="sents"&&!findDates(realWords||[]).length)_datePanelOn=false;return;}
  if(P.contains(document.activeElement)&&document.activeElement.tagName==="INPUT")return;   // never re-render under the caret
  const esc=x=>String(x==null?"":x).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/"/g,"&quot;").replace(/'/g,"&#39;");
  const mode=_dateNew._mode||"lips", lips=mode!=="voice", model=_dateNew._model||"turbo25";
  P.innerHTML="<div class='drow'><b>📅 Dates in clip</b><span style='color:var(--muted);flex:1'>Mark which to change and enter the new date.</span>"
      +"<button type='button' class='ghost' id='dpX' style='font-size:11px;padding:3px 7px'>✕</button></div>"
    +G.map((g,gi)=>"<div class='dgroup'><div class='drow'><b>«"+esc(g.label)+"»</b> ×"+g.list.length+"</div>"
      +"<div class='docc'>"+g.list.map(d=>"<label title='Click a time to view'><input type='checkbox' data-doff='"+d.i0+"'"+(_dateOff.has(d.start.toFixed(2))?"":" checked")+"><span data-dgo='"+d.start+"'>"+tc(d.start)+"</span></label>").join("")+"</div>"
      +"<div class='drow'><span>→</span><input type='text' data-dnew='"+gi+"' placeholder='e.g. November 23rd' value='"+esc(_dateNew[g.key]||"")+"'>"
      +"<button type='button' class='primary' data-dgo2='"+gi+"' style='font-size:11px;padding:5px 10px'>"+(mode==="lips"?"🎙 + 👄 Replace":mode==="seedance"?"✨ Replace":"🎙 Replace")+"</button></div></div>").join("")
    +"<div class='drow' style='color:var(--muted)'><select id='dpMode' title='How to change'>"
      +[["lips","🎙 ElevenLabs + 👄 lips (recommended)"],["voice","🎙 voice only (ElevenLabs)"],["seedance","✨ Seedance: audio and picture"]].map(([v,l])=>"<option value='"+v+"'"+(mode===v?" selected":"")+">"+l+"</option>").join("")+"</select>"
      +(mode!=="seedance"?"":"<select id='dpModel' title='2.5 Turbo — newest, 2.5 quality, faster and cheaper than full 2.5'>"
        +[["turbo25","Seedance 2.5 Turbo (recommended)"],["flash25","2.5 Flash Turbo — cheaper, 480p→1080p"],["2.5","Seedance 2.5 (full)"],["turbo","2.0 Fast Turbo — cheapest"],["magi2","MAGI-2 — new generation from reference ($0.08/s)"]].map(([v,l])=>"<option value='"+v+"'"+(model===v?" selected":"")+">"+l+"</option>").join("")+"</select>"
      +"<label title='Wide shot, two people in frame — the insert is visible. Seedance reframes the segment to a medium / medium close-up of the speaker as a separate edit shot'><input type='checkbox' id='dpReframe'"+(_dateNew._reframe?" checked":"")+"> 📐 medium shot of the speaker</label>")
      +"<span style='flex:1'>"+(mode==="lips"?"Voice — ElevenLabs with the same voice, lips — Sync Lipsync-2-Pro (≈ $0.08 / s), the picture isn’t redrawn.":mode==="seedance"?"Seedance says the new date itself and redraws ~4 s around it.":"Audio only, picture unchanged.")+"</span></div>";
  P.style.display="flex";
  $("dpX").onclick=()=>{_datePanelOn=false;renderDatePanel();renderSentBar(!!origWordsNow());};
  $("dpMode").onchange=e=>{_dateNew._mode=e.target.value;renderDatePanel();};
  if($("dpModel"))$("dpModel").onchange=e=>{_dateNew._model=e.target.value;};
  if($("dpReframe"))$("dpReframe").onchange=e=>{_dateNew._reframe=e.target.checked;};
  P.querySelectorAll("[data-dnew]").forEach(inp=>{inp.oninput=e=>{_dateNew[G[+inp.dataset.dnew].key]=e.target.value;};
    inp.onkeydown=e=>{if(e.key==="Enter"){e.preventDefault();replaceDates(G[+inp.dataset.dnew]);}};});
  P.querySelectorAll("[data-doff]").forEach(cb=>cb.onchange=()=>{const d=findDates(realWords||[]).find(x=>x.i0===+cb.dataset.doff); if(!d)return;
    const k=d.start.toFixed(2); cb.checked?_dateOff.delete(k):_dateOff.add(k);});
  P.querySelectorAll("[data-dgo]").forEach(el=>el.onclick=e=>{e.preventDefault();if(videoLoaded){video.currentTime=Math.max(0,+el.dataset.dgo-0.05);}});
  P.querySelectorAll("[data-dgo2]").forEach(b=>b.onclick=()=>replaceDates(G[+b.dataset.dgo2]));
}
// 🎙 every picked occurrence: new words in the captions → one re-voice pass (same voice) → optional
// ✨ Seedance on a ~4 s piece around each (lips), spliced back in ONE step when all are back.
async function replaceDates(g){
  const nt=String(_dateNew[g.key]||"").trim(); if(!nt){setStatus("📅 Enter the new date.","err");return;}
  const v=variants[activeVar]; if(!v||!v.clip||!fileId||!origWordsNow()){setStatus("📅 ① Transcribe this clip first.","err");return;}
  const occ=g.list.filter(d=>!_dateOff.has(d.start.toFixed(2))).sort((a,b)=>b.i0-a.i0);   // from the end: earlier indices stay valid
  if(!occ.length){setStatus("📅 No occurrences selected.","err");return;}
  const mode=_dateNew._mode||"lips", lips=mode!=="voice", model=_dateNew._model||"turbo25";
  const toks=nt.split(/\s+/).filter(Boolean);
  const ws0=(realWords||[]).map(w=>({...w}));
  let ws=(realWords||[]).map(w=>({...w})); const ranges=[];
  occ.forEach(d=>{const a=+ws[d.i0].start, b=+ws[d.i1].end, lastBrk=ws[d.i1].brk||null, tail=(String(ws[d.i1].word||ws[d.i1].text||"").match(/[,.;:!?]+$/)||[""])[0];
    const step=(b-a)/toks.length;
    const fresh=toks.map((t,j)=>({word:t+(j===toks.length-1?tail:""),start:+(a+j*step).toFixed(3),end:+(a+(j+1)*step).toFixed(3),brk:j===toks.length-1?lastBrk:null}));
    ws.splice(d.i0,d.i1-d.i0+1,...fresh);
    ranges.forEach(r=>{r[0]+=fresh.length-(d.i1-d.i0+1);r[1]+=fresh.length-(d.i1-d.i0+1);});
    ranges.push([d.i0,d.i0+fresh.length]);});
  commitWords(ws);
  if(mode==="seedance"){   // ✨ Seedance says the new date itself: no ElevenLabs, sound + picture from Seedance
    const W2=realWords||[];
    datesLips(ranges.sort((x,y)=>x[0]-y[0]).map(([x,y])=>({a:+W2[x].start,b:+W2[y-1].end,ns:x,ne:y})),nt,model,{keepAudio:false});
    return;}
  const spans=ranges.sort((x,y)=>x[0]-y[0]).map(([a,b])=>rangeSpan(a,b)).filter(Boolean);
  spans.forEach(sp=>{_rvSay[sp.sig]=sp.text;});
  const clip0=v.clip;
  await doRevoice(spans);
  if(variants[activeVar].clip===clip0){   // the voice didn't change → don't leave captions saying a date the audio doesn't
    const msg=($("status")&&$("status").innerText)||""; commitWords(ws0);
    setStatus("📅 Re-voice failed, text restored. "+msg.replace(/^(Re-voice|Переозвучка):\s*/i,""),"err");return;}
  if(!lips){setStatus("📅 «"+g.label+"» → «"+nt+"»: "+spans.length+"× re-voiced. ↩ Undo re-voice — revert.","ok");return;}
  for(let k=0;k<50&&!(video.duration>0&&video.readyState>=1);k++)await new Promise(r=>setTimeout(r,100));   // the re-voiced clip is loading
  const W2=realWords||[];   // the NEW words of each date (re-voice re-timed them)
  datesLips(ranges.map(([x,y])=>({a:+W2[x].start,b:+W2[y-1].end,ns:x,ne:y})).filter(p=>p.b>p.a),nt,"lipsync");
}
function datesLips(list,nt,model,opt){
  opt=opt||{}; const LIP=model==="lipsync", keepAudio=opt.keepAudio!==false;
  const W=realWords||[], dur=(video.duration>0?video.duration:0)||(W.length?+W[W.length-1].end+0.5:0), o=mixHolder();
  if(!o||!dur||!list.length){setStatus("📅 Couldn’t start lips — open the 📅 panel and try again.","err");return;}
  // 👄 lip-sync: just the words ± 0.5 s · ✨ Seedance: ~4 s around (it bills ≥ 4 s anyway); overlaps merge
  let P=LIP?list.map(x=>{let a=Math.max(0,x.a-0.5), b=Math.min(dur,x.b+0.5); if(b-a<1.5){const m=(a+b)/2;a=Math.max(0,m-0.75);b=Math.min(dur,m+0.75);} return {a,b,ns:x.ns,ne:x.ne};}).sort((x,y)=>x.a-y.a)
   :list.map(x=>{const mid=(x.a+x.b)/2, half=Math.max(2.0,(x.b-x.a)/2+0.6);
    let a=Math.max(0,mid-half), b=Math.min(dur,mid+half); if(b-a<4&&dur>=4){if(a===0)b=Math.min(dur,4);else a=Math.max(0,b-4);}
    return {a,b,ns:x.ns,ne:x.ne};}).sort((x,y)=>x.a-y.a);
  const M=[]; P.forEach(p=>{const l=M[M.length-1]; if(l&&p.a<l.b&&p.b-l.a<=15){l.b=Math.max(l.b,p.b);l.ne=p.ne;}else M.push({...p});});
  const sentOf=(ns,ne)=>{let a=ns,b=ne; while(a>0&&!/[.!?]$/.test(W[a-1].word||""))a--; while(b<W.length&&!/[.!?]$/.test(W[b-1].word||""))b++; return W.slice(a,Math.min(b,W.length)).map(w=>w.word).join(" ");};
  const RATE={turbo25:0.234,flash25:0.171}, MN={lipsync:"👄 Sync Lipsync-2-Pro (lips only)",turbo25:"Seedance 2.5 Turbo · 1080p",flash25:"Seedance 2.5 Flash Turbo · 1080p",turbo:"Seedance 2.0 Fast Turbo · 1080p","2.5":"Seedance 2.5 · 720p",magi2:"MAGI-2 · 1080p (new generation from reference)"};
  const est=M.reduce((s,p)=>{const d=p.b-p.a;return s+(LIP?Math.max(1,Math.ceil(d))*0.084:model==="turbo"?(Math.max(2,d)*0.0675+Math.max(4,d)*0.0855):model==="2.5"?2*Math.max(4,d)*0.22:model==="magi2"?Math.max(4,Math.ceil(d))*0.08:Math.max(4,Math.ceil(d))*RATE[model]);},0);
  const reframe=!LIP&&!!_dateNew._reframe;
  if(!confirm((LIP?"👄 Lips for the new voiceover: ":keepAudio?"✨ Lips for the new date: ":"✨ Seedance is changing audio and picture: ")+M.length+" pieces · "+MN[model]+(reframe?" · 📐 medium shot":"")+" · ≈ $"+est.toFixed(2)+" from the WaveSpeed balance.\n\nRun?"))
    {setStatus("📅 Voice replaced. Lips untouched — you can run them later from the 📅 panel.","ok");return;}
  const src=(o.mix&&o.mix.base)||o.clip, grp={id:Date.now().toString(36),n:M.length,done:[],failed:0,o,src,nt,model};
  M.forEach(async p=>{
    const line=sentOf(p.ns,p.ne);
    const prompt=LIP?"lipsync":!keepAudio
      ?(reframe?"Reframe this shot as a medium close-up (chest up) of the person who is speaking, as the next camera angle in the edit: same person, outfit, room and lighting. ":"")+"The person on camera now says exactly: \""+line+"\" — in her own voice, same tone and pace, her lips matching the words. Keep her identity, expression, gestures, the background and the camera"+(reframe?"":" exactly the same")+". Do not add music, text or subtitles."
      :reframe
      ?"Reframe this shot as a medium close-up (chest up) of the person who is speaking, as if it were the next camera angle in the edit: same person, same outfit, same room, same lighting, natural handheld feel. She says: \""+line+"\" — her lips, mouth and jaw match these words exactly, especially \""+nt+"\", in sync with the existing audio. Keep her identity, expression and gestures. Do not add text or subtitles."
      :"The person on camera says: \""+line+"\". Re-animate ONLY the lips, mouth and jaw so they match these words, especially \""+nt+"\", in sync with the existing audio. Keep the face, identity, expression, head and body motion, lighting, background, camera and every other detail exactly the same. Do not add text or subtitles.";
    try{const r=await fetch(API+"/api/regen/piece/start",{method:"POST",headers:{"Content-Type":"application/json"},
        body:JSON.stringify({file_id:fileId,clip:src,a:+p.a.toFixed(3),b:+p.b.toFixed(3),prompt,model,resolution:model==="2.5"?"720p":"1080p",keep_audio:keepAudio})});
      const d=await r.json(); if(!r.ok)throw new Error(apiErr(r,d,"seedance failed"));
      _rgJobs.push({job:d.job,kind:"piece",grp,o,prompt:"📅 "+nt}); rgPoll();
    }catch(e){grp.failed++; setStatus("✨ Seedance: "+e.message,"err"); datesMaybeSplice(grp);}
  });
  setStatus((LIP?"👄 Lips: ":"✨ Seedance: ")+M.length+" pieces under «"+nt+"» started. Takes a few minutes — keep working, they’ll be stitched in automatically.","ok");
}
async function datesMaybeSplice(grp){
  if(grp.done.length+grp.failed<grp.n)return;
  if(!grp.done.length){setStatus("✨ No segment succeeded — the voice is already replaced, the lips stay as before.","err");return;}
  const o=grp.o, cur=(o.mix&&o.mix.base)||o.clip;
  if(cur!==grp.src){setStatus("✨ Segments are ready, but the clip changed while they were generating — not inserting them to avoid a shift. Run 📅 again.","err");return;}
  // ✨ generated pieces are a LAYER over the clip (like AE): base + pieces, each can be switched off
  const g=genOf(o), base=g?g.base:cur, baseUrl=g?g.baseUrl:(mixHolder()===o?(o.mix?mixBaseUrl(o.mix):o.videoUrl):o.videoUrl);
  const fresh=grp.done.map(p=>({...p,on:true,label:grp.nt,model:grp.model||""}));
  const all=(g?g.pieces.filter(x=>!fresh.some(f=>f.a<x.b&&x.a<f.b)):[]).concat(fresh).sort((x,y)=>x.a-y.a);
  try{const r=await fetch(API+"/api/regen/splice",{method:"POST",headers:{"Content-Type":"application/json"},
      body:JSON.stringify({file_id:fileId,clip:base,pieces:all.filter(x=>x.on)})});
    const d=await r.json(); if(!r.ok)throw new Error(apiErr(r,d,"splice failed"));
    rgApply({o,prompt:"📅 lips «"+grp.nt+"» ×"+grp.done.length},{clip:d.clip,url:d.url,seconds:0});
    hmTargets(o).forEach(x=>{x.gen={base,baseUrl,pieces:all,out:d.clip};});
    drawGenLane();
    if(grp.failed)setStatus("✨ Inserted "+grp.done.length+" of "+grp.n+" pieces; "+grp.failed+" failed — those still have the old lips.","err");
  }catch(e){setStatus("✨ Insert: "+e.message,"err");}
}
// ---------- ✨ Generated layer: Seedance pieces over the clip, switchable, purple on the timeline ----------
function genOf(o){o=o||mixHolder(); const g=o&&o.gen; if(!g)return null;
  const cur=(o.mix&&o.mix.base)||o.clip; return (cur===g.out||cur===g.base)?g:null;}   // any other edit since → the layer is baked in
async function genSwitch(o,fn){
  const g=genOf(o); if(!g)return; fn(g);
  const on=g.pieces.filter(x=>x.on);
  try{let clip=g.base,url=g.baseUrl;
    if(on.length){const r=await fetch(API+"/api/regen/splice",{method:"POST",headers:{"Content-Type":"application/json"},
        body:JSON.stringify({file_id:fileId,clip:g.base,pieces:on})});
      const d=await r.json(); if(!r.ok)throw new Error(apiErr(r,d,"splice failed")); clip=d.clip; url=API+d.url;}
    const mm=mixUnwrap(o);
    hmTargets(o).forEach(x=>{x.clip=clip;x.videoUrl=url;if(x.gen)x.gen.out=clip;});
    if(mm)mixRebase(o); else if(o===mixHolder())rvLoadVideo(url);
    if(typeof exportedNames!=="undefined")exportedNames.add(clip);
    drawGenLane();
    setStatus("✨ Generated segments: enabled "+on.length+" of "+g.pieces.length+(on.length<g.pieces.length?" (off — original image)":"")+".","ok");
  }catch(e){setStatus("✨ "+e.message,"err");}
}
function drawGenLane(){
  const pic=document.querySelector("#lanes .lane.lvid"); if(!pic)return;
  let L=$("laneGen");
  if(!L){L=document.createElement("div");L.className="lane";L.id="laneGen";
    L.innerHTML="<div class='lhead'><button type='button' class='lmute' id='genAll' title='Compare: turn all generated pieces off / on'>👁</button><span class='lname' style='color:#c4b5fd'>✨ Generated</span></div><div class='lbody' id='laneGenBody'></div>";
    pic.insertAdjacentElement("afterend",L);
    $("genAll").onclick=e=>{e.stopPropagation();const g=genOf(); if(!g)return; const anyOn=g.pieces.some(x=>x.on); genSwitch(mixHolder(),G=>G.pieces.forEach(x=>x.on=!anyOn));};}
  const g=genOf(), dur=video.duration||0, bar=$("trimBar");
  let mk=$("trimGen"); if(!mk&&bar){mk=document.createElement("div");mk.id="trimGen";bar.appendChild(mk);}
  if(!g||!dur){L.style.display="none"; if(mk)mk.innerHTML=""; return;}
  L.style.display="";
  const pct=t=>Math.max(0,Math.min(100,t/dur*100));
  const esc=x=>String(x==null?"":x).replace(/&/g,"&amp;").replace(/'/g,"&#39;").replace(/</g,"&lt;");
  $("laneGenBody").innerHTML=g.pieces.map((p,i)=>"<div class='lblk gen"+(p.on?"":" off")+"' data-gi='"+i+"' style='left:"+pct(p.a)+"%;width:"+Math.max(0.6,pct(p.b)-pct(p.a))+"%' title='✨ "+esc(p.label)+" · "+tc(p.a)+"–"+tc(p.b)+" · click — "+(p.on?"off (original)":"turn on")+" · right-click — more'>"+(p.on?"✨":"○")+"</div>").join("");
  if(mk)mk.innerHTML=g.pieces.filter(p=>p.on).map(p=>"<i style='left:"+pct(p.a)+"%;width:"+Math.max(0.4,pct(p.b)-pct(p.a))+"%'></i>").join("");
  $("genAll").textContent=g.pieces.some(p=>p.on)?"👁":"◌";
  $("laneGenBody").querySelectorAll("[data-gi]").forEach(el=>{const i=+el.dataset.gi;
    el.onpointerdown=e=>e.stopPropagation();
    el.onclick=e=>{e.stopPropagation(); genSwitch(mixHolder(),G=>{G.pieces[i].on=!G.pieces[i].on;});};
    el.oncontextmenu=e=>{const p=g.pieces[i]; ctxMenu(e,[{head:"✨ "+p.label+" · "+tc(p.a)},
      {label:"▶ Watch segment",on:()=>{video.currentTime=Math.max(0,p.a-0.3);_sentStopAt=p.b+0.2;video.play();}},
      {label:p.on?"Turn off (original picture)":"Turn on",on:()=>genSwitch(mixHolder(),G=>{G.pieces[i].on=!G.pieces[i].on;})},
      {label:"Turn all off / turn all on",on:()=>$("genAll").click()}]);};});
}
// ↵ Enter in a sentence: the caption breaks to a new LINE after the word before the caret (press
// again on the same spot to remove it). Same caption — not a new one (that's Enter in Words).
function sentLineBreak(row){
  const k=+row.dataset.k, inf=sentInfo(k); if(!inf)return;
  if(row.innerText.replace(/[\s↵]+/g," ").trim()!==inf.text.replace(/\s+/g," ").trim()){renderSentsView(true);setStatus("↵ Edit saved — place the cursor and press Enter again.","");return;}
  const sel=window.getSelection(); if(!sel.rangeCount)return;
  const n=sel.anchorNode, off=sel.anchorOffset, el=n&&(n.nodeType===1?n:n.parentElement);
  let span=el&&el.closest&&el.closest("[data-wi]"), i;
  if(span){i=+span.dataset.wi; if(n.nodeType===3&&off===0)i--;}                 // caret at the very start of a word → break before it
  else{let p=(n.nodeType===3?n:n.childNodes[off-1]||n.childNodes[off]); while(p&&!(p.nodeType===1&&p.dataset&&p.dataset.wi!=null))p=p.previousSibling; i=p?+p.dataset.wi:-1;}
  const r=_sentRanges[k]; if(!r||i<r[0]||i>=r[1]-1){setStatus("↵ Place the cursor between words where the new line should go.","");return;}
  const ws=(realWords||[]).map(w=>({...w})); const on=ws[i].brk!=="nl";
  if(ws[i].brk==="soft"&&on){setStatus("↵ A new caption already starts here.","");return;}
  ws[i].brk=on?"nl":null; commitWords(ws); renderSentsView(true);
  setStatus(on?"↵ New line after «"+(ws[i].word||"")+"» (same caption). Enter there again — remove.":"↵ Line break removed.","ok");
}
// ✦ accent words / 🎨 phrase styles, shown right in the sentence (the row text stays plain words)
function sentWordsHTML(r,esc){
  const ws=realWords||[], ps=curPhraseStyles(), W=w=>w.word||w.text||"";
  const out=[]; for(let i=r[0];i<r[1];i++){const w=ws[i]; if(!w)continue;
    const ph=ps.find(p=>+w.start>=+p.start&&+w.start<+p.end);
    const dt=dateAt(i);
    const cls=(w.accent?" wacc":"")+(ph?" wphr":"")+(dt?" wdate":""), tt=(w.accent?"✦ accent":"")+(ph?(w.accent?" · ":"")+"🎨 "+(ph.name||"style"):"")+(dt?((w.accent||ph)?" · ":"")+"📅 date: "+dt.text:"");
    out.push("<span data-wi='"+i+"'"+(cls?" class='"+cls.trim()+"'":"")+(tt?" title='"+esc(tt)+"'":"")+">"+esc(W(w))+"</span>"+(w.brk==="nl"&&i<r[1]-1?"<b class='wnl' contenteditable='false' title='New line in caption (Enter here — remove)'>↵</b>":""));}
  return out.join(" ");
}
// select words in a sentence → a small bar: ✦ Accent (own colour inside the caption) · 🎨 Style (its own caption + preset)
function sentSelWords(){
  const sel=window.getSelection&&window.getSelection(); if(!sel||sel.isCollapsed||!sel.rangeCount)return null;
  const el=n=>n&&(n.nodeType===1?n:n.parentElement);
  const cap=el(sel.anchorNode)&&el(sel.anchorNode).closest(".ctext");
  if(cap){if(!(el(sel.focusNode)&&el(sel.focusNode).closest(".ctext")===cap))return null;
    const idx=[...cap.querySelectorAll("[data-wi]")].filter(s=>sel.containsNode(s,true)).map(s=>+s.dataset.wi); if(!idx.length)return null;
    return {k:+cap.dataset.c,cap:true,i0:Math.min(...idx),i1:Math.max(...idx),rect:sel.getRangeAt(0).getBoundingClientRect()};}
  const box=$("transcriptSents"); if(!box)return null;
  const row=el(sel.anchorNode)&&el(sel.anchorNode).closest(".stext"); if(!row||!box.contains(row))return null;
  if(!(el(sel.focusNode)&&el(sel.focusNode).closest(".stext")===row))return null;
  const k=+row.dataset.k, inf=sentInfo(k); if(!inf)return null;
  if(row.innerText.replace(/↵/g," ").replace(/\s+/g," ").trim()!==inf.text.replace(/\s+/g," ").trim())return {k,edited:true};   // finish the edit first (Enter)
  const idx=[...row.querySelectorAll("[data-wi]")].filter(s=>sel.containsNode(s,true)).map(s=>+s.dataset.wi);
  if(!idx.length)return null;
  return {k,i0:Math.min(...idx),i1:Math.max(...idx),rect:sel.getRangeAt(0).getBoundingClientRect()};
}
function sentToolHide(){const t=$("sentTool"); if(t)t.style.display="none";}
function sentToolShow(){
  const S=sentSelWords(); let t=$("sentTool");
  if(!S){sentToolHide();return;}
  if(!t){t=document.createElement("div");t.id="sentTool";t.className="senttool";document.body.appendChild(t);
    t.addEventListener("mousedown",e=>e.preventDefault());}   // keep the text selection while clicking the bar
  if(S.edited){t.innerHTML="<span class='stnote'>Enter — save the edit, then select words</span>";}
  else{ if(S.cap){_capWR=[S.i0,S.i1]; _wSel=S.i0;} wordToolOpen(S.i0,S.i1,S.rect,!!S.cap); return; }
  t.style.display="flex";
  const r=S.rect||{left:0,top:0,width:0}; const w=t.offsetWidth||260;
  t.style.left=Math.max(8,Math.min(window.innerWidth-w-8,r.left+r.width/2-w/2))+"px";
  t.style.top=Math.max(8,r.top-t.offsetHeight-8)+"px";
}
function sentAccent(i0,i1,on,keepBar){
  txtSnap("✦ accent"); const ws=(realWords||[]).map(w=>({...w})), id=(on===true||on==="a1")?true:on;   // true = Акцент 1, "a2"… = the others
  for(let i=i0;i<=i1&&i<ws.length;i++){if(id)ws[i].accent=id;else delete ws[i].accent;}
  if(!keepBar){sentToolHide(); window.getSelection().removeAllRanges();}
  commitWords(ws); if(txtView==="sents")renderSentsView(true);
  const L=accList(), j=L.findIndex(a=>a.id===(id===true?"a1":id));
  setStatus(id?"✦ "+(j>=0?accName(L[j],j):"Accent")+". To change how it looks — Style → ✦ Accents (color, font, italic, size, outline, shadow, box).":"✦ Accent removed.","ok");
}
// ---------- ✎ Sentence style: one caption, edited with ALL the Style controls ----------
// A sentence keeps only what you CHANGED (diff) on top of the caption style (and, optionally, a
// preset's look) — change the base later and the sentence follows, except for its own changes.
var _sentEdit=null;   // {rec, base, k} while the Style tab edits one sentence
const SE_SKIP=new Set(["holdLast","scrimFade"]);            // clip-wide settings: not per sentence
const SE_POS=["marginBottom","boxOffsetY"];                 // position: from the caption style unless asked
function presetLook(name,withPos){const c=presetToCtrl(name),o={...c}; if(!withPos)SE_POS.forEach(k=>delete o[k]); SE_SKIP.forEach(k=>delete o[k]); return o;}
function phraseStart(m,base){base=base||_ctrlBase||readControls(); return m.name?{...base,...presetLook(m.name,m.presetPos)}:{...base};}
function phraseCtrl(m){
  if(_sentEdit&&_sentEdit.rec===m)return {...readPanel(),...Object.fromEntries([...SE_SKIP].map(k=>[k,_sentEdit.base[k]]))};   // live while editing
  if(m.diff||m.name)return {...phraseStart(m),...(m.diff||{})};
  return m.ctrl||readControls();   // an old project: a full snapshot
}
function ctrlDiff(a,b){const d={}; Object.keys(a).forEach(k=>{if(!SE_SKIP.has(k)&&JSON.stringify(a[k])!==JSON.stringify(b[k]))d[k]=a[k];}); return d;}
function sentRec(k,create){
  const r=_sentRanges[k], ws=realWords||[]; if(!r||!ws[r[0]])return null;
  const a=+ws[r[0]].start, b=ws[r[1]]?Math.max(+ws[r[1]-1].start+0.001,+ws[r[1]].start-0.0005):+ws[r[1]-1].end+0.05;
  const arr=curPhraseStyles();
  let m=arr.find(x=>Math.abs(x.start-a)<0.02&&Math.abs(x.end-b)<0.05);
  if(!m&&create){for(let j=arr.length-1;j>=0;j--)if(arr[j].end>a&&arr[j].start<b)arr.splice(j,1);
    m={start:fl3(a),end:fl3(b-0.0005),diff:{}}; arr.push(m); arr.sort((x,y)=>x.start-y.start);}
  return m;
}
const fl3=x=>Math.floor((+x+1e-9)*1000)/1000;   // region edges just BELOW a word start (3.1799… must not land in the region that ends at 3.18)
function recFor(a,b,create){
  const arr=curPhraseStyles();
  let m=arr.find(x=>Math.abs(x.start-a)<0.02&&Math.abs(x.end-b)<0.05);
  if(m&&create&&a<m.start)m.start=fl3(a);   /* 2.20.3: «almost the same start» still covers the first word (0.00 s vs 0.017 s) */
  if(!m&&create){for(let j=arr.length-1;j>=0;j--)if(arr[j].end>a&&arr[j].start<b)arr.splice(j,1);
    m={start:fl3(a),end:fl3(b-0.0005),diff:{}}; arr.push(m); arr.sort((x,y)=>x.start-y.start);}
  return m;
}
function sentEditStart(k,presetName,capRange){
  if(_sentEdit)sentEditDone();
  const m=capRange?recFor(capRange[0],capRange[1],true):sentRec(k,true); if(!m)return;
  if(m.ctrl&&!m.diff){m.diff=ctrlDiff(m.ctrl,readPanel());delete m.ctrl;}   // old snapshot → a diff against today's base
  if(presetName!==undefined){m.name=presetName||null;m.diff={};}
  const base=readPanel();
  _sentEdit={rec:m,base,k,cap:!!capRange,ap:window._activePreset};   if(typeof renderPresetRail==="function")renderPresetRail(); if(typeof renderTitleGroup==="function"){renderTitleGroup(); if(titleEditing()&&$("grpTitleSt"))$("grpTitleSt").open=true;}   /* 2.22.8: Style → ▤ Title */
  writeControls({...phraseStart(m,base),...(m.diff||{})});
  {const T=typeof titleEditing==="function"&&titleEditing(), n=m.name||(T?Object.keys(savedStyles||{}).find(x=>isTitlePreset(x)&&!presetDirty(x)):(Object.keys(m.diff||{}).length?null:_sentEdit.ap));   // 2.29.0: the preset's name is this caption's own, and «all text» gets its name back after ✓ Done
    window._activePreset=n||null; window._activePresetK=k;}
  if(typeof insTab==="function")insTab("style");
  sentEditBanner(); if(capRange)renderCapsView(true); else renderSentsView(true);
  if(typeof invalidateLayout==="function")invalidateLayout(); if(typeof scheduleExact==="function")scheduleExact();
  const t0=capRange?capRange[0]:(sentInfo(k)||{}).start; if(t0!=null&&videoLoaded){try{video.currentTime=t0+0.05;}catch(_){}}
  setStatus("✎ Editing style "+(capRange?"caption ":"sentence ")+(k+1)+" — all Style settings apply only to it. ✓ Done — back to all.","ok");
}
function sentEditDone(reset){
  const E=_sentEdit; if(!E)return;
  const m=E.rec, start=phraseStart(m,E.base);
  const T=titleEditing(); m.diff=ctrlDiff(readPanel(),start); if(T)m.diff.lyrOn=!!readPanel().lyrOn;   // 2.31.0: a title keeps saying what it is, whatever all the text becomes later
  window._activePreset=E.ap||null; window._activePresetK=null;
  _sentEdit=null; if(typeof renderPresetRail==="function")renderPresetRail(); if(typeof renderTitleGroup==="function")renderTitleGroup();
  const arr=curPhraseStyles();
  if(reset||(!m.name&&!Object.keys(m.diff).length)){const i=arr.indexOf(m); if(i>=0)arr.splice(i,1);}
  writeControls(E.base); _effCache={k:"",t:0,v:null};
  sentEditBanner(); if(txtView==="caps")renderCapsView(true); else renderSentsView(true);
  if(typeof invalidateLayout==="function")invalidateLayout(); if(typeof scheduleExact==="function")scheduleExact();
  if(typeof saveProjectSoon==="function")saveProjectSoon();
  setStatus(reset?"↺ Sentence is back in caption style.":("✓ Sentence style saved ("+(Object.keys(m.diff).length||"without")+" changes"+(m.name?", from preset «"+m.name+"»":"")+")."),"ok");
}
function sentEditBanner(){
  const pane=document.querySelector("#quickPanel .ipane[data-ip='style']")||$("panelContent"); if(!pane)return;
  let b=$("sentEditBar");
  if(!_sentEdit){if(b)b.remove(); document.body.classList.remove("sentedit"); if(typeof chgMarkStyle==="function")chgMarkStyle(); return;}
  if(!b){b=document.createElement("div");b.id="sentEditBar";pane.insertBefore(b,pane.firstChild);}
  const inf=_sentEdit.cap?{text:capText(_sentEdit.k)}:(sentInfo(_sentEdit.k)||{text:""});
  b.innerHTML="<div><b>✎ Editing "+(_sentEdit.cap?"caption ":"sentence ")+(_sentEdit.k+1)+"</b>"+(_sentEdit.rec.name?" · from preset «"+String(_sentEdit.rec.name).replace(/</g,"&lt;")+"»":"")+"<br><span>«"+String(inf.text).replace(/</g,"&lt;").slice(0,60)+"»</span></div>"
    +"<button type='button' id='seDone' class='primary'>✓ Done</button><button type='button' id='seReset' class='ghost' title='Remove custom sentence style'>↺ Same as others</button>";
  document.body.classList.add("sentedit");
  $("seDone").onclick=()=>sentEditDone(false); $("seReset").onclick=()=>sentEditDone(true);
  if(typeof chgMarkStyle==="function")setTimeout(chgMarkStyle,0);   // ◧ 2.25.0: dots on this caption's own fields
}
document.addEventListener("keydown",e=>{if(e.key==="Escape"&&_sentEdit&&!(e.target&&e.target.closest&&e.target.closest("input,textarea,[contenteditable='true']")))sentEditDone(false);});
// while editing, every panel change re-lays the caption (the server layout uses the regions too)
["input","change"].forEach(ev=>document.addEventListener(ev,e=>{if(!(e.target&&e.target.closest&&e.target.closest("#panelContent,#quickPanel")))return;
  if(_sentEdit){if(typeof scheduleLayout==="function")scheduleLayout();}
  clearTimeout(window._pdT); window._pdT=setTimeout(()=>{if(typeof presetDirtyCheck==="function")presetDirtyCheck();},150);},true));
// right-click a sentence (or the words you selected) → everything you can do with it
function sentContext(e){
  const row=e.target.closest&&e.target.closest(".srow"); if(!row)return;
  e.preventDefault();
  const k=+row.dataset.k, inf=sentInfo(k); if(!inf)return;
  const S=sentSelWords(), sel=S&&!S.edited&&S.k===k?S:null;
  const ws=realWords||[], r=_sentRanges[k];
  const i0=sel?sel.i0:r[0], i1=sel?sel.i1:r[1]-1;
  const allAcc=ws.slice(i0,i1+1).every(w=>w.accent);
  const wEl=e.target.closest("[data-wi]"), wi=wEl?+wEl.dataset.wi:-1;
  const m=sentRec(k,false);
  const what=sel?"«"+ws.slice(i0,i1+1).map(w=>w.word).join(" ").slice(0,30)+"»":"sentence "+(k+1);
  ctxMenu(e,[{head:what+" · voice"},
    {label:"▶ Play",on:()=>{if(videoLoaded){video.currentTime=Math.max(0,inf.start-0.05);_sentStopAt=inf.end+0.12;video.play();}}},
    {label:"🎙 Re-voice sentence",on:()=>voiceSentences(k,k+1)},
    {label:"✂ Remove sentence",on:()=>cutSentences(k,k+1)},
    "-",{label:"Breaks, highlights, caption style → Captions tab",on:()=>document.querySelector("#txtViewSeg button[data-v=caps]").click()}]);
}

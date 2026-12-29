// ---------- 🎚 Audio lanes: Clip audio · Music · SFX as LAYERS, never baked ----------
// The hook keeps its clean clip (mix.base: picture + voice) and a list of layers. Every change on
// a lane (mute, volume, move, delete, another take) rebuilds the playback clip on the server from
// base + layers (/api/audio/mix, same inputs → same cached file), so what you hear is what Export
// gets, and nothing is ever stuck in the sound. Cut / re-voice work on the base, then re-mix.
const LANE_DEF=(()=>{try{return JSON.parse(localStorage.getItem("cs_laneDef")||"{}")||{};}catch(_){return {};}})();
function laneDefSave(){try{localStorage.setItem("cs_laneDef",JSON.stringify(LANE_DEF));}catch(_){}}
function mixHolder(){return openHookRef()||variants[activeVar]||null;}
function mixOf(o,create){
  if(!o)return null;
  if(!o.mix&&create){
    let base=o.clip, url=o.videoUrl;
    const top=(typeof hmTop==="function")?hmTop(o):null;   // music baked the OLD way → start from the clip before it
    if(top){base=top.clip;url=top.videoUrl;hmTargets(o).forEach(x=>{const s=x._rvFrom;if(s&&s.length&&s[s.length-1]===top)s.pop();});}
    o.mix={base,baseUrl:url,orig:{vol:1,mute:false},music:null,sfx:[],sfxMute:false,out:null};
  }
  return o.mix||null;
}
function musicZone(o){const m=o&&o.mix;
  if(m&&m.music&&m.music.own){const tr=o.trim||null;return tr?[+tr[0],+tr[1]]:null;}   // your own track: the whole kept clip, body included
  return hmZone(o);}
function mixActive(m){return !!m&&(!!(m.orig&&m.orig.isolate)||!!(m.music&&!m.music.mute)||(!m.sfxMute&&m.sfx.some(s=>!s.mute))||!!m.orig.mute||Math.abs((m.orig.vol??1)-1)>0.001);}
function mixSetMusic(o,t){
  const m=mixOf(o,true), p=m.music;
  m.music={name:t.name,url:t.url,length:t.length,label:hmTakeLabel(o,t),sfx:t.sfx||"",
    volume:p?p.volume:(LANE_DEF.mVol??0.35),duck:p?p.duck:(LANE_DEF.duck??true),strip:p?p.strip:(LANE_DEF.strip??true),mute:false};
}
const _mixSeq=new WeakMap(), _mixT=new WeakMap();
function mixSoon(o,ms){if(!o||!o.mix)return;clearTimeout(_mixT.get(o));_mixT.set(o,setTimeout(()=>mixRun(o),ms==null?350:ms));}
function mixLoadVideo(url){
  if(!url||video.src===url||video.src.endsWith(url.replace(API,"")))return;
  const t=video.currentTime||0, playing=!video.paused;
  video.src=url;
  video.onloadedmetadata=()=>{videoLoaded=true;try{video.currentTime=Math.min(t,video.duration||t);}catch(_){}if(playing)video.play().catch(()=>{});};
}
async function mixRun(o){
  const m=o&&o.mix; if(!m||!fileId)return;
  const seq=(_mixSeq.get(o)||0)+1; _mixSeq.set(o,seq);
  let clip=m.base, url=mixBaseUrl(m);
  if(mixActive(m)){
    laneBusy(true);
    try{
      const r=await fetch(API+"/api/audio/mix",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({
        file_id:fileId,base:m.base,zone:musicZone(o),base_volume:m.orig.mute?0:(m.orig.vol??1),
        music:(m.music&&!m.music.mute)?(()=>{const z=musicZone(o)||[0,video.duration||0], at=m.music.at!=null?+m.music.at:null;
          return {name:m.music.name,volume:m.music.volume,duck:m.music.duck,strip:m.music.strip,sfx:m.music.sfx||"",
            ...(at!=null?{start:Math.max(+z[0],at),offset:Math.max(0,+z[0]-at)}:{})};})():null,
        sfx:m.sfxMute?[]:m.sfx.filter(s=>!s.mute).map(s=>({name:s.name,at:s.at,volume:s.volume})),isolate:!!(m.orig&&m.orig.isolate)})});
      const d=await r.json(); if(!r.ok)throw new Error(apiErr(r,d,"mix failed"));
      clip=d.clip; url=API+d.url;
    }catch(e){if(_mixSeq.get(o)===seq){laneBusy(false);setStatus("🎚 Audio: "+e.message,"err");}return;}
    if(_mixSeq.get(o)!==seq)return;   // a newer change is already on its way
    laneBusy(false);
  } else if(_mixSeq.get(o)===seq) laneBusy(false);   // 2.1.40: a newer «nothing to mix» run must clear the label an older run left on
  m.out=(clip===m.base)?null:clip;
  hmTargets(o).forEach(x=>{x.clip=clip;x.videoUrl=url;});
  if(typeof exportedNames!=="undefined")exportedNames.add(clip);
  if(o===mixHolder())mixLoadVideo(url);
  if(typeof renderHookStrip==="function")renderHookStrip();
}
// cut / re-voice must work on the CLEAN clip (voice + picture), not on the mix
const mixBaseUrl=m=>m.baseUrl||(API+"/clip/"+fileId+"/"+m.base);
function mixUnwrap(o){const m=o&&o.mix; if(m&&o.clip!==m.base){const T=hmTargets(o);T.forEach(x=>{x.clip=m.base;x.videoUrl=mixBaseUrl(m);});} return m;}
function mixRebase(o){const m=o&&o.mix; if(!m)return; m.base=o.clip; m.baseUrl=o.videoUrl; mixRun(o);}
function mixBaseClip(clip){const all=[mixHolder()].concat(editPack||[]).filter(Boolean);const o=all.find(x=>x.clip===clip&&x.mix);return o?o.mix.base:clip;}
function laneBusy(on){const el=$("laneBusy");if(!el)return; clearTimeout(window._laneBusyT);
  el.style.display=on?"block":"none"; el.textContent="🎚 mixing audio…";
  if(on)window._laneBusyT=setTimeout(()=>{el.style.display="none";},90000);}   // never stuck: a mix takes seconds

// ---- drawing ----
let _laneSel=null;   // {kind:"orig"|"music"|"sfx"|"add", i, at}
const _peaks=new Map(), _zoneKey=new WeakMap();
function laneT(e,body){const r=body.getBoundingClientRect(),dur=video.duration||0;return Math.max(0,Math.min(dur,(e.clientX-r.left)/r.width*dur));}
function drawLanes(){
  const o=mixHolder(), m=o&&o.mix, dur=video.duration||0; if(!$("lanes")||!dur)return;
  const pct=t=>Math.max(0,Math.min(100,t/dur*100));
  const esc=s=>String(s==null?"":s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/"/g,"&quot;");
  // mute buttons + lane state
  const setMute=(k,off)=>{const b=document.querySelector(".lmute[data-lm='"+k+"']");if(b){b.textContent=off?"🔇":"🔊";b.classList.toggle("off",!!off);}};
  setMute("orig",m&&m.orig.mute); setMute("music",m&&m.music&&m.music.mute); setMute("sfx",m&&m.sfxMute);
  $("laneOrig").classList.toggle("off",!!(m&&m.orig.mute)); $("laneMusic").classList.toggle("off",!!(m&&m.music&&m.music.mute)); $("laneSfx").classList.toggle("off",!!(m&&m.sfxMute));
  $("laneOrigName").textContent=((m&&m.orig&&m.orig.isolate)||(m&&m.music&&m.music.strip&&!m.music.mute))?"Voice only":"Clip audio";
  $("laneOrigName").title=(m&&m.music&&m.music.strip&&!m.music.mute)?"Old music removed (ElevenLabs Audio Isolation) — voice only":"The clip’s own audio: voice + whatever was already in it";
  document.querySelectorAll(".lbody[data-lane]").forEach(b=>b.classList.toggle("sel",!!(_laneSel&&_laneSel.kind===b.dataset.lane&&_laneSel.kind!=="sfx")));
  // ♪ music: one block over its zone
  const mb=$("laneMusicBody");
  if(m&&m.music){const z=musicZone(o)||[0,dur], at=m.music.at!=null?+m.music.at:+z[0], a=Math.max(+z[0],at), e=Math.min(dur,z[1],at+(+m.music.length||1e6));
    mb.innerHTML="<div class='lblk music"+(_laneSel&&_laneSel.kind==="music"?" sel":"")+"' data-blk='music' style='left:"+pct(a)+"%;width:"+Math.max(0.5,pct(e)-pct(a))+"%' title='Click — music settings · right-click — menu'>"+(m.music.own?"🎵 ":"♪ ")+esc(m.music.label)+"<span class='lx' data-x='music' title='Remove music'>✕</span></div>";}
  else mb.innerHTML="<div class='lempty'>No music · <b data-go='music'>♪ Generate</b>&nbsp;in Hook music on the left — it will land here</div>";
  // 🔊 sfx blocks
  const sb=$("laneSfxBody"), list=(m&&m.sfx)||[];
  sb.innerHTML=list.length?list.map((s,i)=>"<div class='lblk sfx"+(_laneSel&&_laneSel.kind==="sfx"&&_laneSel.i===i?" sel":"")+"' data-blk='sfx' data-i='"+i+"' style='left:"+pct(s.at)+"%;width:"+Math.max(0.8,pct(s.at+(s.length||0.5))-pct(s.at))+"%"+(s.mute?";opacity:.35":"")+"' title='«"+esc(s.label)+"» @ "+tc(s.at)+" · drag to move · click — settings'>"+esc(s.label)+"<span class='lx' data-x='sfx' data-i='"+i+"' title='Delete'>✕</span></div>").join("")
    +(_laneSel&&_laneSel.kind==="add"?"<div class='lblk sfx' style='left:"+pct(_laneSel.at)+"%;width:6px;opacity:.6;pointer-events:none'></div>":"")
    :"<div class='lempty'>"+(FOLEY_ON?"Drag along the track — auto sounds for the piece’s picture · ":"")+"Double-click — sound at this spot (🎙 you can dictate) · or ＋</div>";
  if(_laneSel&&_laneSel.kind==="foley")sb.innerHTML+="<div class='lblk' style='left:"+pct(_laneSel.a)+"%;width:"+Math.max(0.5,pct(_laneSel.b)-pct(_laneSel.a))+"%;background:rgba(251,146,60,.25);border:1px dashed #fb923c;pointer-events:none'></div>";
  // 2.0: Music / SFX lanes only when something is on them (or you're adding a sound)
  const hasMu=!!(m&&m.music), hasFx=!!(m&&m.sfx.length)||!!(_laneSel&&(_laneSel.kind==="add"||_laneSel.kind==="foley"));
  $("laneMusic").style.display=hasMu?"":"none"; $("laneSfx").style.display=hasFx?"":"none";
  if($("addMusicBtn"))$("addMusicBtn").style.display=hasMu?"none":"";
  drawWave(o);
  if(typeof drawGenLane==="function")drawGenLane();
  renderLaneEdit();
  // the music follows the trim / body: when its zone moves, re-mix (debounced)
  if(m&&m.music&&!m.music.mute){const k=JSON.stringify(musicZone(o));const was=_zoneKey.get(m);_zoneKey.set(m,k);if(was!=null&&was!==k)mixSoon(o,700);}
}
async function drawWave(o){
  const cv=$("waveOrig"); if(!cv||!o||!fileId)return;
  const clip=(o.mix&&o.mix.base)||o.clip; if(!clip)return;
  const w=Math.max(100,Math.min(Math.floor(16000/(window.devicePixelRatio||1)),Math.round(cv.clientWidth))), hh=Math.max(10,cv.clientHeight), dpr=window.devicePixelRatio||1, n=Math.round(w/2);
  const key=clip+"|"+n;
  if(!_peaks.has(key)){_peaks.set(key,null);
    try{const r=await fetch(API+"/api/waveform?file_id="+encodeURIComponent(fileId)+"&clip="+encodeURIComponent(clip)+"&n="+n);const d=await r.json();_peaks.set(key,r.ok?d.peaks:[]);}catch(_){_peaks.set(key,[]);}
    return drawWave(o);}
  const pk=_peaks.get(key); if(!pk)return;
  cv.width=w*dpr; cv.height=hh*dpr; const c=cv.getContext("2d"); c.scale(dpr,dpr); c.clearRect(0,0,w,hh);
  c.fillStyle="#5eead4"; const bw=w/pk.length;
  pk.forEach((v,i)=>{const y=Math.max(1,v*(hh-6));c.fillRect(i*bw,(hh-y)/2,Math.max(1,bw-0.6),y);});
}
function renderLaneEdit(){
  const ed=$("laneEdit"), o=mixHolder(), m=o&&o.mix; if(!ed)return;
  const s=_laneSel; if(!s||(s.kind!=="add"&&s.kind!=="orig"&&s.kind!=="regen"&&s.kind!=="foley"&&!m)){ed.style.display="none";ed.innerHTML="";return;}
  if(ed.contains(document.activeElement)&&((document.activeElement.tagName==="INPUT"&&document.activeElement.type==="text")||document.activeElement.tagName==="TEXTAREA"))return;   // never re-render under the caret
  if(s.kind==="regen"){rgRender(ed,s);return;}
  if(s.kind==="foley"){fyRender(ed,s);return;}
  const esc=x=>String(x==null?"":x).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/"/g,"&quot;");
  let h="";
  if(s.kind==="add"){
    h="🔊 New sound at <b>"+tc(s.at)+"</b>: <input type='text' id='leTxt' placeholder='wooden door slam · fast whoosh · single heartbeat · glass shatter' value='"+esc(s.text||"")+"'>"
      +"<select id='leDur' title='Length'><option value=''>auto</option><option>0.5</option><option>1</option><option>2</option><option>3</option><option>5</option></select>"
      +"<button type='button' class='primary' id='leGo' style='font-size:11px;padding:5px 12px'>Generate</button><button type='button' class='ghost' id='leX' style='font-size:11px'>✕</button>"
      +"<span class='lhint'>Short and specific — one sound: «single wooden door slam», not «sounds for a scene». Don’t like it? ↻ Another version.</span>";
  }else if(s.kind==="orig"){
    const v=m?Math.round((m.orig.vol??1)*100):100;
    const dz=(()=>{const d=video.duration||0,a=pf($("trimIn").value,0),b=pf($("trimOut").value,d)||d;return (a>0.05||b<d-0.05)?[a,b]:null;})();
    h="<b>"+$("laneOrigName").textContent+"</b> · Volume <input type='range' id='leVol' min='0' max='150' data-def='100' value='"+v+"'><span id='leVolL'>"+v+"%</span>"
      +"<span style='flex-basis:100%;display:flex;gap:6px;align-items:center;flex-wrap:wrap'><span>⬇ "+(dz?"In–Out range "+tc(dz[0])+"–"+tc(dz[1]):"whole clip")+":</span>"
      +"<button type='button' class='tmini' id='leXMusic' title='ElevenLabs Stem Separation: everything except voice (music + what was in effects)'>♪ Music only</button>"
      +"<button type='button' class='tmini' id='leXVoice' title='Voice only (same split)'>🗣 Voice only</button>"
      +"<button type='button' class='tmini' id='leXRaw' title='Clip audio as is, mp3'>Audio as is</button></span>"
      +"<span class='lhint'>"+(m&&m.music&&m.music.strip?"Old music removed from the clip (Audio Isolation) — voice only here. To restore it, uncheck «Remove old music» under music.":"The clip’s own audio: voice and everything already in it.")+"</span>";
  }else if(s.kind==="music"&&m.music){
    const v=Math.round(m.music.volume*100);
    h="<b>♪ "+esc(m.music.label)+"</b> · Volume <input type='range' id='leVol' min='0' max='100' data-def='"+(m.music.own?80:35)+"' value='"+v+"'><span id='leVolL'>"+v+"</span>"
      +"<label title='Music ducks when the voice plays'><input type='checkbox' id='leDuck'"+(m.music.duck?" checked":"")+">Duck under voice</label>"
      +"<label title='Remove the old music from the clip (ElevenLabs Audio Isolation), keep only the voice'><input type='checkbox' id='leStrip'"+(m.music.strip?" checked":"")+">Remove old music</label>"
      +"<button type='button' class='tmini' id='lePlay'>▶ Track alone</button>"
      +"<a class='tmini' style='text-decoration:none;color:var(--txt);border-radius:6px' href='"+API+m.music.url+"' download='"+esc(m.music.label.replace(/[^\w.-]+/g,"_"))+".mp3' title='Generated track as is — full length, no voice'>⬇ Track</a>"
      +"<button type='button' class='tmini' id='leStems' title='Separate full-length WAVs from zero: voice · music (as placed, no ducking) · SFX — so you can add your own sound design in AE'>⬇ Stems</button>"
      +"<button type='button' class='tmini' id='leDel'>✕ Remove music</button>";
  }else if(s.kind==="sfx"&&m.sfx[s.i]){
    const x=m.sfx[s.i], v=Math.round((x.volume??0.9)*100);
    h="<b>🔊 «"+esc(x.label)+"»</b> @ "+tc(x.at)+" · Volume <input type='range' id='leVol' min='0' max='150' data-def='90' value='"+v+"'><span id='leVolL'>"+v+"%</span>"
      +"<button type='button' class='tmini' id='lePlay'>▶ Solo</button><button type='button' class='tmini' id='leAgain' title='Same description — new sound version'>↻ Another version</button>"
      +"<button type='button' class='tmini' id='leDel'>✕ Delete</button><button type='button' class='tmini' id='leStems' title='Voice · music · SFX as separate WAVs for AE'>⬇ Stems</button><span class='lhint'>Drag the block along the lane to move it. Delete to remove.</span>";
  }else{ed.style.display="none";return;}
  ed.innerHTML=h; ed.style.display="flex";
  const on=(id,ev,fn)=>{const e=$(id);if(e)e[ev]=fn;};
  on("leX","onclick",()=>{_laneSel=null;drawLanes();});
  on("leGo","onclick",()=>laneAddSfx());
  if($("leTxt"))addMic($("leTxt"));
  if($("leTxt")){$("leTxt").onkeydown=e=>{if(e.key==="Enter"){e.preventDefault();laneAddSfx();}if(e.key==="Escape"){_laneSel=null;drawLanes();}};$("leTxt").oninput=e=>{s.text=e.target.value;};setTimeout(()=>{try{$("leTxt").focus();}catch(_){}} ,0);}
  on("leVol","oninput",e=>{const v=+e.target.value;$("leVolL").textContent=v+(s.kind==="music"?"":"%");
    if(s.kind==="orig"){mixOf(o,true).orig.vol=v/100;} else if(s.kind==="music")m.music.volume=v/100; else m.sfx[s.i].volume=v/100;
    if(s.kind==="music")LANE_DEF.mVol=v/100,laneDefSave();});
  on("leVol","onchange",()=>mixSoon(o,50));
  on("leDuck","onchange",e=>{m.music.duck=e.target.checked;LANE_DEF.duck=m.music.duck;laneDefSave();mixSoon(o,50);});
  on("leStrip","onchange",e=>{m.music.strip=e.target.checked;LANE_DEF.strip=m.music.strip;laneDefSave();mixSoon(o,50);drawLanes();});
  on("lePlay","onclick",()=>{const a=$("sfxAudio"),src=s.kind==="music"?m.music.url:m.sfx[s.i].url;video.pause();a.src=API+src;a.volume=Math.min(1,s.kind==="music"?0.8:(m.sfx[s.i].volume??0.9));a.play().catch(()=>{});});
  on("leAgain","onclick",()=>laneAgain(s.i));
  on("leStems","onclick",()=>laneStems());
  on("leXMusic","onclick",()=>laneExtract("music"));
  on("leXVoice","onclick",()=>laneExtract("voice"));
  on("leXRaw","onclick",()=>laneExtract("audio"));
  on("leDel","onclick",()=>laneDelete(s));
}
// ---- actions ----
function laneSelect(sel){_laneSel=sel;drawLanes();}
function laneDelete(s){
  const o=mixHolder(), m=o&&o.mix; if(!m||!s)return;
  if(s.kind==="music"){m.music=null;setStatus("♪ Music removed from the hook — audio is back to original. To restore, pick a version on the left in Hook music.","ok");if(typeof hmRenderList==="function")hmRenderList();}
  else if(s.kind==="sfx"){const x=m.sfx.splice(s.i,1)[0];setStatus("🔊 «"+(x&&x.label)+"» deleted.","ok");}
  _laneSel=null; drawLanes(); mixSoon(o,30);
}
// ⬇ The music (or the voice) OUT of any clip — ElevenLabs Stem Separation, cached per clip + zone.
// Zone = trim In–Out when set (e.g. one loop of an animation), else the whole clip.
async function laneExtract(kind){
  try{await ensureSessionClip();}catch(e){setStatus("⬇ "+e.message,"err");return;}
  const o=mixHolder(); if(!o)return; const src=(o.mix&&o.mix.base)||o.clip;
  const d0=video.duration||0,a=pf($("trimIn").value,0),b=pf($("trimOut").value,d0)||d0, zone=(a>0.05||b<d0-0.05)?[+a.toFixed(3),+b.toFixed(3)]:null;
  busyStart(kind==="audio"?"⬇ Preparing audio…":"⬇ Separating "+(kind==="music"?"music":"voice")+" (ElevenLabs)…");
  try{const r=await fetch(API+"/api/audio/extract_music",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({file_id:fileId,clip:src,zone})});
    const d=await r.json(); if(!r.ok)throw new Error(apiErr(r,d,"extract failed"));
    const url=d[kind]; if(!url)throw new Error("ElevenLabs didn’t return a separate voice — only music.");
    const el=document.createElement("a");el.href=API+url;el.download=(d.name||"clip")+"_"+kind+".mp3";document.body.appendChild(el);el.click();el.remove();
    busyDone("Done"); setStatus("⬇ "+(kind==="music"?"Music without voice":kind==="voice"?"Voice separately":"Audio as is")+(zone?" ("+tc(zone[0])+"–"+tc(zone[1])+")":"")+" — downloaded."+(kind==="music"?" Effects already in the clip stay along with the music.":""),"ok");
  }catch(e){busyStop();setStatus("⬇ "+e.message,"err");}
}
// ⬇ Stems: voice · music · sfx as separate WAVs (full clip length, from 0) for sound design in AE
async function laneStems(){
  const o=mixHolder(), m=o&&o.mix; if(!m){setStatus("No audio layers on this clip.","");return;}
  busyStart("⬇ Preparing stems (voice · music · SFX)…");
  try{const r=await fetch(API+"/api/audio/stems",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({
      file_id:fileId,base:m.base,zone:musicZone(o),base_volume:m.orig.mute?0:(m.orig.vol??1),
      music:m.music?{name:m.music.name,volume:m.music.volume,duck:m.music.duck,strip:m.music.strip}:null,
      sfx:m.sfx.filter(x=>!x.mute).map(x=>({name:x.name,at:x.at,volume:x.volume}))})});
    const d=await r.json(); if(!r.ok)throw new Error(apiErr(r,d,"stems failed"));
    const a=document.createElement("a");a.href=API+d.url;a.download=d.url.split("/").pop();document.body.appendChild(a);a.click();a.remove();
    busyDone("Stems ready"); setStatus("⬇ "+d.files+" WAV in zip: all full clip length, from zero — place in AE at frame 0.","ok");
  }catch(e){busyStop();setStatus("Stems: "+e.message,"err");}
}
async function laneAddSfx(){
  const s=_laneSel; if(!s||s.kind!=="add")return;
  const txt=(($("leTxt")||{}).value||s.text||"").trim(); if(!txt){setStatus("Describe the sound, e.g. «single wooden door slam».","err");return;}
  try{await ensureSessionClip();}catch(e){setStatus("SFX: "+e.message,"err");return;}
  const o=mixHolder(); if(!o)return; const dur=$("leDur")&&$("leDur").value?+$("leDur").value:null;
  busyStart("🔊 Generating «"+txt+"»…");
  try{const r=await fetch(API+"/api/sfx/generate",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({file_id:fileId,prompt:txt,duration:dur})});
    const d=await r.json(); if(!r.ok)throw new Error(apiErr(r,d,"sfx failed"));
    const m=mixOf(o,true); m.sfx.push({name:d.name,url:d.url,at:+(+s.at).toFixed(3),length:d.length,label:txt,prompt:txt,dur,volume:0.9});
    m.sfx.sort((a,b)=>a.at-b.at); _laneSel={kind:"sfx",i:m.sfx.findIndex(x=>x.name===d.name)};
    busyDone("Timeline audio"); setStatus("🔊 «"+txt+"» @ "+tc(s.at)+" — on the SFX track. Not right? ↻ Another version or ✕.","ok");
    drawLanes(); await mixRun(o);
  }catch(e){busyStop();setStatus("SFX: "+e.message,"err");}
}
async function laneAgain(i){
  const o=mixHolder(), m=o&&o.mix, x=m&&m.sfx[i]; if(!x)return;
  if(x.foley){fyStart({a:x.foley.a,b:x.foley.b,text:x.foley.prompt||""},x);return;}
  busyStart("🔊 One more version of «"+x.label+"»…");
  try{const r=await fetch(API+"/api/sfx/generate",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({file_id:fileId,prompt:x.prompt||x.label,duration:x.dur||null})});
    const d=await r.json(); if(!r.ok)throw new Error(apiErr(r,d,"sfx failed"));
    x.name=d.name;x.url=d.url;x.length=d.length; busyDone("New version"); drawLanes(); await mixRun(o);
    const a=$("sfxAudio"); video.pause(); a.src=API+x.url; a.volume=Math.min(1,x.volume??0.9); a.play().catch(()=>{});
  }catch(e){busyStop();setStatus("SFX: "+e.message,"err");}
}
function laneMute(k){
  const o=mixHolder(); if(!o)return; const m=mixOf(o,true);
  if(k==="orig")m.orig.mute=!m.orig.mute;
  else if(k==="music"){if(!m.music){setStatus("Nothing on the ♪ Music track yet.","");return;} m.music.mute=!m.music.mute;}
  else m.sfxMute=!m.sfxMute;
  drawLanes(); mixSoon(o,30);
}
(function wireLanes(){
  const L=$("lanes"); if(!L)return;
  L.querySelectorAll(".lmute").forEach(b=>b.onclick=()=>laneMute(b.dataset.lm));
  if($("sfxAddBtn"))$("sfxAddBtn").onclick=()=>laneSelect({kind:"add",at:curFrame()/fps()});
  if($("laneOrigDl"))$("laneOrigDl").onclick=e=>{e.stopPropagation();laneSelect({kind:"orig"});};
  if($("sfxAutoBtn")&&!FOLEY_ON)$("sfxAutoBtn").style.display="none";
  if($("sfxAutoBtn"))$("sfxAutoBtn").onclick=()=>{const o=mixHolder(), z=(o&&hmZone(o))||[0,video.duration||0];
    laneSelect({kind:"foley",a:Math.max(0,z[0]),b:Math.min(video.duration||z[1],z[1]),text:""});};
  let drag=null;
  L.addEventListener("mousedown",e=>{
    if(e.button===2)return;
    const body=e.target.closest&&e.target.closest(".lbody[data-lane]"); if(!body)return;
    const go=e.target.closest("[data-go]"); if(go){e.preventDefault();openHookMusic();return;}
    const x=e.target.closest("[data-x]"); if(x){e.preventDefault();e.stopPropagation();laneDelete({kind:x.dataset.x,i:+x.dataset.i});return;}
    const blk=e.target.closest(".lblk[data-blk]");
    if(blk&&blk.dataset.blk==="sfx"){const i=+blk.dataset.i, m=mixHolder().mix;
      drag={i,x0:e.clientX,at0:m.sfx[i].at,body,moved:false}; e.preventDefault(); return;}
    if(blk&&blk.dataset.blk==="music"){const o=mixHolder(), mu=o&&o.mix&&o.mix.music; if(!mu){laneSelect({kind:"music"});return;}
      const z=musicZone(o)||[0,video.duration||0]; drag={music:true,x0:e.clientX,at0:(mu.at!=null?+mu.at:+z[0]),z,body,moved:false,el:blk}; e.preventDefault(); return;}
    // SFX lane: drag = pick a piece for auto sounds; a plain click still scrubs
    if(body.dataset.lane==="sfx"&&FOLEY_ON){const x0=e.clientX, t0=laneT(e,body); let rng=false;
      const mv=ev=>{if(!rng&&Math.abs(ev.clientX-x0)<6)return; rng=true; const t1=laneT(ev,body);
        _laneSel={kind:"foley",a:Math.min(t0,t1),b:Math.max(t0,t1),text:(_laneSel&&_laneSel.text)||""}; drawLanes();};
      const up=ev=>{window.removeEventListener("mousemove",mv);window.removeEventListener("mouseup",up);
        if(!rng){if(videoLoaded)video.currentTime=t0;return;}
        if(_laneSel&&_laneSel.kind==="foley"&&_laneSel.b-_laneSel.a<0.5){_laneSel=null;drawLanes();setStatus("Segment too short — drag it wider (0.5 s min).","");}};
      window.addEventListener("mousemove",mv); window.addEventListener("mouseup",up); e.preventDefault(); return;}
    // empty lane: select it (the playhead moves only from the ruler / its own head — like Premiere)
    if(body.dataset.lane==="orig")laneSelect({kind:"orig"});
    else if(_laneSel&&_laneSel.kind!=="add")laneSelect(null);
  });
  window.addEventListener("mousemove",e=>{if(!drag)return; const r=drag.body.getBoundingClientRect(), dur=video.duration||1;
    const dt=(e.clientX-drag.x0)/r.width*dur; if(Math.abs(e.clientX-drag.x0)>3)drag.moved=true; if(!drag.moved)return;
    if(drag.music){const mu=mixHolder().mix.music, len=+mu.length||30, z0=+drag.z[0], z1=+drag.z[1];   // ♪ the track slides: right = starts later, left = skips its intro
      let at=+(drag.at0+dt).toFixed(3); at=Math.max(z0-Math.max(0,len-0.5),Math.min(z1-0.3,at)); mu.at=Math.abs(at-z0)<0.02?null:at;
      const a=Math.max(z0,at), e2=Math.min(z1,at+len); drag.el.style.left=(a/dur*100)+"%"; drag.el.style.width=Math.max(0.5,(e2-a)/dur*100)+"%";
      setStatus("♪ Music from "+tc(Math.max(z0,at))+(at<z0?" · track from "+(z0-at).toFixed(1)+" s":""),""); return;}
    const m=mixHolder().mix, x=m.sfx[drag.i]; x.at=Math.max(0,Math.min(dur-0.05,+(drag.at0+dt).toFixed(3)));
    const el=drag.body.querySelector(".lblk[data-i='"+drag.i+"']"); if(el)el.style.left=(x.at/dur*100)+"%";});
  window.addEventListener("mouseup",()=>{if(!drag)return; const d=drag; drag=null; const o=mixHolder();
    if(d.music){ if(d.moved){drawLanes(); mixSoon(o,30); setStatus("♪ Music moved. Double-click it to move it back to the start.","ok");} else laneSelect({kind:"music"}); return;}
    if(d.moved){const m=o.mix, x=m.sfx[d.i]; m.sfx.sort((a,b)=>a.at-b.at); _laneSel={kind:"sfx",i:m.sfx.indexOf(x)}; drawLanes(); mixSoon(o,30);}
    else laneSelect({kind:"sfx",i:d.i});});
  L.addEventListener("dblclick",e=>{const mb=e.target.closest&&e.target.closest(".lblk[data-blk='music']"); if(mb){const o=mixHolder(); if(o&&o.mix&&o.mix.music&&o.mix.music.at!=null){o.mix.music.at=null; drawLanes(); mixSoon(o,30); setStatus("♪ Music starts from the beginning again.","ok");} return;}
    const body=e.target.closest&&e.target.closest(".lbody[data-lane='sfx']"); if(!body||e.target.closest(".lblk"))return;
    laneSelect({kind:"add",at:laneT(e,body)});});
  document.addEventListener("keydown",e=>{if(!_laneSel||_laneSel.kind!=="sfx")return; const ae=document.activeElement;
    if(ae&&(ae.tagName==="INPUT"||ae.tagName==="TEXTAREA"||ae.isContentEditable))return;
    if(e.key==="Delete"||e.key==="Backspace"){e.preventDefault();laneDelete(_laneSel);}});
  // one sound at a time: the video and the previews never play over each other
  const sa=$("sfxAudio"); if(sa)sa.addEventListener("play",()=>{if(!video.paused)video.pause();});
  video.addEventListener("play",()=>{["sfxAudio","hmAudio"].forEach(id=>{const a=$(id);if(a&&!a.paused)a.pause();});});
  window.addEventListener("resize",()=>{clearTimeout(wireLanes._r);wireLanes._r=setTimeout(drawLanes,150);});
})();
// ======================= 2.0 · timeline step 1 =======================
// ↖ select / ✂ blade tools, splits → pieces (delete a piece / make parts), right-click menus on
// every lane and block, ⟳ Repeat ×N, 🎵 your own music file, Export ▾. Native-feeling: what you'd
// try without reading a guide (right-click, V / C keys, Delete) just works.
let _tlTool="sel";
// ✂ Split = a cut AT THE PLAYHEAD (like Premiere's Add Edit): you see the frame you split on.
function splitAtPlayhead(){if(!videoLoaded||SUB)return; addSplit((curFrame()+0)/fps());}
function clearSplits(){const o=cutHolder(); if(!o||!(o.splits||[]).length)return; o.splits=[]; const v=variants[activeVar]; if(v&&v!==o)v.splits=o.splits; drawSplits(); setStatus("↺ Cuts removed.","ok");}
function removeSplit(t){const o=cutHolder(); if(!o||!o.splits)return; o.splits=o.splits.filter(x=>x!==t); const v=variants[activeVar]; if(v&&v!==o)v.splits=o.splits; drawSplits(); setStatus("↺ Cut "+tc(t)+" removed.","ok");}
function setTool(t){_tlTool=t;document.querySelectorAll("#tlTools .ttool").forEach(b=>b.classList.toggle("on",b.dataset.tool===t));
  const tb=$("trimBar"); if(tb)tb.classList.toggle("blade",t==="blade");
  setStatus(t==="blade"?"✂ Blade: click the picture to cut. Right-click a segment to delete it or make it a part. V — back to Select.":"↖ Select: click — playhead, drag [ ] — trim, right-click — menu.","");}
function splitsOf(){const o=cutHolder();return (o&&o.splits)||[];}
function addSplit(t){const o=cutHolder(); if(!o||!videoLoaded)return; const dur=video.duration||0;
  t=+((Math.round(t*fps()))/fps()).toFixed(3); if(t<=0.05||t>=dur-0.05)return;
  const s=(o.splits=o.splits||[]); if(s.some(x=>Math.abs(x-t)<1/fps()))return; s.push(t); s.sort((a,b)=>a-b);
  const v=variants[activeVar]; if(v&&v!==o)v.splits=s; drawSplits();
  setStatus("✂ Cut at "+tc(t)+" · pieces: "+(s.length+1)+". Right-click a piece — ✕ delete / ⧉ part.","ok");}
function pieces(){const dur=video.duration||0, s=splitsOf(); const pts=[0].concat(s,[dur]); const out=[];for(let i=0;i<pts.length-1;i++)out.push([pts[i],pts[i+1]]);return out;}
function pieceAt(t){return pieces().find(([a,b])=>t>=a&&t<b)||null;}
// ⧉ New part: spans between scene cuts (yellow) AND your own splits (C) — any of them can become a part
function partZones(){const dur=video.duration||0; if(!dur)return []; const s=[...new Set(splitsOf().concat(trimCuts()).map(x=>+(+x).toFixed(3)))].filter(x=>x>0.05&&x<dur-0.05).sort((a,b)=>a-b);
  const pts=[0].concat(s,[dur]), out=[]; for(let i=0;i<pts.length-1;i++)if(pts[i+1]-pts[i]>0.1)out.push([pts[i],pts[i+1]]); return out;}
function partZoneAt(t){return partZones().find(([a,b])=>t>=a&&t<b)||null;}
function drawSplits(){
  const bar=$("trimBar"),dur=video.duration||0; if(!bar)return;
  if(typeof drawDateMarks==="function")drawDateMarks();
  let box=$("trimSplits"); if(!box){box=document.createElement("div");box.id="trimSplits";bar.appendChild(box);}
  box.innerHTML=dur?splitsOf().map(t=>"<i data-split='"+t+"' style='left:"+(t/dur*100)+"%' title='Cut "+tc(t)+" · double-click — remove · right-click — menu'></i>").join(""):"";
  box.querySelectorAll("[data-split]").forEach(el=>{el.ondblclick=e=>{e.preventDefault();e.stopPropagation();removeSplit(+el.dataset.split);};});
  const cs=$("clrSplits"); if(cs){const n=splitsOf().length; cs.style.display=n?"":"none"; cs.querySelector("small").textContent=n+" ✕";}
  const hl=$("trimPiece"); if(hl&&!hl._keep)hl.style.display="none";
  if(typeof _selPiece!=="undefined"&&_selPiece&&pieces().length<2){_selPiece=null;if(hl){hl._keep=false;hl.style.display="none";}}
}
function hlPiece(p){let e=$("trimPiece"); const bar=$("trimBar"),dur=video.duration||0; if(!bar||!dur)return;
  if(!e){e=document.createElement("div");e.id="trimPiece";bar.appendChild(e);}
  if(!p){e.style.display="none";e._keep=false;return;} e._keep=true; e.style.display="block"; e.style.left=(p[0]/dur*100)+"%"; e.style.width=((p[1]-p[0])/dur*100)+"%";}
// ---------- context menu ----------
function ctxMenu(ev,items,onClose){
  ev.preventDefault(); ev.stopPropagation();
  const old=$("ctxm"); if(old)old.remove();
  const p=document.createElement("div");p.id="ctxm";p.className="tpop ctxm";
  items.filter(Boolean).forEach(it=>{if(it==="-"){const s=document.createElement("div");s.className="tsep";p.appendChild(s);return;}
    if(it.head){const s=document.createElement("div");s.className="chead";s.textContent=it.head;p.appendChild(s);return;}
    const b=document.createElement("button");b.type="button";b.innerHTML=it.label+(it.key?"<span class='ckey'>"+it.key+"</span>":"");if(it.title)b.title=it.title;
    if(it.disabled){b.disabled=true;} b.onclick=()=>{close();it.on();};p.appendChild(b);});
  document.body.appendChild(p);
  p.style.left=Math.max(6,Math.min(ev.clientX,innerWidth-p.offsetWidth-8))+"px";
  p.style.top=Math.max(6,Math.min(ev.clientY,innerHeight-p.offsetHeight-8))+"px";
  function close(){p.remove();document.removeEventListener("pointerdown",off,true);document.removeEventListener("keydown",esc,true);if(onClose)onClose();}
  function off(e){if(!p.contains(e.target))close();}
  function esc(e){if(e.key==="Escape"){e.preventDefault();e.stopPropagation();close();}}   // 2.31.0: Esc closes the menu only, not the caption you work on
  setTimeout(()=>{document.addEventListener("pointerdown",off,true);document.addEventListener("keydown",esc,true);},0);
}
function dlUrl(url,name){const a=document.createElement("a");a.href=API+url;a.download=name||url.split("/").pop();document.body.appendChild(a);a.click();a.remove();}
async function audioAsIs(clip,zone,label){
  try{await ensureSessionClip();}catch(e){setStatus("⬇ "+e.message,"err");return;}
  busyStart("⬇ Preparing audio…");
  try{const r=await fetch(API+"/api/audio/extract_music",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({file_id:fileId,clip,zone,separate:false})});
    const d=await r.json(); if(!r.ok)throw new Error(apiErr(r,d,"audio failed"));
    dlUrl(d.audio,(d.name||"clip")+"_"+(label||"audio")+".mp3"); busyDone("Done"); setStatus("⬇ Audio"+(zone?" ("+tc(zone[0])+"–"+tc(zone[1])+")":"")+" — downloaded. FFmpeg, no credits.","ok");
  }catch(e){busyStop();setStatus("⬇ "+e.message,"err");}
}
const trimZoneNow=()=>{const d=video.duration||0,a=pf($("trimIn").value,0),b=pf($("trimOut").value,d)||d;return (a>0.05||b<d-0.05)?[+a.toFixed(3),+b.toFixed(3)]:null;};
// ---------- ⟳ Repeat ×N ----------
async function doRepeat(n){
  n=Math.max(2,Math.min(20,parseInt(n,10)||0)); if(!n)return;
  try{await ensureSessionClip();}catch(e){setStatus("Repeat: "+e.message,"err");return;}
  const v=variants[activeVar], h=openHookRef(); if(!v||!v.clip||!fileId)return;
  const _mo=mixHolder(), _mm=mixUnwrap(_mo);
  busyStart("⟳ Repeating clip ×"+n+"…");
  try{const r=await fetch(API+"/api/repeat",{method:"POST",headers:{"Content-Type":"application/json"},
      body:JSON.stringify({file_id:fileId,clip:v.clip,n,words:realWords||[],orig_words:origWordsNow()||[]})});
    const d=await r.json(); if(!r.ok)throw new Error(apiErr(r,d,"repeat failed"));
    const before=cutSnapshot(v,h), targets=rvTargets(v.clip);
    before.label="⟳ Repeat ×"+d.n; before.undoName="repeat";
    const L=d.loop;
    targets.forEach(o=>{pushUndo(o,before);o.clip=d.clip;o.videoUrl=API+d.url;
      o.origWords=(d.orig_words||[]).map(w=>({...w}));
      if(o.cuts&&o.cuts.length){const c=o.cuts.filter(t=>t<L);o.cuts=[].concat(...Array.from({length:d.n},(_,i)=>c.map(t=>+(t+i*L).toFixed(3))));}
      if("trim" in o)o.trim=null; if(o.splits)o.splits=[]; if(o.body!=null&&o.body>=L)o.body=null;
      if(o!==v&&o!==h&&("words" in o))o.words=(d.words||[]).map(w=>({...w}));});
    if(typeof exportedNames!=="undefined")exportedNames.add(d.clip);
    cutLoadVideo(API+d.url); commitWords((d.words||[]).map(w=>({...w})));
    if(v.cuts)_syncCuts(v.cuts);
    if(typeof renderHookStrip==="function")renderHookStrip();
    busyDone("Repeated ×"+d.n);
    setStatus("⟳ Clip ×"+d.n+" ("+tc(L*d.n)+"). Your own music — ＋ Own audio below the tracks. ↩ Undo repeat — in History.","ok");
  }catch(e){busyStop();setStatus("Repeat: "+e.message,"err");}
  if(_mm)mixRebase(_mo);
  if(typeof renderHistory==="function")renderHistory();
}
function askRepeat(){const n=prompt("How many times to repeat the clip? (2–20)","4"); if(n)doRepeat(n);}
// ---------- 🎵 own music file on the Music lane ----------
function pickOwnMusic(){let inp=$("ownMusicIn");
  if(!inp){inp=document.createElement("input");inp.type="file";inp.id="ownMusicIn";inp.accept="audio/*,.mp3,.wav,.m4a,.aac,.aif,.aiff,.ogg";inp.hidden=true;document.body.appendChild(inp);
    inp.onchange=async e=>{const f=e.target.files&&e.target.files[0]; e.target.value=""; if(f)await addOwnMusic(f);};}
  inp.click();}
async function addOwnMusic(f){
  try{await ensureSessionClip();}catch(e){setStatus("Music: "+e.message,"err");return;}
  const o=mixHolder(); if(!o)return;
  busyStart("🎵 Placing «"+f.name+"» to the Music track…");
  try{const nm="own_"+Date.now().toString(36)+"_"+(f.name||"music.mp3").replace(/[^\w.\-]+/g,"_");
    const fd=new FormData();fd.append("file",new File([f],nm,{type:f.type||"audio/mpeg"}));fd.append("file_id",fileId||"");
    const r=await fetch(API+"/api/upload_clip",{method:"POST",body:fd});const d=await r.json();if(!r.ok)throw new Error(d.detail||"upload failed");
    const m=mixOf(o,true), p=m.music;
    m.music={name:d.name,url:"/clip/"+fileId+"/"+d.name,label:f.name.replace(/\.[^.]+$/,""),own:true,
      volume:p&&p.own?p.volume:0.8,duck:p&&p.own?p.duck:false,strip:false,mute:false};
    if(!m.orig.mute&&!m.music.strip)setStatus("","");
    busyDone("Music on track"); drawLanes(); await mixRun(o);
    setStatus("🎵 «"+f.name+"» on the Music track from the clip start"+(m.orig.mute?"":" · clip audio plays too — mute it 🔇 (right-click Clip audio → Mute) if you want only your music")+".","ok");
  }catch(e){busyStop();setStatus("Music: "+e.message,"err");}
}
// ---------- ⋯ More (header): what used to crowd the top bar ----------
function moreMenu(ev){
  if(SUB){ctxMenu(ev,[{head:"More"},{label:"⬇ SRT",on:()=>$("srtBtn").click()},"-",{label:"↻ Restart (apply update)",title:"Restart the tool without closing the window — picks up updates",on:appRestart}]);return;}
  const vis=id=>{const e=$(id);return !!(e&&e.style.display!=="none"&&!e.disabled);};
  ctxMenu(ev,[{head:"More"},
    {label:"⚙ Normalize for the board",title:"Prepare the clip for assembly without captions (quick join on the board)",disabled:!vis("normalizeBtn"),on:()=>$("normalizeBtn").click()},
    {label:"⬇ SRT",title:"Captions as .srt file",disabled:!vis("srtBtn"),on:()=>$("srtBtn").click()},
    {label:"→ LOC",title:"Send clip to localization",disabled:!vis("sLocBtn"),on:()=>$("sLocBtn").click()},
    "-",{label:"↻ Restart (apply update)",title:"Restart the tool without closing the window — picks up updates",on:appRestart}]);
}
// ---------- Aa Captions lane: every caption as a block on the timeline ----------
// edge = first word start / caption end (cend on the last word), body = shift the caption's words.
// Snaps to cuts, the playhead and neighbour captions (Alt = free). Everything is word timing underneath,
// so preview, render, SRT and Lyrics follow; Cmd+Z undoes.
var _capLaneMode="auto"; try{_capLaneMode=localStorage.getItem("cs_capLane")||"auto";}catch(_){}
function capLaneShown(){ if(_capLaneMode==="on")return true; if(_capLaneMode==="off")return false; return SUB||!document.body.classList.contains("ilcol"); }
function capLaneSync(){const on=capLaneShown()&&!!(realWords&&realWords.length); const was=document.body.classList.contains("caplane");
  document.body.classList.toggle("caplane",on); const c=$("tbCapLane"); if(c){c.classList.toggle("off",!capLaneShown()); c.style.display=(realWords&&realWords.length)?"":"none";}
  if(on&&(!was||!($("laneCapsBody")||{}).firstChild))drawCapLane();}
var _capLaneDrag=null;
function drawCapLane(){
  const B=$("laneCapsBody"), dur=video&&video.duration||0; if(!B||!dur||_capLaneDrag)return;
  if(!document.body.classList.contains("caplane")){B.innerHTML="";return;}
  if(!serverLayout||_layoutKey!==layoutKey()){return;}
  const caps=capsList(), pct=t=>Math.max(0,Math.min(100,t/dur*100)); _caps=caps;
  const esc=x=>String(x==null?"":x).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/"/g,"&quot;");
  B.innerHTML=caps.map((c,k)=>{const txt=c.lines.map(l=>l.map(w=>w.text).join(" ")).join(" ");
    const kin=typeof lyricsOn==="function"&&lyricsOn(), fw=kin&&c.words[0]&&c.words[0].i>=0?(realWords||[])[c.words[0].i]:null, hn=+(fw&&fw.lhold)||0;
    // 📌 a held block: its tail runs on over the next block(s) — drag the tail to hold it longer / shorter
    const tail=hn?("<div class='chold' data-hk='"+k+"' style='left:"+pct(c.b)+"%;width:"+Math.max(0.2,pct(caps[Math.min(k+hn,caps.length-1)].b)-pct(c.b))+"%' title='📌 Stays on screen for another "+hn+" block(s). Drag the edge — longer / shorter, to zero — release'><i class='hr'></i></div>"):"";
    // ⇥ stretched past its words (a hand-set end, or held over a pause): that part is striped
    const lw=c.words.length?(realWords||[])[c.words[c.words.length-1].i]:null, wEnd=lw?+lw.end:c.b, xs=(c.b-wEnd>0.12&&c.b>c.a)?Math.min(100,(c.b-wEnd)/(c.b-c.a)*100):0;
    const xt=xs?"<i class='xt' style='width:"+xs.toFixed(1)+"%' title='Caption stays past its words by "+(c.b-wEnd).toFixed(2)+" s'></i>":"";
    return "<div class='cblk"+(k===_capSel?" sel":"")+(hn?" held":"")+"' data-ck='"+k+"' style='left:"+pct(c.a)+"%;width:"+Math.max(0.2,pct(c.b)-pct(c.a))+"%' title='"+esc(txt)+" · "+(c.a).toFixed(2)+"–"+(c.b).toFixed(2)+" s"+(kin?" · right-click / P — 📌 hold on screen":"")+"'>"+xt+(typeof chgStripes==="function"?chgStripes(c,"lchg"):"")+"<i class='l'></i>"+esc(txt)+"<i class='r'></i></div>"+tail;}).join("");
  capLaneOnAir();
}
function capLaneOnAir(){const B=$("laneCapsBody"); if(!B||!B.firstChild)return; const t=video.currentTime||0;
  B.querySelectorAll(".cblk").forEach(el=>{const c=_caps[+el.dataset.ck]; el.classList.toggle("on",!!c&&t>=c.a&&t<c.b); el.classList.toggle("sel",+el.dataset.ck===_capSel);});}
(function wireCapLane(){
  const go=()=>{const B=$("laneCapsBody"); if(!B)return setTimeout(go,500);
    const chip=$("tbCapLane"); if(chip)chip.onclick=()=>{_capLaneMode=capLaneShown()?"off":"on"; try{localStorage.setItem("cs_capLane",_capLaneMode);}catch(_){} capLaneSync(); drawCapLane();
      setStatus(capLaneShown()?"Aa Caption track shown.":"Aa Caption track hidden (same button to bring it back).","");};
    const tAt=e=>{const r=B.getBoundingClientRect(), dur=video.duration||0; return Math.max(0,Math.min(dur,(e.clientX-r.left)/r.width*dur));};
    const pxT=px=>{const r=B.getBoundingClientRect(); return px/r.width*(video.duration||1);};
    B.addEventListener("contextmenu",e=>{const bk=e.target.closest(".cblk"); if(!bk)return; const k=+bk.dataset.ck; _capSel=k; capLaneOnAir(); capContext(e,k);});
    B.addEventListener("pointerdown",e=>{ if(e.button!==0)return;
      const pin=e.target.closest(".cpin"); if(pin){e.preventDefault(); e.stopPropagation(); const k=+pin.dataset.pk, c=_caps[k], fw=c&&(realWords||[])[c.words[0].i];
        if(typeof lyrHold==="function"){ if(fw&&fw.lhold)lyrHoldSet(k,0); else lyrHoldSet(k,1);} return;}
      const ht=e.target.closest(".chold"); if(ht){e.preventDefault(); e.stopPropagation(); const k=+ht.dataset.hk, c0=_caps[k]; if(!c0)return;
        const mv=ev=>{const t=tAt(ev); let n=0; for(let j=k+1;j<_caps.length&&j<=k+4;j++){if(_caps[j].a+(_caps[j].b-_caps[j].a)*0.4<t)n=j-k;}
          const end=n?_caps[Math.min(k+n,_caps.length-1)].b:c0.b, r=B.getBoundingClientRect(), dur=video.duration||1;
          ht.style.width=Math.max(0.2,(end-c0.b)/dur*100)+"%"; ht.dataset.n=n; ht.style.opacity=n?"1":".35";};
        const up=()=>{document.removeEventListener("pointermove",mv); document.removeEventListener("pointerup",up);
          if(ht.dataset.n!=null)lyrHoldSet(k,+ht.dataset.n);};
        document.addEventListener("pointermove",mv); document.addEventListener("pointerup",up); return;}
      const el=e.target.closest(".cblk"); if(!el)return; e.preventDefault(); e.stopPropagation();
      const k=+el.dataset.ck, c=_caps[k]; if(!c)return; const ws=realWords||[], idx=c.words.map(w=>w.i).filter(i=>i>=0); if(!idx.length)return;
      const mode=e.target.classList.contains("l")?"start":(e.target.classList.contains("r")?"end":"move");
      const first=ws[idx[0]], last=ws[idx[idx.length-1]];
      const prev=_caps[k-1], next=_caps[k+1];
      const prevLast=prev?ws[prev.words[prev.words.length-1].i]:null, nextFirst=next?ws[next.words[0].i]:null;
      const cuts=((variants[activeVar]&&variants[activeVar].cuts)||[]).map(Number);
      _capLaneDrag={k,el,mode,t0:tAt(e),a:+first.start,b:+c.b,lastEnd:+last.end,idx,
        lo:prevLast?(+prevLast.end):0, hi:nextFirst?(+nextFirst.start):(video.duration||c.b+5),
        firstEnd:+first.end, lastStart:+last.start, snaps:[...cuts,video.currentTime||0,...(prev?[prev.b]:[]),...(next?[next.a]:[])],moved:false};
      try{B.setPointerCapture(e.pointerId);}catch(_){} el.style.cursor=mode==="move"?"grabbing":"ew-resize";});
    B.addEventListener("pointermove",e=>{const D=_capLaneDrag; if(!D)return;
      let dt=tAt(e)-D.t0; if(Math.abs(dt)>pxT(2))D.moved=true; if(!D.moved)return;
      const snapT=pxT(7), dur=video.duration||1;
      const snap=x=>{if(e.altKey)return [x,null]; let best=null,bd=snapT; D.snaps.forEach(s=>{const d=Math.abs(s-x); if(d<bd){bd=d;best=s;}}); return best!=null?[best,best]:[x,null];};
      let a=D.a, b=D.b, sn=null;
      if(D.mode==="start"){[a,sn]=snap(D.a+dt); a=Math.max(D.lo,Math.min(D.firstEnd-0.04,a));}
      else if(D.mode==="end"){[b,sn]=snap(D.b+dt); b=Math.max(D.lastStart+0.06,Math.min(D.hi,b));}
      else{let na=D.a+dt, nb=D.b+dt; const s1=snap(na), s2=snap(nb);
        if(s1[1]!=null&&(s2[1]==null||Math.abs(s1[0]-na)<=Math.abs(s2[0]-nb))){dt=s1[0]-D.a; sn=s1[1];} else if(s2[1]!=null){dt=s2[0]-D.b; sn=s2[1];}
        dt=Math.max(D.lo-D.a,Math.min(D.hi-D.lastEnd,dt)); a=D.a+dt; b=D.b+dt;}
      D.na=a; D.nb=b; D.dt=(D.mode==="move")?dt:0;
      const pct=t=>t/dur*100; D.el.style.left=pct(a)+"%"; D.el.style.width=Math.max(0.2,pct(b)-pct(a))+"%";
      let tip=$("capLaneTip"); if(!tip){tip=document.createElement("div"); tip.id="capLaneTip"; tip.className="ctip"; B.appendChild(tip);}
      const tt=D.mode==="end"?b:a; tip.style.left=pct(tt)+"%"; tip.textContent=(D.mode==="end"?"⇥ ":"⇤ ")+tt.toFixed(2)+" s"+(sn!=null?" ⦿":"");
      let sl=$("capLaneSnap"); if(sn!=null){if(!sl){sl=document.createElement("div"); sl.id="capLaneSnap"; sl.className="csnap"; B.appendChild(sl);} sl.style.left=pct(sn)+"%"; sl.style.display="";} else if(sl)sl.style.display="none";});
    const up=e=>{const D=_capLaneDrag; if(!D)return; _capLaneDrag=null; const tip=$("capLaneTip"); if(tip)tip.remove(); const sl=$("capLaneSnap"); if(sl)sl.remove();
      if(!D.moved){ // a click = select this caption, playhead to its start
        _capSel=D.k; const c=_caps[D.k]; if(c&&videoLoaded){if(!video.paused)video.pause(); video.currentTime=c.a+0.5/fps(); if(typeof scheduleExact==="function")scheduleExact();}
        if(txtView==="caps"){renderCapsView(true); const card=document.querySelector("#transcriptCaps .ccard[data-c='"+D.k+"']"); if(card)panelScroll(card,"center",true);}
        drawCapLane(); return;}
      if(typeof txtSnap==="function")txtSnap("Aa caption timing");
      const ws=(realWords||[]).map(w=>({...w})), r3=x=>Math.round(x*1000)/1000;
      /* 2.20.3: the caption's own style (and a title's) moves with its edge; before, a word dragged before it fell out and became a caption of its own */
      {const R=(typeof capRec==="function")?capRec(D.k):null;
       if(R&&D.mode==="start"){if(D.na<R.start){R.start=r3(D.na); if(R.parts&&R.parts[0])R.parts[0].start=R.start;}}
       else if(R&&D.mode==="move"){R.start=r3(R.start+D.dt); R.end=r3(R.end+D.dt); (R.parts||[]).forEach(p=>{p.start=r3(p.start+D.dt); p.end=r3(p.end+D.dt);});}
       /* 2.24.2: a neighbour's style no longer grabs the moved caption (Val: «What gym?» dragged earlier took the Kinetic of the
          captions before it, or split off «What» in that style) — another caption's style stops where this caption now starts */
       if(D.mode!=="end"&&typeof curPhraseStyles==="function"){
         const na=r3(D.mode==="move"?D.a+D.dt:D.na), nb=r3(D.mode==="move"?D.b+D.dt:D.b);
         curPhraseStyles().forEach(m=>{ if(m===R)return;
           const cut=x=>{ if(+x.start<na&&+x.end>na)x.end=na; else if(+x.start>=na&&+x.start<nb&&+x.end>nb)x.start=nb; };
           cut(m); if(m.parts){m.parts.forEach(cut); m.parts=m.parts.filter(p=>+p.end>+p.start+0.001);} });}}
      if(D.mode==="start"){ws[D.idx[0]].start=r3(D.na);}
      else if(D.mode==="end"){const L=ws[D.idx[D.idx.length-1]]; L.cend=r3(D.nb); if(+L.end>D.nb)L.end=r3(Math.max(+L.start+0.05,D.nb));}
      else{D.idx.forEach(i=>{ws[i].start=r3(+ws[i].start+D.dt); ws[i].end=r3(+ws[i].end+D.dt);}); const L=ws[D.idx[D.idx.length-1]]; if(L.cend!=null)L.cend=r3(+L.cend+D.dt);}
      // the neighbour BEFORE keeps the end you see — it must not stretch on its own into the room this move opened
      if((D.mode==="move"&&D.dt>0)||D.mode==="start"){const pc=_caps[D.k-1];
        if(pc&&pc.words.length){const pl=ws[pc.words[pc.words.length-1].i]; if(pl&&pl.cend==null){const newA=D.mode==="move"?D.a+D.dt:D.na; pl.cend=r3(Math.min(pc.b,newA));}}}
      _capSel=D.k; commitWords(ws);
      setStatus(D.mode==="start"?"⇤ Caption "+(D.k+1)+" starts at "+D.na.toFixed(2)+" s.":(D.mode==="end"?"⇥ Caption "+(D.k+1)+" ends at "+D.nb.toFixed(2)+" s.":"↔ Caption "+(D.k+1)+" shifted by "+(D.dt>0?"+":"")+D.dt.toFixed(2)+" s.")+" Cmd+Z — undo.","ok");};
    B.addEventListener("pointerup",up); B.addEventListener("pointercancel",up);
    setInterval(()=>{capLaneSync();},700);};
  setTimeout(go,0);})();
// ↻ Restart: save the project, restart the server in place, come back to the same tab when it's up
async function appRestart(url){if(rq.active&&!confirm(rq.active+" render(s) are still running and will be stopped. Restart?"))return; window._restarting=true;
  try{if(typeof projHasWork==="function"&&projHasWork())await projSave(true);}catch(_){}
  let boot=null; try{const r=await fetch(API+(url||"/api/restart"),{method:"POST"}), d=await r.json(); if(url&&!r.ok){window._restarting=false; setStatus("⬆ "+(d.detail||"Not updated."),"err"); return;} boot=d.boot;}catch(_){}
  setStatus("↻ Restarting… (don’t close the window)","",true);
  const ov=document.createElement("div"); ov.id="restartOv"; ov.innerHTML="<div>↻ Restarting…<small>applying update, a few seconds</small></div>"; document.body.appendChild(ov);
  const t0=Date.now();
  const poll=async()=>{try{const r=await fetch(API+"/api/info",{cache:"no-store"}); if(r.ok){const d=await r.json(); if(d.boot&&d.boot!==boot){location.reload();return;}}}catch(_){}
    if(Date.now()-t0>90000){ov.querySelector("small").textContent="didn’t start within 90 s — launch the tool manually"; return;} setTimeout(poll,700);};
  setTimeout(poll,1200);}
// 123: the same clean-up the server runs after every transcribe, for a transcript made before it
async function digitsNow(){
  const v=variants[activeVar]; if(!realWords||!realWords.length)return;
  try{const r=await fetch(API+"/api/text/clean",{method:"POST",headers:{"Content-Type":"application/json"},
      body:JSON.stringify({words:realWords,orig_words:origWordsNow()||[],lang:capLang()})});
    const d=await r.json(); if(!r.ok)throw new Error(apiErr(r,d,"clean failed"));
    if(!d.changed){setStatus("123 All numbers are already digits 👌","ok");return;}
    const h=openHookRef();
    if(d.orig_words&&d.orig_words.length){if(v)v.origWords=d.orig_words; if(h&&h.origWords)h.origWords=d.orig_words.map(w=>({...w}));}   // the audio SAYS the same — no re-voice prompts
    commitWords(d.words);
    setStatus("123 Numbers as digits: "+d.changed+" spots.","ok");
  }catch(e){setStatus("123: "+e.message,"err");}
}
// ---------- Export ▾ ----------
// 🧩 Captions JSON (2.1.45) — the SAME layout the render burns in (/api/layout): caption events,
// lines and words with timings, and for ⚡ Kinetic every word's x / y / size / rotation / font in the
// 1080×1920 reference frame. A designer re-built / re-sized our captions in After Effects from it.
async function exportCaptionsJson(){
  try{ if(typeof fetchLayout==="function")await fetchLayout(); }catch(_){}
  if(!serverLayout||!serverLayout.length){setStatus("No captions to export yet (Transcribe first).","err");return;}
  const o=(typeof cutHolder==="function")?cutHolder():null, v=variants[activeVar]||{}, D=DIMS[ratio]||[1080,1920];
  const doc={app:"Assembler",version:(window._appVersion||""),exported_at:new Date().toISOString(),
    clip:(o&&o.clip)||v.clip||"",language:capLang?capLang():"",format:ratio,frame:{w:D[0],h:D[1]},fps:30,
    duration:video&&video.duration||null,trim:(o&&o.trim)||v.trim||null,
    kinetic_reference_frame:{w:1080,h:1920,note:"Kinetic: events[].lyric.yc = block centre (0..1 of the height); words[].x = left edge as an offset from the frame centre (px), words[].y = offset from the block centre (px), size in px, rot / wrot = line / word rotation (deg), pvx / pvy = rotation pivot"},
    style:toEngineStyle(readControls()),events:serverLayout,words:realWords||[]};
  const nm=String(doc.clip||"captions").replace(/\.[^.]+$/,"").replace(/[^\w.\- ]+/g,"_")+"_captions.json";
  const a=document.createElement("a"); a.href=URL.createObjectURL(new Blob([JSON.stringify(doc,null,2)],{type:"application/json"})); a.download=nm;
  document.body.appendChild(a); a.click(); a.remove(); setStatus("🧩 «"+nm+"» — captions with timings and positions, in Downloads.","ok");}
function exportMenu(ev){
  const o=mixHolder(), hasWords=!!(realWords&&realWords.length)&&!capsOffNow();
  const ALPHA={label:"🎞 Captions on alpha · .mov",title:"Only the captions and titles on a transparent frame, with the clip’s sound (voice + music) — ProRes 4444 .mov to lay over the video in After Effects / Premiere",disabled:!hasWords,on:()=>doExport({alpha:true})};
  if(SUB){ctxMenu(ev,[{head:"Export"},{label:"🎬 Video",title:"Video with captions",on:()=>doExport()},ALPHA,
    {label:"📝 SRT",title:"Captions as .srt file",disabled:!hasWords,on:()=>downloadSrt()}]);return;}
  ctxMenu(ev,[{head:"Export"},
    {label:"🎬 Video",title:"Video with captions, titles and track audio",on:()=>doExport()},
    ALPHA,
    {label:"🔊 Audio only",title:"Audio as in the video: voice + music + SFX (trim area). FFmpeg, no credits",on:()=>audioAsIs(o&&o.clip,trimZoneNow(),"audio")},
    {label:"🎚 Stems — voice · music · SFX",title:"Separate full-length clip WAVs for AE",disabled:!(o&&o.mix),on:()=>laneStems()},
    {label:"📝 SRT",title:"Captions as .srt file",disabled:!hasWords,on:()=>downloadSrt()},
    {label:"🧩 Captions JSON (After Effects)",title:"Every caption with its timing, lines and words; Kinetic blocks with each word’s position, size, rotation and look — plus the style. For rebuilding or resizing the captions in After Effects",disabled:!hasWords,on:()=>exportCaptionsJson()},
    ...(()=>{const ho=cutHolder(), L=ho&&ho.capLangs; if(!L)return []; const n=Object.keys(L).length;
      return ["-",{label:"🌐 All languages · this clip ("+n+")",title:"Each language of this clip is a separate video (_EN_ → _ES_…)",on:()=>exportAllLangs(false)},
        ...(editPack.length>1?[{label:"🌐 All languages × all clips",title:"All pack clips × all their languages",on:()=>exportAllLangs(true)}]:[])];})(),
    "-",{label:"📦 Project package (.zip)",title:"The whole project in one file: project.assembler.json (all languages, captions, styles, cuts) + clean clips and audio. Drop it into Assembler and render in one click",on:()=>projPackage()}]);
}
document.addEventListener("click",e=>{const r=e.target.closest&&e.target.closest("[data-reveal]"); if(!r)return; e.preventDefault();
  fetch(API+"/api/reveal?file_id="+encodeURIComponent(fileId)+"&name="+encodeURIComponent(r.dataset.reveal)).then(x=>x.json()).then(d=>{if(d&&d.path)setStatus("📂 "+d.path,"ok");}).catch(()=>{});});
// 📦 the whole project as one flat .zip (and back: drop it on Assembler / Projects → Import)
async function projPackage(fid,withLib){ fid=fid||fileId; if(!fid){setStatus("No project.","");return;}
  if(fid===fileId){try{await projSave(true);}catch(_){}}
  setStatus("📦 Packing project…","",true);
  const langs=[...new Set(hooks.map(h=>(h.lang||"").toLowerCase()).filter(Boolean))].join(",");
  const a=document.createElement("a"); a.href=API+"/api/project_package?file_id="+encodeURIComponent(fid)+(withLib?"&lib=1&langs="+encodeURIComponent(langs):""); a.download=""; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(()=>setStatus("📦 Package is downloading (.assembler.zip): project with all languages + clean clips (_nSub) and audio. Captioned videos aren’t included — drop the .zip into Assembler and Export → 🌐 All languages × all clips will render them again.","ok"),1200);}
async function projImport(file){ if(!file)return; busyStart("📦 Opening package «"+file.name+"»…");
  try{const fd=new FormData(); fd.append("file",file); const r=await fetch(API+"/api/project_import",{method:"POST",body:fd}); const d=await r.json();
    if(!r.ok)throw new Error(d.detail||"import failed"); busyDone("Package opened");
    if((d.library_added&&d.library_added.length)||(d.library_kept&&d.library_kept.length)){await loadLibrary();}
    await projOpen(d.file_id);
    if(d.library_added&&d.library_added.length)setTimeout(()=>setStatus("📦 Opened · "+d.library_added.length+" library file(s) added to your Library"+(d.library_kept&&d.library_kept.length?" ("+d.library_kept.length+" were already there)":"")+".","ok"),600);}
  catch(e){busyStop(); setStatus("📦 Import: "+e.message,"err");}}
// ---------- right-click on the lanes ----------
function tlContext(ev){ if(SUB)return;
  const body=ev.target.closest&&ev.target.closest(".lbody[data-lane], #trimBar"); if(!body)return;
  if(!videoLoaded){return;}
  const o=mixHolder(), m=o&&o.mix, isPic=body.id==="trimBar"||body.querySelector&&body.querySelector("#trimBar")&&!body.dataset.lane;
  const bar=$("trimBar"), r=(isPic?bar:body).getBoundingClientRect(), dur=video.duration||0, t=Math.max(0,Math.min(dur,(ev.clientX-r.left)/r.width*dur));
  const lane=isPic?"pic":body.dataset.lane;
  if(lane==="pic"){
    const pc=pieceAt(t), np=pieces().length, near=splitsOf().find(x=>Math.abs(x-t)<=Math.max(1/fps()*3,dur*0.006));
    const zn=partZones(), zc=zn.length>1?partZoneAt(t):null;
    if(pc&&np>1)hlPiece(pc); else if(zc)hlPiece(zc);
    ctxMenu(ev,[{head:"Picture · "+tc(t)},
      {label:"✂ Split at playhead",key:"C",on:splitAtPlayhead},
      np>1?(pieceEdge(pc)?{label:(pieceEdge(pc)==="first"?"⇤ Trim off this piece (start)":"Trim off this piece (end) ⇥")+" · "+tc(pc[0])+"–"+tc(pc[1]),title:"The end piece is a trim: instant, no re-render, drag the handle to restore",on:()=>deletePiece(pc)}
        :{label:"✕ Cut out this piece ("+tc(pc[0])+"–"+tc(pc[1])+")",title:"Cut a section in the middle: video + audio, captions shift",on:()=>deletePiece(pc)}):null,
      zc?{label:"⧉ New part from this piece · "+tc(zc[0])+"–"+tc(zc[1]),title:"Between cuts / splits — becomes its own sub-project (own captions, audio, export)",on:()=>partFromPiece(zc)}:null,
      zn.length>1?{label:"⧉ New parts from all "+zn.length+" pieces",on:()=>partsFromAll()}:null,
      near!=null?{label:"↺ Remove this split",on:()=>{const o2=cutHolder();o2.splits=o2.splits.filter(x=>x!==near);drawSplits();}}:null,
      np>1?{label:"↺ Clear all splits",on:()=>{const o2=cutHolder();o2.splits=[];drawSplits();}}:null,
      "-",
      {label:"⇤ Trim start here",key:"I",title:"Everything before this point — gone (same trim as the left handle)",on:()=>{video.currentTime=t;setTrimFromPlayhead("in");}},
      {label:"Trim end here ⇥",key:"O",title:"Everything after this point — gone",on:()=>{video.currentTime=t;setTrimFromPlayhead("out");}},
      {label:"↺ Reset trim",on:()=>{$("trimIn").value="0";$("trimOut").value=String(video.duration||0);writeTrim();drawTrimBar();setStatus("Trim reset — the whole clip.","ok");}},
      "-",
      {label:(m&&m.orig.mute)?"🔊 Unmute clip audio":"🔇 Mute clip audio",on:()=>laneMute("orig")}],()=>hlPiece(null));
    return;}
  if(lane==="orig"){
    ctxMenu(ev,[{head:"Clip audio"},
      {label:(m&&m.orig.mute)?"🔊 Unmute":"🔇 Mute",on:()=>laneMute("orig")},
      "-",
      {label:"⬇ Download audio (as is)",title:"FFmpeg, free · trim range, if set",on:()=>audioAsIs((m&&m.base)||(o&&o.clip),trimZoneNow(),"audio")},
      {label:"⬇ Music only — no voice",title:"ElevenLabs Stem Separation (credits) — when the clip has voice",on:()=>laneExtract("music")},
      {label:"⬇ Voice only",title:"ElevenLabs Stem Separation (credits)",on:()=>laneExtract("voice")},
      "-",{label:"Volume…",on:()=>laneSelect({kind:"orig"})}]);
    return;}
  if(lane==="music"){
    const onBlk=ev.target.closest(".lblk[data-blk='music']");
    if(onBlk&&m&&m.music){
      ctxMenu(ev,[{head:(m.music.own?"🎵 ":"♪ ")+m.music.label},
        {label:"▶ Play track alone",on:()=>{const a=$("sfxAudio");video.pause();a.src=API+m.music.url;a.volume=0.8;a.play().catch(()=>{});}},
        {label:"⬇ Download track",on:()=>dlUrl(m.music.url,m.music.label.replace(/[^\w.\-]+/g,"_")+".mp3")},
        {label:m.music.mute?"🔊 Unmute":"🔇 Mute",on:()=>laneMute("music")},
        !m.music.own?{label:"⇄ Other take…",title:"Versions — in Hook music on the left",on:()=>{openHookMusic();}}:null,
        {label:"🎵 Replace with own file…",on:pickOwnMusic},
        {label:"Volume · duck · old music…",on:()=>laneSelect({kind:"music"})},
        "-",{label:"✕ Remove music",on:()=>laneDelete({kind:"music"})}]);
    }else ctxMenu(ev,[{head:"Music"},{label:"♪ Generate music…",on:()=>{openHookMusic();}},{label:"🎵 Add own audio file…",on:pickOwnMusic}]);
    return;}
  if(lane==="sfx"){
    const blk=ev.target.closest(".lblk[data-blk='sfx']");
    if(blk&&m&&m.sfx[+blk.dataset.i]){const i=+blk.dataset.i, x=m.sfx[i];
      ctxMenu(ev,[{head:"🔊 "+x.label+" · "+tc(x.at)},
        {label:"▶ Play solo",on:()=>{const a=$("sfxAudio");video.pause();a.src=API+x.url;a.volume=Math.min(1,x.volume??0.9);a.play().catch(()=>{});}},
        {label:"↻ Another version",on:()=>laneAgain(i)},
        {label:"Volume…",on:()=>laneSelect({kind:"sfx",i})},
        {label:"⬇ Download",on:()=>dlUrl(x.url,x.label.replace(/[^\w.\-]+/g,"_")+".mp3")},
        "-",{label:"✕ Delete",key:"Del",on:()=>laneDelete({kind:"sfx",i})}]);
    }else ctxMenu(ev,[{head:"SFX · "+tc(t)},{label:"＋ Sound here…",on:()=>laneSelect({kind:"add",at:t})},
      {label:(m&&m.sfxMute)?"🔊 Unmute all SFX":"🔇 Mute all SFX",disabled:!(m&&m.sfx.length),on:()=>laneMute("sfx")}]);
  }
}
let _selPiece=null;
function selectPieceAt(t){if(SUB)return; const ps=pieces();
  if(ps.length<2){_selPiece=null;hlPiece(null);return;}
  const p=pieceAt(t); if(_selPiece&&p&&_selPiece[0]===p[0]&&_selPiece[1]===p[1]){_selPiece=null;hlPiece(null);return;}
  _selPiece=p; hlPiece(p); if(p)setStatus("Segment "+tc(p[0])+"–"+tc(p[1])+" selected · Delete — remove · right-click — more actions.","");}
document.addEventListener("keydown",e=>{if(!_selPiece)return; const tg=e.target,tag=(tg&&tg.tagName)||"";
  if(tag==="INPUT"||tag==="TEXTAREA"||tag==="SELECT"||(tg&&tg.isContentEditable))return;
  if(e.key==="Escape"){_selPiece=null;hlPiece(null);return;}
  if((e.key==="Delete"||e.key==="Backspace")&&!(_laneSel&&_laneSel.kind==="sfx")){e.preventDefault();const p=_selPiece;_selPiece=null;deletePiece(p);}});
// One Cut tool (2.1.31): C splits; deleting the FIRST or LAST piece is a trim (instant, nothing
// re-rendered, drag the handle back to undo); a piece in the middle is a real cut (video + audio,
// captions shift).
function pieceEdge(pc){const ps=pieces(); if(!pc||ps.length<2)return null; const e=1/fps()/2;
  if(Math.abs(pc[0]-ps[0][0])<e)return "first"; if(Math.abs(pc[1]-ps[ps.length-1][1])<e)return "last"; return null;}
async function deletePiece(pc){ if(SUB)return;
  if(!pc)return; hlPiece(null);
  const edge=pieceEdge(pc);
  if(edge){const o2=cutHolder(), at=edge==="first"?pc[1]:pc[0];
    setTrimEdge(edge==="first"?"in":"out",at,{noMagnet:true});
    if(o2&&o2.splits)o2.splits=o2.splits.filter(x=>Math.abs(x-at)>1/fps()/2); drawSplits();
    setStatus((edge==="first"?"⇤ Trimmed the start: the clip now begins at ":"Trimmed the end ⇥: the clip now ends at ")+tc(at)+" — drag the trim handle back to undo.","ok"); return;}
  await doCut([[pc[0],pc[1]]],false,{label:"✂ Delete piece "+tc(pc[1]-pc[0])+" @ "+tc(pc[0])});
  drawSplits();   // splits after the piece moved with the cut (cutApplyTimes)
}
async function partFromPiece(pc){if(!pc)return; hlPiece(null); $("trimIn").value=pc[0];$("trimOut").value=pc[1];writeTrim();drawTrimBar(); await newPart();}
async function partsFromAll(){const ps=partZones(); for(const pc of ps){$("trimIn").value=pc[0];$("trimOut").value=pc[1];writeTrim();drawTrimBar(); await newPart();}
  const o=cutHolder(); if(o)o.splits=[]; drawSplits(); setStatus("⧉ "+ps.length+" parts under the project in Projects.","ok");}
(function wireV2(){
  const T=$("tlTools");
  const D=$("trimRow"); if(D)D.addEventListener("contextmenu",tlContext);
  document.addEventListener("keydown",e=>{const tg=e.target, tag=(tg&&tg.tagName)||"";
    if(tag==="INPUT"||tag==="TEXTAREA"||tag==="SELECT"||(tg&&tg.isContentEditable))return;
    if(currentMode!=="edit"||!videoLoaded||e.metaKey||e.ctrlKey||e.altKey)return;
    if(e.code==="KeyC"){e.preventDefault();edSplit();}
    else if(e.code==="KeyQ"||e.code==="KeyW"){e.preventDefault();edTrimSide(e.code==="KeyQ");}   // 2.17: as in Micro (a selected title: its start / end)
    else if(e.code==="KeyP"&&typeof _capSel!=="undefined"&&_capSel>=0&&typeof lyricsOn==="function"&&lyricsOn()&&_caps[_capSel]&&_capSel<_caps.length-1){
      e.preventDefault(); const c=_caps[_capSel], fw=c.words[0]&&c.words[0].i>=0?(realWords||[])[c.words[0].i]:null; lyrHoldSet(_capSel,(fw&&fw.lhold)?0:1);}});
  if($("addOwnBtn"))$("addOwnBtn").onclick=pickOwnMusic;
  if($("moreBtn"))$("moreBtn").onclick=moreMenu;
  if($("addMusicBtn"))$("addMusicBtn").onclick=()=>{openHookMusic();setStatus("♪ Pick a mood and Generate — the track goes onto the Music lane.","");};
  if($("addSfxBtn"))$("addSfxBtn").onclick=()=>laneSelect({kind:"add",at:curFrame()/fps()});
})();
// ======================= /2.0 step 1 =======================
// ======================= 2.0 step 3 · 🗣 voices → caption style =======================
// Scribe tells who speaks when (cached per clip). Each voice gets a colour, a name and — if you
// want — its own caption preset; the Body (after BODY ▸) can have its own too. Under the hood these
// are the same time-based style regions every render already uses (preview = render). Priority:
// a phrase you styled by hand > Body > voice > the base style. Replaces "Style regions".
const VCOL=["#2dd4bf","#f472b6","#fbbf24","#60a5fa","#a78bfa","#fb923c"];
function voicesOf(){const o=(typeof cutHolder==="function")?cutHolder():null;return (o&&o.voices)||null;}
function presetNames(){return [...Object.keys(savedStyles||{}),...Object.keys((typeof BUILTIN_STYLES!=="undefined"&&BUILTIN_STYLES)||{})].filter((x,i,a)=>a.indexOf(x)===i&&!(typeof isTitlePreset==="function"&&isTitlePreset(x)));}   /* 2.22.8: title presets only in Style → ▤ Title */
function voiceForRange(V,a,b){
  if(!V||!V.spans||!V.spans.length)return null;
  const fx=V.fix&&V.fix[(+a).toFixed(2)]; if(fx)return fx;
  const acc={}; V.spans.forEach(([s,e,id])=>{const ov=Math.min(b,e)-Math.max(a,s); if(ov>0)acc[id]=(acc[id]||0)+ov;});
  let best=null,bv=0; Object.keys(acc).forEach(k=>{if(acc[k]>bv){bv=acc[k];best=k;}});
  if(best)return best;
  let near=null,nd=1e9; V.spans.forEach(([s,e,id])=>{const d=Math.min(Math.abs(s-a),Math.abs(e-a)); if(d<nd){nd=d;near=id;}}); return near;}
function sentenceVoices(words,V){   // [{start,end,voice}] per sentence
  if(!V||!words||!words.length)return [];
  return splitSentences(words).map(r=>{const ws=words.slice(r[0],r[1]); const a=+ws[0].start, b=+ws[ws.length-1].end; return {start:a,end:b,voice:voiceForRange(V,a,b)};});}
let _effCache={k:null,t:0,v:null};
function effOverrides(v,words,holder){
  v=v||variants[activeVar]; words=words||realWords||(v&&v.words)||[]; holder=holder||((typeof cutHolder==="function")?cutHolder():null);
  const manual=((v&&v.phraseStyles)||[]).map(m=>({start:m.start,end:m.end,ctrl:phraseCtrl(m)})), V=holder&&holder.voices;
  const useV=!!(V&&V.on&&V.list&&V.list.some(x=>x.style)), useB=!!(V&&V.body&&V.body.on&&V.body.style&&holder&&holder.body!=null);
  if(!useV&&!useB)return manual;
  const key=JSON.stringify([V,holder&&holder.body,(useB&&V.body.style==="__plain")?readControls():0,manual.length,((v&&v.phraseStyles)||[]).map(m=>[m.start,m.end,m.name||"",m.diff||0]),words.length,words.length?[words[0].start,words[words.length-1].end]:0]);
  const now=performance.now(); if(!_sentEdit&&_effCache.k===key&&now-_effCache.t<400)return _effCache.v;
  const layers=[];
  manual.forEach(m=>layers.push({start:+m.start,end:+m.end,ctrl:m.ctrl,p:3}));
  if(useB)layers.push({start:+holder.body,end:1e6,ctrl:presetToCtrl(V.body.style),p:2});
  if(useV){const sv=sentenceVoices(words,V);
    sv.forEach((s,i)=>{const it=V.list.find(x=>x.id===s.voice); if(!it||!it.style)return;
      const end=(i+1<sv.length)?sv[i+1].start:1e6; layers.push({start:s.start,end,ctrl:presetToCtrl(it.style),p:1});});}
  // flatten: every slice of time takes the highest-priority layer that covers it
  const pts=[...new Set(layers.flatMap(l=>[l.start,l.end]).map(x=>+(+x).toFixed(3)))].sort((a,b)=>a-b);
  const out=[];
  for(let i=0;i<pts.length-1;i++){const a=pts[i],b=pts[i+1],mid=(a+b)/2;
    const L=layers.filter(l=>mid>=l.start&&mid<l.end).sort((x,y)=>y.p-x.p)[0]; if(!L)continue;
    const last=out[out.length-1]; if(last&&last.ctrl===L.ctrl&&Math.abs(last.end-a)<1e-6)last.end=b; else out.push({start:a,end:b,ctrl:L.ctrl});}
  _effCache={k:key,t:now,v:out}; return out;
}
// o = the hook / clip holder; quiet = after a Scribe transcribe (the diarization is already cached → free)
async function voicesFor(o,src,quiet){
  const r=await fetch(API+"/api/voices",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({file_id:fileId,clip:src})});
  const d=await r.json(); if(!r.ok)throw new Error(apiErr(r,d,"voices failed"));
  const old=o.voices;
  o.voices={on:old?old.on!==false:true,spans:d.spans||[],fix:{},body:(old&&old.body)||{on:false,style:""},
    list:(d.speakers||[]).map((s,i)=>{const prev=old&&old.list&&old.list.find(x=>x.id===s.id);
      return {id:s.id,name:prev?prev.name:("Voice "+(i+1)),color:VCOL[i%VCOL.length],style:prev?prev.style:"",hz:s.hz,guess:s.guess};})};
  const v=variants[activeVar]; if(v&&v!==o&&(o===cutHolder()))v.voices=o.voices;
  _effCache.k=null;
  if(o===cutHolder()){renderVoices(); if(typeof renderSentsView==="function")renderSentsView(true); if(typeof scheduleExact==="function")scheduleExact();}
  if(quiet&&o.voices.list.length>1&&o===cutHolder())setStatus("🗣 Scribe found "+o.voices.list.length+" voices — they’re already in Sentences. Per-voice style — in the Voices card.","ok");
  return o.voices;
}
async function detectVoices(){
  try{await ensureSessionClip();}catch(e){setStatus("🗣 "+e.message,"err");return;}
  const o=cutHolder(); if(!o)return; const src=(o.mix&&o.mix.base)||o.clip;
  busyStart("🗣 Finding voices (ElevenLabs Scribe)…");
  try{const V=await voicesFor(o,src,false);
    busyDone("Voices found"); setStatus("🗣 Voices: "+V.list.length+". Give each one its own caption style in the Voices card — and check in Sentences.","ok");
  }catch(e){busyStop();setStatus("🗣 "+e.message,"err");}
}
function renderVoices(){
  let card=$("voicesCard");
  if(!card){const pane=document.querySelector(".ipane[data-ip='text']")||$("quickPanel"); if(!pane)return;
    card=document.createElement("div");card.id="voicesCard";card.className="vcard";
    const tr=$("grpTranscribe"); if(tr&&tr.parentElement===pane)tr.insertAdjacentElement("afterend",card); else pane.appendChild(card);}
  if(card.contains(document.activeElement)&&document.activeElement.tagName==="INPUT")return;
  {const o0=cutHolder(), V0=o0&&o0.voices; card.style.display=(V0&&V0.list&&V0.list.length>1)?"":"none";}   // one voice = nothing to style by voice
  const o=cutHolder(), V=o&&o.voices, esc=s=>String(s==null?"":s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/"/g,"&quot;").replace(/'/g,"&#39;");
  const opts=cur=>"<option value=''>— base style —</option>"+presetNames().map(n=>"<option value='"+esc(n)+"'"+(n===cur?" selected":"")+">"+((savedStyles&&savedStyles[n]&&!(officialNames&&officialNames.has(n)))?"★ ":"")+esc(n)+"</option>").join("");
  if(!V||!V.list||!V.list.length){
    card.innerHTML="<div class='vhead'><span class='ic'>◉</span><b>Voices</b><span class='vhint'>a style per voice</span><button type='button' class='tmini' id='vDetect'>🔍 Detect voices</button><span class='vchev'>›</span></div>"
      +"<div class='vhint'>Transcribe via <b>Scribe</b> finds voices on its own, no extra credits. If no voices show up — 🔍 Detect voices (one Scribe request per clip). Then each voice gets its own style, and Sentences shows who says what.</div>"
      +bodyRow(o,V,opts,esc);
  }else{
    const sv=sentenceVoices(realWords||[],V), cnt=id=>sv.filter(s=>s.voice===id).length;
    card.innerHTML="<div class='vhead'><span class='ic'>◉</span><b>Voices · "+V.list.length+"</b><span class='vhint'>Style by voice</span><label class='switch'><input type='checkbox' id='vOn'"+(V.on!==false?" checked":"")+"><span class='slider'></span></label><span class='vchev'>›</span></div>"
      +V.list.map((x,i)=>"<div class='vrow"+(V.on===false?" off":"")+"'><span class='vdot' style='background:"+x.color+"'></span>"
        +"<input class='vname' data-vn='"+i+"' value='"+esc(x.name)+"' title='Name them as you like: Hero, Mom, Narrator'>"
        +"<span class='vg' title='"+(x.hz?("Guess from voice pitch: ~"+Math.round(x.hz)+" Hz. Scribe doesn’t detect gender."):"Voice pitch not detected")+"'>"+(x.guess==="male"?"♂":x.guess==="female"?"♀":"·")+(x.hz?" "+Math.round(x.hz):"")+"</span>"
        +"<span class='vc' title='lines'>"+cnt(x.id)+"</span>"
        +"<select data-vp='"+i+"' title='Voice character: color only; size and position come from the caption style'><option value=''>no character</option>"+readPalette().map(p=>"<option value='"+p.id+"'"+(x.paint===p.id?" selected":"")+">◐ "+esc(p.name)+"</option>").join("")+"<option value='+'>＋ new character…</option></select>"
        +"<select data-vs='"+i+"' class='vstyle'"+(x.style?"":" style='display:none'")+" title='Advanced: a different preset for this voice (size / position may not match)'>"+opts(x.style)+"</select></div>").join("")
      +bodyRow(o,V,opts,esc)
      +"<div class='vhint'>Wrong voice on a line? Click the colored tag in Sentences. A single phrase can have its own style, as before (Style → per phrase). <span class='vlink' id='vDetect'>↻ re-detect</span></div>";
  }
  // ▸ the card folds to its header (rarely needed) — remembered
  let fold=true; try{fold=localStorage.getItem("cs_vFold")!=="0";}catch(_){}
  card.classList.toggle("vfold",fold);
  const hd=card.querySelector(".vhead"); if(hd){hd.title=fold?"Expand Voices":"Collapse Voices";
    hd.onclick=e=>{if(e.target.closest("button,.switch,input,select"))return; const f=!card.classList.contains("vfold");
      card.classList.toggle("vfold",f); hd.title=f?"Expand Voices":"Collapse Voices"; try{localStorage.setItem("cs_vFold",f?"1":"0");}catch(_){}};}
  const vd=$("vDetect"); if(vd)vd.onclick=detectVoices;
  if($("vOn"))$("vOn").onchange=e=>{V.on=e.target.checked;voicesChanged();};
  card.querySelectorAll("[data-vn]").forEach(inp=>{inp.oninput=e=>{V.list[+inp.dataset.vn].name=e.target.value;};inp.onchange=()=>voicesChanged();});
  card.querySelectorAll("[data-vs]").forEach(s=>s.onchange=()=>{V.list[+s.dataset.vs].style=s.value;voicesChanged();});
  card.querySelectorAll("[data-vp]").forEach(s=>s.onchange=()=>{const it=V.list[+s.dataset.vp]; let id=s.value;
    if(id==="+"){const nm=(prompt("Character name for «"+it.name+"»:",it.name)||"").trim(); if(!nm){renderVoices();return;} id=newPaint(nm).id;}
    it.paint=id||null; voicePaint(V,it);});
  const bo=$("vBodyOn"), bs=$("vBodyStyle");
  if(bo)bo.onchange=e=>{const oo=cutHolder(); oo.voices=oo.voices||{on:true,list:[],spans:[],fix:{},body:{on:false,style:""}}; oo.voices.body.on=e.target.checked; const v=variants[activeVar];if(v&&v!==oo)v.voices=oo.voices; voicesChanged();};
  if(bs)bs.onchange=e=>{const oo=cutHolder(); oo.voices=oo.voices||{on:true,list:[],spans:[],fix:{},body:{on:false,style:""}}; oo.voices.body.style=e.target.value; oo.voices.body.on=!!e.target.value; const v=variants[activeVar];if(v&&v!==oo)v.voices=oo.voices; voicesChanged();};
}
// a voice's paint goes onto the words that voice says (unless a caption / word has its own)
function voicePaint(V,it){
  const ws=realWords||[], idx=[]; ws.forEach((w,i)=>{if(voiceForRange(V,+w.start,+w.end)===it.id)idx.push(i);});
  const n=paintWords(idx,it.paint,"voice");
  setStatus(it.paint?"🎭 «"+it.name+"» — "+((readPalette().find(p=>p.id===it.paint)||{}).name||"character")+" ("+n+" words). You can edit individual captions and words in Captions.":"🎭 Voice character removed.","ok");
  renderVoices();
}
function bodyRow(o,V,opts,esc){
  const B=(V&&V.body)||{on:false,style:""}, has=!!(o&&o.body!=null);
  return "<div class='vrow vbody"+(has?"":" off")+"'><span class='vdot' style='background:#38bdf8;border-radius:2px'></span><span class='vbl'>Body "+(has?"(from "+tc(o.body)+")":"— set BODY ▸ on the timeline")+"</span>"
    +"<label class='switch' title='Separate caption style for body'><input type='checkbox' id='vBodyOn'"+(B.on?" checked":"")+(has?"":" disabled")+"><span class='slider'></span></label>"
    +"<select id='vBodyStyle'"+(has?"":" disabled")+">"+opts(B.style).replace("</option>","</option><option value='__plain'"+(B.style==="__plain"?" selected":"")+">Aa Plain (my style, no ⚡ Kinetic)</option>")+"</select></div>";
}
function voicesChanged(){_effCache.k=null; renderVoices(); if(typeof renderSentsView==="function")renderSentsView(true);
  if(typeof invalidateLayout==="function")invalidateLayout(); if(typeof scheduleExact==="function")scheduleExact(); if(typeof saveActiveHook==="function")try{saveActiveHook();}catch(_){}}
function cycleSentVoice(k){const V=voicesOf(); if(!V||!V.list.length)return; const inf=sentInfo(k); if(!inf)return;
  const cur=voiceForRange(V,inf.start,inf.end), i=V.list.findIndex(x=>x.id===cur), nx=V.list[(i+1)%V.list.length].id;
  V.fix=V.fix||{}; V.fix[(+inf.start).toFixed(2)]=nx; voicesChanged();
  setStatus("🗣 Sentence «"+inf.text.slice(0,40)+"» → "+V.list.find(x=>x.id===nx).name+".","ok");}
// ======================= /step 3 =======================
function updateWordHighlight(){
  if(typeof capLaneOnAir==="function")capLaneOnAir();
  if(txtView==="caps"){const t=video&&video.currentTime||0; let on=null; document.querySelectorAll("#transcriptCaps .ccard").forEach(c=>{const k=t>=+c.dataset.a&&t<+c.dataset.b; c.classList.toggle("cur",k); if(k)on=c;});
    if(on&&video&&!video.paused&&on!==window._capOnAir){window._capOnAir=on; try{panelScroll(on,"center",true);}catch(_){}}   // Sub_: the list follows the song / voice
    return;}
  if(txtView!=="words")return;
  const box=$("transcriptWords"); if(!box||box.style.display==="none")return;
  const focused=(document.activeElement===box);
  const spans=box.querySelectorAll(".w");
  if(!focused && spans.length!==((realWords||[]).length)){ renderWordsView(); return; }   // refresh after edits/hook switch (never while typing → keeps caret)
  const r=_capRange;
  box.querySelectorAll(".w").forEach(sp=>{ const s=+sp.dataset.start; sp.classList.toggle("cur", !!(r && s>=r[0] && s<r[1])); });
}


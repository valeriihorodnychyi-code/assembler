// ---------- rail navigation (icon sidebar) ----------
// Three modes: edit (single-clip studio), loc (localizations only), asm (the board).
let currentMode="edit";
// 2.2.44: Edit → Assemble carries the open clip's captions onto its board rows. A row that shows the same
// file (or its «_norm» copy made by ⚙ Normalize — trimmed, so the words shift by the trim) used to keep
// its old, empty words: «в Edit титри є, а в Rows нема».
function syncBoardFromEdit(){ try{
  if(typeof activeHook!=="undefined"&&activeHook>=0&&editPack[activeHook])saveActiveHook();
  const open=(typeof openHookRef==="function")?openHookRef():null;
  Object.keys(variants||{}).forEach(l=>{const v=variants[l]; if(!v||!v.clip)return;
    const ws=(l===activeVar&&realWords&&realWords.length)?realWords:v.words; if(!(ws&&ws.length))return;
    const stem=String(v.clip).replace(/\.[^.]+$/,""), ctrl=(l===activeVar)?readControls():(v.style||null);
    hooks.forEach(h=>{ if(!h||h===open||!h.clip)return;
      const same=h.clip===v.clip, norm=!same&&String(h.clip).replace(/\.[^.]+$/,"")===stem+"_norm"; if(!same&&!norm)return;
      if(h.capMark==="burned"||h.capMark==="baked")return;   // captions already in that file — ours stay off
      const t0=norm&&v.trim?(+v.trim[0]||0):0, t1=norm&&v.trim?(+v.trim[1]||1e9):1e9;
      h.words=JSON.parse(JSON.stringify(ws)).filter(w=>+w.end>t0&&+w.start<t1).map(w=>t0?{...w,start:Math.max(0,+w.start-t0),end:Math.max(0,+w.end-t0)}:w);
      h.capsOff=!!v.capsOff; if(ctrl&&!h.ownStyle){h.ctrl=JSON.parse(JSON.stringify(ctrl)); h.style=toEngineStyle(h.ctrl);}   // ownStyle (2.7): the row got its style on the board
      if(!h.titles&&titles&&titles.length&&same){h.titles=cloneTitles(); h.titlesOn=titlesOn();}});});
}catch(e){console.warn("syncBoardFromEdit",e);} }
function setMode(m){if(typeof capPoolPaint==="function")setTimeout(capPoolPaint,0);   // ☑ the caption-pool tabs belong to Edit

  if(typeof sentToolHide==="function")sentToolHide();   // the word bar of Captions stays in Edit
  if(currentMode==="edit"&&(m==="asm"||m==="loc"))syncBoardFromEdit();
  if(m==="loc")m="asm";   // 2.1.29: the LOC tab is gone (dubbing → MarTech); old calls land on Assemble
  if(m!=="edit"&&m!=="asm")m="edit";
  currentMode=m;
  const asm=(m==="asm"), loc=(m==="loc"), edit=(m==="edit");
  // Left sidebar sections: compose only in asm; the rest only in edit; loc UI is self-contained.
  document.querySelectorAll(".sec").forEach(s=>{
    if(s.dataset.sec==="localize"){s.style.display="none";return;}   // Localize removed from the left bar — LOC has its own screen
    const isCompose=s.dataset.sec==="compose";
    s.style.display=((asm?isCompose:(edit&&!isCompose)))?"block":"none";
  });
  // ⚙ and Quit stay top-right in every mode. (LOC used to move them next to the version badge
  // to fill an empty corner; with the mode switch now in the header's flow that only pushed
  // the switch off-centre.)
  $("mEdit").classList.toggle("active",edit);
  $("mLoc").classList.toggle("active",loc);
  $("mAsm").classList.toggle("active",asm);
  if($("addVidBtn"))$("addVidBtn").style.display=(edit&&videoLoaded&&!SUB)?"inline-flex":"none";
  if(!edit)["saveSticker","openSticker","cutsSticker","addCutSticker"].forEach(id=>stkHide($(id)));   // gone WITH the switch, not a second later
  $("actEdit").style.display=edit?"flex":"none";
  $("actAsm").style.display=asm?"flex":"none";
  $("panelContent").scrollTop=0;
  document.body.classList.toggle("edit2",edit&&document.body.classList.contains("ins2"));   // 2.0: Edit has no left sidebar
  $("batchStage").style.display=asm?"block":"none"; if(!asm)$("batchStage").classList.remove("table","drum");   // 2.14: their layout must not keep the board on the screen in Edit
  if(!asm&&typeof rowEd!=="undefined"&&rowEd)reClose();
  document.body.classList.toggle("asmwide",asm); setTimeout(rpPaint,0); if(!asm)document.body.classList.remove("libopen");
  $("locStage").style.display=loc?"block":"none";
  $("editStage").style.display=edit?"grid":"none";
  $("trimRow").style.display=(!edit||!videoLoaded)?"none":"flex";
  if(asm){$("varTabs").style.display="none";pullSessionHooks(true);renderBatchStage();}
  else if(loc){$("varTabs").style.display="none";if(typeof ensureOriginalsOnBoard==="function")ensureOriginalsOnBoard();if(typeof renderLocStage==="function")renderLocStage();}
  else{autoGrow();buildVarTabs();buildFilmstrip();if(typeof renderGroupBar==="function")renderGroupBar();if(typeof renderOverlays==="function"){renderOverlays();renderOverlayList();}}
  // tutorial follows the mode; a mode without its own script closes it instead of dimming the app
  if(typeof tutOn!=="undefined"&&tutOn){
    if(typeof tutHasSteps==="function"&&!tutHasSteps(m)){closeTut();}
    else{tutIdx=0;showTut();}
  }
}
// A stale server (run.command not restarted after a Python change) has no new routes, so a
// POST falls through to the static mount and comes back as 405 — a message nobody can act on.
// Translate that class of failure into the one instruction that actually fixes it.
function apiErr(r,d,fallback){
  if(r&&(r.status===405||r.status===404))
    return "server is running old code — restart run.command (Python changes apply only after a restart)";
  return (d&&d.detail)||fallback||("HTTP "+(r&&r.status));
}
// LOC workspace shell — localizations only (built out in the next increments).
// Country/language data — powers both the language chips and the waiting-quiz.
const LOC_LANGS={
  es:{name:"Spanish",flag:"🇪🇸",q:[
    {q:{ua:"Столиця Іспанії?",en:"Capital of Spain?"},o:["Barcelona","Madrid","Valencia"],a:1},
    {q:{ua:"Валюта Іспанії?",en:"Spain's currency?"},o:["Peseta","Euro","Dollar"],a:1},
    {q:{ua:"«Привіт» іспанською?",en:"«Hello» in Spanish?"},o:["Bonjour","Hola","Ciao"],a:1},
    {q:{ua:"Іспанська страва?",en:"Spanish dish?"},o:["Paella","Pizza","Sushi"],a:0}]},
  fr:{name:"French",flag:"🇫🇷",q:[
    {q:{ua:"Столиця Франції?",en:"Capital of France?"},o:["Lyon","Paris","Marseille"],a:1},
    {q:{ua:"«Дякую» французькою?",en:"«Thank you» in French?"},o:["Gracias","Merci","Danke"],a:1},
    {q:{ua:"Символ Парижа?",en:"Paris landmark?"},o:["Colosseum","Eiffel Tower","Big Ben"],a:1},
    {q:{ua:"Валюта Франції?",en:"France's currency?"},o:["Franc","Euro","Lira"],a:1}]},
  de:{name:"German",flag:"🇩🇪",q:[
    {q:{ua:"Столиця Німеччини?",en:"Capital of Germany?"},o:["Munich","Berlin","Hamburg"],a:1},
    {q:{ua:"«Так» німецькою?",en:"«Yes» in German?"},o:["Ja","Oui","Sì"],a:0},
    {q:{ua:"Німецький автобренд?",en:"German car brand?"},o:["BMW","Fiat","Renault"],a:0},
    {q:{ua:"Німецьке свято?",en:"German festival?"},o:["Oktoberfest","La Tomatina","Holi"],a:0}]},
  it:{name:"Italian",flag:"🇮🇹",q:[
    {q:{ua:"Столиця Італії?",en:"Capital of Italy?"},o:["Milan","Rome","Naples"],a:1},
    {q:{ua:"«Дякую» італійською?",en:"«Thank you» in Italian?"},o:["Merci","Grazie","Gracias"],a:1},
    {q:{ua:"Італійська страва?",en:"Italian dish?"},o:["Paella","Pasta","Schnitzel"],a:1},
    {q:{ua:"Місто на воді в Італії?",en:"Italian city on water?"},o:["Venice","Porto","Nice"],a:0}]},
  pt:{name:"Portuguese",flag:"🇵🇹",q:[
    {q:{ua:"Столиця Португалії?",en:"Capital of Portugal?"},o:["Lisbon","Porto","Faro"],a:0},
    {q:{ua:"Валюта Португалії?",en:"Portugal's currency?"},o:["Escudo","Euro","Real"],a:1},
    {q:{ua:"«Дякую» (ч.р.) португальською?",en:"«Thank you» (m) in Portuguese?"},o:["Obrigado","Gracias","Merci"],a:0},
    {q:{ua:"Португалія відома…",en:"Portugal is famous for…"},o:["Fado","Flamenco","Polka"],a:0}]},
};
function TL(ua,en){return (typeof tutLang!=="undefined"&&tutLang==="en")?en:ua;}
const TARGET_LANGS=["es","fr","de","it","pt"];   // current localization pool
let locExcluded=new Set();                        // source clips the user toggled off (✕) before localizing
// The LOC stage is re-rendered on every change (and after a run). Language + provider choices
// must SURVIVE that — otherwise a failed run looked like "the settings just reset themselves".
let locSel=new Set(), locProviderSel="elevenlabs";
function localizedFor(srcClip){
  const stem=(srcClip||"").replace(/\.[^.]+$/,"");
  return hooks.filter(h=>h.src==="loc"&&(h.clip.indexOf("dub_"+stem+"_")===0||(srcClip==="source.mp4"&&/^dub_[a-z]{2}\.mp4$/i.test(h.clip))));
}
function renderLocStage(){
  const st=$("locStage");const srcs=locSources();const haveLoc=hooks.some(h=>h.src==="loc");
  st.innerHTML='<div style="max-width:1060px;margin:0 auto">'
    +'<h2 style="margin:0 0 4px;letter-spacing:.5px">LOC</h2>'
    +'<div style="color:var(--muted);margin-bottom:16px">Hook localization: '+(srcs.length?('<b>'+srcs.length+'</b> source — ✕ excludes a hook before localization'):'<b style="color:var(--accent)">no hooks</b> — make a pack in EDIT and press «Send pack → LOC»')+'.</div>'
    +'<div style="font-size:12px;color:var(--muted);margin-bottom:6px">Localization languages:</div>'
    // languages on the left, the language-independent LipSync action on the right
    +'<div style="display:flex;align-items:flex-start;gap:14px;margin-bottom:16px">'
      +'<div id="locLangs" style="display:flex;flex-wrap:wrap;gap:9px;flex:1"></div>'
      +'<button id="lipsyncBtn" style="flex:0 0 auto;min-width:210px;padding:11px 18px;font-size:15px;font-weight:600;background:var(--panel2);border:1px solid var(--accent2);color:var(--accent2);border-radius:10px" '
      +'title="Fix lip sync on the ORIGINAL video, no translation: same voice, same length — only the mouth is synced. For generations that came out great but with bad lips.">🎙 LipSync (no translation)</button>'
    +'</div>'
    +'<div style="display:flex;gap:12px;align-items:center;margin-bottom:20px;flex-wrap:wrap">'
      +'<select id="locProvider2" class="loc-provider"><option value="elevenlabs">Voice dub (ElevenLabs)</option><option value="synclab">Lip-sync (Sync Lab)</option><option value="heygen">Lip-sync (HeyGen)</option></select>'
      +'<button class="primary big-go" id="locGoBtn">🌍 Localize</button>'
      +(haveLoc?'<button class="ghost" id="locBackupBtn" title="Download all localized clips + transcripts as one archive — a backup in case the session crashes">⬇ Backup .zip</button>':'')+'</div>'
    +'<div style="display:flex;gap:20px;align-items:flex-start">'
      +'<div id="locRows" style="flex:1;min-width:0"></div>'
      +(haveLoc?'<button class="primary big-go" style="flex:0 0 auto;align-self:center;font-size:19px;padding:18px 26px" onclick="setMode(\'asm\')">▦ Send to Assemble →</button>':'')
    +'</div>'
    +'<div id="locTitles"></div>'
    +'<div id="locQuiz" style="display:none;position:fixed;left:24px;bottom:96px;z-index:135;max-width:360px"></div>'
    +'</div>';
  const LC=$("locLangs");
  TARGET_LANGS.forEach(l=>{const c=LOC_LANGS[l];if(!c)return;
    const chip=document.createElement("div");chip.className="chip"+(locSel.has(l)?" on":"");chip.dataset.l=l;chip.style.cssText="flex:0 0 auto;font-size:14px;padding:9px 15px";chip.textContent=c.flag+" "+l.toUpperCase();
    chip.onclick=()=>{chip.classList.toggle("on");
      if(chip.classList.contains("on"))locSel.add(l);else locSel.delete(l);   // remember across re-renders
      if(typeof renderLocTitles==="function")renderLocTitles();};LC.appendChild(chip);});
  if($("locProvider2")){$("locProvider2").value=locProviderSel;
    $("locProvider2").onchange=()=>{locProviderSel=$("locProvider2").value;};}
  $("locGoBtn").onclick=localizePack;
  if($("lipsyncBtn"))$("lipsyncBtn").onclick=lipsyncPack;
  if(typeof renderLocTitles==="function")renderLocTitles();   // titles × languages translation grid
  if($("locBackupBtn"))$("locBackupBtn").onclick=downloadLocs;
  const rows=$("locRows");
  if(!srcs.length){rows.innerHTML='<div style="color:var(--muted);font-size:12px">—</div>';}
  srcs.forEach((s,i)=>{
    const excluded=locExcluded.has(s.clip);
    const row=document.createElement("div");row.className="loc-row"+(excluded?" loc-excluded":"");
    // original
    const src=document.createElement("div");src.className="loc-mini";src.style.flex="0 0 auto";
    const x=document.createElement("button");x.className="loc-x";x.textContent=excluded?"+":"✕";x.title=excluded?"Return to localization":"Exclude from localization";
    x.onclick=()=>{excluded?locExcluded.delete(s.clip):locExcluded.add(s.clip);renderLocStage();};
    src.appendChild(x);
    if(s.videoUrl){const cv=document.createElement("canvas");cv.width=74;cv.height=132;cv.style.borderRadius="8px";src.appendChild(cv);row.appendChild(src);
      try{drawThumb(cv,{videoUrl:s.videoUrl,words:s.words,style:s.ctrl},"locsrc"+i);}catch(e){}}
    else{src.insertAdjacentHTML("beforeend",'<div style="padding:16px 8px;font-size:10px;color:var(--muted);text-align:center;width:74px;word-break:break-all">'+(s.name||s.clip)+'</div>');row.appendChild(src);}
    // arrow + localized outputs (the 1 → many fan-out)
    const outs=localizedFor(s.clip);
    const arrow=document.createElement("div");arrow.className="loc-arrow";arrow.textContent=outs.length?"→":"⋯";row.appendChild(arrow);
    const og=document.createElement("div");og.className="loc-outs";
    if(!outs.length)og.innerHTML='<div style="color:var(--muted);font-size:12px;align-self:center">'+(excluded?'excluded':'not localized yet')+'</div>';
    outs.forEach((h,j)=>{const mini=document.createElement("div");mini.className="loc-mini";
      const cv=document.createElement("canvas");cv.width=50;cv.height=89;cv.style.borderRadius="6px";mini.appendChild(cv);
      const badge=document.createElement("div");badge.className="fb";badge.style.fontSize="9px";badge.textContent=(h.lang||"").toUpperCase();if(typeof langColor==="function")badge.style.background=langColor(h.lang);mini.appendChild(badge);
      const ed=document.createElement("button");ed.textContent="✎";ed.title="Edit captions";ed.style.cssText="position:absolute;top:3px;right:3px;border:0;border-radius:6px;background:rgba(0,0,0,.62);color:#fff;cursor:pointer;font-size:11px;padding:2px 5px";
      ed.onclick=(e)=>{e.stopPropagation();editLocHook(h);};mini.appendChild(ed);
      og.appendChild(mini);try{drawThumb(cv,{videoUrl:API+"/clip/"+fileId+"/"+h.clip,words:h.words,style:h.ctrl},"locm"+h.clip+j);}catch(e){}});
    row.appendChild(og);
    if(outs.length){const eall=document.createElement("button");eall.textContent="✎ all";eall.title="Edit all localizations of this hook together";
      eall.style.cssText="flex:0 0 auto;align-self:center;font-size:12px;padding:8px 12px";eall.onclick=()=>editLocPack(s.clip);row.appendChild(eall);}
    rows.appendChild(row);
  });
}
function ensureOriginalsOnBoard(){
  // Auto-place the current EN original on the board when entering LOC, so the user
  // doesn't have to go back and press "Send to LOC". Carries videoUrl/words/ctrl so
  // the LOC source shows a real thumbnail (not an empty "original" placeholder).
  if(editingHook)return 0;                       // don't treat a localized clip being edited as an "original"
  if(typeof variants!=="object"||!variants)return 0;
  // fold live edits into the active variant first
  if(variants[activeVar]&&variants[activeVar].words&&variants[activeVar].words.length){
    try{variants[activeVar].style=readControls();
        const rw=parseBreaksToWords($("transcript").value,variants[activeVar].words);if(rw)variants[activeVar].words=rw;}catch(e){}
  }
  let added=0;
  Object.keys(variants).forEach(l=>{const v=variants[l];
    if(!v||!v.clip||/^dub_/i.test(v.clip)||hooks.some(h=>h.clip===v.clip))return;   // skip loc clips + dupes
    const hook={name:(l==="en"?"original":v.clip.replace(/\.[^.]+$/,"")),lang:l,clip:v.clip,
                trim:v.trim||null,src:"edit",videoUrl:v.videoUrl||null};
    if(titles.length){hook.titles=cloneTitles();hook.titlesOn=titlesOn();}   // titles of this clip → localizable in LOC
    if(v.words&&v.words.length){hook.words=v.words;hook.ctrl=v.style||null;if(v.style)hook.style=toEngineStyle(v.style);}
    if(v.capIn!=null)hook.cap_in=v.capIn;if(v.capOut!=null)hook.cap_out=v.capOut;
    if(v.cuts&&v.cuts.length)hook.cuts=v.cuts;
    hooks.push(hook);added++;});
  return added;
}
function locSources(){
  // originals always live on the board (src "edit") → single source of truth, no editPack confusion
  return hooks.filter(h=>h.src==="edit").map(h=>({clip:h.clip,lang:h.lang||"en",
    style:h.style||(h.ctrl?toEngineStyle(h.ctrl):null),name:h.name,videoUrl:h.videoUrl||null,words:h.words||null,ctrl:h.ctrl||null}));
}
async function detectCuts(){
  const v=variants[activeVar];
  if(!fileId||!v||!v.clip){setStatus("Transcribe first — the clip must be in the session.","err");return;}
  const btn=$("detectCutsBtn"),old=btn?btn.textContent:"";if(btn){btn.textContent="…";btn.disabled=true;}
  const thr=$("cutSens")?+$("cutSens").value:0.3;
  try{
    const r=await fetch(API+"/api/detect_cuts",{method:"POST",headers:{"Content-Type":"application/json"},
      body:JSON.stringify({file_id:fileId,clip:v.clip,threshold:thr})});
    const d=await r.json();if(!r.ok)throw new Error(d.detail||"failed");
    v.cuts=d.cuts||[];
    if(editingHook)editingHook.cuts=v.cuts;
    if(activeHook>=0&&editPack[activeHook])editPack[activeHook].cuts=v.cuts;
    updateCutsLabel();if(typeof invalidateLayout==="function")invalidateLayout();if(typeof scheduleExact==="function")scheduleExact();
    setStatus("Cuts found: "+v.cuts.length+(d.collapsed?" · "+d.collapsed+" from a pan / blur merged into one":"")+(v.cuts.length?" → captions won’t cross cuts · Shift+drag on the timeline removes many":""),"ok");
  }catch(e){setStatus("Cut detection: "+e.message,"err");}
  if(btn){btn.textContent=old||"🎬 Detect cuts";btn.disabled=false;}
}
function clearCuts(){const v=variants[activeVar];if(v)v.cuts=[];if(editingHook)editingHook.cuts=[];if(activeHook>=0&&editPack[activeHook])editPack[activeHook].cuts=[];updateCutsLabel();if(typeof scheduleExact==="function")scheduleExact();}
function applyCutsToAll(){
  const v=variants[activeVar];const cuts=(v&&v.cuts)||[];
  if(!cuts.length){setStatus("Find or place cuts first.","");return;}
  let n=0;
  editPack.forEach(h=>{h.cuts=cuts.slice();n++;});
  hooks.forEach(h=>{h.cuts=cuts.slice();});   // board hooks incl. localizations of the same clip
  setStatus("Cuts ("+cuts.length+") copied to all hooks.","ok");
  if(typeof scheduleExact==="function")scheduleExact();
}
function _syncCuts(arr){const v=variants[activeVar];if(v)v.cuts=arr;if(editingHook)editingHook.cuts=arr;if(activeHook>=0&&editPack[activeHook])editPack[activeHook].cuts=arr;}
function addCutHere(){
  const v=variants[activeVar];if(!v){setStatus("No active clip.","err");return;}
  const t=+((video.currentTime||0).toFixed(3));
  const arr=(v.cuts||[]).slice();
  if(arr.some(c=>Math.abs(c-t)<0.02)){setStatus("There’s already a cut here.","");return;}
  arr.push(t);arr.sort((a,b)=>a-b);
  v.manualCuts=(v.manualCuts||[]).concat(t);   // remember manual adds for undo
  _syncCuts(arr);updateCutsLabel();
  hlCutAt(t);
  if(typeof scheduleExact==="function")scheduleExact();
  setStatus("Cut added at "+t.toFixed(2)+"s","ok");
}
function undoLastCut(){
  const v=variants[activeVar];if(!v||!(v.manualCuts&&v.manualCuts.length)){setStatus("No manual cuts to undo.","");return;}
  const t=v.manualCuts.pop();
  _syncCuts((v.cuts||[]).filter(c=>Math.abs(c-t)>=0.001));updateCutsLabel();
  hlCutUndo(t);
  if(typeof scheduleExact==="function")scheduleExact();
  setStatus("Removed last manual cut ("+(+t).toFixed(2)+"s)","ok");
}
// ✂ Shift+drag across the timeline = sweep: every scene cut inside the band goes (many at once,
// e.g. what a whip pan left behind). Undo: Cmd+Z restores the cuts of that sweep.
let _cutSweepUndo=null;
(function cutSweep(){const bar=$("trimBar"); if(!bar)return;
  bar.addEventListener("pointerdown",e=>{if(!e.shiftKey||e.button!==0)return; const v=variants[activeVar], dur=video.duration||0; if(!v||!dur)return;
    e.preventDefault(); e.stopImmediatePropagation(); const r=bar.getBoundingClientRect(), x0=e.clientX;
    let band=document.createElement("div"); band.className="cutSweep"; bar.appendChild(band);
    const T=x=>Math.max(0,Math.min(1,(x-r.left)/r.width))*dur;
    const draw=x=>{const a=Math.min(x0,x), b=Math.max(x0,x); band.style.left=((a-r.left)/r.width*100)+"%"; band.style.width=((b-a)/r.width*100)+"%";
      const ta=T(a), tb=T(b); bar.querySelectorAll(".cutTick").forEach(el=>{const t=parseFloat(el.style.left)/100*dur; el.classList.toggle("sweep",t>=ta&&t<=tb);});};
    draw(x0);
    const mv=e2=>draw(e2.clientX);
    const up=e2=>{document.removeEventListener("pointermove",mv,true); document.removeEventListener("pointerup",up,true); band.remove();
      const a=T(Math.min(x0,e2.clientX)), b=T(Math.max(x0,e2.clientX)), cur=(v.cuts||[]).slice(), gone=cur.filter(c=>c>=a&&c<=b);
      if(!gone.length){renderCutTicks(); return;}
      _cutSweepUndo={v,cuts:cur}; _syncCuts(cur.filter(c=>!(c>=a&&c<=b))); updateCutsLabel(); if(typeof scheduleExact==="function")scheduleExact(); if(typeof invalidateLayout==="function")invalidateLayout();
      setStatus("✂ "+gone.length+" cut(s) removed between "+tc(a)+" and "+tc(b)+". Cmd+Z — bring them back.","ok");};
    document.addEventListener("pointermove",mv,true); document.addEventListener("pointerup",up,true);},true);
  document.addEventListener("keydown",e=>{if(!_cutSweepUndo||!(e.metaKey||e.ctrlKey)||e.code!=="KeyZ"||e.shiftKey)return; const t=e.target;
    if(t&&(t.isContentEditable||/^(INPUT|TEXTAREA)$/.test(t.tagName)))return; if(variants[activeVar]!==_cutSweepUndo.v)return;
    e.preventDefault(); e.stopImmediatePropagation(); _syncCuts(_cutSweepUndo.cuts); _cutSweepUndo=null; updateCutsLabel(); if(typeof scheduleExact==="function")scheduleExact();
    setStatus("↩ Cuts restored.","ok");},true);})();
function renderCutTicks(){
  const bar=$("trimBar");if(!bar)return;
  bar.querySelectorAll(".cutTick").forEach(e=>e.remove());
  const v=variants[activeVar],dur=video.duration||0;
  if(!v||!v.cuts||!v.cuts.length||!dur)return;
  v.cuts.forEach(c=>{const d=document.createElement("div");d.className="cutTick";
    // a wide invisible hit area around a 2-px line. Single click falls through to scrubbing;
    // DOUBLE-click removes the cut (an L-cut / J-cut is not a scene change for the captions)
    d.title="Scene cut "+tc(+c)+" — double-click to remove · Shift+drag across many to remove them all";
    d.style.left=Math.max(0,Math.min(100,(c/dur)*100))+"%";
    d.ondblclick=e=>{e.stopPropagation();e.preventDefault();
      const cur=((variants[activeVar]||{}).cuts||[]).filter(x=>Math.abs(x-c)>=0.001);_syncCuts(cur);updateCutsLabel();
      if(typeof scheduleExact==="function")scheduleExact();if(typeof renderToolBtns==="function")renderToolBtns();
      setStatus("Cut "+tc(+c)+" removed.","ok");};
    bar.appendChild(d);});
}
function updateCutsLabel(){const v=variants[activeVar];const n=(v&&v.cuts)?v.cuts.length:0;const el=$("cutsLabel");if(el)el.textContent=n?(n+" cuts"):"none";renderCutTicks();renderCutChips(); if(typeof renderToolBtns==="function")renderToolBtns();}   // the «Cuts · N» chip too
// scene-cut chips: click a chip = jump the playhead to that cut; ✕ = remove it (no zoom needed)
function _fmtCut(s){const m=Math.floor(s/60),r=s-m*60;return m>0?(m+":"+(r<10?"0":"")+r.toFixed(1)):(r.toFixed(1)+"s");}
function renderCutChips(){
  const box=$("cutChips"); if(!box)return; box.innerHTML="";
  const v=variants[activeVar]; const cuts=(v&&v.cuts)?v.cuts.slice().sort((a,b)=>a-b):[];
  if($("ccCount"))$("ccCount").textContent=cuts.length;
  cuts.forEach(function(c){
    const chip=document.createElement("span");chip.className="cut-chip";
    const t=document.createElement("span");t.textContent="🎬 "+_fmtCut(c);chip.appendChild(t);
    chip.onclick=function(){ if(video&&videoLoaded){ try{video.currentTime=c;}catch(e){} if(video.paused){try{render(c,video.duration||0);}catch(e){}} if(typeof scheduleExact==="function")scheduleExact(); } };
    const x=document.createElement("button");x.type="button";x.title="Remove cut";x.textContent="✕";
    x.onclick=function(e){ e.stopPropagation(); const cur=((v&&v.cuts)||[]).filter(function(k){return Math.abs(k-c)>=0.001;}); _syncCuts(cur); updateCutsLabel(); if(typeof scheduleExact==="function")scheduleExact(); };
    chip.appendChild(x); box.appendChild(chip);
  });
}
function downloadLocs(){
  if(!fileId){setStatus("No session — make localizations first.","err");return;}
  setStatus("Preparing localization archive…","",true);
  window.location.href=API+"/api/download_locs/"+fileId;   // FileResponse → browser saves the zip
  setTimeout(()=>setStatus("Localization archive downloading ⬇","ok"),800);
}
// 🎙 LipSync — no translation, no new voice: re-sync the mouth of the ORIGINAL clip to its own
// audio. For generations that look great but whose lips are off. The result goes on the board
// as a normal clip, so you can caption it, localize it, or assemble it like anything else.
async function lipsyncPack(only,btnId){
  if(!fileId){setStatus("No session — make hooks in EDIT first.","err");return;}
  const srcs=only||(typeof locSources==="function"?locSources():[]).filter(s=>!locExcluded.has(s.clip));
  if(!srcs.length){setStatus("No clips (all excluded ✕ or the board is empty).","err");return;}
  const b=$(btnId||"lipsyncBtn");if(b)b.disabled=true;
  busyStart("LipSync: "+srcs.length+" clip(s)…");
  let ok=0;const failed=[];
  for(const s of srcs){
    try{
      setStatus("LipSync «"+(s.name||s.clip)+"»… (Sync Lab, a few minutes)","",true);
      const r=await fetch(API+"/api/lipsync",{method:"POST",headers:{"Content-Type":"application/json"},
        body:JSON.stringify({file_id:fileId,clip:s.clip,provider:"synclab"})});
      const d=await r.json();if(!r.ok)throw new Error(d.detail||"failed");
      // REPLACE the clip in place — don't add a second tile. Because the board hook object is
      // the SAME object the EDIT pack and LOC hold, mutating it means every screen (Edit,
      // LOC, Assemble) immediately works with the fixed version. Words, caption style, titles
      // and trim stay valid: the lipsync keeps the length and the audio untouched.
      const ref=hooks.find(h=>h.clip===s.clip);
      if(ref){
        if(!ref._lsFrom)ref._lsFrom={clip:ref.clip,name:ref.name,videoUrl:ref.videoUrl||null};
        ref.clip=d.clip;ref.videoUrl=API+d.url;
        ref.name="🎙 "+String(ref.name||"").replace(/^🎙\s*/,"");
        exportedNames.add(d.clip);   // it's ours — don't let the board re-add it as a new hook
      }
      // if that clip is open in EDIT right now, point the editor at the fixed file too
      if(variants[activeVar]&&variants[activeVar].clip===s.clip&&ref){
        variants[activeVar].clip=ref.clip;variants[activeVar].videoUrl=ref.videoUrl;
        if(video){video.src=ref.videoUrl;video.onloadedmetadata=()=>{videoLoaded=true;};}
        if(typeof invalidateLayout==="function")invalidateLayout();
      }
      ok++;
    }catch(e){failed.push((s.name||s.clip)+": "+e.message);}
  }
  renderHookTiles();if(currentMode==="loc")renderLocStage();
  if(b)b.disabled=false;
  if(ok){if(typeof chime==="function")chime("localize");busyDone(ok+" clip(s) with fixed lip sync");
    setStatus(ok+" clip(s) 🎙 replaced the originals — Edit and Assemble already use them. "
      +"Originals stay in the session; use ↩ on the tile to restore."
      +(failed.length?(" ⚠ failed: "+failed[0]):""),failed.length?"err":"ok");}
  else{busyStop();setStatus("LipSync failed — "+(failed[0]||"check your Sync Lab key in ⚙ Settings."),"err");}
  if(failed.length)console.warn("[lipsync] failures:",failed);
}
async function localizePack(){
  let langs=Array.from(document.querySelectorAll('#locLangs .chip.on')).map(c=>c.dataset.l);
  if(!langs.length&&locSel.size)langs=Array.from(locSel);   // stage may have re-rendered
  if(!langs.length){setStatus("Select at least one language.","err");return;}
  locSel=new Set(langs);
  const srcs=locSources().filter(s=>!locExcluded.has(s.clip));
  if(!srcs.length){setStatus("No hooks to localize (all excluded or empty).","err");return;}
  if(!fileId){setStatus("No session — make hooks in EDIT first.","err");return;}
  const provider=($("locProvider2")&&$("locProvider2").value)||locProviderSel||"elevenlabs";
  locProviderSel=provider;
  // make sure the ORIGINALS are on the board too (so EN versions assemble alongside the localized ones)
  srcs.forEach(s=>{if(!hooks.some(h=>h.clip===s.clip))hooks.push({name:s.clip,clip:s.clip,lang:s.lang||"en",words:s.words,style:s.style,ctrl:s.ctrl,src:"edit"});});
  busyStart("Localization: "+srcs.length+"×"+langs.length+"…");startQuiz(langs);let added=0;
  const failed=[];   // per-language failures come back with HTTP 200 in `errors` — they used to be swallowed
  for(const s of srcs){
    try{
      const r=await fetch(API+"/api/dub",{method:"POST",headers:{"Content-Type":"application/json"},
        body:JSON.stringify({file_id:fileId,clip:s.clip,target_langs:langs,provider:provider,model_size:$("modelSize").value})});
      const d=await r.json();if(!r.ok)throw new Error(d.detail||"dub failed");
      const errs=d.errors||{};
      Object.keys(errs).forEach(k=>failed.push((s.name||s.clip)+" · "+String(k).toUpperCase()+": "+errs[k]));
      (d.results||[]).forEach(res=>{if(hooks.some(h=>h.clip===res.clip))return;
        const hook={name:res.clip,clip:res.clip,lang:res.lang,words:res.words,origWords:JSON.parse(JSON.stringify(res.words||[])),src:"loc",
                    videoUrl:API+"/clip/"+fileId+"/"+res.clip};
        if(s.style)hook.style=s.style;            // localized inherits the original's caption style
        if(s.ctrl)hook.ctrl=JSON.parse(JSON.stringify(s.ctrl));  // own controls copy for thumbnail + ✎ edit
        hooks.push(hook);added++;});
    }catch(e){failed.push((s.name||s.clip)+": "+e.message);}
  }
  stopQuiz();renderHookTiles();renderLocStage();   // language + provider choices survive this now
  if(added){if(typeof chime==="function")chime("localize");busyDone(added+" localized hooks");
    setStatus(added+" localized hooks → on the Assemble board."+(failed.length?(" ⚠ "+failed.length+" failed: "+failed[0]):""),failed.length?"err":"ok");}
  else{busyStop();
    // never fail silently: without this, a provider error looked like "nothing happened"
    setStatus(failed.length?("Localization failed — "+failed.join(" | ")):"Localization returned nothing (check the provider key in ⚙ Settings).","err");}
  if(failed.length)console.warn("[loc] failures:",failed);
}
// open ANY board hook (e.g. a localized version) in the full EDIT editor to fix its captions
function editLocHook(h){
  activeHook=-1;editingHook=h;   // keep editPack intact so the EDIT originals are NEVER lost
  const url=API+"/clip/"+fileId+"/"+h.clip;
  const ctrl=h.ctrl||sharedCtrl||readControls();
  enVideoUrl=url;realWords=h.words||[];
  variants={en:{clip:h.clip,videoUrl:url,words:h.words,origWords:h.origWords||null,style:ctrl,language:h.lang,cuts:h.cuts||null,trim:h.trim||null}};activeVar="en";
  if(typeof updateCutsLabel==="function")updateCutsLabel();
  videoFile=null;                                  // edit the in-session clip — never re-upload (no session fork)
  if($("language"))$("language").value=h.lang||""; // force re-transcribe to the localized language (not auto-detect → EN)
  video.src=url;video.hidden=false;canvas.hidden=false;$("dropzone").style.display="none";
  video.onloadedmetadata=()=>{videoLoaded=true;};videoLoaded=true;
  $("transcript").value=wordsToText(h.words);
  writeControls(ctrl);
  loadClipTitles(h);   // titles of this clip, in ITS language (inherited from the source if untouched)
  if(typeof loadCapWin==="function"){loadCapWin(h);variants.en.capIn=(h.cap_in!=null?h.cap_in:null);variants.en.capOut=(h.cap_out!=null?h.cap_out:null);}
  if(typeof setLangSticker==="function")setLangSticker(h.lang);
  updateEditButtons();
  if(typeof syncTrim==="function")syncTrim();
  if(typeof invalidateLayout==="function")invalidateLayout();
  setMode("edit");autoGrow();
  setStatus("Editing localized hook «"+(h.name||h.clip)+"» ("+(h.lang||"").toUpperCase()+"). Press 💾 Save back → you’ll return to LOC.","");
}
function saveEditingHook(){
  if(!editingHook)return;
  try{const rw=parseBreaksToWords($("transcript").value,editingHook.words);if(rw)editingHook.words=rw;}catch(e){}
  const ctrl=readControls();editingHook.ctrl=ctrl;editingHook.style=toEngineStyle(ctrl);
  editingHook.titles=cloneTitles();editingHook.titlesOn=titlesOn();   // its own titles (incl. this language's copy)
  editingHook.trim=(variants.en&&variants.en.trim)||editingHook.trim||null;
  editingHook=null;_titleLang=null;updateEditButtons();
  renderHookTiles();setMode("loc");
  setStatus("Saved — localized hook updated.","ok");
}
// open ALL localized versions of one source as a pack in EDIT (edit them like one project)
// EDIT groups: Originals + one per source's localizations — switchable, nothing ever lost.
function editGroups(){
  const origs=hooks.filter(h=>h.src==="edit");const groups=[];
  const unloc=origs.filter(o=>localizedFor(o.clip).length===0);
  if(unloc.length)groups.push({label:"📦 Originals",items:unloc,mode:"orig"});       // only not-yet-localized originals
  origs.forEach(o=>{const locs=localizedFor(o.clip);                                  // each localized hook → its own project (orig + langs)
    if(locs.length)groups.push({label:"🎬 "+(o.name||o.clip).replace(/\.[^.]+$/,""),items:[o].concat(locs),mode:"proj"});});
  return groups;
}
function renderGroupBar(){
  const gc=$("groupCol");if(!gc)return;
  let bar=$("groupBar");
  if(!bar){bar=document.createElement("div");bar.id="groupBar";bar.style.cssText="display:flex;flex-direction:column;gap:4px;margin-bottom:6px";gc.insertBefore(bar,gc.children[1]||null);}
  const groups=editGroups();
  if(!(groups.length>1||groups.some(g=>g.mode==="proj"))){bar.style.display="none";return;}   // show once projects exist or there's a choice
  bar.style.display="flex";bar.innerHTML="<div style='font-size:10px;color:var(--muted);margin-bottom:2px'>Projects</div>";
  groups.forEach(g=>{const b=document.createElement("button");b.textContent=g.label;
    const active=editPack.length&&editPack[0]&&g.items[0]&&editPack[0].clip===g.items[0].clip;
    b.style.cssText="font-size:11px;padding:6px 8px;text-align:left;border-radius:7px;border:1px solid var(--line);background:"+(active?"var(--accent)":"var(--panel2)")+";color:"+(active?"#fff":"var(--txt)");
    b.onclick=()=>loadGroup(g.items,g.mode);bar.appendChild(b);});
}
function loadGroup(items,mode){
  if(!items||!items.length)return;
  editingHook=null;packMode=(mode==="loc")?"loc":"orig";
  editPack=items;activeHook=-1;
  $("dropzone").style.display="none";video.hidden=false;canvas.hidden=false;videoLoaded=true;
  selectHook(0);setMode("edit");renderGroupBar();updateEditButtons();
}
function editLocPack(srcClip){   // open the whole project: original + its localizations
  const orig=hooks.find(h=>h.src==="edit"&&h.clip===srcClip);
  loadGroup((orig?[orig]:[]).concat(localizedFor(srcClip)),"proj");
}
function saveLocPack(){
  saveActiveHook();
  editPack.forEach(it=>{const ref=it._ref||hooks.find(h=>h.clip===it.clip);
    if(ref){ref.words=it.words;ref.ctrl=it.ctrl;ref.style=toEngineStyle(it.ctrl);}});
  editPack=[];activeHook=-1;packMode="orig";updateEditButtons();
  renderHookTiles();setMode("loc");
  setStatus("Loc pack saved 🎯","ok");
}
// ---------- waiting quiz: countries of the localization languages ----------
let quizTimer=null,quizScore=0,quizPool=[],quizIdx=0,quizLangs=[];
function buildQuizPool(langs){
  const use=(langs&&langs.length)?langs:Object.keys(LOC_LANGS);const pool=[];
  use.forEach(l=>{const c=LOC_LANGS[l];if(c)(c.q||[]).forEach(q=>pool.push({...q,flag:c.flag,name:c.name}));});
  for(let i=pool.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[pool[i],pool[j]]=[pool[j],pool[i]];}
  return pool;
}
function startQuiz(langs){quizLangs=langs||[];quizPool=buildQuizPool(quizLangs);quizIdx=0;quizScore=0;
  const box=$("locQuiz");if(!box||!quizPool.length)return;box.style.display="block";renderQuiz();}
function renderQuiz(){
  const box=$("locQuiz");if(!box||!quizPool.length)return;
  if(quizIdx>=quizPool.length){const last=quizPool.length?quizPool[quizPool.length-1].q.ua:null;quizPool=buildQuizPool(quizLangs);if(quizPool.length>1&&quizPool[0].q.ua===last)quizPool.push(quizPool.shift());quizIdx=0;}
  const q=quizPool[quizIdx];const lng=(typeof tutLang!=="undefined"&&tutLang==="en")?"en":"ua";
  box.innerHTML='<div class="q-card tut-anim">'
    +'<div class="q-head">'+TL("поки кручу локалізацію — вікторина 🎲 · рахунок ","localizing… here's a quiz 🎲 · score ")+quizScore+'</div>'
    +'<div class="q-flag">'+q.flag+'</div>'
    +'<div class="q-q">'+(q.q[lng]||q.q.ua)+'</div>'
    +'<div class="q-opts" id="quizOpts"></div></div>';
  const opts=box.querySelector("#quizOpts");
  q.o.forEach((opt,i)=>{const b=document.createElement("button");b.textContent=opt;b.className="q-opt";
    b.onclick=()=>answerQuiz(i,b);opts.appendChild(b);});
}
function answerQuiz(i,btn){
  const q=quizPool[quizIdx];const opts=btn.parentElement.querySelectorAll("button");
  opts.forEach((b,j)=>{b.disabled=true;if(j===q.a)b.style.background="rgba(34,197,94,.28)";});
  if(i===q.a)quizScore++;else btn.style.background="rgba(255,58,34,.28)";
  clearTimeout(quizTimer);quizTimer=setTimeout(()=>{quizIdx++;renderQuiz();},1150);
}
function stopQuiz(){clearTimeout(quizTimer);const box=$("locQuiz");if(box){box.style.display="none";box.innerHTML="";}}
// Relocate the most-used controls around the preview (studio layout). IDs/handlers stay intact.
// 🎚 The dock, regrouped like an editor: TOP bar = time (play · trim · cut · apply to),
// then the ruler and the lanes, the context panel of what you clicked, and a BOTTOM bar = clip
// tools (scene cuts, body, part, Seedance) on the left and History on the right. Elements are
// MOVED (ids and handlers stay), the old rows are emptied.
function buildDock(){
  const D=$("trimRow"); if(!D||$("dockTop"))return;
  const mk=(tag,cls,html)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(html!=null)e.innerHTML=html;return e;};
  const grp=(label,ids,cls)=>{const g=mk("div","dgrp"+(cls?" "+cls:""));if(label)g.appendChild(mk("span","dlbl",label));ids.forEach(id=>{const e=typeof id==="string"?$(id):id;if(e)g.appendChild(e);});return g;};
  const top=mk("div","dockBar dockTop"); top.id="dockTop";
  // play
  top.appendChild(grp(null,["frameBack","playBtn","frameFwd","timeLbl","seek"],"dplay"));
  // trim
  const tIn=mk("span","tval"), tOut=mk("span","tval"); tIn.appendChild($("trimInLbl")); tOut.appendChild($("trimOutLbl"));
  if($("trimSetIn"))$("trimSetIn").textContent="⇤ In"; if($("trimSetOut"))$("trimSetOut").textContent="Out ⇥";
  const dash=mk("span","dsep2","–");
  top.appendChild(grp("Trim",["trimSetIn",tIn,dash,tOut,"trimSetOut","trimDurLbl","trimReset"],"dtrim"));
  // cut
  if($("cutGo"))$("cutGo").textContent="✂ Cut";
  top.appendChild(grp("Cut",["cutFrom","cutTo","cutLbl","cutClear","cutGo"],"dcut"));
  // apply to
  const sc=$("applyScope"); if(sc){const l=sc.querySelector("span");if(l)l.remove();}
  D.insertBefore(top,D.firstChild);
  // ruler (above the Picture lane)
  const L=$("lanes"); const ru=mk("div","lane lruler","<div class='lhead'><span class='rlbl'>⇠ scrub ⇢</span></div><div class='lbody' id='tlRuler' title='Click or drag to scrub (like in Premiere). You can also drag the playhead by its white head. Cmd + drag — with audio. Alt + wheel — zoom.'></div>"); L.insertBefore(ru,L.firstChild);
  ru.querySelector("#tlRuler").addEventListener("pointerdown",e=>{if(e.button===2)return;scrubDrag(e);});
  // bottom bar: clip tools | history
  const bot=mk("div","dockBar dockBot"); bot.id="dockBot";
  bot.appendChild(grp("Clip",["tbCuts","tbDates","tbCapLane","tbBody","tbPart","tbRegen","tbStatus"],"dtools"));
  bot.appendChild(grp("Trim · cut apply to",["applyScope"],"dscope"));
  const hg=grp(null,["histRow"],"dhist"); bot.appendChild(hg);
  D.appendChild(bot);
  // hidden leftovers (kept for their handlers)
  ["trimPlayIn","trimPlayOut","trimAll","cutUndo"].forEach(id=>{const e=$(id);if(e){e.style.display="none";D.appendChild(e);}});
  document.querySelectorAll("#trimRow .dockFoot").forEach(e=>e.style.display="none");
  const tr=$("transport"); if(tr)tr.classList.add("slim");
  wireDockJumps();
  // ---- 2.0: compact, centred — tools left · timeline · clip actions right ----
  const cutG=top.querySelector(".dcut"); if(cutG){cutG.style.display="none";}   // ✂ blade + right-click replace From / To
  const grid=mk("div","tlGrid"), left=mk("div","tlTools"), main=mk("div","tlMain"), right=mk("div","tlActs");
  left.id="tlTools";
  left.innerHTML="<button type='button' class='ttool' id='splitBtn' title='Cut at the playhead (C key). A selected title: in two. Right-click a segment to delete / make it a part'>✂<small>C</small></button>"
    +"<div class='tqw'><button type='button' id='edQ' title='Q · remove from the start of the piece to the playhead (no cuts: the clip starts here). A selected title: it starts here'>⇤<small>Q</small></button>"
    +"<button type='button' id='edW' title='W · remove from the playhead to the end of the piece (no cuts: the clip ends here). A selected title: it ends here'>⇥<small>W</small></button></div>"
    +"<button type='button' class='ttool' id='clrSplits' style='display:none' title='Remove all cuts (for a single one — double-click it)'>↺<small>0 ✕</small></button>"
    +"<div class='tzoom'><button type='button' id='zoomBtn' title='Timeline zoom: Alt + wheel (or trackpad pinch) at cursor · = / − · \\ — whole clip'>1×</button>"
    +"<button type='button' id='bigBtn' title='Large timeline: taller full-width tracks'>⤢</button></div>";
  [...D.childNodes].forEach(n=>{if(n.nodeType===1&&!["trimIn","trimOut","trimPlayIn","trimPlayOut","trimAll","cutUndo"].includes(n.id)&&!n.classList.contains("dockFoot"))main.appendChild(n);});
  const rb=mk("button","tchip rep","<span class='tdot'></span>⟳ Repeat ×N"); rb.type="button"; rb.id="repeatBtn"; rb.title="Repeat the clip several times (looped animation)";
  const q=id=>main.querySelector("#"+id)||$(id);   // main is not in the document yet — getElementById can't see into it
  ["tbCuts","tbDates","tbCapLane","tbBody","tbPart","tbRegen"].forEach(id=>{const e=q(id);if(e)right.appendChild(e);});   // ⟳ Repeat → Assemble (hook ×N), not here
  if(q("tbStatus"))right.appendChild(q("tbStatus"));
  const dt=bot.querySelector(".dtools"); if(dt)dt.remove();
  grid.appendChild(left); grid.appendChild(main); grid.appendChild(right); D.insertBefore(grid,D.firstChild); D.classList.add("v2dock");
  left.querySelector("#splitBtn").onclick=edSplit; left.querySelector("#edQ").onclick=()=>edTrimSide(true); left.querySelector("#edW").onclick=()=>edTrimSide(false); left.querySelector("#clrSplits").onclick=clearSplits;
  left.querySelector("#zoomBtn").onclick=ev=>ctxMenu(ev,[{head:"🔍 Timeline zoom"},{label:"Fit — whole clip",key:"\\",on:()=>tlSetZoom(1)},
    {label:"2×",on:()=>tlSetZoom(2)},{label:"4×",on:()=>tlSetZoom(4)},{label:"8×",on:()=>tlSetZoom(8)},{label:"16×",on:()=>tlSetZoom(16)}]);
  left.querySelector("#bigBtn").onclick=()=>tlSize((tlSizeNow()+1)%3);
  tlWireZoom(); try{const v=localStorage.getItem("cs_tlSize"); tlSize(v!=null?+v:(localStorage.getItem("cs_tlBig")==="1"?2:0),true);}catch(_){}
  rb.onclick=ev=>ctxMenu(ev,[{head:"⟳ Repeat the clip"},{label:"×2",on:()=>doRepeat(2)},{label:"×3",on:()=>doRepeat(3)},{label:"×4",on:()=>doRepeat(4)},{label:"×N…",on:askRepeat}]);
  const eb=$("exportBtn"); if(eb&&!/▾/.test(eb.textContent))eb.textContent=eb.textContent.trim()+" ▾";
}
// ---------- 🔍 timeline zoom (2.0) ----------
// --zw = width of the lane bodies in px. Everything on the lanes is in %, and every hit-test uses the
// element's own rect, so zoom is just "make the bodies wider and scroll them together".
var _tlZoom=1, _tlLastT=-1, _tlRd=0;
function tlLH(){const L=$("lanes");return L?(parseFloat(getComputedStyle(L).getPropertyValue("--lh"))||118):118;}
function tlSetZoom(z,anchorX){
  const L=$("lanes"), dur=video.duration||0; if(!L)return;
  z=Math.max(1,Math.min(16,+z||1)); if(z<1.04)z=1;
  const lh=tlLH(), r=L.getBoundingClientRect(), vis=Math.max(50,L.clientWidth-lh);
  const ax=(anchorX!=null)?anchorX:(r.left+lh+vis/2);
  const t=(anchorX!=null&&dur)?xToTime(anchorX):(video.currentTime||0);
  _tlZoom=z;
  if(z===1){L.classList.remove("zoomed");L.style.removeProperty("--zw");L.scrollLeft=0;}
  else{L.classList.add("zoomed");L.style.setProperty("--zw",Math.round(vis*z)+"px");
    if(dur)L.scrollLeft=Math.max(0,lh+t/dur*vis*z-(ax-r.left));}
  _tlLastT=video.currentTime||0;
  const b=$("zoomBtn"); if(b){b.textContent=(z===1?"1":(z<10?z.toFixed(z%1?1:0):Math.round(z)))+"×";b.classList.toggle("on",z>1);}
  if(typeof drawTrimBar==="function")drawTrimBar();
  clearTimeout(_tlRd); _tlRd=setTimeout(()=>{if(typeof drawLanes==="function")drawLanes();},180);   // waveform at the new width
}
// keep the playhead in view when it moves (play, ⟨ ⟩, jumps) — never fight your own scrolling
function tlFollow(t,dur){
  if(Math.abs(t-_tlLastT)<1e-4)return; _tlLastT=t;
  const L=$("lanes"); if(!L||!dur||L._scrub)return;
  const lh=tlLH(), vis=L.clientWidth-lh, zw=vis*_tlZoom, x=t/dur*zw, a=L.scrollLeft, b=a+vis;
  if(x<a||x>b-10)L.scrollLeft=Math.max(0,x-(video.paused?vis/2:vis*0.08));
}
// timeline width: 0 = compact (centre) · 1 = medium · 2 = full width (taller lanes)
function tlSizeNow(){const D=$("trimRow"); return D?(D.classList.contains("big")?2:(D.classList.contains("mid")?1:0)):0;}
function tlSize(n,quiet){
  const D=$("trimRow"); if(!D)return; n=Math.max(0,Math.min(2,+n||0));
  D.classList.toggle("mid",n===1); D.classList.toggle("big",n===2);
  const b=$("bigBtn"); if(b){b.classList.toggle("on",n>0); b.textContent=n===2?"⤡":"⤢"; b.title=["Timeline: medium","Timeline: full width","Timeline: compact"][n]+" (click — next size)";}
  try{localStorage.setItem("cs_tlSize",String(n));}catch(_){}
  if(!quiet)setStatus("Timeline: "+["compact","medium","full width"][n]+".","");
  requestAnimationFrame(()=>{tlSetZoom(_tlZoom);if(typeof fitVideo==="function")try{fitVideo();}catch(_){}});
}
function tlBig(on){tlSize(on?2:0);}
function tlWireZoom(){
  const L=$("lanes"); if(!L||L._zw)return; L._zw=1;
  L.addEventListener("wheel",e=>{
    if(e.altKey||e.ctrlKey){e.preventDefault();   // Alt + wheel, or a trackpad pinch (ctrlKey)
      const d=e.deltaY||e.deltaX; tlSetZoom(_tlZoom*Math.exp(-d*(e.ctrlKey?0.01:0.0025)),e.clientX);return;}
    if(_tlZoom>1&&Math.abs(e.deltaY)>Math.abs(e.deltaX)&&!e.shiftKey){e.preventDefault();L.scrollLeft+=e.deltaY;}   // plain wheel scrolls the time, like Premiere
  },{passive:false});
  document.addEventListener("keydown",e=>{const tg=e.target,tag=(tg&&tg.tagName)||"";
    if(tag==="INPUT"||tag==="TEXTAREA"||tag==="SELECT"||(tg&&tg.isContentEditable))return;
    if(currentMode!=="edit"||!videoLoaded||e.metaKey||e.ctrlKey||e.altKey)return;
    if(e.code==="Equal"||e.code==="NumpadAdd"){e.preventDefault();tlSetZoom(_tlZoom*2);}
    else if(e.code==="Minus"||e.code==="NumpadSubtract"){e.preventDefault();tlSetZoom(_tlZoom/2);}
    else if(e.code==="Backslash"){e.preventDefault();tlSetZoom(1);}});
  window.addEventListener("resize",()=>{if(_tlZoom>1)tlSetZoom(_tlZoom);});
}
function wireDockJumps(){
  [["trimInLbl",()=>pf($("trimIn").value,0)],["trimOutLbl",()=>Math.max(0,(pf($("trimOut").value,video.duration||0)||0)-1/fps())]].forEach(([id,f])=>{const e=$(id);
    if(e&&!e._j){e._j=1;e.style.cursor="pointer";e.addEventListener("click",()=>{if(videoLoaded){const was=video.currentTime;video.currentTime=f()+0.5/fps();_phBack=was;drawGhost();}});}});
  const tip=(id,t)=>{const e=$(id);if(e)e.title=t;};
  tip("trimSetIn","In = playhead frame (I key)"); tip("trimSetOut","Out = playhead frame (O key)");
  tip("cutFrom","Piece start = playhead frame"); tip("cutTo","Piece end = playhead frame"); tip("cutGo","Cut marked section (video + audio, captions shift)");
}
function drawRuler(){
  const R=$("tlRuler"), dur=video.duration||0; if(!R||!dur)return;
  const w=R.clientWidth||1, k=dur+"|"+w; if(R._k===k)return; R._k=k;
  const steps=[0.1,0.2,0.5,1,2,5,10,15,30,60], minPx=70; const step=steps.find(s=>s/dur*w>=minPx)||120;   // 🔍 zoomed in → down to 0.1 s
  const lbl=t=>(dur>=60&&step>=1)?Math.floor(t/60)+":"+String(Math.round(t%60)).padStart(2,"0"):(+t.toFixed(2))+"s";
  let h=""; for(let i=0,t=0;t<=dur+1e-6;t=++i*step){const x=t/dur*100;h+="<i style='left:"+x+"%'></i><b style='left:"+x+"%'>"+lbl(t)+"</b>";}
  for(let i=0,t=step/2;t<dur;t=step/2+(++i)*step)h+="<u style='left:"+(t/dur*100)+"%'></u>";
  R.innerHTML=h;
}
function buildStudioLayout(){
  const presets=$("presets"), ph=presets?presets.parentElement:null;
  if(presets)$("presetRail").appendChild(presets);
  if(ph)ph.style.display="none";                       // hide the now-empty "Presets" header in the sidebar
  const gcol=$("groupCol");if(gcol&&$("filmstrip"))gcol.appendChild($("filmstrip"));
  if(typeof renderHookStrip==="function")renderHookStrip();   // hide the empty Projects header from the start   // hook/project strip lives in its own vertical column
  const pc=$("previewCol");
  [$("viewport"),$("transport")].forEach(el=>{if(el)pc.appendChild(el);});
  if($("trimRow")&&$("editStage"))$("editStage").insertAdjacentElement("afterend",$("trimRow"));   // 🎚 full-width timeline dock
  buildDock();
  // the original row is empty now (only whitespace text left, so :empty never matches); as a
  // 0-px flex child it still cost the stage a 12-px gap
  const _pr=document.querySelector(".preview-row");if(_pr&&!_pr.children.length)_pr.style.display="none";
  const ez=document.querySelector(".editzone");
  if(ez&&$("copyAllBtn")){$("copyAllBtn").style.cssText="align-self:center;width:auto;margin:0 0 8px;font-size:11px;font-weight:700;padding:5px 12px;border-radius:8px";ez.insertBefore($("copyAllBtn"),ez.children[1]||null);}  // Style→all — same compact pill shape as Save preset
  if(ez&&$("saveStyleBtn2")){$("saveStyleBtn2").textContent="＋ Save preset";$("saveStyleBtn2").style.cssText="align-self:center;width:auto;margin:0 0 8px;font-size:11px;font-weight:700;padding:5px 12px;border-radius:8px";ez.insertBefore($("saveStyleBtn2"),ez.children[1]||null);}  // #9 Save preset — compact green pill by the presets
  const qp=$("quickPanel");
  [$("capsRow"),$("grpTranscribe"),$("grpBaseText"),$("grpSmart")].forEach(el=>{if(el)qp.appendChild(el);});
  const tb=$("transcribeBtn"),mr=$("modelRow");
  if(tb&&mr){tb.style.width="100%";tb.style.margin="6px 0 0";tb.className="primary";mr.insertAdjacentElement("afterend",tb);}   // Transcribe sits with the settings (above the text field)
  const ptb=$("packTranscribeBtn");
  if(ptb&&tb){ptb.style.width="100%";ptb.style.margin="6px 0 0";ptb.className="go";tb.insertAdjacentElement("beforebegin",ptb);ptb.onclick=transcribePack;}
  qp.addEventListener("input",()=>{saveLastStyle();scheduleExact();});qp.addEventListener("change",()=>{saveLastStyle();scheduleExact();});
  // segmented buttons (AA / Aa, align…), header switches and presets change the style by CLICK, with
  // no input event — refresh the exact frame for those too (debounced inside scheduleExact)
  qp.addEventListener("click",e=>{if(e.target.closest&&e.target.closest("button,.preset,.switch,label"))setTimeout(()=>{saveLastStyle();scheduleExact();},0);});
  buildInspector();
  initGrpAccordion();
}
// ---------- 2.0 step 2: ONE inspector on the right, with tabs ----------
// Text (captions on/off, transcribe, smart captions) · Style (presets + every caption-style group,
// folded) · Titles (titles, stickers) · Sound (hook music). The left sidebar is gone in Edit — the
// video and the timeline get its width. Elements are MOVED (ids, handlers, state stay).
const INS_TABS=[["style","Style"],["titles","Extras"],["sound","Sound"]];   // Extras = Titles + the less-used tools (🌐 translate…)   // Text lives in the LEFT panel (2.0)
function buildInspector(){
  const qp=$("quickPanel"); if(!qp||$("insTabs"))return;
  const mk=(tag,cls,html)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(html!=null)e.innerHTML=html;return e;};
  const bar=mk("div","itabs"); bar.id="insTabs";
  /* 2.2.48: the hints «?» lives next to UA and «how it works?» at the top right, not in the panels */
  bar.innerHTML=INS_TABS.map(([k,l])=>"<button type='button' data-it='"+k+"'>"+l+"<i class='idot'></i></button>").join("");
  const panes={}; INS_TABS.concat([["text","Text"]]).forEach(([k])=>{panes[k]=mk("div","ipane");panes[k].dataset.ip=k;});
  // Text
  [...qp.children].forEach(c=>{if(c.id==="grpBaseText")return; panes.text.appendChild(c);});
  // Style: presets first, then base text, then every style group of the old left sidebar
  const ez=document.querySelector(".editzone");
  // Presets = ONE line: name ▾ (the grid pops over the panel) · ‹ › to try them on the video · ＋ Save · ⋯ the rare actions
  const pre=mk("div","ipresets pcompact");
  const pbar=mk("div","pbar");
  pbar.innerHTML="<span class='plbl'>Preset</span><button type='button' id='pbName' title='All presets'><span id='pbNameT'>Custom</span> ▾</button>"
    +"<button type='button' id='pbPrev' class='pbarr' title='Previous preset'>‹</button><button type='button' id='pbNext' class='pbarr' title='Next preset'>›</button>";
  const sv=$("saveStyleBtn2"); if(sv){sv.style.cssText=""; sv.textContent="＋ Save"; pbar.appendChild(sv);}
  pbar.appendChild(mk("button","pbarr","⋯")); pbar.lastChild.type="button"; pbar.lastChild.id="pbMore"; pbar.lastChild.title="Import · Export · Style → all";
  pre.appendChild(pbar);
  const pop=mk("div","ppop"); pop.id="presetPop";
  if($("presetRail"))pop.appendChild($("presetRail"));
  if(ez)[...ez.children].forEach(c=>{if(!c.classList.contains("railhead")&&c.id!=="presetRail")pop.appendChild(c);});
  const ca=$("copyAllBtn"); if(ca){ca.style.cssText=""; ca.classList.add("pcopyall"); pop.appendChild(ca);}
  pre.appendChild(pop);
  panes.style.appendChild(pre);
  if($("grpBaseText"))panes.style.appendChild($("grpBaseText"));
  const sec=document.querySelector("section.sec[data-sec='style']");
  {const sm=panes.text.querySelector("#grpSmart"); if(sm)panes.titles.insertBefore(sm,panes.titles.firstChild);}
  panes.titles.insertBefore(cardGroup(),panes.titles.children[1]||null);   // ▭ card on a background (16:9 / 1:1)
  setTimeout(capTransWire,0);   // rarely used → out of the Text panel (panes are not in the page yet: no $())
  if(sec)[...sec.querySelectorAll(":scope > details.grp")].forEach(d=>{
    const t=(d.querySelector("summary")||{}).textContent||"";
    if(d.id==="grpHookMusic"||d.id==="grpIsolate")panes.sound.appendChild(d);
    else if(/Titles|Overlays/i.test(t))panes.titles.appendChild(d);
    else panes.style.appendChild(d);});
  {const g=mk("details","grp"); g.id="grpLipsync";
    g.innerHTML="<summary>LipSync <sup class='betaTag'>BETA</sup> <span class='chev'>›</span></summary><div class='body'>"
      +"<div class='hint'>Lips don’t match the voice? Sync Lab redraws only the mouth to match <b>the same</b> track: length, voice, captions and trim stay. A few minutes, paid (≈ $0.08 / s). The original is kept — ↩ on the tile in Assemble.</div>"
      +"<button type='button' id='lipsyncClipBtn' style='width:100%;margin-top:6px'>👄 LipSync this clip</button></div>";
    panes.titles.appendChild(g);
    setTimeout(()=>{const b=$("lipsyncClipBtn"); if(b)b.onclick=async()=>{
      if(!videoLoaded){setStatus("Open a clip first.","err");return;}
      try{if(typeof ensureSessionClip==="function")await ensureSessionClip();}catch(_){}
      const v=variants[activeVar]||variants.en||{}; if(!fileId||!v.clip){setStatus("Clip isn’t in the session yet — try again in a second.","err");return;}
      const ref=(typeof hooks!=="undefined"&&hooks.find(h=>h.clip===v.clip))||null;
      lipsyncPack([{clip:v.clip,name:(ref&&ref.name)||v.name||v.clip}],"lipsyncClipBtn");};},0);}
  {const g=mk("details","grp"); g.id="grpSeedance";   // rarely used now → out of the timeline chips
    g.innerHTML="<summary>Seedance <sup class='betaTag'>BETA</sup> <span class='chev'>›</span></summary><div class='body'>"
      +"<div class='hint'>Redraw the clip from a prompt (WaveSpeed, paid). Up to 30 s — longer: ⧉ New part first. While it runs, a chip under the timeline shows progress.</div>"
      +"<button type='button' id='seedanceOpenBtn' style='width:100%;margin-top:6px'>✨ Seedance this clip</button></div>";
    panes.titles.appendChild(g);
    setTimeout(()=>{const b=$("seedanceOpenBtn"); if(b)b.onclick=()=>{if(!videoLoaded){setStatus("Open a clip first.","err");return;} rgOpen();};},0);}
  panes.sound.appendChild(mk("div","loch","<b>🌍 Localize</b><span>three different tools — pick by the creative</span>"));
  {const g=mk("details","grp"); g.id="grpSongLoc"; panes.sound.appendChild(g); setTimeout(()=>songLocInit(g),0);}
  {const g=mk("details","grp"); g.id="grpDubLoc"; panes.sound.appendChild(g); setTimeout(()=>speechLocInit(g,"dub"),0);}
  {const g=mk("details","grp"); g.id="grpVoLoc"; panes.sound.appendChild(g); setTimeout(()=>speechLocInit(g,"vo"),0);}
  panes.sound.appendChild(mk("div","hint","Music and sounds go onto the timeline tracks under the video: right-click a track for the menu, ＋ Own audio — your own track."));
  qp.innerHTML=""; qp.appendChild(bar); const body=mk("div","ibody"); INS_TABS.forEach(([k])=>body.appendChild(panes[k])); qp.appendChild(body);
  if(ez)ez.style.display="none";
  // ---- LEFT: what is said — Projects (a pack) on top, then Text. Collapses IN PLACE to a thin rail ----
  const L=mk("div","insleft"); L.id="insLeft";
  L.innerHTML="<div class='ilhead'><b>Text</b><span class='ilsub'></span><button type='button' class='ilcol' id='ilCol' title='Collapse / expand text panel'>‹</button></div>";
  const lb=mk("div","ilbody"); panes.text.style.display=""; lb.appendChild(panes.text); L.appendChild(lb);
  {const cr=panes.text.querySelector("#capsRow"), hd=L.querySelector(".ilhead"); if(cr&&hd){const sub=hd.querySelector(".ilsub"); hd.insertBefore(cr,sub?sub.nextSibling:hd.firstChild.nextSibling);}}   // «Captions in the render» → the header
  {const gc=$("groupCol"), pcx=$("previewCol"); if(gc&&pcx){gc.classList.add("pstrip"); pcx.insertBefore(gc,pcx.firstChild); if(typeof renderHookStrip==="function")renderHookStrip();}}   // Projects: a strip over the video, only when there is more than one clip
  const rail=mk("button","ilrail","<span>Text ›</span>"); rail.type="button"; rail.id="ilRail"; rail.title="Expand text panel"; L.appendChild(rail);
  const pc=$("previewCol"); if(pc&&pc.parentElement)pc.parentElement.insertBefore(L,pc);
  const colSet=c=>{if(typeof capPoolPaint==="function")setTimeout(capPoolPaint,340); L.classList.toggle("col",c);document.body.classList.toggle("ilcol",c);try{localStorage.setItem("cs_ilCol",c?"1":"0");}catch(_){}setTimeout(()=>{if(typeof fitVideo==="function")fitVideo();if(typeof drawLanes==="function")drawLanes();},320);};
  L.querySelector("#ilCol").onclick=()=>colSet(true);
  rail.onclick=()=>{colSet(false);   // Sub_: opening Text on a clip without words starts the transcribe right away
    const tb=$("transcribeBtn"); if(SUB&&videoLoaded&&!(realWords&&realWords.length)&&tb&&!tb.disabled)setTimeout(()=>tb.click(),60);};
  L.addEventListener("input",()=>{saveLastStyle();scheduleExact();}); L.addEventListener("change",()=>{saveLastStyle();scheduleExact();});
  colSet(true);   // Assembler always OPENS clean: both panels folded, just the video (open what you need)
  qp.classList.add("insp");
  bar.querySelectorAll("[data-it]").forEach(b=>b.onclick=()=>insTab(b.dataset.it));
  const rc=mk("button","ircol","›"); rc.type="button"; rc.title="Collapse panel"; bar.appendChild(rc);
  const rr=mk("div","irrail"); rr.innerHTML=INS_TABS.map(([k,l])=>"<button type='button' data-ir='"+k+"' title='"+l+"'><span>"+l+"</span></button>").join("");
  qp.appendChild(rr);
  rc.onclick=()=>insFold(true);
  rr.querySelectorAll("[data-ir]").forEach(b=>b.onclick=()=>{insFold(false);insTab(b.dataset.ir);});
  let last="style"; try{last=localStorage.getItem("cs_insTab")||"style";}catch(_){}
  insTab(INS_TABS.some(x=>x[0]===last)?last:"style");
  insFold(true);   // clean start, every time
  document.body.classList.add("ins2");
  setTimeout(()=>{if(typeof renderVoices==="function")renderVoices();},0);
  // Style regions → replaced by 🗣 Voices + Body (Text tab). Hidden unless an old project still uses the split.
  panes.style.querySelectorAll("details.grp").forEach(d=>{const sm=d.querySelector("summary [data-i18n='secStyleRegions']"); if(sm&&!splitOn)d.style.display="none";});
  try{document.body.classList.toggle("edit2",currentMode==="edit");}catch(_){}
  insDots();
}
function insFold(c){const q=$("quickPanel"); if(!q)return; q.classList.toggle("col",c); document.body.classList.toggle("ircol",c);
  try{localStorage.setItem("cs_irCol",c?"1":"0");}catch(_){}
  setTimeout(()=>{if(typeof fitVideo==="function")fitVideo();if(typeof drawLanes==="function")drawLanes();if(typeof capsHelp==="function")capsHelp();},320);}
function insTab(k){
  const q=$("quickPanel"); if(q&&q.classList.contains("col"))insFold(false);   // asking for a tab opens the panel
  document.querySelectorAll("#insTabs [data-it]").forEach(b=>b.classList.toggle("on",b.dataset.it===k));
  document.querySelectorAll("#quickPanel .ipane").forEach(p=>p.style.display=p.dataset.ip===k?"":"none");   // the left Text pane is not in #quickPanel — untouched
  try{localStorage.setItem("cs_insTab",k);}catch(_){}
  if(k==="sound"){const g=$("grpHookMusic");if(g&&!g.open)g.open=true;}   // the only group there — open it
  const ib=document.querySelector("#quickPanel .ibody"); if(ib)ib.scrollTop=0;
}
function insDots(){   // a small dot on a tab that has something switched on
  const dot=(k,on)=>{const b=document.querySelector("#insTabs [data-it='"+k+"'] .idot");if(b)b.style.display=on?"":"none";};
  try{dot("titles",(typeof titlesOn==="function"&&titlesOn())||!!(typeof overlays!=="undefined"&&overlays&&overlays.length));}catch(_){dot("titles",false);}
  const o=(typeof mixHolder==="function")?mixHolder():null; dot("sound",!!(o&&o.mix&&(o.mix.music||o.mix.sfx.length)));
  dot("style",false);
}
function openHookMusic(){insTab("sound");const g=$("grpHookMusic");if(g){g.open=true;setTimeout(()=>{try{panelScroll(g,"start",true);}catch(_){}},30);}}
// Accordion: opening a section collapses its siblings in the same column, so the open one
// always fits and nothing gets pushed off / hidden.
function initGrpAccordion(){
  document.querySelectorAll("details.grp").forEach(function(d){
    if(d.dataset.acc)return; d.dataset.acc="1";
    d.addEventListener("toggle",function(){
      if(!d.open)return;
      const p=d.parentElement; if(!p)return;
      Array.prototype.forEach.call(p.children,function(o){
        if(o!==d && o.tagName==="DETAILS" && o.classList.contains("grp")) o.open=false;
      });
      // pin the opened section to the top of its scroll column so the eye always lands there
      requestAnimationFrame(function(){ try{ panelScroll(d,"start",true); }catch(e){} });
    });
  });
}
// Back-compat shim: old calls like showSection("compose") still work.
function showSection(sec){setMode(sec==="compose"?"asm":"edit");}

// ---------- tutorial mode (step-by-step hand-drawn coach) ----------
const TUT={
  edit:[
    {sel:"#loadBtn",     ua:"1. Завантаж відео. Кілька файлів = пак хуків одразу", en:"1. Load a video. Pick several = a whole hook pack"},
    {sel:"#transcribeBtn", ua:"2. Транскрибуй — слова й тайминги (мову визначить авто)", en:"2. Transcribe — words & timings (language auto-detected)"},
    {sel:"#presetRail",  ua:"3. Обери пресет або підлаштуй стиль титрів", en:"3. Pick a preset or tweak the caption style"},
    {sel:"#capIn", side:"left", ua:"4. За потреби обріж показ титрів: in / out (сек)", en:"4. Optionally cut captions: in / out (sec)"},
    {sel:"#groupCol", fallback:"#presetRail", ua:"5. Пак? Перемикай хуки/проєкти тут", en:"5. A pack? Switch hooks/projects here"},
    {sel:"#mAsm",        ua:"6. Готово — у Assemble на збірку", en:"6. Ready — go to Assemble"}
  ],
  loc:[
    {sel:"#locLangs",   ua:"1. Обери мови локалізації (ES · FR · DE · IT · PT)", en:"1. Pick target languages (ES · FR · DE · IT · PT)"},
    {sel:"#locGoBtn",   ua:"2. Тисни Localize — піде дубляж (поки крутиться — квіз 🎲)", en:"2. Hit Localize — dubbing runs (enjoy the quiz 🎲)"},
    {sel:"#locRows", fallback:"#locGoBtn", ua:"3. Готові локи можна поправити: ✎ на версії або «✎ усі» на ряду", en:"3. Tweak results: ✎ on a version or “✎ all” on a row"},
    {sel:"#mAsm",       ua:"4. Далі — Assemble", en:"4. Then — Assemble"}
  ],
  asm:[
    {sel:"[data-pick='body']", ua:"1. Клікни тайл — обери Body…", en:"1. Click the tile — choose a Body…"},
    {sel:"[data-pick='packshot']", ua:"2. …і Packshot", en:"2. …and a Packshot"},
    {sel:"#boardBuild", ua:"3. Тисни Render", en:"3. Hit Render"},
    {sel:"#nameBox", fallback:"#boardBuild", ua:"4. Назви креативів (по рядку) — підуть у назви відео і PNG", en:"4. Name your creatives (one per line) — used for video & PNG"},
    {sel:"#dlAllBtn", fallback:"#boardBuild", side:"left", ua:"5. Забери відео + PNG одним архівом ⬇", en:"5. Grab videos + PNG in one archive ⬇"}
  ]
};
const TUTL={ua:{step:"Step",next:"next →",done:"done ✓",skip:"skip",btn:"✎ how does it work?"},
            en:{step:"Step",next:"next →",done:"done ✓",skip:"skip",btn:"✎ how it works?"}};
let tutOn=false, tutIdx=0, tutLang="en", tutRAF=null, tutLastKey="";
// A mode with NO tutorial must NOT silently fall back to the Edit script: the blur panels
// would dim the whole screen while the ring hunts an element that isn't on this tab (a hidden
// element's rect is all zeros → a lonely ring in the top-left corner and a black page).
function curMode(){return (typeof currentMode!=="undefined")?currentMode:"edit";}
function tutHasSteps(m){return !!(TUT[m]&&TUT[m].length);}
function curStep(){const s=TUT[curMode()];return s&&s[tutIdx];}
function tutBlurEls(){let c=$("tutBlur");if(!c){c=document.createElement("div");c.id="tutBlur";for(let i=0;i<4;i++){const d=document.createElement("div");d.className="tut-blur";c.appendChild(d);}document.body.appendChild(c);}return c.children;}
function setRect(d,x,y,w,h){d.style.left=x+"px";d.style.top=y+"px";d.style.width=Math.max(0,w)+"px";d.style.height=Math.max(0,h)+"px";}
function placeBlur(r){const e=tutBlurEls();const W=innerWidth,H=innerHeight,p=6;
  const L=Math.max(0,r.left-p),T=Math.max(0,r.top-p),R=Math.min(W,r.right+p),B=Math.min(H,r.bottom+p);
  setRect(e[0],0,0,W,T);setRect(e[1],0,B,W,H-B);setRect(e[2],0,T,L,B-T);setRect(e[3],R,T,W-R,B-T);}
function tutFindTarget(st){return document.querySelector(st.sel)||(st.fallback?document.querySelector(st.fallback):null);}
function rectOf(t){return t?t.getBoundingClientRect():{left:innerWidth/2-40,top:innerHeight/2,width:80,height:40,bottom:innerHeight/2+40,right:innerWidth/2+40};}
// Re-find the target and re-place ring/blur/hint each frame — follows flex shifts, re-renders, scroll.
function positionTutorial(force){
  if(!tutOn)return;const st=curStep();if(!st)return;
  const r=rectOf(tutFindTarget(st));
  const key=[Math.round(r.left),Math.round(r.top),Math.round(r.width),Math.round(r.height)].join(",");
  if(!force&&key===tutLastKey)return;
  tutLastKey=key;placeBlur(r);
  const spot=$("tutSpot");if(spot){const pad=6;spot.style.left=(r.left-pad)+"px";spot.style.top=(r.top-pad)+"px";spot.style.width=(r.width+pad*2)+"px";spot.style.height=(r.height+pad*2)+"px";}
  const hint=$("tutHint");if(hint){const hr=hint.getBoundingClientRect();let hx,hy;
    if(st.side==="right"){hx=Math.min(r.right+16,innerWidth-272);hy=Math.max(8,Math.min(r.top,innerHeight-hr.height-8));}
    else{hx=Math.min(Math.max(8,r.left),innerWidth-272);hy=(r.bottom+170<innerHeight)?(r.bottom+14):Math.max(8,r.top-170);}
    const tw=$("tutWrap").getBoundingClientRect();
    const ov=!(hx+hr.width<tw.left-8||hx>tw.right+8||hy+hr.height<tw.top-8||hy>tw.bottom+8);
    if(ov){hx=Math.max(8,Math.min(hx,tw.left-hr.width-12));if(hx<8){hx=8;hy=tw.bottom+12;}}
    hint.style.left=hx+"px";hint.style.top=hy+"px";}
}
function tutTick(){if(!tutOn){tutRAF=null;return;}positionTutorial(false);tutRAF=requestAnimationFrame(tutTick);}
function closeTut(){tutOn=false;if(tutRAF){cancelAnimationFrame(tutRAF);tutRAF=null;}$("tutBtn").classList.remove("on");["tutSpot","tutHint","tutBlur"].forEach(id=>{const e=$(id);if(e)e.remove();});}
function tutToggle(){if(tutOn){closeTut();return;}tutOn=true;tutIdx=0;$("tutBtn").classList.add("on");showTut();}
// ---------- UI i18n (single EN/UA switch drives everything) ----------
const I18N={
  loadVideo:{ua:"ЗАВАНТАЖИТИ",en:"LOAD VIDEO"},
  mEdit:{ua:"✎ Кліп",en:"✎ Edit clip"}, mLoc:{ua:"🌍 Локалізація",en:"🌍 Loc"}, mAsm:{ua:"▦ Збірка",en:"▦ Assemble"},
  transcribe:{ua:"① Транскрайб",en:"① Transcribe"}, sendAsm:{ua:"У Збірку →",en:"Send to Assemble →"},
  toLoc:{ua:"→ Лок",en:"→ LOC"}, styleAll:{ua:"⧉ Стиль усім",en:"⧉ Style→all"},
  packAsm:{ua:"Пак → Збірка →",en:"Pack → Assemble →"}, packLoc:{ua:"Пак → Лок →",en:"Pack → LOC →"},
  saveBack:{ua:"💾 Зберегти → Лок",en:"💾 Save back → LOC"}, savePack:{ua:"💾 Зберегти пак → Лок",en:"💾 Save pack → LOC"},
  quit:{ua:"Вихід",en:"Quit"},
  secStyleRegions:{ua:"Зони стилю (хук / боді)",en:"Style regions (hook / body)"},
  secStroke:{ua:"Обведення",en:"Stroke"}, secShadow:{ua:"Тінь / світіння",en:"Shadow / glow"},
  secPlate:{ua:"Плашка (фон тексту)",en:"Plate (text background)"}, secKaraoke:{ua:"Караоке (підсвітка слова)",en:"Karaoke (word highlight)"},
  secOverlays:{ua:"Оверлеї · PNG / .mov",en:"Overlays · PNG / .mov"}, secLocalize:{ua:"Локалізація",en:"Localize"},
  grpTranscription:{ua:"Транскрипція",en:"Transcription"}, grpBaseText:{ua:"Базовий текст",en:"Base text"},
  lblEngine:{ua:"Рушій",en:"Engine"}, lblModel:{ua:"Модель Whisper",en:"Whisper model"},
  lblCase:{ua:"Регістр",en:"Case"}, lblWrap:{ua:"Перенос рядків",en:"Line wrap"}, lblLines:{ua:"Рядків на екрані",en:"Lines on screen"},
  lblFont:{ua:"Шрифт",en:"Font"}, lblSize:{ua:"Розмір",en:"Size"}, lblColor:{ua:"Колір тексту",en:"Text color"},
  lblMargin:{ua:"Відступ знизу",en:"Bottom margin"}, lblSpacing:{ua:"Міжрядок",en:"Line spacing"},
  lblCaptions:{ua:"Титри in / out",en:"Captions in / out"}, lblNewFont:{ua:"Завантажити шрифт",en:"Upload new font"}
};
let uiLang="en";
function setUILang(lang){uiLang=lang;
  // Chrome (buttons + settings) stay English by design. Only the tutorial,
  // its tips and the loc quiz follow the language switch.
  tutLang=lang;if($("tutLangBtn"))$("tutLangBtn").textContent=(lang==="ua")?"EN":"UA";
  if($("tutBtn")&&typeof TUTL!=="undefined")$("tutBtn").textContent=TUTL[lang].btn;
  if(typeof tutOn!=="undefined"&&tutOn&&typeof showTut==="function")showTut();
  if($("locQuiz")&&$("locQuiz").style.display!=="none"&&typeof renderQuiz==="function")renderQuiz();
  try{localStorage.setItem("asm_lang",lang);}catch(e){}
  if(typeof uaApplyHints==="function")setTimeout(uaApplyHints,0);}
function tutLangToggle(){setUILang(uiLang==="ua"?"en":"ua");}
// 🇺🇦 UA = instructions only (2.1.32): tooltips (title) and hint texts get Ukrainian from
// web/i18n_ua.js; buttons, labels, the log stay English. Exact match first, then long phrases inside.
let _uaLong=null;
function uaText(t){const M=window.I18N_UA||{}; if(!t)return t; const k=t.trim(); if(M[k])return t.replace(k,M[k]);
  if(!_uaLong)_uaLong=Object.keys(M).filter(x=>x.length>=14&&x.indexOf(" ")>0).sort((a,b)=>b.length-a.length);
  let out=t; for(const x of _uaLong){if(out.length<x.length)continue; if(out.indexOf(x)>=0)out=out.split(x).join(M[x]);} return out;}
const UA_HINT_SEL=".hint,.vhint,.chint,.lhint,.footnote,.mdiag .hint";
function uaApplyHints(){const ua=uiLang==="ua";
  document.querySelectorAll(UA_HINT_SEL).forEach(el=>{const w=document.createTreeWalker(el,NodeFilter.SHOW_TEXT); let n;
    while((n=w.nextNode())){ if(ua){ if(n._ua!==undefined&&n.nodeValue===n._ua)continue; n._en=n.nodeValue; const u=uaText(n._en); n._ua=u; if(u!==n.nodeValue)n.nodeValue=u; }
      else if(n._en!==undefined&&n.nodeValue===n._ua){n.nodeValue=n._en; n._ua=undefined;} }});}
(function uaWire(){
  document.addEventListener("mouseover",e=>{const el=e.target&&e.target.closest&&e.target.closest("[title]"); if(!el)return; const t=el.getAttribute("title"); if(!t)return;
    if(uiLang==="ua"){ if(el._uaT===t)return; el._enT=t; const u=uaText(t); el._uaT=u; if(u!==t)el.setAttribute("title",u); }
    else if(el._uaT!==undefined&&t===el._uaT){el.setAttribute("title",el._enT); el._uaT=undefined;}},true);
  let tm=null; const mo=new MutationObserver(()=>{if(uiLang!=="ua")return; clearTimeout(tm); tm=setTimeout(uaApplyHints,150);});
  const go=()=>{if(!document.body)return setTimeout(go,100); mo.observe(document.body,{childList:true,subtree:true,characterData:true});}; go();
})();
function tutNext(){   // fade everything out, then reappear at the next spot (no choppy flight)
  const h=$("tutHint"),s=$("tutSpot"),b=$("tutBlur");
  if(h)h.style.opacity="0";if(s)s.style.opacity="0";if(b)[...b.children].forEach(d=>d.style.opacity="0");
  setTimeout(()=>{tutIdx++;showTut();},210);
}
function showTut(){
  const L=TUTL[tutLang], steps=TUT[curMode()];
  if(!steps||!steps.length||tutIdx>=steps.length){closeTut();return;}
  const st=steps[tutIdx];
  const target=tutFindTarget(st);
  // a target that isn't on screen (missing or hidden → zero rect) would blur the whole app and
  // ring the corner; skip to the next step instead
  if(target){const _r=target.getBoundingClientRect();
    if(!_r.width&&!_r.height){tutIdx++;showTut();return;}}
  if(target)panelScroll(target,"center");
  let spot=$("tutSpot");if(!spot){spot=document.createElement("div");spot.id="tutSpot";spot.className="tut-spot";document.body.appendChild(spot);}
  let hint=$("tutHint");if(!hint){hint=document.createElement("div");hint.id="tutHint";hint.className="tut-hint";document.body.appendChild(hint);}
  tutBlurEls();
  const last=tutIdx===steps.length-1;
  hint.innerHTML="<div class='tut-card tut-anim'><div class='tut-step'>"+L.step+" "+(tutIdx+1)+" / "+steps.length+"</div><div class='tut-text'>"+st[tutLang]+"</div><div class='tut-nav'><button class='skip' onclick='closeTut()'>"+L.skip+"</button><button class='go' onclick='tutNext()'>"+(last?L.done:L.next)+"</button></div></div>";
  spot.style.opacity="1";hint.style.opacity="1";const b=$("tutBlur");if(b)[...b.children].forEach(d=>d.style.opacity="1");
  tutLastKey="";positionTutorial(true);
  if(!tutRAF)tutRAF=requestAnimationFrame(tutTick);
}
window.addEventListener("resize",()=>{if(tutOn)positionTutorial(true);});

function clipKey(h){return (h.name||h.clip||"").replace(/\.[^.]+$/,"");}
function updateBuildBtn(){
  const b=$("batchAssembleBtn");if(!b)return;
  const n=hooks.length;b.disabled=!n;
  b.textContent=n?("🎬 Render "+n+" video"+(n>1?"s":"")):"🎬 Render videos";
}

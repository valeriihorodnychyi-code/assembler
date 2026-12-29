// ---------- init ----------
// ---------- overlays (PNG / alpha-.mov stickers on the hook) ----------
function curOverlays(){const v=variants[activeVar];if(!v)return [];if(!v.overlays)v.overlays=[];return v.overlays;}
async function addOverlay(file){
  setStatus("Uploading overlay…","",true);
  try{const fd=new FormData();fd.append("file",file);fd.append("file_id",fileId||"");
    const r=await fetch(API+"/api/upload_clip",{method:"POST",body:fd});const d=await r.json();fileId=d.file_id;
    const[RW,RH]=DIMS[ratio];const w=Math.round(RW*0.32);
    curOverlays().push({name:d.name,x:Math.round(RW/2-w/2),y:Math.round(RH*0.30),w,angle:0,video:/\.(mov|mp4|webm|m4v)$/i.test(d.name)});
    renderOverlays();renderOverlayList();setStatus("Overlay added — drag it on the preview.","ok");
  }catch(e){setStatus("Overlay upload failed: "+e.message,"err");}
}
function renderOverlayList(){
  const box=$("overlayList");if(!box)return;const ovs=curOverlays();
  box.innerHTML=ovs.length?ovs.map((o,i)=>"<div style='margin:5px 0'>"
    +"<div style='display:flex;gap:6px;align-items:center'><span style='flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:12px'>"+o.name+"</span><span data-ovrm='"+i+"' style='cursor:pointer;color:var(--accent)'>✕</span></div>"
    +"<div style='display:flex;gap:6px;align-items:center;margin-top:3px'><span style='font-size:10px;color:var(--muted)'>in/out</span>"
    +"<input type='number' class='ov-in' data-i='"+i+"' value='"+(o.in!=null?o.in:"")+"' placeholder='0' min='0' step='0.1' style='width:60px'>"
    +"<input type='number' class='ov-out' data-i='"+i+"' value='"+(o.out!=null?o.out:"")+"' placeholder='end' min='0' step='0.1' style='width:60px'></div></div>").join(""):"<span>No overlays.</span>";
  box.querySelectorAll("[data-ovrm]").forEach(x=>x.onclick=()=>{curOverlays().splice(+x.dataset.ovrm,1);renderOverlays();renderOverlayList();});
  box.querySelectorAll(".ov-in").forEach(inp=>inp.oninput=()=>{const v=parseFloat(inp.value);curOverlays()[+inp.dataset.i].in=isNaN(v)?null:v;renderOverlays();});
  box.querySelectorAll(".ov-out").forEach(inp=>inp.oninput=()=>{const v=parseFloat(inp.value);curOverlays()[+inp.dataset.i].out=isNaN(v)?null:v;renderOverlays();});
}
function renderOverlays(){
  const layer=$("overlayLayer");if(!layer)return;layer.innerHTML="";
  if($("batchStage").style.display==="block"||!videoLoaded)return;   // only in Edit, with a clip
  const[RW,RH]=DIMS[ratio];
  curOverlays().forEach((o,i)=>{
    const it=document.createElement("div");it.className="ovItem";
    it.style.left=(o.x/RW*100)+"%";it.style.top=(o.y/RH*100)+"%";it.style.width=(o.w/RW*100)+"%";
    it.style.transform="rotate("+(o.angle||0)+"deg)";
    const url=API+"/clip/"+fileId+"/"+encodeURIComponent(o.name);
    it.innerHTML=(o.video?"<video src='"+url+"' autoplay loop muted playsinline></video>":"<img src='"+url+"'>")
      +"<div class='ovRm' data-ovx='"+i+"'>✕</div><div class='ovHandle'></div><div class='ovRot'></div>";
    it.dataset.ovin=(o.in!=null?o.in:"");it.dataset.ovout=(o.out!=null?o.out:"");   // so the preview can honour in/out
    layer.appendChild(it);
    it.querySelector(".ovRot").addEventListener("pointerdown",ev=>{ev.preventDefault();ev.stopPropagation();
      const r=it.getBoundingClientRect(),cx=r.left+r.width/2,cy=r.top+r.height/2;
      const mv=e2=>{o.angle=Math.round(Math.atan2(e2.clientY-cy,e2.clientX-cx)*180/Math.PI+90);it.style.transform="rotate("+o.angle+"deg)";};
      const up=()=>{document.removeEventListener("pointermove",mv);document.removeEventListener("pointerup",up);};
      document.addEventListener("pointermove",mv);document.addEventListener("pointerup",up);});
    it.addEventListener("pointerdown",ev=>{
      if(ev.target.classList.contains("ovHandle")||ev.target.classList.contains("ovRm")||ev.target.classList.contains("ovRot"))return;
      ev.preventDefault();const rect=layer.getBoundingClientRect(),sx=ev.clientX,sy=ev.clientY,ox=o.x,oy=o.y;
      const mv=e2=>{o.x=Math.max(0,Math.min(RW,ox+(e2.clientX-sx)*(RW/rect.width)));o.y=Math.max(0,Math.min(RH,oy+(e2.clientY-sy)*(RH/rect.height)));it.style.left=(o.x/RW*100)+"%";it.style.top=(o.y/RH*100)+"%";};
      const up=()=>{document.removeEventListener("pointermove",mv);document.removeEventListener("pointerup",up);};
      document.addEventListener("pointermove",mv);document.addEventListener("pointerup",up);});
    it.querySelector(".ovHandle").addEventListener("pointerdown",ev=>{ev.preventDefault();ev.stopPropagation();
      const rect=layer.getBoundingClientRect(),sx=ev.clientX,ow=o.w;
      const mv=e2=>{o.w=Math.max(40,Math.min(RW,ow+(e2.clientX-sx)*(RW/rect.width)));it.style.width=(o.w/RW*100)+"%";};
      const up=()=>{document.removeEventListener("pointermove",mv);document.removeEventListener("pointerup",up);};
      document.addEventListener("pointermove",mv);document.addEventListener("pointerup",up);});
    it.querySelector(".ovRm").addEventListener("click",ev=>{ev.stopPropagation();curOverlays().splice(i,1);renderOverlays();renderOverlayList();});
  });
}
$("overlayFile").onchange=e=>{const f=e.target.files[0];if(f)addOverlay(f);e.target.value="";};

function decorateGroupIcons(){
  // Flat, monochrome glyphs only. ⚖ / ✨ / 🎵 default to EMOJI presentation on macOS, so the
  // system draws them in colour at its own size and they clash with the rest of the set —
  // that's what made a header icon look broken. Every group is listed here on
  // purpose: a title that falls through to "•" looks like a bug, not like a default.
  const MAP=[["transcription","✦"],["base text","T"],["smart captions","✧"],
             ["style regions","◫"],["stroke","A"],["shadow","☼"],["scrim","▚"],["plate","▭"],
             ["gradients","▨"],["karaoke","★"],["animation","∿"],["lyrics","♫"],["characters","◐"],["accent","◆"],["titles","¶"],["overlays","▣"],
             ["export","↧"],["localize","⊕"],["hooks","☰"],["audio","♪"],["music","♪"],
             ["library","▤"]];
  document.querySelectorAll(".grp>summary").forEach(s=>{
    if(s.querySelector(".ic"))return;
    const t=s.textContent.toLowerCase();const hit=MAP.find(([k])=>t.includes(k));
    const ic=document.createElement("span");ic.className="ic";ic.textContent=hit?hit[1]:"•";
    s.insertBefore(ic,s.firstChild);
  });
}
async function init(){
  buildStudioLayout();
  decorateGroupIcons();
  setMode("edit");
  $("ratioTabs").querySelector("button").click();
  makeSlidersEditable();   // value labels → editable number fields (must run before we write a style in)
  const _last=loadLastStyle();
  if(_last){writeControls(_last);markPreset(null);}   // restore the designer's last style…
  else{applyPreset(FALLBACK_PRESET);const _p=document.querySelector(".preset");if(_p)_p.classList.add("active");}  // …or the safety-net default on a truly fresh install
  autoGrow();
  if(SUB){   // Sub_: the captions tool — its own name, only the settings it uses
    document.title="Sub_ · captions"; if($("tabIcon"))$("tabIcon").href="icon_sub.svg";
    const wm=document.querySelector(".logo .wm"); if(wm){wm.textContent="Sub"; const c=document.createElement("span"); c.className="subcaret"; c.textContent="_"; wm.after(c);
      const box=wm.parentElement; if(box){box.style.flexDirection="row"; box.style.alignItems="baseline"; box.style.gap="1px";} const sv=box&&box.querySelector("svg"); if(sv)sv.remove();}
    ["keyHeygen","keySynclab","keyWavespeed","libDir"].forEach(id=>{const e=$(id); if(!e)return; e.style.display="none";
      const l=e.previousElementSibling; if(l&&l.classList.contains("mlbl"))l.style.display="none";});
    {const je=$("jiraEmail"); if(je){const row=je.parentElement; row.style.display="none"; const l=row.previousElementSibling; if(l)l.style.display="none";
      const h=row.nextElementSibling; if(h&&h.classList.contains("hint"))h.style.display="none";}}
    ["libRoots","libStatus"].forEach(id=>{const e=$(id); if(e)e.style.display="none";});
    {const lh=$("libDir")&&$("libDir").nextElementSibling; if(lh&&lh.classList.contains("hint"))lh.style.display="none";}
  }
  try{const r=await fetch(API+"/api/info");const d=await r.json();window._appVersion=d.version||"";
    IS_MAINTAINER=!!d.maintainer;if(typeof renderPresetRail==="function")renderPresetRail();   // reveal the 'Save as app default' button only in the repo clone
    // version FIRST: when the bar is tight the ellipsis eats the encoder name, never the version
    $("encBadge").innerHTML=(d.version?'v<b>'+d.version+'</b>  ·  ':'')+d.encoder;
    $("encBadge").title="encoder: "+d.encoder+(d.version?"  ·  version "+d.version:"");
    if(d.allowed===false){$("lockScreen").classList.add("show");if(d.machine_id)$("lockMid").textContent=d.machine_id;}
    if(!(d.engines||[]).includes("whisper")){   // 2.1.29: team builds ship without Whisper → Scribe only, no engine row
      $("engine").value="scribe"; $("engineSeg").querySelectorAll("button").forEach(b=>b.classList.toggle("active",b.dataset.v==="scribe"));
      const er=$("engineSeg").closest(".row"); if(er)er.style.display="none"; if($("modelRow"))$("modelRow").style.display="none"; window._noWhisper=true;}
    if(!d.scribe_key_present){const b=$("engineSeg")&&$("engineSeg").querySelector('button[data-v=scribe]');if(b){b.disabled=true;b.title="No ElevenLabs API key";b.style.opacity=".4";}}
    if(!d.heygen_key_present){const o=$("locProvider").querySelector('option[value=heygen]');if(o)o.textContent+=" — no API key";}
    await populateFonts(d.fonts);
  }catch(e){$("encBadge").textContent="offline preview (no backend)";}
  loadLibrary();loadSavedStyles();loadCaptionRules();refreshAssembleHints();renderHookTiles();rqRefresh();if(typeof renderTrackList==="function")renderTrackList();
  try{setUILang(localStorage.getItem("asm_lang")||"en");}catch(e){try{setUILang("en");}catch(_){}}
}
init();

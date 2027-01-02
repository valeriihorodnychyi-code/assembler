// ---------- social safe-zone guide (preview only; a design guide, never burned into the export) ----------
// Shades the areas each platform's UI covers (top bar, bottom caption/CTA, right action rail) so you
// keep titles inside the clear centre. Margins are per-format; toggle on/off with the ⧉ Safe button.
let safeOn=false;
const SAFE_MARGINS={"9:16":{t:.06,b:.20,l:.03,r:.12},"1:1":{t:.07,b:.14,l:.05,r:.10},"16:9":{t:.08,b:.10,l:.05,r:.05}};
function renderSafeZones(){
  const box=$("safeZones"); if(!box)return;
  if(!safeOn){box.style.display="none";box.innerHTML="";return;}
  box.style.display="block";
  const m=SAFE_MARGINS[ratio]||SAFE_MARGINS["9:16"];
  const T=(m.t*100).toFixed(1),B=(m.b*100).toFixed(1),L=(m.l*100).toFixed(1),R=(m.r*100).toFixed(1);
  const sh="position:absolute;background:rgba(0,0,0,.45)";
  box.innerHTML=
    `<div style="${sh};left:0;right:0;top:0;height:${T}%"></div>`+
    `<div style="${sh};left:0;right:0;bottom:0;height:${B}%"></div>`+
    `<div style="${sh};top:${T}%;bottom:${B}%;left:0;width:${L}%"></div>`+
    `<div style="${sh};top:${T}%;bottom:${B}%;right:0;width:${R}%"></div>`+
    `<div style="position:absolute;top:${T}%;bottom:${B}%;left:${L}%;right:${R}%;border:1.5px dashed rgba(255,255,255,.65);border-radius:3px"></div>`+
    `<div style="position:absolute;top:calc(${T}% + 4px);left:calc(${L}% + 6px);font:700 9.5px/1 system-ui,sans-serif;letter-spacing:1.5px;color:rgba(255,255,255,.7)">SAFE</div>`;
}
// 🙂 Avoid faces lives next to ⧉ Safe (2.2.24); the switch in Kinetic stays as the stored value (hidden)
(function facesBtn(){const b=$("facesToggle"), c=$("lyrAvoid"), info=$("lyrAvoidInfo"); if(!b||!c)return;
  const sync=()=>{b.classList.toggle("on",!!c.checked); const t=info&&info.textContent||""; b.textContent="🙂 Faces"+(c.checked&&/\d/.test(t)?" · "+t.replace(/\D+/g," ").trim().split(" ")[0]:"");
    b.dataset.info=t;};
  b.onclick=e=>{if(e.shiftKey&&info){info.click();return;} c.checked=!c.checked; c.dispatchEvent(new Event("change",{bubbles:true})); c.dispatchEvent(new Event("input",{bubbles:true})); sync();
    setStatus(c.checked?"🙂 Kinetic captions avoid faces"+(info&&info.textContent?" · "+info.textContent:"")+".":"🙂 Avoid faces off.","ok");};
  c.addEventListener("change",sync); setInterval(sync,800); sync();})();
$("safeToggle").onclick=()=>{safeOn=!safeOn;$("safeToggle").classList.toggle("on",safeOn);renderSafeZones();
  if(typeof _effCache!=="undefined")_effCache={k:"",t:0,v:null}; if(typeof invalidateLayout==="function")invalidateLayout(); if(typeof scheduleExact==="function")scheduleExact();   // 2.2.16: single Kinetic captions fit the safe zone too
  if(typeof lyricsOn==="function"&&lyricsOn()){lyrChanged(); setStatus(safeOn?"⧉ Safe: Kinetic blocks fit inside the safe zone (shrinking if needed) — in both preview and render.":"⧉ Safe off — blocks are back to their own size.","ok");}};
video.addEventListener("play",()=>{if(exactOn)hideExact();});
video.addEventListener("seeking",()=>{if(exactOn)hideExact();});
video.addEventListener("seeked",scheduleExact);
video.addEventListener("pause",scheduleExact);
$("panelContent").addEventListener("input",()=>{saveLastStyle();scheduleExact();presetDirtyCheck();});
$("panelContent").addEventListener("change",()=>{saveLastStyle();scheduleExact();presetDirtyCheck();presetBarSync();});
/* 2.22: karaoke Highlight word / line + the line font (the group can live outside panelContent) */
/* 2.22.1: the Line font list is filled when you open it (it was filled only by a preset — empty after a plain start) */
["pointerdown","focusin"].forEach(ev=>document.addEventListener(ev,e=>{if(e.target&&e.target.id==="karaokeFont")fillAccFont();},true));
document.addEventListener("change",e=>{const t=e.target; if(t&&(t.id==="karaokeFont"||t.id==="accFont"))t.dataset.want=t.value;},true);   /* your pick wins over the remembered one */
document.addEventListener("change",e=>{const id=e.target&&e.target.id; if(id!=="karaokeScope"&&id!=="karaokeFont")return; accUiSync(); saveLastStyle(); if(typeof invalidateLayout==="function")invalidateLayout(); scheduleExact();});

// ---------- fonts ----------
// register a font file from the server so the canvas preview uses the SAME file the engine renders with
const _loadedFonts=new Set();
async function registerServerFont(file){
  const family=file.replace(/\.(ttf|otf|ttc)$/i,"");
  if(_loadedFonts.has(family))return family;
  try{const face=new FontFace(family,`url(/fonts/${encodeURIComponent(file)})`);await face.load();document.fonts.add(face);_loadedFonts.add(family);}
  catch(e){console.warn("font load failed",file,e);}
  return family;
}
async function setFont(file){const family=await registerServerFont(file);$("fontFamily").value=family;customFontName=file;}
// Weight order for a tidy dropdown (many weights of one family is the normal case)
const WEIGHT_ORDER=["Thin","ExtraLight","UltraLight","Light","Book","Regular","Normal","Text","Medium",
  "SemiBold","DemiBold","Bold","ExtraBold","UltraBold","Black","Heavy"];
function fontParts(path){
  const file=path.split("/").pop().replace(/\.(ttf|otf|ttc)$/i,"");
  const folder=path.includes("/")?path.split("/")[0]:"";
  const m=file.match(/^(.*?)[-_ ]?((?:Extra|Ultra|Semi|Demi)?(?:Thin|Light|Book|Regular|Normal|Text|Medium|Bold|Black|Heavy)(?:\s*Italic)?|Italic)$/i);
  let family=folder||(m?m[1]:file), weight=m?m[2]:"Regular";
  family=family.replace(/[-_]+/g," ").replace(/\d+pt/i,"").trim()||file;
  weight=weight.replace(/([a-z])([A-Z])/g,"$1 $2").trim();
  return {family,weight};
}
async function populateFonts(fonts){
  const sel=$("fontSelect");sel.innerHTML="";
  if(!fonts||!fonts.length){sel.innerHTML="<option>no fonts in /fonts</option>";return;}
  // preload all so switching is instant and preview is faithful
  await Promise.all(fonts.map(registerServerFont));
  // group by family so a family with many weights reads as one block, not a wall of files
  const groups={};
  fonts.forEach(f=>{const {family,weight}=fontParts(f);(groups[family]=groups[family]||[]).push({f,weight});});
  Object.keys(groups).sort((a,b)=>a.localeCompare(b)).forEach(fam=>{
    const items=groups[fam].sort((a,b)=>{
      const ia=WEIGHT_ORDER.findIndex(w=>w.toLowerCase()===a.weight.replace(/\s+/g,"").toLowerCase());
      const ib=WEIGHT_ORDER.findIndex(w=>w.toLowerCase()===b.weight.replace(/\s+/g,"").toLowerCase());
      return (ia<0?99:ia)-(ib<0?99:ib)||a.weight.localeCompare(b.weight);});
    const holder=(items.length>1)?document.createElement("optgroup"):sel;
    if(items.length>1)holder.label=fam;
    items.forEach(({f,weight})=>{const o=document.createElement("option");o.value=f;
      o.textContent=(items.length>1)?weight:(fam+" "+weight).trim();holder.appendChild(o);});
    if(items.length>1)sel.appendChild(holder);
  });
  /* 2.27.2 (Val: Line Bold came up all bold after a start): the style is restored before the fonts are here, and this put Poppins Bold over its font */
  const want=$("fontFamily").value, pref=fonts.find(f=>f.replace(/\.(ttf|otf|ttc)$/i,"")===want)||fonts.find(f=>/poppins-bold/i.test(f))||fonts.find(f=>/bold/i.test(f))||fonts[0];
  sel.value=pref;await setFont(pref);
  if(typeof fillAccFont==="function")fillAccFont();   /* 2.22.1: the font lists of accents / the karaoke line, once the fonts are here */
}
$("fontSelect").onchange=e=>setFont(e.target.value);
// 🔤 2.2.45 · font lists show every font IN its own face (a native <select> can't): a button with the
// current font + a list drawn in each typeface. The real <select> stays (hidden) — every reader / preset /
// undo keeps using it; picking here sets its value and fires «change». ↑ / ↓ step through fonts (live preview).
const FP_FAM=v=>String(v||"").replace(/\.(ttf|otf|ttc)$/i,"");
function fontPicker(sel){ if(!sel||sel._fp)return; sel._fp=true;
  const b=document.createElement("button"); b.type="button"; b.className="fpick"; b.title=sel.title||"Font — every name is shown in its own typeface (↑ / ↓ step)";
  sel.style.display="none"; sel.parentNode.insertBefore(b,sel.nextSibling); if(sel.style.flex)b.style.flex=sel.style.flex;
  const opts=()=>[...sel.options];
  const label=()=>{const o=sel.options[sel.selectedIndex]; const g=o&&o.parentElement&&o.parentElement.tagName==="OPTGROUP"?o.parentElement.label+" ":"";
    const k=(o?o.value:"")+"|"+(o?o.textContent:""); if(b._k===k)return; b._k=k;
    b.innerHTML="<span class='fpn' style=\"font-family:'"+FP_FAM(o&&o.value).replace(/'/g,"")+"',system-ui\">"+String(o?g+o.textContent:"—").replace(/</g,"&lt;")+"</span><i>▾</i>";};
  const pick=v=>{if(sel.value===v)return; sel.value=v; sel.dispatchEvent(new Event("change",{bubbles:true})); sel.dispatchEvent(new Event("input",{bubbles:true})); label();};
  const step=d=>{const O=opts().filter(o=>o.value||sel.options[0]===o), i=O.findIndex(o=>o.value===sel.value); const n=O[Math.max(0,Math.min(O.length-1,(i<0?0:i)+d))]; if(n)pick(n.value); return n;};
  b.onclick=e=>{e.stopPropagation(); fpOpen(sel,b,pick);};
  b.onkeydown=e=>{if(e.key==="ArrowDown"||e.key==="ArrowUp"){e.preventDefault(); e.stopPropagation(); step(e.key==="ArrowDown"?1:-1);}};
  try{new MutationObserver(()=>{b._k=""; label();}).observe(sel,{childList:true,subtree:true});}catch(_){}
  sel._fpLabel=label; label(); setInterval(label,600);}   // a preset / undo sets sel.value without an event
function fpOpen(sel,b,pick){let P=$("fpPop"); if(P&&P._sel===sel){P.remove();return;} if(P)P.remove();
  P=document.createElement("div"); P.id="fpPop"; P.className="fppop"; P._sel=sel; document.body.appendChild(P);
  const esc=x=>String(x).replace(/&/g,"&amp;").replace(/</g,"&lt;");
  let html="<input class='fpq' placeholder='Search fonts…' spellcheck='false'><div class='fplist'>";
  [...sel.children].forEach(ch=>{
    const item=o=>"<div class='fpo"+(o.value===sel.value?" on":"")+"' data-v='"+esc(o.value).replace(/'/g,"&#39;")+"' style=\"font-family:'"+FP_FAM(o.value).replace(/'/g,"")+"',system-ui\">"+esc(o.textContent)+"</div>";
    if(ch.tagName==="OPTGROUP")html+="<div class='fpg' data-g='"+esc(ch.label).replace(/'/g,"&#39;")+"'><div class='fpgh'>"+esc(ch.label)+"</div>"+[...ch.children].map(item).join("")+"</div>";
    else if(ch.tagName==="OPTION")html+="<div class='fpg' data-g='"+esc(ch.textContent).replace(/'/g,"&#39;")+"'>"+item(ch)+"</div>";});
  P.innerHTML=html+"</div>";
  const r=b.getBoundingClientRect(), H=Math.min(420,innerHeight-40); P.style.width=Math.max(240,r.width)+"px"; P.style.left=Math.min(r.left,innerWidth-Math.max(240,r.width)-8)+"px";
  P.style.top=(r.bottom+H+8<innerHeight?r.bottom+4:Math.max(8,r.top-H-4))+"px"; P.style.maxHeight=H+"px";
  const on=P.querySelector(".fpo.on"); if(on)on.scrollIntoView({block:"center"});
  P.addEventListener("click",e=>{const o=e.target.closest(".fpo"); if(!o)return; pick(o.dataset.v); P.remove();});
  P.addEventListener("mouseover",e=>{const o=e.target.closest(".fpo"); if(o){P.querySelectorAll(".fpo.hov").forEach(x=>x.classList.remove("hov")); o.classList.add("hov");}});
  const q=P.querySelector(".fpq"); q.oninput=()=>{const t=q.value.trim().toLowerCase();
    P.querySelectorAll(".fpg").forEach(g=>{const gm=(g.dataset.g||"").toLowerCase().includes(t); let any=false;
      g.querySelectorAll(".fpo").forEach(o=>{const m=!t||gm||o.textContent.toLowerCase().includes(t); o.style.display=m?"":"none"; any=any||m;}); g.style.display=any?"":"none";});};
  q.onkeydown=e=>{const vis=[...P.querySelectorAll(".fpo")].filter(o=>o.offsetParent); let i=vis.findIndex(o=>o.classList.contains("hov"));
    if(e.key==="ArrowDown"||e.key==="ArrowUp"){e.preventDefault(); i=Math.max(0,Math.min(vis.length-1,i+(e.key==="ArrowDown"?1:-1))); vis.forEach(o=>o.classList.remove("hov")); if(vis[i]){vis[i].classList.add("hov"); vis[i].scrollIntoView({block:"nearest"}); pick(vis[i].dataset.v);}}
    else if(e.key==="Enter"){e.preventDefault(); const o=vis[i>=0?i:0]; if(o)pick(o.dataset.v); P.remove();}
    else if(e.key==="Escape"){P.remove();}};
  setTimeout(()=>q.focus(),0);
  const off=e=>{if(!P.isConnected){document.removeEventListener("pointerdown",off,true);return;} if(!P.contains(e.target)&&e.target!==b&&!b.contains(e.target)){P.remove(); document.removeEventListener("pointerdown",off,true);}};
  document.addEventListener("pointerdown",off,true);}
function fontPickers(){["fontSelect","accFont","lyrFontHero","lyrFontMid","lyrFontText"].forEach(id=>fontPicker($(id)));}
setTimeout(fontPickers,800); setTimeout(fontPickers,3000);
// uploading a font adds it to the picker too
$("fontInput").onchange=async e=>{const f=e.target.files[0];if(!f)return;const family=f.name.replace(/\.(ttf|otf|ttc)$/i,"");
  const buf=await f.arrayBuffer();const face=new FontFace(family,buf);await face.load();document.fonts.add(face);_loadedFonts.add(family);
  const o=document.createElement("option");o.value=f.name;o.textContent=family.replace(/[-_]/g," ")+" (uploaded)";$("fontSelect").appendChild(o);$("fontSelect").value=f.name;
  $("fontFamily").value=family;customFontName=f.name;
  setStatus("Font '"+f.name+"' added for preview. Note: to render with it, also drop the file into the app's fonts/ folder.","");};

// ---------- range labels ----------
// Section header Enable toggle: flip the checkbox without opening/closing the <details>.
function hdrTgl(e,lab){
  e.preventDefault(); e.stopPropagation();
  const cb=lab.querySelector("input");
  cb.checked=!cb.checked;
  cb.dispatchEvent(new Event("input",{bubbles:true}));   // fires the panel listener → preview + sticky save
  cb.dispatchEvent(new Event("change",{bubbles:true}));
}
// Value labels next to sliders are EDITABLE number fields: type an exact value, or drag.
function makeSlidersEditable(){
  document.querySelectorAll("input[type=range]").forEach(r=>{
    if(!r.title&&r.id!=="seek")r.title="Double-click = default value";
    const lab=$(r.id+"V"); if(!lab||lab.dataset.stp)return;
    const step=parseFloat(r.step)||1;
    const min=(r.min!==""?parseFloat(r.min):-Infinity), max=(r.max!==""?parseFloat(r.max):Infinity);
    const wrap=document.createElement("span"); wrap.className="stepper";
    const dec=document.createElement("button"); dec.type="button"; dec.className="ar"; dec.textContent="‹"; dec.tabIndex=-1;
    const inp=document.createElement("input");
    inp.type="number"; inp.id=lab.id; inp.className="valedit"; inp.value=r.value; inp.dataset.stp="1";
    if(r.min!=="")inp.min=r.min; if(r.max!=="")inp.max=r.max; if(r.step!=="")inp.step=r.step;
    const incB=document.createElement("button"); incB.type="button"; incB.className="ar"; incB.textContent="›"; incB.tabIndex=-1;
    wrap.appendChild(dec); wrap.appendChild(inp); wrap.appendChild(incB);
    lab.replaceWith(wrap);
    const push=()=>{ r.value=inp.value; r.dispatchEvent(new Event("input",{bubbles:true})); };   // typing/arrow/wheel → move slider + preview + sticky save
    inp.addEventListener("input",push);
    r.addEventListener("input",()=>{ if(document.activeElement!==inp)inp.value=r.value; });        // dragging the slider → update the number
    const bump=d=>{ let v=parseFloat(inp.value); if(isNaN(v))v=parseFloat(r.value)||0;
      v=Math.min(max,Math.max(min,+(v+d*step).toFixed(4))); inp.value=v; push(); };
    dec.onclick=()=>bump(-1); incB.onclick=()=>bump(1);
    wrap.addEventListener("wheel",e=>{ e.preventDefault(); bump(e.deltaY<0?1:-1); },{passive:false});   // mouse-wheel over the control
  });
}

// 2.6.3 · double-click ANY slider = its default value. One handler for all of them, also those drawn by JS later.
// The default is data-def (sliders drawn with the current value in `value`: titles, lanes, music), else the value
// written in the markup. It fires input + change, so everything goes on as after a normal drag. The two clicks are
// matched by the slider's NAME, not the node: a lane may redraw itself between them.
(function sliderDefaults(){let last=null;
  const key=r=>r.id||[...r.attributes].filter(a=>/^data-t/.test(a.name)).map(a=>a.name+a.value).join()||null;
  document.addEventListener("click",e=>{const r=e.target; if(!(r&&r.tagName==="INPUT"&&r.type==="range")||r.id==="seek"){last=null; return;}
    const k=key(r), now=Date.now(), two=last&&k&&last.k===k&&now-last.t<450&&Math.abs(e.clientX-last.x)<7; last=two?null:{k,t:now,x:e.clientX}; if(!two)return;
    const def=r.dataset.def!=null?r.dataset.def:r.getAttribute("value"); if(def==null||def==="")return;
    r.value=def; r.dispatchEvent(new Event("input",{bubbles:true})); r.dispatchEvent(new Event("change",{bubbles:true}));},true);})();

// ---------- auto-grow transcript (full text, no scroll) ----------
function autoGrow(){const ta=$("transcript");if(!ta||!ta.offsetParent)return;ta.style.height="auto";
  const cap=340;                                                  // fixed cap: controls below stay visible even with long transcripts
  ta.style.height=Math.min(Math.max(ta.scrollHeight,120),cap)+"px";
  ta.style.overflowY=(ta.scrollHeight>cap)?"auto":"hidden";}
$("transcript").addEventListener("input",()=>{
  autoGrow();
  // live: re-map edited text onto the existing word timecodes so the caption preview updates
  if(realWords&&realWords.length){
    realWords=parseBreaksToWords($("transcript").value, realWords);
    if(variants[activeVar])variants[activeVar].words=realWords;
  }
  if(typeof scheduleExact==="function")scheduleExact();
  if(typeof scheduleRevoiceBox==="function")scheduleRevoiceBox();
});
// Caption break markers: a NEWLINE (Enter) or a '*' between words forces a new caption at
// that spot — invisible in the burned caption, layout-independent. Sets brk="soft" on the
// word before the marker; the auto-wrapper (JS + engine) treats it as a hard boundary but
// keeps wrapping within each segment. Replaces the old Manual-line-breaks toggle.
function parseBreaksToWords(text, base){
  let t=String(text||"").replace(/\r/g,"").replace(/\n+/g,"  ").replace(/\*/g,"  ");
  const parts=t.split(/\s+/).filter(Boolean);
  const toks=[], brkAfter=[], nlAfter=[];
  for(const p of parts){ if(p===""){ if(toks.length) brkAfter[toks.length-1]=true; } else if(p==="|"||p==="↵"){ if(toks.length) nlAfter[toks.length-1]=true; } else toks.push(p); }
  const mapped=remapWords(toks.join(" "), base);
  if(!mapped) return base;
  return mapped.map((w,i)=>({...w, brk: brkAfter[i]?"soft":(nlAfter[i]?"nl":(w.brk==="join"?"join":null))}));   // "|" in the text = ↵ a new line inside the caption
}
// Rebuild the transcript text FROM words, showing soft breaks as newlines (so reopening a
// hook restores where the designer split).
function wordsToText(ws){let out="";(ws||[]).forEach(w=>{out+=(w.word||w.text||"");out+=(w.brk==="soft")?"\n":(w.brk==="nl"?" | ":" ");});return out.trim();}   // "|" = a new line inside the caption

// ---------- presets + custom styles ----------
let savedStyles={};   // name -> engine-schema JSON (loaded from the shared styles/ folder)
let _shadowed=new Set();   // 2.26.0: official presets hidden by a ★ one with the same name
let officialNames=new Set();   // names that ship with the code (repo styles/) → shown WITHOUT a ★, not deletable
let IS_MAINTAINER=false;       // true only in the git-clone dev run (run.command from the repo); gates the 'Save as app default' button
function markPreset(b){document.querySelectorAll(".preset").forEach(p=>p.classList.remove("active"));if(b)b.classList.add("active");
  window._activePreset=(b&&b.dataset.pname)||null; window._activePresetK=_sentEdit?_sentEdit.k:null; setTimeout(presetDirtyCheck,0); presetBarSync();}
function presetBarSync(){const t=$("pbNameT"); if(!t)return; const n=window._activePreset;
  // 2.2.28 · a small «Aa» in the look that is on now (font, colour, plate, stroke) — the bar says WHAT the preset is
  try{let th=$("pbThumb"); if(!th){th=document.createElement("span"); th.id="pbThumb"; t.parentElement.insertBefore(th,t);}
    const c=readControls(), e=toEngineStyle(c), up=(c.textCase||"")==="uppercase";
    th.innerHTML="<span style='"+styleSampleCSS(e)+"font-family:\""+String(c.fontFamily||"").replace(/["<>]/g,"")+"\",\"Arial Black\",sans-serif'>"+(up?"AA":"Aa")+"</span>";}catch(_){}
  t.textContent=n?(n+(presetDirty(n)?" •":"")):"Custom"; t.parentElement.title=n?("Preset: "+n+(presetDirty(n)?" (changed)":"")):"No preset — your own style";}
function presetPopToggle(on){const p=$("presetPop"); if(!p)return; on=on==null?!p.classList.contains("open"):on; p.classList.toggle("open",on);
  const b=$("pbName"); if(b)b.classList.toggle("on",on);
  if(on){const a=p.querySelector(".preset.active"); if(a)panelScroll(a,"nearest");}}
function presetStep(d){const cards=[...document.querySelectorAll("#presets .preset")].filter(c=>c.offsetParent!==null||$("presetPop"));
  if(!cards.length)return; const i=cards.findIndex(c=>c.classList.contains("active")); const n=cards[(i<0?(d>0?0:cards.length-1):(i+d+cards.length)%cards.length)];
  n.click(); setStatus("Preset: "+n.dataset.pname+"  ( ‹ › — next )","ok");}
function presetMore(e){const ca=$("copyAllBtn"), caOn=ca&&ca.style.display!=="none";
  ctxMenu(e,[{head:"Presets"},
    {label:"⤴ Import preset (.json)",on:()=>$("styleFileInput").click()},
    {label:"⤓ Export this style (.json)",on:()=>{const b=$("railExport"); if(b)b.click();}},
    caOn?{label:"⧉ Style → all clips",on:()=>ca.click()}:null,
    (IS_MAINTAINER&&$("railBase"))?{label:"⭳ Save as app default (base)",on:()=>$("railBase").click()}:null]);}
// 🎨 Themes — Settings → Theme. Saved on this machine; default red (Assembler) / mint (Sub_)
function _hex2rgb(h){h=String(h||"").replace("#",""); if(h.length===3)h=h.split("").map(c=>c+c).join(""); const n=parseInt(h,16)||0; return [(n>>16)&255,(n>>8)&255,n&255];}
function _mix(h,w,k){const a=_hex2rgb(h),b=_hex2rgb(w); return "#"+a.map((v,i)=>Math.round(v+(b[i]-v)*k).toString(16).padStart(2,"0")).join("");}
function _lum(h){const c=_hex2rgb(h).map(v=>{v/=255;return v<=.03928?v/12.92:Math.pow((v+.055)/1.055,2.4);}); return .2126*c[0]+.7152*c[1]+.0722*c[2];}
function themeApply(t){
  const B=document.body; if(!B)return;
  ["th-red","th-mint","th-violet","th-mono","th-custom"].forEach(c=>B.classList.remove(c));
  ["--accent","--accent2","--accentInk","--accentLite","--accentDeep"].forEach(v=>B.style.removeProperty(v));
  t=t||{}; let name=t.name||(SUB?"mint":"red");
  if(name==="custom"&&t.accent){B.classList.add("th-custom"); B.style.setProperty("--accent",t.accent);
    B.style.setProperty("--accentLite",_mix(t.accent,"#ffffff",.7)); B.style.setProperty("--accent2",_mix(t.accent,"#ffffff",.45)); B.style.setProperty("--accentDeep",_mix(t.accent,"#000000",.55));
    B.style.setProperty("--accentInk",_lum(t.accent)>0.45?"#101216":"#ffffff");}
  else B.classList.add("th-"+name);
  document.querySelectorAll("#themeRow [data-th]").forEach(b=>b.classList.toggle("on",b.dataset.th===name));
  const ac=$("themeAccent"); if(ac&&t.accent)ac.value=t.accent;}
function themeLoad(){try{return JSON.parse(localStorage.getItem("cs_theme")||"null")||null;}catch(_){return null;}}
function themeSave(t){try{localStorage.setItem("cs_theme",JSON.stringify(t));}catch(_){} themeApply(t);}
function auraOn(){let v=null; try{v=localStorage.getItem("cs_aura");}catch(_){} return v==null?SUB:v==="1";}   // on by default in Sub_ only
function auraApply(){document.body.classList.toggle("aura",auraOn()); const c=$("auraOn"); if(c)c.checked=auraOn();}
// ❔ hints: off by default, one switch for the whole app (remembered)
(function wireHints(){ try{if(localStorage.getItem("cs_hints")==="1")document.body.classList.add("showhints");}catch(_){}
  document.addEventListener("click",e=>{const q=e.target.closest&&e.target.closest(".hintq"); if(!q)return; e.stopPropagation();
    const on=document.body.classList.toggle("showhints"); try{localStorage.setItem("cs_hints",on?"1":"0");}catch(_){}},true);})();
(function wireAura(){auraApply();
  const go=()=>{const c=$("auraOn"); if(!c)return setTimeout(go,400); c.checked=auraOn(); c.onchange=()=>{try{localStorage.setItem("cs_aura",c.checked?"1":"0");}catch(_){} auraApply();};
    {const t=$("autoTxOn"); if(t){t.checked=AUTO_TX(); t.onchange=()=>{try{localStorage.setItem("cs_autoTx",t.checked?"1":"0");}catch(_){} setStatus(t.checked?"✍ New clips are transcribed by themselves (not the ones with captions already).":"✍ Auto-transcribe off — press Transcribe yourself.","ok");};}}
    const v=$("video"); if(v){v.addEventListener("play",()=>document.body.classList.add("vplay")); v.addEventListener("pause",()=>document.body.classList.remove("vplay")); v.addEventListener("ended",()=>document.body.classList.remove("vplay"));}};
  setTimeout(go,0);})();
(function wireTheme(){ themeApply(themeLoad());
  const go=()=>{const R=$("themeRow"); if(!R)return setTimeout(go,400);
    R.querySelectorAll("[data-th]").forEach(b=>b.onclick=()=>themeSave({name:b.dataset.th}));
    const ac=$("themeAccent"); if(ac)ac.addEventListener("input",()=>themeSave({name:"custom",accent:ac.value}));
    themeApply(themeLoad());};
  setTimeout(go,0);})();
(function logMode(){
  // the log lives in the free space RIGHT of the Style panel — only if there is room (never over a panel)
  // 2.2.44: while the layout settles (a video / project opening) the card stays hidden and fades in once
  // its spot stops moving — it never sits over the preview for a second
  let lastL=null, relT=null, fastT=null;
  const hold=()=>{const L=$("logCol"); if(!L)return; L.classList.add("lg-hold"); clearTimeout(relT); relT=setTimeout(()=>L.classList.remove("lg-hold"),450);};
  const fast=()=>{clearInterval(fastT); let n=0; fastT=setInterval(()=>{place(); if(++n>20)clearInterval(fastT);},100);};
  const place=()=>{const L=$("logCol"), Q=$("quickPanel"); if(!L||!Q){document.body.classList.remove("logon");return;}
    const r=Q.getBoundingClientRect(), free=innerWidth-r.right-28, ok=free>=220&&r.width>0;
    const nl=Math.round(r.right+18); if(ok&&(lastL===null||Math.abs(nl-lastL)>3||!document.body.classList.contains("logon"))){hold(); fast();} lastL=ok?nl:null;
    document.body.classList.toggle("logon",ok);
    if(ok){L.style.left=nl+"px"; L.style.right="auto"; L.style.width=Math.round(Math.min(290,free-14))+"px";
      const P=$("logPill"); if(P){P.style.left=Math.round(innerWidth-70)+"px";}}};
  addEventListener("resize",place); setInterval(place,800); setTimeout(place,300);
  ["loadedmetadata","loadeddata"].forEach(ev=>document.addEventListener(ev,()=>{place(); fast();},true));   // a video opens → the panels shift
  const w=()=>{const Q=$("quickPanel"); if(!Q)return setTimeout(w,500); try{new ResizeObserver(()=>requestAnimationFrame(place)).observe(Q);}catch(_){}}; w();
})();
// 🎙 Voice isolation (Sound tab): the clip's music out, voice only — one mix flag
(function wireIsolate(){
  const go=()=>{const c=$("isoOn"); if(!c)return setTimeout(go,400);
    c.addEventListener("change",()=>{const o=mixHolder(); if(!o||!fileId){c.checked=false; setStatus("Upload a video first.","");return;}
      const m=mixOf(o,true); m.orig.isolate=c.checked; mixSoon(o,30); if(typeof drawLanes==="function")drawLanes();
      setStatus(c.checked?"🎙 Voice isolation: removing music from the clip… (once per clip)":"🎙 Voice isolation off — clip audio is back to original.",c.checked?"":"ok",c.checked);});
    setInterval(()=>{const o=(typeof mixHolder==="function")&&mixHolder(); const v=!!(o&&o.mix&&o.mix.orig&&o.mix.orig.isolate); if(c.checked!==v&&document.activeElement!==c)c.checked=v;},1000);};
  setTimeout(go,0);
})();
// 💾 the big Save sticker in the empty space left of the panels: saves the project now
// show / hide a sticker without it flying in from its last spot: place it while invisible, then fade in
// a sticker leaves with a short fade (2.1.38) — before, it hung on for up to 1.5 s after a mode switch, then vanished
function stkHide(el){ if(!el||el.style.display==="none"||el._stkHiding)return; el._stkWait=false; el._stkHiding=true;
  el.classList.remove("stk-live"); el.classList.add("stk-off");
  setTimeout(()=>{el._stkHiding=false; if(el.classList.contains("stk-off")){el.style.display="none"; el.classList.remove("stk-off");}},200);}
function stkShow(el,on,place){ if(!el)return; const vis=el.style.display!=="none"&&!el.classList.contains("stk-off");
  if(on&&!vis){ if(el._stkWait||el._stkHiding)return; el.classList.add("stk-off"); el.classList.remove("stk-live"); el.style.display="";
    // wait until its spot stops changing (panels / fonts still settling at start), THEN fade in — no hops
    let last="", n=0; const t0=Date.now(); el._stkWait=true;
    const tick=()=>{ if(el.style.display==="none"){el._stkWait=false; return;} try{place&&place();}catch(_){} const k=el.style.left+"|"+el.style.top;
      if(k===last)n++; else{n=0; last=k;}
      if(n>=2||Date.now()-t0>1600){el._stkWait=false; el.classList.add("stk-rise"); el.classList.remove("stk-off"); setTimeout(()=>{el.classList.remove("stk-rise"); el.classList.add("stk-live");},560);}
      else setTimeout(tick,140);};
    tick();}
  else if(!on&&el.style.display!=="none"){stkHide(el);}
  else if(on){try{place&&place();}catch(_){}}}
(function saveSticker(){
  const b=document.createElement("button"); b.type="button"; b.id="saveSticker"; b.innerHTML="<span class='dot'></span><b>Save project</b>";
  b.title="Save project now (autosaves every 20 s anyway) · Projects — open"; document.body.appendChild(b);
  b.onclick=async()=>{ if(typeof projHasWork==="function"&&!projHasWork()){setStatus("Nothing to save — upload a video first.","");return;}
    b.classList.add("busy"); await projSave(true); b.classList.remove("busy"); saveChip();};
  // ● Saved 14:20 (green) when nothing is pending · 💾 Save changes (accent) after an edit
  const saveChip=()=>{const t=window._projSavedAt, dirty=!!window._projDirty||!t;
    b.classList.toggle("dirty",dirty);
    b.innerHTML=dirty?"<span class='dot'></span><b>"+(t?"💾 Save changes":"💾 Save project")+"</b>":"<span class='dot'></span><b>Saved "+new Date(t).toTimeString().slice(0,5)+"</b>";
    b.title=dirty?"Unsaved changes — save now (autosave every 20 s) · Cmd+S":"All saved · click to save again";};
  window._saveChip=saveChip; setInterval(saveChip,1500);
  // it floats in the free space ~160 px left of the Text panel, a third of the way down — not in a corner
  /* 2.29.0 (Val: it was more fun left of the text) · Save floats in the middle of the free space left of the Text panel and glides with it.
     Less room → closer to the panel. No room at all (16:9 on a small screen) → under the header, left of the Projects strip */
  const place=(el)=>{if(!el||!el.style||el===b){if(b.style.display==="none")return; const L=$("insLeft"), l=L&&L.getBoundingClientRect(), w=b.offsetWidth||120, h=b.offsetHeight||36; if(!l)return;
      b.classList.add("tight"); let x,y; const free=l.left;
      if(free>=w+28){x=Math.max(12,Math.min(free-w-14,Math.max((free-w)/2,free-w-150))); y=l.top+Math.min(150,Math.max(20,($("previewCol")||L).getBoundingClientRect().height*0.16));}
      else{const g=$("groupCol"), r=g&&g.offsetWidth?g.getBoundingClientRect():null; x=Math.max(12,Math.min(innerWidth/2-150,r?r.left-22:innerWidth/2-150)-w); y=66;}
      b.style.left=Math.round(x)+"px"; b.style.top=Math.round(Math.min(y,innerHeight-h-20))+"px"; return;}
    const L=$("insLeft")||document.querySelector(".insleft"); if(!L||el.style.display==="none")return; const b0=b; {const b=el;
    // decide with the FULL sticker size (the tight one is smaller — measuring it made the two states flip back and forth)
    const r=L.getBoundingClientRect(), w=156, h=b.offsetHeight||80, tight=b.classList.contains("tight");
    const left=r.left-w-160, top=r.top+Math.min(320,Math.max(60,r.height*0.38));
    if(left<(tight?40:16)){b.classList.add("tight"); b.style.left="12px"; b.style.top="63px";   /* 2.27.2: above the panels, it lay on the Text panel */ }   // + hysteresis
    else{b.classList.remove("tight"); b.style.left=Math.round(left)+"px"; b.style.top=Math.round(Math.min(top,innerHeight-h-20))+"px";}}};
  const vis=()=>{let on=false; try{on=currentMode==="edit"&&projHasWork();}catch(_){} stkShow(b,on,place);};
  window._stickPlace=place;
  // a format change / a folded panel moves the row for ~0.3 s: Save aims at the new spot at once and settles with it
  window._saveFollow=()=>{[0,60,140,240,340,480].forEach(t=>setTimeout(place,t));};
  b.style.display="none"; setInterval(vis,1500); addEventListener("resize",place);
  // follow the Text panel the moment it opens / closes / resizes (not 1.5 s later)
  const watch=()=>{const L=$("insLeft"); if(!L)return setTimeout(watch,500);
    try{new ResizeObserver(()=>requestAnimationFrame(place)).observe(L);}catch(_){}
    L.addEventListener("transitionend",place); L.addEventListener("animationend",place);
    document.addEventListener("click",e=>{if(e.target.closest&&e.target.closest("#ilRail,#ilCol"))[0,120,340,600].forEach(t=>setTimeout(place,t));},true);};
  watch();
})();
// 📂 Open sticker: right after start (nothing loaded yet) the last project fades in where Save lives —
// no trip to Projects at the top of a big screen. Gone as soon as a project / video is open.
(function openSticker(){
  const b=document.createElement("button"); b.type="button"; b.id="openSticker"; b.style.display="none";
  b.innerHTML="<span class='om'>📂 <b>Open last</b></span><i data-all>All projects</i>"; document.body.appendChild(b);
  let last=null, t0=Date.now(), asked=false;
  const esc=t=>String(t==null?"":t).replace(/&/g,"&amp;").replace(/</g,"&lt;");
  const load=async()=>{asked=true; try{const d=await (await fetch(API+"/api/projects")).json(); last=(d.projects||[])[0]||null;}catch(_){last=null;}
    if(last){b.querySelector(".om").title="Open «"+(last.name||"project")+"»"; b.title="Open last project: "+(last.name||"")+(last.saved_at?" · "+new Date(last.saved_at*1000).toLocaleString().slice(0,17):"");}};
  b.onclick=async e=>{ if(e.target.closest("[data-all]")){openProjModal(); return;}
    if(!last)return; stkShow(b,false); setStatus("📂 Opening «"+(last.name||last.file_id)+"»…",""); try{await projOpen(last.file_id);}catch(err){setStatus("Open project: "+err.message,"err");}};
  const vis=()=>{let on=false; try{on=currentMode==="edit"&&!projHasWork()&&!videoLoaded&&!!last&&Date.now()-t0>1000;}catch(_){}
    stkShow(b,on,()=>{if(window._stickPlace)window._stickPlace(b);});};
  setTimeout(async()=>{await load(); vis();},1000);
  setInterval(()=>{if(!asked)return; vis();},800);
  addEventListener("resize",()=>{if(b.style.display!=="none"&&window._stickPlace)window._stickPlace(b);});
})();
// 🎬 Detect cuts sticker: above the timeline's top-left, nearer the middle (not a mirror of Save)
(function cutsSticker(){
  const b=document.createElement("button"); b.type="button"; b.id="cutsSticker"; b.innerHTML="🎬 <b>Detect cuts</b>";
  b.title="Find cuts (ffmpeg, free) — captions won’t cross a cut"; document.body.appendChild(b);
  b.onclick=async e=>{if(e&&e.target&&e.target.closest&&e.target.closest("[data-cs]"))return; b.classList.add("busy"); await detectCuts(); b.classList.remove("busy"); b._k=""; upd();};
  // 2.1.46: the sensitivity right on the sticker (‹ 0.20 ›) — the same value as Extras → Smart captions
  const sens=()=>{const e=$("cutSens"); return e?+e.value:0.3;};
  const setSens=v=>{const e=$("cutSens"); if(!e)return; v=Math.max(+e.min||0.1,Math.min(+e.max||0.6,Math.round(v*20)/20)); e.value=String(v);
    if($("cutSensV"))$("cutSensV").textContent=v.toFixed(2); try{localStorage.setItem("cs_cutSens",String(v));}catch(_){} upd();};
  try{const sv=localStorage.getItem("cs_cutSens"); if(sv&&$("cutSens")){$("cutSens").value=sv; if($("cutSensV"))$("cutSensV").textContent=(+sv).toFixed(2);}}catch(_){}
  const sensHTML=()=>"<span class='csens' title='Sensitivity — lower catches more (similar shots, soft transitions); higher = only clear cuts'><i data-cs='-'>‹</i>"+sens().toFixed(2)+"<i data-cs='+'>›</i></span>";
  const upd=()=>{const v=variants&&variants[activeVar], n=(v&&v.cuts&&v.cuts.length)||0; const k=n+"|"+sens();
    if(b._k===k)return; b._k=k; b.innerHTML=(n?("🎬 <b>"+n+" cut"+(n===1?"":"s")+"</b> ↻"):"🎬 <b>Detect cuts</b>")+sensHTML();};
  b.addEventListener("click",e=>{const t=e.target.closest&&e.target.closest("[data-cs]"); if(!t)return; e.stopImmediatePropagation(); e.preventDefault();
    setSens(sens()+(t.dataset.cs==="+"?0.05:-0.05));},true);
  // ＋ cut: a scene cut by hand at the playhead (for a cut Detect missed); double-click a cut mark removes it
  const a=document.createElement("button"); a.type="button"; a.id="addCutSticker"; a.innerHTML="＋ <b>cut</b>";
  a.title="Add a cut at the playhead (frame-accurate). To remove — double-click the yellow line"; document.body.appendChild(a);
  a.onclick=()=>{try{if(typeof snapFrame==="function"&&video&&video.paused)video.currentTime=snapFrame(video.currentTime||0);}catch(_){} addCutHere(); upd(); if(typeof renderToolBtns==="function")renderToolBtns();};
  const place=()=>{const D=$("trimRow"); let ok=false; try{ok=currentMode==="edit"&&videoLoaded&&!!fileId&&!!D&&D.offsetParent!==null;}catch(_){}
    if(!ok){stkShow(b,false); stkShow(a,false); return;}
    if(b.style.display==="none"||a.style.display==="none"){stkShow(b,true,place); stkShow(a,true,place); return;}
    const r=D.getBoundingClientRect();
    // left of the timeline, at its top edge — in the free space, never over a panel
    const w=b.offsetWidth||130, lt=r.left-w-28;
    if(lt>12){b.style.left=Math.round(lt)+"px"; b.style.top=Math.round(r.top+4)+"px";
      a.style.left=Math.round(lt+8)+"px"; a.style.top=Math.round(r.top+4+(b.offsetHeight||30)+8)+"px";}
    else{b.style.left=Math.round(r.left+8)+"px"; b.style.top=Math.round(r.top-b.offsetHeight-10)+"px";
      a.style.left=Math.round(r.left+8+(b.offsetWidth||130)+8)+"px"; a.style.top=b.style.top;}};
  b.style.display="none"; a.style.display="none"; setInterval(()=>{place(); upd();},1200); addEventListener("resize",place);
})();
// 🧾 log window: mini (default — what Assembler is doing now, with a timer) · full column · off
var _logMode="mini", _lgT0=0, _lgMsg="", _lgTick=null;
_logMode="off";   // 2.2.48: Assembler always starts with the log closed (open it with the pill on the right)
setTimeout(()=>{if($("logCol"))logSetMode(_logMode);},0);
function logSetMode(m){m=m||"mini"; _logMode=m; try{localStorage.setItem("cs_logMode",m);}catch(_){}
  ["full","mini","off"].forEach(k=>document.body.classList.toggle("log-"+k,k===m)); logMiniRender();}
function logMiniRender(){const L=$("logCol"); if(!L)return; const list=$("logList"), mini=$("logMini"); if(!mini)return;
  const items=[...list.children].slice(0,3);
  const cur=items[0];
  mini.innerHTML=cur?("<div class='lmnow"+(cur.classList.contains("busy")?" busy":"")+(cur.classList.contains("err")?" err":"")+"'>"+cur.querySelector("span").innerHTML+"</div>"
      +(_lgT0?"<div class='lmtimer'>⏱ "+logFmt((Date.now()-_lgT0)/1000)+"</div>":"")
      +items.slice(1).map(x=>"<div class='lmold'><time>"+x.querySelector("time").textContent+"</time> "+x.querySelector("span").textContent.slice(0,70)+"</div>").join(""))
    :"<div class='lmold'>Shows what Assembler is doing right now.</div>";}
function logFmt(sec){sec=Math.max(0,Math.round(sec)); return sec<60?sec+" s":Math.floor(sec/60)+":"+String(sec%60).padStart(2,"0");}
(function wirePresetBar(){
  const go=()=>{ if(!$("pbName"))return setTimeout(go,300);
    $("pbName").onclick=e=>{e.stopPropagation(); presetPopToggle();};
    $("pbPrev").onclick=()=>presetStep(-1); $("pbNext").onclick=()=>presetStep(1);
    $("pbMore").onclick=e=>presetMore(e);
    $("presetPop").addEventListener("click",e=>{const c=e.target.closest(".preset"); if(c&&!e.target.closest(".presetdel"))setTimeout(()=>presetPopToggle(false),60);});
    document.addEventListener("pointerdown",e=>{const p=$("presetPop"); if(p&&p.classList.contains("open")&&!p.contains(e.target)&&!e.target.closest("#pbName"))presetPopToggle(false);},true);
    document.addEventListener("keydown",e=>{if(e.key==="Escape")presetPopToggle(false);});
    presetBarSync();};
  setTimeout(go,0);
})();
// 💾 save what you changed straight into the preset you're on (no «duplicate → rename» dance)
function presetEngine(name){return (savedStyles&&savedStyles[name])||((typeof BUILTIN_STYLES!=="undefined"&&BUILTIN_STYLES)||{})[name]||null;}
function presetDirty(name){const e=presetEngine(name); if(!e)return false;
  try{return Object.keys(ctrlDiff(readPanel(),{...readPanel(),...fromEngineStyle(e)})).length>0;}catch(_){return false;}}
/* 2.31.0 (Val: no pop-up about a changed preset): saving is on purpose only. ＋ Save (All settings) and 💾 Save preset… (Simple) open
   this menu: a new preset · into this one · for everyone (the repo clone only) · back to the saved look. A «•» by the name = changed. */
function presetDirtyCheck(){presetBarSync();}
function presetSaveMenu(e){const T=titleEditing(), n=window._activePreset&&presetEngine(window._activePreset)&&isTitlePreset(window._activePreset)===T?window._activePreset:null, k=n&&presetKind(n), ch=!!n&&presetDirty(n), nh=String(n||"").replace(/&/g,"&amp;").replace(/</g,"&lt;");
  ctxMenu(e,[{head:n?"«"+n.replace(/^title\s*-\s*/i,"")+"»"+(ch?" · changed":" · no changes"):(T?"This title's look":"This look")},
    {label:"★ Save as a new preset…",title:"The one you started from stays as it is",on:()=>savePresetMine(n||(T?"Title - My title":"My preset"),!n)},
    ch&&k==="custom"?{label:"💾 Save into «"+nh+"»",on:()=>savePresetChanges(n)}:null,
    ch&&k!=="custom"&&IS_MAINTAINER?{label:"⭱ Update «"+nh+"» for everyone",title:"The team gets it after Push and an update",on:()=>savePresetChanges(n)}:null,
    ch?{label:"↺ Back to the saved look",on:()=>presetReset(n)}:null]);}
function presetReset(name){const e=presetEngine(name); if(!e)return; writeControls(fromEngineStyle(e)); if(typeof saveLastStyle==="function")saveLastStyle();
  if(typeof invalidateLayout==="function")invalidateLayout(); scheduleExact(); presetDirtyCheck(); setStatus("«"+name+"»: back to the saved look.","ok");}
function savePresetMine(name,fresh){let nm=(prompt("Name of your preset ★:",fresh?name:name+" (mine)")||"").trim(); if(nm&&titleEditing()&&!isTitlePreset(nm))nm="Title - "+nm; if(nm)return presetWrite(nm,"/api/styles",name===nm?presetKind(name):"custom");}
async function savePresetChanges(name){
  if(!name)return; const k=presetKind(name);
  if(k==="custom")return presetWrite(name,"/api/styles",k);
  if(!IS_MAINTAINER)return savePresetMine(name);
  if(!confirm("Update the STANDARD preset «"+name+"» for everyone? The team gets it after Commit + Push."
    +(_shadowed.has(name)?"\n\nThere is also a ★ preset with this name, it hides the standard one. It will move to ~/.assembler/styles_trash.":"")))return;
  return presetWrite(name,"/api/styles/official","official");
}
async function presetWrite(nm,url,k){
  try{const r=await fetch(API+url,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({name:nm,style:toEngineStyle(readPanel())})});
    const d=await r.json().catch(()=>({})); if(!r.ok)throw new Error(d.detail||"save failed"); await loadSavedStyles();
    const real=String(d.saved||nm).replace(/\.json$/i,""), card=[...document.querySelectorAll(".preset")].find(x=>x.dataset.pname===real); if(card)markPreset(card);
    _effCache={k:"",t:0,v:null}; if(typeof invalidateLayout==="function")invalidateLayout(); scheduleExact(); presetDirtyCheck();
    setStatus("💾 «"+real+"» updated"+(k==="official"?" for everyone: now Commit + Push.":". Captions and voices with this preset changed too."),"ok");
  }catch(e){setStatus("Save: "+e.message,"err");}
}
function applyPreset(name){const p={...PRESETS[name]};delete p.fontFamily;/* keep chosen font */["shadowOn","plateOn","kpOn","karaokeOn"].forEach(id=>{$(id).checked=false;});writeControls(p);}
// inverse of toEngineStyle: engine JSON -> UI controls (so a loaded style fills the editor)
function fromEngineStyle(e){
  const hx=a=>a?("#"+[a[0],a[1],a[2]].map(n=>(+n).toString(16).padStart(2,"0")).join("")):"#000000";
  const g=(o,k,d)=>(o&&o[k]!=null)?o[k]:d;
  const st=e.stroke||{},so=e.stroke_outer||{},sh=e.shadow||{},pl=e.plate||{},ka=e.karaoke||{},kp=e.karaoke_plate||{},gr=e.gradient||{};
  return {capCol:e.cap_col||"center",capX:(e.cap_x!=null?Math.round(+e.cap_x*100):({left:17,center:50,right:83}[e.cap_col]||50)),fontFamily:(e.font_name||"Poppins-Bold.ttf").replace(/\.(ttf|otf)$/i,""),fontSize:+e.font_size||80,textColor:hx(e.text_color),
    textCase:(e.text_case===""||e.text_case==null)?"none":e.text_case,wrapMode:e.wrap_mode||"chars",maxChars:(e.wrap_mode==="words")?(+e.words_per_line||3):(+e.max_chars_per_line||15),
    maxLines:+e.max_lines||(e.force_single_line?1:2),marginBottom:+e.margin_bottom||320,lineSpacing:+g(e,"line_spacing",10),boxOffsetY:+g(e,"box_offset_y",0),punct:punctMode(e.punctuation),
    strokeW:+g(st,"width",0),strokeColor:hx(st.color),strokeOuterW:+g(so,"width",0),strokeOuterColor:hx(so.color),
    shadowOn:!!sh.enabled,shX:+g(sh,"offset_x",0),shY:+g(sh,"offset_y",8),shBlur:+g(sh,"glow_blur",0),shColor:hx(sh.color),
    shadow2On:!!(e.shadow2&&e.shadow2.enabled),sh2X:+g(e.shadow2||{},"offset_x",0),sh2Y:+g(e.shadow2||{},"offset_y",4),sh2Blur:+g(e.shadow2||{},"glow_blur",0),sh2Color:hx((e.shadow2&&e.shadow2.color)||[0,0,0,255]),
    strokeOn:(e.stroke_on!==false),
    plateShadowOn:!!(e.plate_shadow&&e.plate_shadow.enabled),pshX:+g(e.plate_shadow||{},"offset_x",0),pshY:+g(e.plate_shadow||{},"offset_y",8),pshBlur:+g(e.plate_shadow||{},"glow_blur",0),pshColor:hx((e.plate_shadow&&e.plate_shadow.color)||[0,0,0,255]),
    plateOn:!!pl.enabled,plateLine:!!pl.per_line,plateFull:!!pl.full_width,plateShape:pl.shape||"rect",platePart:pl.part||"all",plateColor2:hx(pl.color2||[226,51,42,255]),chatSide:pl.side||"",textAlign:e.text_align||"center",line2On:!!e.line2_color,line2Color:hx(e.line2_color||[255,208,138,255]),keyAuto:e.auto_accent||"",blendMode:e.blend||"",plateColor:hx(pl.color),plateAlpha:(pl.color&&pl.color[3]!=null)?pl.color[3]:160,platePadX:+g(pl,"pad_x",30),platePadY:+g(pl,"pad_y",15),plateRadius:+g(pl,"border_radius",15),
    karaokeOn:!!ka.enabled,karaokeColor:hx(ka.active_color),karaokeScope:ka.scope||"word",karaokeFont:ka.font_name||"",accentColor:hx((e.accent&&e.accent.color)||[255,90,44,255]),...accentFromEngine(e.accent||{},hx),
    accentsX:(e.accents||[]).filter(a=>a&&a.id&&a.id!=="a1").map(a=>({id:a.id,name:a.name||"",accentColor:hx(a.color||[255,90,44,255]),...accentFromEngine(a,hx)})),
    palette:(e.palette||[]).map(p=>({id:p.id,name:p.name||"",color:hx(p.color),stroke:p.stroke?hx(p.stroke):null})),charsOn:e.palette_on!==false,...lyrFromEngine(e.lyrics,hx),kpOn:!!kp.enabled,kpColor:hx(kp.color),kpPadX:+g(kp,"pad_x",14),kpPadY:+g(kp,"pad_y",6),kpRadius:+g(kp,"border_radius",10),
    gradC0:hx((gr.colors&&gr.colors[0])||[255,90,44,255]),gradC1:hx((gr.colors&&gr.colors[1])||[255,212,0,255]),gradDir:gr.direction||"vertical",gradText:!!gr.on_text,gradActive:!!gr.on_active,gradPlate:!!gr.on_plate,
    scrimOn:!!(e.scrim&&e.scrim.enabled),scrimColor:hx((e.scrim&&e.scrim.color)||[0,0,0,150]),scrimAlpha:(e.scrim&&e.scrim.color&&e.scrim.color[3]!=null)?e.scrim.color[3]:150,scrimFeather:+g(e.scrim||{},"feather",70),scrimFade:+g(e.scrim||{},"fade",0.25),
    animType:(e.animation&&e.animation.type)||"none",animSpeed:+g(e.animation||{},"speed",0.25),animStrength:+g(e.animation||{},"strength",1),animCursor:(e.animation||{}).cursor!==false,cutFinish:$("cutFinish").checked,
    animIn:(e.animation&&e.animation.in)||"none",animOut:(e.animation&&e.animation.out)||"none",animIO:+g(e.animation||{},"io",0.2),animFps:+g(e.animation||{},"fps",0)||0,holdLast:!!e.hold_last};
}
// mini "Aa" sample CSS derived from an engine style
function styleSampleCSS(e){
  const rgb=a=>"rgb("+a[0]+","+a[1]+","+a[2]+")";let css="color:"+(e.text_color?rgb(e.text_color):"#fff")+";";
  if(e.stroke_outer&&e.stroke_outer.width>0)css+="-webkit-text-stroke:"+Math.min(2,e.stroke_outer.width/5)+"px "+rgb(e.stroke_outer.color)+";";
  if(e.plate&&e.plate.enabled&&e.plate.color)css+="background:rgba("+e.plate.color[0]+","+e.plate.color[1]+","+e.plate.color[2]+","+((e.plate.color[3]||160)/255).toFixed(2)+");padding:1px 6px;border-radius:5px;";
  if(e.shadow&&e.shadow.enabled&&e.shadow.glow_blur>0)css+="text-shadow:0 0 "+Math.min(10,e.shadow.glow_blur/3)+"px "+rgb(e.shadow.color)+";";
  if(e.karaoke&&e.karaoke.enabled&&e.karaoke.active_color)css+="color:"+rgb(e.karaoke.active_color)+";";
  return css;
}
// what a preset card is: "custom" (★ team / your own) · "official" (shipped in styles/) · "builtin" (baked into the app)
const _hiddenPresets=(()=>{try{return new Set(JSON.parse(localStorage.getItem("cs_hidePresets")||"[]"));}catch(_){return new Set();}})();
function _saveHidden(){try{localStorage.setItem("cs_hidePresets",JSON.stringify([..._hiddenPresets]));}catch(_){}}
function presetKind(name){if(savedStyles[name])return (officialNames&&officialNames.has(name))?"official":"custom"; return "builtin";}
async function renamePreset(name){
  const nn=(prompt("New name for «"+name+"»:",name)||"").trim(); if(!nn||nn===name)return;
  const e=savedStyles[name]; if(!e)return;
  try{let r=await fetch(API+"/api/styles",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({name:nn,style:e})});
    if(!r.ok)throw new Error("save failed");
    await fetch(API+"/api/styles/"+encodeURIComponent(name),{method:"DELETE"});
    setStatus("Preset «"+name+"» → «"+nn+"».","ok"); await loadSavedStyles();
  }catch(er){setStatus("Rename: "+er.message,"err");}}
async function duplicatePreset(name){
  const e=savedStyles[name]||(typeof BUILTIN_STYLES!=="undefined"&&BUILTIN_STYLES[name]); if(!e)return;
  const nn=(prompt("Copy name:",name+" copy")||"").trim(); if(!nn)return;
  try{const r=await fetch(API+"/api/styles",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({name:nn,style:e})});
    if(!r.ok)throw new Error("save failed"); setStatus("Copy of «"+nn+"» saved ★.","ok"); await loadSavedStyles();
  }catch(er){setStatus("Duplicate: "+er.message,"err");}}
async function deletePresetAny(name){
  const k=presetKind(name);
  if(k==="builtin"){_hiddenPresets.add(name);_saveHidden();renderPresetRail();setStatus("Preset «"+name+"» hidden (built-in). To restore — «show hidden» below presets.","ok");return;}
  if(k==="official"){
    if(!IS_MAINTAINER){setStatus("«"+name+"» — standard team preset, it can only be hidden.","");_hiddenPresets.add(name);_saveHidden();renderPresetRail();return;}
    if(!confirm("Delete STANDARD preset «"+name+"» from the repository (styles/)? After Commit + Push it will disappear for the whole team."))return;
    try{const r=await fetch(API+"/api/styles/official/"+encodeURIComponent(name),{method:"DELETE"});const d=await r.json();
      if(!r.ok)throw new Error(d.detail||"failed"); setStatus("Default preset «"+name+"» deleted from styles/ — now Commit + Push in GitHub Desktop.","ok"); await loadSavedStyles();
    }catch(er){setStatus("Delete: "+er.message,"err");}
    return;}
  return deleteStyle(name);
}
async function exportMrtech(name,clean){
  const e=(savedStyles&&savedStyles[name])||((typeof BUILTIN_STYLES!=="undefined"&&BUILTIN_STYLES)||{})[name]||(PRESETS[name]?toEngineStyle({...readControls(),...PRESETS[name]}):null);
  if(!e){setStatus("MRTech: style not found «"+name+"».","err");return;}
  try{const r=await fetch(API+"/api/styles/mrtech",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({style:e,name,clean:!!clean})});
    const d=await r.json(); if(!r.ok)throw new Error(apiErr(r,d,"export failed"));
    const a=document.createElement("a"); a.href=URL.createObjectURL(new Blob([JSON.stringify(d,null,2)],{type:"application/json"}));
    a.download=String(name).replace(/[^\w.\- ]+/g,"_").trim()+(clean?"_mrtech.json":"_mrtech_full.json"); document.body.appendChild(a); a.click(); a.remove();
    setStatus("⬇ «"+name+"» in MRTech format — in Downloads.","ok");
  }catch(err){setStatus("MRTech: "+err.message,"err");}
}
function presetMenu(ev,name){
  const k=presetKind(name);
  ctxMenu(ev,[{head:name+(k==="custom"?" · ★ custom":k==="official"?" · default":" · built-in")},
    {label:"✓ Apply",on:()=>{const c=[...document.querySelectorAll("#presets .preset")].find(x=>x.dataset.pname===name);if(c)c.click();}},
    k==="custom"?{label:"✎ Rename…",on:()=>renamePreset(name)}:null,
    {label:"💾 Save current settings here",title:"Save the current Style panel settings to this preset",on:()=>savePresetChanges(name)},
    {label:"⧉ Duplicate…",title:"Copy as your preset ★ — then you can edit it",on:()=>duplicatePreset(name)},
    {label:"⬇ MRTech JSON",title:"Only their 13 fields — works in their renderer as is",on:()=>exportMrtech(name,true)},
    {label:"⬇ MRTech JSON + our fields",title:"Their 13 fields + x_assembler block (case, lines, boxes, double outline, shadows, karaoke) — see CAPTION_SPEC.md",on:()=>exportMrtech(name,false)},
    "-",
    {label:k==="builtin"||(k==="official"&&!IS_MAINTAINER)?"🙈 Hide":"✕ Delete",on:()=>deletePresetAny(name)}]);
}
function presetCard(label,sampleCSS,custom,onClick){
  const b=document.createElement("div");b.className="preset";b.title=label+(custom?" (custom — edited, ✕ delete)":"");b.style.position="relative";
  b.innerHTML="<div class='pv'><span style='"+sampleCSS+"'>Aa</span></div><div class='pn'>"+(custom?"★ ":"")+label+"</div>";
  // a preset is applied by writing the controls (no input event) → the exact frame and the
  // caption layout must be refreshed here, or the preview kept the old style until ✓ exact was re-toggled
  b.onclick=()=>{onClick();markPreset(b);if(typeof saveLastStyle==="function")saveLastStyle();
    if(typeof invalidateLayout==="function")invalidateLayout();if(typeof scheduleExact==="function")scheduleExact();};
  b.dataset.pname=label;
  if(typeof spNew==="function"&&(spNew("cap",label)||spNew("cap","Title - "+label)))b.insertAdjacentHTML("beforeend","<em class='spnew'>NEW</em>");   // 2.35.0
  const kind=presetKind(label);
  // ✕ on every card you may remove: your / team presets; shipped ones in the maintainer's repo clone;
  // built-ins can only be HIDDEN (they're part of the app). Right-click = the full menu.
  {const x=document.createElement("button");x.className="presetdel";
    const del=(kind==="custom")||(kind==="official"&&IS_MAINTAINER);
    x.textContent=del?"✕":"🙈"; x.title=del?"Delete preset":"Hide preset (restore via «show hidden»)";
    x.onclick=(e)=>{e.stopPropagation();deletePresetAny(label);};b.appendChild(x);}
  b.addEventListener("contextmenu",e=>presetMenu(e,label));
  return b;
}
async function deleteStyle(name){
  if(!confirm("Delete preset «"+name+"»?"))return;
  try{const r=await fetch(API+"/api/styles/"+encodeURIComponent(name),{method:"DELETE"});
    if(!r.ok)throw new Error("failed");setStatus("Preset deleted: "+name,"ok");await loadSavedStyles();
  }catch(e){setStatus("Delete failed: "+e.message,"err");}
}
function isTitlePreset(n){return /^title\s*-/i.test(String(n||""));}
/* ▤ 2.22.8 · Style → ▤ Title: its own section (like ⚡ Kinetic). Editing a caption-title → its presets; captions selected → make them a
   title; nothing → how to start. The old title in Extras stays until free text + Macro templates move here. */
function titleEditing(){return !!(typeof _sentEdit!=="undefined"&&_sentEdit&&_sentEdit.cap&&typeof capIsTitle==="function"&&typeof _caps!=="undefined"&&capIsTitle(_caps[_sentEdit.k]));}
function renderTitleGroup(){const B=$("titleStBody"); if(!B)return; B.innerHTML="";
  const tEd=titleEditing(), ks=(typeof capPoolKeys==="function")?capPoolKeys():[];
  const sum=$("grpTitleSt")&&$("grpTitleSt").querySelector(".tstate"); if(sum)sum.textContent=tEd?"editing":"";
  if(!tEd){const h=document.createElement("div"); h.className="hint keep";
    h.innerHTML=ks.length?("Make the selected caption"+(ks.length>1?"s ONE title":" a title")+" — all its words at once, styled here."):"A title = a caption (or several) shown all at once, styled here. Select a caption in <b>Captions</b>, then ▤ Title.";
    B.appendChild(h);
    if(ks.length){const b=document.createElement("button"); b.type="button"; b.className="tstMake"; b.textContent="▤ Title · "+(ks.length>1?"these "+ks.length+" as one":"this caption");
      b.onclick=()=>{if(typeof capTitleMany==="function")capTitleMany(ks,true);}; B.appendChild(b);}
    return;}
  const h=document.createElement("div"); h.className="hint keep"; h.textContent="Two fonts: mark the second font's words as ✦ accent (Alt + right-click a word on the frame — its whole line). Lines: Shift+Enter / Shift+Backspace in Captions.";
  B.appendChild(h);
  const g=document.createElement("div"); g.className="presets tstGrid";
  Object.keys(savedStyles||{}).filter(isTitlePreset).sort().forEach(name=>{if(_hiddenPresets.has(name))return; const e=savedStyles[name];
    const c=presetCard(name.replace(/^title\s*-\s*/i,""),styleSampleCSS(e),!officialNames.has(name),()=>writeControls(fromEngineStyle(e))); c.dataset.pname=name;
    /* the card shows the PAIR: «Aa» in the base font + «Aa» in the accent's font and colour */
    const pv=c.querySelector(".pv span"), fam=f=>String(f||"").replace(/\.(ttf|otf|ttc)$/i,""), A=e.accent||{};
    if(pv&&e.font_name){registerServerFont(e.font_name); pv.style.fontFamily="'"+fam(e.font_name)+"'"; pv.textContent=e.text_case==="uppercase"?"AA":"Aa";}
    if(pv&&A.font_name){registerServerFont(A.font_name); const sp=document.createElement("span"); sp.textContent="Aa";
      sp.style.cssText="margin-left:7px;font-family:'"+fam(A.font_name)+"';color:"+(A.color?"rgb("+A.color.slice(0,3).join(",")+")":"#fff"); pv.after(sp);}
    g.appendChild(c);});
  B.appendChild(g);
  const off=document.createElement("button"); off.type="button"; off.className="tstOff"; off.textContent="Aa Caption again · word by word";
  off.onclick=()=>{const k=_sentEdit&&_sentEdit.k; if(k==null)return; if(typeof sentEditDone==="function")sentEditDone(); if(typeof capTitleSet==="function")capTitleSet(k,false); renderTitleGroup();};
  B.appendChild(off);}
function renderPresetRail(){
  const pw=$("presets");if(!pw)return;pw.innerHTML="";
  const shown=new Set();
  /* 2.22.8: «Title - …» presets live in Style → ▤ Title only; this list is captions only (Val: «тайтл – це тайтл, титри – це титри») */
  const isTP=isTitlePreset;
  // Folder presets first (styles/ official + Drive/local customs) — a same-named folder preset WINS.
  Object.keys(savedStyles).forEach(name=>{shown.add(name);if(isTP(name)||_hiddenPresets.has(name))return;const e=savedStyles[name];const isOff=officialNames.has(name);pw.appendChild(presetCard(name,styleSampleCSS(e),!isOff,()=>writeControls(fromEngineStyle(e))));});   // official (shipped) → no ★; team customs → ★ + ✕
  // Built-in baseline (baked into the app JS) fills any names the folders didn't deliver — guaranteed for EVERYONE, no ★.
  Object.keys(BUILTIN_STYLES).forEach(name=>{if(shown.has(name)||_hiddenPresets.has(name))return;const e=BUILTIN_STYLES[name];pw.appendChild(presetCard(name,styleSampleCSS(e),false,()=>writeControls(fromEngineStyle(e))));});
  if(_hiddenPresets.size){const sh=document.createElement("div");sh.className="hint";sh.style.cssText="grid-column:1/-1;cursor:pointer;text-decoration:underline dotted;text-align:center";
    sh.textContent="show hidden ("+_hiddenPresets.size+")";sh.onclick=()=>{_hiddenPresets.clear();_saveHidden();renderPresetRail();};pw.appendChild(sh);}
  const act=document.createElement("div");act.style.cssText="display:flex;flex-wrap:wrap;gap:6px;margin-top:8px";
  act.innerHTML="<button id='railSave' style='flex:1;font-size:11px;padding:6px 4px'>＋ Save</button>"+
    "<button id='railImport' style='flex:1;font-size:11px;padding:6px 4px' title='Load someone’s style file (.json)'>⤴ Import</button>"+
    "<button id='railExport' style='flex:1;font-size:11px;padding:6px 4px' title='Export current style to .json — to send to a colleague'>⤓ Export</button>"+
    // 'Save as app default' only makes sense in the maintainer's repo clone — hidden everywhere else
    (IS_MAINTAINER?"<button id='railBase' style='flex:1 1 100%;font-size:11px;padding:6px 4px' title='Save the current look as a BASE preset (in styles/): ships with every update and every .app build. Then Commit + Push in GitHub Desktop.'>⭳ Save as app default (base)</button>":"");
  // outside the scrolling rail: inside it, Save/Import/Export were the first thing clipped
  const rail=$("presetRail");let holder=$("railActs");
  if(rail&&!holder){holder=document.createElement("div");holder.id="railActs";rail.after(holder);}
  if(holder){holder.innerHTML="";holder.appendChild(act);}else pw.appendChild(act);
  $("railSave").onclick=saveCurrentStyle;$("railImport").onclick=()=>$("styleFileInput").click();
  $("railExport").onclick=exportCurrentStyle;
  if($("railBase"))$("railBase").onclick=saveAsDefault;
}
// Export the current editor style to a .json file the designer can send to a teammate (who Imports it).
function exportCurrentStyle(){
  const name=(prompt("Style file name:","my_style")||"").trim()||"my_style";
  const cfg=toEngineStyle(readControls());
  const blob=new Blob([JSON.stringify(cfg,null,2)],{type:"application/json"});
  const a=document.createElement("a");a.href=URL.createObjectURL(blob);a.download=name.replace(/\.json$/i,"")+".json";
  document.body.appendChild(a);a.click();a.remove();
  setStatus("Style exported: "+a.download+" — you can send it to a colleague, they’ll open it via ⤴ Import.","ok");
}
async function loadSavedStyles(){
  try{const d=await(await fetch(API+"/api/styles")).json();const names=d.styles||[];savedStyles={};officialNames=new Set(d.official||[]); _shadowed=new Set(d.shadowed||[]);
    await Promise.all(names.map(async n=>{try{savedStyles[n]=await(await fetch(API+"/api/styles/"+encodeURIComponent(n))).json();}catch(e){}}));
  }catch(e){}
  renderPresetRail(); renderTitleGroup();
  if(!window._activePreset&&!_sentEdit){const same=()=>{if(window._activePreset||_sentEdit)return; const n=Object.keys(savedStyles).find(x=>!isTitlePreset(x)&&!presetDirty(x)), c=n&&[...document.querySelectorAll("#presets .preset")].find(x=>x.dataset.pname===n); if(c)markPreset(c);}; same(); setTimeout(same,2500);}   // the last look IS a preset → the bar says which
  if(typeof renderVoices==="function"){_effCache.k=null;renderVoices();}   // a new / imported preset shows up in 🗣 Voices at once
}
async function saveCurrentStyle(){
  const name=(prompt("Name the style (e.g. brand_bold):")||"").trim();if(!name)return;
  try{const r=await fetch(API+"/api/styles",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({name,style:toEngineStyle(readControls())})});
    if(!r.ok)throw new Error((await r.json()).detail||"failed");setStatus("Style saved: "+name,"ok");await loadSavedStyles();
  }catch(e){setStatus("Save failed: "+e.message,"err");}
}
// Save the current look into the SHIPPED defaults (repo styles/) so it becomes a permanent base
// preset — survives every update and repackage. Then the maintainer Commits + Pushes it.
async function saveAsDefault(){
  const name=(prompt("Base preset name (ships with updates and in the .app build):","")||"").trim();if(!name)return;
  try{const r=await fetch(API+"/api/styles/official",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({name,style:toEngineStyle(readControls())})});
    const d=await r.json();if(!r.ok)throw new Error(d.detail||"failed");
    setStatus("Saved to base → styles/"+d.saved+". Now Commit + Push in GitHub Desktop to make it permanent.","ok");
    await loadSavedStyles();
  }catch(e){setStatus("Save-as-default failed: "+e.message,"err");}
}
renderPresetRail();
$("saveStyleBtn2").onclick=presetSaveMenu;
$("styleFileInput").onchange=e=>{const f=e.target.files[0];if(!f)return;const rd=new FileReader();
  rd.onload=()=>{try{const eng=JSON.parse(rd.result);writeControls(fromEngineStyle(eng));markPreset(null);setStatus("Style imported. Click ＋ Save to add it to the library.","ok");}catch(err){setStatus("Bad style JSON: "+err.message,"err");}};
  rd.readAsText(f);e.target.value="";};

// case segmented control (buttons instead of dropdown)
// Punctuation: "off" · "qe" (? ! stay — default) · "all". Old presets stored a bool: true = all, false = qe.
// ---------- ✦ Accent: its own look inside the caption (engine key "accent") ----------
const ACC_DEF={accGrad:false,accFont:"",accItalic:false,accScale:100,accTracking:0,accLineGap:0,accCase:"",accStroke:"inherit",accStrokeW:6,accStrokeColor:"#000000",
  accShadow:"inherit",accShX:0,accShY:6,accShBlur:0,accShColor:"#000000",accPlateOn:false,accPlateColor:"#ffffff",accPlatePadX:14,accPlatePadY:6,accPlateRadius:10,accMotion:"",accMotion2:"",accMotionAmt:100,accMotionSpeed:100,accMotionFps:0,accMotionLoop:true,
  accColorOn:true,accUlOn:false,accUlSame:true,accUlColor:"#ffffff",accUlTh:8,accUlOff:10,accPen:"#ffe14d"};
function readAccent(){const o={};Object.keys(ACC_DEF).forEach(k=>{const e=$(k),d=ACC_DEF[k];
  o[k]=!e?d:(e.type==="checkbox"?e.checked:(typeof d==="number"?+e.value:e.value));});return o;}
function accentToEngine(s,arr){const g=(k)=>(s[k]!=null?s[k]:ACC_DEF[k]);
  return {color:arr(s.accentColor||"#ff5a2c"),gradient:!!g("accGrad"),font_name:g("accFont")||"",italic:!!g("accItalic"),scale:(+g("accScale")||100)/100,tracking:+g("accTracking")||0,line_gap:+g("accLineGap")||0,
    case:g("accCase")||"",stroke:{mode:g("accStroke"),width:+g("accStrokeW"),color:arr(g("accStrokeColor"))},
    shadow:{mode:g("accShadow"),offset_x:+g("accShX"),offset_y:+g("accShY"),glow_blur:+g("accShBlur"),color:arr(g("accShColor"))},
    plate:{enabled:!!g("accPlateOn"),color:arr(g("accPlateColor")),pad_x:+g("accPlatePadX"),pad_y:+g("accPlatePadY"),border_radius:+g("accPlateRadius")},
    motion:g("accMotion")||"",motion2:g("accMotion2")||"",motion_amt:(+g("accMotionAmt")||100)/100,motion_speed:(+g("accMotionSpeed")||100)/100,motion_fps:+g("accMotionFps")||0,motion_once:g("accMotionLoop")===false,
    keep_color:g("accColorOn")===false,underline:{enabled:!!g("accUlOn"),same:g("accUlSame")!==false,color:arr(g("accUlColor")),thickness:+g("accUlTh"),offset:+g("accUlOff")},...(g("accMotion2")==="circle"?{pen:arr(g("accPen")||"#ffe14d")}:{})};}
function accentFromEngine(a,hx){const st=a.stroke||{},sh=a.shadow||{},pl=a.plate||{},n=(v,d)=>(v==null?d:+v);
  return {accGrad:!!a.gradient,accFont:a.font_name||"",accItalic:!!a.italic,accScale:Math.round(n(a.scale,1)*100),accTracking:n(a.tracking,0),accLineGap:n(a.line_gap,0),accCase:a.case||"",
    accStroke:st.mode||"inherit",accStrokeW:n(st.width,6),accStrokeColor:hx(st.color||[0,0,0,255]),
    accShadow:sh.mode||"inherit",accShX:n(sh.offset_x,0),accShY:n(sh.offset_y,6),accShBlur:n(sh.glow_blur,0),accShColor:hx(sh.color||[0,0,0,255]),
    accPlateOn:!!pl.enabled,accPlateColor:hx(pl.color||[255,255,255,255]),accPlatePadX:n(pl.pad_x,14),accPlatePadY:n(pl.pad_y,6),accPlateRadius:n(pl.border_radius,10),
    accMotion:(["marker","pulse","glow","flicker","circle"].includes(a.motion)?"":(a.motion||"")),accMotion2:a.motion2||(["marker","pulse","glow","flicker","circle"].includes(a.motion)?a.motion:""),accMotionAmt:Math.round(n(a.motion_amt,1)*100),accMotionSpeed:Math.round(n(a.motion_speed,1)*100),accMotionFps:n(a.motion_fps,0),accMotionLoop:!a.motion_once,
    accColorOn:!a.keep_color,accUlOn:!!(a.underline&&a.underline.enabled),accUlSame:!(a.underline&&a.underline.same===false),accUlColor:hx((a.underline&&a.underline.color)||[255,255,255,255]),
    accUlTh:n(a.underline&&a.underline.thickness,8),accUlOff:n(a.underline&&a.underline.offset,10),accPen:hx(a.pen||[255,225,77,255])};}
function fillAccFont(){const src=$("fontSelect"); if(!src)return; ["accFont","karaokeFont"].forEach(id=>{const sel=$(id); if(!sel)return; const cur=sel.value||sel.dataset.want||"";   /* want: a value written before the list existed */   /* 2.22: + the karaoke line's font */
  if(sel.options.length<2&&src.options.length>1){sel.innerHTML="<option value=''>as caption</option>"+src.innerHTML;}
  if([...sel.options].some(o=>o.value===cur))sel.value=cur;});}
function accUiSync(){
  const v=k=>$(k)?($(k).type==="checkbox"?$(k).checked:$(k).value):"";
  document.querySelectorAll(".accOwnStroke").forEach(r=>r.style.display=v("accStroke")==="own"?"":"none");
  document.querySelectorAll(".accOwnShadow").forEach(r=>r.style.display=v("accShadow")==="own"?"":"none");
  document.querySelectorAll(".accPlate").forEach(r=>r.style.display=v("accPlateOn")?"":"none");
  document.querySelectorAll(".accMotionRow").forEach(r=>r.style.display=(v("accMotion")||v("accMotion2"))?"":"none");
  document.querySelectorAll(".accUl").forEach(r=>r.style.display=v("accUlOn")?"":"none");
  ["Hero","Mid"].forEach(k=>document.querySelectorAll(".lyr"+k+"FxRow").forEach(r=>r.style.display=(v("lyr"+k+"Fx")||v("lyr"+k+"Fx2"))?"":"none"));
  {const c=$("accentColor"); if(c){c.style.opacity=v("accColorOn")?"":"0.3"; c.disabled=!v("accColorOn");} const u=$("accUlColor"); if(u){u.style.display=v("accUlSame")?"none":"";}}
  if($("accCaseSeg"))$("accCaseSeg").querySelectorAll("button").forEach(b=>b.classList.toggle("active",b.dataset.v===(v("accCase")||"")));
  const f=v("accFont"); if(f&&typeof registerServerFont==="function")registerServerFont(f);
  {const kf=v("karaokeFont"); if(kf&&typeof registerServerFont==="function")registerServerFont(kf); document.querySelectorAll(".kLineRow").forEach(r=>r.style.display=v("karaokeScope")==="line"?"":"none");}
}
function fillAccFrom(){const sel=$("accFrom"); if(!sel)return;
  sel.innerHTML="<option value=''>— preset —</option>"+presetNames().map(n=>"<option>"+String(n).replace(/</g,"&lt;")+"</option>").join("");}
// borrow the LOOK of a preset (font, colours, stroke, shadow, plate) — not its size / position / case
function accentFrom(name){
  const e=(savedStyles&&savedStyles[name])||((typeof BUILTIN_STYLES!=="undefined"&&BUILTIN_STYLES)||{})[name]; if(!e)return;
  const hx=a=>a?("#"+[a[0],a[1],a[2]].map(n=>(+n).toString(16).padStart(2,"0")).join("")):"#000000";
  const st=e.stroke||{},sh=e.shadow||{},pl=e.plate||{},kp=e.karaoke_plate||{},gr=e.gradient||{};
  const plate=(kp.enabled?kp:(pl.enabled?pl:null));
  const set=(id,v)=>{const el=$(id); if(!el)return; if(el.type==="checkbox")el.checked=!!v; else el.value=v; const l=$(id+"V"); if(l)l.textContent=v;};
  set("accentColor",hx(e.text_color||[255,255,255,255])); set("accGrad",!!gr.on_text);
  fillAccFont(); set("accFont",e.font_name||""); 
  const sw=(e.stroke_on===false)?0:(+st.width||0);
  set("accStroke",sw>0?"own":"none"); set("accStrokeW",sw); set("accStrokeColor",hx(st.color||[0,0,0,255]));
  set("accShadow",sh.enabled?"own":"none"); set("accShX",+sh.offset_x||0); set("accShY",+(sh.offset_y??6)); set("accShBlur",+sh.glow_blur||0); set("accShColor",hx(sh.color||[0,0,0,255]));
  set("accPlateOn",!!plate); if(plate){set("accPlateColor",hx(plate.color)); set("accPlatePadX",+(plate.pad_x??14)); set("accPlatePadY",+(plate.pad_y??6)); set("accPlateRadius",+(plate.border_radius??10));}
  accUiSync(); saveLastStyle(); if(typeof invalidateLayout==="function")invalidateLayout(); scheduleExact();
  setStatus("✦ Accent took its look from «"+name+"» (font, colors, outline, shadow, box). Caption size and position unchanged.","ok");
}
// ✦ several accents: tab «1» = the main accent (ctrl acc* fields), «2», «3»… live in #accentsJson.
// The Accent controls always edit the ACTIVE tab; the others are kept aside.
let accTab="a1", accA1=null;
const ACC_KEYS=["accentColor",...Object.keys(ACC_DEF)];
const ACC_SEED=["#38bdf8","#4ade80","#f472b6","#facc15","#a78bfa"];
function accCtl(){const o={accentColor:$("accentColor")?$("accentColor").value:"#ff5a2c",...readAccent()};return o;}
function accSetCtl(o){const set=(id,v)=>{const el=$(id); if(!el||v==null)return; if(el.type==="checkbox")el.checked=!!v; else el.value=v; const l=$(id+"V"); if(l)l.textContent=v;};
  fillAccFont(); ACC_KEYS.forEach(k=>set(k,(o&&k in o)?o[k]:(k==="accentColor"?"#ff5a2c":ACC_DEF[k]))); accUiSync();}
function accExtras(){try{return JSON.parse(($("accentsJson")&&$("accentsJson").value)||"[]")||[];}catch(_){return [];}}
function accSaveExtras(X){if($("accentsJson"))$("accentsJson").value=JSON.stringify(X);}
function accMainRead(){return (accTab==="a1"||!accA1)?accCtl():{...accA1};}
function readAccentsX(){const X=accExtras(); if(accTab!=="a1"){const i=X.findIndex(a=>a.id===accTab); if(i>=0)X[i]={...X[i],...accCtl()};} return X;}
function accFlush(){if(accTab!=="a1")accSaveExtras(readAccentsX());}
function accBeforeWrite(s){ if(!("accentsX" in s)&&!ACC_KEYS.some(k=>k in s))return;
  accFlush(); if("accentsX" in s)accSaveExtras((s.accentsX||[]).map(a=>({...a})));
  if(accTab!=="a1"){ if(!ACC_KEYS.some(k=>k in s)&&accA1)accSetCtl(accA1); accTab="a1"; accA1=null; } }
function accList(){return [{id:"a1",name:"",accentColor:(accTab==="a1"?accCtl():(accA1||{})).accentColor||"#ff5a2c"},...readAccentsX()];}
function accName(a,i){return a.name||("Accent "+(i+1));}
function accSwitch(k){ if(k===accTab)return;
  if(accTab==="a1")accA1=accCtl(); else accFlush();
  accTab=k; accSetCtl(k==="a1"?accA1:(accExtras().find(a=>a.id===k)||{})); if(k==="a1")accA1=null; renderAccTabs();}
function accAdd(){const X=readAccentsX(); let n=2; while(X.some(a=>a.id==="a"+n))n++;
  const base=accTab==="a1"?accCtl():accA1||{};
  const a={...ACC_DEF,...base,id:"a"+n,name:"",accentColor:ACC_SEED[(n-2)%ACC_SEED.length]}; X.push(a); accSaveExtras(X); accSwitch(a.id); accChanged();}
function accDel(k){ if(k==="a1")return; const X=readAccentsX().filter(a=>a.id!==k);
  if(accTab===k){accTab="a1"; accSetCtl(accA1||{}); accA1=null;} accSaveExtras(X); renderAccTabs(); accChanged();
  setStatus("Accent removed. Its words now look like Accent 1.","ok");}
function accChanged(){ if(typeof invalidateLayout==="function")invalidateLayout(); if(typeof saveLastStyle==="function")saveLastStyle();
  if(typeof scheduleExact==="function")scheduleExact(); if(typeof presetDirtyCheck==="function")presetDirtyCheck();
  if(txtView==="caps"&&typeof renderCapsView==="function")renderCapsView(true);}
function renderAccTabs(){const T=$("accTabs"); if(!T)return; const L=accList();
  const esc=x=>String(x==null?"":x).replace(/&/g,"&amp;").replace(/"/g,"&quot;").replace(/</g,"&lt;");
  T.innerHTML=L.map((a,i)=>"<button type='button' class='acctab"+(a.id===accTab?" on":"")+"' data-at='"+a.id+"' title='Double-click to rename'>"
      +"<i style='background:"+esc(a.accentColor||"#ff5a2c")+"'></i>"+esc(accName(a,i))
      +(a.id!=="a1"&&a.id===accTab?"<b data-ad='"+a.id+"' title='Remove this accent'>✕</b>":"")+"</button>").join("")
    +"<button type='button' class='acctab add' id='accAddBtn' title='Another accent (own color, font, background)'>＋</button>";
  T.querySelectorAll("[data-at]").forEach(b=>{b.onclick=e=>{const d=e.target.closest("[data-ad]"); if(d){e.stopPropagation(); accDel(d.dataset.ad); return;} accSwitch(b.dataset.at);};
    b.ondblclick=()=>{const k=b.dataset.at; if(k==="a1")return; const X=readAccentsX(), a=X.find(q=>q.id===k); if(!a)return;
      const n=prompt("Accent name",a.name||""); if(n==null)return; a.name=n.trim(); accSaveExtras(X); renderAccTabs(); accChanged();};});
  $("accAddBtn").onclick=accAdd;}
(function wireAccent(){
  const g=$("grpAccent"); if(!g)return;
  g.addEventListener("toggle",()=>{if(g.open){fillAccFont();fillAccFrom();accUiSync();}});
  g.addEventListener("change",()=>{accUiSync(); if(typeof invalidateLayout==="function")invalidateLayout(); renderAccTabs();});
  g.addEventListener("input",e=>{if(e.target&&e.target.id==="accentColor")renderAccTabs();});
  renderAccTabs();
  if($("accCaseSeg"))$("accCaseSeg").querySelectorAll("button").forEach(b=>b.onclick=()=>{$("accCase").value=b.dataset.v;accUiSync();
    if(typeof invalidateLayout==="function")invalidateLayout(); saveLastStyle(); scheduleExact();});
  if($("accFrom"))$("accFrom").onchange=e=>{const n=e.target.value; e.target.value=""; if(n)accentFrom(n);};
  accUiSync();
})();
// ---------- 🎨 Video palette: paints for voices, captions, words (colour [+ stroke] only) ----------
const PAINT_SEED=["#ffffff","#38bdf8","#facc15","#f472b6","#4ade80","#fb923c"];
function readPalette(){try{return JSON.parse(($("paletteJson")&&$("paletteJson").value)||"[]")||[];}catch(_){return [];}}
function writePalette(p){if($("paletteJson"))$("paletteJson").value=JSON.stringify(p); renderPalette(); paletteChanged();}
function paletteChanged(){_effCache={k:"",t:0,v:null}; if(typeof saveLastStyle==="function")saveLastStyle();
  if(typeof invalidateLayout==="function")invalidateLayout(); if(typeof scheduleExact==="function")scheduleExact();
  if(typeof presetDirtyCheck==="function")presetDirtyCheck(); if(txtView==="caps"&&typeof renderCapsView==="function")renderCapsView(true);
  if(typeof renderVoices==="function")renderVoices();}
function newPaint(name){const P=readPalette(); const id="p"+Date.now().toString(36).slice(-5)+P.length;
  const p={id,name:name||("Character "+(P.length+1)),color:PAINT_SEED[P.length%PAINT_SEED.length],stroke:null}; P.push(p); writePalette(P); return p;}
function renderPalette(){
  const L=$("paletteList"); if(!L)return; const P=readPalette();
  const esc=x=>String(x==null?"":x).replace(/&/g,"&amp;").replace(/"/g,"&quot;").replace(/</g,"&lt;");
  L.innerHTML=P.length?P.map((p,i)=>"<div class='prow' data-pi='"+i+"'><input type='color' data-pc='"+i+"' value='"+esc(p.color)+"' title='Text color'>"
      +"<input type='text' data-pn='"+i+"' value='"+esc(p.name)+"' placeholder='e.g. Hero, Friend, Doctor'>"
      +"<label title='Own stroke for this character'><input type='checkbox' data-ps='"+i+"'"+(p.stroke?" checked":"")+">stroke</label>"
      +(p.stroke?"<input type='color' data-psc='"+i+"' value='"+esc(p.stroke)+"' title='Outline color'>":"")
      +"<button type='button' class='ghost' data-pd='"+i+"' title='Remove character (words return to the style color)'>✕</button></div>").join("")
    :"<div class='hint' style='margin:0 0 6px'>Empty for now. Add a character, e.g. «MC» white, «Friend» light blue.</div>";
  const upd=fn=>{const P2=readPalette(); fn(P2); if($("paletteJson"))$("paletteJson").value=JSON.stringify(P2); paletteChanged();};
  L.querySelectorAll("[data-pc]").forEach(e=>e.oninput=()=>upd(P2=>{P2[+e.dataset.pc].color=e.value;}));
  L.querySelectorAll("[data-pn]").forEach(e=>e.onchange=()=>upd(P2=>{P2[+e.dataset.pn].name=e.value.trim();}));
  L.querySelectorAll("[data-ps]").forEach(e=>e.onchange=()=>{upd(P2=>{P2[+e.dataset.ps].stroke=e.checked?"#000000":null;}); renderPalette();});
  L.querySelectorAll("[data-psc]").forEach(e=>e.oninput=()=>upd(P2=>{P2[+e.dataset.psc].stroke=e.value;}));
  L.querySelectorAll("[data-pd]").forEach(e=>e.onclick=()=>{const P2=readPalette(), id=P2[+e.dataset.pd].id; P2.splice(+e.dataset.pd,1);
    const ws=(realWords||[]).map(w=>{if(w.paint===id){const x={...w};delete x.paint;delete x.paintBy;return x;}return w;});
    if($("paletteJson"))$("paletteJson").value=JSON.stringify(P2); commitWords(ws); renderPalette(); paletteChanged();});
}
// assign: word (explicit) > caption > voice — a broader paint never overwrites a narrower one
const PAINT_RANK={voice:1,cap:2,word:3};
function paintWords(idx,id,by){
  if(by!=="voice")txtSnap("🎭 character");
  const ws=(realWords||[]).map(w=>({...w})); let n=0;
  idx.forEach(i=>{const w=ws[i]; if(!w)return;
    if(by!=="word"&&w.paintBy&&PAINT_RANK[w.paintBy]>PAINT_RANK[by])return;
    if(id){w.paint=id;w.paintBy=by;} else if(!w.paintBy||PAINT_RANK[w.paintBy]<=PAINT_RANK[by]){delete w.paint;delete w.paintBy;}
    n++;});
  commitWords(ws); return n;
}
function paintChips(onPick){   // the palette as a row of buttons (+ new, ⊘ none)
  const P=readPalette();
  return P.map(p=>"<button type='button' class='pchip' data-pick='"+p.id+"' title='"+String(p.name).replace(/'/g,"&#39;")+"'><i style='background:"+p.color+(p.stroke?";box-shadow:0 0 0 2px "+p.stroke:"")+"'></i>"+String(p.name||"").replace(/</g,"&lt;").slice(0,12)+"</button>").join("")
    +"<button type='button' class='pchip' data-pick='' title='No character (style color)'>⊘</button><button type='button' class='pchip' data-pick='+' title='New character'>＋</button>";
}
function wirePaintChips(root,apply){
  root.querySelectorAll("[data-pick]").forEach(b=>{b.onmousedown=e=>e.preventDefault(); b.onclick=e=>{e.stopPropagation();
    let id=b.dataset.pick; if(id==="+"){const nm=(prompt("Character name (e.g. MC, Friend):","")||"").trim(); if(!nm)return; id=newPaint(nm).id;}
    apply(id||null);};});
}
function charsOn(){return !$("charsOn")||$("charsOn").checked;}
(function wirePalette(){
  if($("paletteAdd"))$("paletteAdd").onclick=()=>newPaint();
  if($("charsOn"))$("charsOn").addEventListener("change",()=>{paletteChanged();
    setStatus(charsOn()?"🎭 Characters on.":"🎭 Characters off: all captions use the style color (assignments kept).","ok");});
  renderPalette();
})();
function punctMode(v){return (v===true||v==="true"||v==="all")?"all":(v==="off"?"off":"qe");}
function punctToEngine(v){v=punctMode(v);return v==="all"?true:(v==="off"?"off":false);}
function updatePunctSeg(){const v=punctMode($("punct").value);$("punctSeg").querySelectorAll("button").forEach(b=>b.classList.toggle("active",b.dataset.v===v));}
if($("punctSeg"))$("punctSeg").querySelectorAll("button").forEach(b=>b.onclick=()=>{$("punct").value=b.dataset.v;updatePunctSeg();
  $("punct").dispatchEvent(new Event("change",{bubbles:true}));
  if(typeof saveLastStyle==="function")saveLastStyle(); if(typeof scheduleExact==="function")scheduleExact();});
function updateCaseSeg(){const v=$("textCase").value;$("caseSeg").querySelectorAll("button").forEach(b=>b.classList.toggle("active",b.dataset.v===v));}
$("caseSeg").querySelectorAll("button").forEach(b=>b.onclick=()=>{$("textCase").value=b.dataset.v;updateCaseSeg();scheduleExact();});


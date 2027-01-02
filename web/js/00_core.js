const SUB=(window.CS_PROFILE==="sub");   // Sub_ profile: captions only (set by the server)
const $=id=>document.getElementById(id);
const API="";   // same origin
let ratio="9:16", customFontName=null, videoFile=null, fileId=null, realWords=null;
let _capRange=null, txtView="text", _wSel=-1, _wRng=null;   // _wRng = [from, to) word range for a phrase re-voice   // _wSel = the word the [ / ] tools act on   // Words-view: current caption range + active view (text|words)
let splitOn=false, editingSlot="A", styleB=null;
let variants={}, activeVar="en", enVideoUrl=null;   // language variants (en + dubbed)
let editPack=[], activeHook=-1, sharedCtrl=null;     // EDIT batch: pack of original hooks (each: {clip,videoUrl,words,ctrl,lang})
let editingHook=null, packMode="orig";               // packMode: "orig" = originals pack, "loc" = a localized pack opened from LOC
let _packFormats=new Set();                          // formats seen in the current pack → warn if mixed
let lastOutputs=[], lastRenderLang="en";             // most recent render (for library/assemble)
const DIMS={"9:16":[1080,1920],"1:1":[1080,1080],"16:9":[1920,1080]};
const STYLE_IDS=["blendMode","animCursor","cutFinish","animFps","animStrength","karaokeScope","karaokeFont","fontFamily","fontSize","textColor","textCase","chatSide","wrapMode","maxChars","maxLines","marginBottom","capCol","capX","lineSpacing","strokeW","strokeColor","strokeOuterW","strokeOuterColor","shadowOn","shX","shY","shBlur","shColor","shadow2On","sh2X","sh2Y","sh2Blur","sh2Color","strokeOn","plateShadowOn","pshX","pshY","pshBlur","pshColor","plateOn","plateLine","plateFull","plateShape","platePart","plateColor2","textAlign","line2On","line2Color","keyAuto","accPen","plateColor","plateAlpha","platePadX","platePadY","plateRadius","boxOffsetY","karaokeOn","karaokeColor","kpOn","kpColor","kpPadX","kpPadY","kpRadius","gradC0","gradC1","gradDir","gradText","gradActive","gradPlate","scrimOn","scrimColor","scrimAlpha","scrimFeather","scrimFade","animType","animSpeed","animIn","animOut","animIO","holdLast","punct","charsOn","lyrOn","lyrLook","lyrAlign","lyrZone","lyrBase","lyrPause","lyrHero1","lyrHero2","lyrHeroGrad","lyrMid","lyrSmall","lyrFontHero","lyrFontMid","lyrFontText","lyrShadow","lyrCut","lyrSeed","lyrTilt","lyrStrokeOn","lyrStrokeW","lyrStrokeC","lyrBack","lyrAvoid","accentColor","accGrad","accFont","accItalic","accScale","accTracking","accLineGap","accCase","accStroke","accStrokeW","accStrokeColor","accShadow","accShX","accShY","accShBlur","accShColor","accPlateOn","accPlateColor","accPlatePadX","accPlatePadY","accPlateRadius","lyrAnimIn","lyrAnimType","lyrAnimOut","lyrAnimSpeed","accMotion","accMotion2","accMotionAmt","accMotionSpeed","accMotionFps","accMotionLoop","accColorOn","accUlOn","accUlSame","accUlColor","accUlTh","accUlOff","lyrFps","lyrHeroFx","lyrHeroFx2","lyrHeroFxAmt","lyrHeroFxSpd","lyrHeroFxFps","lyrHeroFxLoop","lyrMidFx","lyrMidFx2","lyrMidFxAmt","lyrMidFxSpd","lyrMidFxFps","lyrMidFxLoop"];

// Defaults now live as .json in the repo styles/ folder (official, no ★) + team customs (★).
// This single hardcoded preset is only a SAFETY NET: shown when the styles folder is empty, so
// Assembler always has something to work with. To change the real defaults, edit styles/*.json.
const FALLBACK_PRESET="Clean White";
const PRESETS={
  "Clean White":{fontFamily:"Arial Black",fontSize:80,textColor:"#ffffff",textCase:"uppercase",strokeOuterW:0,strokeW:0,shadowOn:true,shY:6,shBlur:8,shColor:"#000000",plateOn:false,karaokeOn:false}
};
const PRESET_SAMPLE={
  "Clean White":"color:#fff;text-shadow:0 2px 6px rgba(0,0,0,.7)"
};
// Shipped default presets baked into the app JS (index.html always ships/updates), so the
// team ALWAYS has the library even if the styles/ folder or Drive doesn't reach them. A folder
// preset of the same name overrides it (see renderPresetRail), so editing styles/ still works.
const BUILTIN_STYLES={"Clean White":{"font_name":"Oswald-Bold.ttf","font_size":74,"text_color":[255,255,255,255],"text_case":"uppercase","wrap_mode":"chars","max_chars_per_line":14,"words_per_line":3,"max_lines":2,"line_spacing":-10,"margin_bottom":750,"box_offset_y":-1,"force_single_line":false,"punctuation":false,"stroke_on":false,"stroke":{"width":0,"color":[0,0,0,255]},"stroke_outer":{"width":0,"color":[138,0,0,255]},"shadow":{"enabled":false,"offset_x":7,"offset_y":12,"glow_blur":27,"color":[0,0,0,255]},"shadow2":{"enabled":false,"offset_x":25,"offset_y":6,"glow_blur":21,"color":[0,0,0,255]},"plate_shadow":{"enabled":false,"offset_x":7,"offset_y":8,"glow_blur":0,"color":[255,5,5,255]},"plate":{"enabled":false,"per_line":true,"full_width":false,"color":[0,0,0,180],"pad_x":26,"pad_y":-2,"border_radius":18},"scrim":{"enabled":true,"color":[0,0,0,48],"pad":40,"feather":142,"fade":0.25},"karaoke":{"enabled":false,"active_color":[0,229,255,255]},"gradient":{"colors":[[255,90,44,255],[30,0,255,255]],"direction":"vertical","on_text":false,"on_active":false,"on_plate":false},"karaoke_plate":{"enabled":false,"color":[72,36,255,255],"pad_x":14,"pad_y":6,"border_radius":8},"animation":{"type":"none","speed":0.25,"in":"fade","out":"fade","io":0.2}},"bold_plate":{"font_name":"Poppins-Bold.ttf","font_size":84,"text_color":[255,255,255,255],"text_case":"","wrap_mode":"chars","max_chars_per_line":18,"words_per_line":3,"max_lines":2,"line_spacing":9,"margin_bottom":750,"box_offset_y":0,"force_single_line":false,"punctuation":false,"stroke_on":true,"stroke":{"width":0,"color":[0,0,0,255]},"stroke_outer":{"width":0,"color":[0,0,0,255]},"shadow":{"enabled":false,"offset_x":0,"offset_y":8,"glow_blur":0,"color":[0,0,0,255]},"shadow2":{"enabled":false,"offset_x":0,"offset_y":4,"glow_blur":0,"color":[0,0,0,255]},"plate_shadow":{"enabled":false,"offset_x":0,"offset_y":8,"glow_blur":0,"color":[0,0,0,255]},"plate":{"enabled":true,"per_line":false,"full_width":false,"color":[0,0,0,180],"pad_x":30,"pad_y":15,"border_radius":18},"scrim":{"enabled":false,"color":[0,0,0,150],"pad":40,"feather":70,"fade":0.25},"karaoke":{"enabled":false,"active_color":[255,212,0,255]},"gradient":{"colors":[[255,90,44,255],[255,212,0,255]],"direction":"vertical","on_text":false,"on_active":false,"on_plate":false},"karaoke_plate":{"enabled":false,"color":[255,92,57,255],"pad_x":14,"pad_y":6,"border_radius":10},"animation":{"type":"none","speed":0.25,"in":"fade","out":"fade","io":0.2}},"double stroke  karaoke":{"font_name":"Poppins-Bold.ttf","font_size":84,"text_color":[255,255,255,255],"text_case":"uppercase","wrap_mode":"chars","max_chars_per_line":15,"words_per_line":3,"max_lines":2,"line_spacing":-3,"margin_bottom":750,"box_offset_y":0,"force_single_line":false,"punctuation":false,"stroke_on":true,"stroke":{"width":6,"color":[0,0,0,255]},"stroke_outer":{"width":11,"color":[199,0,0,255]},"shadow":{"enabled":false,"offset_x":21,"offset_y":18,"glow_blur":22,"color":[0,0,0,255]},"shadow2":{"enabled":false,"offset_x":0,"offset_y":4,"glow_blur":0,"color":[0,0,0,255]},"plate_shadow":{"enabled":false,"offset_x":0,"offset_y":8,"glow_blur":0,"color":[0,0,0,255]},"plate":{"enabled":false,"per_line":false,"full_width":false,"color":[0,0,0,160],"pad_x":30,"pad_y":15,"border_radius":15},"scrim":{"enabled":true,"color":[0,0,0,46],"pad":40,"feather":168,"fade":0.25},"karaoke":{"enabled":true,"active_color":[255,228,51,255]},"gradient":{"colors":[[255,90,44,255],[255,212,0,255]],"direction":"vertical","on_text":false,"on_active":false,"on_plate":false},"karaoke_plate":{"enabled":false,"color":[255,92,57,255],"pad_x":14,"pad_y":6,"border_radius":10},"animation":{"type":"pulse","speed":0.25,"in":"pop","out":"fade","io":0.2}},"highlight_box":{"font_name":"Oswald-Bold.ttf","font_size":74,"text_color":[255,255,255,255],"text_case":"uppercase","wrap_mode":"chars","max_chars_per_line":15,"words_per_line":3,"max_lines":2,"line_spacing":-10,"margin_bottom":750,"box_offset_y":0,"force_single_line":false,"punctuation":false,"stroke_on":true,"stroke":{"width":0,"color":[0,0,0,255]},"stroke_outer":{"width":0,"color":[0,0,0,255]},"shadow":{"enabled":true,"offset_x":0,"offset_y":8,"glow_blur":0,"color":[0,0,0,255]},"shadow2":{"enabled":false,"offset_x":0,"offset_y":4,"glow_blur":0,"color":[0,0,0,255]},"plate_shadow":{"enabled":false,"offset_x":0,"offset_y":8,"glow_blur":0,"color":[0,0,0,255]},"plate":{"enabled":false,"per_line":false,"full_width":false,"color":[0,0,0,160],"pad_x":30,"pad_y":15,"border_radius":15},"scrim":{"enabled":false,"color":[0,0,0,55],"pad":40,"feather":153,"fade":0.25},"karaoke":{"enabled":true,"active_color":[255,255,255,255]},"gradient":{"colors":[[255,90,44,255],[255,212,0,255]],"direction":"vertical","on_text":false,"on_active":false,"on_plate":false},"karaoke_plate":{"enabled":true,"color":[213,40,1,255],"pad_x":14,"pad_y":6,"border_radius":8},"animation":{"type":"pulse","speed":0.25,"in":"fade","out":"fade","io":0.2}},"karaoke_pop":{"font_name":"BebasNeue-Regular.ttf","font_size":85,"text_color":[255,255,255,255],"text_case":"uppercase","wrap_mode":"chars","max_chars_per_line":15,"words_per_line":3,"max_lines":2,"line_spacing":-20,"margin_bottom":750,"box_offset_y":0,"force_single_line":false,"punctuation":false,"stroke_on":true,"stroke":{"width":0,"color":[0,0,0,255]},"stroke_outer":{"width":10,"color":[0,0,0,255]},"shadow":{"enabled":false,"offset_x":0,"offset_y":8,"glow_blur":0,"color":[0,0,0,255]},"shadow2":{"enabled":false,"offset_x":0,"offset_y":4,"glow_blur":0,"color":[0,0,0,255]},"plate_shadow":{"enabled":false,"offset_x":0,"offset_y":8,"glow_blur":0,"color":[0,0,0,255]},"plate":{"enabled":false,"per_line":false,"full_width":false,"color":[0,0,0,160],"pad_x":30,"pad_y":15,"border_radius":15},"scrim":{"enabled":false,"color":[0,0,0,150],"pad":40,"feather":70,"fade":0.25},"karaoke":{"enabled":true,"active_color":[255,212,0,255]},"gradient":{"colors":[[255,90,44,255],[255,212,0,255]],"direction":"vertical","on_text":false,"on_active":false,"on_plate":false},"karaoke_plate":{"enabled":false,"color":[255,92,57,255],"pad_x":14,"pad_y":6,"border_radius":10},"animation":{"type":"pulse","speed":0.25,"in":"pop","out":"fade","io":0.2}},"neon_glow":{"font_name":"Poppins-Bold.ttf","font_size":85,"text_color":[255,255,255,255],"text_case":"uppercase","wrap_mode":"chars","max_chars_per_line":15,"words_per_line":3,"max_lines":2,"line_spacing":10,"margin_bottom":750,"box_offset_y":0,"force_single_line":false,"punctuation":false,"stroke_on":true,"stroke":{"width":0,"color":[0,0,0,255]},"stroke_outer":{"width":0,"color":[0,0,0,255]},"shadow":{"enabled":true,"offset_x":0,"offset_y":0,"glow_blur":28,"color":[0,229,255,255]},"shadow2":{"enabled":false,"offset_x":0,"offset_y":4,"glow_blur":0,"color":[0,0,0,255]},"plate_shadow":{"enabled":false,"offset_x":0,"offset_y":8,"glow_blur":0,"color":[0,0,0,255]},"plate":{"enabled":false,"per_line":false,"full_width":false,"color":[0,0,0,160],"pad_x":30,"pad_y":15,"border_radius":15},"scrim":{"enabled":false,"color":[0,0,0,150],"pad":40,"feather":70,"fade":0.25},"karaoke":{"enabled":true,"active_color":[0,229,255,255]},"gradient":{"colors":[[255,90,44,255],[255,212,0,255]],"direction":"vertical","on_text":false,"on_active":false,"on_plate":false},"karaoke_plate":{"enabled":false,"color":[255,92,57,255],"pad_x":14,"pad_y":6,"border_radius":10},"animation":{"type":"pulse","speed":0.3,"in":"fade","out":"fade","io":0.2}},"shdw_boxkaraoke":{"font_name":"Poppins-Bold.ttf","font_size":86,"text_color":[5,5,5,255],"text_case":"uppercase","wrap_mode":"chars","max_chars_per_line":15,"words_per_line":3,"max_lines":2,"line_spacing":0,"margin_bottom":750,"box_offset_y":3,"force_single_line":false,"punctuation":false,"stroke_on":true,"stroke":{"width":0,"color":[0,0,0,255]},"stroke_outer":{"width":0,"color":[0,0,0,255]},"shadow":{"enabled":false,"offset_x":0,"offset_y":0,"glow_blur":28,"color":[0,0,0,255]},"shadow2":{"enabled":false,"offset_x":0,"offset_y":4,"glow_blur":0,"color":[0,0,0,255]},"plate_shadow":{"enabled":true,"offset_x":9,"offset_y":11,"glow_blur":0,"color":[0,0,0,255]},"plate":{"enabled":true,"per_line":true,"full_width":false,"color":[255,255,255,255],"pad_x":15,"pad_y":-8,"border_radius":15},"scrim":{"enabled":false,"color":[0,0,0,150],"pad":40,"feather":70,"fade":0.25},"karaoke":{"enabled":true,"active_color":[255,115,0,255]},"gradient":{"colors":[[255,90,44,255],[255,212,0,255]],"direction":"vertical","on_text":false,"on_active":false,"on_plate":false},"karaoke_plate":{"enabled":false,"color":[255,92,57,255],"pad_x":21,"pad_y":11,"border_radius":10},"animation":{"type":"pulse","speed":0.25,"in":"fade","out":"fade","io":0.2}},"white_per-line_plate":{"font_name":"Poppins-Bold.ttf","font_size":85,"text_color":[0,0,0,255],"text_case":"","wrap_mode":"chars","max_chars_per_line":18,"words_per_line":3,"max_lines":2,"line_spacing":30,"margin_bottom":750,"box_offset_y":3,"force_single_line":false,"punctuation":false,"stroke_on":true,"stroke":{"width":0,"color":[0,0,0,255]},"stroke_outer":{"width":0,"color":[0,0,0,255]},"shadow":{"enabled":false,"offset_x":0,"offset_y":8,"glow_blur":0,"color":[0,0,0,255]},"shadow2":{"enabled":false,"offset_x":0,"offset_y":4,"glow_blur":0,"color":[0,0,0,255]},"plate_shadow":{"enabled":false,"offset_x":0,"offset_y":8,"glow_blur":0,"color":[0,0,0,255]},"plate":{"enabled":true,"per_line":true,"full_width":false,"color":[255,255,255,255],"pad_x":20,"pad_y":4,"border_radius":15},"scrim":{"enabled":false,"color":[0,0,0,150],"pad":40,"feather":70,"fade":0.25},"karaoke":{"enabled":false,"active_color":[255,212,0,255]},"gradient":{"colors":[[255,90,44,255],[255,212,0,255]],"direction":"vertical","on_text":false,"on_active":false,"on_plate":false},"karaoke_plate":{"enabled":false,"color":[255,92,57,255],"pad_x":14,"pad_y":6,"border_radius":10},"animation":{"type":"none","speed":0.25,"in":"fade","out":"fade","io":0.2}}};

const hexToRgb=h=>[parseInt(h.slice(1,3),16),parseInt(h.slice(3,5),16),parseInt(h.slice(5,7),16)];
const rgba=(h,a=255)=>{const[r,g,b]=hexToRgb(h);return `rgba(${r},${g},${b},${a/255})`;};
const setStatus=(m,c="",busy=false)=>{const s=$("status");s.className="status "+c;s.innerHTML=(busy?"<span class='spin'></span>":"")+m; logPush(m,c,busy); if(!busy&&typeof sfxStatus==="function")sfxStatus(c);};
// 🧾 the log: every status message, newest on top — a column right of the panels on wide screens
var _logLast="";
function logPush(m,c,busy){ if(!m)return; let L=$("logCol");
  if(!L){L=document.createElement("div");L.id="logCol";
    L.innerHTML="<div class='lghead'><b class='lgtitle'>what’s running now: "+(window.CS_PROFILE==="sub"?"Sub_":"Assembler")+"</b><span class='lgbtns'><button type='button' id='logBig' title='Full log'>⤢</button><button type='button' id='logSmall' title='Minimize'>▾</button><button type='button' id='logOff' title='Hide log'>✕</button></span></div>"
      +"<div class='lgmini' id='logMini'></div><div class='lglist' id='logList'></div>";
    document.body.appendChild(L);
    const pill=document.createElement("button"); pill.type="button"; pill.id="logPill"; pill.textContent="Log ▸"; pill.title="Show log"; pill.onclick=()=>logSetMode("mini"); document.body.appendChild(pill);
    L.querySelector("#logBig").onclick=()=>logSetMode("full"); L.querySelector("#logSmall").onclick=()=>logSetMode("mini"); L.querySelector("#logOff").onclick=()=>logSetMode("off");
    logSetMode(_logMode);}
  // ⏱ how long a busy step took: the next plain message closes it
  if(busy){ if(!_lgT0||String(m).slice(0,10)!==String(_lgMsg).slice(0,10)){_lgT0=Date.now(); clearInterval(_lgTick); _lgTick=setInterval(logMiniRender,500);} _lgMsg=m; }
  else if(_lgT0){ const d=(Date.now()-_lgT0)/1000; _lgT0=0; clearInterval(_lgTick); if(d>=1.5)m=m+" <i class='lgdur'>· "+logFmt(d)+"</i>"; }
  const key=c+"|"+m; const list=$("logList"); if(!list)return;
  if(busy||key===_logLast){const f=list.firstElementChild; if(f&&f.classList.contains("busy")){f.className="lgi "+(c||"")+(busy?" busy":""); f.querySelector("span").innerHTML=(busy?"<i class='spin'></i>":"")+m; _logLast=key; logMiniRender(); return;}}
  _logLast=key;
  {const f=list.firstElementChild; if(!busy&&f&&f.classList.contains("busy")){f.className="lgi "+(c||""); f.querySelector("span").innerHTML=m; logMiniRender(); return;}}   // a finished step replaces its «…» line
  const t=new Date(), hh=String(t.getHours()).padStart(2,"0")+":"+String(t.getMinutes()).padStart(2,"0")+":"+String(t.getSeconds()).padStart(2,"0");
  const it=document.createElement("div"); it.className="lgi "+(c||"")+(busy?" busy":""); it.innerHTML="<time>"+hh+"</time><span>"+(busy?"<i class='spin'></i>":"")+m+"</span>";
  list.insertBefore(it,list.firstChild); while(list.children.length>80)list.lastChild.remove(); logMiniRender();}

// ---------- completion chimes (synthesized, no asset files) ----------
let _ac=null;
function chime(kind){
  try{_ac=_ac||new (window.AudioContext||window.webkitAudioContext)();const ac=_ac;
    if(ac.state==="suspended")ac.resume();
    const t=ac.currentTime;
    // localize = gentle two-note ping; render = brighter four-note success arpeggio
    const notes=kind==="render"?[523.25,659.25,783.99,1046.50]:[659.25,987.77];
    const step=kind==="render"?0.12:0.10;
    notes.forEach((f,i)=>{const o=ac.createOscillator(),g=ac.createGain();o.type="sine";o.frequency.value=f;
      const st=t+i*step;o.connect(g);g.connect(ac.destination);
      g.gain.setValueAtTime(0.0001,st);g.gain.exponentialRampToValueAtTime(0.22,st+0.02);
      g.gain.exponentialRampToValueAtTime(0.0001,st+0.55);o.start(st);o.stop(st+0.6);});
  }catch(e){}
}

// ---------- busy bar (capybara progress + live timer) ----------
let _busyT0=0,_busyTick=null;
// NOTE: takes MILLISECONDS. Named apart from fmtDur(seconds) below on purpose — one
// function name for two units silently turned 21s into "6h 1m" on the busy bar.
function fmtElapsed(ms){const s=Math.round(ms/1000);const m=Math.floor(s/60),r=s%60;return m>0?(m+":"+String(r).padStart(2,"0")):(r+"s");}  // whole seconds; hh-free mm:ss — not F1 telemetry 🏎️
function busyStart(label){
  _busyT0=performance.now();
  $("bbLabel").textContent=label||"Working…";$("bbTimer").textContent="0s";
  $("busyBar").classList.add("show");
  clearInterval(_busyTick);_busyTick=setInterval(()=>{$("bbTimer").textContent=fmtElapsed(performance.now()-_busyT0);},500);
}
function busyDone(label){
  clearInterval(_busyTick); if(typeof sfx==="function")sfx("done");
  $("bbLabel").innerHTML=(label||"Done")+" <b>· "+fmtElapsed(performance.now()-_busyT0)+"</b>";$("bbTimer").textContent="";
  setTimeout(()=>$("busyBar").classList.remove("show"),3000);
}
function busyStop(){clearInterval(_busyTick);$("busyBar").classList.remove("show");}

// ---------- settings: API keys (per-machine) + license lock ----------
async function loadSettings(){
  try{const d=await(await fetch(API+"/api/settings")).json();
    $("machineId").textContent=d.machine_id;$("lockMid").textContent=d.machine_id;
    $("keysStatus").innerHTML="ElevenLabs: "+(d.scribe_key_present?"✓ set":"— not set")+" &nbsp;·&nbsp; HeyGen: "+(d.heygen_key_present?"✓ set":"— not set")+" &nbsp;·&nbsp; Sync Lab: "+(d.synclab_key_present?"✓ set":"— not set")+" &nbsp;·&nbsp; WaveSpeed: <span id='wsStat'>"+(d.wavespeed_key_present?"checking…":"— not set")+"</span> &nbsp;·&nbsp; Jira: "+(d.jira_configured?("✓ "+(d.jira_email||"set")):"— not set");if(d.wavespeed_key_present)wsCheck();
    if($("adamEnv")&&d.adam_env)$("adamEnv").value=d.adam_env; if($("adamStatus"))$("adamStatus").textContent="ADAM: "+(d.adam_key_present?"✓ key set · "+d.adam_env+" — read-only":"— not set (personal key, stored only on this Mac; Assembler only reads)");
    jiraReady=!!d.jira_configured;if($("jiraEmail")&&d.jira_email)$("jiraEmail").placeholder=d.jira_email;
    if($("jiraWarn"))$("jiraWarn").style.display=jiraReady?"none":"block";
    if($("libDir")){$("libDir").value="";$("libDir").placeholder=d.library_dir||"(not set)";
      $("libStatus").innerHTML=libStatusHTML(d.library_dir,d.library_exists);}
    if(d.allowed===false)$("lockScreen").classList.add("show");
    loadDriveRoots();
  }catch(e){}
}
// A web link in this field used to be accepted (and a folder literally named after the URL got
// created) — the library then looked "set" and was forever empty. Call it out loudly.
function libStatusHTML(dir,exists){
  const isUrl=/^[a-z]+:\/\//i.test(String(dir||""));
  if(isUrl)return "<span style='color:var(--accent);font-weight:600'>⚠ This is a web link, not a folder on this Mac — so the library is empty.</span>"
    +"<br>Paste a local path (⌥⌘C in Finder) and save.<br><span style='opacity:.7'>Now: "+dir+"</span>";
  return "Current: <b>"+(dir||"—")+"</b> "+(exists?"✓":"⚠ folder not found");
}
// Detected local paths of synced cloud folders → one click instead of typing a path
async function loadDriveRoots(){ if(SUB)return;
  const box=$("libRoots");if(!box)return;box.innerHTML="";
  try{const d=await(await fetch(API+"/api/drive_roots")).json();
    (d.roots||[]).forEach(p=>{
      const b=document.createElement("button");
      b.textContent="📁 "+p.replace(/^.*\/CloudStorage\//,"").replace(/^.*\/Users\/[^/]+\//,"~/");
      b.title=p;b.style.cssText="font-size:11px;padding:4px 8px;max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap";
      b.onclick=()=>{$("libDir").value=p+"/Assembler_Library";$("libDir").focus();};
      box.appendChild(b);});
    if(!(d.roots||[]).length)box.innerHTML="<span class='hint'>No synced folders found — paste the path manually.</span>";
  }catch(e){}
}
$("settingsBtn").onclick=()=>{$("settingsModal").classList.add("show");loadSettings();refreshCacheInfo();refreshStats();whRefresh();};
// 🎵 Song → other language · TEST (2.1.42) — ElevenLabs Music v2.5: the same song with new words.
// Instrumental sections are copied untouched; sung sections are regenerated with the translated lines,
// conditioned on the same slice of the original, with the same length → the motif stays, the song
// stays exactly as long. Experimental: listen and compare.
let _song=null;   // {key, rows, duration, texts:{lang:[[lines]]}, clip}
const SONG_LANGS=[["es","🇪🇸","Spanish"],["fr","🇫🇷","French"],["de","🇩🇪","German"],["it","🇮🇹","Italian"],["pt","🇧🇷","Portuguese"]];
// 2.1.45: ONE button. The open clip's own sound is the source (no exporting / picking files);
// «Full original» at «very high» is the only mode (Val's tests: the one that keeps the motif);
// all languages at once → each lands in the pack as its own clip (_EN_ → _ES_…) with the same
// caption style and the sung lyrics as its script, then Transcribe pack lays the captions.
function songLocInit(g){
  g.innerHTML="<summary>🎵 Localize the song <sup class='betaTag'>TEST</sup> <span class='chev'>›</span></summary><div class='body'>"
    +"<div class='hint'>The open clip’s song, sung again in other languages — same music and motif, same length (ElevenLabs Music). Every language becomes its own clip in the pack, ready for captions.</div>"
    +"<div class='songlangs' id='songLangs'>"+SONG_LANGS.map(([c,f])=>"<button type='button' class='on' data-sl='"+c+"'>"+f+" "+c.toUpperCase()+"</button>").join("")+"</div>"
    +"<button type='button' id='songGo' class='songgo'>🌍 Localize song <span id='songGoN'>→ 5 languages</span></button>"
    +"<button type='button' id='songPackGo' class='songgo pack' title='Every song clip in the pack, in every language picked — one click'>🌍 Whole pack <span id='songPackN'></span></button>"
    +"<label id='songSameL' class='hint' style='display:flex;gap:6px;align-items:center;margin:2px 0 4px;cursor:pointer' title='Assembler listens to the clips first: those with the same song get the stretch of ONE song sung per language (fewer songs, same music everywhere). A clip with another song is sung on its own'><input type='checkbox' id='songSame' checked> Same song in several clips → sing once per language</label>"
    +"<div id='songProg'></div>"
    +"<details class='songmore'><summary>Lyrics &amp; another source</summary>"
    +"<div class='row'><label title='Leave empty — the open clip’s sound is used'>Other audio</label><input type='file' id='songFile' accept='audio/*' style='flex:1.3;font-size:11px'></div>"
    +"<div id='songRows' style='margin-top:6px'></div></details>"
    +"<div class='hint'>Translations are drafts: a native speaker checks them; promises and numbers in the lyrics go through Legal.</div></div>";
  const esc=t=>String(t==null?"":t).replace(/&/g,"&amp;").replace(/</g,"&lt;");
  const langsOn=()=>[...g.querySelectorAll("[data-sl].on")].map(b=>b.dataset.sl);
  const packSrc=()=>editPack.filter(h=>h&&h.clip&&!h.songOf&&!h.speechOf&&!/^dub_/i.test(h.clip));   // the original songs (not their localizations)
  const upN=()=>{const n=langsOn().length; $("songGoN").textContent="→ "+n+" language"+(n===1?"":"s"); $("songGo").disabled=!n;
    const m=packSrc().length, pb=$("songPackGo"); if(pb){pb.style.display=m>1?"":"none"; if($("songSameL"))$("songSameL").style.display=m>1?"flex":"none"; $("songPackN").textContent="· "+m+" clips × "+n+" = "+(m*n)+" songs"; pb.disabled=!n||m<2;}};
  g.querySelectorAll("[data-sl]").forEach(b=>b.onclick=()=>{b.classList.toggle("on");upN();});
  const curClip=()=>{const h=(typeof openHookRef==="function")?openHookRef():null, v=variants[activeVar]||variants.en; const c=(h&&h.clip)||(v&&v.clip)||"";
    return (typeof mixBaseClip==="function")?mixBaseClip(c):c;};
  const srcHook=()=>((typeof openHookRef==="function")?openHookRef():null)||editPack[activeHook]||null;
  const prog={}; const P=()=>{const box=$("songProg"); box.innerHTML=Object.keys(prog).map(L=>{const x=prog[L], f=(SONG_LANGS.find(z=>z[0]===L)||[])[1]||"";
      return "<div class='songp "+x.st+"'><b>"+f+" "+L.toUpperCase()+"</b><span>"+esc(x.msg||"")+"</span>"
        +(x.st==="done"||x.st==="err"?"<button type='button' class='ghost' data-redo='"+L+"' title='Generate this language again (edit its lyrics under «Lyrics» first if you like)'>↻</button>":"<i></i>")
        +(x.audio?"<audio controls preload='none' src='"+API+x.audio+"'></audio>":"")+"</div>";}).join("");
    box.querySelectorAll("[data-redo]").forEach(b=>b.onclick=()=>runLangs([b.dataset.redo],true));};
  const renderRows=()=>{const box=$("songRows"); if(!_song){box.innerHTML="<div class='hint'>Lyrics appear here after the first run.</div>";return;}
    box.innerHTML=_song.rows.map((r,i)=>"<div class='songrow"+(r.lyrics?"":" inst")+"'><div class='sh'><b>"+esc(r.header||"[Section "+(i+1)+"]")+"</b><span>"+(r.dur_ms/1000).toFixed(1)+" s</span></div>"
      +(r.lyrics?("<div class='so'>"+r.lines.map(esc).join("<br>")+"</div>"
        +SONG_LANGS.filter(([c])=>_song.texts[c]).map(([c,f])=>"<label class='sl'>"+f+" "+c.toUpperCase()+"</label><textarea data-si='"+i+"' data-sl2='"+c+"' rows='"+Math.max(2,r.lines.length)+"'>"+esc((_song.texts[c][i]||[]).join("\n"))+"</textarea>").join(""))
        :"<div class='so'>♪ instrumental — kept as is</div>")+"</div>").join("");
    box.querySelectorAll("textarea[data-si]").forEach(ta=>ta.oninput=()=>{_song.texts[ta.dataset.sl2][+ta.dataset.si]=ta.value.split("\n").map(x=>x.trim()).filter(Boolean);});};
  renderRows();
  async function analyze(){
    const clip=curClip(); const f=$("songFile").files[0];
    if(_song&&_song.clip===clip&&!f)return true;
    const fd=new FormData(); fd.append("file_id",fileId); fd.append("clip",clip); if(f)fd.append("file",f);
    const r=await fetch(API+"/api/song/analyze",{method:"POST",body:fd}); const d=await r.json(); if(!r.ok)throw new Error(apiErr(r,d,"analyze failed"));
    _song={key:d.key,rows:d.rows,duration:d.duration,texts:{},clip}; renderRows(); return true;}
  async function oneLang(L,redo){
    prog[L]={st:"run",msg:"translating…"}; P();
    if(!redo||!_song.texts[L]){const r=await fetch(API+"/api/song/translate",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({file_id:fileId,key:_song.key,lang:L})});
      const d=await r.json(); if(!r.ok)throw new Error(apiErr(r,d,"translate failed")); _song.texts[L]=d.texts; renderRows();}
    prog[L]={st:"run",msg:"singing…"}; P();
    const r=await fetch(API+"/api/song/generate",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({file_id:fileId,key:_song.key,lang:L,texts:_song.texts[L],
      strength:"xhigh",keep_instrumental:true,clip:curClip(),mode:"mix"})});
    const d=await r.json(); if(!r.ok)throw new Error(apiErr(r,d,"generate failed"));
    // into the pack: same picture, same caption style, the sung lyrics as the transcript's script
    if(d.clip){ if(!(await packAdoptOpen()))throw new Error("couldn’t add the clip to the pack");
      const src=srcHook(); const old=hooks.find(h=>h.songOf===_song.key&&h.lang===L);
      const hk=makePackHook(d.clip,API+d.url,L);
      if(src){ if(src.ctrl){hk.ctrl=JSON.parse(JSON.stringify(src.ctrl)); hk.style=toEngineStyle(hk.ctrl);} if(src.trim)hk.trim=JSON.parse(JSON.stringify(src.trim)); }
      hk.songOf=_song.key; hk.script=_song.texts[L].map(x=>(x||[]).join("\n")).filter(Boolean).join("\n"); hk.name=d.clip; locLink(hk,src);
      if(old){ const pi=editPack.indexOf(old), bi=hooks.indexOf(old); if(pi>=0)editPack[pi]=hk; if(bi>=0)hooks[bi]=hk; }
      else { hooks.push(hk); editPack.push(hk); } }
    prog[L]={st:"done",msg:d.seconds+" s · in the pack",audio:d.audio_url}; P();}
  async function runLangs(list,redo){
    try{if(typeof ensureSessionClip==="function")await ensureSessionClip();}catch(_){}
    if(!fileId||!curClip()){setStatus("Open the clip with the song first.","err");return;}
    $("songGo").disabled=true; list.forEach(L=>{prog[L]={st:"wait",msg:"waiting…"};}); P();
    busyStart("🎵 Localizing the song → "+list.map(x=>x.toUpperCase()).join(" · ")+"…");
    try{ await analyze(); }catch(e){busyStop(); setStatus("🎵 "+e.message,"err"); list.forEach(L=>{prog[L]={st:"err",msg:e.message};}); P(); upN(); return;}
    let ok=0; const q=list.slice(); const worker=async()=>{while(q.length){const L=q.shift(); try{await oneLang(L,redo); ok++;}catch(e){prog[L]={st:"err",msg:e.message}; P();}}};
    await Promise.all([worker(),worker()]);   // two at a time: fast, and kind to the API
    renderHookTiles(); if(typeof renderHookStrip==="function")renderHookStrip(); updateEditButtons();
    if(ok){busyDone("🎵 "+ok+" language(s) ready"); setStatus("🎵 "+ok+" localized clip(s) in the pack — captions are being laid from the sung lyrics…","ok");
      if(typeof transcribePack==="function")setTimeout(()=>transcribePack(),300);}
    else busyStop();
    upN();}
  $("songGo").onclick=()=>runLangs(langsOn(),false);
  // 🌍 2.2.17 · the WHOLE pack: every original song clip × every language picked, two songs at a time.
  // Each clip is analysed once, each language translated + sung, each result lands in the pack next to
  // its source (same picture, caption style and trim), then Transcribe pack lays the captions.
  async function runPack(){
    const langs=langsOn(), src=packSrc(); if(!langs.length||src.length<2)return;
    try{if(typeof ensureSessionClip==="function")await ensureSessionClip();}catch(_){}
    if(!fileId){setStatus("No session.","err");return;}
    const base=h=>(typeof mixBaseClip==="function")?mixBaseClip(h.clip):h.clip;
    // 🎵 2.2.23 · one song in every clip? → the longest clip is sung once per language, the others get
    // their own stretch of that new song (found by ear, locally and free). Off = every clip on its own.
    const follow=new Map();   // follower hook → {m: master hook, off, dur}
    if($("songSame")&&$("songSame").checked){busyStart("🎵 Listening: is it one song in every clip?…");
      try{const r=await fetch(API+"/api/song/same",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({file_id:fileId,clips:src.map(base)})});
        const d=await r.json(); const mh=r.ok&&d.master?src.find(h=>base(h)===d.master):null;
        if(mh)src.forEach(h=>{const x=d.clips[base(h)]; if(h!==mh&&x&&x.same)follow.set(h,{m:mh,off:+x.offset||0,dur:+x.dur||0});});}
      catch(_){} busyStop();}
    const lead=src.filter(h=>!follow.has(h)), fol=m=>src.filter(h=>follow.has(h)&&follow.get(h).m===m);
    const jobs=[]; lead.forEach(h=>langs.forEach(L=>{const fs=fol(h).filter(f=>(f.lang||"").toLowerCase()!==L);
      if((h.lang||"").toLowerCase()!==L||fs.length)jobs.push({h,L,fs,self:(h.lang||"").toLowerCase()!==L});}));
    if(!jobs.length){setStatus("🎵 Nothing to do — every clip is already in those languages.","");return;}
    const clipsOut=jobs.reduce((n,j)=>n+(j.self?1:0)+j.fs.length,0);
    if(!confirm((follow.size?"🎵 "+(follow.size+1)+" clips carry the same song → it is sung once per language: "+jobs.length+" songs instead of "+(src.length*langs.length)+", each clip gets its own stretch.\n\n"
        :"🎵 "+jobs.length+" songs will be generated with ElevenLabs Music ("+src.length+" clips × "+langs.length+" languages).\n\n")
      +clipsOut+" localized clips in the pack · this uses ElevenLabs credits. Go?"))return;
    const S={}, nm=h=>(h.name||h.clip).replace(/\.[^.]+$/,"").slice(0,22), tag=(h,L)=>nm(h)+" · "+L.toUpperCase();
    const rowsList=[]; jobs.forEach(j=>{if(j.self)rowsList.push([j.h,j.L]); j.fs.forEach(f=>rowsList.push([f,j.L]));});
    const box=$("songProg"), st={}; const draw=()=>{box.innerHTML="<div class='hint' style='margin:4px 0'>Whole pack · "+rowsList.filter(([h,L])=>st[tag(h,L)]&&st[tag(h,L)].st==="done").length+" / "+rowsList.length+" ready"+(follow.size?" · one song, "+jobs.length+" sung":"")+"</div>"
      +rowsList.map(([h,L])=>{const x=st[tag(h,L)]||{st:"wait",msg:follow.has(h)?"waits for the song…":"waiting…"}; return "<div class='songp "+x.st+"'><b>"+esc(tag(h,L))+"</b><span>"+esc(x.msg)+"</span><i></i>"+(x.audio?"<audio controls preload='none' src='"+API+x.audio+"'></audio>":"")+"</div>";}).join("");};
    draw(); $("songGo").disabled=true; $("songPackGo").disabled=true; busyStart("🎵 Localizing "+src.length+" song clips → "+langs.map(x=>x.toUpperCase()).join(" · ")+"…");
    const analyzeClip=h=>{const c=base(h); if(S[c])return S[c];   // one analysis per clip, even with two workers
      return (S[c]=(async()=>{const fd=new FormData(); fd.append("file_id",fileId); fd.append("clip",c); const r=await fetch(API+"/api/song/analyze",{method:"POST",body:fd}); const d=await r.json(); if(!r.ok){delete S[c]; throw new Error(apiErr(r,d,"analyze failed"));}
        return {key:d.key,rows:d.rows,texts:{},clip:c};})());};
    // into the pack next to its source: same picture, caption style and trim; the sung lines of ITS stretch as the script
    const place=(srcH,d,L,so,lines,from)=>{const old=hooks.find(x=>x.songOf===so.key&&x.lang===L&&(x.songFrom||so.clip)===from), hk=makePackHook(d.clip,API+d.url,L);
      if(srcH.ctrl){hk.ctrl=JSON.parse(JSON.stringify(srcH.ctrl)); hk.style=toEngineStyle(hk.ctrl);} if(srcH.trim)hk.trim=JSON.parse(JSON.stringify(srcH.trim));
      hk.songOf=so.key; hk.songFrom=from; hk.script=lines.map(x=>(x||[]).join("\n")).filter(Boolean).join("\n"); hk.name=d.clip; locLink(hk,srcH);
      if(old){const pi=editPack.indexOf(old), bi=hooks.indexOf(old); if(pi>=0)editPack[pi]=hk; if(bi>=0)hooks[bi]=hk;}
      else {const pi=editPack.indexOf(srcH); let at=pi>=0?pi+1:editPack.length; while(at<editPack.length&&editPack[at].locOf&&editPack[at].locOf===srcH.uid)at++; editPack.splice(at,0,hk); hooks.push(hk);}};
    const stretch=(so,L,off,dur)=>so.rows.map((r,i)=>{const a=r.start_ms/1000-off, b=a+r.dur_ms/1000; return (b>0.3&&(!dur||a<dur-0.3))?so.texts[L][i]:null;}).filter(Boolean);
    let ok=0; const q=jobs.slice();
    const worker=async()=>{while(q.length){const j=q.shift(), k=tag(j.h,j.L), mark=(x)=>{if(j.self)st[k]=x; j.fs.forEach(f=>{if(!st[tag(f,j.L)]||st[tag(f,j.L)].st!=="done")st[tag(f,j.L)]=Object.assign({},x,{audio:null});}); draw();};
      try{mark({st:"run",msg:"listening…"}); const so=await analyzeClip(j.h);
        mark({st:"run",msg:"translating…"});
        if(!so.texts[j.L]){const r=await fetch(API+"/api/song/translate",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({file_id:fileId,key:so.key,lang:j.L})});
          const d=await r.json(); if(!r.ok)throw new Error(apiErr(r,d,"translate failed")); so.texts[j.L]=d.texts;}
        mark({st:"run",msg:"singing…"});
        const r=await fetch(API+"/api/song/generate",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({file_id:fileId,key:so.key,lang:j.L,texts:so.texts[j.L],strength:"xhigh",keep_instrumental:true,clip:j.self?so.clip:"",mode:"mix"})});
        const d=await r.json(); if(!r.ok)throw new Error(apiErr(r,d,"generate failed"));
        if(j.self){if(d.clip)place(j.h,d,j.L,so,so.texts[j.L],so.clip); st[k]={st:"done",msg:d.seconds+" s · in the pack",audio:d.audio_url}; ok++; draw();}
        for(const f of j.fs){const fk=tag(f,j.L), F=follow.get(f);
          try{st[fk]={st:"run",msg:"its stretch "+tc(Math.max(0,F.off))+"…"}; draw();
            const r2=await fetch(API+"/api/song/apply",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({file_id:fileId,audio:d.audio,clip:base(f),offset:F.off,lang:j.L})});
            const d2=await r2.json(); if(!r2.ok)throw new Error(apiErr(r2,d2,"apply failed"));
            place(f,d2,j.L,so,stretch(so,j.L,F.off,F.dur),base(f)); st[fk]={st:"done",msg:"same song · from "+tc(Math.max(0,F.off))+" · in the pack"}; ok++; draw();}
          catch(e){st[fk]={st:"err",msg:e.message}; draw();}}}
      catch(e){if(j.self)st[k]={st:"err",msg:e.message}; j.fs.forEach(f=>st[tag(f,j.L)]={st:"err",msg:e.message}); draw();}}};
    await Promise.all([worker(),worker()]);   // two at a time — fast and kind to the API
    renderHookTiles(); if(typeof renderHookStrip==="function")renderHookStrip(); updateEditButtons(); upN();
    if(ok){busyDone("🎵 "+ok+" / "+rowsList.length+" song clips ready"); setStatus("🎵 "+ok+" localized song clip(s) in the pack"+(follow.size?" from "+jobs.length+" sung songs":"")+(ok<rowsList.length?" · "+(rowsList.length-ok)+" failed (see the list — ↻ per clip in its own Localize)":"")+" — captions are being laid from the sung lyrics…","ok");
      if(typeof transcribePack==="function")setTimeout(()=>transcribePack(),300);}
    else busyStop();}
  $("songPackGo").onclick=runPack;
  g.addEventListener("toggle",upN); g.addEventListener("pointerenter",upN);   // the pack may have grown since
  setTimeout(upN,0);
}
// 🎙 Dub · 📢 Voice-over (2.1.47) — speech localization WITHOUT lips, ElevenLabs only. Two separate
// tools on purpose (Val): DUB = the speaker's own voice says the translation (the emergency «we need
// a localization now» path); VOICE-OVER = a different neutral narrator on top, the original voice
// quietly underneath (the «lektor» genre). Each language → its own clip in the pack WITH captions
// (taken from the voice timing — no transcribe needed).
function speechLocInit(g,mode){
  const VO=mode==="vo", P=VO?"vo":"dub";
  g.innerHTML="<summary>"+(VO?"📢 Voice-over · narrator":"🎙 Dub · same voice")+" <sup class='betaTag'>TEST</sup> <span class='chev'>›</span></summary><div class='body'>"
    +"<div class='hint'>"+(VO?"A different, neutral narrator says the translation; the original voice stays underneath, quiet — the classic voice-over genre. Honest, fast, no lips.":
      "The speaker’s OWN voice (a temporary clone) says the translation; the original voice is removed, music and SFX stay. No lip-sync — for urgent localizations.")+" Needs the clip’s transcript (Text → Transcribe).</div>"
    +"<div class='songlangs'>"+SONG_LANGS.map(([c,f])=>"<button type='button' class='on' data-l='"+c+"'>"+f+" "+c.toUpperCase()+"</button>").join("")+"</div>"
    +(VO?"<div class='row'><label title='Empty = guessed from the original voice pitch'>Narrator</label><select id='"+P+"Gender'><option value=''>auto (same gender)</option><option value='female'>female</option><option value='male'>male</option></select></div>":"")
    +"<button type='button' id='"+P+"Go' class='songgo "+(VO?"vo":"dub")+"'>"+(VO?"📢 Voice-over":"🎙 Dub")+" <span id='"+P+"GoN'>→ 5 languages</span></button>"
    +"<div id='"+P+"Prog'></div>"
    +"<div class='hint'>Translations are drafts: a native speaker checks them; promises and numbers go through Legal.</div></div>";
  const esc=t=>String(t==null?"":t).replace(/&/g,"&amp;").replace(/</g,"&lt;");
  const on=()=>[...g.querySelectorAll("[data-l].on")].map(b=>b.dataset.l);
  const upN=()=>{const n=on().length; $(P+"GoN").textContent="→ "+n+" language"+(n===1?"":"s"); $(P+"Go").disabled=!n;};
  g.querySelectorAll("[data-l]").forEach(b=>b.onclick=()=>{b.classList.toggle("on");upN();});
  const prog={};
  const draw=()=>{$(P+"Prog").innerHTML=Object.keys(prog).map(L=>{const x=prog[L], f=(SONG_LANGS.find(z=>z[0]===L)||[])[1]||"";
      return "<div class='songp "+x.st+"'><b>"+f+" "+L.toUpperCase()+"</b><span>"+esc(x.msg||"")+"</span>"
        +(x.st==="done"||x.st==="err"?"<button type='button' class='ghost' data-redo='"+L+"' title='Make this language again'>↻</button>":"<i></i>")
        +(x.url?"<audio controls preload='none' src='"+API+x.url+"'></audio>":"")
        +(x.lines?"<details class='spl'><summary>lines</summary>"+x.lines.map(l=>"<div><s>"+esc(l.src)+"</s><br>"+esc(l.text)+"</div>").join("")+"</details>":"")+"</div>";}).join("");
    $(P+"Prog").querySelectorAll("[data-redo]").forEach(b=>b.onclick=()=>run([b.dataset.redo]));};
  const srcHook=()=>((typeof openHookRef==="function")?openHookRef():null)||editPack[activeHook]||null;
  const curClip=()=>{const h=srcHook(), v=variants[activeVar]||variants.en; const c=(h&&h.clip)||(v&&v.clip)||""; return (typeof mixBaseClip==="function")?mixBaseClip(c):c;};
  async function one(L,words,clip){
    prog[L]={st:"run",msg:"translating · voicing…"}; draw();
    const r=await fetch(API+"/api/speech/localize",{method:"POST",headers:{"Content-Type":"application/json"},
      body:JSON.stringify({file_id:fileId,clip,words,lang:L,mode,gender:VO&&$(P+"Gender")?$(P+"Gender").value:""})});
    const d=await r.json(); if(!r.ok)throw new Error(apiErr(r,d,"localize failed"));
    if(!(await packAdoptOpen()))throw new Error("couldn’t add the clip to the pack");
    const src=srcHook(); const old=hooks.find(h=>h.speechOf===clip+"|"+mode&&h.lang===L);
    const hk=makePackHook(d.clip,API+d.url,L);
    if(src){ if(src.ctrl){hk.ctrl=JSON.parse(JSON.stringify(src.ctrl)); hk.style=toEngineStyle(hk.ctrl);} if(src.trim)hk.trim=JSON.parse(JSON.stringify(src.trim)); }
    if(d.extended&&hk.trim&&+hk.trim[1]>=(+d.orig_duration-0.1))hk.trim[1]=+(+d.orig_duration+ +d.extended).toFixed(3);   // the held last frame stays in
    hk.words=d.words; hk.origWords=JSON.parse(JSON.stringify(d.words)); hk.speechOf=clip+"|"+mode; hk.name=d.clip; locLink(hk,src); locCarryAccents(hk);
    if(old){const pi=editPack.indexOf(old), bi=hooks.indexOf(old); if(pi>=0)editPack[pi]=hk; if(bi>=0)hooks[bi]=hk;} else {hooks.push(hk); editPack.push(hk);}
    prog[L]={st:"done",msg:d.seconds+" s · "+d.voice+(d.sped_up?" · "+d.sped_up+" line(s) sped up":"")+(d.extended?" · last frame held +"+(+d.extended).toFixed(1)+" s":"")+" · in the pack",url:d.url,lines:d.lines}; draw();}
  async function run(list){
    try{if(typeof ensureSessionClip==="function")await ensureSessionClip();}catch(_){}
    const h=srcHook(); const words=(realWords&&realWords.length?realWords:(h&&h.words))||[]; const clip=curClip();
    if(!fileId||!clip){setStatus("Open the clip first.","err");return;}
    if(!words.length){setStatus((VO?"📢":"🎙")+" Transcribe the clip first (Text → Transcribe) — the translation is made from its words.","err");return;}
    $(P+"Go").disabled=true; list.forEach(L=>{prog[L]={st:"wait",msg:"waiting…"};}); draw();
    busyStart((VO?"📢 Voice-over":"🎙 Dub")+" → "+list.map(x=>x.toUpperCase()).join(" · ")+" (the first one also separates voice and music)…");
    let ok=0; const q=list.slice(); const first=q.shift();
    try{await one(first,words,clip); ok++;}catch(e){prog[first]={st:"err",msg:e.message}; draw();}   // first alone: stems / clone are made once
    const worker=async()=>{while(q.length){const L=q.shift(); try{await one(L,words,clip); ok++;}catch(e){prog[L]={st:"err",msg:e.message}; draw();}}};
    await Promise.all([worker(),worker()]);
    if(!VO)fetch(API+"/api/speech/done",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({file_id:fileId,clip})}).catch(()=>{});   // the temporary voice clone goes
    renderHookTiles(); if(typeof renderHookStrip==="function")renderHookStrip(); updateEditButtons();
    if(ok){busyDone((VO?"📢 ":"🎙 ")+ok+" language(s) ready"); setStatus((VO?"📢 ":"🎙 ")+ok+" localized clip(s) in the pack, captions included — open one to check.","ok");} else busyStop();
    upN();}
  $(P+"Go").onclick=()=>run(on());
}
// ⚙ Whisper (offline) — optional on-demand install (2.1.30): team builds ship without it
let _whPoll=null;
function whShowEngine(on){
  if(SUB)return; window._noWhisper=!on;
  const er=$("engineSeg")&&$("engineSeg").closest(".row"); if(er)er.style.display=on?"":"none";
  if(!on&&$("engine").value==="whisper"){$("engine").value="scribe";$("engineSeg").querySelectorAll("button").forEach(b=>b.classList.toggle("active",b.dataset.v==="scribe"));}
  if(typeof updateEditButtons==="function")try{updateEditButtons();}catch(_){}
}
async function whRefresh(){
  try{const r=await fetch(API+"/api/whisper/status",{cache:"no-store"}); if(!r.ok)return; const d=await r.json();
    const busy=d.state==="installing"||d.state==="model", b=$("whInstall");
    $("whStatus").textContent=busy?(d.state==="model"?"⏳ model…":"⏳ applying…"):d.state==="error"?("✕ "+d.error):d.available?"✓ installed":"not installed";
    $("whStatus").style.color=d.state==="error"?"var(--bad,#ff6b6b)":d.available&&!busy?"var(--ok)":"var(--muted)";
    if(b){b.disabled=busy; b.textContent=d.available?"⬇ Download model":"⬇ Install Whisper";}
    $("whLog").textContent=(d.log||[]).join("\n");
    whShowEngine(!!d.available&&!busy||(!!d.available&&d.state==="model"));
    clearTimeout(_whPoll); if(busy)_whPoll=setTimeout(whRefresh,1500);
    else if(d.state==="done"&&!window._whToasted){window._whToasted=true;setStatus("Whisper ready — choose the engine in Text → Transcription.","ok");}
  }catch(_){}
}
$("whInstall").onclick=async()=>{
  $("whInstall").disabled=true; $("whStatus").textContent="⏳ applying…"; window._whToasted=false;
  try{await fetch(API+"/api/whisper/install",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({model:$("whModel").value})});}catch(_){}
  whRefresh();
};
// Accumulated time board (Settings): per-operation totals for today / 7 days / all time,
// plus how often the assembly cache spared a re-encode.
let _statsData=null, _statsRange="today";
const OP_LABEL={transcribe:"Transcribe",render:"Captions bake / Export",assemble:"Assemble (per creative)",
  batch:"Board runs",normalize:"Normalize",dub:"Localize",benchmark:"Speed tests",cache_clear:"Cache cleared"};
function fmtDur(s){s=+s||0;if(s<60)return (Math.round(s*10)/10)+"s";
  const m=Math.floor(s/60);if(m<60)return m+"m "+Math.round(s%60)+"s";return Math.floor(m/60)+"h "+(m%60)+"m";}
function renderStats(){
  const el=$("statsOut");if(!el)return;
  if(!_statsData){el.textContent="—";return;}
  const b=_statsData[_statsRange]||{};
  const ops=Object.keys(b).sort((a,c)=>b[c].total_seconds-b[a].total_seconds);
  if(!ops.length){el.innerHTML="<i>No entries for this period yet.</i>";return;}
  const total=ops.reduce((a,k)=>a+b[k].total_seconds,0);
  let html="<div style='display:flex;flex-direction:column;gap:4px'>";
  ops.forEach(k=>{const v=b[k];
    html+="<div style='display:flex;justify-content:space-between;gap:10px'><span>"+(OP_LABEL[k]||k)
      +" <span style='opacity:.6'>×"+v.count+"</span></span>"
      +"<span style='color:var(--txt);font-variant-numeric:tabular-nums'>"+fmtDur(v.total_seconds)
      +" <span style='opacity:.6'>(median "+fmtDur(v.median_seconds)+")</span></span></div>";});
  html+="</div><div style='margin-top:6px;padding-top:6px;border-top:1px solid var(--line);color:var(--txt)'>Total: <b>"+fmtDur(total)+"</b></div>";
  const c=_statsData.cache||{};
  if(c.hit_rate_pct!=null){
    html+="<div style='margin-top:6px;color:var(--ok)'>Cut cache: "+c.hit_rate_pct+"% without re-encoding ("
      +c.fast_joins+" copy / "+c.reencoded_joins+" re-encode)"
      +(c.encoding_avoided_seconds?("<br>≈ "+fmtDur(c.encoding_avoided_seconds)+" re-encodes saved"
        +(c.encode_realtime_factor?(" <span style='opacity:.6'>(at measured speed "+c.encode_realtime_factor+"x)</span>"):"")):"")
      +"</div>";}
  el.innerHTML=html;
}
async function refreshStats(){
  try{_statsData=await(await fetch(API+"/api/stats")).json();}catch(e){_statsData=null;}
  renderStats();
}
document.querySelectorAll(".statTab").forEach(b=>b.onclick=()=>{
  document.querySelectorAll(".statTab").forEach(x=>x.classList.toggle("active",x===b));
  _statsRange=b.dataset.range;renderStats();});
// Assembly cache: show how much disk the normalized clips take, and let the user wipe it.
async function refreshCacheInfo(){
  const el=$("cacheInfo");if(!el)return;
  try{const d=await(await fetch(API+"/api/cache")).json();
    el.textContent=(d.files||0)+" file(s) · "+(d.mb||0)+" MB";el.title=d.dir||"";
  }catch(e){el.textContent="—";}
}
if($("cacheClear"))$("cacheClear").onclick=async()=>{
  const b=$("cacheClear");b.disabled=true;
  try{const d=await(await fetch(API+"/api/cache/clear",{method:"POST"})).json();
    setStatus("Cache cleared: "+d.removed+" file(s), freed "+d.freed_mb+" MB.","ok");
  }catch(e){setStatus("Couldn’t clear cache: "+e.message,"err");}
  b.disabled=false;refreshCacheInfo();
};
// Built-in speed test: gives the two numbers needed to size cloud render capacity
// (realtime factor + clips/min at N at once), per machine, without the terminal.
if($("benchRun"))$("benchRun").onclick=async()=>{
  const v=variants[activeVar];
  if(!fileId||!(v&&v.clip)){$("benchOut").innerHTML="<span style='color:var(--accent)'>Upload a video and run Transcribe (or Export) to add the clip to the session.</span>";return;}
  const b=$("benchRun"),o=$("benchOut");b.disabled=true;
  const conc=+($("benchConc")?$("benchConc").value:1);
  o.textContent="Rendering test runs… machine is busy.";
  try{const r=await fetch(API+"/api/benchmark",{method:"POST",headers:{"Content-Type":"application/json"},
      body:JSON.stringify({file_id:fileId,clip:v.clip,repeat:2,concurrency:conc})});
    const d=await r.json();if(!r.ok)throw new Error(d.detail||"failed");
    o.innerHTML="<b style='color:var(--ok)'>"+d.realtime_factor+"x realtime</b> · "
      +d.clips_per_min+" clips/min at "+d.concurrency+" at once<br>"
      +"clip "+d.video_seconds+"s → "+d.median_render_seconds+"s per render (median of "+d.runs+")<br>"
      +"<span style='color:var(--muted)'>"+d.encoder+" · "+d.cores+" cores · machine "+d.machine+"</span>";
  }catch(e){o.innerHTML="<span style='color:var(--accent)'>Failed: "+e.message+"</span>";}
  b.disabled=false;
};
$("settingsClose").onclick=()=>$("settingsModal").classList.remove("show");
if($("adamCheck"))$("adamCheck").onclick=async()=>{const o=$("adamStatus"); o.textContent="Checking ADAM…";
  try{const d=await (await fetch(API+"/api/adam/status")).json(); o.innerHTML=d.ok?"<span style='color:var(--ok)'>✓ ADAM answers ("+d.env+") — read-only search is on.</span>":"<span style='color:var(--accent)'>✕ "+(d.error==="not set"?"No key yet — paste it and Save.":String(d.error||"rejected").replace(/</g,"&lt;"))+"</span>";}catch(e){o.textContent="✕ "+e.message;}};
$("settingsModal").onclick=e=>{if(e.target===$("settingsModal"))$("settingsModal").classList.remove("show");};
$("copyMid").onclick=()=>{try{navigator.clipboard.writeText($("machineId").textContent);setStatus("Machine ID copied.","ok");}catch(e){}};
$("settingsSave").onclick=async()=>{
  const _ld=$("libDir")?$("libDir").value.trim():"";
  if(/^[a-z]+:\/\//i.test(_ld)){   // stop the URL before it ever reaches the server
    setStatus("That’s a web link. You need the PATH to a synced folder on this Mac: in Finder, right-click the folder → ⌥⌘C.","err");return;}
  // Atlassian API tokens start with "ATATT" — anything else in this field is almost certainly
  // another service's key (an ADAM token once overwrote a working Jira token this way)
  const _jt=$("jiraToken")?$("jiraToken").value.trim():"";
  if(_jt&&!/^ATATT/.test(_jt)&&!confirm("This doesn’t look like a Jira API token (they start with «ATATT»). Maybe it’s a key for another service (ADAM, ElevenLabs)? Save anyway?"))return;
  try{const r=await fetch(API+"/api/settings",{method:"POST",headers:{"Content-Type":"application/json"},
      body:JSON.stringify({elevenlabs_api_key:$("keyEleven").value,heygen_api_key:$("keyHeygen").value,
        synclab_api_key:($("keySynclab")?$("keySynclab").value:""),wavespeed_api_key:($("keyWavespeed")?$("keyWavespeed").value.trim():""),
        adam_api_key:($("keyAdam")?$("keyAdam").value.trim():""),adam_env:($("adamEnv")?$("adamEnv").value:""),
        jira_email:($("jiraEmail")?$("jiraEmail").value.trim():""),jira_api_token:($("jiraToken")?$("jiraToken").value.trim():""),
        library_dir:_ld})});
    const d=await r.json();
    if(!r.ok)throw new Error(d.detail||"failed");
    $("keyEleven").value="";$("keyHeygen").value="";if($("keyAdam"))$("keyAdam").value="";if($("adamStatus"))$("adamStatus").textContent="ADAM: "+(d.adam_key_present?"✓ key set · "+d.adam_env:"— not set");if($("keySynclab"))$("keySynclab").value="";if($("keyWavespeed"))$("keyWavespeed").value="";
    if($("jiraEmail"))$("jiraEmail").value="";if($("jiraToken"))$("jiraToken").value="";
    $("keysStatus").innerHTML="ElevenLabs: "+(d.scribe_key_present?"✓ set":"— not set")+" &nbsp;·&nbsp; HeyGen: "+(d.heygen_key_present?"✓ set":"— not set")+" &nbsp;·&nbsp; Sync Lab: "+(d.synclab_key_present?"✓ set":"— not set")+" &nbsp;·&nbsp; WaveSpeed: <span id='wsStat'>"+(d.wavespeed_key_present?"checking…":"— not set")+"</span> &nbsp;·&nbsp; Jira: "+(d.jira_configured?("✓ "+(d.jira_email||"set")):"— not set");if(d.wavespeed_key_present)wsCheck();
    jiraReady=!!d.jira_configured;if($("jiraEmail")&&d.jira_email)$("jiraEmail").placeholder=d.jira_email;
    if($("jiraWarn"))$("jiraWarn").style.display=jiraReady?"none":"block";
    if($("libDir")){$("libDir").value="";$("libDir").placeholder=d.library_dir||"(not set)";
      $("libStatus").innerHTML=libStatusHTML(d.library_dir,d.library_exists);}
    if(typeof loadLibrary==="function")loadLibrary();
    setStatus("Settings saved on this Mac.","ok");
  }catch(e){setStatus("Save failed: "+e.message,"err");}
};

function readControls(){return _sentEdit?{..._sentEdit.base}:readPanel();}
function readPanel(){
  return {capCol:$("capCol")?$("capCol").value:"center",capX:$("capX")?+$("capX").value:50,fontFamily:$("fontFamily").value,fontSize:+$("fontSize").value,textColor:$("textColor").value,textCase:$("textCase").value,wrapMode:$("wrapMode").value,maxChars:+$("maxChars").value,maxLines:+$("maxLines").value,marginBottom:+$("marginBottom").value,lineSpacing:+$("lineSpacing").value,
    strokeW:+$("strokeW").value,strokeColor:$("strokeColor").value,strokeOuterW:+$("strokeOuterW").value,strokeOuterColor:$("strokeOuterColor").value,
    shadowOn:$("shadowOn").checked,shX:+$("shX").value,shY:+$("shY").value,shBlur:+$("shBlur").value,shColor:$("shColor").value,
    shadow2On:$("shadow2On")?$("shadow2On").checked:false,sh2X:+($("sh2X")?$("sh2X").value:0),sh2Y:+($("sh2Y")?$("sh2Y").value:4),sh2Blur:+($("sh2Blur")?$("sh2Blur").value:0),sh2Color:$("sh2Color")?$("sh2Color").value:"#000000",
    strokeOn:$("strokeOn")?$("strokeOn").checked:true,
    plateShadowOn:$("plateShadowOn")?$("plateShadowOn").checked:false,pshX:+($("pshX")?$("pshX").value:0),pshY:+($("pshY")?$("pshY").value:8),pshBlur:+($("pshBlur")?$("pshBlur").value:0),pshColor:$("pshColor")?$("pshColor").value:"#000000",
    plateOn:$("plateOn").checked,plateLine:$("plateLine").checked,plateFull:$("plateFull").checked,plateShape:$("plateShape").value||"rect",platePart:$("platePart").value||"all",plateColor2:$("plateColor2").value,chatSide:$("chatSide").value||"",textAlign:$("textAlign").value||"center",line2On:$("line2On").checked,line2Color:$("line2Color").value,keyAuto:$("keyAuto").value||"",blendMode:$("blendMode").value||"",plateColor:$("plateColor").value,plateAlpha:+$("plateAlpha").value,platePadX:+$("platePadX").value,platePadY:+$("platePadY").value,plateRadius:+$("plateRadius").value,boxOffsetY:+$("boxOffsetY").value,
    karaokeOn:$("karaokeOn").checked,karaokeColor:$("karaokeColor").value,karaokeScope:($("karaokeScope")||{}).value||"word",karaokeFont:($("karaokeFont")||{}).value||"",kpOn:$("kpOn").checked,kpColor:$("kpColor").value,kpPadX:+$("kpPadX").value,kpPadY:+$("kpPadY").value,kpRadius:+$("kpRadius").value,
    gradC0:$("gradC0")?$("gradC0").value:"#ff5a2c",gradC1:$("gradC1")?$("gradC1").value:"#ffd400",gradDir:$("gradDir")?$("gradDir").value:"vertical",gradText:$("gradText")?$("gradText").checked:false,gradActive:$("gradActive")?$("gradActive").checked:false,gradPlate:$("gradPlate")?$("gradPlate").checked:false,
    scrimOn:$("scrimOn").checked,scrimColor:$("scrimColor").value,scrimAlpha:+$("scrimAlpha").value,scrimFeather:+$("scrimFeather").value,scrimFade:+($("scrimFade")?$("scrimFade").value:0.25),
    animType:$("animType")?$("animType").value:"none",animSpeed:+($("animSpeed")?$("animSpeed").value:0.25),animStrength:+($("animStrength")?$("animStrength").value:1),
    animIn:$("animIn")?$("animIn").value:"none",animOut:$("animOut")?$("animOut").value:"none",animIO:+($("animIO")?$("animIO").value:0.2),animFps:+($("animFps")?$("animFps").value:0)||0,
    animCursor:$("animCursor").checked,cutFinish:$("cutFinish").checked,
    holdLast:$("holdLast")?$("holdLast").checked:false,
    punct:punctMode($("punct")?$("punct").value:"qe"),...accMainRead(),accentsX:readAccentsX(),palette:readPalette(),charsOn:$("charsOn")?$("charsOn").checked:true,...lyrRead()};
}
function writeControls(s){
  const set=(id,v)=>{const el=$(id);if(!el)return;if(el.tagName==="SELECT")el.dataset.want=v==null?"":v;   /* 2.22.1: kept for a list filled later (fonts load slowly) */
    if(el.type==="checkbox")el.checked=!!v;else el.value=v;const l=$(id+"V");if(l){if(l.tagName==="INPUT")l.value=v;else l.textContent=v;}};
  if(typeof fillAccFont==="function")fillAccFont();
  if(typeof lyrFillFonts==="function")lyrFillFonts();
  if(typeof accBeforeWrite==="function")accBeforeWrite(s);
  if("plateOn" in s&&!("plateShape" in s)){set("plateShape","rect"); set("platePart","all");}
  if("plateOn" in s&&!("chatSide" in s))set("chatSide","");
  if("plateOn" in s&&!("cutFinish" in s)){set("cutFinish",false); set("animCursor",true);}   // ✂ 2.36.0: a project from before keeps its cuts as they were
  if("plateOn" in s&&!("blendMode" in s))set("blendMode","");   // ◐ 2.37.0
  if("plateOn" in s&&!("keyAuto" in s)){set("textAlign","center"); set("line2On",false); set("keyAuto","");}   // 2.31.0: a style saved before the bands must not keep the last clip's one
  for(const k of STYLE_IDS) if(k in s) set(k,s[k]);
  if(typeof accUiSync==="function")accUiSync();
  if("palette" in s&&$("paletteJson")){$("paletteJson").value=JSON.stringify(s.palette||[]); if(typeof renderPalette==="function")renderPalette();}
  if(typeof renderAccTabs==="function")renderAccTabs();
  if(typeof animSummary==="function")animSummary();
  if(typeof lyrQuickSync==="function")lyrQuickSync();
  if("fontFamily" in s && s.fontFamily) applyStyleFont(s.fontFamily);   // sync dropdown + customFontName + load font so preview AND render use the style's font (not a stale one)
  if($("caseSeg"))updateCaseSeg();
  if($("punct")){$("punct").value=punctMode("punct" in s?s.punct:"qe");updatePunctSeg();}
  if($("linesSeg"))updateLinesSeg();
  if($("wrapSeg"))updateWrapSeg();
}
// Make the whole font pipeline follow a style's font: match the dropdown option by family,
// then setFont (which sets #fontFamily + customFontName + loads the face). Without this, a
// preset's font set only #fontFamily while a STALE customFontName still overrode the render.
function applyStyleFont(family){
  const sel=$("fontSelect"); let file=null;
  if(sel){for(const o of sel.options){ if(o.value.replace(/\.(ttf|otf|ttc)$/i,"")===family){file=o.value;break;} }}
  if(file){ sel.value=file; setFont(file); }
  else { $("fontFamily").value=family; customFontName=family+".ttf"; }   // font not in /fonts → best-effort (render tries <family>.ttf)
}

// STICKY STYLE: remember the last style the designer set and restore it on every new
// file load and on app restart — so captions never snap back to the default preset.
function saveLastStyle(){try{localStorage.setItem("cs_last_style",JSON.stringify(toEngineStyle(readControls())));}catch(e){}}
function loadLastStyle(){try{const s=localStorage.getItem("cs_last_style");return s?fromEngineStyle(JSON.parse(s)):null;}catch(e){return null;}}

// convert UI control object -> engine JSON schema
// the file of a font: the panel's own one, else the one in the list. 2.7: toEngineStyle is also called for clips that are NOT open,
// and used to give them all the font (and the faces) of the open one.
function fontFileOf(family){const bare=f=>String(f||"").replace(/\.(ttf|otf|ttc)$/i,""); if(customFontName&&bare(customFontName)===family)return customFontName;
  const o=[...(($("fontSelect")||{}).options||[])].find(x=>bare(x.value)===family); return o?o.value:family+".ttf";}
function toEngineStyle(s,holder){   // holder = whose clip it is (default: the open one)
  const arr=(h,a=255)=>{const[r,g,b]=hexToRgb(h);return[r,g,b,a];};
  return {...(s.textAlign==="left"?{text_align:"left"}:{}),...(s.line2On?{line2_color:arr(s.line2Color||"#ffd08a")}:{}),...(s.keyAuto?{auto_accent:s.keyAuto}:{}),...(s.blendMode?{blend:s.blendMode}:{}),font_name:fontFileOf(s.fontFamily),font_size:s.fontSize,text_color:arr(s.textColor),
    cap_col:s.capCol||"center",cap_x:(s.capX!=null&&s.capX!=="")?(+s.capX)/100:null,   // ▯ 16:9 / 1:1 caption column
    text_case:s.textCase==="none"?"":s.textCase,wrap_mode:s.wrapMode||"chars",max_chars_per_line:(s.wrapMode==="words")?15:s.maxChars,words_per_line:(s.wrapMode==="words")?s.maxChars:3,max_lines:s.maxLines,line_spacing:s.lineSpacing,margin_bottom:s.marginBottom,box_offset_y:s.boxOffsetY,force_single_line:s.maxLines===1,punctuation:punctToEngine(s.punct),
    stroke_on:s.strokeOn!==false,stroke:{width:s.strokeW,color:arr(s.strokeColor)},stroke_outer:{width:s.strokeOuterW,color:arr(s.strokeOuterColor)},
    shadow:{enabled:s.shadowOn,offset_x:s.shX,offset_y:s.shY,glow_blur:s.shBlur,color:arr(s.shColor)},
    shadow2:{enabled:s.shadowOn&&s.shadow2On,offset_x:s.sh2X,offset_y:s.sh2Y,glow_blur:s.sh2Blur,color:arr(s.sh2Color)},
    plate_shadow:{enabled:s.plateShadowOn,offset_x:s.pshX,offset_y:s.pshY,glow_blur:s.pshBlur,color:arr(s.pshColor)},
    plate:{enabled:s.plateOn,per_line:s.plateLine,full_width:s.plateFull,...(s.plateShape&&s.plateShape!=="rect"?{shape:s.plateShape}:{}),...(s.platePart&&s.platePart!=="all"?{part:s.platePart}:{}),...(s.plateShape==="tape"||s.plateShape==="bubble"?{color2:arr(s.plateColor2||"#e2332a")}:{}),...(s.plateShape==="bubble"&&s.chatSide?{side:s.chatSide}:{}),color:arr(s.plateColor,s.plateAlpha),pad_x:s.platePadX,pad_y:s.platePadY,border_radius:s.plateRadius},
    scrim:{enabled:s.scrimOn,color:arr(s.scrimColor,s.scrimAlpha),pad:40,feather:s.scrimFeather,fade:s.scrimFade},
    animation:(a=>({type:a.animType||"none",speed:a.animSpeed,strength:(a.animStrength==null||isNaN(+a.animStrength))?1:+a.animStrength,in:a.animIn||"none",out:a.animOut||"none",io:+a.animIO||0.2,...(+a.animFps?{fps:+a.animFps}:{}),...(a.animCursor===false?{cursor:false}:{})}))(animEff(s)),...(s.cutFinish?{cut_finish:true}:{}),hold_last:!!s.holdLast,
    karaoke:{enabled:s.karaokeOn,active_color:arr(s.karaokeColor),scope:s.karaokeScope||"word",font_name:s.karaokeFont||""},accent:accentToEngine(s,arr),accents:(s.accentsX||[]).map(a=>({id:a.id,name:a.name||"",...accentToEngine({...ACC_DEF,...a},arr)})),palette:(s.palette||[]).map(p=>({id:p.id,name:p.name||"",color:arr(p.color||"#ffffff"),stroke:p.stroke?arr(p.stroke):null})),palette_on:s.charsOn!==false,lyrics:lyrToEngine(s,arr,holder),
    gradient:{colors:[arr(s.gradC0),arr(s.gradC1)],direction:s.gradDir||"vertical",on_text:!!s.gradText,on_active:!!s.gradActive,on_plate:!!s.gradPlate},
    karaoke_plate:{enabled:s.kpOn,color:arr(s.kpColor),pad_x:s.kpPadX,pad_y:s.kpPadY,border_radius:s.kpRadius}};
}


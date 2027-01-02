// ---------- 🎵 Lyrics (SUNO): kinetic captions; the layout is the server's (engine/lyrics.py) ----------
/* ◆ 2.33.0 · lockups (= engine LOOKS): anim / out = their own entrance, grad = the two key colours as one gradient */
const LYR_LOOKS={
  letter_trail:{base:150,align:"stairs",hero:["#62deff","#1c8ffc"],grad:"v",mid:"#ffffff",small:"#ffffff",fh:"Inter_Tight/InterTight-SemiBold.ttf",fm:"Inter_Tight/InterTight-Bold.ttf",fs:"Inter_Tight/InterTight-Medium.ttf",anim:"trail",out:"none"},
  slide_stack:{base:150,align:"stairs",hero:["#ffffff","#ffffff"],mid:"#ffffff",small:"#ffffff",fh:"Inter_Tight/InterTight-SemiBold.ttf",fm:"Inter_Tight/InterTight-Bold.ttf",fs:"Inter_Tight/InterTight-Medium.ttf",anim:"stack",out:"none"},
  letter_blur:{base:190,align:"stairs",hero:["#ffffff","#ffffff"],mid:"#ffffff",small:"#ffffff",fh:"Inter_Tight/InterTight-Black.ttf",fm:"Inter_Tight/InterTight-Bold.ttf",fs:"Inter_Tight/InterTight-Light.ttf",anim:"blur",out:"fade"},
  mixed_lockup:{base:235,align:"center",hero:["#ffffff","#ffffff"],mid:"#ffcd30",small:"#ffffff",fh:"Anton-Regular.ttf",fm:"Instrument_Serif/InstrumentSerif-Italic.ttf",fs:"Inter_Tight/InterTight-SemiBold.ttf",anim:"lockup",out:"fade"},
  gold_hero:{base:230,align:"center",hero:["#fc9502","#fecc38"],grad:"h",mid:"#fffcff",small:"#fffcff",fh:"Noto_Sans/NotoSans-Bold.ttf",fm:"Noto_Sans/NotoSans-Regular.ttf",fs:"Noto_Sans/NotoSans-Regular.ttf",anim:"wipe",out:"fade"},
  reflection:{base:185,align:"center",hero:["#8fe0ff","#8fe0ff"],mid:"#fffdf6",small:"#fffdf6",fh:"Poppins/Poppins-ExtraBold.ttf",fm:"Instrument_Serif/InstrumentSerif-Italic.ttf",fs:"Instrument_Serif/InstrumentSerif-Italic.ttf",anim:"reflect",out:"fade"},
  difference:{base:215,align:"center",hero:["#ffffff","#ffffff"],mid:"#ffffff",small:"#ffffff",fh:"Kaushan_Script/KaushanScript-Regular.ttf",fm:"Inter_Tight/InterTight-Bold.ttf",fs:"Inter_Tight/InterTight-Bold.ttf",anim:"blur",out:"fade",blend:1},
  // = engine/lyrics.py LOOKS (fh / fm / fs = A⁺ / A / a fonts; sw / sc = the look's outline)
  doodle:{base:150,align:"zigzag",hero:["#ffaac8","#c4b0ff"],mid:"#fffaf0",small:"#fffaf0",fh:"Rubik/Rubik-Black.ttf",fm:"Rubik/Rubik-Black.ttf",fs:"Rubik/Rubik-ExtraBold.ttf",sw:6,sc:"#1a161e"},
  ink:{base:150,align:"stairs",hero:["#7c3aed","#e24878"],mid:"#1e1a22",small:"#1e1a22",fh:"Permanent_Marker/PermanentMarker-Regular.ttf",fm:"Figtree/Figtree-Black.ttf",fs:"Figtree/Figtree-Bold.ttf"},
  sticker:{base:140,align:"center",hero:["#ffc478","#96dcb4"],mid:"#1a161e",small:"#1a161e",fh:"Bungee/Bungee-Regular.ttf",fm:"Figtree/Figtree-Black.ttf",fs:"Figtree/Figtree-Black.ttf",sw:7,sc:"#ffffff"},
  serif_bold:{base:150,align:"auto",hero:["#4aa3ff","#f7c948"],mid:"#f7c948",small:"#ffffff",fh:"PlayfairDisplay-ExtraBold.ttf",fm:"PlayfairDisplay-ExtraBold.ttf",fs:"PlayfairDisplay-ExtraBold.ttf"},
  serif_script:{base:135,align:"zigzag",hero:["#ff5fb8","#ff5fb8"],mid:"#ffffff",small:"#ffffff",fh:"DancingScript-Bold.ttf",fm:"PlayfairDisplay-ExtraBold.ttf",fs:"PlayfairDisplay-ExtraBold.ttf"},
  bold_sans:{base:160,align:"center",hero:["#ffd400","#ff5a2c"],mid:"#ffffff",small:"#ffffff",fh:"Anton-Regular.ttf",fm:"Poppins-Bold.ttf",fs:"Poppins-Bold.ttf"},
  editorial:{base:140,align:"auto",hero:["#ffd6a5","#ffd6a5"],mid:"#ffffff",small:"#ffffff",fh:"Lora/Lora-BoldItalic.ttf",fm:"Montserrat/Montserrat-Black.ttf",fs:"Montserrat/Montserrat-SemiBold.ttf"},
  poster:{base:175,align:"center",hero:["#ff3b30","#ffffff"],mid:"#ffffff",small:"#ffffff",fh:"BebasNeue-Regular.ttf",fm:"Anton-Regular.ttf",fs:"Inter_24pt-Bold.ttf"},
  marker_pop:{base:140,align:"zigzag",hero:["#beff3c","#ff78c8"],mid:"#ffffff",small:"#ffffff",fh:"Pacifico-Regular.ttf",fm:"Rubik/Rubik-Black.ttf",fs:"Rubik/Rubik-SemiBold.ttf"},
  handwritten:{base:150,align:"stairs",hero:["#ffc83c","#ffc83c"],mid:"#ffecc8",small:"#ffffff",fh:"Caveat-Bold.ttf",fm:"Raleway/Raleway-Black.ttf",fs:"Raleway/Raleway-ExtraBold.ttf"},
  slab:{base:150,align:"left",hero:["#ff8050","#78c8ff"],mid:"#ffffff",small:"#ffffff",fh:"Roboto/RobotoSlab-Black.ttf",fm:"Roboto/Roboto_Condensed-Black.ttf",fs:"Roboto/Roboto-ExtraBold.ttf"},
  luxe:{base:135,align:"center",hero:["#e9c46a","#e9c46a"],mid:"#ffffff",small:"#ffffff",fh:"PlayfairDisplay-ExtraBold.ttf",fm:"Lora/Lora-Bold.ttf",fs:"Montserrat/Montserrat-SemiBold.ttf"},
  street:{base:150,align:"auto",hero:["#00ffaa","#ffffff"],mid:"#ffffff",small:"#ffffff",fh:"ArchivoBlack-Regular.ttf",fm:"FrancoisOne-Regular.ttf",fs:"Oswald-Bold.ttf",sw:3,sc:"#000000"},
  soft_round:{base:150,align:"auto",hero:["#ffaac8","#aadcff"],mid:"#ffffff",small:"#ffffff",fh:"Figtree/Figtree-Black.ttf",fm:"Figtree/Figtree-ExtraBold.ttf",fs:"Figtree/Figtree-Bold.ttf"},
  script_mix:{base:150,align:"zigzag",hero:["#ff5f5f","#ff5f5f"],mid:"#ffffff",small:"#ffffff",fh:"DancingScript-Bold.ttf",fm:"Oswald-Bold.ttf",fs:"Lato-Black.ttf"},
  fatface:{base:160,align:"auto",hero:["#ff5c39","#ffd600"],mid:"#ffffff",small:"#ffffff",fh:"Abril_Fatface/AbrilFatface-Regular.ttf",fm:"Space_Grotesk/static/SpaceGrotesk-Bold.ttf",fs:"Space_Grotesk/static/SpaceGrotesk-Medium.ttf"},
  instrument:{base:175,align:"auto",hero:["#fff0e1","#fff0e1"],mid:"#ffffff",small:"#ffffff",fh:"Instrument_Serif/InstrumentSerif-Italic.ttf",fm:"Unbounded/static/Unbounded-Black.ttf",fs:"Space_Grotesk/static/SpaceGrotesk-Medium.ttf"},
  marker_hand:{base:150,align:"zigzag",hero:["#ffe600","#ff5a5a"],mid:"#ffffff",small:"#ffffff",fh:"Permanent_Marker/PermanentMarker-Regular.ttf",fm:"Bungee/Bungee-Regular.ttf",fs:"Space_Grotesk/static/SpaceGrotesk-Bold.ttf"},
  retro:{base:150,align:"stairs",hero:["#ff8c3c","#ff5fa0"],mid:"#fff0d2",small:"#ffffff",fh:"Shrikhand/Shrikhand-Regular.ttf",fm:"DM_Serif_Display/DMSerifDisplay-Regular.ttf",fs:"Syne/static/Syne-Bold.ttf"},
  tech_wide:{base:130,align:"left",hero:["#78ffc8","#ffffff"],mid:"#ffffff",small:"#ffffff",fh:"Unbounded/static/Unbounded-Black.ttf",fm:"Syne/static/Syne-ExtraBold.ttf",fs:"Space_Grotesk/static/SpaceGrotesk-Medium.ttf"},
  serif_duo:{base:150,align:"center",hero:["#ffb6c8","#ffb6c8"],mid:"#ffffff",small:"#ffffff",fh:"DM_Serif_Display/DMSerifDisplay-Italic.ttf",fm:"DM_Serif_Display/DMSerifDisplay-Regular.ttf",fs:"Syne/static/Syne-SemiBold.ttf"},
  block_poster:{sw:3,sc:"#000000",base:140,align:"center",hero:["#ffd600","#00c8ff"],mid:"#ffffff",small:"#ffffff",fh:"Bungee/Bungee-Regular.ttf",fm:"Unbounded/static/Unbounded-Bold.ttf",fs:"Syne_Mono/SyneMono-Regular.ttf"},
  tactile:{base:150,align:"zigzag",hero:["#ffaa5a","#bea0ff"],mid:"#ffffff",small:"#ffffff",fh:"Syne_Tactile/SyneTactile-Regular.ttf",fm:"Syne/static/Syne-ExtraBold.ttf",fs:"Syne_Mono/SyneMono-Regular.ttf"}};
function lyrRead(){const v=id=>$(id)?$(id).value:"", c=id=>!!($(id)&&$(id).checked);
  return {lyrOn:c("lyrOn"),lyrLook:v("lyrLook")||"serif_bold",lyrAlign:v("lyrAlign")||"auto",lyrZone:v("lyrZone")||"0.3,0.62",lyrBase:+v("lyrBase")||150,lyrPause:+v("lyrPause")||0.6,
    lyrHero1:v("lyrHero1"),lyrHero2:v("lyrHero2"),lyrHeroGrad:v("lyrHeroGrad")||"",lyrMid:v("lyrMid"),lyrSmall:v("lyrSmall"),lyrFontHero:v("lyrFontHero"),lyrFontMid:v("lyrFontMid"),lyrFontText:v("lyrFontText"),lyrShadow:$("lyrShadow")?$("lyrShadow").checked:true,lyrCut:c("lyrCut"),lyrSeed:+v("lyrSeed")||0,lyrTilt:+v("lyrTilt")||0,
    lyrStrokeOn:c("lyrStrokeOn"),lyrStrokeW:+v("lyrStrokeW")||6,lyrStrokeC:v("lyrStrokeC")||"#1a161e",lyrBack:v("lyrBack")||"off",lyrAvoid:c("lyrAvoid"),
    lyrAnimIn:v("lyrAnimIn"),lyrAnimType:v("lyrAnimType"),lyrAnimOut:v("lyrAnimOut"),lyrAnimSpeed:+v("lyrAnimSpeed")||0,lyrFps:+v("lyrFps")||0,
    lyrHeroFx:v("lyrHeroFx")||"",lyrHeroFx2:v("lyrHeroFx2")||"",lyrHeroFxAmt:+v("lyrHeroFxAmt")||100,lyrHeroFxSpd:+v("lyrHeroFxSpd")||1,lyrHeroFxFps:+v("lyrHeroFxFps")||0,lyrHeroFxLoop:$("lyrHeroFxLoop")?$("lyrHeroFxLoop").checked:true,
    lyrMidFx:v("lyrMidFx")||"",lyrMidFx2:v("lyrMidFx2")||"",lyrMidFxAmt:+v("lyrMidFxAmt")||100,lyrMidFxSpd:+v("lyrMidFxSpd")||1,lyrMidFxFps:+v("lyrMidFxFps")||0,lyrMidFxLoop:$("lyrMidFxLoop")?$("lyrMidFxLoop").checked:true};}
// ⚡ 2.2.16: Kinetic captions have their OWN animation (Kinetic → Kinetic animation); empty = like the Animation
// group. So a clip can have plain captions that fade and kinetic ones that slam. Engine + preview read this.
function animEff(s){if(!s||!s.lyrOn)return s; const o={...s};
  if(s.lyrAnimIn)o.animIn=s.lyrAnimIn; if(s.lyrAnimType)o.animType=s.lyrAnimType; if(s.lyrAnimOut)o.animOut=s.lyrAnimOut; if(+s.lyrAnimSpeed>0)o.animSpeed=+s.lyrAnimSpeed; return o;}
function lyrToEngine(s,arr,holder){ if(!s.lyrOn)return {enabled:false};
  const L=LYR_LOOKS[s.lyrLook]||LYR_LOOKS.serif_bold, z=String(s.lyrZone||"0.3,0.62").split(",").map(Number);
  const fs=s.lyrFontText||L.fs||L.ft, fm=s.lyrFontMid||L.fm||s.lyrFontText||L.ft, fh=s.lyrFontHero||L.fh;   /* 2.22.5: A «as look» = the look's own mid font, not the a font you picked */
  return {enabled:true,look:s.lyrLook,align:s.lyrAlign||"auto",zone:z,base:+s.lyrBase||L.base,pause:+s.lyrPause||0.6,seed:+s.lyrSeed||0,
    fonts:{small:fs,mid:fm,hero:fh},colors:{small:arr(s.lyrSmall||L.small),mid:arr(s.lyrMid||L.mid),hero:[arr(s.lyrHero1||L.hero[0]),arr(s.lyrHero2||L.hero[1])]},
    hero_grad:s.lyrHeroGrad||"",shadow:{enabled:s.lyrShadow!==false},cut_split:!!s.lyrCut,tilt:+s.lyrTilt||0,
    ...(s.lyrStrokeOn?{stroke:{width:+s.lyrStrokeW||6,color:arr(s.lyrStrokeC||"#1a161e")},stroke_custom:true}:{}),
    backdrop:{mode:s.lyrBack||"off"},anim:{in:s.lyrAnimIn||"",type:s.lyrAnimType||"",out:s.lyrAnimOut||"",speed:+s.lyrAnimSpeed||0},fps:+s.lyrFps||0,
    hero_fx:(s.lyrHeroFx||s.lyrHeroFx2)?{motion:s.lyrHeroFx||"",motion2:s.lyrHeroFx2||"",motion_amt:(+s.lyrHeroFxAmt||100)/100,motion_speed:+s.lyrHeroFxSpd||1,motion_fps:+s.lyrHeroFxFps||0,motion_once:s.lyrHeroFxLoop===false}:null,
    mid_fx:(s.lyrMidFx||s.lyrMidFx2)?{motion:s.lyrMidFx||"",motion2:s.lyrMidFx2||"",motion_amt:(+s.lyrMidFxAmt||100)/100,motion_speed:+s.lyrMidFxSpd||1,motion_fps:+s.lyrMidFxFps||0,motion_once:s.lyrMidFxLoop===false}:null,
    ...(s.lyrAvoid?{avoid_faces:true,faces:faceList(holder)}:{}),
    ...((typeof safeOn!=="undefined"&&safeOn)?{safe:(SAFE_MARGINS[ratio]||SAFE_MARGINS["9:16"])}:{})};}
function lyrFromEngine(l,hx){ if(!l||!l.enabled)return {lyrOn:false};
  const c=l.colors||{}, h=c.hero||[], f=l.fonts||{}, LL=LYR_LOOKS[l.look]||LYR_LOOKS.serif_bold;
  return {lyrOn:true,lyrLook:l.look||"serif_bold",lyrAlign:l.align||"auto",lyrZone:(l.zone||[0.3,0.62]).join(","),lyrBase:+l.base||150,lyrPause:+l.pause||0.6,lyrSeed:+l.seed||0,
    lyrHero1:h[0]?hx(h[0]):"#4aa3ff",lyrHero2:h[1]?hx(h[1]):(h[0]?hx(h[0]):"#f7c948"),lyrHeroGrad:l.hero_grad||"",lyrMid:c.mid?hx(c.mid):"#f7c948",lyrSmall:c.small?hx(c.small):"#ffffff",
    lyrFontHero:f.hero||"",lyrFontMid:(f.mid&&f.mid!==(LL.fm||f.small))?f.mid:"",   /* 2.22.5: a saved mid that isn't the look's stays yours (old projects look the same) */lyrFontText:f.small||f.mid||"",lyrShadow:!(l.shadow&&l.shadow.enabled===false),lyrCut:!!l.cut_split,lyrTilt:+l.tilt||0,
    lyrStrokeOn:!!l.stroke_custom,lyrStrokeW:(l.stroke_custom&&l.stroke)?(+l.stroke.width||6):6,lyrStrokeC:(l.stroke_custom&&l.stroke&&l.stroke.color)?hx(l.stroke.color):"#1a161e",
    lyrBack:(l.backdrop&&l.backdrop.mode)||"off",lyrAvoid:!!l.avoid_faces,
    lyrAnimIn:(l.anim&&l.anim.in)||"",lyrAnimType:(l.anim&&l.anim.type)||"",lyrAnimOut:(l.anim&&l.anim.out)||"",lyrAnimSpeed:+((l.anim&&l.anim.speed)||0),lyrFps:+(l.fps||0),
    ...(()=>{const o={}, LK=["marker","pulse","glow","flicker","circle"]; [["Hero",l.hero_fx],["Mid",l.mid_fx]].forEach(([k,f])=>{f=f||{}; const mv=LK.includes(f.motion)?"":(f.motion||"");
      o["lyr"+k+"Fx"]=mv; o["lyr"+k+"Fx2"]=f.motion2||(LK.includes(f.motion)?f.motion:""); o["lyr"+k+"FxAmt"]=Math.round((f.motion_amt||1)*100); o["lyr"+k+"FxSpd"]=f.motion_speed||1; o["lyr"+k+"FxFps"]=f.motion_fps||0; o["lyr"+k+"FxLoop"]=!f.motion_once;}); return o;})()};}
// 🙂 BETA · Avoid faces: MediaPipe Face Detector in the browser (this Mac; frames never leave it).
// Every 0.5 s of the clip → face boxes (0..1) on the clip holder → the layout moves a block off a face.
let _fd=null, _fdBusy=false;
const FD_VER="0.10.14";
async function faceDetector(){ if(_fd)return _fd;
  const vision=await import("https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@"+FD_VER+"/vision_bundle.mjs");
  const fs=await vision.FilesetResolver.forVisionTasks("https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@"+FD_VER+"/wasm");
  _fd=await vision.FaceDetector.createFromOptions(fs,{baseOptions:{modelAssetPath:"https://storage.googleapis.com/mediapipe-models/face_detector/blaze_face_short_range/float16/1/blaze_face_short_range.tflite",delegate:"CPU"},runningMode:"IMAGE",minDetectionConfidence:0.45});
  return _fd;}
function faceList(holder){try{const o=holder||cutHolder(); return (o&&o.faces&&o.faces.clip===(o.clip||"")&&o.faces.list)||[];}catch(_){return [];}}
async function detectFaces(){ const o=cutHolder(); if(!o||_fdBusy||!videoLoaded)return; _fdBusy=true; const info=$("lyrAvoidInfo");
  try{ if(info)info.textContent="⏳ loading detector…"; const fd=await faceDetector();
    const v=document.createElement("video"); v.muted=true; v.preload="auto"; v.src=video.currentSrc||video.src;
    await new Promise((res,rej)=>{v.onloadeddata=res; v.onerror=()=>rej(new Error("video")); setTimeout(()=>rej(new Error("timeout")),15000);});
    const dur=v.duration||video.duration||0, vw=v.videoWidth||1080, vh=v.videoHeight||1920, cv=document.createElement("canvas"), c=cv.getContext("2d");
    // the whole frame + three overlapping bands, each scaled up: the detector is a close-up model, a face
    // that is small in a 9:16 frame is found only when its band is enlarged
    const passes=[[0,1],[0,0.5],[0.25,0.5],[0.5,0.5]];
    const iou=(a,b)=>{const x0=Math.max(a[0],b[0]),y0=Math.max(a[1],b[1]),x1=Math.min(a[2],b[2]),y1=Math.min(a[3],b[3]); const i=Math.max(0,x1-x0)*Math.max(0,y1-y0);
      const u=(a[2]-a[0])*(a[3]-a[1])+(b[2]-b[0])*(b[3]-b[1])-i; return u>0?i/u:0;};
    const list=[]; let n=0;
    for(let t=0.15;t<dur;t+=0.5){ v.currentTime=t; await new Promise(r=>{const f=()=>{v.removeEventListener("seeked",f);r();}; v.addEventListener("seeked",f); setTimeout(r,1500);});
      let found=[];
      for(const [sy,sh] of passes){const W=480, H=Math.round(W*(vh*sh)/vw); cv.width=W; cv.height=H; c.drawImage(v,0,vh*sy,vw,vh*sh,0,0,W,H);
        const r=fd.detect(cv);
        (r.detections||[]).forEach(d=>{const sc=(d.categories&&d.categories[0]&&d.categories[0].score)||0; if(sc<0.6)return; const bb=d.boundingBox;
          const box=[bb.originX/W, sy+bb.originY/H*sh, (bb.originX+bb.width)/W, sy+(bb.originY+bb.height)/H*sh, sc];
          const k=found.findIndex(f=>iou(f,box)>0.3); if(k<0)found.push(box); else if(found[k][4]<sc)found[k]=box;});}
      const b=found.map(x=>x.slice(0,4).map(q=>+Math.max(0,Math.min(1,q)).toFixed(3)));
      if(b.length){list.push({t:+t.toFixed(2),b}); n++;}
      if(info)info.textContent="🔍 "+Math.round(t/dur*100)+"%";}
    o.faces={clip:o.clip||"",list}; if(info)info.textContent=n?("🙂 faces in "+n+" frames"):"no faces found";
    setStatus(n?"🙂 Faces found in "+n+" frames — Kinetic blocks avoid them.":"🙂 No faces found — layout unchanged.","ok");
    if(typeof lyrChanged==="function")lyrChanged();
  }catch(e){ if(info)info.textContent="⚠ detector failed to load"; setStatus("🙂 Avoid faces: "+(e&&e.message||e)+" (internet needed once to download the detector).","err");}
  _fdBusy=false;}
document.addEventListener("click",e=>{if(e.target&&e.target.id==="lyrAvoidInfo"&&!_fdBusy){const o=cutHolder(); if(o){o.faces=null; detectFaces();}}});   // click the result = detect again
setInterval(()=>{const a=$("lyrAvoid"); if(!a||!a.checked||_fdBusy)return; try{const o=cutHolder(); if(o&&videoLoaded&&(!o.faces||o.faces.clip!==(o.clip||"")))detectFaces();}catch(_){}},1000);
// ---------- 🌐 Translate captions (BETA): the EN audio stays, each caption / Kinetic block gets its
// translation on the EN block's own timing. Languages live on the clip: o.capLangs = {en:{words}, es:{words}…}
const CT_LANGS=[["es","ES","🇪🇸"],["fr","FR","🇫🇷"],["de","DE","🇩🇪"],["it","IT","🇮🇹"],["pt","PT","🇧🇷"]];
const CT_FLAG={en:"🇬🇧",es:"🇪🇸",fr:"🇫🇷",de:"🇩🇪",it:"🇮🇹",pt:"🇧🇷"};
const _ctPick=new Set(["es","fr","de","it","pt"]); let _ctBlock=false, _ctPack=true;
// the language bar lives in the Text panel, under Text / Captions / Sentences
function capTransRender(){ let bar=$("langBar"); const row=document.querySelector("#grpTranscribe .tvrow");
  if(!bar&&row){bar=document.createElement("div"); bar.id="langBar"; bar.className="langbar"; row.insertAdjacentElement("afterend",bar);}
  if(!bar)return; const o=cutHolder(), L=(o&&o.capLangs)||null, cur=(o&&o.capCur)||"en";
  const has=!!(realWords&&realWords.length);
  bar.style.display=has?"":"none";
  const html=(L?["en",...CT_LANGS.map(x=>x[0])].filter(k=>L[k]).map(k=>"<button type='button' class='lchip"+(k===cur?" on":"")+"' data-ctshow='"+k+"' title='"+(k==="en"?"Original":"Translation")+" · click — show and edit · right-click — language menu'>"+CT_FLAG[k]+" "+k.toUpperCase()+"</button>").join(""):"<span class='lhint'>🇬🇧 EN</span>")
    +"<button type='button' class='lchip add' id='ctOpen' title='Translate captions (audio stays in English) · BETA'>🌐 Translate <sup class='betaTag' style='font-size:7px;padding:0 3px'>β</sup></button>"
    +(L?"<button type='button' class='lchip add' id='ctFromEn' title='From EN to all languages: block positions and layout, 📌, hierarchy (A⁺), accents, characters. Style, Safe and Avoid faces are shared across all languages anyway'>⧉ From EN → all</button>":"")
    ;
  if(bar._html!==html){bar._html=html; bar.innerHTML=html;}}
function capTransMenu(btn){ const pack=editPack.length>1;
  const items=[];
  CT_LANGS.forEach(([k,l,f])=>items.push({check:_ctPick.has(k),label:f+" "+l,on:v=>{v?_ctPick.add(k):_ctPick.delete(k);}}));
  items.push("-",{check:_ctBlock,label:"Whole block at once (else: by rhythm)",on:v=>{_ctBlock=v;}});
  if(pack)items.push({check:_ctPack,label:"Same song in the whole pack ("+editPack.length+" clips)",on:v=>{_ctPack=v;}});
  items.push("-",{label:"🌐 Translate",title:"One translation from this clip; each clip keeps its own EN timings",on:()=>capTransGo()});
  toolPop(btn,items);}
function capLangsOf(o){o=o||cutHolder(); return o&&o.capLangs?o:null;}
function capTransSwitch(lang){const o=cutHolder(); if(!o||!o.capLangs||!o.capLangs[lang])return; const cur=o.capCur||"en";
  if(cur===lang){capTransRender();return;}
  o.capLangs[cur]={words:JSON.parse(JSON.stringify(realWords||[]))};   // your edits in this language stay with it
  o.capCur=lang; commitWords(JSON.parse(JSON.stringify(o.capLangs[lang].words)));
  if(typeof saveActiveHook==="function")try{saveActiveHook();}catch(_){} capTransRender();
  setStatus("🌐 Captions: "+CT_FLAG[lang]+" "+lang.toUpperCase()+(lang==="en"?" (original)":" — edit as usual; Export → «All languages» builds all languages."),"ok");}
// translated lines → words on a set of EN spans (each span = one caption / Kinetic block in THIS clip)
function capTransBuild(spans,arr,lines,mode,kin){const out=[];
  spans.forEach((b,bi)=>{ if(!b||!b.length)return; const t0=+b[0].start, t1=Math.max(t0+0.2,+b[b.length-1].end), raw=String(arr[bi]||"").trim()||lines[bi];
    const toks=raw.split(/\s+/).filter(Boolean).map(t=>({text:t.replace(/\*/g,""),key:/\*/.test(t)})).filter(t=>t.text);
    const tot=toks.reduce((a,t)=>a+Math.max(1,t.text.length),0)||1; let acc=0;
    toks.forEach((t,k)=>{let s0,e; if(mode==="block"){s0=t0+k*0.02; e=t1;} else {s0=t0+(t1-t0)*acc/tot; acc+=Math.max(1,t.text.length); e=t0+(t1-t0)*acc/tot;}
      const w={word:t.text,start:+s0.toFixed(3),end:+Math.max(s0+0.05,e).toFixed(3)};
      w.tb=bi; if(t.key)w.tkey=1; if(kin&&t.key)w.lrole="hero";
      if(k===0)["lpos","lsb","lseed","lhold","paint","paintBy"].forEach(f=>{if(b[0][f]!=null)w[f]=b[0][f];});
      if(b[0].paint&&w.paint==null){w.paint=b[0].paint; w.paintBy=b[0].paintBy;}
      if(k===toks.length-1){w.brk="soft"; const lw=b[b.length-1]; if(lw.cend!=null)w.cend=lw.cend; if(lw.brk==="join")w.brk="join";}
      out.push(w);});});
  return out;}
// the same song in another clip: its EN words matched to this clip's EN words (by text) → its own spans
function capSpansIn(srcBlocks,tgt){const src=srcBlocks.flat(), A=src.map(w=>_capNorm(w.word||w.text)), B=tgt.map(w=>_capNorm(w.word||w.text)), n=A.length, m=B.length;
  const dp=Array.from({length:n+1},()=>new Int32Array(m+1));
  for(let i=n-1;i>=0;i--)for(let j=m-1;j>=0;j--)dp[i][j]=(A[i]&&A[i]===B[j])?dp[i+1][j+1]+1:Math.max(dp[i+1][j],dp[i][j+1]);
  const map=new Map(); let i=0,j=0; while(i<n&&j<m){if(A[i]&&A[i]===B[j]){map.set(i,j);i++;j++;} else if(dp[i+1][j]>=dp[i][j+1])i++; else j++;}
  let k=0, hit=0; const spans=srcBlocks.map(b=>{const js=[]; b.forEach(()=>{if(map.has(k))js.push(map.get(k)); k++;}); if(!js.length)return null; hit++;
    const a=Math.min(...js), z=Math.max(...js); return tgt.slice(a,z+1);});
  return {spans, ratio:map.size/Math.max(1,Math.min(n,m))};}
async function capTransGo(only){const o=cutHolder(); if(!o||!(realWords&&realWords.length)){setStatus("🌐 Transcript / captions first.","err");return;}
  const langs=only?[only]:[..._ctPick]; if(!langs.length){setStatus("🌐 Pick at least one language.","");return;}
  if(o.capCur&&o.capCur!=="en"){capTransSwitch("en"); if(typeof fetchLayout==="function")await fetchLayout();}   // always from the English — and ITS caption layout
  let caps=capsList(); if(!caps.length&&typeof fetchLayout==="function"){await fetchLayout(); caps=capsList();}
  if(!caps.length){setStatus("🌐 Captions aren’t ready yet — try again in a second.","err");return;}
  const src=realWords.map(w=>({...w}));
  const blocks=caps.map(c=>c.words.map(w=>w.i).filter(i=>i>=0&&src[i]).map(i=>src[i])).filter(b=>b.length);
  // the EN key words (A⁺ / an accent) go marked with *…* — the translation keeps the emphasis on them
  const lines=blocks.map(b=>b.map(w=>{const t=w.word||w.text||""; return (w.lrole==="hero"||w.accent)?"*"+t+"*":t;}).join(" "));
  const mode=_ctBlock?"block":"rhythm", kin=lyricsOn(), pack=_ctPack&&editPack.length>1;
  {const msg="🌐 Translating "+lines.length+" captions → "+langs.map(x=>x.toUpperCase()).join(", ")+(pack?" · for the whole pack":"")+"…"; busyStart(msg); setStatus(msg,"",true);}
  try{const r=await fetch(API+"/api/text/translate",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({lines,langs})});
    const d=await r.json(); if(!r.ok)throw new Error(d.detail||"translate failed");
    const targets=pack?editPack.filter(h=>!h.part):[o]; let done=0, skip=[];
    targets.forEach(h=>{ const en=(h===o)?src:(((h.capLangs&&h.capLangs.en&&h.capCur&&h.capCur!=="en")?h.capLangs.en.words:h.words)||[]);
      if(!en.length){skip.push(editPack.indexOf(h)+1);return;}
      const sp=(h===o)?{spans:blocks,ratio:1}:capSpansIn(blocks,en); if(sp.ratio<0.5){skip.push(editPack.indexOf(h)+1);return;}
      h.capLangs=h.capLangs||{}; h.capLangs.en={words:JSON.parse(JSON.stringify(en))};
      h.capSpans=sp.spans.map(b=>b?[en.indexOf(b[0]),en.indexOf(b[b.length-1])]:null);   // which EN words each block is (for ⧉ From EN)
      Object.entries(d.langs||{}).forEach(([lang,arr])=>{h.capLangs[lang]={words:capTransBuild(sp.spans,arr,lines,mode,kin)}; capFromEnOne(h,lang);});
      if(h!==o&&h.capCur&&h.capCur!=="en"){h.words=JSON.parse(JSON.stringify(h.capLangs[h.capCur]?h.capLangs[h.capCur].words:en));}
      done++;});
    o.capCur="en"; busyDone("Translation ready"); capTransRender();
    setStatus("🌐 Done: "+Object.keys(d.langs||{}).map(x=>CT_FLAG[x]+" "+x.toUpperCase()).join("  ")+(pack?" · "+done+" clip(s)"+(skip.length?" (skipped "+skip.join(", ")+": different text / no transcript)":""):"")+". Flags above captions — switch language.","ok");
  }catch(e){busyStop(); setStatus("🌐 Translation: "+e.message,"err");}}
// ⧉ From EN: block by block, what was set on the English goes onto a language — the block's place
// (lpos / 🎲 seed / 📌), its character colour, and its accent on the translation's key words
function capFromEnOne(h,lang){const L=h.capLangs, en=L&&L.en&&L.en.words, tw=L&&L[lang]&&L[lang].words; if(!en||!tw||!tw.length)return 0;
  // the language's blocks = its words split at the block ends (brk soft / join); the EN words of a block =
  // the ones sung in the same time span — works for any translation, old or new (no stored mapping needed)
  const blocks=[]; let cur=[]; tw.forEach(w=>{cur.push(w); if(w.brk==="soft"||w.brk==="join"){blocks.push(cur); cur=[];}}); if(cur.length)blocks.push(cur);
  let n=0;
  blocks.forEach(tb=>{const t0=+tb[0].start-0.06, t1=+tb[tb.length-1].end+0.06;
    const eb=en.filter(w=>+w.start>=t0&&+w.start<t1); if(!eb.length)return;
    ["lpos","lsb","lseed","lhold"].forEach(f=>{ if(eb[0][f]!=null)tb[0][f]=JSON.parse(JSON.stringify(eb[0][f])); else delete tb[0][f];});
    // ✦ accents and A⁺: on the translation's key words (*marked* by the translator); a block without
    // marks gets them on the word at the same place in the line (the EN word's relative position)
    const pick=(enW)=>{const keys=tb.filter(w=>w.tkey); if(keys.length)return keys;
      const out=[]; enW.forEach(w=>{const rel=eb.length>1?eb.indexOf(w)/(eb.length-1):0; const k=Math.round(rel*(tb.length-1)); if(tb[k]&&!out.includes(tb[k]))out.push(tb[k]);}); return out;};
    tb.forEach(w=>{delete w.accent;});
    const accW=eb.filter(w=>w.accent);
    if(accW.length){const acc=accW[0].accent; pick(accW).forEach(w=>{w.accent=acc;});}
    const heroW=eb.filter(w=>w.lrole);
    if(heroW.length&&lyricsOn()){tb.forEach(w=>{if(!w.tkey)delete w.lrole;}); const hs=pick(heroW.filter(w=>w.lrole==="hero")); hs.forEach(w=>{w.lrole="hero";});}
    const pt=(eb.find(w=>w.paint)||{}); tb.forEach(w=>{ if(pt.paint){w.paint=pt.paint; w.paintBy=pt.paintBy;} else {delete w.paint; delete w.paintBy;} });
    n++;});
  return n;}
function capFromEn(){const o=cutHolder(); if(!o||!o.capLangs)return; const cur=o.capCur||"en";
  if(cur!=="en")o.capLangs[cur]={words:JSON.parse(JSON.stringify(realWords||[]))};
  else o.capLangs.en={words:JSON.parse(JSON.stringify(realWords||[]))};
  const targets=(editPack.length>1?editPack.filter(h=>h.capLangs):[o]); let n=0;
  targets.forEach(h=>Object.keys(h.capLangs).filter(k=>k!=="en").forEach(k=>{n+=capFromEnOne(h,k)?1:0;}));
  if(cur!=="en")commitWords(JSON.parse(JSON.stringify(o.capLangs[cur].words)));
  setStatus("⧉ From EN to "+n+" language version(s): block positions, 📌, accents, characters. Style, Safe and Avoid faces are already shared across languages.","ok");}
function capLangMenu(ev,lang){const o=cutHolder(); if(!o||!o.capLangs)return;
  ctxMenu(ev,[{head:CT_FLAG[lang]+" "+lang.toUpperCase()},
    ...(lang!=="en"?[{label:"↻ Translate again — "+lang.toUpperCase()+" only",title:"New translation for this language only (others untouched)",on:()=>capTransGo(lang)},
      {label:"⧉ From EN → "+lang.toUpperCase(),on:()=>{capFromEnOne(o,lang); if((o.capCur||"en")===lang)commitWords(JSON.parse(JSON.stringify(o.capLangs[lang].words))); setStatus("⧉ From EN → "+lang.toUpperCase()+".","ok");}},
      {label:"✕ Remove "+lang.toUpperCase(),on:()=>{ if((o.capCur||"en")===lang)capTransSwitch("en"); delete o.capLangs[lang]; capTransRender(); setStatus("✕ "+lang.toUpperCase()+" removed.","ok");}}]:[])]);}
// ⬇ every language of this clip (or of every clip) in one go
async function exportAllLangs(allClips){
  const list=allClips&&editPack.length>1?editPack.map((h,i)=>i).filter(i=>!editPack[i].part):[activeHook];
  let n=0; const back=activeHook;
  for(const i of list){ if(i>=0&&i!==activeHook){selectHook(i); await new Promise(r=>setTimeout(r,500));}
    const o=cutHolder(); if(!o||!o.capLangs){continue;}
    const langs=["en",...CT_LANGS.map(x=>x[0])].filter(k=>o.capLangs[k]);
    const cur=o.capCur||"en"; o.capLangs[cur]={words:JSON.parse(JSON.stringify(realWords||[]))};
    for(const lang of langs){await doExport({words:o.capLangs[lang].words,lang}); n++;}}
  if(back>=0&&back!==activeHook)selectHook(back);
  setStatus(n?"⬇ Done: "+n+" video(s) (all languages"+(allClips?" × all clips":"")+").":"No translations — first run 🌐 Translate above the captions.",n?"ok":"err");}
function capTransWire(){ capTransRender();
  document.addEventListener("click",e=>{const b=e.target.closest&&e.target.closest("[data-ctshow]"); if(b){e.preventDefault(); capTransSwitch(b.dataset.ctshow); return;}
    const op=e.target.closest&&e.target.closest("#ctOpen"); if(op){e.preventDefault(); capTransMenu(op); return;}
    const fe=e.target.closest&&e.target.closest("#ctFromEn"); if(fe){e.preventDefault(); capFromEn();}});
  document.addEventListener("contextmenu",e=>{const b=e.target.closest&&e.target.closest("[data-ctshow]"); if(b){capLangMenu(e,b.dataset.ctshow);}});
  setInterval(capTransRender,1200);}
function lyricsOn(){return !!($("lyrOn")&&$("lyrOn").checked);}
// ⚡ 2.2.18: Kinetic on (whole clip or a few captions) → ⧉ Safe and 🙂 Avoid faces come on with it —
// big moving words are exactly what lands on a face or out of the frame. Each can be switched off again.
function kinGuards(){let did=[]; try{if(typeof safeOn!=="undefined"&&!safeOn&&$("safeToggle")){$("safeToggle").click(); did.push("⧉ Safe");}}catch(_){}
  const a=$("lyrAvoid"); if(a&&!a.checked){a.checked=true; a.dispatchEvent(new Event("change",{bubbles:true})); did.push("🙂 Avoid faces");}
  if(did.length)setTimeout(()=>setStatus("⚡ Kinetic on — "+did.join(" + ")+" switched on with it (turn off in Style → Kinetic / the Safe button).","ok"),60);}
function lyrFillFonts(){const src=$("fontSelect"); document.querySelectorAll("select.lyrfont").forEach(sel=>{const cur=sel.value;
  if(src&&src.options.length>1&&sel.options.length<2)sel.innerHTML="<option value=''>as look</option>"+src.innerHTML;
  if(cur&&[...sel.options].some(o=>o.value===cur))sel.value=cur;});}
function lyrLookApply(k){const L=LYR_LOOKS[k]; if(!L)return; lyrFillFonts();
  const set=(id,v)=>{const e=$(id); if(!e)return; if(e.tagName==="SELECT"&&![...e.options].some(o=>o.value===v)){const o=document.createElement("option");o.value=v;o.textContent=v.replace(/\.(ttf|otf)$/i,"");e.appendChild(o);} e.value=v; const l=$(id+"V"); if(l)l.textContent=v;};
  set("lyrBase",L.base); set("lyrAlign",L.align); set("lyrHero1",L.hero[0]); set("lyrHero2",L.hero[1]); set("lyrMid",L.mid); set("lyrSmall",L.small); set("lyrFontHero",""); set("lyrFontMid",""); set("lyrFontText","");
  if(L.grad||$("lyrHeroGrad")&&$("lyrHeroGrad").dataset.look){set("lyrHeroGrad",L.grad||""); $("lyrHeroGrad").dataset.look=L.grad?"1":"";}
  /* ◆ a lockup comes with its own entrance; leaving it takes the entrance off (the other looks start still) */
  if(L.anim){set("lyrAnimType",L.anim); set("lyrAnimIn","none"); set("lyrAnimOut",L.out||"none"); set("lyrAnimSpeed","0.3");} else if(GLYPH_ANIMS.includes($("lyrAnimType")&&$("lyrAnimType").value)){set("lyrAnimType","none"); set("lyrAnimOut","none");}
  if($("lyrStrokeOn"))$("lyrStrokeOn").checked=false; set("lyrStrokeW",String(L.sw||6)); set("lyrStrokeC",L.sc||"#1a161e");}
function lyrChanged(){if(typeof hideExact==="function"&&typeof exactOn!=="undefined"&&exactOn)try{hideExact();}catch(_){}   // never an old exact frame over the new look
  if(typeof lyrQuickSync==="function")lyrQuickSync(); _effCache={k:"",t:0,v:null}; if(typeof invalidateLayout==="function")invalidateLayout(); if(typeof saveLastStyle==="function")saveLastStyle();
  if(typeof scheduleExact==="function")scheduleExact(); if(txtView==="caps"&&typeof renderCapsView==="function")setTimeout(()=>renderCapsView(true),0);}
async function lyrApplyText(){const txt=($("lyrText")&&$("lyrText").value)||""; if(!txt.trim()){setStatus("Paste the exact text (script or song).","");return;}
  if(!(realWords&&realWords.length)){setStatus("Run ① Transcribe first — then the text will fix the words.","err");return;}
  try{const r=await fetch(API+"/api/text/song",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({words:realWords,text:txt})});
    const d=await r.json(); if(!r.ok)throw new Error(d.detail||"failed");
    if(typeof txtSnap==="function")txtSnap("⚡ exact text"); commitWords(d.words);
    if(!lyricsOn()&&$("lyrOn")){$("lyrOn").checked=true; $("lyrOn").dispatchEvent(new Event("change",{bubbles:true}));}
    setStatus("⚡ Text: "+(d.fixes||[]).length+" fixes, "+d.blocks+" block(s) by lines."+((d.fixes||[]).length?" E.g.: «"+d.fixes[0].from+"» → «"+d.fixes[0].to+"».":""),"ok");}
  catch(e){setStatus("Text: "+e.message,"err");}}
function lyrQuickSync(){const b=$("lyrQuick"); if(b)b.classList.toggle("on",lyricsOn());}
(function wireLyrics(){
  const g=$("grpLyrics"); if(!g)return;
  if($("lyrQuick"))$("lyrQuick").onclick=()=>{$("lyrOn").checked=!$("lyrOn").checked; $("lyrOn").dispatchEvent(new Event("change",{bubbles:true}));
    lyrQuickSync(); setStatus(lyricsOn()?"⚡ Kinetic on — look, colors, fonts and tilt: Style → ⚡ Kinetic.":"⚡ Kinetic off — regular captions.","ok");};
  g.addEventListener("toggle",()=>{if(g.open)lyrFillFonts();});
  ["lyrStrokeW","lyrStrokeC"].forEach(id=>{const el=$(id); if(el)el.addEventListener("input",()=>{const on=$("lyrStrokeOn"); if(on&&!on.checked){on.checked=true;}},true);});
  if($("lyrLook"))$("lyrLook").addEventListener("change",e=>{const v=e.target.value;
    if(v.startsWith("u:")){lyrMyApply(v.slice(2)); const b=$("lyrLook").value; if(b.startsWith("u:"))$("lyrLook").value="serif_bold";}   // the select shows the base look
    else {lyrLookApply(v); _lyrMine=null; if($("lyrLookDel"))$("lyrLookDel").style.display="none";}
    lyrChanged();});
  lyrMyLooksFill();
  if($("lyrLookSave"))$("lyrLookSave").onclick=lyrMySave;
  if($("lyrLookDel"))$("lyrLookDel").onclick=lyrMyDel;
  g.addEventListener("change",e=>{if(e.target&&e.target.id==="lyrOn"&&e.target.checked)kinGuards(); if(e.target&&e.target.id!=="lyrLook")lyrChanged();});
  g.addEventListener("input",e=>{if(e.target&&e.target.type==="range")lyrChanged();});
  if($("lyrShuffle"))$("lyrShuffle").onclick=()=>{ if(typeof txtSnap==="function")txtSnap("🎲 all blocks"); $("lyrSeed").value=String((+$("lyrSeed").value||0)+1+Math.floor(Math.random()*997));
    const ws=(realWords||[]).map(w=>{if(!LYR_OVR.some(q=>q in w))return w; const x={...w}; LYR_OVR.forEach(q=>delete x[q]); return x;}); commitWords(ws); lyrChanged(); setStatus("🎲 New layout for all blocks, manual changes reset. ↺ — back to original, Cmd+Z to undo.","ok");};
  if($("lyrResetAll"))$("lyrResetAll").onclick=lyrResetAll;
  if($("lyrApply"))$("lyrApply").onclick=lyrApplyText;
  setTimeout(lyrFillFonts,800);
})();
// 🎲 one block: a new composition (its first word carries the seed)
// 🎲 a new composition for the block: a new seed AND a clean slate (roles, moves) — the auto pick again
const LYR_OVR=["lrole","lcol","lnx","lny","lline","lpos","lseed","lrot","lwrot","lsc","lsl","lsb"];
// ↶ ↷ turn the line(s) of the selected words by hand (the angle lives on the line's first word: lrot)
function lyrTiltLine(i0,i1,delta){const ws=(realWords||[]).map(w=>({...w})), done=new Set(); let ang=null;
  for(let i=i0;i<=i1;i++){const w=ws[i]; if(!w)continue;
    const ev=(serverLayout||[]).find(e=>e.lyric&&e.lines&&e.lines[0].some(q=>Math.abs(+q.start-(+w.start))<0.005)); if(!ev)continue;
    const L0=ev.lines[0], p=ev.lyric.words.find(q=>L0[+q.i]&&Math.abs(+L0[+q.i].start-(+w.start))<0.005); if(!p)continue;
    const fw=L0[+p.lf]; if(!fw)continue; const j=ws.findIndex(q=>Math.abs(+q.start-(+fw.start))<0.005); if(j<0||done.has(j))continue; done.add(j);
    ang=delta===0?0:Math.max(-20,Math.min(20,Math.round(((+p.rot||0)+delta)*2)/2)); ws[j].lrot=ang;
    if(delta===0)for(let k=i0;k<=i1;k++)if(ws[k])delete ws[k].lwrot;}
  if(!done.size){setStatus("↻ Tilt: turn on ⚡ Kinetic and pick a word from the line.","");return;}
  if(typeof txtSnap==="function")txtSnap("↻ line tilt"); commitWords(ws); setStatus("↻ Line: "+ang+"°. Cmd+Z — undo, 🎲 / ↺ on the card — reset.","ok");}
// ★ own looks: the whole Lyrics group (+ the word animation) saved under a name, in this browser
const LYR_MY_KEY="cs_lyrLooks";
function lyrMyLooks(){try{return JSON.parse(localStorage.getItem(LYR_MY_KEY)||"[]")||[];}catch(_){return [];}}
function lyrMyLooksSave(a){try{localStorage.setItem(LYR_MY_KEY,JSON.stringify(a));}catch(_){}}
function lyrMyLooksFill(sel){const e=$("lyrLook"); if(!e)return; [...e.querySelectorAll("optgroup.mine")].forEach(g=>g.remove());
  const L=lyrMyLooks(); if(L.length){const g=document.createElement("optgroup"); g.className="mine"; g.label="★ My looks";
    L.forEach(x=>{const o=document.createElement("option"); o.value="u:"+x.name; o.textContent="★ "+x.name; g.appendChild(o);}); e.appendChild(g);}
  if(sel)e.value=sel;}
let _lyrMine=null;   // the saved look applied last (🗑 deletes it)
function lyrMyApply(name){const x=lyrMyLooks().find(q=>q.name===name); if(!x)return; lyrFillFonts(); const v=x.v||{};
  Object.keys(v).forEach(id=>{const e=$(id); if(!e)return; if(e.type==="checkbox")e.checked=!!v[id]; else {
    if(e.tagName==="SELECT"&&v[id]&&![...e.options].some(o=>o.value===v[id])){const o=document.createElement("option");o.value=v[id];o.textContent=String(v[id]).replace(/\.(ttf|otf)$/i,"");e.appendChild(o);}
    e.value=v[id]; const l=$(id+"V"); if(l)l.textContent=v[id];}});
  _lyrMine=name; if($("lyrLookDel"))$("lyrLookDel").style.display="";
  if(typeof updateAnimWarn==="function")try{updateAnimWarn();}catch(_){}
  setStatus("★ Look «"+name+"» applied.","ok");}
(function lyrAnimFill(){const mk=(src,dst)=>{const a=$(src), b=$(dst); if(!a||!b||b.options.length)return; b.innerHTML="<option value=''>same as Animation</option>"+[...a.options].map(o=>"<option value='"+o.value+"'>"+o.textContent+"</option>").join("");};
  mk("animIn","lyrAnimIn"); mk("animType","lyrAnimType");
  {const b=$("lyrAnimType"); if(b&&![...b.options].some(o=>o.value==="trail"))[["trail","Letter trail"],["blur","Letter blur"],["stack","Slide + rise"],["lockup","Blur + land"],["wipe","Wipe"],["reflect","Out of the water"]].forEach(([v,l])=>{const o=document.createElement("option"); o.value=v; o.textContent="◆ "+l; b.appendChild(o);});} mk("animOut","lyrAnimOut");
  const sp=$("lyrAnimSpeed"); if(sp)sp.addEventListener("input",()=>{const l=$("lyrAnimSpeedV"); if(l)l.textContent=(+sp.value)>0?sp.value:"same";});})();
// ▦ 2.2.43 · every panel group (Style · Extras · Sound) in small cards, like Kinetic: a group is split at the
// rows named below (a card with a header each); a short group becomes one card. Purely visual — the rows,
// their ids and handlers stay the same; groups that rebuild their own content later just lose the cards.
const UI_CARDS={grpBaseText:[["Text","Case"],["Font","Font"],["Position","Bottom margin"]],
  "Stroke":[["Inner","Inner"],["Outer","Outer"]], "Shadow / glow":[["Shadow","Offset X"],["Second shadow","Second shadow"]],
  "Plate (text background)":[["Plate","Per-line"],["Plate shadow","Plate shadow"]], "Gradients":[["Colours","Color A"],["Where","On plate"]],
  grpAccent:[["Look","Look from"],["Motion","Motion"],["Stroke · shadow","Stroke"],["Underline","Underline"],["Word plate","Word plate"]],
  "Karaoke (word highlight)":[["Highlight","Color"],["Word plate","Word plate"]],
  grpCard:[["Format · background","Format"],["Card","Card size"]]};
function uiCards(){
  document.querySelectorAll(".ipane[data-ip='style'] details.grp, .ipane[data-ip='titles'] details.grp, .ipane[data-ip='sound'] details.grp").forEach(d=>{
    if(d.id==="grpLyrics")return; const body=d.querySelector(":scope > .body"); if(!body||body.querySelector(":scope > .kgrp"))return;
    const sum=((d.querySelector("summary")||{}).textContent||"").replace(/[›•]/g,"").trim();
    const spec=UI_CARDS[d.id]||UI_CARDS[Object.keys(UI_CARDS).find(k=>sum.replace(/^[^A-Za-z]+/,"").startsWith(k))||"__"];
    const kids=[...body.children]; if(!kids.length)return;
    const lab=c=>{const l=c.classList&&c.classList.contains("row")&&c.querySelector("label"); return l?l.textContent.trim():"";};
    const card=t=>{const g=document.createElement("div"); g.className="kgrp ucard"+(t?"":" nohead"); if(t){const h=document.createElement("div"); h.className="kgh"; h.textContent=t; g.appendChild(h);} return g;};
    if(!spec){const g=card(""); body.insertBefore(g,kids[0]); kids.forEach(k=>g.appendChild(k)); return;}
    let cur=null, si=0;
    kids.forEach(k=>{const m=spec[si]&&lab(k).startsWith(spec[si][1]);
      if(m){cur=card(spec[si][0]); body.insertBefore(cur,k); si++;}
      if(cur)cur.appendChild(k);});   // rows before the first named one (tabs, notes) stay above the cards
  });}
setTimeout(uiCards,1200); setTimeout(uiCards,4000);   // after the panels are built (and the Sound localize groups filled in)
// ⚡ 2.2.42 · the Kinetic panel in groups — small cards with a header, so it reads as sections, not a list
(function kinGroups(){const L=$("lyrLook"); if(!L)return; const body=L.closest(".body"); if(!body||body.querySelector(".kgrp"))return;
  const row=id=>{const e=$(id); return e?e.closest(".row"):null;};
  const G=[["🎨 Look · colours · fonts",["lyrLook","lyrHero1","lyrMid","lyrFontHero","lyrFontMid","lyrFontText"]],
    ["📐 Layout",["lyrAlign","lyrZone","lyrBase","lyrTilt"]],
    ["🖌 Outline · shadow · backdrop",["lyrShadow","lyrStrokeOn","lyrBack"]],
    ["✂ Blocks",["lyrPause","lyrCut","lyrAvoid"]],
    ["🎬 Animation",["lyrAnimIn","lyrAnimType","lyrAnimOut","lyrAnimSpeed","lyrFps"]],
    ["✦ A⁺ motion · key words",["lyrHeroFx","lyrHeroFx2","lyrHeroFxAmt","lyrHeroFxSpd","lyrHeroFxFps","lyrHeroFxLoop"]],
    ["✦ A motion · medium words",["lyrMidFx","lyrMidFx2","lyrMidFxAmt","lyrMidFxSpd","lyrMidFxFps","lyrMidFxLoop"]]];
  G.forEach(([t,ids])=>{const rows=[...new Set(ids.map(row).filter(Boolean))]; if(!rows.length)return;
    const g=document.createElement("div"); g.className="kgrp"; const h=document.createElement("div"); h.className="kgh"; h.textContent=t; g.appendChild(h);
    rows[0].parentNode.insertBefore(g,rows[0]); rows.forEach(r=>g.appendChild(r));});
  const old=body.querySelector(".kgoldh"); if(old)old.style.display="none";})();
setTimeout(()=>{["Hero","Mid"].forEach(k=>{const a=$("lyr"+k+"Fx"), b=$("lyr"+k+"Fx2"), f=()=>document.querySelectorAll(".lyr"+k+"FxRow").forEach(r=>r.style.display=((a&&a.value)||(b&&b.value))?"":"none"); [a,b].forEach(e=>{if(e)e.addEventListener("change",f);}); f();});},0);
const LYR_MY_IDS=["lyrFps","lyrHeroFx","lyrHeroFx2","lyrHeroFxAmt","lyrHeroFxSpd","lyrHeroFxFps","lyrHeroFxLoop","lyrMidFx","lyrMidFx2","lyrMidFxAmt","lyrMidFxSpd","lyrMidFxFps","lyrMidFxLoop","lyrLook","lyrAlign","lyrZone","lyrBase","lyrPause","lyrHero1","lyrHero2","lyrHeroGrad","lyrMid","lyrSmall","lyrFontHero","lyrFontMid","lyrFontText","lyrShadow","lyrCut","lyrTilt","lyrStrokeOn","lyrStrokeW","lyrStrokeC","lyrBack","lyrAvoid","animType","animSpeed","animIn","animOut","lyrAnimIn","lyrAnimType","lyrAnimOut","lyrAnimSpeed"];
function lyrMySave(){let base=$("lyrLook").value; if(base.startsWith("u:"))base=(lyrMyLooks().find(q=>"u:"+q.name===base)||{v:{}}).v.lyrLook||"serif_bold";
  const name=(prompt("Look name:",_lyrMine||"")||"").trim().slice(0,40); if(!name)return;
  const v={}; LYR_MY_IDS.forEach(id=>{const e=$(id); if(!e)return; v[id]=e.type==="checkbox"?e.checked:e.value;}); v.lyrLook=base;
  const L=lyrMyLooks().filter(q=>q.name!==name); L.push({name,v}); lyrMyLooksSave(L); _lyrMine=name;
  lyrMyLooksFill(base); if($("lyrLookDel"))$("lyrLookDel").style.display=""; setStatus("★ Look «"+name+"» saved — it’s in the Look list.","ok");}
function lyrMyDel(){if(!_lyrMine)return; if(!confirm("Delete look «"+_lyrMine+"»?"))return;
  lyrMyLooksSave(lyrMyLooks().filter(q=>q.name!==_lyrMine)); setStatus("🗑 Look «"+_lyrMine+"» deleted.","ok"); _lyrMine=null; lyrMyLooksFill(); if($("lyrLookDel"))$("lyrLookDel").style.display="none";}
function lyrReseed(k){const c=_caps[k]; if(!c||!c.words.length)return; const i=c.words[0].i; if(i<0)return;
  if(typeof txtSnap==="function")txtSnap("🎲 block"); const idx=new Set(c.words.map(w=>w.i));
  const ws=(realWords||[]).map((w,j)=>{if(!idx.has(j))return w; const x={...w}; LYR_OVR.forEach(q=>delete x[q]); return x;});
  ws[i].lseed=Math.floor(Math.random()*1e6); commitWords(ws);
  setStatus("🎲 Block "+(k+1)+": new layout, manual changes reset. Click again for another, ↺ — back to original, Cmd+Z — undo.","ok");}
// 📌 hold a block on screen while the next one (or two) are sung — dates, workout names
function lyrHoldSet(k,n){const c=_caps[k]; if(!c||!c.words.length)return; const i=c.words[0].i; if(i<0)return;
  if(typeof txtSnap==="function")txtSnap("📌 hold block"); const ws=(realWords||[]).map(w=>({...w}));
  if(n>0)ws[i].lhold=n; else delete ws[i].lhold; commitWords(ws);
  setStatus(n?"📌 «"+c.words.map(w=>w.text).join(" ").slice(0,30)+"» stays on screen for another "+n+" block(s). Drag the 📌 tail on the track — longer / shorter.":"📌 Block released.","ok");}
function lyrHold(k){const c=_caps[k]; if(!c||!c.words.length)return; const i=c.words[0].i; if(i<0)return;
  if(typeof txtSnap==="function")txtSnap("📌 hold block"); const ws=(realWords||[]).map(w=>({...w}));
  const n=((+ws[i].lhold||0)+1)%3; if(n)ws[i].lhold=n; else delete ws[i].lhold; commitWords(ws);
  setStatus(n?"📌 Block "+(k+1)+" stays on screen during"+(n>1?" plus the next two blocks":" next block")+". The new one goes above / below to avoid overlapping.":"📌 Block "+(k+1)+" is no longer held.","ok");}
// 🎨 colours from the creative: sample the frame (the caption band), find its vivid colours and how
// light it is there → key words in the creative's own hues, the rest light or dark ink, an outline
// when the background is mid-grey. A suggestion — change any colour after.
function matchVideoColors(kind){
  if(!videoLoaded||!video.videoWidth){setStatus("🎨 Open a video first.","");return;}
  const W=54, H=96, cv=document.createElement("canvas"); cv.width=W; cv.height=H; const c=cv.getContext("2d",{willReadFrequently:true});
  try{c.drawImage(video,0,0,W,H);}catch(e){setStatus("🎨 Frame unavailable: "+e.message,"err");return;}
  const px=c.getImageData(0,0,W,H).data, toHsl=(r,g,b)=>{r/=255;g/=255;b/=255;const mx=Math.max(r,g,b),mn=Math.min(r,g,b);let h=0,sat=0;const l=(mx+mn)/2;
    if(mx!==mn){const d=mx-mn;sat=l>0.5?d/(2-mx-mn):d/(mx+mn);h=mx===r?((g-b)/d+(g<b?6:0)):mx===g?((b-r)/d+2):((r-g)/d+4);h*=60;}return [h,sat,l];};
  const hsl2hex=(h,s,l)=>{const k=n=>(n+h/30)%12, a=s*Math.min(l,1-l), f=n=>l-a*Math.max(-1,Math.min(k(n)-3,9-k(n),1));return "#"+[f(0),f(8),f(4)].map(v=>Math.round(v*255).toString(16).padStart(2,"0")).join("");};
  const bins=new Array(12).fill(0).map(()=>({n:0,s:0,l:0})); let lum=0, ln=0;
  for(let y=0;y<H;y++)for(let x=0;x<W;x++){const i=(y*W+x)*4, [h,sa,l]=toHsl(px[i],px[i+1],px[i+2]);
    if(y>H*0.28&&y<H*0.68){lum+=0.2126*px[i]+0.7152*px[i+1]+0.0722*px[i+2]; ln++;}
    if(sa>0.25&&l>0.18&&l<0.85){const b=bins[Math.floor(h/30)%12]; b.n++; b.s+=sa; b.l+=l;}}
  const L=lum/Math.max(1,ln)/255, light=L>0.58, mid=L>0.38&&L<=0.58;
  const top=bins.map((b,i)=>({i,...b})).filter(b=>b.n>8).sort((a,b)=>b.n*b.s-a.n*a.s);
  // key colours: the creative's 2 strongest hues, pushed vivid; lightness away from the background
  const kl=light?0.56:0.66, pick=k=>{const b=top[k]; if(!b)return null; return hsl2hex(b.i*30+15,Math.min(0.95,Math.max(0.65,b.s/b.n+0.25)),kl);};
  const h1=pick(0)||(light?"#7c3aed":"#ffd400"), h2=pick(1)||(top[0]?hsl2hex(((top[0].i*30+15)+150)%360,0.85,kl):(light?"#e24878":"#ff5a2c"));
  // text stays WHITE (dark ink on bright footage read as «black captions» — not the look); on a light /
  // mid background it gets an outline in a deep tone of the creative's own main hue, not plain black
  const deep=top[0]?hsl2hex(top[0].i*30+15,0.55,0.18):"#1a161e";
  const ink="#ffffff", outline=light||mid, oc=deep;
  const set=(id,v)=>{const e=$(id); if(!e)return; if(e.type==="checkbox")e.checked=!!v; else e.value=v; e.dispatchEvent(new Event("input",{bubbles:true})); e.dispatchEvent(new Event("change",{bubbles:true}));};
  if(kind==="kin"){set("lyrHero1",h1); set("lyrHero2",h2); set("lyrMid",ink); set("lyrSmall",ink); set("lyrStrokeOn",outline); if(outline){set("lyrStrokeC",oc); set("lyrStrokeW",light?"7":"5");}
    if(typeof lyrChanged==="function")lyrChanged();}
  else{set("textColor",ink); set("karaokeColor",h1); if($("strokeW")&&(mid||light)){set("strokeOn",true); set("strokeColor",oc); if(+$("strokeW").value<4)set("strokeW","6");}}
  setStatus("🎨 Match frame: background "+(light?"light":mid?"medium":"dark")+" → white text, accents from creative colors "+h1+" / "+h2+(outline?" + stroke "+oc:"")+". You can tweak any color.","ok");}
document.addEventListener("click",e=>{const b=e.target.closest&&e.target.closest("[data-match]"); if(b){e.preventDefault(); matchVideoColors(b.dataset.match);}});
// ⓘ the caption under the playhead has its OWN style (a preset per phrase / voice / the body) —
// then the Kinetic settings here don't reach it; say so instead of leaving you guessing
setInterval(()=>{const el=$("lyrOwnNote"); if(!el)return; let on=false;
  try{ if(typeof lyricsOn==="function"&&lyricsOn()&&videoLoaded&&typeof effOverrides==="function"){const t=video.currentTime||0;
      on=(effOverrides()||[]).some(o=>t>=+o.start&&t<+o.end);}}catch(_){}
  if(on!==el._on){el._on=on; el.style.display=on?"":"none";
    el.innerHTML=on?"ⓘ The caption under the playhead has <b>custom style</b> (preset per phrase / voice / body) — these Kinetic settings don’t apply to it. To remove: Sentences → phrase style «—», Voices, or click BODY ▸.":"";}},700);
function lyrRole(i0,i1,role){if(typeof txtSnap==="function")txtSnap("🎵 word role"); const ws=(realWords||[]).map(w=>({...w}));
  for(let i=i0;i<=i1;i++){if(!ws[i])continue; if(role)ws[i].lrole=role; else delete ws[i].lrole; if(role!=="hero")delete ws[i].lcol;} commitWords(ws);}
// draw a lyric event: the server placed every word; show those already sung
// 🎵 Lyrics moves — mirror of engine/lyrics.py anim_state(): {alpha, scale, dx, dy, letters, marker}
const LYR_ANIMS=["slam","slide","marker","letters"];
/* ◆ 2.33.0 = engine glyph_len / glyph_state: letter by letter, by role */
const GLYPH_ANIMS=["trail","stack","blur","lockup","wipe","reflect"], CAP_H=.74;
function glyphLen(k,hero,n){n=Math.max(1,n); return k==="trail"?(hero?.2:.36+(n-1)/30):k==="stack"?(hero?.2:.17):k==="blur"?.36+(n-1)*.016:k==="lockup"?.3+(n-1)*.012:k==="wipe"?(hero?.42:.34):(hero?.5:.3);}
function glyphState(kind,hero,tau,i){const q=(d,st)=>Math.max(0,Math.min(1,(tau-i*(st||0))/d)), eoc=x=>1-Math.pow(1-x,3), Z={a:1,k:1,dx:0,dy:0,dye:0,b:0,be:0,red:0,mid:false};
  if(kind==="trail"&&!hero){const p=q(.36,1/30); return{...Z,a:Math.min(1,q(.05,1/30)),k:Math.max(0,1+2.45*Math.pow(p-1,3)+1.45*Math.pow(p-1,2))};}
  if(kind==="trail"||kind==="stack"){const p=q(hero?.2:.17); return hero?{...Z,a:p,dy:50*(1-p)}:{...Z,a:p,dx:-50*(1-p)};}
  if(kind==="blur"){const e=eoc(q(.3,.016)), r=1-q(.32,.016); return{...Z,a:e,dye:.16*(1-e),b:26*(1-e),be:.16*(1-e),red:r*r};}
  if(kind==="lockup"){const e=eoc(hero?q(.28,.012):q(.3,.016)); return hero?{...Z,a:e,k:1+.35*(1-e),b:22*(1-e),be:1,mid:true}:{...Z,a:e,dye:.16*(1-e),b:26*(1-e),be:.16*(1-e)};}
  if(kind==="wipe"){const e=1-Math.pow(1-q(hero?.36:.34),2); return hero?{...Z,a:e,dy:38*(1-e),b:10*(1-e),be:1}:{...Z,a:q(.25),dy:14*(1-e),b:22*(1-e),be:1};}
  if(hero){const p=q(.5); return{...Z,dye:(p>=1?0:Math.pow(2,-10*p))*CAP_H*1.05};}
  const e=eoc(q(.3)); return{...Z,a:e,dy:24*(1-e)};}
let _glC=null; function glyphCanvas(w,h){_glC=_glC||[document.createElement("canvas"),document.createElement("canvas")]; _glC.forEach(c=>{if(c.width!==w||c.height!==h){c.width=w;c.height=h;} else c.getContext("2d").clearRect(0,0,w,h);}); return _glC;}
function lyrAnimState(kind,p,w){p=Math.max(0,Math.min(1,p)); const e=1-Math.pow(1-p,3), hero=w.role==="hero";
  if(kind==="slam")return{a:Math.min(1,p*2.5),sc:1+0.8*(1-e),dx:0,dy:0,lf:1,mf:1};
  if(kind==="slide"){const d=w.al==="left"?-1:(w.al==="right"?1:0); return{a:p,sc:1,dx:d*(1-e)*160,dy:d?0:(1-e)*40,lf:1,mf:1};}
  if(kind==="letters")return{a:hero?1:Math.min(1,p*3),sc:1,dx:0,dy:0,lf:hero?p:1,mf:1};
  if(kind==="marker")return{a:hero?1:p,sc:1,dx:0,dy:0,lf:1,mf:hero?e:1};
  return{a:1,sc:1,dx:0,dy:0,lf:1,mf:1};}
function lyrK(W,H){return Math.min(W/1080,H/1920)||1;}   // ⚡ 2.2.7 · = engine lyrics.frame_k
// ✦ 2.2.29 · word effects (= engine lyrics.fx_char): per letter {dx, dy} × the word size and a scale k
const LYR_MOVE=["wave","shake","ladder"], LYR_LOOK=["marker","pulse","glow","flicker","circle"], LYR_FX=LYR_MOVE.concat(LYR_LOOK);   // a move (the letters) + a look (the word) can mix
const lyrFxPulse=(amt,tau,once)=>{const u=1.2*Math.max(0,tau); if(once&&u>0.5)return 1; return 1+0.14*Math.max(0,amt==null?1:+amt)*Math.max(0,Math.sin(2*Math.PI*u));};   // = engine fx_pulse
const lyrFxFlicker=(amt,tau,once)=>{tau=Math.max(0,tau); if(once&&tau>0.9)return 1; const n=Math.floor(tau*12); return lyrFxRand(n,5,9)<Math.min(0.9,0.2*Math.max(0,amt==null?1:+amt))?0.3:1;};
const lyrFxGlow=(amt,tau,once)=>{tau=Math.max(0,tau); const a=Math.max(0,Math.min(1.5,amt==null?1:+amt)); return once?a*Math.min(1,tau/0.4):a*(0.55+0.45*Math.sin(2*Math.PI*0.9*tau));};
const lyrFxTau=(tau,sp,fps)=>{tau=Math.max(0,tau); fps=+fps||0; if(fps>0)tau=Math.floor(tau*fps+1e-6)/fps; return tau*Math.max(0.05,sp==null?1:+sp);};   // ✦ = engine lyrics.fx_tau
/* 🖍 2.22.6 = engine marker_colors: [stripe, ink] — a dark word gets a yellow stripe and keeps its own colour */
function markerCols(c,own){c=c||[255,255,255,255]; const L=q=>(0.2126*q[0]+0.7152*q[1]+0.0722*q[2])/255, word=[c[0],c[1],c[2],255];
  if(own&&/^#?[0-9a-f]{6}$/i.test(own)){const h=own.replace('#',''), m=[parseInt(h.slice(0,2),16),parseInt(h.slice(2,4),16),parseInt(h.slice(4,6),16),255];   /* 2.22.7: the word's own marker colour */
    return [m, L(m)>=0.45?[17,18,22,255]:(L(c)>=0.45?word:[255,255,255,255])];}
  return L(c)<0.45?[[255,226,77,255],word]:[c,[17,18,22,255]];}
/* ◯ 2.32.0 = engine fx_circle / circle_points: the pen goes round the phrase once its last word is said */
const fxCircle=tau=>{const x=Math.max(0,Math.min(1,(tau-0.18)/0.52)); return x<.5?2*x*x:1-Math.pow(-2*x+2,2)/2;};
const CIRCLE_PATH=[[352,36],[[300,2],[118,-4],[46,34]],[[-16,68],[8,134],[122,150]],[[236,166],[392,150],[396,86]],[[399,32],[286,8],[164,13]],[[104,16],[66,28],[34,50]]];
function circlePts(x0,x1,base,size,solo){const w=x1-x0, ex=(solo?Math.min(.21*w,.55*size):.13*size)+.06*size, bx=x0-ex, by=base-.88*size, bw=w+2*ex, bh=1.24*size; let p0=CIRCLE_PATH[0]; const P=[p0];
  for(const [a,b,c] of CIRCLE_PATH.slice(1)){for(let k=1;k<=24;k++){const t=k/24,u=1-t; P.push([0,1].map(q=>u*u*u*p0[q]+3*u*u*t*a[q]+3*u*t*t*b[q]+t*t*t*c[q]));} p0=c;} return P.map(([x,y])=>[bx+x/400*bw,by+y/160*bh]);}
function drawCircleFx(ctx,P,p,lw,col){if(p<=.001)return; const L=P.slice(1).map((b,i)=>Math.hypot(b[0]-P[i][0],b[1]-P[i][1])); let left=L.reduce((a,b)=>a+b,0)*p;
  ctx.save(); ctx.lineCap=ctx.lineJoin="round"; ctx.lineWidth=lw; ctx.strokeStyle=col; ctx.beginPath(); ctx.moveTo(P[0][0],P[0][1]);
  for(let i=0;i<L.length;i++){const a=P[i],b=P[i+1]; if(left<=L[i]){const t=L[i]?left/L[i]:0; ctx.lineTo(a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t); break;} ctx.lineTo(b[0],b[1]); left-=L[i];} ctx.stroke(); ctx.restore();}
/* ▰ 2.32.0 = engine TAPE_ROT / tape_edge */
const TAPE_ROT=[-4,3,-3,2.5], TEXT_LEFT=84/1080; var _tapePass=null;
function tapeEdge(i){let s=71+i*13; const a=[],b=[]; for(let k=0;k<=9;k++){s=(s*16807)%2147483647; b.push(s/2147483647); s=(s*16807)%2147483647; a.push(s/2147483647);} return [a,b];}
const lyrFxMarker=tau=>{const x=Math.max(0,Math.min(1,tau/0.35)); return 1-Math.pow(1-x,3);};   // 🖍 = engine lyrics.fx_marker
function lyrFxRand(a,b,c){const v=Math.sin(a*12.9898+b*78.233+c*37.719)*43758.5453; return v-Math.floor(v);}
function lyrFxChar(kind,amt,tau,i,once){amt=Math.max(0,amt==null?1:+amt); tau=Math.max(0,tau); const Z={dx:0,dy:0,k:1};   // once: one pass, then the word rests (= engine)
  if(kind==="wave"){const u=1.4*tau-i*0.11; if(once&&!(u>=0&&u<=1))return Z; return{dx:0,dy:-0.14*amt*Math.sin(2*Math.PI*u),k:1};}
  if(kind==="shake"){if(once&&tau>0.6)return Z; const n=Math.floor(tau*14); return{dx:0.07*amt*(lyrFxRand(n,i,1)-0.5)*2,dy:0.07*amt*(lyrFxRand(n,i,2)-0.5)*2,k:1};}
  if(kind==="ladder"){const u=1.2*tau-i*0.13; if(once&&!(u>=0&&u<=0.5))return Z; return{dx:0,dy:0,k:1+0.32*amt*Math.max(0,Math.sin(2*Math.PI*u))};}
  return Z;}
const lyrIoGroup=p=>[!p.held,!p.stay];
function drawLyric(ev,t,s,W,H,playing,events){
  s=animEff(s);   // ⚡ the Kinetic group's own animation
  ctx.save();
  {const K=lyrK(W,H); if(Math.abs(K-1)>1e-3){ctx.scale(K,K); W=W/K; H=H/K;}}   // draw in reference px (1920 tall) — 16:9 / 1:1 = the 9:16 look, scaled
  const L=ev.lyric, sc=1, cx=W/2, cy=(+L.yc||0.45)*H, act=+ev.active||0;
  const sh=L.shadow||{}, sk=L.stroke||{};
  // 📌 2.6.4: In / Out per word: a held word has no In, and no Out at a join it lives through (= engine lyrics.io_group)
  const ioOn=playing&&(ev.soft||(s.animIn&&s.animIn!=="none")||(s.animOut&&s.animOut!=="none")), ios={};
  const ioOf=p=>{if(!ioOn)return null; const [i,o]=lyrIoGroup(p), k=(i?"i":"")+(o?"o":""); if(!(k in ios))ios[k]=k?capIO(t,events,ev,{...s,animIn:i?s.animIn:"none",animOut:o?s.animOut:"none"},+s.lyrFps||0):null; return ios[k];};
  const ioSet=(io,y0)=>{if(io&&(io.a<1||io.sc!==1||io.dy!==0)){ctx.globalAlpha*=io.a; ctx.translate(cx,y0+io.dy); ctx.scale(io.sc,io.sc); ctx.translate(-cx,-y0);}};
  {const bd=L.backdrop||{};   // ▒ backdrop: a soft cloud behind the whole block (= engine render_png)
    if((bd.mode==="dark"||bd.mode==="light")&&L.words&&L.words.length){let x0=1e9,y0=1e9,x1=-1e9,y1=-1e9;
      for(const p of L.words){ctx.font=Math.round(p.size*sc)+'px "'+String(p.font||"").replace(/\.(ttf|otf|ttc)$/i,"")+'"'; const cyw=p.yc!=null?(+p.yc)*H:cy, x=cx+p.x*sc, y=cyw+p.y*sc;
        x0=Math.min(x0,x); x1=Math.max(x1,x+ctx.measureText(p.text).width); y0=Math.min(y0,y-p.size*0.8*sc); y1=Math.max(y1,y+p.size*0.25*sc);}
      const pad=(+bd.pad||50)*sc, a=(bd.alpha!=null?+bd.alpha:(bd.mode==="dark"?0.45:0.6));
      ctx.save(); ioSet(ioOf(L.words.slice().sort((a,b)=>lyrIoGroup(a).join()<lyrIoGroup(b).join()?-1:1)[0]),cy); ctx.filter="blur("+((+bd.blur||40)*sc)+"px)"; ctx.fillStyle=bd.mode==="dark"?"rgba(0,0,0,"+a+")":"rgba(255,248,238,"+a+")";
      rr(x0-pad,y0-pad,(x1-x0)+pad*2,(y1-y0)+pad*2,pad*1.2); ctx.fill(); ctx.restore();}}
  const aType=playing?s.animType:"none", _aw=L.words.find(q=>+q.i===act)||{}, aDur=GLYPH_ANIMS.includes(aType)?Math.max(.05,Math.min(glyphLen(aType,_aw.role==="hero",String(_aw.text||"").length)*Math.max(.3,(+s.animSpeed||.3)/.3),ev.end-ev.start)):aType==="apple"?Math.max(0.05,Math.min(Math.max(0.05,+s.animSpeed||0.25)*2.9,ev.end-ev.start)):Math.max(0.05,+s.animSpeed||0.25);
  const TY=aType==="typing"?typedOf(events,ev,s,t):null;   // ⌨ 2.36.0
  const FPS=+s.lyrFps||0, tq=FPS>0?ev.start+Math.floor((t-ev.start)*FPS+1e-6)/FPS:t;   // 🎞 «on twos»: the moves step at FPS (= the render's frames)
  /* 🖍 2.22.12 = engine _mk_next: neighbouring Marker words of one line share one stripe */
  const _mkw=q=>(q.fx2||(LYR_LOOK.includes(q.fx)?q.fx:""))==="marker"&&!(s.animType==="marker"&&q.role==="hero"&&!q.plate), _mkN={};
  {const V=L.words.filter(q=>+q.i<=act); V.forEach(q=>{if(!_mkw(q))return; const r=V.find(r=>+r.i===+q.i+1&&r.ln===q.ln&&_mkw(r)&&Math.abs(+r.size-+q.size)<0.5&&String(markerCols(r.color,r.fxc)[0])===String(markerCols(q.color,q.fxc)[0])); if(r)_mkN[+q.i]=r;});}
  for(const _p of L.words){ const p=blWord(_p,s); if(+p.i>act||(TY&&!(TY.n[+p.i]>0)))continue;
    const fam=String(p.font||"").replace(/\.(ttf|otf|ttc)$/i,""); if(!_loadedFonts.has(fam)&&typeof registerServerFont==="function"){registerServerFont(p.font).then(()=>{if(typeof drawFrame==="function")try{drawFrame();}catch(_){}});}
    ctx.font=Math.round(p.size*sc)+'px "'+fam+'"';
    const cyw=p.yc!=null?(+p.yc)*H:cy;   // 📌 a held block keeps its own centre
    const x=cx+p.x*sc, y=cyw+p.y*sc, c=p.color||[255,255,255,255];
    ctx.save(); ioSet(ioOf(p),cyw);
    if(Math.abs(+p.rot||0)>0.01){const px=cx+(+p.pvx||p.x)*sc, py=cyw+(+p.pvy||p.y)*sc; ctx.translate(px,py); ctx.rotate((+p.rot)*Math.PI/180); ctx.translate(-px,-py);}   // ↻ tilted line
    const trk=(+p.trk||0)*sc;
    const wlen=ctx.measureText(p.text).width+trk*Math.max(0,p.text.length-1);
    if(Math.abs(+p.wrot||0)>0.01){const m0=ctx.measureText(p.text), wx=x+wlen/2, wy=y-((m0.actualBoundingBoxAscent||p.size*0.75)-(m0.actualBoundingBoxDescent||0))/2;
      ctx.translate(wx,wy); ctx.rotate((+p.wrot)*Math.PI/180); ctx.translate(-wx,-wy);}   // R + drag: the word turns on its own
    let ST={a:1,sc:1,dx:0,dy:0,lf:1,mf:1}; const GA=+p.i===act&&GLYPH_ANIMS.includes(aType);
    if(!GA&&+p.i===act&&aType&&aType!=="none"&&aType!=="type"&&aType!=="typing"){const prog=Math.max(0,Math.min(1,(tq-ev.start)/aDur));
      if(LYR_ANIMS.includes(aType))ST=lyrAnimState(aType,prog,p);
      else {let a=prog,k=1,dy=0; const K=Math.max(0,Math.min(2,s.animStrength==null||s.animStrength===""?1:+s.animStrength)); if(aType==="apple"){const u=1-Math.pow(1-prog,5); a=Math.min(1,u*1.08); dy=(1-u)*0.62*(+p.size||80)*K;} else if(aType==="rise")dy=(1-(1-Math.pow(1-prog,3)))*22*K; else if(aType==="pulse"){a=1;k=1+0.22*K*Math.sin(Math.PI*prog);} else {const c1=1.70158,c3=c1+1,e=1+c3*Math.pow(prog-1,3)+c1*Math.pow(prog-1,2);k=0.55+0.45*e;} ST={a,sc:k,dx:0,dy,lf:1,mf:1};}}
    const _said=tq>=(+p.t0||0)-1e-4;   // 2.25.2: not said yet → the word stands still (= engine)
    const LK=_said?(p.fx2||(LYR_LOOK.includes(p.fx)?p.fx:"")):"", ftau0=lyrFxTau(tq-(+p.t0||0),p.fxs,p.fxf||(+s.lyrFps||0));
    if(LK==="pulse")ST={...ST,sc:ST.sc*lyrFxPulse(p.fxa,ftau0,!!p.fxo)};
    if(LK==="flicker")ST={...ST,a:ST.a*lyrFxFlicker(p.fxa,ftau0,!!p.fxo)};
    if(ST.a<=0.002){ctx.restore();continue;}
    if(ST.a<1||ST.sc!==1||ST.dx||ST.dy){ctx.globalAlpha*=ST.a; ctx.translate(x+wlen/2+ST.dx,y-p.size*0.35+ST.dy); ctx.scale(ST.sc,ST.sc); ctx.translate(-(x+wlen/2),-(y-p.size*0.35));}
    const txt=TY?p.text.slice(0,TY.n[+p.i]):ST.lf<1?p.text.slice(0,Math.max(1,Math.ceil(p.text.length*ST.lf))):p.text;
    const FX=(_said&&LYR_MOVE.includes(p.fx))?p.fx:"", fsz=p.size*sc, fam0='px "'+fam+'"';
    const T=(fn,xx,yy)=>{
      if(FX){const ch=[...txt], ks=ch.map((_,i)=>lyrFxChar(FX,p.fxa,ftau,i,!!p.fxo)), f0=Math.round(fsz)+fam0;   // ✦ letter by letter (= engine _draw_word fx)
        ctx.font=f0; const bw=ch.reduce((a,c)=>a+ctx.measureText(c).width,0);
        const nw=ch.reduce((a,c,i)=>{ctx.font=(Math.abs(ks[i].k-1)<0.01?Math.round(fsz):Math.round(fsz*ks[i].k*50)/50)+fam0; return a+ctx.measureText(c).width;},0);
        xx-=(nw-bw)/2;
        ch.forEach((c,i)=>{ctx.font=(Math.abs(ks[i].k-1)<0.01?Math.round(fsz):Math.round(fsz*ks[i].k*50)/50)+fam0; ctx[fn](c,xx+ks[i].dx*fsz,yy+ks[i].dy*fsz); xx+=ctx.measureText(c).width+trk;});
        ctx.font=f0; return;}
      if(!trk){ctx[fn](txt,xx,yy);return;} for(const ch of txt){ctx[fn](ch,xx,yy); xx+=ctx.measureText(ch).width+trk;}};
    const mk=s.animType==="marker"&&p.role==="hero"&&!p.plate;   // 🖍 Marker look: key words sit on a marker stripe
    const ftau=lyrFxTau(tq-(+p.t0||0),p.fxs,p.fxf||(+s.lyrFps||0));   // ✦ the word effect's own clock
    const mkFx=LK==="marker"&&!mk&&!p.plate, mfx=mkFx?lyrFxMarker(ftau):0;   // 🖍 the word's own Marker: a stripe passes OVER the word
    if(p.uline){const U=p.uline, th=(+U.th||8)*sc, yb=y+(+U.off||0)*sc, q=U.color||c; ctx.save(); ctx.fillStyle="rgba("+q[0]+","+q[1]+","+q[2]+","+((q[3]!=null?q[3]:255)/255)+")"; rr(x,yb,wlen,th,th>=2?th/2:0); ctx.fill(); ctx.restore();}   // ＿ = engine
    if(p.plate||mk){const P=p.plate||{color:markerCols(c,p.fxc)[0],pad_x:12,pad_y:4,radius:6}, m=ctx.measureText(p.text), ga=m.actualBoundingBoxAscent||p.size*0.75, gd=m.actualBoundingBoxDescent||0, xr=p.italic?ga*ACCENT_ITALIC*0.5:0;   // ✦ accent plate
      const pw=(wlen+xr+P.pad_x*2*sc)*ST.mf;
      if(pw>1){ctx.save(); ctx.fillStyle="rgba("+P.color[0]+","+P.color[1]+","+P.color[2]+","+((P.color[3]!=null?P.color[3]:255)/255)+")";
      rr(x-P.pad_x*sc,y-ga-P.pad_y*sc,pw,ga+gd+P.pad_y*2*sc,Math.min(P.radius*sc,pw/2)); ctx.fill(); ctx.restore();}
      if(mk&&ST.mf<1){ctx.beginPath(); ctx.rect(0,0,x+(wlen+24*sc)*ST.mf,H); ctx.clip();}}
    if(GA||p.mirror||p.halo){   // ◆ letters on their way / the light round them / the reflection: on their own layer (= engine _glyph_layer, _mirror_layer)
      const hero=p.role==="hero", prog=GA?Math.max(0,Math.min(1,(tq-ev.start)/aDur)):1, tau=prog*glyphLen(aType,hero,p.text.length), pad=Math.ceil(p.size*.6+60), gw=Math.ceil(wlen+pad*2), gh=Math.ceil(p.size*2.2+pad*2), bx=pad, by=pad+p.size*1.15, [C1,C2]=glyphCanvas(gw,gh), g=C1.getContext("2d");
      g.save(); g.font=ctx.font; g.textBaseline="alphabetic"; g.lineJoin="round"; const chs=[...txt], kst=mk?{width:0}:(p.astroke||sk);
      chs.forEach((ch,i)=>{const G=GA?glyphState(aType,hero,tau,i):{a:1,k:1,dx:0,dy:0,dye:0,b:0,be:0,red:0}; if(G.a<=.004||G.k<=.01||!ch.trim())return;
        const cw=g.measureText(ch).width, gx=bx+g.measureText(p.text.slice(0,i+1)).width-cw+trk*i, bl=Math.min(G.b,G.be*p.size), F=[232,21,46], q=[0,1,2].map(k=>Math.round(c[k]+(F[k]-c[k])*G.red));
        g.save(); g.globalAlpha=G.a; if(bl>.4)g.filter="blur("+bl.toFixed(2)+"px)"; g.translate(G.dx,G.dy+G.dye*p.size); if(Math.abs(G.k-1)>.004){const cy0=G.mid?by-.36*p.size:by; g.translate(gx+cw/2,cy0); g.scale(G.k,G.k); g.translate(-(gx+cw/2),-cy0);}
        if(+kst.width>0){const w=kst.color||[0,0,0,255]; g.lineWidth=kst.width*2; g.strokeStyle="rgb("+w.slice(0,3).join(",")+")"; g.strokeText(ch,gx,by);}
        g.fillStyle="rgba("+q.join(",")+","+((c[3]!=null?c[3]:255)/255)+")"; g.fillText(ch,gx,by); g.restore();});
      if(p.grad){const m=g.measureText(p.text), G=p.grad, q=k=>"rgb("+G[k].slice(0,3).join(",")+")", gr=G[2]==="h"?g.createLinearGradient(bx,0,bx+wlen,0):g.createLinearGradient(0,by-m.actualBoundingBoxAscent,0,by+m.actualBoundingBoxDescent); gr.addColorStop(0,q(0)); gr.addColorStop(1,q(1)); g.globalCompositeOperation="source-in"; g.fillStyle=gr; g.fillRect(0,0,gw,gh); g.globalCompositeOperation="source-over";}
      if(GA&&aType==="wipe"&&hero){const P=1.7*(1-Math.pow(1-Math.min(1,tau/.42),2)), a=bx+(P-.7)*wlen, b=bx+P*wlen, gr=g.createLinearGradient(a,0,b,0); gr.addColorStop(0,"#000"); gr.addColorStop(1,"rgba(0,0,0,0)"); g.globalCompositeOperation="destination-in"; g.fillStyle=gr; g.fillRect(0,0,gw,gh); g.globalCompositeOperation="source-over";}
      if(GA&&aType==="reflect"&&hero)g.clearRect(0,by+.02*p.size,gw,gh);
      g.restore();
      if(p.halo){ctx.save(); ctx.globalAlpha*=.62; ctx.shadowColor="rgb("+p.halo[0].slice(0,3).join(",")+")"; ctx.shadowBlur=p.size*sc*p.halo[1]*2*(ctx.getTransform().a||1); ctx.shadowOffsetX=9999*(ctx.getTransform().a||1); ctx.drawImage(C1,x-bx-9999,y-by); ctx.restore();}
      if(p.mirror){const y0=Math.round(by+.02*p.size), hh=Math.round(CAP_H*p.size), m=C2.getContext("2d"); m.save(); m.filter="blur(2px)"; m.translate(0,hh); m.scale(1,-1); m.drawImage(C1,0,y0-hh,gw,hh,0,0,gw,hh); m.restore();
        const gr=m.createLinearGradient(0,0,0,hh); [[0,.5],[.45,.125],[.78,0],[1,0]].forEach(([o,a])=>gr.addColorStop(o,"rgba(0,0,0,"+a+")")); m.save(); m.globalCompositeOperation="destination-in"; m.fillStyle=gr; m.fillRect(0,0,gw,gh); m.restore(); ctx.drawImage(C2,0,0,gw,hh,x-bx,y+.02*p.size+6,gw,hh);}
      if(GA){if(sh.enabled&&!p.noshadow){const q=sh.color||[0,0,0,150]; ctx.shadowColor="rgba("+q[0]+","+q[1]+","+q[2]+","+((q[3]!=null?q[3]:150)/255)+")"; ctx.shadowBlur=(+sh.blur||0)*2; ctx.shadowOffsetX=+sh.dx||0; ctx.shadowOffsetY=+sh.dy||0;} ctx.drawImage(C1,x-bx,y-by); ctx.restore(); continue;}}
    if(LK==="glow"){const g=lyrFxGlow(p.fxa,ftau,!!p.fxo); if(g>0.01){ctx.save(); ctx.shadowColor="rgba("+c[0]+","+c[1]+","+c[2]+","+Math.min(1,0.7*g)+")"; ctx.shadowBlur=p.size*sc*0.18*Math.max(0.3,g); ctx.fillStyle="rgba("+c[0]+","+c[1]+","+c[2]+",1)"; T("fillText",x,y); ctx.restore();}}   // ✨ = engine glow
    if(mkFx&&mfx>0.002){ctx.save(); ctx.beginPath(); if(mfx<1)ctx.rect(x-12*sc+(wlen+24*sc)*mfx,-H,W*3,H*3); ctx.clip();}   // 🖍 2.3.2 = engine: no base glyphs under the stripe
    if(p.italic){ctx.transform(1,0,-ACCENT_ITALIC,1,ACCENT_ITALIC*y,0);}
    if(sh.enabled&&!p.noshadow){const scol=sh.color||[0,0,0,150]; ctx.shadowColor="rgba("+scol[0]+","+scol[1]+","+scol[2]+","+((scol[3]!=null?scol[3]:150)/255)+")"; ctx.shadowBlur=(+sh.blur||0)*2*sc; ctx.shadowOffsetX=(+sh.dx||0)*sc; ctx.shadowOffsetY=(+sh.dy||0)*sc;}
    const ks=mk?{width:0}:(p.astroke||sk);
    if(+ks.width>0){ctx.lineJoin="round"; ctx.lineWidth=ks.width*2*sc; const q=ks.color||[0,0,0,255]; ctx.strokeStyle="rgba("+q[0]+","+q[1]+","+q[2]+",1)"; T("strokeText",x,y);}
    const fc=mk?markerCols(c,p.fxc)[1]:c;
    ctx.fillStyle="rgba("+fc[0]+","+fc[1]+","+fc[2]+","+((fc[3]!=null?fc[3]:255)/255)+")";
    if(p.grad&&!mk){const m=ctx.measureText(p.text), ga=m.actualBoundingBoxAscent||p.size*sc*0.75, gd=m.actualBoundingBoxDescent||0, G=p.grad, q=k=>"rgba("+G[k][0]+","+G[k][1]+","+G[k][2]+","+((G[k][3]!=null?G[k][3]:255)/255)+")";   // 🌈 = engine _grad_fill
      const gr=G[2]==="h"?ctx.createLinearGradient(x,0,x+wlen,0):ctx.createLinearGradient(0,y-ga,0,y+gd); gr.addColorStop(0,q(0)); gr.addColorStop(1,q(1)); ctx.fillStyle=gr;}
    T("fillText",x,y); if(TY&&TY.cur&&!L.words.some(q=>+q.i>+p.i&&TY.n[+q.i]>0))typedCursor(ctx,x+ctx.measureText(txt).width+trk*txt.length,y,p.size*sc,"rgb("+fc.slice(0,3).join(",")+")");
    if(mkFx&&mfx>0.002){ctx.restore(); if(p.italic)ctx.transform(1,0,-ACCENT_ITALIC,1,ACCENT_ITALIC*y,0); ctx.shadowColor="transparent"; ctx.shadowBlur=0; ctx.shadowOffsetX=0; ctx.shadowOffsetY=0;   // 🖍 = engine render_png one_m
      const m=ctx.measureText("Hx"), ga=m.actualBoundingBoxAscent||p.size*0.75, gd=Math.max(0,m.actualBoundingBoxDescent||0)+0.06*p.size*sc, px=12*sc, py=4*sc, w2=(wlen+2*px)*mfx;   /* 2.22.11 = engine marker_band */
      const MC=markerCols(c,p.fxc), ms=MC[0], mi=MC[1]; let _w2=w2; {const nq=_mkN[+p.i]; if(nq&&mfx>=1)_w2=Math.max(w2,(cx+nq.x*sc-px+12*sc)-(x-px));}
      if(_w2>1){ctx.fillStyle="rgba("+ms[0]+","+ms[1]+","+ms[2]+","+((ms[3]!=null?ms[3]:255)/255)+")"; rr(x-px,y-ga-py,_w2,ga+gd+2*py,Math.min(6*sc,_w2/2)); ctx.fill();}
      ctx.save(); if(mfx<1){ctx.beginPath(); ctx.rect(0,0,x+(wlen+24*sc)*mfx,H); ctx.clip();}
      ctx.fillStyle="rgba("+mi[0]+","+mi[1]+","+mi[2]+",1)"; const FX0=FX; T("fillText",x,y); ctx.restore();}
    ctx.restore();}
  if(!playing&&s.lyrAvoid){const fl=faceList(); if(fl.length){let best=null,bd=1e9; fl.forEach(f=>{const d=Math.abs(f.t-t); if(d<bd){bd=d;best=f;}});
    if(best&&bd<0.6){ctx.save(); ctx.globalAlpha=1; ctx.setLineDash([12,8]); ctx.lineWidth=3; ctx.strokeStyle="rgba(94,234,212,.85)";
      best.b.forEach(b=>{ctx.strokeRect(b[0]*W,b[1]*H,(b[2]-b[0])*W,(b[3]-b[1])*H);}); ctx.restore();}}}   // 🙂 BETA: the faces the layout avoids
  if(_lyrGuide){ctx.save(); ctx.globalAlpha=1; ctx.setLineDash([10,8]); ctx.strokeStyle="rgba(96,165,250,.9)"; ctx.lineWidth=2;
    ctx.beginPath(); ctx.moveTo(40,_lyrGuide.y+4); ctx.lineTo(W-40,_lyrGuide.y+4); ctx.stroke(); ctx.restore();}   // the rail
  ctx.restore();
}
// ✋ drag on the paused picture: a WORD slides along its line (its rail) · Shift = the whole LINE
// (anywhere) · Alt = the whole BLOCK. Lines, words and the block keep their offsets on the words.
var _lyrGuide=null, _sKey=false;   // _sKey: S held = size (words and headlines)
(function lyrDrag(){
  let D=null; const vp=$("viewport")||canvas;
  // R held = rotate: R + drag turns the word, R + Shift + drag turns its whole line
  let rKey=false; const typingT=t=>t&&(t.isContentEditable||t.tagName==="TEXTAREA"||(t.tagName==="INPUT"&&!/^(checkbox|radio|range|button|submit|color|file)$/i.test(t.type||"")));
  document.addEventListener("keydown",e=>{if((e.code==="KeyR"||e.key==="r"||e.key==="R")&&!e.metaKey&&!e.ctrlKey&&!typingT(e.target)){rKey=true; if(lyricsOn())e.preventDefault();}},true);
  document.addEventListener("keyup",e=>{if(e.code==="KeyR"||e.key==="r"||e.key==="R")rKey=false;},true);
  // ⤢ 2.3.1: S held = size. S + drag up / down: the word, + Shift the line, + Alt the whole block.
  // ⌘S stays «save»; macOS sends no letter keyup while ⌘ is down, so releasing ⌘ drops the flag
  document.addEventListener("keydown",e=>{if(e.code==="KeyS"&&!e.metaKey&&!e.ctrlKey&&!typingT(e.target)){_sKey=true; if(lyricsOn()||(typeof titlesOn==="function"&&titlesOn()))e.preventDefault();}},true);
  document.addEventListener("keyup",e=>{if(e.code==="KeyS"||e.key==="Meta")_sKey=false;},true);
  window.addEventListener("blur",()=>{rKey=false; _sKey=false;});
  const sizeK=(f0,dy,lo,hi)=>{let v=Math.max(lo,Math.min(hi,f0*Math.pow(2,-dy/500))); if(Math.abs(v-1)<0.03)v=1; return +v.toFixed(2);};   // 500 px up = ×2, sticks at 100 %
  const VK=()=>lyrK(canvas.width,canvas.height), VW=()=>canvas.width/VK(), VH=()=>canvas.height/VK();   // ⚡ reference px (16:9 / 1:1)
  const cen=(ev,w)=>{const L=ev.lyric, cx=VW()/2, cy=(+L.yc||0.45)*VH(); ctx.font=Math.round(w.size)+'px "'+String(w.font).replace(/\.(ttf|otf|ttc)$/i,"")+'"';
    return {x:cx+w.x+ctx.measureText(w.text).width/2, y:cy+w.y-w.size*0.3};};
  const linePv=(ev,w)=>{const L=ev.lyric; return {x:VW()/2+(+w.pvx||w.x), y:(+L.yc||0.45)*VH()+(+w.pvy||w.y)};};
  const evAt=t=>(serverLayout||[]).find(e=>e.lyric&&t>=e.start&&t<e.end);
  const pt=e=>{const r=canvas.getBoundingClientRect(), k=VK(); return {x:(e.clientX-r.left)*canvas.width/r.width/k,y:(e.clientY-r.top)*canvas.height/r.height/k};};
  // the word under the pointer: of all boxes that contain it, the one whose middle is nearest —
  // a big word's box must not swallow the small line right above it
  const wordAt=(ev,p)=>{const L=ev.lyric, cx=VW()/2, cy=(+L.yc||0.45)*VH(); let best=null, bd=1e9;
    L.words.forEach(w=>{if(w.held||+w.i>(+ev.active||0))return; ctx.font=Math.round(w.size)+'px "'+String(w.font).replace(/\.(ttf|otf|ttc)$/i,"")+'"';
      const x=cx+w.x, y=cy+w.y, ww=ctx.measureText(w.text).width, top=y-w.size*0.75, bot=y+w.size*0.22;
      if(p.x>=x-6&&p.x<=x+ww+6&&p.y>=top&&p.y<=bot){const d=Math.abs(p.y-(top+bot)/2)/(bot-top)+Math.abs(p.x-(x+ww/2))/(ww+12)*0.3; if(d<bd){bd=d;best=w;}}}); return best;};
  const gIdx=(ev,bi)=>{const w=ev.lines[0][bi]; if(!w)return -1; let best=-1,bd=1e9;   // by time: the shown text may have lost its «.» to Punctuation
    (realWords||[]).forEach((q,i)=>{const d=Math.abs(+q.start-(+w.start)); if(d<bd){bd=d;best=i;}}); return bd<0.02?best:-1;};
  const lyrHere=()=>lyricsOn()||!!evAt((video&&video.currentTime)||0);   // ⚡ also a single Kinetic caption (right-click → Kinetic · this caption)
  vp.addEventListener("pointerdown",e=>{ if(e.button!==0||!lyrHere()||!videoLoaded||!video.paused||(typeof titleAt==="function"&&titleAt(e)))return;
    const ev=evAt(video.currentTime||0); if(!ev)return; const p=pt(e), w=wordAt(ev,p); if(!w)return;
    const mode=_sKey?(e.altKey?"sizeblock":(e.shiftKey?"sizeline":"size")):rKey?(e.shiftKey?"rotline":"rot"):(e.altKey?"block":(e.shiftKey?"line":((e.metaKey||e.ctrlKey)?"free":"word")));
    const gi=gIdx(ev,(mode==="block"||mode==="sizeblock")?0:((mode==="line"||mode==="rotline"||mode==="sizeline")?+w.lf:+w.i)); if(gi<0)return;
    if(mode==="free")e.preventDefault();
    e.preventDefault(); e.stopPropagation(); try{vp.setPointerCapture(e.pointerId);}catch(_){}
    D={mode,gi,bi:gIdx(ev,0),p0:p,ev,w,orig:ev.lyric.words.map(q=>[q.x,q.y,+q.rot||0,+q.wrot||0,+q.size])};
    if(mode.startsWith("size")){const q=(realWords||[])[gi]||{}; D.f0=+q[mode==="size"?"lsc":(mode==="sizeline"?"lsl":"lsb")]||1; D.f=D.f0;}
    if(mode==="rot"||mode==="rotline"){D.pv=mode==="rot"?cen(ev,w):linePv(ev,w); D.a0=Math.atan2(p.y-D.pv.y,p.x-D.pv.x);}
    vp.style.cursor=mode.startsWith("size")?"ns-resize":mode==="word"?"ew-resize":(mode==="free"?"move":(mode.startsWith("rot")?"alias":"grabbing"));},true);
  vp.addEventListener("pointermove",e=>{
    if(!D){ if(lyrHere()&&videoLoaded&&video.paused){const ev=evAt(video.currentTime||0); const w=ev&&wordAt(ev,pt(e)); vp.style.cursor=w?(_sKey?"ns-resize":(e.altKey||e.shiftKey?"grab":"ew-resize")):"";} return;}
    const p=pt(e);
    if(D.mode==="rot"||D.mode==="rotline"){let da=(Math.atan2(p.y-D.pv.y,p.x-D.pv.x)-D.a0)*180/Math.PI; if(da>180)da-=360; if(da<-180)da+=360;
      da=Math.round(da*2)/2;   // ½° steps
      D.ev.lyric.words.forEach((q,j)=>{if(D.mode==="rot"&&q===D.w)q.wrot=Math.max(-45,Math.min(45,D.orig[j][3]+da));
        if(D.mode==="rotline"&&!q.held&&+q.ln===+D.w.ln)q.rot=Math.max(-45,Math.min(45,D.orig[j][2]+da));});
      D.da=da; D.d=[Math.abs(da),0]; setStatus("↻ "+(D.mode==="rot"?"Word «"+D.w.text+"»":"Line")+": "+(D.mode==="rot"?D.w.wrot:D.w.rot)+"°","");
      if(typeof drawFrame==="function")try{drawFrame();}catch(_){} return;}
    if(D.mode.startsWith("size")){const dy=p.y-D.p0.y, word=D.mode==="size";
      D.f=sizeK(D.f0,dy,word?0.2:0.3,word?6:4); const k=D.f/D.f0;
      const wid=(q,size)=>{ctx.font=Math.round(size)+'px "'+String(q.font).replace(/\.(ttf|otf|ttc)$/i,"")+'"'; return ctx.measureText(q.text).width;};
      const W0=D.ev.lyric.words, hit=W0.map(q=>!q.held&&(D.mode==="sizeblock"||(D.mode==="sizeline"&&+q.ln===+D.w.ln)||(word&&q===D.w)));
      let x0=1e9,x1=-1e9,y0=1e9,y1=-1e9;   // 2.3.2: everything grows around the middle of what is resized
      W0.forEach((q,j)=>{if(!hit[j])return; const o=D.orig[j]; x0=Math.min(x0,o[0]); x1=Math.max(x1,o[0]+wid(q,o[4])); y0=Math.min(y0,o[1]-o[4]*0.7); y1=Math.max(y1,o[1]);});
      const cx=(x0+x1)/2, cy=(y0+y1)/2;
      W0.forEach((q,j)=>{const o=D.orig[j];
        if(hit[j]){q.size=o[4]*k; q.x=cx+(o[0]-cx)*k; q.y=cy+(o[1]-cy)*k;}
        else if(word&&!q.held&&+q.ln===+D.w.ln){const d=wid(D.w,D.orig[W0.indexOf(D.w)][4])*(k-1)/2; q.x=o[0]+(o[0]<D.orig[W0.indexOf(D.w)][0]?-d:d);}});   // neighbours make room
      D.d=[0,dy]; setStatus("⤢ "+(word?"Word «"+D.w.text+"»":(D.mode==="sizeline"?"Line":"Block"))+": "+Math.round(D.f*100)+"%","");
      if(typeof drawFrame==="function")try{drawFrame();}catch(_){} return;}
    let dx=p.x-D.p0.x, dy=p.y-D.p0.y; if(D.mode==="word")dy=0;   // a word stays on its rail
    const L=D.ev.lyric, cy=(+L.yc||0.45)*VH();
    L.words.forEach((q,j)=>{const hit=!q.held&&(D.mode==="block"||(D.mode==="line"&&+q.ln===+D.w.ln)||((D.mode==="word"||D.mode==="free")&&q===D.w));   // 📌 a held block on screen stays put
      q.x=D.orig[j][0]+(hit?dx:0); q.y=D.orig[j][1]+(hit?dy:0);});
    _lyrGuide=D.mode==="word"?{y:cy+D.w.y}:(D.mode==="line"?{y:cy+D.w.y}:null);
    D.d=[dx,dy]; if(typeof drawFrame==="function")try{drawFrame();}catch(_){}},true);
  // 2.3.2: a block touched by hand remembers the height it was SEEN at (lpos.yc) — before, faces / a held
  // block stopped counting on the first move and the caption jumped
  const pin=(ws,M,dx,dy)=>{const f=ws[M.bi]; if(!f)return; const o=f.lpos||{}, L=M.ev.lyric;
    f.lpos={dx:Math.round((+o.dx||0)+(+L.lox||0)+dx),dy:Math.round((+o.dy||0)+dy),yc:+(+L.yc||0.45).toFixed(4)};};
  const up=()=>{ if(!D)return; const d=D.d||[0,0], M=D; D=null; _lyrGuide=null; vp.style.cursor="";
    if(M.mode==="rot"||M.mode==="rotline"){if(!M.da){if(typeof drawFrame==="function")try{drawFrame();}catch(_){} return;}
      if(typeof txtSnap==="function")txtSnap(M.mode==="rot"?"↻ word angle":"↻ line tilt");
      const ws=(realWords||[]).map(w=>({...w})), w=ws[M.gi];
      if(M.mode==="rot"){const v=+M.w.wrot||0; if(Math.abs(v)<0.25)delete w.lwrot; else w.lwrot=v;} else w.lrot=+M.w.rot||0;
      commitWords(ws); setStatus("↻ "+(M.mode==="rot"?"Word «"+M.w.text+"»: "+(+M.w.wrot||0):"Line: "+(+M.w.rot||0))+"°. Cmd+Z — undo, ⟂ in the word panel — level.","ok"); return;}
    if(M.mode.startsWith("size")){const key=M.mode==="size"?"lsc":(M.mode==="sizeline"?"lsl":"lsb");
      if(M.f===M.f0){M.ev.lyric.words.forEach((q,j)=>{q.x=M.orig[j][0]; q.y=M.orig[j][1]; q.size=M.orig[j][4];}); if(typeof drawFrame==="function")try{drawFrame();}catch(_){} return;}
      if(typeof txtSnap==="function")txtSnap(M.mode==="size"?"⤢ word size":(M.mode==="sizeline"?"⤢ line size":"⤢ block size"));
      const ws=(realWords||[]).map(w=>({...w})), w=ws[M.gi]; if(M.f===1)delete w[key]; else w[key]=M.f;
      pin(ws,M,0,0);
      commitWords(ws); setStatus("⤢ "+(M.mode==="size"?"Word «"+M.w.text+"»":(M.mode==="sizeline"?"Line":"Block"))+": "+Math.round(M.f*100)+"%. Cmd+Z — undo.","ok"); return;}
    if(Math.abs(d[0])+Math.abs(d[1])<2){if(typeof drawFrame==="function")try{drawFrame();}catch(_){} return;}
    if(typeof txtSnap==="function")txtSnap(M.mode==="word"?"✋ word":(M.mode==="line"?"✋ line":"✋ block"));
    const ws=(realWords||[]).map(w=>({...w})), w=ws[M.gi], r=v=>Math.round(v);
    if(M.mode==="word")w.lnx=r((+w.lnx||0)+d[0]);
    else if(M.mode==="free"){w.lnx=r((+w.lnx||0)+d[0]); w.lny=r((+w.lny||0)+d[1]);}
    else if(M.mode==="line"){const o=w.lline||{}; w.lline={dx:r((+o.dx||0)+d[0]),dy:r((+o.dy||0)+d[1])};}
    pin(ws,M,M.mode==="block"?d[0]:0,M.mode==="block"?d[1]:0);
    commitWords(ws);
    setStatus(M.mode==="word"?"✋ Word «"+M.w.text+"» moved along the line. Cmd+drag — one word anywhere, Shift — whole line, Alt — whole block, Cmd+Z — undo."
      :M.mode==="free"?"✋ Word «"+M.w.text+"» moved separately from the line. Cmd+Z — undo."
      :(M.mode==="line"?"✋ Line moved. Cmd+Z to undo.":"✋ Block moved. Cmd+Z to undo."),"ok");};
  vp.addEventListener("pointerup",up,true); vp.addEventListener("pointercancel",up,true);
  // 2.3.3: double-click a word on the frame = the next role, A⁺ → A → a → A⁺ (no trip to Captions). 2.7.2: right-click goes the other way
  vp.addEventListener("dblclick",e=>{ if(rKey||_sKey||e.shiftKey||e.altKey||e.metaKey||e.ctrlKey||(typeof titleAt==="function"&&titleAt(e))||!lyrHere()||!videoLoaded||!video.paused)return;
    const ev=evAt(video.currentTime||0), w=ev&&wordAt(ev,pt(e)); if(!w)return; const gi=gIdx(ev,+w.i); if(gi<0)return;
    e.preventDefault(); e.stopPropagation();
    const next={hero:"mid",mid:"small",small:"hero"}[w.role]||"hero"; lyrRole(gi,gi,next);
    setStatus("✦ «"+w.text+"» → "+{hero:"A⁺",mid:"A",small:"a"}[next]+". Double-click = one step down, right-click = one step up, Cmd+Z — undo.","ok");},true);
  // 🖱 2.7.2: right-click a word = one step UP: a → A → A⁺, then its colour goes round: colour 1 → colour 2 → gradient
  vp.addEventListener("contextmenu",e=>{ if(e.ctrlKey||e.shiftKey||e.altKey||e.metaKey||rKey||_sKey||(typeof titleAt==="function"&&titleAt(e))||!lyrHere()||!videoLoaded||!video.paused)return;
    const ev=evAt(video.currentTime||0), w=ev&&wordAt(ev,pt(e)); if(!w)return; const gi=gIdx(ev,+w.i); if(gi<0)return;
    e.preventDefault(); e.stopPropagation();
    if(w.role!=="hero"){const up=w.role==="small"?"mid":"hero"; lyrRole(gi,gi,up); setStatus("✦ «"+w.text+"» → "+(up==="hero"?"A⁺. Right-click again — its colour":"A. Right-click again — A⁺")+", double-click — down, Cmd+Z — undo.","ok"); return;}
    if(w.hc1){setStatus("🎨 This style has one A⁺ colour. Set colour 2 in ⚡ Kinetic to switch between them.",""); return;}
    const next={"1":"2","2":"g",g:"1"}[w.hc]||"1"; if(typeof txtSnap==="function")txtSnap("🎨 word colour");
    commitWords((realWords||[]).map((q,i)=>i===gi?{...q,lrole:"hero",lcol:next}:{...q}));
    setStatus("🎨 «"+w.text+"» → "+{"1":"colour 1","2":"colour 2",g:"gradient"}[next]+". Right-click again — next, Cmd+Z — undo.","ok");},true);
  vp.addEventListener("click",e=>{if(lyrHere()&&videoLoaded&&video.paused){const ev=evAt(video.currentTime||0); if(ev&&wordAt(ev,pt(e))){e.stopPropagation();e.preventDefault();}}},true);
})();
// ↺ reset the moves of one block (Captions card menu / 🎲 keeps them)
function lyrResetMoves(k){const c=_caps[k]; if(!c)return; if(typeof txtSnap==="function")txtSnap("↺ reset block");
  const idx=new Set(c.words.map(w=>w.i)); const ws=(realWords||[]).map((w,i)=>{if(!idx.has(i))return w; const x={...w}; LYR_OVR.forEach(q=>delete x[q]); return x;});
  commitWords(ws); setStatus("↺ Block "+(k+1)+" as it was originally: auto layout, roles and positions with no manual changes.","ok");}
function lyrResetAll(){ if(typeof txtSnap==="function")txtSnap("↺ reset all blocks");
  const ws=(realWords||[]).map(w=>{if(!LYR_OVR.some(q=>q in w))return w; const x={...w}; LYR_OVR.forEach(q=>delete x[q]); return x;});
  if($("lyrSeed"))$("lyrSeed").value="0"; commitWords(ws); lyrChanged(); setStatus("↺ All blocks reset to original.","ok");}
// 🎬 presets: one click sets Поява · Слова · Зникнення
const ANIM_PRESETS={none:["none","none","none"],soft:["fade","none","fade"],pop:["pop","pop","fade"],kick:["fade","pulse","fade"],type:["none","typing","fade"],rise:["rise","rise","sink"],apple:["none","apple","fade"]};
function animSummary(){const el=$("animSum"); if(!el)return; const v=id=>$(id)?$(id).value:"none";
  const hit=Object.entries(ANIM_PRESETS).find(([k,a])=>a[0]===v("animIn")&&a[1]===v("animType")&&a[2]===v("animOut"));
  const lab={none:"",soft:"Soft",pop:"Pop",kick:"Kick",type:"Type",rise:"Rise",apple:"Apple style"};
  el.textContent=hit?(lab[hit[0]]||""):"custom";
  document.querySelectorAll("#animPresets [data-ap]").forEach(b=>b.classList.toggle("on",!!hit&&b.dataset.ap===hit[0]));}
function animPlay(){ if(!videoLoaded)return; const t=video.currentTime||0;
  const evs=(serverLayout&&serverLayout.length)?serverLayout:[]; let e=evs.find(x=>t>=x.start&&t<x.end)||evs.find(x=>x.start>=t)||evs[0]; if(!e)return;
  const k=_capKey(e); let i=evs.indexOf(e), j=i; while(i>0&&_capKey(evs[i-1])===k)i--; while(j<evs.length-1&&_capKey(evs[j+1])===k)j++;
  video.currentTime=Math.max(0,+evs[i].start-0.15); _sentStopAt=+evs[j].end+0.35; video.play();}
(function wireAnim(){
  document.querySelectorAll("#animPresets [data-ap]").forEach(b=>b.onclick=()=>{const a=ANIM_PRESETS[b.dataset.ap]; if(!a)return;
    $("animIn").value=a[0]; $("animType").value=a[1]; $("animOut").value=a[2];
    $("animType").dispatchEvent(new Event("change",{bubbles:true})); animSummary(); animPlay();});
  ["animIn","animType","animOut"].forEach(id=>{const e=$(id); if(e)e.addEventListener("change",animSummary);});
  if($("animPlay"))$("animPlay").onclick=animPlay;
  animSummary();
})();
const ACCENT_ITALIC=0.21;   // = engine subtitles.ACCENT_ITALIC
// scroll an element into view inside ITS OWN panel list only. Native scrollIntoView also scrolls
// every ancestor (even overflow:hidden ones and the page), which pushed the preview + timeline down.
// panels clip their content (overflow:hidden) — nothing may scroll them sideways/down by accident
document.addEventListener("scroll",e=>{const t=e.target; if(t&&t.classList&&(t.classList.contains("insleft")||(t.classList.contains("qpanel")&&t.classList.contains("insp")))&&(t.scrollTop||t.scrollLeft)){t.scrollTop=0;t.scrollLeft=0;}},true);
function panelScroll(el,block,smooth){ if(!el)return; let c=el.parentElement;
  while(c&&c!==document.body){const oy=getComputedStyle(c).overflowY; if((oy==="auto"||oy==="scroll")&&c.scrollHeight>c.clientHeight+1)break; c=c.parentElement;}
  if(!c||c===document.body)return;
  const cr=c.getBoundingClientRect(), er=el.getBoundingClientRect(); let top=c.scrollTop+(er.top-cr.top);
  if(block==="center")top-=(c.clientHeight-er.height)/2;
  else if(block==="nearest"){if(er.top>=cr.top&&er.bottom<=cr.bottom)return; if(er.bottom>cr.bottom)top-=c.clientHeight-er.height;}
  c.scrollTo({top:Math.max(0,top),behavior:smooth?"smooth":"auto"});}
function rr(x,y,w,h,r){ctx.beginPath();ctx.roundRect(x,y,w,h,r);}

const video=$("video");let videoLoaded=false,demoT=0,lastTs=0;
function loop(ts){let t,dur;
  if(videoLoaded){t=video.currentTime;dur=video.duration||4;$("seek").value=(t/dur)*100;{const _tl=$("timeLbl"),_k=frameOf(t)+"/"+frameOf(dur);if(_tl._k!==_k){_tl._k=_k;_tl.innerHTML="<b>"+tc(t)+"</b> / "+tc(dur);_tl.title=t.toFixed(3)+" s · frame "+frameOf(t);}}
    const _onTl=$("trimRow").style.display!=="none";$("transport").classList.toggle("tl",_onTl);
    if(_onTl&&$("trimPlayhead"))$("trimPlayhead").style.left=Math.max(0,Math.min(100,(t/dur)*100))+"%";
    if(_onTl&&$("laneHead"))$("laneHead").style.left="calc(var(--lh) + var(--zw, calc(100% - var(--lh))) * "+Math.max(0,Math.min(1,t/dur)).toFixed(5)+")";
    if(_onTl&&_tlZoom>1)tlFollow(t,dur);}
  else{const dt=(ts-lastTs)/1000||0;demoT=(demoT+dt)%4;t=demoT;dur=4;}
  lastTs=ts;
  // 2.2.46: one bad frame must never kill the preview loop (it used to stop for good: «завис превʼю,
  // не грає») — the error goes to the log once, the next frame tries again
  try{render(t,dur);}catch(e){if(!loop._err||Date.now()-loop._err>5000){loop._err=Date.now(); console.error("preview frame",e); try{setStatus("⚠ Preview frame error: "+String(e&&e.message||e).slice(0,140)+" — the preview keeps going; tell Val what you changed last.","err");}catch(_){}}}
  // headline sits on top of the captions and only inside its own [in,out] window
  if(typeof drawTitles==="function")try{drawTitles(t);}catch(e){}
  // overlays (PNG/.mov stickers) must appear/disappear on their in/out in the PREVIEW too —
  // the render already respected the window, the preview kept them on screen the whole clip.
  {const _ol=$("overlayLayer");
   if(_ol)[...(_ol.children||[])].forEach(el=>{
     const i=el.dataset?el.dataset.ovin:"", o=el.dataset?el.dataset.ovout:"";
     const lo=(i===""||i==null)?null:parseFloat(i), hi=(o===""||o==null)?null:parseFloat(o);
     const shown=!((lo!=null&&t<lo)||(hi!=null&&t>hi));
     el.style.visibility=shown?"visible":"hidden";   // visibility (not display) keeps drag handles stable
   });}
  try{if(typeof updateWordHighlight==="function")updateWordHighlight();}catch(_){}
  requestAnimationFrame(loop);}
requestAnimationFrame(loop);

// #3 — drag the caption up/down on the preview to set the Bottom margin (vertical only).
// The live canvas follows automatically (loop re-renders every frame); we just move the slider.
(function(){const cd=$("capDrag");if(!cd)return;
  cd.addEventListener("pointerdown",ev=>{
    const sl=$("marginBottom");if(!sl)return;
    ev.preventDefault();
    const vp=$("viewport").getBoundingClientRect();
    let _col=null; try{_col=capColumn(DIMS[ratio][0],DIMS[ratio][1],styleAt((video&&video.currentTime)||0));}catch(_){}
    const H=1920;                                    // Bottom margin is in 1920-tall units in every format (= engine)
    const startVal=+sl.value, sy=ev.clientY, sx=ev.clientX, cx0=$("capX")?+$("capX").value:50;
    const mn=+sl.min||0, mx=+sl.max||1700;
    cd.classList.add("dragging");
    try{cd.setPointerCapture(ev.pointerId);}catch(_){}
    const mv=e2=>{
      const dyCanvas=(e2.clientY-sy)*(H/vp.height);  // screen px → canvas px
      let v=Math.round(startVal-dyCanvas);           // drag down = caption lower = smaller margin
      v=Math.max(mn,Math.min(mx,v));
      sl.value=v;
      if(_col&&$("capX")){const cx=Math.max(0,Math.min(100,Math.round(cx0+(e2.clientX-sx)/vp.width*100))); if(cx!==+$("capX").value){$("capX").value=cx; $("capX").dispatchEvent(new Event("input",{bubbles:true}));}}   // ▯ sideways = the column
      sl.dispatchEvent(new Event("input",{bubbles:true}));   // slider's own listener syncs the number field; loop re-renders the canvas; panelContent listener persists + refreshes exact
    };
    const up=()=>{cd.classList.remove("dragging");document.removeEventListener("pointermove",mv);document.removeEventListener("pointerup",up);};
    document.addEventListener("pointermove",mv);document.addEventListener("pointerup",up);
  });
})();


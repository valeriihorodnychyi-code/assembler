// ◎ 2.29.0 · the SIMPLE Style panel (Val's approved mockup): from simple to complex, a click is enough at every step.
//   Captions | Kinetic | Title  →  all text · this caption · a word  →  Preset → Make it yours → Motion → Accent
// It has no state of its own: every button writes the same controls as «All settings» (spSet), so presets, undo, one-caption
// styles, the preview and the render work as before. The old panel is one click away: Simple | All settings.
var sp={on:true,view:null,ctx:"",word:false,open:"preset",sep:false,acc:false,hold:false,html:"",th:new Map(),q:[],busy:0,raf:0};
// 2.36.3 (Val): Assembler always opens in Simple. «All settings» stays one click away and lasts until the next start.
const spEsc=x=>String(x==null?"":x).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/"/g,"&quot;").replace(/'/g,"&#39;");
const spVal=id=>{const e=$(id); return e?(e.type==="checkbox"?e.checked:e.value):"";};
function spSet(id,v){const e=$(id); if(!e)return; if(e.type==="checkbox")e.checked=!!v; else{
    if(e.tagName==="SELECT"&&v&&![...e.options].some(o=>o.value===String(v))&&typeof fillAccFont==="function"){fillAccFont(); if(typeof lyrFillFonts==="function")lyrFillFonts();}
    e.value=v; if(e.tagName==="SELECT")e.dataset.want=v;}
  const l=$(id+"V"); if(l){if(l.tagName==="INPUT")l.value=v; else l.textContent=v;}
  e.dispatchEvent(new Event("input",{bubbles:true})); e.dispatchEvent(new Event("change",{bubbles:true}));}
const spEdTitle=()=>typeof titleEditing==="function"&&titleEditing();
/* 2.31.0 (Val): what is ON (spAct: Captions, Kinetic, or a title for the caption being edited) is not what you LOOK at (spMode).
   Opening Kinetic or Title shows the styles and changes nothing; a click on a look turns it on. */
const spAct=()=>spVal("lyrOn")?"kin":(spEdTitle()?"title":"cap");
function spMode(){return sp.view||spAct();}
const spLook=()=>spMode()!==spAct();
function spCapSel(){const ks=typeof capPoolKeys==="function"?capPoolKeys():[]; return ks.length?ks:null;}
function spWord(){if(!_capWR||!(realWords||[])[_capWR[0]]||txtView!=="caps")return null; const ws=realWords.slice(_capWR[0],_capWR[1]+1); return {i0:_capWR[0],i1:_capWR[1],t:ws.map(w=>w.word||w.text||"").join(" "),acc:ws[0].accent===true?"a1":(ws[0].accent||"")};}

// ---------- pictures of presets: drawn by the render's own engine, so they never lie ----------
const SP_W=[["Just",0,.3],["7",.3,.6],["min",.6,.9],["a",.9,1.1],["day",1.1,1.5]].map(([t,a,b])=>({word:t,start:a,end:b}));
function spThumbReq(kind,name){
  if(kind==="title"){const e=savedStyles[name]; return e&&{time:2.3,style:{...e,margin_bottom:960,font_size:Math.min(110,+e.font_size||80),animation:{type:"none"},scrim:{enabled:false}},
      words:[["Home",0,.3],["workouts",.3,.6,"nl"],["for",.6,.9],["women",.9,2.4]].map(([t,a,b,k],i)=>({word:t,start:a,end:b,title:"t",...(k?{brk:k}:{}),...(i>1?{accent:true}:{})}))};}
  if(kind==="kin"){const mine=name.startsWith("u:")?lyrMyLooks().find(q=>"u:"+q.name===name):null, L=LYR_LOOKS[name]; if(!mine&&!L)return null;
    const c={...readControls(),lyrOn:true,lyrAlign:"center",lyrZone:"0.5,0.5",lyrTilt:0,lyrBack:"off",lyrHeroFx:"",lyrHeroFx2:"",lyrMidFx:"",lyrMidFx2:"",lyrStrokeOn:false,
      ...(mine?mine.v:{lyrLook:name,lyrAnimType:"none",lyrBase:L.base,lyrHero1:L.hero[0],lyrHero2:L.hero[1],lyrHeroGrad:L.grad||"",lyrMid:L.mid,lyrSmall:L.small,lyrFontHero:"",lyrFontMid:"",lyrFontText:""})};
    return {time:1.4,style:toEngineStyle({...c,lyrZone:"0.5,0.5"}),words:SP_W.map((w,i)=>({...w,...(i===1||i===2?{lrole:"hero"}:{}),...(i===4?{lrole:["letter_blur","gold_hero","reflection","difference"].includes(name)?"small":"mid"}:{})}))};}
  {const e=presetEngine(name); if(e&&(e.plate||{}).shape==="bubble")return {time:2,words:[["Free","0"],["now?",".3"],["In",".8"],["5",1.1],["min!",1.4]].map(([t,a])=>({word:t,start:+a,end:+a+(+a>1.3?1.2:.25)})),style:{...e,margin_bottom:900,scrim:{enabled:false}}};}   // 💬 a question and its answer
  const e=presetEngine(name); return e&&{time:e.auto_accent||e.line2_color||(e.plate||{}).shape==="tape"?1.45:.45,words:SP_W,style:{...e,margin_bottom:960,font_size:Math.min(120,+e.font_size||80),...(+e.max_lines===1?{}:{wrap_mode:"chars",max_chars_per_line:11,max_lines:2}),force_single_line:false,cap_col:"center",animation:{type:"none"},scrim:{enabled:false}}};}
function spThumb(kind,name){const r=spThumbReq(kind,name); if(!r)return ""; const key=JSON.stringify(r); const h=sp.th.get(key);
  if(h!==undefined)return h; sp.th.set(key,""); sp.q.push([key,r]); spPump(); return "";}
const spBl=r=>(r.style.lyrics||{}).enabled?!!(LYR_LOOKS[r.style.lyrics.look]||{}).blend:r.style.blend==="all";   // ◐ 2.37.0
async function spPump(){if(sp.busy>=3||!sp.q.length||window._srvDown)return; sp.busy++; const [key,r]=sp.q.shift();
  try{const x=await fetch(API+"/api/preview_frame",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({...r,format:"9:16",dur:2,...(spBl(r)?{demo:true}:{})})});
    if(x.ok&&x.status!==204){const im=await window.createImageBitmap(await x.blob()), c=document.createElement("canvas"); c.width=im.width; c.height=im.height; const g=c.getContext("2d",{willReadFrequently:true}); g.drawImage(im,0,0);
      const D=g.getImageData(0,0,c.width,c.height).data; let x0=1e9,y0=1e9,x1=0,y1=0; for(let y=0;y<c.height;y+=3)for(let q=0;q<c.width;q+=3)if(D[(y*c.width+q)*4+3]>110){if(q<x0)x0=q;if(q>x1)x1=q;if(y<y0)y0=y;if(y>y1)y1=y;}
      if(x1>x0){const W=240,H=150,p=14,k=Math.min((W-2*p)/(x1-x0),(H-2*p)/(y1-y0),.62), o=document.createElement("canvas"); o.width=W; o.height=H; const q=o.getContext("2d");
        q.imageSmoothingQuality="high"; if(spBl(r)){q.fillStyle="#cf5a48"; q.fillRect(0,0,W/2,H); q.fillStyle="#f3ead9"; q.fillRect(W/2,0,W/2,H);} /* ◐ half light, half dark: the letters turn over in the middle */ const cx=(x0+x1)/2, cy=(y0+y1)/2; q.drawImage(c,cx-W/2/k,cy-H/2/k,W/k,H/k,0,0,W,H); sp.th.set(key,o.toDataURL());}}
  }catch(_){sp.th.delete(key);} sp.busy--; if(sp.q.length)spPump(); else spSoon(30); spPump();}

// ---------- small building blocks ----------
const spChip=(on,act,label,tip,st)=>"<button type='button' class='spc"+(on?" on":"")+"' data-sp='"+spEsc(act)+"'"+(tip?" title='"+spEsc(tip)+"'":"")+(st?" style=\""+st+"\"":"")+">"+label+"</button>";
const spCol=(id,label)=>"<label class='spcol'><input type='color' data-spin='"+id+"' value='"+spEsc(spVal(id))+"'>"+label+"</label>";
const spRange=(id,label,min,max,step,v,txt)=>"<label class='sprg'><span>"+label+"</span><input type='range' data-spin='"+id+"' min='"+min+"' max='"+max+"' step='"+step+"' value='"+v+"'><b>"+txt+"</b></label>";
const spRow=(label,inner)=>"<div class='sprow'><span>"+label+"</span><div>"+inner+"</div></div>";
const spSec=(k,name,sum,body)=>"<section class='spsec"+(k==="motion"?" mo":"")+(sp.open===k?" open":"")+"'><button type='button' class='sphd' data-sp='open:"+k+"'><b>"+(k==="motion"?"<em class='spmv'><u>A</u><u>a</u></em>":"")+name+"</b><span>"+spEsc(sum)+"</span><i>"+(sp.open===k?"▴":"▾")+"</i></button>"+(sp.open===k?"<div class='spbd'>"+body()+"</div>":"")+"</section>";
const SP_FIRA="Fira_Sans_Extra_Condensed/FiraSansExtraCondensed-ExtraBoldItalic.ttf";
const SP_FONTS=["Poppins-Bold.ttf","Montserrat/Montserrat-Black.ttf","Figtree/Figtree-Bold.ttf","BebasNeue-Regular.ttf","Oswald-Bold.ttf","Anton-Regular.ttf","PlayfairDisplay-ExtraBold.ttf","Abril_Fatface/AbrilFatface-Regular.ttf","Caveat-Bold.ttf","Shrikhand/Shrikhand-Regular.ttf",SP_FIRA];
const SP_AFONTS=["DancingScript-Bold.ttf","Pacifico-Regular.ttf","Caveat-Bold.ttf","PlayfairDisplay-ExtraBold.ttf","DM_Serif_Display/DMSerifDisplay-Regular.ttf","Anton-Regular.ttf","Permanent_Marker/PermanentMarker-Regular.ttf","Instrument_Serif/InstrumentSerif-Italic.ttf","Kaushan_Script/KaushanScript-Regular.ttf","Lobster/Lobster-Regular.ttf","Poppins-Bold.ttf","BebasNeue-Regular.ttf",SP_FIRA];
const spFName=f=>String(f).split("/").pop().replace(/\.(ttf|otf|ttc)$/i,"").replace(/[-_](Regular|Bold|ExtraBold|Black)(Italic)?$/i,"").replace("ExtraCondensed","").replace(/([a-z])([A-Z])/g,"$1 $2").replace(/[-_]/g," ");
function spFonts(id,list,def){const cur=String(spVal(id)||""), all=new Set([...($("fontSelect")||{options:[]}).options].map(o=>o.value)); let L=list.filter(f=>all.has(f)); if(cur&&!L.includes(cur))L=[cur,...L];
  return (def?spChip(!cur,"set:"+id+":",def):"")+L.map(f=>spChip(f===cur,"set:"+id+":"+f,spEsc(spFName(f)),"","font-family:'"+spEsc(FP_FAM(f))+"',system-ui")).join("")+spChip(false,"font:"+id,"All fonts…");}

// ---------- ▬ 2.30.1 · line karaoke (Line Bold): ONE font in two weights ----------
// The preset is a pair: the quiet lines are light, the spoken one is heavy. «Font» used to change only the quiet half, so Montserrat Black
// stood next to Figtree ExtraBold and both looked bold (Val). Now a font = its lightest + its heavy weight, and each half can be tuned.
const spLine=()=>!!spVal("karaokeOn")&&spVal("karaokeScope")==="line";
const lnPart=f=>{const m=String(f||"").split("/").pop().replace(/\.(ttf|otf|ttc)$/i,"").match(/^(.+?)-([A-Za-z]+)$/); return m?{fam:m[1],w:m[2]}:{fam:String(f||"").split("/").pop().replace(/\.(ttf|otf|ttc)$/i,""),w:"Regular"};};
const lnRank=w=>WEIGHT_ORDER.findIndex(x=>x.toLowerCase()===String(w).toLowerCase());
function lnFams(){const M=new Map(); [...($("fontSelect")||{options:[]}).options].forEach(o=>{if(!/\.(ttf|otf|ttc)$/i.test(o.value))return; const p=lnPart(o.value), r=lnRank(p.w); if(r<0)return; if(!M.has(p.fam))M.set(p.fam,[]); M.get(p.fam).push({f:o.value,w:p.w,r});});
  M.forEach(L=>L.sort((a,b)=>a.r-b.r)); return M;}
function lnPair(fam){const L=lnFams().get(fam); if(!L||L.length<2)return null; return {q:L[0].f,s:(L.find(x=>x.w==="ExtraBold")||L[L.length-1]).f};}
const lnBase=()=>{const s=$("fontSelect"), v=spVal("fontFamily"), o=s&&[...s.options].find(x=>FP_FAM(x.value)===v); return o?o.value:v;};
function spLineRows(){const q=lnBase(), s=spVal("karaokeFont")||q, F=lnFams(), qf=lnPart(q).fam, sf=lnPart(s).fam, names=[...F.keys()].filter(k=>F.get(k).length>1).sort((a,b)=>{const c=k=>{const p=lnPair(k); return lnRank(lnPart(p.s).w)-lnRank(lnPart(p.q).w);}; return c(b)-c(a)||a.localeCompare(b);});
  const nice=k=>k.replace(/([a-z])([A-Z])/g,"$1 $2").replace(/_/g," "), wn=w=>w.replace(/([a-z])([A-Z])/g,"$1 $2"), W=(id,cur)=>((F.get(lnPart(cur).fam)||[]).map(x=>spChip(x.f===cur,"set:"+id+":"+x.f,wn(x.w),"","font-family:'"+spEsc(FP_FAM(x.f))+"',system-ui")).join(""))+spChip(false,"font:"+id,"Another font…");
  return spRow("Font",names.map(k=>{const p=lnPair(k); return spChip(qf===k&&sf===k,"pair:"+k,"<span style=\"font-family:'"+spEsc(FP_FAM(p.q))+"'\">"+spEsc(nice(k).split(" ")[0])+"</span> <span style=\"font-family:'"+spEsc(FP_FAM(p.s))+"'\">"+spEsc(nice(k).split(" ").slice(1).join(" ")||"Bold")+"</span>","The quiet lines light, the spoken one heavy");}).join(""))
    +spRow("Quiet line",W("fontSelect",q))+spRow("Spoken line",W("karaokeFont",s))
    +(q===s&&spVal("textColor")===spVal("karaokeColor")?"<div class='sphint y'>Both lines look the same now. Make the quiet one lighter, or give the spoken line its own colour.</div>":"");}
// the font changed in «All settings» or in the list: the spoken line follows into the same family (only if it was in the old one)
document.addEventListener("change",e=>{const t=e.target; if(!t||t.id!=="fontSelect"||!spLine()||t._pair)return; const was=lnPart(spVal("fontFamily")).fam, now=lnPart(t.value).fam, k=spVal("karaokeFont"); if(was===now||(k&&lnPart(k).fam!==was))return;
  const p=lnPair(now); setTimeout(()=>{spSet("karaokeFont",p?p.s:""); if(!p)setStatus("This font has one weight only: both lines look the same. Give the spoken line a colour or its own font.","");},0);},true);

// ---------- motion ----------
const SP_MO=[["Still","none","none","none"],["Apple style","none","apple","fade"],["Float","rise","none","fade"],["Soft pop","pop","none","fade"],["Kick","fade","pulse","fade"],["Word rise","none","rise","fade"],["Word pop","none","pop","fade"],["Typewriter","none","typing","fade"],["Word by word","none","type","fade"],["Up and sink","rise","none","sink"],["Snap","snap","none","none"],
  ["Letter trail","none","trail","none","k"],["Letter blur","none","blur","fade","k"],["Slide + rise","none","stack","none","k"],["Blur + land","none","lockup","fade","k"],["Wipe","none","wipe","fade","k"],["Out of water","none","reflect","fade","k"]];
const SP_IN=[["none","—"],["fade","Fade"],["pop","Pop"],["snap","Snap"],["rise","Rise"],["drop","Drop"]], SP_WD=[["none","—"],["apple","Apple"],["typing","Letters"],["type","By word"],["pop","Pop"],["rise","Rise"],["pulse","Kick"]], SP_WDK=[["trail","Trail"],["blur","Blur"],["stack","Slide"],["lockup","Land"],["wipe","Wipe"],["reflect","Water"]], SP_OUT=[["none","—"],["fade","Fade"],["shrink","Shrink"],["sink","Sink"]];
function spMot(){const k=spMode()==="kin", v=(a,b)=>k?(spVal(a)||spVal(b)||"none"):(spVal(b)||"none");
  return {k,in:v("lyrAnimIn","animIn"),word:v("lyrAnimType","animType"),out:v("lyrAnimOut","animOut"),sp:k&&+spVal("lyrAnimSpeed")>0?+spVal("lyrAnimSpeed"):+spVal("animSpeed")||.25,am:+spVal("animStrength")||1,fps:+spVal(k?"lyrFps":"animFps")||0};}
function spMotSet(i,w,o){const k=spMode()==="kin"; const S=(a,b,v)=>{if(v!=null)spSet(k?a:b,v);}; S("lyrAnimIn","animIn",i); S("lyrAnimOut","animOut",o); S("lyrAnimType","animType",w); if(typeof animSummary==="function")animSummary(); if(typeof animPlay==="function"&&videoLoaded)animPlay();}
const spChat=()=>spMode()==="cap"&&spVal("plateOn")&&spVal("plateShape")==="bubble";   // 💬 2.34.0
function spMotBody(){if(spChat())return "<div class='sphint'>Chat bubbles have their own motion: typing dots in a pause, then the bubble grows with the words and pushes the last one up.</div>"; const m=spMot(), t=spMode()==="title", L=SP_MO.filter(x=>x[4]?m.k:(!t||["none","apple","typing"].includes(x[2]))).sort((a,b)=>(b[4]?1:0)-(a[4]?1:0));
  let h="<div class='spmo'>"+L.map((x,i)=>"<button type='button' class='sptile"+(x[1]===m.in&&x[2]===m.word&&x[3]===m.out?" on":"")+"' data-sp='mo:"+SP_MO.indexOf(x)+"'><span class='spdemo' data-spd='"+x[1]+","+x[2]+","+x[3]+"'><em>Just</em> <em>7</em> <em>min</em></span><b>"+x[0]+"</b></button>").join("")+"</div>";
  h+="<div class='sp2'>"+spRange("~speed","Speed",.08,.7,.01,m.sp,m.sp.toFixed(2)+" s")+spRange("animStrength","Strength",.1,2,.05,m.am,Math.round(m.am*100)+"%")+"</div>";
  const f=m.k?"lyrFps":"animFps"; h+=spRow("Frame rate",[[0,"Smooth"],[15,"15 fps"],[12,"12 fps"],[8,"8 fps"]].map(([v,l])=>spChip(m.fps===v,"set:"+f+":"+v,l)).join(""));
  if(m.k){const fx=spVal("lyrHeroFx2")||spVal("lyrHeroFx"); h+=spRow("Big words",SP_FX.filter(x=>x[0]!=="circle").map(([v,l])=>spChip(fx===v,"kfx:"+v,l)).join("")); if(fx)h+=spRow("",spRange("lyrHeroFxAmt","Strength",20,250,1,spVal("lyrHeroFxAmt"),spVal("lyrHeroFxAmt")+"%"));}
  if(m.word==="typing")h+=spRow("Cursor",[["1","Blinking"],["","None"]].map(([v,l])=>spChip(!!spVal("animCursor")===!!v,"set:animCursor:"+v,l)).join(""));
  if(!t)h+=spRow("At a cut",[["1","Finish the word"],["","Stop on the cut"]].map(([v,l])=>spChip(!!spVal("cutFinish")===!!v,"set:cutFinish:"+v,l,v?"The last word is said right before a scene cut: the caption stays over the cut until it can be read, then fades":"The caption ends exactly on the cut")).join(""));
  h+="<button type='button' class='spmore' data-sp='sep'>"+(sp.sep?"Hide in, words and out":"Set in, words and out separately")+"</button>";
  if(sp.sep)h+=spRow("In",SP_IN.map(([v,l])=>spChip(m.in===v,"min:"+v,l)).join(""))+(t?"":spRow("Words",(m.k?SP_WD.concat(SP_WDK):SP_WD).map(([v,l])=>spChip(m.word===v,"mwd:"+v,l)).join("")))+spRow("Out",SP_OUT.map(([v,l])=>spChip(m.out===v,"mou:"+v,l)).join(""));
  return h;}
function spMotSum(){if(spChat())return "Chat bubbles, their own"; const m=spMot(), x=SP_MO.find(x=>x[1]===m.in&&x[2]===m.word&&x[3]===m.out); return (x?x[0]:"Your own")+(x&&x[0]==="Still"?"":", "+m.sp.toFixed(2)+" s"+(m.fps?", "+m.fps+" fps":""));}
function spTick(now){sp.raf=0; const els=document.querySelectorAll("#spBody .spdemo"); if(!els.length||!els[0].offsetParent)return;
  const m=spMot(), cl=x=>Math.max(0,Math.min(1,x)), eoc=x=>1-Math.pow(1-x,3), eob=x=>1+2.70158*Math.pow(x-1,3)+1.70158*Math.pow(x-1,2), io=Math.max(.08,m.sp*.8), end=2.05, K=m.am;
  els.forEach(el=>{const [I,Wd,O]=el.dataset.spd.split(","), ws=el.children, still=I==="none"&&Wd==="none"&&O==="none"; let t=(now/1000)%(end+.15); if(m.fps)t=Math.floor(t*m.fps)/m.fps;
    let a=t<end||still?1:0,sc=1,dy=0; const pi=cl(t/io), po=cl((end-t)/io);
    if(I!=="none"&&pi<1){a*=I==="snap"?1:I==="pop"?pi:eoc(pi); if(I==="snap")sc*=.86+.14*eoc(pi); if(I==="pop")sc*=.7+.3*eob(pi); if(I==="rise")dy+=(1-eoc(pi))*14; if(I==="drop")dy-=(1-eoc(pi))*14;}
    if(O!=="none"&&po<1){a*=po; if(O==="shrink")sc*=.8+.2*po; if(O==="sink")dy+=(1-po)*11;}
    el.style.opacity=a; el.style.transform="translateY("+dy.toFixed(1)+"px) scale("+sc.toFixed(3)+")";
    [...ws].forEach((w,i)=>{const e=t-.1-i*.34, p=cl(e/m.sp); let wa=1,ws_=1,wy=0;
      if(Wd==="typing"){const T=w.dataset.t||(w.dataset.t=w.textContent), n=Math.max(0,Math.min(T.length,Math.floor(e/Math.max(.05,.36*m.sp))+1)), lead=i===ws.length-1||t-.1<(i+1)*.34, c=e>=0&&lead&&spVal("animCursor")&&(n<T.length||(t*1.6)%1<.6); const h=T.slice(0,n)+(c?"<s></s>":""); if(w._h!==h){w._h=h; w.innerHTML=h||"&#8203;"; w.style.textAlign="left";} if(!w._w){w._w=1; w.style.display="inline-block"; const o=document.createElement("em"); o.textContent=T; o.style.visibility="hidden"; o.style.position="absolute"; el.appendChild(o); w.style.width=o.offsetWidth+"px"; o.remove();} wa=1;}
      else if(Wd==="type")wa=e>=0?1:0; else if(Wd==="rise"){wa=e>=0?p:0; wy=(1-eoc(p))*8*K;} else if(Wd==="pop"){wa=e>=0?p:0; ws_=1-.45*K*(1-eob(p));} else if(Wd==="pulse"&&e>=0&&p<1)ws_=1+.22*K*Math.sin(Math.PI*p);
      else if(Wd==="apple"){const u=1-Math.pow(1-cl(e/(m.sp*2.9)),5); wa=e>=0?Math.min(1,u*1.08):0; wy=(1-u)*10*K;}
      let sx=1,fl="",cp=""; if(Wd==="trail"){const q=cl(e/.3), b=1+2.45*Math.pow(q-1,3)+1.45*Math.pow(q-1,2); wa=e>=0?1:0; if(i===1){ws_=1; wy=(1-q)*12; wa=q;} else ws_=Math.max(.01,b);} else if(Wd==="stack"){const q=cl(e/.2); wa=q; if(i===1)wy=(1-q)*12; else w.style.marginLeft="",sx=(1-q)*-10;}
      else if(Wd==="blur"||Wd==="lockup"){const q=eoc(cl(e/.34)); wa=e>=0?q:0; fl="blur("+((1-q)*5).toFixed(1)+"px)"; if(Wd==="lockup"&&i===1)ws_=1+.35*(1-q); else wy=(1-q)*3;} else if(Wd==="wipe"){const q=cl(e/.42); wa=e>=0?1:0; cp=i===1?"inset(-20% "+((1-q)*100).toFixed(0)+"% -20% 0)":""; if(i!==1){wa=q; fl="blur("+((1-q)*4).toFixed(1)+"px)";}}
      else if(Wd==="reflect"){const q=cl(e/.45), z=q>=1?0:Math.pow(2,-10*q); wa=e>=0?1:0; if(i===1){wy=z*16; cp="inset(-20% 0 "+(z*100).toFixed(0)+"% 0)";} else {wa=q; wy=(1-q)*6;}}
      w.style.filter=fl; w.style.clipPath=cp; if(sx!==1){w.style.opacity=wa; w.style.transform="translateX("+sx.toFixed(1)+"px) translateY("+wy.toFixed(1)+"px)"; return;}
      w.style.opacity=wa; w.style.transform="translateY("+wy.toFixed(1)+"px) scale("+ws_.toFixed(3)+")";});});
  sp.raf=requestAnimationFrame(spTick);}

// ---------- accent ----------
const SP_FX=[["","None"],["circle","Circle"],["marker","Marker"],["wave","Wave"],["shake","Shake"],["ladder","Ladder"],["pulse","Pulse"],["glow","Glow"],["flicker","Flicker"]], SP_LOOK=["circle","marker","pulse","glow","flicker"];
const spFxSet=(a,b,v)=>{const l=SP_LOOK.includes(v); spSet(a,l?"":v); spSet(b,l?v:"");};
function spAccBody(){const L=accList(), W=spWord(), w=sp.word&&W; let h="";
  if(w)h+="<div class='sphint'>Pick an accent for <b>“"+spEsc(w.t)+"”</b>. The settings below change every word with this accent.</div>";
  h+="<div class='spaccs'>"+(w?spChip(!w.acc,"wacc:","No accent"):"")+L.map((a,i)=>{const cur=a.id===accTab, f=cur?spVal("accFont"):(a.id==="a1"?(accA1||{}).accFont:a.accFont); return "<button type='button' class='spacc"+((w?w.acc===a.id:cur)?" on":"")+"' data-sp='"+(w?"wacc:":"acc:")+a.id+"'><span style=\"color:"+spEsc(a.accentColor||"#fff")+(f?";font-family:'"+spEsc(FP_FAM(f))+"'":"")+"\">"+spEsc(accName(a,i))+"</span></button>";}).join("")+"<button type='button' class='spacc add' data-sp='accadd'>＋ New accent</button>"+(accTab!=="a1"&&!w?"<button type='button' class='spmore' data-sp='accdel'>Remove this one</button>":"")+"</div>";
  if(!w)h+="<div class='sphint y'>"+(W?"“"+spEsc(W.t)+"” is selected: ":"Click a word in Captions on the left, then ")+"<button type='button' class='splink' data-sp='"+(W?"scope:word":"text")+"'>"+(W?"give it an accent":"open Captions")+"</button></div>";
  h+="<div class='sp2'>"+(spVal("accColorOn")?spCol("accentColor","Colour"):spChip(false,"set:accColorOn:1","Own colour"))+spRange("accScale","Size",60,200,1,spVal("accScale"),spVal("accScale")+"%")+"</div>";
  h+=spRow("Font",spFonts("accFont",SP_AFONTS,"As caption"));
  const fx=spVal("accMotion2")||spVal("accMotion"); h+=spRow("Effect",SP_FX.map(([v,l])=>spChip(fx===v,"afx:"+v,l)).join(""));
  if(fx)h+="<div class='spbox'><div class='sp2'>"+spRange("accMotionSpeed","Speed",40,250,1,spVal("accMotionSpeed"),spVal("accMotionSpeed")+"%")+spRange("accMotionAmt","Strength",20,250,1,spVal("accMotionAmt"),spVal("accMotionAmt")+"%")+"</div>"+spRow("Frame rate",[[0,"Smooth"],[15,"15 fps"],[12,"12 fps"],[8,"8 fps"]].map(([v,l])=>spChip(+spVal("accMotionFps")===v,"set:accMotionFps:"+v,l)).join(""))+"</div>";
  h+="<button type='button' class='spmore' data-sp='accall'>"+(sp.acc?"Hide all settings":"All settings of this accent")+"</button>";
  if(sp.acc){const tri=(id,c,w2)=>[["inherit","As the caption"],["none","None"],["own","Own"]].map(([v,l])=>spChip(spVal(id)===v,"set:"+id+":"+v,l)).join("")+(spVal(id)==="own"?spCol(c,"")+(w2||""):"");
    const two=(id,c)=>spChip(!spVal(id),"set:"+id+":","None")+spChip(!!spVal(id),"set:"+id+":1","Own")+(spVal(id)&&c?spCol(c,""):"");
    h+=spRow("Outline",tri("accStroke","accStrokeColor",spRange("accStrokeW","",0,40,1,spVal("accStrokeW"),spVal("accStrokeW"))))+spRow("Shadow",tri("accShadow","accShColor",spRange("accShBlur","",0,30,1,spVal("accShBlur"),spVal("accShBlur"))))
      +spRow("Plate behind",two("accPlateOn","accPlateColor"))+spRow("Underline",two("accUlOn",spVal("accUlSame")?"":"accUlColor"))
      +spRow("Letters",[["","As caption"],["uppercase","AA"],["lowercase","aa"]].map(([v,l])=>spChip(spVal("accCase")===v,"acase:"+v,l)).join("")+spChip(spVal("accItalic"),"set:accItalic:"+(spVal("accItalic")?"":"1"),"<i>Italic</i>"));}
  return h;}
function spAccSum(){const n=(realWords||[]).filter(w=>w.accent&&!w.title).length; return n?n+" word"+(n>1?"s":"")+" marked":spVal("keyAuto")?"Finds the key word itself":"Make key words stand out";}

// ---------- presets + make it yours ----------
function spIsNew(d){return !!d&&(Date.now()-Date.parse(d))/864e5<60;}   // 2.35.0: NEW for 60 days from the day a look was added (a function: the preset cards are drawn before this file runs)
function spNew(kind,n){return spIsNew(kind==="kin"?(LYR_LOOKS[n]||{}).anim&&"2026-12-29":officialNames.has(n)&&(savedStyles[n]||{}).added);}
function spGal(kind,names,cur,act,label){names=[...names.filter(n=>spNew(kind,n)),...names.filter(n=>!spNew(kind,n))]; return "<div class='spgal"+" g-"+kind+"'>"+names.map(n=>{const u=spThumb(kind,n); return "<button type='button' class='sptile"+(n===cur?" on":"")+"' data-sp='"+act+":"+spEsc(n)+"' title='"+spEsc(label(n))+"'><span class='sppic'>"+(u?"<img alt='' src='"+u+"'>":"")+"</span>"+(spNew(kind,n)?"<em class='spnew'>NEW</em>":"")+"<b>"+spEsc(label(n))+"</b></button>";}).join("")+"</div>";}
const spNice=n=>{const s=String(n).replace(/^title\s*-\s*/i,"").replace(/karaoke$/i," karaoke").replace(/^shdw_/,"shadow ").replace(/[_]+/g," ").replace(/\s+/g," ").trim(); return s.charAt(0).toUpperCase()+s.slice(1);};
function spPlaces(){const m=+spVal("marginBottom"); return [[1450,"Top"],[960,"Middle"],[750,"Low"],[430,"Bottom"]].map(([v,l])=>spChip(Math.abs(m-v)<45,"set:marginBottom:"+v,l)).join("");}
const SP_SAVE="<button type='button' class='spmore' data-sp='savep' title='A new preset, or into the one you started from'>💾 Save preset…</button>";
function spCapBody(){const names=[...Object.keys(savedStyles||{}).filter(n=>!isTitlePreset(n)),...Object.keys(BUILTIN_STYLES||{}).filter(n=>!savedStyles[n])].filter(n=>!_hiddenPresets.has(n)).sort((a,b)=>((savedStyles[a]&&!officialNames.has(a))?1:0)-((savedStyles[b]&&!officialNames.has(b))?1:0)||spNice(a).localeCompare(spNice(b)));
  let h=spGal("cap",names,spLook()?"":window._activePreset,"pre",n=>(officialNames.has(n)||!savedStyles[n]?"":"★ ")+spNice(n)); if(spLook())return h; h+="<h4>Make it yours</h4>";
  const chat=spVal("plateOn")&&spVal("plateShape")==="bubble";
  const C=chat?[spCol("plateColor","Other: bubble"),spCol("textColor","Other: letters"),spCol("plateColor2","Speaker: bubble"),...(spVal("line2On")?[spCol("line2Color","Speaker: letters")]:[])]:[spCol("textColor",spLine()?"Quiet line":"Letters")]; if(!chat){ if(spVal("karaokeOn"))C.push(spCol("karaokeColor",spVal("karaokeScope")==="line"?"Spoken line":"Spoken word")); if(spVal("kpOn"))C.push(spCol("kpColor","Box on the word")); if(spVal("plateOn"))C.push(spCol("plateColor","Plate"));
  if(spVal("strokeOn")){if(+spVal("strokeW")>0)C.push(spCol("strokeColor","Outline")); if(+spVal("strokeOuterW")>0)C.push(spCol("strokeOuterColor",+spVal("strokeW")>0?"Outer outline":"Outline"));} if(spVal("line2On"))C.push(spCol("line2Color","Second line")); if(spVal("keyAuto"))C.push(spCol("accentColor","Key word")); if(spVal("plateOn")&&spVal("plateShape")==="tape")C.push(spCol("plateColor2","Main label")); if(spVal("accMotion2")==="circle")C.push(spCol("accPen","Pen")); if(spVal("shadowOn"))C.push(spCol("shColor","Shadow")); } if(spVal("scrimOn"))C.push(spCol("scrimColor","Darkening"));
  const bl=chat?"":spVal("blendMode"); if(bl==="all")C.length=0;   /* ◐ 2.37.0: the picture gives the colour */
  h+=(C.length?"<div class='spcols'>"+C.join("")+"</div>":"")+(bl?spRow("Difference",[["all","All the text"],["key","Key word"],["","Off"]].map(([v,l])=>spChip(bl===v,"set:blendMode:"+v,l,v?"The letters take the colour opposite to the picture under them. They turn light on dark and dark on light by themselves":"")).join("")):"")+(spLine()?spLineRows():spRow("Font",spFonts("fontSelect",SP_FONTS)))+spRow("Size",spRange("fontSize","",40,220,1,spVal("fontSize"),spVal("fontSize")))+(!chat&&(spVal("keyAuto")||spVal("accFont"))?spRow("Key word font",spFonts("accFont",SP_AFONTS,"The same"))+spRow("Key word size",spRange("accScale","",60,200,1,spVal("accScale"),spVal("accScale")+"%"))+spRow("Key letters",[["","As the rest"],["typed","Aa"],["uppercase","AA"]].map(([v,l])=>spChip((spVal("accCase")||"")===v,"acase:"+v,l)).join("")):"")+(chat?"":spRow("Line spacing",spRange("lineSpacing","",-80,120,1,spVal("lineSpacing"),spVal("lineSpacing"))))+(chat?spRow("Side",[["","Starts left"],["start-right","Starts right"],["left","All left"],["right","All right"]].map(([v,l])=>spChip((spVal("chatSide")||"")===v,"set:chatSide:"+v,l,v==="left"||v==="right"?"To turn one message round: pick its caption on the left, then the side":"A dialogue. Two voices: the one who speaks first is on this side. One voice changes sides with every sentence")).join("")):"")+spRow("Place",spPlaces()+(chat?"":"<span class='spgap'></span>"+[["left","From the left"],["center","Centre"]].map(([v,l])=>spChip((spVal("textAlign")||"center")===v,"set:textAlign:"+v,l)).join("")))
    +spRow("Key word",[["","By hand"],["key","Finds one"],["all","Finds all"]].map(([v,l])=>spChip((spVal("keyAuto")||"")===v,"set:keyAuto:"+v,l,v?"The accent finds its word in every caption by itself. A word you mark by hand wins":"Only the words you mark")).join(""))
    +spRow("Lines",[["w","1 word"],["1","1"],["2","2"]].map(([v,l])=>spChip(spVal("wrapMode")==="one"?v==="w":String(spVal("maxLines"))===v,"lines:"+v,l,v==="w"?"One word on the screen at a time":"")).join("")+"<span class='spgap'></span>"+[["none","Aa"],["uppercase","AA"]].map(([v,l])=>spChip((spVal("textCase")||"none")===v,"case:"+v,l)).join(""));
  return h+"<button type='button' class='spmore' data-sp='all'>All settings: outline, shadow, plate, gradients…</button>"+SP_SAVE;}
function spKinBody(){const L=$("lyrLook"), names=L?[...L.querySelectorAll("option")].map(o=>o.value):[], lab=n=>{const o=[...L.options].find(x=>x.value===n); return o?o.textContent.replace(/\s*·.*$/,"").trim():n;};
  let h=spGal("kin",names,spLook()?"":typeof _lyrMine!=="undefined"&&_lyrMine?"u:"+_lyrMine:spVal("lyrLook"),"look",lab); if(spLook())return h; h+="<h4>Make it yours</h4><div class='spcols'>"+((LYR_LOOKS[spVal("lyrLook")]||{}).blend?"":spCol("lyrHero1","Big 1")+spCol("lyrHero2","Big 2"))+spCol("lyrMid","Middle")+spCol("lyrSmall","Small")+"</div>";
  h+=spRow("Big font",spFonts("lyrFontHero",SP_AFONTS,"As the look"))+spRow("Size",spRange("lyrBase","",60,320,1,spVal("lyrBase"),spVal("lyrBase")));
  h+=spRow("Place",[["0.2,0.4","Top"],["0.3,0.62","Varies"],["0.42,0.5","Centre"],["0.58,0.74","Low"]].map(([v,l])=>spChip(spVal("lyrZone")===v,"set:lyrZone:"+v,l)).join(""));
  h+=spRow("Layout",[["auto","Different"],["left","Left"],["center","Centre"],["right","Right"],["stairs","Stairs"],["zigzag","Zigzag"]].map(([v,l])=>spChip(spVal("lyrAlign")===v,"set:lyrAlign:"+v,l)).join(""))+spRow("Tilt",spRange("lyrTilt","",0,12,.5,spVal("lyrTilt"),spVal("lyrTilt")+"°"));
  h+="<div class='sphint'>Double-click a word on the video: big → middle → small.</div>";
  return h+"<div class='sp2'><button type='button' class='spmore' data-sp='shuffle'>🎲 Shuffle the layout</button><button type='button' class='spmore' data-sp='all'>All settings</button><button type='button' class='spmore' data-sp='savelook'>💾 Save look…</button></div>";}
function spTitleBody(){const names=Object.keys(savedStyles||{}).filter(n=>isTitlePreset(n)&&!_hiddenPresets.has(n)).sort((a,b)=>{const r=n=>officialNames.has(n)?(((savedStyles[n].plate||{}).shape)?1:2):0; return r(a)-r(b)||a.localeCompare(b);}),   // yours, then the bands, then the plain pairs
     ed=spEdTitle()&&!spLook();
  let h=spGal("title",names,ed?window._activePreset:"","tpre",spNice); if(!ed)return h;
  h+="<h4>Make it yours</h4>"+spSplitRow()+"<div class='spcols'>"+spCol("textColor","First font")+spCol("accentColor","Second font")+(spVal("plateOn")?spCol("plateColor","Band")+(spVal("plateShape")==="tape"?spCol("plateColor2","Second band"):""):"")+(spVal("accMotion2")==="circle"?spCol("accPen","Pen"):"")+(spVal("shadowOn")?spCol("shColor","Shadow"):"")+(spVal("accStroke")==="own"?spCol("accStrokeColor","Outline"):(+spVal("strokeW")>0?spCol("strokeColor","Outline"):""))+"</div>";
  if(spVal("plateOn")){const B=spVidCols(); h+=spRow("Band",[["rect","Box"],["soft","Soft"],["slant","Slanted"],["tape","Torn"]].map(([v,l])=>spChip(spVal("plateShape")===v,"set:plateShape:"+v,l)).join("")+"<span class='spgap'></span>"+[["all","All"],["first","1st"],["second","2nd"]].map(([v,l])=>spChip(spVal("platePart")===v,"set:platePart:"+v,l)).join("")); if(B.length)h+=spRow("From video",B.map(c=>"<button type='button' class='spsw' data-sp='set:plateColor:"+c+"' title='Band in this colour of the video' style='background:"+c+"'></button>").join(""));}
  h+=spRow("First font",spFonts("fontSelect",SP_FONTS))+spRow("Second",spFonts("accFont",SP_AFONTS,"The same"))+spRow("Size",spRange("fontSize","",40,260,1,spVal("fontSize"),spVal("fontSize")))+spRow("Second size",spRange("accScale","",60,220,1,spVal("accScale"),spVal("accScale")+"%"))+spRow("Line spacing",spRange("lineSpacing","",-80,120,1,spVal("lineSpacing"),spVal("lineSpacing")))+spRow("Place",spPlaces());
  return h+"<button type='button' class='spmore' data-sp='all'>All settings of this title</button>"+SP_SAVE;}

// ---------- a title's two fonts: where the second one starts ----------
const spTtlW=()=>{const c=spEdTitle()&&_caps[_sentEdit.k]; return c?c.words.map(w=>w.i).filter(i=>(realWords||[])[i]):[];};
function spSplitAt(I){const j=I.findIndex(i=>realWords[i].accent); return j<0?I.length:j;}
function spSplitRow(){const I=spTtlW(); if(I.length<2)return ""; const j=spSplitAt(I);
  return "<div class='sphint'>Click the word where the <b>second font</b> starts.</div><div class='sprow'><div>"+I.map((i,n)=>spChip(false,"split:"+n,spEsc(realWords[i].word||realWords[i].text||"")).replace("class='spc","class='spc"+(realWords[i].accent?" w2":""))).join("")+(j<I.length?"<button type='button' class='splink' data-sp='split:-1'>One font</button>":"")+"</div></div>";}
// two even parts at a natural place: after a comma or a pause, before «in / for / with…», never after «a / my / the»
function spSplitBest(ws){const n=ws.length; if(n<2)return n; const P=((typeof CAPTION_RULES!=="undefined"&&CAPTION_RULES)||{}).phrase_wrap||{}, L=typeof capLang==="function"?capLang():"en", S=k=>new Set(((P[k]||{})[L]||[]).map(x=>String(x).toLowerCase())), st=S("strong"), wk=S("weak"), ne=S("no_end");
  const t=ws.map(w=>String(w.word||w.text||"")), low=t.map(x=>x.toLowerCase().replace(/[^\p{L}\p{N}']/gu,"")), len=(a,b)=>t.slice(a,b).join(" ").length, T=len(0,n); let best=n,bc=1e9;
  for(let j=1;j<n;j++){let c=Math.abs(len(0,j)-len(j,n))/T*10; const g=+ws[j].start-+ws[j-1].end;
    c+=(/[,.!?:;—-]$/.test(t[j-1])||g>=.25)?0:st.has(low[j])?.5:wk.has(low[j])?1:3; if(ne.has(low[j-1])||st.has(low[j-1]))c+=6; if(/^\d+$/.test(low[j-1]))c+=8; if(ws[j-1].brk==="nl")c-=20; if(c<bc){bc=c;best=j;}}
  return best;}
const spSplitKey=ws=>Math.max(1,ws.length-(String(ws[ws.length-1].word||ws[ws.length-1].text||"").replace(/[^\p{L}\p{N}]/gu,"").length<4&&ws.length>2?2:1));
function spSplit(n,quiet){const I=spTtlW(); if(I.length<2)return; if(!quiet&&typeof txtSnap==="function")txtSnap("▤ second font"); const ws=realWords.map(w=>({...w})), was=spSplitAt(I);
  if(was>0&&was<I.length&&ws[I[was-1]].brk==="nl")delete ws[I[was-1]].brk;
  I.forEach((i,q)=>{if(n>0&&q>=n)ws[i].accent=true; else if(n===0)ws[i].accent=true; else delete ws[i].accent;}); if(n>0)ws[I[n-1]].brk="nl"; commitWords(ws); if(typeof scheduleLayout==="function")scheduleLayout();}
// colours of the frame for a band: the strongest hues, dark enough for white letters
var _spVC={k:"",c:[]};
function spVidCols(){try{if(!videoLoaded||!video.videoWidth)return []; const k=(video.currentSrc||"")+"|"+Math.round(video.currentTime/2); if(_spVC.k===k)return _spVC.c;
    const c=document.createElement("canvas"); c.width=54; c.height=54; const g=c.getContext("2d",{willReadFrequently:true}); g.drawImage(video,0,0,54,54); const D=g.getImageData(0,0,54,54).data, H=Array.from({length:12},()=>[0,0,0]);
    for(let i=0;i<D.length;i+=4){const r=D[i]/255,gg=D[i+1]/255,b=D[i+2]/255,M=Math.max(r,gg,b),m=Math.min(r,gg,b),d=M-m; if(d<.12||M<.15)continue; let h=M===r?((gg-b)/d+6)%6:M===gg?(b-r)/d+2:(r-gg)/d+4; const q=H[Math.round(h*2)%12], w=d*d; q[0]+=w; q[1]+=(Math.round(h*2)===12?h-6:h)*w; q[2]+=w*(d/M);}
    const hex=(h,s,l)=>{h=(h+6)%6; const f=n=>{const z=(n+h*2)%12, a=s*Math.min(l,1-l); return Math.round(255*(l-a*Math.max(-1,Math.min(z-3,9-z,1)))).toString(16).padStart(2,"0");}; return "#"+f(0)+f(8)+f(4);};
    const out=H.filter(q=>q[0]>0).sort((a,b)=>b[0]-a[0]).slice(0,4).map(q=>hex(q[1]/q[0],Math.max(.5,Math.min(.8,q[2]/q[0])),.4)); if(out.length){const q=H.slice().sort((a,b)=>b[0]-a[0])[0]; out.push(hex(q[1]/q[0]+3,.55,.36));}
    _spVC={k,c:out}; return out;}catch(_){return [];}}

// ---------- the panel ----------
function spHead(){const act=spAct(), cx=act+"|"+(_sentEdit?_sentEdit.k:""); if(sp.ctx!==cx){sp.ctx=cx; if(!sp.keep)sp.view=null; sp.keep=false;} const m=spMode(), ks=spCapSel(), E=_sentEdit, W=spWord(); if(!W)sp.word=false;
  const T=(k,l,h,c)=>"<button type='button' class='sptab "+c+(m===k?" on":"")+(act===k?" act":"")+"' data-sp='tab:"+k+"' title='"+(act===k?"On now":"Look at the styles: nothing changes until you click one")+"'><b>"+l+"</b><span>"+h+"</span></button>";
  let h="<div class='sptabs'>"+T("cap","Captions","words in lines","c")+T("kin","Kinetic","big and small words","k")+T("title","Title","one headline","t")+"</div>";
  const S=[spChip(!E&&!sp.word,"scope:all","All text","The style of all captions")];
  if(E)S.push(spChip(!sp.word,"scope:cap",(E.cap?(spEdTitle()?"Title":"Caption "):"Sentence ")+(spEdTitle()?"":(E.k+1)),"Only this one").replace("class='spc","class='spc work"));
  if(ks&&!(E&&ks.length===1&&ks[0]===E.k))S.push(spChip(false,"scope:sel",ks.length>1?"These "+ks.length+" captions":(capIsTitle(_caps[ks[0]])?"Title ":"Caption ")+(ks[0]+1),"Style only what is selected on the left"));
  if(W&&m!=="kin")S.push(spChip(sp.word,"scope:word","Word “"+spEsc(W.t.slice(0,18))+"”","The accent of this word"));
  h+="<div class='spscope'><span>Working on</span>"+S.join("")+(E&&!spEdTitle()?"<button type='button' class='splink' data-sp='back'>As all captions</button>":"")+"</div>"; return h;}
function spBody(){const m=spMode();
  if(sp.word)return "<section class='spsec open'><div class='spbd first'>"+spAccBody()+"</div></section>";
  const E=_sentEdit, who=E?(spEdTitle()?"this title":"caption "+(E.k+1)):"all text", note=x=>"<div class='sphint big'>"+x+"</div>";
  if(m==="title"){const ed=spEdTitle()&&!spLook(), ks=spCapSel(), is=ks&&ks.length===1&&capIsTitle(_caps[ks[0]]); let h="";
    if(!ed)h+=note(spEdTitle()?"This title is drawn as Kinetic. Click a preset to make it a plain title.":is?"<button type='button' class='spgo' data-sp='mktitle'>Edit title "+(ks[0]+1)+"</button> or click a preset below.":ks?"<button type='button' class='spgo' data-sp='mktitle'>Make "+(ks.length>1?"these "+ks.length+" captions one title":"caption "+(ks[0]+1)+" a title")+"</button> or click a preset below.":"A title is a caption shown all at once, in two fonts. Select a caption on the left, then click a preset. <button type='button' class='splink' data-sp='text'>Open Captions</button>");
    h+=spSec("preset","Preset",ed?(window._activePreset?spNice(window._activePreset):"Your own"):"Two fonts in one click",spTitleBody); if(ed)h+=spSec("motion","Motion",spMotSum(),spMotBody)+"<button type='button' class='spmore' data-sp='untitle'>Aa Make it a caption again</button>"; return h;}
  if(m==="kin"){const o=$("lyrLook")&&$("lyrLook").options[$("lyrLook").selectedIndex];
    if(spLook())return note("Click a look and "+who+" becomes Kinetic"+(spEdTitle()?" (and stops being a title)":"")+". <button type='button' class='spgo k' data-sp='kinon'>⚡ Turn on Kinetic</button>")+spSec("preset","Look","Just looking",spKinBody);
    return spSec("preset","Look",o?o.textContent:"",spKinBody)+spSec("motion","Motion",spMotSum(),spMotBody);}
  if(spLook())return note("Kinetic is on now. <button type='button' class='spgo c' data-sp='capon'>Aa Back to captions</button> or click a preset.")+spSec("preset","Preset","Just looking",spCapBody);
  return spSec("preset","Preset",window._activePreset?spNice(window._activePreset):"Your own",spCapBody)+spSec("motion","Motion",spMotSum(),spMotBody)+spSec("accent","Accent",spAccSum(),spAccBody);}
// turning them on: Kinetic (starts without animation, Val) · plain captions again · a title is a caption again (its look and its second font go too)
function spKinOn(){if(spVal("lyrOn"))return; if(!spVal("lyrAnimIn")&&!spVal("lyrAnimType")&&!spVal("lyrAnimOut"))["lyrAnimIn","lyrAnimType","lyrAnimOut"].forEach(x=>spSet(x,"none"));
  spSet("lyrOn",true); setStatus("⚡ Kinetic for "+(_sentEdit?"this caption":"all text")+". Back: the Captions tab.","ok");}
function spUntitle(){if(_sentEdit)titleUndo([_sentEdit.k]);}
function spRender(){const B=$("spBody"); if(!B||!sp.on||sp.hold)return; const P=B.closest(".ipane"); if(!P||P.style.display==="none"||!P.offsetParent)return;
  const h=spHead(), b=spBody(); if($("spHead")._h!==h){$("spHead")._h=h; $("spHead").innerHTML=h;}
  if(sp.html!==b){sp.html=b; const g=B.querySelector(".spgal"), st=g?g.scrollTop:0, gk=g&&g.className; B.innerHTML=b; const g2=B.querySelector(".spgal"); if(g2&&g2.className===gk)g2.scrollTop=st; else if(g2){const on=g2.querySelector(".on"); if(on)g2.scrollTop=Math.max(0,on.offsetTop-g2.offsetTop-90);}}
  if(!sp.raf&&B.querySelector(".spdemo"))sp.raf=requestAnimationFrame(spTick);}
let _spT=0; function spSoon(ms){clearTimeout(_spT); _spT=setTimeout(spRender,ms||60);}
function spMode2(on){sp.on=on; const P=$("spTop")&&$("spTop").parentElement; if(!P)return; P.classList.toggle("spon",on);
  $("spTop").querySelectorAll("[data-spm]").forEach(b=>b.classList.toggle("on",(b.dataset.spm==="1")===on));
  sp.html=""; if(on)spRender(); else if(typeof kfRefresh==="function")kfRefresh();}
// the caption(s) selected on the left → a title being edited; a title that is there already just opens
function spTitleGo(then){const ks=spCapSel(); if(!ks){setStatus("Select a caption on the left first: it becomes the title.",""); return;} const c=_caps[ks[0]];
  if(ks.length===1&&capIsTitle(c))sentEditStart(ks[0],undefined,[c.a,c.next]); else capTitleMany(ks,true);
  let n=0; const w=()=>{if(spEdTitle()){if(then)then();} else if(++n<30)setTimeout(w,100);}; setTimeout(w,ks.length===1&&capIsTitle(c)?0:300);}
function spClick(act,btn){const i=act.indexOf(":"), k=i<0?act:act.slice(0,i), v=i<0?"":act.slice(i+1);
  const caps=()=>{const L=$("insLeft"); if(L&&L.classList.contains("col")&&$("ilRail"))$("ilRail").click(); const b=document.querySelector("#txtViewSeg [data-v='caps']"); if(b)b.click();};
  if(k==="open")sp.open=sp.open===v?"":v;
  else if(k==="set"){const j=v.indexOf(":"); spSet(v.slice(0,j),v.slice(j+1));}
  else if(k==="pair"){const p=lnPair(v), s=$("fontSelect"); if(p){s._pair=true; spSet("fontSelect",p.q); s._pair=false; spSet("karaokeFont",p.s);}}
  else if(k==="tab"){sp.word=false; sp.view=v; if(v==="title"||v==="kin")sp.open="preset";
    if(v==="cap"&&spEdTitle()){sentEditDone(); sp.keep=true;}   // the title stays a title, the panel goes to all text
    else if(v==="cap"&&spAct()==="kin"){spSet("lyrOn",false); setStatus("Aa Plain captions. Kinetic is one click away with the same look.","ok");}}   // Val: Captions = Kinetic off
  else if(k==="kinon")spKinOn();
  else if(k==="capon")spSet("lyrOn",false);
  else if(k==="split")spSplit(+v<0?-1:+v);
  else if(k==="savep"){const r=btn.getBoundingClientRect(); presetSaveMenu(new window.MouseEvent("click",{cancelable:true,clientX:r.left,clientY:r.bottom+4})); return;}
  else if(k==="savelook")lyrMySave();
  else if(k==="scope"){if(v==="word")sp.word=true; else{sp.word=false; if(v==="all"){if(_sentEdit)sentEditDone();} else if(v==="sel"){const ks=spCapSel(); if(ks){if(ks.length>1)capStyleMany(ks); else{const c=_caps[ks[0]]; sentEditStart(ks[0],undefined,[c.a,c.next]);}}}}}
  else if(k==="back")sentEditDone(true);
  else if(k==="pre"){if(spLook())spSet("lyrOn",false); const c=[...document.querySelectorAll("#presets .preset")].find(x=>x.dataset.pname===v); if(c)c.click(); setStatus("Preset: "+spNice(v),"ok");}
  else if(k==="tpre"){const was=spEdTitle(), put=()=>{const y=spVal("marginBottom"), c=[...document.querySelectorAll("#titleStBody .preset")].find(x=>x.dataset.pname===v); if(spVal("lyrOn"))spSet("lyrOn",false); if(c)c.click(); if(was)spSet("marginBottom",y);   // a title keeps its place while you try presets
      const I=spTtlW(), ws=I.map(i=>({...realWords[i]})), cur=spSplitAt(I), one=((savedStyles[v]||{}).accent||{}).motion2==="circle";   // a circled title keeps one short word for the pen, the others are cut in half
      if(I.length>1){if(cur>0&&cur<I.length)delete ws[cur-1].brk; const half=spSplitBest(ws), key=spSplitKey(ws), want=one?key:half; if((cur>=I.length||cur===half||cur===key)&&cur!==want)spSplit(want,true);} spSoon(50);};
    if(was)put(); else spTitleGo(put);}
  else if(k==="mktitle")spTitleGo();
  else if(k==="untitle")spUntitle();
  else if(k==="look"){spKinOn(); const L=$("lyrLook"); L.value=v; L.dispatchEvent(new Event("change",{bubbles:true}));}
  else if(k==="mo"){const x=SP_MO[+v]; spMotSet(x[1],x[2],x[3]);} else if(k==="min")spMotSet(v,null,null); else if(k==="mwd")spMotSet(null,v,null); else if(k==="mou")spMotSet(null,null,v);
  else if(k==="kfx")spFxSet("lyrHeroFx","lyrHeroFx2",v); else if(k==="afx")spFxSet("accMotion","accMotion2",v);
  else if(k==="acase"){const b=[...document.querySelectorAll("#accCaseSeg button")].find(x=>x.dataset.v===v); if(b)b.click();}
  else if(k==="lines"){const wm=v==="w"?"one":spVal("wrapMode")==="one"?"chars":""; if(wm){const w=[...document.querySelectorAll("#wrapSeg button")].find(x=>x.dataset.v===wm); if(w)w.click();} if(v==="w"){if(typeof invalidateLayout==="function")invalidateLayout(); return spSoon(30);}
    const b=[...document.querySelectorAll("#linesSeg button")].find(x=>x.dataset.v===v); if(b)b.click(); if(typeof invalidateLayout==="function")invalidateLayout();}
  else if(k==="case"){const b=[...document.querySelectorAll("#caseSeg button")].find(x=>x.dataset.v===v||(v==="none"&&!x.dataset.v)); if(b)b.click();}
  else if(k==="acc")accSwitch(v); else if(k==="accadd"){accAdd(); if(sp.word&&spWord()){const w=spWord(); sentAccent(w.i0,w.i1,accTab,true);}} else if(k==="accdel")accDel(accTab);
  else if(k==="wacc"){const w=spWord(); if(w){sentAccent(w.i0,w.i1,v===""?null:(v==="a1"?true:v),true); if(v)accSwitch(v);}}
  else if(k==="font"){const s=$(v); if(s){if(v==="accFont"&&typeof fillAccFont==="function")fillAccFont(); if(v==="lyrFontHero"&&typeof lyrFillFonts==="function")lyrFillFonts(); fpOpen(s,btn,x=>{if(s.value!==x)spSet(v,x);});}}
  else if(k==="sep")sp.sep=!sp.sep; else if(k==="accall")sp.acc=!sp.acc; else if(k==="shuffle")$("lyrShuffle").click(); else if(k==="all"){spMode2(false); return;} else if(k==="text")caps();
  spRender(); spSoon(160);}
(function spInit(n){const P=document.querySelector("#quickPanel .ipane[data-ip='style']"); if(!P){if(n<60)setTimeout(()=>spInit(n+1),300); return;}
  const top=document.createElement("div"); top.id="spTop"; top.innerHTML="<button type='button' data-spm='1' title='Presets, colours, motion and accents'>Simple</button><button type='button' data-spm='0' title='Every setting, as before'>All settings</button>";
  const box=document.createElement("div"); box.id="spBox"; box.innerHTML="<div id='spHead'></div><div id='spBody'></div>"; P.prepend(top,box);
  top.onclick=e=>{const b=e.target.closest("[data-spm]"); if(b)spMode2(b.dataset.spm==="1");};
  box.addEventListener("click",e=>{const b=e.target.closest("[data-sp]"); if(b&&box.contains(b)){e.preventDefault(); spClick(b.dataset.sp,b);}});
  // a slider / a colour being moved: write it live, redraw the panel only when it is let go
  box.addEventListener("input",e=>{const el=e.target, id=el.dataset&&el.dataset.spin; if(!id)return; e.stopPropagation(); sp.hold=true; clearTimeout(sp.ht);
    if(id==="~speed"){const v=+el.value; if(spMode()==="kin")spSet("lyrAnimSpeed",v); else spSet("animSpeed",v); spSet("animIO",Math.max(.05,Math.min(.8,+(v*.8).toFixed(2))));} else spSet(id,el.value);
    const b=el.parentElement.querySelector("b"); if(b)b.textContent=id==="~speed"?(+el.value).toFixed(2)+" s":id==="animStrength"?Math.round(el.value*100)+"%":id==="lyrTilt"?el.value+"°":/Scale|Amt|MotionSpeed/.test(id)?el.value+"%":el.value;
    sp.ht=setTimeout(()=>{if(el.type==="color"&&document.activeElement===el)return; sp.hold=false; spRender();},900);});
  box.addEventListener("change",e=>{if(e.target.dataset&&e.target.dataset.spin){e.stopPropagation(); clearTimeout(sp.ht); sp.hold=false; spSoon(40);}});
  box.addEventListener("focusout",e=>{if(sp.hold&&e.target.dataset&&e.target.dataset.spin){sp.hold=false; spSoon(40);}});
  ["input","change"].forEach(t=>document.addEventListener(t,()=>{if(sp.on)spSoon(90);},true)); document.addEventListener("click",()=>{if(sp.on)spSoon(120);},true);
  setInterval(()=>{if(sp.on)spRender();},700);   // a preset, undo, another clip write the controls without events
  spMode2(sp.on);})(0);

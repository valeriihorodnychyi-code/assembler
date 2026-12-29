// ◎ 2.29.0 · the SIMPLE Style panel (Val's approved mockup): from simple to complex, a click is enough at every step.
//   Captions | Kinetic | Title  →  all text · this caption · a word  →  Preset → Make it yours → Motion → Accent
// It has no state of its own: every button writes the same controls as «All settings» (spSet), so presets, undo, one-caption
// styles, the preview and the render work as before. The old panel is one click away: Simple | All settings.
var sp={on:true,title:false,word:false,open:"preset",sep:false,acc:false,hold:false,html:"",th:new Map(),q:[],busy:0,raf:0};
try{sp.on=localStorage.getItem("cs_simple")!=="0";}catch(_){}
const spEsc=x=>String(x==null?"":x).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/"/g,"&quot;").replace(/'/g,"&#39;");
const spVal=id=>{const e=$(id); return e?(e.type==="checkbox"?e.checked:e.value):"";};
function spSet(id,v){const e=$(id); if(!e)return; if(e.type==="checkbox")e.checked=!!v; else{
    if(e.tagName==="SELECT"&&v&&![...e.options].some(o=>o.value===String(v))&&typeof fillAccFont==="function"){fillAccFont(); if(typeof lyrFillFonts==="function")lyrFillFonts();}
    e.value=v; if(e.tagName==="SELECT")e.dataset.want=v;}
  const l=$(id+"V"); if(l){if(l.tagName==="INPUT")l.value=v; else l.textContent=v;}
  e.dispatchEvent(new Event("input",{bubbles:true})); e.dispatchEvent(new Event("change",{bubbles:true}));}
const spEdTitle=()=>typeof titleEditing==="function"&&titleEditing();
function spMode(){return spEdTitle()||sp.title?"title":(spVal("lyrOn")?"kin":"cap");}
function spCapSel(){const ks=typeof capPoolKeys==="function"?capPoolKeys():[]; return ks.length?ks:null;}
function spWord(){if(!_capWR||!(realWords||[])[_capWR[0]]||txtView!=="caps")return null; const ws=realWords.slice(_capWR[0],_capWR[1]+1); return {i0:_capWR[0],i1:_capWR[1],t:ws.map(w=>w.word||w.text||"").join(" "),acc:ws[0].accent===true?"a1":(ws[0].accent||"")};}

// ---------- pictures of presets: drawn by the render's own engine, so they never lie ----------
const SP_W=[["Just",0,.3],["7",.3,.6],["min",.6,.9],["a",.9,1.1],["day",1.1,1.5]].map(([t,a,b])=>({word:t,start:a,end:b}));
function spThumbReq(kind,name){
  if(kind==="title"){const e=savedStyles[name]; return e&&{time:.4,style:{...e,margin_bottom:960,font_size:Math.min(110,+e.font_size||80),animation:{type:"none"},scrim:{enabled:false}},
      words:[["Home",0,.3],["workouts",.3,.6,"nl"],["for",.6,.9],["women",.9,1.4]].map(([t,a,b,k],i)=>({word:t,start:a,end:b,title:"t",...(k?{brk:k}:{}),...(i>1?{accent:true}:{})}))};}
  if(kind==="kin"){const mine=name.startsWith("u:")?lyrMyLooks().find(q=>"u:"+q.name===name):null, L=LYR_LOOKS[name]; if(!mine&&!L)return null;
    const c={...readControls(),lyrOn:true,lyrAlign:"center",lyrZone:"0.5,0.5",lyrTilt:0,lyrBack:"off",lyrHeroFx:"",lyrHeroFx2:"",lyrMidFx:"",lyrMidFx2:"",lyrStrokeOn:false,
      ...(mine?mine.v:{lyrLook:name,lyrBase:L.base,lyrHero1:L.hero[0],lyrHero2:L.hero[1],lyrMid:L.mid,lyrSmall:L.small,lyrFontHero:"",lyrFontMid:"",lyrFontText:""})};
    return {time:1.4,style:toEngineStyle({...c,lyrZone:"0.5,0.5"}),words:SP_W.map((w,i)=>({...w,...(i===1||i===2?{lrole:"hero"}:{}),...(i===4?{lrole:"mid"}:{})}))};}
  const e=presetEngine(name); return e&&{time:.45,words:SP_W,style:{...e,margin_bottom:960,font_size:Math.min(120,+e.font_size||80),wrap_mode:"chars",max_chars_per_line:11,max_lines:2,force_single_line:false,cap_col:"center",animation:{type:"none"},scrim:{enabled:false}}};}
function spThumb(kind,name){const r=spThumbReq(kind,name); if(!r)return ""; const key=JSON.stringify(r); const h=sp.th.get(key);
  if(h!==undefined)return h; sp.th.set(key,""); sp.q.push([key,r]); spPump(); return "";}
async function spPump(){if(sp.busy>=3||!sp.q.length)return; sp.busy++; const [key,r]=sp.q.shift();
  try{const x=await fetch(API+"/api/preview_frame",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({...r,format:"9:16",dur:2})});
    if(x.ok&&x.status!==204){const im=await window.createImageBitmap(await x.blob()), c=document.createElement("canvas"); c.width=im.width; c.height=im.height; const g=c.getContext("2d",{willReadFrequently:true}); g.drawImage(im,0,0);
      const D=g.getImageData(0,0,c.width,c.height).data; let x0=1e9,y0=1e9,x1=0,y1=0; for(let y=0;y<c.height;y+=3)for(let q=0;q<c.width;q+=3)if(D[(y*c.width+q)*4+3]>110){if(q<x0)x0=q;if(q>x1)x1=q;if(y<y0)y0=y;if(y>y1)y1=y;}
      if(x1>x0){const W=240,H=150,p=14,k=Math.min((W-2*p)/(x1-x0),(H-2*p)/(y1-y0),.62), o=document.createElement("canvas"); o.width=W; o.height=H; const q=o.getContext("2d");
        q.imageSmoothingQuality="high"; const cx=(x0+x1)/2, cy=(y0+y1)/2; q.drawImage(c,cx-W/2/k,cy-H/2/k,W/k,H/k,0,0,W,H); sp.th.set(key,o.toDataURL());}}
  }catch(_){sp.th.delete(key);} sp.busy--; if(sp.q.length)spPump(); else spSoon(30); spPump();}

// ---------- small building blocks ----------
const spChip=(on,act,label,tip,st)=>"<button type='button' class='spc"+(on?" on":"")+"' data-sp='"+spEsc(act)+"'"+(tip?" title='"+spEsc(tip)+"'":"")+(st?" style=\""+st+"\"":"")+">"+label+"</button>";
const spCol=(id,label)=>"<label class='spcol'><input type='color' data-spin='"+id+"' value='"+spEsc(spVal(id))+"'>"+label+"</label>";
const spRange=(id,label,min,max,step,v,txt)=>"<label class='sprg'><span>"+label+"</span><input type='range' data-spin='"+id+"' min='"+min+"' max='"+max+"' step='"+step+"' value='"+v+"'><b>"+txt+"</b></label>";
const spRow=(label,inner)=>"<div class='sprow'><span>"+label+"</span><div>"+inner+"</div></div>";
const spSec=(k,name,sum,body)=>"<section class='spsec"+(sp.open===k?" open":"")+"'><button type='button' class='sphd' data-sp='open:"+k+"'><b>"+name+"</b><span>"+spEsc(sum)+"</span><i>"+(sp.open===k?"▴":"▾")+"</i></button>"+(sp.open===k?"<div class='spbd'>"+body()+"</div>":"")+"</section>";
const SP_FONTS=["Poppins-Bold.ttf","Montserrat/Montserrat-Black.ttf","Figtree/Figtree-Bold.ttf","BebasNeue-Regular.ttf","Oswald-Bold.ttf","Anton-Regular.ttf","PlayfairDisplay-ExtraBold.ttf","Abril_Fatface/AbrilFatface-Regular.ttf","Caveat-Bold.ttf","Shrikhand/Shrikhand-Regular.ttf"];
const SP_AFONTS=["DancingScript-Bold.ttf","Pacifico-Regular.ttf","Caveat-Bold.ttf","PlayfairDisplay-ExtraBold.ttf","DM_Serif_Display/DMSerifDisplay-Regular.ttf","Anton-Regular.ttf","Permanent_Marker/PermanentMarker-Regular.ttf","Poppins-Bold.ttf"];
const spFName=f=>String(f).split("/").pop().replace(/\.(ttf|otf|ttc)$/i,"").replace(/[-_](Regular|Bold|ExtraBold|Black)$/i,"").replace(/([a-z])([A-Z])/g,"$1 $2").replace(/[-_]/g," ");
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
const SP_MO=[["Still","none","none","none"],["Apple style","none","apple","fade"],["Float","rise","none","fade"],["Soft pop","pop","none","fade"],["Kick","fade","pulse","fade"],["Word rise","none","rise","fade"],["Word pop","none","pop","fade"],["Typewriter","none","type","fade"],["Up and sink","rise","none","sink"]];
const SP_IN=[["none","—"],["fade","Fade"],["pop","Pop"],["rise","Rise"],["drop","Drop"]], SP_WD=[["none","—"],["apple","Apple"],["type","Type"],["pop","Pop"],["rise","Rise"],["pulse","Kick"]], SP_OUT=[["none","—"],["fade","Fade"],["shrink","Shrink"],["sink","Sink"]];
function spMot(){const k=spMode()==="kin", v=(a,b)=>k?(spVal(a)||spVal(b)||"none"):(spVal(b)||"none");
  return {k,in:v("lyrAnimIn","animIn"),word:v("lyrAnimType","animType"),out:v("lyrAnimOut","animOut"),sp:k&&+spVal("lyrAnimSpeed")>0?+spVal("lyrAnimSpeed"):+spVal("animSpeed")||.25,am:+spVal("animStrength")||1,fps:+spVal(k?"lyrFps":"animFps")||0};}
function spMotSet(i,w,o){const k=spMode()==="kin"; const S=(a,b,v)=>{if(v!=null)spSet(k?a:b,v);}; S("lyrAnimIn","animIn",i); S("lyrAnimOut","animOut",o); S("lyrAnimType","animType",w); if(typeof animSummary==="function")animSummary(); if(typeof animPlay==="function"&&videoLoaded)animPlay();}
function spMotBody(){const m=spMot(), t=spMode()==="title", L=SP_MO.filter(x=>!t||["none","apple"].includes(x[2]));
  let h="<div class='spmo'>"+L.map((x,i)=>"<button type='button' class='sptile"+(x[1]===m.in&&x[2]===m.word&&x[3]===m.out?" on":"")+"' data-sp='mo:"+SP_MO.indexOf(x)+"'><span class='spdemo' data-spd='"+x[1]+","+x[2]+","+x[3]+"'><em>Just</em> <em>7</em> <em>min</em></span><b>"+x[0]+"</b></button>").join("")+"</div>";
  h+="<div class='sp2'>"+spRange("~speed","Speed",.08,.7,.01,m.sp,m.sp.toFixed(2)+" s")+spRange("animStrength","Strength",.1,2,.05,m.am,Math.round(m.am*100)+"%")+"</div>";
  const f=m.k?"lyrFps":"animFps"; h+=spRow("Frame rate",[[0,"Smooth"],[15,"15 fps"],[12,"12 fps"],[8,"8 fps"]].map(([v,l])=>spChip(m.fps===v,"set:"+f+":"+v,l)).join(""));
  if(m.k){const fx=spVal("lyrHeroFx2")||spVal("lyrHeroFx"); h+=spRow("Big words",SP_FX.map(([v,l])=>spChip(fx===v,"kfx:"+v,l)).join("")); if(fx)h+=spRow("",spRange("lyrHeroFxAmt","Strength",20,250,1,spVal("lyrHeroFxAmt"),spVal("lyrHeroFxAmt")+"%"));}
  h+="<button type='button' class='spmore' data-sp='sep'>"+(sp.sep?"Hide in, words and out":"Set in, words and out separately")+"</button>";
  if(sp.sep)h+=spRow("In",SP_IN.map(([v,l])=>spChip(m.in===v,"min:"+v,l)).join(""))+(t?"":spRow("Words",SP_WD.map(([v,l])=>spChip(m.word===v,"mwd:"+v,l)).join("")))+spRow("Out",SP_OUT.map(([v,l])=>spChip(m.out===v,"mou:"+v,l)).join(""));
  return h;}
function spMotSum(){const m=spMot(), x=SP_MO.find(x=>x[1]===m.in&&x[2]===m.word&&x[3]===m.out); return (x?x[0]:"Your own")+(x&&x[0]==="Still"?"":", "+m.sp.toFixed(2)+" s"+(m.fps?", "+m.fps+" fps":""));}
function spTick(now){sp.raf=0; const els=document.querySelectorAll("#spBody .spdemo"); if(!els.length||!els[0].offsetParent)return;
  const m=spMot(), cl=x=>Math.max(0,Math.min(1,x)), eoc=x=>1-Math.pow(1-x,3), eob=x=>1+2.70158*Math.pow(x-1,3)+1.70158*Math.pow(x-1,2), io=Math.max(.08,m.sp*.8), end=2.05, K=m.am;
  els.forEach(el=>{const [I,Wd,O]=el.dataset.spd.split(","), ws=el.children, still=I==="none"&&Wd==="none"&&O==="none"; let t=(now/1000)%(end+.15); if(m.fps)t=Math.floor(t*m.fps)/m.fps;
    let a=t<end||still?1:0,sc=1,dy=0; const pi=cl(t/io), po=cl((end-t)/io);
    if(I!=="none"&&pi<1){a*=I==="pop"?pi:eoc(pi); if(I==="pop")sc*=.7+.3*eob(pi); if(I==="rise")dy+=(1-eoc(pi))*14; if(I==="drop")dy-=(1-eoc(pi))*14;}
    if(O!=="none"&&po<1){a*=po; if(O==="shrink")sc*=.8+.2*po; if(O==="sink")dy+=(1-po)*11;}
    el.style.opacity=a; el.style.transform="translateY("+dy.toFixed(1)+"px) scale("+sc.toFixed(3)+")";
    [...ws].forEach((w,i)=>{const e=t-.1-i*.34, p=cl(e/m.sp); let wa=1,ws_=1,wy=0;
      if(Wd==="type")wa=e>=0?1:0; else if(Wd==="rise"){wa=e>=0?p:0; wy=(1-eoc(p))*8*K;} else if(Wd==="pop"){wa=e>=0?p:0; ws_=1-.45*K*(1-eob(p));} else if(Wd==="pulse"&&e>=0&&p<1)ws_=1+.22*K*Math.sin(Math.PI*p);
      else if(Wd==="apple"){const u=1-Math.pow(1-cl(e/(m.sp*2.9)),5); wa=e>=0?Math.min(1,u*1.08):0; wy=(1-u)*10*K;}
      w.style.opacity=wa; w.style.transform="translateY("+wy.toFixed(1)+"px) scale("+ws_.toFixed(3)+")";});});
  sp.raf=requestAnimationFrame(spTick);}

// ---------- accent ----------
const SP_FX=[["","None"],["marker","Marker"],["wave","Wave"],["shake","Shake"],["ladder","Ladder"],["pulse","Pulse"],["glow","Glow"],["flicker","Flicker"]], SP_LOOK=["marker","pulse","glow","flicker"];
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
function spAccSum(){const n=(realWords||[]).filter(w=>w.accent).length; return n?n+" word"+(n>1?"s":"")+" marked":"Make key words stand out";}

// ---------- presets + make it yours ----------
function spGal(kind,names,cur,act,label){return "<div class='spgal"+" g-"+kind+"'>"+names.map(n=>{const u=spThumb(kind,n); return "<button type='button' class='sptile"+(n===cur?" on":"")+"' data-sp='"+act+":"+spEsc(n)+"' title='"+spEsc(label(n))+"'><span class='sppic'>"+(u?"<img alt='' src='"+u+"'>":"")+"</span><b>"+spEsc(label(n))+"</b></button>";}).join("")+"</div>";}
const spNice=n=>{const s=String(n).replace(/^title\s*-\s*/i,"").replace(/karaoke$/i," karaoke").replace(/^shdw_/,"shadow ").replace(/[_]+/g," ").replace(/\s+/g," ").trim(); return s.charAt(0).toUpperCase()+s.slice(1);};
function spPlaces(){const m=+spVal("marginBottom"); return [[1450,"Top"],[960,"Middle"],[750,"Low"],[430,"Bottom"]].map(([v,l])=>spChip(Math.abs(m-v)<45,"set:marginBottom:"+v,l)).join("");}
function spCapBody(){const names=[...Object.keys(savedStyles||{}).filter(n=>!isTitlePreset(n)),...Object.keys(BUILTIN_STYLES||{}).filter(n=>!savedStyles[n])].filter(n=>!_hiddenPresets.has(n)).sort((a,b)=>((savedStyles[a]&&!officialNames.has(a))?1:0)-((savedStyles[b]&&!officialNames.has(b))?1:0)||spNice(a).localeCompare(spNice(b)));
  let h=spGal("cap",names,window._activePreset,"pre",n=>(officialNames.has(n)||!savedStyles[n]?"":"★ ")+spNice(n)); h+="<div id='spDirty'></div><h4>Make it yours</h4>";
  const C=[spCol("textColor",spLine()?"Quiet line":"Letters")]; if(spVal("karaokeOn"))C.push(spCol("karaokeColor",spVal("karaokeScope")==="line"?"Spoken line":"Spoken word")); if(spVal("kpOn"))C.push(spCol("kpColor","Box on the word")); if(spVal("plateOn"))C.push(spCol("plateColor","Plate"));
  if(spVal("strokeOn")){if(+spVal("strokeW")>0)C.push(spCol("strokeColor","Outline")); if(+spVal("strokeOuterW")>0)C.push(spCol("strokeOuterColor",+spVal("strokeW")>0?"Outer outline":"Outline"));} if(spVal("shadowOn"))C.push(spCol("shColor","Shadow")); if(spVal("scrimOn"))C.push(spCol("scrimColor","Darkening"));
  h+="<div class='spcols'>"+C.join("")+"</div>"+(spLine()?spLineRows():spRow("Font",spFonts("fontSelect",SP_FONTS)))+spRow("Size",spRange("fontSize","",40,220,1,spVal("fontSize"),spVal("fontSize")))+spRow("Place",spPlaces())
    +spRow("Lines",[["1","1"],["2","2"]].map(([v,l])=>spChip(String(spVal("maxLines"))===v,"lines:"+v,l)).join("")+"<span class='spgap'></span>"+[["none","Aa"],["uppercase","AA"]].map(([v,l])=>spChip((spVal("textCase")||"none")===v,"case:"+v,l)).join(""));
  return h+"<button type='button' class='spmore' data-sp='all'>All settings: outline, shadow, plate, gradients…</button>"+(window._activePreset?"":"<button type='button' class='spmore' data-sp='savenew'>＋ Save as my preset</button>");}
function spKinBody(){const L=$("lyrLook"), names=L?[...L.querySelectorAll("option")].map(o=>o.value):[], lab=n=>{const o=[...L.options].find(x=>x.value===n); return o?o.textContent.replace(/\s*·.*$/,"").trim():n;};
  let h=spGal("kin",names,typeof _lyrMine!=="undefined"&&_lyrMine?"u:"+_lyrMine:spVal("lyrLook"),"look",lab)+"<h4>Make it yours</h4><div class='spcols'>"+spCol("lyrHero1","Big 1")+spCol("lyrHero2","Big 2")+spCol("lyrMid","Middle")+spCol("lyrSmall","Small")+"</div>";
  h+=spRow("Big font",spFonts("lyrFontHero",SP_AFONTS,"As the look"))+spRow("Size",spRange("lyrBase","",60,320,1,spVal("lyrBase"),spVal("lyrBase")));
  h+=spRow("Place",[["0.2,0.4","Top"],["0.3,0.62","Varies"],["0.42,0.5","Centre"],["0.58,0.74","Low"]].map(([v,l])=>spChip(spVal("lyrZone")===v,"set:lyrZone:"+v,l)).join(""));
  h+=spRow("Layout",[["auto","Different"],["left","Left"],["center","Centre"],["right","Right"],["stairs","Stairs"],["zigzag","Zigzag"]].map(([v,l])=>spChip(spVal("lyrAlign")===v,"set:lyrAlign:"+v,l)).join(""))+spRow("Tilt",spRange("lyrTilt","",0,12,.5,spVal("lyrTilt"),spVal("lyrTilt")+"°"));
  h+="<div class='sphint'>Double-click a word on the video: big → middle → small.</div>";
  return h+"<div class='sp2'><button type='button' class='spmore' data-sp='shuffle'>🎲 Shuffle the layout</button><button type='button' class='spmore' data-sp='all'>All settings</button></div>";}
function spTitleBody(){const names=Object.keys(savedStyles||{}).filter(n=>isTitlePreset(n)&&!_hiddenPresets.has(n)).sort(), ed=spEdTitle();
  let h=spGal("title",names,ed?window._activePreset:"","tpre",spNice); if(!ed)return h;
  h+="<div id='spDirty'></div><h4>Make it yours</h4><div class='spcols'>"+spCol("textColor","First font")+spCol("accentColor","Second font")+(spVal("plateOn")?spCol("plateColor","Band"):"")+(spVal("shadowOn")?spCol("shColor","Shadow"):"")+"</div>";
  h+=spRow("First font",spFonts("fontSelect",SP_FONTS))+spRow("Second",spFonts("accFont",SP_AFONTS,"The same"))+spRow("Size",spRange("fontSize","",40,260,1,spVal("fontSize"),spVal("fontSize")))+spRow("Second size",spRange("accScale","",60,220,1,spVal("accScale"),spVal("accScale")+"%"))+spRow("Place",spPlaces());
  return h+"<div class='sphint'>Second font: Alt + right-click a line on the video. New line: Shift + Enter in Captions.</div><button type='button' class='spmore' data-sp='all'>All settings of this title</button>";}

// ---------- the panel ----------
function spHead(){const m=spMode(), ks=spCapSel(), E=_sentEdit, W=spWord(); if(!W)sp.word=false;
  const T=(k,l,h,c)=>"<button type='button' class='sptab "+c+(m===k?" on":"")+"' data-sp='tab:"+k+"'><b>"+l+"</b><span>"+h+"</span></button>";
  let h="<div class='sptabs'>"+T("cap","Captions","words in lines","c")+T("kin","Kinetic","big and small words","k")+T("title","Title","one headline","t")+"</div>";
  const S=[spChip(!E&&!sp.word,"scope:all","All text","The style of all captions")];
  if(E)S.push(spChip(!sp.word,"scope:cap",(E.cap?(spEdTitle()?"Title":"Caption "):"Sentence ")+(spEdTitle()?"":(E.k+1)),"Only this one"));
  if(ks&&!(E&&ks.length===1&&ks[0]===E.k))S.push(spChip(false,"scope:sel",ks.length>1?"These "+ks.length+" captions":"Caption "+(ks[0]+1),"Style only what is selected on the left"));
  if(W&&m!=="kin")S.push(spChip(sp.word,"scope:word","Word “"+spEsc(W.t.slice(0,18))+"”","The accent of this word"));
  h+="<div class='spscope'><span>Working on</span>"+S.join("")+(E&&!spEdTitle()?"<button type='button' class='splink' data-sp='back'>As all captions</button>":"")+"</div>"; return h;}
function spBody(){const m=spMode();
  if(sp.word)return "<section class='spsec open'><div class='spbd first'>"+spAccBody()+"</div></section>";
  if(m==="title"){const ed=spEdTitle(), ks=spCapSel(); let h="";
    if(!ed)h+="<div class='sphint big'>"+(ks?"<button type='button' class='spgo' data-sp='mktitle'>Make "+(ks.length>1?"these "+ks.length+" captions one title":"caption "+(ks[0]+1)+" a title")+"</button> or click a preset below.":"A title is a caption shown all at once, in two fonts. Select a caption on the left, then click a preset. <button type='button' class='splink' data-sp='text'>Open Captions</button>")+"</div>";
    h+=spSec("preset","Preset",ed?(window._activePreset?spNice(window._activePreset):"Your own"):"Two fonts in one click",spTitleBody); if(ed)h+=spSec("motion","Motion",spMotSum(),spMotBody)+"<button type='button' class='spmore' data-sp='untitle'>Aa Make it a caption again</button>"; return h;}
  if(m==="kin")return spSec("preset","Look",(()=>{const L=$("lyrLook"), o=L&&L.options[L.selectedIndex]; return o?o.textContent:"";})(),spKinBody)+spSec("motion","Motion",spMotSum(),spMotBody);
  return spSec("preset","Preset",window._activePreset?spNice(window._activePreset):"Your own",spCapBody)+spSec("motion","Motion",spMotSum(),spMotBody)+spSec("accent","Accent",spAccSum(),spAccBody);}
function spRender(){const B=$("spBody"); if(!B||!sp.on||sp.hold)return; const P=B.closest(".ipane"); if(!P||P.style.display==="none"||!P.offsetParent)return;
  const h=spHead(), b=spBody(); if($("spHead")._h!==h){$("spHead")._h=h; $("spHead").innerHTML=h;}
  if(sp.html!==b){sp.html=b; const bar=$("presetDirtyBar"); if(bar)$("spPark").appendChild(bar); const g=B.querySelector(".spgal"), st=g?g.scrollTop:0, gk=g&&g.className; B.innerHTML=b; const g2=B.querySelector(".spgal"); if(g2&&g2.className===gk)g2.scrollTop=st; else if(g2){const on=g2.querySelector(".on"); if(on)g2.scrollTop=Math.max(0,on.offsetTop-g2.offsetTop-90);}}
  const slot=$("spDirty"), bar=$("presetDirtyBar"); if(slot&&bar&&bar.parentElement!==slot)slot.appendChild(bar);
  if(!sp.raf&&B.querySelector(".spdemo"))sp.raf=requestAnimationFrame(spTick);}
let _spT=0; function spSoon(ms){clearTimeout(_spT); _spT=setTimeout(spRender,ms||60);}
function spMode2(on){sp.on=on; try{localStorage.setItem("cs_simple",on?"1":"0");}catch(_){} const P=$("spTop")&&$("spTop").parentElement; if(!P)return; P.classList.toggle("spon",on);
  $("spTop").querySelectorAll("[data-spm]").forEach(b=>b.classList.toggle("on",(b.dataset.spm==="1")===on));
  const bar=$("presetDirtyBar"), pb=document.querySelector(".pbar"); if(!on&&bar&&pb)pb.appendChild(bar); sp.html=""; if(on)spRender(); else if(typeof kfRefresh==="function")kfRefresh();}
function spClick(act,btn){const i=act.indexOf(":"), k=i<0?act:act.slice(0,i), v=i<0?"":act.slice(i+1);
  const caps=()=>{const L=$("insLeft"); if(L&&L.classList.contains("col")&&$("ilRail"))$("ilRail").click(); const b=document.querySelector("#txtViewSeg [data-v='caps']"); if(b)b.click();};
  if(k==="open")sp.open=sp.open===v?"":v;
  else if(k==="set"){const j=v.indexOf(":"); spSet(v.slice(0,j),v.slice(j+1));}
  else if(k==="pair"){const p=lnPair(v), s=$("fontSelect"); if(p){s._pair=true; spSet("fontSelect",p.q); s._pair=false; spSet("karaokeFont",p.s);}}
  else if(k==="tab"){sp.word=false;
    if(v==="title"){sp.title=true; sp.open="preset";}
    else{sp.title=false; if(spEdTitle())sentEditDone(); if(v==="kin"&&!spVal("lyrOn")){if(!spVal("lyrAnimIn")&&!spVal("lyrAnimType")&&!spVal("lyrAnimOut"))["lyrAnimIn","lyrAnimType","lyrAnimOut"].forEach(x=>spSet(x,"none"));   // Kinetic starts without animation (Val)
          spSet("lyrOn",true); setStatus("⚡ Kinetic for "+(_sentEdit?"this caption":"all text")+". Back: the Captions tab.","ok");} else if(v==="cap"&&spVal("lyrOn"))spSet("lyrOn",false);}}
  else if(k==="scope"){if(v==="word")sp.word=true; else{sp.word=false; if(v==="all"){sp.title=false; if(_sentEdit)sentEditDone();} else if(v==="sel"){const ks=spCapSel(); if(ks){sp.title=false; if(ks.length>1)capStyleMany(ks); else{const c=_caps[ks[0]]; sentEditStart(ks[0],undefined,[c.a,c.next]);}}}}}
  else if(k==="back")sentEditDone(true);
  else if(k==="pre"){const c=[...document.querySelectorAll("#presets .preset")].find(x=>x.dataset.pname===v); if(c)c.click(); setStatus("Preset: "+spNice(v),"ok");}
  else if(k==="tpre"){const put=()=>{const c=[...document.querySelectorAll("#titleStBody .preset")].find(x=>x.dataset.pname===v); if(c)c.click(); spSoon(50);};
    if(spEdTitle())put(); else{const ks=spCapSel(); if(!ks)setStatus("Select a caption on the left first: it becomes the title.",""); else{capTitleMany(ks,true); let n=0; const w=()=>{if(spEdTitle())put(); else if(++n<30)setTimeout(w,100);}; setTimeout(w,300);}}}
  else if(k==="mktitle"){const ks=spCapSel(); if(ks)capTitleMany(ks,true);}
  else if(k==="untitle"){const q=_sentEdit&&_sentEdit.k; sentEditDone(); sp.title=false; if(q!=null)capTitleSet(q,false);}
  else if(k==="look"){const L=$("lyrLook"); L.value=v; L.dispatchEvent(new Event("change",{bubbles:true}));}
  else if(k==="mo"){const x=SP_MO[+v]; spMotSet(x[1],x[2],x[3]);} else if(k==="min")spMotSet(v,null,null); else if(k==="mwd")spMotSet(null,v,null); else if(k==="mou")spMotSet(null,null,v);
  else if(k==="kfx")spFxSet("lyrHeroFx","lyrHeroFx2",v); else if(k==="afx")spFxSet("accMotion","accMotion2",v);
  else if(k==="acase"){const b=[...document.querySelectorAll("#accCaseSeg button")].find(x=>x.dataset.v===v); if(b)b.click();}
  else if(k==="lines"){const b=[...document.querySelectorAll("#linesSeg button")].find(x=>x.dataset.v===v); if(b)b.click(); if(typeof invalidateLayout==="function")invalidateLayout();}
  else if(k==="case"){const b=[...document.querySelectorAll("#caseSeg button")].find(x=>x.dataset.v===v||(v==="none"&&!x.dataset.v)); if(b)b.click();}
  else if(k==="acc")accSwitch(v); else if(k==="accadd"){accAdd(); if(sp.word&&spWord()){const w=spWord(); sentAccent(w.i0,w.i1,accTab,true);}} else if(k==="accdel")accDel(accTab);
  else if(k==="wacc"){const w=spWord(); if(w){sentAccent(w.i0,w.i1,v===""?null:(v==="a1"?true:v),true); if(v)accSwitch(v);}}
  else if(k==="font"){const s=$(v); if(s){if(v==="accFont"&&typeof fillAccFont==="function")fillAccFont(); if(v==="lyrFontHero"&&typeof lyrFillFonts==="function")lyrFillFonts(); fpOpen(s,btn,x=>{if(s.value!==x)spSet(v,x);});}}
  else if(k==="sep")sp.sep=!sp.sep; else if(k==="accall")sp.acc=!sp.acc; else if(k==="shuffle")$("lyrShuffle").click(); else if(k==="savenew")saveCurrentStyle(); else if(k==="all"){spMode2(false); return;} else if(k==="text")caps();
  spRender(); spSoon(160);}
(function spInit(n){const P=document.querySelector("#quickPanel .ipane[data-ip='style']"); if(!P){if(n<60)setTimeout(()=>spInit(n+1),300); return;}
  const top=document.createElement("div"); top.id="spTop"; top.innerHTML="<button type='button' data-spm='1' title='Presets, colours, motion and accents'>Simple</button><button type='button' data-spm='0' title='Every setting, as before'>All settings</button>";
  const box=document.createElement("div"); box.id="spBox"; box.innerHTML="<div id='spHead'></div><div id='spBody'></div><div id='spPark' style='display:none'></div>"; P.prepend(top,box);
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

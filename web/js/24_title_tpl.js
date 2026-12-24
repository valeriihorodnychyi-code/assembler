// ☆ 2.18 · TITLE TEMPLATES and the TITLE FROM THE SPEECH
// A template = a title saved in Edit (look, lines, place, timing, its text). Put it on a clip in Edit or on creatives in ▤ Macro.
// Text: «from the creative» = its own headline text, else the first sentence it says (the captions of those words step aside),
// or «the template's» = the same text on all of them. Templates live on this Mac, in every project (/api/title_templates).
let ttpl=[], ttplMode="creo";
try{ttplMode=localStorage.getItem("cs_ttplMode")||"creo";}catch(_){}
function ttplModeSet(m){ttplMode=m==="custom"?"custom":"creo"; try{localStorage.setItem("cs_ttplMode",ttplMode);}catch(_){} ttplPaint(); if(typeof tbOn==="function"&&tbOn())tbTray();}
async function ttplLoad(){try{const r=await fetch(API+"/api/title_templates",{cache:"no-store"}); if(r.ok)ttpl=(await r.json()).list||[];}catch(_){} ttplPaint(); if(typeof tbOn==="function"&&tbOn())tbTray();}
async function ttplStore(){try{const r=await fetch(API+"/api/title_templates",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({list:ttpl})}); if(!r.ok)throw new Error((await r.json()).detail||"failed");}
  catch(e){setStatus("☆ Templates: "+e.message,"err");} ttplPaint(); if(typeof tbOn==="function"&&tbOn())tbTray();}
const ttplGet=id=>ttpl.find(x=>x.id===id)||null;
function ttplName(t){const L=String(titleText(t,tLang())||"").replace(/\*/g,"").split("\n").map(s=>s.trim()).filter(Boolean)[0]||"Title"; return L.length>26?L.slice(0,25)+"…":L;}
function ttplSave(i){const t=titles[i]; if(!t)return; const c=JSON.parse(JSON.stringify(t)); delete c.id; delete c.cutTrim;
  const name=ttplName(t), j=ttpl.findIndex(x=>x.name===name), tp={id:j>=0?ttpl[j].id:"t"+Date.now().toString(36), name, t:c};
  if(j>=0)ttpl[j]=tp; else ttpl.push(tp); ttplStore(); setStatus("☆ «"+name+"» is a template now: ＋ it on another clip here, or put it on creatives in ▤ Macro → Headline.","ok");}
function ttplDel(id){const tp=ttplGet(id); if(!tp)return; ttpl=ttpl.filter(x=>x.id!==id); ttplStore(); setStatus("☆ Template «"+tp.name+"» removed (the titles made from it stay).","ok");}
// the first sentence the clip says (after its trim In): {text, a, b} in seconds of the clip
function speechLine(words,trim){const lo=trim?+trim[0]||0:0, hi=trim?+trim[1]||1e9:1e9, ws=(words||[]).filter(w=>w&&w.start!=null&&+w.start>=lo-0.05&&+w.end<=hi+0.05&&String(w.word||w.text||"").trim());
  if(!ws.length)return null; const s=splitSentences(ws)[0]; if(!s)return null; const S=ws.slice(s[0],s[1]);
  const text=S.map(w=>String(w.word||w.text).trim()).join(" ").replace(/[.,;:…]+$/,"").trim(); if(!text)return null;
  return {text,a:+S[0].start,b:+S[S.length-1].end,lo};}
// a new title from a template for a clip with these words; the text by the mode. → {t, capIn} (capIn: captions start after it)
function ttplMake(tp,words,trim,lang,own){const n=Object.assign(JSON.parse(JSON.stringify(tp.t)),{id:++_titleSeq}); let capIn=null; const L=lang||"en";
  if(ttplMode==="creo"){if(own&&String((own.texts||{})[L]||"").trim()){n.texts=JSON.parse(JSON.stringify(own.texts)); n.in=own.in; n.out=own.out;}
    else{const s=speechLine(words,trim); if(s){n.texts={[L]:s.text}; if(L!=="en")n.texts.en=s.text; const out=+(s.b+0.15).toFixed(3); n.in=s.a-s.lo<0.6?(s.lo>0.01?String(s.lo):""):String(+s.a.toFixed(3)); n.out=String(out); capIn=out;}}}
  return {t:n,capIn};}
// Edit: ＋ a template on the open clip / ＋ the title from the speech (a Condensed one)
function ttplEditAdd(tp){if(!videoLoaded){setStatus("Load a clip first.","err"); return;}
  const h=(typeof editPack!=="undefined"&&editPack.length&&activeHook>=0)?editPack[activeHook]:(typeof editingHook!=="undefined"?editingHook:null), v=variants[activeVar];
  const trim=(v&&v.trim)||(h&&h.trim)||null, r=ttplMake(tp,realWords||[],trim,tLang(),null);
  if(ttplMode==="creo"&&r.capIn==null&&!(tp.t.texts||{})[tLang()]&&!(tp.t.texts||{}).en){setStatus("☆ No words in this clip yet: transcribe it, or switch the text to «the template's».","err"); return;}
  titles.push(r.t); if($("hlOn"))$("hlOn").checked=true;
  if(r.capIn!=null){const c=$("capIn"), was=parseFloat(c.value); c.value=String(Math.max(isNaN(was)?0:was,r.capIn)); applyCapWin();}
  syncTitlesToClip(); renderTitles(); renderLocTitles(); if(typeof scheduleExact==="function")scheduleExact();
  setStatus(r.capIn!=null?"☆ «"+titleText(r.t,tLang()).slice(0,40)+"» from the speech, until "+tc(r.capIn)+": the captions start after it.":"☆ «"+tp.name+"» on this clip.","ok");}
function speechTitleAdd(){const t=newHeadline("condensed"); ttplEditAdd({id:"",name:"",t});}
// the Templates row under the titles in Extras
function ttplPaint(){const box=ttplBox(); if(!box)return; const esc=s=>String(s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/'/g,"&#39;");
  box.innerHTML="<div class='ttplh'><b>☆ Templates</b><span class='bkseg'><button type='button' data-ttm='creo' class='"+(ttplMode==="creo"?"on":"")+"' title='The text of the clip: its first sentence (the captions of those words step aside)'>Text from the clip</button><button type='button' data-ttm='custom' class='"+(ttplMode==="custom"?"on":"")+"' title='The text saved in the template, the same everywhere'>Template text</button></span></div>"
    +"<div class='ttpll'>"+(ttpl.length?ttpl.map(x=>"<span class='ttplc'><button type='button' data-tpa='"+esc(x.id)+"' title='＋ Put it on this clip'>＋ "+esc(x.name)+"</button><i data-tpx='"+esc(x.id)+"' title='Remove the template'>✕</i></span>").join(""):"<span class='hint'>None yet: ☆ on a title card saves it as a template.</span>")+"</div>"
    +"<button type='button' class='go' id='ttplSpeech' title='A Condensed title with the first sentence of the clip, shown while it is said; the captions of those words step aside'>＋ Title from the speech</button>";
  box.querySelectorAll("[data-ttm]").forEach(b=>b.onclick=()=>ttplModeSet(b.dataset.ttm));
  box.querySelectorAll("[data-tpa]").forEach(b=>b.onclick=()=>{const tp=ttplGet(b.dataset.tpa); if(tp)ttplEditAdd(tp);});
  box.querySelectorAll("[data-tpx]").forEach(b=>b.onclick=()=>ttplDel(b.dataset.tpx));
  box.querySelector("#ttplSpeech").onclick=speechTitleAdd;}
function ttplBox(){let b=$("ttplBox"); if(b)return b; const a=document.querySelector("[data-hladd='pills']"); if(!a)return null; b=document.createElement("div"); b.id="ttplBox"; a.parentElement.before(b); return b;}
ttplLoad();
document.addEventListener("click",e=>{const b=e.target&&e.target.closest&&e.target.closest("[data-ttm2]"); if(!b)return; e.preventDefault(); e.stopPropagation(); ttplModeSet(ttplMode==="creo"?"custom":"creo");
  setStatus(ttplMode==="creo"?"☆ A template gets the text of the creative: its own headline, else its first sentence.":"☆ A template brings its own text, the same on every creative.","");},true);

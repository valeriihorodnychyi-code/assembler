// ---------- EVENTS (preview) ----------
// ---------- auto-caption rules (mirror of engine/subtitles.py grouping) ----------
let CAPTION_RULES=null;
const _MONTHS=new Set(["january","february","march","april","may","june","july","august","september","october","november","december","jan","feb","mar","apr","jun","jul","aug","sep","sept","oct","nov","dec"]);
const _WEEKDAYS=new Set(["monday","tuesday","wednesday","thursday","friday","saturday","sunday","mon","tue","tues","wed","thu","thur","thurs","fri","sat","sun"]);
const _SYM=new Set(["%","$","€","£","+","&","/","x"]);
function _isNum(t){return /^[+\-]?[\d.,]*\d/.test(t||"");}
function capLang(){const v=variants&&variants[activeVar]&&variants[activeVar].lang;return String(v||($("language")&&$("language").value)||"en").toLowerCase();}
async function loadCaptionRules(){try{CAPTION_RULES=await(await fetch(API+"/api/caption_rules")).json();}catch(e){CAPTION_RULES={};}fillKeepTogether();}
function fillKeepTogether(){ renderKtChips(); if(typeof renderTrChips==="function")renderTrChips(); }
async function ktSave(){
  CAPTION_RULES=CAPTION_RULES||{};
  try{ await fetch(API+"/api/caption_rules",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(CAPTION_RULES)});}catch(e){}
  if(typeof scheduleExact==="function")scheduleExact();
  try{render(video.currentTime||0,video.duration||0);}catch(e){}
}
function renderKtChips(){
  const box=$("ktChips"); if(!box)return; box.innerHTML="";
  const list=(CAPTION_RULES&&CAPTION_RULES.keep_together)||[];
  if($("ktCount"))$("ktCount").textContent=list.length;
  list.forEach((ph,i)=>{
    const c=document.createElement("span");c.className="kt-chip";c.textContent=ph;
    const x=document.createElement("button");x.type="button";x.title="Remove";x.textContent="✕";
    x.onclick=()=>{ CAPTION_RULES.keep_together.splice(i,1); ktSave(); renderKtChips(); };
    c.appendChild(x); box.appendChild(c);
  });
  const add=document.createElement("span");add.className="kt-chip kt-add";add.textContent="＋ add";
  add.onclick=()=>openKtInput(); box.appendChild(add);
}
// Text swaps ("percent" → "%") — same tablet UX as keep-together, saved into the live rules file.
// They apply right after transcription, so both Whisper and Scribe give caption-ready text.
function trMap(){
  CAPTION_RULES=CAPTION_RULES||{};
  CAPTION_RULES.text_rules=CAPTION_RULES.text_rules||{};
  CAPTION_RULES.text_rules.en=CAPTION_RULES.text_rules.en||{};
  CAPTION_RULES.text_rules.en.replace=CAPTION_RULES.text_rules.en.replace||{};
  return CAPTION_RULES.text_rules.en.replace;
}
function renderTrChips(){
  const box=$("trChips"); if(!box)return; box.innerHTML="";
  const m=trMap();
  if($("trCount"))$("trCount").textContent=Object.keys(m).length;
  Object.keys(m).forEach(k=>{
    const c=document.createElement("span");c.className="kt-chip";c.textContent=k+" → "+m[k];
    const x=document.createElement("button");x.type="button";x.title="Remove";x.textContent="✕";
    x.onclick=()=>{ delete trMap()[k]; ktSave(); renderTrChips(); };
    c.appendChild(x); box.appendChild(c);
  });
  const add=document.createElement("span");add.className="kt-chip kt-add";add.textContent="＋ add";
  add.onclick=()=>openTrInput(); box.appendChild(add);
}
function openTrInput(){
  const box=$("trChips"); if(!box)return;
  const old=$("trInputRow"); if(old)old.remove();
  const row=document.createElement("span");row.id="trInputRow";row.className="kt-chip";
  const from=document.createElement("input");from.type="text";from.className="kt-input";from.placeholder="percent";from.style.width="90px";
  const arrow=document.createElement("span");arrow.textContent="→";arrow.style.cssText="opacity:.6;padding:0 4px";
  const to=document.createElement("input");to.type="text";to.className="kt-input";to.placeholder="%";to.style.width="70px";
  const ok=document.createElement("button");ok.type="button";ok.textContent="↵";ok.title="Add";
  const commit=()=>{ const f=from.value.trim().toLowerCase(), t=to.value.trim();
    if(f&&t){ trMap()[f]=t; ktSave(); }
    renderTrChips(); };
  [from,to].forEach(i=>i.addEventListener("keydown",e=>{
    if(e.key==="Enter"){e.preventDefault(); if(i===from&&!to.value){to.focus();return;} commit();}
    else if(e.key==="Escape"){renderTrChips();}}));
  ok.onclick=commit;
  row.appendChild(from);row.appendChild(arrow);row.appendChild(to);row.appendChild(ok);
  box.appendChild(row); from.focus();
}
function openKtInput(){
  const box=$("ktChips"); if(!box)return;
  const old=$("ktInputRow"); if(old)old.remove();
  const row=document.createElement("span");row.id="ktInputRow";row.className="kt-chip";
  const inp=document.createElement("input");inp.type="text";inp.className="kt-input";inp.placeholder="e.g. U.S. National";
  const ok=document.createElement("button");ok.type="button";ok.textContent="↵";ok.title="Add";
  const commit=()=>{ const v=inp.value.trim();
    if(v){ CAPTION_RULES=CAPTION_RULES||{}; CAPTION_RULES.keep_together=CAPTION_RULES.keep_together||[];
      if(!CAPTION_RULES.keep_together.includes(v))CAPTION_RULES.keep_together.push(v); ktSave(); }
    renderKtChips(); };
  inp.addEventListener("keydown",e=>{ if(e.key==="Enter"){e.preventDefault();commit();} else if(e.key==="Escape"){renderKtChips();} });
  ok.onclick=commit;
  row.appendChild(inp);row.appendChild(ok);
  box.insertBefore(row, box.lastChild);   // just before the "＋ add" chip
  inp.focus();
}
function buildGroups(words,lang,pauseGap){
  const n=words.length; if(n<=1)return words.length?[words.slice()]:[];
  const R=CAPTION_RULES||{}, glue=R.glue||{};
  const units=new Set((R.units||[]).map(u=>String(u).toLowerCase()));
  const stop=new Set(((R.no_line_end||{})[lang]||[]).map(s=>String(s).toLowerCase()));
  const lc=words.map(w=>(w.text||"").toLowerCase());
  const bond=new Array(n-1).fill(false);
  const gapOk=i=>{const g=(+words[i+1].start)-(+words[i].end);return isNaN(g)?true:g<=pauseGap;};
  for(let i=0;i<n-1;i++){
    if(words[i].ends)continue;
    if(!gapOk(i))continue;
    const a=lc[i],b=lc[i+1];
    if(stop.size&&stop.has(a))bond[i]=true;
    if(glue.number_unit!==false&&_isNum(a)&&(units.has(b)||_SYM.has(b)))bond[i]=true;
    if(glue.currency!==false&&(_SYM.has(a)||_SYM.has(b)))bond[i]=true;
    if(glue.dates!==false){
      if((_MONTHS.has(a)&&_isNum(b))||(_isNum(a)&&_MONTHS.has(b)))bond[i]=true;
      if(_WEEKDAYS.has(a)||_WEEKDAYS.has(b))bond[i]=true;
    }
  }
  const kwn=t=>String(t||"").toLowerCase().replace(/^[.,!?…:;"'`()\[\]{}«»„“”]+|[.,!?…:;"'`()\[\]{}«»„“”]+$/g,"");  // strip edge punctuation (U.S. → u.s)
  const kw=lc.map(kwn);
  const phrases=(R.keep_together||[]).map(p=>String(p).trim().split(/\s+/).map(kwn).filter(Boolean)).filter(t=>t.length>=2);
  for(let s=0;s<n;s++)for(const toks of phrases){const k=toks.length;
    if(s+k<=n){let ok=true;for(let j=0;j<k;j++)if(kw[s+j]!==toks[j]){ok=false;break;}
      if(ok)for(let j=s;j<s+k-1;j++)if(!words[j].ends)bond[j]=true;}}
  const groups=[];let cur=[words[0]];
  for(let i=0;i<n-1;i++){if(bond[i])cur.push(words[i+1]);else{groups.push(cur);cur=[words[i+1]];}}
  groups.push(cur);return groups;
}
// ¶ 2.23.0: phrase-aware wrap = engine subtitles._phrase_wrap (same costs, same result)
const _PW_NUM=new Set("one two three four five six seven eight nine ten eleven twelve fifteen twenty thirty forty fifty sixty hundred".split(" "));
function _pwLow(w){return String(w.text||"").toLowerCase().replace(/’/g,"'").replace(/[^\p{L}\p{N}_']/gu,"");}
function phraseWrap(groups,lim,maxLines,lang){
  const R=CAPTION_RULES||{}, cfg=R.phrase_wrap||{};
  const S_=k=>new Set(((cfg[k]||{})[lang]||[]).map(x=>String(x).toLowerCase()));
  const strong=S_("strong"),weak=S_("weak"),noend=S_("no_end"),phr=S_("_phrasal_pairs");   // 2.23.4: «give out» (every form, from the server)
  const units=new Set((R.units||[]).map(u=>String(u).toLowerCase()));
  const breath=+(cfg.breath??0.2)||0.2, capP=+(cfg.caption_pause??0.3)||0.3, KS=+(cfg.short_pause_cost??1.5), KLg=+(cfg.long_pause_cost??3), KI=+(cfg.pause_in_line_cost??1), hard=lim+Math.max(0,+(cfg.overflow??6)|0), ml=Math.max(1,maxLines|0);
  const KL=+(cfg.line_cost??1), KC=+(cfg.caption_cost??0.5), KO=+(cfg.over_cost??3), KB=+(cfg.caption_break??2);
  const n=groups.length; if(!n)return[];
  const glen=groups.map(g=>g.reduce((a,w)=>a+w.text.length,0)+g.length-1), gw=groups.map(g=>g.length), nw=gw.reduce((a,b)=>a+b,0);
  const span=(i,j)=>{let L=j-i-1;for(let x=i;x<j;x++)L+=glen[x];return L;};
  const gap=k=>{const g=(+groups[k][0].start)-(+groups[k-1][groups[k-1].length-1].end);return isNaN(g)?0:g;};   // 2.23.2: pauses lead
  const capc=k=>gap(k)>=capP?0:KS*(groups[k-1][groups[k-1].length-1].comma?0.5:1);
  const bp=k=>{const a=groups[k-1][groups[k-1].length-1],b=groups[k][0];
    let c; if(a.comma||gap(k)>=breath)c=0; else{const nb=_pwLow(b);c=strong.has(nb)?0.5:weak.has(nb)?1:3;}
    const la=_pwLow(a); if(noend.has(la)||strong.has(la))c+=4; if(phr.has(la+" "+_pwLow(b)))c+=15; if(_PW_NUM.has(la)&&units.has(_pwLow(b)))c+=8; return c;};
  const forced=groups.map(g=>g[g.length-1].brk==="nl");
  const lc={}; const lineCost=(i,j)=>{const key=i+","+j; if(key in lc)return lc[key];
    const L=span(i,j); let c;
    let f=false;for(let x=i;x<j-1;x++)if(forced[x]){f=true;break;}
    if((j-i>1&&L>hard)||f)c=Infinity; else{c=KL+Math.max(0,L-lim)*KO;let w=0;for(let x=i;x<j;x++)w+=gw[x];
      for(let x=i+1;x<j;x++){const g=gap(x);c+=g>=capP?KLg:g>=breath?KI:0;}
      const alone=(i===0||gap(i)>=breath)&&(j===n||gap(j)>=breath);
      if(w===1&&nw>1&&!alone)c+=(j===n?12:5); else if(L<7&&nw>1&&!alone)c+=2;}
    return lc[key]=c;};
  const capBest=(i,j)=>{let res=[Infinity,null];
    const rec=(st,k,acc,cuts)=>{if(acc>=res[0])return;
      for(let e=st+1;e<=j;e++){const c=lineCost(st,e); if(c===Infinity){if(e-st>1)break;continue;}
        const c2=acc+c+(st>i?bp(st)+(gap(st)>=capP?KLg:0):0);
        if(e===j){if(c2<res[0])res=[c2,cuts.concat([[st,e]])];}
        else if(k+1<ml)rec(e,k+1,c2,cuts.concat([[st,e]]));}};
    rec(i,0,0,[]);return res;};
  const best=new Array(n+1).fill(Infinity),back=new Array(n+1).fill(null);best[0]=0;
  for(let j=1;j<=n;j++)for(let i=j-1;i>=0;i--){
    if(span(i,j)>hard*ml+ml)break; if(best[i]===Infinity||(i>0&&forced[i-1]))continue;   // 2.23.1: ↵ = a line break inside ONE caption
    let [c,cuts]=capBest(i,j); if(!cuts)continue;
    c+=best[i]+KC+(i>0?bp(i)*KB+capc(i):0);
    if(j===n&&i>0&&gap(i)<breath){let w=0;for(let x=i;x<j;x++)w+=gw[x];if(w===1)c+=6;}
    if(c<best[j]){best[j]=c;back[j]=[i,cuts];}}
  if(best[n]===Infinity)return [groups.map(g=>[g])];
  const out=[];let j=n;while(j>0){const [i,cuts]=back[j];out.push(cuts.map(([a,b])=>groups.slice(a,b)));j=i;}
  return out.reverse();
}
function buildEvents(dur,limit,maxLines,wordsOverride,wrapMode,lang,cuts,keepPunct){
  const PAUSE=0.5; maxLines=maxLines||2; lang=lang||"en";
  // genuine sentence end: ? ! … always; a trailing '.' only when it is NOT a dotted
  // abbreviation/acronym ("U.S.", "e.g.") — matches engine _is_sentence_end.
  const isEnd=s=>{const t=(s||"").trim();if(!t)return false;const l=t[t.length-1];
    if(l==="!"||l==="?"||l==="…")return true;if(l!==".")return false;
    return !t.replace(/\.+$/,"").includes(".");};
  // clean display: mirrors engine _clean_display. keepPunct → keep as transcribed;
  // otherwise drop a trailing comma + true sentence-end mark, keep abbreviation dots.
  const pm=punctMode(keepPunct);   // all · off · qe (? ! stay)
  const cleanDisp=s=>{if(pm==="all")return s;let t=s.replace(/,+$/,"");if(isEnd(t))t=t.replace(/[.!?…]+$/,m=>pm==="off"?"":m.replace(/[^?!]/g,""));return t;};
  const cutList=(cuts||[]).map(Number).filter(n=>!isNaN(n)).sort((a,b)=>a-b);
  const cutBetween=(a,b)=>cutList.some(c=>a<c&&c<=b);   // scene cut between two words → new caption
  let raw;
  const src=wordsOverride||((realWords&&realWords.length)?realWords:null);
  if(src){ raw=src.map(w=>({r:(w.word||w.text||""),start:+w.start,end:+w.end,brk:w.brk||null})); }
  else{ const txt=$("transcript").value.trim().split(/\s+/).filter(Boolean); const slot=dur/Math.max(txt.length,1);
        raw=txt.map((t,i)=>({r:t,start:i*slot,end:(i+1)*slot,brk:null})); }
  // keep sentence-end flag before stripping punctuation
  const words=[];
  for(const x of raw){const s=(x.r||"").trim();if(!s)continue;const text=cleanDisp(s);if(text)words.push({text,start:x.start,end:x.end,ends:isEnd(s),brk:x.brk||null,...(/[,;:]$/.test(s)?{comma:true}:{})});}
  if(!words.length)return[];
  // merge dash-joined fragments into one word (e.g. "segunda-feira", "12-" "3-" "30" → "12-3-30")
  const DASHES="-‐‑‒–—−";const de=t=>t&&DASHES.includes(t[t.length-1]);const ds=t=>t&&DASHES.includes(t[0]);const allDash=t=>t&&[...t].every(c=>DASHES.includes(c));
  const mg=[];for(const w of words){if(mg.length&&(de(mg[mg.length-1].text)||ds(w.text)||allDash(w.text))){mg[mg.length-1].text+=w.text;mg[mg.length-1].end=w.end;mg[mg.length-1].ends=w.ends;mg[mg.length-1].brk=w.brk;mg[mg.length-1].comma=w.comma;}else mg.push(w);}
  const wordsM=mg;words.length=0;Array.prototype.push.apply(words,wordsM);
  // MANUAL layout (user's own line/chunk breaks) OR automatic phrase+wrap chunking
  let chunks=[];
  const manual=words.some(w=>w.brk==="line"||w.brk==="chunk");   // only legacy explicit layout is "manual"; "soft" stays auto-wrapped
  if(manual){
    let lines=[],line=[];
    for(const w of words){line.push(w);
      if(w.brk==="line"){lines.push(line);line=[];}
      else if(w.brk==="chunk"){lines.push(line);line=[];chunks.push(lines);lines=[];}}
    if(line.length)lines.push(line);
    if(lines.length)chunks.push(lines);
  }else{
    const phrases=[];let cur=[];
    const cutIn=(a,b)=>cutList.find(c=>a<c&&c<=b);   // = engine: a word starting < 0.6 s before a cut belongs to the new shot
    for(const w of words){if(cur.length){const p=cur[cur.length-1]; if(p.brk!=="join"){const other=p.ends||p.brk==="soft"||(w.start-p.end)>PAUSE, c=other?undefined:cutIn(p.start,w.start);
      if(other||c!==undefined){ if(!other&&c-p.start<0.6&&cur.length===1){} else if(!other&&c-p.start<0.25&&p.end>c){phrases.push(cur.slice(0,-1));cur=[p];} else {phrases.push(cur);cur=[];} }}}cur.push(w);}
    if(cur.length)phrases.push(cur);
    const lim=Math.max(1,limit||((wrapMode==="words")?3:15));   // parity with engine: chars OR words
    const minw=+((CAPTION_RULES||{}).min_last_line_words||0)||0;
    for(const ph of phrases){
      if(wrapMode==="one"){for(const w of ph)chunks.push([[w]]); continue;}   // ◆ 2.33.0 = engine: one word on screen
      // group atomic units first (keep_together / numbers / dates / stopwords), then wrap by GROUPS
      const groups=buildGroups(ph,lang,PAUSE);
      if(wrapMode!=="words"&&((CAPTION_RULES||{}).phrase_wrap||{}).on!==false){   // ¶ 2.23.0: wrap by phrases (= engine)
        for(const ch of phraseWrap(groups,lim,maxLines,lang))chunks.push(ch.map(ln=>ln.reduce((a,g)=>a.concat(g),[])));
        continue;}
      let glines=[];
      if(wrapMode==="words"){
        let line=[],count=0;
        for(const g of groups){const gw=g.length;if(line.length&&count+gw>lim){glines.push(line);line=[];count=0;}line.push(g);count+=gw;}
        if(line.length)glines.push(line);
      }else{
        let line=[],chars=0;
        for(const g of groups){const glen=g.reduce((a,w)=>a+w.text.length,0)+(g.length-1);let sp=line.length?1:0;
          if(line.length&&chars+sp+glen>lim){glines.push(line);line=[];chars=0;sp=0;}line.push(g);chars+=sp+glen;}
        if(line.length)glines.push(line);
      }
      while(minw>1&&glines.length>1&&glines[glines.length-1].reduce((a,g)=>a+g.length,0)<minw&&glines[glines.length-2].length>1)
        glines[glines.length-1].unshift(glines[glines.length-2].pop());
      const lines=glines.map(ln=>ln.reduce((a,g)=>a.concat(g),[]));   // flatten groups -> words
      for(let i=0;i<lines.length;i+=maxLines)chunks.push(lines.slice(i,i+maxLines));}
  }
  const events=[];
  for(const chunk of chunks){const flat=chunk.flat();
    for(let i=0;i<flat.length;i++)events.push({start:flat[i].start,end:(i+1<flat.length?flat[i+1].start:flat[i].end),lines:chunk,active:i,manual:manual});}
  // Match the engine: bridge SHORT pauses (no flicker), but over LONG silence the caption
  // disappears (short tail, then blank) instead of hanging while nobody speaks.
  const HOLD_MAX=1.5,TAIL=0.4;  // bridge normal in-scene pauses; blank only true dead air
  for(let i=0;i<events.length-1;i++){const nxt=events[i+1].start,ne=events[i].end,gap=nxt-ne;
    events[i].end=(gap<=HOLD_MAX)?nxt:Math.min(nxt,ne+TAIL);
    if(events[i].end<=events[i].start)events[i].end=events[i].start+0.1;}
  if(events.length){var _L=events[events.length-1];
    if($("holdLast")&&$("holdLast").checked&&dur){_L.end=Math.max(_L.end,dur+0.2);}   // "hold last caption to end" (+slack so it can't blink off on the final frames)
    else{_L.end=Math.min(_L.end,_L.start+HOLD_MAX);if(_L.end<=_L.start)_L.end=_L.start+0.4;}} // otherwise a readable tail only (a cut below trims further)
  if(cutList.length){for(const e of events){for(const c of cutList){if(e.start<c&&c<e.end){e.end=c;break;}}}}  // clamp end at next cut → no linger over the next shot
  return events;
}

// real engine font metrics so the live Canvas line-height matches the render
const fontMetricsCache={};
function fetchMetrics(key,font,size){
  if(fontMetricsCache[key])return;
  fontMetricsCache[key]="loading";
  fetch(API+"/api/font_metrics?font="+encodeURIComponent(font)+"&size="+size)
    .then(r=>r.json()).then(d=>{fontMetricsCache[key]={ascent:d.ascent,descent:d.descent,space:d.space};})
    .catch(()=>{delete fontMetricsCache[key];});
}
const canvas=$("canvas"),ctx=canvas.getContext("2d");
const applyCase=(t,c)=>c==="uppercase"?t.toUpperCase():c==="lowercase"?t.toLowerCase():t;

function styleAt(t){
  // returns the UI control object that applies at time t
  let base;
  if(!splitOn) base=readControls();
  else{ const cur=readControls(); const split=splitAt()!=null?splitAt():+$("splitTime").value;
    base=(editingSlot==="A") ? (t<split?cur:(styleB||cur)) : (t<split?(window._styleA||cur):cur); }
  // #10 per-phrase override wins for its own time range
  const ov=(typeof effOverrides==="function")?effOverrides():curPhraseStyles();   // + 🗣 voices / Body styles
  if(ov&&ov.length){ for(const o of ov){ if(t>=o.start&&t<o.end) return o.ctrl; } }
  return base;
}

// ---------- #10 per-phrase style: give individual captions their own preset ----------
function curPhraseStyles(){ const v=variants[activeVar]; if(!v)return []; if(!v.phraseStyles)v.phraseStyles=[]; return v.phraseStyles; }
function listPhrases(){   // enumerate caption phrases at the base style, with time range + text
  const s=readControls(), dur=(video&&video.duration)||4;
  const evs=buildEvents(dur,s.maxChars,s.maxLines,undefined,s.wrapMode,capLang(),(variants[activeVar]&&variants[activeVar].cuts)||null,s.punct);
  const out=[]; let last=null;
  for(const e of evs){ const fw=e.lines.reduce((a,l)=>a.concat(l),[]); if(!fw.length)continue;
    const key=(+fw[0].start).toFixed(2);
    if(!last||last.key!==key){ last={key,start:+fw[0].start,end:+fw[fw.length-1].end,text:fw.map(w=>w.text).join(" ")}; out.push(last); }
    else last.end=+fw[fw.length-1].end; }
  return out;
}
function presetToCtrl(name){ const base=_ctrlBase||readControls();
  if(name==="__plain")return {...base,lyrOn:false};   // ◧ body = your own style, just without ⚡ Kinetic
  if(savedStyles[name]) return fromEngineStyle(savedStyles[name]);
  if(typeof BUILTIN_STYLES!=="undefined"&&BUILTIN_STYLES[name]) return fromEngineStyle(BUILTIN_STYLES[name]);
  if(PRESETS[name]) return {...base,...PRESETS[name]};
  return base; }
// engine regions from the per-phrase overrides (partition timeline; base style fills the gaps)
// Hook | Body style split: the boundary is the clip's BODY ▸ marker when it has one (else the
// "Split at" seconds). Until 1.9.93 the split only changed the PREVIEW — the render, export and
// SRT ignored it (preview ≠ render). Now it is part of the regions every path uses.
function splitAt(){
  if(!splitOn)return null;
  const o=(typeof cutHolder==="function")?cutHolder():null;
  if(o&&o.body!=null)return +o.body;
  const s=+$("splitTime").value; return s>0?s:null;
}
function styleAB(){const cur=readControls();
  return editingSlot==="A"?[cur,styleB||cur]:[window._styleA||cur,cur];}
function buildStyleRegions(baseEngine, ovArr, split){
  const ov=(ovArr||[]).slice().sort((a,b)=>a.start-b.start);
  if(split===undefined)split=splitAt();
  if(!ov.length&&split==null) return null;
  let A=baseEngine,B=baseEngine;
  if(split!=null){const ab=styleAB();A=toEngineStyle(ab[0]);B=toEngineStyle(ab[1]);}
  const pts=[...new Set([0,...(split!=null?[split]:[]),...ov.flatMap(o=>[o.start,o.end])].map(x=>+(+x).toFixed(3)))].sort((a,b)=>a-b);
  const regions=[];
  pts.forEach((s,k)=>{const e=k+1<pts.length?pts[k+1]:null; const mid=e==null?s+0.001:(s+e)/2;
    const o=ov.find(x=>mid>=x.start&&mid<x.end);
    const style=o?toEngineStyle(o.ctrl):(split!=null&&s>=split-1e-6?B:A);
    const last=regions[regions.length-1];
    if(last&&last.style===style&&!o)last.end=e; else regions.push({start:s,end:e,style});});
  return regions;
}
function renderPhraseList(){
  const box=$("phraseList"); if(!box)return;
  const phrases=listPhrases(), ov=curPhraseStyles();
  if(!phrases.length){ box.innerHTML="<div class='hint'>Transcribe first — phrases will appear here.</div>"; return; }
  const names=[...Object.keys(savedStyles),...Object.keys(PRESETS)];
  box.innerHTML="";
  phrases.forEach(p=>{
    const row=document.createElement("div"); row.className="row"; row.style.cssText="gap:8px;align-items:center;margin:0";
    const lab=document.createElement("div"); lab.style.cssText="flex:1;font-size:11.5px;color:var(--muted);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;cursor:pointer";
    lab.textContent=p.text; lab.title="↦ "+p.text;
    lab.onclick=()=>{ if(video&&videoLoaded){try{video.currentTime=p.start;}catch(_){}} };   // click text = jump to that phrase
    const sel=document.createElement("select"); sel.style.cssText="flex:0 0 130px;font-size:11px";
    sel.innerHTML="<option value=''>Base</option>"+names.map(n=>`<option value="${n}">${savedStyles[n]?"★ ":""}${n}</option>`).join("");
    const cur=ov.find(o=>Math.abs(o.start-p.start)<0.05); if(cur&&cur.name)sel.value=cur.name;
    sel.onchange=()=>{ const arr=curPhraseStyles(); const idx=arr.findIndex(o=>Math.abs(o.start-p.start)<0.05);
      if(!sel.value){ if(idx>=0)arr.splice(idx,1); }
      else{ const rec={start:p.start,end:p.end,name:sel.value,ctrl:presetToCtrl(sel.value)}; if(idx>=0)arr[idx]=rec; else arr.push(rec); }
      if(typeof scheduleExact==="function")scheduleExact(); };
    row.appendChild(lab); row.appendChild(sel); box.appendChild(row);
  });
}
if($("phraseRefresh"))$("phraseRefresh").onclick=renderPhraseList;
(function(){const d=$("phraseList")&&$("phraseList").closest("details");   // auto-fill the phrase list when the section opens
  if(d)d.addEventListener("toggle",()=>{if(d.open)renderPhraseList();});})();

// #12 — the scrim is a single continuous band across the whole caption window; this returns
// its opacity multiplier at time t: 0 before it starts, ramps IN over `fade` so it's fully on
// by the first caption, holds through the window, then ramps OUT over `fade` after the last.
let _scrimRect=null;   // last caption's band geometry, reused to keep the scrim drawn during gaps
function scrimFactor(t,events,fade){
  if(!events||!events.length)return 0;
  const ws=events[0].start, we=events[events.length-1].end, f=Math.max(0,fade||0);
  const s0=Math.max(0,ws-f);
  if(t<s0)return 0;
  if(t<ws)return f>0?(t-s0)/f:1;      // fading in — BEFORE the first caption
  if(t<=we)return 1;                   // continuous through the window
  if(t<we+f)return f>0?1-(t-we)/f:0;   // fading out — AFTER the last caption
  return 0;
}
// ▯ 2.2.7 · 16:9 / 1:1: regular captions live in a 9:16 COLUMN (left / centre / right third, or anywhere
// by cap_x): they are drawn on a real 1080×1920 frame and that frame is scaled into the column — the same
// wrap, size, plates, accents and karaoke as a vertical video (the engine does exactly the same).
// Kinetic captions keep the whole frame (drag them anywhere).
// ▭ CARD ON A BACKGROUND (2.2.8) — a vertical clip in a 16:9 / 1:1 frame: a background (blurred clip,
// colour, gradient, image or a looping video) with the clip on top as a card (size, position, corners,
// shadow). The preview builds the same frame; Export and Assemble send the settings, the engine frames
// every vertical piece the same way (cached) and puts the captions in the side panels next to the card.
let cardCfg={on:false,fmt:"16:9",h:0.96,x:0.5,radius:28,shadow:true,bg:{type:"blur",c1:"#b3203a",c2:"#7a1026",name:""}};
function cardOn(){return !!(cardCfg&&cardCfg.on);}
function cardSrc(){return {w:(video&&video.videoWidth)||1080,h:(video&&video.videoHeight)||1920};}
function cardApplies(){if(!cardOn())return false; const d=DIMS[ratio]||[1080,1920], s=cardSrc(); return d[0]>d[1]*0.95&&(s.w/s.h)<(d[0]/d[1])*0.9;}
function cardGeom(W,H,src,cfg){const s=src||cardSrc(), c=cfg||cardCfg, ch=Math.round(H*Math.max(.3,Math.min(1.3,+c.h||0.96))/2)*2, cw=Math.round(ch*s.w/s.h/2)*2;
  const x0=cw<=W?Math.max(0,Math.min(W-cw,Math.round((+c.x)*W-cw/2))):Math.floor((W-cw)/2); return {x0,y0:Math.floor((H-ch)/2),w:cw,h:ch};}
// ▭ 2.15 · a vertical body / packshot in a 16:9 (1:1) project: the whole picture on a blurred background. "crop" = fill the frame and cut the rest.
// 2.16 · with a look of its own (partLook): full height, no corners, no shadow by default. The card of Edit (cardCfg) is for the hooks.
let partFit="card";
const PART_LOOK={h:1,x:0.5,radius:0,shadow:false,bg:{type:"blur",c1:"#111318",c2:"#111318",name:""}}, partLookNew=()=>JSON.parse(JSON.stringify(PART_LOOK));
let partLook=partLookNew();
function partLookHook(){const c=JSON.parse(JSON.stringify(cardCfg)); return {h:c.h,x:c.x,radius:c.radius,shadow:!!c.shadow,bg:c.bg};}   // the same as the hook's card
const partWide=()=>{const d=DIMS[ratio]||[1080,1920]; return d[0]>d[1]*0.95;};
const partCardOn=()=>partWide()&&partFit!=="crop";
const partIsCard=(w,h)=>{const d=DIMS[ratio]||[1080,1920]; return partCardOn()&&w>0&&h>0&&w/h<d[0]/d[1]*0.9;};
function partPayload(){const c=cardPayload(); if(!partWide()&&!(typeof packMixed==="function"&&packMixed()&&hooks.some(h=>rowFmt(h)!=="9:16")))return c; const p=partFit==="crop"?{on:false}:Object.assign(JSON.parse(JSON.stringify(partLook)),{on:true,fmt:ratio});
  return c?Object.assign(c,{parts:p}):p.on?{on:true,only:"parts",fmt:ratio,parts:p}:null;}
function cardPayload(){return cardOn()?JSON.parse(JSON.stringify(cardCfg)):null;}
function cardBgUrl(cfg){const c=cfg||cardCfg, n=c.bg&&c.bg.name; if(!n)return ""; return /^(bodies|packshots|music|backgrounds)\//.test(n)?(API+"/library_video/"+encodeURIComponent(n)):(API+"/clip/"+fileId+"/"+encodeURIComponent(n));}
function cardView(){const vp=$("viewport"); if(!vp)return; const on=cardApplies()&&videoLoaded; vp.classList.toggle("cardv",on);
  let bg=$("cardBg"); if(!bg){bg=document.createElement("div"); bg.id="cardBg"; vp.insertBefore(bg,vp.firstChild);}
  if(!on){bg.style.display="none"; ["left","top","width","height","borderRadius","boxShadow"].forEach(k=>video.style[k]=""); vp.style.removeProperty("--carw"); return;}
  const[W,H]=DIMS[ratio]; vp.style.setProperty("--carw",String(W/H)); bg.style.display="block";
  const g=cardGeom(W,H), b=cardCfg.bg||{}, t=b.type||"blur";
  video.style.left=(g.x0/W*100)+"%"; video.style.top=(g.y0/H*100)+"%"; video.style.width=(g.w/W*100)+"%"; video.style.height=(g.h/H*100)+"%";
  const k=(vp.getBoundingClientRect().width||W)/W; video.style.borderRadius=Math.round((+cardCfg.radius||0)*k)+"px";
  video.style.boxShadow=cardCfg.shadow?("0 "+Math.round(14*k)+"px "+Math.round(40*k)+"px rgba(0,0,0,.6)"):"none";
  bg.dataset.t=t; let inner="";
  if(t==="color")bg.style.background=b.c1||"#b3203a";
  else if(t==="gradient")bg.style.background="linear-gradient(180deg,"+(b.c1||"#b3203a")+","+(b.c2||"#7a1026")+")";
  else if(t==="image"&&b.name){bg.style.background="#111 url('"+cardBgUrl()+"') center/cover no-repeat";}
  else {bg.style.background="#000"; if(t==="video"&&b.name)inner="<video id='cardBgV' src='"+cardBgUrl()+"' muted loop playsinline autoplay></video>"; else inner="<canvas id='cardBgC' width='480' height='270'></canvas>";}
  if(bg._inner!==inner){bg.innerHTML=inner; bg._inner=inner;}}
function cardBgTick(){if(!cardApplies()||!videoLoaded)return; const b=cardCfg.bg||{}, t=b.type||"blur";
  if(t==="blur"||(t==="video"&&!b.name)||(t==="image"&&!b.name)){const c=$("cardBgC"); if(!c||!video.videoWidth)return; const x=c.getContext("2d"), [W,H]=DIMS[ratio];
    if(c.width!==Math.round(270*W/H)){c.width=Math.round(270*W/H); c.height=270;}
    const s=Math.max(c.width/video.videoWidth,c.height/video.videoHeight), w=video.videoWidth*s, h=video.videoHeight*s;
    x.filter="blur(9px) brightness(.45)"; try{x.drawImage(video,(c.width-w)/2,(c.height-h)/2,w,h);}catch(_){} x.filter="none";}
  else if(t==="video"){const v=$("cardBgV"); if(v&&v.paused!==video.paused){try{video.paused?v.pause():v.play();}catch(_){}}}}
function cardSet(patch,bg){Object.assign(cardCfg,patch||{}); if(bg)cardCfg.bg=Object.assign({},cardCfg.bg,bg);
  if(cardOn()&&cardCfg.fmt&&ratio!==cardCfg.fmt)setRatio(cardCfg.fmt); else if(!cardOn()&&typeof autoDetectRatio==="function")autoDetectRatio();
  cardView(); cardUi(); if(typeof invalidateLayout==="function")try{invalidateLayout();}catch(_){} if(typeof scheduleExact==="function")scheduleExact(); if(typeof saveLastStyle==="function")try{saveLastStyle();}catch(_){} }
function cardUi(){const g=$("grpCard"); if(!g)return; const c=cardCfg, b=c.bg||{};
  const q=s=>g.querySelector(s); q("#cardOn").checked=!!c.on; g.classList.toggle("cardoff",!c.on);
  g.querySelectorAll("[data-cfmt]").forEach(x=>x.classList.toggle("on",x.dataset.cfmt===c.fmt));
  g.querySelectorAll("[data-cpos]").forEach(x=>x.classList.toggle("on",Math.abs({left:0.22,center:0.5,right:0.78}[x.dataset.cpos]-(+c.x))<0.01));
  q("#cardBgT").value=b.type||"blur"; q("#cardC1").value=b.c1||"#b3203a"; q("#cardC2").value=b.c2||"#7a1026";
  q("#cardC1Row").style.display=(b.type==="color"||b.type==="gradient")?"flex":"none"; q("#cardC2").style.display=b.type==="gradient"?"":"none";
  q("#cardFileRow").style.display=(b.type==="image"||b.type==="video")?"flex":"none"; q("#cardFileN").textContent=b.name?String(b.name).split("/").pop():"no file";
  q("#cardH").value=Math.round((+c.h)*100); q("#cardHV").textContent=Math.round((+c.h)*100)+"%";
  q("#cardX").value=Math.round((+c.x)*100); q("#cardXV").textContent=Math.round((+c.x)*100);
  q("#cardR").value=+c.radius||0; q("#cardRV").textContent=+c.radius||0; q("#cardSh").checked=!!c.shadow;
  const w=q("#cardWarn"); if(w)w.style.display=(c.on&&videoLoaded&&!cardApplies())?"block":"none";}
function cardGroup(){const g=document.createElement("details"); g.className="grp"; g.id="grpCard";
  g.innerHTML="<summary><span>▭ Card on a background · 16:9 / 1:1</span> <label class='switch hdrsw' title='A vertical clip as a card in a horizontal / square frame' onclick='event.stopPropagation()'><input type='checkbox' id='cardOn'><span class='slider'></span></label> <span class='chev'>›</span></summary><div class='body'>"
    +"<div class='hint'>A vertical video inside a 16:9 or 1:1 frame — a background with the clip on top as a card. Captions go in the side panels: Style → Column ◧ / ◨ or ⇄ Alternate.</div>"
    +"<div class='hint' id='cardWarn' style='display:none;color:var(--accent)'>This clip isn’t vertical — the card is only for vertical clips.</div>"
    +"<div class='row'><label>Format</label><div class='capcolb'><button type='button' data-cfmt='16:9'>16:9</button><button type='button' data-cfmt='1:1'>1:1</button></div></div>"
    +"<div class='row'><label>Background</label><select id='cardBgT'><option value='blur'>Blurred clip</option><option value='color'>Colour</option><option value='gradient'>Gradient</option><option value='image'>Image</option><option value='video'>Video loop</option></select></div>"
    +"<div class='row' id='cardC1Row'><label>Colours</label><input type='color' id='cardC1'><input type='color' id='cardC2'></div>"
    +"<div class='row' id='cardFileRow'><label>File</label><button type='button' id='cardFileB'>⤴ Choose…</button><span class='val' id='cardFileN' style='flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap'></span></div>"
    +"<div class='row'><label>Card size</label><input type='range' id='cardH' min='50' max='100' value='96'><span class='val' id='cardHV'>96%</span></div>"
    +"<div class='row'><label>Position</label><div class='capcolb'><button type='button' data-cpos='left'>◧ Left</button><button type='button' data-cpos='center'>▣ Center</button><button type='button' data-cpos='right'>◨ Right</button></div></div>"
    +"<div class='row'><label>Position ↔</label><input type='range' id='cardX' min='0' max='100' value='50'><span class='val' id='cardXV'>50</span></div>"
    +"<div class='row'><label>Corners</label><input type='range' id='cardR' min='0' max='80' value='28'><span class='val' id='cardRV'>28</span></div>"
    +"<div class='row'><label>Shadow</label><label class='switch'><input type='checkbox' id='cardSh' checked><span class='slider'></span></label></div>"
    +"</div>";
  const q=s=>g.querySelector(s);
  q("#cardOn").onchange=e=>cardSet({on:e.target.checked});
  g.querySelectorAll("[data-cfmt]").forEach(b=>b.onclick=()=>cardSet({fmt:b.dataset.cfmt}));
  g.querySelectorAll("[data-cpos]").forEach(b=>b.onclick=()=>cardSet({x:{left:0.22,center:0.5,right:0.78}[b.dataset.cpos]}));
  q("#cardBgT").onchange=e=>cardSet(null,{type:e.target.value});
  q("#cardC1").oninput=e=>cardSet(null,{c1:e.target.value}); q("#cardC2").oninput=e=>cardSet(null,{c2:e.target.value});
  q("#cardH").oninput=e=>cardSet({h:(+e.target.value)/100}); q("#cardX").oninput=e=>cardSet({x:(+e.target.value)/100});
  q("#cardR").oninput=e=>cardSet({radius:+e.target.value}); q("#cardSh").onchange=e=>cardSet({shadow:e.target.checked});
  q("#cardFileB").onclick=()=>{const inp=document.createElement("input"); inp.type="file"; inp.accept=(cardCfg.bg.type==="video"?"video/*":"image/*");
    inp.onchange=async()=>{const f=inp.files[0]; if(!f)return; const fd=new FormData(); fd.append("file",f); fd.append("file_id",fileId||"");
      try{setStatus("▭ Uploading the background…","",true); const r=await fetch(API+"/api/upload_clip",{method:"POST",body:fd}); const d=await r.json(); if(!r.ok)throw new Error(d.detail||"upload failed");
        fileId=d.file_id; cardSet(null,{name:d.name}); setStatus("▭ Background «"+f.name+"» set.","ok");}catch(e){setStatus("Background: "+e.message,"err");}};
    inp.click();};
  setTimeout(cardUi,0); return g;}
window.addEventListener("resize",()=>{if(cardOn())cardView();});
const CAP_COL_X={left:1/6,center:0.5,right:5/6};
// = engine subtitles.caption_column: a 9:16 column; with a ▭ card the side panels next to it; «alt» = turns L / R
function capColumn(W,H,s,ev){if(!s||s.lyrOn||H>=W*1.5)return null; const m=s.capCol||"center"; if(m==="full")return null;
  const side=m==="alt"?((ev&&ev.side)||"left"):m, full=Math.round(H*9/16);
  if(cardApplies()){const g=cardGeom(W,H); let a,b; if(side==="left"){a=0;b=g.x0;} else if(side==="right"){a=g.x0+g.w;b=W;} else {a=g.x0;b=g.x0+g.w;}
    let pw=b-a; if(pw<80){a=g.x0;b=g.x0+g.w;pw=g.w;} const cw=Math.min(full,pw); return {x0:Math.round(a+(pw-cw)/2),cw};}
  let cw=full; if(cw>=W)return null; const cx=(m!=="alt"&&s.capX!=null&&s.capX!=="")?(+s.capX)/100:(CAP_COL_X[side]||0.5);
  if(side==="center"&&m!=="alt")cw=Math.max(cw,Math.min(W,Math.round(2*Math.min(cx,1-cx)*W)));   // 2.27.2: in the centre the text may use the whole frame (= engine)
  return {x0:Math.max(0,Math.min(W-cw,Math.round(cx*W-cw/2))),cw,free:1};}
let _scrimWide=null;   // 2.27.2: the scrim goes across the whole frame, drawn on the main canvas under the caption's column
const _capOff=document.createElement("canvas"); let _capOffCtx=null;
function render(t,dur){_blOn=false; render0(t,dur); if(_blOn)blDraw(ctx,canvas.width,canvas.height,videoLoaded?blVideo:null);}   // ◐ 2.37.0: 31_blend.js
function render0(t,dur){
  const[W,H]=DIMS[ratio];if(canvas.width!==W||canvas.height!==H){canvas.width=W;canvas.height=H;}else{ctx.clearRect(0,0,W,H);}   // only resize the backing store on format change; otherwise just clear (no per-frame reflow/churn)
  if(!videoLoaded){const g=ctx.createLinearGradient(0,0,W,H);g.addColorStop(0,"#3a2b4d");g.addColorStop(1,"#1a2740");ctx.fillStyle=g;ctx.fillRect(0,0,W,H);}
  try{cardBgTick();}catch(_){}
  let col=null; try{const _ev=(serverLayout||[]).find(e=>t>=e.start&&t<e.end); col=capColumn(W,H,styleAt(t),_ev);}catch(_){}
  if(!col){drawCaptions(t,dur,ctx,W,H); return;}
  const VW_=Math.max(200,Math.round(col.cw*1920/H));   // a narrower side panel = a narrower 9:16-scale frame (= engine)
  if(_capOff.width!==VW_||_capOff.height!==1920){_capOff.width=VW_;_capOff.height=1920;}
  const oc=_capOffCtx||(_capOffCtx=_capOff.getContext("2d")); oc.setTransform(1,0,0,1,0,0); oc.globalAlpha=1; oc.clearRect(0,0,VW_,1920);
  _scrimWide=(col.free&&col.cw<W)?{ctx,W,H}:null; try{drawCaptions(t,dur,oc,VW_,1920);}finally{_scrimWide=null;}
  ctx.drawImage(_capOff,col.x0,0,col.cw,H);
  const cd=$("capDrag"); if(cd&&cd.style.display!=="none"){cd.style.left=(col.x0/W*100)+"%"; cd.style.width=(col.cw/W*100)+"%";}}
var _capHit=null;
const _playNow=()=>typeof video!=="undefined"&&!!video&&videoLoaded&&!video.paused;
const SOFT_BAND=[[0,0],[.17,.92],[.5,1],[.83,.92],[1,0]];   // = engine SOFT_BAND
// ✦ 2.20 · right-click a word of a caption (or a caption-title) on the paused frame: no accent → accent 1 → accent 2 … → none.
// Kinetic captions keep their own right-click (a step up, then the colour). Old ▤ Titles keep theirs.
// 2.21 · Alt + right-click: the same for the whole LINE of that word (a two-font title: «on December 21st» in one click).
(function capAccentClick(){const vp=$("viewport"); if(!vp)return;
  vp.addEventListener("contextmenu",e=>{if(e.ctrlKey||e.metaKey||e.shiftKey||!videoLoaded||!video.paused||!_capHit||!(realWords||[]).length)return;
    if(typeof titleAt==="function"&&titleAt(e))return; if((serverLayout||[]).some(x=>x.lyric&&video.currentTime>=x.start&&video.currentTime<x.end))return;
    if(Math.abs((_capHit.t||0)-(video.currentTime||0))>0.05)return;
    const r=canvas.getBoundingClientRect(), x=(e.clientX-r.left)*canvas.width/r.width, y=(e.clientY-r.top)*canvas.height/r.height;
    const p=_capHit.pos.find(q=>x>=q.x-6&&x<=q.x+q.w+6&&y>=q.y-4&&y<=q.y+q.h+4); if(!p)return;
    const i=(realWords||[]).findIndex(w=>Math.abs(+w.start-(+p.start))<0.005); if(i<0)return; e.preventDefault(); e.stopPropagation();
    const ids=accList().map(a=>a.id), cur=realWords[i].accent, k=cur?ids.indexOf(cur===true?"a1":cur):-1, nx=k+1<ids.length?ids[k+1]:null;
    let i0=i,i1=i; if(e.altKey){const st=_capHit.pos.filter(q=>q.li===p.li).map(q=>(realWords||[]).findIndex(w=>Math.abs(+w.start-(+q.start))<0.005)).filter(j=>j>=0); if(st.length){i0=Math.min(...st); i1=Math.max(...st);}}
    sentAccent(i0,i1,nx===null?null:(nx==="a1"?true:nx),true);},true);})();
function drawCaptions(t,dur,ctx,W,H){
  const rr=(x,y,w,h,r)=>{ctx.beginPath();ctx.roundRect(x,y,w,h,r);};   // on THIS context (the 9:16 column canvas too)
  _capRange=null;   // current on-screen caption time range (for the Words-view highlight)
  {const _cd=$("capDrag");if(_cd){_cd.style.display="none"; _cd.style.left=""; _cd.style.width="";}}   // #3 drag-band hidden unless a caption is actually on screen (set below)
  if(capsOffNow())return;          // 🚫 our captions OFF for this clip
  let s=blStyle(styleAt(t));
  const cw=(typeof capWin==="function")?capWin():{in:null,out:null};   // hide captions outside the in/out window
  if((cw.in!=null&&t<cw.in)||(cw.out!=null&&t>=cw.out))return;
  const scale=1;   // no per-format scaling — caption px absolute, identical in every format (matches engine)
  // Layout comes from the SERVER (build_timeline) when we have real transcribed words → preview
  // chunking/line-breaks are identical to the final render. Falls back to the local JS engine for
  // the demo/pre-transcription placeholder (and if the server layout hasn't arrived yet).
  const events=(realWords&&realWords.length&&serverLayout&&_layoutKey===layoutKey())?serverLayout
    :buildEvents(dur||4,s.maxChars,s.maxLines,undefined,s.wrapMode,capLang(),(variants[activeVar]&&variants[activeVar].cuts)||null,s.punct);
  if(!events.length)return;
  // #12 continuous faded scrim: opacity from the window fade, drawn even in gaps / pre-roll
  const _scFade=(s.scrimFade!=null?s.scrimFade:0.25);
  const _scFac=(s.scrimOn&&!s.lyrOn)?scrimFactor(t,events,_scFade):0;   // 🎵 Lyrics never use the scrim (= render)
  const _ctx0=ctx, _W0=W;
  const paintScrim=(y0,Hh,fac)=>{if(!(fac>0)||!(Hh>0))return; const X=_scrimWide, ctx=X?X.ctx:_ctx0; if(X){ctx.save(); ctx.scale(X.H/1920,X.H/1920);} const W=X?X.W*1920/X.H:_W0;const f=Math.max(1,(s.scrimFeather||70)*scale);
    const c=n=>rgba(s.scrimColor,n*fac);const gr=ctx.createLinearGradient(0,y0,0,y0+Hh);
    gr.addColorStop(0,c(0));gr.addColorStop(Math.min(.49,f/Hh),c(s.scrimAlpha));
    gr.addColorStop(Math.max(.51,1-f/Hh),c(s.scrimAlpha));gr.addColorStop(1,c(0));
    ctx.fillStyle=gr;ctx.fillRect(0,y0,W,Hh); if(X)ctx.restore();};
  const fallbackRect=()=>{const pad=40*scale,f=Math.max(1,(s.scrimFeather||70)*scale);
    const lh=s.fontSize*scale*1.2,th=Math.max(1,s.maxLines)*lh,sy=(H-s.marginBottom*(H/1920))-th/2,bo=(s.boxOffsetY||0)*scale;
    const y0=sy-pad-bo-f,y1=sy+th+pad-bo+f;return{y0,Hh:Math.max(1,y1-y0)};};
  let ev=events.find(e=>t>=e.start&&t<e.end);
  if(!ev){if(_scFac>0){const r=_scrimRect||fallbackRect();paintScrim(r.y0,r.Hh,_scFac);}return;} // in a gap / pre-roll: keep the scrim, no text
  {var _fw=ev.lines.reduce((a,l)=>a.concat(l),[]); _capRange=_fw.length?[_fw[0].start,_fw[_fw.length-1].end]:[ev.start,ev.end];}
  if(ev.fonts){const F=ev.fonts, bare=f=>String(f).replace(/\.(ttf|otf|ttc)$/i,""), reg=f=>{if(typeof registerServerFont==="function")registerServerFont(f);};   /* 🔤 2.22.14: the render's fonts for this text (Cyrillic in Poppins…) */
    s={...s}; if(F.base){reg(F.base); s.fontFamily=bare(F.base);} if(F.kl){reg(F.kl); s.karaokeFont=F.kl;}
    if(F.acc){if(F.acc.a1){reg(F.acc.a1); s.accFont=F.acc.a1;} if(s.accentsX)s.accentsX=s.accentsX.map(x=>(x&&F.acc[x.id])?(reg(F.acc[x.id]),{...x,accFont:F.acc[x.id]}):x);}}
  if(ev.title)s={...s,karaokeOn:false,kpOn:false,animType:s.animType==="apple"||s.animType==="typing"?s.animType:"none"};   // ▤ 2.20: a caption marked as a title: all of it at once, nothing word by word (= engine _title_style)
  if(ev.lyric){drawLyric(ev,t,s,W,H,(typeof video!=="undefined"&&video&&videoLoaded&&!video.paused),events);return;}   // 🎵 Lyrics: placed by the server   // whole caption phrase range → highlight the full phrase, not one word
  if(ev.chat&&s.plateOn&&s.plateShape==="bubble"){const q=drawChat(ev,t,s,W,H,ctx,_playNow());   // 💬 2.34.0: a message bubble (29_chat.js)
    const cd=$("capDrag"); if(cd){cd.style.top=(Math.max(0,q.top-20)/H*100)+"%"; cd.style.height=((Math.min(H,q.bot+20)-Math.max(0,q.top-20))/H*100)+"%"; cd.style.display="block";}
    if(ctx.canvas===canvas)_capHit={t,pos:q.pos}; return;}
  // ✦ accent words: own font / size / case — same baseline and line as the caption (= engine)
  // several accents: word.accent = true / "a1" → the main one (s.acc*), "a2"… → s.accentsX (same field names)
  const AXS={a1:s}; (s.accentsX||[]).forEach(x=>{if(x&&x.id&&x.id!=="a1")AXS[x.id]={...s,...x};});
  /* ▬ 2.22 karaoke by LINE: the spoken line in its own font + karaoke colour, drawn as an accent «_kl» (= engine) */
  let KL=null; if(s.karaokeOn&&s.karaokeScope==="line"&&!ev.title){let n=0; for(const l of ev.lines){if(ev.active>=n&&ev.active<n+l.length)KL=new Set(l); n+=l.length;}
    AXS._kl={...s,...ACC_DEF,accentColor:s.karaokeColor,accFont:s.karaokeFont||"",accColorOn:true,accMotion:"",accMotion2:"",accUlOn:false};}
  const AK=w=>!w.accent?((KL&&KL.has(w))?"_kl":null):((w.accent===true||!AXS[w.accent])?"a1":w.accent);
  const AC=k=>AXS[k]||s;
  const aFam=k=>{const a=AC(k);return a.accFont?a.accFont.replace(/\.(ttf|otf|ttc)$/i,""):s.fontFamily;};
  const aSc=k=>Math.max(0.3,Math.min(3,(+AC(k).accScale||100)/100));
  const aCase=(w,k,o)=>{const c=AC(k).accCase;return c==="uppercase"?w.toUpperCase():(c==="lowercase"?w.toLowerCase():(c==="typed"?((o&&o.otext)||w):w));};   /* 2.21: typed = Aa, as typed (= engine) */
  const lines=ev.lines.map(l=>l.map(w=>{const d=applyCase(w.text,s.textCase), k=AK(w);return {...w,ak:k,disp:k?aCase(d,k,w):d};}));
  let fs=s.fontSize*scale;
  const bFont=()=>`${fs}px "${s.fontFamily}"`, aFont=k=>`${Math.max(8,Math.floor(fs*aSc(k)))}px "${aFam(k)}"`;
  const fs0=s.fontSize*scale;
  const aTrk=k=>(+AC(k).accTracking||0)*scale*(fs/fs0);   // ✦ letter spacing after every letter (engine: tracking), shrinks with the caption
  const wW=w=>{ctx.font=w.ak?aFont(w.ak):bFont();const x=ctx.measureText(w.disp).width+(w.ak?aTrk(w.ak)*w.disp.length:0);ctx.font=bFont();return x;};
  // text with letter spacing — one glyph at a time, like the engine's _ttext
  const tTxt=(fn,txt,x,y,tr)=>{if(!tr){ctx[fn](txt,x,y);return;} for(const ch of txt){ctx[fn](ch,x,y); x+=ctx.measureText(ch).width+tr;}};
  ctx.font=bFont();
  // shrink-to-fit: a caption line ALWAYS stays within the safe frame width (= engine, 2.22.3: no 55 % floor, manual layouts too)
  {const SAFE=W*0.92,sw=ctx.measureText(" ").width;
   const mw=Math.max(0,...lines.map(l=>l.reduce((a,w)=>a+wW(w),0)+(l.length-1)*sw));
   if(mw>SAFE&&mw>0){fs=Math.max(8,Math.floor(fs*(SAFE/mw)));ctx.font=bFont();}}
  ctx.textBaseline="alphabetic";
  /* 2.31.0: the metrics of THIS caption's font: a title kept those of the panel's font once you left it, its lines sat apart from the render */
  const mkey=(fontFileOf(s.fontFamily))+"|"+Math.round(fs);
  const em=fontMetricsCache[mkey];
  let lineH;
  if(em&&em.ascent!=null){lineH=em.ascent+em.descent;}                 // match engine exactly
  else{const _m=ctx.measureText("Ag");lineH=(_m.fontBoundingBoxAscent!=null)?(_m.fontBoundingBoxAscent+_m.fontBoundingBoxDescent):fs*1.18;
       if(!em)fetchMetrics(mkey,(fontFileOf(s.fontFamily)),Math.round(fs));}
  const asc=(em&&em.ascent!=null)?em.ascent:fs*0.8;   // baseline offset to match engine glyph placement
  const AASC={};
  const aascOf=k=>{if(AASC[k]!=null)return AASC[k]; const sz=Math.max(8,Math.floor(fs*aSc(k))), file=(AC(k).accFont||fontFileOf(s.fontFamily)), mk=file+"|"+sz;
    const m=fontMetricsCache[mk]; if(!m)fetchMetrics(mk,file,sz); return (AASC[k]=(m&&m.ascent!=null)?m.ascent:asc*aSc(k));};
  const lineSp=s.lineSpacing*scale;
  // ✦ an accent's line spacing: extra room above & below its line (engine: line_gap)
  const lgOf=l=>{let g=0; l.forEach(w=>{if(w.ak){const v=(+AC(w.ak).accLineGap||0)*scale; if(Math.abs(v)>Math.abs(g))g=v;}}); return g;};
  const LG=lines.map(lgOf), LT=[]; {let yy=0; for(let i=0;i<lines.length;i++){if(i){const a=LG[i-1],b=LG[i]; yy+=lineH+lineSp+(Math.abs(a)>=Math.abs(b)?a:b);} LT.push(yy);}}
  const totalH=lines.length?LT[lines.length-1]+lineH:0;
  let startY=(H-s.marginBottom*(H/1920))-totalH/2;
  if(ev.title)startY=totalH<H*0.88?Math.max(H*0.06,Math.min(startY,H*0.94-totalH)):(H-totalH)/2;   // ▤ a tall title stays inside the frame (= engine)   // = engine: Bottom margin is in 1920-tall units (a 16:9 / 1:1 full-width caption sat lower in the render than in the preview)
  const spaceW=ctx.measureText(" ").width;
  let gi=0;const lw=lines.map(l=>l.reduce((a,w)=>a+wW(w),0)+(l.length-1)*spaceW);
  const LX=lw.map(w=>s.textAlign==="left"?W*TEXT_LEFT:W/2-w/2);   // ⇤ 2.32.0 (= engine line_x)
  const pos=[];let y=startY;
  for(let li=0;li<lines.length;li++){y=startY+LT[li]; let x=LX[li];for(const w of lines[li]){const ww=wW(w);
    const _A=w.ak?AC(w.ak):{}; let _fxk=(w.fx!=null)?w.fx:(w.ak?(_A.accMotion||""):""), _fx2=(w.fx2!=null)?w.fx2:(w.ak?(_A.accMotion2||""):""); if(LYR_LOOK.includes(_fxk)&&!_fx2){_fx2=_fxk;_fxk="";}
    const _fxa=(w.fxa!=null)?+w.fxa:(w.ak?((+_A.accMotionAmt||100)/100):1);
    const _fxs=(w.fxs!=null)?+w.fxs:(w.ak?((+_A.accMotionSpeed||100)/100):1), _fxf=(w.fxf!=null)?+w.fxf:(w.ak?(+_A.accMotionFps||0):0), _fxo=(w.fxo!=null)?!!w.fxo:(w.ak?_A.accMotionLoop===false:false);
    pos.push({own:(w.fx!=null||w.fx2!=null),fxc:w.fxc||null,li,x,y:w.ak?y+(asc-aascOf(w.ak)):y,disp:w.disp,active:gi===ev.active,accent:!!w.ak,ak:w.ak,trk:w.ak?aTrk(w.ak):0,paint:w.paint||null,wide:ww,start:w.start,fx:LYR_MOVE.includes(_fxk)?_fxk:"",fx2:LYR_LOOK.includes(_fx2)?_fx2:"",fxa:_fxa,fxs:_fxs,fxf:_fxf,fxo:_fxo});x+=ww+spaceW;gi++;}}
  // 2.25.2: an accent phrase moves as one, from the moment it is said (= engine _fx_t0); not said yet → still
  {let rk=null,rt=0,rl=-1; for(const p of pos){const own=p.accent&&p.ak&&!p.own; if(own&&p.ak===rk&&p.li===rl)p.t0=rt; else {rk=own?p.ak:null; rt=+p.start||0; rl=p.li; p.t0=rt;}}}
  if(ctx.canvas===canvas)_capHit={t,pos:pos.map(p=>({li:p.li,x:p.x,y:p.y,w:p.wide,h:lineH,start:p.start}))};   // ✦ 2.20: right-click a word on the frame = its accent
  /* ▰ torn labels: line by line, each turned round its middle: this function draws one line per pass (= engine _tape) */
  const TAPE=s.plateOn&&s.plateShape==="tape", TP=TAPE?_tapePass:null; if(TP!=null)pos.splice(0,pos.length,...pos.filter(p=>p.li===TP));
  const posM=pos.filter(p=>p.fx2==="marker"), posB=pos.filter(p=>!p.accent), posA=pos.filter(p=>p.accent);   // 🖍 a Marker word is drawn as usual, the stripe passes over it at the end
  // ✦ a moving word: letter by letter on its baseline, each letter moved / scaled (= engine subtitles._wtext)
  const FXT=(fn,p,xx,yb,tr)=>{tr=tr||0; if(t<(p.t0!=null?p.t0:+p.start||0)-1e-4)p={...p,fx:"",fx2:""}; const tau=lyrFxTau(t-(p.t0!=null?p.t0:+p.start||0),p.fxs,p.fxf), kp=p.fx2==="pulse"?lyrFxPulse(p.fxa,tau,!!p.fxo):1, fa=p.fx2==="flicker"?lyrFxFlicker(p.fxa,tau,!!p.fxo):1;
    if(fa<0.999){ctx.save(); ctx.globalAlpha*=fa; FXT(fn,{...p,fx2:""},xx,yb,tr); ctx.restore(); return;}   // 💡 every pass of this word fades the same (= engine)
    if(!LYR_MOVE.includes(p.fx)&&Math.abs(kp-1)<0.002){if(!tr){ctx[fn](p.disp,xx,yb);return;} for(const ch of p.disp){ctx[fn](ch,xx,yb); xx+=ctx.measureText(ch).width+tr;} return;}
    const f0=ctx.font, m=/^([\d.]+)px (.*)$/.exec(f0), sz=m?+m[1]:fs, fam=m?m[2]:'"'+s.fontFamily+'"', ch=[...p.disp];
    const ks=ch.map((_,i)=>{const d=LYR_MOVE.includes(p.fx)?lyrFxChar(p.fx,p.fxa,tau,i,!!p.fxo):{dx:0,dy:0,k:1}; return {dx:d.dx,dy:d.dy,k:d.k*kp};}), fnt=k=>(Math.abs(k-1)<0.01?sz:Math.round(sz*k*50)/50)+"px "+fam;
    const bw=ch.reduce((a,c)=>a+ctx.measureText(c).width,0); let nw=0; ch.forEach((c,i)=>{ctx.font=fnt(ks[i].k); nw+=ctx.measureText(c).width;});
    xx-=(nw-bw)/2; ch.forEach((c,i)=>{ctx.font=fnt(ks[i].k); ctx[fn](c,xx+ks[i].dx*sz,yb+ks[i].dy*sz); xx+=ctx.measureText(c).width+tr;}); ctx.font=f0;};
  const PAL=Object.fromEntries((s.charsOn===false?[]:(s.palette||[])).map(q=>[q.id,q]));   // 🎨 the video palette
  const boff=(s.boxOffsetY||0)*scale;
  // --- Animated captions (BETA, preview only): each word eases in around its own spoken time ---
  // SAFETY: animation ONLY runs while the video is actually PLAYING. Paused / scrubbing / exact /
  // at rest → captions are always fully visible. And a word with an unknown/invalid timecode is
  // never hidden. So animation can never make captions "disappear".
  const _playing=(typeof video!=="undefined" && video && videoLoaded && !video.paused);
  const animType=(_playing && s.animType && s.animType!=="none") ? ({slam:"pop",slide:"rise",marker:"pop",letters:"type",trail:"rise",stack:"rise",blur:"rise",lockup:"pop",wipe:"rise",reflect:"rise",...(TAPE?{typing:"type"}:{})}[s.animType]||s.animType) : "none";   // Lyrics moves → nearest classic one
  /* ⌨ 2.36.0: only the letters typed so far; the places stay those of the whole caption (= engine) */
  const TY=animType==="typing"?typedOf(events,ev,s,t):null;
  if(TY)pos.forEach((p,i)=>{p._n=TY.n[i]||0; if(p._n<p.disp.length){p.disp=p.disp.slice(0,p._n); ctx.font=p.ak?aFont(p.ak):bFont(); p.wide=ctx.measureText(p.disp).width+(p.trk||0)*p._n; ctx.font=bFont();}});
  const animDur=Math.max(0.05,+s.animSpeed||0.25);
  const _eOutCubic=x=>1-Math.pow(1-x,3);
  const _eOutBack=x=>{const c1=1.70158,c3=c1+1;return 1+c3*Math.pow(x-1,3)+c1*Math.pow(x-1,2);};
  /* 2.27.0 · Apple style (= engine apple_state): a word floats up from below with a soft fade when it is said; a title sends them one after another */
  const APL=animType==="apple"?appleSpan(events,ev,pos.map(p=>+p.start),+s.animSpeed||0.25,!!ev.title):null, aFps=+s.animFps||0;
  const appleAt=i=>{let T=t-APL.cs; if(aFps>0)T=(Math.floor(T*aFps+1e-6)+1)/aFps; const u=1-Math.pow(1-Math.max(0,Math.min(1,(T-APL.t0[i])/APL.d)),5);
    const K=Math.max(0,Math.min(2,s.animStrength==null||s.animStrength===""?1:+s.animStrength)); return {a:Math.min(1,u*1.08),sc:1,dy:(1-u)*0.62*K*s.fontSize*scale};};
  function animAt(p){
    if(APL)return appleAt(pos.indexOf(p));
    if(TY)return{a:p._n>0?1:0,sc:1,dy:0};
    if(animType==="none")return{a:1,sc:1,dy:0};
    const ws=(typeof p.start==="number"&&isFinite(p.start))?p.start:null;
    if(ws===null)return{a:1,sc:1,dy:0};                  // unknown timing → always visible
    if(animType==="type"){const w0=TAPE?+((lines[p.li]||[])[0]||{}).start:ws; return{a:(t>=(isFinite(w0)?w0:ws))?1:0,sc:1,dy:0};}   // ▰ a label comes whole, with its first word
    const _wd=Math.min(animDur,(ev&&+ev.afit)||99); let prog=Math.max(0,Math.min(1,(t-ws)/_wd));
    if(aFps>0&&t>=ws){const n=Math.max(1,Math.round(_wd*aFps)); prog=Math.min(1,(Math.floor(prog*n+1e-6)+1)/n);}   // 2.27.0 Frame rate, stepped like the render
    // 2.24.4: one length per caption (engine _anim_fit)
    if(!isFinite(prog))return{a:1,sc:1,dy:0};
    const K=Math.max(0,Math.min(2,s.animStrength==null||s.animStrength===""?1:+s.animStrength));   /* 2.22.13: Word strength (= engine anim_word_state) */
    if(animType==="rise")return{a:prog,sc:1,dy:(1-_eOutCubic(prog))*22*scale*K};
    if(animType==="pulse")return p.active?{a:1,sc:1+0.22*K*Math.sin(Math.PI*prog),dy:0}:{a:1,sc:1,dy:0};
    return{a:prog,sc:1-0.45*K*(1-_eOutBack(prog)),dy:0};   // pop (scale-in with slight overshoot)
  }
  function awrap(p,fn){const st=animAt(p);if(st.a<=0)return;
    if(st.a===1&&st.sc===1&&st.dy===0){fn();return;}    // static word → draw directly (no overhead)
    ctx.save();ctx.globalAlpha*=st.a;
    if(st.sc!==1||st.dy!==0){const cx=p.x+p.wide/2,cy=p.y+asc;ctx.translate(cx,cy+st.dy);ctx.scale(st.sc,st.sc);ctx.translate(-cx,-cy);}
    fn();ctx.restore();}
  // #3 — park the invisible drag-band over the caption text so you can grab & move it vertically
  {const _cd=$("capDrag");if(_cd){const _pad=lineH*0.4;
    const _top=Math.max(0,startY-_pad),_bot=Math.min(H,startY+totalH+_pad);
    _cd.style.top=(_top/H*100)+"%";_cd.style.height=(Math.max(0,_bot-_top)/H*100)+"%";_cd.style.display="block";}}
  if(TP==null&&s.scrimOn){const pad=40*scale,f=Math.max(1,(s.scrimFeather||70)*scale);
    const y0=startY-pad-boff-f,y1=startY+totalH+pad-boff+f,Hh=Math.max(1,y1-y0);
    _scrimRect={y0,Hh};                 // remember geometry so gaps/pre-roll can keep the band in place
    paintScrim(y0,Hh,_scFac);}          // opacity follows the window fade (in before 1st caption, out after last)
  if(TAPE&&TP==null){const _cur=typeof _capHit!=="undefined"?_capHit:null; for(let i=0;i<lines.length;i++){const f=fs, xc=LX[i]+lw[i]/2, yc=startY+LT[i]+asc-.35*f-boff;
      ctx.save(); if(_playing&&(ev.soft||(s.animIn&&s.animIn!=="none")||(s.animOut&&s.animOut!=="none"))){const io=capIO(t,events,ev,s,+s.animFps||0), cy=startY+totalH/2-boff+io.dy; ctx.globalAlpha*=io.a; ctx.translate(W/2,cy); ctx.scale(io.sc,io.sc); ctx.translate(-W/2,-(startY+totalH/2-boff));}
      ctx.translate(xc,yc); ctx.rotate(TAPE_ROT[i%TAPE_ROT.length]*Math.PI/180); ctx.translate(-xc,-yc); _tapePass=i; try{drawCaptions(t,dur,ctx,W,H);}finally{_tapePass=null;} ctx.restore();} if(_cur)_capHit=_cur; return;}
  ctx.save();   // 🎬 caption In / Out: the whole caption (plate too), restored at the end of render()
  if(TP==null&&_playing&&(ev.soft||(s.animIn&&s.animIn!=="none")||(s.animOut&&s.animOut!=="none"))){
    const io=capIO(t,events,ev,s,+s.animFps||0), cy=startY+totalH/2-boff+io.dy;
    if(io.a<1||io.sc!==1||io.dy!==0){ctx.globalAlpha*=io.a; ctx.translate(W/2,cy); ctx.scale(io.sc,io.sc); ctx.translate(-W/2,-(startY+totalH/2-boff));}}
  const capGrad=()=>{const top=startY-boff,bot=startY+totalH-boff;
    const g=(s.gradDir==="horizontal")?ctx.createLinearGradient(0,0,W,0):(s.gradDir==="diag")?ctx.createLinearGradient(0,top,W,bot):ctx.createLinearGradient(0,top,0,bot);
    g.addColorStop(0,s.gradC0||"#ff5a2c");g.addColorStop(1,s.gradC1||"#ffd400");return g;};
  const pshadow=()=>{if(s.plateShadowOn){ctx.shadowColor=rgba(s.pshColor,255);ctx.shadowBlur=s.pshBlur*scale;ctx.shadowOffsetX=s.pshX*scale;ctx.shadowOffsetY=s.pshY*scale;}};
  const aw2=(p,fn)=>APL?awrap(p,fn):fn();   // Apple style: a word’s own plate / underline / glow / stripe travels with it
  if(s.plateOn){ctx.save();if(APL&&ev.title&&pos.length)ctx.globalAlpha*=appleAt(0).a;pshadow();ctx.fillStyle=s.gradPlate?capGrad():rgba(s.plateColor,s.plateAlpha);const px=s.platePadX*scale,py=s.platePadY*scale,rad=s.plateRadius*scale;
    // 2.25.6: while words are still to come (typewriter / pop / rise), the plate covers only the words on screen (= engine)
    const VIS={}; let hid=false; for(const p of pos){if((APL&&ev.title)||animAt(p).a>0){const v=VIS[p.li]||(VIS[p.li]=[p.x,p.x+p.wide]); v[0]=Math.min(v[0],p.x); v[1]=Math.max(v[1],p.x+p.wide);} else hid=true;}
    const VK=Object.keys(VIS).map(Number).sort((a,b)=>a-b);
    if((s.plateShape&&s.plateShape!=="rect")||(s.platePart&&s.platePart!=="all")){   // ▬ 2.31.0: a title's band (= engine _draw_bands)
      const sec=lines.map(l=>l.length>0&&l.every(w=>w.ak&&w.ak!=="_kl")), any=sec.some(Boolean), B=[]; if(s.plateShape!=="tape")ctx.shadowColor="transparent";
      lines.forEach((l,i)=>{if(!l.length||(TAPE&&(i!==TP||!VIS[i]))||(any&&s.platePart==="first"&&sec[i])||(any&&s.platePart==="second"&&!sec[i]))return;
        ctx.font=sec[i]?aFont(l[0].ak):bFont(); const base=startY+LT[i]+asc-boff, hh=ctx.measureText("H").actualBoundingBoxAscent||fs*.7, low=l.some(w=>/[gjpqy]/.test(w.disp))?(ctx.measureText("gp").actualBoundingBoxDescent||0):0;
        const k=TAPE&&sec[i]?Math.max(8,Math.floor(fs*aSc(l[0].ak)))/fs:1, r=TAPE?[LX[i]-px*k,base-hh-py*k,LX[i]+lw[i]+px*k,base+py*k,i]:[LX[i]-px,base-hh-py,LX[i]+lw[i]+px,base+low*.75+py,i], q=B[B.length-1];
        if(q&&s.plateShape!=="slant"&&!TAPE&&q[4]===i-1)B[B.length-1]=[Math.min(q[0],r[0]),q[1],Math.max(q[2],r[2]),r[3],i]; else B.push(r);});
      ctx.font=bFont();
      for(const [x0,y0,x1,y1] of B){if(s.plateShape==="soft"){const g=ctx.createLinearGradient(x0,0,x1,0); SOFT_BAND.forEach(([p,v])=>g.addColorStop(p,rgba(s.plateColor,s.plateAlpha*v))); ctx.fillStyle=g; ctx.fillRect(x0,y0,x1-x0,y1-y0);}
        else if(TAPE){const [a,b]=tapeEdge(TP), n=a.length-1, w=x1-x0, h=y1-y0, e=Math.min(15,h*.12); if(lines.length>1&&(any?sec[TP]:TP===lines.length-1))ctx.fillStyle=rgba(s.plateColor2||"#e2332a",s.plateAlpha);
          ctx.beginPath(); b.forEach((v,j)=>ctx[j?"lineTo":"moveTo"](x1-v*e,y0+h*j/n)); for(let j=n;j>=0;j--)ctx.lineTo(x0+a[j]*e,y0+h*j/n); ctx.closePath(); ctx.fill();}
        else if(s.plateShape==="slant"){const k=Math.min((x1-x0)/3,(y1-y0)*.24); ctx.beginPath(); ctx.moveTo(x0+k,y0); ctx.lineTo(x1,y0); ctx.lineTo(x1-k,y1); ctx.lineTo(x0,y1); ctx.closePath(); ctx.fill();}
        else{rr(x0,y0,x1-x0,y1-y0,rad); ctx.fill();}}}
    else if(s.plateFull){rr(0,startY-py-boff,W,totalH+py*2,0);ctx.fill();}
    else if(s.plateLine&&hid){for(const li of VK){const ly=startY+LT[li]-boff, v=VIS[li]; rr(v[0]-px,ly-py,v[1]-v[0]+px*2,lineH+py*2,rad);ctx.fill();}}
    else if(s.plateLine){for(let li=0;li<lines.length;li++){const ly=startY+LT[li]-boff;rr(LX[li]-px,ly-py,lw[li]+px*2,lineH+py*2,rad);ctx.fill();}}
    else if(hid){if(VK.length){const x0=Math.min(...VK.map(k=>VIS[k][0])), x1=Math.max(...VK.map(k=>VIS[k][1])), y0=startY+LT[VK[0]]-boff, y1=startY+LT[VK[VK.length-1]]-boff+lineH;
      rr(x0-px,y0-py,x1-x0+px*2,y1-y0+py*2,rad);ctx.fill();}}
    else{const m=Math.max(...lw,0);rr(Math.min(...LX)-px,startY-py-boff,m+px*2,totalH+py*2,rad);ctx.fill();}
    ctx.restore();}
  if(s.kpOn){ctx.save();pshadow();
    for(const p of posB)if(p.active)aw2(p,()=>{const m=ctx.measureText(p.disp);const ga=(m.actualBoundingBoxAscent!=null)?m.actualBoundingBoxAscent:asc;const gd=(m.actualBoundingBoxDescent!=null)?m.actualBoundingBoxDescent:0;const top=(p.y+asc)-ga;const h=ga+gd;ctx.fillStyle=s.gradPlate?capGrad():rgba(s.kpColor,255);rr(p.x-s.kpPadX*scale,top-s.kpPadY*scale-boff,p.wide+s.kpPadX*2*scale,h+s.kpPadY*2*scale,s.kpRadius*scale);ctx.fill();});
    ctx.restore();}
  for(const p of posA){const a=AC(p.ak); if(!a.accUlOn)continue;   // ＿ underline (= engine): a flat bar under the baseline, before the glyphs
    const th=(+a.accUlTh||8)*scale, yb=p.y+aascOf(p.ak)-boff+(+a.accUlOff||0)*scale, col=a.accUlSame===false?(a.accUlColor||"#ffffff"):(a.accColorOn===false?s.textColor:(a.accentColor||"#ff5a2c"));
    aw2(p,()=>{ctx.save(); ctx.fillStyle=rgba(col,255); rr(p.x,yb,p.wide,th,th>=2?th/2:0); ctx.fill(); ctx.restore();});}
  for(const p of posA){const a=AC(p.ak); if(!a.accPlateOn)continue; const aasc=aascOf(p.ak);
    ctx.save();ctx.font=aFont(p.ak);ctx.fillStyle=rgba(a.accPlateColor||"#ffffff",255);
    const m=ctx.measureText(p.disp);const ga=(m.actualBoundingBoxAscent!=null)?m.actualBoundingBoxAscent:aasc;const gd=(m.actualBoundingBoxDescent!=null)?m.actualBoundingBoxDescent:0;
    const top=(p.y+aasc)-ga, xr=a.accItalic?ga*ACCENT_ITALIC*0.5:0;
    aw2(p,()=>{rr(p.x-a.accPlatePadX*scale,top-a.accPlatePadY*scale-boff,p.wide+xr+a.accPlatePadX*2*scale,ga+gd+a.accPlatePadY*2*scale,a.accPlateRadius*scale);ctx.fill();});
    ctx.font=bFont();ctx.restore();}
  for(const p of pos){if(p.fx2!=="glow"||t<(p.t0!=null?p.t0:+p.start||0)-1e-4)continue; const g=lyrFxGlow(p.fxa,lyrFxTau(t-(p.t0!=null?p.t0:+p.start||0),p.fxs,p.fxf),!!p.fxo); if(g<=0.01)continue;   // ✨ glow under the words (= engine)
    ctx.save(); ctx.font=p.ak?aFont(p.ak):bFont(); ctx.shadowColor=rgba(s.textColor,Math.round(255*Math.min(1,0.7*g))); ctx.shadowBlur=(p.ak?Math.floor(fs*aSc(p.ak)):fs)*0.18*Math.max(0.3,g); ctx.fillStyle=rgba(s.textColor,255);
    aw2(p,()=>FXT("fillText",{...p,fx2:""},p.x,p.y+(p.ak?aascOf(p.ak):asc),p.trk)); ctx.restore();}
  if(s.shadowOn&&s.shadow2On){ctx.save();ctx.shadowColor=rgba(s.sh2Color,255);ctx.shadowBlur=s.sh2Blur*scale;ctx.shadowOffsetX=s.sh2X*scale;ctx.shadowOffsetY=s.sh2Y*scale;ctx.fillStyle=rgba(s.sh2Color,255);for(const p of posB)awrap(p,()=>FXT("fillText",p,p.x,p.y+asc));ctx.restore();}   // #11 second word shadow — gated by the master Shadow toggle, drawn UNDER the first
  if(s.shadowOn){ctx.save();ctx.shadowColor=rgba(s.shColor,255);ctx.shadowBlur=s.shBlur*scale;ctx.shadowOffsetX=s.shX*scale;ctx.shadowOffsetY=s.shY*scale;ctx.fillStyle=rgba(s.shColor,255);for(const p of posB)awrap(p,()=>FXT("fillText",p,p.x,p.y+asc));ctx.restore();}   // word shadow — over the plate too
  if(s.strokeOn!==false){
    if(s.strokeOuterW>0){ctx.lineJoin="round";ctx.strokeStyle=rgba(s.strokeOuterColor,255);ctx.lineWidth=s.strokeOuterW*2*scale;for(const p of posB)awrap(p,()=>FXT("strokeText",p,p.x,p.y+asc));}
    if(s.strokeW>0){ctx.lineJoin="round";ctx.lineWidth=s.strokeW*2*scale;for(const p of posB){const pp=p.paint&&PAL[p.paint];ctx.strokeStyle=rgba((pp&&pp.stroke)||s.strokeColor,255);awrap(p,()=>FXT("strokeText",p,p.x,p.y+asc));}}
  }
  for(const p of posB){const pp=p.paint&&PAL[p.paint];
    ctx.fillStyle=((s.gradText&&!pp)||(s.gradActive&&p.active))?capGrad():((s.karaokeOn&&p.active)?rgba(s.karaokeColor,255):rgba((pp&&pp.color)||(s.line2On&&p.li>0?(s.line2Color||"#ffd08a"):s.textColor),255));awrap(p,()=>FXT("fillText",p,p.x,p.y+asc));}
  if(posA.length){   // ✦ accent pass: own stroke / shadow / colour / italic; karaoke never repaints it
    const so=(s.strokeOn!==false)?s.strokeOuterW:0, si=(s.strokeOn!==false)?s.strokeW:0;
    for(const p of posA){const a=AC(p.ak), aasc=aascOf(p.ak);
      const stOuter=a.accStroke==="inherit"?so:0, stInner=a.accStroke==="inherit"?si:(a.accStroke==="own"?+a.accStrokeW:0);
      const stInC=a.accStroke==="own"?a.accStrokeColor:s.strokeColor;
      const shs=a.accShadow==="inherit"?[...(s.shadowOn&&s.shadow2On?[[s.sh2X,s.sh2Y,s.sh2Blur,s.sh2Color]]:[]),...(s.shadowOn?[[s.shX,s.shY,s.shBlur,s.shColor]]:[])]
        :(a.accShadow==="own"?[[+a.accShX,+a.accShY,+a.accShBlur,a.accShColor]]:[]);
      ctx.font=aFont(p.ak);
      ctx.save();
      if(a.accItalic){const yb=p.y+aasc, k=ACCENT_ITALIC; ctx.transform(1,0,-k,1,k*yb,0);}
      for(const [x,y2,b,c] of shs){ctx.save();ctx.shadowColor=rgba(c,255);ctx.shadowBlur=b*scale;ctx.shadowOffsetX=x*scale;ctx.shadowOffsetY=y2*scale;ctx.fillStyle=rgba(c,255);
        awrap(p,()=>FXT("fillText",p,p.x,p.y+aasc,p.trk));ctx.restore();}
      if(stOuter>0){ctx.lineJoin="round";ctx.strokeStyle=rgba(s.strokeOuterColor,255);ctx.lineWidth=stOuter*2*scale;awrap(p,()=>FXT("strokeText",p,p.x,p.y+aasc,p.trk));}
      if(stInner>0){ctx.lineJoin="round";ctx.strokeStyle=rgba(stInC,255);ctx.lineWidth=stInner*2*scale;awrap(p,()=>FXT("strokeText",p,p.x,p.y+aasc,p.trk));}
      ctx.fillStyle=(a.accColorOn===false)?(s.gradText?capGrad():rgba(s.textColor,255)):(a.accGrad?capGrad():rgba(a.accentColor||"#ff5a2c",255)); awrap(p,()=>FXT("fillText",p,p.x,p.y+aasc,p.trk));
      ctx.restore();}
    ctx.font=bFont();}
  {let R=null; const done=()=>{if(!R)return; const p=R.last, A=p.ak?AC(p.ak):{}, st=animAt(p); if(t>=R.t0-1e-4&&st.a>0)drawCircleFx(ctx,circlePts(R.x0,R.x1,R.base,R.sz,R.x1-R.x0>lw[p.li]-2),fxCircle((t-R.t0)*Math.max(.05,p.fxs,ev.cap_end!=null?.7/Math.max(.12,(+ev.cap_end-R.t0)*.7):0)),Math.max(2,R.sz*.05),/^#?[0-9a-f]{6}$/i.test(p.fxc||"")?p.fxc:(A.accPen||"#ffe14d")); R=null;};   // ◯ the pen (= engine circle_runs)
    pos.forEach((p,i)=>{if(p.fx2!=="circle"){done(); return;} const sz=p.ak?Math.max(8,Math.floor(fs*aSc(p.ak))):fs; if(R&&(R.last.ak!==p.ak||R.last.li!==p.li))done(); if(!R)R={x0:p.x,base:startY+LT[p.li]+asc-boff,sz,t0:0}; R.x1=p.x+p.wide; R.last=p; R.t0=ev.title?+ev.start+.3:Math.max(R.t0,+p.start||0);}); done();}
  for(const p of posM){   // 🖍 Marker: a stripe in the word's colour passes OVER the word after it starts; dark ink on it (= engine _draw_marker)
    if(t<(p.t0!=null?p.t0:+p.start||0)-1e-4)continue; const mf=lyrFxMarker(lyrFxTau(t-(p.t0!=null?p.t0:+p.start||0),p.fxs,p.fxf)); if(mf<=0.002)continue;
    const a=p.ak?AC(p.ak):null, pp=p.paint&&PAL[p.paint], base=p.y+(p.ak?aascOf(p.ak):asc)-boff;
    const col=a?(a.accColorOn===false?s.textColor:(a.accentColor||"#ff5a2c")):((s.karaokeOn&&p.active)?s.karaokeColor:((pp&&pp.color)||s.textColor));
    ctx.save(); ctx.font=p.ak?aFont(p.ak):bFont(); const m=ctx.measureText("Hx"), _fsz=parseFloat(ctx.font)||fs, ga=m.actualBoundingBoxAscent||fs*0.75, gd=Math.max(0,m.actualBoundingBoxDescent||0)+0.06*_fsz;   /* 2.22.11 = engine: one band per font / size */
    const wl=ctx.measureText(p.disp).width+(p.trk||0)*Math.max(0,p.disp.length-1), px=12*scale, py=4*scale, w2=(wl+2*px)*mf;
    const _h=String(col||"#ffffff").replace("#",""), MC=markerCols([parseInt(_h.slice(0,2),16)||0,parseInt(_h.slice(2,4),16)||0,parseInt(_h.slice(4,6),16)||0,255],p.fxc);   /* 2.22.6 = engine */
    let _w2=w2; {const k=pos.indexOf(p), nq=pos[k+1]; if(mf>=1&&nq&&nq.fx2==="marker"&&nq.li===p.li&&nq.ak===p.ak){const _hq=String((nq.ak?(AC(nq.ak).accColorOn===false?s.textColor:(AC(nq.ak).accentColor||"#ff5a2c")):((s.karaokeOn&&nq.active)?s.karaokeColor:((nq.paint&&PAL[nq.paint]&&PAL[nq.paint].color)||s.textColor)))||"#ffffff").replace("#",""), MQ=markerCols([parseInt(_hq.slice(0,2),16)||0,parseInt(_hq.slice(2,4),16)||0,parseInt(_hq.slice(4,6),16)||0,255],nq.fxc);
      if(String(MQ[0])===String(MC[0]))_w2=Math.max(w2,(nq.x-px+2*Math.min(6*scale,99))-(p.x-px));}}
    if(_w2>1){ctx.fillStyle="rgba("+MC[0].slice(0,3).join(",")+",1)"; rr(p.x-px,base-ga-py,_w2,ga+gd+2*py,Math.min(6*scale,_w2/2)); ctx.fill();}
    if(mf<1){ctx.beginPath(); ctx.rect(0,0,p.x+(wl+24*scale)*mf,H); ctx.clip();}
    ctx.fillStyle="rgba("+MC[1].slice(0,3).join(",")+",1)"; FXT("fillText",{...p,fx2:""},p.x,base,p.trk); ctx.restore();}   // the ink moves with the letters
  if(TY&&TY.cur){const p=pos.filter(p=>p._n>0).pop(); if(p){const a=p.ak?AC(p.ak):null, sz=p.ak?Math.max(8,Math.floor(fs*aSc(p.ak))):fs;
    typedCursor(ctx,p.x+p.wide,p.y+(p.ak?aascOf(p.ak):asc),sz,a?(a.accColorOn===false?s.textColor:(a.accentColor||"#ff5a2c")):s.karaokeOn?s.karaokeColor:s.textColor);}}
  ctx.restore();
}
// 2.27.0 · Apple style: when the caption appeared, when each word starts and one word's length (= engine _caption_spans + apple_plan)
function appleSpan(events,ev,starts,speed,title){let i=events.indexOf(ev), a=+ev.start, b=+ev.end; const n=starts.length;
  if(i>=0){const k=_capKey(ev); let q=i; while(q>0&&_capKey(events[q-1])===k&&Math.abs(events[q-1].end-events[q].start)<0.02)q--; a=+events[q].start;
    q=i; while(q<events.length-1&&_capKey(events[q+1])===k&&Math.abs(events[q+1].start-events[q].end)<0.02)q++; b=+events[q].end;}
  const d=Math.max(0.05,speed)*2.9;
  if(title){const f=Math.min(1,Math.max(0.1,(b-a)*0.6)/(Math.max(0,n-1)*0.075+d)); return {cs:a,t0:starts.map((_,j)=>j*0.075*f),d:d*f};}
  const t0=starts.map(x=>Math.max(0,(isFinite(x)?x:a)-a)); return {cs:a,t0,d:Math.min(d,Math.max(0.1,(b-a-Math.max(0,...t0))*0.8))};}
// 🎬 the caption In / Out state at t — mirrors caption_io_state() + _caption_spans() in the engine
const _capKey=e=>e.lines.map(l=>l.map(w=>w.text+"@"+(+w.start).toFixed(2)).join(" ")).join("|");
function capIO(t,events,ev,s,F){
  if(ev.soft&&(s.animOut||"none")==="none")s={...s,animOut:"fade",...((s.animIn||"none")!=="none"?{}:{animIO:.18})};   // ✂ 2.36.0: over a cut the caption fades (= engine)
  let i=events.indexOf(ev); if(i<0)return {a:1,sc:1,dy:0};
  const k=_capKey(ev); let i0=i,i1=i;
  while(i0>0&&_capKey(events[i0-1])===k&&Math.abs(events[i0-1].end-events[i0].start)<0.02)i0--;
  while(i1<events.length-1&&_capKey(events[i1+1])===k&&Math.abs(events[i1+1].start-events[i1].end)<0.02)i1++;
  const cs=+events[i0].start, ce=+events[i1].end, gap=i1>=events.length-1||+events[i1+1].start>ce+0.01;
  const d=Math.max(0.05,Math.min(1,+s.animIO||0.2)), kin=s.animIn||"none", kout=s.animOut||"none";   /* 2.2.44: Out plays back-to-back too (it used to wait for a gap) */
  const eoc=x=>1-Math.pow(1-x,3), eob=x=>{const c1=1.70158,c3=c1+1;return 1+c3*Math.pow(x-1,3)+c1*Math.pow(x-1,2);};
  let a=1,sc=1,dy=0;
  let pin=Math.max(0,Math.min(1,(t-cs)/d)), pout=Math.max(0,Math.min(1,(ce-t)/d));
  if(F>0){const n=Math.max(1,Math.round(d*F)), h=d/n;   // 🎞 stepped like the render: In = the value at the step's end, Out = at its start
    if(t<cs+d)pin=Math.min(1,(Math.floor((t-cs)/h+1e-6)+1)*h/d);
    if(t>ce-d){const lo=ce-d, k=Math.floor((t-lo)/h+1e-6); pout=Math.max(0,Math.min(1,(ce-(lo+k*h))/d));}}
  if(kin!=="none"&&pin<1){a*=kin==="snap"?1:kin==="pop"?pin:eoc(pin); if(kin==="snap")sc*=0.86+0.14*eoc(pin); else if(kin==="pop")sc*=0.7+0.3*eob(pin); else if(kin==="rise")dy+=(1-eoc(pin))*40; else if(kin==="drop")dy-=(1-eoc(pin))*40;}
  if(kout!=="none"&&pout<1){a*=pout; if(kout==="shrink")sc*=0.8+0.2*pout; else if(kout==="sink")dy+=(1-pout)*30;}
  return {a,sc,dy};
}

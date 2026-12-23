// ---------- ☰ 2.7 · several rows at once ----------
// Pick rows (the box on the left, Shift = a range, ⌘A = all) → the panel on the right (19_rowpanel.js) changes them together.
// There is ONE piece of logic: bulkRun(h, change) edits a row. The preview runs it on a copy, Apply runs it on the
// row itself, so what you see is what you get. One Apply = one ⌘Z.
const rowSel=new Set(); let _rowSelLast=null;
function rowSelList(){[...rowSel].forEach(h=>{if(!hooks.includes(h))rowSel.delete(h);}); return hooks.filter(h=>rowSel.has(h));}
function rowSelSet(list){rowSel.clear(); (list||[]).forEach(h=>rowSel.add(h)); rowSelPaint();}
function rowSelClick(i,range){const h=hooks[i]; if(!h)return; const a=_rowSelLast?hooks.indexOf(_rowSelLast):-1;
  if(range&&a>=0&&a!==i){const on=rowSel.has(_rowSelLast)||!rowSel.has(h); hooks.slice(Math.min(a,i),Math.max(a,i)+1).forEach(x=>on?rowSel.add(x):rowSel.delete(x));}
  else if(rowSel.has(h))rowSel.delete(h); else rowSel.add(h);
  _rowSelLast=h; rowSelPaint();}
const bkRowsOn=()=>currentMode==="asm"&&asmView==="rows"&&hooks.length>0;
const bkName=h=>String((h&&(h.name||h.clip))||"row").replace(/\.mp4$/i,"");
const bkLang=h=>String((h&&h.lang)||"en").toLowerCase();
const BK_TABS=[["headline","T","Headline"],["disclaimer","▁","Disclaimer"],["style","Aa","Style"],["music","♪","Music"],["body","▭","Body"],["pack","▣","Packshot"]];
function rowSelPaint(){
  const L=bkRowsOn()?rowSelList():[], n=L.length;
  document.querySelectorAll("#batchStage .rrow").forEach(r=>{const on=rowSel.has(hooks[+r.dataset.ri]); r.classList.toggle("rsel",on); const c=r.querySelector(".rcheck"); if(c)c.setAttribute("aria-checked",on?"true":"false");});
  const all=$("rowSelAll"); if(all)all.textContent=n&&n===hooks.length?"☑ All rows":(n?"☑ "+n+" of "+hooks.length:"☐ Select all");
  rpPaint();}
// one listener: the boxes, «Select all», the language chips
document.addEventListener("click",ev=>{const t=ev.target.closest&&ev.target.closest("[data-rsel],#rowSelAll,[data-rsl]"); if(!t||!bkRowsOn())return; ev.stopPropagation();
  if(t.id==="rowSelAll")rowSelSet(rowSelList().length===hooks.length?[]:hooks); else if(t.dataset.rsl)rowSelSet(hooks.filter(h=>bkLang(h)===t.dataset.rsl)); else rowSelClick(+t.dataset.rsel,ev.shiftKey);},true);
document.addEventListener("mousedown",ev=>{if(ev.shiftKey&&ev.target.closest&&ev.target.closest("[data-rsel]"))ev.preventDefault();});   // no text selection on Shift+click
document.addEventListener("keydown",e=>{if(!bkRowsOn())return; const t=e.target; if(t&&(t.isContentEditable||/^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName)))return;
  if((e.metaKey||e.ctrlKey)&&!e.shiftKey&&!e.altKey&&e.code==="KeyA"){e.preventDefault(); rowSelSet(hooks);}
  else if(e.key==="Escape"&&rowSel.size&&!rowEd&&!$("ctxm")&&!$("pickPop")&&!document.body.classList.contains("libopen"))rowSelSet([]);});
function rowSelBarHTML(){const ls=[...new Set(hooks.map(bkLang))];   // above the rows
  return "<div class='rselbar'><button type='button' id='rowSelAll' title='Select every row (⌘A). Shift+click a box = a range'>☐ Select all</button>"
    +(ls.length>1?ls.map(l=>"<button type='button' class='rchip' data-rsl='"+rqEsc(l)+"' title='Select the rows in this language'>"+rqEsc(l.toUpperCase())+"</button>").join(""):"")+"</div>";}

// ----- what a change does to ONE row (h = the row, or its copy in the preview) -----
const bkDisc=t=>t&&t.preset==="disclaimer";
function bkTitles(h){const {list,on}=titlesForHook(h); return on?cloneTitles(list||[]):[];}   // hidden titles don't come back by themselves
function bkPut(h,list){h.titles=list; h.titlesOn=list.length>0;}
function bkText(t,h,v){const L=bkLang(h); t.texts=Object.assign({},t.texts); t.texts[L]=v; if(!t.texts.en)t.texts.en=v;}
const BULK={
  headline:(h,c)=>{let own=bkTitles(h); if(c.off){bkPut(h,own.filter(bkDisc)); return;}
    const v=c.own&&c.own.has(c.row||h)?c.own.get(c.row||h):c.text; if(!String(v||"").trim())return;
    let t=own.find(x=>!bkDisc(x)); if(!t){t=newTitle(); const look=c.look==="keep"?"pills":c.look; hlApply(t,look); if(look)t.y=0.22; own.unshift(t);}
    else if(c.look!=="keep"&&(t.preset||"")!==c.look){hlApply(t,c.look); if(!c.look)t.font="";}
    bkText(t,h,v); bkPut(h,own);},
  disclaimer:(h,c)=>{let own=bkTitles(h); if(c.off){bkPut(h,own.filter(t=>!bkDisc(t))); return;}
    if(!String(c.text||"").trim())return; let t=own.find(bkDisc); if(!t){t=newHeadline("disclaimer"); t.texts={}; own.push(t);} bkText(t,h,c.text); bkPut(h,own);},
  style:(h,c)=>{if(bkStyleOff(h))return; const src=c.from&&c.from.ctrl, e=!src&&c.preset&&presetEngine(c.preset); if(!src&&!e)return;
    h.ctrl=src?reClone(src):Object.assign(reClone(h.ctrl||readControls()),fromEngineStyle(e)); h.style=toEngineStyle(h.ctrl,h); h.regions=bkRegions(h,bkOpen(c.row||h)); h.ownStyle=true;},
  music:(h,c)=>{if(c.off){if(h.row){delete h.row.music; if(!Object.keys(h.row).length)delete h.row;} return;}
    const old=rowMusic(h); if(!c.track&&!old)return; const m=c.track?{name:c.track.name,lib:!!c.track.lib,label:c.track.label,at:old?+old.at||0:0,in:0,dur:c.track.dur||0,vol:old&&old.vol!=null?old.vol:0.25,duck:old?old.duck!==false:true}:reClone(old);
    if(c.vol!=null)m.vol=c.vol; if(c.duck!=null)m.duck=c.duck; if(c.at!=null)m.at=c.at; h.row=h.row||{}; h.row.music=m;},
  body:(h,c)=>{if(c.dflt){if(!rowOwn(h))return; const follow=!rowHasSeq(h)&&typeof h.row.pack!=="string", s=rowSeqOwn(h), i0=s.findIndex(it=>it.ref!=="self"&&it.role!=="pack"); let at=i0<0?undefined:i0;
      for(let i=s.length-1;i>=0;i--)if(s[i].ref!=="self"&&s[i].role!=="pack")rowItemDel(h,i); bodyParts.filter(Boolean).forEach(r=>{rowItemAdd(h,r,"body",at); if(at!=null)at++;}); rowMirror(h); bkFollow(h,follow); return;}
    const now=rowSeq(h).filter(it=>it.role==="body"), refs=c.refs||[];
    if(now.map(it=>it.ref).join("|")===refs.join("|")&&!c.cut&&!now.some(it=>h.row&&h.row.cut&&h.row.cut[it.key]))return;
    const s=rowSeqOwn(h), at=s.findIndex(it=>it.role==="body"); for(let i=s.length-1;i>=0;i--)if(s[i].role==="body")rowItemDel(h,i);
    refs.forEach((r,k)=>{const key=rowItemAdd(h,r,"body",at<0?undefined:at+k); if(c.cut&&!k){h.row.cut=h.row.cut||{}; h.row.cut[key]=reClone(c.cut);}}); rowMirror(h);},
  pack:(h,c)=>{const s0=rowSeq(h).filter(it=>it.role==="pack"), dfl=!rowHasSeq(h)&&!(h.row&&typeof h.row.pack==="string");
    if(c.dflt?(dfl||(s0.length===1&&s0[0].dflt)):(s0.map(it=>it.ref).join("|")===(c.ref||"")&&!(s0[0]&&s0[0].dflt)))return;
    const s=rowSeqOwn(h), at=s.findIndex(it=>it.role==="pack"); for(let i=s.length-1;i>=0;i--)if(s[i].role==="pack")rowItemDel(h,i);
    if(c.dflt){s.splice(at<0?s.length:at,0,{role:"pack",ref:"",key:"p:*",dflt:true}); rowMirror(h); bkFollow(h); return;} else if(c.ref)rowItemAdd(h,c.ref,"packshot",at<0?undefined:at); rowMirror(h);}};
// a row whose parts are again exactly the shared ones goes back to following them (▦ Matrix), instead of keeping a copy
function bkFollow(h,packToo){const s=h.row.seq, P=s.filter(it=>it.role==="pack"), mid=s.filter(it=>it.role!=="pack"&&it.ref!=="self"); if(!s.length||s[0].ref!=="self"||(P.length?!(P.length===1&&P[0].dflt&&s[s.length-1]===P[0]):!packToo))return;
  if(mid.map(it=>it.ref).join("|")!==bodyParts.filter(Boolean).join("|")||mid.some(it=>h.row.cut&&h.row.cut[it.key]))return; rowReset(h);}
function bkStyleOff(h){const st=hookCapState(h); return !!h.capsOff||(!(h.words&&h.words.length)&&(st==="burned"||st==="baked"));}   // captions are in the picture / switched off: nothing to style
var _ctrlBase=null;   // (var: 01_caption_rules reads it while the page loads) «own style, no Kinetic» for a body is made from THIS row's style, not from the one open in Edit (presetToCtrl)
// is this row the clip that is open in Edit? (from a pack, or the only one there)
function bkOpen(h){const o=openHookRef(); if(o)return o===h; const v=variants[activeVar]; return !!(v&&v.clip&&v.clip===h.clip&&!editPack.length);}
function bkRegions(h,open){_ctrlBase=h.ctrl; _effCache={k:"",t:0,v:null}; const v=variants[activeVar];   // styles of single captions stay on top of the new style
  try{const ov=effOverrides({phraseStyles:(open&&v?v.phraseStyles:h.phraseStyles)||[]},h.words||[],h); return (ov&&ov.length)?buildStyleRegions(h.style,ov,null):null;}
  catch(_){return null;} finally{_ctrlBase=null; _effCache={k:"",t:0,v:null};}}
function bulkRun(h,ch,row){BK_TABS.forEach(([k])=>{const c=ch[k]; if(c)BULK[k](h,row?Object.assign({},c,{row}):c);});}
function bkCopy(h){const c=Object.assign({},h); ["row","titles","trim","ctrl"].forEach(k=>{if(c[k]!=null)c[k]=reClone(c[k]);}); return c;}

// ----- the row in words -----
const bkCut=(s,n)=>{s=String(s||"").replace(/\s*\n\s*/g," / "); return s.length>n?s.slice(0,n-1)+"…":s;};
function bkSay(k,h){const T=()=>{const {list,on}=titlesForHook(h); return on?(list||[]).filter(t=>titleText(t,bkLang(h)).trim()):[];};
  if(k==="headline"){const l=T().filter(t=>!bkDisc(t)); return l.length?"«"+bkCut(l.map(t=>titleText(t,bkLang(h))).join(" · "),60)+"»"+(l[0].preset?" · "+HL_PRESETS[l[0].preset].label:""):"none";}
  if(k==="disclaimer"){const t=T().find(bkDisc); return t?"«"+bkCut(titleText(t,bkLang(h)),60)+"»":"none";}
  if(k==="style"){const c=h.ctrl; if(!c)return "no style yet"; const f=x=>String(x||"").split("/").pop().replace(/\.(ttf|otf|ttc)$/i,""), L=c.lyrOn&&LYR_LOOKS[c.lyrLook];
    return c.lyrOn?"⚡ Kinetic · "+f(c.lyrFontHero||(L&&L.fh)||c.fontFamily):f(c.fontFamily)+" · "+c.fontSize;}
  if(k==="music"){const m=rowMusic(h); return m?"♪ "+bkCut(m.label||m.name,34)+" · "+Math.round((m.vol!=null?m.vol:0.25)*100)+"%"+(m.duck!==false?" · duck":"")+(m.at?" · from "+(+m.at).toFixed(1)+"s":""):"none";}
  const it=rowSeq(h).filter(x=>x.role===(k==="pack"?"pack":"body")); if(!it.length)return "none";
  return it.map(x=>x.ref+(h.row&&h.row.cut&&h.row.cut[x.key]?" ✂":"")).join(" + ")+(it.some(x=>x.dflt)||(k==="body"&&!rowOwn(h))?" (default)":"");}
const bkSig=(k,h)=>k==="style"?JSON.stringify([h.style||null,h.regions||null]):k==="headline"||k==="disclaimer"?JSON.stringify((t=>t.on?(t.list||[]).filter(x=>bkDisc(x)===(k==="disclaimer")).map(x=>Object.assign({},x,{id:0})):[])(titlesForHook(h))):k==="music"?JSON.stringify(rowMusic(h)):JSON.stringify([k==="body"&&!rowOwn(h),rowSeq(h).filter(x=>k==="pack"?x.role==="pack":x.role!=="pack").map(x=>[x.ref,!!x.dflt,h.row&&h.row.cut&&x.ref!=="self"&&h.row.cut[x.key]||0])]);
// → [{h, after, lines:[{k, before, after, same}], notes:[…], changed}]
function bulkPlan(rows,ch){return rows.map(h=>{const after=bkCopy(h), lines=[], notes=[];
    BK_TABS.forEach(([k])=>{const c=ch[k]; if(!c)return; const b=bkSay(k,after), s=bkSig(k,after), {on:wasOn,list:was}=titlesForHook(after), hadReg=!!(after.regions&&after.regions.length);
      BULK[k](after,Object.assign({},c,{row:h})); const same=bkSig(k,after)===s; lines.push({k,before:b,after:bkSay(k,after),same});
      if(k==="style"&&bkStyleOff(h))notes.push(h.capsOff&&hookCapState(h)!=="baked"&&hookCapState(h)!=="burned"?"captions are off on this row":"captions are in the file: a style can’t change them");
      else if(k==="style"&&!same){if(!(h.words&&h.words.length))notes.push("no captions yet: the style waits for them"); if(hadReg&&!after.regions)notes.push("its per-caption styles go");
        if(after.ctrl.lyrOn&&after.ctrl.lyrAvoid&&!faceList(h).length)notes.push("🙂 faces not looked for yet: open the clip in Edit once");}
      if((k==="headline"||k==="disclaimer")&&!same){if(!wasOn&&(was||[]).length)notes.push("its hidden titles go");
        if(k==="headline"&&!c.off&&(was||[]).filter(t=>!bkDisc(t)).length>1)notes.push("only the first of its "+was.filter(t=>!bkDisc(t)).length+" titles changes");}
      if((k==="body"||k==="pack")&&!same){const ty=k==="pack"?"packshot":"body"; rowSeq(after).filter(x=>x.role===(k==="pack"?"pack":"body")).forEach(x=>{const f=(libAssets(ty)[x.ref]||[]); if(f.length&&!f.some(y=>(y.lang||"").toLowerCase()===bkLang(h)))notes.push("«"+x.ref+"» has no "+bkLang(h).toUpperCase()+" version → "+String((libItemFor(x.ref,bkLang(h),ty)||{}).lang||"?").toUpperCase());});
        if(k==="body"&&h.row&&h.row.cut&&rowSeq(h).some(x=>x.role==="body"&&h.row.cut[x.key]))notes.push("the trims of the old body go");}});
    return {h,after,lines,notes:[...new Set(notes)],changed:lines.some(l=>!l.same)};});}
function bulkApply(rows,ch,render){const P=bulkPlan(rows,ch).filter(p=>p.changed); if(!P.length)return 0; asmSnap(); const look=rowLook({style:!!ch.style,titles:!!(ch.headline||ch.disclaimer)},P.map(p=>p.h));
  P.forEach(p=>bulkRun(p.h,ch,p.h));
  if(ch.style)P.forEach(({h})=>{if(!h.clip||bkStyleOff(h))return; const tw=hooks.filter(x=>x.clip===h.clip), s=JSON.stringify(h.ctrl);   // rows of the same file: Edit → Assemble carries one style over all of them…
    if(tw.every(x=>JSON.stringify(x.ctrl)===s))tw.forEach(x=>delete x.ownStyle); else tw.forEach(x=>x.ownStyle=true);});   // …unless they now differ
  P.forEach(p=>rowToEdit(p.h,look)); renderHookTiles();
  const what=BK_TABS.filter(([k])=>ch[k]&&P.some(p=>p.lines.some(l=>l.k===k&&!l.same))).map(x=>x[2].toLowerCase()).join(", ");
  setStatus("☰ "+P.length+" row"+(P.length>1?"s":"")+" changed: "+what+". ⌘Z to undo.","ok"); if(render)runBatch(P.map(p=>p.h)); return P.length;}

// The clip open in Edit lives in Edit's controls, and the autosave writes them back into the row every 20 s. So a change
// made on the board has to reach Edit too, or it is gone a moment later.
// call right after asmSnap(): the undo step remembers what it was about. Rows with no titles of their own show Edit's list —
// they keep what they show now, a new headline of the open clip must not appear on them too.
function rowLook(what,rows){const L=asmU[asmU.length-1].look=Object.assign({edit:{list:cloneTitles(),on:titlesOn()}},what);
  if(what.titles&&openHookRef()&&rows.includes(openHookRef()))hooks.concat(editPack).forEach(h=>{if(h.titles!=null)return; const s=titlesForHook(h); h.titles=cloneTitles(s.list||[]); h.titlesOn=s.on;}); return L;}
function rowToEdit(h,what){if(!what||!bkOpen(h))return; const v=variants[activeVar];   // what = {style, titles}: only what the board changed, Edit's other work stays
  if(what.style&&h.ctrl&&(openHookRef()||!h.ownStyle)){   // (several different rows of the one open file: Edit keeps its own)
    if(_sentEdit)sentEditDone(false); if(splitOn){splitOn=false; if($("splitOn"))$("splitOn").checked=false; if($("splitControls"))$("splitControls").style.display="none";}
    writeControls(h.ctrl); if(v)v.style=h.ctrl;}
  if(what.titles&&openHookRef()){if(h.titles!=null)loadClipTitles(h); else if(what.edit){titles=cloneTitles(what.edit.list); if($("hlOn"))$("hlOn").checked=what.edit.on; renderTitles();}}
  _effCache={k:"",t:0,v:null}; if(typeof invalidateLayout==="function")invalidateLayout(); if(typeof scheduleExact==="function")scheduleExact();}

// ----- pieces the panel (19_rowpanel.js) is made of -----
const bkDiscTexts=()=>[...new Set(hooks.map(h=>{const t=bkTitles(h).find(bkDisc); return t?titleText(t,bkLang(h)).trim():"";}).concat("Generative AI used. For illustrative purposes only.").filter(Boolean))].slice(0,4);   // the ones already on the rows + the placeholder
const bkTile=(id,label,inner,on,title)=>"<button type='button' class='bktile"+(on?" on":"")+"' data-v='"+rqEsc(id)+"' title='"+rqEsc(title||label)+"'>"+inner+"<span>"+rqEsc(label)+"</span></button>";
// before / after = the hook's own frame + the engine's exact captions and titles at one moment (/api/preview_frame)
const _bkFr=new Map();
function bkFrame(h,t){const pay={style:h.style||toEngineStyle(h.ctrl||readControls(),h),words:h.capsOff?[]:(h.words||[]),regions:h.capsOff?null:(h.regions||null),format:ratio,cuts:h.cuts||null,lang:h.lang||"en",cap_in:h.cap_in!=null?h.cap_in:null,cap_out:h.cap_out!=null?h.cap_out:null,dur:0,titles:hookHeadline(h,h.lang),time:t};
  const s=JSON.stringify(pay), key=h.clip+"|"+s.length+"|"+_crc32(s); if(_bkFr.has(key))return _bkFr.get(key);
  const img=src=>new Promise(res=>{const im=new Image(); im.crossOrigin="anonymous"; im.onload=()=>res(im); im.onerror=()=>res(null); im.src=src;});
  const p=(async()=>{const D=DIMS[ratio]||[1080,1920], cv=document.createElement("canvas"); cv.width=D[0]>=D[1]?720:540; cv.height=Math.round(cv.width*D[1]/D[0]); const x=cv.getContext("2d"); x.fillStyle="#111"; x.fillRect(0,0,cv.width,cv.height);
    const bg=await img(API+"/session_thumb/"+encodeURIComponent(fileId)+"/"+encodeURIComponent(h.clip)+"?t="+t.toFixed(1)+"&w=540");   // 2.7.1: seconds. `at` is a share of the clip: seconds there always gave the last frames = the packshot
     if(bg){const k=Math.max(cv.width/bg.width,cv.height/bg.height); x.drawImage(bg,(cv.width-bg.width*k)/2,(cv.height-bg.height*k)/2,bg.width*k,bg.height*k);}
    const r=await fetch(API+"/api/preview_frame",{method:"POST",headers:{"Content-Type":"application/json"},body:s}); if(r.ok&&r.status!==204){const u=URL.createObjectURL(await r.blob()), ov=await img(u); if(ov)x.drawImage(ov,0,0,cv.width,cv.height); URL.revokeObjectURL(u);}
    return cv.toDataURL("image/jpeg",0.86);})().catch(()=>{_bkFr.delete(key); return "";});
  _bkFr.set(key,p); if(_bkFr.size>160)_bkFr.delete(_bkFr.keys().next().value); return p;}
function bkMoment(p,ch){   // a moment that shows what changes: inside the headline's time, on a caption if there is one
  const t=(titlesForHook(p.after).list||[]).find(x=>!bkDisc(x)), a=ch.headline&&t?+t.in||0:0, b=ch.headline&&t&&t.out!==""&&t.out!=null?+t.out:1e9, lo=Math.max(a,p.h.trim?+p.h.trim[0]:0), ws=(p.h.capsOff?[]:p.h.words||[]).filter(w=>+w.start>=lo&&+w.end<=b);
  if(ws.length){const w=ws[Math.min(ws.length-1,Math.max(2,Math.floor(ws.length*0.12)))]; return (+w.start+ +w.end)/2;} return Math.min(b-0.05,lo+0.5);}
function bkDurOf(h){const w=h.words&&h.words.length?+h.words[h.words.length-1].end||0:0; return +chronoDur("session",h.clip)||(h.trim?+h.trim[1]:0)||w||10;}

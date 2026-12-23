// ---------- ☰ 2.7 · several rows at once ----------
// Pick rows (the box on the left, Shift = a range, ⌘A = all) → a bar at the bottom → «Change rows»: headline,
// disclaimer, style, music, body, packshot, in one go. The right side shows every row as it is and as it will be.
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
  let B=$("rowBar"); if(!n){if(B)B.classList.remove("show"); return;}
  if(!B){B=document.createElement("div"); B.id="rowBar"; document.body.appendChild(B);
    B.addEventListener("click",ev=>{const b=ev.target.closest("button"); if(!b)return; if(b.dataset.bk)bulkOpen(b.dataset.bk); else if(b.dataset.bkr)runBatch(rowSelList()); else rowSelSet([]);});}
  B.innerHTML="<b>"+n+" row"+(n>1?"s":"")+"</b>"+BK_TABS.map(([k,ic,t])=>"<button type='button' data-bk='"+k+"' title='Change it on the selected rows. You see every row before and after first'><i>"+ic+"</i> "+t+"</button>").join("")
    +"<span class='bksep'></span><button type='button' data-bkr='1' title='Render the selected rows'>🎬 Render "+n+"</button><button type='button' class='bkx' title='Clear the selection (Esc)'>✕</button>";
  B.classList.add("show");}
// one listener: the boxes, «Select all», the language chips
document.addEventListener("click",ev=>{const t=ev.target.closest&&ev.target.closest("[data-rsel],#rowSelAll,[data-rsl]"); if(!t||!bkRowsOn())return; ev.stopPropagation();
  if(t.id==="rowSelAll")rowSelSet(rowSelList().length===hooks.length?[]:hooks); else if(t.dataset.rsl)rowSelSet(hooks.filter(h=>bkLang(h)===t.dataset.rsl)); else rowSelClick(+t.dataset.rsel,ev.shiftKey);},true);
document.addEventListener("mousedown",ev=>{if(ev.shiftKey&&ev.target.closest&&ev.target.closest("[data-rsel]"))ev.preventDefault();});   // no text selection on Shift+click
document.addEventListener("keydown",e=>{if(!bkRowsOn()||$("bulkModal"))return; const t=e.target; if(t&&(t.isContentEditable||/^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName)))return;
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
  if(what.style&&h.ctrl&&(openHookRef()||!h.ownStyle)){   // (several different rows of the one open file: Edit keeps its own)if(_sentEdit)sentEditDone(false); if(splitOn){splitOn=false; if($("splitOn"))$("splitOn").checked=false; if($("splitControls"))$("splitControls").style.display="none";}
    writeControls(h.ctrl); if(v)v.style=h.ctrl;}
  if(what.titles&&openHookRef()){if(h.titles!=null)loadClipTitles(h); else if(what.edit){titles=cloneTitles(what.edit.list); if($("hlOn"))$("hlOn").checked=what.edit.on; renderTitles();}}
  _effCache={k:"",t:0,v:null}; if(typeof invalidateLayout==="function")invalidateLayout(); if(typeof scheduleExact==="function")scheduleExact();}

// ----- the window -----
let bk=null;   // {rows, tab, ch, frames, gen}
const BK_DEF={headline:()=>({text:"",look:"keep",off:false,own:new Map()}),disclaimer:()=>({text:"",off:false}),
  style:()=>({preset:"",from:null}),music:()=>({track:null,vol:null,duck:null,at:null,off:false}),body:()=>({refs:null}),pack:()=>({ref:null})};
const bkReady={headline:c=>c.off||!!c.text.trim()||[...c.own.values()].some(v=>String(v).trim()),disclaimer:c=>c.off||!!c.text.trim(),style:c=>!!(c.preset||c.from),
  music:c=>c.off||!!c.track||c.vol!=null||c.duck!=null||c.at!=null,body:c=>!!c.refs,pack:c=>!!(c.ref!=null||c.dflt)};
function bkChange(){const o={}; BK_TABS.forEach(([k])=>{const c=bk.ch[k]; if(c&&bkReady[k](c))o[k]=c;}); return o;}
function bulkOpen(tab){const rows=rowSelList(); if(!rows.length)return; bulkClose(); bk={rows,tab,ch:{},gen:0,at:new Map(),focus:0,old:false};
  const M=document.createElement("div"); M.id="bulkModal"; M.className="modal-bg show";
  M.innerHTML="<div class='bkwin'><div class='bkhead'><b>Change "+rows.length+" row"+(rows.length>1?"s":"")+"</b><span class='bktabs'></span><button type='button' class='bkclose' title='Close without changes (Esc)'>✕</button></div>"
    +"<div class='bkmain'><div class='bkctl'></div><div class='bkbig'></div><div class='bklist'></div></div>"
    +"<div class='bkfoot'><span class='bksum'></span><button type='button' class='bkcancel'>Cancel</button><button type='button' class='bkrender' title='Apply, then send the changed rows to the render queue'>Apply + 🎬 Render</button><button type='button' class='primary bkgo' title='⌘Enter'></button></div></div>";
  document.body.appendChild(M); bkBigInit(M.querySelector(".bkbig"));
  M.addEventListener("pointerdown",e=>{if(e.target===M)M._out=true;}); M.addEventListener("click",e=>{if(e.target===M&&M._out)bulkClose(); M._out=false;});
  M.querySelector(".bkclose").onclick=M.querySelector(".bkcancel").onclick=bulkClose; M.querySelector(".bkgo").onclick=()=>bulkGo(false); M.querySelector(".bkrender").onclick=()=>bulkGo(true);
  document.addEventListener("keydown",bkKey,true); bkTab(tab);}
function bkKey(e){if(!bk)return; if($("ctxm"))return; if(e.key==="Escape"){e.preventDefault(); e.stopPropagation(); bulkClose();} else if(e.key==="Enter"&&(e.metaKey||e.ctrlKey)){e.preventDefault(); e.stopPropagation(); bulkGo(false);}
  else if(!/^(INPUT|TEXTAREA|SELECT)$/.test((e.target||{}).tagName||""))e.stopPropagation();}   // the board's shortcuts sleep under the window
function bulkClose(){const M=$("bulkModal"); if(M)M.remove(); document.removeEventListener("keydown",bkKey,true); if(bk){clearTimeout(bk.tm); bk.gen=-1;} bk=null;}
function bulkGo(render){if(!bk)return; const n=bulkApply(bk.rows,bkChange(),render); if(n)bulkClose();}
function bkTab(k){bk.tab=k; if(!bk.ch[k])bk.ch[k]=BK_DEF[k](); bkCtl(); bkPlan(true);}
function bkTabsPaint(){const ch=bkChange(), T=document.querySelector("#bulkModal .bktabs"); T.innerHTML=BK_TABS.map(([k,ic,t])=>"<button type='button' data-k='"+k+"' class='"+(k===bk.tab?"on":"")+(ch[k]?" set":"")+"'><i>"+ic+"</i> "+t+"</button>").join("");
  T.querySelectorAll("button").forEach(b=>b.onclick=()=>bkTab(b.dataset.k));}
const bkDiscTexts=()=>[...new Set(hooks.map(h=>{const t=bkTitles(h).find(bkDisc); return t?titleText(t,bkLang(h)).trim():"";}).concat("Generative AI used. For illustrative purposes only.").filter(Boolean))].slice(0,4);   // the ones already on the rows + the placeholder
const bkTile=(id,label,inner,on,title)=>"<button type='button' class='bktile"+(on?" on":"")+"' data-v='"+rqEsc(id)+"' title='"+rqEsc(title||label)+"'>"+inner+"<span>"+rqEsc(label)+"</span></button>";
function bkCtl(){const C=document.querySelector("#bulkModal .bkctl"), k=bk.tab, c=bk.ch[k]; let h="";
  const langs=[...new Set(bk.rows.map(h=>capLangOf(h).toLowerCase()||bkLang(h)))], seg=(items,cur)=>"<div class='bkseg'>"+items.map(([v,t,ti])=>"<button type='button' data-seg='"+v+"' class='"+(String(cur)===v?"on":"")+"' title='"+rqEsc(ti||t)+"'>"+t+"</button>").join("")+"</div>";
  if(k==="headline")h=seg([["set","Set the text"],["off","Remove headlines"]],c.off?"off":"set")
    +(c.off?"":"<textarea class='bktxt' rows='3' placeholder='One headline for all the rows'>"+rqEsc(c.text)+"</textarea><div class='hint'>Enter = new line · *word* = accent colour. Another text for one row: type it on that row, on the right.</div>"
    +"<div class='bklbl'>Look</div>"+seg([["keep","As it is","Each row keeps its look and place; a new headline gets Pills"],["pills","Pills"],["bars","Bars"],["condensed","Condensed"],["","Plain"]],c.look));
  if(k==="disclaimer")h=seg([["set","Set the text"],["off","Remove"]],c.off?"off":"set")
    +(c.off?"":"<textarea class='bktxt' rows='3' placeholder='The disclaimer text'>"+rqEsc(c.text)+"</textarea>"+bkDiscTexts().map(x=>"<button type='button' class='bkuse' title='Use this text'>"+rqEsc(x)+"</button>").join("")+"<div class='hint'>The wording has to come from the Legal Desk; «Generative AI used…» is only a placeholder.</div>")
    +"<div class='bkwarn'>It is shown over the hook only, not over the body and the packshot.</div>";
  if((k==="headline"||k==="disclaimer")&&!c.off&&langs.length>1)h+="<div class='bkwarn'>These rows are in "+langs.map(l=>l.toUpperCase()).join(", ")+": the same text goes on all of them, it is not translated.</div>";
  if(k==="style"){const P=presetNames().filter(n=>!_hiddenPresets.has(n)), R=hooks.filter(x=>x.ctrl&&!bkStyleOff(x)&&x.words&&x.words.length);
    h="<div class='bklbl'>Like another row</div>"+(R.length?"<select class='bksel'><option value=''>choose a row…</option>"+R.map(x=>"<option value='"+hooks.indexOf(x)+"'"+(c.from===x?" selected":"")+">"+(hooks.indexOf(x)+1)+" · "+rqEsc(bkCut(bkName(x),34))+" · "+rqEsc(bkSay("style",x))+"</option>").join("")+"</select>":"<div class='hint'>No row has a style yet.</div>")
      +"<div class='bklbl'>Preset</div><div class='bkgrid'>"+P.map(n=>bkTile(n,n,"<em style='"+rqEsc(styleSampleCSS(presetEngine(n)))+"'>Aa</em>",c.preset===n)).join("")+"</div>";}
  if(k==="music"){const lib=libItems.filter(it=>(it.type||"")==="music").map(t=>({name:t.id,lib:true,label:t.name})), used=[]; hooks.forEach(x=>{const m=rowMusic(x); if(m&&!lib.concat(used).some(u=>u.name===m.name))used.push({name:m.name,lib:!!m.lib,label:m.label||m.name,dur:m.dur});}); bk.tracks=used.concat(lib).concat(bk.up||[]);
    h=seg([["set","Set the music"],["off","Remove music"]],c.off?"off":"set")+(c.off?"":"<div class='bklbl'>Track</div><select class='bksel'><option value=''>keep the row’s own track</option>"+bk.tracks.map((t,i)=>"<option value='"+i+"'"+(c.track&&c.track.name===t.name?" selected":"")+">♪ "+rqEsc(t.label)+"</option>").join("")+"</select><button type='button' class='bkup'>⤴ Upload a track…</button>"
    +"<div class='bklbl'>Volume <b class='bkvv'>"+(c.vol==null?"as it is":Math.round(c.vol*100)+"%")+"</b></div><input type='range' class='bkvol' min='0' max='100' data-def='25' value='"+(c.vol==null?25:Math.round(c.vol*100))+"'>"
    +"<div class='bklbl'>Under the voice</div>"+seg([["null","As it is"],["true","Duck"],["false","Don’t duck"]],c.duck)+"<div class='bklbl'>Starts at (s)</div><input type='number' class='bkat' min='0' step='0.1' placeholder='as it is' value='"+(c.at==null?"":c.at)+"'>");}
  if(k==="body"||k==="pack"){const ty=k==="pack"?"packshot":"body", img=b=>{const u=libThumbURL(b,ty); return u?"<img loading='lazy' src='"+u+"' alt=''>":"<em>?</em>";}, shB=bodyParts.filter(Boolean), shP=rowSharedPack();
    h="<div class='bkgrid pics'>"+(k==="body"?bkTile("dflt","Default"+(shB.length?" · "+shB.join(" + "):" · none"),"<em>▦</em>",c.pick==="dflt","The body set in ▦ Matrix")+bkTile("none","No body","<em>—</em>",c.pick==="none")
        +bodyEdits.map((e,i)=>bkTile("ed:"+i,"★ "+e.name,img(e.base),c.pick==="ed:"+i,e.base+", cut")).join("")
      :bkTile("dflt","Default · "+(shP||"none"),"<em>▦</em>",c.pick==="dflt","The packshot set in ▦ Matrix")+bkTile("none","No packshot","<em>—</em>",c.pick==="none"))
      +Object.keys(libAssets(ty)).map(b=>bkTile("a:"+b,b,img(b),c.pick==="a:"+b)).join("")+"</div>"+(k==="body"?"<div class='hint'>It takes the place of every body in the row. Hooks used as a body stay.</div>":"");}
  C.innerHTML=h;
  C.querySelectorAll("[data-seg]").forEach(b=>b.onclick=()=>{const v=b.dataset.seg; if(v==="off"||v==="set")c.off=v==="off"; else if(k==="music")c.duck=v==="null"?null:v==="true"; else c.look=v; bkCtl(); bkPlan();});
  const X=C.querySelector(".bktxt"); if(X){X.oninput=()=>{c.text=X.value; bkPlan();}; setTimeout(()=>{if(X.isConnected)X.focus();},0);}
  C.querySelectorAll(".bkuse").forEach(b=>b.onclick=()=>{c.text=b.textContent; bkCtl(); bkPlan();});
  const S=C.querySelector(".bksel"); if(S)S.onchange=async()=>{if(k==="style"){c.from=S.value===""?null:hooks[+S.value]; c.preset=""; bkCtl(); bkPlan(); return;}
    const t=S.value===""?null:bk.tracks[+S.value]; if(t&&!t.dur)t.dur=await bkDur(t); if(!bk)return; c.track=t; bkPlan();};
  C.querySelectorAll(".bktile").forEach(b=>b.onclick=()=>{const v=b.dataset.v; if(k==="style"){c.preset=v; c.from=null;}
    else {c.pick=v; delete c.cut; const e=v.startsWith("ed:")?bodyEdits[+v.slice(3)]:null; if(k==="body"){c.dflt=v==="dflt"; c.refs=v==="dflt"||v==="none"?[]:e?[e.base]:[v.slice(2)]; if(e)c.cut=e.cut;} else {c.dflt=v==="dflt"; c.ref=v==="dflt"?null:v==="none"?"":v.slice(2);}}
    const y=C.scrollTop; bkCtl(); document.querySelector("#bulkModal .bkctl").scrollTop=y; bkPlan();});
  const V=C.querySelector(".bkvol"); if(V)V.oninput=()=>{c.vol=+V.value/100; C.querySelector(".bkvv").textContent=V.value+"%"; bkPlan();};
  const A=C.querySelector(".bkat"); if(A)A.oninput=()=>{c.at=A.value===""?null:Math.max(0,+A.value||0); bkPlan();};
  const U=C.querySelector(".bkup"); if(U)U.onclick=()=>{const inp=document.createElement("input"); inp.type="file"; inp.accept="audio/*"; inp.onchange=async()=>{const f=inp.files[0]; if(!f)return; const fd=new FormData(); fd.append("file",f); fd.append("file_id",fileId||"");
      try{const r=await fetch(API+"/api/upload_clip",{method:"POST",body:fd}), d=await r.json(); if(!r.ok)throw new Error(d.detail||"failed"); fileId=d.file_id; const t={name:d.name,lib:false,label:String(d.name).replace(/\.[^.]+$/,"")}; t.dur=await bkDur(t); if(!bk)return; (bk.up=bk.up||[]).push(t); c.track=t; bkCtl(); bkPlan();}catch(e){setStatus("Music upload: "+e.message,"err");}}; inp.click();};}
async function bkDur(t){try{return (await decodePeaks(t.lib?(API+"/library_audio/"+encodeURIComponent(t.name)):(API+"/clip/"+fileId+"/"+encodeURIComponent(t.name)))).dur||0;}catch(_){return 0;}}
// the right side: built once per tab, then filled in place — a text you are typing on a row is never redrawn
function bkPlan(rebuild){if(!bk)return; bkTabsPaint(); const ch=bkChange(), P=bulkPlan(bk.rows,ch), L=document.querySelector("#bulkModal .bklist"), H=bk.tab==="headline"&&!bk.ch.headline.off;
  if(rebuild||L.dataset.h!==String(H)){L.dataset.h=String(H); L.innerHTML=P.map((p,i)=>"<div class='bkrow' data-i='"+i+"'><div class='bkpics'><img class='bkb' alt='' title='Before'><i>→</i><img class='bka' alt='' title='After'></div><div class='bkinfo'><b><span class='rlang' style='background:"+langColor(p.h.lang)+"'>"+rqEsc(bkLang(p.h).toUpperCase())+"</span> "+rqEsc(bkName(p.h))+"</b>"
      +(H?"<textarea class='bkown' rows='1' data-i='"+i+"' title='The headline of this row only'></textarea>":"")+"<div class='bklines'></div></div></div>").join("");
    L.querySelectorAll(".bkrow").forEach(r=>{const go=()=>bkFocus(+r.dataset.i); r.addEventListener("click",go); r.addEventListener("focusin",go);});
    L.querySelectorAll(".bkown").forEach(t=>t.oninput=()=>{const c=bk.ch.headline, h=bk.rows[+t.dataset.i]; if(t.value===c.text)c.own.delete(h); else c.own.set(h,t.value); bkPlan();});}
  const n=P.filter(p=>p.changed).length;
  P.forEach((p,i)=>{const r=L.children[i]; r.classList.toggle("same",!p.changed); r.classList.toggle("foc",i===bk.focus);
    const o=r.querySelector(".bkown"); if(o&&document.activeElement!==o){const c=bk.ch.headline; o.value=c.own.has(p.h)?c.own.get(p.h):c.text; o.classList.toggle("diff",c.own.has(p.h));}
    r.querySelector(".bklines").innerHTML=(p.lines.length?p.lines.map(l=>{const t=BK_TABS.find(x=>x[0]===l.k)[2]; return "<div class='bkline'><em>"+t+"</em> "+(l.same?"<span class='bksame'>"+rqEsc(l.after)+" · no change</span>":"<s>"+rqEsc(l.before)+"</s> → <b>"+rqEsc(l.after)+"</b>")+"</div>";}).join(""):"<div class='bksame'>"+rqEsc(BK_TABS.find(x=>x[0]===bk.tab)[2])+" now: "+rqEsc(bkSay(bk.tab,p.h))+"</div>")
      +p.notes.map(x=>"<div class='bknote'>⚠ "+rqEsc(x)+"</div>").join("");});
  const F=$("bulkModal"); F.querySelector(".bkgo").textContent=n?"Apply to "+n+" row"+(n>1?"s":""):"Apply"; F.querySelector(".bkgo").disabled=F.querySelector(".bkrender").disabled=!n;
  F.querySelector(".bksum").textContent=!Object.keys(ch).length?"Choose what to change. You can fill in several tabs and apply them together.":(n<P.length?(P.length-n)+" of "+P.length+" stay as they are":"");
  clearTimeout(bk.tm); const vis=["headline","disclaimer","style"].some(k=>ch[k])||["headline","disclaimer","style"].includes(bk.tab); L.classList.toggle("nopics",!vis); $("bulkModal").querySelector(".bkwin").classList.toggle("wide",vis); bk.P=P; if(vis)bk.tm=setTimeout(()=>bkFrames(P,ch),rebuild?0:220);}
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
async function bkFrames(P,ch){const g=++bk.gen, L=document.querySelector("#bulkModal .bklist"), jobs=[]; P.forEach((p,i)=>{if(!p.h.clip||!fileId)return; const t=bkAt(p,ch); jobs.push([i,".bkb",p.h,t],[i,".bka",p.after,t]);});
  const f=jobs.filter(j=>j[0]===bk.focus); jobs.sort((a,b)=>(b[0]===bk.focus)-(a[0]===bk.focus)); if(f.length){const s=document.querySelector(".bkbig .bkseek"); if(s&&document.activeElement!==s)bkSeekPaint(P[bk.focus],f[0][3]);}
  const next=async()=>{while(jobs.length&&bk&&bk.gen===g){const [i,s,h,t]=jobs.shift(), u=await bkFrame(h,t); if(!bk||bk.gen!==g)return; const e=L.children[i]&&L.children[i].querySelector(s); if(e&&u&&e.src!==u)e.src=u; if(i===bk.focus)bkBigPaint();}}; await Promise.all([next(),next(),next()]);}
// the big frame in the middle (2.7.1): one row, large enough to read the title. Click a row or ‹ › = another one; «Before» = as it is now;
// the slider = another moment of the clip, to see how the title sits on other shots.
function bkDurOf(h){const w=h.words&&h.words.length?+h.words[h.words.length-1].end||0:0; return +chronoDur("session",h.clip)||(h.trim?+h.trim[1]:0)||w||10;}
function bkAt(p,ch){const v=bk.at.get(p.h); return v!=null?v:Math.round(bkMoment(p,ch)*10)/10;}
function bkBigInit(B){B.innerHTML="<div class='bkframe'><img alt=''><span class='bkwait'>…</span></div><div class='bkbar'><button type='button' data-d='-1' title='Previous row'>‹</button><div class='bkseg'><button type='button' data-o='1'>Before</button><button type='button' data-o='' class='on'>After</button></div><button type='button' data-d='1' title='Next row'>›</button></div>"
    +"<div class='bkseekrow'><input type='range' class='bkseek' min='0' step='0.1' title='Another moment of the clip'><span class='bksec'></span></div>";
  B.querySelectorAll("[data-d]").forEach(b=>b.onclick=()=>{const n=bk.rows.length; bkFocus((bk.focus+ +b.dataset.d+n)%n,true);});
  B.querySelectorAll("[data-o]").forEach(b=>b.onclick=()=>{bk.old=!!b.dataset.o; bkBigPaint();});
  const s=B.querySelector(".bkseek"); s.oninput=()=>{const h=bk.rows[bk.focus]; bk.at.set(h,+s.value); B.querySelector(".bksec").textContent=(+s.value).toFixed(1)+" s"; clearTimeout(bk.tm); bk.tm=setTimeout(()=>bk&&bkFrames(bk.P,bkChange()),160);};}
function bkSeekPaint(p,t){const B=document.querySelector(".bkbig"), s=B&&B.querySelector(".bkseek"); if(!s||!p)return; s.max=Math.max(1,bkDurOf(p.h)-0.1).toFixed(1); s.value=t; B.querySelector(".bksec").textContent=t.toFixed(1)+" s";}
function bkFocus(i,scroll){if(!bk||i===bk.focus)return; bk.focus=i; const L=document.querySelector("#bulkModal .bklist"); [...L.children].forEach((r,j)=>r.classList.toggle("foc",j===i)); if(scroll&&L.children[i])L.children[i].scrollIntoView({block:"nearest"});
  bkSeekPaint(bk.P[i],bkAt(bk.P[i],bkChange())); bkBigPaint();}
function bkBigPaint(){const B=document.querySelector(".bkbig"), r=document.querySelector("#bulkModal .bklist").children[bk.focus]; if(!B||!r)return; const src=r.querySelector(bk.old?".bkb":".bka").src, im=B.querySelector("img");
  if(src&&im.src!==src)im.src=src; im.style.visibility=src?"visible":"hidden"; B.querySelectorAll("[data-o]").forEach(b=>b.classList.toggle("on",!!b.dataset.o===bk.old));}

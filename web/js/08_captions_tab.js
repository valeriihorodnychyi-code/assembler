// ======================= Captions tab: the captions exactly as on screen =======================
// One card = one caption from the SAME layout the render uses (server /api/layout). The text is
// not typed here (Text / Sentences are for that) — here you shape what's on screen: ↵ line breaks,
// new captions, merging, highlighted words, a caption's own style, word timing [ / ].
var _caps=[], _capsSig="", _capsCaret=null, _capSel=-1, _capMulti=new Set();   // ☑ several captions selected (Shift / Cmd+click)
function capsList(){
  const L=serverLayout, ws=realWords||[]; if(!L||!ws.length)return [];
  const idx=new Map(); ws.forEach((w,i)=>{const k=(+w.start).toFixed(2); if(!idx.has(k))idx.set(k,i);});
  const caps=[]; let last=null;
  for(const e of L){const fw=[].concat(...(e.lines||[])); if(!fw.length)continue; const key=(+fw[0].start).toFixed(3);
    if(!last||last.key!==key){last={key,a:+fw[0].start,b:+e.end,lines:e.lines.map(l=>l.map(w=>({text:w.text,start:+w.start,accent:w.accent||false,i:idx.has((+w.start).toFixed(2))?idx.get((+w.start).toFixed(2)):-1})))};caps.push(last);}
    else last.b=Math.max(last.b,+e.end);}
  caps.forEach((c,k)=>{c.next=caps[k+1]?caps[k+1].a:c.b+0.05; c.words=[].concat(...c.lines).filter(w=>w.i>=0);
    // ⚡ a Kinetic block comes as ONE line from the server: break the card where you put ↵
    if(c.lines.length===1&&c.words.some(w=>ws[w.i]&&ws[w.i].brk==="nl")){const ls=[[]]; c.lines[0].forEach(w=>{ls[ls.length-1].push(w); if(w.i>=0&&ws[w.i]&&ws[w.i].brk==="nl")ls.push([]);}); c.lines=ls.filter(l=>l.length);}});
  return caps;
}
function capText(k){const c=_caps[k]; return c?c.lines.map(l=>l.map(w=>w.text).join(" ")).join(" / "):"";}
function capRec(k){const c=_caps[k]; return c?recFor(c.a,c.next,false):null;}
// ⚡ one caption Kinetic (or plain, when the clip is Kinetic) — a per-caption style diff on the
// same time regions every render uses (preview = render). Undo: ↺ «Style like the others».
// ▤ 2.20 · a caption marked as a TITLE: all its words at once (no karaoke / word by word), its own style (✎ this caption's
// style = the whole Style tab), its own place, its edge on the Captions lane, accents and Kinetic as any caption. The mark lives on
// the words (w.title = an id), so it travels with them (cuts, the pack, Macro). Old ▤ Titles stay as they were.
const capIsTitle=c=>!!(c&&c.words.length&&c.words.every(w=>(realWords||[])[w.i]&&(realWords||[])[w.i].title));
/* 2.31.0 (Val: a caption is one thing, a title or Kinetic): a new title says so itself (lyrOn:false in its own style), so turning
   Kinetic on for all text does not repaint it; a title made Kinetic stops being a title. Old projects stay as they were saved. */
/* 2.36.1 (Val: a title belongs at the top): a NEW title goes up there by itself (= «Top» in the Style panel), unless its caption was already moved
   by hand. Titles of old projects are not touched. */
const TITLE_TOP=1450;
function titleTop(a,b){const m=recFor(a,b,true); if(m&&(m.diff||{}).marginBottom==null)m.diff={...(m.diff||{}),marginBottom:TITLE_TOP};}
function titlePin(a,b,on){const m=recFor(a,b,on); if(!m)return; if(m.ctrl&&!m.diff){m.diff=ctrlDiff(m.ctrl,readPanel());delete m.ctrl;}
  m.diff={...(m.diff||{})}; if(on){m.diff.lyrOn=false; return;} delete m.diff.lyrOn; if(!m.name&&!Object.keys(m.diff).length){const arr=curPhraseStyles(),i=arr.indexOf(m); if(i>=0)arr.splice(i,1);}}
/* 2.31.3 (Val: «the title is off, its design stays»): a title is gone WITH its look: its mark, its second font and the line break before
   it, its own style. One way for every button (the tab on the left, ✕ on the card, right-click, Style, Kinetic). */
function titleBare(ids){return (realWords||[]).map((w,i,all)=>{if(!ids.has(i))return {...w}; const x={...w}, nx=all[i+1]; if(x.brk==="nl"&&!w.accent&&nx&&nx.accent&&ids.has(i+1))delete x.brk; delete x.title; delete x.accent; return x;});}
function titleOff(ks){const ids=new Set(); ks.forEach(k=>{const c=_caps[k]; if(!capIsTitle(c))return; c.words.forEach(w=>ids.add(w.i));
    const arr=curPhraseStyles(); for(let q=arr.length-1;q>=0;q--)if(arr[q]!==(_sentEdit&&_sentEdit.rec)&&arr[q].start>=c.a-0.05&&arr[q].start<c.next-0.01)arr.splice(q,1);});
  if(ids.size)commitWords(titleBare(ids)); return ids.size;}
function titleUndo(ks){ks=ks.filter(k=>capIsTitle(_caps[k])); if(!ks.length)return; if(_sentEdit)sentEditDone();   // saved first, so Cmd+Z brings the look back too
  if(typeof txtSnap==="function")txtSnap("Aa caption again"); titleOff(ks); _capMulti=new Set(); _effCache={k:"",t:0,v:null}; if(typeof invalidateLayout==="function")invalidateLayout(); scheduleExact(); setTimeout(capPoolPaint,300);
  if(typeof saveProjectSoon==="function")saveProjectSoon(); setStatus("Aa "+(ks.length>1?ks.length+" titles are captions":"The title is a caption")+" again, as all the others. Cmd+Z brings it back.","ok");}
document.addEventListener("change",e=>{if(!e.target||e.target.id!=="lyrOn"||!e.target.checked)return;
  if(typeof titleEditing==="function"&&titleEditing()){const B=_sentEdit.base; titleOff([_sentEdit.k]); _sentEdit.rec.name=null; window._activePreset=null; writeControls(Object.fromEntries(Object.entries(B).filter(([k])=>!/^lyr/.test(k))));}   // its look goes, Kinetic has its own
  else if(!_sentEdit)_caps.forEach(c=>{if(capIsTitle(c)){const m=recFor(c.a,c.next,false); if(!m||((m.diff||{}).lyrOn===undefined&&!m.ctrl))titlePin(c.a,c.next,true);}});},true);
function capTitleSet(k,on){if(!on)return titleUndo([k]); const c=_caps[k]; if(!c||!c.words.length)return; if(typeof txtSnap==="function")txtSnap(on?"▤ title":"Aa caption again");
  const ws=(realWords||[]).map(w=>({...w})), id="t"+(+c.a).toFixed(2);
  c.words.forEach(w=>{if(!ws[w.i])return; if(on)ws[w.i].title=id; else delete ws[w.i].title;});
  titlePin(c.a,c.next,on); titleTop(c.a,c.next); commitWords(ws); _effCache={k:"",t:0,v:null}; if(typeof invalidateLayout==="function")invalidateLayout(); scheduleExact();
  if(on){const R=[c.a,c.next]; setTimeout(()=>sentEditStart(k,undefined,R),350);
    setStatus("▤ Caption "+(k+1)+" is a title: all its words at once. The Style tab now edits only it (✓ Done — back to all). Its end: drag the edge on the Captions lane.","ok");}
  else setStatus("Aa Caption "+(k+1)+" is a caption again, word by word.","ok");}
// ▤ 2.20.1 · several captions → ONE title (one paragraph): every caption from the first to the last selected gets the same mark,
// so they come as one, without ⊕ merge. Their style: the first one that has its own (else the captions' style), over the whole title.
function capTitleMany(ks,on){if(!on)return titleUndo(ks); ks=ks.slice().sort((a,b)=>a-b); const k0=ks[0], k1=ks[ks.length-1], c0=_caps[k0], c1=_caps[k1]; if(!c0||!c1)return;
  if(typeof txtSnap==="function")txtSnap(on?"▤ title of "+(k1-k0+1)+" captions":"Aa captions again");
  const ws=(realWords||[]).map(w=>({...w})), id="t"+(+c0.a).toFixed(2), span=[];
  for(let k=k0;k<=k1;k++)(_caps[k]?_caps[k].words:[]).forEach(w=>{if(!ws[w.i])return; if(on)ws[w.i].title=id; else delete ws[w.i].title; span.push(k);});
  if(on){let src=null; for(let k=k0;k<=k1&&!src;k++){const m=recFor(_caps[k].a,_caps[k].next,false); if(m&&(m.name||Object.keys(m.diff||{}).length||m.ctrl))src=JSON.parse(JSON.stringify(m));}
    const m=recFor(c0.a,c1.next,true); if(m&&src){if(src.ctrl&&!src.diff){src.diff=ctrlDiff(src.ctrl,readPanel());} m.diff=src.diff||{}; m.name=src.name||null;}}
  titlePin(c0.a,c1.next,on); titleTop(c0.a,c1.next);
  _capMulti=new Set(); setTimeout(capPoolPaint,0); commitWords(ws); _effCache={k:"",t:0,v:null}; if(typeof invalidateLayout==="function")invalidateLayout(); scheduleExact();
  if(on){const R=[c0.a,c1.next]; setTimeout(()=>sentEditStart(k0,undefined,R),400);   // the whole title's range, not the layout of a moment ago
    setStatus("▤ "+(k1-k0+1)+" captions are one title now: all the words at once. The Style tab edits only it (✓ Done — back to all), Enter in the text — a new line.","ok");}
  else setStatus("Aa "+(k1-k0+1)+" captions again, word by word.","ok");}
// 🎨 2.20.2 · one own style for several captions: one phrase record over them all, the Style tab edits it (they stay captions)
function capStyleMany(ks){ks=ks.slice().sort((a,b)=>a-b); const c0=_caps[ks[0]], c1=_caps[ks[ks.length-1]]; if(!c0||!c1)return;
  let src=null; for(const k of ks){const m=recFor(_caps[k].a,_caps[k].next,false); if(m&&(m.name||Object.keys(m.diff||{}).length)){src=JSON.parse(JSON.stringify(m)); break;}}
  const R=[c0.a,c1.next], m=recFor(R[0],R[1],true); if(m&&src){m.diff=src.diff||{}; m.name=src.name||null;}
  _capMulti=new Set(); capPoolPaint(); sentEditStart(ks[0],undefined,R);
  setStatus("🎨 "+ks.length+" captions share one style now: the Style tab edits only them. ✓ Done — back to all.","ok");}
// ☑ 2.20.2 · picked a pool of captions → three tabs slide out to the left of them: ⚡ Kinetic · ▤ Title · 🎨 Own style (a click = all of them)
/* 2.22.4: the tabs follow what you see selected — several (Shift / Cmd) or ONE caption (a click); nothing selected → no tabs */
function capPoolKeys(){if(_capMulti.size)return [..._capMulti].sort((a,b)=>a-b); const el=document.querySelector("#transcriptCaps .ccard.csel"); return el?[+el.dataset.c]:[];}
function capPoolClear(){_capMulti=new Set(); _capSel=-1; document.querySelectorAll("#transcriptCaps .ccard.csel").forEach(x=>x.classList.remove("csel")); capPoolPaint();}
function capPoolPaint(){if(typeof renderTitleGroup==="function"&&!titleEditing())renderTitleGroup(); let P=$("capPool"); const ks=capPoolKeys(), box=$("transcriptCaps"), L=$("insLeft");
  const show=ks.length>0&&typeof txtView!=="undefined"&&txtView==="caps"&&box&&box.offsetParent!==null&&!(L&&L.classList.contains("col"))&&currentMode==="edit";
  if(!show){if(P)P.classList.remove("on"); return;}
  if(!P){P=document.createElement("div"); P.id="capPool"; document.body.appendChild(P);
    P.addEventListener("click",e=>{const b=e.target.closest("[data-cpool]"); if(!b)return; const ks2=capPoolKeys(); if(!ks2.length)return; const v=b.dataset.cpool, on=b.classList.contains("act");
      if(v==="kin")capKineticMany(ks2,!on); else if(v==="title")capTitleMany(ks2,!on); else capStyleMany(ks2); setTimeout(capPoolPaint,450);});}
  const cards=ks.map(k=>box.querySelector(".ccard[data-c='"+k+"']")).filter(Boolean); if(!cards.length){P.classList.remove("on"); return;}
  const r0=cards[0].getBoundingClientRect(), r1=cards[cards.length-1].getBoundingClientRect(), lr=(L||box).getBoundingClientRect(), br=box.getBoundingClientRect();
  const kin=ks.every(k=>{const c=_caps[k], m=c&&recFor(c.a,c.next,false); return !!(m?phraseCtrl(m):readControls()).lyrOn;}), tit=ks.every(k=>capIsTitle(_caps[k]));
  const h=P.innerHTML, n=ks.length, x="<button type='button' data-cpool='kin' class='kin"+(kin?" act":"")+"' title='"+(kin?"The selected captions back to the plain style":"The selected captions as Kinetic")+"'>⚡ "+(kin?"Kinetic ✓":"Kinetic")+"</button>"
    +"<button type='button' data-cpool='title' class='tit"+(tit?" act":"")+"' title='"+(tit?"The selected captions are captions again":"The selected captions as ONE title: all the words at once, lines by the width of the frame")+"'>▤ "+(tit?"Title ✓":"Title")+"</button>"
    +"<button type='button' data-cpool='style' class='sty' title='One own style for the selected captions (the Style tab edits only them)'>🎨 Own style</button>";
  if(h!==x)P.innerHTML=x;
  P._at=capPoolAt(); const mid=Math.max(br.top+20,Math.min(br.bottom-20,(Math.max(r0.top,br.top)+Math.min(r1.bottom,br.bottom))/2));
  P.style.top=Math.round(mid-P.offsetHeight/2)+"px"; P.style.left=Math.round(lr.left-P.offsetWidth-8)+"px"; P.classList.add("on");}
/* 2.35.0 (Val: «поплило»): the panel moves by itself too (the video's shape, a side panel, a window over it): the tabs go with it */
function capPoolAt(){const L=$("insLeft"), c=document.querySelector("#transcriptCaps .ccard.csel"), a=L&&L.getBoundingClientRect(), q=c&&c.getBoundingClientRect(); return a?[a.left,a.top,a.width,q?q.top:0,q?q.height:0,innerWidth].map(Math.round).join():"";}
setInterval(()=>{const P=$("capPool"); if(P&&P.classList.contains("on")&&!document.hidden&&P._at!==capPoolAt())capPoolPaint();},80);
document.addEventListener("scroll",()=>{if(capPoolKeys().length)capPoolPaint();},true); window.addEventListener("resize",()=>capPoolPaint());
function capKineticOne(k,on){const c=_caps[k]; if(!c)return; if(typeof txtSnap==="function")txtSnap(on?"⚡ kinetic caption":"Aa plain caption"); if(on){kinGuards(); titleOff([k]);}
  const m=recFor(c.a,c.next,true); if(!m)return; if(m.ctrl&&!m.diff){m.diff=ctrlDiff(m.ctrl,readPanel());delete m.ctrl;}
  m.diff={...(m.diff||{}),lyrOn:on}; if(on===!!readControls().lyrOn&&Object.keys(m.diff).length===1&&!m.name){const arr=curPhraseStyles(),i=arr.indexOf(m); if(i>=0)arr.splice(i,1);}
  _effCache={k:"",t:0,v:null}; if(typeof invalidateLayout==="function")invalidateLayout(); scheduleExact(); if(typeof saveLastStyle==="function")saveLastStyle();
  setStatus(on?"⚡ Caption "+(k+1)+" is Kinetic now (look: Style → ⚡ Kinetic). Undo: right-click → ↺.":"Aa Caption "+(k+1)+" uses the plain style now.","ok");}
function renderCapsView(force){
  const box=$("transcriptCaps"); if(!box||txtView!=="caps")return;
  if(!realWords||!realWords.length){box.innerHTML="<div class='chint'>Run ① Transcribe first — captions will appear here exactly as on screen.</div>";capsHelp();return;}
  // 2.2.44: a stale layout (slider dragged) keeps the current cards on screen — no "Building…" blink;
  // the cards refresh when the new layout arrives (fetchLayout → renderCapsView)
  if(!serverLayout||_layoutKey!==layoutKey()){if(!box.querySelector(".ccard"))box.innerHTML="<div class='chint'>Building captions…</div>"; if(typeof fetchLayout==="function")fetchLayout(); return;}
  const caps=capsList(), sig=JSON.stringify(caps.map(c=>[c.a,c.lines.map(l=>l.map(w=>w.text+(w.accent?"*":"")))]))+"|"+JSON.stringify(curPhraseStyles().map(m=>[m.start,m.name||"",m.diff||0]))+(_sentEdit?_sentEdit.k:"")+"|"+(realWords||[]).map(w=>(w.paint||"")+(w.accent||"")+(w.lnx||w.lny||w.lline||w.lpos||w.lrole||w.lseed!=null?"m":"")+(w.lhold||"")).join(",")+"|"+JSON.stringify(readPalette())+charsOn()+JSON.stringify(accList().map(a=>[a.id,a.accentColor,a.name]));
  const focused=box.contains(document.activeElement);
  if(!force&&sig===_capsSig)return;
  _caps=caps; _capsSig=sig;
  const esc=t=>String(t==null?"":t).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/"/g,"&quot;").replace(/'/g,"&#39;");
  const st=box.scrollTop, CH=charsOn()?readPalette():[], PALC=Object.fromEntries(CH.map(p=>[p.id,p]));
  const ACOL=Object.fromEntries(accList().map(a=>[a.id,a.accentColor||"#ff5a2c"])), acol=w=>ACOL[(w.accent===true||!ACOL[w.accent])?"a1":w.accent];
  const R=_capWR||[-1,-2];
  box.innerHTML="<div class='chelp'>"+CAPS_HELP_SHORT+"</div>"+caps.map((c,k)=>{const m=recFor(c.a,c.next,false), ed=_sentEdit&&_sentEdit.cap&&c.a>=_sentEdit.rec.start-0.02&&c.a<_sentEdit.rec.end;
    const cp=capPaint(c);
    const dots=CH.length?"<div class='cdots'>"+CH.map(p=>"<button type='button' class='cdot"+(cp===p.id?" on":"")+"' data-cdot='"+p.id+"' data-ck='"+k+"' title='"+esc(p.name)+(cp===p.id?" (click again to remove)":"")+"' style='background:"+esc(p.color)+(p.stroke?";box-shadow:0 0 0 2px "+esc(p.stroke):"")+"'></button>").join("")+"</div>":"";
    return "<div class='ccard"+(CH.length?" hasdots":"")+(m?" cown":"")+(ed?" sedit":"")+((k===_capSel||_capMulti.has(k))?" csel":"")+"' data-c='"+k+"' data-a='"+c.a+"' data-b='"+c.b+"'>"
      +dots+chgStripes(c)+"<div class='cmain'><div class='chead'><button type='button' class='ctime' data-cgo='"+k+"' title='Play this caption'>"+_fmtT(c.a)+" ▶</button><span class='cdur'>"+(c.b-c.a).toFixed(1)+" s</span>"
      +(ed?"<span class='cwork' title='The Style tab changes only this one now'>✎ Working on this</span>":"")+(capIsTitle(c)?"<span class='cstyle ctitle' title='A title: all its words at once'>▤ TITLE<button type='button' class='ctx' data-ctoff='"+k+"' title='Not a title any more: a caption like all the others'>✕</button></span>":"")
      +(m&&!ed?"<span class='cstyle' title='Caption has its own style'>🎨 "+esc(m.name||"custom")+"</span>":"")+"<span style='flex:1'></span>"
      +(lyricsOn()?((()=>{const f=c.words[0]&&c.words[0].i>=0&&(realWords||[])[c.words[0].i], h=+(f&&f.lhold)||0;
          return "<button type='button' class='cbtn"+(h?" on":"")+"' data-lhold='"+k+"' title='📌 Keep this block on screen while the next one plays (click again — next two, again — off). For dates, workout names'>"+(h?"📌 +"+h:"📌 hold")+"</button>";})())
        +(c.words.some(w=>{const r=w.i>=0&&(realWords||[])[w.i];return r&&LYR_OVR.some(q=>r[q]!=null);})?"<button type='button' class='cbtn' data-lreset='"+k+"' title='Reset to original: auto layout without manual roles or offsets'>↺</button>":""):"")
      +(k<caps.length-1?"<button type='button' class='cbtn cmerge' data-cmerge='"+k+"' title='Merge this caption with the next one'>⊕ merge ↓</button>":"")
      +"<button type='button' class='cbtn' data-cmenu='"+k+"' title='Caption actions'>⋯</button></div>"
      +"<div class='ctext' contenteditable='true' spellcheck='false' data-c='"+k+"'>"
      +c.lines.map(l=>"<div class='cline'>"+l.map(w=>{const dt=w.i>=0&&typeof dateAt==="function"&&dateAt(w.i);
          const rw=w.i>=0?(realWords||[])[w.i]:null, pp=rw&&rw.paint&&PALC[rw.paint];
          return "<span data-wi='"+w.i+"' class='w"+(w.accent?" wacc":"")+(dt?" wdate":"")+(w.i>=R[0]&&w.i<=R[1]?" wsel":"")+"'"+(w.accent?" style='color:"+acol(w)+"'":(pp?" style='color:"+pp.color+"'":""))+">"+esc(w.text)+"</span>";}).map((h,q,arr)=>q<arr.length-1&&l[q].i>=0?h+"<span class='wgap' contenteditable='false' data-gi='"+l[q].i+"' title='Split here: new line / new caption'> </span>":h).join("")+"</div>").join("")
      +"</div></div></div>";}).join("")||"<div class='chint'>No captions yet.</div>";
  box.scrollTop=st;
  if(_capWR)setTimeout(capWordTool,0);
  if(_capsCaret!=null){const sp=box.querySelector("[data-wi='"+_capsCaret+"']"); _capsCaret=null;
    if(sp){const card=sp.closest(".ctext"); card.focus(); const r=document.createRange(); r.setStart(sp.firstChild||sp,0); r.collapse(true); const s=window.getSelection(); s.removeAllRanges(); s.addRange(r);}}
  else if(focused){/* the caret was lost by the rebuild — leave focus on the box */}
  capsHelp(); requestAnimationFrame(fitTextList); requestAnimationFrame(capPoolPaint);
}
// the word BEFORE the caret (a break goes after it) — inside one caption card
function capCaretWord(card){
  const sel=window.getSelection(); if(!sel.rangeCount)return -1;
  const n=sel.anchorNode, off=sel.anchorOffset, el=n&&(n.nodeType===1?n:n.parentElement);
  if(!card.contains(el))return -1;
  const spans=[...card.querySelectorAll("[data-wi]")];
  const sp=el.closest&&el.closest("[data-wi]");
  if(sp){const j=spans.indexOf(sp); return (n.nodeType===3&&off===0)?j-1:j;}
  // caret between spans / at a line start: the last span that comes before the caret
  const r=sel.getRangeAt(0); let j=-1;
  spans.forEach((x,q)=>{const rr=document.createRange(); rr.selectNode(x); if(rr.compareBoundaryPoints(Range.END_TO_START,r)<=0)j=q;});
  return j;
}
function capBreak(card,kind){
  const k=+card.dataset.c, c=_caps[k]; if(!c)return;
  const spans=[...card.querySelectorAll("[data-wi]")], j=capCaretWord(card);
  if(j<0||j>=spans.length-1){setStatus(kind==="nl"?"↵ Place the cursor between words — a new line starts there.":"✂ Place the cursor between words — a new caption starts there.","");return;}
  const i=+spans[j].dataset.wi; if(i<0)return; txtSnap(kind==="nl"?"↵ line":"✂ caption");
  const ws=(realWords||[]).map(w=>({...w})), on=ws[i].brk!==kind;
  ws[i].brk=on?kind:null; _capsCaret=+spans[j+1].dataset.wi;
  if(kind==="soft"&&on&&ws[i+1])unmergeAt(+ws[i+1].start);
  if(kind==="nl"&&on){   // 2.23.1: ↵ splits THIS caption into lines — pin its edges so the phrase wrap can't move a word into the caption above
    const own=(c.words||[]).map(w=>w.i).filter(x=>x>=0), f=Math.min(...own), l=Math.max(...own);
    if(own.length){ if(f>0&&!ws[f-1].brk)ws[f-1].brk="soft"; if(l<ws.length-1&&!ws[l].brk)ws[l].brk="soft"; }}
  commitWords(ws);
  setStatus(kind==="nl"?(on?"↵ New line after «"+ws[i].word+"». Shift+Enter there again — remove.":"↵ Line break removed."):(on?"✂ New caption from «"+(ws[i+1]||{}).word+"». Enter there again — merge back.":"Captions merged."),"ok");
}
function capMerge(k){
  const c=_caps[k], n=_caps[k+1]; if(!c||!n)return;
  const lw=c.words[c.words.length-1]; if(!lw)return; txtSnap("⊕ merge");
  const ws=(realWords||[]).map(w=>({...w})), w=ws[lw.i], nx=ws[lw.i+1];
  if(w&&w.brk==="soft"){w.brk=null; commitWords(ws); setStatus("⊕ Merged with the next caption.","ok"); return;}
  const lines=c.lines.length+n.lines.length;
  if(lines>4){setStatus("⊕ Combined would be "+lines+" lines — too many for one caption.","");return;}
  const end=/[.!?…]["»”']?$/.test(w&&w.word||""), pause=nx?(+nx.start-(+w.end)):0;
  if(end||pause>0.5){   // split by a sentence end / a pause → the designer says «together anyway»
    w.brk="join";
    const mine=capRec(k), theirs=capRec(k+1);
    const maxL=+((mine&&mine.diff&&mine.diff.maxLines)||readControls().maxLines||2);
    if(lines>maxL||mine||theirs){   // own styles / more lines → one region over both, or the region edge would split them again
      const diff={...((theirs&&theirs.diff)||{}),...((mine&&mine.diff)||{})}, name=(mine&&mine.name)||null;
      const arr=curPhraseStyles(); [mine,theirs].forEach(m=>{const i=m?arr.indexOf(m):-1; if(i>=0)arr.splice(i,1);});
      mergeRec(c,n,mine,theirs,diff,name,Math.max(lines,maxL)); _effCache={k:"",t:0,v:null};}
    commitWords(ws);
    setStatus("⊕ Merged"+(end?" due to sentence end":" due to a pause "+pause.toFixed(1)+" s")+". To split again — Enter between them.","ok");
    return;}
  // a scene cut between them: «together anyway» means across the cut
  {const cl=((variants[activeVar]&&variants[activeVar].cuts)||[]).map(Number);
   if(nx&&cl.some(c=>+w.start<c&&c<=+nx.start)){w.brk="join"; commitWords(ws); setStatus("⊕ Merged across a cut — the caption stays on screen through the cut. To split, press Enter between them.","ok"); return;}}
  // the next caption only exists because this one hit the style's line limit → give THESE two
  // captions room for all their lines (their own style: more lines), so they become one
  const mine=capRec(k), theirs=capRec(k+1), diff={...((theirs&&theirs.diff)||{}),...((mine&&mine.diff)||{})}, name=(mine&&mine.name)||null;
  const arr=curPhraseStyles();
  [mine,theirs].forEach(m=>{const i=m?arr.indexOf(m):-1; if(i>=0)arr.splice(i,1);});
  const m=mergeRec(c,n,mine,theirs,diff,name,lines);
  _effCache={k:"",t:0,v:null}; if(typeof invalidateLayout==="function")invalidateLayout(); scheduleExact();
  if(typeof saveProjectSoon==="function")saveProjectSoon();
  setStatus("⊕ Merged: one caption for "+lines+" lines. To revert — right-click → ↺ Same style as all.","ok");
}
// a merged pair keeps what each caption had, so splitting it again gives each its own style back
// (instead of the first caption's look spreading over the second one — «everything went UPPERCASE»)
function mergeRec(c,n,mine,theirs,diff,name,lines){
  const snap=(x,a,b)=>({start:a,end:b,diff:x&&x.diff?{...x.diff}:null,name:x&&x.name||null,parts:x&&x.parts||null});
  const m=recFor(c.a,n.next,true); m.diff={...diff,maxLines:lines}; if(name)m.name=name;
  m.parts=[].concat(mine&&mine.parts?mine.parts:[snap(mine,fl3(c.a),fl3(n.a-0.0005))], theirs&&theirs.parts?theirs.parts:[snap(theirs,fl3(n.a),fl3(n.next-0.0005))]);
  return m;
}
// a new caption (Shift+Enter) inside a merged pair → undo the merge there: the parts get their own styles back
function unmergeAt(t){
  const arr=curPhraseStyles(), m=arr.find(x=>x.parts&&t>x.start&&t<x.end); if(!m)return false;
  arr.splice(arr.indexOf(m),1);
  m.parts.forEach(p=>{if(p.diff&&Object.keys(p.diff).length||p.name||p.parts){const q={start:p.start,end:p.end,diff:p.diff||{}}; if(p.name)q.name=p.name; if(p.parts)q.parts=p.parts; arr.push(q);}});
  arr.sort((x,y)=>x.start-y.start); _effCache={k:"",t:0,v:null}; return true;
}
// ↩ Text undo for Captions edits (words, breaks, merges, characters, accents): Cmd+Z / Cmd+Shift+Z.
// Clip-level steps (cut, re-voice, Seedance) keep their own history.
var _txtUndo=[], _txtRedo=[];
function txtState(withTitles){const s={v:variants[activeVar],words:(realWords||[]).map(w=>({...w})),ps:JSON.parse(JSON.stringify(curPhraseStyles()))}; if(withTitles)s.titles=cloneTitles(titles); return s;}   // 2.19: a title gesture keeps the titles too
function txtSnap(label,withTitles){const st=txtState(withTitles); st.label=label||""; _txtUndo.push(st); if(_txtUndo.length>100)_txtUndo.shift(); _txtRedo=[];}
function txtApply(st){if(st.titles){titles.splice(0,titles.length,...cloneTitles(st.titles)); syncTitlesToClip(); renderTitles(); if(typeof renderLocTitles==="function")renderLocTitles(); if(typeof scheduleExact==="function")scheduleExact();}
  const arr=curPhraseStyles(); arr.splice(0,arr.length,...JSON.parse(JSON.stringify(st.ps))); _effCache={k:"",t:0,v:null};
  _capWR=null; sentToolHide(); commitWords(st.words.map(w=>({...w}))); if(typeof saveProjectSoon==="function")saveProjectSoon();}
function txtUndo(){const v=variants[activeVar]; while(_txtUndo.length&&_txtUndo[_txtUndo.length-1].v!==v)_txtUndo.pop();
  const st=_txtUndo.pop(); if(!st){setStatus("↩ Nothing to undo in captions.","");return false;}
  const cur=txtState(!!st.titles); cur.label=st.label; _txtRedo.push(cur); txtApply(st); setStatus("↩ Restored"+(st.label?": "+st.label:"")+". Cmd+Shift+Z — redo.","ok"); return true;}
function txtRedo(){const v=variants[activeVar]; while(_txtRedo.length&&_txtRedo[_txtRedo.length-1].v!==v)_txtRedo.pop();
  const st=_txtRedo.pop(); if(!st)return false; const cur=txtState(!!st.titles); cur.label=st.label; _txtUndo.push(cur); txtApply(st); setStatus("↪ Redo"+(st.label?": "+st.label:"")+".","ok"); return true;}
// 🎭 the caption's character = the paint all its words share (null if mixed / none)
function capPaint(c){const ws=realWords||[]; let id; for(const w of c.words){const p=(w.i>=0&&ws[w.i]&&ws[w.i].paint)||null; if(id===undefined)id=p; else if(id!==p)return null;} return id||null;}
function capSetChar(k,id){const c=_caps[k]; if(!c)return; const off=capPaint(c)===id; const P=readPalette().find(p=>p.id===id);
  paintWords(c.words.map(w=>w.i).filter(i=>i>=0),off?null:id,"cap");
  setStatus(off?"🎭 Caption "+(k+1)+": character removed.":"🎭 Caption "+(k+1)+" — "+((P&&P.name)||"character")+".","ok");}
// a word clicked in a caption → it is selected and the word bar opens right above it
var _capWR=null;   // [i0, i1] words selected by click / Shift+click
function capWordSel(i0,i1){_capWR=i0<0?null:[Math.min(i0,i1),Math.max(i0,i1)]; _wSel=_capWR?_capWR[0]:-1;
  const box=$("transcriptCaps"); if(box)box.querySelectorAll(".ccard .w").forEach(x=>{const i=+x.dataset.wi; x.classList.toggle("wsel",!!_capWR&&i>=_capWR[0]&&i<=_capWR[1]);});
  if(_capWR)capWordTool(); else sentToolHide();}
function capWordTool(){
  const R=_capWR, box=$("transcriptCaps"); if(!R||!box||txtView!=="caps"){sentToolHide();return;}
  const a=box.querySelector(".ctext [data-wi='"+R[0]+"']"), b=box.querySelector(".ctext [data-wi='"+R[1]+"']")||a; if(!a){sentToolHide();return;}
  wordToolOpen(R[0],R[1],(()=>{const r1=a.getBoundingClientRect(), r2=b.getBoundingClientRect(); const l=Math.min(r1.left,r2.left), rt=Math.max(r1.right,r2.right);
    const cd=a.closest(".ctext"), ct=cd?cd.getBoundingClientRect().top:Math.min(r1.top,r2.top);   // above the caption's text, so the bar never covers its other words
    return {left:l,top:ct,width:rt-l};})(),true);}
// one bar for Captions (click / Shift+click / drag) and Sentences (drag): 🎭 characters · ✦ accents · ✎ · ✕
function wordToolOpen(i0,i1,rect,caps){
  let t=$("sentTool");
  if(!t){t=document.createElement("div");t.id="sentTool";t.className="senttool";document.body.appendChild(t);
    t.addEventListener("mousedown",e=>e.preventDefault());}
  const ws=realWords||[], W=ws.slice(i0,i1+1), txt=W.map(w=>w.word||w.text||"").join(" ");
  const esc=x=>String(x==null?"":x).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/'/g,"&#39;");
  const CH=charsOn()?readPalette():[], same=k=>W.length&&W.every(w=>(w[k]||null)===(W[0][k]||null))?(W[0][k]||null):undefined;
  const cp=same("paint"), AK=w=>!w.accent?null:((w.accent===true||!accList().some(a=>a.id===w.accent))?"a1":w.accent);
  const ak=W.length&&W.every(w=>AK(w)===AK(W[0]))?AK(W[0]):undefined;
  let h="", opt="";
  if(CH.length)h+=CH.map(p=>"<button type='button' class='cdot"+(cp===p.id?" on":"")+"' data-tch='"+p.id+"' title='"+esc(p.name)+"' style='background:"+esc(p.color)+(p.stroke?";box-shadow:0 0 0 2px "+esc(p.stroke):"")+"'></button>").join("")
    +(W.some(w=>w.paint)?"<button type='button' class='stx' data-tch='' title='No character'>⊘</button>":"")+"<span class='stsep'></span>";
  if(lyricsOn()){const effRole=w=>{if(w.lrole)return w.lrole; const ev=(serverLayout||[]).find(e=>e.lyric&&e.lyric.words&&e.lines[0].some(q=>Math.abs(+q.start-(+w.start))<0.005));
      const p=ev&&ev.lyric.words.find(q=>ev.lines[0][+q.i]&&Math.abs(+ev.lines[0][+q.i].start-(+w.start))<0.005); return p?p.role:null;};
    const rs=W.map(effRole), lr=rs.every(r=>r===rs[0])?rs[0]:undefined; h+=[["hero","A⁺","Main — large, colored"],["mid","A","Medium"],["small","a","Minor — white, small"]].map(([k,l,tt])=>"<button type='button' class='stacc"+(lr===k?" on":"")+"' data-trole='"+k+"' title='"+tt+"'>"+l+"</button>").join("")
    +(W.some(w=>w.lrole)?"<button type='button' class='stx' data-trole='' title='Role — auto'>↺</button>":"")
    +"<button type='button' class='stx' data-tsz='0.9' title='Smaller — just these words'>A−</button><button type='button' class='stx' data-tsz='1.1' title='Bigger — just these words'>A+</button>"
    +(W.some(w=>w.lsc)?"<button type='button' class='stx' data-tsz='1' title='Size as the line'>↺</button>":"")
    +"<span class='stsep'></span>";}
  {const fx=W.length&&W.every(w=>(w.fx||null)===(W[0].fx||null))?(W[0].fx||null):undefined, fs=same("fxs"), ff=same("fxf");   // ✦ word effects — for every selected word
    const SV=d=>"<svg viewBox='0 0 20 20' width='16' height='16' fill='none' stroke='currentColor' stroke-width='1.8' stroke-linecap='round' stroke-linejoin='round'>"+d+"</svg>";
    const IC={pulse:SV("<path d='M2 10h4l2-5 3 10 2-5h5'/>"),glow:SV("<circle cx='10' cy='10' r='3.2'/><path d='M10 2v2.5M10 15.5V18M2 10h2.5M15.5 10H18M4.3 4.3l1.8 1.8M13.9 13.9l1.8 1.8M4.3 15.7l1.8-1.8M13.9 6.1l1.8-1.8'/>"),
      flicker:SV("<path d='M11 2L5 11h4l-1 7 6-9h-4z'/>"),wave:SV("<path d='M2 11c2-4 4-4 6 0s4 4 6 0 3-3 4-1'/>"),shake:SV("<path d='M2 10l2-4 2 8 2-8 2 8 2-8 2 8 2-4'/>"),
      ladder:SV("<path d='M3 16v-3M8 16v-6M13 16v-9M18 16V4'/>"),marker:SV("<path d='M3 15h14'/><path d='M6 12l6-7 3 2.5-6 7H6z'/>"),circle:SV("<path d='M15 5C9 1 2 5 2 10s5 7 9 6 8-4 7-8-6-5-11-3'/>")};
    const fx2=W.length&&W.every(w=>(w.fx2||(w.fx==="marker"?"marker":null))===(W[0].fx2||(W[0].fx==="marker"?"marker":null)))?(W[0].fx2||(W[0].fx==="marker"?"marker":null)):undefined, mv=fx==="marker"?null:fx;
    h+=[["wave","Wave — letters rise and fall"],["shake","Shake — nervous jitter"],["ladder","Ladder — letters grow like steps"]]
      .map(([k,tt])=>"<button type='button' class='stfx"+(mv===k?" on":"")+"' data-tfx='"+k+"' title='Move · "+tt+(mv===k?" — click again to remove":"")+"'>"+IC[k]+"</button>").join("")
      +"<span class='stsep thin'></span>"
      +[["marker","Marker — a highlighter stripe passes over"],["pulse","Pulse — the word beats"],["glow","Glow — a soft halo"],["flicker","Flicker — neon drop-outs"],["circle","Circle — a pen loop round the word"]]   /* 2.25.3: Pulse / Glow / Flicker back (Val), they were out since 2.2.44 */
      .map(([k,tt])=>"<button type='button' class='stfx look"+(fx2===k?" on":"")+"' data-tfx2='"+k+"' title='Look (mixes with a move) · "+tt+(fx2===k?" — click again to remove":"")+"'>"+IC[k]+"</button>").join("");
    h+="<span class='stsep'></span>";
    // the effect's settings: a quiet second line, only once a word has an effect
    if((mv&&mv!=="none")||(fx2&&fx2!=="none"))opt="<div class='stopt'><label>tempo <select class='stsel' data-tfxs title='How fast the effect moves (not how many times)'>"+[[0.5,"slow"],[0.75,"calm"],[1,"normal"],[1.5,"fast"],[2,"faster"]].map(([v,l])=>"<option value='"+v+"'"+(Math.abs((+fs||1)-v)<1e-3?" selected":"")+">"+l+"</option>").join("")+"</select></label>"
      +"<label>frames <select class='stsel' data-tfxf title='Effect frame rate («on twos»)'>"+[[0,"default"],[24,"24 fps"],[15,"15 · ×2"],[12,"12 fps"],[8,"8 · choppy"]].map(([v,l])=>"<option value='"+v+"'"+((+ff||0)===v?" selected":"")+">"+l+"</option>").join("")+"</select></label>"
      +(fx2==="marker"?"<label title='The marker stripe colour. auto: the word colour, or yellow under a dark word'>colour <span class='stseg'><button type='button' class='"+(same("fxc")?"":"on")+"' data-tfxc='auto'>auto</button></span> <input type='color' class='stcol' data-tfxcol value='"+(same("fxc")||"#ffe24d")+"'></label>":"")   /* 2.22.7 */
      +((mv&&mv!=="none")||(fx2&&fx2!=="marker"&&fx2!=="circle")?"<span class='stseg'><button type='button' class='"+(same("fxo")?"":"on")+"' data-tfxo='0' title='Keeps going while the word is on screen'>loop</button><button type='button' class='"+(same("fxo")?"on":"")+"' data-tfxo='1' title='Plays once when the word is said, then the word rests'>once</button></span>":"")+"</div>";}
  h+=accList().map((a,i)=>"<button type='button' class='stacc"+(ak===a.id?" on":"")+"' data-tacc='"+a.id+"' title='"+esc(accName(a,i))+(ak===a.id?" — click again to remove":"")+" (look: Style → ✦ Accents)'><i style='background:"+esc(a.accentColor||"#ff5a2c")+"'></i>✦ "+(i+1)+"</button>").join("")
    +"<button type='button' class='stx' data-tacc='+' title='New accent (Style → ✦ Accents)'>＋</button>";
  if(caps){h+="<span class='stsep'></span>"
    +(W.some(w=>w.accent||w.paint||w.lrole)?"<button type='button' class='stx' data-tclear title='Clear: remove accent, character and role (words stay). To delete words — Delete / Backspace'>⊘ Clear</button>":"");}
  // 2.2.45: no echo of the chosen word (it is right there) — instead ✎ Custom = right-click → «This caption’s style…»
  if(!caps)h+="<span class='stnote'>«"+esc(txt.slice(0,26))+"»</span>";   // 2.2.48: no 🎨 Custom here — it is a caption action (right-click → This caption’s style…)
  t.innerHTML="<div class='strow'>"+h+"</div>"+opt;
  const idx=[];for(let i=i0;i<=i1;i++)idx.push(i);
  const after=()=>{if(!caps){sentToolHide(); window.getSelection().removeAllRanges();}};
  t.querySelectorAll("[data-tch]").forEach(b=>b.onclick=e=>{e.stopPropagation(); const id=b.dataset.tch||null, off=id&&cp===id;
    paintWords(idx,off?null:id,"word"); after();
    setStatus(off||!id?"🎭 Word character removed.":"🎭 «"+txt.slice(0,30)+"» — "+((CH.find(p=>p.id===id)||{}).name||"character")+".","ok");});
  t.querySelectorAll("[data-tacc]").forEach(b=>b.onclick=e=>{e.stopPropagation(); let id=b.dataset.tacc;
    if(id==="+"){accAdd(); const L=accList(); id=L[L.length-1].id; if(typeof insTab==="function"){/* stay here; the look is set in Style */}}
    const off=ak===id&&b.dataset.tacc!=="+"; sentAccent(i0,i1,off?null:id,caps);});
  const setFx=(patch,msg)=>{if(typeof txtSnap==="function")txtSnap("✦ word effect"); const W2=(realWords||[]).map(w=>({...w}));
    for(let j=i0;j<=i1;j++){const w=W2[j]; if(!w)continue; Object.keys(patch).forEach(k=>{if(patch[k]==null)delete w[k]; else w[k]=patch[k];});}
    if(caps)_capWR=[i0,i1]; commitWords(W2); setStatus(msg,"ok"); setTimeout(()=>{try{const r2=t.getBoundingClientRect(); wordToolOpen(i0,i1,{left:r2.left,top:r2.bottom+8,width:r2.width},caps);}catch(_){}},60);};
  t.querySelectorAll("[data-tsz]").forEach(b=>b.onclick=e=>{e.stopPropagation(); const f=+b.dataset.tsz;
    if(typeof txtSnap==="function")txtSnap("⤢ word size"); const W2=(realWords||[]).map(w=>({...w}));
    for(let j=i0;j<=i1;j++){const w=W2[j]; if(!w)continue; const v=f===1?1:Math.max(0.2,Math.min(6,(+w.lsc||1)*f)); if(Math.abs(v-1)<0.02)delete w.lsc; else w.lsc=+v.toFixed(2);}
    if(caps)_capWR=[i0,i1]; commitWords(W2); setStatus(f===1?"⤢ Size as the line.":"⤢ «"+txt.slice(0,30)+"» "+(f>1?"bigger":"smaller")+" ("+Math.round(((W2[i0]&&W2[i0].lsc)||1)*100)+"%). Cmd+Z — undo.","ok");
    setTimeout(()=>{try{const r2=t.getBoundingClientRect(); wordToolOpen(i0,i1,{left:r2.left,top:r2.bottom+8,width:r2.width},caps);}catch(_){}},60);});
  t.querySelectorAll("[data-tfx2]").forEach(b=>b.onclick=e=>{e.stopPropagation(); const k=b.dataset.tfx2, off=W.every(w=>(w.fx2||(w.fx==="marker"?"marker":""))===k);
    const W2fix=W.some(w=>w.fx==="marker")?{fx:null}:{};
    setFx(Object.assign(W2fix,{fx2:off?null:k}),off?"✦ Look removed from «"+txt.slice(0,30)+"».":"✦ «"+txt.slice(0,30)+"» — "+b.title.split(" · ")[1].split(" —")[0]+((W[0]&&W[0].fx&&W[0].fx!=="marker")?" + "+W[0].fx:"")+". Tempo, frames, loop — the line below.");});
  t.querySelectorAll("[data-tfx]").forEach(b=>b.onclick=e=>{e.stopPropagation(); const k=b.dataset.tfx, off=W.every(w=>w.fx===k);
    setFx(off?{fx:null}:{fx:k},off?"✦ Effect removed from «"+txt.slice(0,30)+"».":"✦ «"+txt.slice(0,30)+"» — "+b.title.split(" —")[0]+" ("+W.length+" word"+(W.length>1?"s":"")+"). Speed and frame rate — right here.");});
  {const sp=t.querySelector("[data-tfxs]"); if(sp){sp.onmousedown=e=>e.stopPropagation(); sp.onchange=e=>{e.stopPropagation(); const v=+sp.value; setFx({fxs:Math.abs(v-1)<1e-3?null:v},"✦ Effect speed "+sp.options[sp.selectedIndex].text+".");};}
   const fp=t.querySelector("[data-tfxf]"); if(fp){fp.onmousedown=e=>e.stopPropagation(); fp.onchange=e=>{e.stopPropagation(); const v=+fp.value; setFx({fxf:v||null},"✦ Effect frame rate: "+fp.options[fp.selectedIndex].text+".");};}
   {const mc=t.querySelector("[data-tfxcol]"); if(mc){mc.onmousedown=e=>e.stopPropagation(); mc.onclick=e=>e.stopPropagation(); mc.onchange=e=>{e.stopPropagation(); setFx({fxc:mc.value},"🖍 Marker colour "+mc.value+".");};}
    const ma=t.querySelector("[data-tfxc]"); if(ma)ma.onclick=e=>{e.stopPropagation(); setFx({fxc:null},"🖍 Marker colour: auto (the word colour, yellow under a dark word).");};}
   t.querySelectorAll("[data-tfxo]").forEach(lo=>lo.onclick=e=>{e.stopPropagation(); const once=lo.dataset.tfxo==="1"; setFx({fxo:once?true:null},once?"✦ Plays once when the word is said, then the word rests.":"↻ Loops while the word is on screen.");});}
  t.querySelectorAll("[data-trole]").forEach(b=>b.onclick=e=>{e.stopPropagation(); lyrRole(i0,i1,b.dataset.trole||null);
    setStatus(b.dataset.trole?"🎵 «"+txt.slice(0,30)+"» — "+({hero:"main",mid:"medium",small:"small"})[b.dataset.trole]+".":"🎵 Role — automatic.","ok");});
  const ed=t.querySelector("[data-tedit]"); if(ed)ed.onclick=e=>{e.stopPropagation(); const sp=$("transcriptCaps").querySelector(".ctext [data-wi='"+i0+"']"); sentToolHide(); _capWR=null; if(sp)capEditWord(sp);};
  const cl=t.querySelector("[data-tclear]"); if(cl)cl.onclick=e=>{e.stopPropagation(); capClearFormat(i0,i1);};
  const cu=t.querySelector("[data-tcustom]"); if(cu)cu.onclick=e=>{e.stopPropagation(); const k=(_caps||[]).findIndex(c=>c.words.some(w=>w.i===i0)), c=_caps[k]; if(!c)return;
    sentToolHide(); _capWR=null; try{if(document.activeElement&&document.activeElement.blur)document.activeElement.blur();}catch(_){}   // out of the caption text — Space plays again
    sentEditStart(k,undefined,[c.a,c.next]);};
  t.style.display="flex";
  const r=rect||{left:0,top:0,width:0}; const w=t.offsetWidth||260;
  t.style.left=Math.max(8,Math.min(window.innerWidth-w-8,r.left+r.width/2-w/2))+"px";
  t.style.top=Math.max(8,r.top-t.offsetHeight-8)+"px";
}
// ↵ / ✂ BEFORE word i: a new line (nl) or a new caption (soft) starts with it; the same again = undo the break
// ⤒ join the line of word i to the line above (one line) — or, if they are joined already, let them
// wrap again. An automatic wrap has no marker to remove, so the words of both lines are «glued».
function capJoinLine(i){const c=(_caps||[]).find(c=>c.words.some(w=>w.i===i)); if(!c)return;
  const li=c.lines.findIndex(l=>l.some(w=>w.i===i)), ws=(realWords||[]).map(w=>({...w}));
  const glued=c.lines[li].concat(li>0?c.lines[li-1]:[]).filter(w=>w.i>=0).length>1&&c.lines[li].every((w,k,a)=>k===a.length-1||(ws[w.i]&&ws[w.i].brk==="glue"));
  if(li<=0){ // first line: un-glue it if it was joined, else nothing to join
    const own=c.lines[0].filter(w=>w.i>=0); if(own.length>1&&own.slice(0,-1).every(w=>ws[w.i]&&ws[w.i].brk==="glue")){if(typeof txtSnap==="function")txtSnap("⤓ unjoin line"); own.slice(0,-1).forEach(w=>{delete ws[w.i].brk;}); commitWords(ws); setStatus("⤓ The line wraps by itself again.","ok");}
    else setStatus("⤒ «"+(ws[i]&&ws[i].word)+"» is on the first line — select a word on the line BELOW to join it up.",""); return;}
  const both=c.lines[li-1].concat(c.lines[li]).filter(w=>w.i>=0); if(typeof txtSnap==="function")txtSnap("⤒ join lines");
  both.slice(0,-1).forEach(w=>{const b=ws[w.i].brk; if(!b||b==="nl"||(b==="soft"&&ws[w.i].title))ws[w.i].brk="glue";});   // a ↵ of yours between them goes too (2.21.1: and a stray Enter inside a title)
  _capWR=[i,i]; _wSel=i; commitWords(ws);
  setStatus("⤒ «"+both.map(w=>w.text).join(" ")+"» — one line. Shift+Backspace on its first line — let it wrap again. Cmd+Z to undo.","ok");}
function capBreakBefore(i,kind){
  const ws=(realWords||[]).map(w=>({...w})); if(i<=0||!ws[i]||!ws[i-1])return;
  const c=(_caps||[]).find(c=>c.words.some(w=>w.i===i)), first=c&&c.words.length&&c.words[0].i===i;
  if(first&&ws[i-1].brk!==kind&&kind==="soft"){setStatus("✂ «"+ws[i].word+"» already starts the caption.","");return;}
  if(first&&kind==="nl"){setStatus("↵ «"+ws[i].word+"» — first word of the caption. To join it to the previous caption — ⊕ merge.","");return;}
  if(typeof txtSnap==="function")txtSnap(kind==="nl"?"↵ line":"✂ caption");
  const on=ws[i-1].brk!==kind; ws[i-1].brk=on?kind:null;
  if(kind==="soft"&&on)unmergeAt(+ws[i].start);
  _capWR=[i,i]; _wSel=i; commitWords(ws);
  setStatus(kind==="nl"?(on?"↵ New line from «"+ws[i].word+"». Shift+Enter again — remove.":"↵ Line break removed."):(on?"✂ New caption from «"+ws[i].word+"». Enter again — undo.":"Captions merged back."),"ok");}
// the same keys work when the card lost focus after a change (the list re-renders) — as long as a word is selected
// …but only while you work in the Captions list: a click on the timeline / the picture gives ← → back
// to the player (one frame), Enter to nothing — the selected word no longer "steals" the keys
var _capKb=false;
// 🖱 right button: never starts a drag (a block used to stick to the pointer after the menu closed),
// and the browser's own menu shows only where it helps — text fields; everywhere else ours or none
window.addEventListener("pointerdown",e=>{if(e.button===2)e.stopPropagation();},true);
window.addEventListener("mousedown",e=>{if(e.button===2)e.stopPropagation();},true);
window.addEventListener("contextmenu",e=>{if(e.defaultPrevented)return; const t=e.target;
  if(t&&(t.isContentEditable||t.tagName==="INPUT"||t.tagName==="TEXTAREA"||(t.closest&&t.closest("[contenteditable='true'],.cedit"))))return;
  e.preventDefault();});
document.addEventListener("pointerdown",e=>{const t=e.target; _capKb=!!(t&&t.closest&&t.closest("#transcriptCaps,#sentTool,.senttool"));},true);
document.addEventListener("keydown",e=>{ if(typeof txtView==="undefined"||txtView!=="caps"||!_capWR||!_capKb)return;
  const tg=e.target, tag=(tg&&tg.tagName)||""; if(tag==="INPUT"||tag==="TEXTAREA"||tag==="SELECT")return;
  if(tg&&tg.closest&&tg.closest("#transcriptCaps .ctext"))return;   // the card's own handler has it
  if(e.metaKey||e.ctrlKey||e.altKey)return;
  if(e.key==="Enter"){e.preventDefault(); capBreakBefore(_capWR[0],e.shiftKey?"nl":"soft");}
  else if(e.key==="ArrowLeft"||e.key==="ArrowRight"){e.preventDefault(); capWordStep(e.key==="ArrowLeft"?-1:1,e.shiftKey);}
  else if(e.key==="Backspace"&&e.shiftKey){e.preventDefault(); capJoinLine(_capWR[0]);}   // ⤒ this line joins the one above
  else if(e.key==="Backspace"||e.key==="Delete"){e.preventDefault(); const R=_capWR; capWordSel(-1); capDeleteWords(R[0],R[1]);}
  else if(e.key==="F2"){e.preventDefault(); const sp=document.querySelector("#transcriptCaps .ctext [data-wi='"+_capWR[0]+"']"); if(sp){_capWR=null; sentToolHide(); capEditWord(sp);}}
  else if(e.key==="Escape"){capWordSel(-1);}
});
// ← / → : the next word (any caption), the playhead follows; Shift extends the selection
function capWordStep(d,ext){const n=(realWords||[]).length; if(!_capWR||!n)return;
  const cur=d<0?_capWR[0]:_capWR[1], j=Math.max(0,Math.min(n-1,cur+d));
  if(ext)capWordSel(Math.min(_wSel,j),Math.max(_wSel,j)); else capWordSel(j,j);
  const w=realWords[j]; if(w&&videoLoaded){if(!video.paused)video.pause(); video.currentTime=Math.max(0,+w.start+0.5/fps()); if(typeof scheduleExact==="function")scheduleExact();}
  const sp=document.querySelector("#transcriptCaps .ctext [data-wi='"+j+"']"); if(sp)panelScroll(sp,"nearest");}
// ⊘ the words stay, their look goes back to the caption style (accent, character, lyric role)
function capClearFormat(i0,i1){ if(typeof txtSnap==="function")txtSnap("⊘ word style");
  const ws=(realWords||[]).map(w=>({...w})); for(let i=i0;i<=i1&&i<ws.length;i++){["accent","paint","paintBy","lrole","lcol"].forEach(k=>delete ws[i][k]);}
  commitWords(ws); setStatus("⊘ Word style removed — words match the caption again. Cmd+Z to undo.","ok");}
function capDeleteWords(i0,i1){
  if(i0===i1)return capDeleteWord(i0);
  const ws=(realWords||[]).map(x=>({...x})); const gone=ws.slice(i0,i1+1).map(w=>w.word).join(" "), last=ws[i1]; txtSnap("✕ «"+gone.slice(0,30)+"»");
  if(i0>0&&last&&last.brk&&!ws[i0-1].brk)ws[i0-1].brk=last.brk;
  ws.splice(i0,i1-i0+1); _wSel=-1; commitWords(ws);
  setStatus("✕ «"+gone.slice(0,40)+"» removed from captions (sound unchanged). Cmd+Z — restore.","ok");
}
// ✎ edit ONE word right in the caption card: Enter / click away = save, Esc = cancel.
// Several words («twenty eight» → «28 days») share the old word's time; empty = delete the word.
function capEditWord(sp){
  const i=+sp.dataset.wi, w=(realWords||[])[i]; if(!w)return;
  const inp=document.createElement("input"); inp.type="text"; inp.className="cedit"; inp.value=w.word||w.text||"";
  inp.style.width=Math.max(60,sp.offsetWidth+30)+"px";
  sp.replaceWith(inp); inp.focus(); inp.select();
  let done=false;
  const finish=save=>{if(done)return; done=true;
    if(!save){renderCapsView(true);return;}
    const v=inp.value.trim();
    if(v===(w.word||w.text||"").trim()){renderCapsView(true);return;}
    if(!v){capDeleteWord(i);return;}
    txtSnap("✎ «"+(w.word||"")+"»"); const toks=v.split(/\s+/), a=+w.start, b=+w.end, step=(b-a)/toks.length;
    const ws=(realWords||[]).map(x=>({...x}));
    ws.splice(i,1,...toks.map((t,j)=>({...w,word:t,start:+(a+j*step).toFixed(3),end:+(a+(j+1)*step).toFixed(3),
      brk:j===toks.length-1?(w.brk||null):null,manual:true})));
    commitWords(ws); setStatus("✎ «"+(w.word||"")+"» → «"+v+"»","ok");};
  inp.addEventListener("keydown",e=>{e.stopPropagation(); if(e.key==="Enter"){e.preventDefault();finish(true);} else if(e.key==="Escape"){e.preventDefault();finish(false);}});
  inp.addEventListener("blur",()=>finish(true));
  ["beforeinput","paste","input"].forEach(ev=>inp.addEventListener(ev,e=>e.stopPropagation()));
}
function capDeleteWord(i){
  const ws=(realWords||[]).map(x=>({...x})), w=ws[i]; if(!w)return; txtSnap("✕ «"+(w.word||"")+"»");
  if(i>0&&w.brk&&!ws[i-1].brk)ws[i-1].brk=w.brk;   // the break it carried stays where it was
  ws.splice(i,1); _wSel=-1; commitWords(ws);
  setStatus("✕ «"+(w.word||"")+"» removed from captions (sound unchanged). Cmd+Z — restore.","ok");
}
function capMergeLines(a,lines){
  const k=_caps.findIndex(c=>Math.abs(c.a-a)<0.01); const c=_caps[k], n=_caps[k+1]; if(!c||!n)return;
  const mine=capRec(k), theirs=capRec(k+1), diff={...((theirs&&theirs.diff)||{}),...((mine&&mine.diff)||{})}, name=(mine&&mine.name)||null;
  const arr=curPhraseStyles(); [mine,theirs].forEach(m=>{const i=m?arr.indexOf(m):-1; if(i>=0)arr.splice(i,1);});
  const m=mergeRec(c,n,mine,theirs,diff,name,lines);
  _effCache={k:"",t:0,v:null}; if(typeof invalidateLayout==="function")invalidateLayout(); scheduleExact();
  setStatus("⊕ Merged: one caption for "+lines+" lines. To split — Enter between them or ↺ in the right-click menu.","ok");
}
function capKineticMany(ks,on){if(typeof txtSnap==="function")txtSnap(on?"⚡ kinetic captions":"Aa plain captions"); if(on)kinGuards(); if(on)titleOff(ks);
  const base=!!readControls().lyrOn;
  ks.forEach(k=>{const c=_caps[k]; if(!c)return; const m=recFor(c.a,c.next,true); if(!m)return; if(m.ctrl&&!m.diff){m.diff=ctrlDiff(m.ctrl,readPanel());delete m.ctrl;}
    m.diff={...(m.diff||{}),lyrOn:on}; if(on===base&&Object.keys(m.diff).length===1&&!m.name){const arr=curPhraseStyles(),i=arr.indexOf(m); if(i>=0)arr.splice(i,1);}});
  _effCache={k:"",t:0,v:null}; if(typeof invalidateLayout==="function")invalidateLayout(); scheduleExact(); if(typeof saveLastStyle==="function")saveLastStyle();
  setStatus((on?"⚡ ":"Aa ")+ks.length+" captions "+(on?"are Kinetic now — Alt+drag a block on the picture to move it.":"use the plain style now.")+" Cmd+Z to undo.","ok");}
function capPresetMany(ks,name){if(typeof txtSnap==="function")txtSnap("🎨 preset on captions");
  ks.forEach(k=>{const c=_caps[k]; if(!c)return; const m=recFor(c.a,c.next,true); if(m){m.name=name||null; m.diff={};}});
  _effCache={k:"",t:0,v:null}; if(typeof invalidateLayout==="function")invalidateLayout(); scheduleExact(); if(typeof saveLastStyle==="function")saveLastStyle();
  setStatus("🎨 «"+name+"» on "+ks.length+" captions.","ok");}
function capResetMany(ks){if(typeof txtSnap==="function")txtSnap("↺ captions style"); const arr=curPhraseStyles();
  ks.forEach(k=>{const c=_caps[k]; if(!c)return; const m=arr.find(x=>Math.abs(x.start-c.a)<0.02&&Math.abs(x.end-c.next)<0.05); const i=m?arr.indexOf(m):-1; if(i>=0)arr.splice(i,1);});
  _effCache={k:"",t:0,v:null}; if(typeof invalidateLayout==="function")invalidateLayout(); scheduleExact(); setStatus("↺ "+ks.length+" captions back to the clip’s style.","ok");}
function capContext(e,kForce){
  const card=e.target.closest&&e.target.closest(".ccard"); const k=kForce!=null?kForce:(card?+card.dataset.c:-1), c=_caps[k]; if(!c)return;
  e.preventDefault();
  if(_capMulti.size>1&&_capMulti.has(k)){const ks=[..._capMulti].sort((a,b)=>a-b);   // ☑ several captions: one action for all
    ctxMenu(e,[{head:ks.length+" captions · "+(ks[0]+1)+"–"+(ks[ks.length-1]+1)},
      (ks.every(q=>capIsTitle(_caps[q]))?{label:"Aa Captions again · these "+ks.length,on:()=>capTitleMany(ks,false)}
        :{label:"▤ Title · these "+ks.length+" as one",title:"One title, one paragraph: all their words at once, one style — no need to ⊕ merge them first"+(ks[ks.length-1]-ks[0]+1>ks.length?". The captions between them go in too":""),on:()=>capTitleMany(ks,true)}),
      {label:"⚡ Kinetic · these "+ks.length,title:"Each of them as kinetic (look: Style → ⚡ Kinetic); Alt+drag on the picture moves a block",on:()=>capKineticMany(ks,true)},
      {label:"Aa Plain · these "+ks.length,on:()=>capKineticMany(ks,false)},
      {label:"🎨 Style from preset ▸",on:()=>setTimeout(()=>ctxMenu(e,[{head:ks.length+" captions in style"}].concat(presetNames().map(n=>({label:String(n).replace(/</g,"&lt;"),on:()=>capPresetMany(ks,n)})))),0)},
      {label:"↺ Same style as others",on:()=>capResetMany(ks)},
      "-",{label:"✕ Clear the selection",on:()=>{_capMulti=new Set(); setTimeout(capPoolPaint,0); document.querySelectorAll("#transcriptCaps .ccard").forEach(x=>x.classList.toggle("csel",+x.dataset.c===_capSel));}}]);
    return;}
  const S=sentSelWords(), sel=S&&S.cap&&S.k===k?S:null, ws=realWords||[];
  const wEl=e.target.closest&&e.target.closest("[data-wi]"), wi=wEl?+wEl.dataset.wi:-1;
  const inR=_capWR&&wi>=_capWR[0]&&wi<=_capWR[1];   // a Shift / drag selection in this caption counts too
  const i0=sel?sel.i0:(inR?_capWR[0]:wi), i1=sel?sel.i1:(inR?_capWR[1]:wi);
  const m=capRec(k), lastI=c.words.length?c.words[c.words.length-1].i:-1;
  const acc=i0>=0&&ws.slice(i0,i1+1).every(w=>w.accent);
  ctxMenu(e,[{head:"Caption "+(k+1)+" · «"+capText(k).slice(0,32)+"»"},
    i0>=0?{label:(acc?"✦ Remove accent":"✦ Accent 1")+" «"+ws.slice(i0,i1+1).map(w=>w.word).join(" ").slice(0,24)+"»",on:()=>sentAccent(i0,i1,acc?null:true)}:null,
    i0>=0?{label:"〰 Word effect ▸",title:"The word keeps moving while it is on screen (Wave / Shake / Ladder) or gets a highlighter stripe (Marker) — Kinetic and plain captions. The strength and the default per accent: Style → Accent → Motion",on:()=>setTimeout(()=>{const cur=ws[i0]&&ws[i0].fx, setFx=v=>{const W2=ws.map(w=>({...w})); for(let j=i0;j<=i1;j++){if(v==null)delete W2[j].fx; else W2[j].fx=v;} commitWords(W2);};
      ctxMenu(e,[{head:"〰 «"+ws.slice(i0,i1+1).map(w=>w.word).join(" ").slice(0,24)+"»"}].concat([["wave","〰 Wave"],["shake","≋ Shake"],["ladder","▁▃▅ Ladder"],["marker","🖍 Marker"],["none","— none (even with an accent)"]].map(([v,l])=>({label:(cur===v?"● ":"")+l,on:()=>setFx(v)})),
        ["-",{label:(cur==null?"● ":"")+"↺ As its accent (Motion)",on:()=>setFx(null)}]));},0)}:null,
    !charsOn()?null:{label:"🎭 Caption character ▸",on:()=>setTimeout(()=>ctxMenu(e,[{head:"Caption character "+(k+1)}].concat(readPalette().map(p=>({label:"<i style='display:inline-block;width:10px;height:10px;border-radius:50%;background:"+p.color+";margin-right:6px'></i>"+String(p.name).replace(/</g,"&lt;"),on:()=>paintWords(c.words.map(w=>w.i),p.id,"cap")})),[{label:"⊘ No character",on:()=>paintWords(c.words.map(w=>w.i),null,"cap")},{label:"＋ New character…",on:()=>{const nm=(prompt("Character name:","")||"").trim(); if(nm)paintWords(c.words.map(w=>w.i),newPaint(nm).id,"cap");}}])),0)},
    (i0>=0&&charsOn())?{label:"🎭 Word character ▸",on:()=>setTimeout(()=>ctxMenu(e,[{head:"«"+ws.slice(i0,i1+1).map(w=>w.word).join(" ").slice(0,24)+"»"}].concat(readPalette().map(p=>({label:"<i style='display:inline-block;width:10px;height:10px;border-radius:50%;background:"+p.color+";margin-right:6px'></i>"+String(p.name).replace(/</g,"&lt;"),on:()=>{const idx=[];for(let i=i0;i<=i1;i++)idx.push(i);paintWords(idx,p.id,"word");}})),[{label:"⊘ No character",on:()=>{const idx=[];for(let i=i0;i<=i1;i++)idx.push(i);paintWords(idx,null,"word");}}])),0)}:null,
    "-",
    capIsTitle(c)?{label:"Aa Caption again · word by word",title:"No longer a title: its words come one by one again",on:()=>capTitleSet(k,false)}
      :{label:"▤ Title · this caption",title:"All its words at once, its own style and place — instead of an extra text layer. Make it the words you want first (⊕ merge, ✎ text)",on:()=>capTitleSet(k,true)},
    (()=>{const cur=(m?phraseCtrl(m):readControls()), on=!!cur.lyrOn;
      return {label:on?"Aa Plain · this caption":"⚡ Kinetic · this caption",title:on?"This caption in regular style, the rest as is":"Only this caption as kinetic (look and settings from Style → ⚡ Kinetic), the rest as is",on:()=>capKineticOne(k,!on)};})(),
    (typeof lyricsOn==="function"&&lyricsOn()&&k<_caps.length-1)?(()=>{const fw=c.words[0]&&c.words[0].i>=0?ws[c.words[0].i]:null, h=+(fw&&fw.lhold)||0;
      return {label:h?"📌 Release (stop holding)":"📌 Hold on screen while the next one plays",key:"P",on:()=>lyrHoldSet(k,h?0:1)};})():null,
    {label:"✎ This caption’s style… (size, position)",title:"Advanced: the Style tabs on the right edit only this caption",on:()=>sentEditStart(k,undefined,[c.a,c.next])},
    {label:"🎨 Style from preset ▸",on:()=>setTimeout(()=>ctxMenu(e,[{head:"Caption "+(k+1)+" in style"}].concat(presetNames().map(n=>({label:String(n).replace(/</g,"&lt;"),on:()=>sentEditStart(k,n,[c.a,c.next])})))),0)},
    m?{label:"↺ Same style as others",on:()=>{const arr=curPhraseStyles(),i=arr.indexOf(m); if(i>=0)arr.splice(i,1); _effCache={k:"",t:0,v:null}; if(typeof invalidateLayout==="function")invalidateLayout(); scheduleExact();}}:null,
    "-",
    (wi>=0&&wi!==lastI)?{label:(ws[wi].brk==="nl"?"↵ Remove break after «":"↵ New line after «")+ws[wi].word+"»",on:()=>{const W2=ws.map(w=>({...w}));W2[wi].brk=W2[wi].brk==="nl"?null:"nl";commitWords(W2);}}:null,
    (wi>=0&&wi!==lastI)?{label:(ws[wi].brk==="soft"?"⊕ Merge back here":"✂ New caption after «"+ws[wi].word+"»"),on:()=>{const W2=ws.map(w=>({...w}));W2[wi].brk=W2[wi].brk==="soft"?null:"soft"; if(W2[wi].brk==="soft"&&W2[wi+1])unmergeAt(+W2[wi+1].start); commitWords(W2);}}:null,
    k<_caps.length-1?{label:"⊕ Merge with next",on:()=>capMerge(k)}:null,
    {label:"▶ Play caption",on:()=>{if(videoLoaded){video.currentTime=Math.max(0,c.a);_sentStopAt=c.b;video.play();}}}]);
}
(function wireCaps(){
  const box=$("transcriptCaps"); if(!box)return;
  box.addEventListener("contextmenu",e=>{if(e.target.closest(".ccard"))capContext(e);});
  box.addEventListener("mousedown",e=>{if((e.shiftKey||e.metaKey||e.ctrlKey)&&e.target.closest&&e.target.closest(".ccard"))e.preventDefault();});
  /* 2.22.4: every click in the list repaints the tabs (a plain click on one caption left the old ones hanging); a click on the empty list = deselect */
  box.addEventListener("click",e=>{if(!e.target.closest(".ccard")){capPoolClear(); return;} setTimeout(capPoolPaint,0);});
  box.addEventListener("click",e=>{
    const go=e.target.closest("[data-cgo]"); if(go){const c=_caps[+go.dataset.cgo]; if(c&&videoLoaded){video.currentTime=Math.max(0,c.a);_sentStopAt=c.b;video.play();} return;}
    const mg=e.target.closest("[data-cmerge]"); if(mg){mg.blur();capMerge(+mg.dataset.cmerge);return;}
    const mn=e.target.closest("[data-cmenu]"); if(mn){mn.blur();capContext(e,+mn.dataset.cmenu);return;}
    const ls=e.target.closest("[data-lseed]"); if(ls){ls.blur(); lyrReseed(+ls.dataset.lseed); return;}
    const lh=e.target.closest("[data-lhold]"); if(lh){lh.blur(); lyrHold(+lh.dataset.lhold); return;}
    const tx=e.target.closest("[data-ctoff]"); if(tx){e.preventDefault(); e.stopPropagation(); titleUndo([+tx.dataset.ctoff]); return;}
    const lr=e.target.closest("[data-lreset]"); if(lr){lr.blur(); lyrResetMoves(+lr.dataset.lreset); return;}
    const gp=e.target.closest(".wgap"); if(gp){e.preventDefault(); const gi=+gp.dataset.gi, ws=realWords||[], a=ws[gi], b=ws[gi+1]; if(!a||!b)return;
      ctxMenu(e,[{head:"«"+(a.word||"")+" | "+(b.word||"")+"»"},
        {label:a.brk==="nl"?"↵ Remove line break":"↵ New line here",on:()=>capBreakBefore(gi+1,"nl")},
        {label:"⤒ One line — join «"+(b.word||"")+"»’s line to the line above",key:"⇧⌫",on:()=>capJoinLine(gi+1)},
        {label:a.brk==="soft"?"⊕ Merge back here":"✂ New caption here",on:()=>capBreakBefore(gi+1,"soft")}]); return;}
    const dt=e.target.closest("[data-cdot]"); if(dt){dt.blur(); capSetChar(+dt.dataset.ck,dt.dataset.cdot); return;}
    const card=e.target.closest(".ccard");
    // ☑ Shift+click = every caption from the selected one to this one · Cmd+click = add / remove one
    // (on a word of the SAME caption Shift still extends the word selection)
    if(card&&(e.shiftKey||e.metaKey||e.ctrlKey)){const k=+card.dataset.c, wsel=_capWR&&card.querySelector("[data-wi='"+_capWR[0]+"']");
      if(!(e.shiftKey&&wsel&&e.target.closest("[data-wi]"))){window.getSelection().removeAllRanges(); _capWR=null; sentToolHide();
        if(e.shiftKey&&_capSel>=0){const a=Math.min(_capSel,k), b=Math.max(_capSel,k); _capMulti=new Set(); for(let j=a;j<=b;j++)_capMulti.add(j);}
        else {if(!_capMulti.size&&_capSel>=0)_capMulti.add(_capSel); if(_capMulti.has(k))_capMulti.delete(k); else _capMulti.add(k); _capSel=_capMulti.size?k:-1;}   /* the last one off = nothing selected */
        box.querySelectorAll(".ccard").forEach(x=>x.classList.toggle("csel",_capMulti.has(+x.dataset.c))); capPoolPaint();
        setStatus("☑ "+_capMulti.size+" caption(s) selected — right-click one of them: ⚡ Kinetic / Aa Plain / 🎨 preset for all.","");
        return;}}
    if(card&&!e.target.closest("[data-wi]")&&window.getSelection().isCollapsed){   // a click on the card's free space = select this caption
      _capWR=null; sentToolHide(); _capMulti=new Set();
      box.querySelectorAll(".ccard.csel").forEach(x=>x.classList.remove("csel")); card.classList.add("csel"); _capSel=+card.dataset.c;   // 2.2.15: no full re-render (the card used to blink)
      if(typeof capLaneOnAir==="function")try{capLaneOnAir();}catch(_){}
      const c=_caps[_capSel]; if(c&&videoLoaded){if(!video.paused)video.pause(); video.currentTime=c.a+0.5/fps(); if(typeof scheduleExact==="function")scheduleExact();}
      const ct=card.querySelector(".ctext"); if(ct&&!e.target.closest(".ctext"))ct.focus({preventScroll:true});
      return;}
    const sp=e.target.closest(".ctext [data-wi]"); if(sp&&(window.getSelection().isCollapsed||e.shiftKey)){const i=+sp.dataset.wi; if(i<0)return;
      if(e.shiftKey&&_capWR){const a=_capWR[0]===_wSel?_capWR[0]:_capWR[1]; window.getSelection().removeAllRanges(); capWordSel(a,i); return;}   // Shift+click = extend
      if(e.detail>1)return;   // the 2nd click of a double-click → edit (dblclick)
      capWordSel(i,i);
      const w=(realWords||[])[i]; if(w&&videoLoaded){if(!video.paused)video.pause(); video.currentTime=Math.max(0,+w.start+0.5/fps()); if(typeof scheduleExact==="function")scheduleExact();}
      if(typeof updateWordTools==="function")updateWordTools();}
  });
  box.addEventListener("keydown",e=>{
    const card=e.target.closest&&e.target.closest(".ctext"); if(!card||e.target.classList.contains("cedit"))return;
    if(e.key==="Enter"){e.preventDefault(); if(_capWR)capBreakBefore(_capWR[0],e.shiftKey?"nl":"soft"); else capBreak(card,e.shiftKey?"nl":"soft"); return;}
    if((e.key==="ArrowLeft"||e.key==="ArrowRight")&&_capWR&&!e.metaKey&&!e.altKey){e.preventDefault(); capWordStep(e.key==="ArrowLeft"?-1:1,e.shiftKey); return;}
    if(e.key==="["||e.key==="]"){e.preventDefault(); const spans=[...card.querySelectorAll("[data-wi]")], j=capCaretWord(card), i=_wSel>=0?_wSel:(j>=0?+spans[j].dataset.wi:-1);
      if(i>=0){_wSel=i; setWordEdge(e.key==="["?"start":"end");} return;}
    if(e.key==="Escape"){if(_capWR){capWordSel(-1);return;} card.blur(); capPoolClear(); return;}   /* 2.22.4: Esc = nothing selected, the tabs go */
    if(e.key==="Backspace"&&e.shiftKey&&_capWR){e.preventDefault(); capJoinLine(_capWR[0]); return;}   // ⤒ one line with the line above
    if((e.key==="Backspace"||e.key==="Delete")&&_capWR&&card.querySelector("[data-wi='"+_capWR[0]+"']")){e.preventDefault(); const R=_capWR; capWordSel(-1); capDeleteWords(R[0],R[1]); return;}
    if((e.key==="Backspace"||e.key==="Delete")&&_wSel>=0&&card.querySelector("[data-wi='"+_wSel+"']")){e.preventDefault(); capDeleteWord(_wSel); return;}
    if(e.key==="F2"&&_wSel>=0){e.preventDefault(); const sp=card.querySelector("[data-wi='"+_wSel+"']"); if(sp)capEditWord(sp); return;}
    if(/^(Arrow|Home|End|PageUp|PageDown|Tab|Shift|Alt|Meta|Control)/.test(e.key))return;
    if((e.metaKey||e.ctrlKey)&&e.code==="KeyZ"){e.preventDefault(); if(e.shiftKey)txtRedo(); else txtUndo(); return;}
    if((e.metaKey||e.ctrlKey)&&/^[ac]$/i.test(e.key))return;   // copy / select all stay
    e.preventDefault();
    if(!window._capsTypeTold){window._capsTypeTold=1;setStatus("Word: double-click (or F2) to edit, click + Delete to remove. Shift+Enter — new line, Enter — new caption.","");}
  });
  box.addEventListener("dblclick",e=>{const sp=e.target.closest&&e.target.closest(".ctext [data-wi]"); if(!sp||+sp.dataset.wi<0)return; e.preventDefault(); _capWR=null; sentToolHide(); capEditWord(sp);});
  ["paste","drop","cut","beforeinput"].forEach(ev=>box.addEventListener(ev,e=>{if(e.target.closest&&e.target.closest(".ctext")&&!e.target.classList.contains("cedit"))e.preventDefault();}));
})();
// the cheat-sheet lives in the empty space right of the picture while Captions is open
const CAPS_HELP_SHORT="<b>Selected word + Enter</b> — new caption from it, <b>Shift+Enter</b> — new line, <b>Shift+Backspace</b> — its line joins the line above (one line), <b>Shift / Cmd+click a caption</b> — select several (right-click: ⚡ Kinetic / preset for all), <b>← →</b> — adjacent word · <b>hover between words</b> — cut with the mouse · <b>Click a word</b> — panel: 🎭 character · ✦ accent 1 / 2 · ✎ · ⊘ Clear (<b>Shift+click</b> — several words) · <b>Delete / Backspace</b> — delete word · <b>double-click</b> — change word · <b>circle on the left</b> — character for the whole caption · <b>Shift+Enter</b> — new line · <b>Enter</b> — new caption · <b>⊕ merge ↓</b> — with next · <b>right-click</b> — ✎ caption style, preset, ↺ · <b>[ / ]</b> — word start / end.";
function capsHelp(){const h=$("capsHelp"); if(h)h.style.display="none";}   // the help now sits at the top of the Captions list (left)
const CAPS_HELP="<b>Captions — captions as on screen</b><ul>"
      +"<li><b>One card = one caption</b>, exactly as in the frame: its lines, timing and style.</li>"
      +"<li><b>Shift+Enter</b> — new line in this caption.</li>"
      +"<li><b>Enter</b> — split into two captions here.</li>"
      +"<li><b>⊕</b> — merge with next (if it fits the style’s line limit).</li>"
      +"<li><b>Right-click</b>: ✦ highlight words · ✎ style this caption · 🎨 from preset · ↺ same as all.</li>"
      +"<li><b>Click a word</b> — move playhead there; <b>[ / ]</b> — word start / end to the playhead frame.</li>"
      +"<li>The text itself is in <b>Text</b>, voice (🎙 👄 📅) — in <b>Sentences</b>.</li></ul>";
window.addEventListener("resize",()=>{clearTimeout(window._chT);window._chT=setTimeout(capsHelp,200);});
function sentPhraseStyle(i0,i1,name){
  const ws=realWords||[]; if(!ws[i0]||!ws[i1])return;
  const a=+ws[i0].start, b=ws[i1+1]?Math.max(+ws[i1].start+0.001,+ws[i1+1].start-0.0005):+ws[i1].end+0.05;
  const arr=curPhraseStyles();
  for(let j=arr.length-1;j>=0;j--)if(arr[j].end>a&&arr[j].start<b)arr.splice(j,1);   // one style per word: the new one replaces what it overlaps
  if(name)arr.push({start:+a.toFixed(3),end:+b.toFixed(3),name,diff:{}});   // the preset by NAME (edits to it follow), the caption's position
  arr.sort((x,y)=>x.start-y.start);
  sentToolHide(); window.getSelection().removeAllRanges();
  _effCache={k:"",t:0,v:null};
  if(typeof invalidateLayout==="function")invalidateLayout(); if(typeof scheduleExact==="function")scheduleExact();
  if(typeof saveProjectSoon==="function")saveProjectSoon();
  renderSentsView(true);
  if(txtView==="caps")renderCapsView(true);
  setStatus(name?"🎨 «"+ws.slice(i0,i1+1).map(w=>w.word||w.text).join(" ")+"» — separate caption in style "+name+".":"🎨 Separate phrase style removed.","ok");
}
window.addEventListener("scroll",e=>{const t=$("sentTool");if(t&&t.style.display!=="none"&&!t.contains(e.target))sentToolHide();},true);
document.addEventListener("selectionchange",()=>{clearTimeout(window._stT);window._stT=setTimeout(()=>{if(txtView==="caps"){if(sentSelWords())sentToolShow(); else if(_capWR)capWordTool(); else sentToolHide();}else sentToolHide();},120);});
function renderSentBar(canVoice){
  const bar=$("sentBar"); if(!bar)return;
  const _st=rvUndoStack(), undo=!!(_st&&_st.length&&_st[_st.length-1].kind==="revoice"), n=_sentPick?(_sentPick[1]-_sentPick[0]):0;
  let h="";
  const changed=canVoice?_sentRanges.map((r,k)=>k).filter(k=>{const inf=sentInfo(k);return inf&&inf.changes.length;}):[];
  if(changed.length>1)h+="<button type='button' id='sentVoiceAll' class='primary' style='font-size:11px;padding:6px 10px' "+(_rvBusy?"disabled":"")+" title='All changed sentences in one pass (one clone per character)'>🎙 Re-voice all ("+changed.length+")</button>";
  if(n>1)h+="<button type='button' id='sentVoicePick' class='primary' style='font-size:11px;padding:6px 10px' "+((!canVoice||_rvBusy)?"disabled":"")+">🎙 Voice "+n+" sentence as one phrase</button>"
    +"<button type='button' id='sentCutPick' class='ghost' style='font-size:11px;padding:6px 10px' title='Cut selected sentences from video and audio'>✂ Cut "+n+" sentences</button>"
    +"<button type='button' id='sentPickX' class='ghost' style='font-size:11px;padding:6px 8px' title='Deselect (Esc)'>✕</button>";
  if(undo)h+="<button type='button' id='sentUndo' class='ghost' style='font-size:11px;padding:6px 10px' title='Revert audio and text to this re-voice'>↩ Undo re-voice</button>";
  {const _mo=mixHolder(), cur=_mo&&((_mo.mix&&_mo.mix.base)||_mo.clip);
   if(undo&&_lastRv&&_lastRv.clip===cur&&_lastRv.list.length)h+="<button type='button' id='sentLips' class='primary' style='font-size:11px;padding:6px 10px' title='Match lips to the new voice-over (Sync Lipsync-2-Pro via WaveSpeed). The picture isn’t redrawn, only the mouth'>👄 Lips to voiceover ("+_lastRv.list.length+")</button>";}
  {const D=findDates(realWords||[]); if(D.length)h+="<button type='button' id='sentDates' class='"+(_datePanelOn?"primary":"ghost")+"' style='font-size:11px;padding:6px 10px' title='Dates found — replace all at once (voice + lips)'>📅 Dates · "+D.length+"</button>";}
  h+="<span style='flex:1;min-width:150px'>Edit text in the line — the caption updates instantly; 🎙 — to update the audio too. Clip length won’t change.</span>";
  bar.innerHTML=h; bar.style.display=(txtView==="sents")?"flex":"none";
  if($("sentVoicePick"))$("sentVoicePick").onclick=()=>voiceSentences(_sentPick[0],_sentPick[1]);
  if($("sentVoiceAll"))$("sentVoiceAll").onclick=()=>voiceAllSentences(changed);
  if($("sentCutPick"))$("sentCutPick").onclick=()=>cutSentences(_sentPick[0],_sentPick[1]);
  if($("sentPickX"))$("sentPickX").onclick=()=>{_sentPick=null;renderSentsView(true);};
  if($("sentUndo"))$("sentUndo").onclick=undoRevoice;
  if($("sentLips"))$("sentLips").onclick=()=>{const W=realWords||[]; datesLips(_lastRv.list.map(x=>{const ns=W.findIndex(w=>+w.end>x.a); let ne=ns; while(ne<W.length&&+W[ne].start<x.b)ne++; return {...x,ns:Math.max(0,ns),ne:Math.max(ns+1,ne)};}),"re-voice","lipsync");};
  if($("sentDates"))$("sentDates").onclick=()=>{_datePanelOn=!_datePanelOn;renderDatePanel();renderSentBar(canVoice);};
}
function cutSentences(k0,k1){
  const a=_sentRanges[k0], b=_sentRanges[k1-1], ws=realWords||[]; if(!a||!b||!ws[a[0]]||!ws[b[1]-1])return;
  doCut([[+ws[a[0]].start,+ws[b[1]-1].end]],true);
}
// every changed sentence in ONE re-voice: one diarization, one clone per character, one splice
function voiceAllSentences(ks){
  const spans=[];
  ks.forEach(k=>{const r=_sentRanges[k]; if(!r)return; const sp=rangeSpan(r[0],r[1]); if(!sp)return;
    if(spans.length&&sp.ns<spans[spans.length-1].ne)return;   // overlapping edit groups: the first one already covers it
    const o=_rvSay["sent:"+r[0]+":"+r[1]]; _rvSay[sp.sig]=(o&&o.trim())||sentInfo(k).text; spans.push(sp);});
  if(!spans.length){setStatus("No changed sentences.","");return;}
  _sentPick=null; doRevoice(spans);
}
function voiceSentences(k0,k1){
  const a=_sentRanges[k0], b=_sentRanges[k1-1]; if(!a||!b)return;
  const sp=rangeSpan(a[0],b[1]); if(!sp){setStatus("Re-voice: this clip has no transcription timings — run ① Transcribe.","err");return;}
  // pronunciation override(s) from ⋯ — joined across the picked sentences
  const says=[];for(let k=k0;k<k1;k++){const r=_sentRanges[k], o=_rvSay["sent:"+r[0]+":"+r[1]];says.push((o&&o.trim())||sentInfo(k).text);}
  _rvSay[sp.sig]=says.join(" ");
  if(sp.ns!==a[0]||sp.ne!==b[1])setStatus("🎙 Voicing more than the line: the edited word group went past the sentence.","");
  _sentPick=null;
  doRevoice([sp]);
}
(function wireSents(){
  const box=$("transcriptSents"); if(!box)return;
  box.addEventListener("contextmenu",sentContext);
  box.addEventListener("click",e=>{
    const t=e.target.closest&&e.target.closest("[data-sk]");
    if(t){const k=+t.dataset.sk;
      if(e.shiftKey){const base=_sentPick?_sentPick[0]:k;_sentPick=[Math.min(base,k),Math.max(base,k)+1];renderSentsView(true);return;}
      _sentPick=[k,k+1];box.querySelectorAll(".srow").forEach(r=>r.classList.toggle("pick",+r.dataset.k===k));renderSentBar(!!origWordsNow());
      const inf=sentInfo(k); if(inf&&video&&videoLoaded){try{video.currentTime=Math.max(0,inf.start-0.05);_sentStopAt=inf.end+0.12;video.play();}catch(_){}}
      return;}
    const vb=e.target.closest&&e.target.closest("[data-svoice]"); if(vb){const k=+vb.dataset.svoice;voiceSentences(k,k+1);return;}
    const wi=e.target.closest&&e.target.closest(".stext [data-wi]");   // click a word → the playhead jumps there (like Words)
    if(wi&&videoLoaded&&video.paused&&window.getSelection().isCollapsed){const w=(realWords||[])[+wi.dataset.wi]; if(w){video.currentTime=Math.max(0,+w.start+0.5/fps());if(typeof scheduleExact==="function")scheduleExact();}}
    const rv=e.target.closest&&e.target.closest("[data-srevert]");
    if(rv){const inf=sentInfo(+rv.dataset.srevert); if(inf)inf.changes.slice().sort((x,y)=>y.ns-x.ns).forEach(revertSpan); renderSentsView(true); return;}
    const cb=e.target.closest&&e.target.closest("[data-scut]"); if(cb){const k=+cb.dataset.scut;cutSentences(k,k+1);return;}
    const mb=e.target.closest&&e.target.closest("[data-smore]"); if(mb){const k=+mb.dataset.smore;_sentMore.has(k)?_sentMore.delete(k):_sentMore.add(k);renderSentsView(true);return;}
  });
  box.addEventListener("input",e=>{
    const s=e.target.closest&&e.target.closest(".stext");
    if(s){const k=+s.dataset.k, S0=_sentSnap, rs=S0&&S0.ranges; if(!realWords||!rs||!rs[k])return;
      // rebuild the full text from the SNAPSHOT the rows were drawn from: this row's new text +
      // every other row's own words. (Using the live words with row ranges from before a new full
      // stop split a sentence duplicated words — "challenge. challenge. challenge.")
      const B=S0.words;
      const parts=rs.map((r,i)=>i===k?s.innerText.replace(/↵/g," | ").replace(/\s+/g," ").trim():wordsToText(B.slice(r[0],r[1])));
      const full=parts.map((p,i)=>p+((i<rs.length-1&&B[rs[i][1]-1]&&B[rs[i][1]-1].brk==="soft"&&i!==k)?"\n":"")).join(" ");
      realWords=parseBreaksToWords(full,B); if(variants[activeVar])variants[activeVar].words=realWords;
      const ta=$("transcript"); if(ta)ta.value=wordsToText(realWords);
      if(typeof invalidateLayout==="function")invalidateLayout();
      if(typeof scheduleExact==="function")scheduleExact();
      clearTimeout(window._sentMetaT);window._sentMetaT=setTimeout(()=>renderSentsView(),250);
      return;}
    const i=e.target.closest&&e.target.closest("[data-ssay]");
    if(i){const r=_sentRanges[+i.dataset.ssay]; if(r)_rvSay["sent:"+r[0]+":"+r[1]]=i.value;}
  });
  box.addEventListener("keydown",e=>{
    if(e.key==="Escape"&&_sentPick){e.preventDefault();_sentPick=null;renderSentsView(true);return;}
    if(e.key==="Enter"&&e.target.classList&&e.target.classList.contains("stext")){e.preventDefault();
      e.target.blur();
      if(!window._capsTold){window._capsTold=1;setStatus("Line and caption breaks are now in the Captions tab — captions show there exactly as on screen.","");}}
  });
  box.addEventListener("focusout",e=>{ if(e.target.classList&&e.target.classList.contains("stext"))setTimeout(()=>{if(!box.contains(document.activeElement)||!document.activeElement.classList.contains("stext"))renderSentsView(true);},0); });
  if(typeof video!=="undefined"&&video)video.addEventListener("timeupdate",()=>{
    if(_sentStopAt!=null&&video.currentTime>=_sentStopAt){_sentStopAt=null;try{video.pause();}catch(_){}}
    if(txtView!=="sents")return;
    const t=video.currentTime; box.querySelectorAll(".srow").forEach((row,k)=>{const r=_sentRanges[k],ws=realWords||[];
      row.classList.toggle("cur",!!(r&&ws[r[0]]&&t>=+ws[r[0]].start&&t<=+ws[r[1]-1].end));});
  });
  document.addEventListener("keydown",e=>{ if(e.key==="Escape"&&_sentPick&&txtView==="sents"){_sentPick=null;renderSentsView(true);} });
})();

// ✨ 2.24.0 Improve captions: an LLM re-checks the caption / line breaks (server /api/captions/improve → capfix).
// The answer comes back as the designer's own breaks (soft / nl / glue) — undo with Cmd+Z like any edit.
async function capsImprove(){
  const btn=$("capsAiBtn"); if(!realWords||!realWords.length){setStatus("✨ Transcribe first — there are no captions yet.","");return;}
  if(btn&&btn.disabled)return; if(btn)btn.disabled=true;
  setStatus("✨ Improving captions…","");
  try{
    const r=await fetch(API+"/api/captions/improve",{method:"POST",headers:{"Content-Type":"application/json"},
      body:JSON.stringify({words:realWords,style:toEngineStyle(readControls()),lang:capLang(),cuts:(variants[activeVar]&&variants[activeVar].cuts)||null})});
    const d=await r.json(); if(!r.ok)throw new Error(apiErr(r,d,"improve failed"));
    const cost=" · $"+(d.cost||0).toFixed(2);
    if(!d.changed){setStatus((d.kept?"✨ The AI answer didn't fit — captions left as they were":"✨ Captions already look right 👌")+cost,d.kept?"":"ok");return;}
    txtSnap("✨ improve captions"); commitWords(d.words);
    setStatus("✨ Captions improved: "+d.changed+" of "+d.blocks+" parts"+(d.kept?" ("+d.kept+" left as they were)":"")+cost+". Cmd+Z — undo.","ok");
  }catch(e){setStatus("✨ "+e.message,"err");}
  finally{if(btn)btn.disabled=false;}
}
if($("capsAiBtn"))$("capsAiBtn").onclick=capsImprove;

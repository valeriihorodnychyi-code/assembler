// ---------- Words view: click a word = seek, active phrase highlights during playback (editing stays in Text) ----------
$("txtViewSeg").querySelectorAll("button").forEach(b=>b.onclick=()=>{
  $("txtViewSeg").querySelectorAll("button").forEach(x=>x.classList.toggle("active",x===b));
  txtView=b.dataset.v; document.body.classList.toggle("tvnot",txtView!=="text"); if(typeof sentToolHide==="function"){sentToolHide(); _capWR=null;} if(typeof renderDatePanel==="function")setTimeout(renderDatePanel,0);
  const ta=$("transcript"), box=$("transcriptWords");
  if($("wordTools"))$("wordTools").style.display=(txtView==="words")?"flex":"none";
  const sb=$("transcriptSents"); if(sb)sb.style.display=(txtView==="sents")?"flex":"none";
  const cb=$("transcriptCaps"); if(cb)cb.style.display=(txtView==="caps")?"flex":"none"; if($("capsAiBtn"))$("capsAiBtn").style.display=(txtView==="caps")?"":"none";   // ✨ 2.24.0
  if(typeof capPoolPaint==="function")setTimeout(capPoolPaint,0);
  if(txtView==="caps"){ if(ta)ta.style.display="none"; if(box)box.style.display="none"; renderCapsView(true); }
  capsHelp();
  if($("sentBar"))$("sentBar").style.display="none";
  if(txtView==="sents"){ if(ta)ta.style.display="none"; if(box)box.style.display="none"; _sentPick=null; renderSentsView(true); }
  else if(txtView==="words"){ if(ta)ta.style.display="none"; if(box){box.style.display="block";renderWordsView();} }
  else if(txtView!=="caps"){ if(ta){ if(realWords&&realWords.length)ta.value=wordsToText(realWords); ta.style.display=""; if(typeof autoGrow==="function")autoGrow(); } if(box)box.style.display="none"; }   // switching to Text → show the latest words (incl. Words-tab edits)
});
// 2.2.45: the Text panel opens on Captions (nobody starts in Text)
setTimeout(()=>{const b=document.querySelector("#txtViewSeg button[data-v='caps']"); if(b&&txtView==="text")b.click();},0);
function renderWordsView(){
  const box=$("transcriptWords"); if(!box)return; box.innerHTML="";
  (realWords||[]).forEach((w,i)=>{
    const _tr=(variants[activeVar]||{}).trim, _out=!!(_tr&&(+w.end<=_tr[0]||+w.start>=_tr[1]));   // outside the trim = not in the creative
    const sp=document.createElement("span");sp.className="w"+(i===_wSel?" sel":"")+(w.manual?" man":"")+(_wRng&&i>=_wRng[0]&&i<_wRng[1]?" rng":"")+(_out?" otrim":"")+(w.accent?" wacc":"")+((typeof dateAt==="function"&&dateAt(i))?" wdate":"");sp.dataset.start=w.start;sp.dataset.i=i;
    {const _d=(typeof dateAt==="function")?dateAt(i):null; if(_d||w.accent)sp.title=(w.accent?"✦ accent":"")+(_d?(w.accent?" · ":"")+"📅 date: "+_d.text:"");}
    sp.textContent=(w.word||w.text||""); sp.title=_fmtCut(+w.start);
    box.appendChild(sp); box.appendChild(document.createTextNode(" "));
    if(w.brk==="soft") box.appendChild(document.createElement("br"));
    else if(w.brk==="nl"){const m=document.createElement("b");m.className="wnl";m.textContent="↵";m.title="New line in caption";m.style.cssText="color:#60a5fa;margin:0 3px";box.appendChild(m);}
  });
}
// click a word = seek (works while it's also editable); typing edits like the Text field
(function wireWordsView(){
  const box=$("transcriptWords"); if(!box)return;
  box.addEventListener("click",e=>{ const sp=e.target.closest&&e.target.closest(".w"); if(!sp)return;
    // Shift+click = a RANGE from the selected word to this one (re-voiced as one phrase); plain click clears it
    if(e.shiftKey&&_wSel>=0){ const i=+sp.dataset.i; setWordRange(Math.min(_wSel,i),Math.max(_wSel,i)+1); e.preventDefault(); return; }
    if(e.detail<2)setWordRange(null);
    _wSel=+sp.dataset.i; box.querySelectorAll(".w.sel").forEach(x=>x.classList.remove("sel")); sp.classList.add("sel"); updateWordTools();
    const st=+sp.dataset.start; if(video&&videoLoaded){ try{video.currentTime=st;}catch(_){} if(video.paused){try{render(st,video.duration||0);}catch(_){}} if(typeof scheduleExact==="function")scheduleExact(); } });
  box.addEventListener("input",()=>{ // edit in-place → re-map onto word timings (same as the Text field)
    _wRng=null;   // indices shift while typing — select the phrase again after editing
    if(realWords&&realWords.length){ realWords=parseBreaksToWords(box.innerText.replace(/↵/g," "), realWords); if(variants[activeVar])variants[activeVar].words=realWords;
      const ta=$("transcript"); if(ta)ta.value=wordsToText(realWords); }   // mirror edits into the Text field so BOTH tabs + export/layout use the same words
    if(typeof scheduleExact==="function")scheduleExact();
    if(typeof scheduleRevoiceBox==="function")scheduleRevoiceBox(); });
  box.addEventListener("keydown",e=>{ if(e.key==="Escape"&&_wRng){ e.preventDefault(); setWordRange(null); return; } if((e.key==="["||e.key==="]")&&!e.metaKey&&!e.ctrlKey&&!e.altKey&&_wSel>=0){ e.preventDefault(); setWordEdge(e.key==="["?"start":"end"); } });
  box.addEventListener("mousedown",e=>{ if(e.shiftKey&&_wSel>=0&&e.target.closest&&e.target.closest(".w"))e.preventDefault(); });   // no text-selection drag on Shift+click
  // double-click a word = select its whole SENTENCE (to the nearest . ! ? or a caption break)
  box.addEventListener("dblclick",e=>{ const sp=e.target.closest&&e.target.closest(".w"); if(!sp||!realWords)return;
    const i=+sp.dataset.i, end=w=>/[.!?…]["»”']?$/.test(w.word||w.text||"")||w.brk==="hard";
    let s=i; while(s>0&&!end(realWords[s-1]))s--;
    let t=i; while(t<realWords.length-1&&!end(realWords[t]))t++;
    try{window.getSelection().removeAllRanges();}catch(_){}
    setWordRange(s,t+1); });
  box.addEventListener("blur",()=>{ renderWordsView(); });   // normalize spans after editing
})();
// ---------- caption timing tools: ↺ back to the recogniser's timings, and word edge = playhead ----------
// write the current word list back to every place that holds it, then refresh the preview
// what counts as «unsaved»: a word edit, any control change in the panels — cleared by a save
["input","change"].forEach(ev=>document.addEventListener(ev,e=>{const t=e.target; if(t&&t.closest&&t.closest(".insleft,.qpanel,#trimRow,#laneEdit"))window._projDirty=true;},true));
function commitWords(ws){ window._projDirty=true;
  {const seen=new Set(), out=[]; (ws||[]).forEach(w=>{const k=String(w.word||w.text||"").trim().toLowerCase()+"@"+(+w.start).toFixed(2); if(seen.has(k))return; seen.add(k); out.push(w);});
    if(out.length!==(ws||[]).length){ws=out; setTimeout(()=>setStatus("🧹 Removed duplicate words (same text at the same time).",""),0);}}
  realWords=ws;
  if(variants[activeVar])variants[activeVar].words=ws;
  const h=(typeof openHookRef==="function")?openHookRef():null; if(h)h.words=ws;
  if(txtView==="words")renderWordsView();
  else if(txtView==="caps"){const ta=$("transcript"); if(ta)ta.value=wordsToText(ws);}
  else{const ta=$("transcript"); if(ta){ta.value=wordsToText(ws); if(typeof autoGrow==="function")autoGrow();}}
  if(txtView==="sents"&&typeof renderSentsView==="function")renderSentsView();
  if(typeof invalidateLayout==="function")invalidateLayout();
  if(typeof scheduleExact==="function")scheduleExact();
  updateWordTools();
}
function origWordsNow(){
  const v=variants[activeVar]; if(v&&v.origWords&&v.origWords.length)return v.origWords;
  const h=(typeof openHookRef==="function")?openHookRef():null; return (h&&h.origWords&&h.origWords.length)?h.origWords:null;
}
function restoreTimings(){
  const o=origWordsNow();
  if(!o){setStatus("This clip has no saved transcription timings (it was transcribed before 1.9.64). Run ① Transcribe again — then ↺ will work.","err");return;}
  const text=(txtView==="words")?wordsToText(realWords):$("transcript").value;
  const before=JSON.stringify((realWords||[]).map(w=>[+w.start,+w.end]));
  const ws=parseBreaksToWords(text,o);
  const moved=ws.filter((w,i)=>!realWords[i]||Math.abs(+w.start-(+realWords[i].start))>0.005).length;
  commitWords(ws);
  setStatus(JSON.stringify(ws.map(w=>[+w.start,+w.end]))===before
    ? "Timings already match the transcript 👌"
    : "Restored transcription timings: fixed timing of "+moved+" words. Your text is kept.","ok");
}
function updateWordTools(){
  const w=(_wSel>=0&&realWords)?realWords[_wSel]:null;
  if($("wtWord"))$("wtWord").textContent=w?("«"+(w.word||w.text||"")+"»"):"— click a word";
  if($("wtTime"))$("wtTime").textContent=w?(" "+tc(+w.start)+" → "+tc(+w.end)+(w.manual?" · manual":"")):"";
  ["wtStart","wtEnd"].forEach(id=>{if($(id))$(id).disabled=!w||!videoLoaded;});
  if(typeof scheduleRevoiceBox==="function")scheduleRevoiceBox();
  if(typeof updatePlayheadReadout==="function")updatePlayheadReadout();
  if($("restoreTimingsBtn"))$("restoreTimingsBtn").disabled=!origWordsNow();
}
// Put the selected word's start (or end) on the CURRENT FRAME. Neighbours are trimmed so words
// never overlap, and the word can't jump past its neighbours (that would reorder the sentence).
function setWordEdge(which){
  if(!(realWords&&realWords[_wSel])||!videoLoaded){setStatus("Click a word in Words mode and put the playhead on the frame you need.","err");return;}
  const ws=realWords.map(w=>({...w}));
  const w=ws[_wSel], prev=ws[_wSel-1], next=ws[_wSel+1];
  const step=1/(typeof fps==="function"?fps():30), snap=(typeof snapFrame==="function")?snapFrame:(t=>t);
  let t=snap(video.currentTime||0), note="";
  if(which==="start"){
    const lo=prev?(+prev.start+step):0, hi=next?(+next.start-step):(video.duration||t+1);
    if(t<lo){t=lo;note=" (no earlier than the previous word)";} if(t>hi){t=hi;note=" (no later than the next word)";}
    const dur=Math.max(step*2,(+w.end)-(+w.start));
    w.start=t; if(+w.end<=t+step)w.end=Math.min(hi+step,t+dur);
    if(prev&&+prev.end>t)prev.end=t;
  }else{
    const lo=+w.start+step, hi=next?(+next.start):(video.duration||t+1);
    if(t<lo){t=lo;note=" (end can’t be before start)";} if(t>hi){t=hi;note=" (no later than the start of the next word)";}
    w.end=t;
  }
  w.manual=true;
  commitWords(ws);
  setStatus("«"+(w.word||w.text)+"»: "+(which==="start"?"start ":"end ")+tc(t)+" ("+t.toFixed(3)+" s)"+note,note?"":"ok");
}
if($("restoreTimingsBtn"))$("restoreTimingsBtn").onclick=restoreTimings;
if($("wtStart"))$("wtStart").onclick=()=>setWordEdge("start");
if($("wtEnd"))$("wtEnd").onclick=()=>setWordEdge("end");
// Live playhead readout next to the [ / ] tools: clicking a word jumps the playhead to that word's
// CURRENT start, so "Start here" right away changes nothing — the readout makes that visible.
function updatePlayheadReadout(){
  const el=$("wtPlayhead"); if(!el||!video||!videoLoaded)return;
  const t=+video.currentTime||0, w=(_wSel>=0&&realWords)?realWords[_wSel]:null;
  let rel="";
  if(w){const d=t-(+w.start), e=t-(+w.end);
    rel=Math.abs(d)<0.0005?" = current word start (move the playhead)":Math.abs(e)<0.0005?" = current word end":
        d<0?" · on "+(-d).toFixed(2)+" s before the word":e>0?" · on "+e.toFixed(2)+" s after the word":" · inside a word";}
  el.textContent=tc(t)+rel;
}
if(typeof video!=="undefined"&&video){["timeupdate","seeked","loadedmetadata"].forEach(ev=>video.addEventListener(ev,updatePlayheadReadout));}
// ---------- 🎙 re-voice: the words you changed, back into the AUDIO, in the clip's own voice ----------
// "Changed" means: different from what was actually SAID — the recogniser's original words
// (origWords), not the previous edit. Case and punctuation don't count (they don't change the
// sound). A deletion leaves the audio alone; an insertion or replacement can be re-voiced.
let _rvSay={}, _rvTimer=null, _rvBusy=false, _rvSkip=new Set(), _lastRv=null;
function rvHilite(r){const box=$("transcriptWords");if(!box)return;box.querySelectorAll(".w").forEach(sp=>{const i=+sp.dataset.i;sp.classList.toggle("rvhl",!!(r&&i>=r[0]&&i<r[1]));});}
const rvNorm=s=>String(s||"").toLowerCase().replace(/[\u2019\u2018\u02BC`\u00B4]/g,"'").replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu,"");
// LCS of the current words against what the audio actually says → matched [cur i, orig j] pairs
function rvPairs(cur,orig){
  const A=cur.map(w=>rvNorm(w.word||w.text)), B=orig.map(w=>rvNorm(w.word||w.text)), n=A.length, m=B.length;
  const dp=Array.from({length:n+1},()=>new Int32Array(m+1));
  for(let i=n-1;i>=0;i--)for(let j=m-1;j>=0;j--)dp[i][j]=(A[i]===B[j])?dp[i+1][j+1]+1:Math.max(dp[i+1][j],dp[i][j+1]);
  const pairs=[];{let i=0,j=0;while(i<n&&j<m){if(A[i]===B[j]){pairs.push([i,j]);i++;j++;}else if(dp[i+1][j]>=dp[i][j+1])i++;else j++;}}
  return pairs;
}
// cur words [ns,ne) ↔ orig words [os,oe) → one span for /api/revoice (the slot is the gap between
// the untouched neighbours, so a whole phrase gets all the room its old words had)
function rvSpan(cur,orig,ns,ne,os,oe){
  const m=orig.length, W=w=>w.word||w.text||"";
  const dur=(video&&videoLoaded&&video.duration)||((+orig[m-1].end)+0.5);
  const prevO=os>0?orig[os-1]:null, nextO=oe<m?orig[oe]:null;
  const a=(oe>os)?+orig[os].start:(prevO?+prevO.end:0), b=(oe>os)?+orig[oe-1].end:a;
  const text=cur.slice(ns,ne).map(W).join(" ");
  return {ns,ne,os,oe,text,old:orig.slice(os,oe).map(W).join(" "),a,b,
    lo:Math.min(prevO?+prevO.end:0,a), hi:Math.max(nextO?+nextO.start:dur,b),
    prevText:cur.slice(Math.max(0,ns-14),ns).map(W).join(" "), nextText:cur.slice(ne,ne+14).map(W).join(" "),
    sig:os+":"+oe+":"+text};
}
function changedSpans(){
  const cur=realWords||[], orig=origWordsNow();
  if(!orig||!orig.length||!cur.length)return [];
  const n=cur.length, m=orig.length, bounds=[[-1,-1],...rvPairs(cur,orig),[n,m]], out=[];
  for(let g=0;g<bounds.length-1;g++){
    const ns=bounds[g][0]+1, ne=bounds[g+1][0], os=bounds[g][1]+1, oe=bounds[g+1][1];
    if(ne-ns<=0)continue;                                   // deletion: the audio is left as it is
    out.push(rvSpan(cur,orig,ns,ne,os,oe));
  }
  return out;
}
// The Shift-click / double-click RANGE as one span. Edges grow to swallow any edited group they cut
// through — half a replaced phrase would leave the other half's old audio in place.
function selectionSpan(){ return _wRng?rangeSpan(_wRng[0],_wRng[1]):null; }
function rangeSpan(from,to){
  const cur=realWords||[], orig=origWordsNow();
  if(!orig||!orig.length||!cur.length)return null;
  let ns=Math.max(0,from), ne=Math.min(cur.length,to); if(ne<=ns)return null;
  const pairs=rvPairs(cur,orig), jOf=new Map(pairs);
  while(ns>0&&!jOf.has(ns-1)&&!jOf.has(ns))ns--;
  while(ne<cur.length&&!jOf.has(ne)&&!jOf.has(ne-1))ne++;
  let os=0,oe=orig.length;
  for(const [i,j] of pairs){ if(i<ns)os=j+1; else if(i>=ne){oe=j;break;} }
  return Object.assign(rvSpan(cur,orig,ns,ne,os,oe),{sel:true,sig:"sel:"+os+":"+oe+":"+cur.slice(ns,ne).map(w=>w.word||w.text||"").join(" ")});
}
function setWordRange(a,b){
  _wRng=(a==null||b-a<1)?null:[a,b];
  const box=$("transcriptWords");
  if(box)box.querySelectorAll(".w").forEach(sp=>{const i=+sp.dataset.i;sp.classList.toggle("rng",!!(_wRng&&i>=_wRng[0]&&i<_wRng[1]));});
  renderRevoiceBox();
}
// put a changed span's TEXT back to what the audio actually says (the recogniser's words + times)
function revertSpan(sp){
  const o=origWordsNow(); if(!sp||!o||!realWords)return;
  const cur=realWords.map(w=>({...w})), back=o.slice(sp.os,sp.oe).map(w=>({word:w.word||w.text,start:+w.start,end:+w.end}));
  if(back.length&&cur[sp.ne-1]&&cur[sp.ne-1].brk)back[back.length-1].brk=cur[sp.ne-1].brk;
  cur.splice(sp.ns,sp.ne-sp.ns,...back);
  commitWords(cur);
  setStatus("↺ Text restored: «"+(sp.text||"—")+"» → «"+(sp.old||"—")+"». Sound untouched.","ok");
}
function rvUndoStack(){const v=variants[activeVar],h=(typeof openHookRef==="function")?openHookRef():null;
  return (v&&v._rvFrom&&v._rvFrom.length)?v._rvFrom:((h&&h._rvFrom&&h._rvFrom.length)?h._rvFrom:null);}
// ↩ / ↪ — one stack per clip holder. A NEW edit clears the redo stack (like every editor).
const pushOnce=(a,x)=>{if(a[a.length-1]!==x)a.push(x);};   // holders may SHARE one stack (Edit ⇄ pack hook) — never push a step twice
function pushUndo(o,before){pushOnce(o._rvFrom=o._rvFrom||[],before);if(o._rdTo)o._rdTo.length=0;}
function rvRedoStack(){const v=variants[activeVar],h=(typeof openHookRef==="function")?openHookRef():null;
  return (v&&v._rdTo&&v._rdTo.length)?v._rdTo:((h&&h._rdTo&&h._rdTo.length)?h._rdTo:null);}
function scheduleRevoiceBox(){clearTimeout(_rvTimer);_rvTimer=setTimeout(renderRevoiceBox,450);}
function renderRevoiceBox(){
  const box=$("revoiceBox");if(!box)return;
  const ae=document.activeElement;
  if(ae&&ae.tagName==="INPUT"&&box.contains(ae)){scheduleRevoiceBox();return;}   // never re-render under the caret (a focused button is fine)
  box.querySelectorAll("input[data-rvsig]").forEach(i=>{_rvSay[i.dataset.rvsig]=i.value;});
  if(txtView==="sents"){box.style.display="none";box.innerHTML="";if(typeof renderSentsView==="function")renderSentsView();return;}   // Sentences has the 🎙 in every row
  const v=variants[activeVar];
  const _ho=(typeof cutHolder==="function")?cutHolder():null;
  const live=(currentMode==="edit"&&fileId&&v&&v.clip&&videoLoaded)&&!(_ho&&_ho.capCur&&_ho.capCur!=="en");   // 🌐 a translation is captions only — nothing to re-voice
  const sel=live?selectionSpan():null;
  // edits inside the selected phrase are re-voiced BY the phrase — don't offer them twice;
  // ✕ on a row = "leave this one's audio as it is" (only the caption changes)
  const all=(live?changedSpans():[]).filter(s=>!sel||s.ne<=sel.ns||s.ns>=sel.ne);
  const spans=all.filter(s=>!_rvSkip.has(s.sig)), hidden=all.length-spans.length;
  const _st=rvUndoStack(), undo=!!(_st&&_st.length&&_st[_st.length-1].kind==="revoice");   // ↩ here undoes a RE-VOICE only — never a cut or music
  if(!spans.length&&!undo&&!sel&&!hidden){box.style.display="none";box.innerHTML="";return;}
  const esc=t=>String(t==null?"":t).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/"/g,"&quot;").replace(/'/g,"&#39;");
  const btn="font-size:11px;padding:5px 9px";
  let h="<div style='display:flex;align-items:baseline;gap:6px'><b style='color:var(--txt)'>🎙 Re-voice</b>"
    +"<span style='color:var(--muted);font-size:11px'>in the same voice, ElevenLabs · hover a line to highlight its words</span></div>";
  if(sel){
    const slot=Math.max(0,sel.hi-sel.lo);
    h+="<div style='margin-top:8px;font-size:10.5px;color:#a9a3ff'>SELECTED PHRASE · "+(sel.ne-sel.ns)+" words · position "+slot.toFixed(2)+" s</div>"
      +"<div class='rvrow' data-rvrng='"+sel.ns+","+sel.ne+"'>"
      +"<input data-rvsig='"+esc(sel.sig)+"' value='"+esc(_rvSay[sel.sig]!=null?_rvSay[sel.sig]:sel.text)+"' title='Was in voiceover: «"+esc(sel.old||"—")+"». Here — how it should SOUND (captions keep the transcript text)'>"
      +"<button type='button' id='rvSel' class='primary' style='"+btn+"' "+(_rvBusy?"disabled":"")+">🎙 Phrase</button>"
      +"<button type='button' id='rvSelX' class='ghost' style='font-size:11px;padding:5px 7px' title='Deselect (Esc)'>✕</button></div>";
  }
  if(spans.length){
    h+="<div style='margin-top:8px;font-size:10.5px;color:var(--muted)'>CHANGED WORDS · was in voiceover → will sound like</div>";
    h+=spans.map((sp,k)=>"<div class='rvrow' data-rvrng='"+sp.ns+","+sp.ne+"'>"
      +"<span class='rvwhat' title='was in voice-over: «"+esc(sp.old||"—")+"»'>«"+esc(sp.old||"+")+"» →</span>"
      +"<input data-rvsig='"+esc(sp.sig)+"' value='"+esc(_rvSay[sp.sig]!=null?_rvSay[sp.sig]:sp.text)+"' title='How it should SOUND (captions will keep «"+esc(sp.text)+"»). For example, «Tie Chee» for «Tai Chi».'>"
      +"<button type='button' data-rvone='"+k+"' style='"+btn+"' "+(_rvBusy?"disabled":"")+">🎙</button>"
      +"<button type='button' data-rvrevert='"+k+"' class='ghost' style='font-size:11px;padding:5px 7px' title='Revert: restore the text to what’s actually spoken («"+esc(sp.old||"—")+"»)'>↺</button>"
      +"<button type='button' data-rvskip='"+k+"' class='ghost' style='font-size:11px;padding:5px 7px' title='Hide: don’t re-voice, keep the new text in captions only'>✕</button></div>").join("");
  }
  h+="<div style='display:flex;gap:6px;align-items:center;margin-top:8px;flex-wrap:wrap'>"
    +(spans.length>1?"<button type='button' id='rvAll' class='primary' style='font-size:11px;padding:6px 10px' "+(_rvBusy?"disabled":"")+">🎙 Re-voice all ("+spans.length+")</button>":"")
    +(undo?"<button type='button' id='rvUndo' class='ghost' style='font-size:11px;padding:6px 10px' title='Revert audio and text to this re-voice'>↩ Undo re-voice</button>":"")
    +(hidden?"<button type='button' id='rvUnskip' class='ghost' style='font-size:11px;padding:6px 10px' title='Show lines removed with ✕'>hidden: "+hidden+" · show</button>":"")
    +"<span style='color:var(--muted);font-size:10.5px;flex:1;min-width:140px'>"
    +(sel?"Clip length won’t change.":"Whole phrase: <b>double-click</b> on a word — sentence, or click + <b>Shift+click</b> — from word to word.")+"</span></div>";
  box.innerHTML=h;box.style.display="block";
  if($("rvSel"))$("rvSel").onclick=()=>doRevoice([sel]);
  if($("rvSelX"))$("rvSelX").onclick=()=>setWordRange(null);
  if($("rvUnskip"))$("rvUnskip").onclick=()=>{_rvSkip.clear();renderRevoiceBox();};
  box.querySelectorAll("[data-rvone]").forEach(b=>b.onclick=()=>doRevoice([spans[+b.dataset.rvone]]));
  box.querySelectorAll("[data-rvrevert]").forEach(b=>b.onclick=()=>revertSpan(spans[+b.dataset.rvrevert]));
  box.querySelectorAll("[data-rvskip]").forEach(b=>b.onclick=()=>{_rvSkip.add(spans[+b.dataset.rvskip].sig);rvHilite(null);renderRevoiceBox();});
  box.querySelectorAll("[data-rvrng]").forEach(r=>{const [x,y]=r.dataset.rvrng.split(",").map(Number);
    r.onmouseenter=()=>rvHilite([x,y]);r.onmouseleave=()=>rvHilite(null);});
  if($("rvAll"))$("rvAll").onclick=()=>doRevoice(spans);
  if($("rvUndo"))$("rvUndo").onclick=undoRevoice;
}
function rvTargets(clip){const set=new Set();const v=variants[activeVar];if(v)set.add(v);
  const h=(typeof openHookRef==="function")?openHookRef():null;if(h)set.add(h);
  (hooks||[]).forEach(x=>{if(x.clip===clip)set.add(x);});(editPack||[]).forEach(x=>{if(x.clip===clip)set.add(x);});return [...set];}
function rvLoadVideo(url){const t=video.currentTime||0;video.src=url;
  video.onloadedmetadata=()=>{videoLoaded=true;try{video.currentTime=Math.min(t,(video.duration||t));}catch(_){}};}
async function doRevoice(list){
  const v=variants[activeVar];
  if(!v||!v.clip||!fileId){setStatus("Re-voice works with a clip in the session — upload and transcribe it first.","err");return;}
  const box=$("revoiceBox");if(box)box.querySelectorAll("input[data-rvsig]").forEach(i=>{_rvSay[i.dataset.rvsig]=i.value;});
  const spans=list.map(s=>({a:s.a,b:s.b,lo:s.lo,hi:s.hi,text:s.text,say:String(_rvSay[s.sig]!=null?_rvSay[s.sig]:s.text).trim()||s.text,
                            prev_text:s.prevText,next_text:s.nextText}));
  _rvBusy=true;renderRevoiceBox();
  const _mo=mixHolder(), _mm=mixUnwrap(_mo);   // 🎚 work on the clean clip, re-mix after
  busyStart("🎙 Re-voice: cloning the voice from the clip and generating "+(list.length>1?list.length+" fragments":"«"+spans[0].say+"»")+"…");
  try{
    const r=await fetch(API+"/api/revoice",{method:"POST",headers:{"Content-Type":"application/json"},
      body:JSON.stringify({file_id:fileId,clip:v.clip,spans})});
    const d=await r.json();if(!r.ok)throw new Error(apiErr(r,d,"re-voice failed"));
    const before={kind:"revoice",label:"🎙 Re-voice «"+(spans.map(s=>s.text).join(" · ").slice(0,40))+"»",
      clip:v.clip,videoUrl:v.videoUrl,words:(realWords||[]).map(w=>({...w})),origWords:(origWordsNow()||[]).map(w=>({...w}))};
    // new words in: from the LAST span back to the first, so earlier indices stay valid
    const cur=before.words.map(w=>({...w})), orig=before.origWords.map(w=>({...w}));
    list.map((s,i)=>i).sort((x,y)=>list[y].ns-list[x].ns).forEach(i=>{
      const s=list[i], nw=((d.spans||[])[i]||{}).words||[], lastBrk=(cur[s.ne-1]||{}).brk||null;
      const fresh=nw.map((w,j)=>({word:w.word,start:+w.start,end:+w.end,brk:(j===nw.length-1)?lastBrk:null}));
      cur.splice(s.ns,s.ne-s.ns,...fresh.map(w=>({...w})));
      orig.splice(s.os,s.oe-s.os,...fresh.map(w=>({word:w.word,start:w.start,end:w.end})));   // the audio now SAYS this
    });
    // swap the clip IN PLACE (Edit, LOC and the board hold the same objects); keep the old file for ↩
    const _vh=openHookRef();
    rvTargets(v.clip).forEach(o=>{pushUndo(o,before);o.clip=d.clip;o.videoUrl=API+d.url;o.origWords=orig.map(w=>({...w}));
      if(o!==v&&o!==_vh&&("words" in o))o.words=cur.map(w=>({...w}));});   // board / LOC copies: the new words too, or they caption the new audio with the old text
    if(typeof exportedNames!=="undefined")exportedNames.add(d.clip);   // ours — don't let the board re-add it as a new hook
    _rvSay={};_wRng=null;
    _lastRv={clip:d.clip,list:(d.spans||[]).map(x=>{const w=(x&&x.words)||[];return w.length?{a:+w[0].start,b:+w[w.length-1].end}:null;}).filter(Boolean)};   // 👄 lips can follow
    rvLoadVideo(API+d.url);
    commitWords(cur);
    if(typeof renderHookStrip==="function")renderHookStrip();
    const fast=(d.spans||[]).filter(x=>x.tempo>1.001);
    busyDone("Re-voiced");
    setStatus("🎙 Re-voiced "+list.length+" fragments in "+d.seconds+" s"+(fast.length?(" · slightly sped up (×"+Math.max(...fast.map(x=>x.tempo)).toFixed(2)+") to fit the space"):"")
      +((d.spans||[]).some(x=>x&&x.speaker)?" · voice: "+[...new Set((d.spans||[]).filter(x=>x&&x.speaker).map(x=>x.speaker.replace("speaker_","speaker ")+(x.sample_s?" ("+x.sample_s+" s sample)":"")))].join(", "):"")
      +(d.note?" · "+d.note:"")
      +(d.voice_deleted?" · temporary clone deleted":" · ⚠ clone wasn’t deleted — remove it in ElevenLabs manually ("+d.voice_id+")")+". ↩ Undo re-voice — revert.","ok");
  }catch(e){busyStop();
    const tight=/shorten the text/.test(e.message||"");
    setStatus("Re-voice: "+e.message+(tight?" Or select wider: Shift+click neighboring words or double-click (whole sentence) — the phrase gets more room and the pace spreads evenly.":""),"err");}
  _rvBusy=false;renderRevoiceBox();if(typeof renderHistory==="function")renderHistory();
  if(_mm)mixRebase(_mo);
}
function undoRevoice(){
  const st=rvUndoStack();if(!st||!st.length)return;
  const prev=st[st.length-1], v=variants[activeVar], cur=v&&v.clip, h=openHookRef();
  // ↪ remember what we're leaving (the CLEAN clip — the mix is rebuilt from it), so Redo can come back
  const _mo=mixHolder(), _m=_mo&&_mo.mix;
  const after=(prev.kind==="cut")?cutSnapshot(v,h):{kind:prev.kind,words:(realWords||[]).map(w=>({...w})),origWords:(origWordsNow()||[]).map(w=>({...w}))};
  after.kind=prev.kind; after.clip=_m?_m.base:(v&&v.clip); after.videoUrl=_m?mixBaseUrl(_m):(v&&v.videoUrl);
  const rec={undo:prev,after};
  rvTargets(cur).forEach(o=>{pushOnce(o._rdTo=o._rdTo||[],rec);});
  rvTargets(cur).forEach(o=>{if(o._rvFrom&&o._rvFrom.length&&o._rvFrom[o._rvFrom.length-1]===prev)o._rvFrom.pop();
    o.clip=prev.clip;o.videoUrl=prev.videoUrl;o.origWords=prev.origWords.map(w=>({...w}));
    if(prev.kind!=="cut"&&o!==v&&o!==h&&("words" in o))o.words=prev.words.map(w=>({...w}));});
  if(prev.kind==="cut"){            // a cut moved every time in the clip — put them ALL back
    cutRestore(prev);
    if(typeof loadCapWin==="function")loadCapWin(h||v);
    if(typeof renderTitles==="function")try{renderTitles();}catch(_){}
    cutLoadVideo(prev.videoUrl);
  }else rvLoadVideo(prev.videoUrl);
  commitWords(prev.words.map(w=>({...w})));
  if(typeof renderHookStrip==="function")renderHookStrip();
  setStatus(prev.kind==="cut"?"↩ Cut segment restored — video, audio, captions, trim and titles as before.":prev.kind==="regen"?"↩ Pre-Seedance clip restored. The generated file stays in the session.":"↩ Audio and text restored to before the re-voice. The re-voice file stays in the session.","ok");
  if(typeof drawCutMark==="function")drawCutMark();
  {const mo=mixHolder(); if(mo&&mo.mix&&(prev.kind==="cut"||prev.kind==="revoice"||prev.kind==="regen"))mixRebase(mo);}
}
function redoStep(){
  const st=rvRedoStack();if(!st||!st.length)return;
  const rec=st[st.length-1], a=rec.after, v=variants[activeVar], cur=v&&v.clip, h=openHookRef();
  rvTargets(cur).forEach(o=>{if(o._rdTo&&o._rdTo.length&&o._rdTo[o._rdTo.length-1]===rec)o._rdTo.pop();
    pushOnce(o._rvFrom=o._rvFrom||[],rec.undo);
    o.clip=a.clip;o.videoUrl=a.videoUrl;o.origWords=(a.origWords||[]).map(w=>({...w}));
    if(a.kind!=="cut"&&o!==v&&o!==h&&("words" in o))o.words=(a.words||[]).map(w=>({...w}));});
  if(a.kind==="cut"){
    cutRestore(a);
    if(typeof loadCapWin==="function")loadCapWin(h||v);
    if(typeof renderTitles==="function")try{renderTitles();}catch(_){}
    cutLoadVideo(a.videoUrl);
  }else rvLoadVideo(a.videoUrl);
  commitWords((a.words||[]).map(w=>({...w})));
  if(typeof renderHookStrip==="function")renderHookStrip();
  setStatus("↪ Redone: "+(rec.undo.label||HIST_NAME[a.kind]||a.kind)+".","ok");
  if(typeof drawCutMark==="function")drawCutMark();
  {const mo=mixHolder(); if(mo&&mo.mix&&(a.kind==="cut"||a.kind==="revoice"||a.kind==="regen"))mixRebase(mo);}
  renderHistory(); if(typeof hmRefreshUndo==="function")hmRefreshUndo();
}
// Cmd/Ctrl+Z = undo, Cmd/Ctrl+Shift+Z (or Ctrl+Y) = redo — not while typing (the field keeps its own undo)
document.addEventListener("keydown",e=>{
  if(!(e.metaKey||e.ctrlKey)||e.altKey)return;
  const isZ=e.code==="KeyZ", isY=e.code==="KeyY"&&e.ctrlKey&&!e.metaKey;
  if(!isZ&&!isY)return;
  const tg=e.target,tag=(tg&&tg.tagName)||"";
  if(tag==="INPUT"||tag==="TEXTAREA"||(tg&&tg.isContentEditable))return;   // a focused list (look, font…) no longer swallows Cmd+Z / Cmd+Shift+Z
  if(currentMode!=="edit")return;
  e.preventDefault(); if(e.repeat)return;
  {const v=variants[activeVar];   // caption / word edits first (any view: the Captions lane edits words too)
    if((isY||e.shiftKey)?_txtRedo.some(x=>x.v===v):_txtUndo.some(x=>x.v===v)){if(isY||e.shiftKey)txtRedo(); else txtUndo(); return;}}
  if(isY||e.shiftKey){if(rvRedoStack())redoStep();}
  else if(rvUndoStack()){undoRevoice();renderHistory();if(typeof hmRefreshUndo==="function")hmRefreshUndo();}
});
// ---------- ✂ Cut segment: remove a piece from the MIDDLE of the clip ----------
// A cut makes a NEW file (server: "<name>_cutN"), swapped in place like a re-voice, so preview,
// exact, render, board and LOC simply see a shorter clip — nothing downstream has to know.
// Everything timed in clip seconds moves with it: words, trim, scene cuts, titles, stickers,
// the caption window. ↩ restores all of it from one snapshot.
var _cut={a:null,b:null};   // var, not let: drawTrimBar can run before this line on first load
function cutRemapT(t,spans){let off=0;for(const [a,b] of spans){if(t>=b)off+=(b-a);else if(t>a)return Math.max(0,a-off);}return Math.max(0,t-off);}
const cutInside=(t,spans)=>spans.some(([a,b])=>t>a&&t<b);
function drawCutMark(){
  const el=$("cutMark"),dur=video.duration||0; if(!el)return;
  if(!_cut)return; const {a,b}=_cut;
  if(a==null||!dur){el.style.display="none";}
  else{const e=(b!=null)?b:Math.max(a,video.currentTime||a);
    el.style.display="block";el.classList.toggle("open",b==null);
    el.style.left=(a/dur*100)+"%";el.style.width=Math.max(0.3,(e-a)/dur*100)+"%";}
  if($("cutLbl")){const L=$("cutLbl");
    L.innerHTML=(a==null)?"<span style='opacity:.6'>mark From · To</span>":(b!=null?"<b>"+tc(b-a)+"</b>":"<b>"+tc(a)+"</b> → …");
    L.title=(a==null)?"Put the playhead at the piece start → [ From, at the end → To ], then ✂ Cut":(tc(a)+" → "+(b!=null?tc(b):"…"));}
  if($("cutGo"))$("cutGo").disabled=!(a!=null&&b!=null&&b>a);
  if($("cutClear"))$("cutClear").style.display=(a!=null)?"":"none";
  if($("cutUndo"))$("cutUndo").style.display="none";   // one named ↩ lives in the History row now
  renderHistory();
}
function cutMarkFromPlayhead(which){
  if(!videoLoaded)return; const f=curFrame(), t=(which==="a"?f:f+1)/fps();   // From = first frame removed, To = last frame removed (both the frame you see)
  if(which==="a"){_cut.a=t;if(_cut.b!=null&&_cut.b<=t)_cut.b=null;}
  else{if(_cut.a==null){setStatus("First set [ From — the segment start.","err");return;}
    if(t<=_cut.a){setStatus("To must be later than From.","err");return;} _cut.b=t;}
  drawCutMark();
}
// Every object that holds THIS clip (Edit variant, the open pack hook, board copies, LOC tiles)
// carries its own copies of words / trim / titles / stickers / caption window — each must move.
const CUT_FIELDS=["words","trim","cuts","overlays","titles","capIn","capOut","cap_in","cap_out","body","splits","phraseStyles"];
function cutSnapshot(v,h){
  const J=x=>x==null?x:JSON.parse(JSON.stringify(x)), per=new Map();
  rvTargets(v.clip).forEach(o=>{const s={};CUT_FIELDS.forEach(k=>{if(k in o)s[k]=J(o[k]);});if(o.mix)s._sfxAt=o.mix.sfx.map(x=>x.at);per.set(o,s);});
  return {kind:"cut",clip:v.clip,videoUrl:v.videoUrl,words:(realWords||[]).map(w=>({...w})),origWords:(origWordsNow()||[]).map(w=>({...w})),
    titles:J(titles),per};
}
function cutRestore(prev){
  if(!prev.per)return;
  prev.per.forEach((s,o)=>{Object.keys(s).forEach(k=>{if(k==="_sfxAt"){if(o.mix)o.mix.sfx.forEach((x,i)=>{if(s._sfxAt[i]!=null)x.at=s._sfxAt[i];});return;}
    o[k]=(s[k]==null)?s[k]:JSON.parse(JSON.stringify(s[k]));});});
  titles=prev.titles?JSON.parse(JSON.stringify(prev.titles)):[];
  const v=variants[activeVar];if(v&&v.cuts)_syncCuts(v.cuts);
}
function cutApplyTimes(targets,spans,oldDur,newWords,notActive){
  const R=t=>(t==null||t===""||isNaN(+t))?t:+cutRemapT(+t,spans).toFixed(3);
  const newDur=Math.max(0,oldDur-spans.reduce((s,[a,b])=>s+(b-a),0));
  const RT=tr=>tr?[R(tr[0]),(tr[1]>=oldDur-0.002)?+newDur.toFixed(3):R(tr[1])]:tr;
  const done=new Map();   // shared arrays (titles, cuts…) are re-timed ONCE and the result re-shared
  const once=(arr,fn)=>{if(!arr)return arr;if(!done.has(arr))done.set(arr,fn(arr));return done.get(arr);};
  const rtTitles=list=>{(list||[]).forEach(t=>{if(t.in!==""&&t.in!=null)t.in=R(t.in);if(t.out!==""&&t.out!=null)t.out=R(t.out);});
    for(let i=(list||[]).length-1;i>=0;i--){const t=list[i], a=+t.in||0;   // a title that lived inside the removed piece goes with it
      if(t.out!==""&&t.out!=null&&+t.out-a<0.05)list.splice(i,1);}
    return list;};
  const v=variants[activeVar], h=openHookRef();
  targets.forEach(o=>{
    if(o.trim)o.trim=once(o.trim,RT);
    if(o.cuts)o.cuts=once(o.cuts,c=>c.filter(x=>!cutInside(x,spans)).map(R));
    if(o.overlays)o.overlays=once(o.overlays,l=>{l.forEach(x=>{x.in=R(x.in);x.out=R(x.out);});return l;});
    if(o.titles)o.titles=once(o.titles,rtTitles);
    ["capIn","capOut","cap_in","cap_out","body"].forEach(k=>{if(o[k]!=null)o[k]=R(o[k]);});
    if(o.mix&&o.mix.sfx)once(o.mix.sfx,l=>{l.forEach(s=>{s.at=R(s.at);});return l;});   // 🎚 sounds stay on their picture
    if(o.voices&&o.voices.spans)once(o.voices,V=>{V.spans=V.spans.filter(([a,b])=>!(cutInside(a,spans)&&cutInside(b,spans))).map(([a,b,id])=>[R(a),R(b),id]);
      const f={};Object.keys(V.fix||{}).forEach(k=>{if(!cutInside(+k,spans))f[(+R(+k)).toFixed(2)]=V.fix[k];});V.fix=f;return V;});   // 🗣 voices stay on their words
    if(o.splits)o.splits=once(o.splits,l=>l.filter(x=>!cutInside(x,spans)).map(R).filter((x,i,a)=>x>0.05&&a.indexOf(x)===i));
    if(o.phraseStyles)o.phraseStyles=once(o.phraseStyles,l=>l.map(x=>({...x,start:R(+x.start),end:R(+x.end)})).filter(x=>x.end-x.start>0.02));   // 🎨 phrase styles stay on their words
    if(o!==v&&o!==h&&newWords&&("words" in o))o.words=newWords.map(w=>({...w}));   // board / LOC copies get the re-timed captions too
  });
  if(notActive)return;          // another clip of the pack: the editor's own titles / caption window are not its
  titles=once(titles,rtTitles)||titles;
  if(v&&v.cuts)_syncCuts(v.cuts);
  if(typeof loadCapWin==="function")loadCapWin(h||v);
  if(typeof renderTitles==="function")try{renderTitles();}catch(_){}
}
function cutLoadVideo(url){const t=video.currentTime||0;video.src=url;
  video.onloadedmetadata=()=>{videoLoaded=true;try{video.currentTime=Math.min(t,(video.duration||t));}catch(_){}
    if(typeof syncTrim==="function")syncTrim(); if(typeof updateCutsLabel==="function")updateCutsLabel(); drawCutMark();};}
// a freshly dropped clip isn't on the server yet — put it there (once) so it can be cut
async function ensureSessionClip(){
  const v=variants[activeVar]||(variants[activeVar]={clip:null,words:null,style:readControls(),trim:null});
  if(fileId&&v.clip)return true;
  if(!videoFile)return false;
  setStatus("Copying video to the Assembler working folder (on this Mac, once — for cuts, transcript and render)…","",true);
  const fd=new FormData();fd.append("file",videoFile);fd.append("file_id",fileId||"");
  const r=await fetch(API+"/api/upload_clip",{method:"POST",body:fd});const d=await r.json();
  if(!r.ok)throw new Error(d.detail||"upload failed");
  fileId=d.file_id;v.clip=d.name;if(!v.videoUrl)v.videoUrl=video.src;
  return true;
}

async function doCut(spans,speech,opts){
  opts=opts||{};
  try{await ensureSessionClip();}catch(e){setStatus("Cut: "+e.message,"err");return;}
  const v=variants[activeVar], h=openHookRef();
  if(!v||!v.clip||!fileId){setStatus("Cut works on a clip in the session — load the video first.","err");return;}
  const oldDur=video.duration||0;
  const _mo=mixHolder(), _mm=mixUnwrap(_mo);   // 🎚 cut the clean clip; SFX move with the cut, then re-mix
  busyStart("✂ Cutting segment…");
  try{
    const r=await fetch(API+"/api/cut",{method:"POST",headers:{"Content-Type":"application/json"},
      body:JSON.stringify({file_id:fileId,clip:v.clip,spans,speech:!!speech,words:realWords||[],orig_words:origWordsNow()||[]})});
    const d=await r.json(); if(!r.ok)throw new Error(apiErr(r,d,"cut failed"));
    const before=cutSnapshot(v,h), targets=rvTargets(v.clip);
    before.label=opts.label||("✂ Cut "+tc(d.removed)+" @ "+tc(d.spans[0][0]));
    if(opts.clearTrim)before.undoName="trim";
    cutApplyTimes(targets,d.spans,oldDur,d.words||[]);
    if(opts.clearTrim)targets.forEach(o=>{if("trim" in o)o.trim=null;});   // the file IS the trim now
    targets.forEach(o=>{pushUndo(o,before);o.clip=d.clip;o.videoUrl=API+d.url;
      o.origWords=(d.orig_words||[]).map(w=>({...w}));});
    const other=Object.keys(variants).filter(k=>k!==activeVar);   // dubs were made from the UNCUT clip
    if(typeof exportedNames!=="undefined")exportedNames.add(d.clip);
    _cut={a:null,b:null}; _wRng=null; _sentPick=null;
    cutLoadVideo(API+d.url);
    commitWords((d.words||[]).map(w=>({...w})));
    if(typeof renderHookStrip==="function")renderHookStrip();
    busyDone("Cut out");
    const moved=d.spans.map(([a,b],k)=>{const o=spans[k];return o&&(Math.abs(o[0]-a)>0.02||Math.abs(o[1]-b)>0.02);}).some(Boolean);
    setStatus("✂ Removed "+tc(d.removed)+" ("+d.removed.toFixed(2)+" s) in "+d.seconds+" s"+(moved?" · bounds moved into a pause to avoid cutting a word":"")+". ↩ Undo cut — revert."
      +(other.length?" ⚠ Localizations ("+other.join(", ").toUpperCase()+") made from the UNtrimmed clip — redo them in LOC.":""),other.length?"err":"ok");
  }catch(e){busyStop();setStatus("Cut: "+e.message,"err");}
  if(_mm)mixRebase(_mo);
  drawCutMark();
}
// the same time-based cut on a clip that is NOT open (batch scope): own words, own history
async function cutOtherHook(o,spans){
  const _mm=mixUnwrap(o);
  try{return await _cutOtherHook(o,spans);}finally{if(_mm)mixRebase(o);}
}
async function _cutOtherHook(o,spans){
  const targets=hmTargets(o);
  const r=await fetch(API+"/api/cut",{method:"POST",headers:{"Content-Type":"application/json"},
    body:JSON.stringify({file_id:fileId,clip:o.clip,spans,speech:false,words:o.words||[],orig_words:o.origWords||o.words||[]})});
  const d=await r.json(); if(!r.ok)throw new Error(apiErr(r,d,"cut failed"));
  const J=x=>x==null?x:JSON.parse(JSON.stringify(x)), per=new Map();
  targets.forEach(x=>{const s={};CUT_FIELDS.forEach(k=>{if(k in x)s[k]=J(x[k]);});per.set(x,s);});
  const before={kind:"cut",label:"✂ Cut "+tc(d.removed)+" @ "+tc(d.spans[0][0])+" (batch)",clip:o.clip,videoUrl:o.videoUrl,
    words:(o.words||[]).map(w=>({...w})),origWords:(o.origWords||[]).map(w=>({...w})),titles:J(titles),per};
  cutApplyTimes(targets,d.spans,d.dur_before||0,d.words||[],true);
  targets.forEach(x=>{pushUndo(x,before);x.clip=d.clip;x.videoUrl=API+d.url;
    x.origWords=(d.orig_words||[]).map(w=>({...w}));if("words" in x||x===o)x.words=(d.words||[]).map(w=>({...w}));});
  if(typeof exportedNames!=="undefined")exportedNames.add(d.clip);
  return d.removed;
}

// ▤ 2.5.0 Headlines track: every title / headline of the clip as a block — drag it to move, drag an edge for
// start / end. Edges snap to scene cuts, C-splits, the playhead and the clip's ends (Alt — no snapping).
var _hlSel=null, _hlDrag=null, _hlSig="";
const hlHalf=()=>0.5/fps();
const hlSceneCuts=()=>(trimCuts()||[]).map(Number).filter(isFinite).sort((a,b)=>a-b);
function hlSpan(t){const dur=video.duration||0, a=(t.in===""||t.in==null)?0:+t.in, b=(t.out===""||t.out==null)?dur:+t.out; return [Math.max(0,a),Math.min(dur,b)];}
function hlSetSpan(t,a,b){const dur=video.duration||0; t.in=a<=0.01?"":String(+a.toFixed(3)); t.out=b>=dur-0.01?"":String(+b.toFixed(3));}
// a new headline covers the scene under the playhead (no cuts → the whole clip)
function hlFitScene(t){const dur=video.duration||0, now=video.currentTime||0, c=hlSceneCuts(); if(!dur||!c.length)return;
  const a=c.filter(x=>x<=now+1e-3).pop()||0, b=c.find(x=>x>now+1e-3); hlSetSpan(t,a,b!=null?b-hlHalf():dur);}
// a hand-added scene cut ends the headlines that cross it, like it does captions (the disclaimer stays)
function hlCutAt(x){let n=0; titles.forEach(t=>{if(!t.preset||t.preset==="disclaimer")return; const [a,b]=hlSpan(t);
    if(a<x-0.1&&b>x+hlHalf()){t.cutTrim={at:x,out:t.out}; t.out=String(+(x-hlHalf()).toFixed(3)); n++;}});
  if(n){syncTitlesToClip(); renderTitles();}}
function hlCutUndo(x){let n=0; titles.forEach(t=>{if(t.cutTrim&&Math.abs(t.cutTrim.at-x)<0.002){t.out=t.cutTrim.out; delete t.cutTrim; n++;}});
  if(n){syncTitlesToClip(); renderTitles();}}
function hlLaneEl(){let L=$("laneHl"); if(L)return L; const before=$("laneCaps"); if(!before)return null;
  L=document.createElement("div"); L.className="lane lhl"; L.id="laneHl";
  L.innerHTML="<div class='lhead'><span class='lname' title='Headlines on the timeline: drag the block to move, drag an edge for start / end (Alt — no snapping), ✕ — remove'>▤ Headlines</span></div><div class='lbody' id='laneHlBody'></div>";
  before.parentElement.insertBefore(L,before); hlWireLane(L.querySelector("#laneHlBody")); return L;}
function drawHlLane(){const L=hlLaneEl(); if(!L||_hlDrag)return; const dur=(video&&video.duration)||0, on=!!dur&&titlesOn()&&titles.length>0;
  const sig=on?JSON.stringify([titles.map(t=>[t.id,t.in,t.out,titleText(t,tLang()),t.preset]),dur,_hlSel]):"";
  if(sig===_hlSig&&(L.style.display!=="none")===on)return; _hlSig=sig; L.style.display=on?"":"none"; const B=$("laneHlBody"); if(!on){B.innerHTML=""; return;}
  const esc=x=>String(x).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/"/g,"&quot;"), ends=[];
  B.innerHTML=titles.map((t,i)=>{const [a,b]=hlSpan(t); let row=ends.findIndex(e=>a>=e-0.001); if(row<0){row=ends.length; ends.push(0);} ends[row]=b;
    const txt=String(titleText(t,tLang())||"").replace(/\*/g,"").replace(/\n+/g," · ")||"(empty)";
    return "<div class='hblk"+(_hlSel===t.id?" sel":"")+(t.preset==="disclaimer"?" dis":"")+"' data-hi='"+i+"' style='left:"+(a/dur*100)+"%;width:"+Math.max(0.6,(b-a)/dur*100)+"%;top:"+(3+row*22)+"px' title='"+esc(txt)+" · "+a.toFixed(2)+"–"+b.toFixed(2)+" s'><i class='l'></i><span>"+esc(txt)+"</span><b data-hx='"+i+"' title='Remove'>✕</b><i class='r'></i></div>";}).join("");
  B.style.height=(Math.max(1,ends.length)*22+6)+"px";}
function hlRemove(i){titles.splice(i,1); _hlSel=null; syncTitlesToClip(); renderTitles(); renderLocTitles(); drawHlLane(); if(typeof scheduleExact==="function")scheduleExact(); setStatus("▤ Headline removed.","ok");}
function hlWireLane(B){
  B.addEventListener("pointerdown",e=>{e.stopPropagation(); if(e.button!==0)return;
    const x=e.target.closest("[data-hx]"); if(x){e.preventDefault(); hlRemove(+x.dataset.hx); return;}
    const el=e.target.closest(".hblk"); if(!el){_hlSel=null; drawHlLane(); return;} e.preventDefault();
    const i=+el.dataset.hi, t=titles[i]; if(!t)return; const [a,b]=hlSpan(t), dur=video.duration||0, r=B.getBoundingClientRect(), x0=e.clientX;
    const mode=e.target.classList.contains("l")?"start":(e.target.classList.contains("r")?"end":"move");
    const snaps=[0,dur,video.currentTime||0].concat(hlSceneCuts(),splitsOf()); let moved=false; _hlDrag=true; _hlSel=t.id;
    const near=v=>{let best=null,bd=7/r.width*dur; snaps.forEach(s=>{const d=Math.abs(s-v); if(d<bd){bd=d;best=s;}}); return best;};
    const endAt=s=>(s>0&&s<dur&&hlSceneCuts().some(c=>Math.abs(c-s)<1e-4))?s-hlHalf():s;   // ending on a cut: the last frame before it
    const mv=ev=>{if(Math.abs(ev.clientX-x0)>2)moved=true; if(!moved)return; const dt=(ev.clientX-x0)/r.width*dur, free=ev.altKey, len=b-a; let na=a, nb=b;
      if(mode==="start"){na=a+dt; const s=free?null:near(na); if(s!=null)na=s; na=Math.max(0,Math.min(nb-0.1,na));}
      else if(mode==="end"){nb=b+dt; const s=free?null:near(nb); if(s!=null)nb=endAt(s); nb=Math.min(dur,Math.max(na+0.1,nb));}
      else{na=a+dt; const s1=free?null:near(na), s2=free?null:near(na+len); if(s1!=null)na=s1; else if(s2!=null)na=endAt(s2)-len; na=Math.max(0,Math.min(dur-len,na)); nb=na+len;}
      hlSetSpan(t,na,nb); delete t.cutTrim; el.style.left=(na/dur*100)+"%"; el.style.width=Math.max(0.6,(nb-na)/dur*100)+"%";
      el.title=na.toFixed(2)+"–"+nb.toFixed(2)+" s"; setStatus("▤ "+tc(na)+" – "+tc(nb),""); };
    const up=()=>{document.removeEventListener("pointermove",mv); document.removeEventListener("pointerup",up); document.removeEventListener("pointercancel",up); _hlDrag=null;
      if(moved){syncTitlesToClip(); renderTitles(); if(typeof scheduleExact==="function")scheduleExact();}
      else{const now=video.currentTime||0; if(now<a||now>b){video.pause(); video.currentTime=a+hlHalf(); if(typeof scheduleExact==="function")scheduleExact();}}
      _hlSig=""; drawHlLane();};
    document.addEventListener("pointermove",mv); document.addEventListener("pointerup",up); document.addEventListener("pointercancel",up);});
}
// 2.17 · a title stays selected while you move the playhead (ruler, transport, the C / Q / W buttons, its card) — then C / Q / W work on it.
// A click on the picture track, on another track or anywhere else lets it go. A click on a title card or on the title in the frame selects it.
document.addEventListener("pointerdown",e=>{const g=e.target; if(!g||!g.closest)return;
  const card=g.closest("#titleList > div"); if(card){const x=card.querySelector("[data-ttext]"), t=x&&titles[+x.dataset.ttext]; if(t&&t.id!==_hlSel){_hlSel=t.id; _hlSig="";} return;}
  if(_hlSel&&!g.closest("#laneHl,#tlRuler,.lruler,#tlTools,#transport,#viewport,#zoomBtn")){_hlSel=null; _hlSig="";}},true);
function hlSelTitle(){return _hlSel!=null?titles.find(t=>t.id===_hlSel)||null:null;}
function hlDone(msg){syncTitlesToClip(); renderTitles(); if(typeof renderLocTitles==="function")renderLocTitles(); _hlSig=""; drawHlLane(); if(typeof scheduleExact==="function")scheduleExact(); setStatus(msg,"ok");}
// Q / W: the selected title starts / ends at the playhead (W: the frame you see is its last one)
function hlEdgeAt(t,left){const f=curFrame()/fps(), [a,b]=hlSpan(t);
  if(left?f>=b-0.1:f<=a+0.1){setStatus("▤ "+(left?"Q":"W")+" · move the playhead inside the title first.","err"); return;}
  if(typeof txtSnap==="function")txtSnap(left?"Q · title start":"W · title end",true);
  if(left)hlSetSpan(t,f,b); else hlSetSpan(t,a,f+1/fps()-hlHalf()); delete t.cutTrim;
  hlDone(left?"▤ Q · the title starts at "+tc(f)+".":"▤ W · the title ends at "+tc(f)+".");}
// C: the selected title in two at the playhead — the second part is a copy, ready for another text
function hlSplitAt(t){const f=curFrame()/fps(), [a,b]=hlSpan(t);
  if(f<=a+0.1||f>=b-0.1){setStatus("▤ C · move the playhead inside the title first.","err"); return;}
  if(typeof txtSnap==="function")txtSnap("C · title in two",true);
  const i=titles.indexOf(t), n=Object.assign(JSON.parse(JSON.stringify(t)),{id:++_titleSeq}); delete n.cutTrim; delete t.cutTrim;
  hlSetSpan(t,a,f-hlHalf()); hlSetSpan(n,f,b); titles.splice(i+1,0,n); _hlSel=n.id;
  hlDone("▤ C · the title is in two at "+tc(f)+": the second one is selected, change its text in Extras.");}
// Q / W without a title: like in Micro — Q removes from the start of the piece under the playhead to it, W from it to the end
function edTrimSide(left){if(!videoLoaded||SUB)return; const t=hlSelTitle(); if(t&&titlesOn()){hlEdgeAt(t,left); return;}
  const dur=video.duration||0, fr=1/fps(), now=curFrame()/fps(), ps=pieces(), p=pieceAt(now)||[0,dur];
  if(ps.length<2||(left?p[0]<fr/2:p[1]>dur-fr/2)){setTrimFromPlayhead(left?"in":"out"); setStatus(left?"⇤ Q · the clip starts at the playhead ("+tc(now)+").":"W ⇥ · the clip ends at the playhead ("+tc(now)+").","ok"); return;}
  if(left?now-p[0]<fr:p[1]-now<fr){setStatus((left?"Q":"W")+" · nothing to remove on that side of the playhead.","err"); return;}
  doCut([left?[p[0],now]:[now+fr,p[1]]],false,{label:(left?"⇤ Q · removed ":"W ⇥ · removed ")+tc(left?now-p[0]:p[1]-now-fr)}).then(()=>{if(typeof drawSplits==="function")drawSplits();});}
function edSplit(){const t=hlSelTitle(); if(t&&titlesOn())hlSplitAt(t); else splitAtPlayhead();}
document.addEventListener("keydown",e=>{if(!_hlSel||(e.key!=="Delete"&&e.key!=="Backspace"))return; const g=e.target, tag=(g&&g.tagName)||"";
  if(tag==="INPUT"||tag==="TEXTAREA"||tag==="SELECT"||(g&&g.isContentEditable))return; const i=titles.findIndex(t=>t.id===_hlSel); if(i<0)return;
  e.preventDefault(); e.stopImmediatePropagation(); hlRemove(i);},true);
setInterval(drawHlLane,250);

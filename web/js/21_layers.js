// ---------- ▤ 2.10 · titles and captions as layers on the timeline of ☰ Rows ----------
// Above the picture: one line per title (headline, disclaimer). Under it: the captions. Click a layer = select it, then the same keys as for
// the picture: Q = off before the playhead, W = off after it, C = split a title in two, Delete = take it away. Edges and the block itself can
// be dragged. Times live where Edit keeps them (title.in / .out, h.cap_in / .cap_out, seconds of the hook's file), so both show the same.
const rlHook=()=>rowEd?rowEd.Q.seq.filter(p=>p.s.kind==="hook"):[];
function rlT(s){const P=rlHook(); let last=0; for(const p of P){if(s<=p.in)return p.t0; if(s<p.out)return p.t0+(s-p.in)/p.sp; last=p.t0+p.len;} return last;}   // a second of the file → a place on the timeline
function rlS(t){const P=rlHook(); let v=P.length?P[0].in:0; for(const p of P){if(t<p.t0)break; v=Math.min(p.out,p.in+(t-p.t0)*p.sp);} return Math.round(v*RE_FPS)/RE_FPS;}
const rlEnds=()=>{const P=rlHook(); return P.length?[P[0].in,P[P.length-1].out]:[0,0];}, rlN=v=>v===""||v==null?null:+v;
function rlLayers(){const h=rowEd&&rowEd.h, [A,B]=rlEnds(); if(!h||B<=A)return []; const L=bkTitles(h).map((t,i)=>({k:"t",i,t})).filter(x=>titleText(x.t,bkLang(h)).trim()).map(x=>({...x,a:rlN(x.t.in)==null?A:rlN(x.t.in),b:rlN(x.t.out)==null?B:rlN(x.t.out),disc:bkDisc(x.t),label:"T · "+titleText(x.t,bkLang(h)).replace(/\n/g," / ").replace(/\*/g,"")}));
  if(h.words&&h.words.length&&!h.capsOff)L.push({k:"c",i:0,a:h.cap_in==null?A:Math.max(A,+h.cap_in),b:h.cap_out==null?B:Math.min(B,+h.cap_out),label:(h.ctrl&&h.ctrl.lyrOn?"⚡ Kinetic":"Aa captions")+" · "+h.words.length+" words"}); return L;}
// → the lines, and how much room they take above / below the picture
function rlHTML(T){const L=rlLayers(), up=L.filter(x=>x.k==="t"), sel=rowEd.sel&&rowEd.sel.layer?rowEd.sel:null, top=20+up.length*24, h=rowEd.h;
  const one=(x,y)=>{const a=rlT(x.a), b=rlT(x.b); return "<div class='rlb "+x.k+(x.disc?" d":"")+(sel&&sel.layer===x.k&&sel.i===x.i?" sel":"")+"' data-lk='"+x.k+"' data-li='"+x.i+"' style='top:"+y+"px;left:calc("+(a/T*100)+"% + 1px);width:calc("+(Math.max(0.05,b-a)/T*100)+"% - 2px)' title='Click = select, then Q / W / C / Delete work on it · drag an edge or the block"+(x.k==="t"?" · double-click = the text":"")+"'>"
      +(x.k==="c"?h.words.filter(w=>+w.start>=x.a&&+w.start<x.b).slice(0,300).map(w=>"<i class='rlw' style='left:"+((rlT(+w.start)-a)/Math.max(0.05,b-a)*100).toFixed(2)+"%'></i>").join(""):"")+"<span>"+rqEsc(x.label)+"</span><i class='hd l'></i><i class='hd r'></i></div>";};
  const c=L.find(x=>x.k==="c"); return {top,height:top+66+(c?32:8),html:up.map((x,n)=>one(x,20+n*24)).join("")+(c?one(c,top+70):"")};}
const rlCapSync=h=>{if(!bkOpen(h))return; loadCapWin(h); const v=variants[activeVar]; if(v){v.capIn=h.cap_in!=null?h.cap_in:null; v.capOut=h.cap_out!=null?h.cap_out:null;}};
function rlSet(x,a,b){const h=rowEd.h, [A,B]=rlEnds(), lo=a<=A+0.034, hi=b>=B-0.034; asmSnap();   // at the very edge = «from the start / to the end», it follows the clip
  if(x.k==="t"){const look=rowLook({titles:true},[h]), own=bkTitles(h), t=own[x.i]; if(!t)return; t.in=lo?"":+a.toFixed(3); t.out=hi?"":+b.toFixed(3); bkPut(h,own); rowToEdit(h,look);}
  else {h.cap_in=lo?null:+a.toFixed(3); h.cap_out=hi?null:+b.toFixed(3); rlCapSync(h);} reChanged(true);}
// the keys: true = it was for a layer
function rlKey(key){const s=rowEd&&rowEd.sel; if(!s||!s.layer)return false; const x=rlLayers().find(q=>q.k===s.layer&&q.i===s.i); if(!x){rowEd.sel=null; return false;} const t=rlS(rowEd.t), h=rowEd.h, fr=1/RE_FPS, name=x.k==="t"?"title":"captions";
  if(key==="Q"||key==="W"){if(t<=x.a+fr||t>=x.b-fr){setStatus(key+" · put the playhead inside the "+name+" first.","err"); return true;} rlSet(x,key==="Q"?t:x.a,key==="W"?t:x.b); setStatus((key==="Q"?"⇤ The "+name+" start":"⇥ The "+name+" end")+(x.k==="c"?"":"s")+" at the playhead. ⌘Z to undo.","ok"); return true;}
  if(key==="C"){if(x.k==="c"){setStatus("C · captions have no pieces: Q / W cut the start and the end, the words are edited in Edit.","err"); return true;} if(t<=x.a+fr||t>=x.b-fr){setStatus("C · put the playhead inside the title first.","err"); return true;}
    asmSnap(); const look=rowLook({titles:true},[h]), own=bkTitles(h), n=Object.assign(reClone(own[x.i]),{id:newTitle().id,in:t}); own[x.i].out=t; own.splice(x.i+1,0,n); bkPut(h,own); rowToEdit(h,look); rowEd.sel={layer:"t",i:x.i+1}; reChanged(true); setStatus("✂ Two titles now: give the second one its own text in Edit, or press Delete.","ok"); return true;}
  if(key==="Del"){if(x.k==="c"){if(h.cap_in==null&&h.cap_out==null)setStatus("Captions are taken away with a click on the «Aa captions» badge.",""); else {rlSet(x,-1,1e9); setStatus("Captions run over the whole clip again.","ok");} return true;}
    asmSnap(); const look=rowLook({titles:true},[h]), own=bkTitles(h); own.splice(x.i,1); bkPut(h,own); rowToEdit(h,look); rowEd.sel=null; reChanged(true); setStatus("✕ Title removed from this row. ⌘Z to undo.","ok"); return true;}
  return false;}
(function(){const L=$("reLane"); if(!L)return;
  L.addEventListener("pointerdown",ev=>{const b=ev.target.closest(".rlb"); L.querySelectorAll(".rlb.sel").forEach(e=>e.classList.toggle("sel",e===b)); if(!b||!rowEd||ev.button!==0)return; ev.preventDefault(); ev.stopPropagation(); rePlay(false);
    const x=rlLayers().find(q=>q.k===b.dataset.lk&&q.i===+b.dataset.li); if(!x)return; rowEd.sel={layer:x.k,i:x.i}; b.classList.add("sel"); L.querySelectorAll(".repc.sel").forEach(e=>e.classList.remove("sel"));
    const r=L.getBoundingClientRect(), T=rowEd.Q.T||1, hd=ev.target.closest(".hd"), side=hd?(hd.classList.contains("l")?"l":"r"):"m", a0=rlT(x.a), b0=rlT(x.b), [A,B]=rlEnds(), E=[rlT(A),rlT(B)], x0=ev.clientX, pts=[rowEd.t].concat(E,reJoins(),reCutsOf(rlHook()[0].s).map(rlT)); let na=a0, nb=b0, on=false; rowEd._drag=true;
    const near=(v,free)=>{if(!reMagnet||free){reGuide(null); return v;} let best=null, bd=8/r.width*T; pts.forEach(q=>{const d=Math.abs(q-v); if(d<bd){bd=d; best=q;}}); reGuide(best); return best==null?v:best;};
    const mv=e=>{const d=(e.clientX-x0)/r.width*T; if(!on&&Math.abs(e.clientX-x0)<4)return; on=true;
      if(side==="l")na=Math.max(E[0],Math.min(nb-0.1,near(a0+d,e.altKey))); else if(side==="r")nb=Math.min(E[1],Math.max(na+0.1,near(b0+d,e.altKey)));
      else {const len=b0-a0; let v=near(a0+d,e.altKey); if(v===a0+d){const w=near(b0+d,e.altKey); if(w!==b0+d)v=w-len;} na=Math.max(E[0],Math.min(E[1]-len,v)); nb=na+len;}
      b.style.left="calc("+(na/T*100)+"% + 1px)"; b.style.width="calc("+((nb-na)/T*100)+"% - 2px)";};
    const up=()=>{document.removeEventListener("pointermove",mv); document.removeEventListener("pointerup",up); reGuide(null); rowEd._drag=false; if(!on){reSeek(Math.max(0,Math.min(T,(x0-r.left)/r.width*T))); return;} rlSet(x,na<=E[0]+0.034?A:rlS(na),nb>=E[1]-0.034?B:rlS(nb)); setStatus((x.k==="t"?"Title":"Captions")+": "+reFmt(na)+" → "+reFmt(nb)+". ⌘Z to undo.","ok");};
    document.addEventListener("pointermove",mv); document.addEventListener("pointerup",up);},true);
  L.addEventListener("dblclick",ev=>{const b=ev.target.closest(".rlb"); if(!b||!rowEd)return; ev.stopPropagation(); rpGo(rowEd.h,b.dataset.lk==="c"?"style":b.classList.contains("d")?"disclaimer":"headline");});
})();

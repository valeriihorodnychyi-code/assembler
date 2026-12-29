// ---------- ⌨ 2.36.0 · Typewriter, letter by letter (= engine subtitles.typed_state, typed_cursor) ----------
function typedState(starts,lens,cs,ce,t,speed,title,cursor){
  let ci=Math.max(.012,.18*(+speed||.25)); const n=starts.length, out=[]; let last=null, done=true;
  if(title){const total=Math.max(1,lens.reduce((a,b)=>a+b,0)); ci=Math.min(ci,Math.max(.05,(ce-cs)*.55)/total); let k=t>=cs?Math.floor((t-cs)/ci+1e-6)+1:0;
    for(const ln of lens){out.push(Math.max(0,Math.min(ln,k))); k-=ln;} done=out.reduce((a,b)=>a+b,0)>=total; last=cs+ci*total;}
  else for(let i=0;i<n;i++){const room=Math.max(.04,(i+1<n?starts[i+1]:ce)-starts[i]), c=Math.min(ci,room*.8/Math.max(1,lens[i])), k=t>=starts[i]-1e-6?Math.floor((t-starts[i])/c+1e-6)+1:0;
    out.push(Math.max(0,Math.min(lens[i],k))); if(k>0){done=k>=lens[i]; last=starts[i]+c*lens[i];}}
  return {n:out,cur:!!cursor&&last!=null&&(!done||Math.max(0,t-last)%.9<.5)};}
// when the caption of this event comes and leaves (= engine _caption_spans)
function capSpanOf(events,ev){let i=events.indexOf(ev); if(i<0)return [+ev.start,+ev.end]; const k=_capKey(ev); let a=i,b=i;
  while(a>0&&_capKey(events[a-1])===k&&Math.abs(events[a-1].end-events[a].start)<.02)a--; while(b<events.length-1&&_capKey(events[b+1])===k&&Math.abs(events[b+1].start-events[b].end)<.02)b++; return [+events[a].start,+events[b].end];}
function typedOf(events,ev,s,t){const W=ev.lines.flat(), [cs,ce]=capSpanOf(events,ev); return typedState(W.map(w=>+w.start),W.map(w=>w.text.length),cs,ce,t,s.animSpeed,!!ev.title,s.animCursor!==false);}
function typedCursor(ctx,x,base,size,col){ctx.save(); ctx.shadowColor="transparent"; ctx.fillStyle=col; ctx.fillRect(x+.05*size,base-.76*size,Math.max(2,.065*size),.92*size); ctx.restore();}
// ✂ 2.36.0: a new pack (nothing open yet) finishes the last word over a cut; a project from before keeps its cuts (writeControls)
document.addEventListener("change",e=>{if(e.target&&e.target.id==="batchFiles"&&typeof hooks!=="undefined"&&!(hooks||[]).length&&$("cutFinish"))$("cutFinish").checked=true;},true);

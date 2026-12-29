// ---------- ◎ 2.9 · the drum: one creative in the middle, the others above and below it, small and in the shade ----------
// Val's idea: Rows is for ONE creative. It stands in the centre, large, with its editor (picture, timeline, parts); the others are
// a drum you turn: wheel, ↑ / ↓ or a click. The centre = the row whose editor is open (rowEd), so there is no second «current row».
// ≡ = the old list, all rows of one size.
const dr={on:(()=>{try{return localStorage.getItem("cs_drum")!=="0";}catch(_){return true;}})(),from:null,i:0,acc:0,last:0,t:new WeakMap(),wake:0,y:0,z:(()=>{try{return +localStorage.getItem("cs_drumZ")||0.34;}catch(_){return 0.34;}})()};
const drOn=()=>dr.on&&currentMode==="asm"&&asmView==="rows"&&hooks.length>0;
function drToggle(on){dr.on=on; try{localStorage.setItem("cs_drum",on?"1":"0");}catch(_){} if(!on)reClose(); renderBatchStage();}
const drSwitch=()=>"<span class='drsw'><button type='button' data-dr='1' class='"+(dr.on?"on":"")+"' title='One creative in the middle, the others around it'>◎</button><button type='button' data-dr='' class='"+(dr.on?"":"on")+"' title='A list: every creative of the same size'>≡</button></span>";
document.addEventListener("click",e=>{const b=e.target.closest&&e.target.closest("[data-dr]"); if(b)drToggle(!!b.dataset.dr);});
// ▪ the map on the left: one square per creative, the white one is in the centre · blue frame = ticked · green = rendered
const drMapHTML=()=>"<div class='drmap'><button type='button' data-ds='-1' title='Creative above (↑)'>▲</button><div>"+hooks.map((h,i)=>"<i data-dm='"+i+"' title='"+(i+1)+" · "+rqEsc(bkName(h))+"'></i>").join("")+"</div><button type='button' data-ds='1' title='Creative below (↓)'>▼</button><small>"+(dr.i+1)+" / "+hooks.length+"</small></div>";
document.addEventListener("click",e=>{const t=e.target.closest&&e.target.closest(".drmap [data-dm],.drmap [data-ds]"); if(!t)return; if(t.dataset.ds)drStep(+t.dataset.ds); else drFocus(hooks[+t.dataset.dm]);});
// turn to another creative; where its row is now is remembered, so it flies to the centre from there
function drFocus(h,quiet){if(!h||(rowEd&&rowEd.h===h))return; const W=document.querySelector("#batchStage .drwrap"), r=W&&W.querySelector(".rrow[data-ri='"+hooks.indexOf(h)+"']");
  dr.from=r?r.getBoundingClientRect().top-W.getBoundingClientRect().top:null; if(rowEd)dr.t.set(rowEd.h,rowEd.t); dr.i=hooks.indexOf(h); rp.focus=h; if(rp.only)rp.only=null;
  reOpen(h); drSeek(h); if(!quiet&&typeof sfxReady==="function"&&sfxReady()){_sfxClickAt=Date.now(); sfxHit([0,2,4,7,9,12,14,16][dr.i%8],_sfxAc.currentTime+0.005,0.55);}}
function drStep(d){const i=rowEd?hooks.indexOf(rowEd.h):dr.i, h=hooks[Math.max(0,Math.min(hooks.length-1,i+d))]; if(h)drFocus(h);}
// not the very first frame: a moment with a caption on it, or where you left this creative
function drSeek(h){if(!rowEd||rowEd.h!==h)return; let t=dr.t.get(h); if(t==null){const m=bkMoment({h,after:h},{headline:true}), p=rowEd.Q.seq.find(x=>x.s.kind==="hook"&&m>=x.in&&m<x.out); if(!p)return; t=p.t0+(m-p.in)/p.sp;} reSeek(t);}
// after every redraw of the board
function drAfter(el){const on=drOn(); el.classList.toggle("drum",on); if(!on)return;
  if(!rowEd||!hooks.includes(rowEd.h)){const h=hooks[Math.max(0,Math.min(hooks.length-1,dr.i))]; setTimeout(()=>{if(drOn()&&(!rowEd||!hooks.includes(rowEd.h)))drFocus(h,true);},0);}
  else dr.i=hooks.indexOf(rowEd.h);
  if(rowEd&&!rowEd.drSeen&&rowEd.Q&&rowEd.Q.ok&&rowEd.Q.seq.length){rowEd.drSeen=true; drSeek(rowEd.h);}   // the lengths may come later than the row
  drLayout(true); reCapDraw(); reTitleDraw();}
function drLayout(fresh){const W=document.querySelector("#batchStage .drwrap"), L=W&&W.firstElementChild; if(!L||!drOn())return; const R=[...L.querySelectorAll(".rrow")], f=R[dr.i]; if(!f)return; R.forEach((r,i)=>r.classList.toggle("far",i!==dr.i));   // first the sizes, then the measuring
 
  const H=W.clientHeight; document.body.style.setProperty("--reh",Math.max(235,Math.min(H*0.75,Math.round(H*dr.z)))+"px");
  if(RE_P)RE_P.classList.toggle("low",H*dr.z<330); const P=f.nextElementSibling===RE_P?RE_P:null, y=H/2-(f.offsetTop+(f.offsetHeight+(P?P.offsetHeight:0))/2);
  dr.y=y; const M=document.querySelectorAll("#batchStage .drmap [data-dm]"); M.forEach((b,i)=>{const h=hooks[i]; b.className=(i===dr.i?"on":"")+(rowSel.has(h)?" tick":"")+(h&&batchFinals[clipKey(h)]?" done":"")+(h&&rqJobOn(h)?" busy":"");});
  const put=()=>{L.style.transform="translateY("+y.toFixed(1)+"px)"; R.forEach((r,i)=>{const d=i-dr.i, a=Math.min(4,Math.abs(d)); r.style.setProperty("--d",a); r.style.setProperty("--tilt",(d===0?0:-Math.sign(d)*Math.min(36,10+a*8))+"deg"); r.classList.toggle("far",d!==0);});};
  if(dr.from!=null){const y0=dr.from-f.offsetTop; dr.from=null; L.style.transition="none"; L.style.transform="translateY("+y0.toFixed(1)+"px)"; void L.offsetHeight; L.style.transition=""; requestAnimationFrame(put);}
  else if(fresh){L.style.transition="none"; put(); void L.offsetHeight; L.style.transition="";} else put();
  L.classList.toggle("awake",performance.now()<dr.wake);}
// a change goes over the pack: the others come out of the shade for a moment, so you see it land on them
function drWake(n){if(!drOn())return; const ms=n*RP_STEP+1100; dr.wake=performance.now()+ms; const L=document.querySelector("#batchStage .drlist"); if(L)L.classList.add("awake"); clearTimeout(dr.wt); dr.wt=setTimeout(()=>{const l=document.querySelector("#batchStage .drlist"); if(l)l.classList.remove("awake");},ms);}
addEventListener("resize",()=>{if(drOn())drLayout(true);});
(function(){const S=$("batchStage"); if(!S)return;
  // a turn starts with a nudge: the drum gives a little and springs back; push on and it goes over to the next one
  const nudge=v=>{const l=document.querySelector("#batchStage .drlist"); if(!l)return; l.style.transition=v?"transform .09s ease-out":"transform .5s cubic-bezier(.3,1.9,.5,1)"; l.style.transform="translateY("+(dr.y+v).toFixed(1)+"px)"; if(!v)setTimeout(()=>{if(l.isConnected)l.style.transition="";},500);};
  let back=0, zt=0;
  S.addEventListener("wheel",e=>{if(!drOn())return;
    if(e.ctrlKey||e.metaKey){if(!e.target.closest(".drbox"))return; e.preventDefault(); dr.z=Math.max(0.2,Math.min(0.7,dr.z*Math.exp(-(e.deltaMode?e.deltaY*30:e.deltaY)*0.004))); drLayout(true); clearTimeout(zt); zt=setTimeout(()=>{try{localStorage.setItem("cs_drumZ",dr.z.toFixed(3));}catch(_){}},300); return;}   // ⌘ + wheel / pinch = the one in the centre larger or smaller
    const I=e.target.closest&&e.target.closest("#rowInboxList"); if(I)return; if(!e.target.closest(".drwrap"))return; e.preventDefault(); if(Math.abs(e.deltaX)>Math.abs(e.deltaY))return;
    const now=performance.now(); if(now-dr.last>400)dr.acc=0; dr.last=now; if(dr.hold&&now<dr.hold)return; dr.acc+=e.deltaMode?e.deltaY*30:e.deltaY; const d=dr.acc>0?1:-1, end=d>0?dr.i>=hooks.length-1:dr.i<=0; clearTimeout(back); if(Math.abs(dr.acc)<50||end){nudge(-d*Math.min(34,Math.abs(dr.acc)*(end?0.25:0.62))); back=setTimeout(()=>{dr.acc=0; nudge(0);},170); return;} dr.acc=0; dr.hold=now+230; drStep(d);},{passive:false});
  // a small row is one big button: a click brings it to the centre (its box still ticks it)
  S.addEventListener("click",e=>{if(!drOn())return; const r=e.target.closest&&e.target.closest(".rrow.far"); if(!r||e.target.closest(".rcheck,.rqbox a,.rqbox button"))return; e.preventDefault(); e.stopPropagation(); drFocus(hooks[+r.dataset.ri]);},true);
  S.addEventListener("contextmenu",e=>{if(!drOn())return; const r=e.target.closest&&e.target.closest(".rrow"); if(!r||e.target.closest(".rh1,.rh2,.rmbar"))return; e.preventDefault(); e.stopPropagation(); if(r.classList.contains("far"))drFocus(hooks[+r.dataset.ri]);},true);
})();
// T the titles on the picture of the editor, drawn by the same code as in Edit: a letter or another size shows at once
function reTitleDraw(){if(!rowEd)return; const pr=$("rowEdPrev"); if(!pr)return; let cv=$("reTtCv"); if(!cv){cv=document.createElement("canvas"); cv.id="reTtCv"; cv.style.cssText="position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:4"; pr.appendChild(cv);}
  const D=DIMS[reRat()]||[1080,1920], W=D[0]>=D[1]?960:540, H=Math.round(W*D[1]/D[0]), Q=rowEd.Q, p=Q&&Q.seq[reAt(rowEd.t)], h=p&&(p.s.kind==="hook"?rowEd.h:(p.s.hb?hooks.find(y=>(y.clip||y.name)===sessionRefName(p.s.ref||reBaseOf(p.s.key))):null)), t=p?p.in+(rowEd.t-p.t0)*p.sp:0;
  const T=h?(hookHeadline(h,h.lang)||[]).filter(c=>(c.in==null||t>=c.in)&&(c.out==null||t<=c.out)):[], miss=T.filter(c=>c.font_name&&!_loadedFonts.has(String(c.font_name).replace(/\.(ttf|otf|ttc)$/i,""))), key=JSON.stringify([T,W,H,miss.length]);
  if(cv._k===key)return; cv._k=key; if(cv.width!==W||cv.height!==H){cv.width=W; cv.height=H;} const x=cv.getContext("2d"); x.clearRect(0,0,W,H);
  if(miss.length)Promise.all(miss.map(c=>registerServerFont(c.font_name))).then(()=>{if(cv._k===key){cv._k=null; reTitleDraw();}});
  if(!T.length)return; if(canvas.width!==D[0]||canvas.height!==D[1]){canvas.width=D[0]; canvas.height=D[1];}
  // the Edit canvas as a sheet of paper: it is hidden here, and Edit redraws it every frame anyway
  ctx.save(); ctx.setTransform(1,0,0,1,0,0); ctx.clearRect(0,0,canvas.width,canvas.height); T.forEach(c=>{try{drawOneTitle(c);}catch(_){}}); ctx.restore(); x.drawImage(canvas,0,0,W,H);}

// ---------- ▐ 2.8 · the panel on the right of ☰ Rows ----------
// Ticked rows → it works on them; nothing ticked → on the whole pack. Every change lands on the rows at once (no Apply),
// one action = one ⌘Z, typing a text = one ⌘Z too. The logic of a change is BULK / bulkPlan / bulkRun (18_bulk.js).
// The plan (docs/HANDOFF.md): the same panel moves to the table later, so it knows nothing about how the rows are drawn,
// except rpCascade (which block jumps).
const rp={scope:(()=>{try{return localStorage.getItem("cs_rowScope")||"all";}catch(_){return "all";}})(),only:null,w:(()=>{try{return +localStorage.getItem("cs_rowPanelW")||0;}catch(_){return 0;}})(),tab:"headline",focus:null,at:new Map(),old:false,live:null,pend:null,look:null,notes:[],casc:null,gen:0,open:(()=>{try{const v=localStorage.getItem("cs_rowPanel"); return v==null?innerWidth>=1150:v==="1";}catch(_){return true;}})()};
const rpOpen=()=>rp.open&&bkRowsOn();
// what the panel works on: ticked rows · the creative in the centre (◎ «This one») · the whole pack. rp.only = one row, with idx = one part of it
function rpOnly(){if(rp.only&&!hooks.includes(rp.only.h))rp.only=null; if(rp.scope==="one"&&!rowSelList().length&&drOn()&&rowEd&&(!rp.only||rp.only.h!==rowEd.h))rp.only={h:rowEd.h,idx:null}; return rp.only;}
const rpRows=()=>{if(rpOnly())return [rp.only.h]; const s=rowSelList(); return s.length?s:hooks.slice();};
const rpAll=()=>{if(rpOnly())return hooks.length===1&&rp.only.idx==null; const n=rowSelList().length; return !n||n===hooks.length;};   // the whole pack: body / packshot are set as the shared ones
function rpSame(rows,f){if(!rows.length)return ""; const a=f(rows[0]); return rows.every(h=>f(h)===a)?a:undefined;}   // undefined = different on the rows
const rpTitle=(h,disc)=>bkTitles(h).find(t=>bkDisc(t)===disc)||null, rpText=(h,disc)=>{const t=rpTitle(h,disc); return t?titleText(t,bkLang(h)):"";};
function rpToggle(on){rp.open=on; try{localStorage.setItem("cs_rowPanel",on?"1":"0");}catch(_){} renderBatchStage();}

// ----- doing -----
function rpDone(k,P,G){const C=P.filter(p=>p.changed); rp.live=null; const by=new Map(); P.forEach(p=>p.notes.forEach(n=>by.set(n,(by.get(n)||[]).concattbNo(p.h))));
  rp.notes=[...by].map(([n,rows])=>[k,n+(P.length>1?" (row "+rows.join(", ")+")":"")]); rpCascade(k,C.map(p=>p.h),G); rpPaint();}
function rpDo(k,c){rpFlush(); if(tbOn()&&tb.variant&&tbPlaces(k,c)){tbVaryAll(rpRows(),{[k]:c}); return;}   // ▤ ＋ Variant: on copies
  const rows=rpRows(), ch={[k]:c}, P=bulkPlan(rows,ch), G=rpShot(k); if(typeof _sfxClickAt!=="undefined")_sfxClickAt=Date.now(); bulkApply(rows,ch); rpDone(k,P,G);}
// the whole pack gets one body / packshot: it becomes the shared one and every row follows it again
function rpShared(k,ref,add){rpFlush(); if(tbOn()&&tb.variant&&ref){tbVaryAll(rpRows(),{[k]:k==="body"?{refs:[ref],...(add?{add}:{})}:{ref}}); return;}
  const was=hooks.map(h=>bkSig(k,h)), trims=hooks.map(h=>k==="body"&&bkTrimmed(h)), G=rpShot(k); asmSnap();
  if(k==="body")bodyParts=add?bodyParts.filter(Boolean).concat(ref):ref?[ref]:[]; else {const pa=$("packAsset"); if(ref&&![...pa.options].some(o=>o.value===ref)){const o=document.createElement("option"); o.value=o.textContent=ref; pa.appendChild(o);} pa.value=ref;}
  hooks.forEach(h=>BULK[k](h,{dflt:true,refs:[]})); const P=hooks.map((h,i)=>({h,changed:bkSig(k,h)!==was[i],notes:trims[i]&&bkSig(k,h)!==was[i]?["the trims of the old body are gone, ⌘Z brings them back"]:[]})), n=P.filter(p=>p.changed).length;
  if(!n){asmU.pop(); return;} if(typeof _sfxClickAt!=="undefined")_sfxClickAt=Date.now(); renderHookTiles(); setStatus("☰ "+(k==="body"?"Body":"Packshot")+" «"+(ref||"none")+"» on the whole pack. ⌘Z to undo.","ok"); rpDone(k,P,G);}
// one part of one row: another body in its place, or one more
function rpPart(ref,cut){rpFlush(); const o=rp.only, h=o.h, was=bkTrimmed(h), G=rpShot("body"); if(ref===SESSION_PREFIX+(h.clip||h.name)){setStatus("A hook can’t be its own body.","err"); return;} asmSnap(); if(typeof _sfxClickAt!=="undefined")_sfxClickAt=Date.now();
  if(!ref){if(o.idx>=0)rowItemDel(h,o.idx); else asmU.pop(); o.idx=null;}
  else {const key=o.idx<0?rowItemAdd(h,ref,"body"):rowItemSet(h,o.idx,ref,"body"); if(cut&&key){h.row.cut=h.row.cut||{}; h.row.cut[key]=reClone(cut);} if(o.idx<0)o.idx=rowSeqOwn(h).findIndex(x=>x.key===key);}
  renderHookTiles(); setStatus("☰ Row "+tbNo(h)+": "+(ref?"«"+rpRef(ref)+"»":"part removed")+". ⌘Z to undo.","ok"); rpDone("body",[{h,changed:true,notes:was&&!bkTrimmed(h)?["the trims of the old body are gone, ⌘Z brings them back"]:[]}],G);}
const rpRef=r=>isSessionRef(r)?"▶ "+sessionRefName(r).replace(/\.mp4$/i,""):r;
const bkTrimmed=h=>!!(h.row&&h.row.cut&&rowSeq(h).some(x=>x.role==="body"&&h.row.cut[x.key]));
// typing / dragging a slider: one undo step for the whole go. Every new letter starts again from the rows as they were
// before the first one, so clearing the box and typing another text doesn't lose a headline's look and place.
function rpLive(k,c,rows){const top=asmU[asmU.length-1]; let L=rp.live;
  if(!(L&&L.k===k&&L.top===top&&L.rows.length===rows.length&&L.rows.every((h,i)=>h===rows[i]))){asmSnap(); L=rp.live={k,rows,top:asmU[asmU.length-1],look:rowLook({titles:k!=="music"},rows)};}
  else rows.forEach(h=>{const i=L.top.hooks.indexOf(h); if(i<0)return; const o=JSON.parse(L.top.rows[i]);
    if(k==="music"){if(o.row)h.row=o.row; else delete h.row;} else if(o.titles==="__u"){h.titles=cloneTitles(L.look.edit.list); h.titlesOn=L.look.edit.on;} else {h.titles=o.titles; if(o.titlesOn==="__u")delete h.titlesOn; else h.titlesOn=o.titlesOn;}});
  rows.forEach(h=>bulkRun(h,{[k]:c},h)); rows.forEach(h=>rowToEdit(h,L.look)); rp.notes=[]; renderHookTiles();}
function rpSoon(k,c){const rows=rpRows(); if(rp.pend)clearTimeout(rp.pend.tm); rp.pend={fn:()=>rpLive(k,c,rows)}; rp.pend.tm=setTimeout(rpFlush,70);}
function rpFlush(){const p=rp.pend; if(!p)return; rp.pend=null; clearTimeout(p.tm); p.fn();}

// ----- ✨ the blocks land one after another, with a rising note each -----
const RP_BLK={headline:".rh1",disclaimer:".rh1",style:".rh2",music:".rmus",body:".rblk.body,.rblk.hb",pack:".rblk.pack:not(.none)"}, RP_STEP=75;
// the blocks as they stand now, before a change: the ones that are gone after it fold up where they stood (2.11: quick and small, falling over the whole screen was noise)
const RP_ON={headline:".rh1:not(.off)",disclaimer:".rh1:not(.off)",style:".rh2:not(.off)",music:".rmbar",body:".rblk.body,.rblk.hb",pack:".rblk.pack:not(.none)"};
function rpShot(k){const m=new Map(); if(!bkRowsOn())return m; document.querySelectorAll("#batchStage "+(tbOn()?".tcr":".rrow")).forEach(r=>{const h=hooks[+r.dataset.ri]; if(h)m.set(h,rpFind(h,k,RP_ON[k]).map(e=>{const c=getComputedStyle(e); return {t:e.textContent,b:e.getBoundingClientRect(),css:"background:"+c.background+";color:"+c.color+";font-size:"+c.fontSize+";border-radius:"+c.borderRadius};}));}); return m;}
function rpFall(k,hs,G){const gone=[]; hs.forEach(h=>{const i=hooks.indexOf(h), was=(G.get(h)||[]).slice(), r=document.querySelector("#batchStage "+(tbOn()?".tcr":".rrow")+"[data-ri='"+i+"']"); if(!r)return; rpFind(h,k,RP_ON[k]).forEach(e=>{const j=was.findIndex(x=>x.t===e.textContent); if(j>=0)was.splice(j,1); else was.shift();}); if(was.length)gone.push({h,was});});
  gone.forEach(({was},i)=>was.forEach(x=>{if(!x.b.width)return; const g=document.createElement("div"); g.className="rgone"; g.style.cssText=x.css+";left:"+x.b.left+"px;top:"+x.b.top+"px;width:"+x.b.width+"px;height:"+x.b.height+"px;animation-delay:"+i*30+"ms"; g.textContent=x.t.replace("✕","").replace("whole pack",""); document.body.appendChild(g); setTimeout(()=>g.remove(),i*30+260);}));
  if(gone.length){drWake(gone.length); if(typeof sfxReady==="function"&&sfxReady())gone.slice(0,16).forEach((_,i)=>sfxHit([7,4,2,0,-3,-5,-8,-10][Math.min(7,i)],_sfxAc.currentTime+0.04+i*RP_STEP/1000,0.75));}   // going down, the other way round from landing
  return gone.map(x=>x.h);}
function rpCascade(k,hs,G){if(G){const out=rpFall(k,hs,G); hs=hs.filter(h=>!out.includes(h));} if(!hs.length)return; rp.casc={k,hs,t0:performance.now()}; drWake(hs.length); rpCascPaint();
  if(typeof sfxReady==="function"&&sfxReady())hs.slice(0,16).forEach((h,i)=>sfxHit([0,2,4,7,9,12,14,16,19,21][Math.min(9,i)],_sfxAc.currentTime+0.04+i*RP_STEP/1000));}
const RP_ED={headline:".rlb.t:not(.d)",disclaimer:".rlb.t.d",style:".rlb.c",music:".rlb.m",body:".repc.body",pack:".repc.pack"};   // where the blocks of the creative in the centre are: on its timeline
const rpFind=(h,k,sel)=>tbOn()?[...document.querySelectorAll("#batchStage .tcr[data-ri='"+hooks.indexOf(h)+"'] "+TB_BLK[k])]:drOn()&&rowEd&&rowEd.h===h?[...document.querySelectorAll("#reLane "+RP_ED[k])]:[...((document.querySelector("#batchStage .rrow[data-ri='"+hooks.indexOf(h)+"']")||document.createElement("i")).querySelectorAll(sel))];   // (inside the row: `sel` may be a list, 2.12.1)
function rpCascPaint(){const c=rp.casc; if(!c)return; const past=performance.now()-c.t0; if(past>c.hs.length*RP_STEP+320){rp.casc=null; return;}   // a redraw in the middle goes on from where it was
  c.hs.forEach((h,i)=>rpFind(h,c.k,RP_BLK[c.k]).forEach(e=>{e.classList.remove("rland"); void e.offsetWidth; e.style.animationDelay=(i*RP_STEP-past).toFixed(0)+"ms"; e.classList.add("rland");}));}

// ----- the panel itself -----
function rpBuild(){const P=document.createElement("aside"); P.id="rowPanel"; document.body.appendChild(P);
  P.innerHTML="<i class='rpgrip' title='Drag to make the panel wider or narrower'></i><div class='rphead'><b></b><button type='button' class='rpall' title='Clear the selection (Esc)'>✕ Clear</button><button type='button' class='rpx' title='Hide the panel'>▸</button></div>"
    +"<div class='rpbig'></div><div class='rpscope'></div><div class='rptabs'></div><div class='rpbody'>"
    +"<div class='rpctl'></div></div><div class='rpfoot'></div>";
  const G=P.querySelector(".rpgrip"); G.onpointerdown=e=>{e.preventDefault(); G.setPointerCapture(e.pointerId); G.onpointermove=m=>{rp.w=Math.round(Math.max(320,Math.min(innerWidth-560,innerWidth-m.clientX))); rpSize();};}; G.onpointerup=G.onpointercancel=()=>{G.onpointermove=null; try{localStorage.setItem("cs_rowPanelW",rp.w);}catch(_){}}; G.ondblclick=()=>{rp.w=0; try{localStorage.removeItem("cs_rowPanelW");}catch(_){} rpSize();};
  P.querySelector(".rpx").onclick=()=>rpToggle(false); P.querySelector(".rpall").onclick=()=>{if(rowSelList().length)rowSelSet([]); else rpScope("all");};
  P.querySelector(".rpctl").addEventListener("focusout",()=>{rpFlush(); rp.live=null; setTimeout(()=>{if(rpOpen())rpPaint();},0);});
  P.addEventListener("keydown",e=>{if(e.key==="Escape"&&/^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)){e.stopPropagation(); e.target.blur();}});
  return P;}
function rpSize(){const P=$("rowPanel"); if(!P)return; document.body.style.setProperty("--rpw",rp.w?Math.max(320,Math.min(rp.w,innerWidth-560))+"px":""); if(!rp.w)document.body.style.removeProperty("--rpw"); }
addEventListener("resize",()=>{if(rpOpen())rpSize();});
function rpMark(){document.querySelectorAll("#batchStage .rrow").forEach(r=>{const h=hooks[+r.dataset.ri]; r.classList.toggle("rfoc",rpOpen()&&!drOn()&&!!rp.only&&rp.only.h===h);});}
function rpPaint(){const on=rpOpen(); document.body.classList.toggle("rowpan",on); document.body.classList.toggle("tbview",tbOn());
  let T=$("rpTab"); if(!T){T=document.createElement("button"); T.id="rpTab"; T.type="button"; T.title="Show the panel: headline, style, music, body, packshot, render"; T.onclick=()=>rpToggle(true); document.body.appendChild(T);}
  const n=bkRowsOn()?rowSelList().length:0; T.style.display=bkRowsOn()&&!rp.open?"block":"none"; T.textContent=n?"◂ Change "+n:"◂ Panel";
  let P=$("rowPanel"); if(!on){rpDock(); if(P){P.style.display="none"; const F=P.querySelector(".rpfoot"); F.innerHTML=""; F._rq=null;} return;}   // one Render button at a time: the board draws its own
  if(!P)P=rpBuild(); P.style.display=""; rpSize(); 
  const R=rpRows(); const O=rpOnly(), oi=O&&O.idx!=null&&rp.tab==="body"?O.idx:null, op=O&&oi>=0&&oi!=null?rowSeq(O.h).find(x=>x.idx===oi):null; P.querySelector(".rphead b").textContent=O?"Row "+tbNo(O.h)+" only"+(oi===-1?" · one more part":op?" · «"+rpRef(op.ref)+"»":""):n?(n+" of "+hooks.length+" selected"):("Whole pack · "+hooks.length); P.querySelector(".rpall").style.display=n?"":"none";
  P.classList.toggle("some",!!(n||O));
  rqSet(P.querySelector(".rpscope"),tbOn()?"<div class='bkseg'><button type='button' data-tv='' class='"+(tb.variant||tb.add?"":"on")+"' title='A block goes on the creative itself'>Replace</button><button type='button' data-tv='2' class='"+(tb.add?"on":"")+"' title='A body goes after the one that is there: two or more bodies in a row. Shift + click does it once'>＋ Second body</button><button type='button' data-tv='1' class='"+(tb.variant?"on":"")+"' title='The creative stays as it is, a copy with the change stands next to it'>＋ Variant</button></div>":n?"":"<div class='bkseg'><button type='button' data-sc='one' class='"+(O?"on":"")+"' title='Changes go to the creative in the centre only'>"+(drOn()?"◎ This one":O?"Row "+tbNo(O.h):"One row: click it")+"</button><button type='button' data-sc='all' class='"+(O?"":"on")+"' title='Changes go to every creative of the pack'>Whole pack · "+hooks.length+"</button></div>");
  P.querySelectorAll("[data-tv]").forEach(b=>b.onclick=()=>{tbMode(b.dataset.tv==="1"?"variant":b.dataset.tv==="2"?"add":"");}); P.querySelectorAll("[data-sc]").forEach(b=>b.onclick=()=>rpScope(b.dataset.sc));
  rqSet(P.querySelector(".rptabs"),BK_TABS.map(([k,ic,t])=>"<button type='button' data-k='"+k+"' class='"+(k===rp.tab?"on":"")+"'><i>"+ic+"</i>"+t+"</button>").join(""));
  P.querySelectorAll(".rptabs button").forEach(b=>b.onclick=()=>{rpFlush(); rp.live=null; rp.tab=b.dataset.k; if(rp.only)rp.only.idx=null; rpPaint();});
  const C=P.querySelector(".rpctl"), a=document.activeElement; if(!(a&&C.contains(a)&&/^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName)))rpCtl(C,R);
  rqSet(P.querySelector(".rpfoot"),"<div id='rpQueue'></div><div class='rprow'><button type='button' id='boardBuild' class='primary'>🎬 Render "+(O?"row "+tbNo(O.h):n?n:"all "+hooks.length)+"</button>"+"<span class='rqctl'></span></div><div class='rprow small'><button type='button' id='asmSave' title='Save this project (⌘S) — Projects → it is there, with the board'>💾 Save project</button><button type='button' id='asmPkg' title='One .assembler.zip for another Assembler: the project, the clean hooks and the bodies / packshots on the board (in the hooks’ languages). Drop it on Assembler to open. No rendered videos — re-render in a couple of minutes.'>📦 Package</button></div>");
  P.querySelectorAll(".rqctl").forEach(b=>rqSet(b,rqCtlIn())); $("boardBuild").onclick=()=>{rpFlush(); const s=rpOnly()?rpRows():rowSelList(); runBatch(s.length?s:null);}; $("asmSave").onclick=()=>projSave(true); $("asmPkg").onclick=()=>projPackage(fileId,true);
  rpDock(); rpMark(); rpCascPaint(); tbBig();}
function rpScope(v){rpFlush(); rp.live=null; rp.scope=v; try{localStorage.setItem("cs_rowScope",v);}catch(_){} rp.only=null; rpPaint();}
// the render queue sits in the panel while it is open
function rpDock(){const D=$("rqDock"), q=rpOpen()&&$("rpQueue"); if(D&&D.parentElement!==(q||document.body))(q||document.body).appendChild(D);}

function rpCtl(C,R){const k=rp.tab, all=rpAll(), DIFF="different"; let h="";
  const seg=(items,cur)=>"<div class='bkseg'>"+items.map(([v,t,ti])=>"<button type='button' data-seg='"+v+"' class='"+(String(cur)===v?"on":"")+"' title='"+rqEsc(ti||t)+"'>"+t+"</button>").join("")+"</div>", warn=t=>"<div class='bkwarn'>⚠ "+rqEsc(t)+"</div>";
  const nums=L=>L.map(x=>tbNo(x)).join(", "), some=(L,t)=>L.length?warn(t+(R.length>1?" (row "+nums(L)+")":"")):"";
  if(k==="headline"||k==="disclaimer"){const D=k==="disclaimer", v=rpSame(R,x=>rpText(x,D)), langs=[...new Set(R.map(x=>capLangOf(x).toLowerCase()||bkLang(x)))];
    h="<textarea id='rpText' rows='3' placeholder='"+(v===undefined?"Different now. Type to give them one text":D?"The disclaimer text":"The headline")+"'>"+rqEsc(v||"")+"</textarea>";
    if(!D){const look=rpSame(R.filter(x=>rpTitle(x,false)),x=>rpTitle(x,false).preset||""); const any=R.filter(x=>rpTitle(x,false)), cur=any.length?look:(rp.look==null?"pills":rp.look), g=(f,d)=>rpSame(any,x=>{const q=rpTitle(x,false)[f]; return q==null?d:q;}), size=g("size",110), y=g("y",0.16), acc=g("accent","#16c828");
      h+="<div class='hint'>Enter = new line · *word* = accent colour.</div><div class='rphl'>"+[["pills","Pills"],["bars","Bars"],["condensed","Condensed"],["","Plain"]].map(([k2,t])=>"<button type='button' data-seg='"+k2+"' class='"+(cur===k2?"on":"")+"'><canvas data-hl='"+k2+"'></canvas><span>"+t+"</span></button>").join("")+"</div>";
      if(any.length)h+="<div class='rpset'><label>Size <b>"+(size===undefined?DIFF:Math.round(size))+"</b><input type='range' data-set='size' data-def='66' min='30' max='220' step='2' value='"+(size===undefined?90:size)+"'></label><label>Height <b>"+(y===undefined?DIFF:Math.round(y*100)+"%")+"</b><input type='range' data-set='y' data-def='0.22' min='0.05' max='0.95' step='0.01' value='"+(y===undefined?0.22:y)+"'></label><label>Accent <input type='color' data-set='accent' value='"+(acc||"#16c828")+"'></label></div>";}
    else h+=bkDiscTexts().filter(x=>x!==v).map(x=>"<button type='button' class='bkuse' title='Use this text'>"+rqEsc(x)+"</button>").join("")+"<div class='hint'>The wording has to come from the Legal Desk; «Generative AI used…» is only a placeholder.</div>"+"<div class='bkwarn'>It is shown over the hook only, not over the body and the packshot.</div>";
    if(R.some(x=>rpTitle(x,D)))h+="<button type='button' class='rpoff'>✕ Remove "+(D?"the disclaimer":"the headline")+"</button>";
    if(langs.length>1)h+=warn("These rows are in "+langs.map(l=>l.toUpperCase()).join(", ")+": one text goes on all of them, it is not translated");
    if(!D)h+=some(R.filter(x=>bkTitles(x).filter(t=>!bkDisc(t)).length>1),"more than one title: only the first one changes");}
  if(k==="style"){const L=presetNames().filter(n=>!_hiddenPresets.has(n)), S=hooks.filter(x=>x.ctrl&&!bkStyleOff(x)&&x.words&&x.words.length), now=rpSame(R,x=>bkSay("style",x));
    const kin=rpSame(R.filter(x=>!bkStyleOff(x)),x=>String(!!(x.ctrl&&x.ctrl.lyrOn)));
    const capOn=rpSame(R,x=>String(!x.capsOff));
    h="<div class='rpkin rpcaps'><b>Aa Captions</b><div class='bkseg'>"+[["true","On","Our captions on these rows (in the preview and the render)"],["false","Off","No captions on these rows: the render goes without them, the words stay for later"]].map(([v,t,ti])=>"<button type='button' data-capon='"+v+"' class='"+(String(capOn)===v?"on":"")+"' title='"+rqEsc(ti)+"'>"+t+"</button>").join("")+"</div></div>"
      +"<div class='rpkin'><b>⚡ Kinetic</b>"+seg([["true","On","Kinetic captions on these rows, with the settings each one has"],["false","Off","Plain captions; the kinetic settings stay for the next time"]],kin)+"</div><div class='bklbl'>Now: <b>"+rqEsc(now===undefined?DIFF:now)+"</b></div>"+(S.length>1?"<select id='rpLike'><option value=''>Like another row…</option>"+S.map(x=>"<option value='"+hooks.indexOf(x)+"'>"+tbNo(x)+" · "+rqEsc(bkSay("style",x))+"</option>").join("")+"</select>":"")
      +"<div class='bkgrid st'>"+L.map(n=>bkTile(n,n,"<em style='"+rqEsc(styleSampleCSS(presetEngine(n))+rpFontCSS(presetEngine(n)))+"'>Tai Chi</em>",false)).join("")+"</div>"+some(R.filter(x=>bkStyleOff(x)),"captions are in the file or off: a style can’t change them")+some(R.filter(x=>!bkStyleOff(x)&&!(x.words&&x.words.length)),"no captions yet: the style waits for them");}
  if(k==="music"){rp.tracks=muTracks();
    const W=R.filter(x=>rowMusic(x)), cur=rpSame(R,x=>(rowMusic(x)||{}).name||""), g=(f,d)=>rpSame(W,x=>{const v=rowMusic(x)[f]; return v==null?d:v;}), vol=g("vol",0.25), at=g("at",0);
    h=(cur===undefined?"<div class='bklbl'>Now: <b>"+DIFF+"</b></div>":"")+muCards(rp.tracks,cur)+"<button type='button' class='bkup'>⤴ Upload a track…</button>";
    if(W.length){const fi=g("fi",0), fo=g("fo",0), sl=(f,t,v,max,st,sh)=>"<label>"+t+" <b>"+(v===undefined?DIFF:sh(v))+"</b><input type='range' data-mset='"+f+"' min='0' max='"+max+"' step='"+st+"' value='"+(v===undefined?0:v)+"'></label>", sec=v=>(+v).toFixed(1)+" s";
      h+="<div class='rpset'>"+sl("vol","Volume",vol,1,0.01,v=>Math.round(v*100)+"%")+sl("fi","Fade in",fi,6,0.1,sec)+sl("fo","Fade out",fo,6,0.1,sec)+"<label class='rpat'>Starts at (s) <input type='number' id='rpAt' min='0' step='0.1' placeholder='"+DIFF+"' value='"+(at===undefined?"":at)+"'></label></div>"+seg([["true","Duck under the voice"],["false","Don’t duck"]],g("duck",true));}}
  if(k==="body"||k==="pack"){const ty=k==="pack"?"packshot":"body", role=k==="pack"?"pack":"body", img=b=>{const u=libThumbURL(b,ty); return u?"<img loading='lazy' src='"+u+"' alt=''>":"<em>?</em>";};
    const cur=rpSame(R,x=>rowSeq(x).filter(i=>i.role===role).map(i=>i.ref+(k==="body"&&x.row&&x.row.cut&&x.row.cut[i.key]?"✂"+JSON.stringify(x.row.cut[i.key]):"")).join("|")), sh=k==="pack"?rowSharedPack():bodyParts.filter(Boolean).join(" + "), follow=!all&&R.every(x=>k==="pack"?rowSeq(x).some(i=>i.role==="pack"&&i.dflt):!rowOwn(x));
    const O=rpOnly(), part=k==="body"&&O&&O.idx!=null, at=part&&O.idx>=0?(rowSeq(O.h).find(i=>i.idx===O.idx)||{}).ref:null, now=rpSame(R,x=>rowSeq(x).filter(i=>i.ref!=="self"&&(k==="pack")===(i.role==="pack")).map(i=>rpRef(i.ref)+(x.row&&x.row.cut&&x.row.cut[i.key]?" ✂":"")).join(" + "));
    // the bodies in their order: 1, 2, …; ✕ takes one of them off. A click on a picture = this body instead, its ＋ = one more after the others
    const mids=x=>rowSeq(x).filter(i=>i.ref!=="self"&&i.role!=="pack").map(i=>i.ref), top=k==="body"&&!part?R.map(mids).reduce((a,b)=>b.length>a.length?b:a,[]):[], CH=R.every(x=>mids(x).join("|")===top.filter(r=>r!==SESSION_PREFIX+(x.clip||x.name)).join("|"))?top:[],   // (a hook used as a body can't stand after itself: its own row has one less)
      num=ref=>CH.length>1?CH.map((x,i)=>x===ref?i+1:0).filter(Boolean).join(", "):"", more=k==="body"&&!part;
    h=CH.length>1?"<div class='bkchain'>"+CH.map((x,i)=>"<span><i>"+(i+1)+"</i><b title='"+rqEsc(rpRef(x))+"'>"+rqEsc(rpRef(x))+"</b><button type='button' data-bx='"+rqEsc(x)+"' title='Take this one off, the others stay'>✕</button></span>").join("")+"</div>":"<div class='bklbl'>Now: <b>"+rqEsc(now===undefined?DIFF:now||"none")+"</b></div>";
    if(more)h+="<div class='hint'>Click = this body instead. ＋ on a picture = one more after it.</div>";
    h+="<div class='bkgrid pics'>"+(part&&O.idx<0?"":bkTile("none",part?"Take it out":k==="body"?"No body":"No packshot","<em>—</em>",!part&&now===""))
      +(all||part?"":bkTile("dflt","As the pack"+(sh?" · "+sh:" · none"),"<em>▦</em>",follow,"The one set for the whole pack"))+(k==="body"?bodyEdits.map((e,i)=>bkTile("ed:"+i,"★ "+e.name,img(e.base),!part&&cur===e.base+"✂"+JSON.stringify(e.cut),e.base+", cut",more)).join(""):"")
      +Object.keys(libAssets(ty)).map(b=>bkTile("a:"+b,b,img(b),part?at===b:CH.length?CH.includes(b):cur===b,b,more,num(b))).join("")+"</div>"+(k==="body"&&hooks.length>1?"<div class='bklbl'>A hook as a body</div><div class='bkgrid pics hb'>"+hooks.filter(x=>x.clip&&!(R.length===1&&R[0]===x)).map(x=>bkTile("a:"+SESSION_PREFIX+x.clip,tbNo(x)+" · "+bkName(x),"<img loading='lazy' src='"+hookThumb(x)+"' alt=''>",part?at===SESSION_PREFIX+x.clip:CH.includes(SESSION_PREFIX+x.clip),"With its captions, titles and trim",more,num(SESSION_PREFIX+x.clip))).join("")+"</div>":"");
    if(!Object.keys(libAssets(ty)).length)h+="<div class='hint'>The Library has no "+ty+" yet.</div>";
    h+=some(R.filter(x=>rowSeq(x).some(i=>{if(i.role!==role)return false; const f=libAssets(ty)[i.ref]||[]; return f.length&&!f.some(y=>(y.lang||"").toLowerCase()===bkLang(x));})),"no version in the row’s language: another one goes in");
    if(partWide())h+=partLookHTML();
    if(k==="body")h+=some(R.filter(bkTrimmed),"the body is trimmed here: another body drops the trim (⌘Z brings it back)");}
  h+=rp.notes.filter(x=>x[0]===k).map(x=>warn(x[1])).join("");
  if(C._h===h)return; C._h=h; const y=C._k===k?C.scrollTop:0; C._k=k; C.innerHTML=h; C.scrollTop=y;
  const q=s=>C.querySelector(s), X=q("#rpText"), D=k==="disclaimer";
  if(X)X.oninput=()=>{C._h=null; const v=X.value; rpSoon(k,v.trim()?{text:v,look:rp.look==null?"keep":rp.look,own:new Map()}:{off:true});};
  C.querySelectorAll(".bkuse").forEach(b=>b.onclick=()=>rpDo(k,{text:b.textContent})); if(q(".rpoff"))q(".rpoff").onclick=()=>rpDo(k,{off:true});
  C.querySelectorAll("[data-capon]").forEach(b=>b.onclick=()=>rpDo("style",{caps:b.dataset.capon==="true"}));   /* 2.22.17 */
  C.querySelectorAll("[data-seg]").forEach(b=>b.onclick=()=>{const v=b.dataset.seg; if(k==="style"){rpDo(k,{kin:v==="true"}); return;} if(k==="music"){rpDo(k,{duck:v==="true"}); return;}
    if(rpRows().some(x=>rpTitle(x,false))){rp.look=null; rpDo(k,{text:"",look:v,own:new Map(rpRows().map(x=>[x,rpText(x,false)]))});} else {rp.look=v; rpPaint();}});
  if(q("#rpLike"))q("#rpLike").onchange=e=>{const s=hooks[+e.target.value]; e.target.blur(); if(s)rpDo(k,{from:s});};
  C.querySelectorAll("[data-bx]").forEach(b=>b.onclick=()=>rpDo(k,{del:b.dataset.bx}));
  C.querySelectorAll(".bktile").forEach(b=>b.onclick=ev=>{const v=b.dataset.v; if(k==="style"){rpDo(k,{preset:v}); return;} const e=v.startsWith("ed:")?bodyEdits[+v.slice(3)]:null, ref=v==="none"?"":v.slice(2);
    if(k==="body"&&rpOnly()&&rp.only.idx!=null){rpPart(e?e.base:ref,e&&e.cut); return;} const add=k==="body"&&ref&&(ev.shiftKey||!!ev.target.closest(".bkadd")||(tbOn()&&tb.add)), on=b.classList.contains("on"); if(k==="body"&&on&&!add&&C.querySelector(".bkchain")){rpDo(k,{del:ref}); return;}   // several on: a click on one of them takes it off
    if(rpAll()&&!e&&!isSessionRef(ref)){rpShared(k,ref,add); return;} if(add){rpDo(k,{refs:[e?e.base:ref],cut:e&&e.cut,add:true}); return;} if(k==="body")rpDo(k,v==="dflt"?{dflt:true,refs:[]}:e?{refs:[e.base],cut:e.cut}:{refs:ref?[ref]:[]}); else rpDo(k,v==="dflt"?{dflt:true}:{ref});});
  if(q(".rphl"))rpLooks(C,R); C.querySelectorAll("[data-set]").forEach(e=>{const f=e.dataset.set; e.oninput=()=>{C._h=null; const b=e.parentElement.querySelector("b"); if(b)b.textContent=f==="y"?Math.round(e.value*100)+"%":e.value; rpSoon(k,{set:{[f]:f==="accent"?e.value:+e.value}});}; if(e.type==="range")e.onpointerup=()=>setTimeout(()=>e.blur(),0);});
  const put=t=>{const d=muHas(t); if(d)t.dur=d.dur; rpDo("music",{track:t}); if(!t.dur)muFill(t);};   // on the row at once, its length follows
  C.querySelectorAll(".mucard").forEach(e=>e.onclick=ev=>{const v=e.dataset.mu; if(ev.target.closest(".muplay")){muPlay(rp.tracks[+v]); return;} if(v==="off")rpDo(k,{off:true}); else put(rp.tracks[+v]);}); if(k==="music"){muWaves(C,rp.tracks); muPaint();} else if(muA.key)muPlay(null);
  C.querySelectorAll("[data-mset]").forEach(e=>{const f=e.dataset.mset; e.oninput=()=>{C._h=null; e.parentElement.querySelector("b").textContent=f==="vol"?Math.round(e.value*100)+"%":(+e.value).toFixed(1)+" s"; rpSoon(k,{[f]:+e.value});}; e.onpointerup=()=>setTimeout(()=>e.blur(),0);});
  partLookWire(C);
  if(q("#rpAt"))q("#rpAt").onchange=e=>{C._h=null; const v=e.target.value; if(v!=="")rpDo(k,{at:Math.max(0,+v||0)});};
  if(q(".bkup"))q(".bkup").onclick=()=>{const inp=document.createElement("input"); inp.type="file"; inp.accept="audio/*"; inp.onchange=async()=>{const f=inp.files[0]; if(!f)return; const fd=new FormData(); fd.append("file",f); fd.append("file_id",fileId||"");
      try{const r=await fetch(API+"/api/upload_clip",{method:"POST",body:fd}), d=await r.json(); if(!r.ok)throw new Error(d.detail||"failed"); fileId=d.file_id; put({name:d.name,lib:false,label:String(d.name).replace(/\.[^.]+$/,"")});}catch(e){setStatus("Music upload: "+e.message,"err");}}; inp.click();};}
// ▣ 2.16 · how the vertical bodies and packshots stand in a wide frame. Their own settings: the hook's card is in Edit → Extras → Card
const PL_CLEAN=L=>L.h===1&&!+L.radius&&!L.shadow&&(L.bg||{}).type==="blur", plSame=(a,b)=>["h","radius","shadow","bg","x"].every(k=>JSON.stringify(a[k])===JSON.stringify(b[k]));
function partLookHTML(){const L=partLook, on=partFit!=="crop", t=(L.bg||{}).type||"blur", b=(k,on2,x,ti)=>"<button type='button' data-pl='"+k+"' class='"+(on2?"on":"")+"' title='"+ti+"'>"+x+"</button>";
  let h="<div class='rpset plk'><div class='bklbl'>Vertical bodies and packshots in this "+ratio+" project</div><div class='bkseg'>"+b("fit:card",on,"▣ Whole picture","The whole part is seen, the sides are its own blurred picture")+b("fit:crop",!on,"Fill and cut","It fills the frame, the top and the bottom are cut off")+"</div>";
  if(on)h+="<div class='bkseg'>"+b("clean",PL_CLEAN(L),"Clean","Full height, no corners, no shadow")+b("hook",!PL_CLEAN(L)&&plSame(L,partLookHook()),"Like the hook’s card","Takes the size, corners, shadow and background from Edit → Extras → Card")+"</div>"
    +"<label>Size <b data-plv='h'>"+Math.round(L.h*100)+"%</b><input type='range' data-pls='h' min='50' max='130' step='1' value='"+Math.round(L.h*100)+"' title='100% = the full height. More: closer, the top and the bottom go past the frame'></label>"
    +"<label>Corners <b data-plv='radius'>"+(+L.radius||0)+"</b><input type='range' data-pls='radius' min='0' max='120' step='1' value='"+(+L.radius||0)+"'></label>"
    +"<div class='bkseg'>"+b("shadow:0",!L.shadow,"No shadow","The picture lies flat on the background")+b("shadow:1",L.shadow,"Shadow","A soft shadow around the picture")+"</div><div class='bklbl'>Background</div><div class='bkseg'>"+b("bg:blur",t==="blur","Blurred","The background: the same picture, blurred and darker")+b("bg:color",t==="color","Colour","The background: one colour")+(t==="color"?"<input type='color' data-plc='1' value='"+rqEsc(L.bg.c1||"#111318")+"'>":"")+"</div>"
    +"<div class='hint'>Only for bodies and packshots. The hook’s card is set separately: Edit → Extras → Card.</div>";
  return h+"</div>";}
function partLookWire(C){const done=()=>{window._projDirty=true; C._h=null; partRefit();}, L=partLook;
  C.querySelectorAll("[data-pl]").forEach(x=>x.onclick=()=>{const v=x.dataset.pl; if(v.startsWith("fit:")){partFit=v.slice(4); tbNote(partFit==="card"?7:0);} else if(v==="clean")partLook=partLookNew(); else if(v==="hook")partLook=partLookHook(); else if(v.startsWith("shadow:"))L.shadow=v.endsWith("1"); else L.bg=Object.assign({},L.bg,{type:v.slice(3)}); done();});
  C.querySelectorAll("[data-pls]").forEach(x=>{x.oninput=()=>{const k=x.dataset.pls, n=+x.value; partLook[k]=k==="h"?n/100:n; C.querySelector("[data-plv='"+k+"']").textContent=k==="h"?n+"%":n; window._projDirty=true; if(rowEd){Object.values(rowEd.vids).forEach(reCardFit); reCardBg();}}; x.onchange=done;});
  const c=C.querySelector("[data-plc]"); if(c){c.oninput=()=>{partLook.bg.c1=c.value; if(rowEd){Object.values(rowEd.vids).forEach(reCardFit); reCardBg();}}; c.onchange=done;}}
// the vertical parts look different now: the picture in Micro, the marks, what is «changed since» the render
function partRefit(){if(rowEd){Object.values(rowEd.vids).forEach(reCardFit); reCardBg();} renderBatchStage();}
const rpFontCSS=e=>{const f=String(e&&e.font_name||""), n=f.replace(/\.(ttf|otf|ttc)$/i,""); if(!n)return ""; if(!_loadedFonts.has(n))registerServerFont(f); return ";font-family:\""+n+"\"";};
// the four looks of a headline, drawn with your own text by the same code as the video
function rpLooks(C,R){const X=C.querySelector("#rpText"), D=DIMS[ratio]||[1080,1920], W=D[0], cw=W, ch=Math.round(W*0.5), txt=()=>(X&&X.value.trim())||"Your headline\nthe *key* line"; let left=0;
  const draw=()=>C.querySelectorAll("canvas[data-hl]").forEach(cv=>{const t=Object.assign({id:0},newTitleBase()), lk=cv.dataset.hl; hlApply(t,lk); if(!lk)t.size=84; t.y=0.5; const src=R.map(x=>rpTitle(x,false)).find(z=>z&&(z.preset||"")===lk); if(src)t.accent=src.accent; t.texts={en:lk?txt():txt().replace(/\*/g,"")}; const c=titleCfgOf(t,"en",true); if(!c)return; const f=String(c.font_name).replace(/\.(ttf|otf|ttc)$/i,""); if(!_loadedFonts.has(f)&&left<8){left++; registerServerFont(c.font_name).then(()=>{if(cv.isConnected)draw();});}
    if(cv.width!==432){cv.width=432; cv.height=216;} if(canvas.width!==D[0]||canvas.height!==D[1]){canvas.width=D[0]; canvas.height=D[1];} ctx.save(); ctx.setTransform(1,0,0,1,0,0); ctx.clearRect(0,0,canvas.width,canvas.height); try{drawOneTitle(c);}catch(_){} ctx.restore(); const x=cv.getContext("2d"); x.clearRect(0,0,432,216); x.drawImage(canvas,0,(D[1]-ch)/2,cw,ch,0,0,432,216);});
  draw(); if(X)X.addEventListener("input",draw);}

// ----- the rows lead here -----
// click a block / ＋ / the headline / the captions of a row → the panel works on that row only (idx = that very part, -1 = one more part)
function rpGo(h,tab,idx){rpFlush(); rp.live=null; if(drOn()&&(!rowEd||rowEd.h!==h))drFocus(h,true); rp.tab=tab; rp.focus=h; rp.only={h,idx:idx==null?null:idx}; if(!rp.open){rpToggle(true);} else rpPaint(); const X=tab==="headline"&&$("rpText"); if(X){X.focus(); X.select();}}
// right-click a headline / captions → the same clip in Edit, on the right tab
async function rpEdit(h,tab,at){if(at!=null)video.addEventListener("loadedmetadata",()=>setTimeout(()=>{try{video.currentTime=Math.max(0,at); if(typeof scheduleExact==="function")scheduleExact();}catch(_){}},60),{once:true}); await openHookInEdit(hooks.indexOf(h)); if(tab&&typeof insTab==="function")insTab(tab); if(tab==="titles"){const d=$("hlOn")&&$("hlOn").closest("details"); if(d){d.open=true; setTimeout(()=>d.scrollIntoView({block:"nearest"}),60);}}}

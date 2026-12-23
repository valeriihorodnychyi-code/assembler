// ---------- ▐ 2.8 · the panel on the right of ☰ Rows ----------
// Ticked rows → it works on them; nothing ticked → on the whole pack. Every change lands on the rows at once (no Apply),
// one action = one ⌘Z, typing a text = one ⌘Z too. The logic of a change is BULK / bulkPlan / bulkRun (18_bulk.js).
// The plan (docs/HANDOFF.md): the same panel moves to the table later, so it knows nothing about how the rows are drawn,
// except rpCascade (which block jumps).
const rp={tab:"headline",focus:null,at:new Map(),old:false,live:null,pend:null,look:null,notes:[],casc:null,gen:0,open:(()=>{try{const v=localStorage.getItem("cs_rowPanel"); return v==null?innerWidth>=1150:v==="1";}catch(_){return true;}})()};
const rpOpen=()=>rp.open&&bkRowsOn();
const rpRows=()=>{const s=rowSelList(); return s.length?s:hooks.slice();};
const rpAll=()=>{const n=rowSelList().length; return !n||n===hooks.length;};   // the whole pack: body / packshot are set as the shared ones
function rpSame(rows,f){if(!rows.length)return ""; const a=f(rows[0]); return rows.every(h=>f(h)===a)?a:undefined;}   // undefined = different on the rows
const rpTitle=(h,disc)=>bkTitles(h).find(t=>bkDisc(t)===disc)||null, rpText=(h,disc)=>{const t=rpTitle(h,disc); return t?titleText(t,bkLang(h)):"";};
function rpToggle(on){rp.open=on; try{localStorage.setItem("cs_rowPanel",on?"1":"0");}catch(_){} renderBatchStage();}

// ----- doing -----
function rpDone(k,P){const C=P.filter(p=>p.changed); rp.live=null; const by=new Map(); P.forEach(p=>p.notes.forEach(n=>by.set(n,(by.get(n)||[]).concat(hooks.indexOf(p.h)+1))));
  rp.notes=[...by].map(([n,rows])=>[k,n+(P.length>1?" (row "+rows.join(", ")+")":"")]); rpCascade(k,C.map(p=>p.h)); rpPaint();}
function rpDo(k,c){rpFlush(); const rows=rpRows(), ch={[k]:c}, P=bulkPlan(rows,ch); if(typeof _sfxClickAt!=="undefined")_sfxClickAt=Date.now(); bulkApply(rows,ch); rpDone(k,P);}
// the whole pack gets one body / packshot: it becomes the shared one and every row follows it again
function rpShared(k,ref){rpFlush(); const was=hooks.map(h=>bkSig(k,h)), trims=hooks.map(h=>k==="body"&&bkTrimmed(h)); asmSnap();
  if(k==="body")bodyParts=ref?[ref]:[]; else {const pa=$("packAsset"); if(ref&&![...pa.options].some(o=>o.value===ref)){const o=document.createElement("option"); o.value=o.textContent=ref; pa.appendChild(o);} pa.value=ref;}
  hooks.forEach(h=>BULK[k](h,{dflt:true,refs:[]})); const P=hooks.map((h,i)=>({h,changed:bkSig(k,h)!==was[i],notes:trims[i]&&bkSig(k,h)!==was[i]?["the trims of the old body are gone, ⌘Z brings them back"]:[]})), n=P.filter(p=>p.changed).length;
  if(!n){asmU.pop(); return;} if(typeof _sfxClickAt!=="undefined")_sfxClickAt=Date.now(); renderHookTiles(); setStatus("☰ "+(k==="body"?"Body":"Packshot")+" «"+(ref||"none")+"» on the whole pack. ⌘Z to undo.","ok"); rpDone(k,P);}
const bkTrimmed=h=>!!(h.row&&h.row.cut&&rowSeq(h).some(x=>x.role==="body"&&h.row.cut[x.key]));
// typing / dragging a slider: one undo step for the whole go. Every new letter starts again from the rows as they were
// before the first one, so clearing the box and typing another text doesn't lose a headline's look and place.
function rpLive(k,c,rows){const top=asmU[asmU.length-1]; let L=rp.live;
  if(!(L&&L.k===k&&L.top===top&&L.rows.length===rows.length&&L.rows.every((h,i)=>h===rows[i]))){asmSnap(); L=rp.live={k,rows,top:asmU[asmU.length-1],look:rowLook({titles:k!=="music"},rows)};}
  else rows.forEach(h=>{const i=L.top.hooks.indexOf(h); if(i<0)return; const o=JSON.parse(L.top.rows[i]);
    if(k==="music"){if(o.row)h.row=o.row; else delete h.row;} else if(o.titles==="__u"){h.titles=cloneTitles(L.look.edit.list); h.titlesOn=L.look.edit.on;} else {h.titles=o.titles; if(o.titlesOn==="__u")delete h.titlesOn; else h.titlesOn=o.titlesOn;}});
  rows.forEach(h=>bulkRun(h,{[k]:c},h)); rows.forEach(h=>rowToEdit(h,L.look)); rp.notes=[]; renderHookTiles();}
function rpSoon(k,c){const rows=rpRows(); if(rp.pend)clearTimeout(rp.pend.tm); rp.pend={fn:()=>rpLive(k,c,rows)}; rp.pend.tm=setTimeout(rpFlush,180);}
function rpFlush(){const p=rp.pend; if(!p)return; rp.pend=null; clearTimeout(p.tm); p.fn();}

// ----- ✨ the blocks land one after another, with a rising note each -----
const RP_BLK={headline:".rh1",disclaimer:".rh1",style:".rh2",music:".rmus",body:".rblk.body",pack:".rblk.pack"}, RP_STEP=75;
function rpCascade(k,hs){if(!hs.length)return; rp.casc={k,hs,t0:performance.now()}; rpCascPaint();
  if(typeof sfxReady==="function"&&sfxReady())hs.slice(0,16).forEach((h,i)=>sfxHit([0,2,4,7,9,12,14,16,19,21][Math.min(9,i)],_sfxAc.currentTime+0.04+i*RP_STEP/1000));}
function rpCascPaint(){const c=rp.casc; if(!c)return; const past=performance.now()-c.t0; if(past>c.hs.length*RP_STEP+320){rp.casc=null; return;}   // a redraw in the middle goes on from where it was
  c.hs.forEach((h,i)=>document.querySelectorAll("#batchStage .rrow[data-ri='"+hooks.indexOf(h)+"'] "+RP_BLK[c.k]).forEach(e=>{e.style.animationDelay=(i*RP_STEP-past).toFixed(0)+"ms"; e.classList.add("rland");}));}

// ----- the panel itself -----
function rpBuild(){const P=document.createElement("aside"); P.id="rowPanel"; document.body.appendChild(P);
  P.innerHTML="<div class='rphead'><b></b><button type='button' class='rpall' title='Clear the selection (Esc)'>✕ Clear</button><button type='button' class='rpx' title='Hide the panel'>▸</button></div>"
    +"<div class='rpview'><div class='rpframe'><img alt=''><span></span></div><div class='rpbar'><button type='button' data-d='-1' title='Previous row'>‹</button><span class='rpname'></span><button type='button' data-d='1' title='Next row'>›</button><button type='button' class='rpold' title='Hold to see it as it was before the last change'>◐ Before</button></div>"
    +"<div class='rpseek'><input type='range' min='0' step='0.1' title='Another moment of the clip'><span></span></div></div>"
    +"<div class='rptabs'></div><div class='rpctl'></div><div class='rpfoot'></div>";
  P.querySelector(".rpx").onclick=()=>rpToggle(false); P.querySelector(".rpall").onclick=()=>rowSelSet([]);
  P.querySelectorAll("[data-d]").forEach(b=>b.onclick=()=>{const R=rpRows(); rp.focus=R[(R.indexOf(rpFocus())+ +b.dataset.d+R.length)%R.length]; rpFrame(0); rpMark(true);});
  const o=P.querySelector(".rpold"), set=v=>{if(rp.old===v)return; rp.old=v; rpFrame(0);}; o.onpointerdown=()=>set(true); ["pointerup","pointerleave","pointercancel"].forEach(e=>o.addEventListener(e,()=>set(false)));
  const s=P.querySelector(".rpseek input"); s.oninput=()=>{rp.at.set(rpFocus(),+s.value); s.nextElementSibling.textContent=(+s.value).toFixed(1)+" s"; rpFrame(120);};
  P.querySelector(".rpctl").addEventListener("focusout",()=>{rpFlush(); rp.live=null; setTimeout(()=>{if(rpOpen())rpPaint();},0);});
  P.addEventListener("keydown",e=>{if(e.key==="Escape"&&/^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)){e.stopPropagation(); e.target.blur();}});
  return P;}
function rpFocus(){const R=rpRows(); return R.includes(rp.focus)?rp.focus:R[0];}
function rpMark(scroll){document.querySelectorAll("#batchStage .rrow").forEach(r=>{const on=rpOpen()&&hooks[+r.dataset.ri]===rpFocus(); r.classList.toggle("rfoc",on); if(on&&scroll)r.scrollIntoView({block:"nearest",behavior:"smooth"});});}
document.addEventListener("pointerdown",e=>{const r=e.target.closest&&e.target.closest("#batchStage .rrow"); if(!r||!rpOpen())return; const h=hooks[+r.dataset.ri]; if(h&&h!==rp.focus&&rpRows().includes(h)){rp.focus=h; rpFrame(0); rpMark();}});
function rpPaint(){const on=rpOpen(); document.body.classList.toggle("rowpan",on);
  let T=$("rpTab"); if(!T){T=document.createElement("button"); T.id="rpTab"; T.type="button"; T.title="Show the panel: headline, style, music, body, packshot, render"; T.onclick=()=>rpToggle(true); document.body.appendChild(T);}
  const n=bkRowsOn()?rowSelList().length:0; T.style.display=bkRowsOn()&&!rp.open?"block":"none"; T.textContent=n?"◂ Change "+n:"◂ Panel";
  let P=$("rowPanel"); if(!on){rpDock(); if(P){P.style.display="none"; const F=P.querySelector(".rpfoot"); F.innerHTML=""; F._rq=null;} return;}   // one Render button at a time: the board draws its own
  if(!P)P=rpBuild(); P.style.display="";
  const R=rpRows(); P.querySelector(".rphead b").textContent=n?(n+" of "+hooks.length+" row"+(hooks.length>1?"s":"")):("Whole pack · "+hooks.length+" row"+(hooks.length>1?"s":"")); P.querySelector(".rpall").style.display=n?"":"none";
  P.classList.toggle("some",!!n);
  rqSet(P.querySelector(".rptabs"),BK_TABS.map(([k,ic,t])=>"<button type='button' data-k='"+k+"' class='"+(k===rp.tab?"on":"")+"'><i>"+ic+"</i>"+t+"</button>").join(""));
  P.querySelectorAll(".rptabs button").forEach(b=>b.onclick=()=>{rpFlush(); rp.live=null; rp.tab=b.dataset.k; rpPaint();});
  const C=P.querySelector(".rpctl"), a=document.activeElement; if(!(a&&C.contains(a)&&/^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName)))rpCtl(C,R);
  rqSet(P.querySelector(".rpfoot"),"<div id='rpQueue'></div><div class='rprow'><button type='button' id='boardBuild' class='primary'>🎬 Render "+(n?n:"all "+hooks.length)+"</button>"+"<span class='rqctl'></span></div><div class='rprow small'><button type='button' id='asmSave' title='Save this project (⌘S) — Projects → it is there, with the board'>💾 Save project</button><button type='button' id='asmPkg' title='One .assembler.zip for another Assembler: the project, the clean hooks and the bodies / packshots on the board (in the hooks’ languages). Drop it on Assembler to open. No rendered videos — re-render in a couple of minutes.'>📦 Package</button></div>");
  P.querySelectorAll(".rqctl").forEach(b=>rqSet(b,rqCtlIn())); $("boardBuild").onclick=()=>{rpFlush(); const s=rowSelList(); runBatch(s.length?s:null);}; $("asmSave").onclick=()=>projSave(true); $("asmPkg").onclick=()=>projPackage(fileId,true);
  rpDock(); rpMark(); rpCascPaint(); rpFrame(60);}
// the render queue sits in the panel while it is open
function rpDock(){const D=$("rqDock"), q=rpOpen()&&$("rpQueue"); if(D&&D.parentElement!==(q||document.body))(q||document.body).appendChild(D);}

function rpCtl(C,R){const k=rp.tab, all=rpAll(), DIFF="different on the rows"; let h="";
  const seg=(items,cur)=>"<div class='bkseg'>"+items.map(([v,t,ti])=>"<button type='button' data-seg='"+v+"' class='"+(String(cur)===v?"on":"")+"' title='"+rqEsc(ti||t)+"'>"+t+"</button>").join("")+"</div>", warn=t=>"<div class='bkwarn'>⚠ "+rqEsc(t)+"</div>";
  const nums=L=>L.map(x=>hooks.indexOf(x)+1).join(", "), some=(L,t)=>L.length?warn(t+(R.length>1?" (row "+nums(L)+")":"")):"";
  if(k==="headline"||k==="disclaimer"){const D=k==="disclaimer", v=rpSame(R,x=>rpText(x,D)), langs=[...new Set(R.map(x=>capLangOf(x).toLowerCase()||bkLang(x)))];
    h="<textarea id='rpText' rows='3' placeholder='"+(v===undefined?"Different on the rows. Type to give them one text":D?"The disclaimer text":"The headline")+"'>"+rqEsc(v||"")+"</textarea>";
    if(!D){const look=rpSame(R.filter(x=>rpTitle(x,false)),x=>rpTitle(x,false).preset||""); h+="<div class='hint'>Enter = new line · *word* = accent colour.</div>"+seg([["pills","Pills"],["bars","Bars"],["condensed","Condensed"],["","Plain"]],R.some(x=>rpTitle(x,false))?look:(rp.look==null?"pills":rp.look));}
    else h+=bkDiscTexts().filter(x=>x!==v).map(x=>"<button type='button' class='bkuse' title='Use this text'>"+rqEsc(x)+"</button>").join("")+"<div class='hint'>The wording has to come from the Legal Desk; «Generative AI used…» is only a placeholder.</div>"+"<div class='bkwarn'>It is shown over the hook only, not over the body and the packshot.</div>";
    if(R.some(x=>rpTitle(x,D)))h+="<button type='button' class='rpoff'>✕ Remove "+(D?"the disclaimer":"the headline")+"</button>";
    if(langs.length>1)h+=warn("These rows are in "+langs.map(l=>l.toUpperCase()).join(", ")+": one text goes on all of them, it is not translated");
    if(!D)h+=some(R.filter(x=>bkTitles(x).filter(t=>!bkDisc(t)).length>1),"more than one title: only the first one changes");}
  if(k==="style"){const L=presetNames().filter(n=>!_hiddenPresets.has(n)), S=hooks.filter(x=>x.ctrl&&!bkStyleOff(x)&&x.words&&x.words.length), now=rpSame(R,x=>bkSay("style",x));
    h="<div class='bklbl'>Now: <b>"+rqEsc(now===undefined?DIFF:now)+"</b></div>"+(S.length>1?"<select id='rpLike'><option value=''>Like another row…</option>"+S.map(x=>"<option value='"+hooks.indexOf(x)+"'>"+(hooks.indexOf(x)+1)+" · "+rqEsc(bkSay("style",x))+"</option>").join("")+"</select>":"")
      +"<div class='bkgrid'>"+L.map(n=>bkTile(n,n,"<em style='"+rqEsc(styleSampleCSS(presetEngine(n)))+"'>Aa</em>",false)).join("")+"</div>"+some(R.filter(x=>bkStyleOff(x)),"captions are in the file or off: a style can’t change them")+some(R.filter(x=>!bkStyleOff(x)&&!(x.words&&x.words.length)),"no captions yet: the style waits for them");}
  if(k==="music"){const lib=libItems.filter(it=>(it.type||"")==="music").map(t=>({name:t.id,lib:true,label:t.name})), used=[]; hooks.forEach(x=>{const m=rowMusic(x); if(m&&!lib.concat(used).some(u=>u.name===m.name))used.push({name:m.name,lib:!!m.lib,label:m.label||m.name,dur:m.dur});}); rp.tracks=used.concat(lib);
    const W=R.filter(x=>rowMusic(x)), cur=rpSame(R,x=>(rowMusic(x)||{}).name||""), g=(f,d)=>rpSame(W,x=>{const v=rowMusic(x)[f]; return v==null?d:v;}), vol=g("vol",0.25), at=g("at",0);
    h="<select id='rpTrack'>"+(cur===undefined?"<option value='' selected disabled>"+DIFF+"</option>":"")+"<option value='off'"+(cur===""?" selected":"")+">no music</option>"+rp.tracks.map((t,i)=>"<option value='"+i+"'"+(cur===t.name?" selected":"")+">♪ "+rqEsc(t.label)+"</option>").join("")+"</select><button type='button' class='bkup'>⤴ Upload a track…</button>";
    if(W.length)h+="<div class='bklbl'>Volume <b class='bkvv'>"+(vol===undefined?DIFF:Math.round(vol*100)+"%")+"</b></div><input type='range' id='rpVol' min='0' max='100' data-def='25' value='"+Math.round((vol===undefined?0.25:vol)*100)+"'>"+seg([["true","Duck under the voice"],["false","Don’t duck"]],g("duck",true))
      +"<label class='rpat'>Starts at (s) <input type='number' id='rpAt' min='0' step='0.1' placeholder='"+DIFF+"' value='"+(at===undefined?"":at)+"'></label>";}
  if(k==="body"||k==="pack"){const ty=k==="pack"?"packshot":"body", role=k==="pack"?"pack":"body", img=b=>{const u=libThumbURL(b,ty); return u?"<img loading='lazy' src='"+u+"' alt=''>":"<em>?</em>";};
    const cur=rpSame(R,x=>rowSeq(x).filter(i=>i.role===role).map(i=>i.ref+(k==="body"&&x.row&&x.row.cut&&x.row.cut[i.key]?"✂"+JSON.stringify(x.row.cut[i.key]):"")).join("|")), sh=k==="pack"?rowSharedPack():bodyParts.filter(Boolean).join(" + "), follow=!all&&R.every(x=>k==="pack"?rowSeq(x).some(i=>i.role==="pack"&&i.dflt):!rowOwn(x));
    h="<div class='bklbl'>Now: <b>"+rqEsc(cur===undefined?DIFF:(cur.replace(/✂\[.*?\]\]/g," ✂").replace(/\|/g," + ")||"none"))+"</b></div><div class='bkgrid pics'>"+bkTile("none",k==="body"?"No body":"No packshot","<em>—</em>",cur==="")
      +(all?"":bkTile("dflt","As the pack"+(sh?" · "+sh:" · none"),"<em>▦</em>",follow,"The one set for the whole pack"))+(k==="body"?bodyEdits.map((e,i)=>bkTile("ed:"+i,"★ "+e.name,img(e.base),cur===e.base+"✂"+JSON.stringify(e.cut),e.base+", cut")).join(""):"")
      +Object.keys(libAssets(ty)).map(b=>bkTile("a:"+b,b,img(b),cur===b)).join("")+"</div>";
    if(!Object.keys(libAssets(ty)).length)h+="<div class='hint'>The Library has no "+ty+" yet.</div>";
    h+=some(R.filter(x=>rowSeq(x).some(i=>{if(i.role!==role)return false; const f=libAssets(ty)[i.ref]||[]; return f.length&&!f.some(y=>(y.lang||"").toLowerCase()===bkLang(x));})),"no version in the row’s language: another one goes in");
    if(k==="body")h+=some(R.filter(bkTrimmed),"the body is trimmed here: another body drops the trim (⌘Z brings it back)");}
  h+=rp.notes.filter(x=>x[0]===k).map(x=>warn(x[1])).join("");
  if(C._h===h)return; C._h=h; const y=C._k===k?C.scrollTop:0; C._k=k; C.innerHTML=h; C.scrollTop=y;
  const q=s=>C.querySelector(s), X=q("#rpText"), D=k==="disclaimer";
  if(X)X.oninput=()=>{C._h=null; const v=X.value; rpSoon(k,v.trim()?{text:v,look:rp.look==null?"keep":rp.look,own:new Map()}:{off:true});};
  C.querySelectorAll(".bkuse").forEach(b=>b.onclick=()=>rpDo(k,{text:b.textContent})); if(q(".rpoff"))q(".rpoff").onclick=()=>rpDo(k,{off:true});
  C.querySelectorAll("[data-seg]").forEach(b=>b.onclick=()=>{const v=b.dataset.seg; if(k==="music"){rpDo(k,{duck:v==="true"}); return;}
    if(rpRows().some(x=>rpTitle(x,false))){rp.look=null; rpDo(k,{text:"",look:v,own:new Map(rpRows().map(x=>[x,rpText(x,false)]))});} else {rp.look=v; rpPaint();}});
  if(q("#rpLike"))q("#rpLike").onchange=e=>{const s=hooks[+e.target.value]; e.target.blur(); if(s)rpDo(k,{from:s});};
  C.querySelectorAll(".bktile").forEach(b=>b.onclick=()=>{const v=b.dataset.v; if(k==="style"){rpDo(k,{preset:v}); return;} const e=v.startsWith("ed:")?bodyEdits[+v.slice(3)]:null, ref=v==="none"?"":v.slice(2);
    if(rpAll()&&!e){rpShared(k,ref); return;} if(k==="body")rpDo(k,v==="dflt"?{dflt:true,refs:[]}:e?{refs:[e.base],cut:e.cut}:{refs:ref?[ref]:[]}); else rpDo(k,v==="dflt"?{dflt:true}:{ref});});
  const put=async t=>{if(!t.dur)t.dur=await bkDur(t); rpDo("music",{track:t});};
  if(q("#rpTrack"))q("#rpTrack").onchange=e=>{const v=e.target.value; e.target.blur(); if(v==="off")rpDo(k,{off:true}); else if(rp.tracks[+v])put(rp.tracks[+v]);};
  if(q("#rpVol")){const V=q("#rpVol"); V.oninput=()=>{C._h=null; q(".bkvv").textContent=V.value+"%"; rpSoon(k,{vol:+V.value/100});}; V.onpointerup=()=>setTimeout(()=>V.blur(),0);}
  if(q("#rpAt"))q("#rpAt").onchange=e=>{C._h=null; const v=e.target.value; if(v!=="")rpDo(k,{at:Math.max(0,+v||0)});};
  if(q(".bkup"))q(".bkup").onclick=()=>{const inp=document.createElement("input"); inp.type="file"; inp.accept="audio/*"; inp.onchange=async()=>{const f=inp.files[0]; if(!f)return; const fd=new FormData(); fd.append("file",f); fd.append("file_id",fileId||"");
      try{const r=await fetch(API+"/api/upload_clip",{method:"POST",body:fd}), d=await r.json(); if(!r.ok)throw new Error(d.detail||"failed"); fileId=d.file_id; await put({name:d.name,lib:false,label:String(d.name).replace(/\.[^.]+$/,"")});}catch(e){setStatus("Music upload: "+e.message,"err");}}; inp.click();};}
async function bkDur(t){try{return (await decodePeaks(t.lib?(API+"/library_audio/"+encodeURIComponent(t.name)):(API+"/clip/"+fileId+"/"+encodeURIComponent(t.name)))).dur||0;}catch(_){return 0;}}

// ----- the big picture -----
function rpWas(h){const st=asmU[asmU.length-1], i=st?st.hooks.indexOf(h):-1; if(i<0)return null; const o=JSON.parse(st.rows[i]), c=Object.assign({},h,{style:o.style,ctrl:o.ctrl,regions:o.regions||null,row:o.row||undefined,words:o.words});
  if(o.titles==="__u"){const E=st.look&&st.look.edit; c.titles=E?E.list:h.titles; c.titlesOn=E?E.on:h.titlesOn;} else {c.titles=o.titles; c.titlesOn=o.titlesOn==="__u"?undefined:o.titlesOn;} return c;}
function rpFrame(wait){clearTimeout(rp.ft); rp.ft=setTimeout(async()=>{const P=$("rowPanel"), h=rpOpen()&&rpFocus(); if(!P||!h)return; const g=++rp.gen, im=P.querySelector(".rpframe img"), sp=P.querySelector(".rpframe span"), k=rp.tab, pic=k==="body"||k==="pack";
    P.querySelector(".rpname").textContent=(hooks.indexOf(h)+1)+" · "+bkName(h); P.querySelector(".rpname").title=bkName(h); P.querySelector(".rpold").disabled=pic||!rpWas(h); P.querySelector(".rpseek").style.visibility=pic?"hidden":"";
    if(pic){const it=rowSeq(h).find(x=>x.role===(k==="pack"?"pack":"body")), u=it&&libThumbURL(it.ref,k==="pack"?"packshot":"body"); im.style.visibility=u?"visible":"hidden"; sp.textContent=u?"":(it?"no preview":k==="body"?"no body":"no packshot"); if(u)im.src=u; return;}
    if(!h.clip||!fileId){im.style.visibility="hidden"; sp.textContent="no clip"; return;}
    const t=rp.at.has(h)?rp.at.get(h):Math.round(bkMoment({h,after:h},{headline:k==="headline"})*10)/10, s=P.querySelector(".rpseek input"); if(document.activeElement!==s){s.max=Math.max(1,bkDurOf(h)-0.1).toFixed(1); s.value=t; s.nextElementSibling.textContent=t.toFixed(1)+" s";}
    const u=await bkFrame(rp.old&&rpWas(h)||h,t); if(g!==rp.gen)return; im.style.visibility=u?"visible":"hidden"; sp.textContent=u?"":"no picture"; if(u&&im.src!==u)im.src=u;},wait||0);}

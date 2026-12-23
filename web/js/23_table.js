// ---------- ▤ 2.12 · Pack: the table ----------
// Every creative stands on the table as its real frame (captions and headline as in the render) with its blocks under it:
// bodies, packshot, music; a longer part = a taller block. The tray at the bottom holds everything you can put on.
//   something is selected → a click on a block puts it on all of it, one after another
//   nothing is selected   → the block is in your hand: click a creative, or draw over many. Esc / right-click = put it down
//   a click on a block that already stands under a creative → everyone who has it is selected
//   Replace / ＋ Variant  → the change goes on the creative, or on its copy next to it
// The table has no data of its own: it shows `hooks` and changes them through BULK / bulkApply (18_bulk.js), like the panel on the right.
const tb={hand:null,variant:false,add:false,shift:false,sweep:null,snap:false,box:null,drag:null,cur:null,open:new Set(),more:null,q:"",last:new WeakMap(),st:new WeakMap(),step:0,stepT:0,heads:new Map(),fonts:new Set(),raf:0,
  z:(()=>{try{return +localStorage.getItem("cs_tbZ")||0;}catch(_){return 0;}})()};
const tbOn=()=>currentMode==="asm"&&asmView==="pack"&&hooks.length>0;
const TB_K={body:["Bodies","body"],pack:["Packshots","pack"],music:["Music","music"],look:["Headline","headline"],style:["Captions","style"]};   // pile → the change it makes (BULK)
const TB_BLK={headline:".tpo",disclaimer:".tpo",style:".tpo",music:".tbr.music",body:".tbr.body",pack:".tbr.pack"};
const TB_SC=[0,2,4,7,9,12,14,16,19,21];
function tbNote(s,k){if(typeof sfxReady==="function"&&sfxReady()){_sfxClickAt=Date.now(); sfxHit(s,_sfxAc.currentTime+0.005,k);}}
function tbClimb(){const n=performance.now(); if(n-tb.stepT>1400)tb.step=0; tb.stepT=n; tbNote(TB_SC[Math.min(9,tb.step++)]);}

// ----- language versions = one stack under the original -----
// linked by Localize (locOf), or files that differ by the language in their name (Hook_1_EN / Hook_1_ES)
function tbLeads(){const L=new Map(), S=new Map(); hooks.forEach(h=>{const p=h.locOf&&hooks.find(x=>x!==h&&x.uid===h.locOf); if(p)L.set(h,p);});
  const heads=new Set(L.values()); hooks.forEach(h=>{if(L.has(h)||h.dupOf)return; const k=hookStem(h); if(k)S.set(k,(S.get(k)||[]).concat(h));});
  S.forEach(g=>{if(g.length<2)return; const a=g.find(h=>bkLang(h)==="en")||g[0], seen=new Set([bkLang(a)]); g.forEach(h=>{if(h===a||heads.has(h)||seen.has(bkLang(h)))return; seen.add(bkLang(h)); L.set(h,a);});});
  return L;}
function tbStack(h,L){L=L||tbLeads(); return [h].concat(hooks.filter(x=>x!==h&&L.get(x)===h));}
const tbMem=(h,L)=>{L=L||tbLeads(); return L.has(h)||tb.open.has(h)?[h]:tbStack(h,L);};   // what one card stands for: a closed stack = all its languages
function tbCards(){const L=tbLeads(), out=[]; hooks.forEach(h=>{if(L.has(h))return; const s=tbStack(h,L); if(tb.open.has(h)&&s.length>1)s.forEach((x,i)=>out.push({h:x,lead:h,mem:[x],n:s.length,open:true,sub:i>0})); else out.push({h,lead:h,mem:s,n:s.length});}); return out;}

// ----- what a creative has -----
const tbRef=(h,it)=>{if(it.role==="pack"||isSessionRef(it.ref))return it.ref; const c=h.row&&h.row.cut&&h.row.cut[it.key], i=c?bodyEdits.findIndex(e=>e.base===it.ref&&JSON.stringify(e.cut)===JSON.stringify(c)):-1; return i<0?it.ref:"ed:"+i;};
function tbParts(h){const D=reSrc(h), out=rowSeq(h).filter(x=>x.ref!=="self").map(it=>{const k=it.role==="pack"?"pack":"body", v=tbRef(h,it), s=D.find(x=>x.slot===it.idx), hb=isSessionRef(it.ref), f=hb?[]:(libAssets(k==="pack"?"packshot":"body")[it.ref]||[]);
    return {k,v,idx:it.idx,hb,len:s?reSlotLen(h,s):null,miss:!hb&&!f.length,nolang:f.length&&!f.some(y=>(y.lang||"").toLowerCase()===bkLang(h)),cut:!!(h.row&&h.row.cut&&h.row.cut[it.key]),label:v.startsWith("ed:")?"★ "+bodyEdits[+v.slice(3)].name:rpRef(it.ref),img:hb?hookThumb(hooks.find(x=>x.clip===sessionRefName(it.ref))||{}):libThumbURL(it.ref,k==="pack"?"packshot":"body")};});
  const m=rowMusic(h); if(m)out.push({k:"music",v:m.name,label:m.label||m.name}); return out;}
const tbStyleIs=(h,v)=>{const c=h.ctrl; if(!c||bkStyleOff(h))return false; if(v==="kin"||v==="plain")return !!c.lyrOn===(v==="kin"); const e=presetEngine(v), f=e&&fromEngineStyle(e); return !!f&&Object.keys(f).every(k=>JSON.stringify(f[k])===JSON.stringify(c[k]));};
function tbHas(h,k,v){if(k==="style")return tbStyleIs(h,v); if(k==="look"){const t=rpTitle(h,false); return v==="none"?!t:!!t&&(t.preset||"plain")===v;} return tbParts(h).some(p=>p.k===k&&p.v===v);}

// ----- the change a block makes. on = everyone has it already: the same block again takes it off -----
function tbChange(rows,k,v,on){
  if(k==="body"){const e=v.startsWith("ed:")?bodyEdits[+v.slice(3)]:null, ref=e?e.base:v; if(on)return {body:{del:ref}}; if(tb.add||tb.shift)return {body:{refs:[ref],add:true,...(e?{cut:e.cut}:{})}};   // ＋ Second body (or Shift)
    return {body:e?{refs:[e.base],cut:e.cut}:{refs:[v]}};}
  if(k==="pack")return {pack:{ref:on?"":v}};
  if(k==="music"){const t=muTracks().find(x=>x.name===v), d=t&&muHas(t); if(d)t.dur=d.dur; return on||!t?{music:{off:true}}:{music:{track:t}};}
  if(k==="style")return {style:v==="kin"||v==="plain"?{kin:v==="kin"}:{preset:v}};
  if(v==="none")return {headline:{off:true}};
  // a look needs a text: its own, else the one the others in this language have
  const of=x=>rpText(x,false), own=new Map(rows.map(h=>[h,of(h)||(hooks.find(x=>bkLang(x)===bkLang(h)&&of(x))&&of(hooks.find(x=>bkLang(x)===bkLang(h)&&of(x))))||""]));
  if([...own.values()].every(t=>!t)){rp.tab="headline"; rpPaint(); setStatus("No headline yet: type the text on the right, then give it a look.","err"); const X=$("rpText"); if(X)setTimeout(()=>X.focus(),0); return null;}
  return {headline:{text:"",look:v==="plain"?"":v,own}};}
const tbNotes=P=>{const n=[...new Set(P.flatMap(p=>p.notes))]; if(n.length)setStatus("⚠ "+n.map(rqEsc).join(" · "),"");};
function tbLand(k,hs){rp.casc={k,hs,t0:performance.now()}; rpCascPaint();}
// one card (or one closed stack). A whole sweep of the hand = one ⌘Z
function tbPutOn(h,k,v,toggle){const rows=tbMem(h), K=TB_K[k][1], on=rows.every(x=>tbHas(x,k,v)); tb.cur=h; if(on&&(!toggle||tb.variant||k==="look"||k==="style")){tbNote(-3); rowSelPaint(); return;}
  const ch=tbChange(rows,k,v,on); if(!ch)return; if(tb.variant){const d=tbVary(rows,ch); if(d.length){if(tb.sweep)d.forEach(x=>tb.sweep.add(x)); tbClimb();} else tbNote(-3); return;}
  const P=bulkPlan(rows,ch), G=rpShot(K); if(!bulkApply(rows,ch)){tbNote(-3); return;} if(tb.snap)asmU.pop(); else tb.snap=!!tb.sweep;
  if(ch.music&&ch.music.track&&!ch.music.track.dur)muFill(ch.music.track);
  const gone=on?rpFall(K,rows,G):[]; if(!gone.length){tbLand(K,[h]); tbClimb();} tbNotes(P);}
// everything that is selected
function tbPutAll(k,v){const rows=rowSelList(), K=TB_K[k][1], on=rows.every(h=>tbHas(h,k,v)); if(!rows.includes(tb.cur))tb.cur=rows[0]; if(on&&(tb.variant||k==="look"||k==="style")){tbNote(-3); setStatus("Everyone selected has it already.",""); return;}
  const ch=tbChange(rows,k,v,on); if(!ch)return; rp.tab=K; const c=ch[K];
  if(!tb.variant&&rpAll()&&(k==="body"||k==="pack")&&!v.startsWith("ed:")&&!isSessionRef(v)&&!(on&&k==="body"&&rows.some(h=>tbParts(h).filter(p=>p.k==="body").length>1))){rpShared(k,on?"":v,!on&&k==="body"&&(tb.add||tb.shift)); return;} rpDo(K,c); if(c.track&&!c.track.dur)muFill(c.track);}
// ＋ Variant: a copy with the change stands next to its creative. A stack gives a stack. → the new creatives
const tbPlaces=(k,c)=>!!(c&&!c.off&&!c.dflt&&!c.del&&!c.set&&(c.track||c.ref||(c.refs&&c.refs.length)||c.preset||c.from||c.kin!=null||(k==="headline"&&c.own&&c.own.size)));
function tbVary(rows,ch){const P=bulkPlan(rows,ch).filter(p=>p.changed); if(!P.length){setStatus("They have it already: a variant would be the same creative twice.",""); return [];}
  const L=tbLeads(), by=new Map(), out=[], heads=[], own=ch.headline&&ch.headline.own; P.forEach(({h})=>{const a=L.get(h)||h; by.set(a,(by.get(a)||[]).concat(h));}); if(!tb.snap){asmSnap(); tb.snap=!!tb.sweep;}
  by.forEach((ms,a)=>{const all=tbStack(a,L); let at=Math.max(...(ms.length>1||!L.has(ms[0])?all:ms).map(x=>hooks.indexOf(x)))+1, uid=null; const kin=ms.length>1; ms.forEach((h,i)=>{const c=rowCopy(h); if(own)own.set(c,own.get(h)); if(kin){if(!i){uid=c.uid=newUid(); delete c.locOf;} else c.locOf=uid;} hooks.splice(at++,0,c); out.push(c); if(!i)heads.push(c);});});
  const top=asmU.length; bulkApply(out,ch); while(asmU.length>top)asmU.pop(); if(rowSel.size){rowSel.clear(); out.forEach(c=>rowSel.add(c));} tb.cur=out[0]; renderHookTiles(); const K=Object.keys(ch)[0]; tbLand(K,heads);
  heads.forEach(c=>{const e=tbCard(c); if(e){e.classList.remove("born"); void e.offsetWidth; e.classList.add("born");}});
  setStatus("＋ "+out.length+" variant"+(out.length>1?"s":"")+" next to the original"+(heads.length>1?"s":"")+". ⌘Z to undo.","ok"); return heads;}
function tbVaryAll(rows,ch){const d=tbVary(rows,ch); if(d.length&&typeof sfxReady==="function"&&sfxReady())d.slice(0,16).forEach((_,i)=>sfxHit(TB_SC[Math.min(9,i)],_sfxAc.currentTime+0.04+i*RP_STEP/1000));}

// ----- the picture: frame + captions (hookThumbCap) + titles (the code of Edit) -----
const tbCard=h=>document.querySelector("#batchStage .tcr[data-ri='"+hooks.indexOf(h)+"']");
function tbSrc(h){const u=hookThumb(h); if(!u)return ""; if(h.capsOff||!(h.words&&h.words.length))return u+"&w=480"; hookCapPayload(h); const d=_capThumbs[u+"|"+h._capSig]; if(d){tb.last.set(h,d); return d;} hookThumbCap(h); return tb.last.get(h)||u+"&w=480";}   // (its own address: hookThumbCap swaps every picture with the plain address, here two variants of one clip may look different)
function tbTitles(h,W){const D=DIMS[ratio]||[1080,1920], H=Math.round(W*D[1]/D[0]), all=hookHeadline(h,h.lang)||[], t=all.length?Math.max(0,...all.slice(0,1).map(c=>+c.in||0))+0.01:0, T=all.filter(c=>(c.in==null||t>=+c.in)&&(c.out==null||c.out===""||t<=+c.out)); if(!T.length)return null;
  const miss=T.map(c=>c.font_name).filter(n=>n&&!_loadedFonts.has(String(n).replace(/\.(ttf|otf|ttc)$/i,""))), key=JSON.stringify([T,W,H,miss.length]); if(tb.heads.has(key))return tb.heads.get(key);
  miss.forEach(n=>{if(!tb.fonts.has(n)){tb.fonts.add(n); registerServerFont(n).then(tbRepaint,()=>{});}});
  if(canvas.width!==D[0]||canvas.height!==D[1]){canvas.width=D[0]; canvas.height=D[1];} ctx.save(); ctx.setTransform(1,0,0,1,0,0); ctx.clearRect(0,0,canvas.width,canvas.height); T.forEach(c=>{try{drawOneTitle(c);}catch(_){}}); ctx.restore();
  const o=document.createElement("canvas"); o.width=W; o.height=H; o.getContext("2d").drawImage(canvas,0,0,W,H); o._key=key; if(tb.heads.size>240)tb.heads.delete(tb.heads.keys().next().value); tb.heads.set(key,o); return o;}
function tbDraw(cv,o){const k=o?o._key:""; if(cv._k===k)return; cv._k=k; if(o){cv.width=o.width; cv.height=o.height; cv.getContext("2d").drawImage(o,0,0);} else cv.width=cv.width;}
function tbRepaint(){if(tb.raf)return; tb.raf=requestAnimationFrame(()=>{tb.raf=0; if(tbOn())tbPaint();});}
function tbPaint(){document.querySelectorAll("#batchStage .tcr").forEach(c=>{const h=hooks[+c.dataset.ri]; if(!h)return; const im=c.querySelector(".tpo img"), s=tbSrc(h); if(im._s!==s){im._s=s; im.src=s;} tbDraw(c.querySelector(".tpo canvas"),tbTitles(h,480));}); tbStatus(); tbBig();}
// the large picture on top of the panel: the creative you touched last
function tbBig(){const B=document.querySelector("#rowPanel .rpbig"); if(!B)return; if(!tbOn()){if(B.firstChild){B.innerHTML=""; B._k="";} return;} const R=rpRows(), h=R.includes(tb.cur)?tb.cur:R[0]; if(!h)return;
  if(!B.firstChild)B.innerHTML="<div><img alt=''><img alt='' class='cp'><canvas></canvas></div><small></small>"; const [im,cp]=B.querySelectorAll("img"), caps=!h.capsOff&&h.words&&h.words.length, t=caps?hookCapMid(h):null; B.firstChild.style.aspectRatio=(DIMS[ratio]||[9,16]).join("/");
  const u=fileId&&h.clip?hookThumb(h).split("?")[0]+(t==null?"?at=0.5&w=540":"?t="+t.toFixed(1)+"&w=540"):""; if(im._s!==u){im._s=u; im.src=u;} if(caps)hookCapPayload(h); const k=caps?u+h._capSig:"";
  if(cp._s!==k){cp._s=k; if(!k)cp.removeAttribute("src"); else hookCapFrame(h,t).then(x=>{if(cp._s!==k)return; if(x)cp.src=x.src; else cp.removeAttribute("src");});} tbDraw(B.querySelector("canvas"),tbTitles(h,540)); const n=B.querySelector("small"), s=(hooks.indexOf(h)+1)+" · "+bkName(h); if(n.textContent!==s)n.textContent=s;}
// where the render of each one is; a note when one is ready
function tbStatus(){if(!tbOn())return; const C=new Map(tbCards().map(c=>[c.h,c.mem])); document.querySelectorAll("#batchStage .tcr").forEach(c=>{const h=hooks[+c.dataset.ri], M=C.get(h)||[h], J=M.map(x=>rqJob(x)), F=M.map(x=>batchFinals[clipKey(x)]), n=F.filter(Boolean).length;
    const run=J.some(j=>j&&j.status==="running"), q=J.filter(j=>j&&j.status==="queued"), bad=J.find(j=>j&&j.status==="error"), old=M.some((x,i)=>F[i]&&F[i].sig&&rqSigs.get(x)&&F[i].sig!==rqSigs.get(x));
    const st=run?"run":q.length?"wait":bad?"bad":n===M.length?(old?"old":"ok"):n?"part":"";
    const run1=J.find(j=>j&&j.status==="running"), one=M.length===1&&F[0], get=one?" <a href='"+API+F[0].url+"' download='"+rqEsc(F[0].file)+"' title='Download "+rqEsc(F[0].file)+"'>⬇</a>":"";
    rqSet(c.querySelector(".tst"),run?"<b class='rqt' data-j='"+run1.id+"'>"+rqSecs(run1)+"</b>":q.length?"#"+q[0].pos:bad?"<span data-rqe='"+bad.id+"' title='"+rqEsc(rqErr(bad))+"'>⚠ failed</span>":st==="old"?"<span title='Changed since this file was rendered'>⟳</span>"+get:st==="ok"?(M.length>1?"✓ "+n:"✓")+get:n?n+"/"+M.length+" ✓":"");
    const was=tb.st.get(h); if(was!==st){tb.st.set(h,st); if((was==="run"||was==="wait")&&st==="ok"){c.classList.add("flash"); setTimeout(()=>c.classList.remove("flash"),700); tbClimb();}} ["run","wait","bad","old","ok","part"].forEach(x=>c.classList.toggle("s-"+x,x===st));}); if($("tbDone"))$("tbDone").textContent=rqDone();}
addEventListener("focus",()=>{if(tbOn())tbRepaint();});

// ----- the tray -----
function tbPiles(){const N=new Map(); hooks.forEach(h=>new Set(tbParts(h).map(p=>p.k+"|"+p.v)).forEach(x=>N.set(x,(N.get(x)||0)+1))); const cnt=(k,v)=>N.get(k+"|"+v)||0, lib=(k,ty)=>Object.keys(libAssets(ty)).map(b=>({v:b,label:b,img:libThumbURL(b,ty)}));
  const P=[["body",bodyEdits.map((e,i)=>({v:"ed:"+i,label:"★ "+e.name,img:libThumbURL(e.base,"body")})).concat(lib("body","body"))],["pack",lib("pack","packshot")],["music",muTracks().map(t=>({v:t.name,label:t.label}))],
    ["look",[["pills","Pills"],["bars","Bars"],["condensed","Condensed"],["plain","Plain"],["none","No headline"]].map(([v,label])=>({v,label}))],
    ["style",[{v:"kin",label:"⚡ Kinetic"},{v:"plain",label:"Aa No kinetic"}].concat(presetNames().filter(n=>!_hiddenPresets.has(n)).map(n=>({v:n,label:n,css:rpFontCSS(presetEngine(n))})))]];
  return P.map(([k,L])=>{if(k!=="look"&&k!=="style"){L.forEach(x=>x.n=cnt(k,x.v)); L=L.map((x,i)=>[x,i]).sort((a,b)=>b[0].n-a[0].n||a[1]-b[1]).map(x=>x[0]);} return {k,L};});}
const tbItem=(k,x)=>"<div class='tbr "+k+(tb.hand&&tb.hand[0]===k&&tb.hand[1]===x.v?" on":"")+"' role='button' tabindex='0' data-k='"+k+"' data-v='"+rqEsc(x.v)+"' title='"+rqEsc(x.label)+(x.n?" · on "+x.n+" of "+hooks.length:"")+"'>"+(x.img?"<i style='background-image:url(\""+rqEsc(x.img)+"\")'></i>":"")+"<b style='"+rqEsc((x.css||"").replace(/^;/,""))+"'>"+rqEsc(x.label)+"</b>"+(x.n?"<em>"+x.n+"</em>":"")+"</div>";
const TB_MAX={body:6,pack:4,music:3,look:5,style:5};
function tbTray(){const T=document.querySelector("#batchStage .tbtray"); if(!T)return; const S=rowSelList().length, P=tbPiles(), lab=tb.hand&&((P.find(p=>p.k===tb.hand[0])||{L:[]}).L.find(x=>x.v===tb.hand[1])||{}).label;
  rqSet(T.querySelector(".tbpiles"),P.map(({k,L})=>"<div class='tbpile'><span>"+TB_K[k][0]+(k==="body"||k==="pack"||k==="music"?" · "+L.length:"")+"</span><div>"+L.slice(0,TB_MAX[k]).map(x=>tbItem(k,x)).join("")+(L.length>TB_MAX[k]?"<div class='tbr more"+(tb.more===k?" on":"")+"' role='button' tabindex='0' data-more='"+k+"' title='Show all, with search'>＋"+(L.length-TB_MAX[k])+"</div>":"")+(k==="music"?"<div class='tbr more' role='button' tabindex='0' data-more='+' title='Upload a track'>⤴</div>":L.length?"":"<small>nothing in the Library yet</small>")+"</div></div>").join(""));
  rqSet(T.querySelector(".tbhint"),tb.hand?"In your hand: <b>"+rqEsc(lab||"")+"</b>. Click a creative or draw over many. Esc = put it down":S?"Click a block: it goes on <b>"+S+"</b> selected"+(tb.variant?", as variants":tb.add?", a body as one more":"")+". The same block again takes it off":"Take a block and draw it over the creatives, or select some first (click, or drag a frame around them)");
  const M=T.querySelector(".tbmore"), p=tb.more&&P.find(x=>x.k===tb.more); M.style.display=p?"":"none"; if(p){const q=tb.q.trim().toLowerCase(); rqSet(M.querySelector("div"),p.L.filter(x=>!q||String(x.label).toLowerCase().includes(q)).map(x=>tbItem(p.k,x)).join("")||"<small>Nothing found</small>"); M.querySelector("input").placeholder="Search: "+TB_K[p.k][0].toLowerCase();}}
function tbMore(k){if(k==="+"){tbHand(null); rp.tab="music"; if(!rp.open)rpToggle(true); else rpPaint(); const u=document.querySelector("#rowPanel .bkup"); if(u)u.click(); return;}
  tb.more=tb.more===k?null:k; tb.q=""; const I=document.querySelector("#batchStage .tbmore input"); if(I)I.value=""; tbTray(); if(tb.more&&I)I.focus();}
function tbHand(k,v,e){tb.hand=k?[k,v]:null; let H=$("tbHand"); if(!H){H=document.createElement("div"); H.id="tbHand"; document.body.appendChild(H);} H.style.display="none"; H.innerHTML=""; document.body.classList.toggle("tbgrab",!!k); if(k){tb.more=null; const src=[...document.querySelectorAll("#batchStage .tbtray .tbr")].find(x=>x.dataset.k===k&&x.dataset.v===v); if(src){const c=src.cloneNode(true); c.classList.remove("on"); c.removeAttribute("title"); H.appendChild(c);} if(e)tbHandAt(e);} tbTray();}
function tbHandAt(e){const H=$("tbHand"); if(tb.hand&&H)H.style.cssText="display:block;left:"+e.clientX+"px;top:"+e.clientY+"px";}

// ----- drawing the table -----
function renderTableStage(el){const C=tbCards(), PT=new Map(C.map(c=>[c.h,tbParts(c.h)])), mx=Math.max(1,...[...PT.values()].flat().map(p=>p.k==="body"?p.len||0:0)), f=x=>x<60?Math.round(x)+"s":Math.floor(x/60)+":"+String(Math.round(x%60)).padStart(2,"0"), D=DIMS[ratio]||[1080,1920];
  const cards=C.map(({h,mem,n,open,sub,lead})=>{mem.forEach(rqSigNow); const Q=reSeq(h), i=hooks.indexOf(h), kin=!!(h.ctrl&&h.ctrl.lyrOn);
    return {h,s:"<div class='tcr"+(mem.length>1?" stack":"")+(sub?" sub":"")+(open?" inopen":"")+"' data-ri='"+i+"' title='"+rqEsc(bkName(h))+" · click = select, double-click = open it, drag = move it'><div class='tpo' style='aspect-ratio:"+D[0]+"/"+D[1]+"'><img alt='' draggable='false'><canvas></canvas><u></u></div>"
      +PT.get(h).map(p=>"<div class='tbr "+p.k+(p.hb?" hb":"")+(p.miss?" miss":"")+"' data-k='"+p.k+"' data-v='"+rqEsc(p.v)+"'"+(p.idx!=null?" data-ix='"+p.idx+"'":"")+" style='--h:"+(p.k==="music"?22:Math.round(24+(p.len?Math.min(1,p.len/mx):0)*42))+"px' title='"+rqEsc(p.label)+(p.len?" · "+f(p.len):"")+(p.miss?" · ⚠ not in the Library":p.nolang?" · no "+bkLang(h).toUpperCase()+" version, another one goes in":"")+" · click = select everyone who has it'>"+(p.img&&!p.miss?"<i style='background-image:url(\""+rqEsc(p.img)+"\")'></i>":"")+"<b>"+(p.miss?"⚠ ":p.k==="music"?"♪ ":"")+rqEsc(p.label)+(p.cut&&!p.v.startsWith("ed:")?" ✂":"")+"</b>"+(p.nolang?"<em title=''>≠"+bkLang(h).toUpperCase()+"</em>":"")+"</div>").join("")
      +"<div class='tlb'><span class='rlang' style='background:"+langColor(h.lang)+"'>"+rqEsc((h.lang||"?").toUpperCase())+"</span>"+(n>1&&!sub?"<button type='button' data-tst='"+i+"' title='"+(open?"Fold the languages into one stack":"Show the languages: "+rqEsc(mem.map(x=>bkLang(x).toUpperCase()).join(" ")))+"'>"+(open?"‹ fold":"＋"+(n-1))+"</button>":"")+"<span>"+(i+1)+(kin?" ⚡":"")+(Q.T?" · "+(Q.ok&&!Q.S.miss.length?"":"≈")+f(Q.T):"")+"</span><span class='tst'></span></div></div>"};});
  const Ts=C.map(c=>reSeq(c.h).T).filter(Boolean), head=asmViewToggle()+"<div class='tbbar'>"+rowSelBarHTML()+"<span class='tbstat'>"+C.filter(c=>!c.sub).length+" creative"+(C.length===1?"":"s")+(hooks.length>C.length?" · "+hooks.length+" videos":"")+(Ts.length?" · "+f(Math.min(...Ts))+(f(Math.max(...Ts))!==f(Math.min(...Ts))?" – "+f(Math.max(...Ts)):""):"")+" · <i id='tbDone'>"+rqDone()+"</i> rendered</span><span style='flex:1'></span><button type='button' id='tbUndo' class='ghost' title='Undo (⌘Z)'>↶</button><button type='button' id='tbAdd' title='Add clips: each one becomes a creative. You can also drop files on the table'>＋ Add hooks</button>"+(rpOpen()?"":"<button type='button' id='tbRender' class='primary'>🎬 Render</button>"+rqCtlHTML())+"</div>";
  let W=el.querySelector(":scope > .tbwrap");
  if(!W){el.innerHTML="<div class='tbhead'></div><div class='tbwrap'><div class='tbgrid'></div><div class='tblasso'></div></div><div class='tbtray'><div class='tbmore' style='display:none'><input type='search'><div></div></div><div class='tbpiles'></div><div class='hint tbhint'></div></div>"; el._tb=[]; W=el.querySelector(".tbwrap"); tbWire(el,W);}
  const H=el.querySelector(".tbhead"); if(H._rq!==head){rqSet(H,head); $("tbAdd").onclick=()=>$("batchFiles").click(); $("tbUndo").onclick=()=>asmUndo(); if($("tbRender"))$("tbRender").onclick=()=>{const s=rowSelList(); runBatch(s.length?s:null);};}
  // only the cards that changed are made anew, and a new card takes over the picture of the old one: nothing blinks
  const G=W.querySelector(".tbgrid"), old=el._tb||[], by=new Map(old.map(o=>[o.h,o])); 
  el._tb=cards.map(({h,s})=>{const o=by.get(h); by.delete(h); if(o&&o.s===s)return o; const t=document.createElement("template"); t.innerHTML=s; const e=t.content.firstElementChild; if(o){const p=o.e.querySelector(".tpo"); p.style.aspectRatio=D[0]+"/"+D[1]; e.querySelector(".tpo").replaceWith(p); ["sel","cur"].forEach(k=>e.classList.toggle(k,o.e.classList.contains(k))); o.e.replaceWith(e);} return {h,s,e};});
  by.forEach(o=>o.e.remove()); el._tb.forEach((o,i)=>{if(G.children[i]!==o.e)G.insertBefore(o.e,G.children[i]||null);});
  tbSize(el); tbPaint(); rowSelPaint(); if(!el._tbs){el._tbs=true; requestAnimationFrame(()=>tbSize(el));}}   // (the tray gets its height only now)
// how wide a card is: your own zoom (⌘ + wheel), else as large as the whole pack fits without scrolling
function tbSize(el){const W=el.querySelector(".tbwrap"); if(!W)return; let z=tb.z; if(!z){const n=Math.max(1,tbCards().length), w=Math.min(1700,W.clientWidth-60), h=W.clientHeight-50, D=DIMS[ratio]||[1080,1920]; for(z=230;z>104;z-=4){const c=Math.max(1,Math.floor((w+26)/(z+26))); if(Math.ceil(n/c)*(z*D[1]/D[0]+165)<=h)break;}} tb.w=z; el.style.setProperty("--cw",z+"px");}
addEventListener("resize",()=>{if(tbOn())tbSize($("batchStage"));});
function tbMark(){const sel=C=>C.mem.every(h=>rowSel.has(h)); const M=new Map(tbCards().map(c=>[c.h,c])); document.querySelectorAll("#batchStage .tcr").forEach(e=>{const c=M.get(hooks[+e.dataset.ri]); if(!c)return; e.classList.toggle("sel",sel(c)); e.classList.toggle("cur",c.h===tb.cur);}); tbTray(); tbBig();}
function tbSelect(hs,on){hs.forEach(h=>on?rowSel.add(h):rowSel.delete(h)); rp.only=null;}
function tbDim(k,v){document.querySelectorAll("#batchStage .tcr").forEach(e=>{const h=hooks[+e.dataset.ri]; e.classList.toggle("dim",!!k&&!!h&&!tbMem(h).some(x=>tbHas(x,k,v)));});}
function tbOpen(h){tbHand(null); tbSelect(rowSelList(),false); dr.i=hooks.indexOf(h); tb.cur=h; tbNote(12); asmViewSet("rows"); if(!dr.on)setTimeout(()=>reOpen(h),60);}
function tbMenu(ev,h,b){const M=tbMem(h), c=hooks.indexOf(h)+1, k=b&&b.dataset.k, v=b&&b.dataset.v, L=[];
  if(b){const who=hooks.filter(x=>tbHas(x,k,v)); L.push({head:b.querySelector("b").textContent+" · on "+who.length},{label:"☑ Select everyone who has it",on:()=>{rowSelSet(who); rp.tab=TB_K[k][1]; rpPaint();}},{label:"⇄ Change it in the panel…",on:()=>{tbSelect(rowSelList(),false); tbSelect(M,true); rp.tab=TB_K[k][1]; rowSelPaint(); if(!rp.open)rpToggle(true);}},{label:"✕ Take it off here",on:()=>tbTake(M,k,v)}); if(who.length>M.length)L.push({label:"✕ Take it off everywhere · "+who.length,on:()=>tbTake(who,k,v)}); L.push("-");}
  L.push({head:c+" · "+bkCut(bkName(h),34)},{label:"◎ Open",key:"2×",on:()=>tbOpen(h)},{label:"✎ Open in Edit",on:()=>openHookInEdit(hooks.indexOf(h))},{label:"⧉ Copy next to it",on:()=>{asmSnap(); rowDuplicate(hooks.indexOf(h));}},{label:"🎬 Render "+(M.length>1?"the stack · "+M.length:"this one"),on:()=>runBatch(M)},"-",{label:"✕ Remove from the pack",on:()=>{asmSnap(); M.forEach(x=>{const i=hooks.indexOf(x); if(i>=0)hooks.splice(i,1); rowSel.delete(x);}); renderHookTiles(); setStatus("✕ Removed from the pack. ⌘Z to undo.","ok");}});
  ctxMenu(ev,L);}
function tbTake(rows,k,v){asmSnap(); const G=rpShot(k); rows.forEach(h=>{if(k==="music"){BULK.music(h,{off:true}); return;} for(let g=0;g<20;g++){const p=tbParts(h).find(x=>x.k===k&&x.v===v); if(!p||!rowItemDel(h,p.idx))break;}}); renderHookTiles(); rpFall(k,rows,G); setStatus("✕ Taken off "+rows.length+" creative"+(rows.length>1?"s":"")+". ⌘Z to undo.","ok");}

// ----- the mouse -----
function tbWire(el,W){const T=el.querySelector(".tbtray"), LS=W.querySelector(".tblasso"), at=e=>{const x=document.elementFromPoint(e.clientX,e.clientY), c=x&&x.closest&&x.closest("#batchStage .tcr"); return c?hooks[+c.dataset.ri]:null;};
  const cardAt=e=>{const c=e.target.closest(".tcr"); return c?hooks[+c.dataset.ri]:null;};
  T.addEventListener("pointerdown",e=>{const b=e.target.closest(".tbr"); if(!b||e.button)return; e.preventDefault(); if(b.dataset.more){tbNote(4); tbMore(b.dataset.more); return;} tbPick(b,e);});
  T.addEventListener("keydown",e=>{const b=e.target.closest(".tbr"); if(b&&(e.key==="Enter"||e.key===" ")){e.preventDefault(); e.stopPropagation(); if(b.dataset.more)tbMore(b.dataset.more); else tbPick(b,null);}});
  const tbPick=(b,e)=>{tb.shift=!!(e&&e.shiftKey); const {k,v}=b.dataset; tbDim(); if(rowSelList().length){tbPutAll(k,v); return;} if(tb.hand&&tb.hand[0]===k&&tb.hand[1]===v){tbNote(-5); tbHand(null); return;} tb.sweep=new Set(); tb.snap=false; tbNote(-5); tbHand(k,v,e);};
  T.querySelector("input").oninput=e=>{tb.q=e.target.value; tbTray();};
  W.addEventListener("pointerdown",e=>{if(e.button||e.target.closest("a,button,[data-rqe]"))return; if(tb.more)tbMore(tb.more); const h=cardAt(e), b=e.target.closest(".tbr"); if(document.activeElement&&document.activeElement!==document.body)document.activeElement.blur();
    if(tb.hand){e.preventDefault(); tb.shift=e.shiftKey; tb.sweep=new Set(); tb.snap=false; if(h){tb.sweep.add(h); tbPutOn(h,tb.hand[0],tb.hand[1],true);} return;}
    if(h){e.preventDefault(); tb.drag={h,b,x:e.clientX,y:e.clientY,on:false,shift:e.shiftKey}; return;}
    const r=W.getBoundingClientRect(); if(e.clientX>r.right-14)return; e.preventDefault(); tb.box={x:e.clientX-r.left+W.scrollLeft,y:e.clientY-r.top+W.scrollTop,base:e.shiftKey||e.metaKey?new Set(rowSel):new Set(),on:false};});
  const tap=d=>{const h=d.h, M=tbMem(h); if(d.b){const {k,v}=d.b.dataset; rowSel.clear(); rp.only=null; tbSelect(hooks.filter(x=>tbHas(x,k,v)),true); tb.cur=h; rp.tab=TB_K[k][1]; tbNote(4); rowSelPaint(); return;}
    if(d.shift&&tb.cur&&tb.cur!==h){const C=tbCards(), a=C.findIndex(c=>c.h===tb.cur), z=C.findIndex(c=>c.h===h); if(a>=0)C.slice(Math.min(a,z),Math.max(a,z)+1).forEach(c=>tbSelect(c.mem,true));} else tbSelect(M,!M.every(x=>rowSel.has(x))); tb.cur=h; tbNote(TB_SC[hooks.indexOf(h)%8]); rowSelPaint();};
  const move=e=>{if(!tbOn())return; tbHandAt(e); if(tb.hand&&tb.sweep&&e.buttons){const h=at(e); if(h&&!tb.sweep.has(h)){tb.sweep.add(h); tbPutOn(h,tb.hand[0],tb.hand[1],false);} return;}
    const d=tb.drag; if(d){if(!d.on&&Math.hypot(e.clientX-d.x,e.clientY-d.y)<7)return; if(!d.on){d.on=true; const L=tbLeads(); d.lead=L.get(d.h)||d.h; const s=rowSelList().map(x=>L.get(x)||x); d.set=rowSel.has(d.h)?hooks.filter(x=>s.includes(x)):[d.lead]; tbNote(-5); d.set.forEach(x=>tbStack(x,L).forEach(y=>{const c=tbCard(y); if(c)c.classList.add("lift");}));}
      let best=null, bd=1e9; W.querySelectorAll(".tcr").forEach(c=>{const p=c.getBoundingClientRect(), dy=e.clientY<p.top?p.top-e.clientY:e.clientY>p.bottom?e.clientY-p.bottom:0, m=p.left+p.width/2, q=Math.abs(e.clientX-m)+dy*4; if(q<bd){bd=q; best=[c,e.clientX>m];}}); W.querySelectorAll(".insl,.insr").forEach(c=>c.classList.remove("insl","insr")); if(best){best[0].classList.add(best[1]?"insr":"insl"); d.to=best;} return;}
    const B=tb.box; if(B){const r=W.getBoundingClientRect(), x=e.clientX-r.left+W.scrollLeft, y=e.clientY-r.top+W.scrollTop, l=Math.min(x,B.x), t=Math.min(y,B.y), w=Math.abs(x-B.x), h=Math.abs(y-B.y); if(!B.on&&w+h<8)return; B.on=true; if(e.clientY>r.bottom-24)W.scrollTop+=12; else if(e.clientY<r.top+24)W.scrollTop-=12; LS.style.cssText="display:block;left:"+l+"px;top:"+t+"px;width:"+w+"px;height:"+h+"px"; const q=LS.getBoundingClientRect(), M=new Map(tbCards().map(c=>[c.h,c.mem]));
      W.querySelectorAll(".tcr").forEach(c=>{const p=c.getBoundingClientRect(), k=hooks[+c.dataset.ri], m=M.get(k)||[k], hit=!(p.right<q.left||p.left>q.right||p.bottom<q.top||p.top>q.bottom), on=hit||m.every(z=>B.base.has(z)); if(on!==c.classList.contains("sel")){tbSelect(m,on); c.classList.toggle("sel",on); if(on){tb.cur=k; tbClimb();}}});}};
  const up=e=>{if(tb.box){const B=tb.box; tb.box=null; LS.style.display="none"; if(!B.on)rowSelSet([]); else rowSelPaint();}
    const d=tb.drag; if(d){tb.drag=null; W.querySelectorAll(".lift,.insl,.insr").forEach(c=>c.classList.remove("lift","insl","insr")); if(!d.on){if(e.type==="pointerup")tap(d);} else if(d.to)tbDrop(d);}
    if(tb.hand&&tb.sweep&&tb.sweep.size&&!(e.target.closest&&e.target.closest(".tbwrap")))tbHand(null); tb.sweep=null; tb.snap=false;};
  if(!tb.wired){tb.wired=true; addEventListener("pointermove",e=>tb.mv(e)); ["pointerup","pointercancel"].forEach(t=>addEventListener(t,e=>tb.up(e)));} tb.mv=move; tb.up=up;
  W.addEventListener("dblclick",e=>{const h=cardAt(e); if(h&&!tb.hand&&!e.target.closest("a,button,.tbr"))tbOpen(h);});
  W.addEventListener("click",e=>{const b=e.target.closest("[data-tst]"); if(!b)return; const h=hooks[+b.dataset.tst]; tb.open.has(h)?tb.open.delete(h):tb.open.add(h); renderBatchStage();});
  el.addEventListener("contextmenu",e=>{if(!tbOn())return; if(tb.hand){e.preventDefault(); tbNote(-5); tbHand(null); return;} const h=cardAt(e); if(h){e.preventDefault(); tb.cur=h; tbMark(); tbMenu(e,h,e.target.closest(".tbr"));}});
  const over=e=>{if(!tbOn()||tb.hand||tb.box||tb.drag)return; const b=e.target.closest(".tbr"); if(b&&b.dataset.k&&!(rowSelList().length&&T.contains(b)))tbDim(b.dataset.k,b.dataset.v); else tbDim();}; W.addEventListener("pointerover",over); T.addEventListener("pointerover",over); [W,T].forEach(x=>x.addEventListener("pointerleave",()=>tbDim()));
  W.addEventListener("wheel",e=>{if(!e.ctrlKey&&!e.metaKey)return; e.preventDefault(); tb.z=Math.round(Math.max(76,Math.min(260,(tb.z||tb.w)*Math.exp(-(e.deltaMode?e.deltaY*30:e.deltaY)*0.004)))); tbSize(el); try{localStorage.setItem("cs_tbZ",tb.z);}catch(_){}},{passive:false});
  const B=document.querySelector("#rowPanel .rpbig"); if(B){B.title="Double-click = this moment in Edit"; B.ondblclick=()=>{const R=rpRows(), h=R.includes(tb.cur)?tb.cur:R[0]; if(h)rpEdit(h,null,!h.capsOff&&h.words&&h.words.length?hookCapMid(h):0);};}
  // Library cards and files from the Finder
  const ty=e=>e.dataTransfer?[...e.dataTransfer.types]:[]; W.addEventListener("dragover",e=>{if(ty(e).includes("text/x-lib")||ty(e).includes("Files"))e.preventDefault();});
  W.addEventListener("drop",e=>{if(ty(e).includes("Files")&&e.dataTransfer.files.length){e.preventDefault(); e.stopPropagation(); addHookFiles([...e.dataTransfer.files]); return;} let d=null; try{d=JSON.parse(e.dataTransfer.getData("text/x-lib")||"null");}catch(_){} if(!d)return; e.preventDefault(); const h=cardAt(e), k=d.type==="packshot"?"pack":d.type==="body"?"body":d.type==="music"?"music":null; if(k&&h)tbPutOn(h,k,d.base,false);});}
// a card (or everything selected) goes to another place; a stack moves with its languages
function tbDrop(d){const L=tbLeads(), to=hooks[+d.to[0].dataset.ri], tl=L.get(to)||to; if(d.set.includes(tl)){renderBatchStage(); return;} const mv=d.set.flatMap(x=>tbStack(x,L)), rest=hooks.filter(x=>!mv.includes(x)), g=tbStack(tl,L).map(x=>rest.indexOf(x)), at=d.to[1]?Math.max(...g)+1:Math.min(...g), N=rest.slice(0,at).concat(mv,rest.slice(at)); if(N.every((x,i)=>x===hooks[i])){renderBatchStage(); return;}
  asmSnap(); hooks.splice(0,hooks.length,...N); renderHookTiles(); tbClimb(); mv.forEach(h=>{const c=tbCard(h); if(c){c.classList.add("rland"); setTimeout(()=>c.classList.remove("rland"),400);}});}
document.addEventListener("keydown",e=>{if(!tbOn()||e.key!=="Escape"||$("ctxm"))return; if(tb.hand){e.stopImmediatePropagation(); e.preventDefault(); tbNote(-5); tbHand(null);} else if(tb.more){e.stopImmediatePropagation(); tbMore(tb.more);}},true);

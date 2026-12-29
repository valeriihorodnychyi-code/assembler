// ---------- board pickers (choose body/packshot by clicking the tile) ----------
function libThumbURL(base,type){const it=libItemFor(base,"en",type)||libItemFor(base,"",type);return it?(API+"/library_thumb/"+encodeURIComponent(it.id)):null;}
function fmtBox(w){const d=DIMS[ratio]||[1080,1920];return "width:"+w+"px;aspect-ratio:"+d[0]+"/"+d[1]+";object-fit:cover;border-radius:7px;display:block;margin:0 auto;background:#0e1119";}
// ⏱ Planned running time (2.1.31): each creative = its hook + the body parts + the packshot, laid out
// to scale before anything is rendered. Durations come from /api/durations (ffprobe, cached); a
// hook's own trim counts. Missing numbers show as «…» and the board redraws when they arrive.
window._durs=window._durs||{}; let _durAsk=new Set();
function chronoDur(type,ref){const k=type+":"+ref, d=window._durs[k];
  if(d===undefined&&!_durAsk.has(k)&&ref){_durAsk.add(k); clearTimeout(window._durT); window._durT=setTimeout(chronoFetch,60);}
  return d==null?null:d;}
async function chronoFetch(){const refs=[..._durAsk].filter(k=>window._durs[k]===undefined).map(k=>{const i=k.indexOf(":");return {type:k.slice(0,i),ref:k.slice(i+1)};});
  if(!refs.length)return;
  try{const r=await fetch(API+"/api/durations",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({file_id:fileId||"",refs})});
    const d=await r.json(); refs.forEach(x=>{const v=(d.durations||{})[x.ref]; window._durs[x.type+":"+x.ref]=(v==null?null:+v);});
  }catch(_){refs.forEach(x=>{window._durs[x.type+":"+x.ref]=null;});}
  if(typeof currentMode!=="undefined"&&currentMode==="asm"){renderBatchStage(); renderLib();}}
// the parts of a creative with their lengths: [{k, d, t}]
function chronoSegs(h){const it0=(base,type)=>libItemFor(base,(h.lang||"en").toLowerCase(),type)||libItemFor(base,"en",type), S=reSrc(h);
  return rowSeq(h).map(it=>{const s=S.find(x=>x.slot===it.idx), pk=it.role==="pack", self=it.ref==="self"; return {k:self?"hook":pk?"pack":isSessionRef(it.ref)?"hb":"body",d:s?reSlotLen(h,s):null,t:self?"hook":rpRef(it.ref),miss:!self&&!isSessionRef(it.ref)&&!it0(it.ref,pk?"packshot":"body")};});}
// Board time board: where the last run's time went, per operation. Survives board re-renders and
// is replaced by each new run (the live timer during a run stays as it is).
let lastRunStats=null;
const OPC=[["captions_bake","Captions","#ff6b3d"],["normalize","Preparing clips","#7c5cff"],["join_copy","Join","#22c55e"],["join_reencode","Join, re-encoded","#ef4444"],["packshot_fade","Packshot fade","#a78bfa"],["wait","Waiting for another video","#3b82f6"],["other","Other","#64748b"]];
const opSec=v=>v>=60?Math.floor(Math.round(v)/60)+"m "+Math.round(v)%60+"s":v>=10?Math.round(v)+"s":(Math.round(v*10)/10)+"s";
// ⏱ 2.15.1 · the same for ONE video: its time, a bar to the scale of the slowest one, what took it
function opRowHTML(f,mx){const o=f&&f.ops, T=f&&+f.secs; if(!o||!T)return "";
  const P=OPC.map(([k,t,c])=>({k,t,c,v:+o[k]||0})).filter(x=>x.v>=0.05), top=P.slice().sort((a,b)=>b.v-a.v).filter(x=>x.v>=T*0.15).slice(0,2), fr=o.caption_frames||0;
  const say=x=>x.t+" "+opSec(x.v)+(x.k==="captions_bake"&&fr>1?" · "+fr+" frames drawn":"");
  return "<div class='fnw' title='"+rqEsc("Rendered in "+opSec(T)+"\n"+P.map(x=>say(x)+" · "+Math.round(x.v/T*100)+"%").join("\n")+(o.cache_hits?"\nTaken from the cache: "+o.cache_hits:""))+"'><b>⏱ "+opSec(T)+"</b><span class='fnwb'><span style='width:"+Math.max(3,T/mx*100).toFixed(1)+"%'>"+P.map(x=>"<i style='flex:"+x.v.toFixed(2)+" 1 0;background:"+x.c+"'></i>").join("")+"</span></span>"
    +top.map(x=>"<em style='color:"+x.c+"'>"+say(x)+"</em>").join("")+"</div>";}
function opBreakdownHTML(){
  const s=lastRunStats;if(!s||!s.ops)return "";
  const o=s.ops, fmt=v=>(v>=60?(Math.floor(v/60)+"m "+Math.round(v%60)+"s"):(Math.round(v*10)/10+"s"));
  // one card per operation, each with its own colour — easier to read than a merged bar
  const cards=[
    {t:"Captions bake",v:o.captions_bake,c:"#ff6b3d",n:"pixel render"},
    {t:"Normalize",v:o.normalize,c:"#7c5cff",n:"preparing clips · cache "+(o.cache_hits||0)+"×"},
    {t:"Join · copy",v:o.join_copy,c:"#22c55e",n:(s.fast_joins||0)+" without re-encoding"},
    {t:"Join · re-encode",v:o.join_reencode,c:"#ef4444",n:(s.reencoded_joins||0)+" with re-encoding"},
    {t:"Packshot fade",v:o.packshot_fade,c:"#a78bfa",n:"only the last seconds re-encoded"},
    {t:"Waiting",v:o.wait,c:"#3b82f6",n:"for a clip another video was making"},
    {t:"Other",v:s.other_seconds,c:"#64748b",n:"audio, probing"},
  ].filter(x=>(+x.v||0)>0.05);
  const card=x=>{const pct=Math.round((+x.v/Math.max(s.work_seconds||s.wall_seconds,0.1))*100);   // 2.6.0: several at once → the share of all the work, not of the clock
   
    return "<div style='flex:1 1 150px;min-width:140px;padding:10px 12px;border-radius:10px;background:var(--panel2);border-left:4px solid "+x.c+"' title='"+x.n+"'>"
      +"<div style='font-size:11px;color:var(--muted);white-space:nowrap;overflow:hidden;text-overflow:ellipsis'>"+x.t+"</div>"
      +"<div style='font-size:19px;font-weight:700;color:"+x.c+";font-variant-numeric:tabular-nums;margin-top:2px'>"+fmt(+x.v)+"</div>"
      +"<div style='font-size:10.5px;color:var(--muted)'>"+pct+"% · "+x.n+"</div></div>";};
  return "<div style='max-width:1000px;margin:18px auto 0;padding-top:14px;border-top:1px solid var(--line)'>"
    +"<div style='display:flex;justify-content:space-between;align-items:baseline;font-size:12px;margin-bottom:9px'>"
    +"<b style='color:var(--txt)'>⏱ Last run</b>"
    +"<span style='color:var(--ok)'>"+fmt(s.wall_seconds)+" · "+s.creatives+" creative(s) · "
    +fmt(s.seconds_per_creative)+" each"+(s.at_once>1?" · "+s.at_once+" at once":"")+(s.creatives_per_min?(" · "+s.creatives_per_min+"/min"):"")+"</span></div>"
    +"<div style='display:flex;flex-wrap:wrap;gap:8px'>"+cards.map(card).join("")+"</div>"
    +(s.fallback_reason?("<div style='margin-top:7px;font-size:11px;color:var(--accent)'>fallback: "+s.fallback_reason+"</div>"):"")
    +"</div>";
}
// ☰ ROWS — the pack board (2.2.0): one row per creative, laid out to scale: hook → body part(s) →
// packshot. A row follows the SHARED body / packshot (shown dashed) until you give it its own (solid):
// click a block, or drop a Library card on it. Drop new clips on the inbox → new rows. Every row has
// its own ⟳ Render (in the background, the others keep their results) — build the pack in parallel.
function renderRowsStage(el){
  const esc=t=>String(t==null?"":t).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/'/g,"&#39;");
  const f=x=>x==null?"…":(x<60?x.toFixed(1)+"s":Math.floor(x/60)+":"+String((x%60).toFixed(1)).padStart(4,"0"));
  const libD=(base,type,lang)=>{const it=libItemFor(base,(lang||"en").toLowerCase(),type)||libItemFor(base,"en",type); return it?chronoDur("library",it.id):null;};
  const shBody=bodyParts.filter(Boolean), shPack=$("packAsset")?$("packAsset").value:"";
  let html=asmViewToggle()
    +"<div class='rowsbar'><div class='rinbox' id='rowInbox'><i class='ti'>⇣</i> Drop clips here — each one becomes a row <button type='button' id='rowAddFiles'>＋ Add hooks</button>"
      +"<button type='button' id='rowInboxDir' class='ghost' title='Watch a folder where your generations land — new videos show up here'>📂 "+(inboxDir?esc(inboxDir.split("/").slice(-2).join("/")):"Watch a folder…")+"</button></div>"
      +"<div id='rowInboxList' class='rinlist'>"+inboxTilesHTML()+"</div>"
    +(()=>{const n=hooks.filter(h=>{const st=hookCapState(h); return !(st==="burned"||st==="baked"||h.capsOff)&&(!(h.words&&h.words.length)||!h.style);}).length;
          return n?"<div class='rquick'><button type='button' id='rowQuickCaps' title='Transcribe every hook without words and give it the caption style open in Edit — no accents, no kinetic'>Aa Quick captions · "+n+" hook"+(n>1?"s":"")+"</button></div>":"";})()
    +(()=>{const n=rowsExports().length; return n?"<div class='rquick'><button type='button' id='rowLiveCaps' title='These rows hold files exported from Edit: the captions are part of the picture. Click: use the clips themselves, so captions, style and Kinetic can be changed'>⇄ Use live captions from Edit · "+n+" row"+(n>1?"s":"")+"</button></div>":"";})()
    +"</div>";   // 2.8.1: the pack's own body / packshot are set in the panel on the right, the only place for it
  html+=rowSelBarHTML(); const head=html, rows=hooks.map((h,i)=>{
    const own=rowOwn(h), ownS=rowHasSeq(h), ownB=ownS||!!(h.row&&Array.isArray(h.row.body)), ownP=ownS||!!(h.row&&typeof h.row.pack==="string");
    const items=rowSeq(h), SS=reSrc(h), srcOf=it=>SS.find(x=>x.slot===it.idx), sHook=SS.find(x=>x.kind==="hook");
    const cutOn=x=>!!(x&&(x.kind==="hook"?(h.trim||reHookCut(h)):(h.row&&h.row.cut&&h.row.cut[x.key])));
    let hd=sHook?reSlotLen(h,sHook):null;
    const lenOf=it=>{const x=srcOf(it); if(x)return reSlotLen(h,x); return isSessionRef(it.ref)?chronoDur("session",sessionRefName(it.ref)):libD(it.ref,it.role==="pack"?"packshot":"body",h.lang);};
    const L=items.map(it=>it.ref==="self"?hd:lenOf(it)), hasPack=items.some(it=>it.role==="pack");
    const fadeOv=items.reduce((a,it,j)=>a+((it.role==="pack"&&j>0&&L[j]&&$("packFade")&&$("packFade").checked)?Math.min(0.5,L[j]):0),0);   // ⚡ fade: a packshot lies over the part before it by 0.5 s
    const tot=L.reduce((a,x)=>a+(x||0),0)-fadeOv, miss=L.some(x=>x==null);
    const w=x=>"flex:"+Math.max(0.6,(x||3)).toFixed(2)+" 1 0";
    const st=hookCapState(h), bd=CAP_BADGE[st], th=hookThumbCap(h); rqSigNow(h);
    return "<div class='rrow"+(own?" own":"")+(rowEd&&rowEd.h===h?" act":"")+"' data-ri='"+i+"'>"
      +"<div class='rhead'><span class='rcheck' role='checkbox' aria-checked='false' data-rsel='"+i+"' title='Select the row (Shift = a range, ⌘A = all). Then change several rows together'></span><span class='rlang' style='background:"+langColor(h.lang)+"'>"+(h.lang||"?").toUpperCase()+"</span>"
        +"<b title='"+esc(h.name)+" — click to open in the row editor' data-ro='"+i+"' style='cursor:pointer'>"+esc(String(h.name||"").replace(/\.mp4$/i,""))+"</b>"
        +"<span class='hcap "+bd[1]+"' data-rcap='"+i+"' title='"+bd[2]+"'>"+bd[0]+"</span>"
        +"<span class='rtot'>"+(miss?"≈ ":"")+f(tot)+"</span><span style='flex:1'></span>"
        +(own?"<button type='button' class='ghost' data-rs='"+i+"' title='This row has its own body / packshot. Click = back to the ones of the whole pack (its own body, packshot and their trims go; the hook trim and music stay). ⌘Z undoes it.'>↺ As the pack</button>":"")
        +(rowEd&&rowEd.h===h&&hooks.length>1?"<button type='button' data-rlike='"+i+"' title='Take the setup of this creative (body, packshot, music, looks) to the table and put it on the others'>🖌 For the others</button>":"")
        +"<button type='button' class='ghost' data-rdup='"+i+"' title='Duplicate this row — the same hook for another body / packshot / music'>⧉</button>"
        +"<button type='button' class='ropen' data-ro='"+i+"' title='Row editor — preview with a playhead, trims and splits (Space · C · Q · W)'>"+(rowEd&&rowEd.h===h?"▾ open":"▶ Edit row")+"</button>"
        +"<button type='button' class='ghost' data-re='"+i+"' title='Open in Edit'>✎</button>"
        +"<span class='rqbox' data-rqb='"+i+"'>"+rqRowHTML(h,i)+"</span>"   // 2.6.0: status · file · Render / Cancel / Retry (12_queue.js patches it in place)
        +"<button type='button' class='ghost' data-rx='"+i+"' title='Remove it from the pack'>✕</button></div>"
      +(()=>{const hl=hookHeadline(h,h.lang), nw=(h.words&&h.words.length&&!h.capsOff)?h.words.length:0, kin=!!(h.ctrl&&h.ctrl.lyrOn);
          const hi=items.findIndex(it=>it.ref==="self"), before=L.slice(0,Math.max(0,hi)).reduce((a,x)=>a+(x||0),0), after=Math.max(0,tot-before-(hd||3));
          const lead=before>0.05?"<div style='flex:"+before.toFixed(2)+" 1 0'></div>":"", rest="flex:"+Math.max(0.6,after).toFixed(2)+" 1 0";
          const ownT=h.titles!=null&&h.titles!==titles;
          return "<div class='rhint'>"+lead+"<div class='rh1"+(hl?"":" off")+(ownT&&hl?" own":"")+"' data-rhl='"+i+"' style='"+w(hd)+";cursor:pointer' title='Headline of this row. Click = change the text in the panel · right-click = straight to Titles in Edit (size, place, timing)'>"+(hl?"T · "+esc(hl.map(t=>t.text).join(" · ")).slice(0,90):"＋ headline")+"</div><div style='"+rest+"'></div></div>"
            +"<div class='rhint'>"+lead+"<div class='rh2"+(nw?"":" off")+"' data-rh2='"+i+"' style='"+w(hd)+";cursor:pointer' title='Captions of this row. Click = style and ⚡ Kinetic in the panel · right-click = open it in Edit'>"+(nw?(kin?"⚡ Kinetic":"Aa captions")+(h.capCur&&h.capCur!==(h.lang||"en").toLowerCase()?" · "+capLangOf(h):"")+" · "+nw+" words":(st==="burned"||st==="baked"?"captions in the file":"no captions"))+"</div><div style='"+rest+"'></div></div>";})()
      +"<div class='rlane'>"
        +items.map((it,j)=>{const x=srcOf(it), d=L[j], q="data-rq='"+i+":"+it.idx+"'";
          if(it.ref==="self")return "<div class='rblk hook own' "+q+" data-ro='"+i+"' style='"+w(hd)+"' title='This row’s hook — click = open the row editor, drag = move it'>"+(th?"<img src='"+th+"' alt=''>":"")+"<span>hook · "+f(hd)+(cutOn(x)?" ✂":"")+"</span></div>";
          if(it.role==="pack")return "<div class='rblk pack"+(it.dflt&&!ownS?" sh":(it.dflt?" sh":""))+"' "+q+" data-drop='pack' style='"+w(d)+"' title='"+(it.dflt?"The packshot of the whole pack — click or drop a card to change it for THIS row":"This row’s packshot — click to change, drag to move")+"'><span>"+esc(it.ref)+" · "+f(d)+(cutOn(x)?" ✂":"")+"</span>"+(it.dflt?"<em>whole pack</em>":"")+"<button type='button' class='rbx' data-rdel='"+i+":"+it.idx+"' title='Take it out of this row'>✕</button></div>";
          const hb=isSessionRef(it.ref), nm=reEditName(h,x);
          return "<div class='rblk "+(hb?"hook hb":"body")+(ownB?"":" sh")+(cutOn(x)?" ed":"")+"' "+q+" data-drop='body' style='"+w(d)+"' title='"+(hb?"Another hook in this row — click to change, drag to move":(ownB?"This row’s body — click to change, drop a Library card, drag to move":"The body of the whole pack. Click = change it for this row"))+"'><span>"+esc(nm?"★ "+nm:(hb?"▶ "+sessionRefName(it.ref).replace(/\.mp4$/i,""):it.ref))+" · "+f(d)+(cutOn(x)?" ✂":"")+"</span>"+(ownB||hb?"":"<em>whole pack</em>")+"<button type='button' class='rbx' data-rdel='"+i+":"+it.idx+"' title='Take it out of this row'>✕</button></div>";}).join("")
        +"<div class='rblk addb' data-radd='"+i+"' data-drop='body' title='Add a part to this row (a body, or another hook)'>＋</div>"
        +(hasPack?"":"<div class='rblk pack sh none' data-rpadd='"+i+"' data-drop='pack' style='flex:0 0 70px' title='Add a packshot to this row'><span>no packshot</span></div>")
      +"</div>"
      +(()=>{const m=rowMusic(h); const T=Math.max(1,tot||1);
          if(!m)return "<div class='rmus'><button type='button' class='rmadd' data-rmus='"+i+"' title='Music for this creative — drag the bar to set where it starts'>♪ ＋ music</button></div>";
          const len=muLen(m,T);
          return "<div class='rmus' data-rmlane='"+i+"' data-tot='"+T+"'><div class='rmbar' data-rmb='"+i+"' style='left:"+((m.at||0)/T*100).toFixed(2)+"%;width:"+(len/T*100).toFixed(2)+"%' title='Drag to move · right-click for volume, ducking, all rows, remove'>♪ "+esc(m.label||m.name)+" · from "+f(m.at||0)+" · "+Math.round((m.vol!=null?m.vol:0.25)*100)+"%"+(m.duck!==false?" · duck":"")+"</div></div>";})()
      +"</div>";});
  html=""; const n=hooks.length;
  if(!rpOpen())html+="<div style='display:flex;gap:12px;justify-content:center;align-items:center;margin-top:18px'><button id='boardBuild' class='primary' style='padding:13px 36px;font-size:16px;font-weight:700'>🎬 Render all "+n+"</button>"+rqCtlHTML()+"</div>";
  if(!rpOpen())html+="<div class='asmproj'><button type='button' id='asmSave'>💾 Save project</button><button type='button' id='asmPkg'>📦 Save as package</button></div>";
  if(!drOn())html+="<div id='opBox'>"+opBreakdownHTML()+"</div>";
  // 2.11: a redraw touches only the rows that changed. Before, every move of a slider built the whole board anew: pictures and the drum flickered
  const D0=el.querySelector(":scope > .drbox"), mode=drOn()+"|"+rpOpen(), map=drMapHTML(); let newHead=true;
  if(D0&&el._mode===mode){const L=D0.querySelector(".drlist"), R=[...L.querySelectorAll(":scope > .rrow")], mk=s=>{const t=document.createElement("template"); t.innerHTML=s; return t.content.firstElementChild;};
    newHead=el._head!==head; if(newHead){while(el.firstElementChild!==D0)el.firstElementChild.remove(); el.insertAdjacentHTML("afterbegin",head);}
    if(el._map!==map)D0.querySelector(".drmap").outerHTML=map; rows.forEach((s,i)=>{if(!R[i])L.appendChild(mk(s)); else if(el._rows[i]!==s)R[i].replaceWith(mk(s));}); for(let i=rows.length;i<R.length;i++)R[i].remove();
    if(el._tail!==html){while(D0.nextElementSibling)D0.nextElementSibling.remove(); el.insertAdjacentHTML("beforeend",html);}
    if(RE_P&&rowEd){const a=L.querySelector(".rrow.act"); if(a&&a.nextElementSibling!==RE_P)a.after(RE_P);}}
  else {rePark(el); el.innerHTML=head+"<div class='drbox'>"+map+"<div class='drwrap'><div class='drlist'>"+rows.join("")+"</div></div></div>"+html; rePlace(el);}
  Object.assign(el,{_mode:mode,_head:head,_map:map,_rows:rows,_tail:html});
  rowSelPaint();
  const H=i=>hooks[+i];
  // ☰ v3: click a part = change it (the own hook opens the editor); drag ANY part left / right = new order
  el.querySelectorAll("[data-rq]").forEach(b=>b.onclick=ev=>{ev.stopPropagation(); if(b._dragged){b._dragged=false; return;} const [i,k]=b.dataset.rq.split(":").map(Number), h=H(i);
    if(b.dataset.ro!=null){if(rowEd&&rowEd.h===h)return; reOpen(h); return;}
    const it=rowSeq(h).find(z=>z.idx===k); rpGo(h,it&&it.role==="pack"?"pack":"body",k);});   // 2.8.1: one place to change parts = the panel
  el.querySelectorAll("[data-rq]").forEach(b=>b.onpointerdown=(ev=>{if(ev.button!==0)return; const [ri,k0]=b.dataset.rq.split(":").map(Number), lane=b.parentElement, x0=ev.clientX; let on=false, mark=null, to=null;
    const blocks=[...lane.querySelectorAll("[data-rq]")], pos0=blocks.indexOf(b);
    const mv=e2=>{const dx=e2.clientX-x0; if(!on&&Math.abs(dx)<6)return; if(!on){on=true; b.classList.add("rdrag"); mark=document.createElement("i"); mark.className="rins"; lane.appendChild(mark);}
      b.style.transform="translateX("+dx+"px)"; const x=e2.clientX, tgt=blocks.filter(o=>o!==b), lr=lane.getBoundingClientRect();
      to=tgt.filter(o=>{const r=o.getBoundingClientRect(); return x>r.left+r.width/2;}).length;   // = its new place among the parts
      const ref=to>=tgt.length?tgt[tgt.length-1]:tgt[to]; if(ref){const rr=ref.getBoundingClientRect(); mark.style.left=((to>=tgt.length?rr.right+1:rr.left-3)-lr.left)+"px";}};
    const up=()=>{document.removeEventListener("pointermove",mv); document.removeEventListener("pointerup",up); if(!on)return; b._dragged=true; if(mark)mark.remove(); b.classList.remove("rdrag"); b.style.transform="";
      const h=H(ri); const idxs=rowSeq(h).map(z=>z.idx); asmSnap(); const s0=rowSeqOwn(h);   // shown order → raw places (a default packshot with no file is hidden)
      const others=idxs.filter(x=>x!==k0), rawAfter=s0.map((_,j)=>j).filter(j=>j!==k0), toRaw=to>=others.length?rawAfter.length:rawAfter.indexOf(others[to]);
      if(rowItemMove(h,k0,toRaw)){renderBatchStage(); setStatus("⇄ Moved — part "+(to+1)+" of "+idxs.length+" in this row. ⌘Z to undo.","ok");} else asmU.pop();};
    document.addEventListener("pointermove",mv); document.addEventListener("pointerup",up);}));
  el.querySelectorAll("[data-radd]").forEach(b=>b.onclick=ev=>{ev.stopPropagation(); rpGo(H(b.dataset.radd),"body",-1);});
  el.querySelectorAll("[data-rpadd]").forEach(b=>b.onclick=ev=>{ev.stopPropagation(); rpGo(H(b.dataset.rpadd),"pack");});
  el.querySelectorAll("[data-rdel]").forEach(b=>{b.onpointerdown=ev=>ev.stopPropagation(); b.onclick=ev=>{ev.stopPropagation(); const [i,k]=b.dataset.rdel.split(":").map(Number), h=H(i), it=rowSeq(h).find(z=>z.idx===k); asmSnap(); const G=rpShot(it&&it.role==="pack"?"pack":"body"); rowItemDel(h,k); rp.only=null; renderBatchStage(); rpCascade(it&&it.role==="pack"?"pack":"body",[h],G); setStatus("✕ Part removed from «"+(h.name||"row")+"». ⌘Z to undo.","ok");};});
  el.querySelectorAll("[data-rh2]").forEach(b=>b.onclick=ev=>{ev.stopPropagation(); rpGo(H(b.dataset.rh2),"style");});
  el.querySelectorAll("[data-rs]").forEach(b=>b.onclick=()=>{asmSnap(); const h=H(b.dataset.rs); rowReset(h); renderBatchStage();
    setStatus("↺ «"+(h.name||"row")+"» follows the shared body"+(bodyParts.filter(Boolean).length?"":" (none set — the row has no body now)")+" and packshot again. ⌘Z to undo.","ok");});
  el.querySelectorAll("[data-re]").forEach(b=>b.onclick=()=>openHookInEdit(+b.dataset.re));
  el.querySelectorAll("[data-ro]").forEach(b=>b.onclick=ev=>{ev.stopPropagation(); const h=H(b.dataset.ro); if(rowEd&&rowEd.h===h&&b.tagName==="BUTTON")reClose(); else reOpen(h);});
  el.querySelectorAll(".rlane").forEach(l=>l.ondblclick=()=>reOpen(H(l.closest(".rrow").dataset.ri)));
  el.querySelectorAll("[data-rhl]").forEach(b=>b.onclick=ev=>{ev.stopPropagation(); rpGo(H(b.dataset.rhl),"headline");});
  if($("rowQuickCaps"))$("rowQuickCaps").onclick=rowsQuickCaptions;
  if($("rowLiveCaps"))$("rowLiveCaps").onclick=()=>rowsUseLive(rowsExports());
  el.querySelectorAll("[data-rcap]").forEach(b=>b.onclick=ev=>{ev.stopPropagation(); hookCapMenu(ev,+b.dataset.rcap);});
  el.querySelectorAll("[data-rx]").forEach(b=>b.onclick=()=>tbRemove([H(b.dataset.rx)]));
  el.querySelectorAll(".rrow").forEach(r=>r.oncontextmenu=ev=>{if(ev.target.closest(".rmbar,.rmadd,a,input,select"))return; ev.preventDefault(); const h=H(r.dataset.ri), t=ev.target.closest(".rh1,.rh2"); if(t){rpEdit(h,t.classList.contains("rh1")?"titles":"style"); return;} if(rowEd&&rowEd.h===h)reClose(); else reOpen(h);});   // right-click a row = open its editor · again = close it (the whole board)
  el.querySelectorAll("[data-rdup]").forEach(b=>b.onclick=()=>{asmSnap(); rowDuplicate(+b.dataset.rdup);});
  // ♪ music: the track is picked in the panel; here the bar is dragged, right-click for the rest
  el.querySelectorAll("[data-rmus]").forEach(b=>b.onclick=ev=>{ev.stopPropagation(); rpGo(H(b.dataset.rmus),"music");});
  el.querySelectorAll("[data-rmb]").forEach(bar=>{const i=+bar.dataset.rmb, h=H(i), lane=bar.parentElement, T=+lane.dataset.tot||1;
    bar.oncontextmenu=ev=>{ev.preventDefault(); const m=rowMusic(h);
      ctxMenu(ev,[{head:"♪ "+(m.label||m.name)}].concat([0.15,0.25,0.35,0.5,0.7].map(v=>({label:(Math.abs((m.vol||0.25)-v)<0.01?"● ":"")+"Volume "+Math.round(v*100)+"%",on:()=>{m.vol=v; renderBatchStage();}})))
        .concat(["-",{label:(m.duck!==false?"✓ ":"")+"Duck under the voice",on:()=>{m.duck=!(m.duck!==false); renderBatchStage();}},
          {label:"⧉ Same music on all rows",on:()=>{hooks.forEach(x=>{if(x!==h){x.row=x.row||{}; x.row.music=JSON.parse(JSON.stringify(m));}}); renderBatchStage(); rpCascade("music",hooks.filter(x=>x!==h));}},
          {label:"⇄ Another track…",on:()=>rpGo(h,"music")},{label:"✕ Remove music",on:()=>{delete h.row.music; if(!Object.keys(h.row).length)delete h.row; renderBatchStage();}}]));};
    bar.onpointerdown=ev=>{if(ev.button!==0)return; ev.preventDefault(); asmSnap(); const r=lane.getBoundingClientRect(), m=rowMusic(h), a0=+m.at||0, x0=ev.clientX;
      const snaps=[0]; {let t=0; const hdv=chronoDur("session",h.clip); if(hdv){t=hdv; snaps.push(t);} }
      const mv=e2=>{let a=a0+(e2.clientX-x0)/r.width*T; a=Math.max(0,Math.min(T-0.3,a)); for(const sn of snaps)if(Math.abs(a-sn)<0.25)a=sn;
        m.at=+a.toFixed(2); bar.style.left=(a/T*100).toFixed(2)+"%"; bar.textContent="♪ "+(m.label||m.name)+" · from "+f(a);};
      const up=()=>{document.removeEventListener("pointermove",mv); document.removeEventListener("pointerup",up); renderBatchStage();};
      document.addEventListener("pointermove",mv); document.addEventListener("pointerup",up);};});
  if($("boardBuild"))$("boardBuild").onclick=()=>runBatch(null);
  if($("asmSave"))$("asmSave").onclick=()=>projSave(true);
  if($("asmPkg"))$("asmPkg").onclick=()=>projPackage(fileId,true);
  if($("rowAddFiles"))$("rowAddFiles").onclick=()=>$("batchFiles").click();
  if($("rowInboxDir"))$("rowInboxDir").onclick=()=>{const v=prompt("Folder to watch for new videos (full path, e.g. /Users/you/Downloads). Empty = stop watching.",inboxDir||""); if(v===null)return;
    inboxDir=v.trim(); inboxSince=Date.now()/1000-3600; try{localStorage.setItem("cs_inboxDir",inboxDir);}catch(_){} inboxItems=[]; inboxPoll(true); renderBatchStage();};
  if(newHead)inboxWire();
  // drop a Library card on a block · drop video files on the inbox
  el.querySelectorAll("[data-drop]").forEach(z=>{
    z.ondragover=ev=>{const t=ev.dataTransfer&&[...ev.dataTransfer.types].includes("text/x-lib"); if(!t)return; ev.preventDefault(); z.classList.add("over");};
    z.ondragleave=()=>z.classList.remove("over");
    z.ondrop=ev=>{z.classList.remove("over"); let d=null; try{d=JSON.parse(ev.dataTransfer.getData("text/x-lib")||"null");}catch(_){} if(!d)return; ev.preventDefault();
      const want=z.dataset.drop==="pack"?"packshot":"body"; if(d.type===want)asmSnap(); if(d.type!==want){setStatus("That’s a "+d.type+" — drop it on a "+(d.type==="packshot"?"packshot":"body")+" block.","err");return;}
      const row=z.closest(".rrow"), h=H(row.dataset.ri);
      if(z.dataset.rq!=null)rowItemSet(h,+z.dataset.rq.split(":")[1],d.base,want); else rowItemAdd(h,d.base,want);
      renderBatchStage(); rpCascade(want==="body"?"body":"pack",[h]); setStatus("«"+d.base+"» → "+(h.name||"row")+".","ok");};});
  const ib=$("rowInbox");
  if(ib){ib.ondragover=ev=>{if(ev.dataTransfer&&[...ev.dataTransfer.types].includes("Files")){ev.preventDefault(); ib.classList.add("over");}};
    ib.ondragleave=()=>ib.classList.remove("over");
    ib.ondrop=ev=>{ib.classList.remove("over"); if(!(ev.dataTransfer&&ev.dataTransfer.files&&ev.dataTransfer.files.length))return; ev.preventDefault(); addHookFiles([...ev.dataTransfer.files]);};}
  setTimeout(()=>{if(typeof libMarkUsed==="function")libMarkUsed();},0);
  reWire(); reSync(); drAfter(el);
}
// 📂 Inbox folder (2.2.1): videos landing in a folder you watch (where generations download) show up
// as tiles over the rows; click one (or ＋ all) → it becomes a new row. Originals stay where they are.
let inboxDir=(()=>{try{return localStorage.getItem("cs_inboxDir")||"";}catch(_){return "";}})(), inboxItems=[], inboxSince=Date.now()/1000-3600, _inboxTook=new Set(), _inboxT=null;
function inboxTilesHTML(){const esc=t=>String(t==null?"":t).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/'/g,"&#39;");
  const it=inboxItems.filter(x=>!_inboxTook.has(x.path)).slice(0,10); if(!inboxDir||!it.length)return "";
  return it.map(x=>"<button type='button' class='rintile"+(x.mtime>inboxSince?" new":"")+"' data-inb='"+esc(x.path)+"' title='"+esc(x.name)+" · "+x.mb+" MB — click to add as a row'>"+(x.mtime>inboxSince?"● ":"")+esc(x.name.length>28?x.name.slice(0,26)+"…":x.name)+"</button>").join("")
    +(it.length>1?"<button type='button' class='rintile all' data-inball='1'>＋ all "+it.length+"</button>":"");}
function inboxWire(){document.querySelectorAll("[data-inb]").forEach(b=>b.onclick=()=>inboxTake([b.dataset.inb]));
  const a=document.querySelector("[data-inball]"); if(a)a.onclick=()=>inboxTake(inboxItems.filter(x=>!_inboxTook.has(x.path)).slice(0,10).map(x=>x.path));}
async function inboxTake(paths){const was=hooks.slice(); for(const p of paths){try{const r=await fetch(API+"/api/inbox/import",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({file_id:fileId||"",path:p})});
    const d=await r.json(); if(!r.ok)throw new Error(d.detail||"import failed"); fileId=d.file_id; _inboxTook.add(p);
    if(!hooks.some(h=>h.clip===d.name))hooks.push({name:d.name,clip:d.name,lang:langFromName(d.name),src:"added"});}catch(e){setStatus("Inbox: "+e.message,"err");}}
  renderHookTiles(); setStatus("📂 "+paths.length+" clip(s) from the inbox are on the board.","ok"); await boardFormat(hooks.filter(h=>!was.includes(h)),!was.length);}
async function inboxPoll(now){clearTimeout(_inboxT);
  if(inboxDir&&currentMode==="asm"&&asmView==="rows"&&!document.hidden){
    try{const r=await fetch(API+"/api/inbox?dir="+encodeURIComponent(inboxDir)); const d=await r.json();
      if(r.ok){const sig=JSON.stringify((d.items||[]).map(x=>x.path+x.mtime)); if(sig!==window._inboxSig){window._inboxSig=sig; inboxItems=d.items||[]; const L=$("rowInboxList"); if(L){L.innerHTML=inboxTilesHTML(); inboxWire();}}}
      else if(now)setStatus("📂 "+(d.detail||"Folder not found"),"err");}catch(_){}}
  _inboxT=setTimeout(()=>inboxPoll(false),5000);}
setTimeout(()=>inboxPoll(false),3000);
// 🗂 Library drawer (2.2.5): out of the way until you call it — the tab on the left edge, L, or «🗂 full Library»
// in a picker. Stays open while you drag cards onto the rows; Esc or a click on the board closes it.
function libDrawer(on){if(on===undefined)on=!document.body.classList.contains("libopen"); document.body.classList.toggle("libopen",!!on); if(on&&typeof renderLib==="function")renderLib();}
if($("libTab"))$("libTab").onclick=()=>libDrawer(true);
document.addEventListener("pointerdown",e=>{if(!document.body.classList.contains("libopen"))return; const t=e.target; if(t.closest&&(t.closest(".app>.panel")||t.closest("#libTab")||t.closest("#pickPop")||t.closest("#ctxm")))return; libDrawer(false);},true);
document.addEventListener("keydown",e=>{if(currentMode!=="asm")return; const t=e.target; if(t&&(t.isContentEditable||/^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName)))return;
  if(e.key==="Escape"&&document.body.classList.contains("libopen")){libDrawer(false); e.stopPropagation(); return;}
  if(e.code==="KeyL"&&!e.metaKey&&!e.ctrlKey&&!e.altKey&&!rowEd){e.preventDefault(); libDrawer();}},true);
// Aa Quick captions (2.2.5): every hook on the board without words → transcribed, and every hook without a
// caption style takes the style that is open in Edit. No accents, no kinetic — the fast path. Hooks marked
// «burned-in» / «baked» (captions already in the file) are left alone.
// ⇄ 2.6.1 · rows that hold an EXPORT of a clip (captions burned in) → the clip itself, captions editable again.
// The row keeps its parts, music and trims. The export may have been made in another caption language, so say
// which one the row has now. ⌘Z undoes it.
function rowsExports(){return hooks.filter(h=>{const s=exportOf(h.clip); return !!s&&!!(s.words&&s.words.length)&&editPack.includes(s)&&!hooks.includes(s);});}
const capLangOf=h=>String((h&&(h.capCur||h.lang))||"").toUpperCase();
function rowsUseLive(list){const L=(list||[]).filter(h=>hooks.includes(h)); if(!L.length)return; asmSnap(); const got=[], off_=asmU[asmU.length-1].off=[];
  L.forEach(h=>{const s=exportOf(h.clip), i=hooks.indexOf(h); if(!s||hooks.includes(s))return;
    const a=SESSION_PREFIX+h.clip, b=SESSION_PREFIX+s.clip, off=s.trim?+s.trim[0]||0:0, sh=r=>[+r[0]+off,+r[1]+off].concat(r.slice(2));   // an export starts at the clip's own In
    off_.push([s,JSON.stringify(s.row||null),JSON.stringify(s.trim||null)]);   // the clip wasn't on the board: undo gives its trim back to Edit
    if(h.row)s.row=reClone(h.row); else delete s.row;
    if(h.row&&h.row.cut&&h.row.cut.hook)s.row.cut.hook=h.row.cut.hook.map(sh); if(h.trim)s.trim=sh(h.trim);
    hooks[i]=s; got.push(s);
    hooks.forEach(x=>{if(x.row)x.row=JSON.parse(JSON.stringify(x.row).split(JSON.stringify(a).slice(1,-1)).join(JSON.stringify(b).slice(1,-1)));}); bodyParts=bodyParts.map(x=>x===a?b:x);});   // «▶ this hook as a body part» follows
  renderHookTiles();
  setStatus("⇄ "+got.length+" row"+(got.length===1?"":"s")+" now use the clip from Edit, with live captions: "+got.map(capLangOf).join(", ")+". Check the language: the exported file could have another one. ⌘Z to undo.","ok");}
async function rowsQuickCaptions(){
  const skip=h=>{const st=hookCapState(h); return st==="burned"||st==="baked"||h.capsOff;};
  const todo=hooks.filter(h=>!skip(h)&&!(h.words&&h.words.length)), nost=hooks.filter(h=>!skip(h)&&!h.style);
  if(!todo.length&&!nost.length){setStatus("Every hook already has captions and a style.","");return;}
  if(!fileId){setStatus("No session.","err");return;}
  asmSnap(); const eng=$("engine")?$("engine").value:"scribe", ms=$("modelSize")?$("modelSize").value:"small"; let ok=0;
  busyStart("Quick captions: "+todo.length+" hook(s)…");
  for(let i=0;i<todo.length;i++){const h=todo[i]; setStatus("Aa "+(i+1)+"/"+todo.length+" · "+(h.name||h.clip)+"…","",true);
    try{const r=await fetch(API+"/api/transcribe_clip",{method:"POST",headers:{"Content-Type":"application/json"},
        body:JSON.stringify({file_id:fileId,clip:(h.mix&&h.mix.base)||h.clip,engine:eng,model_size:ms,language:"",script:h.script||(h.jira&&h.jira.script)||"",trim:h.trim||null})});
      const d=await r.json(); if(!r.ok)throw new Error(d.detail||"transcribe failed");
      h.words=d.words; h.origWords=JSON.parse(JSON.stringify(d.words)); if(d.language)h.lang=d.language; ok++; renderBatchStage();}
    catch(e){setStatus("Aa «"+(h.name||h.clip)+"»: "+e.message,"err");}}
  let ctrl=null; try{ctrl=readControls();}catch(_){}
  if(ctrl)hooks.forEach(h=>{if(!skip(h)&&!h.style&&h.words&&h.words.length){h.ctrl=JSON.parse(JSON.stringify(ctrl)); h.style=toEngineStyle(h.ctrl,h);}});
  busyDone(ok+" transcribed"); renderHookTiles(); renderBatchStage();
  setStatus("Aa "+ok+" hook(s) captioned in the style open in Edit"+(todo.length-ok?(" · "+(todo.length-ok)+" failed"):"")+". Fine-tune any of them in Edit (✎).","ok");}
// ▶ a hook used as a BODY part (hook + hook): a session-clip reference
function hookAsBody(h,where){const ref=SESSION_PREFIX+(h.clip||h.name); asmSnap(); let n=0;
  if(where==="shared"){const k=bodyParts.findIndex(b=>!b); if(k>=0)bodyParts[k]=ref; else bodyParts.push(ref); n=hooks.length;}
  else hooks.forEach(x=>{if(x===h)return; if(rowSeq(x).some(it=>it.ref===ref))return;
    const self=rowSeqOwn(x).findIndex(it=>it.ref==="self"); rowItemAdd(x,ref,"body",self+1);   // ▶ right after this row's own hook (trims follow their parts)
    n++;});
  renderBatchStage(); setStatus("▶ «"+(h.name||h.clip)+"» is a body part "+(where==="shared"?"of the shared body":"in "+n+" other row(s)")+" — after their own hook. ⌘Z to undo.","ok");}
// ↶ Board undo (2.2.4): one history for the whole ☰ Rows board — the editor's cuts AND the board's own
// changes (picker, drop a card, ↺ shared, ✕ row, ⧉ duplicate, music). ⌘Z / ⌘⇧Z anywhere in Assemble.
const asmU=[], asmR=[];
function asmState(){return {hooks:hooks.slice(), rows:hooks.map(h=>JSON.stringify({row:h.row||null,trim:h.trim||null,ci:h.cap_in!=null?h.cap_in:null,co:h.cap_out!=null?h.cap_out:null,words:h.words||null,style:h.style||null,ctrl:h.ctrl||null,titles:h.titles===undefined?"__u":h.titles,titlesOn:h.titlesOn===undefined?"__u":h.titlesOn,regions:h.regions||null,own:!!h.ownStyle,vo:h.varOf===undefined?"__u":h.varOf,du:h.dupOf||null,vn:h.vown||null})), body:JSON.stringify(bodyParts), pack:$("packAsset")?$("packAsset").value:"", edits:JSON.stringify(bodyEdits)};}
function asmSnap(){asmU.push(asmState()); if(asmU.length>100)asmU.shift(); asmR.length=0;}
function asmApply(st){hooks.splice(0,hooks.length,...st.hooks); st.hooks.forEach((h,i)=>{const o=JSON.parse(st.rows[i]); if(o.row)h.row=o.row; else delete h.row; h.trim=o.trim||null; if("vo" in o){if(o.vo==="__u")delete h.varOf; else h.varOf=o.vo; if(o.du)h.dupOf=o.du; else delete h.dupOf; if(o.vn)h.vown=o.vn; else delete h.vown;} if("ci" in o&&((h.cap_in!=null?h.cap_in:null)!==o.ci||(h.cap_out!=null?h.cap_out:null)!==o.co)){h.cap_in=o.ci; h.cap_out=o.co; rlCapSync(h);}
    if(o.words)h.words=o.words; else delete h.words; if(o.style)h.style=o.style; else delete h.style; if(o.ctrl)h.ctrl=o.ctrl; else delete h.ctrl;
    if(o.titles==="__u")delete h.titles; else h.titles=o.titles; if(o.titlesOn==="__u")delete h.titlesOn; else h.titlesOn=o.titlesOn;
    if("regions" in o){if(o.regions)h.regions=o.regions; else delete h.regions; if(o.own)h.ownStyle=true; else delete h.ownStyle;}}); hooks.forEach(h=>rowToEdit(h,st.look)); tbFollow(true);   // 2.7: else the autosave writes the undone look back from Edit
  bodyParts=JSON.parse(st.body); bodyEdits=JSON.parse(st.edits); if($("packAsset")){const pa=$("packAsset"); if(st.pack&&![...pa.options].some(o=>o.value===st.pack)){const o=document.createElement("option"); o.value=o.textContent=st.pack; pa.appendChild(o);} pa.value=st.pack;}
  if(rowEd&&hooks.indexOf(rowEd.h)<0)reClose(); if(typeof renderHookTiles==="function")renderHookTiles(); if(rowEd)reChanged(false); renderBatchStage();}
function asmUndo(redo){const A=redo?asmR:asmU, B=redo?asmU:asmR; const st=A.pop(); if(!st){setStatus(redo?"Nothing to redo.":"Nothing to undo on the board.","");return;} const now=asmState(); if(st.look)now.look=Object.assign({},st.look,{edit:{list:cloneTitles(),on:titlesOn()}}); if(st.off)now.off=st.off.map(([o])=>[o,JSON.stringify(o.row||null),JSON.stringify(o.trim||null)]); B.push(now); asmApply(st);
  if(st.off)st.off.forEach(([o,r,t])=>{if(hooks.includes(o))return; r=JSON.parse(r); if(r)o.row=r; else delete o.row; o.trim=JSON.parse(t);}); setStatus(redo?"↪ Redo.":"↶ Undo.","ok");}
// ▶ Row editor (2.2.2 · inline 2.2.3): click a row → the editor opens RIGHT UNDER that row (elastic), the board scrolls so
// the row sits on top (the rows above are pushed up) with ONE playhead and a preview of that creative played straight through — hook → body → packshot.
// Premiere keys: Space · ←/→ frame · ↑/↓ joins · C split · Q delete left of the playhead · W delete right · Del piece.
// Trims live on the row (h.row.cut, per piece) — the shared body stays untouched for the other rows; the hook's
// single trim IS h.trim (the same one Edit shows).
const RE_FPS=30;
let rowEd=null;   // {h, t, k, sel, playing, vids:{url:video}, Q, undo:[], redo:[], stopAt}
const reSp=r=>(r&&r[2]>0)?+r[2]:1;   // a range = [in, out, speed?] (source seconds; speed 1 = normal)
function reHookCut(h){const c=h&&h.row&&h.row.cut&&h.row.cut.hook; if(!(Array.isArray(c)&&c.length&&(c.length>1||c.some(r=>reSp(r)!==1))))return null;
  if(!h.trim||Math.abs(c[0][0]-h.trim[0])>0.02||Math.abs(c[c.length-1][1]-h.trim[1])>0.02){delete h.row.cut.hook; return null;}   // Edit changed the trim → Edit wins
  return c;}
// ☰ v3: the editor's sources = the row's parts in order. kind: "hook" = the row's own clip (h.trim), "body" = any
// other clip (a Library body or another hook, hb), "pack" = a packshot. slot = the part's place in h.row.seq.
function reSrc(h){const out=[], L=h.lang; out.miss=[];   // 2.11: parts the library doesn't have for this language are named, not silently skipped
  rowSeq(h).forEach(it=>{
    if(it.ref==="self"){out.push({key:"hook",kind:"hook",slot:it.idx,label:String(h.name||h.clip||"hook").replace(/\.mp4$/i,""),url:API+"/clip/"+fileId+"/"+encodeURIComponent(h.clip),dur:chronoDur("session",h.clip),thumb:hookThumb(h)}); return;}
    if(isSessionRef(it.ref)){const nm=sessionRefName(it.ref); const src=hooks.find(x=>(x.clip||x.name)===nm); out.push({key:it.key,kind:"body",slot:it.idx,hb:true,ref:it.ref,label:"▶ "+nm.replace(/\.mp4$/i,""),url:API+"/clip/"+fileId+"/"+encodeURIComponent(nm),dur:chronoDur("session",nm),thumb:src?hookThumb(src):""}); return;}
    const pk=it.role==="pack", li=libItemFor(it.ref,L,pk?"packshot":"body"); if(!li){out.miss.push(it.ref); return;}
    out.push({key:it.key,kind:pk?"pack":"body",slot:it.idx,ref:it.ref,label:it.ref+(!pk&&li.lang?" · "+String(li.lang).toUpperCase():""),url:API+"/library_video/"+encodeURIComponent(li.id),dur:chronoDur("library",li.id),thumb:API+"/library_thumb/"+encodeURIComponent(li.id)});});
  return out;}
function reRanges(h,s){
  if(s.kind==="hook"){const c=reHookCut(h); if(c)return c; return [(h.trim&&+h.trim[1]>+h.trim[0])?[+h.trim[0],+h.trim[1]]:[0,s.dur||0]];}
  const c=h.row&&h.row.cut&&h.row.cut[s.key]; return (Array.isArray(c)&&c.length)?c:[[0,s.dur||0]];}
function reSetRanges(h,s,rs){const fr=1/RE_FPS;
  rs=rs.filter(r=>r[1]-r[0]>=fr-1e-6).map(r=>{const o=[+(+r[0]).toFixed(3),+(+r[1]).toFixed(3)]; if(reSp(r)!==1)o.push(+reSp(r).toFixed(3)); return o;}); if(!rs.length)return false;
  h.row=h.row||{}; h.row.cut=h.row.cut||{}; const D=s.dur||0, full=rs.length===1&&rs[0][0]<=0.005&&(!D||rs[0][1]>=D-0.005)&&reSp(rs[0])===1;
  if(s.kind==="hook"){if(rs.length>1||reSp(rs[0])!==1){h.row.cut.hook=rs; h.trim=[rs[0][0],rs[rs.length-1][1]];} else {delete h.row.cut.hook; h.trim=(rs[0][0]<=0.005&&(!D||rs[0][1]>=D-0.005))?null:[rs[0][0],rs[0][1]];}}
  else if(full)delete h.row.cut[s.key]; else h.row.cut[s.key]=rs;
  if(!Object.keys(h.row.cut).length)delete h.row.cut; if(!Object.keys(h.row).length)delete h.row; return true;}
function reSlotLen(h,s){if(s.dur==null)return null; return reRanges(h,s).reduce((a,r)=>a+Math.max(0,r[1]-r[0])/reSp(r),0);}
function reSeq(h){const S=reSrc(h), seq=[]; let t=0, ok=true; const FADE=($("packFade")&&$("packFade").checked)?0.5:0;
  S.forEach((s,si)=>{if(s.dur==null){ok=false;return;} reRanges(h,s).forEach((r,ri)=>{const sp=reSp(r), len=Math.max(0,r[1]-r[0])/sp;
    let fade=0; if(FADE&&s.kind==="pack"&&!ri&&seq.length){fade=Math.min(FADE,len,seq[seq.length-1].len); t-=fade;}   // ⚡ fade: over the body's last 0.5 s, like the render
    seq.push({s,si,ri,in:r[0],out:r[1],sp,len,t0:t,fade}); t+=len;});});
  return {S,seq,T:t,ok};}
function reAt(t){const q=rowEd.Q.seq; for(let k=0;k<q.length;k++){if(t<q[k].t0+q[k].len-1e-4)return k;} return Math.max(0,q.length-1);}
function reVid(url){let v=rowEd.vids[url]; if(!v){v=document.createElement("video"); v.src=url; v.preload="auto"; v.playsInline=true; v.className="revid"; $("rowEdPrev").appendChild(v); rowEd.vids[url]=v; v.addEventListener("loadeddata",()=>{reCardFit(v); reCardBg();}); v.addEventListener("seeked",reCardBg);} return v;}
// ▭ 2.15 · a vertical Library part in a wide project = a card on its background, as the render makes it (compose.card_frame)
const reRat=()=>(rowEd&&rowEd.h)?rowFmt(rowEd.h):ratio;   // 2.27.1: the row in the editor in its own format
const reCardOf=v=>/\/library_video\//.test(v.src)?(partIsCard(v.videoWidth,v.videoHeight)?partLook:null):(cardOn()&&partWide()&&v.videoWidth&&v.videoWidth/v.videoHeight<DIMS[ratio][0]/DIMS[ratio][1]*0.9?cardCfg:null);   // a hook: the card of Edit
function reCardFit(v){const c=reCardOf(v), on=!!c, S=v.style; if(!on){if(v._bg){v._bg.remove(); v._bg=null; ["inset","left","top","width","height","borderRadius","boxShadow"].forEach(k=>S[k]="");} return;}
  const [W,H]=DIMS[reRat()], g=cardGeom(W,H,{w:v.videoWidth,h:v.videoHeight},c), k=($("rowEdPrev").clientWidth||W)/W, t=(c.bg||{}).type||"blur"; S.inset="auto"; S.left=g.x0/W*100+"%"; S.top=g.y0/H*100+"%"; S.width=g.w/W*100+"%"; S.height=g.h/H*100+"%"; S.borderRadius=Math.round((+c.radius||0)*k)+"px"; S.boxShadow=c.shadow?"0 "+Math.round(14*k)+"px "+Math.round(40*k)+"px rgba(0,0,0,.6)":"none";
  if(!v._bg){v._bg=document.createElement("canvas"); v._bg.className="recbg"; v.before(v._bg);} const bw=Math.round(180*W/H); if(v._bg.height!==180||v._bg.width!==bw){v._bg.height=180; v._bg.width=bw;} v._bg._k=null; if(t==="color"||t==="gradient"||(t==="image"&&c.bg.name))v._bg.getContext("2d").clearRect(0,0,bw,180);   // the blurred picture of before
  v._bg.style.background=t==="color"?c.bg.c1:t==="gradient"?"linear-gradient(180deg,"+c.bg.c1+","+c.bg.c2+")":(t==="image"&&c.bg.name)?"#111 url('"+cardBgUrl(c)+"') center/cover no-repeat":"none";}
function reCardBg(){if(!rowEd)return; Object.values(rowEd.vids).forEach(v=>{const b=v._bg; if(!b)return; const cb=(reCardOf(v)||partLook).bg||{}, t=cb.type||"blur"; const ov=v.classList.contains("ov"), on=ov||v.classList.contains("on"); b.style.zIndex=ov?2:""; b.style.opacity=on?(ov?v.style.opacity||1:1):0; if(!on||t==="color"||t==="gradient"||(t==="image"&&cb.name)||!v.videoWidth||v.readyState<2)return;
    const k=v.currentTime.toFixed(2)+ov; if(b._k===k)return; b._k=k; const x=b.getContext("2d"), s=1.05*Math.max(b.width/v.videoWidth,b.height/v.videoHeight), w=v.videoWidth*s, h=v.videoHeight*s; x.filter="blur(6px) brightness(.45)"; try{x.drawImage(v,(b.width-w)/2,(b.height-h)/2,w,h);}catch(_){} x.filter="none"; if(ov){const p=q=>parseFloat(v.style[q])/100; x.clearRect(p("left")*b.width,p("top")*b.height,p("width")*b.width,p("height")*b.height);}});}   // fading in: no background under its own card, or the card would come in darker than in the render
function reShow(k){const p=rowEd.Q.seq[k]; if(!p)return null; const v=reVid(p.s.url);
  Object.values(rowEd.vids).forEach(x=>{if(x!==v){x.classList.remove("on","ov"); x.style.opacity=""; x.volume=1; if(!x.paused)x.pause();}}); v.classList.add("on"); v.classList.remove("ov"); v.style.opacity=""; v.volume=1; if(v.playbackRate!==p.sp)v.playbackRate=p.sp; rowEd.k=k; reCardFit(v); return v;}
// the packshot fading in over the body: both pictures (and sounds) at once, the packshot's opacity rising
function reOver(t,playing){const Q=rowEd.Q, k=rowEd.k, p=Q.seq[k], q=Q.seq[k+1]; if(!p)return;
  const base=rowEd.vids[p.s.url];
  if(!(q&&q.fade&&t>=q.t0&&q.s.url!==p.s.url)){if(q&&q.fade&&rowEd.vids[q.s.url]&&rowEd.vids[q.s.url].classList.contains("ov")){const w=rowEd.vids[q.s.url]; w.classList.remove("ov"); w.style.opacity=""; if(!w.paused)w.pause();} if(base)base.volume=1; return;}
  const v=reVid(q.s.url), a=Math.max(0,Math.min(1,(t-q.t0)/q.fade)), want=q.in+(t-q.t0)*q.sp;
  v.classList.add("ov"); v.style.opacity=a.toFixed(3); v.volume=a; if(base)base.volume=1-a*0.9; if(v.playbackRate!==q.sp)v.playbackRate=q.sp;
  if(playing){if(v.paused){v.currentTime=want; v.play().catch(()=>{});} else if(Math.abs(v.currentTime-want)>0.2)v.currentTime=want;}
  else if(Math.abs(v.currentTime-want)>0.004)v.currentTime=want;}
function reSeek(t){if(!rowEd||!rowEd.Q.seq.length)return; const T=rowEd.Q.T; t=Math.max(0,Math.min(T,t)); rowEd.t=t;
  const k=reAt(t), p=rowEd.Q.seq[k], v=reShow(k); const st=Math.min(p.out-0.5/RE_FPS,p.in+(t-p.t0)*p.sp); if(v&&Math.abs(v.currentTime-st)>0.004)v.currentTime=Math.max(0,st); reOver(t,false); reCTI();}
function rePlay(on){if(!rowEd||!rowEd.Q.seq.length)return; if(on===undefined)on=!rowEd.playing;
  if(on&&rowEd.t>=rowEd.Q.T-0.04)reSeek(0);
  rowEd.playing=on; if(!on)rowEd.stopAt=null; const p=rowEd.Q.seq[rowEd.k], v=rowEd.vids[p.s.url]||reShow(rowEd.k);
  if(on){v.play().catch(()=>{}); requestAnimationFrame(reTick);} else v.pause(); reBtns(); muSync();}
function reTick(){if(!rowEd||!rowEd.playing)return; const Q=rowEd.Q, p=Q.seq[rowEd.k], v=p&&rowEd.vids[p.s.url]; if(!v)return;
  let t=p.t0+(v.currentTime-p.in)/p.sp; const nx=Q.seq[rowEd.k+1];
  if(nx&&nx.s.url!==p.s.url&&p.out-v.currentTime<0.7&&t<nx.t0){const nv=reVid(nx.s.url); if(!nv.seeking&&Math.abs(nv.currentTime-nx.in)>0.05)nv.currentTime=nx.in;}   // the next piece waits on its first frame
  reOver(t,true);
  if(v.currentTime>=p.out-0.5/RE_FPS||v.ended){
    if(nx){const ts=p.t0+p.len, want=nx.in+Math.max(0,ts-nx.t0)*nx.sp, nv=reShow(rowEd.k+1); if(Math.abs(nv.currentTime-want)>0.15)nv.currentTime=want; if(nv.paused)nv.play().catch(()=>{}); t=ts;}
    else {v.pause(); rowEd.playing=false; t=Q.T; reBtns();}}
  rowEd.t=Math.max(Q.seq[rowEd.k].t0,Math.min(Q.T,t));
  if(rowEd.stopAt!=null&&rowEd.t>=rowEd.stopAt){rowEd.stopAt=null; rePlay(false);}
  reCTI(); muSync(); if(rowEd.playing)requestAnimationFrame(reTick);}
const reFmt=t=>{t=Math.max(0,t||0); const F=Math.round(t*RE_FPS), m=Math.floor(F/(60*RE_FPS)), s=Math.floor(F/RE_FPS)%60, fr=F%RE_FPS; return m+":"+String(s).padStart(2,"0")+":"+String(fr).padStart(2,"0");};   // timecode m:ss:ff (30 fps)
// 🖼 2.2.37 · the row editor's picture shows the captions of the hook that is playing (sketch, like the board)
function reCapDraw(){if(!rowEd)return; const pr=$("rowEdPrev"); if(!pr)return; let cv=$("reCapCv");
  if(!cv){cv=document.createElement("canvas"); cv.id="reCapCv"; cv.style.cssText="position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:3"; pr.style.position=pr.style.position||"relative"; pr.appendChild(cv); reCapDraw._wk=null;}
  const D=DIMS[reRat()]||[1080,1920], W=540, H=Math.round(W*D[1]/D[0]); if(cv.width!==W||cv.height!==H){cv.width=W; cv.height=H; reCapDraw._wk=null;}
  const R=reCapDraw, paint=im=>{const x=cv.getContext("2d"); x.clearRect(0,0,W,H); if(im)x.drawImage(im,0,0,W,H); R._img=im;};
  const Q=rowEd.Q, k=reAt(rowEd.t), p=Q&&Q.seq[k]; if(!p){paint(null); R._want=null; return;}
  const h=p.s.kind==="hook"?rowEd.h:(p.s.hb?hooks.find(y=>(y.clip||y.name)===sessionRefName(p.s.ref||reBaseOf(p.s.key))):null);
  if(!h||h.capsOff||!(h.words&&h.words.length)){if(R._img)paint(null); R._want=null; return;}
  // 2.2.45: the engine's exact frame (= Edit's ✓ exact), one request at a time; while playing it follows at ~10 fps
  const ts=p.in+(rowEd.t-p.t0)*p.sp, want=Math.round(ts*10)/10; hookCapPayload(h);
  const wk=h._capSig+"|"+want; if(R._wk===wk)return; R._wk=wk; R._want=[h,want,wk];
  const go=()=>{if(R._busy||!R._want)return; const [hh,tt,kk]=R._want; R._busy=true;
    hookCapFrame(hh,tt).then(im=>{R._busy=false; if(!rowEd||!$("reCapCv"))return; paint(im); if(R._want&&R._want[2]!==kk)go();});};
  go();}
function capThumbStyle(h){const c=h.ctrl||{}; if(!c.lyrOn)return c;   // kinetic → its hero font / colour, big, mid-frame (a sketch)
  const L=LYR_LOOKS[c.lyrLook]||LYR_LOOKS.serif_bold, ff=c.lyrFontHero||L.fh, col=c.lyrHero1||L.hero[0], fam=String(ff||"").replace(/\.(ttf|otf|ttc)$/i,"");
  if(typeof registerServerFont==="function"&&!_loadedFonts.has(fam))registerServerFont(ff).then(()=>{try{reCapDraw();}catch(_){}});
  return {...c,fontFamily:fam,fontSize:150,textColor:(typeof col==="string"?col:"#ffffff"),textCase:"",strokeOuterW:6,strokeOuterColor:"#000000",marginBottom:1100,maxChars:12,maxLines:2,karaokeOn:false};}
function reCTI(){if(!rowEd)return; const T=rowEd.Q.T||1, c=$("reCTI"); if(c)c.style.left=(rowEd.t/T*100)+"%"; reCapDraw(); reTitleDraw(); reCardBg();
  const k=rowEd.Q.seq.length?reAt(rowEd.t):-1, p=rowEd.Q.seq[k];
  if($("reTime"))$("reTime").textContent=reFmt(rowEd.t)+" / "+reFmt(rowEd.Q.T);
  if($("rePiece"))$("rePiece").textContent=p?(p.s.kind+" · "+p.s.label+(p.sp!==1?" · "+p.sp+"×":"")+" · "+reFmt(p.in+(rowEd.t-p.t0)*p.sp)+" in the file"):"";}
function reBtns(){if($("rePlay"))$("rePlay").textContent=rowEd&&rowEd.playing?"❚❚":"▶";}
function reJoins(){return rowEd.Q.seq.slice(1).map(p=>p.t0);}
function reSnap(){asmSnap();}
function reChanged(board){if(!rowEd)return; rowEd.Q=reSeq(rowEd.h); reLane(); reSeek(rowEd.t); if(board)renderBatchStage();}
function reOpen(h){if(!h)return; const same=rowEd&&rowEd.h===h; if(same)return;
  const keep=rowEd?{vids:rowEd.vids}:{vids:{}};
  if(rowEd)rePlay(false);
  rowEd=Object.assign({h,t:0,k:0,sel:null,playing:false,stopAt:null},keep); rowEd.Q=reSeq(h);
  const P=RE_P; P.classList.remove("bump"); P.classList.toggle("open",drOn()); P.style.display="block";   // in the drum it has its full height at once: the centre is measured from it
 
  $("reLang").textContent=(h.lang||"?").toUpperCase(); $("reLang").style.background=langColor(h.lang); $("reName").textContent=String(h.name||h.clip).replace(/\.mp4$/i,"");
  {const pr=$("rowEdPrev"), a=String(reRat()||"9:16").split(":").map(Number); pr.style.aspectRatio=(a[0]||9)+" / "+(a[1]||16);}
  reLane(); reSeek(0); renderBatchStage();   // ← puts the panel right under this row
  void P.offsetHeight; P.classList.add("open","bump");
  if(!drOn())reScrollToRow();}
// the board glides so the opened row sits on top — run while the panel grows (a scroll target past the
// current end of the board would be clipped, so it is re-aimed on every frame of the expansion)
function reScrollToRow(){const st=$("batchStage"); if(!st)return; const y0=st.scrollTop, t0=performance.now(), D=650;
  const step=now=>{const r=document.querySelector(".rrow.act"); if(!r||!rowEd)return; const k=Math.min(1,(now-t0)/D), e=1-Math.pow(1-k,3);
    const target=Math.max(0,r.getBoundingClientRect().top-st.getBoundingClientRect().top+st.scrollTop-14); st.scrollTop=y0+(target-y0)*e; if(k<1)requestAnimationFrame(step);};
  requestAnimationFrame(step);}
function reClose(){if(!rowEd)return; dr.t.set(rowEd.h,rowEd.t); rePlay(false); Object.values(rowEd.vids).forEach(v=>{v.pause(); v.removeAttribute("src"); v.load(); if(v._bg)v._bg.remove(); v.remove();}); rowEd=null;
  const P=RE_P; P.classList.remove("open","bump"); setTimeout(()=>{if(!rowEd){P.style.display="none"; RE_HOME.appendChild(P); if(currentMode==="asm")renderBatchStage();}},380);}
// the panel lives INSIDE the board, right under the active row; a board re-render lifts it out and puts it
// back synchronously (a media element taken out and put back in the same task keeps playing)
const RE_P=document.getElementById("rowEd"), RE_HOME=RE_P?RE_P.parentNode:null;
function rePark(el){if(RE_P&&el.contains(RE_P))RE_HOME.appendChild(RE_P);}
function rePlace(el){if(!RE_P||!rowEd)return; const r=el.querySelector(".rrow.act"); if(r)r.after(RE_P);}
function reSync(){if(!rowEd)return; if(currentMode!=="asm"||asmView!=="rows"||hooks.indexOf(rowEd.h)<0){reClose();return;}
  if(rowEd._drag)return; const was=rowEd.Q; rowEd.Q=reSeq(rowEd.h);
  if(!was||was.ok!==rowEd.Q.ok||Math.abs(was.T-rowEd.Q.T)>1e-3||was.seq.length!==rowEd.Q.seq.length){reLane(); reSeek(rowEd.t);}
  const lk=JSON.stringify(rlLayers().map(x=>[x.k,x.i,x.a,x.b,x.label,x.m?[x.m.fi,x.m.fo,x.m.name,x.m.in]:0]).concat([rowSeq(rowEd.h).length,rlMarks(rowEd.h).length])); if(rowEd.lk!==lk){rowEd.lk=lk; reLane();}}   // a title or captions changed in the panel → their layer too
function reLane(){const L=$("reLane"); if(!L||!rowEd)return; const Q=rowEd.Q, T=Q.T||1;
  const esc=t=>String(t==null?"":t).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/'/g,"&#39;");
  if(!Q.ok&&!Q.seq.length){L.innerHTML="<div class='reload'>reading lengths…</div>"; return;}
  const step=T>60?10:T>24?5:T>8?2:1; let ru="<div class='reruler'>"; for(let x=0;x<=T+1e-6;x+=step)ru+="<span class='retick' style='left:"+(x/T*100)+"%'><b>"+x+"s</b></span>"; ru+="</div>";
  const pcs=Q.seq.map((p,k)=>{const sel=rowEd.sel&&rowEd.sel.key===p.s.key&&rowEd.sel.ri===p.ri, multi=reRanges(rowEd.h,p.s).length>1;
    const trimmed=p.in>0.005||(p.s.dur&&p.out<p.s.dur-0.005)||multi;
    const ed=p.s.kind!=="hook"&&trimmed;
    return "<div class='repc "+p.s.kind+(p.s.hb?" hb":"")+(ed?" ed":"")+(p.fade?" fd":"")+(sel?" sel":"")+"' data-k='"+k+"' style='left:calc("+(p.t0/T*100)+"% + 1px);width:calc("+(p.len/T*100)+"% - 2px)' title='"+esc(p.s.label)+" · "+reFmt(p.in)+" → "+reFmt(p.out)+" in the file · drag an edge to trim · right-click for speed'>"
      +(p.fade?"<i class='refade' style='width:"+(p.fade/p.len*100)+"%' title='Fades in over the body (⚡ fade)'></i>":"")+(p.s.thumb?"<img src='"+p.s.thumb+"' alt=''>":"")+"<span>"+esc(reEditName(rowEd.h,p.s)||p.s.label)+(trimmed?" ✂":"")+"</span><small>"+reFmt(p.len)+(p.sp!==1?" · <b class='resp'>"+p.sp+"×</b>":"")+"</small>"+rlCuts(p)+"<i class='hd l'></i><i class='hd r'></i></div>";}).join("");
  const X=rlHTML(T); L.style.height=X.height+"px"; L.style.setProperty("--trk",X.top+"px");
  reAdds(); L.innerHTML=ru+X.html+"<div class='retrack'>"+pcs+"</div>"+reJoins().map(t=>"<i class='rejoin' style='left:"+(t/T*100)+"%'></i>").join("")+"<div class='recti' id='reCTI'></div>"+(Q.ok?"":"<div class='reload sm'>reading lengths…</div>")+(Q.S.miss.length?"<div class='remiss' title='The library has no such part for the language of this creative. Pick another one, or take it out of the row.'>⚠ Not in the library ("+String(rowEd.h.lang||"").toUpperCase()+"): "+rqEsc(Q.S.miss.join(", "))+"</div>":"");
  rlWaves(); reCTI();}
// edits ────────────────────────────────────────────────────────────────────────────────────────────
function reCur(){if(!rowEd||!rowEd.Q.seq.length)return null; const k=reAt(rowEd.t), p=rowEd.Q.seq[k]; return {k,p,st:p.in+(rowEd.t-p.t0)*p.sp};}
function reSplit(){if(rlKey("C"))return; const c=reCur(); if(!c)return; const {p,st}=c, fr=1/RE_FPS; if(st-p.in<fr||p.out-st<fr){setStatus("C · move the playhead inside a piece to split it.","err");return;}
  reSnap(); const rs=reRanges(rowEd.h,p.s).map(r=>r.slice()); rs.splice(p.ri,1,[p.in,st,p.sp],[st,p.out,p.sp]); reSetRanges(rowEd.h,p.s,rs); rowEd.sel={key:p.s.key,ri:p.ri+1}; reChanged(true);
  setStatus("✂ split «"+p.s.label+"» at "+reFmt(st)+" — select a piece and press Delete, or use Q / W.","ok");}
function reTrimSide(left){if(rlKey(left?"Q":"W"))return; const c=reCur(); if(!c)return; const {p,st}=c, fr=1/RE_FPS;
  if(left?st-p.in<fr:p.out-st<fr){setStatus((left?"Q":"W")+" · nothing to remove on that side of the playhead.","err");return;}
  reSnap(); const rs=reRanges(rowEd.h,p.s).map(r=>r.slice()); if(left)rs[p.ri][0]=st; else rs[p.ri][1]=st;
  reSetRanges(rowEd.h,p.s,rs); const t=left?p.t0:rowEd.t; rowEd.Q=reSeq(rowEd.h); rowEd.t=t; reChanged(true);
  setStatus((left?"Q · removed the start of «":"W · removed the end of «")+p.s.label+"» — "+reFmt((left?st-p.in:p.out-st)/p.sp)+" s.","ok");}
function reSpeed(p,sp){if(!rowEd||!p)return; reSnap(); const rs=reRanges(rowEd.h,p.s).map(r=>r.slice()); rs[p.ri]=[rs[p.ri][0],rs[p.ri][1],sp];
  reSetRanges(rowEd.h,p.s,rs); rowEd.Q=reSeq(rowEd.h); const q=rowEd.Q.seq.find(z=>z.s.key===p.s.key&&z.ri===p.ri); rowEd.t=q?q.t0:rowEd.t; rowEd.sel={key:p.s.key,ri:p.ri}; reChanged(true);
  setStatus("⏩ «"+p.s.label+"» plays at "+sp+"× — "+reFmt(q?q.len:0)+" s now (sound keeps its pitch).","ok");}
// ★ an edited body: this row's cut of a body, reused — on the other rows (⧉), added where it is missing (＋),
// or saved under a name (★) so the picker offers it for any row / the shared body. Times are the same
// for every language version of that body (localized bodies share the picture).
const reClone=x=>JSON.parse(JSON.stringify(x));
const reBaseOf=key=>String(key).replace(/^(b\d+|p|i[0-9a-z]+):/,"");
function reEditName(h,s){if(!s||s.kind!=="body")return ""; const c=h&&h.row&&h.row.cut&&h.row.cut[s.key]; if(!c)return ""; const j=JSON.stringify(c), base=reBaseOf(s.key);
  const e=bodyEdits.find(x=>x.base===base&&JSON.stringify(x.cut)===j); return e?e.name:"";}
function bodyKeyIn(x,base){return rowKeyOf(x,base,"body");}
function reApplyCut(p,addMissing){const h=rowEd.h, base=reBaseOf(p.s.key), cut=reClone(reRanges(h,p.s)); asmSnap(); let n=0,a=0;
  hooks.forEach(x=>{if(x===h)return; let key;
    if(p.s.kind==="pack"){key=rowKeyOf(x,base,"pack"); if(!key)return; n++;}
    else {key=bodyKeyIn(x,base); if(!key){if(!addMissing)return; key=rowItemAdd(x,base,"body"); a++;} else n++;}
    x.row=x.row||{}; x.row.cut=x.row.cut||{}; x.row.cut[key]=reClone(cut);});
  renderBatchStage(); setStatus("⧉ «"+(reEditName(h,p.s)||base)+"» cut → "+n+" row(s)"+(a?" · added to "+a+" more":"")+". ⌘Z to undo.","ok");}
function reSaveEdit(p){const h=rowEd.h, base=reBaseOf(p.s.key), cut=reClone(reRanges(h,p.s)), n=bodyEdits.filter(e=>e.base===base).length+1;
  const name=(prompt("Name for this edited body (it stays in this project):",reEditName(h,p.s)||(base+" · cut "+n))||"").trim(); if(!name)return;
  asmSnap(); const ex=bodyEdits.find(e=>e.name===name); if(ex){ex.base=base; ex.cut=cut;} else bodyEdits.push({name,base,cut});
  reLane(); renderBatchStage(); setStatus("★ «"+name+"» saved — click any body block (or the shared Body) to use it.","ok");}
function reMenu(ev,p){const cur=p.sp, sp=v=>({label:(Math.abs(cur-v)<1e-3?"● ":"")+v+"×"+(v===1?" · normal":v<1?" · slower":" · faster"),on:()=>reSpeed(p,v)});
  ctxMenu(ev,[{head:p.s.kind+" · "+p.s.label}].concat(p.s.kind==="hook"?[]:[{label:"⇄ Another "+(p.s.kind==="pack"?"packshot":"body")+"…",on:()=>rpGo(rowEd.h,p.s.kind==="pack"?"pack":"body",p.s.kind==="pack"?null:p.s.slot)},"-"],[{head:"Speed"}],[0.5,0.75,0.9,1,1.1,1.25,1.5,2].map(sp),[{label:"Custom…",on:()=>{const v=parseFloat(String(prompt("Speed (0.25 – 4, e.g. 1.2):",String(cur))||"").replace(",",".")); if(v>=0.25&&v<=4)reSpeed(p,+v.toFixed(3));}},
    "-"].concat(p.s.kind==="body"?[{head:"Edited body"},
      {label:"⧉ Use this cut in every row with «"+reBaseOf(p.s.key)+"»",on:()=>reApplyCut(p,false)},
      {label:"＋ …and add it to the rows without it",on:()=>reApplyCut(p,true)},
      {label:"★ Save as an edited body…",on:()=>reSaveEdit(p)},"-"]:p.s.kind==="pack"?[{label:"⧉ Use this packshot cut in every row with it",on:()=>reApplyCut(p,false)},"-"]
      :p.s.kind==="hook"?[{head:"Hook as a body"},{label:"▶ Put this hook after the hook in every other row",on:()=>hookAsBody(rowEd.h,"rows")},{label:"▶ …as a shared body part",on:()=>hookAsBody(rowEd.h,"shared")},"-"]:[],[
    {label:"✂ Split at the playhead",key:"C",on:reSplit},{label:"⇤ Delete left of the playhead",key:"Q",on:()=>reTrimSide(true)},{label:"⇥ Delete right of the playhead",key:"W",on:()=>reTrimSide(false)},
    {label:"✕ Remove this piece",key:"Del",on:()=>{rowEd.sel={key:p.s.key,ri:p.ri}; reDelete();}},
    {label:"↺ Reset this piece (whole file, 1×)",on:()=>{reSnap(); reSetRanges(rowEd.h,p.s,[[0,p.s.dur||p.out]]); rowEd.sel=null; reChanged(true);}}])));}
function reDelete(){if(!rowEd||rlKey("Del"))return; let p=null; if(rowEd.sel)p=rowEd.Q.seq.find(z=>z.s.key===rowEd.sel.key&&z.ri===rowEd.sel.ri); if(!p){const c=reCur(); p=c&&c.p;} if(!p)return;
  const h=rowEd.h, rs=reRanges(h,p.s).map(r=>r.slice());
  if(rs.length>1){reSnap(); rs.splice(p.ri,1); reSetRanges(h,p.s,rs); rowEd.sel=null; rowEd.t=p.t0; reChanged(true); setStatus("Removed a piece of «"+p.s.label+"».","ok"); return;}
  if(p.s.kind==="hook"){setStatus("The hook stays — trim it with Q / W, or remove the whole row with ✕.","err");return;}
  reSnap(); rowItemDel(h,p.s.slot);   // ☰ v3: the part leaves this row (its trims go with it)
  rowEd.sel=null; rowEd.t=p.t0; reChanged(true); setStatus("«"+p.s.label+"» is out of this row (the others keep it).","ok");}
function reJump(dir){if(!rowEd)return; const pts=[0].concat(reJoins(),[rowEd.Q.T]), t=rowEd.t;
  const n=dir>0?pts.find(x=>x>t+1e-3):pts.slice().reverse().find(x=>x<t-1e-3); if(n!=null){rePlay(false); reSeek(n);}}
function rePlayJoin(){if(!rowEd)return; const j=reJoins().find(x=>x>rowEd.t+0.05)||reJoins()[0]; if(j==null){setStatus("This row has one piece — no joins yet.","err");return;}
  rePlay(false); reSeek(Math.max(0,j-1.5)); rowEd.stopAt=Math.min(rowEd.Q.T,j+1.5); rePlay(true);}
function reRowStep(d){if(!rowEd)return; const i=hooks.indexOf(rowEd.h), n=hooks[i+d]; if(n)reOpen(n);}
// 🧲 Magnets (2.2.13, S toggles): a dragged piece edge sticks to the frame under the playhead, to the
// scene cuts of that clip (⧉ Detect cuts) and to the file's own start / end; the scrubbed playhead sticks
// to the joins. A yellow line shows what it caught. Within 8 px on screen.
let reMagnet=(()=>{try{return localStorage.getItem("cs_reMag")!=="0";}catch(_){return true;}})();
function reMagToggle(v){reMagnet=v==null?!reMagnet:!!v; try{localStorage.setItem("cs_reMag",reMagnet?"1":"0");}catch(_){} const b=$("reMag"); if(b)b.classList.toggle("on",reMagnet);
  setStatus("🧲 Magnets "+(reMagnet?"on — edges stick to the playhead, scene cuts and joins (S)":"off (S)"),"");}
function reCutsOf(s){const nm=s.kind==="hook"?(rowEd.h.clip||rowEd.h.name):(s.key.indexOf(SESSION_PREFIX)>=0?s.key.split(SESSION_PREFIX)[1]:null);
  const h=nm?hooks.find(x=>(x.clip||x.name)===nm):null; return rlMarks(h);}
function reGuide(t){const L=$("reLane"); if(!L)return; let g=$("reSnapG"); if(t==null){if(g)g.style.display="none";return;}
  if(!g){g=document.createElement("i"); g.id="reSnapG"; g.className="resnapg"; L.appendChild(g);} g.style.display="block"; g.style.left=(t/(rowEd.Q.T||1)*100)+"%"; g.dataset.t=rlWhat(t);}
function reWire(){const L=$("reLane"); if(!L||L._wired)return; L._wired=true;
  L.addEventListener("pointerdown",ev=>{if(!rowEd||ev.button!==0||!rowEd.Q.seq.length)return; ev.preventDefault(); rePlay(false);
    const r=L.getBoundingClientRect(), T=rowEd.Q.T||1, tAt=x=>Math.max(0,Math.min(T,(x-r.left)/r.width*T));
    const hd=ev.target.closest(".hd"), pc=ev.target.closest(".repc");
    if(hd&&pc){const p=rowEd.Q.seq[+pc.dataset.k], s=p.s, isL=hd.classList.contains("l"), ri=p.ri, fr=1/RE_FPS;
      const rs0=reRanges(rowEd.h,s).map(x=>x.slice()), lo=ri>0?rs0[ri-1][1]:0, hi=ri<rs0.length-1?rs0[ri+1][0]:(s.dur||rs0[ri][1]);
      const v0=isL?rs0[ri][0]:rs0[ri][1], pps=r.width/T, x0=ev.clientX; reSnap(); rowEd._drag=true; rowEd.sel={key:s.key,ri};
      const tc=rowEd.t, inP=tc>p.t0+1e-3&&tc<p.t0+p.len-1e-3, cand=[0,s.dur||null,inP?p.in+(tc-p.t0)*p.sp:null].concat(reCutsOf(s)).filter(x=>x!=null&&isFinite(x));
      const mv=e2=>{let v=Math.round((v0+(e2.clientX-x0)/pps*p.sp)*RE_FPS)/RE_FPS, snapped=false;
        if(reMagnet&&!e2.altKey){let best=null,bd=8*p.sp/pps; cand.forEach(c=>{const d=Math.abs(c-v); if(d<bd){bd=d;best=c;}}); if(best!=null){v=Math.round(best*RE_FPS)/RE_FPS; snapped=true;}}
        v=isL?Math.max(lo,Math.min(rs0[ri][1]-fr,v)):Math.min(hi,Math.max(rs0[ri][0]+fr,v));
        const nr=rs0.map(x=>x.slice()); nr[ri][isL?0:1]=v; reSetRanges(rowEd.h,s,nr); rowEd.Q=reSeq(rowEd.h); reLane();
        const q=rowEd.Q.seq.find(z=>z.s.key===s.key&&z.ri===ri); if(q){reSeek(isL?q.t0:q.t0+q.len-fr/q.sp); reGuide(snapped?(isL?q.t0:q.t0+q.len):null);}};
      const up=()=>{document.removeEventListener("pointermove",mv); document.removeEventListener("pointerup",up); rowEd._drag=false; reGuide(null); renderBatchStage();};
      document.addEventListener("pointermove",mv); document.addEventListener("pointerup",up); return;}
    if(pc){   // ⇄ a piece: click = playhead here, drag = move the part (any part — ☰ v3: free order)
      const p=rowEd.Q.seq[+pc.dataset.k], slot=p.s.slot, x0=ev.clientX; rowEd.sel={key:p.s.key,ri:p.ri}; L.querySelectorAll(".repc").forEach(e=>e.classList.toggle("sel",e===pc)); reSeek(tAt(ev.clientX));
      let on=false, to=null, mark=null; const sib=[...L.querySelectorAll(".repc")].filter(e=>e!==pc);
      const slotOf=e=>rowEd.Q.seq[+e.dataset.k].s.slot;
      const mv=e2=>{const dx=e2.clientX-x0; if(!on&&Math.abs(dx)<8)return; if(!on){on=true; pc.classList.add("rdrag"); mark=document.createElement("i"); mark.className="rins"; L.appendChild(mark);}
        L.querySelectorAll(".repc").forEach(e=>{if(rowEd.Q.seq[+e.dataset.k].s.key===p.s.key)e.style.transform="translateX("+dx+"px)";});
        const slots=[...new Set(sib.map(slotOf))].filter(x=>x!==slot); to=0;
        slots.forEach(sl=>{const els=sib.filter(e=>slotOf(e)===sl), a=Math.min(...els.map(e=>e.getBoundingClientRect().left)), b2=Math.max(...els.map(e=>e.getBoundingClientRect().right)); if(e2.clientX>(a+b2)/2)to++;});
        const order=[...new Set([...L.querySelectorAll(".repc")].map(slotOf))], rest=order.filter(x=>x!==slot), lr=L.getBoundingClientRect();
        const refSlot=rest[to], els=sib.filter(e=>slotOf(e)===(refSlot!=null?refSlot:rest[rest.length-1]));
        if(els.length){const xx=refSlot!=null?Math.min(...els.map(e=>e.getBoundingClientRect().left)):Math.max(...els.map(e=>e.getBoundingClientRect().right)); mark.style.left=(xx-lr.left-2)+"px";}};
      const up=()=>{document.removeEventListener("pointermove",mv); document.removeEventListener("pointerup",up); if(!on)return; if(mark)mark.remove(); L.querySelectorAll(".repc").forEach(e=>{e.style.transform="";}); pc.classList.remove("rdrag");
        asmSnap(); const s0=rowSeqOwn(rowEd.h), shown=[...new Set(rowEd.Q.seq.map(z=>z.s.slot))], others=shown.filter(x=>x!==slot), rawAfter=s0.map((_,j)=>j).filter(j=>j!==slot);
        const toRaw=to>=others.length?rawAfter.length:rawAfter.indexOf(others[to]);
        if(rowItemMove(rowEd.h,slot,toRaw)){rowEd.sel=null; reChanged(true); setStatus("⇄ Moved to place "+(to+1)+". ⌘Z to undo.","ok");} else {asmU.pop(); reLane();}};
      document.addEventListener("pointermove",mv); document.addEventListener("pointerup",up); return;}
    if(pc){const p=rowEd.Q.seq[+pc.dataset.k]; rowEd.sel={key:p.s.key,ri:p.ri}; L.querySelectorAll(".repc").forEach(e=>e.classList.toggle("sel",e===pc));}
    else {rowEd.sel=null; L.querySelectorAll(".repc.sel").forEach(e=>e.classList.remove("sel"));}
    const sn=x=>{let t=tAt(x); if(reMagnet){const pts=[0,rowEd.Q.T].concat(reJoins()), d=8/r.width*T; let best=null,bd=d; pts.forEach(q=>{const dd=Math.abs(q-t); if(dd<bd){bd=dd;best=q;}}); if(best!=null){reGuide(best); return best;}} reGuide(null); return t;};
    reSeek(sn(ev.clientX));
    const mv=e2=>reSeek(sn(e2.clientX)), up=()=>{reGuide(null); document.removeEventListener("pointermove",mv); document.removeEventListener("pointerup",up);};
    document.addEventListener("pointermove",mv); document.addEventListener("pointerup",up);});
  $("rePlay").onclick=()=>rePlay(); $("rePrevJ").onclick=()=>reJump(-1); $("reNextJ").onclick=()=>reJump(1); 
  $("reUndo").onclick=()=>asmUndo(false); $("reClose").onclick=reClose;
  $("reMag").onclick=()=>reMagToggle(); $("reMag").classList.toggle("on",reMagnet);
  $("reSplitB").onclick=reSplit; $("reQ").onclick=()=>reTrimSide(true); $("reW").onclick=()=>reTrimSide(false);
  let t0=0, tap=0;   // two clicks also start and stop the playing: the moment before the first one is what he was looking at
  $("rowEdPrev").onclick=()=>{if(performance.now()-tap>450)t0=rowEd?rowEd.t:0; tap=performance.now(); rePlay();};
  $("rowEdPrev").ondblclick=()=>{if(!rowEd||!rowEd.Q.seq.length)return; rePlay(false); const p=rowEd.Q.seq[reAt(t0)], h=p.s.kind==="hook"?rowEd.h:p.s.hb?hooks.find(x=>(x.clip||x.name)===sessionRefName(p.s.ref)):null; if(!h){reSeek(t0); setStatus("This moment is «"+rqEsc(p.s.label)+"» from the Library: it has no captions of ours, its cut is here on the timeline.","err"); return;} rpEdit(h,null,p.in+(t0-p.t0)*p.sp);};
  L.addEventListener("contextmenu",ev=>{if(!rowEd)return; const pc=ev.target.closest(".repc"); if(!pc)return; ev.preventDefault(); const p=rowEd.Q.seq[+pc.dataset.k]; rowEd.sel={key:p.s.key,ri:p.ri};
    L.querySelectorAll(".repc").forEach(e=>e.classList.toggle("sel",e===pc)); reMenu(ev,p);});}
document.addEventListener("keydown",e=>{if(currentMode!=="asm")return;
  const t=e.target; if(t&&(t.isContentEditable||t.tagName==="TEXTAREA"||t.tagName==="SELECT"||(t.tagName==="INPUT"&&!/^(checkbox|radio|range|button|submit|color|file)$/i.test(t.type||""))))return;
  if(t&&t.type==="range"&&t.closest("#rowPanel"))return;   // arrows on the panel's slider move the slider
  if($("ctxm")||document.querySelector(".tpop"))return;
  const c=e.code, mod=e.metaKey||e.ctrlKey; let ok=true;
  if(mod&&c==="KeyZ"&&!e.altKey){e.preventDefault(); e.stopPropagation(); if(!e.repeat)asmUndo(e.shiftKey); return;}
  if(!rowEd)return;
  if(mod)return;
  else if(c==="Space"){if(e.repeat){e.preventDefault();return;} rePlay();}
  else if(c==="ArrowLeft"||c==="ArrowRight"){rePlay(false); reSeek(Math.round(rowEd.t*RE_FPS)/RE_FPS+(c==="ArrowLeft"?-1:1)*(e.shiftKey?10:1)/RE_FPS);}
  else if((c==="ArrowUp"||c==="ArrowDown")&&!e.altKey)drOn()?drStep(c==="ArrowUp"?-1:1):reRowStep(c==="ArrowUp"?-1:1);
  else if(c==="ArrowUp"||c==="ArrowDown")reJump(c==="ArrowUp"?-1:1);
  else if(c==="KeyJ")rePlayJoin(); else if(c==="KeyC")reSplit(); else if(c==="KeyQ")reTrimSide(true); else if(c==="KeyW")reTrimSide(false); else if(c==="KeyS")reMagToggle();
  else if(c==="Delete"||c==="Backspace")reDelete();
  else if(c==="Escape"){if(!drOn())reClose(); else if(rowSel.size||rp.only)rowSelSet([]);}
  else ok=false;
  if(ok){e.preventDefault(); e.stopPropagation();}},true);
// the name of a clip without its language: Hook_1_EN = Hook_1_ES (▤ Pack stacks them)
function hookStem(x){return String(x.clip||x.name||"").replace(/\.[^.]+$/,"").replace(/^dub_/i,"").replace(/_(en|es|fr|de|it|pt|pl|tr|ja|ko|zh|nl|sv|uk)(?=_|$)/ig,"_").replace(/_(dub|vo)$/i,"").toLowerCase();}
let asmView=(()=>{try{const v=localStorage.getItem("cs_asmView")||"pack"; return v==="macro"?"pack":v==="matrix"?"render":v;}catch(_){return "pack";}})();   // Matrix became ▣ Render in 2.13
function asmViewSet(v){rpFlush(); rp.live=null; rp.only=null; if(tb.hand)tbHand(null); asmView=v; try{localStorage.setItem("cs_asmView",v);}catch(_){} renderBatchStage();}
// 2.12.1: the tabs are ONE element over the board, in the middle of the window: they don't move when you switch, with or without the panel
const asmViewToggle=()=>"<div class='asmview'></div>";   // the empty place under them
function asmTabs(){let T=$("asmTabs"); if(!T){T=document.createElement("div"); T.id="asmTabs"; document.body.appendChild(T); T.addEventListener("click",e=>{const v=e.target.closest("[data-av]"); if(v&&v.dataset.av!==asmView)asmViewSet(v.dataset.av);});} T.style.display=hooks.length?"":"none";
  rqSet(T,[["rows","◎ Micro","One creative at a time, large: its timeline, captions, music and cuts"],["pack","▤ Macro","The table: the whole pack at once. Take a body, a packshot, music or a look and put it on one creative or on many"],["render","▣ Render","Every video of the pack: its parts, name, state and file. Render, download, send"]].map(([v,t,h])=>"<button type='button' data-av='"+v+"' class='"+(asmView===v?"on":"")+"' title='"+h+"'>"+t+"</button>").join("")+(asmView==="rows"?drSwitch():""));}
function renderBatchStage(){
  const el=$("batchStage");if(!el)return; if(currentMode==="asm")tbFollow(); asmTabs();
  if(rowEd&&(asmView!=="rows"||currentMode!=="asm"))setTimeout(reClose,0);
  el.classList.toggle("drum",drOn()); el.classList.toggle("table",tbOn()); updateBuildBtn(); if(!(hooks.length&&asmView!=="render"))rowSelPaint();   // the selection bar belongs to ☰ Rows
  if(hooks.length&&asmView==="rows"){renderRowsStage(el); return;}
  if(hooks.length&&asmView==="pack"){renderTableStage(el); return;}
  if(!hooks.length){
    el.innerHTML="<div style='height:100%;display:flex;align-items:center;justify-content:center;color:var(--muted);text-align:center;font-size:14px;line-height:1.8'><div><div style='font-size:30px;margin-bottom:10px'>🎬</div>No hooks yet.<br>Make them in <b>Edit clip</b> — or add ready hook files here,<br>then put bodies and packshots on them in <b>Macro</b> and hit <b>Render</b>.<div style=\'margin-top:14px\'><button type=\'button\' class=\'primary\' id=\'emptyAddHook\'>＋ Add hook files</button></div></div></div>";
    {const eb=$("emptyAddHook"); if(eb)eb.onclick=ev=>{ev.stopPropagation();$("batchFiles").click();};}
    return;
  }
  const shown=tbCards().flatMap(c=>c.mem), hasFinals=shown.some(h=>batchFinals[clipKey(h)]), act=h=>{const j=rqJob(h); return !!(j&&rqActive(j));}, old=h=>{const f=batchFinals[clipKey(h)]; return !!(f&&f.sig&&f.sig!==rqSigNow(h));};
  const todo=shown.filter(h=>!act(h)&&(!batchFinals[clipKey(h)]||old(h))), nOld=shown.filter(old).length, SG=new Map(shown.map(h=>[h,chronoSegs(h)])), tot=h=>SG.get(h).reduce((a,x)=>a+(x.d||0),0), mx=Math.max(1,...shown.map(tot)), mxW=Math.max(1,...shown.map(h=>+(batchFinals[clipKey(h)]||{}).secs||0)), ft=x=>x<60?x.toFixed(1)+"s":Math.floor(x/60)+":"+String(Math.round(x%60)).padStart(2,"0");
  // one line per video: number, frame, name, parts to scale, state, file
  let html=asmViewToggle()+"<div class='fn'><div class='fnh'><b>"+shown.length+" video"+(shown.length>1?"s":"")+"</b><span>"+rqDone()+" ready"+(nOld?" · <i>"+nOld+" changed since</i>":"")+"</span></div>"
    +shown.map(h=>{const i=hooks.indexOf(h), f=batchFinals[clipKey(h)], m=rowMusic(h), S=SG.get(h), t=(h.words&&h.words.length&&h.words[0].start!=null)?Math.max(0.1,+h.words[0].start+0.2):1.0, up=tbUp(h); rqSigNow(h);
      return "<div class='fnr"+(up?" kid":"")+"'><span class='fnn'>"+tbNo(h)+"</span>"+(hookThumb(h)?"<img src='"+hookThumbCap(h)+"' alt='' data-fop='"+i+"' title='Open it in Micro'>":"<img alt=''>")
        +"<span class='rlang' style='background:"+langColor(h.lang)+"'>"+rqEsc((h.lang||"?").toUpperCase())+"</span><div class='fnm'>"+"<input type='text' data-on='"+i+"' value='"+rqEsc(f&&creativeNames[f.file]?creativeNames[f.file]:deliverName(h))+"' title='The creative’s name: the file in the archive and in Finished Work. Without captions it ends in _nSub by itself' spellcheck='false'>"
        +"<div class='fnb' style='width:"+Math.max(18,tot(h)/mx*100).toFixed(1)+"%'>"+S.map(x=>"<i class='"+x.k+(x.miss?" miss":"")+"' style='flex:"+(x.d||mx*0.05).toFixed(2)+" 1 0' title='"+rqEsc(x.t)+(x.miss?" · not in the Library":x.d?" · "+ft(x.d):"")+"'>"+rqEsc(x.t)+"</i>").join("")+"</div>"+opRowHTML(f,mxW)+"</div>"
        +"<span class='fnt'>"+(S.some(x=>x.d==null)?"≈":"")+ft(tot(h))+(m?" ♪":"")+"</span><span class='rqbox' data-rqb='"+i+"'>"+rqRowHTML(h,i)+"</span>"
        +(f?"<button type='button' class='posterOne' data-file='"+rqEsc(f.file)+"' data-t='"+t+"' title='Preview image (PNG)'>🖼</button>":"<button type='button' class='posterOne' style='visibility:hidden'>🖼</button>")+"<button type='button' class='ghost fnx' data-fx='"+i+"' title='Remove it from the pack'>✕</button></div>";}).join("")+"</div>";
  if(musicTracks.length)html+="<div style='margin:16px auto 0;max-width:620px;padding:9px 12px;border-radius:8px;background:var(--panel2);font-size:12px;text-align:center;color:var(--muted)'>🎵 "+musicTracks.length+" music"+(musicTracks.length>1?" tracks":" track")+" · settings in panel <b>Audio</b> on the left</div>";
  const n=shown.length;
  html+="<div class='asmproj'><button type='button' id='asmSave' title='Save this project (⌘S) — Projects → it is there, with the board'>💾 Save project</button>"
    +"<button type='button' id='asmPkg' title='One .assembler.zip for another Assembler: the project, the clean hooks and the bodies / packshots on the board (in the hooks’ languages). Drop it on Assembler to open. No rendered videos — re-render in a couple of minutes.'>📦 Save as package</button></div>";
  html+="<div class='fna'><button id='boardBuild' class='primary' style='padding:15px 44px;font-size:17px;font-weight:700;letter-spacing:.3px'>🎬 Render all "+n+"</button>"+(todo.length&&todo.length<n?"<button type='button' id='renderNew' style='padding:14px 20px;font-size:14px' title='Skips the videos that are ready and haven’t changed'>⟳ Only new and changed · "+todo.length+"</button>":"")+rqCtlHTML()

    // Re-run the SAME session after tweaking something upstream: clearing the results unlocks
    // the board (hooks/bodies/titles stay put) instead of forcing a fresh session.
    +(hasFinals?"<button id='clearFinals' title='Clear the last render’s results — hooks, body and settings stay. You can go fix captions/trim and assemble again.' style='padding:14px 20px;font-size:14px'>↺ New run</button>":"")
    +(hasFinals?"<button id='dlAllBtn' class='primary' style='padding:14px 24px;font-size:15px'>⬇ Download "+(rq.active?shown.filter(h=>batchFinals[clipKey(h)]).length+" ready":"all")+"</button>":"")
    +(hasFinals?"<button id='deliverBtn' style='padding:14px 24px;font-size:15px;background:var(--ok);color:#0d0e12;border:none;font-weight:600' title='Copy finished videos to the shared Finished Work folder on Google Drive'>🚀 Send to Finished Work</button>":"")+"</div>"
    +(hasFinals?"<div style='text-align:center;font-size:11px;color:var(--muted);margin-top:6px'>video + PNG preview + .srt in one archive · or 🖼 next to each video for a single image</div>":"");
  html+="<div id='opBox'>"+opBreakdownHTML()+"</div>";   // ⏱ time board — at the BOTTOM of the board, one card per operation
  el.innerHTML=html;
  el.querySelectorAll("[data-on]").forEach(x=>{const h=hooks[+x.dataset.on]; if(!h)return;   /* 2.22.17: the name of the creative, before and after the render */
    x.oninput=()=>{const v=x.value.trim().replace(/_nSub$/i,""), f=batchFinals[clipKey(h)]; if(v&&v!==clipKey(h))h.outName=v; else delete h.outName; if(f)delete creativeNames[f.file]; if(typeof saveProjectSoon==="function")saveProjectSoon();};
    x.onchange=()=>{x.value=deliverName(h);}; x.onkeydown=e=>{if(e.key==="Enter")x.blur();};});
  el.querySelectorAll("[data-fx]").forEach(x=>x.onclick=()=>tbRemove([hooks[+x.dataset.fx]]));
  el.querySelectorAll("[data-fop]").forEach(x=>x.onclick=()=>tbOpen(hooks[+x.dataset.fop]));
  if($("renderNew"))$("renderNew").onclick=()=>runBatch(todo);
  function dlBlob(blob,name){const u=URL.createObjectURL(blob);const a=document.createElement("a");a.href=u;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(u),4000);}
  // single poster PNG next to each final
  el.querySelectorAll(".posterOne").forEach(b=>b.onclick=async()=>{
    if(!fileId)return;b.disabled=true;const old=b.textContent;b.textContent="…";
    try{const nm=creativeName(b.dataset.file);
      const r=await fetch(API+"/api/poster_one",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({file_id:fileId,file:b.dataset.file,t:+b.dataset.t,name:nm})});
      if(!r.ok)throw new Error((await r.json()).detail||"failed");
      dlBlob(await r.blob(),nm+".png");setStatus("PNG preview downloaded.","ok");
    }catch(e){setStatus("Preview error: "+e.message,"err");}b.disabled=false;b.textContent=old;});
  // download everything: videos + auto-generated posters, one archive
  if($("dlAllBtn"))$("dlAllBtn").onclick=async()=>{
    if(!fileId){setStatus("Render first.","err");return;}
    setStatus("Preparing .srt for the archive…","",true);busyStart("Export…");
    // one .srt per creative, built from the SAME layout engine as the burned-in captions
    const shots=[];
    for(const h of shown){
      const f=batchFinals[clipKey(h)];if(!f)continue;
      const t=(h.words&&h.words.length&&h.words[0].start!=null)?Math.max(0.1,+h.words[0].start+0.2):1.0;
      const shot={file:f.file,t,name:creativeName(f.file)};
      if(h.words&&h.words.length&&h.style){
        try{const r=await fetch(API+"/api/srt",{method:"POST",headers:{"Content-Type":"application/json"},
            body:JSON.stringify({words:h.words,regions:h.regions||null,base_style:h.style,
              cuts:h.cuts||null,lang:h.lang||"en",trim:h.trim||null,
              cap_in:(h.cap_in!=null?h.cap_in:null),cap_out:(h.cap_out!=null?h.cap_out:null),
              match_case:false})});
          if(r.ok){const d=await r.json();if(d.srt)shot.srt=d.srt;}
        }catch(e){/* no subtitles for this one → the video still goes in */}
      }
      shots.push(shot);
    }
    setStatus("Packing video + preview + .srt…","",true);
    try{const r=await fetch(API+"/api/export_all",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({file_id:fileId,shots})});
      if(!r.ok)throw new Error((await r.json()).detail||"failed");
      dlBlob(await r.blob(),"Assembler_export.zip");busyDone("Done");setStatus("Downloaded: video + PNG preview + .srt.","ok");
    }catch(e){setStatus("Export error: "+e.message,"err");busyStop();}
  };
  // deliver finished videos straight into the shared "Finished Work" Drive folder
  if($("deliverBtn"))$("deliverBtn").onclick=async()=>{
    if(!fileId){setStatus("Render first.","err");return;}
    const shots=shown.map(h=>{const f=batchFinals[clipKey(h)];if(!f)return null;
      return {file:f.file,name:creativeName(f.file)};}).filter(Boolean);
    if(!shots.length){setStatus("No finished videos to deliver.","err");return;}
    setStatus("Sending to Finished Work…","",true);busyStart("Delivering to Finished Work…");
    try{const r=await fetch(API+"/api/deliver_finished",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({file_id:fileId,shots})});
      const d=await r.json();if(!r.ok)throw new Error(d.detail||"failed");
      busyDone("Delivered");chime("render");
      setStatus("🚀 Delivered "+d.delivered+" video(s) in Finished Work (Google Drive will upload within a minute).","ok");
    }catch(e){setStatus("Delivery failed: "+e.message+" — check that the Finished Work folder syncs in Google Drive (or set it in ⚙ settings).","err");busyStop();}
  };
  if($("asmSave"))$("asmSave").onclick=()=>projSave(true);
  if($("asmPkg"))$("asmPkg").onclick=()=>projPackage(fileId,true);
  const bb=el.querySelector("#boardBuild");if(bb)bb.onclick=()=>$("batchAssembleBtn").click();
  const cf=el.querySelector("#clearFinals");
  if(cf)cf.onclick=()=>{
    if(!confirm("Clear the last run’s results?\n\nFinished files stay on disk (and in the session folder), they just disappear from the board. Hooks, body, captions and titles are unchanged."))return;
    lastRunStats=null;creativeNames={};
    rqCall("/clear",{file_id:fileId}).then(rqApply).catch(()=>{});   // the queue forgets the finished jobs (batchFinals comes from it)
    batchFinals={}; renderBatchStage();
    setStatus("The board is ready for a new run — go back to EDIT, fix things and assemble again.","ok");};
  if(typeof renderTrackList==="function")renderTrackList();   // keep per-track "Start at" options in sync with segments
}


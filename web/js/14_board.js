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
function chronoHTML(shown){
  if(!shown||!shown.length)return "";
  const segOf=h=>{const out=[]; let hd=chronoDur("session",h.clip); if(hd!=null&&h.trim&&h.trim.length===2&&+h.trim[1]>+h.trim[0])hd=Math.min(hd,+h.trim[1]-+h.trim[0]);
    const libD=(base,type)=>{const it=libItemFor(base,(h.lang||"en").toLowerCase(),type)||libItemFor(base,"en",type); return it?chronoDur("library",it.id):null;};
    let nb=0; rowSeq(h).forEach(it=>{if(it.ref==="self")out.push({k:"hook",d:hd});
      else if(it.role==="pack")out.push({k:"pack",d:libD(it.ref,"packshot")});
      else out.push({k:"body",n:++nb,d:isSessionRef(it.ref)?chronoDur("session",sessionRefName(it.ref)):libD(it.ref,"body")});});
    return out;};
  const rows=shown.map(h=>({h,segs:segOf(h),sel:window._hSel&&window._hSel.has(h.clip)}));
  {const S=shown.filter(h=>window._hSel&&window._hSel.has(h.clip)); if(S.length>=2){const segs=[]; S.forEach(h=>{const g=segOf(h); segs.push(g[0]);}); segOf(S[0]).slice(1).forEach(x=>segs.push(x));
    rows.push({h:{name:"🔗 "+S.length+" selected, merged",clip:""},segs,merged:true});}}
  const tot=r=>r.segs.reduce((a,x)=>a+(x.d||0),0), maxT=Math.max(1,...rows.map(tot));
  const COL={hook:"var(--ok)",body:"var(--accent2)",pack:"#a78bfa"}, f=x=>x==null?"…":(x<60?x.toFixed(1)+"s":Math.floor(x/60)+":"+String((x%60).toFixed(1)).padStart(4,"0"));
  const esc=t=>String(t||"").replace(/&/g,"&amp;").replace(/</g,"&lt;");
  return "<div class='chrono'><div class='chrono-h'>⏱ Planned running time <span>hook · body · packshot, to scale</span></div>"
    +rows.map(r=>{const T=tot(r), miss=r.segs.some(x=>x.d==null);
      return "<div class='chrono-r"+(r.sel?" csel":"")+(r.merged?" cmerge":"")+"'><span class='chrono-n' title='"+esc(r.h.name)+"'>"+esc(String(r.h.name||"").replace(/\.mp4$/i,""))+"</span><div class='chrono-bar'>"
        +r.segs.map(x=>"<i style='flex:0 0 "+((x.d||maxT*0.04)/maxT*100).toFixed(2)+"%;background:"+COL[x.k]+(x.d==null?";opacity:.35":"")+"' title='"+(x.k==="hook"?"Hook":x.k==="pack"?"Packshot":"Body "+x.n)+" · "+f(x.d)+"'>"+(x.d!=null&&x.d/maxT>0.07?f(x.d):"")+"</i>").join("")
        +"</div><b class='chrono-t'>"+(miss?"≈ ":"")+f(T)+"</b></div>";}).join("")+"</div>";
}
function addTile(kind,compact){
  if(compact)return "<div data-add='"+kind+"' title='Add a body segment (time runs to the right)' style='cursor:pointer;height:100%;min-height:96px;display:flex;align-items:center;justify-content:center;border-radius:10px;border:1px dashed var(--line);font-size:18px;color:var(--muted)'>＋</div>";
  return "<div data-add='"+kind+"' style='cursor:pointer;padding:11px;border-radius:10px;border:1px dashed var(--line);text-align:center;font-size:12px;color:var(--muted)'>＋ "+(kind==='hook'?'add hook':'add body part')+"</div>";}
function pickTile(kind,base,slot,removable){
  const sess=isSessionRef(base);
  const label=sess?sessionRefName(base):base;
  const th=(base&&!sess)?libThumbURL(base,kind):null;
  const vert=(DIMS[ratio]||[1080,1920])[1]>=(DIMS[ratio]||[1080,1920])[0];
  const rm=removable?"<span data-rmbody='"+slot+"' title='remove' style='position:absolute;top:6px;right:9px;color:var(--muted);cursor:pointer;font-size:13px;z-index:2'>✕</span>":"";
  const num=(kind==='body')?"<span style='position:absolute;top:8px;left:9px;min-width:20px;height:20px;padding:0 5px;border-radius:10px;background:var(--accent2);color:#fff;font-size:11px;font-weight:700;display:flex;align-items:center;justify-content:center;z-index:2'>"+(slot+1)+"</span>":"";
  const inner=base
    ?((th?"<img src='"+th+"' style='"+fmtBox(vert?96:172)+"'>":"<div style='"+fmtBox(vert?96:172)+";display:flex;align-items:center;justify-content:center;color:var(--muted);font-size:11px'>"+(sess?"🎬 clip":"")+"</div>")
      +"<div style='color:var(--muted);margin-top:7px;font-size:12px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap'>"+label+"</div>")
    :"<div style='color:var(--muted);font-size:12px;padding:42px 6px'>+ click to choose</div>";
  return "<div class='picktile' data-pick='"+kind+"' data-slot='"+(slot==null?'':slot)+"' title='click to choose' style='position:relative;cursor:pointer;padding:12px;border-radius:10px;background:var(--panel2);border:"+((kind==='body'&&base)?'2px solid var(--accent2)':'0.5px solid var(--line)')+";text-align:center;font-size:12px'>"+num+rm+inner+"</div>";
}
function closePicker(){const p=$("pickPop");if(p)p.remove();}
function openPicker(kind,anchor,slot,row){
  closePicker();
  const bases=Object.keys(libAssets(kind));
  const rowIt=row&&slot!=null&&slot>=0?rowSeq(row).find(it=>it.idx===slot):null;
  const current=row?(rowIt?rowIt.ref:""):((kind==="body")?(bodyParts[slot]||""):$("packAsset").value);
  const rowPut=(ref,k)=>(rowIt?rowItemSet(row,slot,ref,k):rowItemAdd(row,ref,k));   // ☰ v3: replace this part, or add a new one
  const pop=document.createElement("div");pop.id="pickPop";
  const vert=(DIMS[ratio]||[1080,1920])[1]>=(DIMS[ratio]||[1080,1920])[0];const cw=vert?76:128;
  pop.style.cssText="position:fixed;z-index:200;background:var(--panel);border:1px solid var(--line);border-radius:12px;padding:10px;box-shadow:0 14px 44px rgba(0,0,0,.55);display:grid;grid-template-columns:repeat(3,"+(cw+10)+"px);gap:8px;max-height:360px;overflow:auto";
  const cell=(base)=>{const th=base?libThumbURL(base,kind):null;const d=document.createElement("div");
    d.style.cssText="cursor:pointer;border-radius:8px;border:1.5px solid "+((current===base)?"var(--accent)":"transparent")+";padding:4px;text-align:center";
    d.innerHTML=(th?"<img src='"+th+"' style='"+fmtBox(cw)+"'>":"<div style='"+fmtBox(cw)+";display:flex;align-items:center;justify-content:center;color:var(--muted);font-size:11px'>"+(base?"no preview":"none")+"</div>")+"<div style='font-size:11px;color:var(--muted);margin-top:4px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap'>"+(base||"— none —")+"</div>";
    d.onclick=()=>{ asmSnap(); if(row){ if(!base){if(rowIt)rowItemDel(row,slot);} else rowPut(base,kind); }
      else if(kind==="body")bodyParts[slot]=base; else $("packAsset").value=base;
      closePicker();renderBatchStage(); rpCascade(kind==="body"?"body":"pack",row?[row]:hooks);};return d;};
  pop.appendChild(cell(""));
  bases.forEach(b=>pop.appendChild(cell(b)));
  {const f=document.createElement("button"); f.type="button"; f.className="ghost"; f.textContent="🗂 Full Library…"; f.style.cssText="grid-column:1/-1;order:99;font-size:11px;padding:6px";
    f.onclick=()=>{closePicker(); libDrawer(true);}; pop.appendChild(f);}
  if(kind==="body")hooks.forEach(x=>{if(row&&x===row)return; const ref=SESSION_PREFIX+(x.clip||x.name), th=hookThumb(x), d=document.createElement("div");
    d.style.cssText="cursor:pointer;border-radius:8px;border:1.5px solid "+(current===ref?"var(--accent)":"color-mix(in srgb,var(--ok) 55%,transparent)")+";padding:4px;text-align:center";
    d.title="Hook «"+(x.name||x.clip)+"» as a body part (with its captions, titles and trim)";
    d.innerHTML=(th?"<img src='"+th+"' style='"+fmtBox(cw)+"'>":"<div style='"+fmtBox(cw)+"'></div>")+"<div style='font-size:11px;color:var(--ok);margin-top:4px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap'>▶ "+String(x.name||x.clip).replace(/\.mp4$/i,"")+"</div>";
    d.onclick=()=>{asmSnap(); if(row)rowPut(ref,"body"); else bodyParts[slot]=ref; closePicker(); renderBatchStage(); setStatus("▶ «"+(x.name||x.clip)+"» in "+(row?(row.name||"this row"):"the shared body")+".","ok");};
    pop.appendChild(d);});
  if(kind==="body")bodyEdits.forEach(e=>{if(!bases.includes(e.base))return; const d=cell(e.base); const lb=d.lastElementChild; if(lb){lb.textContent="★ "+e.name; lb.style.color="#2dd4bf";}
    d.style.borderColor="#14b8a6"; d.title=e.name+" — "+e.base+" cut to "+e.cut.map(r=>r[0].toFixed(1)+"–"+r[1].toFixed(1)+(r[2]?" ×"+r[2]:"")).join(", ");
    d.onclick=()=>{asmSnap();
      if(row){const key=rowPut(e.base,"body"); if(key){row.row.cut=row.row.cut||{}; row.row.cut[key]=reClone(e.cut);}}
      else {bodyParts[slot]=e.base; const fk=bodyParts.slice(0,slot).filter(Boolean).length;   // the shared body: every row that follows it gets the cut
        hooks.forEach(x=>{if(x.row&&(Array.isArray(x.row.body)||rowHasSeq(x)))return; x.row=x.row||{}; x.row.cut=x.row.cut||{}; x.row.cut["b"+fk+":"+e.base]=reClone(e.cut);});}
      closePicker(); renderBatchStage(); setStatus("★ «"+e.name+"» → "+(row?(row.name||"row"):"the shared body (every row that follows it)")+".","ok");};
    pop.appendChild(d);});
  document.body.appendChild(pop);
  const r=anchor.getBoundingClientRect();
  pop.style.left=Math.max(8,Math.min(r.left,window.innerWidth-pop.offsetWidth-12))+"px";
  pop.style.top=Math.min(r.bottom+6,window.innerHeight-pop.offsetHeight-12)+"px";
}
document.addEventListener("click",e=>{const p=$("pickPop");if(p&&!p.contains(e.target)&&!e.target.closest("[data-pick]"))closePicker();});

// Board time board: where the last run's time went, per operation. Survives board re-renders and
// is replaced by each new run (the live timer during a run stays as it is).
let lastRunStats=null;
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
    {t:"Other",v:s.other_seconds,c:"#64748b",n:"audio, probing, waiting for a shared clip"},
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
        +(own?"<button type='button' class='ghost' data-rs='"+i+"' title='This row has its own body / packshot. Click = back to the default ones from ▦ Matrix (its own body, packshot and their trims go; the hook trim and music stay). ⌘Z undoes it.'>↺ Use default</button>":"")
        +"<button type='button' class='ghost' data-rdup='"+i+"' title='Duplicate this row — the same hook for another body / packshot / music'>⧉</button>"
        +"<button type='button' class='ropen' data-ro='"+i+"' title='Row editor — preview with a playhead, trims and splits (Space · C · Q · W)'>"+(rowEd&&rowEd.h===h?"▾ open":"▶ Edit row")+"</button>"
        +"<button type='button' class='ghost' data-re='"+i+"' title='Open in Edit'>✎</button>"
        +"<span class='rqbox' data-rqb='"+i+"'>"+rqRowHTML(h,i)+"</span>"   // 2.6.0: status · file · Render / Cancel / Retry (12_queue.js patches it in place)
        +"<button type='button' class='ghost' data-rx='"+i+"' title='Remove this row'>✕</button></div>"
      +(()=>{const hl=hookHeadline(h,h.lang), nw=(h.words&&h.words.length&&!h.capsOff)?h.words.length:0, kin=!!(h.ctrl&&h.ctrl.lyrOn);
          const hi=items.findIndex(it=>it.ref==="self"), before=L.slice(0,Math.max(0,hi)).reduce((a,x)=>a+(x||0),0), after=Math.max(0,tot-before-(hd||3));
          const lead=before>0.05?"<div style='flex:"+before.toFixed(2)+" 1 0'></div>":"", rest="flex:"+Math.max(0.6,after).toFixed(2)+" 1 0";
          const ownT=h.titles!=null&&h.titles!==titles;
          return "<div class='rhint'>"+lead+"<div class='rh1"+(hl?"":" off")+(ownT&&hl?" own":"")+"' data-rhl='"+i+"' style='"+w(hd)+";cursor:pointer' title='Headline of this row. Click = change the text in the panel · right-click = straight to Titles in Edit (size, place, timing)'>"+(hl?"T · "+esc(hl.map(t=>t.text).join(" · ")).slice(0,90):"＋ headline")+"</div><div style='"+rest+"'></div></div>"
            +"<div class='rhint'>"+lead+"<div class='rh2"+(nw?"":" off")+"' data-rh2='"+i+"' style='"+w(hd)+";cursor:pointer' title='Captions of this row. Click = style and ⚡ Kinetic in the panel · right-click = open it in Edit'>"+(nw?(kin?"⚡ Kinetic":"Aa captions")+(h.capCur&&h.capCur!==(h.lang||"en").toLowerCase()?" · "+capLangOf(h):"")+" · "+nw+" words":(st==="burned"||st==="baked"?"captions in the file":"no captions"))+"</div><div style='"+rest+"'></div></div>";})()
      +"<div class='rlane'>"
        +items.map((it,j)=>{const x=srcOf(it), d=L[j], q="data-rq='"+i+":"+it.idx+"'";
          if(it.ref==="self")return "<div class='rblk hook own' "+q+" data-ro='"+i+"' style='"+w(hd)+"' title='This row’s hook — click = open the row editor, drag = move it'>"+(th?"<img src='"+th+"' alt=''>":"")+"<span>hook · "+f(hd)+(cutOn(x)?" ✂":"")+"</span></div>";
          if(it.role==="pack")return "<div class='rblk pack"+(it.dflt&&!ownS?" sh":(it.dflt?" sh":""))+"' "+q+" data-drop='pack' style='"+w(d)+"' title='"+(it.dflt?"Default packshot (set in ▦ Matrix for every row) — click or drop a card to change it for THIS row":"This row’s packshot — click to change, drag to move")+"'><span>"+esc(it.ref)+" · "+f(d)+(cutOn(x)?" ✂":"")+"</span>"+(it.dflt?"<em>whole pack</em>":"")+"<button type='button' class='rbx' data-rdel='"+i+":"+it.idx+"' title='Take it out of this row'>✕</button></div>";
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
  if(newHead)el.querySelector(".asmview").insertAdjacentHTML("beforeend",drSwitch()); rowSelPaint();
  el.querySelectorAll("[data-av]").forEach(b=>b.onclick=()=>asmViewSet(b.dataset.av));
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
  el.querySelectorAll("[data-rx]").forEach(b=>b.onclick=()=>{asmSnap(); {const j=rqJobOn(H(b.dataset.rx)); if(j)rqCancel([j.id]);} hooks.splice(+b.dataset.rx,1); renderHookTiles(); setStatus("Row removed. ⌘Z to undo.","ok");});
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
async function inboxTake(paths){for(const p of paths){try{const r=await fetch(API+"/api/inbox/import",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({file_id:fileId||"",path:p})});
    const d=await r.json(); if(!r.ok)throw new Error(d.detail||"import failed"); fileId=d.file_id; _inboxTook.add(p);
    if(!hooks.some(h=>h.clip===d.name))hooks.push({name:d.name,clip:d.name,lang:langFromName(d.name),src:"added"});}catch(e){setStatus("Inbox: "+e.message,"err");}}
  renderHookTiles(); setStatus("📂 "+paths.length+" clip(s) from the inbox are on the board.","ok");}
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
// ▶ a hook used as a BODY part (hook + hook): the same session-clip reference the Matrix ▸ uses
function hookAsBody(h,where){const ref=SESSION_PREFIX+(h.clip||h.name); asmSnap(); let n=0;
  if(where==="shared"){const k=bodyParts.findIndex(b=>!b); if(k>=0)bodyParts[k]=ref; else bodyParts.push(ref); n=hooks.length;}
  else hooks.forEach(x=>{if(x===h)return; if(rowSeq(x).some(it=>it.ref===ref))return;
    const self=rowSeqOwn(x).findIndex(it=>it.ref==="self"); rowItemAdd(x,ref,"body",self+1);   // ▶ right after this row's own hook (trims follow their parts)
    n++;});
  renderBatchStage(); setStatus("▶ «"+(h.name||h.clip)+"» is a body part "+(where==="shared"?"of the shared body":"in "+n+" other row(s)")+" — after their own hook. ⌘Z to undo.","ok");}
// ↶ Board undo (2.2.4): one history for the whole ☰ Rows board — the editor's cuts AND the board's own
// changes (picker, drop a card, ↺ shared, ✕ row, ⧉ duplicate, music). ⌘Z / ⌘⇧Z anywhere in Assemble.
const asmU=[], asmR=[];
function asmState(){return {hooks:hooks.slice(), rows:hooks.map(h=>JSON.stringify({row:h.row||null,trim:h.trim||null,ci:h.cap_in!=null?h.cap_in:null,co:h.cap_out!=null?h.cap_out:null,words:h.words||null,style:h.style||null,ctrl:h.ctrl||null,titles:h.titles===undefined?"__u":h.titles,titlesOn:h.titlesOn===undefined?"__u":h.titlesOn,regions:h.regions||null,own:!!h.ownStyle})), body:JSON.stringify(bodyParts), pack:$("packAsset")?$("packAsset").value:"", edits:JSON.stringify(bodyEdits)};}
function asmSnap(){asmU.push(asmState()); if(asmU.length>100)asmU.shift(); asmR.length=0;}
function asmApply(st){hooks.splice(0,hooks.length,...st.hooks); st.hooks.forEach((h,i)=>{const o=JSON.parse(st.rows[i]); if(o.row)h.row=o.row; else delete h.row; h.trim=o.trim||null; if("ci" in o&&((h.cap_in!=null?h.cap_in:null)!==o.ci||(h.cap_out!=null?h.cap_out:null)!==o.co)){h.cap_in=o.ci; h.cap_out=o.co; rlCapSync(h);}
    if(o.words)h.words=o.words; else delete h.words; if(o.style)h.style=o.style; else delete h.style; if(o.ctrl)h.ctrl=o.ctrl; else delete h.ctrl;
    if(o.titles==="__u")delete h.titles; else h.titles=o.titles; if(o.titlesOn==="__u")delete h.titlesOn; else h.titlesOn=o.titlesOn;
    if("regions" in o){if(o.regions)h.regions=o.regions; else delete h.regions; if(o.own)h.ownStyle=true; else delete h.ownStyle;}}); hooks.forEach(h=>rowToEdit(h,st.look));   // 2.7: else the autosave writes the undone look back from Edit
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
function reVid(url){let v=rowEd.vids[url]; if(!v){v=document.createElement("video"); v.src=url; v.preload="auto"; v.playsInline=true; v.className="revid"; $("rowEdPrev").appendChild(v); rowEd.vids[url]=v;} return v;}
function reShow(k){const p=rowEd.Q.seq[k]; if(!p)return null; const v=reVid(p.s.url);
  Object.values(rowEd.vids).forEach(x=>{if(x!==v){x.classList.remove("on","ov"); x.style.opacity=""; x.volume=1; if(!x.paused)x.pause();}}); v.classList.add("on"); v.classList.remove("ov"); v.style.opacity=""; v.volume=1; if(v.playbackRate!==p.sp)v.playbackRate=p.sp; rowEd.k=k; return v;}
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
  const D=DIMS[ratio]||[1080,1920], W=540, H=Math.round(W*D[1]/D[0]); if(cv.width!==W||cv.height!==H){cv.width=W; cv.height=H; reCapDraw._wk=null;}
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
function reCTI(){if(!rowEd)return; const T=rowEd.Q.T||1, c=$("reCTI"); if(c)c.style.left=(rowEd.t/T*100)+"%"; reCapDraw(); reTitleDraw();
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
  {const pr=$("rowEdPrev"), a=String(ratio||"9:16").split(":").map(Number); pr.style.aspectRatio=(a[0]||9)+" / "+(a[1]||16);}
  reLane(); reSeek(0); renderBatchStage();   // ← puts the panel right under this row
  void P.offsetHeight; P.classList.add("open","bump");
  if(!drOn())reScrollToRow();}
// the board glides so the opened row sits on top — run while the panel grows (a scroll target past the
// current end of the board would be clipped, so it is re-aimed on every frame of the expansion)
function reScrollToRow(){const st=$("batchStage"); if(!st)return; const y0=st.scrollTop, t0=performance.now(), D=650;
  const step=now=>{const r=document.querySelector(".rrow.act"); if(!r||!rowEd)return; const k=Math.min(1,(now-t0)/D), e=1-Math.pow(1-k,3);
    const target=Math.max(0,r.getBoundingClientRect().top-st.getBoundingClientRect().top+st.scrollTop-14); st.scrollTop=y0+(target-y0)*e; if(k<1)requestAnimationFrame(step);};
  requestAnimationFrame(step);}
function reClose(){if(!rowEd)return; dr.t.set(rowEd.h,rowEd.t); rePlay(false); Object.values(rowEd.vids).forEach(v=>{v.pause(); v.removeAttribute("src"); v.load(); v.remove();}); rowEd=null;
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
  $("rowEdPrev").onclick=()=>rePlay();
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
// ◫ MACRO (2.2.5) — the pack as ONE finished object: every creative a vertical «matchstick», its height = its
// length, coloured sectors = hook · body · packshot (teal = an edited body, green = a hook used as a body).
// Click a stick → its language versions slide out next to it (from the Library / the hooks on the board;
// a hatched sector = that language is missing and the render falls back to EN). Double-click → ☰ Rows with
// that creative open in the editor. It is a VIEW of the same rows — nothing here has its own state.
let macroOpen=new Set(), macroAllLangs=false;
const MACRO_LANGS=["en","es","fr","de","it","pt"];
function hookStem(x){return String(x.clip||x.name||"").replace(/\.[^.]+$/,"").replace(/^dub_/i,"").replace(/_(en|es|fr|de|it|pt|pl|tr|ja|ko|zh|nl|sv|uk)(?=_|$)/ig,"_").replace(/_(dub|vo)$/i,"").toLowerCase();}
function hookInLang(h,L){if((h.lang||"en").toLowerCase()===L)return h;
  const lk=hooks.find(x=>x!==h&&(x.lang||"").toLowerCase()===L&&((h.uid&&x.locOf===h.uid)||(h.locOf&&(x.uid===h.locOf||x.locOf===h.locOf))));   // 🌍 linked (Localize: song / dub / VO)
  if(lk)return lk; const st=hookStem(h); return hooks.find(x=>x!==h&&(x.lang||"").toLowerCase()===L&&hookStem(x)===st)||null;}
function macroIsLoc(h){return !!(h&&h.locOf&&hooks.some(x=>x!==h&&x.uid===h.locOf));}   // shown in its creative's language stack, not as a creative
function libHasLang(base,type,L){return (libAssets(type)[base]||[]).some(it=>(it.lang||"").toLowerCase()===L);}
function macroLangs(){const S=new Set(); hooks.forEach(h=>S.add((h.lang||"en").toLowerCase()));
  hooks.forEach(h=>{rowBody(h).filter(Boolean).forEach(b=>{if(!isSessionRef(b))(libAssets("body")[b]||[]).forEach(it=>it.lang&&S.add(String(it.lang).toLowerCase()));});
    const p=rowPack(h); if(p)(libAssets("packshot")[p]||[]).forEach(it=>it.lang&&S.add(String(it.lang).toLowerCase()));});
  return MACRO_LANGS.filter(l=>S.has(l)).concat([...S].filter(l=>!MACRO_LANGS.includes(l)));}
function macroSectors(h){const Q=reSeq(h); const out=[]; Q.seq.forEach(p=>{const last=out[out.length-1];
    const kind=p.s.kind==="body"?(p.s.hb?"hb":(reRanges(h,p.s).length>1||p.in>0.005||(p.s.dur&&p.out<p.s.dur-0.005)?"ed":"body")):p.s.kind;
    if(last&&last.key===p.s.key)last.len+=p.len; else out.push({key:p.s.key,kind,len:p.len,fade:p.fade||0,s:p.s});});
  return {sec:out,T:Q.T,ok:Q.ok};}
function renderMacroStage(el){
  const esc=t=>String(t==null?"":t).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/'/g,"&#39;");
  const f=x=>x==null?"…":(x<60?x.toFixed(1)+"s":Math.floor(x/60)+":"+String(Math.round(x%60)).padStart(2,"0"));
  const HM=hooks.filter(h=>!macroIsLoc(h)), M=HM.map(h=>({h,...macroSectors(h)})), maxT=Math.max(5,...M.map(m=>m.T||0)), PX=380/maxT, langs=macroLangs();
  const keys=[...new Set(hooks.map(h=>h.jira&&h.jira.key).filter(Boolean))];
  const title=(typeof _projName!=="undefined"&&_projName)||(typeof projDefaultName==="function"?projDefaultName():"Pack");
  const Ts=M.map(m=>m.T).filter(x=>x>0);
  const stick=(m,L,mini)=>{const h=m.h, base=(h.lang||"en").toLowerCase(), hv=L?hookInLang(h,L):h;
    let tops="";
    const secs=m.sec.map((x,j)=>{let miss=false, lab=x.kind==="hook"?"hook":x.kind==="pack"?"packshot":(x.kind==="hb"?"hook as body":x.kind==="ed"?(reEditName(h,x.s)||"edited body"):"body");
      if(L&&L!==base){const b=reBaseOf(x.key); if(x.kind==="hook")miss=!hv; else if(x.kind==="pack")miss=!libHasLang(b,"packshot",L); else if(x.s.hb){const src=hooks.find(y=>(y.clip||y.name)===sessionRefName(b)); miss=!(src&&hookInLang(src,L));} else miss=!libHasLang(b,"body",L);}
      const hpx=Math.max(3,x.len*PX-(x.fade&&j?x.fade*PX:0));
      return "<i class='mk "+x.kind+(miss?" miss":"")+"' style='height:"+hpx.toFixed(1)+"px' title='"+esc(lab)+" · "+f(x.len)+(miss?" · no "+L.toUpperCase()+" version → EN":"")+"'>"+(j===0&&!mini&&hookThumb(hv||h)?"<img src='"+hookThumb(hv||h)+"' alt=''>":"")+"</i>";}).join("");
    return secs;};
  let html=asmViewToggle()+"<div class='mcwrap'><div class='mcpack'>"
    +"<div class='mchead'><b>📦 "+esc(title)+"</b>"+(keys.length?"<span class='mcjira'>"+esc(keys.slice(0,4).join(" · "))+(keys.length>4?" +"+(keys.length-4):"")+"</span>":"")
      +"<span class='mcstat'>"+HM.length+" creative"+(HM.length===1?"":"s")+(hooks.length>HM.length?" + "+(hooks.length-HM.length)+" language version"+(hooks.length-HM.length===1?"":"s"):"")+(Ts.length?" · "+f(Math.min(...Ts))+(Math.max(...Ts)-Math.min(...Ts)>0.05?" – "+f(Math.max(...Ts)):""):"")+" · <i id='mcDone'>"+rqDone()+"</i>/"+HM.length+" rendered</span><span style='flex:1'></span>"
      +"<button type='button' id='mcLangs' class='"+(macroAllLangs?"on":"")+"' title='Show the language versions of every creative'>🌍 Languages · "+langs.map(l=>l.toUpperCase()).join(" ")+"</button>"
      +"<button type='button' id='mcRender' class='primary'>🎬 Render pack</button>"+rqCtlHTML()+"</div>"
    +"<div class='mcboard' style='height:"+(380+118)+"px'>"
      +[10,15,30,60,90,120].filter(s=>s<maxT).map(s=>"<div class='mcgrid' style='top:"+(s*PX+8).toFixed(1)+"px'><span>"+s+"s</span></div>").join("")
      +M.map((m,i)=>{const h=m.h, open=macroAllLangs||macroOpen.has(h), base=(h.lang||"en").toLowerCase(),
        ic=[ (h.trim||reHookCut(h)||(h.row&&h.row.cut))?"✂":"", rowMusic(h)?"♪":"", (h.titles!=null&&h.titles!==titles&&hookHeadline(h,h.lang))?"T":""].filter(Boolean).join(" ");
        return "<div class='mcst"+(open?" open":"")+"' data-mi='"+i+"' style='animation-delay:"+(i*45)+"ms'>"
          +"<div class='mccol'><div class='mcstick' title='"+esc(h.name)+" · "+f(m.T)+" — click: languages · double-click: edit in ☰ Rows'>"+stick(m,null,false)+"</div>"
            +"<div class='mclab'><span class='rlang' style='background:"+langColor(h.lang)+"'>"+(h.lang||"?").toUpperCase()+"</span><b>"+f(m.T)+"</b><em><i class='rqm' data-rqm='"+hooks.indexOf(h)+"'>"+rqMark(h)+"</i> "+ic+"</em></div>"
            +"<div class='mcname'>"+esc(String(h.name||"").replace(/\.mp4$/i,""))+"</div></div>"
          +"<div class='mclangs'>"+langs.filter(L=>L!==base).map(L=>"<div class='mccol mini'><div class='mcstick mini' title='"+L.toUpperCase()+"'>"+stick(m,L,true)+"</div><div class='mclab'><span class='rlang' style='background:"+langColor(L)+"'>"+L.toUpperCase()+"</span></div></div>").join("")+"</div>"
          +"</div>";}).join("")
    +"</div>"
    +"<div class='mclegend'><i class='mk hook'></i>hook <i class='mk body'></i>body <i class='mk ed'></i>edited body <i class='mk hb'></i>hook as body <i class='mk pack'></i>packshot <i class='mk miss'></i>language missing → EN · height = length</div>"
    +"</div></div>";
  el.innerHTML=html;
  el.querySelectorAll("[data-av]").forEach(b=>b.onclick=()=>asmViewSet(b.dataset.av));
  el.querySelectorAll(".mcst").forEach(c=>{const h=M[+c.dataset.mi].h; let tm=null;
    c.querySelector(".mcstick").onclick=()=>{clearTimeout(tm); tm=setTimeout(()=>{if(macroOpen.has(h))macroOpen.delete(h); else macroOpen.add(h); c.classList.toggle("open");},220);};
    c.querySelector(".mcstick").ondblclick=()=>{clearTimeout(tm); asmViewSet("rows"); setTimeout(()=>reOpen(h),60);};});
  if($("mcLangs"))$("mcLangs").onclick=()=>{macroAllLangs=!macroAllLangs; renderBatchStage();};
  if($("mcRender"))$("mcRender").onclick=()=>runBatch(null);
}
let asmView=(()=>{try{return localStorage.getItem("cs_asmView")||"matrix";}catch(_){return "matrix";}})();
function asmViewSet(v){asmView=v; try{localStorage.setItem("cs_asmView",v);}catch(_){} renderBatchStage();}
function asmViewToggle(){return "<div class='asmview'><button type='button' data-av='matrix' class='"+(asmView==="matrix"?"on":"")+"' title='Many hooks × the same body and packshot'>▦ Matrix</button>"
  +"<button type='button' data-av='rows' class='"+(asmView==="rows"?"on":"")+"' title='One row per creative — its own body / packshot when it needs one; build and render the pack in parallel'>☰ Rows</button>"
  +"<button type='button' data-av='macro' class='"+(asmView==="macro"?"on":"")+"' title='The pack as one object — every creative a stick (height = length), its language versions next to it'>◫ Macro</button></div>";}
function renderBatchStage(){
  const el=$("batchStage");if(!el)return;
  if(rowEd&&(asmView!=="rows"||currentMode!=="asm"))setTimeout(reClose,0);
  el.classList.toggle("drum",drOn()); updateBuildBtn(); if(!(hooks.length&&asmView==="rows"))rowSelPaint();   // the selection bar belongs to ☰ Rows
  if(hooks.length&&asmView==="rows"){renderRowsStage(el); return;}
  if(hooks.length&&asmView==="macro"){renderMacroStage(el); return;}
  const col=(title,inner,id,grow)=>"<div "+(id?"id='"+id+"' ":"")+"style='flex:"+(grow||1)+";min-width:0'><div style='font-size:12px;color:var(--muted);text-align:center;margin-bottom:10px'>"+title+"</div><div style='display:flex;flex-direction:column;gap:8px'>"+inner+"</div></div>";
  const arrow="<div style='display:flex;align-items:center;color:var(--muted);font-size:22px;padding:0 4px'>→</div>";
  const tile=(name,lang,suffix)=>"<div style='display:flex;align-items:center;gap:8px;padding:9px 11px;border-radius:8px;background:var(--panel2);border-left:4px solid "+langColor(lang)+";font-size:12px'><span style='background:"+langColor(lang)+";color:#0d0e12;font-weight:700;font-size:10px;padding:2px 6px;border-radius:4px'>"+(lang||"?").toUpperCase()+"</span><span style='flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap'>"+name+"</span>"+(suffix||"")+"</div>";
  if(!hooks.length){
    el.innerHTML="<div style='height:100%;display:flex;align-items:center;justify-content:center;color:var(--muted);text-align:center;font-size:14px;line-height:1.8'><div><div style='font-size:30px;margin-bottom:10px'>🎬</div>No hooks yet.<br>Make them in <b>Edit clip</b> — or add ready hook files here,<br>then pick a body from the Library and hit <b>Render</b>.<div style=\'margin-top:14px\'><button type=\'button\' class=\'primary\' id=\'emptyAddHook\'>＋ Add hook files</button></div></div></div>";
    {const eb=$("emptyAddHook"); if(eb)eb.onclick=ev=>{ev.stopPropagation();$("batchFiles").click();};}
    return;
  }
  const shown=hooks;
  const hasFinals=shown.some(h=>batchFinals[clipKey(h)]);
  // hook tile with a × to remove it right on the board
  const hookTile=(h,i)=>{const st=hookCapState(h), bd=CAP_BADGE[st], th=hookThumb(h), sel=window._hSel.has(h.clip);
    return "<div class='htile"+(sel?" hsel":"")+"' data-hi='"+i+"' title='"+(h.src==="edit"?"from Edit":"added")+(h.mergedFrom?" · merged: "+h.mergedFrom.join(" + ").replace(/'/g,"&#39;"):"")+" · Cmd-click / click the strip to select'>"
      +"<span class='hgrip' draggable='true' data-grip='"+i+"' title='Drag to reorder'>⋮⋮</span>"
      +"<span class='hbar' data-hsel='"+i+"' style='background:"+srcColor(h.src)+"' title='Select (for Merge)'></span>"
      +(th?"<img class='hthumb' loading='lazy' src='"+th+"' alt=''>":"")
      +"<span class='hlang' style='background:"+langColor(h.lang)+"'>"+(h.lang||"?").toUpperCase()+"</span>"
      +"<span class='hname'>"+h.name+"</span>"
      +"<span class='hcap "+bd[1]+"' data-hcap='"+i+"' title='"+bd[2]+"'>"+bd[0]+"</span>"
      +(h._lsFrom?("<span data-lsundo='"+i+"' title='Restore original (before LipSync)' class='hbtn'>↩</span>"):"")
      +"<span data-hedit='"+i+"' title='Open in Edit (captions, trim, cuts…)' class='hbtn'>✎</span>"
      +"<span data-tobody='"+i+"' title='Use as a Body part → (lets you build hook + hook + hook)' class='hbtn' style='color:var(--accent2);font-size:15px;font-weight:700'>▸</span>"
      +"<span data-rm='"+i+"' title='remove' class='hbtn'>✕</span></div>";};
  const hookLegend="<div style='font-size:10px;margin-top:3px'><span style='color:var(--ok)'>●</span> from Edit&nbsp;&nbsp;<span style='color:var(--accent2)'>●</span> added</div>";
  // 🔗 Merge sits right under the hook tiles (2.1.30): all hooks in board order → one long hook clip
  const mergeCapsOn=$("mergeCaps")?$("mergeCaps").checked:true;
  const _nSel=hookSelList().length;
  const mergeRow=shown.length>=2?("<div class='bmerge'><button type='button' id='boardMergeBtn' title='"+(_nSel>=2?"Join the selected hooks in board order into one clip":"Join all hooks in board order into one clip — or Cmd-click / click the colour strip to pick some")+" — the result is added as a new hook'>🔗 "+(_nSel>=2?"Merge "+_nSel+" selected":"Merge all "+shown.length)+" → one clip</button>"+(_nSel?"<button type='button' class='bmsel' id='boardSelClear' title='Clear the selection'>✕ "+_nSel+"</button>":"")
    +"<label title='Burn hook captions into the assembled clip. Turn off to assemble raw video.'><input type='checkbox' id='boardMergeCaps'"+(mergeCapsOn?" checked":"")+"> captions</label></div>"
    +(window._mergeLink?("<div class='bmerge-res'>"+window._mergeLink+"</div>"):"")):"";
  const hookCol=col("Hooks ("+shown.length+")"+hookLegend,shown.map((h,i)=>hookTile(h,i)).join("")+addTile("hook")+mergeRow,null,1.5);
  const packName=$("packAsset").value;
  // TIME goes RIGHT: body parts lay out in a row (Body 1 ▸ Body 2 ▸ …), so the board reads as a
  // timeline. The vertical axis stays what it always was — the list of creatives/variants.
  const colH=(title,inner,grow)=>"<div style='flex:"+(grow||1)+";min-width:0'><div style='font-size:12px;color:var(--muted);text-align:center;margin-bottom:10px'>"+title+"</div><div style='display:flex;flex-direction:row;align-items:stretch;gap:5px'>"+inner+"</div></div>";
  const sep="<div style='display:flex;align-items:center;color:var(--muted);font-size:14px;flex:0 0 auto'>▸</div>";
  const bodyInner=bodyParts.map((bp,i)=>"<div style='flex:1;min-width:0'>"+pickTile("body",bp,i,bodyParts.length>1)+"</div>").join(sep)
    +sep+"<div style='flex:0 0 46px'>"+addTile("body",true)+"</div>";
  const nParts=bodyParts.filter(Boolean).length;
  const cols=[hookCol,arrow,
    colH(nParts>1?("Body parts · time →"):"Body",bodyInner,Math.max(1,nParts*0.85+0.5)),
    arrow,col("Packshot",pickTile("packshot",packName,null,false))];
  if(hasFinals||shown.some(rqJob)){   // 2.6.0: the column is there from the start, files land in it one by one
    const fin=shown.map(h=>{const f=batchFinals[clipKey(h)];
      if(!f)return tile(h.name,h.lang,rqTileHTML(h));
      const t=(h.words&&h.words.length&&h.words[0].start!=null)?Math.max(0.1,+h.words[0].start+0.2):1.0;
      return "<div style='display:flex;align-items:center;gap:6px;padding:7px 9px;border-radius:8px;background:var(--panel2);border-left:4px solid var(--ok);font-size:12px'>"
        +"<span style='background:var(--ok);color:#06210f;font-weight:700;font-size:10px;padding:2px 6px;border-radius:4px'>"+(h.lang||"?").toUpperCase()+"</span>"
        +"<a href='"+API+f.url+"' download='"+f.file+"' title='Upload video' style='flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:var(--ok);text-decoration:none'>⬇ "+f.file+"</a>"+(f.sig&&f.sig!==rqSigNow(h)?"<span class='rqs ch' title='The row was changed after this file was rendered. Re-render to get the changes in'>changed since</span>":"")
        +"<button class='posterOne' data-file='"+f.file+"' data-t='"+t+"' title='Preview image (PNG)' style='border:0;border-radius:6px;background:rgba(255,255,255,.08);color:var(--txt);cursor:pointer;font-size:13px;padding:3px 7px'>🖼</button></div>";}).join("");
    cols.push(arrow,col("✓ Final videos",fin,"finCol"));
  }
  const boardW=Math.min(1520,1000+Math.max(0,bodyParts.length-1)*175);   // more body parts → wider board, not taller
  let html=asmViewToggle()+"<div style='display:flex;gap:8px;align-items:flex-start;justify-content:center;max-width:"+boardW+"px;margin:0 auto'>"+cols.join("")+"</div>";
  html+=chronoHTML(shown);
  setTimeout(()=>{if(typeof libMarkUsed==="function")libMarkUsed();},0);
  if(musicTracks.length)html+="<div style='margin:16px auto 0;max-width:620px;padding:9px 12px;border-radius:8px;background:var(--panel2);border-left:4px solid var(--accent);font-size:12px;text-align:center;color:var(--muted)'>🎵 "+musicTracks.length+" music"+(musicTracks.length>1?" tracks":" track")+" · settings in panel <b>Audio</b> on the left</div>";
  const n=shown.length;
  html+="<div class='asmproj'><button type='button' id='asmSave' title='Save this project (⌘S) — Projects → it is there, with the board'>💾 Save project</button>"
    +"<button type='button' id='asmPkg' title='One .assembler.zip for another Assembler: the project, the clean hooks and the bodies / packshots on the board (in the hooks’ languages). Drop it on Assembler to open. No rendered videos — re-render in a couple of minutes.'>📦 Save as package</button></div>";
  html+="<div style='display:flex;gap:12px;justify-content:center;align-items:center;margin-top:22px'><button id='boardBuild' class='primary' style='padding:15px 44px;font-size:17px;font-weight:700;letter-spacing:.3px'>🎬 Render "+n+" video"+(n>1?"s":"")+"</button>"+rqCtlHTML()

    // Re-run the SAME session after tweaking something upstream: clearing the results unlocks
    // the board (hooks/bodies/titles stay put) instead of forcing a fresh session.
    +(hasFinals?"<button id='clearFinals' title='Clear the last render’s results — hooks, body and settings stay. You can go fix captions/trim and assemble again.' style='padding:14px 20px;font-size:14px'>↺ New run</button>":"")
    +(hasFinals?"<button id='dlAllBtn' class='primary' style='padding:14px 24px;font-size:15px'>⬇ Download "+(rq.active?shown.filter(h=>batchFinals[clipKey(h)]).length+" ready":"all")+"</button>":"")
    +(hasFinals?"<button id='deliverBtn' style='padding:14px 24px;font-size:15px;background:var(--ok);color:#0d0e12;border:none;font-weight:600' title='Copy finished videos to the shared Finished Work folder on Google Drive'>🚀 Send to Finished Work</button>":"")+"</div>"
    +(hasFinals?"<div style='text-align:center;font-size:11px;color:var(--muted);margin-top:6px'>video + PNG preview + .srt in one archive · or 🖼 next to each video for a single image</div>":"");
  if(hasFinals){const finals=shown.map(h=>batchFinals[clipKey(h)]).filter(Boolean);
    html+="<div style='max-width:620px;margin:16px auto 0'>"
      +"<div style='font-size:12px;color:var(--muted);margin-bottom:5px'>📝 Creative names — one line per video (applied to videos and PNGs in the archive):</div>"
      +"<textarea id='nameBox' rows='"+Math.min(Math.max(finals.length,2),8)+"' style='width:100%;font-size:12px;font-family:monospace'>"+finals.map(f=>creativeName(f.file)).join("\n").replace(/</g,"&lt;")+"</textarea></div>";}
  html+="<div id='opBox'>"+opBreakdownHTML()+"</div>";   // ⏱ time board — at the BOTTOM of the board, one card per operation
  el.innerHTML=html;
  el.querySelectorAll('[data-av]').forEach(b=>b.onclick=()=>asmViewSet(b.dataset.av));
  if($("nameBox")){const finals=shown.map(h=>batchFinals[clipKey(h)]).filter(Boolean);
    $("nameBox").oninput=()=>{const ls=$("nameBox").value.split("\n");finals.forEach((f,i)=>{const v=(ls[i]||"").trim();if(v)creativeNames[f.file]=v;else delete creativeNames[f.file];});};}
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
  el.querySelectorAll("[data-rm]").forEach(x=>x.onclick=ev=>{ev.stopPropagation();{const j=rqJobOn(hooks[+x.dataset.rm]); if(j)rqCancel([j.id]);} hooks.splice(+x.dataset.rm,1);renderHookTiles();});
  if($("asmSave"))$("asmSave").onclick=()=>projSave(true);
  if($("asmPkg"))$("asmPkg").onclick=()=>projPackage(fileId,true);
  if($("boardMergeBtn"))$("boardMergeBtn").onclick=ev=>{ev.stopPropagation();mergeHooks();};
  if($("boardMergeCaps"))$("boardMergeCaps").onchange=ev=>{if($("mergeCaps"))$("mergeCaps").checked=ev.target.checked;};
  el.querySelectorAll(".htile").forEach(t=>{const i=+t.dataset.hi;
    t.onclick=ev=>{if(ev.target.closest(".hbtn,.hcap,.hgrip"))return; if(ev.metaKey||ev.ctrlKey||ev.shiftKey||ev.target.closest(".hbar")){const c=hooks[i]&&hooks[i].clip; if(!c)return;
      if(window._hSel.has(c))window._hSel.delete(c); else window._hSel.add(c); renderBatchStage();}};
    t.ondragover=ev=>{if(window._hDrag==null)return; ev.preventDefault(); const r=t.getBoundingClientRect(); t.classList.toggle("dropup",ev.clientY<r.top+r.height/2); t.classList.toggle("dropdn",ev.clientY>=r.top+r.height/2);};
    t.ondragleave=()=>t.classList.remove("dropup","dropdn");
    t.ondrop=ev=>{ev.preventDefault(); const from=window._hDrag; window._hDrag=null; t.classList.remove("dropup","dropdn"); if(from==null||from===i)return;
      const r=t.getBoundingClientRect(); let to=ev.clientY<r.top+r.height/2?i:i+1; const [m]=hooks.splice(from,1); if(from<to)to--; hooks.splice(to,0,m); renderHookTiles();};});
  el.querySelectorAll("[data-grip]").forEach(g=>{g.ondragstart=ev=>{window._hDrag=+g.dataset.grip; ev.dataTransfer.effectAllowed="move"; try{ev.dataTransfer.setData("text/plain","hook");}catch(_){} const t=g.closest(".htile"); if(t)ev.dataTransfer.setDragImage(t,20,20);};
    g.ondragend=()=>{window._hDrag=null; el.querySelectorAll(".htile").forEach(t=>t.classList.remove("dropup","dropdn"));};});
  el.querySelectorAll("[data-hedit]").forEach(x=>x.onclick=ev=>{ev.stopPropagation();openHookInEdit(+x.dataset.hedit);});
  el.querySelectorAll("[data-hcap]").forEach(x=>x.onclick=ev=>{ev.stopPropagation();hookCapMenu(ev,+x.dataset.hcap);});
  if($("boardSelClear"))$("boardSelClear").onclick=ev=>{ev.stopPropagation();window._hSel=new Set();renderBatchStage();};

  // ↩ undo LipSync: put the original clip back on this tile (the file was never deleted)
  el.querySelectorAll("[data-lsundo]").forEach(x=>x.onclick=ev=>{ev.stopPropagation();
    const h=hooks[+x.dataset.lsundo];if(!h||!h._lsFrom)return;
    const was=h._lsFrom;h.clip=was.clip;h.name=was.name;h.videoUrl=was.videoUrl;delete h._lsFrom;
    if(variants[activeVar]&&variants[activeVar].clip!==h.clip&&typeof invalidateLayout==="function"){}
    renderHookTiles();setStatus("Original restored «"+(h.name||h.clip)+"» — the lip-synced version stays in the session.","ok");});
  el.querySelectorAll("[data-rmbody]").forEach(x=>x.onclick=ev=>{ev.stopPropagation();bodyParts.splice(+x.dataset.rmbody,1);if(!bodyParts.length)bodyParts=[""];renderBatchStage();});
  // ▸ on a hook tile: reuse that clip as a BODY part, so a creative can be hook + hook + hook
  // (not only hook + a library body). Session clips are stored with a "session:" marker.
  el.querySelectorAll("[data-tobody]").forEach(x=>x.onclick=ev=>{ev.stopPropagation();
    const h=hooks[+x.dataset.tobody];if(!h)return;
    const ref=SESSION_PREFIX+(h.clip||h.name);
    const slot=bodyParts.findIndex(b=>!b);                       // fill an empty slot first, else append
    if(slot>=0)bodyParts[slot]=ref;else bodyParts.push(ref);
    renderBatchStage();setStatus("«"+h.name+"» added as a Body part.","ok");});
  el.querySelectorAll("[data-pick]").forEach(t=>t.onclick=ev=>{ev.stopPropagation();openPicker(t.dataset.pick,t,t.dataset.slot===''?null:+t.dataset.slot);});
  el.querySelectorAll("[data-add]").forEach(t=>t.onclick=ev=>{ev.stopPropagation();if(t.dataset.add==='hook'){$("batchFiles").click();}else{bodyParts.push("");renderBatchStage();}});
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


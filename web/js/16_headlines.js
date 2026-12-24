// ▤ 2.4.0 headlines = engine subtitles.render_headline_look: a title with a look. Enter = a new line,
// *words* = accent colour, double-click a line on the frame = its role, S + drag = size.
const HL_PRESETS={pills:{label:"Pills",font:"Figtree/Figtree-ExtraBold.ttf",size:66,caseMode:"none",accent:"#16c828",maxWidth:0.9},
  bars:{label:"Bars",font:"Oswald-Bold.ttf",size:70,caseMode:"uppercase",accent:"#e5342b",maxWidth:0.9},
  condensed:{label:"Condensed",font:"BebasNeue-Regular.ttf",size:96,caseMode:"uppercase",accent:"#f1d25a",maxWidth:0.9},
  disclaimer:{label:"Disclaimer",font:"Figtree/Figtree-Regular.ttf",size:32,caseMode:"none",accent:"#ffffff",maxWidth:0.9}};
const HL_ROLE={hero:1.2,mid:1,small:0.74};
function hlRole(preset,roles,i,n){const r=(roles||{})[String(i)]; if(HL_ROLE[r])return r; if(preset==="pills"&&n>=2)return i===1?"hero":(i>=2?"small":"mid"); return "mid";}
const hlWords=line=>{const out=[]; String(line).split("*").forEach((part,k)=>part.split(/\s+/).filter(Boolean).forEach(w=>out.push([w,k%2===1]))); return out;};
function hlApply(t,preset){const P=HL_PRESETS[preset]; if(!P){delete t.preset; return t;}
  Object.assign(t,{preset,font:P.font,size:P.size,caseMode:P.caseMode,accent:P.accent,maxWidth:P.maxWidth,angle:t.angle||0}); return t;}
function newHeadline(preset){const t=newTitle(); hlApply(t,preset); const d=preset==="disclaimer"; t.y=d?0.92:0.22;
  t.texts[tLang()]=d?"Generative AI used. For illustrative purposes only.":"Your headline\nthe *key* line\na smaller line under it"; return t;}
// 2.17 · a line's own look: {font_name, k, color, plate, case} (= engine hl_line)
const hlLine=(hl,i)=>((hl&&hl.lines)||{})[String(i)]||{};
const hlCased=(s,c)=>c==="uppercase"?s.toUpperCase():(c==="lowercase"?s.toLowerCase():s);
const hlParas=txt=>String(txt||"").replace(/\r/g,"").split("\n").filter(p=>hlWords(p).length);
function hlLayout(c,W,H){const preset=c.hl.preset, ff=n=>{const f=String(n||"").replace(/\.(ttf|otf|ttc)$/i,""); if(f&&!_loadedFonts.has(f))registerServerFont(n); return f;}, fam=ff(c.font_name);
  const paras=hlParas(c.text);
  const boxed=preset==="pills"||preset==="bars", maxW=c.max_width*W, rows=[];
  paras.forEach((p0,i)=>{const L=hlLine(c.hl,i), para=hlCased(p0,L.case||c.case), fm=L.font_name?ff(L.font_name):fam, fnt=s=>s+'px "'+fm+'"';
    const role=hlRole(preset,c.hl.roles,i,paras.length), size=Math.round(c.size*(L.k?+L.k:HL_ROLE[role])), pad=boxed?size*0.42:0; ctx.font=fnt(size);
    const cap=ctx.measureText("H").actualBoundingBoxAscent; let cur=[];
    hlWords(para).concat([null]).forEach(wd=>{
      if(wd&&(!cur.length||ctx.measureText(cur.concat([wd]).map(x=>x[0]).join(" ")).width+2*pad<=maxW)){cur.push(wd);return;}
      rows.push({src:i,L,role,size,words:cur,pad,cap,h:size*(boxed?1.42:(preset==="disclaimer"?1.25:1.08)),w:ctx.measureText(cur.map(x=>x[0]).join(" ")).width+2*pad,font:fnt(size)}); cur=[wd];});});
  const gap=c.size*({pills:0.08,bars:0.14}[preset]||0.02), total=rows.reduce((a,r)=>a+r.h,0)+gap*Math.max(0,rows.length-1);
  let y=c.y*H-total/2; const cx=(c.x!=null?c.x:0.5)*W, la=c.line_align||"center", bw=Math.max(0,...rows.map(r=>r.w));
  rows.forEach(r=>{r.x=la==="left"?cx-bw/2:(la==="right"?cx+bw/2-r.w:cx-r.w/2); r.y=y; y+=r.h+gap;});
  rows.forEach(r=>{r.x+=+(r.L.dx||0); r.y+=+(r.L.dy||0);});   // 2.19: a line moved by hand (Shift + drag)
  return {preset,rows,total};}
// 🎬 2.19 · title motion = engine subtitles.title_motion: [alpha, dy, scale] of every part (the title, or each line for «Lines»)
const TITLE_STAGGER=0.12, _eo=p=>1-Math.pow(1-p,3), _bk=p=>{const c=1.70158,q=p-1; return 1+(c+1)*q*q*q+c*q*q;};
function motionState(k,p,H){p=Math.max(0,Math.min(1,p)); if(k==="fade")return [p,0,1]; if(k==="up"||k==="lines")return [p,(1-_eo(p))*0.045*H,1];
  if(k==="down")return [p,-(1-_eo(p))*0.045*H,1]; if(k==="pop")return [Math.min(1,p*2.2),0,0.55+0.45*_bk(p)]; return [1,0,1];}
function titleMotion(c,t,dur,n,H){const lo=c.in!=null?+c.in:0, hi=c.out!=null?+c.out:dur; if(t<lo||t>hi)return null;
  const m=c.motion||{}, ki=m.in||"", ko=m.out||"", d=Math.min(+(m.d||0.35),Math.max(0.05,(hi-lo)/2)), out=[];
  for(let i=0;i<Math.max(1,n);i++){const s0=ki==="lines"?TITLE_STAGGER*i:0; let [a,dy,s]=[1,0,1];
    if(ki&&t<lo+s0+d)[a,dy,s]=motionState(ki,(t-lo-s0)/d,H);
    if(ko&&t>hi-d){const [a2,d2,s2]=motionState({up:"down",down:"up"}[ko]||ko,(hi-t)/d,H); a*=a2; dy+=d2; s*=s2;} out.push([a,dy,s]);}
  return out;}
const hlPartsOf=(c,rows)=>(c.motion&&c.motion.in==="lines")?[...new Set(rows.map(r=>r.src))].sort((a,b)=>a-b):[null];   // «Lines»: one part per line
const rowsMid=rs=>[(Math.min(...rs.map(r=>r.x))+Math.max(...rs.map(r=>r.x+r.w)))/2,(Math.min(...rs.map(r=>r.y))+Math.max(...rs.map(r=>r.y+r.h)))/2];
function drawHeadline(c,idx,MS){const [W,H]=DIMS[ratio], L=hlLayout(c,W,H), rows=L.rows; if(!rows.length)return;
  const a=c.hl.accent||[22,200,40], acc="rgb("+a[0]+","+a[1]+","+a[2]+")", boxed=L.preset==="pills"||L.preset==="bars", rgb=v=>v?"rgb("+v[0]+","+v[1]+","+v[2]+")":null;
  const ink=rgb(c.hl.ink)||(boxed?"#111114":"#fff"), plateC=rgb(c.hl.plate)||"#fff";
  const x0=Math.min(...rows.map(r=>r.x)), x1=Math.max(...rows.map(r=>r.x+r.w)), y0=rows[0].y, y1=rows[rows.length-1].y+rows[rows.length-1].h;
  ctx.save(); ctx.textBaseline="alphabetic";
  // every row: its part's motion (outside), then the tilt of the title, then its own tilt — the order the engine composes them in
  const P=hlPartsOf(c,rows), mid=P.map(s=>rowsMid(s==null?rows:rows.filter(r=>r.src===s))), pv=[rows[0].x+rows[0].w/2,(y0+y1)/2];
  const place=r=>{const k=P[0]==null?0:P.indexOf(r.src), st=MS&&MS[k]; if(st){if(st[0]<=0.002)return false; const [cx,cy]=mid[k]; ctx.globalAlpha*=st[0]; ctx.translate(cx,cy+st[1]); ctx.scale(st[2],st[2]); ctx.translate(-cx,-cy);}
    if(c.angle){ctx.translate(pv[0],pv[1]); ctx.rotate(c.angle*Math.PI/180); ctx.translate(-pv[0],-pv[1]);}
    const ro=+(r.L.rot||0); if(ro){const qx=r.x+r.w/2, qy=r.y+r.h/2; ctx.translate(qx,qy); ctx.rotate(ro*Math.PI/180); ctx.translate(-qx,-qy);} return true;};
  const shadow=(al,dy,blur)=>{ctx.shadowColor="rgba(0,0,0,"+al+")"; ctx.shadowOffsetX=0; ctx.shadowOffsetY=dy; ctx.shadowBlur=blur;};
  rows.forEach(r=>{const lp=rgb(r.L.plate); if(!boxed&&!lp)return; ctx.save(); if(!place(r)){ctx.restore(); return;} shadow(0.3,r.size*0.06,c.size*0.24); ctx.fillStyle=lp||(r.role==="hero"?acc:plateC);
    if(boxed)rr(r.x,r.y,r.w,r.h,L.preset==="pills"?r.h/2:r.size*0.14); else{const px=r.size*0.3, py=r.size*0.08; rr(r.x-px,r.y-py,r.w+2*px,r.h+2*py,r.size*0.14);} ctx.fill(); ctx.restore();});
  rows.forEach(r=>{ctx.save(); if(!place(r)){ctx.restore(); return;} ctx.font=r.font; const base=r.y+r.h/2+r.cap/2, hero=r.role==="hero"; let prefix="";
    r.words.forEach(([w,key])=>{const x=r.x+r.pad+ctx.measureText(prefix).width; prefix+=w+" ";
      ctx.save(); if(!boxed)shadow(0.75,r.size*0.05,c.size*0.14);
      const lc=rgb(r.L.color), lp=r.L.plate, kc=(lp&&lp[0]===a[0]&&lp[1]===a[1]&&lp[2]===a[2])?(lc||ink):acc;   // *words* on a plate of the accent colour: the text colour
      ctx.fillStyle=boxed?(hero?(lc||"#fff"):(key?kc:(lc||ink))):(key?kc:(lc||(hero?acc:ink))); ctx.fillText(w,x,base); ctx.restore();}); ctx.restore();});
  ctx.restore();
  if(idx!=null)_titleBoxes.push({i:idx,x:x0,y:y0,w:x1-x0,h:y1-y0,rows:rows.map(r=>({x:r.x,y:r.y,w:r.w,h:r.h,src:r.src,role:r.role}))});}
// the title under a pointer event (canvas px) — titles sit on top of the captions, so they win
function titleAt(e){const vp=$("viewport"); if(!vp||!_titleBoxes.length)return null; const r=vp.getBoundingClientRect(), [W,H]=DIMS[ratio];
  const px=(e.clientX-r.left)*(W/r.width), py=(e.clientY-r.top)*(H/r.height);
  for(let k=_titleBoxes.length-1;k>=0;k--){const b=_titleBoxes[k]; if(px>=b.x&&px<=b.x+b.w&&py>=b.y&&py<=b.y+b.h)return Object.assign({py},b);} return null;}
(function wireHeadlines(){const vp=$("viewport");
  if(vp)vp.addEventListener("dblclick",e=>{const b=titleAt(e); if(!b||!b.rows)return; const t=titles[b.i]; if(!t)return;
    const row=b.rows.find(r=>b.py>=r.y&&b.py<=r.y+r.h); if(!row)return; e.preventDefault(); e.stopPropagation(); if(typeof txtSnap==="function")txtSnap("✦ line size",true);
    const next={hero:"mid",mid:"small",small:"hero"}[row.role]; t.roles=Object.assign({},t.roles,{[row.src]:next}); if(t.lines&&t.lines[row.src]){t.lines=Object.assign({},t.lines); t.lines[row.src]=Object.assign({},t.lines[row.src]); delete t.lines[row.src].k;} renderTitles();
    syncTitlesToClip(); if(typeof scheduleExact==="function")scheduleExact();
    setStatus("▤ Line "+(row.src+1)+" → "+{hero:"A⁺",mid:"A",small:"a"}[next]+". Double-click = one step down, right-click = one step up, ⌘Z — undo.","ok");},true);
  // 🖱 2.19 · right-click a line = one step UP (a → A → A⁺), on A⁺ its own plate on / off — as Kinetic's right-click
  if(vp)vp.addEventListener("contextmenu",e=>{if(e.ctrlKey||e.shiftKey||e.altKey||e.metaKey)return; const b=titleAt(e); if(!b||!b.rows)return; const t=titles[b.i]; if(!t)return;
    const row=b.rows.find(r=>b.py>=r.y&&b.py<=r.y+r.h); if(!row)return; e.preventDefault(); e.stopPropagation(); if(typeof txtSnap==="function")txtSnap("✦ line",true); const j=row.src;
    if(row.role!=="hero"){const up=row.role==="small"?"mid":"hero"; t.roles=Object.assign({},t.roles,{[j]:up}); if(t.lines&&t.lines[j]){t.lines=Object.assign({},t.lines); t.lines[j]=Object.assign({},t.lines[j]); delete t.lines[j].k;}
      setStatus("▤ Line "+(j+1)+" → "+(up==="hero"?"A⁺. Right-click again — a plate under it":"A. Right-click again — A⁺")+", double-click — down, ⌘Z — undo.","ok");}
    else{hlLineSet(b.i+":"+j,(L,tt)=>{if(L.plate){L.plate=""; return;} L.plate=tt.accent||"#e5342b"; if(!L.color){const v=hexToRgb(L.plate); L.color=(0.299*v[0]+0.587*v[1]+0.114*v[2])>150?"#111114":"#ffffff";}});
      setStatus("▤ Line "+(j+1)+": plate "+(((t.lines||{})[j]||{}).plate?"on":"off")+". Right-click again — "+(((t.lines||{})[j]||{}).plate?"off":"on")+", ⌘Z — undo.","ok");}
    syncTitlesToClip(); renderTitles(); if(typeof scheduleExact==="function")scheduleExact();},true);
  document.querySelectorAll("[data-hladd]").forEach(x=>x.onclick=()=>{const t=newHeadline(x.dataset.hladd); if(t.preset!=="disclaimer")hlFitScene(t); titles.push(t); if($("hlOn"))$("hlOn").checked=true;
    syncTitlesToClip(); renderTitles(); renderLocTitles(); if(typeof scheduleExact==="function")scheduleExact(); setStatus(t.preset==="disclaimer"?"▤ Disclaimer added — edit the text in Extras.":"▤ Headline added — type the text on the left, set its time on the ▤ Headlines track.","ok");});
})();
// 🎨 2.17 · the colours of a look (text, accent, plate) and the case, then every line with its own look
function hlInk(t){return t.ink||(t.preset==="pills"||t.preset==="bars"?"#111114":"#ffffff");}
function hlColorsHTML(t,i){const boxed=t.preset==="pills"||t.preset==="bars", cs=["uppercase","none","lowercase"], cl={uppercase:"AA",none:"Aa",lowercase:"aa"};
  return "<div class='row hlcol'><label>Colours</label><span class='hlsw' title='The colour of the text'>Text<input type='color' data-tink='"+i+"' value='"+hlInk(t)+"'></span>"
    +"<span class='hlsw' title='*word* and the big line'>Accent<input type='color' data-tacc2='"+i+"' value='"+(t.accent||"#16c828")+"'></span>"
    +(boxed?"<span class='hlsw' title='The plates of the lines'>Plate<input type='color' data-tplc='"+i+"' value='"+(t.plateC||"#ffffff")+"'></span>":"")
    +"<select data-tcase2='"+i+"' title='Capitals' style='flex:0 0 auto;width:auto;font-size:11.5px'>"+cs.map(v=>"<option value='"+v+"'"+((t.caseMode||"uppercase")===v?" selected":"")+">"+cl[v]+"</option>").join("")+"</select></div>";}
function hlLinesHTML(t,i){const P=hlParas(titleText(t,tLang())); if(!P.length)return "";
  const boxed=t.preset==="pills"||t.preset==="bars", esc=s=>String(s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/'/g,"&#39;");
  return "<div class='tlns'><div class='bklbl'>Lines</div>"+P.map((p,j)=>{const L=(t.lines||{})[j]||{}, role=hlRole(t.preset,t.roles,j,P.length), k=L.k||HL_ROLE[role], hero=role==="hero";
      const col=L.color||(boxed?(hero?"#ffffff":hlInk(t)):(hero?(t.accent||"#16c828"):hlInk(t))), own=Object.keys(L).length>0, id=i+":"+j;
      return "<div class='tln"+(own?" own":"")+"'><div class='tlnh'><b>"+(j+1)+"</b><span>"+esc(p.replace(/\*/g,""))+"</span>"+(own?"<button type='button' class='tmini' data-tlr='"+id+"' title='This line: back to the look'>↺</button>":"")+"</div>"
        +"<div class='tlnc'><select data-tlf='"+id+"' title='The font of this line'>"+fontOptionsHTML(L.font||"").replace("same as captions","font of the title")+"</select>"
        +"<select data-tlcs='"+id+"' title='Capitals of this line' class='tlcs'><option value=''>"+({uppercase:"AA",none:"Aa",lowercase:"aa"}[t.caseMode||"uppercase"])+"</option>"+[["uppercase","AA"],["none","Aa"],["lowercase","aa"]].map(([v,x])=>"<option value='"+v+"'"+(L.caseMode===v?" selected":"")+">"+x+" ·</option>").join("")+"</select>"
        +"<span class='tlsz' title='The size of this line'><button type='button' data-tlk='"+id+":-'>−</button><b>"+Math.round(k*100)+"%</b><button type='button' data-tlk='"+id+":+'>+</button></span>"
        +"<input type='color' data-tlc='"+id+"' value='"+col+"' class='"+(L.color?"":"auto")+"' title='The colour of this line'>"
        +"<button type='button' class='tlp"+(L.plate?" on":"")+"' data-tlp='"+id+"' title='A plate under this line'>▭</button>"+(L.plate?"<input type='color' data-tlpc='"+id+"' value='"+L.plate+"' title='The colour of its plate'>":"")+"</div></div>";}).join("")+"</div>";}
function hlLineSet(id,fn){const [i,j]=id.split(":").map(Number), t=titles[i]; if(!t)return; t.lines=Object.assign({},t.lines); const L=Object.assign({},t.lines[j]); fn(L,t,j);
  Object.keys(L).forEach(k=>{if(L[k]===""||L[k]==null)delete L[k];}); if(Object.keys(L).length)t.lines[j]=L; else delete t.lines[j];
  syncTitlesToClip(); if(typeof scheduleExact==="function")scheduleExact();}
// the extra controls of a headline card (and the plain-title ones it doesn't use are hidden)
function hlCardWire(box){
  box.querySelectorAll("[data-thl]").forEach(el=>el.onchange=()=>{const t=titles[+el.dataset.thl]; hlApply(t,el.value); if(!el.value)t.font=""; syncTitlesToClip(); renderTitles(); if(typeof scheduleExact==="function")scheduleExact();});
  box.querySelectorAll("[data-tacc2]").forEach(el=>el.oninput=()=>{titles[+el.dataset.tacc2].accent=el.value; syncTitlesToClip(); if(typeof scheduleExact==="function")scheduleExact();});
  const live=(sel,key)=>box.querySelectorAll("["+sel+"]").forEach(el=>{el.oninput=()=>{titles[+el.getAttribute(sel)][key]=el.value; syncTitlesToClip(); if(typeof scheduleExact==="function")scheduleExact();}; el.onchange=()=>renderTitles();});
  live("data-tink","ink"); live("data-tplc","plateC");
  box.querySelectorAll("[data-tcase2]").forEach(el=>el.onchange=()=>{titles[+el.dataset.tcase2].caseMode=el.value; syncTitlesToClip(); renderTitles(); if(typeof scheduleExact==="function")scheduleExact();});
  box.querySelectorAll("[data-tlf]").forEach(el=>el.onchange=()=>{hlLineSet(el.dataset.tlf,L=>{L.font=el.value;}); renderTitles();});
  box.querySelectorAll("[data-tlcs]").forEach(el=>el.onchange=()=>{hlLineSet(el.dataset.tlcs,L=>{L.caseMode=el.value;}); renderTitles();});
  box.querySelectorAll("[data-tlk]").forEach(el=>el.onclick=()=>{const a=el.dataset.tlk.split(":"), id=a[0]+":"+a[1];
    hlLineSet(id,(L,t,j)=>{const P=hlParas(titleText(t,tLang())), k=L.k||HL_ROLE[hlRole(t.preset,t.roles,j,P.length)]; L.k=+Math.max(0.3,Math.min(2.5,k+(a[2]==="+"?0.05:-0.05))).toFixed(2);}); renderTitles();});
  box.querySelectorAll("[data-tlc]").forEach(el=>{el.oninput=()=>{el.classList.remove("auto"); hlLineSet(el.dataset.tlc,L=>{L.color=el.value;});}; el.onchange=()=>renderTitles();});
  box.querySelectorAll("[data-tlp]").forEach(el=>el.onclick=()=>{hlLineSet(el.dataset.tlp,(L,t)=>{if(L.plate){L.plate=""; return;} L.plate=t.accent||"#e5342b"; if(!L.color){const v=hexToRgb(L.plate); L.color=(0.299*v[0]+0.587*v[1]+0.114*v[2])>150?"#111114":"#ffffff";}});   /* a readable text on it */ renderTitles();});
  box.querySelectorAll("[data-tlpc]").forEach(el=>{el.oninput=()=>hlLineSet(el.dataset.tlpc,L=>{L.plate=el.value;}); el.onchange=()=>renderTitles();});
  box.querySelectorAll("[data-tlr]").forEach(el=>el.onclick=()=>{hlLineSet(el.dataset.tlr,(L,t,j)=>{Object.keys(L).forEach(k=>delete L[k]); if(t.roles)delete t.roles[j];}); renderTitles();});
  box.querySelectorAll("[data-tdur]").forEach(el=>el.onclick=()=>{const [i,s]=el.dataset.tdur.split(":").map(Number), t=titles[i];
    if(!s){t.in="";t.out="";} else{const from=+t.in||0; t.out=String(+(from+s).toFixed(2));} syncTitlesToClip(); renderTitles(); if(typeof scheduleExact==="function")scheduleExact();});
  titles.forEach((t,i)=>{if(!t.preset)return; ["data-tcolor","data-tstroke","data-tcase"].forEach(a=>{const el=box.querySelector("["+a+"='"+i+"']"); if(!el)return;
    const hide=a==="data-tcase"?el.closest("details"):el.closest(".row"); if(hide)hide.style.display="none";});});}

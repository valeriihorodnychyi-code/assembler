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
  return {preset,rows,total};}
function drawHeadline(c,idx){const [W,H]=DIMS[ratio], L=hlLayout(c,W,H), rows=L.rows; if(!rows.length)return;
  const a=c.hl.accent||[22,200,40], acc="rgb("+a[0]+","+a[1]+","+a[2]+")", boxed=L.preset==="pills"||L.preset==="bars", rgb=v=>v?"rgb("+v[0]+","+v[1]+","+v[2]+")":null;
  const ink=rgb(c.hl.ink)||(boxed?"#111114":"#fff"), plateC=rgb(c.hl.plate)||"#fff";
  const x0=Math.min(...rows.map(r=>r.x)), x1=Math.max(...rows.map(r=>r.x+r.w)), y0=rows[0].y, y1=rows[rows.length-1].y+rows[rows.length-1].h;
  ctx.save(); ctx.textBaseline="alphabetic";
  if(c.angle){const px=rows[0].x+rows[0].w/2, py=(y0+y1)/2; ctx.translate(px,py); ctx.rotate(c.angle*Math.PI/180); ctx.translate(-px,-py);}
  const shadow=(al,dy,blur)=>{ctx.shadowColor="rgba(0,0,0,"+al+")"; ctx.shadowOffsetX=0; ctx.shadowOffsetY=dy; ctx.shadowBlur=blur;};
  rows.forEach(r=>{const lp=rgb(r.L.plate); if(!boxed&&!lp)return; ctx.save(); shadow(0.3,r.size*0.06,c.size*0.24); ctx.fillStyle=lp||(r.role==="hero"?acc:plateC);
    if(boxed)rr(r.x,r.y,r.w,r.h,L.preset==="pills"?r.h/2:r.size*0.14); else{const px=r.size*0.3, py=r.size*0.08; rr(r.x-px,r.y-py,r.w+2*px,r.h+2*py,r.size*0.14);} ctx.fill(); ctx.restore();});
  rows.forEach(r=>{ctx.font=r.font; const base=r.y+r.h/2+r.cap/2, hero=r.role==="hero"; let prefix="";
    r.words.forEach(([w,key])=>{const x=r.x+r.pad+ctx.measureText(prefix).width; prefix+=w+" ";
      ctx.save(); if(!boxed)shadow(0.75,r.size*0.05,c.size*0.14);
      const lc=rgb(r.L.color); ctx.fillStyle=boxed?(hero?(lc||"#fff"):(key?acc:(lc||ink))):(key?acc:(lc||(hero?acc:ink))); ctx.fillText(w,x,base); ctx.restore();});});
  ctx.restore();
  if(idx!=null)_titleBoxes.push({i:idx,x:x0,y:y0,w:x1-x0,h:y1-y0,rows:rows.map(r=>({y:r.y,h:r.h,src:r.src,role:r.role}))});}
// the title under a pointer event (canvas px) — titles sit on top of the captions, so they win
function titleAt(e){const vp=$("viewport"); if(!vp||!_titleBoxes.length)return null; const r=vp.getBoundingClientRect(), [W,H]=DIMS[ratio];
  const px=(e.clientX-r.left)*(W/r.width), py=(e.clientY-r.top)*(H/r.height);
  for(let k=_titleBoxes.length-1;k>=0;k--){const b=_titleBoxes[k]; if(px>=b.x&&px<=b.x+b.w&&py>=b.y&&py<=b.y+b.h)return Object.assign({py},b);} return null;}
(function wireHeadlines(){const vp=$("viewport");
  if(vp)vp.addEventListener("dblclick",e=>{const b=titleAt(e); if(!b||!b.rows)return; const t=titles[b.i]; if(!t)return;
    const row=b.rows.find(r=>b.py>=r.y&&b.py<=r.y+r.h); if(!row)return; e.preventDefault(); e.stopPropagation();
    const next={hero:"mid",mid:"small",small:"hero"}[row.role]; t.roles=Object.assign({},t.roles,{[row.src]:next}); if(t.lines&&t.lines[row.src]){t.lines=Object.assign({},t.lines); t.lines[row.src]=Object.assign({},t.lines[row.src]); delete t.lines[row.src].k;} renderTitles();
    syncTitlesToClip(); if(typeof scheduleExact==="function")scheduleExact();
    setStatus("▤ Line "+(row.src+1)+" → "+{hero:"big accent",mid:"normal",small:"small"}[next]+". Double-click again — next.","ok");},true);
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

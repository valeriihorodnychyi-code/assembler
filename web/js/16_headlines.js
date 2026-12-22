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
function hlLayout(c,W,H){const preset=c.hl.preset, fam=String(c.font_name||"").replace(/\.(ttf|otf|ttc)$/i,"");
  if(!_loadedFonts.has(fam))registerServerFont(c.font_name);
  const cased=s=>c.case==="uppercase"?s.toUpperCase():(c.case==="lowercase"?s.toLowerCase():s);
  const paras=cased(String(c.text).replace(/\r/g,"")).split("\n").filter(p=>hlWords(p).length);
  const boxed=preset==="pills"||preset==="bars", maxW=c.max_width*W, rows=[], fnt=s=>s+'px "'+fam+'"';
  paras.forEach((para,i)=>{const role=hlRole(preset,c.hl.roles,i,paras.length), size=Math.round(c.size*HL_ROLE[role]), pad=boxed?size*0.42:0; ctx.font=fnt(size);
    const cap=ctx.measureText("H").actualBoundingBoxAscent; let cur=[];
    hlWords(para).concat([null]).forEach(wd=>{
      if(wd&&(!cur.length||ctx.measureText(cur.concat([wd]).map(x=>x[0]).join(" ")).width+2*pad<=maxW)){cur.push(wd);return;}
      rows.push({src:i,role,size,words:cur,pad,cap,h:size*(boxed?1.42:(preset==="disclaimer"?1.25:1.08)),w:ctx.measureText(cur.map(x=>x[0]).join(" ")).width+2*pad,font:fnt(size)}); cur=[wd];});});
  const gap=c.size*({pills:0.08,bars:0.14}[preset]||0.02), total=rows.reduce((a,r)=>a+r.h,0)+gap*Math.max(0,rows.length-1);
  let y=c.y*H-total/2; const cx=(c.x!=null?c.x:0.5)*W;
  rows.forEach(r=>{r.x=cx-r.w/2; r.y=y; y+=r.h+gap;});
  return {preset,rows,total};}
function drawHeadline(c,idx){const [W,H]=DIMS[ratio], L=hlLayout(c,W,H), rows=L.rows; if(!rows.length)return;
  const a=c.hl.accent||[22,200,40], acc="rgb("+a[0]+","+a[1]+","+a[2]+")", boxed=L.preset==="pills"||L.preset==="bars";
  const x0=Math.min(...rows.map(r=>r.x)), x1=Math.max(...rows.map(r=>r.x+r.w)), y0=rows[0].y, y1=rows[rows.length-1].y+rows[rows.length-1].h;
  ctx.save(); ctx.textBaseline="alphabetic";
  if(c.angle){const px=rows[0].x+rows[0].w/2, py=(y0+y1)/2; ctx.translate(px,py); ctx.rotate(c.angle*Math.PI/180); ctx.translate(-px,-py);}
  const shadow=(al,dy,blur)=>{ctx.shadowColor="rgba(0,0,0,"+al+")"; ctx.shadowOffsetX=0; ctx.shadowOffsetY=dy; ctx.shadowBlur=blur;};
  if(boxed)rows.forEach(r=>{ctx.save(); shadow(0.3,r.size*0.06,c.size*0.24); ctx.fillStyle=r.role==="hero"?acc:"#fff";
    rr(r.x,r.y,r.w,r.h,L.preset==="pills"?r.h/2:r.size*0.14); ctx.fill(); ctx.restore();});
  rows.forEach(r=>{ctx.font=r.font; const base=r.y+r.h/2+r.cap/2, hero=r.role==="hero"; let prefix="";
    r.words.forEach(([w,key])=>{const x=r.x+r.pad+ctx.measureText(prefix).width; prefix+=w+" ";
      ctx.save(); if(!boxed)shadow(0.75,r.size*0.05,c.size*0.14);
      ctx.fillStyle=boxed?(hero?"#fff":(key?acc:"#111114")):((key||hero)?acc:"#fff"); ctx.fillText(w,x,base); ctx.restore();});});
  ctx.restore();
  if(idx!=null)_titleBoxes.push({i:idx,x:x0,y:y0,w:x1-x0,h:y1-y0,rows:rows.map(r=>({y:r.y,h:r.h,src:r.src,role:r.role}))});}
// the title under a pointer event (canvas px) — titles sit on top of the captions, so they win
function titleAt(e){const vp=$("viewport"); if(!vp||!_titleBoxes.length)return null; const r=vp.getBoundingClientRect(), [W,H]=DIMS[ratio];
  const px=(e.clientX-r.left)*(W/r.width), py=(e.clientY-r.top)*(H/r.height);
  for(let k=_titleBoxes.length-1;k>=0;k--){const b=_titleBoxes[k]; if(px>=b.x&&px<=b.x+b.w&&py>=b.y&&py<=b.y+b.h)return Object.assign({py},b);} return null;}
(function wireHeadlines(){const vp=$("viewport");
  if(vp)vp.addEventListener("dblclick",e=>{const b=titleAt(e); if(!b||!b.rows)return; const t=titles[b.i]; if(!t)return;
    const row=b.rows.find(r=>b.py>=r.y&&b.py<=r.y+r.h); if(!row)return; e.preventDefault(); e.stopPropagation();
    const next={hero:"mid",mid:"small",small:"hero"}[row.role]; t.roles=Object.assign({},t.roles,{[row.src]:next});
    syncTitlesToClip(); if(typeof scheduleExact==="function")scheduleExact();
    setStatus("▤ Line "+(row.src+1)+" → "+{hero:"big accent",mid:"normal",small:"small"}[next]+". Double-click again — next.","ok");},true);
  document.querySelectorAll("[data-hladd]").forEach(x=>x.onclick=()=>{const t=newHeadline(x.dataset.hladd); if(t.preset!=="disclaimer")hlFitScene(t); titles.push(t); if($("hlOn"))$("hlOn").checked=true;
    syncTitlesToClip(); renderTitles(); renderLocTitles(); if(typeof scheduleExact==="function")scheduleExact(); setStatus(t.preset==="disclaimer"?"▤ Disclaimer added — edit the text in Extras.":"▤ Headline added — type the text on the left, set its time on the ▤ Headlines track.","ok");});
})();
// the extra controls of a headline card (and the plain-title ones it doesn't use are hidden)
function hlCardWire(box){
  box.querySelectorAll("[data-thl]").forEach(el=>el.onchange=()=>{const t=titles[+el.dataset.thl]; hlApply(t,el.value); if(!el.value)t.font=""; syncTitlesToClip(); renderTitles(); if(typeof scheduleExact==="function")scheduleExact();});
  box.querySelectorAll("[data-tacc2]").forEach(el=>el.oninput=()=>{titles[+el.dataset.tacc2].accent=el.value; syncTitlesToClip(); if(typeof scheduleExact==="function")scheduleExact();});
  box.querySelectorAll("[data-tdur]").forEach(el=>el.onclick=()=>{const [i,s]=el.dataset.tdur.split(":").map(Number), t=titles[i];
    if(!s){t.in="";t.out="";} else{const from=+t.in||0; t.out=String(+(from+s).toFixed(2));} syncTitlesToClip(); renderTitles(); if(typeof scheduleExact==="function")scheduleExact();});
  titles.forEach((t,i)=>{if(!t.preset)return; ["data-tcolor","data-tstroke","data-tcase"].forEach(a=>{const el=box.querySelector("["+a+"='"+i+"']"); if(!el)return;
    const hide=a==="data-tcase"?el.closest("details"):el.closest(".row"); if(hide)hide.style.display="none";});});}

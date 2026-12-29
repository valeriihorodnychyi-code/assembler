// ▸ 2.25.1 Kinetic panel (Val 2026-12-28: «важко швидко все очима помічати, а справа купа місця»): each section of
// Style → ⚡ Kinetic is ONE line — its name + what it is set to now. A click opens the section's controls in a panel to
// the RIGHT of the Style panel (the same controls, moved there, so everything keeps working); Esc / a click outside /
// the line again closes it. On a narrow window it opens in place instead.
var _kfOpen=null;   // {g, home, fly}
function kfVal(row){   // the row's value as short text
  const out=[];
  row.querySelectorAll("select,input").forEach(el=>{
    if(el.type==="hidden")return;
    if(el.tagName==="SELECT"){const o=el.options[el.selectedIndex]; if(o)out.push(o.text.trim());}
    else if(el.type==="checkbox")out.push(el.checked?"on":"off");
    else if(el.type==="color")out.push("■"+el.value);
    else if(el.type==="range"){ if(!row.querySelector("input[type=number]"))out.push(el.value);}
    else if(el.type==="number"||el.type==="text")out.push(el.value);});
  return out.filter(Boolean);
}
function kfSummary(g){
  const rows=[...g.querySelectorAll(".row")].filter(r=>r.style.display!=="none"), parts=[];
  rows.forEach(r=>{const lb=r.querySelector("label"), cb=r.querySelector("input[type=checkbox]");
    const v=kfVal(r).filter((x,i)=>!(cb&&i===0&&(x==="on"||x==="off")));   // the on / off is the switch itself
    if(!v.length&&!cb)return;
    const L=(lb?lb.textContent:"").replace(/\s+/g," ").trim().replace(/^[•·\s]+/,"").replace(/\s*\bNEW\b\s*/,"").replace(/\s*\([^)]*\)\s*$/,"");
    // 2.25.7 (Val): on / off right here in the line — the panel on the right is for the fine settings
    const sw=cb&&cb.id?"<button type='button' class='kftog"+(cb.checked?" on":"")+"' data-kt='"+esc0(cb.id)+"' title='"+(cb.checked?"On — click to switch off":"Off — click to switch on")+"'><i></i></button>":"";
    parts.push("<span class='kfp"+(cb&&!cb.checked?" kfoff":"")+"'"+(r.classList.contains("ovr")?" data-ovr='1'":"")+"><em>"+esc0(L)+"</em> "+sw+(cb&&!cb.checked?"":v.map(x=>x.startsWith("■")?"<i class='kfsw' style='background:"+esc0(x.slice(1))+"'></i>":esc0(x)).join(" "))+"</span>");});
  return parts.join("<b class='kfsep'>·</b>");
}
const esc0=s=>String(s==null?"":s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/"/g,"&quot;");
function kfInit(){
  const gs=[...document.querySelectorAll("#grpLyrics .kgrp")]; if(!gs.length||gs[0].dataset.kf)return !!gs.length;
  gs.forEach(g=>{g.dataset.kf="1";
    const h=g.querySelector(".kgh"); const body=document.createElement("div"); body.className="kbody";
    [...g.children].filter(x=>x!==h).forEach(x=>body.appendChild(x)); g.appendChild(body);
    const sum=document.createElement("div"); sum.className="kfsum"; g.insertBefore(sum,body);
    g.classList.add("kfold");
    const open=e=>{if(e.target.closest(".kfly"))return; const t=e.target.closest(".kftog"); e.preventDefault();
      if(t){e.stopPropagation(); const el=$(t.dataset.kt); if(el){el.checked=!el.checked; el.dispatchEvent(new Event("input",{bubbles:true})); el.dispatchEvent(new Event("change",{bubbles:true})); setTimeout(kfRefresh,0);} return;}
      kfToggle(g);};
    h.addEventListener("click",open); sum.addEventListener("click",open);});
  kfRefresh(); return true;
}
function kfRefresh(){document.querySelectorAll("#grpLyrics .kgrp[data-kf]").forEach(g=>{const s=g.querySelector(".kfsum"); if(!s)return;
  const src=(_kfOpen&&_kfOpen.g===g&&_kfOpen.fly)?_kfOpen.fly:g.querySelector(".kbody"); const html=kfSummary(src||g);
  if(s.innerHTML!==html)s.innerHTML=html||"<span class='kfp'><em>—</em></span>"; g.classList.toggle("kfovr",!!(src&&src.querySelector(".row.ovr")));});}
function kfClose(){const O=_kfOpen; if(!O)return; _kfOpen=null;
  if(O.fly){const body=O.g.querySelector(".kbody"); [...O.fly.children].filter(x=>!x.classList.contains("kfhd")).forEach(x=>body.appendChild(x)); O.fly.remove();}
  O.g.classList.remove("kfon","kfinline"); kfRefresh();}
function kfToggle(g){
  if(_kfOpen&&_kfOpen.g===g){kfClose();return;} kfClose();
  const panel=$("quickPanel"), pr=panel&&panel.getBoundingClientRect(), gr=g.getBoundingClientRect(), W=430;
  const room=pr?innerWidth-pr.right-16:0;
  if(room<W){g.classList.add("kfon","kfinline"); _kfOpen={g,fly:null}; kfRefresh(); return;}   // a narrow window: open in place
  const fly=document.createElement("div"); fly.className="kfly";
  const hd=document.createElement("div"); hd.className="kfhd"; hd.innerHTML="<b>"+esc0(g.querySelector(".kgh").textContent)+"</b><button type='button' class='kfx' title='Close (Esc)'>×</button>";
  fly.appendChild(hd); [...g.querySelector(".kbody").children].forEach(x=>fly.appendChild(x));
  document.body.appendChild(fly);
  const top=Math.max(70,Math.min(gr.top-8,innerHeight-fly.offsetHeight-20));
  fly.style.left=(pr.right+10)+"px"; fly.style.top=top+"px"; fly.style.width=W+"px";
  hd.querySelector(".kfx").onclick=kfClose;
  _kfOpen={g,fly}; g.classList.add("kfon"); kfRefresh();
}
document.addEventListener("keydown",e=>{if(e.key==="Escape"&&_kfOpen&&!(e.target&&e.target.closest&&e.target.closest("input,select,textarea"))){kfClose();}});
document.addEventListener("pointerdown",e=>{if(!_kfOpen||!_kfOpen.fly)return; if(e.target&&e.target.closest&&e.target.closest(".kfly,.kgrp.kfon,select option"))return; kfClose();},true);
(function(){let t=null; const go=()=>{clearTimeout(t); t=setTimeout(kfRefresh,120);};
  document.addEventListener("input",go,true); document.addEventListener("change",go,true);
  let n=0; const boot=()=>{if(kfInit()||++n>20)return; setTimeout(boot,500);}; setTimeout(boot,1500);
  setInterval(()=>{const g=$("grpLyrics"); if(g&&g.open&&g.offsetParent)kfRefresh();},1500);   // a preset / look / undo writes the controls without events
  window.addEventListener("resize",()=>{if(_kfOpen&&_kfOpen.fly)kfClose();});})();

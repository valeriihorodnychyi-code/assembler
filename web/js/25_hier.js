// ◧ 2.25.0 Style hierarchy (Val 2026-12-28): ALL captions (Style tab) → THIS caption (only what it changes, the rest
// follows the base) → a WORD (accent / marker / effect, from the word bar in Captions).
// · A caption that changes something shows coloured stripes — on its card and on the Captions lane — one per kind of change;
//   the tooltip names the fields.
// · While Style edits one caption, every field it changes gets a dot; a click on the dot = «as all captions» for that field.
const CHG_KIND={kinetic:{c:"#a855f7",n:"Kinetic"},title:{c:"#eab308",n:"Title"},style:{c:"#3b82f6",n:"Own style"},
  anim:{c:"#22c55e",n:"Own animation"},place:{c:"#f97316",n:"Own place"},words:{c:"#ef4444",n:"Words: accent / marker / effect"}};
const CHG_ORDER=["kinetic","title","style","anim","place","words"];
function chgKindOf(k){
  if(/^(marginBottom|boxOffsetY|capCol|capX|lyrTilt|lyrPos|lyrX|lyrY|lyrLayout|tilt)/.test(k))return "place";
  if(/^(anim|lyrAnim|accMotion|midMotion|kin)/.test(k))return "anim";
  if(/^lyr/.test(k))return "kinetic";
  return "style";
}
function chgHuman(k){const t=String(k).replace(/On$/,"").replace(/([a-z])([A-Z0-9])/g,"$1 $2").toLowerCase(); return t.charAt(0).toUpperCase()+t.slice(1);}
function chgLabel(k){const el=$(k), row=el&&el.closest(".row"), lb=row&&row.querySelector("label");
  const t=lb?lb.textContent.replace(/\s+/g," ").replace(/\bNEW\b/,"").trim():""; return t||chgHuman(k);}
function chgDiff(m){   // what this caption changes against ALL captions (live while Style edits it)
  if(!m||typeof ctrlDiff!=="function")return (m&&m.diff)||{};
  const ed=typeof _sentEdit!=="undefined"&&_sentEdit&&_sentEdit.rec===m;
  const base=ed?_sentEdit.base:((typeof _ctrlBase!=="undefined"&&_ctrlBase)||readControls());
  if(ed)return ctrlDiff(readPanel(),base);   // 2.25.4: a preset's values count too — they override all captions just the same
  if(m.name)return ctrlDiff({...phraseStart(m,base),...(m.diff||{})},base);
  return m.diff||{};
}
function capChanges(c){
  if(!c)return null; const ws=realWords||[], kinds=new Set(), fields=[];
  const m=(typeof recFor==="function")?recFor(c.a,c.next,false):null;
  if(m){ const d=chgDiff(m);
    if(m.name){kinds.add("style"); fields.push("preset «"+m.name+"»");}
    if(m.ctrl&&!m.diff){kinds.add("style"); fields.push("its own style (an older project)");}
    if(d.lyrOn===true)kinds.add("kinetic");
    Object.keys(d).forEach(k=>{if(k==="lyrOn")return; kinds.add(chgKindOf(k)); fields.push(chgLabel(k));});}
  const cw=(c.words||[]).map(w=>w.i>=0?ws[w.i]:null).filter(Boolean);
  if(cw.some(w=>w.title))kinds.add("title");
  const wk=cw.filter(w=>w.accent||w.fx||w.fx2||w.paint||w.fxc);
  if(wk.length){kinds.add("words"); fields.push("words: "+wk.map(w=>String(w.word||w.text||"").replace(/[.,!?]+$/,"")).join(", "));}
  return {kinds:CHG_ORDER.filter(x=>kinds.has(x)), fields:[...new Set(fields)]};
}
function chgTip(ch){return ch.kinds.map(x=>CHG_KIND[x].n).join(" · ")+(ch.fields.length?"\n"+ch.fields.join(", "):"");}
function chgStripes(c,cls){   // → HTML: one coloured stripe per kind of change (or "")
  const ch=capChanges(c); if(!ch||!ch.kinds.length)return "";
  const tip=chgTip(ch).replace(/&/g,"&amp;").replace(/'/g,"&#39;").replace(/</g,"&lt;");
  return "<span class='"+(cls||"cchg")+"' title='"+tip+"'>"+ch.kinds.map(x=>"<i style='background:"+CHG_KIND[x].c+"'></i>").join("")+"</span>";
}
// ---- the dots in Style while one caption is edited
function chgMarkStyle(){
  const pane=document.querySelector("#quickPanel .ipane[data-ip='style']")||$("panelContent"); if(!pane)return;
  pane.querySelectorAll(".row.ovr").forEach(r=>{r.classList.remove("ovr"); const d=r.querySelector(".ovrdot"); if(d)d.remove();});
  pane.querySelectorAll(".ovrsec").forEach(x=>x.remove());
  if(typeof _sentEdit==="undefined"||!_sentEdit)return;
  const m=_sentEdit.rec, d=chgDiff(m), start=_sentEdit.base;   // the dot = back to ALL captions (also over the caption's preset)
  Object.keys(d).forEach(k=>{const el=$(k); const row=el&&el.closest(".row"); if(!row||!(pane.contains(row)||row.closest(".kfly")))return;
    row.classList.add("ovr"); const b=document.createElement("button"); b.type="button"; b.className="ovrdot";
    b.style.background=CHG_KIND[chgKindOf(k)].c; b.title=(m.name&&!((m.diff||{}).hasOwnProperty(k))?"From this caption's preset «"+m.name+"». ":"")+"This caption's own value. Click — as all captions";
    b.onclick=e=>{e.preventDefault(); e.stopPropagation(); chgResetField(k,start[k]);};
    const lb=row.querySelector("label"); (lb||row).insertBefore(b,(lb||row).firstChild);});
  // a closed section still shows that something inside it is this caption's own: a dot per kind on its header
  const secs=new Map();
  Object.keys(d).forEach(k=>{const el=$(k); if(!el||!(pane.contains(el)||el.closest(".kfly")))return; let g=el.closest("details")||((el.closest(".kfly")&&_kfOpen)?_kfOpen.g.closest("details"):null);
    while(g){const sm=g.querySelector(":scope>summary"); if(sm){if(!secs.has(sm))secs.set(sm,new Set()); secs.get(sm).add(chgKindOf(k));} g=g.parentElement&&g.parentElement.closest("details");}});
  secs.forEach((kinds,sm)=>{const w=document.createElement("span"); w.className="ovrsec"; w.title="Changed for this caption only";
    w.innerHTML=CHG_ORDER.filter(x=>kinds.has(x)).map(x=>"<i style='background:"+CHG_KIND[x].c+"'></i>").join("");
    const t=[...sm.children].find(x=>x.textContent.trim().length>2&&!x.querySelector("input"));
    if(t)t.after(w); else sm.appendChild(w);});
  const bar=$("sentEditBar"), n=Object.keys(d).length;
  if(bar){let s=bar.querySelector(".ovrsum"); if(!s){s=document.createElement("div"); s.className="ovrsum"; bar.firstChild.appendChild(s);}
    s.textContent=n?("● "+n+" own change"+(n>1?"s":"")+" — the dot on a field = only this caption; click it — as all captions"):"No own changes yet — everything as all captions";}
}
function chgResetField(k,v){
  const el=$(k); if(!el)return;
  if(el.type==="checkbox")el.checked=!!v; else el.value=(v==null?"":v);
  if(el.tagName==="SELECT"&&el.dataset)el.dataset.want=el.value;
  el.dispatchEvent(new Event("input",{bubbles:true})); el.dispatchEvent(new Event("change",{bubbles:true}));
  setTimeout(chgMarkStyle,0);
  setStatus("↺ «"+chgLabel(k)+"» — as all captions again.","ok");
}
(function(){let t=null; const go=()=>{clearTimeout(t); t=setTimeout(()=>{chgMarkStyle(); if(typeof txtView!=="undefined"&&txtView==="caps"&&typeof renderCapsView==="function")renderCapsView();},250);};
  document.addEventListener("input",e=>{if(typeof _sentEdit!=="undefined"&&_sentEdit&&e.target&&e.target.closest&&e.target.closest("#quickPanel,#panelContent,.kfly"))go();},true);
  document.addEventListener("change",e=>{if(typeof _sentEdit!=="undefined"&&_sentEdit&&e.target&&e.target.closest&&e.target.closest("#quickPanel,#panelContent,.kfly"))go();},true);})();

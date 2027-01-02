{
const KIND={cap:["Captions","Титри на весь ролик, слово за словом у такт озвучці."],kin:["Kinetic","Великі й дрібні слова рухаються по кадру. Для хука або яскравого моменту."],title:["Title","Один заголовок двома шрифтами, усі слова одразу."]};
const MOOD={loud:"Гучні",calm:"Спокійні",pro:"Елегантні",fun:"Грайливі",hand:"Від руки"};
// id · name in Assembler · mood · new · what it is
const D=[
["cap-bone-gold","Bone + Gold","calm",1,"Два рядки від лівого краю, другий золотий. Спокійно й дорого."],
["cap-chat-bubble","Chat Bubble","fun",1,"Репліки як у месенджері: крапки «друкує», бульбашка росте зі словами. Для діалогів."],
["cap-ink-strip","Ink Strip","loud",1,"Один рядок на чорній смузі, ключове слово червоне."],
["cap-marker-word","Marker Word","hand",1,"Тонкий шрифт, а ключове слово написане маркером."],
["cap-orange-keyword","Orange Keyword","loud",1,"Один жирний рядок, ключове слово помаранчеве."],
["cap-quiet-serif","Quiet Serif","pro",1,"Тонкий курсив без прикрас. Для особистої історії."],
["cap-scribble-circle","Scribble Circle","hand",1,"Ключове слово обводить ручка, як від руки."],
["cap-taped-labels","Taped Labels","loud",1,"Рвані наліпки, чорна й червона. Дуже помітно."],
["cap-two-fonts","Two Fonts","pro",1,"Один рядок: курсив і жирний разом. Схоже на документальне кіно."],
["cap-word-box","Word Box","loud",1,"Одне слово на екрані в червоній плашці. Швидкий ритм."],
["cap-difference","Difference","pro",1,"Колір, протилежний до картинки: на червоному бірюзовий, на синьому жовтий."],
["cap-bold-plate","Bold plate","calm",0,"Білі літери на темній плашці. Читається на будь-якому фоні."],
["cap-clean-grotesk","Clean Grotesk","calm",0,"Плашка під кожен рядок, поточне слово жовте."],
["cap-clean-white","Clean White","calm",0,"Білі вузькі літери з тінню, нічого зайвого."],
["cap-double-stroke-karaoke","Double stroke karaoke","loud",0,"Подвійна обводка, поточне слово жовте."],
["cap-editorial-serif","Editorial Serif","pro",0,"Журнальний шрифт із засічками."],
["cap-fatface-glow","Fatface Glow","pro",0,"Контрастний серіф зі світінням."],
["cap-highlight-box","Highlight box","loud",0,"Червона рамка стрибає по словах."],
["cap-karaoke-pop","Karaoke pop","loud",0,"Високі літери з товстою чорною обводкою."],
["cap-line-bold","Line Bold","calm",0,"Два рядки: жирним стає той, який зараз звучить."],
["cap-marker-hand","Marker Hand","hand",0,"Усе написано маркером, з обводкою."],
["cap-neon-glow","Neon glow","fun",0,"Округлі літери, поточне слово блакитне."],
["cap-poster-block","Poster Block","fun",0,"Масивні літери на червоних блоках."],
["cap-retro-pop","Retro Pop","fun",0,"Ретро-шрифт із сімдесятих."],
["cap-shdw-boxkaraoke","Shadow box karaoke","loud",0,"Білі плашки з твердою тінню, поточне слово помаранчеве."],
["cap-white-per-line-plate","White per-line plate","calm",0,"Біла плашка під кожен рядок, як у соцмережах."],
["cap-wide-tech","Wide Tech","loud",0,"Широкі технічні літери, слово в м’ятній рамці."],
["kin-letter-trail","Letter Trail","loud",1,"Букви виростають одна за одною, головне слово синє."],
["kin-letter-blur","Letter Blur","pro",1,"Букви виходять із розмиття, головне слово світиться."],
["kin-mixed-lockup","Mixed Lockup","loud",1,"Гігантські вузькі літери й жовтий курсив."],
["kin-gold-hero","Gold Hero","pro",1,"Золоте слово відкривається зліва направо."],
["kin-reflection","Reflection","pro",1,"Слово виринає з води, під ним відображення."],
["kin-slide-stack","Slide Stack","calm",1,"Дрібне заїжджає збоку, велике знизу. Усе біле."],
["kin-difference","Difference","hand",1,"Головне слово рукописне, його колір протилежний до картинки."],
["kin-serif-bold","Serif","pro",0,"Жирний серіф, синє з жовтим."],
["kin-serif-script","Serif + pink script","fun",0,"Серіф і рожевий рукописний."],
["kin-bold-sans","Sans","loud",0,"Високі помаранчеві літери, гучно."],
["kin-editorial","Editorial","pro",0,"Курсив із засічками й простий шрифт поруч."],
["kin-poster","Poster","loud",0,"Як афіша: вузько, високо, біло."],
["kin-marker-pop","Pop","fun",0,"Круглий рукописний, салатовий акцент."],
["kin-handwritten","Handwritten","hand",0,"Написано від руки, кремове з жовтим."],
["kin-slab","Slab","loud",0,"Важкі брускові літери, блакитні."],
["kin-luxe","Luxe","pro",0,"Золотий серіф, преміум."],
["kin-street","Street","loud",0,"Зелений неон з обводкою, вулична афіша."],
["kin-soft-round","Soft","calm",0,"М’який округлий рожевий."],
["kin-script-mix","Script","hand",0,"Вузькі літери й червоний рукопис."],
["kin-doodle","Doodle","fun",0,"Мультяшні літери з обводкою."],
["kin-ink","Ink","hand",0,"Темний маркер. Лише для світлого фону."],
["kin-sticker","Sticker","fun",0,"Літери як вирізані наліпки."],
["kin-fatface","Fatface","pro",0,"Контрастний серіф, помаранчевий."],
["kin-instrument","Instrument","pro",0,"Тонкий великий курсив, легкий і чистий."],
["kin-marker-hand","Marker","hand",0,"Жовтий маркер, великий і грубий."],
["kin-retro","Retro","fun",0,"Ретро, рожеве з кремовим."],
["kin-tech-wide","Tech","loud",0,"Широкі технічні літери."],
["kin-serif-duo","Serif duo","pro",0,"Прямий серіф і рожевий курсив."],
["kin-block-poster","Block","fun",0,"Блакитні блокові літери з обводкою."],
["kin-tactile","Tactile","hand",0,"Нерівні літери, ніби дряпані."],
["title-band-script","Band + Script","pro",1,"Фіолетова смуга з м’якими краями й рукопис."],
["title-slanted-ribbon","Slanted Ribbon","loud",1,"Жовта скошена стрічка."],
["title-soft-band","Soft Band","loud",1,"Рожева смуга під першим рядком."],
["title-soft-band-low","Soft Band Low","loud",1,"Бірюзова смуга під другим рядком."],
["title-scribble-circle","Scribble Circle","hand",1,"Головне слово обводить ручка, як від руки."],
["title-taped-labels","Taped Labels","loud",1,"Два рвані клапті, чорний і червоний."],
["title-caps-script","Caps + Script","pro",0,"Високі літери й пензлик."],
["title-handwritten","Handwritten","hand",0,"Обидва рядки від руки."],
["title-lilac-caps-script","Lilac Caps + Script","fun",0,"Бузкові літери й жирний рукопис."],
["title-sans-script","Sans + Script","fun",0,"Простий шрифт і рожевий рукопис."],
["title-sans-serif","Sans + Serif","calm",0,"Простий шрифт і жовтий серіф."],
["title-serif-script","Serif + Script","pro",0,"Найтонша пара: серіф і каліграфія."],
["title-white-band","White Band","calm",0,"Чорне на білій плашці."]
].map(([id,n,m,w,d])=>({id,n,m,w,d,k:id.split("-")[0]}));
const BY=Object.fromEntries(D.map(x=>[x.id,x])), WHERE=["Весь ролик","Хук","Заголовок","Один момент"], DEF={cap:0,kin:1,title:2}, PAGE="https://claude.ai/artifact/7zwv5C5FUy2HBt34H9MDyc";
// plain font pairs: the same look in other letters. The rest have something of their own (a plate, a pen, a move)
const LOCK=["letter-trail","letter-blur","mixed-lockup","gold-hero","reflection","slide-stack","difference"].map(x=>"kin-"+x);
const VAR=new Set([..."clean-white double-stroke-karaoke editorial-serif fatface-glow marker-hand neon-glow retro-pop karaoke-pop".split(" ").map(x=>"cap-"+x),...D.filter(x=>x.k==="kin"&&!LOCK.includes(x.id)).map(x=>x.id),..."caps-script handwritten lilac-caps-script sans-script sans-serif serif-script".split(" ").map(x=>"title-"+x)]);
const VN={cap:["Варіанти простих титрів","Один принцип, різні шрифти. Без плашок та інших елементів."],kin:["Варіанти: пари шрифтів","Одна розкладка, різні пари шрифтів і кольори. Анімацію вибираєш у налаштуваннях."],title:["Варіанти: пари шрифтів","Два рядки, два шрифти, без смуг і наліпок."]};
// Motion of Assembler: name, In, by word, Out, only Kinetic
const MO=[["Still","none","none","none"],["Apple style","none","apple","fade"],["Float","rise","none","fade"],["Soft pop","pop","none","fade"],["Kick","fade","pulse","fade"],["Word rise","none","rise","fade"],["Word pop","none","pop","fade"],["Typewriter","none","typing","fade"],["Word by word","none","type","fade"],["Up and sink","rise","none","sink"],["Snap","snap","none","none"],["Letter trail","none","trail","none",1],["Letter blur","none","blur","fade",1],["Slide + rise","none","stack","none",1],["Blur + land","none","lockup","fade",1],["Wipe","none","wipe","fade",1],["Out of water","none","reflect","fade",1]];
const SAMPLE=["You work out at home every single day?","Just 15 minutes in my living room","No gym, no equipment, just me and a mat"], WAS="You work out at home?|Every single morning|Just 15 minutes a day|In my living room";
const TINT={cap:"#ff6a55",kin:"#a78bfa",title:"#e8ad33"}, FILL={cap:"#ff3a22",kin:"#7c3aed",title:"#9a6b0a"}, SHORT={cap:"титри на весь ролик",kin:"слова рухаються по кадру",title:"заголовок угорі"};
const esc=t=>String(t).replace(/[&<>"']/g,c=>"&#"+c.charCodeAt(0)+";"), clone=o=>JSON.parse(JSON.stringify(o)), still=matchMedia("(prefers-reduced-motion:reduce)").matches;
const hex=a=>"#"+a.slice(0,3).map(n=>(+n).toString(16).padStart(2,"0")).join(""), arr=(h,a)=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)).concat(a==null?255:a);
const fname=f=>f.split("/").pop().replace(/\.(ttf|otf)$/,"").replace(/_/g," ").replace(/([a-z])([A-Z])/g,"$1 $2").replace(/-/g," ").replace("Inter 24pt","Inter").replace(/ Regular$/,"");
const xs=v=>Math.abs(v)<12?tr("центр"):(v<0?"← ":"→ ")+Math.round(Math.abs(v)/10.8)+"%";
const FL=Object.keys(FONTS).map(f=>[f,fname(f)]).sort((a,b)=>a[1].localeCompare(b[1]));

/* ---- two languages: the Ukrainian text is the key, en.js has the English one */
let LANG="en"; try{LANG=localStorage.getItem("asm_lang")||(/^uk/i.test(navigator.language||"")?"ua":"en");}catch(e){LANG=/^uk/i.test(navigator.language||"")?"ua":"en";}
const tr=s=>LANG==="en"&&s?EN[s]||((window.__miss=window.__miss||new Set()).add(s),s):s;
const ST=[]; {const cy=/[А-Яа-яіїєґІЇЄҐ]/, W=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT); while(W.nextNode()){const n=W.currentNode; if(cy.test(n.data)&&!/STYLE|SCRIPT/.test(n.parentNode.tagName))ST.push([n,null,n.data]);} document.querySelectorAll("[aria-label],[placeholder],[title]").forEach(e=>["aria-label","placeholder","title"].forEach(a=>{const v=e.getAttribute(a); if(v&&cy.test(v))ST.push([e,a,v]);}));}
const page=()=>{document.documentElement.lang=LANG==="ua"?"uk":"en"; ST.forEach(([n,a,v])=>{const k=v.trim(), x=v.replace(k,()=>tr(k)); if(a)n.setAttribute(a,x); else n.data=x;}); document.querySelectorAll("#lang span").forEach(b=>b.classList.toggle("on",b.dataset.g===LANG));}; page();

/* ---- what the person set: kept in this browser */
let S={rep:SAMPLE.map(t=>({t,k:[]})),tit:["Home workouts","for women"],tk:null,bg:1,loop:0,tempo:.75,kt:.55,st:0,v:2,ov:{}}, sel=[], kind="all",mood="",q="";
try{const x=JSON.parse(localStorage.getItem("asm_fit")||"null"); if(x&&Array.isArray(x.rep)&&x.rep.length)S={...S,...x,...(x.rep.map(r=>r.t).join("|")===WAS?{rep:S.rep}:{}),...(x.v!==2?{v:2,...(!x.tempo||x.tempo===1?{tempo:.75}:{})}:{})}; /* v2: slower by default, so that the motion is seen */ if(!(S.bg>0&&S.bg<11))S.bg=1;}catch(e){}
try{sel=JSON.parse(localStorage.getItem("asm_pick")||"[]").filter(x=>BY[x.id])}catch(e){}
const save=()=>{try{localStorage.setItem("asm_pick",JSON.stringify(sel)); localStorage.setItem("asm_fit",JSON.stringify(S));}catch(e){}};
let cur=BY[location.hash.slice(1)]?location.hash.slice(1):"cap-bone-gold";
const OV=id=>S.ov[id]||{}, setOv=(id,k,v)=>{const o={...OV(id)}; if(v==null||v==="")delete o[k]; else o[k]=v; if(Object.keys(o).length)S.ov[id]=o; else delete S.ov[id]; save();};

/* ---- a style with the person's changes on it */
const CF={ // colour key → where it lives in the style
  text:["text_color"],pen:["accent","pen"],l2:["line2_color"],key:["accent","color"],kplate:["accent","plate","color"],kar:["karaoke","active_color"],box:["karaoke_plate","color"],plate:["plate","color"],plate2:["plate","color2"],g1:["gradient","colors",0],g2:["gradient","colors",1]};
const at=(o,p)=>p.reduce((a,k)=>a&&a[k],o), put=(o,p,v)=>{const l=p[p.length-1]; let a=o; p.slice(0,-1).forEach(k=>a=a[k]); a[l]=v;};
const circled=id=>((STY[id].accent||{}).motion2)==="circle";
const one=id=>id==="title-scribble-circle", TOP=1450, y0of=id=>BY[id].k==="kin"?1037:BY[id].k==="title"?TOP:STY[id].margin_bottom; // a title stands at the top of the frame
const isBl=id=>!!(STY[id].blend||(BY[id].k==="kin"&&(LOOKS[STY[id].lyrics.look]||{}).blend)); /* ◐ Difference: the picture gives the colour */
function colorsOf(id){const x=BY[id], s=STY[id]; if(s.blend)return []; if(x.k==="kin"){const c=kinCfg(s).colors, h=Array.isArray(c.hero[0])?c.hero:[c.hero]; if(isBl(id))return [["small","Решта слів",c.small]]; return [["h1","Головні слова",h[0]],...(h[1]?[["h2","Другий колір",h[1]]]:[]),["mid","Акцент",c.mid],["small","Решта слів",c.small]];}
  const chat=(s.plate||{}).shape==="bubble", L=[]; const add=(k,l)=>{const v=at(s,CF[k]); if(v)L.push([k,l,v]);};
  if(chat){add("plate","Бульбашка А"); add("text","Текст А"); add("plate2","Бульбашка Б"); add("l2","Текст Б"); add("key","Ключове слово"); return L;}
  if(s.gradient.on_text){add("g1","Градієнт"); add("g2","Градієнт, низ");} else add("text",s.line2_color?"Перший рядок":"Текст");
  if(s.line2_color)add("l2","Другий рядок"); add("key",x.k==="title"&&!one(id)?"Другий рядок":"Ключове слово"); if(circled(id))add("pen","Ручка");
  if(((s.accent||{}).plate||{}).enabled)add("kplate","Плашка слова"); if(s.karaoke.enabled)add("kar","Слово, що звучить"); if(s.karaoke_plate.enabled)add("box","Рамка слова");
  if(s.plate.enabled){add("plate","Плашка"); if(s.plate.color2)add("plate2","Друга плашка");} return L;}
function dress(id,base,raw){const x=BY[id], o=raw?(({x,y})=>({...(x!=null?{x}:{}),...(y!=null?{y}:{})}))(OV(id)):OV(id), /* "before" stays where the person put the caption */ st=clone(base||STY[id]), A=st.animation=st.animation||{type:"none",in:"none",out:"none"}, k={};
  if(o.an!=null&&MO[o.an]){[,A.in,A.type,A.out]=MO[o.an]; if(!A.speed)A.speed=.25; if(!A.io)A.io=.18;}
  if(x.k==="kin"){const c=kinCfg(st); k.base=c.base*(o.sz||100)/100; k.yc=1-(o.y||1037)/1920; k.dx=+o.x||0; k.fonts={}; ["hero","mid","small"].forEach(r=>{if(o["f_"+r])k.fonts[r]=o["f_"+r];});
    k.colors={}; const H=clone(Array.isArray(c.colors.hero[0])?c.colors.hero:[c.colors.hero]); if(o.c_h1)H[0]=arr(o.c_h1); if(o.c_h2&&H[1])H[1]=arr(o.c_h2); k.colors.hero=H; if(o.c_mid)k.colors.mid=arr(o.c_mid); if(o.c_small)k.colors.small=arr(o.c_small);}
  else {if(o.f1)st.font_name=o.f1; if(o.f2){st.accent=st.accent||{}; st.accent.font_name=o.f2;} if(o.sz)st.font_size=Math.round(st.font_size*o.sz/100); if(o.y||x.k==="title")st.margin_bottom=+o.y||TOP;
    for(const c in CF)if(o["c_"+c]&&at(st,CF[c]))put(st,CF[c],arr(o["c_"+c],at(st,CF[c])[3])); if(o.side&&st.plate){st.plate.side=o.side;}}
  return {st,k};}

/* ---- fonts: only those a style needs, before it is drawn */
const FF={}; window.loadFont=f=>FF[f]=FF[f]||(async()=>{const F=FONTS[f]; if(!F)return; try{const r=await fetch(F[0]); if(!r.ok)throw 0; const x=new FontFace(bare(f),await r.arrayBuffer()); await x.load(); document.fonts.add(x); _loadedFonts.add(bare(f));}catch(e){delete FF[f];}})();
/* ---- text → words with time, as if somebody said them */
const tempoOf=id=>(BY[id].k==="kin"?S.kt:S.tempo)||1; /* Kinetic has its own, slower tempo */
function words(id,reps,tempo){const chat=id==="cap-chat-bubble", W=[]; let t=chat?.5:.2; const sp=1/(tempo||tempoOf(id));
  reps.forEach((r,ri)=>{const T=r.t.trim().split(/\s+/).filter(Boolean); T.forEach((w,wi)=>{const d=(.13+.034*w.replace(/[^\p{L}\p{N}]/gu,"").length)*sp; W.push({word:w,start:+t.toFixed(3),end:+(t+d*.9).toFixed(3),ri,wi,...((r.k||[]).includes(wi)?{accent:true}:(r.off||[]).includes(wi)?{off:true}:{}),...(wi===T.length-1?{brk:"soft"}:{}),...(wi===0?{newRep:1}:{}),...(r.s?{side:r.s}:{})}); t+=d+(/[,;:]$/.test(w)?.1*sp:0);}); if(T.length)t+=(chat?.55:.3)*sp;});
  if(W.length)W[W.length-1].end+=.9; return W;}
/* a kinetic caption that is complete stays on the screen for a moment before the next one; the split does not depend on the tempo */
function rest(W,B){let i=0,add=0; B.forEach(b=>{b.forEach((_,j)=>{const w=W[i++]; w.start=+(w.start+add).toFixed(3); w.end=+(w.end+add).toFixed(3); w.brk=j===b.length-1?"soft":"join";}); const w=W[i-1], n=W[i]; if(n)add+=Math.max(0,Math.min(.8,1.45-(n.start+add-w.end)));}); if(W.length)W[W.length-1].end+=.5;}
/* the captions one by one: from, to and the moment that shows each one best */
function groups(E,s){const G=[]; E.forEach(e=>{const g=G[G.length-1]; if(g&&g.E[0].lines===e.lines)g.E.push(e); else G.push({E:[e]});}); return G.map(({E})=>{const e=!E[0].lyric&&(s.karaokeOn||s.kpOn)?E[Math.floor((E.length-1)/2)]:E[E.length-1]; return {E,s:E[0].start,e:E[E.length-1].end,t:e.start+(e.end-e.start)*.6,W:E[0].lines.flat().map(w=>w.start)};});}
async function build(id,card,raw){const x=BY[id], {st,k}=dress(id,null,raw); let F;
  if(x.k==="kin"){F=Object.values(kinCfg(st,k).fonts);} else F=[st.font_name,(st.accent||{}).font_name,(st.karaoke||{}).font_name,(st.karaoke||{}).line_font];
  await Promise.all(F.filter(Boolean).map(loadFont)); let W=[],E,dur;
  if(card){if(x.k==="kin")k.yc=.5; else st.margin_bottom=id==="cap-chat-bubble"?880:960; if(st.scrim)st.scrim.enabled=false;}
  if(x.k==="title"){dur=4.4; const T=S.tit.join(" ").trim().split(/\s+/); E=titleEvents(S.tit,dur,one(id)?(S.tk!=null&&S.tk<T.length?S.tk:T.length-1):null,st);}
  else {const R=card&&x.k==="kin"?[...S.rep].filter(r=>r.t.trim()).sort((a,b)=>a.t.length-b.t.length).slice(0,1).map(r=>({t:r.t.trim().split(/\s+/).slice(-4).join(" ")})):card?S.rep.slice(0,id==="cap-chat-bubble"?3:2):S.rep; W=words(id,R); /* a kinetic card: a few words, so the pair of fonts is seen */ if(!W.length)return {id,ev:[],s:fromEngineStyle(st),W,dur:1,hold:.5,keys:new Map(),keyed:new Set(),sc:[],grp:[]};
    if(x.k==="kin")rest(W,splitBlocks(words(id,R,1),kinCfg(st,k)));
    E=x.k==="kin"?kinEvents(W,st,k):capEvents(W,fromEngineStyle(st),st); dur=Math.max(...E.map(e=>e.end));}
  // what is on the screen, caption by caption and line by line, each word in the colour it really has
  const keys=new Map(), keyed=new Set(), sc=[], cs=fromEngineStyle(st), css=c=>typeof c==="string"?c:"rgb("+c.slice(0,3).join(",")+")", up=t=>cs.textCase==="uppercase"?t.toUpperCase():cs.textCase==="lowercase"?t.toLowerCase():t;
  E.forEach(e=>{if(sc.length&&sc[sc.length-1].src===e.lines){sc[sc.length-1].end=e.end; return;} const c={src:e.lines,end:e.end,L:[]}; sc.push(c);
    if(e.lyric){const F=e.lines.flat(); e.lyric.words.forEach(p=>{(c.L[p.ln]=c.L[p.ln]||[]).push({t:p.text,s:F[p.i].start,big:p.role==="hero"}); if(p.role!=="small")keys.set(F[p.i].start,css(p.color));});}
    else e.lines.forEach((l,li)=>c.L.push(l.map(w=>{if(w.accent)keyed.add(w.start); const k=w.accent?css(cs.accentColor):cs.line2On&&li&&!e.chat?css(cs.line2Color):null; if(k)keys.set(w.start,k); return {t:w.accent&&cs.accCase==="typed"?w.text:up(w.text),s:w.start};})));});
  return {id,ev:E,s:fromEngineStyle(st),W,dur,hold:Math.max(.1,dur-.55),keys,keyed,sc,grp:groups(E,cs)};}
const blC=[0,1].map(()=>{const c=document.createElement("canvas"); c.width=1080; c.height=1920; return c.getContext("2d");});
function paint(g,B,t,playing){if(!B||!B.ev.length)return; if(blMode(B.s)){ /* ◐ the picture under the caption apart, the caption apart: the letters are the picture turned over */
    const [P,C]=blC; P.clearRect(0,0,1080,1920); P.drawImage(g.canvas,0,0,1080,1920); C.clearRect(0,0,1080,1920); ctx=C; video.paused=!playing; STAGE_STYLE=B.s; serverLayout=B.ev; C.save(); try{drawCaptions(t,B.dur,C,1080,1920);}catch(e){console.error(e);} C.restore();
    blDraw(C,1080,1920,(q,w,h)=>q.drawImage(P.canvas,0,0,w,h)); ctx=G0; g.drawImage(C.canvas,0,0); return;}
  ctx=g; video.paused=!playing; STAGE_STYLE=B.s; serverLayout=B.ev; g.save(); try{drawCaptions(t,B.dur,g,1080,1920);}catch(e){console.error(e);} g.restore(); ctx=G0;}
const G0=canvas.getContext("2d");

/* ---- the stage */
const BG=[10,2,3,4,5,6,7,8,9,1].map(n=>"w/"+n+".jpg"); /* the dark drama shot first: every caption reads on it */ let bgi=null, own=null, B=null, t=0, run=true, ended=false, seq=0, dirty=true, act=-1;
const cover=(g,im,W,H)=>{const w=im.videoWidth||im.naturalWidth||im.width,h=im.videoHeight||im.naturalHeight||im.height,k=Math.max(W/w,H/h); g.drawImage(im,(W-w*k)/2,(H-h*k)/2,w*k,h*k);};
function setBg(n){if(n==="own"){bgi=own; dirty=true; bgs(); return;} S.bg=n; save(); bgs(n); fetch(BG[n-1]).then(r=>r.blob()).then(createImageBitmap).then(im=>{if(onBg===n){bgi=im; dirty=true;}}).catch(()=>{});}
let onBg=1; function bgs(n){onBg=n||"own"; $("bgs").innerHTML='<label tabindex="-1">'+tr("Свій кадр")+'<input type="file" id="up" accept="image/*,video/*"></label>'+(own?`<button data-b="own" aria-pressed="${onBg==="own"}" aria-label="${tr("Твій кадр")}" style="background-image:url(${own.toDataURL("image/jpeg",.6)})"></button>`:"")+BG.map((b,i)=>`<button data-b="${i+1}" aria-pressed="${(auto()&&BY[cur].k==="title"?3:onBg)===i+1}" aria-label="${tr("Кадр із нашого відео")} ${i+1}" style="background-image:url(${b})"></button>`).join("");}
$("bgs").onclick=e=>{const b=e.target.closest("button"); if(b){S.bgu=1; setBg(b.dataset.b==="own"?"own":+b.dataset.b);}};
$("bgs").onchange=e=>{const f=e.target.files&&e.target.files[0]; if(f)ownFrame(f);};
function ownFrame(f){const u=URL.createObjectURL(f), L=$("bgs").querySelector("label"), keep=im=>{own=document.createElement("canvas"); own.width=720; own.height=1280; cover(own.getContext("2d"),im,720,1280); URL.revokeObjectURL(u); setBg("own");}, bad=()=>{L.firstChild.textContent=tr("Не відкрилось. JPG або MP4?");};
  if(f.type.startsWith("video")||/\.(mov|mp4|webm)$/i.test(f.name)){const v=document.createElement("video"); v.muted=v.playsInline=true; v.preload="auto"; v.onloadeddata=()=>{v.onseeked=()=>keep(v); v.currentTime=.05;}; v.onerror=bad; v.src=u; v.load();} else {const im=new Image; im.onload=()=>keep(im); im.onerror=bad; im.src=u;}}
$("phone").ondragover=e=>e.preventDefault(); $("phone").ondrop=e=>{e.preventDefault(); const f=e.dataTransfer.files[0]; if(f)ownFrame(f);};
// until a frame is chosen: the close-up, and for a title the man in full height (the top of the picture is free there)
const auto=()=>!S.bgu&&S.bg===1&&onBg!=="own"; let tall=null; fetch(BG[2]).then(r=>r.blob()).then(createImageBitmap).then(im=>{tall=im; dirty=true;}).catch(()=>{});
function frame(g,B,t,playing){const im=auto()&&tall&&B&&BY[B.id].k==="title"?tall:bgi; if(im)cover(g,im,1080,1920); else{g.fillStyle="#4b4957"; g.fillRect(0,0,1080,1920);} paint(g,B,t,playing);}
// the new look is built first and shown whole: nothing of the old one is left in between
/* two modes: the captions play, or one whole caption stands still (S.st) and is turned by hand */
let si=0; const gAt=x=>{let k=0; B.grp.forEach((g,i)=>{if(g.s<=x+.012)k=i;}); return k;}, wordAt=(X,i)=>{const g=X&&X.grp[i], w=g&&X.W.find(w=>Math.abs(w.start-g.W[0])<.002); return w?[w.ri,w.wi]:null;};
const go=x=>{t=Math.max(0,x); run=true; ended=false; dirty=true;}, hold=i=>{if(!B||!B.grp.length)return; si=Math.max(0,Math.min(B.grp.length-1,i)); t=B.grp[si].t; run=false; ended=false; dirty=true;};
/* before and after: while the button is held, the frame shows the style without the person's changes; a short tap shows it for a second */
let was0=null; {const b=$("ba"), P=$("phone"), H=$("bab"); let on=false,t0=0,z=0,k=0; const down=async()=>{if(on)return; on=true; clearTimeout(z); t0=performance.now(); const n=++k, id=cur, X=await build(id,0,1); if(n!==k||id!==cur)return; was0=X; dirty=true; H.textContent=tr("До: без твоїх змін"); P.classList.add("bef");},
  end=()=>{k++; if(!was0)return; was0=null; dirty=true; P.classList.remove("bef"); H.textContent=tr("Після: твої зміни"); if(H.animate)H.animate([{opacity:1},{opacity:1,offset:.7},{opacity:0}],{duration:1100});}, up=()=>{if(!on)return; on=false; clearTimeout(z); z=setTimeout(end,Math.max(0,1000-(performance.now()-t0)));};
  b.onpointerdown=e=>{if(e.button)return; try{b.setPointerCapture(e.pointerId);}catch(_){} down();}; b.onpointerup=b.onpointercancel=b.onlostpointercapture=b.onblur=up; b.oncontextmenu=e=>e.preventDefault();
  b.onkeydown=e=>{if(e.key===" "||e.key==="Enter"){e.preventDefault(); down();}}; b.onkeyup=e=>{if(e.key===" "||e.key==="Enter")up();};}
const mode=st=>{S.st=st; save(); modes();}, flash=()=>{const f=$("pp"); f.innerHTML=ICO[run&&!ended?"play":"stop"]; if(f.animate&&!still)f.animate([{opacity:.95,transform:"translate(-50%,-50%) scale(.8)"},{opacity:.95,offset:.35},{opacity:0,transform:"translate(-50%,-50%) scale(1.25)"}],{duration:620,easing:"ease-out"});};
const play=()=>{if(!B)return; if(S.st){const g=B.grp[si]; mode(0); go(g?g.s-.02:0);} else if(ended)go(0); else run=!run; dirty=true;}, tap=()=>{play(); flash();};
const turn=d=>{if(!B)return; if(S.st)hold((si+d+B.grp.length)%B.grp.length); else {const k=gAt(t); picked=null; mode(1); hold(ended&&d>0?0:k+d);}};
/* where that box stands: a Kinetic one from the words of its whole block (not only those already said), the rest from what is drawn */
let held=false, gAt0=-1, gInk=null; const grabBox=()=>{const G=$("grab"), k=S.st?si:gAt(t); if(held||!B||!B.grp.length||(k===gAt0&&BY[cur].k==="kin"))return; let R=null; const E=B.grp[k].E, l=E[0].lyric;
  if(l){const X=l.words.map(p=>[540+p.x,540+p.x+mLen(p.font,p.size,p.text),l.yc*1920+p.y-p.size*.85,l.yc*1920+p.y+p.size*.3]); R=[Math.min(...X.map(q=>q[0])),Math.max(...X.map(q=>q[1])),Math.min(...X.map(q=>q[2])),Math.max(...X.map(q=>q[3]))];}
  else {if(gAt0===-2)return; const I=inkOf(B,bestT(B)); if(I)R=[80,1000,I.y0,I.y1];}
  gAt0=l?k:-2; G.hidden=!R; if(!R)return; const P=$("phone").getBoundingClientRect(), C=canvas.getBoundingClientRect(), z=C.width/1080, x0=Math.max(0,R[0]-90), x1=Math.min(1080,R[1]+90), y0=Math.max(0,R[2]-110), y1=Math.min(1920,R[3]+110);
  G.style.cssText=`left:${C.left-P.left+x0*z}px;top:${C.top-P.top+y0*z}px;width:${(x1-x0)*z}px;height:${(y1-y0)*z}px;cursor:${canvas.style.cursor}`;};
addEventListener("resize",()=>{gAt0=-1; dirty=true;}); let gTm=0; const reGrab=()=>{clearTimeout(gTm); gTm=setTimeout(()=>{gAt0=-1; grabBox();},120);};
async function rebuild(keep){const n=++seq, b=await build(cur); if(n!==seq)return; const at=S.st?wordAt(B,si):null; B=b; $("ba").hidden=!Object.keys(OV(cur)).some(k=>k!=="x"&&k!=="y"); /* a moved caption alone is nothing to compare */ if(S.st){let k=0; if(at&&B.grp.length)B.grp.forEach((_,i)=>{const w=wordAt(B,i); if(w&&(w[0]<at[0]||(w[0]===at[0]&&w[1]<=at[1])))k=i;}); hold(at?k:si);} else if(!keep){t=0; run=true; ended=false;} else if(ended)t=B.hold; act=-1; dirty=true; reGrab(); marks();}
let last=0; function tick(now){const dt=Math.min(.1,(now-last)/1000); last=now;
  if(B&&run&&!ended&&!gOn&&!calm){t+=dt; if(!S.loop&&t>=B.hold){t=B.hold; ended=true;} else if(S.loop&&t>B.dur+.6)t=0; dirty=true;}
  if(dirty&&B&&!gOn&&!calm){dirty=false; if(was0){const g=S.st&&was0.grp.filter(g=>g.s<=t+.012).pop(); frame(G0,was0,g?g.t:t,!ended&&!S.st);} else frame(G0,B,t,!ended&&!S.st); if(!S.st)si=B.grp.length?gAt(t):0; if(gAt0>=0)grabBox(); $("cn").textContent=B.grp.length>1?si+1+"/"+B.grp.length:""; $("scr").value=Math.min(1000,t/B.dur*1000); ["play","tp"].forEach(i=>{const b=$(i); const k=run&&!ended?"stop":"play"; if(b.dataset.i!==k){b.dataset.i=k; b.innerHTML=ICO[k];} b.setAttribute("aria-label",tr(run&&!ended?"Пауза":"Показати ще раз"));}); lit();}
  requestAnimationFrame(tick);}
$("play").onclick=$("tp").onclick=play; $("cp").onclick=()=>turn(-1); $("cx").onclick=()=>turn(1);
const ICO={play:'<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M7 4.6v14.8a1 1 0 0 0 1.5.86l12-7.4a1 1 0 0 0 0-1.72l-12-7.4A1 1 0 0 0 7 4.6z"/></svg>',stop:'<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="5" y="4" width="5" height="16" rx="1.6"/><rect x="14" y="4" width="5" height="16" rx="1.6"/></svg>'};
/* on a phone the buttons stand on the right; two taps on the empty side bring them there */
const side=()=>{$("mid").classList.toggle("lh",S.hand==="l"); $("hh").hidden=!!S.hand;}; {let z=null; $("mid").addEventListener("click",e=>{if(e.target!==$("mid")||innerWidth>600)return; const p=$("phone").getBoundingClientRect(), k=e.clientY<p.top-14||e.clientY>p.bottom+6?null:e.clientX<p.left?"l":e.clientX>p.right?"r":null, n=performance.now(); if(k&&z&&z[0]===k&&n-z[1]<450){z=null; S.hand=k; save(); side(); sfx("done");} else z=k&&[k,n];});}
const modes=()=>{side(); document.querySelectorAll("#mode button").forEach(b=>b.setAttribute("aria-pressed",+b.dataset.l===+!!S.st)); $("loop").setAttribute("aria-pressed",!!S.loop); $("mid").classList.toggle("stl",!!S.st);};
$("mode").onclick=e=>{const b=e.target.closest("button"); if(!b||+b.dataset.l===+!!S.st)return; if(+b.dataset.l){mode(1); hold(ended?B&&gAt(bestT(B)):gAt(t));} else {mode(0); go(0);}};
$("loop").onclick=()=>{S.loop=S.loop?0:1; save(); modes(); if(ended)go(0);};
$("scr").oninput=e=>{run=false; picked=null; ended=false; t=e.target.value/1000*(B?B.dur:1); if(S.st&&B)hold(gAt(t)); dirty=true;};
/* full screen: the browser's own where there is one, else (iPhone) the frame over the whole page */
const bigOn=on=>{reGrab(); $("phone").classList.toggle("big",on); document.documentElement.style.overflow=on?"hidden":""; $("full").textContent=on?"✕":"⛶"; $("full").setAttribute("aria-label",tr(on?"Закрити":"На весь екран")); if(on&&!S.st)go(0);};
$("full").onclick=()=>{const P=$("phone"); if(P.classList.contains("big"))return bigOn(false); const p=!matchMedia("(pointer:coarse)").matches&&P.requestFullscreen&&P.requestFullscreen(); if(p)p.catch(()=>bigOn(true)); else bigOn(true);};
addEventListener("keydown",e=>{if(e.key==="Escape"&&$("phone").classList.contains("big"))bigOn(false);});
/* the caption is dragged with the mouse or a finger: up and down, a kinetic one sideways too. A finger beside the caption scrolls the page as usual */
{let y0=null,v0=0,x0=0,h0=0,was=false,moved=false,sx=null; const tipOff=()=>{$("tip").hidden=true; try{localStorage.setItem("asm_tip2","1");}catch(_){}}, V=()=>+OV(cur).y||y0of(cur), big=()=>$("phone").classList.contains("big");
  const band=()=>{const v=t; let R=B&&inkOf(B,t); if(!R&&B){t=bestT(B); R=inkOf(B,t);} if(!R){t=v; return null;} return R;};
  /* a finger drags the invisible box over the caption: it has touch-action:none, so the browser knows at once that this is not a scroll, however busy the page is */
  canvas.addEventListener("touchstart",e=>{const T=e.touches[0]; sx=e.touches.length===1?[T.clientX,T.clientY]:null; if(big())e.preventDefault();},{passive:false});
  canvas.addEventListener("touchend",e=>{if(!sx)return; const T=e.changedTouches[0], dx=T.clientX-sx[0], dy=T.clientY-sx[1]; sx=null; if(Math.abs(dx)>42&&Math.abs(dx)>1.5*Math.abs(dy)){sfxFrame(dx<0?1:-1); step(dx<0?1:-1);} else if(Math.hypot(dx,dy)<8){tipOff(); tap();}}); /* a tap: pause or play */
  const grab=$("grab"); grab.oncontextmenu=e=>e.preventDefault(); canvas.onpointerdown=grab.onpointerdown=e=>{if(e.pointerType!=="mouse"&&e.currentTarget===canvas)return; held=true; y0=e.clientY; v0=V(); x0=e.clientX; h0=+OV(cur).x||0; was=run&&!ended; moved=false; e.currentTarget.setPointerCapture(e.pointerId);};
  let wait=0; const again=()=>{if(wait)return; wait=requestAnimationFrame(()=>{wait=0; rebuild(true);});}; /* one build a frame, not one for every move */
  canvas.onpointermove=grab.onpointermove=e=>{if(y0==null)return; if(!moved){if(Math.hypot(e.clientX-x0,e.clientY-y0)<5)return; moved=true; if(!ended){run=false; band();} tipOff();}
    const k=Math.min(canvas.clientHeight/1920,canvas.clientWidth/1080), v=Math.round(Math.max(160,Math.min(1760,v0-(e.clientY-y0)/k))); setOv(cur,"y",v); if(BY[cur].k==="kin"){const h=Math.round(Math.max(-400,Math.min(400,h0+(e.clientX-x0)/k))); setOv(cur,"x",Math.abs(h)<12?null:h); const q=$("r_x"); if(q){q.value=h; q.nextElementSibling.textContent=xs(h);}} again(); const r=$("r_y"); if(r){r.value=v; r.nextElementSibling.textContent=Math.round(v/19.2)+"%";}};
  canvas.onpointerup=canvas.onpointercancel=grab.onpointerup=grab.onpointercancel=e=>{if(y0==null)return; y0=null; held=false; gAt0=-1; pump(); if(moved){if(was)run=true; sets();} else if(e.type==="pointerup"){tipOff(); tap();}};
  try{$("tip").hidden=!!localStorage.getItem("asm_tip2");}catch(_){}}

/* ---- replicas, like Assembler's Captions panel */
let edit=-1, picked=null; const tc=x=>{const s=Math.max(0,x); return Math.floor(s/60)+":"+(s%60).toFixed(1).padStart(4,"0");};
function reps(){const x=BY[cur], P=$("reps");
  if(x.k==="title"){const T=S.tit.join(" ").trim().split(/\s+/); P.innerHTML=`<h3>${tr("Заголовок")}</h3><p class="hint">${tr(one(cur)?"Натисни на слово, яке обвести.":"Другий рядок пишеться другим шрифтом.")}</p><label class="fl">${tr("Перший рядок")}<input class="ttl" id="t0"></label><label class="fl">${tr("Другий рядок")}<input class="ttl" id="t1"></label>${one(cur)?'<div class="ws" id="tws">'+T.map((w,i)=>`<button data-w="${i}" class="${i===(S.tk!=null&&S.tk<T.length?S.tk:T.length-1)?"key":""}">${esc(w)}</button>`).join("")+"</div>":""}`; $("t0").value=S.tit[0]; $("t1").value=S.tit[1]; return;}
  const chat=cur==="cap-chat-bubble";
  P.classList.toggle("lb",STY[cur].karaoke.scope==="line"); P.innerHTML=`<h3>${tr("Репліки")}</h3><p class="hint">${tr("Кожен блок показує титр так, як він стоїть на екрані. ")}${chat?tr("⇄ переносить репліку на інший бік. "):""}${tr(circled(cur)?"Натисни на слово, щоб перейти до нього, а ще раз, щоб обвести його. ":"Натисни на слово, щоб перейти до нього, а ще раз, щоб зробити головним. ")}${tr("Потягни по словах, щоб виділити кілька одразу. ")}${tr("✎ змінює текст.")}</p><ol class="rl">${S.rep.map((r,i)=>`<li class="rp" data-i="${i}"><div class="scs"></div><span class="tl">${chat?'<button data-a="side" aria-label="'+tr("Інший бік")+'">⇄</button>':""}<button data-a="edit" aria-label="${tr("Змінити текст")}">✎</button>${S.rep.length>1?'<button data-a="del" aria-label="'+tr("Прибрати репліку")+'">×</button>':""}</span>${edit===i?'<input aria-label="'+tr("Текст репліки")+'">':""}</li>`).join("")}</ol>
  <div class="addr"><button class="btn" data-a="add">${tr("＋ Репліка")}</button><button class="btn" data-a="smp">${tr("Повернути приклад")}</button></div>
  <details><summary>${tr("Вставити весь скрипт")}</summary><textarea id="scrpt" placeholder="${tr("Кожен рядок стане окремою реплікою")}" aria-label="${tr("Скрипт")}"></textarea><button class="btn" data-a="scr">${tr("Приміряти")}</button></details>`;
  if(edit>=0){const i=P.querySelector(".rp input"); if(i){i.value=S.rep[edit].t; i.focus();}} marks();}
const lum=c=>{const m=c[0]==="#"?hexToRgb(c):c.match(/\d+/g).map(Number); return (m[0]*.3+m[1]*.59+m[2]*.11)/255;}, ink=c=>c?`color:${c}${lum(c)<.34?";background:#efe6ee":""}`:"";
function marks(){if(!B)return; const at=new Map(B.W.map(w=>[w.start,w]));
  if(BY[cur].k==="title"){document.querySelectorAll("#tws .key").forEach(b=>{b.style.cssText=ink([...B.keys.values()][0]); b.classList.add("pen");}); $("reps").style.setProperty("--pen",B.s.accPen||"#ffe14d"); return;}
  document.querySelectorAll("#reps .rp").forEach((c,i)=>{const M=B.sc.filter(x=>x.L.some(l=>l&&l.some(w=>(at.get(w.s)||{}).ri===i)));
    c.querySelector(".scs").innerHTML=M.length?M.map(x=>{const L=x.L.filter(Boolean), n=L.flat().length, s=L[0][0].s; return `<div class="sc${n===1?" one":""}" data-s="${s}"><button class="tc" data-s="${s}" title="${tr("Показати звідси")}">${tc(s)}${n===1?"":" – "+tc(x.end)}</button>${L.map(l=>`<div class="ws">${l.map(w=>`<button data-s="${w.s}" data-w="${(at.get(w.s)||{}).wi??-1}" class="${w.big?"big":""}${B.keyed.has(w.s)?circled(cur)?" pen":lum(B.keys.get(w.s)||"#fff")>.85?" lite":"":""}" style="${ink(B.keys.get(w.s))}">${esc(w.t)}</button>`).join("")}</div>`).join("")}</div>`;}).join(""):'<div class="sc"><span class="tc">'+tr("порожньо")+'</span></div>';}); $("reps").style.setProperty("--pen",circled(cur)&&B.s.accPen||"#ffe14d"); act=-2; lit();}
function lit(){if(!B||BY[cur].k==="title")return; let k=-1; if(!ended||S.loop)B.W.forEach((w,i)=>{if(t>=w.start&&t<w.end+.3)k=i;}); if(!run&&picked!=null){const q=B.W.findIndex(w=>w.start===picked); if(q>=0)k=q;} else if(run)picked=null; if(k===act)return; act=k; const w=B.W[k], P=$("reps");
  P.querySelectorAll(".now").forEach(b=>b.classList.remove("now")); P.querySelectorAll(".sc.on,.ws.on").forEach(b=>b.classList.remove("on")); if(!w)return; const b=P.querySelector(`.ws [data-s="${w.start}"]`); if(b){b.classList.add("now"); b.closest(".sc").classList.add("on"); b.closest(".ws").classList.add("on");}}
let tm=0; const retext=()=>{save(); clearTimeout(tm); tm=setTimeout(()=>{rebuild(); recard();},350);};
/* press a word and drag over the next ones: all of them become key (or stop being, when the first one was). Within one replica */
let rng0=null, rngT=0; {const P=$("reps"), word=e=>{const b=e&&e.closest&&e.closest(".rp .ws [data-w]"); return b&&+b.dataset.w>=0?b:null;}, clear=()=>P.querySelectorAll(".rng").forEach(b=>b.classList.remove("rng"));
  P.addEventListener("pointerdown",e=>{const b=word(e.target); if(!b||e.button||BY[cur].k==="title")return; const i=+b.closest(".rp").dataset.i, j=+b.dataset.w; rng0={id:e.pointerId,rp:b.closest(".rp"),i,a:j,b:j,z:+b.dataset.s,key:BY[cur].k==="kin"?(S.rep[i].k||[]).includes(j):B.keyed.has(+b.dataset.s),on:false}; const g=rng0; if(e.pointerType!=="mouse")setTimeout(()=>{if(rng0===g&&!g.on){g.held=true; b.classList.add("rng"); g.rp.classList.toggle("rem",g.key);}},220);});
  /* sideways the drag starts at once; held for a moment it may go to the next line too, and the page does not scroll */
  P.addEventListener("touchmove",e=>{if(rng0&&(rng0.on||rng0.held)&&e.cancelable)e.preventDefault();},{passive:false});
  addEventListener("pointermove",e=>{const g=rng0; if(!g||e.pointerId!==g.id)return; const b=word(document.elementFromPoint(e.clientX,e.clientY)); if(!b||b.closest(".rp")!==g.rp)return; const j=+b.dataset.w; if(j===g.b&&(g.on||j===g.a))return; g.b=j; g.on=true; run=false; const lo=Math.min(g.a,j), hi=Math.max(g.a,j); g.rp.querySelectorAll(".ws [data-w]").forEach(q=>{const w=+q.dataset.w; q.classList.toggle("rng",w>=lo&&w<=hi);}); g.rp.classList.toggle("rem",g.key); if(sfxReady())sfxHit(SFX_SCALE[(hi-lo)%SFX_SCALE.length],_sfxAc.currentTime+.005);});
  const end=e=>{const g=rng0; if(!g||e.pointerId!==g.id)return; rng0=null; clear(); if(!g.on)return; if(e.type==="pointercancel")return; rngT=performance.now(); const lo=Math.min(g.a,g.b), hi=Math.max(g.a,g.b), r=S.rep[g.i]; r.k=r.k||[]; r.off=r.off||[];
    g.rp.querySelectorAll(".sc").forEach(c=>{const M=[...c.querySelectorAll(".ws [data-w]")].map(q=>+q.dataset.w), W=M.filter(w=>w>=lo&&w<=hi); if(!W.length)return; const kin=BY[cur].k==="kin"; if(!kin)r.off=r.off.filter(x=>!M.includes(x));
      if(g.key){r.k=r.k.filter(x=>!W.includes(x)); if(!kin&&STY[cur].auto_accent&&!M.some(m=>r.k.includes(m)))r.off.push(W[0]);} else r.k=[...r.k.filter(x=>!(circled(cur)?M:W).includes(x)),...W];});
    save(); ended=false; picked=null; if(S.st)hold(gAt(g.z)); else {const v=B.grp[gAt(g.z)]; if(v)t=v.t; run=false;} act=-2; rebuild(true); recard();};
  addEventListener("pointerup",end); addEventListener("pointercancel",end);}
$("reps").onclick=e=>{if(performance.now()-rngT<350)return; const b=e.target.closest("button"); if(!b)return; const c=b.closest(".rp"), i=c?+c.dataset.i:-1, a=b.dataset.a;
  if(b.closest("#tws")){S.tk=+b.dataset.w; save(); reps(); rebuild(); recard(); return;}
  if(b.className==="tc"){if(S.st){hold(gAt(+b.dataset.s)); return;} t=Math.max(0,+b.dataset.s-.05); run=true; ended=false; dirty=true; return;}
  if(b.dataset.w!=null&&c){const r=S.rep[i], j=+b.dataset.w, z=+b.dataset.s, w=B.W.find(w=>w.start===z); if(j<0||!w)return;
    if(S.st&&picked!==z){hold(gAt(z)); picked=z; act=-2; return;} if(picked!==z||run){picked=z; run=false; ended=false; const e=B.ev.find(e=>e.start<=z+.001&&e.end>z+.001); t=Math.max(z+.01,Math.min(z+.6,(e?e.end:w.end)-.03)); act=-2; dirty=true; return;}   // the first click only goes to the word
    r.k=r.k||[]; r.off=r.off||[];
    if(BY[cur].k==="kin")r.k=r.k.includes(j)?r.k.filter(x=>x!==j):[...r.k,j];
    else {const mates=[...b.closest(".sc").querySelectorAll(".ws [data-w]")].map(q=>+q.dataset.w), on=B.keyed.has(z); r.off=r.off.filter(x=>!mates.includes(x)); if(on){r.k=r.k.filter(x=>x!==j); if(STY[cur].auto_accent&&!mates.some(m=>r.k.includes(m)))r.off.push(j);} else r.k=[...(circled(cur)?r.k.filter(x=>!mates.includes(x)):r.k),j];}   // one pen, one word
    save(); rebuild(true); recard(); return;}
  if(a==="edit"){edit=edit===i?-1:i; reps();}
  else if(a==="del"){S.rep.splice(i,1); edit=-1; reps(); retext();}
  else if(a==="side"){const w=B&&B.W.find(w=>w.ri===i), v=w&&B.ev.find(v=>v.lines.flat()[0].start===w.start); S.rep[i].s=v&&v.chat&&v.chat.me?"l":"r"; retext();}
  else if(a==="add"){S.rep.push({t:"New line here",k:[]}); edit=S.rep.length-1; reps(); retext();}
  else if(a==="smp"){S.rep=SAMPLE.map(t=>({t,k:[]})); edit=-1; reps(); retext();}
  else if(a==="scr"){const L=$("scrpt").value.split(/\n+/).map(x=>x.trim()).filter(Boolean).slice(0,60); if(L.length){S.rep=L.map(t=>({t:t.slice(0,300),k:[]})); edit=-1; reps(); retext();}}};
$("reps").addEventListener("input",e=>{const c=e.target.closest(".rp"); if(c){const r=S.rep[+c.dataset.i]; r.t=e.target.value; r.k=[]; r.off=[]; retext();} else if(/^t[01]$/.test(e.target.id)){S.tit[+e.target.id[1]]=e.target.value; S.tk=null; retext();}});
$("reps").addEventListener("keydown",e=>{if(e.key==="Enter"&&e.target.closest(".rp")&&e.target.tagName==="INPUT"){edit=-1; reps();}});
$("reps").addEventListener("change",e=>{if(e.target.id==="t0"||e.target.id==="t1"){if(one(cur))reps();}});

/* ---- settings */
const own2=id=>{const A=STY[id].animation||{}; return MO.findIndex(m=>m[1]===(A.in||"none")&&m[2]===(A.type||"none")&&m[3]===(A.out||"none"));};
const pickF=(k,l,v,none)=>{l=tr(l); none=none&&tr(none); return `<div class="fl"><span id="l_${k}">${l}</span><div class="fp" data-fp="${k}"><button class="fn" data-fk="${k}" aria-describedby="l_${k}">${v?esc(fname(v)):none}</button><button data-st="-1" aria-label="${tr("Попередній шрифт")}">▲</button><button data-st="1" aria-label="${tr("Наступний шрифт")}">▼</button><span class="all">☰<select data-f="${k}" aria-label="${l}: ${tr("увесь список")}">${none?`<option value="">${none}</option>`:""}${FL.map(([f,n])=>`<option value="${esc(f)}"${f===v?" selected":""}>${esc(n)}</option>`).join("")}</select></span></div></div>`;};
// up and down: the next font, at once, and the picture stays where it is
let ft=0; function fstep(k,d){const P=$("sets").querySelector(`[data-fp="${k}"]`), E=P.querySelector("select"), n=E.options.length, i=(E.selectedIndex+d+n)%n; E.selectedIndex=i; setOv(cur,k,E.value); P.querySelector(".fn").textContent=E.options[i].text; rebuild(true); [1,2].forEach(j=>{const f=E.options[(i+d*j+n*2)%n].value; if(f)loadFont(f);}); undo(); clearTimeout(ft); ft=setTimeout(()=>recard(cur),350);}
const undo=()=>{const v=$("sets").querySelector(".svs"); if(S.ov[cur]&&!v.querySelector("[data-x]"))v.insertAdjacentHTML("afterbegin",'<button class="btn" data-x="1">'+tr("Скинути зміни")+'</button>');};
$("sets").addEventListener("keydown",e=>{const k=e.target.dataset.fk||(e.target.dataset.st&&e.target.closest(".fp").dataset.fp); if(k&&(e.key==="ArrowDown"||e.key==="ArrowUp")){e.preventDefault(); fstep(k,e.key==="ArrowDown"?1:-1);}});
function sets(){const x=BY[cur], o=OV(cur), s=STY[cur], K=x.k==="kin", chat=cur==="cap-chat-bubble", kf=K?kinCfg(s).fonts:null, y=+o.y||y0of(cur), nat=own2(cur), G=D.filter(z=>z.k===x.k&&VAR.has(z.id));
  $("sets").innerHTML=`<h3>${tr("Налаштування")}</h3><p class="hint">${tr("Зміни видно одразу. Дизайнер отримає лише те, що ти змінив.")}</p>`
  +(VAR.has(cur)?`<div class="st"><h4>${tr("Варіант")}</h4><select id="vr" aria-label="${tr("Варіант")}">${G.map(z=>`<option value="${z.id}"${z.id===cur?" selected":""}>${z.n}</option>`).join("")}</select></div>`:"")
  +(chat?`<div class="st"><h4>${tr("Розмова починається")}</h4><div class="cp">${[["","Зліва"],["start-right","Справа"],["left","Усе зліва"],["right","Усе справа"]].map(([v,l])=>`<button data-s="${v}" aria-pressed="${(o.side||"")===v}">${tr(l)}</button>`).join("")}</div></div>`:
  `<div class="st"><h4 class="mo">${tr("Анімація")}<span>${o.an!=null?MO[o.an][0]:nat>=0?MO[nat][0]:tr("як у стилі")}</span></h4><div class="cp"><button data-m="" aria-pressed="${o.an==null}">${tr("Як у стилі")}${nat>=0?": "+MO[nat][0]:""}</button>${MO.map((m,i)=>(m[4]&&!K)||i===nat?"":`<button data-m="${i}" aria-pressed="${o.an===i}">${m[0]}</button>`).join("")}</div></div>`)
  +`<div class="st"><h4>${tr("Шрифти")}</h4><p class="hint">${tr("Натисни на назву й гортай стрілками ↑ ↓")}</p>${K?pickF("f_hero","Головні слова",o.f_hero||kf.hero)+pickF("f_mid","Акцент",o.f_mid||kf.mid)+pickF("f_small","Решта слів",o.f_small||kf.small):pickF("f1",x.k==="title"&&!one(cur)?"Перший рядок":"Основний",o.f1||s.font_name)+(chat?"":pickF("f2",x.k==="title"&&!one(cur)?"Другий рядок":"Ключове слово",o.f2||(s.accent||{}).font_name,"Як основний"))}</div>`
  +(colorsOf(cur).length?`<div class="st"><h4>${tr("Кольори")}</h4><div class="cl">${colorsOf(cur).map(([k,l,v])=>`<label><input type="color" data-c="${k}" value="${o["c_"+k]||hex(v)}">${tr(l)}</label>`).join("")}</div></div>`:"")
  +`<div class="st">${[["sz","Розмір",50,170,o.sz||100,"%"],["y","Висота",160,1760,y,"%"],...(K?[["x","Вбік",-400,400,+o.x||0,""]]:[]),["tempo","Темп",30,160,Math.round(tempoOf(cur)*100),"%"]].filter(r=>!(r[0]==="tempo"&&x.k==="title")).map(([k,l,a,b,v,u])=>`<label class="rg">${tr(l)}<input type="range" id="r_${k}" data-r="${k}" min="${a}" max="${b}" value="${v}"><output>${k==="x"?xs(v):(k==="y"?Math.round(v/19.2):v)+u}</output></label>`).join("")}</div>`
  +`<div class="svs">${S.ov[cur]?'<button class="btn" data-x="1">'+tr("Скинути зміни")+'</button>':""}<button class="btn" id="gif"${dl?"":" hidden"}>${tr("Зберегти приклад")}</button>${K?"":`<button class="btn" id="jsn"${dl?"":" hidden"} title="${tr("Дизайнер відкриє його в Assembler: Import preset")}">${tr("Файл стилю для дизайнера")}</button>`}</div>`;}
let dl=null; const redo=()=>{rebuild(); recard(cur);};
$("sets").onclick=e=>{const b=e.target.closest("button"); if(!b)return; const d=b.dataset; if(d.st){const P=b.closest(".fp"); fstep(P.dataset.fp,+d.st); P.querySelector(".fn").focus({preventScroll:true}); return;} if(d.fk){b.focus(); return;}
  if(d.m!=null){setOv(cur,"an",d.m===""?null:+d.m); sets(); redo();} else if(d.s!=null){setOv(cur,"side",d.s); S.rep.forEach(r=>delete r.s); save(); sets(); redo();}
  else if(d.x){delete S.ov[cur]; save(); sets(); rebuild(true); recard(cur);} else if(b.id==="gif")saving(b,[cur]); else if(b.id==="jsn")jsn(b);};
let ct=0; $("sets").addEventListener("input",e=>{if(e.target.id==="vr"){stage(e.target.value,1); $("vr").focus(); return;} const d=e.target.dataset, v=e.target.value;
  if(d.f)setOv(cur,d.f,v); else if(d.c)setOv(cur,"c_"+d.c,v); else if(d.r==="tempo"){S[BY[cur].k==="kin"?"kt":"tempo"]=v/100; save();} else if(d.r)setOv(cur,d.r,d.r==="x"&&Math.abs(v)<12?null:+v); else return;
  if(d.r)e.target.nextElementSibling.textContent=d.r==="x"?xs(v):(d.r==="y"?Math.round(v/19.2):v)+"%"; {rebuild(true); clearTimeout(ct); ct=setTimeout(()=>recard(cur),300);}});
$("sets").addEventListener("change",()=>{const y=$("sets").scrollTop, a=document.activeElement, k=a&&a.dataset&&(a.dataset.f||a.dataset.c||a.dataset.r), w=a&&a.type==="color"; if(!w){sets(); $("sets").scrollTop=y; if(k){const n=$("sets").querySelector(`[data-f="${k}"],[data-c="${k}"],[data-r="${k}"]`); if(n)n.focus();}} else undo();});
$("tabs").onclick=e=>{const b=e.target.closest("button"); if(b)document.querySelectorAll("#tabs button").forEach(x=>{x.setAttribute("aria-pressed",x===b); $(x.dataset.t).classList.toggle("off",x!==b);});};

/* ---- saving */
const fileN=id=>"Assembler "+KIND[BY[id].k][0]+" "+BY[id].n.replace(/\+/g,"and");
// the example for the designer: the caption on the chosen frame. It moves: a GIF; it stands: a PNG
const moves=X=>{const x=BY[X.id], a=X.s; return x.k==="kin"||X.id==="cap-chat-bubble"||[a.animIn,a.animType,a.animOut].some(v=>v&&v!=="none")||(x.k!=="title"&&(a.karaokeOn||a.kpOn))||a.accMotion2==="circle"||a.accMotion2==="marker";};
async function gifOf(X,say){const {GIFEncoder,quantize,applyPalette}=await import("./gifenc.js"), W=405,H=720,D=.07, big=document.createElement("canvas"), sm=document.createElement("canvas"); big.width=1080; big.height=1920; sm.width=W; sm.height=H; const g=big.getContext("2d"), q=sm.getContext("2d",{willReadFrequently:true}), N=Math.max(1,Math.round(Math.min(20,X.dur)/D)), E=GIFEncoder(); q.imageSmoothingQuality="high";
    const shot=i=>{frame(g,X,i*D,true); q.drawImage(big,0,0,W,H); return q.getImageData(0,0,W,H).data;}, mix=new Uint8ClampedArray(W*H*4*4); for(let i=0;i<4;i++)mix.set(shot(Math.round(N*(i+.8)/4.6)),i*W*H*4);
    const P=quantize(mix,255); P.length=Math.min(255,P.length); const none=P.length, pal=[...P,[0,0,0]]; let was=null; // one palette; a pixel that did not change is left out, so the still frame costs nothing
    for(let i=0;i<N;i++){const ix=applyPalette(shot(i),P), o=new Uint8Array(ix); if(was)for(let j=0;j<o.length;j++)if(ix[j]===was[j])o[j]=none; was=ix; E.writeFrame(o,W,H,{...(i?{}:{palette:pal}),transparent:true,transparentIndex:none,dispose:1,delay:D*1000}); if(i%3===0){say(Math.round(i/N*100)+"%"); await new Promise(r=>setTimeout(r));}}
    E.finish(); return new Blob([E.bytes()],{type:"image/gif"});}
async function pngOf(X){const c=document.createElement("canvas"); c.width=1080; c.height=1920; frame(c.getContext("2d"),X,bestT(X),false); return new Promise(r=>c.toBlob(r,"image/png"));}
async function example(id,say){const X=await build(id), m=moves(X), d=m?await gifOf(X,say):await pngOf(X); await dl.save({filename:fileN(id)+(m?".gif":".png"),data:d});}
async function saving(b,ids){const T=b.textContent; b.disabled=true; try{for(let i=0;i<ids.length;i++)await example(ids[i],p=>b.textContent=tr("Готую")+" "+(ids.length>1?(i+1)+" "+tr("з")+" "+ids.length+": ":"")+p); b.textContent=tr("Збережено ✓"); sfx("done");}catch(e){b.textContent=tr("Не збереглося, ще раз"); sfx("err");} b.disabled=false; setTimeout(()=>b.textContent=T,2200);}
async function jsn(b){try{await dl.save({filename:fileN(cur)+".json",data:new Blob([JSON.stringify(dress(cur,RAW[cur]).st,null,1)],{type:"application/json"})});}catch(e){}}

/* ---- the grid: every card is drawn by the same engine, with the person's text */
function chips(){const c=k=>k==="all"?D.length:k==="sel"?sel.length:k==="new"?D.filter(x=>x.w).length:D.filter(x=>x.k===k).length;
  $("kinds").innerHTML=[["all","Усі"],["new","Нові"],["cap","Captions"],["kin","Kinetic"],["title","Title"],...(sel.length?[["sel","Вибрані"]]:[])].map(([k,l])=>`<button data-k="${k}" aria-pressed="${kind===k}">${TINT[k]?`<i class="dot" style="--c:${TINT[k]}"></i>`:""}${/[а-яі]/.test(l)?tr(l):l}<small>${c(k)}</small></button>`).join("");
  $("moods").innerHTML=Object.entries(MOOD).map(([k,l])=>`<button data-m="${k}" aria-pressed="${mood===k}">${tr(l)}</button>`).join("");}
const has=id=>sel.some(x=>x.id===id), shown=()=>["cap","kin","title"].flatMap(k=>{const g=D.filter(x=>x.k===k&&(kind==="all"||(kind==="new"?x.w:kind==="sel"?has(x.id):x.k===kind))&&(!mood||x.m===mood)&&(!q||(x.n+" "+x.d+" "+(EN[x.d]||"")).toLowerCase().includes(q))); return [...g.filter(x=>!VAR.has(x.id)),...g.filter(x=>VAR.has(x.id))];});
const card=x=>`<div class="card${x.id===cur?" cur":""}" data-id="${x.id}"><button class="see" aria-label="${tr("Приміряти")} ${x.n}"><span class="pv"><canvas width="440" height="330"></canvas>${x.w?'<span class="new">NEW</span>':""}</span><span class="cap">${x.n}<i>${tr(x.d)}</i></span></button><button class="add" aria-pressed="${has(x.id)}" aria-label="${tr("Вибрати")} ${x.n}"><span>${has(x.id)?"✓":"+"}</span></button></div>`;
function list(){if(WI.size)wheel(); const L=shown(); see.disconnect(); hover=null;
  $("list").innerHTML=L.length?["cap","kin","title"].map(k=>{const g=L.filter(x=>x.k===k), a=g.filter(x=>!VAR.has(x.id)), v=g.filter(x=>VAR.has(x.id)); return g.length?`<h3 class="grp" style="--c:${TINT[k]}">${KIND[k][0]}</h3><p class="gnote">${tr(KIND[k][1])}</p>${a.length?`<div class="grid">${a.map(card).join("")}</div>`:""}${v.length?`<div class="vars"><h4>${tr(VN[k][0])}</h4><p class="gnote">${tr(VN[k][1])}</p><div class="grid">${v.map(card).join("")}</div></div>`:""}`:"";}).join(""):'<p class="none">'+tr("Такого стилю немає. Зніми один із фільтрів або зміни пошук.")+'</p>';
  document.querySelectorAll(".card").forEach(e=>see.observe(e));}
const pad=document.createElement("canvas"); pad.width=1080; pad.height=1920; const pg=pad.getContext("2d");
const lo=document.createElement("canvas"); lo.width=108; lo.height=192; const lg=lo.getContext("2d",{willReadFrequently:true});
// how close the card may look: the caption fills it, never past the edges
// where the caption is on the frame at a moment, null = nothing there
function inkOf(X,t){pg.clearRect(0,0,1080,1920); paint(pg,X,t,false); lg.clearRect(0,0,108,192); lg.drawImage(pad,0,0,108,192); const d=lg.getImageData(0,0,108,192).data; let a=108,b=0,c=192,e=0; for(let y=0;y<192;y++)for(let x=0;x<108;x++)if(d[(y*108+x)*4+3]>60){a=Math.min(a,x);b=Math.max(b,x);c=Math.min(c,y);e=Math.max(e,y);} return b>a?{a,b,c,e,y0:c*10,y1:e*10+10}:null;}
function view(X){const I=inkOf(X,bestT(X)); if(!I)return {z:1,x:0,y:555}; const {a,b,c,e}=I;
  const z=Math.max(1,Math.min(1.55,900/((b-a+1)*10),600/((e-c+1)*10))), w=1080/z, h=810/z; return {z,x:Math.max(0,Math.min(1080-w,(a+b)*5-w/2)),y:(c+e)*5-h/2};}
function cardPaint(cv,X,t,playing){const V=X.v=X.v||view(X);pg.fillStyle=X.id==="kin-ink"?"#d9cbbd":"#4b4957"; pg.fillRect(0,0,1080,1920); if(isBl(X.id)){pg.fillStyle="#cf5a48"; pg.fillRect(0,0,540,1920); pg.fillStyle="#efe5d3"; pg.fillRect(540,0,540,1920);} paint(pg,X,t,playing); cv.getContext("2d").drawImage(pad,V.x,V.y,1080/V.z,810/V.z,0,0,cv.width,cv.height);}
function bestT(X){let b=null,s=-1; const C=[]; X.ev.forEach(e=>{const c=C[C.length-1]; if(c&&c[0].lines===e.lines)c.push(e); else C.push([e]);}); if(!C.length)return 0; if(X.id==="cap-chat-bubble")b=C[C.length-1]; else C.forEach(c=>{const n=c[0].lines.flat().reduce((a,w)=>a+w.text.length,0); if(n>s){s=n; b=c;}});
  const e=!X.ev[0].lyric&&(X.s.karaokeOn||X.s.kpOn)?b[Math.floor((b.length-1)/2)]:b[b.length-1]; return e.start+(e.end-e.start)*.6;}
const queue=[]; let busy=false; async function pump(){if(busy)return; busy=true; while(queue.length&&!calm&&!held){const c=queue.shift(); if(!c.isConnected)continue; const X=await build(c.dataset.id,1); c._x=X; if(hover!==c)cardPaint(c.querySelector("canvas"),X,bestT(X),false); await new Promise(r=>setTimeout(r));} busy=false;}
const see=new IntersectionObserver(E=>E.forEach(({target:c,isIntersecting:on})=>{c._on=on; if(on&&!c._x){c._x=1; queue.push(c); pump();}}),{rootMargin:"200px"});
function recard(id){document.querySelectorAll(".card,.wi").forEach(c=>{if(id&&c.dataset.id!==id)return; if(c._on){if(!queue.includes(c))queue.push(c);} else c._x=null;}); pump();}
let hover=null,h0=0,once=false; const show1=c=>{if(still||hover===c)return; const p=hover; hover=c; once=true; h0=performance.now(); if(p){if(p._x&&p._x.ev)cardPaint(p.querySelector("canvas"),p._x,bestT(p._x),false);} else requestAnimationFrame(live);}; /* a tapped card plays once */ function live(now){if(!hover)return; const X=hover._x; if(once&&X&&X.dur&&now-h0>X.dur*1000){const p=hover; hover=null; once=false; cardPaint(p.querySelector("canvas"),X,bestT(X),false); return;} if(X&&X.ev&&X.ev.length){const t=((now-h0)/1000)%(X.dur+.5); cardPaint(hover.querySelector("canvas"),X,t,true);} requestAnimationFrame(live);}
$("list").addEventListener("pointerover",e=>{if(e.pointerType!=="mouse"||still)return; const c=e.target.closest(".card"); if(c===hover)return; const p=hover; hover=c; once=false; if(p&&p._x&&p._x.ev)cardPaint(p.querySelector("canvas"),p._x,bestT(p._x),false); if(c&&!p){h0=performance.now(); requestAnimationFrame(live);} else h0=performance.now();});
$("list").addEventListener("pointerleave",()=>{const p=hover; hover=null; if(p&&p._x&&p._x.ev)cardPaint(p.querySelector("canvas"),p._x,bestT(p._x),false);});

const seen={cap:"cap-orange-keyword",kin:"kin-letter-trail",title:"title-slanted-ribbon"}; $("kt").onclick=e=>{const b=e.target.closest("button"); if(b&&b.dataset.k!==BY[cur].k)stage(seen[b.dataset.k],1);};
function stage(id,jump){cur=id; was0=null; $("phone").classList.remove("bef"); const x=BY[id]; $("nm").textContent=$("nm2").textContent=x.n; $("ds").textContent=tr(x.d); $("show").style.setProperty("--k",TINT[x.k]); seen[x.k]=id; $("kt").innerHTML=["cap","kin","title"].map(k=>`<button data-k="${k}" aria-pressed="${k===x.k}" style="--c:${TINT[k]};--a:${FILL[k]}"><b>${KIND[k][0]}</b>${tr(SHORT[k])}</button>`).join(""); canvas.style.cursor=x.k==="kin"?"move":"ns-resize"; if(auto())bgs(1); wheel(); $("wy").textContent=`${tr("В Assembler: Style")} → ${KIND[x.k][0]} → ${x.n}`;
  $("pick").textContent=has(id)?tr("Вибрано ✓"):tr("Вибрати"); $("pick").classList.toggle("on",has(id)); document.querySelectorAll(".card").forEach(c=>c.classList.toggle("cur",c.dataset.id===id));
  edit=-1; reps(); sets(); $("sets").scrollTop=0; rebuild(); ahead();
  if(jump)history.replaceState(null,"","#"+id);}
/* our own scroll, frame by frame: the browser's smooth one was dropped on a real phone. The place is measured again on every step, and at the end the page is there for sure */
let gl=0; const glide=(aim,now)=>{const n=++gl, D=document.scrollingElement||document.documentElement, y0=D.scrollTop, set=y=>{D.scrollTop=y;}, max=()=>D.scrollHeight-innerHeight, end=()=>Math.max(0,Math.min(max(),aim(D.scrollTop))); if(now||still){set(end()); return;}
  let s0=0; const T=460, step=q=>{if(n!==gl)return; s0=s0||q; const k=Math.min(1,(q-s0)/T), e=1-Math.pow(1-k,3); set(y0+(end()-y0)*e); if(k<1)requestAnimationFrame(step);}; requestAnimationFrame(step); setTimeout(()=>{if(n===gl){gl++; set(end());}},T+140);};
["touchmove","wheel"].forEach(e=>addEventListener(e,()=>{gl++;},{passive:true}));
/* the frame itself must be on the screen: with the cards above it when they fit, else from its own top */
const frameY=y=>{const p=$("phone").getBoundingClientRect(), s=$("show").getBoundingClientRect(); return y+(innerWidth<=600?p.top-106:p.bottom-s.top+16<=innerHeight?s.top-16:p.top-10);};
const toFrame=()=>{glide(frameY,gOn); if(!S.st)go(0); gal(false);};
/* scrolled below the frame: an arrow up to it; at the frame the same arrow brings back to the place it was pressed at */
let back=null; {const b=$("up2"); let q=0; const upd=()=>{q=0; const p=$("phone").getBoundingClientRect(), low=p.bottom<104+p.height*.35, dn=!low&&back!=null; if(low&&!b._go)back=null; if(gOn||$("phone").classList.contains("big")||(!low&&!dn)){b.hidden=true; return;} b.hidden=false; b.classList.toggle("dn",dn); b.classList.toggle("rt",S.hand==="l"); const l=tr(dn?"Назад до правок":"До прев'ю"); b.title=l; b.setAttribute("aria-label",l);};
  addEventListener("scroll",()=>{q=q||requestAnimationFrame(upd);},{passive:true}); addEventListener("resize",upd);
  b.onclick=()=>{if(b.classList.contains("dn")){const y=back; back=null; glide(()=>y); upd();} else {back=scrollY; b._go=1; setTimeout(()=>{b._go=0; upd();},1200); toFrame();}};}
/* the gallery over the whole page. The chosen card itself flies from the wheel to its place in the grid, and back; the rest comes up around it.
   Only transform and opacity move, and nothing is drawn meanwhile (calm): it stays smooth on a phone */
let gOn=false, calm=false, gRun=0; const gAn=[];
function gal(on){if(on===gOn)return; gOn=on; const n=++gRun, G=$("gal"), sp=$("gsp"), html=document.documentElement; gAn.splice(0).forEach(a=>a.cancel()); const old=$("fly"); if(old)old.remove(); document.querySelectorAll("[data-fly]").forEach(e=>{e.style.visibility=""; delete e.dataset.fly;});
  const mv=!still&&G.animate, ease="cubic-bezier(.22,.9,.24,1)", play=(e,k,o)=>{const a=e.animate(k,o); gAn.push(a); return a;};
  if(on){sp.style.height=G.offsetHeight+"px"; G.classList.add("full"); document.body.classList.add("gopen"); html.style.overflow="hidden"; G.scrollTop=0;}
  const card=G.querySelector(".card.cur"), pv=card&&card.querySelector(".pv"), mid=$("wheel").querySelector(".mid0 canvas"), H=innerHeight; if(on&&card){const q=card.getBoundingClientRect(); if(q.bottom>H-90)G.scrollTop=q.top-(H-q.height)/2;}
  const end=()=>{if(n!==gRun)return; const f=$("fly"); if(f)f.remove(); document.querySelectorAll("[data-fly]").forEach(e=>{e.style.visibility=""; delete e.dataset.fly;}); if(!on){G.classList.remove("full"); sp.style.height=""; document.body.classList.remove("gopen");} gAn.splice(0).forEach(a=>a.cancel()); calm=false; dirty=true; pump();};
  if(!on){html.style.overflow=""; if(B)frame(G0,B,t,!ended&&!S.st);} /* under the closing gallery the frame already shows the new style */  if(!mv){end(); return;} calm=true;
  const g=pv&&pv.getBoundingClientRect(), w=mid&&mid.getBoundingClientRect(), ok=g&&w&&g.bottom>60&&g.top<H&&w.bottom>0&&w.top<H; let long=on?460:300;
  if(ok){const f=document.createElement("div"), c=document.createElement("canvas"), src=card._x&&card._x.ev?pv.querySelector("canvas"):mid, A=on?w:g, Z=on?g:w; f.id="fly"; c.width=src.width; c.height=src.height; c.getContext("2d").drawImage(src,0,0); f.append(c); const nw=pv.querySelector(".new"); if(nw){const z=nw.cloneNode(true); f.append(z); play(z,[{opacity:on?0:1},{opacity:on?1:0}],{duration:240,delay:on?200:0,fill:"both"});} f.style.cssText=`left:${g.left}px;top:${g.top}px;width:${g.width}px;height:${g.height}px`; document.body.append(f); [pv,mid.parentNode].forEach(e=>{e.dataset.fly=1; e.style.visibility="hidden";});
    const to=q=>`translate(${q.left-g.left}px,${q.top-g.top}px) scale(${q.width/g.width},${q.height/g.height})`; play(f,[{transform:to(A)},{transform:to(Z)}],{duration:on?460:360,easing:on?ease:"cubic-bezier(.4,0,.15,1)",fill:"both"}); long=on?460:360;}
  if(on){if(card)card.querySelectorAll(".cap,.add").forEach(e=>play(e,[{opacity:0},{opacity:1}],{duration:260,delay:180,fill:"backwards"})); play(G,[{opacity:0},{opacity:1}],{duration:170,easing:"ease-out",fill:"backwards"}); play(G.querySelector(".gh"),[{transform:"translateY(-100%)"},{transform:"none"}],{duration:340,easing:ease,fill:"backwards"});
    const cx=g?g.left+g.width/2:innerWidth/2, cy=g?g.top+g.height/2:H/2; G.querySelectorAll(".card,.bar,.mood,.grp,.gnote").forEach(e=>{const q=e.getBoundingClientRect(); if(q.bottom<0||q.top>H||e===card)return; const dx=q.left+q.width/2-cx, dy=q.top+q.height/2-cy, d=Math.hypot(dx,dy)||1, wait=Math.min(200,40+d*.32); long=Math.max(long,wait+380); play(e,[{opacity:0,transform:`translate(${-dx/d*26}px,${-dy/d*26}px) scale(.93)`},{opacity:1,transform:"none"}],{duration:380,delay:wait,easing:ease,fill:"backwards"});}); $("gx").focus({preventScroll:true});}
  else play(G,[{opacity:1},{opacity:0}],{duration:220,easing:"ease-in",fill:"forwards"});
  setTimeout(end,long+20);}
/* the cards around the chosen one are drawn ahead, so the gallery does not open with empty boxes */
let aheadT=0; const ahead=()=>{clearTimeout(aheadT); aheadT=setTimeout(()=>{const C=[...document.querySelectorAll("#gal .card")], i=C.findIndex(c=>c.classList.contains("cur")); if(i<0)return; C.slice(Math.max(0,i-6),i+9).forEach(c=>{if(!c._x){c._x=1; queue.push(c);}}); pump();},700);};
$("gx").onclick=()=>gal(false); addEventListener("keydown",e=>{if(e.key==="Escape"&&!$("dlg").open)gal(false);});
/* the logo: a tap tells what this is; a second after everything has loaded it moves once, to be noticed */
{const A=$("about"), L=$("logo"), set=on=>{if(A.hidden===!on)return; if(!on&&A.animate&&!still){L.setAttribute("aria-expanded",false); if(A._off)return; A._off=A.animate([{opacity:1,transform:"none"},{opacity:0,transform:"translateY(-6px) scale(.98)"}],{duration:140,easing:"ease-in"}); A._off.onfinish=()=>{A._off=null; A.hidden=true;}; return;} A.hidden=!on; L.setAttribute("aria-expanded",on); if(on&&A.animate&&!still)A.animate([{opacity:0,transform:"translateY(-12px) scale(.94)"},{opacity:1,offset:.35},{opacity:1,transform:"none"}],{duration:260,easing:"cubic-bezier(.2,.9,.3,1.2)"});};
  L.onclick=()=>set(A.hidden); document.addEventListener("click",e=>{if(!e.target.closest("#about,#logo,#lang,#sfxBtn"))set(false);}); addEventListener("keydown",e=>{if(e.key==="Escape")set(false);});
  const hey=()=>setTimeout(()=>{if(still||!L.animate||!A.hidden)return; L.querySelectorAll("rect").forEach((b,i)=>b.animate([{transform:"none"},{transform:`translateX(${i%2?-20:20}px)`,offset:.35},{transform:`translateX(${i%2?8:-8}px)`,offset:.7},{transform:"none"}],{duration:900,delay:i*80,easing:"ease-in-out"})); L.querySelector("i").animate([0,-1,1,-1,.5,0].map((k,i)=>({transform:`translateY(${i&&i<5?-5:0}px) rotate(${-5+k*13}deg) scale(${i&&i<5?1.16:1})`})),{duration:1000,delay:150,easing:"ease-in-out"});},1000);
  document.readyState==="complete"?hey():addEventListener("load",hey);}
const line=()=>{const L=shown(); return L.some(x=>x.id===cur)?L:D;};   // what the arrows walk through: the filtered styles, or all of them
function step(d){const L=line(), n=L.length, i=L.findIndex(x=>x.id===cur); stage(L[((i+d)%n+n)%n].id,1);}
/* the wheel: the chosen style in the middle, the next ones on both sides, so you see where an arrow takes you */
const WI=new Map(); function wheel(){const H=$("wheel"), W=H.clientWidth||900, L=line(), n=L.length, i=L.findIndex(x=>x.id===cur), w0=W<600?118:152, SC=[1,.84,.74,.64,.55,.48,.42], keep=new Set(), max=Math.min(6,Math.floor((n-1)/2)); let x=0;
  for(let k=0;k<=max;k++){const w=w0*SC[k]; if(k)x+=(k===1?w0/2+(W<600?42:50):w0*SC[k-1]/2+12)+w/2; if(x-w/2>W/2)break;
    for(const d of k?[-1,1]:[1]){const z=L[((i+d*k)%n+n)%n]; keep.add(z.id); let e=WI.get(z.id); const fresh=!e;
      if(fresh){e=document.createElement("button"); e.className="wi"; e.dataset.id=z.id; e.innerHTML='<canvas width="304" height="228"></canvas><span></span>'; e.lastChild.textContent=z.n; e.style.setProperty("--c",TINT[z.k]); e._on=true; WI.set(z.id,e); H.append(e); queue.push(e);}
      const put=(X,o)=>{e.style.transform=`translateX(calc(-50% + ${X}px)) scale(${SC[k]}) perspective(700px) rotateY(${-d*Math.min(k,3)*9}deg)`; e.style.opacity=o;};
      if(fresh){e.style.transition="none"; put(d*(x+60),0); e.offsetWidth; e.style.transition="";} put(d*x,k?Math.max(.4,1.08-.14*k):1);
      e.style.width=w0+"px"; e.style.zIndex=9-k; e.classList.toggle("mid0",!k); e.tabIndex=k?0:-1; e.setAttribute("aria-label",k?tr("Перейти до")+" "+z.n:z.n); e.title=k?z.n:tr("Двічі тапни: галерея стилів");}}
  for(const [id,e] of WI)if(!keep.has(id)){e.style.opacity=0; e.style.pointerEvents="none"; WI.delete(id); setTimeout(()=>e.remove(),350);} pump();}
{const H=$("wheel"); let x0=null, sw=false; let at=0; H.addEventListener("click",e=>{const b=e.target.closest(".wi"); if(!b||sw)return; if(b.dataset.id!==cur){at=0; stage(b.dataset.id,1); return;} const n=performance.now(); if(!e.detail||n-at<450){at=0; gal(true);} else at=n;}); /* two taps on the chosen card open the gallery */
  H.addEventListener("touchstart",e=>{x0=e.touches[0].clientX; sw=false;},{passive:true}); H.addEventListener("touchend",e=>{if(x0==null)return; const d=e.changedTouches[0].clientX-x0; x0=null; if(Math.abs(d)>34){sw=true; sfxFrame(d<0?1:-1); step(d<0?1:-1); setTimeout(()=>sw=false,350);}});
  let w=0; new ResizeObserver(()=>{if(H.clientWidth!==w){w=H.clientWidth; wheel();}}).observe(H);}

/* ---- the note for the designer */
function changes(id){const o=OV(id), x=BY[id], C=Object.fromEntries(colorsOf(id).map(c=>[c[0],tr(c[1])])), r=[], k2=x.k==="title"&&!one(id)?tr("другий рядок"):tr("ключове слово");
  if(o.f1)r.push(tr("шрифт")+" "+fname(o.f1)); if(o.f2)r.push(k2+": "+fname(o.f2)); [["f_hero","головні слова"],["f_mid","акцент"],["f_small","решта слів"]].forEach(([k,l])=>{if(o[k])r.push(tr(l)+": "+fname(o[k]));});
  for(const k in o)if(k.startsWith("c_")&&C[k.slice(2)])r.push(C[k.slice(2)].toLowerCase()+" "+o[k].toUpperCase()); if(o.an!=null&&MO[o.an])r.push(tr("анімація")+" "+MO[o.an][0]); if(o.sz&&o.sz!==100)r.push(tr("розмір")+" "+o.sz+"%");
  if(o.side)r.push(tr({"start-right":"розмова починається справа",left:"усі репліки зліва",right:"усі репліки справа"}[o.side])); return r.join(", ");}
const text=()=>tr("Титри для ролика (стилі з Assembler):")+"\n"+sel.map(x=>{const c=changes(x.id); return `• ${tr(WHERE[x.w])}: ${KIND[BY[x.id].k][0]} → ${BY[x.id].n}${x.t.trim()?" ("+x.t.trim()+")":""}${c?"\n  "+tr("Змінити:")+" "+c:""}\n  ${PAGE}#${x.id}`;}).join("\n");
function toggle(id){if(has(id))sel=sel.filter(x=>x.id!==id); else sel.push({id,w:DEF[BY[id].k],t:""}); save(); tray(); $("pick").textContent=has(cur)?tr("Вибрано ✓"):tr("Вибрати"); $("pick").classList.toggle("on",has(cur));
  document.querySelectorAll(".card").forEach(c=>{const b=c.querySelector(".add"),h=has(c.dataset.id); b.setAttribute("aria-pressed",h); b.firstChild.textContent=h?"✓":"+";});}
function tray(){if(!sel.length&&kind==="sel"){kind="all"; list();} else if(kind==="sel")list(); chips(); $("tray").hidden=!sel.length; $("cnt").textContent=tr("Вибрано:")+" "+sel.length; if(!sel.length&&$("dlg").open)$("dlg").close();}
function dlg(){$("sel").innerHTML=sel.map((x,i)=>`<div class="li"><canvas id="i${i}" width="270" height="480" role="img" aria-label="${BY[x.id].n} ${tr("на твоєму кадрі")}"></canvas><div class="in"><button class="rm" data-rm="${x.id}" aria-label="${tr("Прибрати")} ${BY[x.id].n}">×</button><b>${BY[x.id].n}</b><i class="kd" style="--a:${FILL[BY[x.id].k]}">${KIND[BY[x.id].k][0]}</i><small>${esc(changes(x.id))}</small><select data-i="${i}" id="w${i}" aria-label="${tr("Де в ролику")}">${WHERE.map((w,j)=>`<option value="${j}"${j===x.w?" selected":""}>${tr(w)}</option>`).join("")}</select><input data-i="${i}" id="n${i}" placeholder="${tr("Коментар, якщо треба")}" aria-label="${tr("Коментар")}"><button class="btn" data-ex="${x.id}" id="e${i}" hidden></button></div></div>`).join("");
  const ids=sel.map(x=>x.id), K=[]; $("all").hidden=true; Promise.all(sel.map(async(x,i)=>{$("n"+i).value=x.t; const X=await build(x.id), c=$("i"+i); K[i]=moves(X)?"GIF":"PNG"; if(!c)return; const q=document.createElement("canvas"); q.width=1080; q.height=1920; frame(q.getContext("2d"),X,bestT(X),false); const g=c.getContext("2d"); g.imageSmoothingQuality="high"; g.drawImage(q,0,0,270,480); const e=$("e"+i); e.textContent=tr("Зберегти")+" "+K[i]; e.hidden=!dl;}))
    .then(()=>{if(!dl||ids.join()!==sel.map(x=>x.id).join())return; const n=k=>K.filter(x=>x===k).length, l=["GIF","PNG"].filter(n).map(k=>n(k)+" "+k).join(" "+tr("і")+" "); $("all").textContent=tr("2. Зберегти приклади:")+" "+l; $("all").hidden=false;});
  $("out").textContent=text(); $("copy").textContent=COPY();}
const COPY=()=>tr("1. Скопіювати текст"); $("all").onclick=()=>saving($("all"),sel.map(x=>x.id));
$("kinds").onclick=e=>{const b=e.target.closest("button"); if(b){kind=b.dataset.k; chips(); list();}};
$("moods").onclick=e=>{const b=e.target.closest("button"); if(b){mood=mood===b.dataset.m?"":b.dataset.m; chips(); list();}};
$("q").oninput=e=>{q=e.target.value.trim().toLowerCase(); list();};
$("list").onclick=e=>{const c=e.target.closest(".card"); if(!c)return; if(e.target.closest(".add"))toggle(c.dataset.id); else if(e.target.closest(".see")){if(c.dataset.id===cur)toFrame(); else {stage(c.dataset.id,1); show1(c);}}}; /* the first tap tries the style, the second one goes to the frame */
$("prev").onclick=()=>step(-1); $("next").onclick=()=>step(1); $("pick").onclick=()=>toggle(cur);
addEventListener("keydown",e=>{if(/INPUT|SELECT|TEXTAREA/.test(e.target.tagName)||$("dlg").open)return; if(e.key==="ArrowRight")step(1); if(e.key==="ArrowLeft")step(-1);});
addEventListener("hashchange",()=>{const h=location.hash.slice(1); if(BY[h]&&h!==cur)stage(h);});
$("clr").onclick=()=>{sel=[]; save(); tray(); list(); $("pick").textContent=tr("Вибрати"); $("pick").classList.remove("on");};
$("open").onclick=()=>{dlg(); $("dlg").showModal();}; $("close").onclick=()=>$("dlg").close();
$("sel").addEventListener("input",e=>{const x=sel[e.target.dataset.i]; if(!x)return; if(e.target.tagName==="SELECT")x.w=+e.target.value; else x.t=e.target.value; save(); $("out").textContent=text(); $("copy").textContent=COPY();});
$("sel").onclick=e=>{const z=e.target.closest("[data-ex]"); if(z){saving(z,[z.dataset.ex]); return;} const b=e.target.closest("[data-rm]"); if(b){toggle(b.dataset.rm); if(sel.length)dlg();}};
$("copy").onclick=async()=>{try{await navigator.clipboard.writeText(text()); $("copy").textContent=tr("Скопійовано ✓"); sfx("done");}catch(e){const r=document.createRange(); r.selectNodeContents($("out")); getSelection().removeAllRanges(); getSelection().addRange(r); $("copy").textContent=tr("Виділено, натисни Cmd + C");}};
/* ---- the app's sounds: every button has its note (words of a line climb a scale), the logo plays along */
{const unlock=()=>{try{if(!_sfxAc)_sfxAc=new (window.AudioContext||window.webkitAudioContext)(); if(_sfxAc.state==="suspended")_sfxAc.resume();}catch(e){}};
  ["pointerdown","keydown"].forEach(n=>document.addEventListener(n,unlock,true)); const b=$("sfxBtn"), sync=()=>{const on=sfxCfg().on; b.classList.toggle("off",!on); b.setAttribute("aria-pressed",on); b.title=tr(on?"Звуки: увімкнено":"Звуки: вимкнено");};
  window.__sfxT=sync; b.onclick=()=>{const C=sfxCfg(); C.on=!C.on; sfxSave(); sync(); if(C.on)setTimeout(()=>sfx("done"),60);}; sync();
  document.addEventListener("click",e=>{if(!e.isTrusted||!e.target.closest)return; if(e.target.closest("#logo")){sfxLogo(); const m=document.querySelector(".logo i"); if(m.animate&&!still)m.animate([-5,9,-14,4,-5].map(r=>({transform:"rotate("+r+"deg)"})),{duration:420,easing:"ease-out"}); return;}
    const k=e.target.closest("button"); if(!k||k.id==="sfxBtn"||k.id==="play"||k.id==="tp")return; if(k.closest("#kt")){sfxTab({cap:"text",kin:"style",title:"titles"}[k.dataset.k]); return;}
    if(k.id==="prev"||k.dataset.st==="-1")return sfxFrame(-1); if(k.id==="next"||k.dataset.st==="1")return sfxFrame(1);
    if((k.id==="pick"&&!has(cur))||(k.className==="add"&&k.getAttribute("aria-pressed")!=="true"))return sfx("done"); if(k.dataset.w!=null){if(performance.now()-rngT<350)return; if(sfxReady())sfxHit(SFX_SCALE[Math.max(0,+k.dataset.w)%SFX_SCALE.length],_sfxAc.currentTime+.005); return;} sfxBtnPlay(k);},true);
  $("sets").addEventListener("keydown",e=>{if(e.target.dataset.fk&&/^Arrow(Up|Down)$/.test(e.key))sfxFrame(e.key==="ArrowDown"?1:-1);});}
$("lang").onclick=()=>{LANG=LANG==="ua"?"en":"ua"; try{localStorage.setItem("asm_lang",LANG);}catch(e){} page(); window.__sfxT(); chips(); list(); tray(); bgs(onBg); stage(cur); dirty=true;};
if(still)S.loop=0; modes(); setBg(S.bg); chips(); list(); stage(cur); tray(); requestAnimationFrame(tick);
window.__t={ink:X=>inkOf(X,bestT(X)),get t(){return t},get si(){return si},get run(){return run},get ended(){return ended},build,paint,S,get B(){return B},stage,setOv,example,text,cardPaint,bestT,VAR,D};
(async()=>{try{dl=window.claude&&await claude.use("downloads"); if(dl)sets();}catch(e){}})();
}

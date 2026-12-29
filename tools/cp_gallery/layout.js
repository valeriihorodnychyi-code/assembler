/* Kinetic layout, key words, conversation: the same rules as engine/lyrics.py, engine/chat.py and engine/compose.py of Assembler.
   Only what a fitting needs: no hand moves, held blocks, faces or effects. */
const SMALL=new Set(W_SMALL), MON=new Set(W_MONTHS), UNI=new Set(W_UNITS), GLU=new Set(W_GLUE), NUM=new Set(W_NUMS);
const clean=w=>String(w||"").toLowerCase().replace(/[^\p{L}\p{N}_'’-]/gu,""), dig=t=>/\d/.test(t), isNum=t=>NUM.has(t)||dig(t), wt=w=>w.word||w.text||"";
const byLen=c=>(a,b)=>c[b].length-c[a].length||a-b;
function autoRoles(W){const c=W.map(w=>clean(wt(w))), n=W.length, R=Array(n).fill("small"); let C=[...c.keys()].filter(i=>c[i]&&!SMALL.has(c[i])); if(!C.length)C=[...c.keys()];
  const H=new Set(C.filter(i=>dig(c[i]))); H.add(C[C.length-1]);
  [...H].filter(i=>dig(c[i])).sort((a,b)=>a-b).forEach(i=>[i-1,i+1].forEach(j=>{if(j>=0&&j<n&&(MON.has(c[j])||(j===i+1&&UNI.has(c[j]))))H.add(j);}));
  if(H.size<2&&C.length>2){const r=C.filter(i=>!H.has(i)).sort(byLen(c)); if(r.length)H.add(r[0]);}
  C.filter(i=>!H.has(i)).sort(byLen(c)).slice(0,2).forEach(i=>R[i]="mid"); H.forEach(i=>R[i]="hero"); return R;}
function keyWords(W,how){const R=autoRoles(W); if(how==="all")return new Set(R.flatMap((r,i)=>r!=="small"?[i]:[]));
  const H=R.flatMap((r,i)=>r==="hero"?[i]:[]), N=H.filter(i=>dig(wt(W[i]))); if(!H.length)return new Set(); const k=N.length?N[0]:H[H.length-1], o=new Set([k]);
  if(N.length)for(const j of [k+1,k-1])if(j>=0&&j<W.length&&R[j]==="hero"&&(UNI.has(clean(wt(W[j])))||MON.has(clean(wt(W[j]))))){o.add(j); break;} return o;}
// the pen's word: the usual key word if there is time to close the loop after it, else an earlier one (= engine lyrics.circle_word)
function circleWord(W,end){const N=1, k=keyWords(W); if(!k.size||end-W[Math.max(...k)].start>=N-1e-6)return k; const c=W.map(w=>clean(wt(w))), ok=[...c.keys()].filter(i=>c[i]&&end-W[i].start>=N-1e-6), best=P=>new Set([P.reduce((a,b)=>c[b].length>=c[a].length?b:a)]);
  for(const P of [ok.filter(i=>dig(c[i])),ok.filter(i=>!GLU.has(c[i])),ok.filter(i=>!SMALL.has(c[i]))])if(P.length)return best(P); const e=[...c.keys()].find(i=>c[i]&&!GLU.has(c[i])); return e==null?k:new Set([e]);}
function shortBlocks(b,hi){const n=b.length; if(n<=hi)return [b]; const c=b.map(w=>clean(wt(w))), best=[0,...Array(n).fill(1e9)], back=Array(n+1).fill(0);
  for(let j=1;j<=n;j++)for(let i=Math.max(0,j-hi);i<j;i++){let v=best[i]+({1:8,2:2.5,3:.4,4:0}[j-i]??.4);
    if(j<n){const w=b[j-1]; if(w.brk==="join")v+=50; if(GLU.has(c[j-1]))v+=SMALL.has(c[j-1])?9:5; if(isNum(c[j-1])&&!SMALL.has(c[j]))v+=6;
      v+=b[j].start-w.end>.2?-1.5:/[,;:—-]$/.test(wt(w))?0:GLU.has(c[j])?.3:2.8;}
    if(v<best[j]){best[j]=v; back[j]=i;}}
  const o=[]; for(let j=n;j;j=back[j])o.unshift(b.slice(back[j],j)); return o;}
function lockupRoles(W,cfg){const n=W.length, c=W.map(w=>clean(wt(w))); let H=keyWords(W); if(!H.size)H=new Set([n-1]);
  const N=[...c.keys()].filter(i=>isNum(c[i])&&i+1<n&&!GLU.has(c[i+1]));
  if(N.length)H=new Set([N[N.length-1],N[N.length-1]+1]); else if([...H].some(i=>GLU.has(c[i]))&&c.some(t=>!GLU.has(t)))H=new Set([Math.max(...[...c.keys()].filter(i=>!GLU.has(c[i])))]);
  if(cfg.pair&&H.size===1){const h=[...H][0]; if(h>0&&!GLU.has(c[h-1])&&c[h].length+c[h-1].length<=12&&n>2)H.add(h-1);}
  const r=[...c.keys()].filter(i=>!H.has(i)&&!GLU.has(c[i])).sort(byLen(c)).slice(0,+cfg.mids||0); return c.map((_,i)=>H.has(i)?"hero":r.includes(i)?"mid":"small");}
function splitBlocks(W,cfg){if(cfg.short)return splitBlocks(W,{...cfg,short:0,max_words:60}).flatMap(b=>shortBlocks(b,+cfg.short));
  const B=[]; let cur=[]; W.forEach((w,k)=>{cur.push(w); const x=W[k+1]; if(!x)return;
    if((w.brk==="soft"||x.start-w.end>+cfg.pause||cur.length>=+cfg.max_words||(/[.!?…]['"»”]?$/.test(wt(w))&&cur.length>=3))&&w.brk!=="join"){B.push(cur); cur=[];}}); if(cur.length)B.push(cur); return B;}
const _mc=document.createElement("canvas").getContext("2d"), bare=f=>String(f||"").replace(/\.(ttf|otf|ttc)$/i,"");
const setF=(f,z)=>{_mc.font=Math.max(8,Math.round(z))+'px "'+bare(f)+'"'; return _mc;}, mLen=(f,z,t)=>setF(f,z).measureText(t).width;
const mBox=(f,z,t)=>{const m=setF(f,z).measureText(t); return [-m.actualBoundingBoxAscent,m.actualBoundingBoxDescent];};
const r1=x=>Math.round(x*10)/10;
function rng(seed){let a=seed>>>0; return ()=>{a=(a+0x6D2B79F5)>>>0; let t=Math.imul(a^a>>>15,1|a); t=t+Math.imul(t^t>>>7,61|t)^t; return ((t^t>>>14)>>>0)/4294967296;};}
function disp(t,punct){const pm=punctMode(punct); t=String(t).trim(); if(pm==="all")return t; let s=t.replace(/,+$/,""); if(/[!?…]$/.test(s)||(/\.$/.test(s)&&!s.replace(/\.+$/,"").includes(".")))s=s.replace(/[.!?…]+$/,m=>pm==="off"?"":m.replace(/[^?!]/g,"")); return s;}
function aligns(kind,n,rnd){if(kind==="auto")kind=["left","stairs","zigzag","left","center","right"][Math.floor(rnd()*6)];
  if(kind==="zigzag"){const s=Math.floor(rnd()*2); return Array.from({length:n},(_,i)=>["left","right"][(i+s)%2]);} if(kind==="stairs")return Array.from({length:n},(_,i)=>i<n/2?"left":"right"); return Array(n).fill(kind);}
function layoutBlock(B,cfg,bi){
  const rnd=rng(7+bi*101), up={}, R=cfg.short?lockupRoles(B,cfg):autoRoles(B); B.forEach((w,i)=>{if(["hero","mid","small"].includes(w.lrole))R[i]=w.lrole;}); if(B.some(w=>w.accent))B.forEach((w,i)=>R[i]=w.accent?"hero":R[i]==="hero"?"small":R[i]);
  const T=i=>{const t=disp(wt(B[i]),cfg._punct); return (cfg.case||{})[R[i]]==="uppercase"?t.toUpperCase():t;}, mix=!!cfg.mix, inn=(i,r)=>mix&&r==="small"&&R[i]==="mid", base=+cfg.base, maxw=1080*cfg.max_width;
  const look=(i,r,z)=>inn(i,r)?[cfg.fonts.mid,z*cfg.scales.mid/cfg.scales.small]:[cfg.fonts[r],z], wl=(i,r,z)=>{const [f,s]=look(i,r,z); return mLen(f,s,T(i));};
  const LN=[]; B.forEach((w,i)=>{let r=R[i]; if(mix&&r==="mid")r="small"; const z=base*cfg.scales[r], P=LN[LN.length-1];
    if(P){const tr=P.w+Math.max(mLen(cfg.fonts[r],z," "),z*.22)+wl(i,r,z); if(P.role===r&&(r!=="hero"||tr<=maxw*.7||(cfg.short&&isNum(clean(wt(B[i-1])))))&&tr<=maxw){P.it.push(i); P.w=tr; return;}}
    LN.push({role:r,it:[i],w:wl(i,r,z),size:z});});
  LN.forEach(l=>{if(l.w>maxw){const k=maxw/l.w; l.size*=k; l.w*=k;}});
  const A=aligns(cfg.align||"auto",LN.length,rnd), bw=Math.max(...LN.map(l=>l.w)), bx=-bw/2;
  LN.forEach((l,k)=>l.lx=A[k]==="left"?bx:A[k]==="right"?bx+bw-l.w:-l.w/2);
  LN.forEach((l,k)=>{if(l.role!=="small"||A[k]==="center"||l.w>bw*.6)return; if(k+1<LN.length)l.lx=LN[k+1].lx; else if(k>0)l.lx=LN[k-1].lx+LN[k-1].w-l.w;});
  LN.forEach(l=>l.al=Math.abs(l.lx-bx)<1?"left":Math.abs(l.lx+l.w-(bx+bw))<1?"right":"center");
  let HC=cfg.colors.hero; if(!Array.isArray(HC[0]))HC=[HC]; let hc=HC.length>1?bi%HC.length:0, y=0, pb=null, top0=0; const out=[];
  LN.forEach((l,li)=>{const r=l.role, fn=cfg.fonts[r]; let [t,b]=mBox(fn,l.size,l.it.map(T).join(" ")); l.it.forEach(i=>{if(inn(i,r)){const [f,s]=look(i,r,l.size), q=mBox(f,s,T(i)); t=Math.min(t,q[0]); b=Math.max(b,q[1]);}});
    if(pb===null){y=0; top0=t;} else y+=pb+cfg.line_gap*l.size-t; pb=b+(cfg.mirror&&r==="hero"?.6*l.size:0);
    const col=r==="hero"?HC[hc++%HC.length]:cfg.colors[r], scr=r==="hero"&&W_SCRIPT.some(h=>fn.toLowerCase().includes(h)); let x=l.lx;
    l.it.forEach(i=>{const s=T(i); let c=inn(i,r)?cfg.colors.mid:col, f=fn, z=l.size, wlen=null; if(scr&&dig(s)){f=cfg.fonts.mid; c=cfg.colors.mid;} if(inn(i,r)){[f,z]=look(i,r,l.size); wlen=mLen(f,z,s);}
      const p={i,text:s,x:r1(x),y,size:r1(z),font:f,color:[...c],role:R[i],ln:li,al:l.al,rot:0}, hl=(cfg.halo||{})[R[i]]; if(hl)p.halo=[[...hl[0]],+hl[1]]; if(cfg.mirror&&r==="hero")p.mirror=1;
      if(r==="hero"&&["v","h"].includes(cfg.hero_grad)&&HC.length>1&&HC.some(q=>String(q)===String(c))){p.color=[...HC[0]]; p.grad=[HC[0],HC[1],cfg.hero_grad];}
      out.push(p); x+=(wlen??mLen(f,l.size,s))+Math.max(mLen(fn,l.size," "),l.size*.22);});});
  const mid=(top0+y+(pb||0))/2; out.forEach(p=>p.y=r1(p.y-mid)); return {yc:cfg.yc??.46,words:out,shadow:cfg.shadow||{},stroke:cfg.stroke||{},backdrop:cfg.backdrop||{},vw:1080};}
function fitSafe(l,m){const X=l.words.map(p=>[540+p.x,540+p.x+mLen(p.font,p.size,p.text)]), c=l.yc*1920; let x0=Math.min(...X.map(a=>a[0])),x1=Math.max(...X.map(a=>a[1])), ext=()=>[Math.min(...l.words.map(p=>l.yc*1920+p.y-p.size*.82)),Math.max(...l.words.map(p=>l.yc*1920+p.y+p.size*.26))];
  const f=Math.min(1,(1080-2*m)/(x1-x0)); if(f<.999){const cx=(x0+x1)/2; l.words.forEach(p=>{p.x=r1(cx+(540+p.x-cx)*f-540); p.y=r1(p.y*f); p.size=r1(p.size*f);});}
  const e=ext(), d=e[0]<60?60-e[0]:e[1]>1860?1860-e[1]:0; l.yc+=d/1920;}
const mergeD=(a,b)=>{const o={...a}; for(const k in b)o[k]=b[k]&&typeof b[k]==="object"&&!Array.isArray(b[k])&&a&&typeof a[k]==="object"&&!Array.isArray(a[k])&&a[k]?mergeD(a[k],b[k]):b[k]; return o;};
const kinCfg=(st,o)=>({...mergeD(mergeD(mergeD(LDEF,LOOKS[(st.lyrics||{}).look]||LOOKS.serif_bold),st.lyrics||{}),o||{}),_punct:st.punctuation||false});
function kinEvents(W,st,o){const cfg=kinCfg(st,o), B=splitBlocks(W,cfg), E=[];
  B.forEach((b,bi)=>{const lay=layoutBlock(b,cfg,bi), nx=B[bi+1], le=b[b.length-1].end, be=nx?(nx[0].start-le<=1.5?nx[0].start:le+.4):le+.4; fitSafe(lay,54); if(cfg.dx){const X=lay.words.flatMap(p=>[540+p.x,540+p.x+mLen(p.font,p.size,p.text)]), d=Math.max(24-Math.min(...X),Math.min(1056-Math.max(...X),cfg.dx)); lay.words.forEach(p=>p.x=r1(p.x+d));}
    const lines=[b.map(w=>({...w,text:disp(wt(w),cfg._punct)}))];
    b.forEach((w,k)=>{const e=k+1<b.length?b[k+1].start:be; E.push({start:w.start,end:e<=w.start?w.start+.04:e,lines,active:k,lyric:lay});});}); return E;}
/* captions: Assembler's own buildEvents, then the key word, the conversation and the last word's time */
function capEvents(W,s,st){const E=buildEvents(0,s.wrapMode==="words"?+st.words_per_line||3:s.maxChars,s.maxLines,W,s.wrapMode,"en",[],s.punct), C=[];
  E.forEach(e=>{const c=C[C.length-1]; if(c&&c[0].lines===e.lines)c.push(e); else C.push([e]);});
  const L=W[W.length-1]; C.forEach((c,ci)=>{const F=c[0].lines.flat(); F.forEach(w=>{const q=W.find(z=>Math.abs(z.start-w.start)<.001); w.otext=w.text; if(q&&q.accent)w.accent=true; if(q&&q.off)w.off=true;});
    if(ci===C.length-1)c[c.length-1].end=Math.max(c[c.length-1].end,L.end+.4);
    if(st.auto_accent&&!F.some(w=>w.accent||w.off)&&(F.length>1||st.auto_accent==="all")){const w=F.map(w=>({word:w.text,start:w.start})); (st.auto_accent==="key"&&(st.accent||{}).motion2==="circle"?circleWord(w,Math.max(...c.map(e=>e.end))):keyWords(w,st.auto_accent)).forEach(i=>F[i].accent=true);}});
  if((st.plate||{}).shape==="bubble"&&st.plate.enabled)chatTag(C,st,W);
  C.forEach(c=>{const ce=Math.max(...c.map(e=>e.end)), f=Math.max(.05,(ce-Math.max(...c[0].lines.flat().map(w=>w.start)))*.5); c.forEach(e=>{e.afit=f; e.cap_end=ce;});}); return C.flat();}
function chatTag(C,st,W){const starts=(st.plate.side||"")==="start-right", side=st.plate.side; let me=starts,last=null,hist=[];
  C.forEach((c,k)=>{const e=c[0], F=e.lines.flat(), src=W.find(w=>w.start===F[0].start)||{}; if(last&&(last[last.length-1].ends||src.newRep))me=!me;
    const own=src.side, mine=own?own==="r":side==="left"?false:side==="right"?true:me; if(own)me=mine;
    const w0=F[0].start, prev=k?C[k-1][C[k-1].length-1]:null, near=!!prev&&prev.chat&&prev.end>=w0-.02; if(!near)hist=[];
    const free=Math.max(w0-.4,0,...(last&&near?[last[last.length-1].end+.08]:prev?[prev.end]:[])), dots=w0-free>=.2?w0-free:0; if(dots){e.start=w0-dots; if(near)prev.end=Math.min(prev.end,e.start);}
    c.forEach(v=>v.chat={me:mine,dots,prev:hist.slice(-2).map(h=>({...h}))}); const nx=C[k+1], z=c[c.length-1]; if(!nx||nx[0].start>z.end+.02){z.chat.leave=true; z.end+=.4; if(nx)z.end=Math.min(z.end,nx[0].start);}
    hist.push({me:mine,lines:e.lines.map(l=>l.map(w=>w.text))}); last=F;});}
/* a title: both lines at once; the second one (or one word) in the style's second font */
function titleEvents(lines,dur,one,st){const sz=+st.font_size, A=st.accent||{}, z2=Math.max(8,Math.floor(sz*(+A.scale||1))), up=(t,c)=>c==="uppercase"?t.toUpperCase():c==="lowercase"?t.toLowerCase():t;
  const L=lines.map(l=>l.trim().split(/\s+/).filter(Boolean)).filter(l=>l.length); if(!L.length)return []; let n=0; const E=[];
  L.forEach((l,li)=>{let cur=[],w=0; l.forEach(t=>{const i=n++, a=one==null?li>0:i===one, x=a?mLen(A.font_name||st.font_name,z2,A.case==="typed"?t:up(up(t,st.text_case),A.case)):mLen(st.font_name,sz,up(t,st.text_case)), sp=mLen(st.font_name,sz," ");
    if(cur.length&&w+sp+x>1080*.86){E.push(cur); cur=[]; w=0;} w+=(cur.length?sp:0)+x; cur.push({text:t,otext:t,start:.25+i*.05,end:dur,ti:i,...(a?{accent:true}:{})});}); E.push(cur);});
  return [{start:.25,end:dur,lines:E,active:n-1,title:"t",cap_end:dur}];}

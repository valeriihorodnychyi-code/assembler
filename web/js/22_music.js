// ---------- ♪ 2.11 · the music of a row: seen, heard, cut and faded ----------
// h.row.music = {name, lib, label, at, in, out?, dur, vol, duck, fi?, fo?}: `at` = second of the creative it starts at, in / out = the piece of
// the track, fi / fo = fades in seconds. The same fields go to the render (buildRecipes → compose.mix_tracks).
const _muW=new Map();   // url → {dur, peaks} | promise
const muURL=t=>t.lib?API+"/library_audio/"+encodeURIComponent(t.name):API+"/clip/"+fileId+"/"+encodeURIComponent(t.name);
function muLoad(t){const u=muURL(t); if(_muW.has(u))return Promise.resolve(_muW.get(u)); const p=(async()=>{const r=await fetch(u); if(!r.ok)throw new Error("the track can’t be read"); const a=await musAC().decodeAudioData(await r.arrayBuffer()), ch=a.getChannelData(0), N=1200, bl=Math.max(1,Math.floor(ch.length/N)), pk=new Float32Array(N); let top=0.01;
    for(let i=0;i<N;i++){let m=0; for(let j=0;j<bl;j+=3){const v=Math.abs(ch[i*bl+j]||0); if(v>m)m=v;} pk[i]=m; if(m>top)top=m;} for(let i=0;i<N;i++)pk[i]/=top; const d={dur:a.duration,peaks:pk}; _muW.set(u,d); return d;})(); _muW.set(u,p); p.catch(()=>_muW.delete(u)); return p;}
// the tracks there are: the ones on the creatives first, then the Library
function muTracks(){const lib=libItems.filter(it=>(it.type||"")==="music").map(t=>({name:t.id,lib:true,label:t.name})), used=[]; hooks.forEach(x=>{const m=rowMusic(x); if(m&&!lib.concat(used).some(u=>u.name===m.name))used.push({name:m.name,lib:!!m.lib,label:m.label||m.name,dur:m.dur});}); return used.concat(lib);}
const muHas=t=>{const d=_muW.get(muURL(t)); return d&&d.peaks?d:null;};
// the bars of a piece of a track; g(x) = loudness 0..1 along it (the fades)
function muDraw(cv,d,a,b,color,g){const W=cv.clientWidth||200, H=cv.clientHeight||24, k=Math.min(2,devicePixelRatio||1); cv.width=Math.round(W*k); cv.height=Math.round(H*k); const x=cv.getContext("2d"); x.scale(k,k); x.fillStyle=color; const n=Math.max(1,Math.floor(W/3)), N=d.peaks.length;
  for(let i=0;i<n;i++){const s0=(a+(b-a)*i/n)/d.dur*N, s1=(a+(b-a)*(i+1)/n)/d.dur*N; let m=0; for(let q=Math.floor(s0);q<Math.max(s1,Math.floor(s0)+1)&&q<N;q++)if(d.peaks[q]>m)m=d.peaks[q]; const h=Math.max(1.5,m*(H-3)*(g?g((i+0.5)/n):1)); x.fillRect(i*3,(H-h)/2,2,h);}}
const muLen=(m,T)=>{const out=m.out!=null?+m.out:(m.dur||1e6); return Math.max(0.3,Math.min(out-(+m.in||0),Math.max(0.3,T-(+m.at||0))));};
const muGain=(m,s,len)=>Math.max(0,Math.min(1,m.fi>0?s/m.fi:1,m.fo>0?(len-s)/m.fo:1));   // s = seconds from its start
// a length that wasn't known when the track was put on (the row gets the track at once, the length a moment later)
function muFill(t){muLoad(t).then(d=>{let n=0; hooks.forEach(h=>{const m=rowMusic(h); if(m&&m.name===t.name&&!m.dur){m.dur=d.dur; n++;}}); if(rowEd)rowEd.lk=null; if(n)renderBatchStage();}).catch(e=>setStatus("♪ «"+rqEsc(t.label||t.name)+"»: "+e.message,"err"));}

// ----- ▶ listening in the panel -----
const muA={el:null,key:"",raf:0};
function muPlay(t){const key=t?muURL(t):""; if(muA.el&&(!t||muA.key===key&&!muA.el.paused)){muA.el.pause(); muA.key=""; muPaint(); return;} if(!t)return; if(rowEd&&rowEd.playing)rePlay(false); if(!muA.el){muA.el=new Audio(); muA.el.onended=()=>{muA.key=""; muPaint();};}
  muA.el.src=key; muA.key=key; muA.el.volume=0.7; muA.el.play().catch(e=>{muA.key=""; setStatus("♪ "+e.message,"err");}); muPaint(); const go=()=>{muPaint(); if(muA.key&&!muA.el.paused||muA.el.currentTime===0&&muA.key)requestAnimationFrame(go);}; requestAnimationFrame(go);}
function muPaint(){document.querySelectorAll("#rowPanel .mucard").forEach(c=>{const on=!!muA.key&&c.dataset.u===muA.key; const b=c.querySelector(".muplay"); if(b&&b.textContent!==(on?"❚❚":"▶"))b.textContent=on?"❚❚":"▶"; const i=c.querySelector(".mupos"); if(i)i.style.left=on&&muA.el.duration?(muA.el.currentTime/muA.el.duration*100)+"%":"-9px";});}
const muCards=(tracks,cur)=>"<div class='mulist'><button type='button' class='mucard none"+(cur===""?" on":"")+"' data-mu='off'><span>No music</span></button>"+tracks.map((t,i)=>"<div class='mucard"+(cur===t.name?" on":"")+"' data-mu='"+i+"' data-u='"+rqEsc(muURL(t))+"' title='Click = put it on'><button type='button' class='muplay' title='Listen'>▶</button><div><span>"+rqEsc(t.label)+"</span><div class='muwave'><canvas></canvas><i class='mupos'></i></div></div><small></small></div>").join("")+"</div>";
async function muWaves(C,tracks){for(const c of [...C.querySelectorAll(".mucard[data-u]")]){if(!c.isConnected)return; const t=tracks[+c.dataset.mu]; try{const d=await muLoad(t); if(!c.isConnected)return; const cs=getComputedStyle(document.body); muDraw(c.querySelector("canvas"),d,0,d.dur,c.classList.contains("on")?"#fbbf24":(cs.getPropertyValue("--muted").trim()||"#8a90a0")); c.querySelector("small").textContent=Math.floor(d.dur/60)+":"+String(Math.round(d.dur%60)).padStart(2,"0");}catch(_){c.querySelector("small").textContent="⚠";}}}

// ----- the music plays along in the editor (without the ducking: that is made at render) -----
let _muE=null;
function muSync(){const m=rowEd&&rowMusic(rowEd.h); if(!m||!rowEd.playing){if(_muE&&!_muE.paused)_muE.pause(); return;} const u=muURL(m), T=rowEd.Q.T, len=muLen(m,T), s=rowEd.t-(+m.at||0); if(!_muE)_muE=new Audio(); if(_muE._u!==u){_muE.src=u; _muE._u=u;}
  if(s<0||s>=len){if(!_muE.paused)_muE.pause(); return;} const want=(+m.in||0)+s; if(Math.abs(_muE.currentTime-want)>0.25)_muE.currentTime=want; _muE.volume=Math.max(0,Math.min(1,(m.vol!=null?+m.vol:0.25)*muGain(m,s,len))); if(_muE.paused)_muE.play().catch(()=>{});}

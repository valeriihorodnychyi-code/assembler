// 🔊 2.3.2: quiet UI sounds, synthesised (no audio files). A step done / a feature switched = one click,
// each next one a bit higher; «done» = a short roll; an error = two low ones. Per computer (localStorage).
var _sfxCfg, _sfxAc, _sfxNext=0, _sfxStep=0, _sfxLast=0, _sfxBoot=Date.now();
function sfxCfg(){ if(!_sfxCfg){_sfxCfg={on:true,pack:"keys",vol:35}; try{Object.assign(_sfxCfg,JSON.parse(localStorage.getItem("sfx")||"{}"));}catch(_){}} return _sfxCfg; }
function sfxSave(){ try{localStorage.setItem("sfx",JSON.stringify(sfxCfg()));}catch(_){} }
function sfxTone(t,f0,f1,dur,g){ const o=_sfxAc.createOscillator(), a=_sfxAc.createGain(); o.frequency.setValueAtTime(f0,t); o.frequency.exponentialRampToValueAtTime(f1,t+dur);
  a.gain.setValueAtTime(0.0001,t); a.gain.exponentialRampToValueAtTime(g,t+0.003); a.gain.exponentialRampToValueAtTime(0.0001,t+dur); o.connect(a); a.connect(_sfxAc.destination); o.start(t); o.stop(t+dur+0.02); }
function sfxNoise(t,f,dur,g){ const n=Math.ceil(_sfxAc.sampleRate*dur), b=_sfxAc.createBuffer(1,n,_sfxAc.sampleRate), d=b.getChannelData(0);
  for(let i=0;i<n;i++)d[i]=(Math.random()*2-1)*Math.pow(1-i/n,4);
  const s=_sfxAc.createBufferSource(), q=_sfxAc.createBiquadFilter(), a=_sfxAc.createGain(); s.buffer=b; q.type="bandpass"; q.frequency.value=f; q.Q.value=2.5; a.gain.value=g; s.connect(q); q.connect(a); a.connect(_sfxAc.destination); s.start(t); }
// 2.7.2: four packs with a body: soft noise + a short ring, each hit a little different, a small room around it (a bare beep sounds cheap).
var _sfxBus=null, _sfxRoom=null;
function sfxBus(){ if(_sfxBus&&_sfxBus.context===_sfxAc)return; const A=_sfxAc, c=A.createDynamicsCompressor(), g=A.createGain(), n=Math.ceil(A.sampleRate*0.55), b=A.createBuffer(2,n,A.sampleRate);
  for(let k=0;k<2;k++){const d=b.getChannelData(k); for(let i=0;i<n;i++)d[i]=(Math.random()*2-1)*Math.pow(1-i/n,5);}
  _sfxBus=c; c.connect(A.destination); _sfxRoom=A.createConvolver(); _sfxRoom.buffer=b; g.gain.value=0.3; _sfxRoom.connect(g); g.connect(c); }
function sfxEnv(t,g,dur,room){ const a=_sfxAc.createGain(); a.gain.setValueAtTime(0.0001,t); a.gain.exponentialRampToValueAtTime(Math.max(0.0002,g),t+0.0015); a.gain.exponentialRampToValueAtTime(0.0001,t+dur); a.connect(_sfxBus);
  if(room){const s=_sfxAc.createGain(); s.gain.value=room; a.connect(s); s.connect(_sfxRoom);} return a; }
function sfxRing(t,f,g,dur,room,f1){ const o=_sfxAc.createOscillator(); o.frequency.setValueAtTime(f,t); if(f1)o.frequency.exponentialRampToValueAtTime(f1,t+dur); o.connect(sfxEnv(t,g,dur,room)); o.start(t); o.stop(t+dur+0.03); }
function sfxPuff(t,f,q,g,dur,room,type){ const n=Math.ceil(_sfxAc.sampleRate*(dur+0.02)), b=_sfxAc.createBuffer(1,n,_sfxAc.sampleRate), d=b.getChannelData(0); for(let i=0;i<n;i++)d[i]=Math.random()*2-1;
  const s=_sfxAc.createBufferSource(), l=_sfxAc.createBiquadFilter(); s.buffer=b; l.type=type||"bandpass"; l.frequency.value=f; l.Q.value=q; s.connect(l); l.connect(sfxEnv(t,g,dur,room)); s.start(t); }
const SFX_PACKS={   // (semitones, time, gain)
  keys:(s,t,g)=>{const r=Math.pow(2,s*0.35/12)*(0.98+Math.random()*0.04); sfxPuff(t,900*r,0.7,0.7*g,0.03,0.12,"lowpass"); sfxRing(t,185*r,0.55*g,0.07,0.15,130*r); sfxPuff(t+0.004,4200*r,2,0.16*g,0.01); sfxPuff(t+0.07+Math.random()*0.02,2100*r,1.4,0.12*g,0.016,0.1);},
  film:(s,t,g)=>{const r=Math.pow(2,s*0.4/12)*(0.98+Math.random()*0.04); sfxPuff(t,2600*r,3,0.6*g,0.012,0.1); sfxPuff(t+0.018,1200*r,2,0.6*g,0.02,0.2); sfxRing(t+0.018,310*r,0.25*g,0.045,0.2,220*r); sfxPuff(t+0.052,3800*r,4,0.3*g,0.01,0.1);},
  blocks:(s,t,g)=>{const r=Math.pow(2,s*0.5/12)*(0.985+Math.random()*0.03), u=t+0.026+Math.random()*0.008; sfxPuff(t,1500*r,1.2,0.45*g,0.018,0.1); sfxPuff(u,3300*r,1.6,0.8*g,0.022,0.25); [[640,0.3,0.05],[1370,0.2,0.035],[2480,0.13,0.025]].forEach(([f,q,d])=>sfxRing(u,f*r,q*g,d,0.25));},
  kalimba:(s,t,g)=>{const f=392*Math.pow(2,s/12); sfxPuff(t,1900,1,0.16*g,0.012); sfxRing(t,f,0.42*g,0.55,0.8); sfxRing(t,f*2.01,0.09*g,0.25,0.5); sfxRing(t,f*5.4,0.07*g,0.06,0.4);}};
function sfxHit(semi,t,k){ const C=sfxCfg(), r=Math.pow(2,semi/12), v=0.4*C.vol/100*(k==null?1:k);
  if(SFX_PACKS[C.pack]){sfxBus(); SFX_PACKS[C.pack](semi,t,v*3.3); return;}
  if(C.pack==="snap"){sfxNoise(t,1900*r,0.05,2.4*v); sfxNoise(t+0.012,3200*r,0.03,1.4*v);}
  else if(C.pack==="wood"){sfxTone(t,523*r,520*r,0.18,0.6*v); sfxTone(t,2092*r,2040*r,0.04,0.18*v);}
  else{sfxTone(t,900*r,380*r,0.07,v); sfxNoise(t,2400*r,0.012,0.8*v);} }
function sfx(kind){ const C=sfxCfg(); if(!C.on||!_sfxAc||_sfxAc.state!=="running")return; const v=document.getElementById("video"); if(v&&!v.paused&&!v.ended)return;
  const now=_sfxAc.currentTime, t=Math.max(now+0.01,_sfxNext); if(t-now>0.6)return;   // a burst of events: a short queue, the rest dropped
  if(now-_sfxLast>3)_sfxStep=0; _sfxLast=now;
  if(kind==="done"){[0,4,7,12].forEach((s,k)=>sfxHit(s,t+k*0.07)); _sfxNext=t+0.4; _sfxStep=0; return;}
  if(kind==="err"){sfxHit(-5,t); sfxHit(-10,t+0.13); _sfxNext=t+0.3; return;}
  sfxHit([0,2,4,7,9,12][Math.min(5,_sfxStep++)],t); _sfxNext=t+0.11; }
function sfxStatus(c){ if(Date.now()-_sfxBoot<1500||Date.now()-_sfxClickAt<700)return; if(c==="ok")sfx("step"); else if(c==="err")sfx("err"); }
// 2.5.0 — every button has its own note (neighbours climb a scale, so pressing them in a row plays a tune);
// frame steps tick; tabs have soft wooden notes; the logo plays along; ♪ next to ⚙ switches it all.
const SFX_SCALE=[0,2,4,7,9,12,14,16];
var _sfxClickAt=0, _sfxTickAt=0, _sfxLogoN=0, _sfxLogoT=0;
function sfxReady(){ const v=document.getElementById("video"); return sfxCfg().on&&_sfxAc&&_sfxAc.state==="running"&&!(v&&!v.paused&&!v.ended); }
const sfxHash=s=>{let h=0; for(const c of String(s))h=(h*31+c.charCodeAt(0))>>>0; return h;};
function sfxNoteOf(el){ const p=el.parentElement, sib=p?[...p.children].filter(c=>c.tagName===el.tagName):[el];
  const n=sib.length>1?sib.indexOf(el):sfxHash(el.id||el.title||el.textContent); return SFX_SCALE[n%SFX_SCALE.length]; }
function sfxBtnPlay(el){ if(!sfxReady())return; _sfxClickAt=Date.now(); sfxHit(sfxNoteOf(el),_sfxAc.currentTime+0.005); }
function sfxBell(semi,t,g,dur){ if(SFX_PACKS[sfxCfg().pack]){sfxHit(semi,t,g); return;} const f=523*Math.pow(2,semi/12), v=0.4*sfxCfg().vol/100*g; sfxTone(t,f,f*0.998,dur,v); sfxTone(t,f*4,f*3.9,dur*0.25,v*0.16); }
function sfxFrame(dir){ if(!sfxReady()||Date.now()-_sfxTickAt<35)return; _sfxTickAt=Date.now(); const f=dir>0?2600:2000; if(SFX_PACKS[sfxCfg().pack]){sfxBus(); sfxPuff(_sfxAc.currentTime+0.003,f*1.2,3,0.35*sfxCfg().vol/100,0.012,0.05); return;} sfxTone(_sfxAc.currentTime+0.003,f,f*0.9,0.014,0.14*sfxCfg().vol/100); }
function sfxTab(k){ if(!sfxReady())return; _sfxClickAt=Date.now(); const t=_sfxAc.currentTime+0.005;
  if(k==="asm"&&SFX_PACKS[sfxCfg().pack]){ [0,4,7,12].forEach((s,i)=>sfxHit(s,t+i*0.06,0.7)); return; }
  if(k==="asm"){ sfxNoise(t,1800,0.02,0.5*sfxCfg().vol/100); sfxNoise(t+0.07,2600,0.02,0.6*sfxCfg().vol/100); [0,4,7,12].forEach((s,i)=>sfxBell(s,t+0.12+i*0.012,0.45,0.4)); return; }   // pieces snap together, then a chord
  if(k==="loc"){ sfxBell(2,t,0.6,0.16); sfxBell(9,t+0.08,0.6,0.22); return; }
  sfxBell({text:0,style:4,titles:7,sound:9,edit:-5}[k]||0,t,0.7,0.2); }
function sfxLogo(){ const el=document.querySelector(".logo"); if(!el)return; const now=Date.now(); if(now-_sfxLogoT>1600)_sfxLogoN=0; _sfxLogoT=now;
  const n=_sfxLogoN++%5,   // 2.6.3: four notes, the 5th click = the finale
    A=(x,kf,o)=>{if(x&&x.animate)x.animate(kf,o);}, bars=[...el.querySelectorAll("rect")];
  const shake=()=>A(el,[0,-6,5,-4,3,0].map(x=>({translate:x+"px 0"})),{duration:320});
  const wave=()=>bars.forEach((r,i)=>A(r,[{transform:"translateX(0)"},{transform:"translateX(16px)"},{transform:"translateX(-10px)"},{transform:"translateX(0)"}],{duration:420,delay:i*80}));
  const pop=()=>A(el,[{scale:"1"},{scale:"1.18"},{scale:"0.95"},{scale:"1"}],{duration:300});
  const glow=()=>A(el,[{filter:"drop-shadow(0 0 0 #7c6cff)"},{filter:"drop-shadow(0 0 10px #7c6cff) brightness(1.4)"},{filter:"drop-shadow(0 0 0 #7c6cff)"}],{duration:600});
  if(n<4)[shake,wave,pop,glow][n](); else{shake(); wave(); pop(); glow(); logoFinale();}
  if(!sfxReady())return; const t=_sfxAc.currentTime+0.005;
  if(n<4)sfxBell([0,2,4,7][n],t,0.8,0.22);
  else [[12,0],[9,0.11],[12,0.22],[16,0.36],[19,0.36],[24,0.5]].forEach(([s,d])=>sfxBell(s,t+d,0.75,d>0.4?0.7:0.25)); }
// the logo's three bars, big and soft, sweep behind the app once (works with sounds off). They lie BEHIND the stage's
// content: the video and the panels stay clean. Reduced motion → a still glow that fades in and out.
function logoFinale(){ const st=document.querySelector(".stage"); if(!st||!st.animate)return; const old=document.getElementById("logoFx"); if(old)old.remove();
  const r=st.getBoundingClientRect(), fx=document.createElement("div"), calm=window.matchMedia("(prefers-reduced-motion:reduce)").matches; fx.id="logoFx";
  Object.assign(fx.style,{left:r.left+"px",top:r.top+"px",width:r.width+"px",height:r.height+"px"}); st.classList.add("logofx"); st.prepend(fx);
  let end=null; [["#ff3a22",18,0,1],["#3b82f6",46,140,-1],["#22c55e",74,280,1]].forEach(([c,top,delay,dir])=>{ const b=document.createElement("i"); b.style.background=c; b.style.top=top+"%"; fx.appendChild(b);
    const a=calm?b.animate([{opacity:0},{opacity:0.4,offset:0.4},{opacity:0}],{duration:1800,fill:"both"})
      :b.animate([{transform:"translateX("+(-115*dir)+"%) skewX(-14deg)",opacity:0},{opacity:0.55,offset:0.3},{transform:"translateX("+(8*dir)+"%) skewX(-14deg)",opacity:0.55,offset:0.6},{transform:"translateX("+(115*dir)+"%) skewX(-14deg)",opacity:0}],{duration:2100,delay,easing:"cubic-bezier(.45,.05,.35,1)",fill:"both"}); end=a; });
  end.onfinish=()=>{ fx.remove(); if(!document.getElementById("logoFx"))st.classList.remove("logofx"); }; }
function sfxBtnSync(){ const b=document.getElementById("sfxBtn"), on=document.getElementById("sfxOn"), C=sfxCfg(); if(b){b.classList.toggle("off",!C.on); b.title="UI sounds: "+(C.on?"on":"off");} if(on)on.checked=!!C.on; }
(function(){ const unlock=()=>{ try{ if(!_sfxAc)_sfxAc=new (window.AudioContext||window.webkitAudioContext)(); if(_sfxAc.state==="suspended")_sfxAc.resume(); }catch(_){} };   // browsers need one click / key first
  ["pointerdown","keydown","drop"].forEach(n=>document.addEventListener(n,unlock,true));
  document.addEventListener("click",e=>{ if(!e.isTrusted||!e.target.closest)return;
    const tab=e.target.closest("#insTabs [data-it],.irrail [data-ir],.modeswitch button,#ilRail");
    if(tab){ sfxTab(tab.dataset.it||tab.dataset.ir||({mEdit:"edit",mLoc:"loc",mAsm:"asm"})[tab.id]||"text"); return; }
    if(e.target.closest(".logo")){ sfxLogo(); return; }
    const b=e.target.closest("button"); if(b&&!b.matches("#rowPanel .bktile,#rowPanel .bkuse,#rowPanel [data-seg],#rowPanel .rpoff,#frameBack,#frameFwd,#playBtn,#sfxBtn,#sfxTest"))sfxBtnPlay(b); },true);
  document.addEventListener("change",e=>{const t=e.target; if(e.isTrusted&&t&&t.type==="checkbox"&&t.id!=="sfxOn")sfxBtnPlay(t.closest("label")||t);},true);
  const step=window.stepFrame; if(step)window.stepFrame=function(d){ sfxFrame(d); return step.apply(this,arguments); };
  const C=sfxCfg(), on=document.getElementById("sfxOn"), pk=document.getElementById("sfxPack"), vol=document.getElementById("sfxVol"), test=document.getElementById("sfxTest"), btn=document.getElementById("sfxBtn");
  if(on)on.addEventListener("change",()=>{C.on=on.checked; sfxSave(); sfxBtnSync();});
  if(btn)btn.addEventListener("click",()=>{C.on=!C.on; sfxSave(); sfxBtnSync(); unlock(); if(C.on)setTimeout(()=>sfx("done"),50); setStatus(C.on?"♪ Sounds on.":"♪ Sounds off.","");});
  if(pk){pk.value=C.pack; pk.addEventListener("change",()=>{C.pack=pk.value; sfxSave(); unlock(); sfx("done");});}
  if(vol){vol.value=C.vol; vol.addEventListener("change",()=>{C.vol=+vol.value; sfxSave(); sfx("step");});}
  if(test)test.addEventListener("click",()=>{unlock(); setTimeout(()=>sfx("done"),50);});
  sfxBtnSync();
})();

// 🔊 2.3.2: quiet UI sounds, synthesised (no audio files). A step done / a feature switched = one click,
// each next one a bit higher; «done» = a short roll; an error = two low ones. Per computer (localStorage).
var _sfxCfg, _sfxAc, _sfxNext=0, _sfxStep=0, _sfxLast=0, _sfxBoot=Date.now();
function sfxCfg(){ if(!_sfxCfg){_sfxCfg={on:true,pack:"tongue",vol:35}; try{Object.assign(_sfxCfg,JSON.parse(localStorage.getItem("sfx")||"{}"));}catch(_){}} return _sfxCfg; }
function sfxSave(){ try{localStorage.setItem("sfx",JSON.stringify(sfxCfg()));}catch(_){} }
function sfxTone(t,f0,f1,dur,g){ const o=_sfxAc.createOscillator(), a=_sfxAc.createGain(); o.frequency.setValueAtTime(f0,t); o.frequency.exponentialRampToValueAtTime(f1,t+dur);
  a.gain.setValueAtTime(0.0001,t); a.gain.exponentialRampToValueAtTime(g,t+0.003); a.gain.exponentialRampToValueAtTime(0.0001,t+dur); o.connect(a); a.connect(_sfxAc.destination); o.start(t); o.stop(t+dur+0.02); }
function sfxNoise(t,f,dur,g){ const n=Math.ceil(_sfxAc.sampleRate*dur), b=_sfxAc.createBuffer(1,n,_sfxAc.sampleRate), d=b.getChannelData(0);
  for(let i=0;i<n;i++)d[i]=(Math.random()*2-1)*Math.pow(1-i/n,4);
  const s=_sfxAc.createBufferSource(), q=_sfxAc.createBiquadFilter(), a=_sfxAc.createGain(); s.buffer=b; q.type="bandpass"; q.frequency.value=f; q.Q.value=2.5; a.gain.value=g; s.connect(q); q.connect(a); a.connect(_sfxAc.destination); s.start(t); }
function sfxHit(semi,t){ const C=sfxCfg(), r=Math.pow(2,semi/12), v=0.4*C.vol/100;
  if(C.pack==="snap"){sfxNoise(t,1900*r,0.05,2.4*v); sfxNoise(t+0.012,3200*r,0.03,1.4*v);}
  else if(C.pack==="wood"){sfxTone(t,523*r,520*r,0.18,0.6*v); sfxTone(t,2092*r,2040*r,0.04,0.18*v);}
  else{sfxTone(t,900*r,380*r,0.07,v); sfxNoise(t,2400*r,0.012,0.8*v);} }
function sfx(kind){ const C=sfxCfg(); if(!C.on||!_sfxAc||_sfxAc.state!=="running")return; const v=document.getElementById("video"); if(v&&!v.paused&&!v.ended)return;
  const now=_sfxAc.currentTime, t=Math.max(now+0.01,_sfxNext); if(t-now>0.6)return;   // a burst of events: a short queue, the rest dropped
  if(now-_sfxLast>3)_sfxStep=0; _sfxLast=now;
  if(kind==="done"){[0,4,7,12].forEach((s,k)=>sfxHit(s,t+k*0.07)); _sfxNext=t+0.4; _sfxStep=0; return;}
  if(kind==="err"){sfxHit(-5,t); sfxHit(-10,t+0.13); _sfxNext=t+0.3; return;}
  sfxHit([0,2,4,7,9,12][Math.min(5,_sfxStep++)],t); _sfxNext=t+0.11; }
function sfxStatus(c){ if(Date.now()-_sfxBoot<1500)return; if(c==="ok")sfx("step"); else if(c==="err")sfx("err"); }
(function(){ const unlock=()=>{ try{ if(!_sfxAc)_sfxAc=new (window.AudioContext||window.webkitAudioContext)(); if(_sfxAc.state==="suspended")_sfxAc.resume(); }catch(_){} };   // browsers need one click / key first
  ["pointerdown","keydown","drop"].forEach(n=>document.addEventListener(n,unlock,true));
  const tick=()=>{ if(Date.now()-_sfxBoot>1500&&Date.now()-(tick.t||0)>60){tick.t=Date.now(); sfx("step");} };
  document.addEventListener("change",e=>{const t=e.target; if(t&&t.type==="checkbox")tick();},true);
  document.addEventListener("click",e=>{const b=e.target&&e.target.closest&&e.target.closest("#exactToggle,#safeToggle,#lyrQuick,button[aria-pressed]"); if(b)tick();},true);
  const C=sfxCfg(), on=document.getElementById("sfxOn"), pk=document.getElementById("sfxPack"), vol=document.getElementById("sfxVol"), test=document.getElementById("sfxTest");
  if(on){on.checked=!!C.on; on.addEventListener("change",()=>{C.on=on.checked; sfxSave();});}
  if(pk){pk.value=C.pack; pk.addEventListener("change",()=>{C.pack=pk.value; sfxSave(); unlock(); sfx("done");});}
  if(vol){vol.value=C.vol; vol.addEventListener("change",()=>{C.vol=+vol.value; sfxSave(); sfx("step");});}
  if(test)test.addEventListener("click",()=>{unlock(); setTimeout(()=>sfx("done"),50);});
})();

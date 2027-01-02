// ◐ 2.37.0 · Difference: the letters take the colour opposite to the picture under them. = engine/blend.py, change both.
// The caption is drawn as always, only the blended letters are in a marker colour; then they are taken out of the canvas into a mask
// and painted with the opposite colour of the video under them: stronger than it is, its brightness pushed to light (to dark on a really
// light picture), so that the word is always read.
const BL_MARK="#ff00ff", BL_STEP=72, BL_FINE=8, BL_GAIN=1.7, BL_LIGHT=219, BL_DARK=31, _blC={};
let _blOn=false;   // this frame has marker letters (set while the caption is drawn)
const blLook=s=>!!(s&&s.lyrOn&&(LYR_LOOKS[s.lyrLook]||{}).blend);
const blMode=s=>!s?"":s.lyrOn?(blLook(s)?"key":""):(s.plateOn&&s.plateShape==="bubble")?"":(s.blendMode==="all"||s.blendMode==="key")?s.blendMode:"";
const BL_ACC={accentColor:BL_MARK,accColorOn:true,accGrad:false,accStroke:"none",accShadow:"none",accPlateOn:false};
function blStyle(s){const m=blMode(s); if(!m||s.lyrOn)return s; _blOn=true;
  const o={...s,...BL_ACC,accentsX:(s.accentsX||[]).map(a=>({...a,...BL_ACC}))};
  return m==="key"?o:{...o,textColor:BL_MARK,karaokeColor:BL_MARK,strokeOn:false,shadowOn:false,shadow2On:false,plateOn:false,plateShadowOn:false,kpOn:false,scrimOn:false,line2On:false,gradText:false,gradActive:false,charsOn:false};}
function blWord(p,s){if(p.role!=="hero"||!blLook(s))return p; _blOn=true; return {...p,color:[255,0,255,255],grad:null,halo:null,mirror:null,noshadow:true,astroke:{width:0},plate:null};}
const blM=x=>Math.max(0,Math.min(.92,1.35*(1-Math.pow(Math.abs(x-.62)/.55,1.5)))), blT=x=>{const q=Math.max(0,Math.min(1,(x-.68)/.05)); return 1-q*q*(3-2*q);};
function blCv(k,w,h){const c=_blC[k]||(_blC[k]=document.createElement("canvas")); if(c.width!==w||c.height!==h){c.width=w;c.height=h;} return c;}
// src(g,W,H) draws the picture under the caption into a W×H frame; null = no picture: white letters
function blDraw(ctx,W,H,src){
  // only the rows with the caption are read back: first a look at a picture 8 times smaller
  const tw=Math.round(W/8), th=Math.round(H/8), t=blCv("t",tw,th).getContext("2d",{willReadFrequently:true}); t.globalCompositeOperation="copy"; t.imageSmoothingQuality="medium"; t.drawImage(ctx.canvas,0,0,tw,th);
  const td=t.getImageData(0,0,tw,th).data; let a0=-1,a1=-1; for(let y=0,i=3;y<th;y++)for(let x=0;x<tw;x++,i+=4)if(td[i]){if(a0<0)a0=y; a1=y; i+=4*(tw-x-1); break;}
  if(a0<0)return; const Y=Math.max(0,a0*8-16), B=Math.min(H,a1*8+24)-Y;
  const g0=blCv("s",W,B).getContext("2d",{willReadFrequently:true}); g0.globalCompositeOperation="copy"; g0.drawImage(ctx.canvas,0,-Y);
  const im=g0.getImageData(0,0,W,B), d=im.data, mk=g0.createImageData(W,B), q=mk.data; let any=false;
  for(let i=0;i<d.length;i+=4){const a=d[i+3]; if(!a)continue; const r=d[i],g=d[i+1],b=d[i+2], k=(r<b?r:b)-g; if(k<2)continue;
    const m=a*k/255; q[i]=q[i+1]=q[i+2]=255; q[i+3]=m; d[i+3]=a-m; d[i]=r-k; d[i+2]=b-k; any=true;}
  if(!any)return;
  ctx.save(); ctx.setTransform(1,0,0,1,0,0); ctx.globalAlpha=1; ctx.globalCompositeOperation="source-over"; ctx.putImageData(im,0,Y);
  if(src)try{
    const g=blCv("i",W,B).getContext("2d",{willReadFrequently:true}); g.globalCompositeOperation="source-over"; g.fillStyle="#000"; g.fillRect(0,0,W,B); g.save(); g.translate(0,-Y); src(g,W,H); g.restore(); const p=g.getImageData(0,0,W,B).data;
    const sw=Math.round(W/BL_STEP), sh=Math.round(H/BL_STEP), sc=blCv("l",sw,sh), l=sc.getContext("2d",{willReadFrequently:true}); l.globalCompositeOperation="source-over"; l.imageSmoothingQuality="high"; l.fillStyle="#000"; l.fillRect(0,0,sw,sh); src(l,sw,sh);
    const fw=Math.round(W/BL_FINE), fh=Math.round(H/BL_FINE), fc=blCv("f",fw,fh), f=fc.getContext("2d",{willReadFrequently:true}); f.globalCompositeOperation="copy"; f.imageSmoothingEnabled=true; f.imageSmoothingQuality="high"; f.drawImage(sc,0,0,fw,fh);
    const z=f.getImageData(0,0,fw,fh), e=z.data; for(let i=0;i<e.length;i+=4){const L=(e[i]*.299+e[i+1]*.587+e[i+2]*.114)/255; e[i]=255*blM(L); e[i+1]=BL_DARK+(BL_LIGHT-BL_DARK)*blT(L); e[i+3]=255;}
    f.putImageData(z,0,0); g.imageSmoothingEnabled=true; g.imageSmoothingQuality="high"; g.drawImage(fc,0,-Y,W,H); const u=g.getImageData(0,0,W,B).data;
    for(let i=0;i<q.length;i+=4){if(!q[i+3])continue; const r=p[i],gg=p[i+1],b=p[i+2], y=r*.299+gg*.587+b*.114, m=u[i]/255, t=(255-y)*(1-m)+u[i+1]*m; q[i]=t-BL_GAIN*(r-y); q[i+1]=t-BL_GAIN*(gg-y); q[i+2]=t-BL_GAIN*(b-y);}
  }catch(_){}
  const mc=blCv("m",W,B); mc.getContext("2d").putImageData(mk,0,0);
  ctx.globalCompositeOperation="destination-over"; ctx.drawImage(mc,0,Y); ctx.restore();}
// the video as it stands under the caption canvas (a card, a picture with side fields: wherever it is on the page)
function blVideo(g,W,H){const a=canvas.getBoundingClientRect(), b=video.getBoundingClientRect(); if(!a.width||!b.width||!video.videoWidth)return;
  const fx=W/a.width, fy=H/a.height, f=getComputedStyle(video).objectFit, vw=video.videoWidth, vh=video.videoHeight; let w=b.width,h=b.height;
  if(f==="contain"||f==="cover"){const k=(f==="cover"?Math.max:Math.min)(w/vw,h/vh); w=vw*k; h=vh*k;}
  g.save(); g.beginPath(); g.rect((b.left-a.left)*fx,(b.top-a.top)*fy,b.width*fx,b.height*fy); g.clip();
  g.drawImage(video,(b.left+(b.width-w)/2-a.left)*fx,(b.top+(b.height-h)/2-a.top)*fy,w*fx,h*fy); g.restore();}

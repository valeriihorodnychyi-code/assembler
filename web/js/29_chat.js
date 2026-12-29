// ---------- 💬 2.34.0 · Chat bubbles (= engine/chat.py: same numbers, the server says whose message it is) ----------
const CHAT={U:66,PAD:50,H:128,R:58,GAP:28,DW:180,LINE:78,L:96,RT:130,WG:.24,TR:-.012};
function chatState(at,starts,widths,dots,end,leave,t){
  const c=x=>Math.max(0,Math.min(1,x)), n=starts.length;
  if(t==null)return {a:1,sc:1,w:widths[n-1],push:1,words:starts.map(()=>[1,0]),dots:null,out:1};
  const p=c((t-at)/.28)-1; let v=dots?CHAT.DW:widths[0];
  for(let k=dots?0:1;k<n;k++){const s=starts[k]-.04; if(t<s)break; const nx=k+1<n?starts[k+1]-.04:1e9; v+=(widths[k]-v)*(1-Math.pow(1-c((Math.min(t,nx)-s)/.2),5));}
  let D=null; if(dots){const a=1-c((t-(starts[0]-.05))/.06); if(a>0)D=[a,[0,1,2].map(k=>-13*Math.pow(Math.sin(Math.PI/2*(1-Math.abs(1-2*c((t-at-.1-.06*k)/.2)))),2))];}
  return {a:c((p+1)*1.6),sc:.5+.5*(1+2.7*Math.pow(p,3)+1.7*p*p),w:v,push:1-Math.pow(1-c((t-at)/.34),5),
    words:starts.map(s=>{const q=1-Math.pow(1-c((t-s)/.18),4); return [t>=s?q:0,16*(1-q)];}),dots:D,out:leave?c((end-t)/.15):1};}
function chatMeasure(ctx,lines,fam,fs){ctx.font=fs+'px "'+fam+'"'; const tr=CHAT.TR*fs, pos=[], ext=[]; let far=0;
  lines.forEach((ln,li)=>{let x=0; ln.forEach(w=>{const a=ctx.measureText(w).width+tr*w.length; pos.push({li,x,t:w,w:a}); x+=a; far=Math.max(far,x); ext.push(far); x+=CHAT.WG*fs;});}); return {pos,ext};}
function chatFit(ctx,lines,fam,fs,W){let M=chatMeasure(ctx,lines,fam,fs), full=M.ext[M.ext.length-1]+2*CHAT.PAD*fs/CHAT.U; const room=W-(CHAT.L+CHAT.RT)*W/1080;
  for(let i=0;i<6&&full>room;i++){fs=Math.max(8,Math.floor(fs*room/full)); M=chatMeasure(ctx,lines,fam,fs); full=M.ext[M.ext.length-1]+2*CHAT.PAD*fs/CHAT.U;}
  return {fs,k:fs/CHAT.U,full,h:(CHAT.H+CHAT.LINE*(lines.length-1))*fs/CHAT.U,...M};}
// one bubble with its left edge at x, its top at y
function chatBubble(ctx,B,fam,me,x,y,w,s,st,cols){const k=B.k, h=B.h, r=Math.min(CHAT.R*k,w/2,h/2), T=ctx.getTransform(), z=Math.hypot(T.a,T.b);
  const body=q=>q.roundRect(x,y,w,h,r), skin=new Path2D(); body(skin);
  const tl=new Path2D(), tx=me?x+w-34*k:x-12*k, ty=y+h-46*k, P=(a,b)=>[tx+(me?46-a:a)*k,ty+b*k]; tl.moveTo(...P(14,0)); tl.bezierCurveTo(...P(14,24),...P(10,38),...P(0,45)); tl.bezierCurveTo(...P(18,47),...P(34,42),...P(46,30)); tl.closePath();
  const bg=me?rgba(st.plateColor2||"#5a54f4",255):rgba(st.plateColor,st.plateAlpha), fg=me?(st.line2On?st.line2Color:"#ffffff"):st.textColor;
  ctx.save(); ctx.shadowColor="rgba(0,0,0,.32)"; ctx.shadowBlur=26*k*z; ctx.shadowOffsetY=16*k*z; ctx.fillStyle=bg; ctx.fill(skin); ctx.restore();
  ctx.fillStyle=bg; ctx.fill(tl);
  ctx.save(); ctx.clip(skin); const a0=ctx.globalAlpha;
  if(s&&s.dots){ctx.fillStyle=fg; ctx.globalAlpha=a0*.4*s.dots[0]; s.dots[1].forEach((dy,i)=>{ctx.beginPath(); ctx.arc(x+(58+34*i)*k,y+(h-CHAT.H*k)/2+(64+dy)*k,11*k,0,7); ctx.fill();});}
  ctx.font=B.fs+'px "'+fam+'"'; ctx.textBaseline="alphabetic"; ctx.textAlign="left"; const tr=CHAT.TR*B.fs;
  B.pos.forEach((p,i)=>{const [a,dy]=s?s.words[i]:[1,0]; if(a<=.004)return; ctx.globalAlpha=a0*a; ctx.fillStyle=(cols&&cols[i])||fg;
    [...p.t].forEach((ch,j,A)=>ctx.fillText(ch,x+CHAT.PAD*k+p.x+ctx.measureText(A.slice(0,j+1).join("")).width-ctx.measureText(ch).width+tr*j,y+(86+CHAT.LINE*p.li+dy)*k));});
  ctx.restore();}
function drawChat(ev,t,s,W,H,ctx,playing){
  const C=ev.chat, fam=s.fontFamily, fs=Math.max(8,Math.floor(+s.fontSize)), flat=ev.lines.flat(), up=w=>applyCase(w,s.textCase);
  const ax={a1:s}; (s.accentsX||[]).forEach(a=>{if(a&&a.id)ax[a.id]=a.id==="a1"?s:a;});
  const cols=flat.map(w=>w.accent?((ax[w.accent===true?"a1":w.accent]||s).accentColor||null):null);
  const B=chatFit(ctx,ev.lines.map(l=>l.map(w=>up(w.text))),fam,fs,W), starts=flat.map(w=>+w.start), d=+C.dots||0;
  const S=chatState(starts[0]-d,starts,B.ext.map(x=>x/B.k+2*CHAT.PAD),d,+ev.end,!!C.leave,playing?t:null);
  const k=fs/CHAT.U, L=CHAT.L*W/1080, R=W-CHAT.RT*W/1080, w=S.w*B.k, h=B.h, top=H-(+s.marginBottom)*(H/1920)-h/2; let y=top, y0=top; const a0=ctx.globalAlpha;
  [...(C.prev||[])].reverse().forEach((p,n)=>{const q=chatFit(ctx,p.lines.map(l=>l.map(up)),fam,fs,W); y=n===0?top+(h-q.h)-(h+CHAT.GAP*k)*S.push:y-q.h-CHAT.GAP*k;
    const a=S.out*(n===0?1:1-S.push); if(a>.004){if(n===0)y0=y; ctx.save(); ctx.globalAlpha=a0*a; chatBubble(ctx,q,fam,p.me,p.me?R-q.full:L,y,q.full,null,s); ctx.restore();}});
  const x=C.me?R-w:L; if(S.a*S.out>.004){ctx.save(); ctx.globalAlpha=a0*S.a*S.out; if(Math.abs(S.sc-1)>.002){const ox=C.me?x+w:x, oy=top+h; ctx.translate(ox,oy); ctx.scale(S.sc,S.sc); ctx.translate(-ox,-oy);} chatBubble(ctx,B,fam,C.me,x,top,w,S,s,cols); ctx.restore();}
  return {top:y0,bot:top+h,pos:B.pos.map((p,i)=>({li:p.li,x:x+CHAT.PAD*B.k+p.x,y:top+(h-CHAT.H*B.k)/2+30*B.k,w:p.w,h:66*B.k,start:flat[i].start}))};}

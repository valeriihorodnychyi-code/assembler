// ⬆ 2.30.0 · updates come through the team's Google Drive (engine/selfupdate.py). A newer version → a green button next to the version;
// not clicked → it goes in by itself when Assembler is closed. A click on the version = check now.
let _upd=null;
function updPaint(){const v=$("encBadge"); if(!v)return; let b=$("updBtn"); const on=!!(_upd&&_upd.state==="new"&&_upd.can);
  if(!b){b=document.createElement("button"); b.type="button"; b.id="updBtn"; b.onclick=updAsk; v.after(b); v.style.cursor="pointer"; v.addEventListener("click",updCheck);}
  b.style.display=on?"":"none"; if(on){b.textContent="⬆ Update "+_upd.version; b.title=(_upd.notes?_upd.notes+"\n\n":"")+"Click: update now, about 10 seconds. Or just close Assembler: the next start is the new version.";}}
async function updLook(check){try{const r=await fetch(API+"/api/update"+(check?"?check=1":""),{cache:"no-store"}); if(r.ok)_upd=await r.json();}catch(_){} updPaint(); return _upd;}
async function updCheck(){setStatus("⬆ Looking for a new version…","",true); const u=await updLook(true)||{}; const m={
    new:u.can?["⬆ Version "+u.version+" is here: click the green button.","ok"]:["⬆ The team has "+u.version+". This copy runs from the repository, it is updated with git.",""],
    latest:["✓ You have the latest version ("+(u.current||"")+").","ok"],
    no_folder:["⬆ Can’t see «Assembler Library» on Google Drive. Open Google Drive on this Mac and check that you have this folder.","err"],
    bad:["⬆ The update can’t be read: "+(u.error||"")+". Your version is untouched.","err"]}[u.state]||["⬆ No answer. Try again in a minute.","err"]; setStatus(m[0],m[1]);}
function updAsk(){if(!_upd)return; if(!confirm("Update to "+_upd.version+"?\n\n"+(_upd.notes?_upd.notes.slice(0,400)+"\n\n":"")+"The project is saved first. Assembler restarts by itself, about 10 seconds."))return; appRestart("/api/update");}
setTimeout(updPaint,1500); setTimeout(()=>updLook(),25000); setInterval(()=>{if(!document.hidden)updLook();},120000);

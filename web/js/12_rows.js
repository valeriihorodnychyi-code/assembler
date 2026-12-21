// ---------- ☰ v3 step 1 · a row = a free sequence of parts with roles ----------
// Every creative is an ordered list of parts — hook / body / packshot — in ANY order: two hooks in a row,
// a body between two hooks, the packshot wherever it belongs. Music, captions and headlines are layers on
// top, not parts. (docs/ARCHITECTURE.md §3)
//
//   h.row.seq = [{role:"hook"|"body"|"pack", ref, key, dflt?}]
//     ref  "self"            → this row's own clip (its trim is h.trim, its cut is h.row.cut.hook)
//          "▶ clip" (session) → another hook of the board, with its captions / titles / trim
//          "<library base>"   → a Library body / packshot, per language
//     key  where its trims live: h.row.cut[key]. Stable when the part moves, so a reorder never loses a cut.
//     dflt (packshot only) → follows the shared packshot from ▦ Matrix (ref is resolved live).
//
// A row WITHOUT h.row.seq is an older / default row: it is read as hook → body parts → packshot from
// h.row.body / h.row.pack (or the shared ones), with the old positional keys ("hook", "b0:base", "p:base"),
// so old projects open unchanged. The first edit of its structure writes h.row.seq (keys kept → cuts kept),
// and h.row.body / h.row.pack are mirrored for older builds of Assembler.

function rowLegacyBody(h){return (h&&h.row&&Array.isArray(h.row.body))?h.row.body:bodyParts;}
function rowLegacyPack(h){return (h&&h.row&&typeof h.row.pack==="string")?h.row.pack:($("packAsset")?$("packAsset").value:"");}
function rowSharedPack(){return $("packAsset")?$("packAsset").value:"";}
// → resolved parts, in play order: [{role, ref, key, idx, dflt}]
function rowSeq(h){
  if(h&&h.row&&Array.isArray(h.row.seq))
    return h.row.seq.map((it,idx)=>{const ref=it.dflt?rowSharedPack():it.ref; return {role:it.role,ref,key:it.dflt?("p:"+ref):it.key,idx,dflt:!!it.dflt};})
      .filter(it=>it.ref);
  const out=[{role:"hook",ref:"self",key:"hook",idx:0}];
  rowLegacyBody(h).filter(Boolean).forEach((b,k)=>out.push({role:isSessionRef(b)?"hook":"body",ref:b,key:"b"+k+":"+b,idx:out.length}));
  const p=rowLegacyPack(h), shared=!(h&&h.row&&typeof h.row.pack==="string");
  if(p)out.push({role:"pack",ref:p,key:"p:"+p,idx:out.length,dflt:shared});
  return out;}
function rowHasSeq(h){return !!(h&&h.row&&Array.isArray(h.row.seq));}
// the row's own copy of its parts (written on the first structural edit)
function rowSeqOwn(h){
  if(rowHasSeq(h))return h.row.seq;
  const s=rowSeq(h).map(it=>it.dflt?{role:"pack",ref:"",key:"p:*",dflt:true}:{role:it.role,ref:it.ref,key:it.key});
  h.row=h.row||{}; h.row.seq=s; return s;}
function rowNewKey(ref){return "i"+Date.now().toString(36)+Math.random().toString(36).slice(2,5)+":"+ref;}
// older builds read h.row.body / h.row.pack: keep them in step (their order is hook → bodies → packshot)
function rowMirror(h){if(!rowHasSeq(h))return; const s=h.row.seq;
  h.row.body=s.filter(it=>it.ref!=="self"&&it.role!=="pack").map(it=>it.ref);
  const p=s.find(it=>it.role==="pack"); if(p&&!p.dflt)h.row.pack=p.ref; else if(p&&p.dflt)delete h.row.pack; else h.row.pack="";}
function rowRoleOfRef(ref,kind){return kind==="packshot"||kind==="pack"?"pack":(isSessionRef(ref)?"hook":"body");}
// put `ref` in place idx (replace); returns the new cut key
function rowItemSet(h,idx,ref,kind){const s=rowSeqOwn(h), it=s[idx]; if(!it)return rowItemAdd(h,ref,kind);
  if(it.ref==="self")return null;   // the row's own clip is not replaced (remove the row instead)
  const role=rowRoleOfRef(ref,kind), key=rowNewKey(ref);
  if(h.row.cut&&it.key)delete h.row.cut[it.key];
  s[idx]={role,ref,key}; rowMirror(h); return key;}
// add `ref` at position `at` (default: a packshot goes last, anything else before the first packshot)
function rowItemAdd(h,ref,kind,at){const s=rowSeqOwn(h), role=rowRoleOfRef(ref,kind), key=rowNewKey(ref);
  if(at==null){if(role==="pack")at=s.length; else {const p=s.findIndex(it=>it.role==="pack"); at=p<0?s.length:p;}}
  s.splice(Math.max(0,Math.min(s.length,at)),0,{role,ref,key}); rowMirror(h); return key;}
function rowItemDel(h,idx){const s=rowSeqOwn(h), it=s[idx]; if(!it||it.ref==="self")return false;
  s.splice(idx,1); if(h.row.cut&&it.key){delete h.row.cut[it.key]; if(!Object.keys(h.row.cut).length)delete h.row.cut;} rowMirror(h); return true;}
// ⇄ the part at `from` goes to place `to` (index after it was taken out) — any part, the own hook too
function rowItemMove(h,from,to){const s=rowSeqOwn(h); if(from<0||from>=s.length)return false; to=Math.max(0,Math.min(s.length-1,to)); if(to===from)return false;
  const [m]=s.splice(from,1); s.splice(to,0,m); rowMirror(h); return true;}
// compatibility for the Matrix-era helpers
function rowBody(h){return rowSeq(h).filter(it=>it.ref!=="self"&&it.role!=="pack").map(it=>it.ref);}
function rowPack(h){const p=rowSeq(h).find(it=>it.role==="pack"); return p?p.ref:"";}
function rowOwn(h){return !!(h&&h.row&&(Array.isArray(h.row.seq)||Array.isArray(h.row.body)||typeof h.row.pack==="string"));}
function rowReset(h){if(h&&h.row){const m=h.row.music, c=h.row.cut&&h.row.cut.hook?{hook:h.row.cut.hook}:null; delete h.row; if(m||c)h.row=Object.assign({},m?{music:m}:{},c?{cut:c}:{});}}   // ↺ default: the parts (and their trims) go back to the shared ones; the hook's trim and the music stay
// the key of the part that uses `ref` in row x (for «use this cut in every row»)
function rowKeyOf(x,ref,role){const it=rowSeq(x).find(z=>z.ref===ref&&(role==="pack"?z.role==="pack":z.role!=="pack")); return it?it.key:null;}

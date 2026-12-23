// 2.12 · ▤ Pack: stacks of languages, who has a block, variants. Run: node tests/test_table.js
const fs = require("fs"), path = require("path"), assert = require("assert");
const js = f => fs.readFileSync(path.join(__dirname, "..", "web", "js", f), "utf8"), T = js("23_table.js"), B = js("14_board.js"), A = js("12_assemble.js");
const part = (s, a, b) => { const i = s.indexOf(a); assert.ok(i >= 0, a); return s.slice(i, s.indexOf(b, i)); };
const R = new Function(`
  let hooks=[], n=0, snaps=0; const asmU=[], rowSel=new Set(), RP_STEP=75, bkLang=h=>String(h.lang||"en").toLowerCase(), newUid=()=>"u"+(++n);
  const tb={open:new Set(),sweep:null,snap:false,cur:null}, setStatus=()=>{}, renderHookTiles=()=>{}, tbLand=()=>{}, tbCard=()=>null, asmSnap=()=>asmU.push(hooks.slice());
  const bulkPlan=(rows,ch)=>rows.map(h=>({h,changed:h.pack!==ch.pack.ref,notes:[]})), bulkApply=(rows,ch)=>{asmSnap(); rows.forEach(h=>h.pack=ch.pack.ref); return rows.length;};
  ${part(B, "function hookStem", "\n")}
  ${part(A, "function rowCopy", "function rowDuplicate")}
  ${part(T, "function tbLeads", "// ----- what a creative has")}
  ${part(T, "const tbPlaces", "function tbVaryAll")}
  return {tbNo,tbRoot,tb,asmU,rowSel,tbLeads,tbCards,tbMem,tbVary,tbPlaces,set:h=>{hooks=h; asmU.length=0;},get:()=>hooks};`)();
const names = () => R.get().map(h => h.name).join(" "), cards = () => R.tbCards().map(c => c.h.name + "x" + c.mem.length).join(" ");

{ // files that differ by the language only = one stack, English on top; different clips stay apart
  R.set([{ name: "Hook_1_ES.mp4", lang: "es" }, { name: "Hook_1_EN.mp4", lang: "en" }, { name: "Hook_2_EN.mp4", lang: "en" }, { name: "Hook_1_FR.mp4", lang: "fr" }].map(h => ({ ...h, clip: h.name })));
  assert.strictEqual(cards(), "Hook_1_EN.mp4x3 Hook_2_EN.mp4x1"); }
{ // Localize links win; an open stack is one card per language; a second file in the same language is its own creative
  const a = { name: "A.mp4", clip: "A.mp4", lang: "en", uid: "u" }, b = { name: "zz.mp4", clip: "zz.mp4", lang: "de", locOf: "u" }, c = { name: "A2.mp4", clip: "A.mp4", lang: "en" };
  R.set([a, c, b]); assert.strictEqual(cards(), "A.mp4x2 A2.mp4x1"); R.tb.open.add(a); assert.strictEqual(cards(), "A.mp4x1 zz.mp4x1 A2.mp4x1"); assert.deepStrictEqual(R.tbMem(a), [a]); R.tb.open.clear(); }
{ // a variant stands right after its creative; a stack gives a stack of its own; one ⌘Z; nobody gets a copy that is the same
  const a = { name: "A_EN.mp4", clip: "A_EN.mp4", lang: "en", pack: "P" }, s = { name: "A_ES.mp4", clip: "A_ES.mp4", lang: "es", pack: "P" }, z = { name: "Z.mp4", clip: "Z.mp4", lang: "en", pack: "Q" };
  R.set([a, s, z]); const d = R.tbVary([a, s, z], { pack: { ref: "Q" } });
  assert.strictEqual(names(), "A_EN.mp4 A_ES.mp4 A_EN_v2.mp4 A_ES_v2.mp4 Z.mp4"); assert.strictEqual(d.length, 1); assert.strictEqual(R.asmU.length, 1);
  assert.strictEqual(cards(), "A_EN.mp4x2 A_EN_v2.mp4x2 Z.mp4x1"); assert.deepStrictEqual([a.pack, R.get()[2].pack, R.get()[3].pack], ["P", "Q", "Q"]);
  assert.strictEqual(R.tbVary([z], { pack: { ref: "Q" } }).length, 0); assert.strictEqual(R.get().length, 5); }
{ // only a block makes a variant, a slider doesn't
  assert.ok(R.tbPlaces("pack", { ref: "P" }) && R.tbPlaces("style", { kin: false }) && R.tbPlaces("body", { refs: ["B"] }));
  [["pack", { ref: "" }], ["body", { refs: [] }], ["music", { vol: 1 }], ["music", { off: true }], ["headline", { set: { size: 9 } }]].forEach(x => assert.ok(!R.tbPlaces(...x), JSON.stringify(x))); }
{ // variants are children of the original: 1, 1A, 1B; a variant of a variant is a child of the same one; without the original they are free
  const a = { name: "A.mp4", clip: "A.mp4", lang: "en", pack: "P" }, z = { name: "Z.mp4", clip: "Z.mp4", lang: "en", pack: "P" }; R.set([a, z]); const nos = () => R.tbCards().map(c => c.no).join(" ");
  const v = R.tbVary([a], { pack: { ref: "Q" } })[0]; const w = R.tbVary([v], { pack: { ref: "S" } })[0]; assert.strictEqual(nos(), "1 1A 1B 2"); assert.strictEqual(w.varOf, a.uid); assert.strictEqual(names(), "A.mp4 A_v2.mp4 A_v3.mp4 Z.mp4");
  assert.strictEqual(R.tbNo(w), "1B"); assert.strictEqual(R.tbRoot(w), a); R.set([v, w, z]); assert.strictEqual(nos(), "1 2 3"); }
{ // copies made before 2.13 know only the clip
  R.set([{ name: "A.mp4", clip: "A.mp4", lang: "en" }, { name: "B.mp4", clip: "B.mp4", lang: "en" }, { name: "A_v2.mp4", clip: "A.mp4", lang: "en", dupOf: "A.mp4" }]); assert.strictEqual(R.tbCards().map(c => c.no + c.h.name[0]).join(" "), "1A 1AA 2B"); }
console.log("table: all passed");

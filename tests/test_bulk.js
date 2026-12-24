// 2.7 · «Change rows»: what each change does to a row, and preview = result. Run: node tests/test_bulk.js
const fs = require("fs"), path = require("path"), assert = require("assert");
const js = f => fs.readFileSync(path.join(__dirname, "..", "web", "js", f), "utf8"), bulk = js("18_bulk.js"), rows = js("12_rows.js");
const part = (s, a, b) => s.slice(s.indexOf(a), s.indexOf(b, s.indexOf(a)));
const env = { pack: "P1", global: { list: [], on: true } };
const R = new Function("env", `
  const SESSION_PREFIX="s:", isSessionRef=b=>typeof b==="string"&&b.startsWith("s:"), $=id=>id==="packAsset"?{value:env.pack}:null;
  let bodyParts=["A"], hooks=[], variants={}, activeVar="en", _effCache, LYR_LOOKS={}, editPack=[], open=null, n=0;
  const reClone=x=>JSON.parse(JSON.stringify(x)), cloneTitles=reClone, openHookRef=()=>open, faceList=()=>[];
  const titlesForHook=h=>h.titles!=null?{list:h.titles,on:h.titlesOn!==false}:env.global;
  const titleText=(t,l)=>(t.texts||{})[l]||(t.texts||{}).en||"", newTitle=()=>({id:++n,texts:{en:""},y:.16});
  const HL_PRESETS={pills:{label:"Pills",font:"M"},bars:{label:"Bars",font:"O"},condensed:{label:"Condensed",font:"C"},disclaimer:{label:"Disclaimer",font:"D"}};
  const hlApply=(t,p)=>{const P=HL_PRESETS[p]; if(!P){delete t.preset; return t;} return Object.assign(t,{preset:p,font:P.font});}, newHeadline=p=>Object.assign(hlApply(newTitle(),p),{y:.92});
  const hookCapState=h=>h.mark||(h.words&&!h.capsOff?"ours":"clean"), presetEngine=n=>n==="Big"?{font:"B",size:99}:null, fromEngineStyle=e=>({fontFamily:e.font,fontSize:e.size});
  const toEngineStyle=c=>({font_name:c.fontFamily+".ttf",size:c.fontSize}), readControls=()=>({fontFamily:"X",fontSize:1}), effOverrides=()=>[], buildStyleRegions=()=>null;
  const libAssets=()=>({A:[{lang:"en"}],B:[{lang:"en"},{lang:"es"}]}), libItemFor=()=>({lang:"en"});
  const rowMusic=h=>h&&h.row&&h.row.music||null;
  ${rows}
  let ttplMode="creo", ttpl=[], _titleSeq=100; const tLang=()=>"en";
  ${part(js("07_gen_parts.js"), "const sentEnd=", "const _fmtT")}
  ${part(js("24_title_tpl.js"), "const ttplGet=", "// Edit: ＋")}
  ${part(bulk, "const bkName", "function rowSelPaint")}
  ${part(bulk, "const bkDisc=", "function bulkApply")}
  const rp={live:1}, rowToEdit=()=>{}, tbOn=()=>false, tbNo=()=>"", setStatus=()=>{};
  ${part(js("23_table.js"), "function tbUp", "// 2.14")}
  ${part(js("23_table.js"), "const _fw=", "// ----- ✕ off the pack")}
  return {tbFollow, bulkPlan, bulkRun, rowSeq, setHooks:h=>hooks=h, body:b=>bodyParts=b, tpl:l=>{ttpl.length=0; ttpl.push(...l);}};`)(env);
const parts = h => R.rowSeq(h).map(x => x.ref + (x.dflt ? "*" : "")).join(" ");
const strip = h => JSON.stringify([h.titles && h.titles.map(t => ({ ...t, id: 0 })), h.titlesOn, h.style, h.ctrl, R.rowSeq(h).map(x => [x.ref, !!x.dflt]), (h.row || {}).music]);
const run = (h, ch) => { const was = JSON.stringify(h), p = R.bulkPlan([h], ch)[0]; assert.strictEqual(JSON.stringify(h), was, "the preview must not touch the row"); R.bulkRun(h, ch, h); assert.strictEqual(strip(p.after), strip(h), "preview = result"); return p; };
const hl = (text, look, own) => ({ headline: { text, look: look || "keep", own: own || new Map() } });

{ // headline: a new one gets Pills; an old one keeps its look and place; the disclaimer is never taken for a headline
  const h = { clip: "a.mp4", lang: "en" }; assert.ok(run(h, hl("One")).changed); assert.deepStrictEqual([h.titles.length, h.titles[0].preset, h.titles[0].y, h.titles[0].texts.en], [1, "pills", .22, "One"]);
  run(h, { disclaimer: { text: "D1" } }); run(h, hl("Two", "bars")); assert.deepStrictEqual(h.titles.map(t => t.preset + ":" + t.texts.en), ["bars:Two", "disclaimer:D1"]);
  assert.ok(!run(h, hl("Two")).changed, "same text = no change");
  h.titles[0].y = .5; run(h, hl("Three")); assert.strictEqual(h.titles[0].y, .5);
  run(h, { headline: { off: true } }); assert.deepStrictEqual(h.titles.map(t => t.preset), ["disclaimer"]);
  run(h, { disclaimer: { off: true } }); assert.deepStrictEqual([h.titles.length, h.titlesOn], [0, false]); }
{ // one row can have its own text; another language gets its own line, English is filled only if empty
  const h = { lang: "es", titles: [{ texts: { en: "Hi" } }] }; run(h, hl("All", "keep", new Map([[h, "Hola"]]))); assert.deepStrictEqual(h.titles[0].texts, { en: "Hi", es: "Hola" }); }
{ // hidden titles don't come back with a disclaimer, and the row says so
  const h = { lang: "en", titles: [{ texts: { en: "Hidden" } }], titlesOn: false }, p = run(h, { disclaimer: { text: "D" } }); assert.deepStrictEqual(h.titles.map(t => t.preset), ["disclaimer"]); assert.ok(p.notes.some(n => /hidden/.test(n))); }
{ // style: a preset, like another row; captions in the file are left alone
  const w = [{ word: "a", start: 0, end: 1 }], h = { lang: "en", words: w, ctrl: { fontFamily: "Z", fontSize: 5, keep: 1 } }; run(h, { style: { preset: "Big" } }); assert.deepStrictEqual([h.ctrl.fontFamily, h.ctrl.keep, h.style.font_name, h.ownStyle], ["B", 1, "B.ttf", true]);
  const g = { lang: "en", words: w, ctrl: { fontFamily: "Q", fontSize: 2 } }; run(g, { style: { from: h } }); assert.deepStrictEqual(g.ctrl, h.ctrl); assert.notStrictEqual(g.ctrl, h.ctrl);
  h.ctrl.lyrOn = true; run(h, { style: { kin: false } }); assert.deepStrictEqual([h.ctrl.lyrOn, h.ctrl.fontFamily], [false, "B"]); assert.ok(!run(h, { style: { kin: false } }).changed); run(h, { style: { kin: true } }); assert.ok(h.ctrl.lyrOn);
  const f = { lang: "en", mark: "baked" }, p = run(f, { style: { preset: "Big" } }); assert.ok(!p.changed && !f.style && p.notes.length === 1); }
{ // music: the row's own volume and place stay unless you set them; volume alone leaves rows without music alone
  const h = { lang: "en", row: { music: { name: "x.mp3", at: 3, vol: .6, duck: false } } }; run(h, { music: { track: { name: "y.mp3", label: "y", dur: 9 }, vol: null, duck: null, at: null } });
  assert.deepStrictEqual(h.row.music, { name: "y.mp3", lib: false, label: "y", at: 3, in: 0, dur: 9, vol: .6, duck: false }); run(h, { music: { fi: 2, fo: 1.5 } }); assert.deepStrictEqual([h.row.music.fi, h.row.music.fo], [2, 1.5]); const n = { lang: "en" }; run(n, { music: { track: { name: "y.mp3", label: "y", dur: 9 } } }); assert.strictEqual(n.row.music.fo, 1);
  const g = { lang: "en" }; assert.ok(!run(g, { music: { vol: .4 } }).changed && !g.row); run(h, { music: { vol: .4 } }); assert.strictEqual(h.row.music.vol, .4); run(h, { music: { off: true } }); assert.ok(!h.row); }
{ // body and packshot: the place in the row stays, a hook used as a body stays, «Default» follows ▦ Matrix again
  const h = { lang: "es" }; assert.ok(!run(h, { body: { refs: ["A"] } }).changed); assert.ok(!h.row, "nothing to change = the row keeps following Matrix");
  const p = run(h, { body: { refs: ["B"] } }); assert.strictEqual(parts(h), "self B P1*"); assert.ok(!p.notes.length);
  assert.ok(run({ lang: "de" }, { body: { refs: ["B"] } }).notes.some(n => /no DE version/.test(n)));
  h.row.seq.splice(1, 0, { role: "hook", ref: "s:z.mp4", key: "k" }); run(h, { body: { del: "B" } }); assert.strictEqual(parts(h), "self s:z.mp4 P1*"); { const k = JSON.parse(JSON.stringify(h)); run(k, { body: { refs: ["B"] } }); assert.strictEqual(parts(k), "self B P1*", "a hook used as a body is replaced like a body"); }
  run(h, { pack: { ref: "P2" } }); assert.strictEqual(parts(h), "self s:z.mp4 P2"); run(h, { pack: { ref: "" } }); assert.strictEqual(parts(h), "self s:z.mp4");
  run(h, { body: { dflt: true, refs: [] }, pack: { dflt: true } }); assert.strictEqual(parts(h), "self A P1*"); assert.ok(!h.row); env.pack = "P9"; assert.strictEqual(parts(h), "self A P9*"); env.pack = "P1";
  const m = { lang: "en", clip: "m.mp4" }; run(m, { body: { refs: ["B"], add: true } }); assert.strictEqual(parts(m), "self A B P1*"); run(m, { body: { refs: ["s:z.mp4"], add: true } }); assert.strictEqual(parts(m), "self A B s:z.mp4 P1*"); assert.ok(!run(m, { body: { refs: ["s:m.mp4"] } }).changed, "a hook is not its own body");
  { // 🖌 the setup of another creative: its bodies in their order with the trims, its packshot, music and look; the text stays its own
    const s = { lang: "en", clip: "s.mp4" }; run(s, { body: { refs: ["B"], cut: [[1, 2]] } }); run(s, { body: { refs: ["s:t.mp4"], add: true }, pack: { ref: "P2" }, music: { track: { name: "x.mp3", label: "x", dur: 9 }, vol: .5 } }); run(s, hl("Src", "bars"));
    const t = { lang: "en", clip: "t.mp4" }; run(t, hl("Mine")); const ch = { body: { like: s }, pack: { ref: "P2", cut: null }, music: { like: s.row.music }, headline: { like: s.titles[0], look: true, text: false } };
    assert.ok(run(t, ch).changed); assert.strictEqual(parts(t), "self B P2", "a hook is not its own body"); assert.deepStrictEqual(Object.values(t.row.cut), [[[1, 2]]]); assert.deepStrictEqual([t.row.music.vol, t.titles[0].preset, t.titles[0].texts.en], [.5, "bars", "Mine"]);
    assert.ok(!run(t, ch).changed, "the second time nothing changes"); run(t, { headline: { like: s.titles[0], look: false, text: true } }); assert.strictEqual(t.titles[0].texts.en, "Src"); }
  const c = { lang: "en" }; run(c, { body: { refs: ["A"], cut: [[1, 2]] } }); assert.deepStrictEqual(Object.values(c.row.cut), [[[1, 2]]]); assert.ok(run(c, { body: { refs: ["A"], cut: [[1, 3]] } }).changed); }
{ // 2.14 · a variant follows its original in everything it doesn't differ in, wherever the original was changed
  const o = { lang: "en", clip: "o.mp4", uid: "u", words: [{ word: "a", start: 0, end: 1 }], ctrl: { fontFamily: "Z", fontSize: 5 }, style: { size: 5 } }; run(o, { body: { refs: ["B"] }, pack: { ref: "P2" } }); run(o, hl("One", "pills"));
  const v = JSON.parse(JSON.stringify(o)); delete v.uid; v.varOf = "u"; run(v, { pack: { ref: "P3" } }); const w = JSON.parse(JSON.stringify(o)); delete w.uid; w.varOf = "u"; run(w, hl("Two")); R.setHooks([o, v, w]);
  assert.strictEqual(R.tbFollow().length, 0, "the first look only remembers");
  run(o, { body: { refs: ["A"] }, music: { track: { name: "m.mp3", label: "m", dur: 5 } } }); R.tbFollow(); assert.deepStrictEqual([parts(v), parts(w), v.row.music.name], ["self A P3", "self A P2", "m.mp3"]);
  run(o, { pack: { ref: "P4" } }); R.tbFollow(); assert.deepStrictEqual([parts(v), parts(w)], ["self A P3", "self A P4"], "its own packshot stays");
  run(o, hl("New", "bars")); R.tbFollow(); assert.deepStrictEqual([v.titles[0].preset, v.titles[0].texts.en, w.titles[0].preset, w.titles[0].texts.en], ["bars", "New", "bars", "Two"], "the look follows, an own text stays");
  o.ctrl = { fontFamily: "Q", fontSize: 9 }; o.style = { size: 9 }; o.trim = [1, 4]; o.words = [{ word: "b", start: 0, end: 1 }]; R.tbFollow(); assert.deepStrictEqual([v.ctrl.fontSize, w.style.size, v.trim, w.words[0].word], [9, 9, [1, 4], "b"], "changed in Edit: follows too"); assert.notStrictEqual(v.words, o.words);
  run(o, { pack: { ref: "P3" } }); R.tbFollow(); run(o, { pack: { ref: "P5" } }); R.tbFollow(); assert.deepStrictEqual([parts(v), parts(w)], ["self A P3", "self A P5"], "its own stays its own, also after the original was the same for a while");
  run(v, { pack: { ref: "P5" } }); R.tbFollow(); run(o, { pack: { ref: "P4" } }); R.tbFollow(); assert.strictEqual(parts(v), "self A P4", "set back to the original by hand: follows again");
  assert.strictEqual(R.tbFollow().length, 0); run(v, { body: { refs: ["B"] } }); assert.strictEqual(R.tbFollow().length, 0, "the original doesn't follow the variant"); assert.strictEqual(parts(o), "self A P4"); }
{ // ☆ 2.18 · a template: «text of the creative» = its own headline, else its first sentence (captions after it); «the template's» = its own text
  R.tpl([{ id: "T", name: "Give", t: { texts: { en: "Give me 32 days" }, preset: "condensed", y: .3, in: "", out: "2.2", lines: { 0: { plate: "#e5342b" } } } }]);
  const W = s => s.split(" ").map((w, k) => ({ word: w, start: .3 + k * .45, end: .7 + k * .45 }));
  const a = { lang: "en", words: W("Stop dieting today! Walk instead.") }; run(a, { headline: { tpl: "T", mode: "creo" } });
  assert.deepStrictEqual([a.titles[0].texts.en, a.titles[0].out, a.titles[0].preset, a.titles[0].lines[0].plate, a.cap_in], ["Stop dieting today!", "1.75", "condensed", "#e5342b", 1.75]);
  const b = { lang: "en", words: W("Hi there."), titles: [{ texts: { en: "My own" }, in: "1", out: "3" }] }; run(b, { headline: { tpl: "T", mode: "creo" } });
  assert.deepStrictEqual([b.titles[0].texts.en, b.titles[0].in, b.titles[0].preset, b.cap_in], ["My own", "1", "condensed", undefined], "its own text and time stay");
  const c = { lang: "es", words: W("Hola amigas.") }; run(c, { headline: { tpl: "T", mode: "custom" } });
  assert.deepStrictEqual([c.titles[0].texts.en, c.titles[0].out, c.cap_in], ["Give me 32 days", "2.2", undefined]);
  const d = { lang: "en", words: W("a b c d e f g"), trim: [1.2, 3.2] }; run(d, { headline: { tpl: "T", mode: "creo" } });
  assert.strictEqual(d.titles[0].texts.en, "c d e f", "the speech after the trim In"); }
console.log("bulk: all passed");

// 2.6.1 · a file exported from Edit («9x16_<clip>[_<lang>].mp4») is recognised by its name, and its captions are «in the file».
// Run: node tests/test_exports.js
const assert = require("assert"), code = require("./_webcode")().code;
const cut = (a, b) => code.slice(code.indexOf(a), code.indexOf(b, code.indexOf(a)));
const W = [{ word: "hi" }], A = { clip: "1_WF_1_EN.mp4", words: W }, B = { clip: "1_WF_1.mp4", words: W }, C = { clip: "raw.mp4", words: null };
const Q = new Function("editPack", "variants", cut("function exportOf(", "// What we KNOW") + cut("function hookCapState(", "const CAP_BADGE") + "; return {exportOf, hookCapState};")([A, B, C], {});
assert.strictEqual(Q.exportOf("9x16_1_WF_1_EN.mp4"), A);              // the longest name wins, «EN» isn't taken for a language of B
assert.strictEqual(Q.exportOf("9x16_1_WF_1_pt.mp4"), B);              // a translated export
assert.strictEqual(Q.exportOf("1x1_1_WF_1.mp4"), B);
for (const n of ["1_WF_1.mp4", "9x16_other.mp4", "9x16_1_WF_1_norm.mp4", "batch_9x16_1_WF_1.mp4", "", null]) assert.strictEqual(Q.exportOf(n), null, n);
assert.strictEqual(Q.hookCapState({ clip: "9x16_1_WF_1.mp4" }), "baked");
assert.strictEqual(Q.hookCapState({ clip: "9x16_raw.mp4" }), "unknown");                          // the clip had no words: nothing to burn in
assert.strictEqual(Q.hookCapState({ clip: "9x16_1_WF_1.mp4", capMark: "clean" }), "clean");       // your own mark wins
assert.strictEqual(Q.hookCapState({ clip: "1_WF_1.mp4", words: W }), "ours");
console.log("exports: all passed");

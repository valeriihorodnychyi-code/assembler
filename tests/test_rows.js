// ☰ v3 step 1: a row = a free sequence of parts (web/js/12_rows.js). Run: node tests/test_rows.js
const fs = require("fs"), path = require("path"), assert = require("assert");
const code = fs.readFileSync(path.join(__dirname, "..", "web", "js", "12_rows.js"), "utf8");
let pack = "packX";
const ctx = { bodyParts: ["bodyA"], SESSION_PREFIX: "session:", $: id => id === "packAsset" ? { value: pack } : null };
const R = new Function("bodyParts", "$", `const SESSION_PREFIX="session:"; const isSessionRef=b=>typeof b==="string"&&b.startsWith(SESSION_PREFIX);
  ${code}; return {rowSeq, rowSeqOwn, rowItemAdd, rowItemDel, rowItemMove, rowItemSet, rowBody, rowPack, rowOwn, rowReset, rowKeyOf};`)(ctx.bodyParts, ctx.$);
const order = h => R.rowSeq(h).map(i => i.ref).join(" > ");
// an old-style row reads as hook → body → packshot, with the old keys
const h = { row: { body: ["bodyA", "bodyB"], cut: { "b1:bodyB": [[1, 2]] } } };
assert.strictEqual(order(h), "self > bodyA > bodyB > packX");
assert.deepStrictEqual(R.rowSeq(h).map(i => i.key), ["hook", "b0:bodyA", "b1:bodyB", "p:packX"]);
// move the own hook last: the trim stays with bodyB
assert.ok(R.rowItemMove(h, 0, 3)); assert.strictEqual(order(h), "bodyA > bodyB > packX > self");
assert.strictEqual(R.rowKeyOf(h, "bodyB", "body"), "b1:bodyB"); assert.ok(h.row.cut["b1:bodyB"]);
// the packshot follows the shared one until it is set for this row
pack = "packY"; assert.strictEqual(order(h), "bodyA > bodyB > packY > self");
pack = ""; assert.strictEqual(order(h), "bodyA > bodyB > self");
pack = "packX";
// another hook + delete: its trims go with it; the own hook cannot be removed
R.rowItemAdd(h, "session:h9.mp4", "body", 0); assert.strictEqual(order(h), "session:h9.mp4 > bodyA > bodyB > packX > self");
assert.strictEqual(R.rowSeq(h)[0].role, "hook");
assert.ok(R.rowItemDel(h, 2)); assert.ok(!h.row.cut); assert.ok(!R.rowItemDel(h, R.rowSeq(h).find(i => i.ref === "self").idx));
// older builds still see the body / packshot
assert.deepStrictEqual(h.row.body, ["session:h9.mp4", "bodyA"]); assert.ok(!("pack" in h.row));
// a new body goes before the packshot; ↺ default brings the shared parts back
const g = {}; R.rowItemAdd(g, "bodyB", "body"); assert.strictEqual(order(g), "self > bodyA > bodyB > packX");
R.rowReset(g); assert.strictEqual(order(g), "self > bodyA > packX"); assert.ok(!R.rowOwn(g));
console.log("rows: all passed");

// ☰ render queue, browser side (web/js/12_queue.js, 2.6.0). Run: node tests/test_queue.js
const fs = require("fs"), path = require("path"), assert = require("assert");
const code = fs.readFileSync(path.join(__dirname, "..", "web", "js", "12_queue.js"), "utf8");
const Q = new Function(`let fileId="s1", batchFinals={}; const API="", hooks=[], SUB=false; const addEventListener=()=>{}, document={addEventListener(){}}, window={}, performance={now:()=>0};
  const clipKey=h=>h.name, fmtElapsed=ms=>Math.round(ms/1000)+"s", _crc32=s=>s.length;
  ${code}; return {rq, rqJob, rqFinals, rqRowHTML, rqPick, rqErr, rqSigs, finals:()=>batchFinals};`)();
const job = (id, name, status, x) => Object.assign({ id, name, status, file_id: "s1", secs: 3, sig: "A" }, status === "done" ? { url: "/d/" + id, file: id + ".mp4" } : {}, x);
const show = h => { Q.rqFinals(); return Q.rqRowHTML(h, 0).replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim(); };
const h = { name: "a" }; Q.rqSigs.set(h, "A");
assert.strictEqual(show(h), "⟳ Render");
Q.rq.jobs = [job("1", "a", "done"), job("9", "a", "done", { file_id: "other" })];
assert.strictEqual(show(h), "✓ ⬇ ⟳ Re-render"); assert.strictEqual(Q.finals().a.url, "/d/1");
Q.rqSigs.set(h, "B"); assert.strictEqual(show(h), "✓ ⬇ changed since ⟳ Re-render");
// being rendered again: the old file isn't offered; the row can be updated only when it differs from what was sent
Q.rq.jobs.push(job("2", "a", "running", { sig: "B" })); assert.strictEqual(show(h), "rendering 3s Cancel"); assert.ok(!Q.finals().a);
Q.rqSigs.set(h, "C"); assert.strictEqual(show(h), "rendering 3s ⟳ Update Cancel");
Q.rq.jobs[2] = job("2", "a", "queued", { sig: "C", pos: 4 }); assert.strictEqual(show(h), "in queue · #4 Cancel");
// cancelled → back to the previous file; failed → the reason + the previous file
Q.rq.jobs[2] = job("2", "a", "cancelled"); Q.rqSigs.set(h, "A"); assert.strictEqual(show(h), "✓ ⬇ ⟳ Re-render");
Q.rq.jobs[2] = job("2", "a", "error", { error: "ffmpeg failed (code 1):\nline\nNo space left" }); assert.strictEqual(show(h), "⚠ failed ✓ ⬇ ↻ Retry");
assert.strictEqual(Q.rqErr(Q.rq.jobs[2]), "No space left");
// ⏱ the smallest number that is as good as the best one
assert.strictEqual(Q.rqPick([[1, 10], [2, 18], [3, 19], [4, 18.5]]), 2); assert.strictEqual(Q.rqPick([[1, 10], [2, 14], [3, 20], [4, 17]]), 3);
console.log("queue: all passed");

// ¶ 2.23.0: the preview's phraseWrap() cuts captions exactly like the engine's _phrase_wrap.
// Run from the repo root:  node tests/test_phrase_wrap.js   (needs python3 for the engine side)
const { execFileSync } = require("child_process");
const code = require("./_webcode")().code;
const a = code.indexOf("// ¶ 2.23.0: phrase-aware wrap"), b = code.indexOf("function buildEvents(");
if (a < 0 || b < 0) { console.error("✗ phraseWrap not found"); process.exit(1); }
const SENT = ["and I mean never go to the gym to fix your cortisol belly if you're over 50",
  "Slow Tai Chi movements aren't going to move the weight I've been carrying for 10 years",
  "Yes, because stress is a big part of why the belly holds on, and slow, deliberate movement is one of the few things that actually tells your nervous system to stand down.",
  "I can do seven min anywhere", "Today I'm sitting down with Master Alex Dong",
  "and I mean never, go to the gym to fix your cortisol belly if you're over 50",
  "Nothing works when your knees give out halfway through", "of why the belly holds on and slow deliberate movement"];
// uneven timing (pauses) — word k gets an extra pause after it
const PAUSE = { 5: { 2: 0.46, 3: 0.46, 12: 0.22 }, 0: { 4: 0.3 } };
const py = `
import json,sys
sys.path.insert(0,'.')
from engine import subtitles as S
R=dict(S.load_rules()); R['phrase_wrap']=S._pw_cfg(R); R['phrase_wrap']['_phrasal_pairs']={'en':sorted(' '.join(x) for x in S._pw_phrasal(R['phrase_wrap'],'en'))}
out=[]
for s in json.loads(sys.argv[1]):
    ws=[]; t=0.0
    P=json.loads(sys.argv[2]).get(str(len(out)),{})
    for k,w in enumerate(s.split()):
        ws.append({'text':w.rstrip(',.'),'start':t,'end':t+0.3,**({'comma':True} if w.endswith(',') else {})}); t+=0.32+P.get(str(k),0)
    ch=S._phrase_wrap([[w] for w in ws],16,2,R,'en')
    out.append([[' '.join(w['text'] for g in ln for w in g) for ln in c] for c in ch])
print(json.dumps({'rules':R,'out':out}))`;
const res = JSON.parse(execFileSync("python3", ["-c", py, JSON.stringify(SENT), JSON.stringify(PAUSE)], { encoding: "utf8" }));
const f = new Function("CAPTION_RULES", code.slice(a, b) + "\nreturn phraseWrap;")(res.rules);
let bad = 0;
SENT.forEach((s, k) => {
  let t = 0; const P = PAUSE[k] || {}; const ws = s.split(" ").map((w, q) => { const o = { text: w.replace(/[,.]+$/, ""), start: t, end: t + 0.3 }; if (/,$/.test(w)) o.comma = true; t += 0.32 + (P[q] || 0); return o; });
  const js = f(ws.map(w => [w]), 16, 2, "en").map(c => c.map(ln => ln.flat().map(w => w.text).join(" ")));
  if (JSON.stringify(js) !== JSON.stringify(res.out[k])) { bad++; console.error("✗", s, "\n  js", JSON.stringify(js), "\n  py", JSON.stringify(res.out[k])); }
});
if (bad) process.exit(1);
console.log("✓ phraseWrap: preview = engine on " + SENT.length + " sentences");

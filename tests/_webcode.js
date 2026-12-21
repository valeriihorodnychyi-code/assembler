// The web app's code as ONE string, in load order: inline <script> blocks of web/index.html plus every
// local <script src="js/…"> file (2.3: the code moved out of index.html into web/js/). Tests that used
// to read web/index.html for function bodies read this instead.
const fs = require("fs"), path = require("path");
const WEB = path.join(__dirname, "..", "web");
function webScripts() {
  const html = fs.readFileSync(path.join(WEB, "index.html"), "utf8");
  const out = [];
  for (const m of html.matchAll(/<script([^>]*)>([\s\S]*?)<\/script>/g)) {
    const src = (m[1].match(/src="([^"]+)"/) || [])[1];
    if (!src) { out.push({ name: "index.html#inline", code: m[2] }); continue; }
    if (/^https?:/.test(src) || src === "i18n_ua.js") continue;
    if (src === "app.js") {   // served by the server: web/js/NN_*.js joined in file-name order
      for (const fn of fs.readdirSync(path.join(WEB, "js")).filter(f => f.endsWith(".js")).sort())
        out.push({ name: "js/" + fn, code: fs.readFileSync(path.join(WEB, "js", fn), "utf8") });
      continue;
    }
    out.push({ name: src, code: fs.readFileSync(path.join(WEB, src), "utf8") });
  }
  return { html, scripts: out, code: out.map(s => s.code).join("\n") };
}
module.exports = webScripts;

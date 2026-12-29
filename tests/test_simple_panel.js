// 2.29.0: the Simple panel writes the real controls: every id it names exists in the page, every action it draws is handled.
const fs=require("fs"), path=require("path"), R=path.join(__dirname,".."); const js=fs.readFileSync(R+"/web/js/27_simple.js","utf8"), html=fs.readFileSync(R+"/web/index.html","utf8");
const ids=new Set(); for(const re of [/spVal\("(\w+)"\)/g,/spCol\("(\w+)"/g,/spRange\("(\w+)"/g,/spSet\("(\w+)"/g,/"set:(\w+):/g,/spFonts\("(\w+)"/g,/tri\("(\w+)","(\w+)"/g,/two\("(\w+)"/g,/spFxSet\("(\w+)","(\w+)"/g]){let m; while((m=re.exec(js)))m.slice(1).forEach(x=>x&&ids.add(x));}
const miss=[...ids].filter(x=>!html.includes('id="'+x+'"')); if(ids.size<40||miss.length){console.error("missing controls:",ids.size,miss); process.exit(1);}
const acts=new Set([...js.matchAll(/data-sp='([a-z]+)[:']/g),...js.matchAll(/spChip\([^;]*?,"([a-z]+):?/g)].map(m=>m[1])), un=[...acts].filter(a=>!new RegExp('k==="'+a+'"').test(js)); if(un.length){console.error("not handled:",un); process.exit(1);}
console.log("ok",ids.size,"controls,",acts.size,"actions");

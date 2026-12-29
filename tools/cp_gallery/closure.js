const fs=require('fs'),acorn=require('acorn'),walk=require('acorn-walk');
// node closure.js <roots> <stubs> <out> <all web/js in one file>: the functions the roots need, and nothing else (npm i acorn acorn-walk)
const src=fs.readFileSync(process.argv[5],'utf8'); const ast=acorn.parse(src,{ecmaVersion:2023,sourceType:'script',allowReturnOutsideFunction:true});
const D=new Map();
for(const n of ast.body){const add=(name,node)=>{if(!D.has(name)||node.type==='FunctionDeclaration')D.set(name,node)};
  if(n.type==='FunctionDeclaration')add(n.id.name,n);
  else if(n.type==='VariableDeclaration')for(const d of n.declarations){if(d.id.type==='Identifier')add(d.id.name,{...n,_multi:n.declarations.length>1}); else walk.full(d.id,x=>{if(x.type==='Identifier')add(x.name,n)});}}
const stub=new Set((process.argv[3]||'').split(',').filter(Boolean)), roots=process.argv[2].split(',');
const need=new Map(), q=[...roots];
while(q.length){const k=q.shift(); if(need.has(k)||stub.has(k)||!D.has(k))continue; const n=D.get(k); need.set(k,n);
  walk.full(n,x=>{if(x.type==='Identifier'&&D.has(x.name)&&!need.has(x.name)&&!stub.has(x.name))q.push(x.name);});}
const nodes=[...new Map([...need.values()].map(n=>[n.start,n])).values()].sort((a,b)=>a.start-b.start);
const out=nodes.map(n=>src.slice(n.start,n.end)).join('\n'); fs.writeFileSync(process.argv[4]||'/tmp/out.js',out);
console.log([...need.entries()].map(([k,n])=>k+':'+(n.end-n.start)).join(' ')); console.log(out.length);

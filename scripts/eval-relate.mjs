// Usage: node scripts/eval-relate.mjs graph.json changed/file.ts
// Runs the app's Relate queries in Node and compares with an independent BFS.
import fs from 'node:fs';
import init,{RelateDb} from '@relate/relate-wasm';
const wasm=fs.readFileSync(new URL('../node_modules/@relate/relate-wasm/relate_bg.wasm',import.meta.url));
await init({module_or_path:wasm});
const [,,gf,target]=process.argv;const g=JSON.parse(fs.readFileSync(gf,'utf8'));
const db=new RelateDb();const q=(s,p={})=>{const r=JSON.parse(db.execute(s,JSON.stringify(p)));if(r.error)throw Error(r.error);return r.rows};
for(const f of g.files)q('CREATE (:File {path:$path, hash:$hash, test:$test})',f);
for(const e of g.edges)q('MATCH (a:File {path:$from}),(b:File {path:$to}) CREATE (a)-[:IMPORTS {line:$line, kind:$kind, sourceHash:$sourceHash}]->(b)',e);
const HOPS=8;
let t=Date.now();
const rel=q('MATCH p=shortestPath((f:File)-[:IMPORTS*1..8]->(x:File {path:$path})) WHERE f.path<>$path RETURN f.path AS file, f.test AS test ORDER BY file',{path:target});
const ms=Date.now()-t;
// independent BFS
const rev=new Map();for(const e of g.edges){if(!rev.has(e.to))rev.set(e.to,[]);rev.get(e.to).push(e.from)}
const dist=new Map([[target,0]]);const queue=[target];while(queue.length){const x=queue.shift();for(const y of rev.get(x)||[])if(!dist.has(y)){dist.set(y,dist.get(x)+1);queue.push(y)}}
const bfs=[...dist].filter(([k,d])=>k!==target&&d<=HOPS).map(([k])=>k).sort();
const direct=q('MATCH (x:File {path:$path})-[:IMPORTS]->(y:File) RETURN DISTINCT y.path AS file',{path:target});const relSet=new Set(rel.map(r=>r.file));const cycle=direct.some(r=>r.file===target||relSet.has(r.file));const bfsCycle=g.edges.some(e=>e.from===target&&(e.to===target||(dist.has(e.to)&&dist.get(e.to)<=HOPS)));const sp=q('MATCH p=shortestPath((f:File)-[:IMPORTS*1..8]->(x:File {path:$path})) WHERE f.path<>$path RETURN f.path AS file, nodes(p) AS nodes, length(p) AS hops',{path:target});
let badPaths=0;const edgeSet=new Set(g.edges.map(e=>e.from+'>'+e.to));
const distB=new Map([[target,0]]);{const qq=[target];const rv=new Map();for(const e of g.edges){if(!rv.has(e.to))rv.set(e.to,[]);rv.get(e.to).push(e.from)}while(qq.length){const x=qq.shift();for(const y of rv.get(x)||[])if(!distB.has(y)){distB.set(y,distB.get(x)+1);qq.push(y)}}}
for(const r of sp){const ps=r.nodes.map(n=>n.properties.path);let ok=ps[0]===r.file&&ps.at(-1)===target&&r.hops===distB.get(r.file);for(let i=0;i<ps.length-1;i++)if(!edgeSet.has(ps[i]+'>'+ps[i+1]))ok=false;if(!ok)badPaths++}
const a=rel.map(r=>r.file).filter(x=>x!==target);
console.log('only-relate',a.filter(x=>!bfs.includes(x)),'only-bfs',bfs.filter(x=>!a.includes(x)));console.log(JSON.stringify({target,cycle,cycleMatchesBfs:cycle===bfsCycle,shortestPaths:sp.length,badPaths,relate:a.length,bfs:bfs.length,match:JSON.stringify(a)===JSON.stringify(bfs),tests:rel.filter(r=>r.test).length,maxDepth:Math.max(...dist.values()),ms}));

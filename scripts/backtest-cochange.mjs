// Usage: node scripts/backtest-cochange.mjs REPO_DIR [testCommits=60] [topK=10]
// Time-split backtest. Train on older commits, test on the newest ones.
// A "pair" is (f,g): g changed in the same commit as f. It is "static-visible" if g is within 8 import hops of f in either direction.
import {scan} from '../src/importer.mjs';import {history,pairs} from '../src/cochange.mjs';import fs from 'node:fs';
const [,,dir,K0='60',T0='10']=process.argv;const K=+K0,TOP=+T0;
const g=scan(dir);const h=history(fs.realpathSync(dir),g.files);
const ok=h.filter(c=>c.files.length>=2&&c.files.length<=30);
const test=ok.slice(0,K),train=h.slice(h.indexOf(test.at(-1))+1);
const fw=new Map(),bw=new Map();for(const e of g.edges){(fw.get(e.from)||fw.set(e.from,[]).get(e.from)).push(e.to);(bw.get(e.to)||bw.set(e.to,[]).get(e.to)).push(e.from)}
const bfs=(s,adj)=>{const d=new Set([s]);let fr=[s];for(let i=0;i<8;i++){const n=[];for(const x of fr)for(const y of adj.get(x)||[])if(!d.has(y)){d.add(y);n.push(y)}fr=n}d.delete(s);return d};
const cache=new Map();const linked=f=>{if(!cache.has(f))cache.set(f,new Set([...bfs(f,fw),...bfs(f,bw)]));return cache.get(f)};
const co=new Map();for(const p of pairs(train,{minCount:1})){(co.get(p.a)||co.set(p.a,[]).get(p.a)).push([p.b,p.count]);(co.get(p.b)||co.set(p.b,[]).get(p.b)).push([p.a,p.count])}
for(const l of co.values())l.sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0]));
let total=0,blind=0,hit=0,listN=0,lists=0,withHist=0;const N=g.files.length;
for(const c of test)for(const f of c.files){const top=(co.get(f)||[]).slice(0,TOP).map(x=>x[0]);const vis=linked(f);const hidden=c.files.filter(x=>x!==f&&!vis.has(x));total+=c.files.length-1;blind+=hidden.length;if(top.length){withHist++;listN+=top.length;lists++}hit+=hidden.filter(x=>top.includes(x)).length}
const avg=lists?listN/lists:0;
console.log(JSON.stringify({repo:dir.split('/').pop(),files:N,trainCommits:train.length,testCommits:test.length,pairsTested:total,staticBlindPairs:blind,blindShare:+(blind/total).toFixed(3),blindRecoveredByCochangeTop:TOP,recovered:hit,recall:+(hit/Math.max(blind,1)).toFixed(3),avgListSize:+avg.toFixed(1),randomBaselineRecall:+(avg/N).toFixed(3),fileCommitSlotsWithHistory:withHist}));

// Rule mode: list only static-invisible partners with count>=3 and confidence>=theta (share of f's training commits that also touched g).
const fc=new Map();for(const c of train)if(c.files.length<=30)for(const f of c.files)fc.set(f,(fc.get(f)||0)+1);
for(const theta of [0.2,0.3,0.5]){let slots=0,listed=0,right=0,blindTot=0,caught=0;
 for(const c of test)for(const f of c.files){const vis=linked(f);const R=(co.get(f)||[]).filter(([x,n])=>n>=3&&n/(fc.get(f)||1)>=theta&&!vis.has(x)&&x!==f).map(x=>x[0]);slots++;listed+=R.length;right+=R.filter(x=>c.files.includes(x)).length;const hid=c.files.filter(x=>x!==f&&!vis.has(x));blindTot+=hid.length;caught+=hid.filter(x=>R.includes(x)).length}
 console.log(JSON.stringify({theta,listedPerChange:+(listed/slots).toFixed(2),precision:+(right/Math.max(listed,1)).toFixed(3),recallOfBlind:+(caught/Math.max(blindTot,1)).toFixed(3)}))}

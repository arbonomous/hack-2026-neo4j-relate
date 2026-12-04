import {renderBlast} from './blast.js';
import init,{RelateDb} from '@relate/relate-wasm';
import wasmUrl from '@relate/relate-wasm/relate_bg.wasm?url';
import './style.css';
import {parseDiff} from '../src/diff.mjs';
import {riskSummary,prComment,agentPrompt,fullBrief} from '../src/report.mjs';
import {analyze,extensions,excluded} from '../src/core.mjs';

await init({module_or_path:wasmUrl});
const db=new RelateDb();
let snapshot=null,changed=[],runtimeOnly=false,result=null;
const $=s=>document.querySelector(s);
const query=(q,p={})=>{const r=JSON.parse(db.execute(q,JSON.stringify(p)));if(r.error)throw Error(r.error);return r.rows};
const select=$('select:not(#sample)');
const MAX_TARGETS=50;
const cypherUp='MATCH p=shortestPath((x:File {path:$path})-[:IMPORTS*1..8]->(f:File)) WHERE f.path<>$path RETURN DISTINCT f.path AS file';
const cypherDirect='MATCH (x:File {path:$path})-[:IMPORTS]->(y:File) RETURN DISTINCT y.path AS file';
const cypherCo='MATCH (x:File {path:$path})-[c:COCHANGES]-(f:File) RETURN f.path AS file, c.count AS count, c.commits AS commits ORDER BY count DESC, file LIMIT 60';
const cypher='MATCH p=shortestPath((f:File)-[:IMPORTS*1..8]->(x:File {path:$path})) WHERE f.path<>$path RETURN f.path AS file, f.test AS test, nodes(p) AS nodes, relationships(p) AS evidence, length(p) AS hops ORDER BY hops, file LIMIT 2001';
const status=t=>{$('#status').textContent=t};

function load(g,{keep=false}={}){
  if(!['reachline/v1','scope-ledger/v1'].includes(g.schema)||!Array.isArray(g.files)||!Array.isArray(g.edges)||!g.files.length||g.files.length>2000||g.edges.length>10000)throw Error('Unsupported, empty or oversized graph (needs a reachline/v1 snapshot with 1-2000 files, 10000 edges max)');
  db.reset();
  for(const f of g.files)query('CREATE (:File {path:$path, hash:$hash, test:$test})',f);
  for(const e of g.edges.filter(e=>!(runtimeOnly&&e.typeOnly)))query('MATCH (a:File {path:$from}),(b:File {path:$to}) CREATE (a)-[:IMPORTS {line:$line, kind:$kind, sourceHash:$sourceHash}]->(b)',e);
  for(const c of (g.cochange||[]).slice(0,20000))query('MATCH (a:File {path:$a}),(b:File {path:$b}) CREATE (a)-[:COCHANGES {count:$count, commits:$commits}]->(b)',{a:c.a,b:c.b,count:c.count,commits:c.commits.join(',')});
  snapshot=g;window.__snapshot=g;
  select.replaceChildren(...g.files.filter(f=>!f.test).map(f=>{const o=document.createElement('option');o.textContent=f.path;return o}));
  if(!keep){changed=[];$('#diff').value='';const def=g.files.find(f=>f.path==='src/money.ts');changed=[def?def.path:(g.files.find(f=>!f.test)||g.files[0]||{}).path].filter(Boolean)}
  if(changed.length===1&&[...select.options].some(o=>o.textContent===changed[0]))select.value=changed[0];
  run();
}

function run(){
  const inGraph=new Set(snapshot.files.map(f=>f.path));
  const paths=[...new Set(changed)];
  const mapped=paths.filter(p=>inGraph.has(p)).slice(0,MAX_TARGETS);
  const unmapped=paths.filter(p=>!inGraph.has(p));
  const capped=paths.filter(p=>inGraph.has(p)).length>MAX_TARGETS;
  const changedSet=new Set(mapped);
  const byFile=new Map();let truncated=false,cycle=false;const upstream=new Set();const partnerMap=new Map();
  for(const path of mapped){
    const rows=query(cypher,{path});if(rows.length>2000)truncated=true;
    for(const r of rows.slice(0,2000)){if(changedSet.has(r.file))continue;const prev=byFile.get(r.file);if(!prev||r.hops<prev.hops)byFile.set(r.file,{...r,target:path})}
    {const reach=new Set(rows.slice(0,2000).map(r=>r.file));if(query(cypherDirect,{path}).some(r=>r.file===path||reach.has(r.file)))cycle=true}
    for(const r of query(cypherUp,{path}))upstream.add(r.file);
    for(const r of query(cypherCo,{path})){const o=partnerMap.get(r.file);if(!o||r.count>o.count)partnerMap.set(r.file,{...r,target:path})}
  }
  const all=[...byFile.values()].sort((a,b)=>a.hops-b.hops||a.file.localeCompare(b.file));
  const impacted=all.filter(r=>!r.test),tests=all.filter(r=>r.test);
  const hidden=[...partnerMap.values()].filter(r=>!changedSet.has(r.file)&&!byFile.has(r.file)&&!upstream.has(r.file)).sort((a,b)=>b.count-a.count||a.file.localeCompare(b.file)).slice(0,8);
  const gapsList=snapshot.unknown.filter(u=>u.kind!=='external-package'&&u.kind!=='non-code-target');
  const extN=snapshot.unknown.filter(u=>u.kind==='external-package').length,nonCodeN=snapshot.unknown.filter(u=>u.kind==='non-code-target').length;
  const affected=new Set([...changedSet,...all.map(r=>r.file)]);
  const blind=gapsList.filter(u=>affected.has(u.file)).length;
  const prodTotal=snapshot.files.filter(f=>!f.test).length;
  result={changed:mapped,unmapped,capped,impacted,tests,hidden,rows:all,truncated,cycle,blind,gapsTotal:gapsList.length,prodTotal,hasHistory:!!snapshot.cochange,unknown:snapshot.unknown,snapshotId:snapshot.id,runtimeOnly,path:mapped[0]};
  result.risk=riskSummary(result);

  // render
  const risk=$('#risk');risk.textContent=result.risk.text;risk.dataset.level=result.risk.level;risk.hidden=false;
  const chips=$('#changed');chips.replaceChildren();
  for(const p of mapped){const c=document.createElement('code');c.textContent=p;chips.append(c)}
  for(const p of unmapped){const c=document.createElement('code');c.className='miss';c.textContent=p+' (not in graph)';chips.append(c)}
  if(!paths.length)chips.textContent='No changed files yet. Paste a diff or choose a file.';
  $('#impacted').textContent=impacted.length;$('#tests').textContent=tests.length;$('#gaps').textContent=gapsList.length;
  const list=$('#results');list.replaceChildren();
  for(const r of impacted){const li=document.createElement('li'),code=document.createElement('code'),span=document.createElement('span');code.textContent=r.file;span.textContent=r.hops===1?'Direct import':r.hops+' hops';li.append(code,span);list.append(li)}
  if(!impacted.length)list.textContent=mapped.length?'No downstream imports found within eight hops. Not a safety verdict.':'Nothing in the graph matches the changed files.';
  $('#testlist').textContent=tests.map(t=>t.file).join(' · ')||'No reachable test imports in this snapshot';
  $('#cypher').textContent=cypher+'\n\n'+cypherUp+'\n\n'+cypherDirect;
  const notes=[];
  if(unmapped.length)notes.push(unmapped.length+' changed file(s) are not in the graph (config, docs, assets, new files, excluded folders, or a graph from a different commit). Their effects are unknown.');
  if(capped)notes.push('Only the first '+MAX_TARGETS+' changed files were analyzed.');
  if(truncated)notes.push('Result truncated at 2000 files.');
  if(cycle)notes.push('Import cycle: a changed file can reach itself through its own dependents.');
  $('#notice').textContent=notes.join(' ');
  status('Relate 1.4.0 · snapshot '+String(snapshot.id).slice(0,12));
  $('#unknown').textContent=((extN?extN+' external package imports are outside the repo and not analyzed.\n':'')+(nonCodeN?nonCodeN+' imports resolve to declaration or asset files (.d.ts, .css) that are not graph nodes.\n':'')+gapsList.map(u=>`${u.file}:${u.line||'?'} ${u.kind}`).join('\n'))||'No unresolved repo imports detected in this scope';
  $('#hidden').textContent=snapshot.cochange?(hidden.length?hidden.map(h=>`${h.file}  changed together ${h.count}x (e.g. ${h.commits.split(',')[0]})`).join('\n'):'No history-only partners for the changed files.'):'No git history in this snapshot. Run the importer with --git to add it.';
  $('#evidence').textContent=all.slice(0,8).map(r=>r.nodes.map((n,i)=>n.properties.path+(i<r.evidence.length?' :'+r.evidence[i].properties.line+' → ':'')).join('')).join('\n');
  renderBlast($('.graph'),result);
  window.__result=result;
}

// 1. paste a diff
function applyDiff(){
  const text=$('#diff').value;const d=parseDiff(text);
  if(!d.files.length){changed=[];run();status(text.trim()?'No changed files found in that text. Paste output of `git diff`.':'Paste a git diff first.');return}
  changed=d.files.flatMap(f=>f.oldPath&&f.oldPath!==f.path?[f.path,f.oldPath]:[f.path]);
  run();status(d.files.length+' changed file(s) read from the diff · snapshot '+String(snapshot.id).slice(0,12));
}
$('#analyzeDiff').onclick=applyDiff;
$('#diff').addEventListener('keydown',e=>{if((e.metaKey||e.ctrlKey)&&e.key==='Enter')applyDiff()});

select.onchange=()=>{changed=[select.value];$('#diff').value='';run()};
$('#runtime').onchange=e=>{runtimeOnly=e.target.checked;load(snapshot,{keep:true})};

// 2. analyze a project folder in the browser
const sha=async text=>{const b=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(text));return [...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,'0')).join('')};
async function analyzeFolder(fileList){
  const LIM={maxFiles:2000,maxBytes:1000000,maxTotal:20000000};
  const all=[...fileList].map(f=>({f,rel:(f.webkitRelativePath||f.name).split('/').slice(1).join('/')})).filter(x=>x.rel);
  const keep=all.filter(x=>!x.rel.split('/').some(s=>excluded.has(s)||s.startsWith('.')));
  const filePaths=new Set(keep.map(x=>x.rel)),dirPaths=new Set();for(const p of filePaths){const parts=p.split('/');for(let i=1;i<parts.length;i++)dirPaths.add(parts.slice(0,i).join('/'))}
  const code=keep.filter(x=>extensions.some(e=>x.rel.endsWith(e))&&!x.rel.endsWith('.d.ts')).sort((a,b)=>a.rel.localeCompare(b.rel));
  const unknown=[],sources=new Map(),hashes=new Map();let bytes=0;
  for(const x of code){
    if(x.f.size>LIM.maxBytes){unknown.push({file:x.rel,kind:'oversize-skipped'});continue}
    if(sources.size>=LIM.maxFiles||bytes+x.f.size>LIM.maxTotal)throw Error('Folder is over the limit ('+LIM.maxFiles+' code files or 20 MB). Use a smaller folder or the command-line importer.');
    const text=await x.f.text();bytes+=x.f.size;sources.set(x.rel,text);hashes.set(x.rel,await sha(text));
    if(sources.size%100===0)status('Reading files… '+sources.size);
  }
  if(!sources.size)throw Error('No TypeScript or JavaScript files found in that folder.');
  status('Parsing '+sources.size+' files with the TypeScript compiler…');
  const ts=(await import('typescript')).default||(await import('typescript'));
  const readText=async rel=>{const x=keep.find(k=>k.rel===rel);return x?await x.f.text():null};
  const tsconfigs={},packageJsons={};for(const x of keep){const n=x.rel.split('/').at(-1);if((n==='tsconfig.json'||n==='package.json')&&x.f.size<500000)(n==='tsconfig.json'?tsconfigs:packageJsons)[x.rel]=await x.f.text()}
  const snap=analyze({ts,sources,hashes,tsconfigs,packageJsons,exists:r=>filePaths.has(r)||dirPaths.has(r),isFile:r=>filePaths.has(r),unknown,limits:LIM});
  snap.id=await sha(JSON.stringify(snap));
  snap.history=null;
  return snap;
}
const pick=$('#folder');
$('#pickFolder').onclick=()=>pick.click();
pick.onchange=async e=>{
  try{
    if(!e.target.files.length)return;
    status('Reading folder locally. Nothing is uploaded.');
    const snap=await analyzeFolder(e.target.files);
    $('#sample').value='';
    load(snap);
    status('Analyzed '+snap.files.length+' files in your browser · snapshot '+snap.id.slice(0,12));
  }catch(err){status('Folder analysis failed: '+err.message)}
  finally{pick.value=''}
};

// 3. exports
function download(name,text){const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([text],{type:'text/markdown'}));a.download=name;a.click();URL.revokeObjectURL(a.href)}
async function copy(kind,text){
  try{await navigator.clipboard.writeText(text);status('Copied '+kind+' to the clipboard.')}
  catch{download('reachline-'+kind.replace(/\s+/g,'-')+'.md',text);status('Clipboard blocked. Downloaded '+kind+' instead.')}
}
const ctx=()=>({...result,runtimeOnly,snapshotId:snapshot.id,unknownRows:snapshot.unknown});
$('#copyPr').onclick=()=>copy('PR comment',prComment(ctx()));
$('#copyAgent').onclick=()=>copy('agent prompt',agentPrompt(ctx()));
$('#export').onclick=()=>download('reachline-brief.md',fullBrief(ctx()));

$('#sample').onchange=async e=>{try{const v=e.target.value;if(!v)return;const r=await fetch('/samples/'+v+'.json');if(!r.ok)throw Error('sample not found');load(await r.json())}catch(err){status('Sample failed: '+err.message)}};
$('#file').onchange=async e=>{try{const f=e.target.files[0];if(!f)return;if(f.size>10000000)throw Error('Graph exceeds 10MB limit');load(JSON.parse(await f.text()))}catch(err){status('Import refused: '+err.message)}};
load(await(await fetch('/graph.json')).json());window.__ready=true;

// Turns an analysis result into a one-line risk summary and shareable markdown.
const plural=(n,w,p=w+'s')=>`${n} ${n===1?w:p}`;
export function riskSummary(r){
  const M=r.changed.length,R=r.impacted.length,T=r.tests.length,U=r.unmapped.length;
  if(!M)return {level:'none',blind:true,text:`No changed file matches the graph, so no reach was computed.${U?` ${plural(U,'changed file')} not in the graph.`:''}`};
  const pct=r.prodTotal?R/r.prodTotal:0;
  const level=(R>=25||pct>=0.25)?'wide':(R>=5||pct>=0.08)?'moderate':'narrow';
  const label={wide:'Wide',moderate:'Moderate',narrow:'Narrow'}[level];
  const parts=[];
  if(r.blind)parts.push(`${plural(r.blind,'unresolved import')} in the affected files`);
  if(U)parts.push(`${plural(U,'changed file')} not in the graph`);
  if(r.cycle)parts.push('an import cycle');
  if(r.hasHistory&&r.hidden.length)parts.push(`${plural(r.hidden.length,'history-only partner')}`);
  let t=`${label} reach: ${plural(M,'changed file')} reach${M===1?'es':''} ${plural(R,'file')} and ${plural(T,'test')} through static imports.`;
  if(!T)t+=' No test imports reach it.';
  t+=parts.length?` There may be more: ${parts.join(', ')}.`:' No unresolved imports found in the affected files.';
  t+=' Static evidence only.';
  return {level,blind:parts.length>0,text:t};
}
const cap=(arr,n)=>arr.length>n?[...arr.slice(0,n),`... and ${arr.length-n} more`]:arr;
const bullets=a=>a.length?a.map(x=>'- '+x).join('\n'):'- none';
const scope=r=>r.runtimeOnly?'runtime imports only (type-only imports excluded)':'all static imports including type-only';
const gaps=r=>(r.unknownRows||r.unknown||[]).filter(u=>u.kind!=='external-package'&&u.kind!=='non-code-target');
const affectedGaps=r=>{const a=new Set([...r.changed,...r.rows.map(x=>x.file)]);return gaps(r).filter(u=>a.has(u.file))};
const foot=r=>`_Static import reachability from graph ${String(r.snapshotId).slice(0,12)}, ${scope(r)}. No tests were run. A reachable test is not proof of coverage, and unresolved imports mean the real reach can be larger._`;
export function prComment(r){
  const direct=r.impacted.filter(x=>x.hops===1);
  const ag=affectedGaps(r);
  return `### Reachline: ${r.risk.text}

**Changed (${r.changed.length}${r.unmapped.length?`, plus ${r.unmapped.length} not in graph`:''})**
${bullets(cap([...r.changed.map(p=>'\`'+p+'\`'),...r.unmapped.map(p=>'\`'+p+'\` (not in graph, effect unknown)')],20))}

<details><summary>Files that import them (${r.impacted.length})</summary>

${bullets(cap(r.impacted.map(x=>`\`${x.file}\`${x.hops===1?' (direct, line '+x.evidence[0].properties.line+')':' ('+x.hops+' hops)'}`),40))}

</details>

<details><summary>Tests that import-reach the change (${r.tests.length})</summary>

${bullets(cap(r.tests.map(x=>'`'+x.file+'`'),30))}

</details>
${ag.length?`\n<details><summary>Blind spots in the affected files (${ag.length})</summary>\n\n${bullets(cap(ag.map(u=>`\`${u.file}:${u.line||'?'}\` ${u.kind}${u.specifier?' `'+u.specifier+'`':''}`),20))}\n\n</details>\n`:''}${r.hasHistory&&r.hidden.length?`\n<details><summary>Changed together in history, no import path (advisory, ${r.hidden.length})</summary>\n\n${bullets(r.hidden.map(h=>`\`${h.file}\` (${h.count} commits)`))}\n\n</details>\n`:''}
${foot(r)}${direct.length?'':''}
`;
}
export function agentPrompt(r){
  const direct=r.impacted.filter(x=>x.hops===1);
  const ag=affectedGaps(r);
  return `You are changing: ${r.changed.length?r.changed.join(', '):'(no file matched the dependency graph)'}.
${r.unmapped.length?`These changed files are not in the dependency graph, so their effects are unknown: ${r.unmapped.join(', ')}.\n`:''}
Reachline summary: ${r.risk.text}

Before you finish:
1. Check the direct importers and make sure each still compiles and behaves the same:
${bullets(cap(direct.map(x=>`${x.file}:${x.evidence[0].properties.line}`),30))}
2. ${r.tests.length?`Run or inspect these tests, which import-reach the change:\n${bullets(cap(r.tests.map(x=>x.file),30))}`:'No test imports reach this change. Do not assume it is covered; add or run a test that exercises it.'}
${ag.length?`3. Treat these as unknown, not safe:\n${bullets(cap(ag.map(u=>`${u.file}:${u.line||'?'} ${u.kind}${u.specifier?' '+u.specifier:''}`),20))}\n`:'3. No unresolved imports were found in the affected files, but external packages and runtime wiring are not analyzed.\n'}${r.hasHistory&&r.hidden.length?`4. These files changed together with yours in git history but have no import path. Check them if the change touches shared behavior:\n${bullets(r.hidden.map(h=>`${h.file} (${h.count} commits)`))}\n`:''}
Limits: static imports only (${scope(r)}). Passing tests do not prove the change is safe, and a missing path does not prove independence. Graph ${String(r.snapshotId).slice(0,12)}.
`;
}
export function fullBrief(r){
  return `# Reachline review brief

${r.risk.text}

Snapshot: ${r.snapshotId}
Changed: ${r.changed.join(', ')||'(none matched)'}
${r.unmapped.length?`Not in graph: ${r.unmapped.join(', ')}\n`:''}Edge scope: ${scope(r)}
${r.cycle?'Import cycle detected through a changed file.\n':''}${r.truncated?'Result truncated at 2000 files.\n':''}
Static import reachability only. No tests executed. No safety verdict.

## Review candidates
${r.impacted.map(f=>'- '+f.file+(f.hops===1?' (direct)':' ('+f.hops+' hops)')).join('\n')||'- none'}

## Reachable test imports
${r.tests.map(f=>'- '+f.file).join('\n')||'- none'}

## Changed together in history, no static import path (advisory)
${r.hidden&&r.hidden.length?r.hidden.map(h=>'- '+h.file+' ('+h.count+' commits)').join('\n'):'None found or no git history in snapshot'}

## Unresolved evidence
${JSON.stringify(r.unknownRows||r.unknown,null,2)}

## Path evidence from Relate (shortest path per file)
${JSON.stringify(r.rows,null,2)}
`;
}

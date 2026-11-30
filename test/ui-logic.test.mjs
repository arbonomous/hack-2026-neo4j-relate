import{test}from'node:test';import assert from'node:assert/strict';
import{parseDiff}from'../src/diff.mjs';import{riskSummary,prComment,agentPrompt}from'../src/report.mjs';
test('diff parser: modified, renamed with spaces, deleted, added, quoted unicode, plain unified',()=>{
 const d=`diff --git a/src/a.ts b/src/a.ts\n--- a/src/a.ts\n+++ b/src/a.ts\n@@\n-x\n+y\ndiff --git a/old name.ts b/new name.ts\nrename from old name.ts\nrename to new name.ts\ndiff --git a/gone.ts b/gone.ts\ndeleted file mode 100644\n--- a/gone.ts\n+++ /dev/null\ndiff --git a/n.ts b/n.ts\nnew file mode 100644\n--- /dev/null\n+++ b/n.ts\ndiff --git "a/caf\\303\\251.ts" "b/caf\\303\\251.ts"\n--- "a/caf\\303\\251.ts"\n+++ "b/caf\\303\\251.ts"\n`;
 const f=parseDiff(d).files;assert.deepEqual(f.map(x=>x.path),['src/a.ts','new name.ts','gone.ts','n.ts','café.ts']);assert.equal(f[1].oldPath,'old name.ts');assert.equal(f[2].status,'deleted');assert.equal(f[3].status,'added');
 assert.deepEqual(parseDiff('--- a/x.ts\t2020\n+++ b/x.ts\t2020\n@@\n--- a/y.ts\n+++ b/y.ts\n').files.map(x=>x.path),['x.ts','y.ts']);
 assert.deepEqual(parseDiff('hello world').files,[]);assert.deepEqual(parseDiff('').files,[]);
});
const base=(o={})=>({changed:['a.ts'],unmapped:[],impacted:[],tests:[],hidden:[],rows:[],cycle:false,blind:0,prodTotal:100,hasHistory:false,runtimeOnly:false,snapshotId:'abcdef0123456789',unknown:[],...o});
test('risk summary is derived from facts and always states its limits',()=>{
 assert.equal(riskSummary(base({changed:[]})).level,'none');
 const narrow=riskSummary(base());assert.equal(narrow.level,'narrow');assert.match(narrow.text,/No test imports reach it/);assert.match(narrow.text,/Static evidence only/);
 const imp=n=>Array.from({length:n},(_,i)=>({file:'f'+i+'.ts',hops:1,evidence:[{properties:{line:1}}]}));
 assert.equal(riskSummary(base({impacted:imp(5)})).level,'moderate');assert.equal(riskSummary(base({impacted:imp(25)})).level,'wide');
 const blind=riskSummary(base({unmapped:['package.json'],blind:2,cycle:true}));assert.equal(blind.blind,true);assert.match(blind.text,/There may be more/);assert.match(blind.text,/2 unresolved imports/);assert.match(blind.text,/1 changed file not in the graph/);
});
test('PR comment and agent prompt carry limits and never claim safety',()=>{
 const r=base({impacted:[{file:'b.ts',hops:1,evidence:[{properties:{line:7}}]}],tests:[{file:'t.test.ts',hops:2}],rows:[{file:'b.ts'}]});r.risk=riskSummary(r);
 const pr=prComment(r),ag=agentPrompt(r);assert.match(pr,/b\.ts.*line 7/);assert.match(pr,/No tests were run/);assert.match(pr,/not proof of coverage/);assert.match(ag,/b\.ts:7/);assert.match(ag,/do not prove the change is safe/);assert.doesNotMatch(pr+ag,/\bsafe to merge\b/i);
});

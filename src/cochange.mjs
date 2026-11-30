import {execFileSync} from 'node:child_process';
// Reads commit history with `git log` only (no hooks, no code execution) and counts file pairs that changed together.
export function history(root,files,{maxCommitFiles=30,limit=2000}={}){
 const known=new Set(files.map(f=>f.path));
 let out;try{out=execFileSync('git',['-C',root,'-c','core.pager=cat','log','--no-merges','--name-only','--format=%x1e%h%x09%ct',`--max-count=${limit}`],{encoding:'utf8',maxBuffer:64*1024*1024,stdio:['ignore','pipe','ignore']})}catch{return null}
 const commits=[];
 for(const block of out.split('\x1e').slice(1)){const lines=block.split('\n').filter(Boolean);const [hash,ts]=lines[0].split('\t');const fs=[...new Set(lines.slice(1).filter(p=>known.has(p)))];commits.push({hash,ts:Number(ts),files:fs})}
 return commits; // newest first
}
export function pairs(commits,{maxCommitFiles=30,minCount=2}={}){
 const m=new Map();
 for(const c of commits){if(c.files.length<2||c.files.length>maxCommitFiles)continue;const f=[...c.files].sort();for(let i=0;i<f.length;i++)for(let j=i+1;j<f.length;j++){const k=f[i]+'\0'+f[j];const e=m.get(k)||{a:f[i],b:f[j],count:0,commits:[]};e.count++;if(e.commits.length<3)e.commits.push(c.hash);m.set(k,e)}}
 return [...m.values()].filter(e=>e.count>=minCount).sort((x,y)=>y.count-x.count||x.a.localeCompare(y.a)||x.b.localeCompare(y.b));
}

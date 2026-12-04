import ts from 'typescript';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {analyze,extensions,excluded} from './core.mjs';
const hash=v=>crypto.createHash('sha256').update(v).digest('hex');
export function scan(root,{maxFiles=2000,maxBytes=1000000,maxTotal=20000000}={}){
 root=fs.realpathSync(root);const unknown=[],sources=new Map(),hashes=new Map(),tsconfigs={},packageJsons={};let bytes=0;
 function walk(dir){for(const ent of fs.readdirSync(dir,{withFileTypes:true}).sort((a,b)=>a.name.localeCompare(b.name))){const abs=path.join(dir,ent.name),rel=path.relative(root,abs).split(path.sep).join('/');if(ent.isSymbolicLink()){unknown.push({file:rel,kind:'symlink-skipped'});continue}if(excluded.has(ent.name)||ent.name.startsWith('.'))continue;if(ent.isDirectory())walk(abs);else if(ent.isFile()&&(ent.name==='tsconfig.json'||ent.name==='package.json')){try{const t=fs.readFileSync(abs,'utf8');if(t.length<500000)(ent.name==='tsconfig.json'?tsconfigs:packageJsons)[rel]=t}catch{}}if(ent.isDirectory()){}else if(ent.isFile()&&extensions.includes(path.extname(ent.name))&&!ent.name.endsWith('.d.ts')){const size=fs.statSync(abs).size;if(size>maxBytes){unknown.push({file:rel,kind:'oversize-skipped'});continue}if(sources.size>=maxFiles||bytes+size>maxTotal)throw Error('Import resource limit exceeded');const text=fs.readFileSync(abs,'utf8');bytes+=size;sources.set(rel,text);hashes.set(rel,hash(text))}}}
 walk(root);
 const read=f=>{try{return fs.readFileSync(path.join(root,f),'utf8')}catch{return null}};
 const snapshot=analyze({ts,sources,hashes,tsconfigs,packageJsons,exists:r=>fs.existsSync(path.join(root,r)),isFile:r=>{try{return fs.statSync(path.join(root,r)).isFile()}catch{return false}},unknown,limits:{maxFiles,maxBytes,maxTotal}});
 snapshot.id=hash(JSON.stringify(snapshot));return snapshot;
}
if(process.argv[1]&&path.resolve(process.argv[1])===new URL(import.meta.url).pathname){if(!process.argv[2])throw Error('Usage: node src/importer.mjs DIRECTORY OUTPUT.json [--git]');const out=process.argv[3];if(!out)throw Error('Explicit output path required');const snap=scan(process.argv[2]);if(!snap.files.length){console.error('No .ts/.tsx/.js/.jsx/.mjs/.cjs files found under '+process.argv[2]+' (node_modules, dist, build and dot-folders are skipped). Nothing written.');process.exit(1)}if(process.argv.includes('--git')){const {history,pairs}=await import('./cochange.mjs');const h=history(fs.realpathSync(process.argv[2]),snap.files);if(h){snap.cochange=pairs(h);snap.history={commits:h.length,scope:'git log --no-merges, commits touching 2-30 scanned files, pairs seen at least twice'};snap.id=hash(JSON.stringify({...snap,id:undefined}))}else snap.history=null}fs.writeFileSync(out,JSON.stringify(snap,null,2)+'\n',{flag:'wx'});console.log('Created local graph snapshot. Review paths/import specifiers before sharing. No file bodies included.');}

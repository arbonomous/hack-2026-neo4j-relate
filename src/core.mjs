// Environment-independent analysis core. Runs in Node and in the browser.
// Callers provide the TypeScript module, file texts, their hashes, and file/dir existence checks.
export const extensions=['.ts','.tsx','.mts','.cts','.js','.jsx','.mjs','.cjs'];
export const excluded=new Set(['node_modules','.git','dist','build','coverage','.next','.cache','vendor']);
export const isTestPath=rel=>/(^|\/)(__tests__|tests?)\/|\.(test|spec)\.[cm]?[jt]sx?$/.test(rel);
export function normalize(p){const out=[];let up=0;for(const s of p.split('/')){if(!s||s==='.')continue;if(s==='..'){if(out.length)out.pop();else up++}else out.push(s)}const parts=[...Array(up).fill('..'),...out];return parts.length?parts.join('/'):'.'}
export const join=(...a)=>normalize(a.filter(x=>x!==''&&x!=null).join('/'));
export const dirname=p=>{const i=p.lastIndexOf('/');return i<0?'.':p.slice(0,i)||'/'};
const escapes=n=>n==='..'||n.startsWith('../')||n.startsWith('/');
export function analyze({ts,sources:srcIn,hashes,tsconfigText=null,packageJsonText=null,tsconfigs=null,packageJsons=null,exists=()=>false,isFile=()=>false,unknown=[],limits={}}){
 let sources=srcIn;const order=[...sources.keys()].sort((a,b)=>a<b?-1:a>b?1:0);sources=new Map(order.map(k=>[k,sources.get(k)]));
 const files=[...sources.keys()].map(p=>({path:p,hash:hashes.get(p),test:isTestPath(p)}));const known=new Set(sources.keys());const edges=[];
 const tsMap={...(tsconfigs||{})};if(tsconfigText&&!tsMap['tsconfig.json'])tsMap['tsconfig.json']=tsconfigText;
 const cfgs=[];
 for(const [p,text] of Object.entries(tsMap)){const d=dirname(p)==='.'?'':dirname(p);let cfg;try{cfg=ts.parseConfigFileTextToJson(p,text)}catch{continue}const co=cfg.config?.compilerOptions||{};const bu=co.baseUrl!==undefined?join(d,co.baseUrl):(co.paths?(d||'.'):null);if(bu===null||escapes(bu))continue;const base=bu==='.'?'':bu;const pm=[];for(const [pat,targets] of Object.entries(co.paths||{})){if(Array.isArray(targets))pm.push({pat,targets})}cfgs.push({dir:d,baseUrl:base,pathMap:pm,pats:pm.map(m=>m.pat)})}
 cfgs.sort((a,b)=>b.dir.length-a.dir.length);
 const cfgFor=file=>cfgs.find(c=>c.dir===''||file.startsWith(c.dir+'/'));
 const pjMap={...(packageJsons||{})};if(packageJsonText&&!pjMap['package.json'])pjMap['package.json']=packageJsonText;
 let selfName=null;const wsPkgs=[];
 for(const [p,text] of Object.entries(pjMap)){let pj;try{pj=JSON.parse(text)}catch{continue}if(!pj||typeof pj.name!=='string')continue;const d=dirname(p)==='.'?'':dirname(p);if(d==='')selfName=pj.name;else wsPkgs.push({name:pj.name,dir:d,pj})}
 wsPkgs.sort((a,b)=>b.name.length-a.name.length);
 const matchPat=(pat,spec)=>{const k=pat.indexOf('*');if(k<0)return spec===pat?null:undefined;const pre=pat.slice(0,k),suf=pat.slice(k+1);if(!spec.startsWith(pre)||!spec.endsWith(suf)||spec.length<pre.length+suf.length)return undefined;return spec.slice(pre.length,spec.length-suf.length)};
 const wsFor=spec=>wsPkgs.find(w=>spec===w.name||spec.startsWith(w.name+'/'));
 const isExternal=(spec,from)=>{if(spec.startsWith('node:'))return true;if(wsFor(spec))return false;const c=cfgFor(from);if(!c)return true;return !c.pats.some(p=>matchPat(p,spec)!==undefined)&&!exists(join(c.baseUrl,spec.split('/')[0]))};
 const targetsFor=(spec,c)=>{const out=[];if(!c)return out;for(const {pat,targets} of c.pathMap){const cap=matchPat(pat,spec);if(cap===undefined)continue;for(const t of targets)out.push(join(c.baseUrl,cap===null?t:t.replace('*',cap)))}return out};
 function nonCode(from,spec){const bases=[];const c=cfgFor(from);if(spec.startsWith('.'))bases.push(join(dirname(from),spec));else if(c){bases.push(join(c.baseUrl,spec));bases.push(...targetsFor(spec,c))}for(const b of bases){const n=normalize(b);if(escapes(n))continue;for(const cand of [n,n+'.d.ts',n+'/index.d.ts'])if(isFile(cand))return true}return false}
 function probe(stem){stem=normalize(stem);if(escapes(stem))return undefined;const c=[stem,...extensions.map(e=>stem+e),...extensions.map(e=>stem+'/index'+e)];if(/\.[cm]?js$/.test(stem))c.push(stem.replace(/\.[cm]?js$/,'.ts'),stem.replace(/\.js$/,'.tsx'));return c.find(p=>known.has(p))}
 const entryStrings=v=>typeof v==='string'?[v]:v&&typeof v==='object'?Object.values(v).flatMap(entryStrings):[];
 function wsResolve(spec){const w=wsFor(spec);if(!w)return undefined;const sub=spec===w.name?'':spec.slice(w.name.length+1);const stems=[];const ex=w.pj.exports;
  const add=e=>{if(typeof e!=='string')return;const base=join(w.dir,e.replace(/\.d\.[cm]?ts$/,''));stems.push(base);stems.push(base.replace(new RegExp('^'+w.dir.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'/(dist|build|lib|out|esm|cjs)/'),w.dir+'/src/'))};
  if(sub){if(ex&&typeof ex==='object')for(const e of entryStrings(ex['./'+sub]))add(e);stems.push(join(w.dir,sub),join(w.dir,'src',sub))}
  else{if(ex!==undefined)for(const e of entryStrings(typeof ex==='object'&&ex&&'.' in ex?ex['.']:ex))add(e);for(const f of ['source','module','main','types'])add(w.pj[f]);stems.push(join(w.dir,'src/index'),join(w.dir,'index'))}
  for(const s of stems){const hit=probe(s);if(hit)return hit}return undefined}
 function resolve(from,spec){if(spec.startsWith('.'))return probe(join(dirname(from),spec));const c=cfgFor(from);if(c){for(const t of targetsFor(spec,c)){const hit=probe(t);if(hit)return hit}const hit=probe(join(c.baseUrl,spec));if(hit)return hit}return wsResolve(spec)}
 for(const [file,text] of sources){const tree=ts.createSourceFile(file,text,ts.ScriptTarget.Latest,true);if(tree.parseDiagnostics.length)unknown.push({file,kind:'parse-errors',count:tree.parseDiagnostics.length});const fh=hashes.get(file);
  function isTypeOnlyDecl(n){if(ts.isImportDeclaration(n)){const c=n.importClause;if(!c)return false;if(c.isTypeOnly)return true;if(c.name)return false;const nb=c.namedBindings;return !!nb&&ts.isNamedImports(nb)&&nb.elements.length>0&&nb.elements.every(e=>e.isTypeOnly)}if(ts.isExportDeclaration(n)){if(n.isTypeOnly)return true;const ec=n.exportClause;return !!ec&&ts.isNamedExports(ec)&&ec.elements.length>0&&ec.elements.every(e=>e.isTypeOnly)}return false}
  function record(node,spec,kind,typeOnly=false){const line=tree.getLineAndCharacterOfPosition(node.getStart(tree)).line+1;if(!spec){unknown.push({file,line,kind:'dynamic-unresolved'});return}const target=resolve(file,spec);if(target)edges.push({from:file,to:target,line,kind,spec,typeOnly,sourceHash:fh});else unknown.push({file,line,kind:nonCode(file,spec)?'non-code-target':spec.startsWith('.')?'local-unresolved':(selfName&&(spec===selfName||spec.startsWith(selfName+'/'))?'self-package':wsFor(spec)?'workspace-unresolved':isExternal(spec,file)?'external-package':'alias-unresolved'),specifier:spec})}
  function visit(n){if((ts.isImportDeclaration(n)||ts.isExportDeclaration(n))&&n.moduleSpecifier&&ts.isStringLiteralLike(n.moduleSpecifier))record(n,n.moduleSpecifier.text,ts.isExportDeclaration(n)?'re-export':n.importClause?.isTypeOnly?'type-import':'import',isTypeOnlyDecl(n));if(ts.isCallExpression(n)&&(n.expression.kind===ts.SyntaxKind.ImportKeyword||(ts.isIdentifier(n.expression)&&n.expression.text==='require'))){record(n,n.arguments.length===1&&ts.isStringLiteralLike(n.arguments[0])?n.arguments[0].text:null,n.expression.kind===ts.SyntaxKind.ImportKeyword?'dynamic-literal':'require')}ts.forEachChild(n,visit)}visit(tree)}
 return {schema:'reachline/v1',files,edges,unknown,limits,scope:'Static imports (relative, nearest-tsconfig baseUrl/paths aliases, workspace package names). No symbol or runtime coverage analysis.',aliases:{tsconfigs:cfgs.length,paths:cfgs.reduce((n,c)=>n+c.pathMap.length,0),workspacePackages:wsPkgs.length}};
}

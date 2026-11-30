// Environment-independent analysis core. Runs in Node and in the browser.
// Callers provide the TypeScript module, file texts, their hashes, and file/dir existence checks.
export const extensions=['.ts','.tsx','.mts','.cts','.js','.jsx','.mjs','.cjs'];
export const excluded=new Set(['node_modules','.git','dist','build','coverage','.next','.cache','vendor']);
export const isTestPath=rel=>/(^|\/)(__tests__|tests?)\/|\.(test|spec)\.[cm]?[jt]sx?$/.test(rel);
export function normalize(p){const out=[];let up=0;for(const s of p.split('/')){if(!s||s==='.')continue;if(s==='..'){if(out.length)out.pop();else up++}else out.push(s)}const parts=[...Array(up).fill('..'),...out];return parts.length?parts.join('/'):'.'}
export const join=(...a)=>normalize(a.filter(x=>x!==''&&x!=null).join('/'));
export const dirname=p=>{const i=p.lastIndexOf('/');return i<0?'.':p.slice(0,i)||'/'};
const escapes=n=>n==='..'||n.startsWith('../')||n.startsWith('/');
export function analyze({ts,sources:srcIn,hashes,tsconfigText=null,packageJsonText=null,exists=()=>false,isFile=()=>false,unknown=[],limits={}}){
 let sources=srcIn;const order=[...sources.keys()].sort((a,b)=>a<b?-1:a>b?1:0);sources=new Map(order.map(k=>[k,sources.get(k)]));
 const files=[...sources.keys()].map(p=>({path:p,hash:hashes.get(p),test:isTestPath(p)}));const known=new Set(sources.keys());const edges=[];
 let baseUrl=null,pathMap=[];
 if(tsconfigText){const cfg=ts.parseConfigFileTextToJson('tsconfig.json',tsconfigText);const co=cfg.config?.compilerOptions||{};const bu=co.baseUrl!==undefined?normalize(co.baseUrl):(co.paths?'.':null);if(bu!==null&&!escapes(bu)){baseUrl=bu==='.'?'':bu;for(const [pat,targets] of Object.entries(co.paths||{})){if(Array.isArray(targets))pathMap.push({pat,targets})}}}
 let selfName=null;try{const pj=JSON.parse(packageJsonText||'null');if(pj&&typeof pj.name==='string')selfName=pj.name}catch{}
 const aliasPats=pathMap.map(m=>m.pat);
 const matchPat=(pat,spec)=>{const k=pat.indexOf('*');if(k<0)return spec===pat?null:undefined;const pre=pat.slice(0,k),suf=pat.slice(k+1);if(!spec.startsWith(pre)||!spec.endsWith(suf)||spec.length<pre.length+suf.length)return undefined;return spec.slice(pre.length,spec.length-suf.length)};
 const isExternal=spec=>{if(spec.startsWith('node:'))return true;return !aliasPats.some(p=>matchPat(p,spec)!==undefined)&&!(baseUrl!==null&&exists(join(baseUrl,spec.split('/')[0])))};
 const targetsFor=(spec)=>{const out=[];for(const {pat,targets} of pathMap){const cap=matchPat(pat,spec);if(cap===undefined)continue;for(const t of targets)out.push(join(baseUrl,cap===null?t:t.replace('*',cap)))}return out};
 function nonCode(from,spec){const bases=[];if(spec.startsWith('.'))bases.push(join(dirname(from),spec));else if(baseUrl!==null){bases.push(join(baseUrl,spec));bases.push(...targetsFor(spec))}for(const b of bases){const n=normalize(b);if(escapes(n))continue;for(const c of [n,n+'.d.ts',n+'/index.d.ts'])if(isFile(c))return true}return false}
 function probe(stem){stem=normalize(stem);if(escapes(stem))return undefined;const c=[stem,...extensions.map(e=>stem+e),...extensions.map(e=>stem+'/index'+e)];if(/\.[cm]?js$/.test(stem))c.push(stem.replace(/\.[cm]?js$/,'.ts'),stem.replace(/\.js$/,'.tsx'));return c.find(p=>known.has(p))}
 function resolve(from,spec){if(spec.startsWith('.'))return probe(join(dirname(from),spec));if(baseUrl===null)return undefined;for(const t of targetsFor(spec)){const hit=probe(t);if(hit)return hit}return probe(join(baseUrl,spec))}
 for(const [file,text] of sources){const tree=ts.createSourceFile(file,text,ts.ScriptTarget.Latest,true);if(tree.parseDiagnostics.length)unknown.push({file,kind:'parse-errors',count:tree.parseDiagnostics.length});const fh=hashes.get(file);
  function isTypeOnlyDecl(n){if(ts.isImportDeclaration(n)){const c=n.importClause;if(!c)return false;if(c.isTypeOnly)return true;if(c.name)return false;const nb=c.namedBindings;return !!nb&&ts.isNamedImports(nb)&&nb.elements.length>0&&nb.elements.every(e=>e.isTypeOnly)}if(ts.isExportDeclaration(n)){if(n.isTypeOnly)return true;const ec=n.exportClause;return !!ec&&ts.isNamedExports(ec)&&ec.elements.length>0&&ec.elements.every(e=>e.isTypeOnly)}return false}
  function record(node,spec,kind,typeOnly=false){const line=tree.getLineAndCharacterOfPosition(node.getStart(tree)).line+1;if(!spec){unknown.push({file,line,kind:'dynamic-unresolved'});return}const target=resolve(file,spec);if(target)edges.push({from:file,to:target,line,kind,spec,typeOnly,sourceHash:fh});else unknown.push({file,line,kind:nonCode(file,spec)?'non-code-target':spec.startsWith('.')?'local-unresolved':(selfName&&(spec===selfName||spec.startsWith(selfName+'/'))?'self-package':isExternal(spec)?'external-package':'alias-unresolved'),specifier:spec})}
  function visit(n){if((ts.isImportDeclaration(n)||ts.isExportDeclaration(n))&&n.moduleSpecifier&&ts.isStringLiteralLike(n.moduleSpecifier))record(n,n.moduleSpecifier.text,ts.isExportDeclaration(n)?'re-export':n.importClause?.isTypeOnly?'type-import':'import',isTypeOnlyDecl(n));if(ts.isCallExpression(n)&&(n.expression.kind===ts.SyntaxKind.ImportKeyword||(ts.isIdentifier(n.expression)&&n.expression.text==='require'))){record(n,n.arguments.length===1&&ts.isStringLiteralLike(n.arguments[0])?n.arguments[0].text:null,n.expression.kind===ts.SyntaxKind.ImportKeyword?'dynamic-literal':'require')}ts.forEachChild(n,visit)}visit(tree)}
 return {schema:'reachline/v1',files,edges,unknown,limits,scope:'Static imports (relative and tsconfig baseUrl/paths aliases). No symbol or runtime coverage analysis.',aliases:{baseUrl,paths:pathMap.length}};
}

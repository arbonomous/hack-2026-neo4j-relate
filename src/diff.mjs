// Reads changed file paths from pasted `git diff` text. Pure text parsing, nothing is executed.
const MAX_CHARS=5_000_000,MAX_FILES=2000;
function unquote(s){s=s.trim();if(!(s.startsWith('"')&&s.endsWith('"')&&s.length>1))return s;s=s.slice(1,-1);const bytes=[];for(let i=0;i<s.length;i++){const c=s[i];if(c==='\\'){const n=s[i+1];if(/[0-7]/.test(n||'')){const m=s.slice(i+1,i+4).match(/^[0-7]{1,3}/)[0];bytes.push(parseInt(m,8));i+=m.length}else{bytes.push({n:10,t:9,'"':34,'\\':92}[n]??n.charCodeAt(0));i++}}else bytes.push(...new TextEncoder().encode(c))}return new TextDecoder().decode(new Uint8Array(bytes))}
const strip=(p,pre)=>{p=unquote(p).replace(/\t.*$/,'');if(p==='/dev/null')return null;return p.startsWith(pre)?p.slice(pre.length):p};
export function parseDiff(text){
  text=String(text||'').slice(0,MAX_CHARS);const lines=text.split(/\r?\n/);const out=[];let cur=null;
  const flush=()=>{if(cur){const path=cur.newPath||cur.oldPath;if(path)out.push({path:cur.deleted?(cur.oldPath||path):path,oldPath:cur.oldPath&&cur.newPath&&cur.oldPath!==cur.newPath?cur.oldPath:undefined,status:cur.deleted?'deleted':cur.added?'added':cur.renamed?'renamed':'modified'});cur=null}};
  for(const line of lines){
    if(line.startsWith('diff --git ')){flush();cur={};const body=line.slice(11);
      if(body.startsWith('a/')){let found=false;for(let i=body.indexOf(' b/');i>=0;i=body.indexOf(' b/',i+1)){const l=body.slice(2,i),r=body.slice(i+3);if(l===r){cur.oldPath=l;cur.newPath=r;found=true;break}}if(!found){const i=body.indexOf(' b/');if(i>0){cur.oldPath=body.slice(2,i);cur.newPath=body.slice(i+3)}}}
      else{const m=body.match(/^(".*?"|\S+) (".*"|\S+)$/);if(m){cur.oldPath=strip(m[1],'a/');cur.newPath=strip(m[2],'b/')}}
      continue}
    if(cur&&cur.plain&&cur.newPath&&line.startsWith('--- ')){flush();cur={oldPath:strip(line.slice(4),'a/'),plain:true};continue}
    if(cur){
      if(line.startsWith('rename from ')){cur.oldPath=unquote(line.slice(12));cur.renamed=true}
      else if(line.startsWith('rename to ')){cur.newPath=unquote(line.slice(10));cur.renamed=true}
      else if(line.startsWith('deleted file mode'))cur.deleted=true;
      else if(line.startsWith('new file mode'))cur.added=true;
      else if(line.startsWith('--- ')){const p=strip(line.slice(4),'a/');if(p)cur.oldPath=p}
      else if(line.startsWith('+++ ')){const p=strip(line.slice(4),'b/');if(p)cur.newPath=p;else cur.deleted=true}
      continue}
    // plain unified diff without git headers
    if(line.startsWith('--- ')){flush();cur={oldPath:strip(line.slice(4),'a/')};cur.plain=true;continue}
  }
  flush();
  // a plain diff 'cur' only gets a path from +++ ; handled above because +++ sets newPath while cur exists
  const seen=new Set(),files=[];for(const f of out){const k=f.path+'\0'+(f.oldPath||'');if(!seen.has(k)){seen.add(k);files.push(f)}if(files.length>=MAX_FILES)break}
  return {files};
}

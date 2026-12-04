// Blast-radius map: a radial tree of the shortest import paths Relate returned.
// Pure SVG, no dependencies. Center = changed file(s); ring N = N import hops away.
const NS='http://www.w3.org/2000/svg';
const el=(n,a={},t)=>{const e=document.createElementNS(NS,n);for(const k in a)e.setAttribute(k,a[k]);if(t!=null)e.textContent=t;return e};
const base=p=>p.split('/').at(-1);

export function renderBlast(host,result){
  host.replaceChildren();
  const rows=result.rows||[];
  if(!result.changed.length||!rows.length){host.textContent=result.changed.length?'No downstream imports found within eight hops. Not a safety verdict.':'Nothing in the graph matches the changed files.';return}
  const MAXN=140;
  const shown=rows.slice(0,MAXN);
  const roots=new Set(result.changed);
  const kids=new Map(),info=new Map();
  for(const r of shown){
    const path=r.nodes.map(n=>n.properties.path);
    info.set(r.file,{hops:r.hops,test:!!r.test,path,lines:r.evidence.map(e=>e.properties.line)});
    const parent=path[1];
    if(!kids.has(parent))kids.set(parent,[]);
    kids.get(parent).push(r.file);
  }
  const leaves=new Map();
  const count=f=>{if(leaves.has(f))return leaves.get(f);const k=(kids.get(f)||[]).filter(c=>info.has(c));const n=k.length?k.reduce((s,c)=>s+count(c),0):(info.get(f)?.test?0.3:1);leaves.set(f,n);return n};
  const total=[...roots].reduce((s,r)=>s+((kids.get(r)||[]).reduce((a,c)=>a+count(c),0)||0),0)||1;
  const maxHop=Math.max(...shown.map(r=>r.hops));
  const W=720,H=720,cx=W/2,cy=H/2,step=Math.min(300/maxHop,86),r0=roots.size>1?26:0;
  const pos=new Map();
  [...roots].forEach((r,i)=>{const a=(i/roots.size)*Math.PI*2;pos.set(r,{x:cx+Math.cos(a)*r0,y:cy+Math.sin(a)*r0,hop:0})});
  let cursor=-Math.PI/2;
  const place=(f,a0,a1)=>{
    const i=info.get(f),a=(a0+a1)/2,rad=r0+i.hops*step;
    pos.set(f,{x:cx+Math.cos(a)*rad,y:cy+Math.sin(a)*rad,hop:i.hops});
    let c=a0;const kk=(kids.get(f)||[]).filter(k=>info.has(k)),sum=kk.reduce((s,k)=>s+count(k),0)||1;
    for(const k of kk){const span=(a1-a0)*count(k)/sum;place(k,c,c+span);c+=span}
  };
  for(const r of roots){
    const kk=(kids.get(r)||[]).filter(k=>info.has(k)),sum=kk.reduce((s,k)=>s+count(k),0);
    const span=Math.PI*2*sum/total;let c=cursor;
    for(const k of kk){const s=span*count(k)/sum;place(k,c,c+s);c+=s}
    cursor+=span;
  }
  const svg=el('svg',{viewBox:`0 0 ${W} ${H}`,class:'blast',role:'img','aria-label':'Blast radius map of files reachable from the changed file'});
  for(let h=1;h<=maxHop;h++){
    svg.append(el('circle',{cx,cy,r:r0+h*step,class:'ring'}));
    svg.append(el('text',{x:cx+4,y:cy-(r0+h*step)-3,class:'ringlabel'},h===1?'1 hop':h+' hops'));
  }
  const gE=el('g');svg.append(gE);
  const drawn=new Set();
  for(const r of shown){
    const p=info.get(r.file).path;
    for(let i=0;i<p.length-1;i++){
      const a=pos.get(p[i]),b=pos.get(p[i+1]);if(!a||!b)continue;
      const key=p[i]+'>'+p[i+1];if(drawn.has(key))continue;drawn.add(key);
      const hop=info.get(p[i])?.hops??0;
      gE.append(el('line',{x1:a.x,y1:a.y,x2:b.x,y2:b.y,class:'edge',style:`animation-delay:${(hop-1)*0.45+0.1}s`}));
    }
  }
  const gN=el('g');svg.append(gN);
  const tip=document.createElement('div');tip.className='blasttip';tip.hidden=true;
  for(const [f,pt] of pos){
    if(roots.has(f))continue;
    const i=info.get(f);
    const g=el('g',{class:'bnode '+(i.test?'test':'prod'),style:`animation-delay:${(i.hops-1)*0.45}s`,tabindex:0});
    g.append(i.test?el('rect',{x:pt.x-4,y:pt.y-4,width:8,height:8,rx:1.5}):el('circle',{cx:pt.x,cy:pt.y,r:i.hops<=2?7:5}));
    if(!i.test&&i.hops<=3)g.append(el('text',{x:pt.x,y:pt.y-11,class:'blabel'},base(f)));
    const show=()=>{tip.hidden=false;tip.textContent='';
      const t=document.createElement('b');t.textContent=f;tip.append(t);
      const d=document.createElement('div');d.textContent=(i.test?'test, ':'')+i.hops+(i.hops===1?' hop':' hops')+' from the change';tip.append(d);
      i.path.slice(0,-1).forEach((p,k)=>{const l=document.createElement('div');l.textContent=base(p)+' imports '+base(i.path[k+1])+' at line '+i.lines[k];tip.append(l)});
    };
    g.addEventListener('mouseenter',show);g.addEventListener('focus',show);g.addEventListener('click',show);
    gN.append(g);
  }
  for(const r of roots){
    const pt=pos.get(r);
    svg.append(el('circle',{cx:pt.x,cy:pt.y,r:15,class:'center'}));
    svg.append(el('text',{x:pt.x,y:pt.y+30,class:'clabel'},base(r)));
  }
  const legend=document.createElement('div');legend.className='blastlegend';
  legend.textContent=`Centre: changed file. Circles: files that import it (directly or through others). Squares: tests that reach it. ${shown.length<rows.length?'Showing the nearest '+MAXN+' of '+rows.length+'. ':''}Hover a node for the exact import line behind each hop.`;
  host.append(svg,tip,legend);
}

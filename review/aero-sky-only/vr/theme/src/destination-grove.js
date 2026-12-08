// D3: Shiny Things, Supertree Grove, 2012-07-12, CC BY 2.0.
// Whole original/credit retained in docs/iteration-3-reference/destination/options.md.
// Generic garden interpretation: flared shade forms + real forest, NOT a landmark replica.
// Cobalt collector caps are the approved design interpretation, NOT photographed panels.
// Pure editable geometry, metres / +Y up. Parent alone owns materials and variant switch.
const TAU=Math.PI*2;
const sub=(a,b)=>a.map((v,k)=>v-b[k]);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const dot=(a,b)=>a.reduce((s,v,k)=>s+v*b[k],0);
const normalize=a=>{const l=Math.hypot(...a);return a.map(v=>v/l);};
function vertex(g,p,tag){const i=g.p.length/3;g.p.push(...p);g.n.push(0,0,0);g.uv.push(tag,0);return i;}
function triangle(g,a,b,c,out){
  const p=i=>g.p.slice(i*3,i*3+3);
  if(dot(cross(sub(p(b),p(a)),sub(p(c),p(a))),out)<0)[b,c]=[c,b];
  g.idx.push(a,b,c);
}
// Closed loft of elliptical rings, including both caps. No guessed unseen omissions.
function loft(g,centres,radii,tag,segments=10,angle=0){
  const rings=centres.map((c,j)=>Array.from({length:segments},(_,i)=>{
    const a=angle+i*TAU/segments;return vertex(g,[c[0]+radii[j][0]*Math.cos(a),c[1],c[2]+radii[j][1]*Math.sin(a)],tag);
  }));
  for(let j=0;j<rings.length-1;j++)for(let i=0;i<segments;i++){
    const k=(i+1)%segments,a=angle+(i+.5)*TAU/segments,out=[Math.cos(a),0,Math.sin(a)];
    triangle(g,rings[j][i],rings[j][k],rings[j+1][k],out);
    triangle(g,rings[j][i],rings[j+1][k],rings[j+1][i],out);
  }
  for(const [j,out] of [[0,[0,-1,0]],[rings.length-1,[0,1,0]]]){
    const c=vertex(g,centres[j],tag);
    for(let i=0;i<segments;i++)triangle(g,c,rings[j][i],rings[j][(i+1)%segments],out);
  }
}
function body(g,x,z,profile,tag,segments=10,aspect=1,angle=0){
  loft(g,profile.map(([y])=>[x,y,z]),profile.map(([,r])=>[r,r*aspect]),tag,segments,angle);
}
function box(g,c,size,tag){
  const v=[];
  for(const y of [-1,1])for(const z of [-1,1])for(const x of [-1,1])v.push(vertex(g,c.map((a,k)=>a+[x,y,z][k]*size[k]/2),tag));
  for(const [a,b,cc,d,n] of [[0,1,3,2,[0,-1,0]],[4,6,7,5,[0,1,0]],
    [0,4,5,1,[0,0,-1]],[2,3,7,6,[0,0,1]],[0,2,6,4,[-1,0,0]],[1,5,7,3,[1,0,0]]]){
    triangle(g,v[a],v[b],v[cc],n);triangle(g,v[a],v[cc],v[d],n);
  }
}
function rod(g,a,b,r,tag,segments=6){
  const w=normalize(sub(b,a)),seed=Math.abs(w[1])<.9?[0,1,0]:[1,0,0],u=normalize(cross(w,seed)),v=cross(w,u);
  const rings=[a,b].map(p=>Array.from({length:segments},(_,j)=>{
    const t=j*TAU/segments;return vertex(g,p.map((x,k)=>x+r*(u[k]*Math.cos(t)+v[k]*Math.sin(t))),tag);
  }));
  for(let j=0;j<segments;j++){
    const k=(j+1)%segments,t=(j+.5)*TAU/segments,out=u.map((x,i)=>x*Math.cos(t)+v[i]*Math.sin(t));
    triangle(g,rings[0][j],rings[0][k],rings[1][k],out);triangle(g,rings[0][j],rings[1][k],rings[1][j],out);
  }
  for(const [j,out] of [[0,w.map(x=>-x)],[1,w]]){
    const c=vertex(g,[a,b][j],tag);for(let i=0;i<segments;i++)triangle(g,c,rings[j][i],rings[j][(i+1)%segments],out);
  }
}
// Angle-weighted FULL-reference normals: the filter never feeds back into them.
function fullNormals(g){
  for(let i=0;i<g.idx.length;i+=3){
    const ids=g.idx.slice(i,i+3),p=ids.map(id=>g.p.slice(id*3,id*3+3)),N=normalize(cross(sub(p[1],p[0]),sub(p[2],p[0])));
    for(let j=0;j<3;j++){
      const a=normalize(sub(p[(j+1)%3],p[j])),b=normalize(sub(p[(j+2)%3],p[j]));
      const angle=Math.acos(Math.max(-1,Math.min(1,dot(a,b))));
      for(let k=0;k<3;k++)g.n[ids[j]*3+k]+=N[k]*angle;
    }
  }
  for(let i=0;i<g.n.length;i+=3){const n=normalize(g.n.slice(i,i+3));for(let k=0;k<3;k++)g.n[i+k]=n[k];}
}
function pruneStanding(g,eye){
  const kept=[];
  for(let i=0;i<g.idx.length;i+=3){
    const ids=g.idx.slice(i,i+3),p=ids.map(id=>g.p.slice(id*3,id*3+3));
    const n=cross(sub(p[1],p[0]),sub(p[2],p[0])),c=[0,1,2].map(k=>(p[0][k]+p[1][k]+p[2][k])/3);
    const eyeY=n[1]>=0?2.2:.6;
    const maxFacing=n[0]*(eye.x-c[0])+n[1]*(eyeY-c[1])+n[2]*(eye.z-c[2])+2*Math.hypot(n[0],n[2]);
    if(maxFacing>0)kept.push(...ids);
  }
  g.idx=kept;
}
/** Three opaque world-space batches, no runtime/renderer/material dependencies.
 * UV.x: structure 0 white / -2 wood; glass 0 cobalt; planting 0..1 green variation.
 * Parts ranges identify FULL solid vertices (unchanged after pruning), not extra draws.
 * prune:false is the exact same generated model/full normals, not a reconstructed proxy.
 */
export function groveDestinationGeometry(layout,{prune=true}={}){
  if(!layout||!Array.isArray(layout.centre)||!Array.isArray(layout.landing))throw new TypeError('grove needs shared destination layout');
  const [cx,,cz]=layout.centre,[lx,ly,lz]=layout.landing;
  const batches=['structure','glass','planting'].map(name=>({name,p:[],n:[],uv:[],idx:[]})),[structure,glass,planting]=batches,parts=[];
  const part=(g,name,fn,details={})=>{
    const vertexStart=g.p.length/3;fn();parts.push({name,batch:g.name,vertexStart,vertexEnd:g.p.length/3,...details});
  };
  // Real buried green earth mass; dense forest above it, never a painted patch.
  part(planting,'site',()=>body(planting,cx,cz,[[-1.0,74],[.15,78],[1.2,74]],.18,32,.96),{baseY:-1,topY:1.2});
  // Arrival sits exactly on the common 12.64136m landing. Six buried piers carry it.
  const deckLength=30,deckEnd=lz+deckLength;
  part(structure,'arrival-deck',()=>box(structure,[lx,ly-.28,lz+deckLength/2],[10,.56,deckLength],0),{centre:[lx,ly,lz],baseY:ly-.56,topY:ly});
  part(structure,'arrival-plaza',()=>body(structure,lx,deckEnd+5,[[ly-.6,13],[ly,13]],0,20),{topY:ly});
  for(const dx of [-3.7,3.7])for(const dz of [5,18,28])part(structure,'arrival-pier',()=>body(structure,lx+dx,lz+dz,[[-.7,1.15],[ly-.25,1.05]],0,8),{baseY:-.7,topY:ly-.25});
  // Three separated broad, shallow, flared oval crowns. No occupied tower bodies,
  // dense landmark lattice or skywalk. Oversized visible branches, not thin wires.
  for(const [dx,dz,h,r] of [[-36,15,44,25],[20,20,58,31],[14,-41,39,23]]){
    const x=cx+dx,z=cz+dz,aspect=.84;
    part(structure,'canopy-stem',()=>body(structure,x,z,[[-.8,4.8],[1,4.8],[h-10,3.0],[h-7,4.0]],0,12),{centre:[x,0,z],baseY:-.8,topY:h-7});
    part(structure,'canopy-flare',()=>body(structure,x,z,[[h-9,3.5],[h-6,r*.44],[h-1.7,r],[h-.5,r*1.02],[h,r*.98]],0,20,aspect),{topY:h});
    // Shallow raised collector has a visible front-facing blue arc even from
    // the low athlete eye; a perfectly flat blue top would be entirely unseen.
    part(glass,'canopy-cap',()=>body(glass,x,z,[[h-.1,r*.96],[h+.45,r*.96],[h+3.5,r*.5],[h+4,.18]],0,20,aspect),{centre:[x,h,z],topY:h+4});
    for(let k=0;k<6;k++){
      const a=k*TAU/6,at=(rad,y)=>[x+Math.cos(a)*rad,y,z+Math.sin(a)*rad*aspect];
      part(structure,'canopy-rib',()=>rod(structure,at(2.6,h-16),at(r*.89,h-1.9),.85,0),{topY:h-1.9});
    }
  }
  // 60 candidates form an irregular, overlapping multilayer forest. Substantial
  // 10–22m-wide crowns / 15–32m tops read as a forest at the actual ~620m distance.
  // A small corridor leaves the elevated white arrival legible, not empty lawn.
  for(let i=0;i<60;i++){
    const a=i*2.399963229728653,r=11+Math.sqrt((i+.5)/60)*54;
    const dx=Math.cos(a)*r,dz=Math.sin(a)*r;
    if(Math.abs(dx)<10&&dz< -12)continue;
    const x=cx+dx,z=cz+dz,h=17+(i*11%16),width=5.5+(i*7%6),base=1.0;
    const tone=.16+(i%7)*.115;
    part(structure,'tree-trunk',()=>body(structure,x,z,[[-.5,.7+(i%3)*.18],[h*.68,.45]],-2,6),{baseY:-.5,topY:h*.68});
    if(i%3===0){
      // Taller tapered tropical crown, distinct from broad round hardwoods.
      part(planting,'tree-crown',()=>body(planting,x,z,[[base+h*.25,width*.30],[base+h*.48,width],[base+h*.75,width*.65],[base+h,.18]],tone,8,.78,i*.3),{centre:[x,base+h*.58,z],topY:base+h});
    }else{
      const shift=(i%2?1:-1)*width*.18;
      part(planting,'tree-crown',()=>loft(planting,[[x,h*.31,z],[x+shift,h*.48,z],[x+shift,h*.72,z],[x,h*.92,z],[x,h+base,z]],[[width*.24,width*.22],[width*.92,width*.75],[width,width*.83],[width*.65,width*.55],[.18,.18]],tone,8,i*.31),{centre:[x,h*.67,z],topY:h+base});
    }
  }
  // Low three-dimensional understory blurs gaps between visible hardwood trunks.
  for(let i=0;i<15;i++){
    const a=i*2.39996323+.8,r=26+((i*13)%39),x=cx+Math.cos(a)*r,z=cz+Math.sin(a)*r,w=6+(i%3),h=5+(i%4);
    if(Math.abs(x-cx)<10&&z-cz< -12)continue;
    part(planting,'shrub',()=>body(planting,x,z,[[.1,w*.5],[h*.45,w],[h*.85,w*.72],[h,.18]],.35+(i%5)*.12,7,.86),{baseY:.1,topY:h});
  }
  for(const g of batches){fullNormals(g);if(prune)pruneStanding(g,layout.eye||{x:0,z:0});}
  return {batches,parts};
}

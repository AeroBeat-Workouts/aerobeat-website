// Generic Petal Pavilion: three concentric ninefold rings of pointed shells.
// Whole D1 (Jorge Lascar, CC BY 2.0) governs curvature/layering; original bytes and
// credits remain in destination/options.md. No photo texture or religious detail.
// Supplement: https://bahaihouseofworship.in/architecture/ describes three groups
// of nine leaves and nine pools. Pool sectors/access below are schematic game
// geometry, NOT a measured reconstruction of D1's unseen plan. Height ratios use
// the published inner/middle/entrance leaf proportions, enlarged for this site:
// 34.3:22.5:7.8, Naharoy, Architectural Blossoming of the Lotus,
// https://bahai-library.com/pdf/n/naharoy_architectural_blossoming_lotus.pdf .
// Pure world geometry; the parent owns the switch, opaque materials and arrival.
const add=(a,b)=>a.map((v,i)=>v+b[i]);
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const mul=(a,s)=>a.map(v=>v*s);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const unit=a=>mul(a,1/Math.hypot(...a));
const batch=name=>({name,p:[],n:[],uv:[],idx:[]});

export function petalDestinationGeometry(layout,{prune=true}={}) {
  const {centre,radius,landing}=layout,eye=layout.eye||{x:0,z:0};
  const batches=[batch('structure'),batch('glass'),batch('planting')],parts=[];
  const [structure,glass,planting]=batches,siteY=0.08,buriedY=-1.2,deckY=landing[1];
  const W=p=>[centre[0]+p[0],p[1],centre[2]+p[2]];
  // C4: FRONT seating only; rear remains intentionally culled. The two fixed
  // review eyes are centre-relative versions of existing front and 3/4 poses.
  // R2m +/-.2m covers native eyes/lean, not a walk-around or rear domain.
  const frontEyes=[[centre[0]-200,26,centre[2]+15],[centre[0]-140,30,centre[2]+145]];
  let frontJoin=false;
  // Winding and the true face plane are calculated BEFORE filtering. Supplied
  // shell normals are calculated from the full roof, never the retained subset.
  function triangle(b,points,uvs,desired,normals){
    let p=points.slice(),uv=uvs.slice(),ns=normals?.slice();
    let raw=cross(sub(p[1],p[0]),sub(p[2],p[0]));
    if(Math.hypot(...raw)<1e-9)return;
    if(desired&&dot(raw,desired)<0){
      [p[1],p[2]]=[p[2],p[1]];[uv[1],uv[2]]=[uv[2],uv[1]];
      if(ns)[ns[1],ns[2]]=[ns[2],ns[1]];
      raw=mul(raw,-1);
    }
    const n=unit(raw),c=mul(add(add(p[0],p[1]),p[2]),1/3);
    // Exact maximum of this face plane over R2m / eye Y .6..2.2m.
    const facing=n[0]*(eye.x-c[0])+n[2]*(eye.z-c[2])+2*Math.hypot(n[0],n[2])
      +Math.max(n[1]*(0.6-c[1]),n[1]*(2.2-c[1]));
    const frontFacing=frontJoin&&frontEyes.some(([x,y,z])=>
      n[0]*(x-c[0])+n[2]*(z-c[2])+2*Math.hypot(n[0],n[2])
        +Math.max(n[1]*(y-.2-c[1]),n[1]*(y+.2-c[1]))>0);
    if(prune&&facing<=0&&!frontFacing)return;
    const first=b.p.length/3;
    for(let j=0;j<3;j++){b.p.push(...p[j]);b.n.push(...(ns?ns[j]:n));b.uv.push(...uv[j]);}
    b.idx.push(first,first+1,first+2);
  }
  function quad(b,p,n,uv=[[0,0],[1,0],[1,1],[0,1]]){
    triangle(b,[p[0],p[1],p[2]],[uv[0],uv[1],uv[2]],n);
    triangle(b,[p[0],p[2],p[3]],[uv[0],uv[2],uv[3]],n);
  }
  function part(kind,b,make,meta={}){
    const firstIndex=b.idx.length,previous=frontJoin;
    frontJoin=['site-curb','podium','glazing','body-roof','arrival-access','shell'].includes(kind);
    make();frontJoin=previous;
    parts.push({kind,batch:b.name,firstIndex,indexCount:b.idx.length-firstIndex,...meta});
  }
  function box(b,c,half,uvX=0){
    for(let axis=0;axis<3;axis++)for(const sign of [-1,1]){
      const u=(axis+1)%3,v=(axis+2)%3,n=[0,0,0];n[axis]=sign;
      const p=[[-1,-1],[1,-1],[1,1],[-1,1]].map(([a,d])=>{
        const q=c.slice();q[axis]+=sign*half[axis];q[u]+=a*half[u];q[v]+=d*half[v];return W(q);
      });
      quad(b,p,n,Array.from({length:4},()=>[uvX,0]));
    }
  }
  // A continuous planted site, penetrated by the grounded podium. Shell bases
  // seat in its top; the white retaining edge continues below ground.
  const siteRadius=Math.min(88,radius-1),segments=80;
  part('site',planting,()=>{
    for(let j=0;j<segments;j++){
      const a=j/segments*2*Math.PI,d=(j+1)/segments*2*Math.PI;
      triangle(planting,[W([0,siteY,0]),W([siteRadius*Math.cos(a),siteY,siteRadius*Math.sin(a)]),
        W([siteRadius*Math.cos(d),siteY,siteRadius*Math.sin(d)])],[[0.48,0],[0.48,0],[0.48,0]],[0,1,0]);
    }
  },{topY:siteY,bottomY:buriedY,radius:siteRadius});
  part('site-curb',structure,()=>{
    for(let j=0;j<segments;j++){
      const a=j/segments*2*Math.PI,d=(j+1)/segments*2*Math.PI;
      const P=(t,y)=>W([siteRadius*Math.cos(t),y,siteRadius*Math.sin(t)]);
      quad(structure,[P(a,buriedY),P(d,buriedY),P(d,siteY),P(a,siteY)],[Math.cos((a+d)/2),0,Math.sin((a+d)/2)]);
      triangle(structure,[W([0,buriedY,0]),P(d,buriedY),P(a,buriedY)],[[0,0],[0,0],[0,0]],[0,-1,0]);
    }
  },{bottomY:buriedY,topY:siteY});

  // Low enclosed central hall beneath the leaves; the shell silhouette, not a
  // blue box, is the building. First polygon edge faces the north arrival.
  const outline=Array.from({length:9},(_,j)=>{
    const a=(-110+j*40)*Math.PI/180;return [29*Math.cos(a),29*Math.sin(a)];
  });
  const P=(q,y,s=1)=>W([q[0]*s,y,q[1]*s]),bodyTop=deckY+7.8;
  // D1 shows a grounded, articulated stair/plinth composition, not a blank
  // cylindrical wall. Twelve radial terraces step back toward a level R54 hall
  // deck. This schematic base keeps the original R53 landing/door elevation.
  const terraceCount=12,podiumSegments=36,deckRadius=54,footRadius=67;
  part('podium',structure,()=>{
    const p=(r,a,y)=>W([r*Math.cos(a),y,r*Math.sin(a)]);
    for(let j=0;j<podiumSegments;j++){
      const a=j/podiumSegments*2*Math.PI,b=(j+1)/podiumSegments*2*Math.PI;
      const out=[Math.cos((a+b)/2),0,Math.sin((a+b)/2)];
      for(let step=0;step<terraceCount;step++){
        const r=footRadius-(footRadius-deckRadius)*step/terraceCount;
        const inner=footRadius-(footRadius-deckRadius)*(step+1)/terraceCount;
        const bottom=step===0?buriedY:siteY+(deckY-siteY)*step/terraceCount;
        const top=siteY+(deckY-siteY)*(step+1)/terraceCount;
        quad(structure,[p(r,a,bottom),p(r,b,bottom),p(r,b,top),p(r,a,top)],out);
        quad(structure,[p(r,a,top),p(r,b,top),p(inner,b,top),p(inner,a,top)],[0,1,0]);
      }
      triangle(structure,[W([0,deckY,0]),p(deckRadius,a,deckY),p(deckRadius,b,deckY)],[[0,0],[1,0],[0,1]],[0,1,0]);
      triangle(structure,[W([0,buriedY,0]),p(footRadius,b,buriedY),p(footRadius,a,buriedY)],[[0,0],[0,0],[0,0]],[0,-1,0]);
    }
  },{bottomY:buriedY,topY:deckY,arrival:landing.slice(),terraces:terraceCount,deckRadius,footRadius});
  part('glazing',glass,()=>{
    for(let j=0;j<outline.length;j++){
      const a=outline[j],d=outline[(j+1)%outline.length],out=[a[0]+d[0],0,a[1]+d[1]];
      const wall=(p,q,bottom,top)=>quad(glass,[P(p,bottom),P(q,bottom),P(q,top),P(p,top)],out,
        [[0,0],[Math.hypot(...sub(q,p))/4,0],[Math.hypot(...sub(q,p))/4,(top-bottom)/4],[0,(top-bottom)/4]]);
      if(j===0){
        // Actual open 8m-wide door from the common landing, not a painted portal.
        const at=x=>[x,a[1]+(d[1]-a[1])*(x-a[0])/(d[0]-a[0])];
        const left=at(-4),right=at(4);
        wall(a,left,deckY,bodyTop);wall(right,d,deckY,bodyTop);wall(left,right,deckY+6.8,bodyTop);
      }else wall(a,d,deckY,bodyTop);
    }
  },{bottomY:deckY,topY:bodyTop,doorWidth:8});
  part('body-roof',structure,()=>{
    for(let j=0;j<outline.length;j++)triangle(structure,[W([0,bodyTop,0]),P(outline[j],bodyTop),
      P(outline[(j+1)%outline.length],bodyTop)],[[0,0],[1,0],[0,1]],[0,1,0]);
    // Substantial sill/corner members join glazing to the occupied podium/roof.
    for(const [x,z] of outline)box(structure,[x,(deckY+bodyTop)/2,z],[0.65,(bodyTop-deckY)/2,0.65]);
    box(structure,[0,deckY+7.15,outline[0][1]],[4.6,0.35,0.75]);
  },{topY:bodyTop});

  const rings=[
    {ring:'crown',baseRadius:30,tipRadius:9,height:62,bulge:6},
    // Crown crosses this height at R28.81; R26 buried the actual middle peak.
    {ring:'middle',baseRadius:45,tipRadius:31,height:40.7,bulge:4},
    {ring:'entrance',baseRadius:45,tipRadius:63,height:14.1,bulge:2}
  ];
  const NU=12,NV=8,thickness=0.65;
  for(const shell of rings)for(let petal=0;petal<9;petal++){
    const angle=-90+petal*40,a=angle*Math.PI/180;
    const axis=[Math.cos(a),Math.sin(a)],side=[-axis[1],axis[0]];
    const grid=[],uv=[],faces=[];
    for(let u=0;u<=NU;u++)for(let v=0;v<=NV;v++){
      const t=u/NU,s=v/NV*2-1;
      // Both principal directions curve. Broad grounded base, convex face and
      // a SINGLE welded pointed tip (not a rounded end or an extruded fin).
      // Keep broad shoulders until a short final taper; shrinking linearly over
      // the whole height made the native crown read as separated spear blades.
      // Crown is unchanged. The shorter, wider lower rings need a narrower
      // terminal wedge: one shared quartic taper made them blunt bulbs/spoons.
      const taper=shell.ring==='crown'?4:shell.ring==='middle'?2:1.5;
      const width=shell.baseRadius*Math.sin(19.6*Math.PI/180)*(1-t**taper);
      const camber=Math.sin(Math.PI*t)**2;
      const along=shell.baseRadius+(shell.tipRadius-shell.baseRadius)*t
        +shell.bulge*Math.sin(Math.PI*t)+(1-s*s)*(2.4*(1-t)+2*camber);
      const across=s*width;
      // Crown retains nonzero terminal rise (dy/dt=.82*height) and linear
      // terminal taper. The old sine rise eased flat into a lobed dome.
      // Uniform transverse entrance arch clears the full 8m boarding path;
      // grounded side edges and apex heights remain unchanged in all rings.
      // Sustain transverse convexity through the body, not only at the base.
      // The envelope vanishes at both ends: boarding arch/feet and pointed apex
      // stay fixed. These are reference-informed profiles, not photo measurements.
      // Reserve more rise for the lower-layer peaks instead of flattening their
      // broad tips. Preserve the exact crown arithmetic and all three endpoints.
      const rise=shell.ring==='crown'?shell.height*t*(1.18-.18*t)
        :shell.height*(shell.ring==='middle'?t*(.75+.25*t):t**1.6);
      const y=deckY+rise+(1-s*s)*(4.3*(1-t)*(1-t)+.1*shell.height*camber);
      grid.push(W([axis[0]*along+side[0]*across,y,axis[1]*along+side[1]*across]));
      uv.push([t*12,v/NV*5]);
    }
    const id=(u,v)=>u*(NV+1)+v;
    for(let u=0;u<NU;u++)for(let v=0;v<NV;v++)for(const f of [
      [id(u,v),id(u+1,v),id(u+1,v+1)],[id(u,v),id(u+1,v+1),id(u,v+1)]]){
      const n=cross(sub(grid[f[1]],grid[f[0]]),sub(grid[f[2]],grid[f[0]]));
      if(Math.hypot(...n)<1e-9)continue;
      if(n[1]<0)[f[1],f[2]]=[f[2],f[1]];
      faces.push(f);
    }
    // Weld coincident tips for shading, then area-average the COMPLETE top roof.
    // Bottom uses the corresponding reversed normal. No subset renormalisation.
    const key=p=>p.map(v=>Math.round(v*1e7)).join(','),sums=new Map();
    for(const f of faces){
      const n=cross(sub(grid[f[1]],grid[f[0]]),sub(grid[f[2]],grid[f[0]]));
      for(const i of f){const k=key(grid[i]);sums.set(k,add(sums.get(k)||[0,0,0],n));}
    }
    const normals=grid.map(p=>unit(sums.get(key(p))));
    part('shell',structure,()=>{
      for(const f of faces){
        triangle(structure,f.map(i=>grid[i]),f.map(i=>uv[i]),[0,1,0],f.map(i=>normals[i]));
        const reversed=[f[0],f[2],f[1]];
        triangle(structure,reversed.map(i=>add(grid[i],[0,-thickness,0])),reversed.map(i=>uv[i]),
          [0,-1,0],reversed.map(i=>mul(normals[i],-1)));
      }
      // Thick, genuinely closed shell edges. At the pointed ends both edges meet.
      for(const v of [0,NV])for(let u=0;u<NU;u++){
        const p=grid[id(u,v)],q=grid[id(u+1,v)],sign=v===0?-1:1;
        quad(structure,[p,q,add(q,[0,-thickness,0]),add(p,[0,-thickness,0])],[side[0]*sign,0,side[1]*sign]);
      }
      // Close the broad base too. Tip collapses to one vertical thickness edge;
      // the two side strips meet there without a degenerate cap.
      const sign=shell.tipRadius>shell.baseRadius?-1:1;
      for(let v=0;v<NV;v++){
        const p=grid[id(0,v)],q=grid[id(0,v+1)];
        quad(structure,[p,q,add(q,[0,-thickness,0]),add(p,[0,-thickness,0])],
          [axis[0]*sign,0,axis[1]*sign]);
      }
    },{id:`${shell.ring}-${petal}`,ring:shell.ring,petal,angle,height:shell.height,
      baseRadius:shell.baseRadius,tipRadius:shell.tipRadius,baseY:deckY,thickness});
  }

  // Nine shallow reflecting basins, separated by dry radial access gaps. The
  // north gap aligns with the entrance; no claim of exact unseen reference plan.
  for(let j=0;j<9;j++){
    const mid=(-70+j*40)*Math.PI/180,half=16*Math.PI/180,N=8;
    const p=(r,t,y)=>W([r*Math.cos(t),y,r*Math.sin(t)]);
    part('pool',glass,()=>{
      for(let k=0;k<N;k++){
        const a=mid-half+2*half*k/N,b=mid-half+2*half*(k+1)/N;
        quad(glass,[p(68,a,.22),p(83,a,.22),p(83,b,.22),p(68,b,.22)],[0,1,0]);
      }
    },{id:`pool-${j}`,innerRadius:68,outerRadius:83,topY:.22,schematic:true});
    part('pool-rim',structure,()=>{
      for(let k=0;k<N;k++){
        const a=mid-half+2*half*k/N,b=mid-half+2*half*(k+1)/N;
        for(const r of [67.5,83])quad(structure,[p(r,a,.5),p(r+.5,a,.5),p(r+.5,b,.5),p(r,b,.5)],[0,1,0]);
        for(const r of [68,83])quad(structure,[p(r,a,siteY),p(r,b,siteY),p(r,b,.5),p(r,a,.5)],
          [Math.cos((a+b)/2)*(r===68?1:-1),0,Math.sin((a+b)/2)*(r===68?1:-1)]);
      }
      for(const t of [mid-half,mid+half])quad(structure,[p(67.5,t,siteY),p(83.5,t,siteY),p(83.5,t,.5),p(67.5,t,.5)],
        [-Math.sin(t)*(t<mid?-1:1),0,Math.cos(t)*(t<mid?-1:1)]);
    },{id:`pool-rim-${j}`});
  }
  // Keep the existing dry deck from the immutable landing (r53) to the north
  // doorway (r27). I7 removes the external24-step run, not podium terraces.
  part('arrival-access',structure,()=>{
    box(structure,[landing[0]-centre[0],deckY-.3,(landing[2]-centre[2]-27)/2],
      [4,.3,Math.abs(landing[2]-centre[2]+27)/2]);
  },{landing:landing.slice(),door:[centre[0],deckY,centre[2]+outline[0][1]],width:8,stairs:0});

  // Low solid landscaping, not alpha cards or another tall grove. Keep the north
  // arrival corridor clear. Each clump roots through the continuous site surface.
  for(let j=1;j<9;j++){
    const a=(-90+j*40)*Math.PI/180,rr=77,x=Math.cos(a)*rr,z=Math.sin(a)*rr;
    if(z<-58&&Math.abs(x)<22)continue;
    part('plant-bed',planting,()=>{
      const centreY=siteY+1.25,rx=3.4+(j%3)*0.4,rz=2.5,ry=1.55;
      const p=(k,row)=>{const v=row/4*Math.PI,t=k/10*2*Math.PI;
        return W([x+rx*Math.sin(v)*Math.cos(t),centreY+ry*Math.cos(v),z+rz*Math.sin(v)*Math.sin(t)]);};
      for(let row=0;row<4;row++)for(let k=0;k<10;k++){
        const pts=[p(k,row),p(k+1,row),p(k+1,row+1),p(k,row+1)];
        const out=sub(mul(add(add(pts[0],pts[1]),add(pts[2],pts[3])),0.25),W([x,centreY,z]));
        quad(planting,pts,out,Array.from({length:4},()=>[0.25+(j%4)*0.16,0]));
      }
    },{bottomY:siteY-0.3,root:[centre[0]+x,siteY,centre[2]+z]});
  }
  return {batches,parts};
}

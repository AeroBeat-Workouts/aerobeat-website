// Candidate Petal Pavilion: THREE asymmetric overlapping shell roofs, not the
// reference landmark's radial plan, symbolism or facade. See destination/options.md
// for the unchanged photo/photographer/CC BY 2.0 reference credit. No image is used.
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
    if(prune&&facing<=0)return;
    const first=b.p.length/3;
    for(let j=0;j<3;j++){b.p.push(...p[j]);b.n.push(...(ns?ns[j]:n));b.uv.push(...uv[j]);}
    b.idx.push(first,first+1,first+2);
  }
  function quad(b,p,n,uv=[[0,0],[1,0],[1,1],[0,1]]){
    triangle(b,[p[0],p[1],p[2]],[uv[0],uv[1],uv[2]],n);
    triangle(b,[p[0],p[2],p[3]],[uv[0],uv[2],uv[3]],n);
  }
  function part(kind,b,make,meta={}){
    const firstIndex=b.idx.length;make();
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
  // A genuine continuous planted site, penetrated by the podium and six roof
  // footings. White retaining edge is solid below ground, not an elevated disk.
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

  // An occupied, enclosed nine-sided garden hall. The broad blue body and
  // battered white podium distinguish this from a canopy sign or a city tower.
  const outline=[[-45,-32],[-26,-47],[15,-48],[43,-34],[47,9],[30,42],[-8,48],[-43,31],[-49,0]];
  const P=(q,y,s=1)=>W([q[0]*s,y,q[1]*s]),bodyTop=29;
  part('podium',structure,()=>{
    for(let j=0;j<outline.length;j++){
      const a=outline[j],d=outline[(j+1)%outline.length],out=[a[0]+d[0],0,a[1]+d[1]];
      quad(structure,[P(a,buriedY,1.20),P(d,buriedY,1.20),P(d,deckY,1.16),P(a,deckY,1.16)],out);
      triangle(structure,[W([0,deckY,0]),P(a,deckY,1.16),P(d,deckY,1.16)],[[0,0],[1,0],[0,1]],[0,1,0]);
      triangle(structure,[W([0,buriedY,0]),P(d,buriedY,1.20),P(a,buriedY,1.20)],[[0,0],[0,0],[0,0]],[0,-1,0]);
    }
  },{bottomY:buriedY,topY:deckY,arrival:landing.slice()});
  part('glazing',glass,()=>{
    for(let j=0;j<outline.length;j++){
      const a=outline[j],d=outline[(j+1)%outline.length],out=[a[0]+d[0],0,a[1]+d[1]];
      const wall=(p,q,bottom,top)=>quad(glass,[P(p,bottom),P(q,bottom),P(q,top),P(p,top)],out,
        [[0,0],[Math.hypot(...sub(q,p))/4,0],[Math.hypot(...sub(q,p))/4,(top-bottom)/4],[0,(top-bottom)/4]]);
      if(j===1){
        // Actual open 8m-wide door from the common landing, not a painted portal.
        const at=x=>[x,a[1]+(d[1]-a[1])*(x-a[0])/(d[0]-a[0])];
        const left=at(-4),right=at(4);
        wall(a,left,deckY,bodyTop);wall(right,d,deckY,bodyTop);wall(left,right,deckY+8,bodyTop);
      }else wall(a,d,deckY,bodyTop);
    }
  },{bottomY:deckY,topY:bodyTop,doorWidth:8});
  part('body-roof',structure,()=>{
    for(let j=0;j<outline.length;j++)triangle(structure,[W([0,bodyTop,0]),P(outline[j],bodyTop),
      P(outline[(j+1)%outline.length],bodyTop)],[[0,0],[1,0],[0,1]],[0,1,0]);
    // Substantial sill/corner members join glazing to the occupied podium/roof.
    for(const [x,z] of outline)box(structure,[x,(deckY+bodyTop)/2,z],[0.65,(bodyTop-deckY)/2,0.65]);
    box(structure,[0,deckY+8.35,-47.65],[4.6,0.35,0.75]);
  },{topY:bodyTop});

  const shells=[{offset:[-14,-18],angle:70,length:112,width:55,height:61},
    {offset:[11,3],angle:94,length:136,width:60,height:72},
    {offset:[-9,23],angle:122,length:108,width:54,height:57}];
  const NU=24,NV=12,thickness=1.1;
  for(const [shellIndex,shell] of shells.entries()){
    const a=shell.angle*Math.PI/180,axis=[Math.cos(a),Math.sin(a)],side=[-axis[1],axis[0]];
    const grid=[],uv=[],faces=[];
    for(let u=0;u<=NU;u++)for(let v=0;v<=NV;v++){
      const t=u/NU,s=v/NV*2-1,S=Math.sin(Math.PI*t),width=shell.width/2*Math.pow(Math.max(0,S),0.75);
      const along=(t-0.5)*shell.length,across=s*width;
      const y=2.8+(shell.height-2.8)*S-8.5*s*s*S;
      grid.push(W([shell.offset[0]+axis[0]*along+side[0]*across,y,
        shell.offset[1]+axis[1]*along+side[1]*across]));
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
    },{id:`petal-${shellIndex}`,height:shell.height,thickness,offset:shell.offset.slice(),angle:shell.angle});
    for(const end of [0,NU]){
      const p=grid[id(end,0)];
      part('roof-footing',structure,()=>box(structure,[p[0]-centre[0],0.95,p[2]-centre[2]],[2.3,2.15,2.3]),
        {bottomY:buriedY,topY:3.1,roofPoint:p.slice(),shellId:`petal-${shellIndex}`});
    }
  }

  // Low solid landscaping, not alpha cards or another tall grove. Keep the north
  // arrival corridor clear. Each clump roots through the continuous site surface.
  for(let j=0;j<16;j++){
    const a=(j+0.5)/16*2*Math.PI,rr=76+(j%2)*3,x=Math.cos(a)*rr,z=Math.sin(a)*rr;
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

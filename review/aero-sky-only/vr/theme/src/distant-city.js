// Fixed-world, reference-driven architecture: A01 curved curtain walls, A02 supported
// planting, A03 attached service masts, A04/A05 grounded ribbed enclosures.
// Reuse the world's photographic sky; reference-only architecture art is never sampled.
// Only the existing conservative standing-envelope filter removes static faces;
// actual engine/stereo coverage belongs to integration QA.
import { photoYawFor } from './sky.js';
const skySun={x:Math.sin(120*Math.PI/180)*Math.cos(45.9703*Math.PI/180),
  y:Math.sin(45.9703*Math.PI/180),z:-Math.cos(120*Math.PI/180)*Math.cos(45.9703*Math.PI/180)};
const photoYaw=photoYawFor(skySun);
export const CITY_DISTANCE = 750;
export const FS_DISTANT_CITY = `
precision highp float;
uniform vec3 view_position;
uniform sampler2D uAeroSky; uniform float uPanoYaw;
varying vec3 vNormal; varying vec3 vWorld; varying vec2 vUv;
vec3 reflectedSky(vec3 d){
  // Same native hemisphere projection, sun yaw and grade as shaders.js skyCol.
  // uAeroSky is already globally bound: no loading/allocation/extra material pass.
  vec2 uv=vec2(atan(d.x,-d.z)/6.2831853+${photoYaw.toFixed(8)}+uPanoYaw,
    clamp(1.0-asin(clamp(d.y,0.0,1.0))*(2.0/3.14159265),0.003,0.997));
  vec3 photo=pow(texture2D(uAeroSky,uv).rgb,vec3(1.18));
  float photoL=dot(photo,vec3(0.299,0.587,0.114));
  return mix(vec3(photoL),photo,1.32)*vec3(1.06,1.10,1.14);
}
float hash21(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
// Integrate the actual narrow frame over the pixel footprint. Merely widening
// smoothstep by fwidth made distant frames consume most of each pale facade.
float gridIntegral(float x){return floor(x)*0.032+min(fract(x),0.032);}
float gridLine(float x){
  float w=max(fwidth(x),0.0001),c=x+0.016;
  return clamp((gridIntegral(c+w*0.5)-gridIntegral(c-w*0.5))/w,0.0,1.0);
}
void main(){
  vec3 n=normalize(vNormal),v=normalize(view_position-vWorld);
  vec3 sun=vec3(${skySun.x.toFixed(8)},${skySun.y.toFixed(8)},${skySun.z.toFixed(8)});
  float light=0.52+0.48*max(dot(n,sun),0.0);
  vec3 c;
  // Only the existing recessed infill's vertical faces become concourse glass.
  // Its horizontal caps, grounded plinth, piers and platform remain concrete.
  bool concourse=vUv.x < -3.5 && vUv.x > -4.5 && abs(n.y)<0.1;
  if(vUv.x<0.0 && !concourse){
    c=vec3(0.71,0.75,0.71);
    if(vUv.x < -4.5) c=vec3(0.38,0.41,0.38); // grounded stone plinth
    else if(vUv.x < -3.5) c=vec3(0.25,0.30,0.29); // recessed structural bays
    else if(vUv.x < -2.5) c=vec3(0.14,0.19,0.20);
    else if(vUv.x < -1.5) c=vec3(0.16,0.28,0.075);
    c*=light;
  }else{
    vec2 paneUv=vUv;
    if(concourse){
      // Real recessed facade plane and storey spacing, without new geometry.
      paneUv=vec2(dot(vWorld,vec3(-n.z,0.0,n.x))/3.2,(vWorld.y-1.2)/3.8);
    }
    vec3 r=reflect(-v,n);
    vec3 sky=reflectedSky(r);
    // Preserve the actual reflected ray/photo/hues. The reserved floor range
    // identifies curtain walls as a material type, never an individual palette.
    bool curtainWall=vUv.y>=128.0;
    float skyL=max(dot(sky,vec3(0.299,0.587,0.114)),0.001);
    float photoResponse=smoothstep(0.18,0.88,skyL);
    // Recover the real horizon-band contrast, not artificial overhead clouds.
    // With doubled face-on reflectivity, L=.5 keeps uncoated photo energy;
    // darker sky gets darker and bright cloud reflections get brighter.
    if(curtainWall) photoResponse*=photoResponse;
    sky*=photoResponse/skyL;
    float grazing=pow(1.0-max(dot(n,v),0.0),2.0);
    float reflection=0.28+0.44*grazing;
    if(curtainWall) reflection=0.56+0.30*grazing;
    vec3 coatedSky=sky*vec3(0.82,0.93,0.89)
      *mix(vec3(1.0),vec3(0.72,0.88,0.86),reflection);
    // Pane differences belong only to the dark interior, not to the reflected
    // photograph. Binary bright room blocks overwhelmed the continuous sky field.
    float pane=hash21(floor(paneUv));
    vec3 interior=vec3(0.025,0.045,0.040)*(0.80+0.20*light)*(0.94+0.06*pane);
    c=mix(interior,coatedSky,reflection);
    float frame=1.0-(1.0-gridLine(paneUv.x))*(1.0-gridLine(paneUv.y));
    c=mix(c,vec3(0.68,0.74,0.71)*light,frame*0.80);
    c+=vec3(1.0,0.91,0.72)*pow(max(dot(r,sun),0.0),100.0)*0.30;
  }
  c=mix(c,vec3(0.80,0.90,0.93),1.0-exp(-length(vWorld-view_position)/2400.0));
  gl_FragColor=vec4(c,1.0);
}`;
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const add=(a,b)=>a.map((v,i)=>v+b[i]);
const mul=(a,s)=>a.map(v=>v*s);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const unit=a=>mul(a,1/Math.hypot(...a));
const bearing=x=>(x/2048-.5)*2*Math.PI;
const elevation=y=>(.5-y/1024)*Math.PI;

// Shared fixed API for the guideway owner. E.y never moves rail/platform heights.
export function cityTerminals(E={x:0,y:1.6,z:0}) {
  return [
    {id:'city',centre:[E.x-203.18076242741301,19.3,E.z-627.9471138395455],
      forward:unit([0.347,0,0.938]),railY:18,platformY:19.3,halfLength:38,halfWidth:14,roofHeight:11},
    {id:'east',centre:[E.x+412.286617484851,12.641361987427959,E.z-298.0004591251896],
      forward:unit([0.879264539719867,0,-0.4763337791834736]),railY:11.341361987427959,
      platformY:12.641361987427959,halfLength:38,halfWidth:14,roofHeight:11}
  ];
}
export function distantCityGeometry(E={x:0,y:1.6,z:0},{prune=true}={}) {
  const empty=()=>({p:[],n:[],uv:[],idx:[]});
  // Flattened arrays remain available for existing geometry/coverage consumers.
  const g={...empty(),parts:[],batches:[{name:'glass',...empty()},{name:'structure',...empty()}]};
  let batch=g.batches[0];
  function triangle(pts,uv,desired,normals) {
    let n=cross(sub(pts[1],pts[0]),sub(pts[2],pts[0]));
    if(dot(n,desired)<0){
      [pts[1],pts[2]]=[pts[2],pts[1]];[uv[1],uv[2]]=[uv[2],uv[1]];
      if(normals) [normals[1],normals[2]]=[normals[2],normals[1]];
      n=mul(n,-1);
    }
    const len=Math.hypot(...n);if(len<1e-8)return;n=mul(n,1/len);
    const c=[0,1,2].map(k=>pts.reduce((s,p)=>s+p[k],0)/3),eye=n[1]>=0?2.2:0.6;
    if(prune && dot(n,[-c[0],eye-c[1],-c[2]])+2*Math.hypot(n[0],n[2])<=0)return;
    for(const target of [g,batch]){
      const b=target.p.length/3;
      pts.forEach((p,i)=>{target.p.push(...p);target.n.push(...(normals?normals[i]:n));target.uv.push(...uv[i]);});
      target.idx.push(b,b+1,b+2);
    }
  }
  function quad(p,u,n,ns){
    triangle([p[0],p[1],p[2]],[u[0],u[1],u[2]],n,ns&&[ns[0],ns[1],ns[2]]);
    triangle([p[0],p[2],p[3]],[u[0],u[2],u[3]],n,ns&&[ns[0],ns[2],ns[3]]);
  }
  const opaque=(p,n,tag=-1)=>quad(p,Array.from({length:4},()=>[tag,0]),n);
  function box(c,axes,half,tag=-1){
    batch=g.batches[1];
    for(let k=0;k<3;k++)for(const sign of [-1,1]){
      const a=(k+1)%3,b=(k+2)%3;
      const p=[[-1,-1],[1,-1],[1,1],[-1,1]].map(([s,t])=>
        add(add(add(c,mul(axes[k],half[k]*sign)),mul(axes[a],half[a]*s)),mul(axes[b],half[b]*t)));
      opaque(p,mul(axes[k],sign),tag);
    }
  }
  function beam(a,b,width,tag=-1){
    const along=unit(sub(b,a)),side=unit(cross(along,Math.abs(along[1])<0.95?[0,1,0]:[1,0,0]));
    box(mul(add(a,b),0.5),[side,cross(along,side),along],[width/2,width/2,Math.hypot(...sub(b,a))/2],tag);
  }
  const place=(x,d=CITY_DISTANCE)=>[E.x+d*Math.sin(bearing(x)),0,E.z-d*Math.cos(bearing(x))];
  // Ring is an opaque solid annulus with an attached top, not a floating garden disk.
  function ring(cx,cz,y0,y1,outer,inner,segments=24,tag=-1,aspect=1){
    batch=g.batches[1];
    const p=(a,r,y)=>[cx+Math.cos(a)*r,y,cz+Math.sin(a)*r*aspect];
    for(let j=0;j<segments;j++){
      const a=j/segments*2*Math.PI,b=(j+1)/segments*2*Math.PI,n=[Math.cos((a+b)/2),0,Math.sin((a+b)/2)/aspect];
      opaque([p(a,outer,y0),p(b,outer,y0),p(b,outer,y1),p(a,outer,y1)],n,tag);
      opaque([p(a,inner,y0),p(a,inner,y1),p(b,inner,y1),p(b,inner,y0)],mul(n,-1),tag);
      opaque([p(a,inner,y1),p(a,outer,y1),p(b,outer,y1),p(b,inner,y1)],[0,1,0],tag);
    }
  }
  const towers=[[783,451,15,true],[810,427,15,true],[829,456,12,false],[842,448,9,false],
    [855,437,13,false],[869,466,9,false],[879,481,8,false],[887,451,8,false],
    [897,478,10,false],[908,488,8,false],[820,480,9,false],[861,478,9,false]];
  const hosts=new Map();
  towers.forEach(([x,row,width,garden],i)=>{
    const [cx,,cz]=place(x),h=E.y+CITY_DISTANCE*Math.tan(elevation(row));
    const r=CITY_DISTANCE*Math.tan(width/2048*Math.PI),aspect=[1,0.88,0.94][i%3];
    const first=g.idx.length,segments=24,topScale=[0.94,0.98,0.90][i%3];
    const point=(a,y,rr)=>[cx+Math.cos(a)*rr,y,cz+Math.sin(a)*rr*aspect];
    batch=g.batches[0];
    for(let j=0;j<segments;j++){
      const a=j/segments*2*Math.PI,b=(j+1)/segments*2*Math.PI;
      const n=q=>unit([Math.cos(q),(r-r*topScale)/(h-4),Math.sin(q)/aspect]);
      quad([point(a,3,r),point(b,3,r),point(b,h-1,r*topScale),point(a,h-1,r*topScale)],
        [[j/segments*2*Math.PI*r/2.6,128*(i+1)],[(j+1)/segments*2*Math.PI*r/2.6,128*(i+1)],
          [(j+1)/segments*2*Math.PI*r/2.6,128*(i+1)+(h-4)/3.8],[j/segments*2*Math.PI*r/2.6,128*(i+1)+(h-4)/3.8]],
        n((a+b)/2),[n(a),n(b),n(b),n(a)]);
    }
    // Definite grounded podium, serviced crown and structural cap (A01).
    ring(cx,cz,0,3.1,r+0.65,0,segments,-1,aspect);
    ring(cx,cz,h-1.1,h,r*topScale+0.30,0,segments,-1,aspect);
    const crownHeight=garden?1.1:[0.9,1.5,2.0][i%3];
    ring(cx,cz,h,h+crownHeight,r*topScale+0.30,r*topScale-0.35,segments,-1,aspect);
    if(garden){
      // A02: planting is confined to troughs carried directly by the roof slab.
      ring(cx,cz,h,h+1.0,r*topScale-0.65,r*topScale-2.8,segments,-1,aspect);
      ring(cx,cz,h+1.0,h+1.65,r*topScale-0.95,r*topScale-2.5,segments,-2,aspect);
      // Uneven volumetric shrubs, each rooted within that trough; no green roof disk.
      for(let j=0;j<10;j++){
        const a=j/10*2*Math.PI,p=point(a,h+1.5,r*topScale-1.7),rr=0.8+(j%3)*0.17;
        for(let k=0;k<6;k++){
          const u=k*Math.PI/3,v=(k+1)*Math.PI/3;
          triangle([[p[0]+Math.cos(u)*rr,p[1],p[2]+Math.sin(u)*rr],
            [p[0]+Math.cos(v)*rr,p[1],p[2]+Math.sin(v)*rr],add(p,[0,1.1+(j%2)*0.5,0])],
            [[-2,0],[-2,0],[-2,0]],[Math.cos((u+v)/2),0.5,Math.sin((u+v)/2)]);
        }
      }
    }else{
      box([cx,h+0.8,cz],[[1,0,0],[0,1,0],[0,0,1]],[r*0.32,0.8,r*0.28],-3);
    }
    const part={kind:'tower',x,height:h,radius:r,aspect,topScale,garden,groundY:0,
      crownY:h,crownHeight,glazingId:i+1,centre:[cx,h/2,cz],firstIndex:first,indexCount:g.idx.length-first};
    g.parts.push(part);hosts.set(x,part);
  });
  // A03: both masts start inside their host's service crown, never on the ground.
  for(const [x,row] of [[855,415],[887,433]]){
    const host=hosts.get(x),[cx,,cz]=host.centre,tip=E.y+CITY_DISTANCE*Math.tan(elevation(row)),first=g.idx.length;
    box([cx,host.height+2,cz],[[1,0,0],[0,1,0],[0,0,1]],[2.0,2.0,2.0],-1);
    beam([cx,host.height+3.5,cz],[cx,tip,cz],0.65,-1);
    for(const sign of [-1,1])beam([cx+sign*1.8,host.height+2,cz],[cx,host.height+8,cz],0.3,-1);
    g.parts.push({kind:'spire',x,hostX:x,baseY:host.height,tipY:tip,centre:[cx,host.height,cz],
      firstIndex:first,indexCount:g.idx.length-first});
  }
  // A04's grounded companion enclosure, A05's actual rib/glass construction.
  {
    const x=901,radius=25,height=13,[cx,,cz]=place(x,700),first=g.idx.length,segments=32,rings=8;
    ring(cx,cz,0,1,radius,0,segments);
    const p=(j,k)=>{const a=j/segments*2*Math.PI,t=k/rings*Math.PI/2;
      return [cx+radius*Math.cos(t)*Math.cos(a),1+12*Math.sin(t),cz+radius*Math.cos(t)*Math.sin(a)];};
    const normal=(j,k)=>{const a=j/segments*2*Math.PI,t=k/rings*Math.PI/2;
      return unit([Math.cos(t)*Math.cos(a)/25,Math.sin(t)/12,Math.cos(t)*Math.sin(a)/25]);};
    batch=g.batches[0];
    for(let k=0;k<rings;k++)for(let j=0;j<segments;j++){
      const n=normal(j+0.5,k+0.5),uv=(j,k)=>[j*1.5,k];
      if(k===rings-1)triangle([p(j,k),p(j+1,k),[cx,13,cz]],[uv(j,k),uv(j+1,k),uv(j+0.5,rings)],n,
        [normal(j,k),normal(j+1,k),[0,1,0]]);
      else quad([p(j,k),p(j+1,k),p(j+1,k+1),p(j,k+1)],
        [uv(j,k),uv(j+1,k),uv(j+1,k+1),uv(j,k+1)],n,
        [normal(j,k),normal(j+1,k),normal(j+1,k+1),normal(j,k+1)]);
    }
    for(let j=0;j<segments;j+=2)for(let k=0;k<rings;k++)beam(p(j,k),p(j,k+1),0.24);
    // Horizontal ring beams tie the radial ribs together.
    for(const k of [2,4,6])for(let j=0;j<segments;j++)beam(p(j,k),p(j+1,k),0.15);
    g.parts.push({kind:'dome',x,radius,height,groundY:0,centre:[cx,0,cz],
      firstIndex:first,indexCount:g.idx.length-first});
  }
  // Two related short barrel halls. BOTH ends are open: no glass/opaque end cap
  // can cut the train. Grounded plinths, recessed infill and supported platform
  // slabs flank the same 4m slot; structure reads at distance, not as a tall box.
  for(const [i,t] of cityTerminals(E).entries()){
    const first=g.idx.length,f=t.forward,right=[f[2],0,-f[0]],up=[0,1,0];
    const P=(u,y,s)=>add(add(t.centre,mul(right,u)),add([0,y,0],mul(f,s)));
    const plinthHeight=1.2,slabThickness=1.1,bayTop=t.platformY-slabThickness;
    for(const sign of [-1,1]){
      // Same y0 footing and platform top, with a readable load-bearing hierarchy.
      box(P(sign*8,plinthHeight/2-t.platformY,0),[right,up,f],[6,plinthHeight/2,38],-5);
      // Infill sits 1.6m behind the outer piers, creating actual shaded recesses.
      box(P(sign*7.2,(plinthHeight+bayTop)/2-t.platformY,0),[right,up,f],
        [5.2,(bayTop-plinthHeight)/2,38],-4);
      box(P(sign*8,-slabThickness/2,0),[right,up,f],[6,slabThickness/2,38]);
      for(const s of [-37.4,-25,-12.5,0,12.5,25,37.4])
        box(P(sign*13.4,(plinthHeight+bayTop)/2-t.platformY,s),[right,up,f],
          [0.6,(bayTop-plinthHeight)/2,0.6]);
      // Raised perimeter curb outside the passenger platforms.
      box(P(sign*13.8,0.35,0),[right,up,f],[0.2,0.35,38]);
    }
    const slices=16,bays=8;
    const p=(j,s)=>{const a=j/slices*Math.PI;return P(-14*Math.cos(a),11*Math.sin(a),s);};
    const normal=j=>{const a=j/slices*Math.PI;return unit(add(mul(right,-Math.cos(a)/14),[0,Math.sin(a)/11,0]));};
    batch=g.batches[0];
    for(let k=0;k<bays;k++)for(let j=0;j<slices;j++){
      const s=-38+k*76/bays,b=-38+(k+1)*76/bays;
      const pts=[p(j,s),p(j+1,s),p(j+1,b),p(j,b)],
        uv=[[k*3,j],[k*3,j+1],[(k+1)*3,j+1],[(k+1)*3,j]],
        ns=[normal(j),normal(j+1),normal(j+1),normal(j)];
      quad(pts,uv,normal(j+0.5),ns);
      // Open ends expose the INSIDE of the roof from the low standing eye.
      // Retain only interior triangles that pass the same standing-envelope test;
      // exterior backs stay pruned and the material stays back-face culled.
      quad(pts.map(p=>[...p]),uv.map(u=>[...u]),mul(normal(j+0.5),-1),ns.map(n=>mul(n,-1)));
    }
    // A05: real structural arches, purlins and edge beams, not shader-only ribs.
    for(let k=0;k<=bays;k++)for(let j=0;j<slices;j++)beam(p(j,-38+k*76/bays),p(j+1,-38+k*76/bays),0.24);
    for(const j of [0,4,8,12,16])beam(p(j,-38),p(j,38),j===0||j===16?0.30:0.16);
    g.parts.push({kind:'dome',x:i===0?922:1332,terminalId:t.id,centre:[...t.centre],
      height:11,groundY:0,halfLength:38,halfWidth:14,openEnds:true,corridorWidth:4,
      platformY:t.platformY,railY:t.railY,firstIndex:first,indexCount:g.idx.length-first});
  }
  return g;
}
export function buildDistantCity(ctx,{material,order,prune=true}) {
  const geometry=distantCityGeometry(ctx.cameraPosition,{prune}),e=ctx.entity('distant-city');
  const meshes=geometry.batches.map(batch=>{
    const mesh=ctx.mesh(batch.p,batch.n,batch.uv,batch.idx);
    const m=material(ctx,`distant-city-${batch.name}`,FS_DISTANT_CITY,
      {blend:false,depthTest:true,depthWrite:true,cull:ctx.pc.CULLFACE_BACK});
    // Preserve the original root render/mesh API; the second material is a child.
    const target=batch.name==='glass'?e:ctx.entity(`distant-city-${batch.name}`,e);
    ctx.addRender(target,mesh,m,order);return mesh;
  });
  return {e,mesh:meshes[0],meshes,geometry,
    cost:{draws:meshes.length,triangles:geometry.idx.length/3,textureBytes:0}};
}

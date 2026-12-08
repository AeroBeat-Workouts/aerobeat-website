// Fixed-world, reference-driven architecture: A01 curved curtain walls, A02 supported
// planting, A03 attached service masts, A04/A05 grounded ribbed enclosures.
// Reuse the world's photographic sky; reference-only architecture art is never sampled.
// Only the existing conservative standing-envelope filter removes static faces;
// actual engine/stereo coverage belongs to integration QA.
import { photoYawFor } from './sky.js';
import { cityTerminals, appendCityTerminals } from './city-structures.js';
export { cityTerminals };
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
    if(vUv.x < -5.5) c=vec3(0.23,0.63,0.09); // real planted site apron
    else if(vUv.x < -4.5) c=vec3(0.38,0.41,0.38); // grounded stone plinth
    else if(vUv.x < -3.5) c=vec3(0.25,0.30,0.29); // recessed structural bays
    else if(vUv.x < -2.5) c=vec3(0.14,0.19,0.20);
    else if(vUv.x < -1.5) c=vec3(0.20,0.56,0.075);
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
    // Derrick's cobalt companion is a deliberate material adaptation of A04,
    // not a claim that the original pale biome photograph is saturated blue.
    if(vUv.y < -16.0){
      vec3 blueBody=vec3(0.018,0.24,0.96)*(0.82+0.18*max(n.y,0.0));
      c=mix(blueBody,sky*vec3(0.08,0.32,1.0),0.32+0.28*grazing);
    }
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
  // A real shared apron, not a y=0 label against a sky-coloured far floor.
  // All feet enter this solid terrace; its upper land surface stays visible in
  // the same structure batch. The parent's floor still owns the wider landscape.
  {
    const first=g.idx.length,steps=24,inner=712,outer=790,top=0.08,bottom=-1.2;
    const P=(j,d,y)=>{const a=bearing(760+(928-760)*j/steps);return [E.x+d*Math.sin(a),y,E.z-d*Math.cos(a)];};
    batch=g.batches[1];
    for(let j=0;j<steps;j++){
      opaque([P(j,inner,top),P(j,outer,top),P(j+1,outer,top),P(j+1,inner,top)],[0,1,0],-6);
      opaque([P(j,inner,bottom),P(j+1,inner,bottom),P(j+1,outer,bottom),P(j,outer,bottom)],[0,-1,0],-5);
      for(const [d,sign] of [[inner,-1],[outer,1]]){
        const a=bearing(760+(928-760)*(j+0.5)/steps);
        opaque([P(j,d,bottom),P(j+1,d,bottom),P(j+1,d,top),P(j,d,top)],[Math.sin(a)*sign,0,-Math.cos(a)*sign],-5);
      }
    }
    for(const [j,sign] of [[0,-1],[steps,1]]){
      const a=bearing(760+(928-760)*j/steps);
      opaque([P(j,inner,bottom),P(j,outer,bottom),P(j,outer,top),P(j,inner,top)],[Math.cos(a)*sign,0,Math.sin(a)*sign],-5);
    }
    g.parts.push({kind:'ground',topY:top,bottomY:bottom,innerRadius:inner,outerRadius:outer,
      bearingRange:[760,928],firstIndex:first,indexCount:g.idx.length-first});
  }
  const towers=[[783,451,15,true],[810,427,15,true],[829,456,12,false],[842,448,9,false],
    [855,437,13,false],[869,466,9,false],[879,481,8,false],[887,451,8,false],
    [897,478,10,false],[908,488,8,false],[820,480,9,false],[861,478,9,false]];
  const hosts=new Map();
  towers.forEach(([x,row,width,garden],i)=>{
    const [cx,,cz]=place(x),h=E.y+CITY_DISTANCE*Math.tan(elevation(row));
    const r=CITY_DISTANCE*Math.tan(width/2048*Math.PI),aspect=[1,0.88,0.94][i%3];
    const masted=x===855||x===887,family=garden?'planted-terrace':masted?'masted-shoulder':'curved-glass';
    const first=g.idx.length,front=unit([-cx+E.x,0,-cz+E.z]),right=[front[2],0,-front[0]],up=[0,1,0];
    const P=(u,y,v)=>add([cx,y,cz],add(mul(right,u),mul(front,v)));
    const B=(u,y,v,w,dy,d,tag=-1)=>box(P(u,y,v),[right,up,front],[w,dy,d],tag);
    let outline,levels;
    if(garden){
      // A02: full-height planted rectangular terrace stacks, with two LARGE
      // setbacks. Not another cylinder with a thin green cap.
      outline=[[r*1.05,r*0.75],[-r*1.05,r*0.75],[-r*1.05,-r*0.75],[r*1.05,-r*0.75]];
      levels=[{y:3,s:1},{y:h*0.56,s:1},{y:h*0.56,s:0.82,shift:r*0.16},
        {y:h*0.81,s:0.82,shift:r*0.16},{y:h*0.81,s:0.62,shift:r*0.32},{y:h-1,s:0.62,shift:r*0.32}];
    }else if(masted){
      // A03: rounded RECTANGULAR corners, broad flat glazing, stepped shoulders
      // and independent vertical blade cores. Only these two carry roof masts.
      const w=r,d=r*0.63,corner=r*0.26;outline=[];
      for(let q=0;q<4;q++)for(let j=0;j<=3;j++){
        const a=(q+j/3)*Math.PI/2,c=[[w-corner,d-corner],[-w+corner,d-corner],[-w+corner,-d+corner],[w-corner,-d+corner]][q];
        outline.push([c[0]+corner*Math.cos(a),c[1]+corner*Math.sin(a),Math.cos(a),Math.sin(a)]);
      }
      levels=[{y:3,s:1},{y:h*0.70,s:1},{y:h*0.70,s:0.73},
        {y:h*0.92,s:0.73},{y:h*0.92,s:0.48},{y:h-1,s:0.48}];
    }else{
      // A01: true smooth curved curtain walls with a broad swelling middle and
      // narrowed shoulder, unlike the planar terraced and blade-core families.
      outline=Array.from({length:24},(_,j)=>{const a=j/24*2*Math.PI;
        return [r*Math.cos(a),r*aspect*Math.sin(a),Math.cos(a),Math.sin(a)/aspect];});
      levels=[{y:3,s:0.94},{y:h*0.18,s:1.04},{y:h*0.68,s:1.06},{y:h-1,s:0.90}];
    }
    const at=(q,l)=>P(q[0]*l.s+(l.shift||0),l.y,q[1]*l.s);
    const lengths=[0];for(let j=0;j<outline.length;j++)lengths.push(lengths.at(-1)+Math.hypot(...sub(outline[(j+1)%outline.length].slice(0,2),outline[j].slice(0,2))));
    const glazingFirstIndex=g.idx.length;batch=g.batches[0];
    for(let k=0;k<levels.length-1;k++)for(let j=0;j<outline.length;j++){
      const a=outline[j],b=outline[(j+1)%outline.length],lo=levels[k],hi=levels[k+1],dy=hi.y-lo.y;
      const pts=[at(a,lo),at(b,lo),at(b,hi),at(a,hi)],n=unit(cross(sub(pts[3],pts[0]),sub(pts[1],pts[0])));
      const smooth=q=>{const ny=((lo.s-hi.s)*(q[0]*q[2]+q[1]*q[3])+((lo.shift||0)-(hi.shift||0))*q[2])/dy;
        return unit(add(add(mul(right,q[2]),mul(front,q[3])),[0,ny,0]));};
      const uv=[[lengths[j]/2.6,128*(i+1)+(lo.y-3)/3.8],[lengths[j+1]/2.6,128*(i+1)+(lo.y-3)/3.8],
        [lengths[j+1]/2.6,128*(i+1)+(hi.y-3)/3.8],[lengths[j]/2.6,128*(i+1)+(hi.y-3)/3.8]];
      quad(pts,uv,n,!garden&&dy>0?[smooth(a),smooth(b),smooth(b),smooth(a)]:undefined);
    }
    const glazingIndexCount=g.idx.length-glazingFirstIndex,terraceLevels=[];
    batch=g.batches[1];
    if(garden){
      B(0,0.95,0,r*1.05+1.5,2.15,r*0.75+1.5); // -1.2 through real apron top
      const levelAt=y=>y>=h*0.81?levels[4]:y>=h*0.56?levels[2]:levels[0];
      for(let y=10.6;y<h-4;y+=7.6)terraceLevels.push(y);
      terraceLevels.push(h-0.7);
      for(const [level,y] of terraceLevels.entries()){
        const l=levelAt(y),shift=l.shift||0,w=r*1.05*l.s,d=r*0.75*l.s;
        B(shift,y-0.24,0,w+2.1,0.24,d+2.1);
        B(shift,y+0.4,d+0.9,w*0.90,0.4,0.55);
        for(const sign of [-1,1])B(shift+sign*(w+0.9),y+0.4,0,0.55,0.4,d*0.72);
        // Solid eight-face foliage clusters root INSIDE supported planter troughs
        // and droop over the edge. No vegetation billboards or floating disks.
        for(let clump=0;clump<4;clump++){
          const u=clump<3?shift+(clump-1)*w*0.58:shift+(level%2?1:-1)*(w+0.9);
          const v=clump<3?d+0.9:0,p=P(u,y+0.65,v),wide=1.9+(level+clump)%3*0.45;
          const rim=[P(u-wide,y+0.65,v),P(u,y+0.65,v+0.8),P(u+wide,y+0.65,v),P(u,y+0.65,v-0.8)];
          const top=add(p,[0,0.8+(level%2)*0.35,0]),bottom=add(add(p,[0,-1.7-(level+clump)%3*0.65,0]),mul(front,0.25));
          for(let q=0;q<4;q++)for(const tip of [top,bottom]){
            const a=rim[q],b=rim[(q+1)%4],mid=mul(add(add(a,b),tip),1/3);
            triangle([a,b,tip],[[-2,0],[-2,0],[-2,0]],sub(mid,mul(add(top,bottom),0.5)));
          }
        }
      }
    }else if(masted){
      B(0,0.95,0,r+1.2,2.15,r*0.63+1.2);
      for(const [sign,top] of [[-1,h*0.88],[1,h*0.66]])B(sign*r*0.84,(3+top)/2,0,r*0.12,(top-3)/2,r*0.68);
      B(0,h-0.35,0,r*0.48+0.4,0.65,r*0.63*0.48+0.4);
    }else{
      ring(cx,cz,-1.2,3.1,r+0.8,0,24);
      // Ring helper uses world axes; the glass's local ellipse rotates with its
      // facade, so a circular cap covers both without a visible open crown.
      ring(cx,cz,h-1.1,h+0.35,r*0.91+0.3,0,24);
      ring(cx,cz,h+0.35,h+1.1,r*0.91+0.3,r*0.91-0.3,24);
    }
    const part={kind:'tower',family,x,height:h,radius:r,aspect,topScale:levels.at(-1).s,garden,groundY:0,baseY:-1.2,siteY:0.08,
      crownY:h,crownHeight:1.5,glazingId:i+1,glazingFirstIndex,glazingIndexCount,terraceLevels,
      centre:[cx,h/2,cz],firstIndex:first,indexCount:g.idx.length-first};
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
    // Approved relocation: gap after the cliff (x685), BEFORE the city (x783).
    // 144m diameter / 46m high, not the old 50m x 13m companion at x901.
    const x=728,distance=650,radius=72,height=46,[cx,,cz]=place(x,distance),first=g.idx.length,segments=32,rings=8;
    ring(cx,cz,-1.2,0.08,radius+6,0,segments,-6);
    ring(cx,cz,-1.2,1,radius+0.7,0,segments);
    const p=(j,k)=>{const a=j/segments*2*Math.PI,t=k/rings*Math.PI/2;
      return [cx+radius*Math.cos(t)*Math.cos(a),1+(height-1)*Math.sin(t),cz+radius*Math.cos(t)*Math.sin(a)];};
    const normal=(j,k)=>{const a=j/segments*2*Math.PI,t=k/rings*Math.PI/2;
      return unit([Math.cos(t)*Math.cos(a)/radius,Math.sin(t)/(height-1),Math.cos(t)*Math.sin(a)/radius]);};
    batch=g.batches[0];
    for(let k=0;k<rings;k++)for(let j=0;j<segments;j++){
      const n=normal(j+0.5,k+0.5),uv=(j,k)=>[j*1.5,k-64]; // blue glass material type, not a new batch
      if(k===rings-1)triangle([p(j,k),p(j+1,k),[cx,height,cz]],[uv(j,k),uv(j+1,k),uv(j+0.5,rings)],n,
        [normal(j,k),normal(j+1,k),[0,1,0]]);
      else quad([p(j,k),p(j+1,k),p(j+1,k+1),p(j,k+1)],
        [uv(j,k),uv(j+1,k),uv(j+1,k+1),uv(j,k+1)],n,
        [normal(j,k),normal(j+1,k),normal(j+1,k+1),normal(j,k+1)]);
    }
    for(let j=0;j<segments;j+=2)for(let k=0;k<rings;k++)beam(p(j,k),p(j,k+1),0.60);
    // Horizontal ring beams tie the radial ribs together.
    for(const k of [2,4,6])for(let j=0;j<segments;j++)beam(p(j,k),p(j+1,k),0.40);
    g.parts.push({kind:'dome',id:'blue-companion',x,distance,radius,height,groundY:0,baseY:-1.2,siteY:0.08,centre:[cx,0,cz],
      firstIndex:first,indexCount:g.idx.length-first});
  }
  // Share the existing city batches and standing-face filter with both terminals.
  appendCityTerminals(E, {
    g, box, beam, quad,
    setBatch: name => { batch = g.batches.find(b => b.name === name); }
  });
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

// Authored stationary far city, matching V4d's tower/dome bearings and palette.
// One merged opaque mesh: no sky/land crop, painted bridge, textures or billboarding.
// Static faces conservatively removed only outside R2m / 0.6–2.2m eye envelope.
// All positions are fixed at build time; actual stereo/coverage remains parent QA.
export const CITY_DISTANCE = 750;
export const FS_DISTANT_CITY = `
precision highp float;
uniform vec3 view_position;
varying vec3 vNormal; varying vec3 vWorld; varying vec2 vUv;
void main(){
  vec3 n=normalize(vNormal);
  vec3 c=vec3(0.24,0.66,0.72);
  if(vUv.x < 0.0) c=vec3(0.28,0.48,0.17);
  else {
    float ribs=step(0.88,fract(vUv.x*16.0));
    float floors=step(0.90,fract(vUv.y));
    c=mix(c,vec3(0.86,0.94,0.89),max(ribs,floors)*0.82);
    if(vUv.x > 2.0) c=mix(c,vec3(0.81,0.94,0.87),0.4);
  }
  c *= 0.72+0.28*max(dot(n,normalize(vec3(0.55,0.8,0.3))),0.0);
  c=mix(c,vec3(0.80,0.90,0.93),1.0-exp(-length(vWorld-view_position)/1900.0));
  gl_FragColor=vec4(c,1.0);
}`;
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
// Panorama pixels are a placement reference, never a surface texture.
const bearing=x=>(x/2048-.5)*2*Math.PI;
const elevation=y=>(.5-y/1024)*Math.PI;
export function distantCityGeometry(E={x:0,y:1.6,z:0},{prune=true}={}) {
  const g={p:[],n:[],uv:[],idx:[],parts:[]};
  function triangle(pts,uv,desired) {
    let n=cross(sub(pts[1],pts[0]),sub(pts[2],pts[0]));
    if(dot(n,desired)<0) {[pts[1],pts[2]]=[pts[2],pts[1]];[uv[1],uv[2]]=[uv[2],uv[1]];n=n.map(v=>-v);}
    const len=Math.hypot(...n); if(len<1e-8) return;
    n=n.map(v=>v/len);
    const c=[0,1,2].map(k=>pts.reduce((s,p)=>s+p[k],0)/3),eye=n[1]>=0?2.2:.6;
    if(prune && dot(n,[-c[0],eye-c[1],-c[2]])+2*Math.hypot(n[0],n[2])<=0) return;
    const b=g.p.length/3;
    pts.forEach((p,i)=>{g.p.push(...p);g.n.push(...n);g.uv.push(...uv[i]);});g.idx.push(b,b+1,b+2);
  }
  function quad(p,u,n){triangle([p[0],p[1],p[2]],[u[0],u[1],u[2]],n);triangle([p[0],p[2],p[3]],[u[0],u[2],u[3]],n);}
  const place=(x,d=CITY_DISTANCE)=>[E.x+d*Math.sin(bearing(x)),0,E.z-d*Math.cos(bearing(x))];
  // [centre pixel, top pixel, width pixel, roof garden]. North-left cluster in V4d.
  const towers=[[783,451,15,true],[810,427,15,true],[829,456,12,false],[842,448,9,false],
    [855,437,13,false],[869,466,9,false],[879,481,8,false],[887,451,8,false],
    [897,478,10,false],[908,488,8,false],[820,480,9,false],[861,478,9,false]];
  for(const [x,row,width,garden] of towers) {
    const [cx,,cz]=place(x),h=E.y+CITY_DISTANCE*Math.tan(elevation(row));
    const r=CITY_DISTANCE*Math.tan(width/2048*Math.PI),segments=12,first=g.idx.length;
    // Slightly tapered glass cylinder, all bottoms buried in the far floor.
    for(let j=0;j<segments;j++) {
      const a=j/segments*2*Math.PI,b=(j+1)/segments*2*Math.PI;
      const ring=(q,y,rr)=>[cx+Math.cos(q)*rr,y,cz+Math.sin(q)*rr];
      quad([ring(a,0,r),ring(b,0,r),ring(b,h,r*.86),ring(a,h,r*.86)],
        [[j/segments,0],[(j+1)/segments,0],[(j+1)/segments,h/8],[j/segments,h/8]],
        [Math.cos((a+b)/2),.01,Math.sin((a+b)/2)]);
      triangle([[cx,h,cz],ring(a,h,r*.86),ring(b,h,r*.86)],garden?[[-1,0],[-1,0],[-1,0]]:[[0,0],[0,0],[0,0]],[0,1,0]);
    }
    g.parts.push({kind:'tower',x,height:h,radius:r,centre:[cx,h/2,cz],firstIndex:first,indexCount:g.idx.length-first});
  }
  // The two thin spires are geometry too, not painted strokes extending into the sky.
  for(const [x,row] of [[855,415],[887,433]]) {
    const [cx,,cz]=place(x),h=E.y+CITY_DISTANCE*Math.tan(elevation(row)),r=1.1;
    for(let j=0;j<6;j++) {
      const a=j*Math.PI/3,b=(j+1)*Math.PI/3;
      triangle([[cx+r*Math.cos(a),0,cz+r*Math.sin(a)],[cx+r*Math.cos(b),0,cz+r*Math.sin(b)],[cx,h,cz]],
        [[0,0],[0,0],[0,h/8]],[Math.cos((a+b)/2),0,Math.sin((a+b)/2)]);
    }
  }
  // Ribbed greenhouse domes at the city end and a small east station at the bridge end.
  for(const [x,radius,height,distance,base] of [[901,25,13,700,0],[922,23,12,660,0],[1332,10,5,509,11.34]]) {
    const [cx,,cz]=place(x,distance),first=g.idx.length,segments=24,rings=6;
    const p=(j,k)=>{const a=j/segments*2*Math.PI,v=k/rings*Math.PI/2;return [cx+radius*Math.cos(v)*Math.cos(a),base+height*Math.sin(v),cz+radius*Math.cos(v)*Math.sin(a)];};
    for(let k=0;k<rings;k++) for(let j=0;j<segments;j++) {
      const n=[Math.cos((j+.5)/segments*2*Math.PI),.3,Math.sin((j+.5)/segments*2*Math.PI)];
      const uv=(j,k)=>[3+j/segments,k*1.5];
      if(k===rings-1) triangle([p(j,k),p(j+1,k),[cx,base+height,cz]],[uv(j,k),uv(j+1,k),uv(j+.5,rings)],n);
      else quad([p(j,k),p(j+1,k),p(j+1,k+1),p(j,k+1)],[uv(j,k),uv(j+1,k),uv(j+1,k+1),uv(j,k+1)],n);
    }
    g.parts.push({kind:'dome',x,radius,height,centre:[cx,base,cz],firstIndex:first,indexCount:g.idx.length-first});
  }
  return g;
}
export function buildDistantCity(ctx,{material,order,prune=true}) {
  const geometry=distantCityGeometry(ctx.cameraPosition,{prune}),e=ctx.entity('distant-city');
  const mesh=ctx.mesh(geometry.p,geometry.n,geometry.uv,geometry.idx);
  const m=material(ctx,'distant-city',FS_DISTANT_CITY,{blend:false,depthTest:true,depthWrite:true,cull:ctx.pc.CULLFACE_BACK});
  ctx.addRender(e,mesh,m,order);
  return {e,mesh,geometry,cost:{draws:1,triangles:geometry.idx.length/3,textureBytes:0}};
}

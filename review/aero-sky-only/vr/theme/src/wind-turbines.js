// Approved N1/N2/N3 reference-driven rear landscape. Metres; north -Z, south +Z.
// Editable model is this generator. No photographic textures or new allocations.
export const WIND_FARM = Object.freeze({
  bounds: Object.freeze({ x0: -220, x1: 220, z0: 65, z1: 395 }),
  columns: 80, rows: 60, angularSpeed: 0.46, // 4.39 rpm, moderate large-machine speed
  turbines: Object.freeze([
    { x: -112, z: 145, height: 42, radius: 22 },
    { x: 8, z: 204, height: 48, radius: 24 },
    { x: 112, z: 151, height: 43, radius: 22 },
    { x: -146, z: 300, height: 49, radius: 25 },
    { x: 142, z: 301, height: 47, radius: 24 },
  ].map(Object.freeze)),
});
const TAU = Math.PI * 2;
const smooth = (x) => { x = Math.max(0, Math.min(1, x)); return x*x*(3-2*x); };
const empty = () => ({ p: [], n: [], uv: [], idx: [] });

/** Smooth, compact-support hill field. Boundary is buried 3cm in existing y=0 land.
 * No skirts: only a continuous upward-facing top; the old land closes its perimeter.
 * Every point is inside the actual R600m terrain and entirely south of standing/flowers.
 */
export function hillHeight(x, z) {
  const { x0, x1, z0, z1 } = WIND_FARM.bounds;
  const edge = smooth((x-x0)/45)*smooth((x1-x)/45)*smooth((z-z0)/55)*smooth((z1-z)/60);
  // Three unequal curved ridge runs, not isolated radially symmetric summits.
  // Knots at X=-210,-140,...,210 author crest Z/height/fore-width/back-width.
  // C1 cubic spines carry broad shoulders through shallow saddles; no height noise.
  const ridge = knots => {
    const u=Math.max(0,Math.min(5.999999,(x+210)/70)),i=Math.floor(u),t=u-i;
    const sample=k=>knots[Math.max(0,Math.min(6,k))];
    const values=[0,1,2,3].map(k=>{
      const a=sample(i)[k],b=sample(i+1)[k];
      const m=(sample(i+1)[k]-sample(i-1)[k])*.5,n=(sample(i+2)[k]-sample(i)[k])*.5;
      return (2*t**3-3*t*t+1)*a+(t**3-2*t*t+t)*m+(-2*t**3+3*t*t)*b+(t**3-t*t)*n;
    });
    const [crest,height,front,back]=values,q=(z-crest)/(z<crest?front:back);
    return Math.max(0,height)*Math.exp(-q*q*(1+.18*Math.abs(q)));
  };
  const near=ridge([[130,0,35,45],[148,9,32,38],[136,6,38,40],[151,7,34,44],[126,11,30,39],[145,13,35,44],[163,0,35,40]]);
  const middle=ridge([[214,0,45,52],[222,18,46,52],[201,14,36,49],[234,16,49,56],[216,24,38,52],[239,20,38,50],[244,0,45,50]]);
  const far=ridge([[305,0,56,58],[316,33,54,63],[303,26,47,59],[322,22,55,60],[290,39,45,57],[310,34,51,65],[332,0,55,64]]);
  // Smooth maximum joins overlapping shoulders without summing inflated peaks.
  const join=(a,b)=>{const k=Math.min(3,a,b);return Math.max(a,b)+(k>0?Math.max(0,k-Math.abs(a-b))**2/(4*k):0);};
  return edge*join(join(near,middle),far)-0.03;
}

function vertex(g, p, uv = [0, 0]) {
  const i = g.p.length/3; g.p.push(...p); g.n.push(0,0,0); g.uv.push(...uv); return i;
}
function face(g, a, b, c, outward) {
  if (outward) {
    const p = g.p, ax=p[b*3]-p[a*3], ay=p[b*3+1]-p[a*3+1], az=p[b*3+2]-p[a*3+2];
    const bx=p[c*3]-p[a*3], by=p[c*3+1]-p[a*3+1], bz=p[c*3+2]-p[a*3+2];
    if ((ay*bz-az*by)*outward[0]+(az*bx-ax*bz)*outward[1]+(ax*by-ay*bx)*outward[2]<0) [b,c]=[c,b];
  }
  g.idx.push(a,b,c);
}
function normals(g) {
  for (let i=0;i<g.idx.length;i+=3) {
    const [a,b,c]=g.idx.slice(i,i+3).map(v=>v*3), p=g.p;
    const u=[p[b]-p[a],p[b+1]-p[a+1],p[b+2]-p[a+2]], v=[p[c]-p[a],p[c+1]-p[a+1],p[c+2]-p[a+2]];
    const n=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]];
    // Angle-weighted normals avoid a long span face overwhelming the very thin
    // trailing-edge neighbour at the narrow tip.
    const len=Math.hypot(...n);
    for (const j of [a,b,c]) {
      const others=[a,b,c].filter(k=>k!==j);
      const e=others.map(k=>[p[k]-p[j],p[k+1]-p[j+1],p[k+2]-p[j+2]]);
      const angle=Math.acos(Math.max(-1,Math.min(1,e[0].reduce((s,v,k)=>s+v*e[1][k],0)/(Math.hypot(...e[0])*Math.hypot(...e[1])))));
      for(let k=0;k<3;k++) g.n[j+k]+=n[k]/len*angle;
    }
  }
  for (let i=0;i<g.n.length;i+=3) {
    const l=Math.hypot(...g.n.slice(i,i+3));
    if(l<1e-12) throw new Error('windfarm: zero normal');
    for(let j=0;j<3;j++) g.n[i+j]/=l;
  }
}
/** Closed ring loft with explicit end caps; no collapsed pole triangles. */
function loft(g, rings, uv, centerAt, capNormals) {
  const ids=rings.map(r=>r.map(p=>vertex(g,p,uv))), m=ids[0].length;
  for(let j=0;j<ids.length-1;j++) for(let k=0;k<m;k++) {
    const next=(k+1)%m, center=centerAt(j+0.5);
    const midpoint=rings[j][k].map((v,i)=>(v+rings[j+1][next][i])*0.5-center[i]);
    face(g,ids[j][k],ids[j][next],ids[j+1][next],midpoint);
    face(g,ids[j][k],ids[j+1][next],ids[j+1][k],midpoint);
  }
  for(const [j,outward] of [[0,capNormals[0]],[ids.length-1,capNormals[1]]]) {
    const center=rings[j].reduce((a,p)=>a.map((v,k)=>v+p[k]/m),[0,0,0]);
    const c=vertex(g,center,uv);
    for(let k=0;k<m;k++) face(g,c,ids[j][k],ids[j][(k+1)%m],outward);
  }
}
function roundBody(g, axis, cx, cy, cz, profile, tag=0, segments=16) {
  const rings=profile.map(([s,rx,ry=rx])=>Array.from({length:segments},(_,j)=>{
    const a=j/segments*TAU;
    return axis==='y'?[cx+rx*Math.cos(a),cy+s,cz+ry*Math.sin(a)]
      :[cx+rx*Math.cos(a),cy+ry*Math.sin(a),cz+s];
  }));
  const centerAt=(j)=>{
    const lo=Math.floor(j), hi=Math.ceil(j), s=(profile[lo][0]+profile[hi][0])*0.5;
    return axis==='y'?[cx,cy+s,cz]:[cx,cy,cz+s];
  };
  loft(g,rings,[tag,0],centerAt,axis==='y'?[[0,-1,0],[0,1,0]]:[[0,0,-1],[0,0,1]]);
}

// Closed thick airfoils, not flat tapered triangles. Circular root transitions to
// cambered airfoil; maximum chord near 25% span, narrow swept/twisted outer tips.
function blade(g,t,hubY,bladeIndex) {
  const phase=bladeIndex*TAU/3, co=Math.cos(phase), si=Math.sin(phase);
  const center=[t.x,hubY], R=t.radius;
  const stations=[ // radial fraction, chord/R, thickness/chord, pitch in degrees
    [.042,.054,.92,24],[.085,.065,.65,22],[.15,.091,.32,17],
    [.25,.112,.22,12],[.43,.103,.17,8],[.65,.077,.14,5],
    [.85,.045,.12,2],[.97,.018,.10,0],[1,.003,.10,0],
  ];
  const contour=[];
  for(let k=0;k<=6;k++) contour.push([0.5-0.5*Math.cos(k*Math.PI/6),1]);
  for(let k=5;k>=1;k--) contour.push([0.5-0.5*Math.cos(k*Math.PI/6),-1]);
  const transform=(x,y,z)=>[t.x+x*co-y*si,hubY+x*si+y*co,t.z-4.0+z];
  const rings=stations.map(([r,ch,th,pitch])=>contour.map(([u,side])=>{
    const chord=ch*R, a=pitch*Math.PI/180;
    // Closed NACA-like section. Rounded leading edge and sharp trailing edge.
    const yt=5*th*(.2969*Math.sqrt(u)-.126*u-.3516*u*u+.2843*u**3-.1036*u**4);
    const thick=Math.max(0,yt)*chord*side;
    const camber=.018*chord*4*u*(1-u), x=(u-.30)*chord;
    const sweep=-.028*R*r*r;
    return transform(x*Math.cos(a)-(thick+camber)*Math.sin(a)+sweep,
      r*R,x*Math.sin(a)+(thick+camber)*Math.cos(a)-.022*R*r*r);
  }));
  const centerAt=(j)=>{
    const r=(stations[Math.floor(j)][0]+stations[Math.ceil(j)][0])*0.5;
    return transform(-.028*R*r*r,r*R,-.022*R*r*r);
  };
  // Outward caps along the span; all faces retained through full rotation.
  loft(g,rings,center,centerAt,[[si,-co,0],[-si,co,0]]);
}

/** Exact triangulated top height, used for supports (not just analytic hillHeight).
 * This matches the fixed diagonal in hill triangles, avoiding float/contact gaps.
 */
export function terrainHeight(x,z) {
  const b=WIND_FARM.bounds, nx=WIND_FARM.columns, nz=WIND_FARM.rows;
  const sx=(x-b.x0)/(b.x1-b.x0)*nx, sz=(z-b.z0)/(b.z1-b.z0)*nz;
  if(sx<0||sx>nx||sz<0||sz>nz) return 0;
  const ix=Math.min(nx-1,Math.floor(sx)), iz=Math.min(nz-1,Math.floor(sz));
  const u=sx-ix,v=sz-iz,dx=(b.x1-b.x0)/nx,dz=(b.z1-b.z0)/nz;
  const X=b.x0+ix*dx,Z=b.z0+iz*dz;
  const a=hillHeight(X,Z),bb=hillHeight(X+dx,Z),c=hillHeight(X+dx,Z+dz),d=hillHeight(X,Z+dz);
  return u>=v?a+(bb-a)*u+(c-bb)*v:a+(c-d)*u+(d-a)*v;
}
export function rotorAngle(center,time) {
  return WIND_FARM.angularSpeed*time + center[0]*.071+center[1]*.037;
}
export function rotateRotorPoint(p,center,time) {
  const angle=rotorAngle(center,time);
  const c=Math.cos(angle),s=Math.sin(angle),x=p[0]-center[0],y=p[1]-center[1];
  return [center[0]+c*x-s*y,center[1]+s*x+c*y,p[2]];
}
export function windFarmGeometry() {
  const hills=empty(),machines=empty(),rotors=empty(),b=WIND_FARM.bounds;
  const nx=WIND_FARM.columns,nz=WIND_FARM.rows;
  for(let j=0;j<=nz;j++) for(let i=0;i<=nx;i++) {
    const x=b.x0+(b.x1-b.x0)*i/nx,z=b.z0+(b.z1-b.z0)*j/nz;
    vertex(hills,[x,hillHeight(x,z),z],[x,z]);
  }
  for(let j=0;j<nz;j++) for(let i=0;i<nx;i++) {
    const a=j*(nx+1)+i,bb=a+1,c=bb+nx+1,d=a+nx+1;
    face(hills,a,c,bb);face(hills,a,d,c);
  }
  const turbines=WIND_FARM.turbines.map(t=>({...t,baseY:terrainHeight(t.x,t.z)}));
  const parts=[];
  for(const t of turbines) {
    const y=t.baseY+t.height;
    // Foundations and tower start below the MIN terrain under the full footing,
    // so the visible support perimeter intersects real terrain on every slope.
    let footY=t.baseY;
    for(let j=0;j<32;j++) footY=Math.min(footY,terrainHeight(t.x+2.2*Math.cos(j/32*TAU),t.z+2.2*Math.sin(j/32*TAU)));
    roundBody(machines,'y',t.x,footY,t.z,[[-.55,2.15],[.04,2.15],[.25,1.65]],1);
    roundBody(machines,'y',t.x,footY,t.z,[[-.25,1.45],[.6,1.43],[t.baseY+t.height-1.3-footY,.83]],0,20);
    roundBody(machines,'y',t.x,y-1.65,t.z,[[0,.98],[.55,.98]],1);
    // Continuous round-ended nacelle, fully supported by yaw neck/tower.
    roundBody(machines,'z',t.x,y,t.z,[[-2.2,.45,.55],[-1.6,1.35,1.35],[-.5,1.65,1.5],[2.5,1.55,1.4],[4,1.0,.9],[4.4,.15,.2]],0,20);
    // Short steel main shaft overlaps both nacelle and rotating hub: no floating
    // rotor gap. The shaft is rotationally symmetric and stays in the static batch.
    roundBody(machines,'z',t.x,y,t.z,[[-3.5,.62],[-1.2,.62]],1);
    // Spinner/hub belongs to rotating batch. UV carries pivot XY, not texture UV.
    const start=rotors.p.length/3;
    roundBody(rotors,'z',t.x,y,t.z,[[-5.6,.06],[-5.0,.8],[-4.2,1.28],[-3.5,1.3],[-2.8,.72]],0,20);
    for(let i=start;i<rotors.p.length/3;i++) {rotors.uv[i*2]=t.x;rotors.uv[i*2+1]=y;}
    for(let k=0;k<3;k++) {
      const v0=rotors.p.length/3,i0=rotors.idx.length;
      blade(rotors,t,y,k);
      parts.push({turbine:t,blade:k,vertexStart:v0,vertexEnd:rotors.p.length/3,indexStart:i0,indexEnd:rotors.idx.length});
    }
  }
  for(const g of [hills,machines,rotors]) normals(g);
  // Smooth normals MUST use the complete lattice above. Only submitted static
  // hill indices change: keep iff a face can face any eye in the R2m standing
  // circle, Y0.6..2.2m. No sampled-view/occlusion pruning, no rotor pruning.
  const retained=[];
  for(let i=0;i<hills.idx.length;i+=3) {
    const ids=hills.idx.slice(i,i+3),[a,b,c]=ids.map(id=>hills.p.slice(id*3,id*3+3));
    const u=b.map((v,k)=>v-a[k]),v=c.map((w,k)=>w-a[k]);
    const n=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]];
    const center=a.map((x,k)=>(x+b[k]+c[k])/3),eye=n[1]>=0?2.2:.6;
    const maxFacing=n[0]*-center[0]+n[1]*(eye-center[1])+n[2]*-center[2]+2*Math.hypot(n[0],n[2]);
    if(maxFacing>0)retained.push(...ids);
  }
  hills.idx=retained;
  return {hills,machines,rotors,turbines,bladeParts:parts};
}

export const VS_WIND_ROTOR = `
attribute vec3 aPosition; attribute vec3 aNormal; attribute vec2 aUv0;
uniform mat4 matrix_model; uniform mat4 matrix_viewProjection; uniform mat3 matrix_normal;
uniform float uWindTime;
varying vec3 vWorld; varying vec3 vNormal; varying vec2 vUv;
void main(){
  float angle=${WIND_FARM.angularSpeed.toFixed(6)}*uWindTime+aUv0.x*0.071+aUv0.y*0.037;
  float c=cos(angle),s=sin(angle); mat2 r=mat2(c,s,-s,c);
  vec3 p=aPosition; p.xy=aUv0+r*(p.xy-aUv0);
  vec3 n=aNormal; n.xy=r*n.xy;
  vec4 w=matrix_model*vec4(p,1.0); vWorld=w.xyz;
  vNormal=normalize(matrix_normal*n); vUv=vec2(0.0);
  gl_Position=matrix_viewProjection*w;
}`;
export const FS_WIND_MACHINE = `
precision highp float;
varying vec3 vWorld; varying vec3 vNormal; varying vec2 vUv;
uniform vec3 view_position; uniform vec3 uWindSun;
void main(){
  vec3 N=normalize(vNormal),V=normalize(view_position-vWorld),L=normalize(uWindSun);
  float metal=step(0.5,vUv.x);
  vec3 albedo=mix(vec3(.94,.97,.96),vec3(.62,.71,.73),metal);
  // Approved Aero3 art direction: bright on EVERY face, independent of sun.
  // Gentle view-relative volume retains roundness without a dark rear hemisphere.
  float volume=.94+.06*abs(dot(N,V));
  vec3 col=albedo*volume;
  vec3 H=normalize(L+V); col+=vec3(.8,.87,.88)*pow(max(dot(N,H),0.0),mix(44.0,76.0,metal))*.2;
  float haze=smoothstep(180.0,580.0,length(vWorld-view_position));
  gl_FragColor=vec4(mix(col,vec3(.63,.80,.85),haze*.7),1.0);
}`;

/** Reuse the real filtered meadow + native sky haze, not a second grass recipe. */
export function hillFragment(floorFragment) {
  const replace=(s,a,b)=>{if(s.split(a).length!==2)throw new Error('wind hills: floor shader anchor changed: '+a);return s.replace(a,b);};
  let f=replace(floorFragment,'varying vec3 vWorld;','varying vec3 vWorld; varying vec3 vNormal;');
  f=replace(f,'float wm = smoothstep(0.30, 0.60, wet);','const float wm = 0.0;');
  return replace(f,'vec3 col = mix(gr, w, wm);',`// Hill-only pasture survives FS_FLOOR's intentional >80m flattening.
    // Existing filtered RG wave mixture supplies cover, NOT its caustic B web.
    // Approx.1-12m cover and sub-metre sward; no threshold bands or fake relief.
    vec2 cover=texture2D(uNoise,mat2(.91,-.41,.41,.91)*p*.037+vec2(.13,.47)).rg;
    vec2 sward=texture2D(uNoise,p*.21+vec2(.37,.19)).rg;
    float coverMix=clamp(.5+(cover.r-.5)*1.4+(cover.g-.5)*.65,0.0,1.0);
    vec3 pasture=mix(vec3(.38,.70,.11),vec3(.55,.83,.18),coverMix);
    pasture*=1.0+(sward.r+sward.g-1.0)*.10;
    vec3 hillN=normalize(vNormal);
    // Bright saturated slopes even opposite the sun, not a cloud-shadow fix.
    // Only a gentle geometric roll remains; no solar-facing multiplier.
    float slopeLight=.95+.05*max(hillN.y,0.0);
    // Exactly original grass at buried perimeter; gradual hill-only transition.
    vec3 col=mix(gr,pasture*slopeLight,smoothstep(0.0,7.0,vWorld.y));`);
}

/** Parent contract:
 * buildWindTurbines(ctx,{material,floorFragment:SH.FS_FLOOR,order:ORDER.ground,
 *   sun:[SUNDIR.x,SUNDIR.y,SUNDIR.z]}) -> {hills,machines,rotors,geometry,
 *   materials:[...],update(time)}. Each group is {entity,mesh,material,instance}.
 * Exactly THREE draws, no textures. All vertices world-space; keep entity transforms
 * identity. Parent maintains the existing global uniforms on all returned materials,
 * especially the hills' borrowed uNoise/uAeroSky/uMask/uEye0/uPool/uPanoYaw/uPanoTilt.
 * update(time) only changes one scalar uniform: pass the existing frozen/reduced-motion
 * scene time (0 parks rotors), not wall-clock time. Optional ctx.musicSignal energy
 * eases speed over 2 seconds, up to 1.65x baseline. Integrate speed, never speed*time.
 * A backwards scene-time reset restores the baseline pose. No buffers/entities per update.
 * Parent owns normal ctx teardown + explicit rotor material destruction, as with its
 * other materials. This function does not mutate index/global shader helpers.
 * Static topography is open-bottom and buried around perimeter; moving meshes retain
 * every closed face. Actual parent multiview/stereo/coverage + budgets still required.
 */
export function buildWindTurbines(ctx,{material,floorFragment,order=1,sun=[.62,.72,-.32]}={}) {
  if(typeof material!=='function'||typeof floorFragment!=='string')throw new TypeError('windfarm requires existing material helper and FS_FLOOR');
  const geometry=windFarmGeometry(),pc=ctx.pc;
  const rotorMaterial=new pc.ShaderMaterial({uniqueName:'fa-wind-rotors',vertexGLSL:VS_WIND_ROTOR,fragmentGLSL:FS_WIND_MACHINE,
    attributes:{aPosition:pc.SEMANTIC_POSITION,aNormal:pc.SEMANTIC_NORMAL,aUv0:pc.SEMANTIC_TEXCOORD0}});
  rotorMaterial.blendType=pc.BLEND_NONE;rotorMaterial.depthTest=true;rotorMaterial.depthWrite=true;rotorMaterial.cull=pc.CULLFACE_BACK;
  rotorMaterial.setParameter('uWindTime',0);rotorMaterial.setParameter('uWindSun',sun);rotorMaterial.update();
  const result={geometry,materials:[]};
  for(const kind of ['hills','machines','rotors']) {
    const g=geometry[kind],entity=ctx.entity('wind-'+kind),mesh=ctx.mesh(g.p,g.n,g.uv,g.idx);
    const mat=kind==='rotors'?rotorMaterial:material(ctx,'wind-'+kind,kind==='hills'?hillFragment(floorFragment):FS_WIND_MACHINE,
      {blend:false,depthTest:true,depthWrite:true,cull:pc.CULLFACE_BACK,params:{uWindSun:sun}});
    if(kind==='rotors') {
      // GPU rotation moves vertices beyond the rest-pose AABB. Bound the entire
      // swept discs, not just the initial three blades; normal frustum culling stays on.
      const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
      for(const t of geometry.turbines) {
        const r=t.radius+3,y=t.baseY+t.height;
        [t.x-r,y-r,t.z-7].forEach((v,k)=>min[k]=Math.min(min[k],v));
        [t.x+r,y+r,t.z+1].forEach((v,k)=>max[k]=Math.max(max[k],v));
      }
      mesh.aabb=new pc.BoundingBox(new pc.Vec3(...min.map((v,k)=>(v+max[k])/2)),new pc.Vec3(...min.map((v,k)=>(max[k]-v)/2)));
    }
    const instance=ctx.addRender(entity,mesh,mat,order);
    result[kind]={entity,mesh,material:mat,instance};result.materials.push(mat);
  }
  let previousTime=0,rotorTime=0,energy=0;
  result.update=(time)=>{
    if(!Number.isFinite(time))throw new TypeError('windfarm time must be finite');
    if(ctx.reduced)time=0;
    const signal=ctx.musicSignal;
    const active=signal?.enabled===true&&(signal.playing===true||signal.idle===true);
    const value=signal?.sectionEnergy;
    const target=active&&Number.isFinite(value)&&value>=0&&value<=1?value:0;
    if(time<previousTime) {
      rotorTime=time;energy=0; // Existing frozen/reduced/scene-reset parking contract.
    }else {
      const dt=time-previousTime,decay=Math.exp(-dt/2);
      // Exact integral of the eased energy; repeated/paused frames advance nothing.
      rotorTime+=dt+.65*(target*dt+(energy-target)*2*(1-decay));
      energy=target+(energy-target)*decay;
    }
    previousTime=time;
    rotorMaterial.setParameter('uWindTime',rotorTime);
  };
  return result;
}

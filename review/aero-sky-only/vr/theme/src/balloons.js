// B1: Kupono Kuwamura's CC0 Napa Valley photograph (whole original + credits in
// docs/iteration-3-reference/nature). Editable model is this generator, not a sprite.
// Metres, +Y up, north -Z. Every moving solid retains its full closed surface.
export const BALLOONS = Object.freeze([
  [34, 13, 170, 15, 0], [118, 9, 210, 13, 2], [-58, 19, 190, 11, 4],
].map(Object.freeze));
const RAD = Math.PI / 180, TAU = Math.PI * 2;
const PROFILE = [ // height / total height, radius / total height; B1 rounded crown and tapered skirt
  [-.38,.035],[-.32,.078],[-.22,.16],[-.10,.265],[.04,.35],
  [.18,.39],[.28,.38],[.38,.32],[.45,.225],[.487,.11],[.50,.025],
];
const dot = (a,b) => a.reduce((s,v,k)=>s+v*b[k],0);
const cross = (a,b) => [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const sub = (a,b) => a.map((v,k)=>v-b[k]);
const ray = (b,e) => [Math.sin(b*RAD)*Math.cos(e*RAD),Math.sin(e*RAD),-Math.cos(b*RAD)*Math.cos(e*RAD)];
function checkOrigin(origin) {
  if (!Array.isArray(origin)||origin.length!==3||!origin.every(Number.isFinite)) throw new TypeError('balloon origin must be three finite numbers');
}
/** Exact CPU counterpart to GPU translation; origin is fixed design eye, NOT live head. */
export function balloonPivot(id,time=0,amb=1,origin=[0,1.6,0],beat=0) {
  const [bearing,elev,dist,,phase]=BALLOONS[id];
  const drift=Math.sin(time*.02+phase)*3;
  // Use the remaining drift envelope: beat sway never enlarges the swept bounds.
  return ray(bearing+(drift+beat*(1-Math.abs(drift)/3))*amb,elev+Math.sin(time*.31+phase)*.4*amb)
    .map((v,k)=>origin[k]+v*dist);
}
export function balloonPoint(point,id,time=0,amb=1,origin=[0,1.6,0],beat=0) {
  const rest=balloonPivot(id,0,0,origin),p=balloonPivot(id,time,amb,origin,beat);
  return point.map((v,k)=>v+p[k]-rest[k]);
}
function vertex(g,p,id,tag) {
  const i=g.p.length/3;g.p.push(...p);g.n.push(0,0,0);g.uv.push(id,tag);return i;
}
function face(g,a,b,c,out) {
  const pos=i=>g.p.slice(i*3,i*3+3);
  if(dot(cross(sub(pos(b),pos(a)),sub(pos(c),pos(a))),out)<0) [b,c]=[c,b];
  g.idx.push(a,b,c);
}
// A loft is one closed component. Caps use actual centre vertices, never degenerate poles.
function loft(g,rings,centers,id,tag,capDirections) {
  const ids=rings.map(r=>r.map(p=>vertex(g,p,id,tag))),m=ids[0].length;
  for(let j=0;j<ids.length-1;j++)for(let k=0;k<m;k++) {
    const n=(k+1)%m;
    const out=rings[j][k].map((v,i)=>(v+rings[j+1][n][i]-centers[j][i]-centers[j+1][i])*.5);
    face(g,ids[j][k],ids[j][n],ids[j+1][n],out);
    face(g,ids[j][k],ids[j+1][n],ids[j+1][k],out);
  }
  for(const [j,out] of [[0,capDirections[0]],[rings.length-1,capDirections[1]]]) {
    const c=vertex(g,centers[j],id,tag);
    for(let k=0;k<m;k++)face(g,c,ids[j][k],ids[j][(k+1)%m],out);
  }
}
function box(g,c,size,id,tag) {
  const v=[];
  for(const y of [-1,1])for(const z of [-1,1])for(const x of [-1,1])v.push(vertex(g,c.map((a,k)=>a+[x,y,z][k]*size[k]*.5),id,tag));
  for(const [a,b,cc,d,out] of [[0,1,3,2,[0,-1,0]],[4,6,7,5,[0,1,0]],
    [0,4,5,1,[0,0,-1]],[2,3,7,6,[0,0,1]],[0,2,6,4,[-1,0,0]],[1,5,7,3,[1,0,0]]]) {
    face(g,v[a],v[b],v[cc],out);face(g,v[a],v[cc],v[d],out);
  }
}
function rod(g,a,b,r,id) {
  const axis=sub(b,a),len=Math.hypot(...axis),w=axis.map(v=>v/len);
  let u=cross(w,[0,0,1]);const ul=Math.hypot(...u);u=u.map(v=>v/ul);const v=cross(w,u);
  const rings=[a,b].map(p=>Array.from({length:8},(_,j)=>p.map((x,k)=>x+r*(u[k]*Math.cos(j*TAU/8)+v[k]*Math.sin(j*TAU/8)))));
  loft(g,rings,[a,b],id,2,[w.map(x=>-x),w]);
}
function normals(g) {
  for(let i=0;i<g.idx.length;i+=3) {
    const ids=g.idx.slice(i,i+3),p=ids.map(id=>g.p.slice(id*3,id*3+3)),n=cross(sub(p[1],p[0]),sub(p[2],p[0]));
    for(const id of ids)for(let k=0;k<3;k++)g.n[id*3+k]+=n[k];
  }
  for(let i=0;i<g.n.length;i+=3) {
    const l=Math.hypot(...g.n.slice(i,i+3));if(l<1e-12)throw new Error('balloon zero normal');
    for(let k=0;k<3;k++)g.n[i+k]/=l;
  }
}
/** One batch. UV0 encodes (balloon ID, part material); no texture coordinates/samplers.
 * parts is source-QA metadata, not extra meshes. No static-face pruning anywhere.
 */
export function balloonGeometry({origin=[0,1.6,0]}={}) {
  checkOrigin(origin);
  const g={p:[],n:[],uv:[],idx:[],parts:[],origin:[...origin]};
  for(let id=0;id<BALLOONS.length;id++) {
    const h=BALLOONS[id][3],pivot=balloonPivot(id,0,0,origin);
    const P=(x,y,z)=>[x,y,z].map((v,k)=>pivot[k]+v*h);
    const part=(name,fn)=>{const v0=g.p.length/3,i0=g.idx.length;fn();g.parts.push({id,name,vertexStart:v0,vertexEnd:g.p.length/3,indexStart:i0,indexEnd:g.idx.length});};
    part('envelope',()=>{
      const centers=PROFILE.map(([y])=>P(0,y,0));
      const rings=PROFILE.map(([y,r])=>Array.from({length:48},(_,j)=>{
        const a=j*TAU/48,rr=r*(1+.014*Math.cos(a*24));return P(rr*Math.cos(a),y,rr*Math.sin(a));
      }));
      loft(g,rings,centers,id,0,[[0,-1,0],[0,1,0]]);
    });
    // Open basket cavity made from five individually closed wall/floor solids.
    // The envelope's closed throat is deliberate: no sky-visible underside hole.
    part('basket-floor',()=>box(g,P(0,-.49,0),[.102*h,.020*h,.078*h],id,1));
    for(const sign of [-1,1]) {
      part('basket-wall-x',()=>box(g,P(sign*.047,-.455,0),[.014*h,.065*h,.078*h],id,1));
      part('basket-wall-z',()=>box(g,P(0,-.455,sign*.033),[.080*h,.065*h,.014*h],id,1));
      part('basket-rim-x',()=>box(g,P(sign*.047,-.420,0),[.018*h,.012*h,.083*h],id,1));
      part('basket-rim-z',()=>box(g,P(0,-.420,sign*.033),[.112*h,.012*h,.018*h],id,1));
    }
    // Four real load supports overlap rim and closed skirt; not lines/alpha cards.
    for(const x of [-1,1])for(const z of [-1,1])part('support',()=>rod(g,P(x*.039,-.425,z*.027),P(x*.023,-.363,z*.020),.0035*h,id));
    // Burner support plate overlaps all four uprights and the burner block.
    part('burner-frame',()=>box(g,P(0,-.406,0),[.085*h,.010*h,.062*h],id,2));
    part('burner',()=>box(g,P(0,-.395,0),[.035*h,.022*h,.028*h],id,2));
  }
  normals(g);
  // Translation is bounded with |delta ray| <= |delta bearing|+|delta elevation|.
  // Conservative swept bounds include ALL surface vertices and both drift extrema.
  const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
  for(let i=0;i<g.p.length/3;i++) {
    const id=g.uv[i*2],d=BALLOONS[id][2];
    for(let k=0;k<3;k++) {
      const margin=d*RAD*(k===1?.4:3.4)+.002;
      min[k]=Math.min(min[k],g.p[i*3+k]-margin);max[k]=Math.max(max[k],g.p[i*3+k]+margin);
    }
  }
  g.bounds={min,max};return g;
}
// ID selects fixed pivots/phase, so all vertices of one balloon get the SAME
// translation, including basket/supports. Normals stay unchanged by translation.
export const VS_BALLOONS = `
precision highp float;
attribute vec3 aPosition; attribute vec3 aNormal; attribute vec2 aUv0;
uniform mat4 matrix_model; uniform mat4 matrix_viewProjection; uniform mat3 matrix_normal;
uniform float uBalloonTime; uniform float uBalloonAmb; uniform float uBalloonBeat; uniform vec3 uBalloonOrigin;
uniform vec3 uBalloonScale;
varying vec3 vNormal; varying vec3 vLocal; varying vec2 vPart;
vec3 ray(float b,float e){return vec3(sin(b)*cos(e),sin(e),-cos(b)*cos(e));}
void main(){
  vec4 spec = aUv0.x<.5 ? vec4(34.,13.,170.,15.) : (aUv0.x<1.5 ? vec4(118.,9.,210.,13.) : vec4(-58.,19.,190.,11.));
  float phase=aUv0.x*2.; vec2 base=spec.xy*0.0174532925199433;
  vec2 drift=vec2(sin(uBalloonTime*.02+phase)*3.,sin(uBalloonTime*.31+phase)*.4);
  drift.x+=uBalloonBeat*(1.-abs(drift.x)/3.);
  drift*=uBalloonAmb*0.0174532925199433;
  vec3 pivot=uBalloonOrigin+ray(base.x,base.y)*spec.z;
  float scale=aUv0.x<.5?uBalloonScale.x:(aUv0.x<1.5?uBalloonScale.y:uBalloonScale.z);
  vec3 p=mix(pivot,aPosition,scale)+(ray(base.x+drift.x,base.y+drift.y)-ray(base.x,base.y))*spec.z;
  vLocal=(aPosition-pivot)/spec.w;vNormal=normalize(matrix_normal*aNormal);vPart=aUv0;
  gl_Position=matrix_viewProjection*matrix_model*vec4(p,1.);
}`;
export const FS_BALLOONS = `
precision highp float;
varying vec3 vNormal; varying vec3 vLocal; varying vec2 vPart;
void main(){
  float angle=atan(vLocal.z,vLocal.x)/6.28318530718+.5;
  float gore=floor(angle*24.);float row=floor((vLocal.y+.38)*14.);
  vec3 col;
  if(vPart.x<.5){
    // B1's staggered horizontal blocks and golden vertical fabric gores.
    float block=mod(row+mod(gore,3.),5.);
    col=block<1.?vec3(1.,.12,.16):(block<2.?vec3(.08,.32,.91):vec3(1.,.78,.06));
  }else if(vPart.x<1.5){
    float stripe=mod(gore,4.);
    col=stripe<1.?vec3(.94,.99,1.):(stripe<3.?vec3(.02,.67,1.):vec3(.06,.24,.96));
  }else{
    float check=mod(gore+row,2.);
    col=mix(vec3(1.,.20,.57),vec3(1.,.63,.05),check);
  }
  if(vPart.y>.5 && vPart.y<1.5){
    float weave=mod(floor(vLocal.y*300.)+floor((vLocal.x+vLocal.z)*260.),2.);
    col=mix(vec3(.61,.29,.075),vec3(.88,.57,.23),weave*.5+.3);
  }
  if(vPart.y>1.5)col=vec3(.67,.76,.82);
  vec3 N=normalize(vNormal);
  // Fixed studio-like geometric roll, independent of scene sun and head position.
  // Bright floor preserves saturated backs/undersides; no night-side multiplier.
  float volume=.86+.10*max(dot(N,normalize(vec3(-.4,.7,-.6))),0.)+.04*max(N.y,0.);
  float rib=1.-.055*pow(abs(sin(angle*24.*3.14159265359)),8.);
  if(vPart.y<.5)col*=rib;
  gl_FragColor=vec4(col*volume,1.);
}`;
/** Parent API: buildBalloons(ctx,{origin:[fixed design eye xyz],order:3}) returns
 * {entity,mesh,material,instance,geometry,materials:[material],update(time,amb)}.
 * Exactly ONE mesh/material/MI, zero textures. Keep entity transform identity.
 * update(ctx.time, ctx.reduced||probe.frozen?0:1); amb=0 parks at base bearing/elev.
 * Reads optional ctx.musicSignal each update for <=.12 degree beat sway inside the
 * existing drift bounds. Frozen/reduced mode suppresses all motion; no head input.
 * Optional existing pop helper registers three nonrender proxies at the CPU pivots.
 * A real pop collapses only that ID; it returns smoothly during seconds 4..5, then
 * rearms silently. Reduced motion uses hide/restore without scale animation.
 * Proxy destroy removes its registration. Parent uses normal ctx teardown and
 * destroys the owned material as usual.
 */
export function buildBalloons(ctx,{origin=[0,1.6,0],order=3}={}) {
  const geometry=balloonGeometry({origin}),pc=ctx.pc;
  const material=new pc.ShaderMaterial({uniqueName:'fa-solid-balloons',vertexGLSL:VS_BALLOONS,fragmentGLSL:FS_BALLOONS,
    attributes:{aPosition:pc.SEMANTIC_POSITION,aNormal:pc.SEMANTIC_NORMAL,aUv0:pc.SEMANTIC_TEXCOORD0}});
  material.blendType=pc.BLEND_NONE;material.depthTest=true;material.depthWrite=true;material.cull=pc.CULLFACE_BACK;
  material.setParameter('uBalloonOrigin',[...origin]);material.setParameter('uBalloonTime',0);material.setParameter('uBalloonAmb',0);material.setParameter('uBalloonBeat',0);material.update();
  const mesh=ctx.mesh(geometry.p,geometry.n,geometry.uv,geometry.idx),entity=ctx.entity('solid-balloons');
  const {min,max}=geometry.bounds;
  mesh.aabb=new pc.BoundingBox(new pc.Vec3(...min.map((v,k)=>(v+max[k])/2)),new pc.Vec3(...min.map((v,k)=>(max[k]-v)/2)));
  const instance=ctx.addRender(entity,mesh,material,order);
  const scales=new Float32Array([1,1,1]),poppedAt=[null,null,null];
  material.setParameter('uBalloonScale',scales);
  let lastTime=0;
  const register=typeof ctx.addPoppable==='function'?ctx.addPoppable:ctx.verbs?.pop;
  const poppables=typeof register==='function'?BALLOONS.map((spec,id)=>{
    const proxy=ctx.entity('balloon-pop-'+id);
    proxy.setPosition(...balloonPivot(id,0,0,origin));
    let removed=false;
    const handle=register.call(typeof ctx.addPoppable==='function'?ctx:ctx.verbs,proxy,{
      radius:spec[3]*.5,
      onPop:({point})=>{
        if(removed||poppedAt[id]!==null)return;
        poppedAt[id]=lastTime;scales[id]=0;handle.enabled=false;
        material.setParameter('uBalloonScale',scales);
        ctx.playThemePop?.(); // Only this real host input callback may make sound.
      },
    });
    const entry={proxy,handle,removed:false};
    proxy.on('destroy',()=>{removed=true;entry.removed=true;handle.remove();});
    return entry;
  }):[];
  const update=(time,amb=1)=>{
    if(!Number.isFinite(time)||!Number.isFinite(amb)||amb<0||amb>1)throw new TypeError('balloons require finite time and ambient strength 0..1');
    const signal=ctx.musicSignal;
    const active=signal?.enabled===true&&(signal.playing===true||signal.idle===true);
    const phase=signal?.beatPhase,pulse=signal?.beatPulse;
    const beat=active&&Number.isFinite(phase)&&phase>=0&&phase<1&&Number.isFinite(pulse)&&pulse>=0&&pulse<=1
      ? .12*Math.sin(phase*TAU)*pulse : 0;
    material.setParameter('uBalloonTime',time);material.setParameter('uBalloonAmb',ctx.reduced?0:amb);
    material.setParameter('uBalloonBeat',amb&&!ctx.reduced?beat:0);
    for(let id=0;id<poppables.length;id++) {
      const {proxy,handle,removed}=poppables[id];if(removed)continue;
      if(time<lastTime)poppedAt[id]=null;
      const age=poppedAt[id]===null?5:Math.max(0,time-poppedAt[id]);
      if(age>=5)poppedAt[id]=null;
      const fade=Math.max(0,Math.min(1,age-4));
      scales[id]=ctx.reduced?(age>=5?1:0):fade*fade*(3-2*fade);
      handle.enabled=poppedAt[id]===null;
      proxy.setPosition(...balloonPivot(id,time,ctx.reduced?0:amb,origin,beat));
    }
    lastTime=time;
    material.setParameter('uBalloonScale',scales);
  };
  return {entity,mesh,material,instance,geometry,materials:[material],update};
}

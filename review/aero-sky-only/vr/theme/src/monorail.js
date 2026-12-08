// Real opaque monorail: one merged static bridge, one moving three-car train.
// DECK/FEET retain the cleared V4d composition measurements (2048x1024 reference).
// Existing robust route fitting and half-metre arc sampling are unchanged.
// No image ribbon, camera-facing rotation, texture or depth-only painted-bridge clip.
// Static faces use a conservative R2m / 0.6–2.2m eye potential-facing test;
// every face of each moving car is retained. Actual rendered coverage is parent QA.

const DECK = [[936, 494.2], [944, 490.9], [952, 488.3], [960, 485.9], [968, 483.8], [976, 481.9], [984, 480.2],
  [992, 479.0], [1000, 476.9], [1008, 475.2], [1016, 473.9], [1024, 472.3], [1032, 471.5], [1040, 470.4],
  [1048, 469.9], [1056, 469.4], [1064, 469.6], [1072, 469.7], [1080, 470.4], [1088, 471.0], [1096, 471.6],
  [1104, 472.2], [1112, 473.0], [1120, 473.8], [1128, 474.7], [1136, 476.5], [1144, 476.9], [1152, 478.1],
  [1160, 478.6], [1168, 478.6], [1176, 481.2], [1184, 481.3], [1192, 482.3], [1200, 484.5], [1208, 485.3],
  [1216, 486.6], [1224, 487.2], [1232, 486.6], [1240, 487.7], [1248, 489.4], [1256, 492.6], [1264, 493.6],
  [1272, 495.0], [1280, 496.4], [1288, 497.8], [1296, 499.1], [1304, 500.2], [1312, 501.2], [1320, 502.0],
  [1328, 504.6], [1332, 506.3]];
const FEET = [[941, 524], [952, 525], [964, 526], [980, 528], [994, 530], [1007, 532], [1067, 540], [1122, 538],
  [1168, 535.5], [1206, 533], [1238, 531], [1264, 529.5], [1280, 527], [1293, 524], [1302, 522], [1340, 517]];
const PW = 2048, PH = 1024;
/** The lagoon's surface below the athlete's floor (m): the panorama's viewpoint is ~10 m above the water. */
export const WATER_BELOW = 8.4;
const TRAIN_LEN = 48;              // m (the painted train: 70 px on 2048)
const BACK = 2;                    // m: centre behind measured near deck edge
export const TRAIN_HEIGHT = 3.9, TRAIN_WIDTH = 3.2;
export const TRAVEL = 25;          // s: one crossing
const DWELL = 4;                   // s: the stop at each end

const lon = (x) => (x / PW - 0.5) * 2 * Math.PI, lat = (y) => (0.5 - y / PH) * Math.PI;
/** Least squares: coefficients c minimising sum (row . c - y)^2. */
function lsq(rows, ys) {
  const n = rows[0].length, A = Array.from({ length: n }, () => new Array(n).fill(0)), b = new Array(n).fill(0);
  rows.forEach((r, k) => { for (let i = 0; i < n; i++) { b[i] += r[i] * ys[k]; for (let j = 0; j < n; j++) A[i][j] += r[i] * r[j]; } });
  for (let i = 0; i < n; i++) {
    let p = i; for (let k = i + 1; k < n; k++) if (Math.abs(A[k][i]) > Math.abs(A[p][i])) p = k;
    [A[i], A[p]] = [A[p], A[i]]; [b[i], b[p]] = [b[p], b[i]];
    for (let k = i + 1; k < n; k++) { const f = A[k][i] / A[i][i]; for (let j = i; j < n; j++) A[k][j] -= f * A[i][j]; b[k] -= f * b[i]; }
  }
  const c = new Array(n).fill(0);
  for (let i = n - 1; i >= 0; i--) { let v = b[i]; for (let j = i + 1; j < n; j++) v -= A[i][j] * c[j]; c[i] = v / A[i][i]; }
  return c;
}
const X0 = DECK[0][0], X1 = DECK[DECK.length - 1][0];
const harm = (th) => [1, Math.cos(th), Math.sin(th), Math.cos(2 * th), Math.sin(2 * th)];
/** Smoothing width of the deck fit (panorama px): a local quadratic, Gaussian-weighted over the trace. */
const LSIG = 24;
const dot = (a, b) => a.reduce((s, v, i) => s + v * b[i], 0);
/** Local quadratic at x through DECK, each point weighted by a Gaussian of its distance (LSIG px) times w[i]. */
function localFit(x, w) {
  const rows = [], ys = [];
  DECK.forEach(([px, py], i) => {
    const k = Math.exp(-(((px - x) / LSIG) ** 2) / 2) * w[i], u = (px - x) / LSIG, r = Math.sqrt(k);
    if (k > 1e-4) { rows.push([r, u * r, u * u * r]); ys.push(py * r); }
  });
  return lsq(rows, ys)[0];
}
// Robust weights: a few traced points sit on a railing post or pillar cap, 1-2 px off the edge.
// Down-weight points by their distance from the fit (Cauchy, 0.6 px), three rounds.
const DECK_W = DECK.map(() => 1);
for (let it = 0; it < 3; it++) {
  const r = DECK.map(([x, y]) => y - localFit(x, DECK_W));
  r.forEach((v, i) => { DECK_W[i] = 1 / (1 + (v / 0.6) ** 2); });
}
/**
 * The deck's top edge, panorama pixel row at pixel column x: a robust, Gaussian-weighted local
 * quadratic through DECK. Smooth (no kinks: the train stays rigid on screen) and on the painted
 * edge (most traced points within 0.5 px; the outliers are railing posts and pillar caps).
 */
export const deckRow = (x) => localFit(x, DECK_W);

/** Deck-top line in world metres, along rays from the fixed design eye through DECK. */
function deckLine(E, N = 400, row = deckRow) {
  const hw = E.y + WATER_BELOW;
  // 1 / ground distance of the pillar feet, as a smooth function of bearing
  const INV = lsq(FEET.map(([x]) => harm(lon(x))), FEET.map(([, y]) => Math.tan(-lat(y)) / hw));
  const out = [];
  for (let i = 0; i <= N; i++) {
    const x = X0 + (X1 - X0) * i / N, th = lon(x), d = 1 / dot(harm(th), INV);
    out.push([E.x + d * Math.sin(th), E.y + d * Math.tan(lat(row(x))), E.z - d * Math.cos(th)]);
  }
  return out;
}
/** The polyline resampled at equal arc length (every `step` metres); returns { pts, cum, len }. */
function resample(raw, step = 0.5) {
  const c0 = [0];
  for (let i = 1; i < raw.length; i++) c0.push(c0[i - 1] + Math.hypot(raw[i][0] - raw[i - 1][0], raw[i][1] - raw[i - 1][1], raw[i][2] - raw[i - 1][2]));
  const len = c0[c0.length - 1], n = Math.ceil(len / step), pts = [], cum = [];
  for (let k = 0, j = 0; k <= n; k++) {
    const s = len * k / n;
    while (j < raw.length - 2 && c0[j + 1] < s) j++;
    const f = (s - c0[j]) / Math.max(1e-9, c0[j + 1] - c0[j]);
    pts.push([0, 1, 2].map((c) => raw[j][c] + (raw[j + 1][c] - raw[j][c]) * f)); cum.push(s);
  }
  return { pts, cum, len };
}
function at(path, s, out) {
  s = Math.min(path.len, Math.max(0, s));
  const { cum, pts } = path;
  let lo = 0, hi = cum.length - 1;
  while (hi - lo > 1) { const m = (lo + hi) >> 1; if (cum[m] <= s) lo = m; else hi = m; }
  const k = (s - cum[lo]) / Math.max(1e-6, cum[hi] - cum[lo]);
  out[0] = pts[lo][0] + (pts[hi][0] - pts[lo][0]) * k; out[1] = pts[lo][1] + (pts[hi][1] - pts[lo][1]) * k; out[2] = pts[lo][2] + (pts[hi][2] - pts[lo][2]) * k;
  return out;
}

// Both opaque surfaces share inexpensive sun/haze shading; UVs mark train windows only.
export const FS_MONORAIL = `
  precision highp float;
  uniform vec3 view_position; uniform float uTrain;
  varying vec2 vUv; varying vec3 vNormal; varying vec3 vWorld;
  void main(){
    vec3 n = normalize(vNormal);
    vec3 c = vec3(0.91,0.96,0.94);
    if(uTrain > 0.5){
      float band = step(0.16,vUv.y) * (1.0-step(0.23,vUv.y));
      c = mix(c,vec3(0.22,0.66,0.72),band);
      float windows = step(0.43,vUv.y)*(1.0-step(0.77,vUv.y));
      windows *= step(0.12,vUv.x)*(1.0-step(0.88,vUv.x));
      windows *= step(0.09,fract(vUv.x*7.0));
      windows *= 1.0-step(0.6,abs(n.y));
      c = mix(c,vec3(0.11,0.36,0.46),windows);
    }
    c *= 0.74 + 0.26*max(dot(n,normalize(vec3(0.55,0.8,0.3))),0.0);
    c = mix(c,vec3(0.80,0.90,0.93),1.0-exp(-length(vWorld-view_position)/1800.0));
    gl_FragColor = vec4(c,1.0);
  }`;
const cross = (a,b) => [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const sub = (a,b) => a.map((v,i)=>v-b[i]);
const unit = a => { const l=Math.hypot(...a); return a.map(v=>v/l); };
const batch = () => ({p:[],n:[],uv:[],idx:[]});
// A face can be removed only if it cannot face any eye in the full standing envelope.
function face(g, points, desired, moving=false, uv=points.map(()=>[0,0])) {
  // Test each triangle separately: a swept quad need not be perfectly planar.
  for(let i=1;i<points.length-1;i++) {
    const ids=[0,i,i+1];
    let n=unit(cross(sub(points[i],points[0]),sub(points[i+1],points[0])));
    if(dot(n,desired)<0) {ids.reverse();n=n.map(v=>-v);}
    const c=[0,1,2].map(k=>ids.reduce((s,j)=>s+points[j][k],0)/3),eye=n[1]>=0?2.2:.6;
    if(!moving && g.prune!==false && dot(n,[-c[0],eye-c[1],-c[2]])+2*Math.hypot(n[0],n[2])<=0) continue;
    const b=g.p.length/3;
    ids.forEach(j=>{g.p.push(...points[j]);g.n.push(...n);g.uv.push(...uv[j]);});g.idx.push(b,b+1,b+2);
  }
}
function box(g, x,y,z, sx,sy,sz) {
  const p=[[-1,-1,-1],[1,-1,-1],[1,1,-1],[-1,1,-1],[-1,-1,1],[1,-1,1],[1,1,1],[-1,1,1]]
    .map(p=>[x+p[0]*sx/2,y+p[1]*sy/2,z+p[2]*sz/2]);
  for(const [ids,n] of [[[0,1,2,3],[0,0,-1]],[[4,7,6,5],[0,0,1]],[[0,4,5,1],[0,-1,0]],
    [[3,2,6,7],[0,1,0]],[[0,3,7,4],[-1,0,0]],[[1,5,6,2],[1,0,0]]]) face(g,ids.map(i=>p[i]),n);
}
function frame(path,s) {
  const p=at(path,s,[0,0,0]),a=at(path,s-1,[0,0,0]),b=at(path,s+1,[0,0,0]);
  const t=unit(sub(b,a)),side=unit([-t[2],0,t[0]]),up=unit(cross(side,t));
  return {p,t,side,up};
}
const transform = (f,p) => [0,1,2].map(k=>f.p[k]+f.t[k]*p[0]+f.up[k]*p[1]+f.side[k]*p[2]);

/** Pure production mesh data, used by the runtime and source fixtures. No image dependencies. */
export function monorailGeometry(E={x:0,y:1.6,z:0},{prune=true}={}) {
  const line=deckLine(E), deck=resample(line);
  const centre=resample(line.map(([x,y,z])=>{const h=Math.hypot(x-E.x,z-E.z);return [x+(x-E.x)/h*BACK,y,z+(z-E.z)/h*BACK];}));
  const bridge=batch(), train=batch(), parts=[];
  bridge.prune=prune;
  // Solid, bevelled deck follows the original measured route; underside is real geometry.
  const section=[[-3,0],[3,0],[3,-0.65],[2.2,-1.4],[-2.2,-1.4],[-3,-0.65]],rings=[];
  const count=160;
  for(let i=0;i<=count;i++) {
    const f=frame(centre,centre.len*i/count);
    rings.push(section.map(([w,y])=>[f.p[0]+f.side[0]*w,f.p[1]+y,f.p[2]+f.side[2]*w]));
  }
  for(let i=0;i<count;i++) for(let j=0;j<section.length;j++) {
    const k=(j+1)%section.length, a=section[j],b=section[k],f=frame(centre,centre.len*(i+.5)/count);
    const normal=[f.side[0]*-(b[1]-a[1]),b[0]-a[0],f.side[2]*-(b[1]-a[1])];
    face(bridge,[rings[i][j],rings[i+1][j],rings[i+1][k],rings[i][k]],normal);
  }
  face(bridge,rings[0],frame(centre,0).t.map(v=>-v));
  face(bridge,rings[count],frame(centre,centre.len).t);
  // Measured pillar bearings; all feet at the original far-lagoon level.
  for(const [x] of FEET.filter(([x])=>x>=X0&&x<=X1)) {
    const i=Math.round((x-X0)/(X1-X0)*(line.length-1)),p=line[i];
    const h=p[1]-1.0+WATER_BELOW;
    box(bridge,p[0],-WATER_BELOW+h/2,p[2],1.8,h,1.8);
    box(bridge,p[0],p[1]-0.9,p[2],4.2,0.8,3.8);
  }
  // Three closed rigid rounded cars, 15.6m each, separated by 0.6m gaps: 48m total.
  const profile=[[-1.15,0],[1.15,0],[1.6,.45],[1.6,3.15],[1.0,3.9],[-1.0,3.9],[-1.6,3.15],[-1.6,.45]];
  for(const offset of [-16.2,0,16.2]) {
    const first=train.p.length/3;
    const sections=[[-7.8,.28],[-7.3,.75],[-6.2,1],[6.2,1],[7.3,.75],[7.8,.28]];
    const rings=sections.map(([x,r])=>profile.map(([z,y])=>[x,1.95+(y-1.95)*r,z*r]));
    for(let i=0;i<rings.length-1;i++) for(let j=0;j<profile.length;j++) {
      const k=(j+1)%profile.length;
      const pts=[rings[i][j],rings[i+1][j],rings[i+1][k],rings[i][k]];
      const [z,y]=profile[j],[zz,yy]=profile[k];
      face(train,pts,[0,-(zz-z),yy-y],true,pts.map(p=>[(p[0]+7.8)/15.6,p[1]/3.9]));
    }
    face(train,rings[0],[-1,0,0],true,rings[0].map(p=>[0,p[1]/3.9]));
    face(train,rings.at(-1),[1,0,0],true,rings.at(-1).map(p=>[1,p[1]/3.9]));
    parts.push({offset,first,count:train.p.length/3-first});
  }
  return {bridge,train,parts,centre,deck,s0:TRAIN_LEN/2+2,s1:centre.len-TRAIN_LEN/2-6};
}

/** Existing call remains valid, but texFrom/img are no longer needed or allocated. */
export function buildMonorail(ctx,{material,order,prune=true}) {
  const g=monorailGeometry(ctx.cameraPosition,{prune}), e=ctx.entity('monorail'),bridgeE=ctx.entity('monorail-bridge');
  const options={blend:false,depthTest:true,depthWrite:true,cull:ctx.pc.CULLFACE_BACK};
  const bridgeMesh=ctx.mesh(g.bridge.p,g.bridge.n,g.bridge.uv,g.bridge.idx);
  ctx.addRender(bridgeE,bridgeMesh,material(ctx,'monorail-bridge',FS_MONORAIL,{...options,params:{uTrain:0}}),order-1);
  const mesh=ctx.mesh(g.train.p,g.train.n,g.train.uv,g.train.idx);
  const mi=ctx.addRender(e,mesh,material(ctx,'monorail-train',FS_MONORAIL,{...options,params:{uTrain:1}}),order);
  mi.cull=false; // Dynamic world-space vertices: never use the initial mesh's stale AABB.
  const tr={...g,e,bridgeE,mesh,pos:new Float32Array(g.train.p.length),normals:new Float32Array(g.train.n.length),h:TRAIN_HEIGHT,s:g.s1,
    cost:{draws:2,bridgeTriangles:g.bridge.idx.length/3,trainTriangles:g.train.idx.length/3,textureBytes:0}};
  updateMonorail(tr,tr.s);
  return tr;
}

/** Arc position of the train's centre at time t (s): city end -> station -> back, easing in and out. */
export function trainAt(tr, t) {
  const cyc = 2 * (TRAVEL + DWELL), ease = (x) => x * x * (3 - 2 * x);
  let u = ((t % cyc) + cyc) % cyc;
  if (u < TRAVEL) return tr.s0 + (tr.s1 - tr.s0) * ease(u / TRAVEL);
  u -= TRAVEL; if (u < DWELL) return tr.s1;
  u -= DWELL; if (u < TRAVEL) return tr.s1 - (tr.s1 - tr.s0) * ease(u / TRAVEL);
  return tr.s0;
}

/** Rigid cars align to route tangent/up, never to the head. Optional old H argument is ignored. */
export function updateMonorail(tr,s) {
  tr.s=s;
  for(const part of tr.parts) {
    const f=frame(tr.centre,s+part.offset);
    for(let i=part.first*3;i<(part.first+part.count)*3;i+=3) {
      const x=tr.train.p[i],y=tr.train.p[i+1],z=tr.train.p[i+2];
      const nx=tr.train.n[i],ny=tr.train.n[i+1],nz=tr.train.n[i+2];
      for(let k=0;k<3;k++) {
        tr.pos[i+k]=f.p[k]+f.t[k]*x+f.up[k]*y+f.side[k]*z;
        tr.normals[i+k]=f.t[k]*nx+f.up[k]*ny+f.side[k]*nz;
      }
    }
  }
  tr.mesh.setPositions(tr.pos); tr.mesh.setNormals(tr.normals); tr.mesh.update(undefined,false);
}

/** Probe data: retained route/height fields, plus actual car poses/cost instead of a fake ribbon. */
export function describeMonorail(tr) {
  const f=frame(tr.centre,tr.s);
  const c=f.p,bearing=Math.atan2(c[0],-c[2]);
  let best=null,bd=Infinity;
  for(const q of tr.deck.pts){const d=Math.abs(Math.atan2(q[0],-q[2])-bearing);if(d<bd){bd=d;best=q;}}
  return {s:tr.s,len:tr.centre.len,s0:tr.s0,s1:tr.s1,centre:c,deck:best,height:tr.h,sink:0,
    bottom:c,top:transform(f,[0,tr.h,0]),pixels:{deck:DECK,size:[PW,PH]},
    cars:tr.parts.map(p=>({centre:frame(tr.centre,tr.s+p.offset).p,length:15.6,width:TRAIN_WIDTH,height:tr.h})),cost:tr.cost};
}

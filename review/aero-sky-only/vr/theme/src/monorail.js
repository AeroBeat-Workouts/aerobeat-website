// T01–T03 real Tama monorail references: narrow straddle beam, bearing/crosshead,
// grounded shafts and full-bodied cab/intermediate cars. No photo is shipped as artwork.
// The historical DECK/FEET trace retains the approved middle-route COMPOSITION only;
// it is generated V4d placement data, not a photographic construction reference.
// Original city/east approaches retain their anchors/levels; a common third
// arrival serves either approved review landmark via destination-layout.js.
// Two opaque draws, existing sky/noise samplers only; moving surfaces never pruned.
import { cityTerminals } from './city-structures.js';
import { destinationLayout } from './destination-layout.js';
import { photoYawFor } from './sky.js';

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
export const TRAVEL = 75;          // s: original city -> east leg, unchanged
export const DESTINATION_TRAVEL = 35;
export const DWELL = 4;            // s: EVERY arrival, including east in both directions
export const TRAIN_CYCLE = 2*(TRAVEL+DESTINATION_TRAVEL)+4*DWELL;
// Clock offsets in seconds; deterministic/frozen probes use this same timetable.
export const TRAIN_TIMETABLE = Object.freeze({eastArrival:TRAVEL,eastDeparture:TRAVEL+DWELL,
  destinationArrival:TRAVEL+DWELL+DESTINATION_TRAVEL,destinationDeparture:TRAVEL+2*DWELL+DESTINATION_TRAVEL,
  eastReturnArrival:TRAVEL+2*DWELL+2*DESTINATION_TRAVEL,eastReturnDeparture:TRAVEL+3*DWELL+2*DESTINATION_TRAVEL,
  cityArrival:2*TRAVEL+3*DWELL+2*DESTINATION_TRAVEL,cycle:TRAIN_CYCLE});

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

const PHOTO_YAW=photoYawFor({x:Math.sin(2*Math.PI/3)*Math.cos(45.9703*Math.PI/180),y:Math.sin(45.9703*Math.PI/180),z:-Math.cos(2*Math.PI/3)*Math.cos(45.9703*Math.PI/180)});
export const FS_MONORAIL = `
  precision highp float;
  uniform vec3 view_position; uniform float uTrain; uniform float uPanoYaw;
  uniform float uTrainLightPulse;
  uniform sampler2D uAeroSky; uniform sampler2D uNoise;
  varying vec2 vUv; varying vec3 vNormal; varying vec3 vWorld;
  float band(float x,float lo,float hi){float a=max(fwidth(x),0.0002);return smoothstep(lo-a,lo+a,x)*(1.0-smoothstep(hi-a,hi+a,x));}
  vec3 reflectedPhoto(vec3 r){
    if(r.y<0.0)return mix(vec3(.13,.23,.19),vec3(.40,.58,.58),exp(r.y*12.0));
    vec2 uv=vec2(atan(r.x,-r.z)/6.2831853+${PHOTO_YAW.toFixed(8)}+uPanoYaw,clamp(1.0-asin(clamp(r.y,0.0,1.0))*0.63661977,.003,.997));
    return pow(texture2D(uAeroSky,uv).rgb,vec3(1.18))*vec3(1.06,1.10,1.14);
  }
  void main(){
    vec3 n=normalize(vNormal),v=normalize(view_position-vWorld),sun=normalize(vec3(.602,.719,.347));
    float ndl=max(dot(n,sun),0.0),light=.53+.47*ndl;
    float grain=texture2D(uNoise,vWorld.xz*.035+vWorld.y*.011).r-.5;
    // Approved lighter mineral concrete for rail/pillars, with restrained upward fill.
    // Tagged paths and the moving train reset c below and retain their materials.
    vec3 c=vec3(.86,.89,.87)*(.46+.54*ndl+grain*.025); c+=vec3(.025,.035,.040)*max(n.y,0.0);
    // Only the flat path and buffer use these bridge surface tags. The
    // moved lake hall retains its ORIGINAL city glass/white-frame material.
    if(uTrain<.5&&vUv.x<-.5)
      c=(vUv.x> -1.5?vec3(.91,.95,.94):vec3(.12,.19,.21))*light;
    if(uTrain>.5){
      float y=vUv.y,x=vUv.x,glass=0.0,cab=0.0;
      c=vec3(.76,.79,.78)*light;
      if(x<1.5){
        // Two paired-door bays and repeated passenger windows; no operator livery.
        float bays=band(fract(x*8.0),.10,.90);
        float doors=max(band(x,.215,.325),band(x,.675,.785));
        float seam=max(band(abs(x-.27),.052,.057),band(abs(x-.73),.052,.057));
        seam=max(seam,max(band(abs(x-.27),0.0,.0025),band(abs(x-.73),0.0,.0025))*doors);
        float side=1.0-smoothstep(.45,.7,abs(n.y));
        glass=band(y,.48,.82)*max(bays,doors)*band(x,.045,.955)*side;
        c=mix(c,vec3(.22,.25,.25)*light,seam*band(y,.29,.87)*side);
        float hatches=band(fract(x*9.0),.04,.07)*band(y,.035,.27)*side;
        c=mix(c,c*.63,hatches);
        // Lift only the existing narrow cyan strip, never the whole train.
        c=mix(c,vec3(.34,.47,.48)*light+vec3(.04,.06,.065)*uTrainLightPulse,band(y,.37,.385)*side);
      }else{
        float z=fract(x);
        if(x<3.5){
          cab=1.0;
          // T01/supplement: one quiet gasket and centre division, not added cab geometry.
          float surround=band(z,.11,.89)*band(y,.43,.89);
          float divider=band(z,.485,.515);
          glass=band(z,.14,.86)*band(y,.46,.865)*(1.0-divider);
          c=mix(c,vec3(.16,.19,.195)*light,surround);
          // Broad lower equipment recess stays distinct from both glass and pale skirts.
          c=mix(c,vec3(.27,.30,.30)*light,band(z,.17,.83)*band(y,.325,.415));
          c=mix(c,c*.78,1.0-smoothstep(.24,.32,y));
        }else c=mix(c,vec3(.09,.115,.12)*light,band(z,.29,.71)*band(y,.26,.87)); // inner gangway/end door
      }
      float fres=.12+.16*cab+.66*pow(1.0-max(dot(n,v),0.0),5.0);
      vec3 env=reflectedPhoto(reflect(-v,n));
      // Retain the same photo lookup; a broad upper-glass tint lifts the dark cab.
      vec3 glassTint=mix(vec3(.055,.095,.10),vec3(.10,.15,.17),cab*smoothstep(.46,.865,y));
      c=mix(c,mix(glassTint*light,env,fres),glass);
      c+=vec3(.10)*pow(max(dot(reflect(-sun,n),v),0.0),64.0)*(1.0-glass)*ndl;
    }
    c=mix(c,vec3(.80,.90,.93),1.0-exp(-length(vWorld-view_position)/2400.0));
    gl_FragColor=vec4(c,1.0);
  }`;
const cross = (a,b) => [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const sub = (a,b) => a.map((v,i)=>v-b[i]);
const unit = a => { const l=Math.hypot(...a); return a.map(v=>v/l); };
const batch = () => ({p:[],n:[],uv:[],idx:[]});
// A face can be removed only if it cannot face any eye in the full standing envelope.
function face(g, points, desired, moving=false, uv=points.map(()=>[g.surface||0,0])) {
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
function box(g, x,y,z, sx,sy,sz, yaw=0) {
  const c=Math.cos(yaw),s=Math.sin(yaw),rotate=p=>[p[0]*c+p[2]*s,p[1],-p[0]*s+p[2]*c];
  const p=[[-1,-1,-1],[1,-1,-1],[1,1,-1],[-1,1,-1],[-1,-1,1],[1,-1,1],[1,1,1],[-1,1,1]]
    .map(p=>rotate([p[0]*sx/2,p[1]*sy/2,p[2]*sz/2]).map((v,k)=>v+[x,y,z][k]));
  for(const [ids,n] of [[[0,1,2,3],[0,0,-1]],[[4,7,6,5],[0,0,1]],[[0,4,5,1],[0,-1,0]],
    [[3,2,6,7],[0,1,0]],[[0,3,7,4],[-1,0,0]],[[1,5,6,2],[1,0,0]]]) face(g,ids.map(i=>p[i]),rotate(n));
}
function frame(path,s) {
  const p=at(path,s,[0,0,0]),a=at(path,s-1,[0,0,0]),b=at(path,s+1,[0,0,0]);
  const t=unit(sub(b,a)),side=unit([-t[2],0,t[0]]),up=unit(cross(side,t));
  return {p,t,side,up};
}
const transform = (f,p) => [0,1,2].map(k=>f.p[k]+f.t[k]*p[0]+f.up[k]*p[1]+f.side[k]*p[2]);

/** Flat station approaches keep every car and its floor aligned to the real platform. */
function route(E) {
  const traced=resample(deckLine(E).map(([x,y,z])=>{const h=Math.hypot(x-E.x,z-E.z);return [x+(x-E.x)/h*BACK,y,z+(z-E.z)/h*BACK];}));
  // The generated panorama trace contains metre-scale wiggles, not surveyed railway curves.
  // Smooth over32m before making the real beam, so a15.6m rigid car clears it on bends.
  const sigma=32,step=traced.len/(traced.pts.length-1),reach=Math.ceil(3*sigma/step);
  const original=resample(traced.pts.map((p,i)=>{
    const sum=[0,0,0];let weight=0;
    for(let j=Math.max(0,i-reach);j<=Math.min(traced.pts.length-1,i+reach);j++){
      const w=Math.exp(-.5*((j-i)*step/sigma)**2);weight+=w;
      for(let k=0;k<3;k++)sum[k]+=traced.pts[j][k]*w;
    }
    return sum.map(v=>v/weight);
  }));
  const stations=[...cityTerminals(E),destinationLayout(E).station],[city,east,destination]=stations;
  const point=(station,s)=>[station.centre[0]+station.forward[0]*s,station.railY,station.centre[2]+station.forward[2]*s];
  const raw=[],appendStraight=(station,a,b)=>{for(let i=0;i<=Math.ceil(b-a);i++)raw.push(point(station,a+(b-a)*i/Math.ceil(b-a)));};
  const bezier=(a,b,c,d,samples=120)=>{for(let i=1;i<=samples;i++){const t=i/samples,u=1-t;raw.push(a.map((v,k)=>u*u*u*v+3*u*u*t*b[k]+3*u*t*t*c[k]+t*t*t*d[k]));}};
  appendStraight(city,-44,44);
  const a=raw.at(-1),b=original.pts[0],f=frame(original,0);
  bezier(a,a.map((v,k)=>v+city.forward[k]*80),b.map((v,k)=>v-f.t[k]*80),b);
  // Retain the historical centre composition; replace the final70m by a flat station throat.
  for(let s=.5;s<original.len-70;s+=.5)raw.push(at(original,s,[0,0,0]));
  const c=raw.at(-1),d=point(east,-44),g=frame(original,original.len-70);
  bezier(c,c.map((v,k)=>v+g.t[k]*8),d.map((v,k)=>v-east.forward[k]*8),d);
  appendStraight(east,-44,44);
  // Retain the original east tangent, then use two broad opposing turns to
  // reach the beside-Petal throat. A single cubic here pinches a rigid car's
  // beam slot: its old south-facing controls do not fit the new eastward stop.
  const a3=raw.at(-1),d3=point(destination,-44),heading=Math.atan2(east.forward[2],east.forward[0]);
  const bend=2*Math.PI/3,ux=2*Math.sin(bend)-Math.sin(heading),uz=Math.cos(heading)+1-2*Math.cos(bend);
  const dx=d3[0]-a3[0],dz=d3[2]-a3[2],det=ux*Math.sin(bend)-uz*Math.cos(bend);
  const radius=(dx*Math.sin(bend)-dz*Math.cos(bend))/det,straight=(ux*dz-uz*dx)/det;
  const turn=(from,to)=>{
    const n=Math.ceil(Math.abs(to-from)/(Math.PI/4)),step=(to-from)/n,sign=Math.sign(step);
    for(let i=0;i<n;i++){
      const a=from+step*i,b=a+step,p=raw.at(-1);
      const end=[p[0]+sign*radius*(Math.sin(b)-Math.sin(a)),p[1],p[2]+sign*radius*(Math.cos(a)-Math.cos(b))];
      const h=4/3*Math.tan(Math.abs(step)/4)*radius;
      bezier(p,[p[0]+h*Math.cos(a),p[1],p[2]+h*Math.sin(a)],
        [end[0]-h*Math.cos(b),end[1],end[2]-h*Math.sin(b)],end,40);
    }
  };
  turn(heading,bend);
  const mid=raw.at(-1);raw.push([mid[0]+straight*Math.cos(bend),mid[1],mid[2]+straight*Math.sin(bend)]);
  turn(bend,0);
  // Finite terminus:32m past the train-centre stop, NOT through/beyond
  // the destination. The48m train fits with8m cab-to-end clearance.
  appendStraight(destination,-44,destination.guidewayEndOffset);
  // Measure stop distances on the actual source polyline before resampling;
  // neither the intermediate east stop nor its original anchor is discarded.
  const clean=raw.filter((p,i)=>i===0||Math.hypot(...sub(p,raw[i-1]))>1e-7),centre=resample(clean),cum=[0];
  for(let i=1;i<clean.length;i++)cum.push(cum[i-1]+Math.hypot(...sub(clean[i],clean[i-1])));
  return {centre,stations:stations.map(q=>{
    const stop=[q.centre[0],q.railY,q.centre[2]];
    let nearest=0;clean.forEach((p,i)=>{if(Math.hypot(...sub(p,stop))<Math.hypot(...sub(clean[nearest],stop)))nearest=i;});
    return {...q,s:q.id==='city'?44:cum[nearest],stop};
  })};
}
/** Ear-clipped concave cross-section: the underbody slot is NOT filled by a cap fan. */
function capTriangles(profile) {
  const ids=profile.map((_,i)=>i),out=[],turn=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
  while(ids.length>3){
    let found=false;
    for(let j=0;j<ids.length;j++){
      const a=ids[(j+ids.length-1)%ids.length],b=ids[j],c=ids[(j+1)%ids.length];
      if(turn(profile[a],profile[b],profile[c])<=1e-9)continue;
      const inside=ids.some(k=>k!==a&&k!==b&&k!==c&&turn(profile[a],profile[b],profile[k])>=-1e-9&&turn(profile[b],profile[c],profile[k])>=-1e-9&&turn(profile[c],profile[a],profile[k])>=-1e-9);
      if(inside)continue;
      out.push([a,b,c]);ids.splice(j,1);found=true;break;
    }
    if(!found)throw new Error('Invalid train cross-section');
  }
  return [...out,ids];
}

/** Pure production mesh data. Geometry has no image dependencies or camera-facing motion. */
export function monorailGeometry(E={x:0,y:1.6,z:0},{prune=true}={}) {
  const {centre,stations}=route(E),deck=centre,bridge=batch(),train=batch(),parts=[],supports=[];
  bridge.prune=prune;
  // T02: 0.85m-wide,1.8m-deep beam. Its top enters the closed car's underside slot.
  const section=[[-.425,.9],[.425,.9],[.425,-.9],[-.425,-.9]],rings=[];
  const sweep=[];
  for(let s=0;s<centre.len;s+=s<stations[1].s+44?5:2)sweep.push(s);
  sweep.push(centre.len);
  const count=sweep.length-1;
  for(let i=0;i<=count;i++) {
    const f=frame(centre,sweep[i]);
    rings.push(section.map(([w,y])=>transform(f,[0,y,w])));
  }
  for(let i=0;i<count;i++) for(let j=0;j<section.length;j++) {
    const k=(j+1)%section.length,a=section[j],b=section[k],f=frame(centre,(sweep[i]+sweep[i+1])/2);
    const normal=[f.side[0]*-(b[1]-a[1]),b[0]-a[0],f.side[2]*-(b[1]-a[1])];
    face(bridge,[rings[i][j],rings[i+1][j],rings[i+1][k],rings[i][k]],normal);
  }
  face(bridge,rings[0],frame(centre,0).t.map(v=>-v));
  face(bridge,rings[count],frame(centre,centre.len).t);
  // T02/T03: continuous beam -> bearing -> cap -> buried shaft. The old
  // station exclusion left the central guideway unsupported inside BOTH halls.
  // These extra fixed supports stay below the beam/train, in the same batch.
  const support=(s,terminalId=null)=>{
    const p=at(centre,s,[0,0,0]),bottom=-WATER_BELOW,shaftTop=p[1]-1.65;
    box(bridge,p[0],(bottom+shaftTop)/2,p[2],1.8,shaftTop-bottom,1.8);
    box(bridge,p[0],p[1]-1.35,p[2],2.6,.6,2.6);
    box(bridge,p[0],p[1]-.975,p[2],.72,.15,.72);
    supports.push({s,centre:p,bottom,shaftTop,beamBottom:p[1]-.9,...(terminalId?{terminalId}:{})});
  };
  for(let s=44+42;s<centre.len-44-38;s+=42){
    if(stations.some(q=>Math.abs(q.s-s)<q.halfLength+3))continue;
    support(s);
  }
  for(const q of stations)for(const offset of [-25,0,25])support(q.s+offset,q.id);
  // Terminus beside the immutable Petal entry. The original lake hall is
  // rendered by city-structures; the flat path/buffer share the bridge batch.
  const layout=destinationLayout(E),q=stations[2],[cx,,cz]=q.centre,top=q.platformY;
  const arrivalFirst=bridge.idx.length,platforms=[],right=[q.forward[2],0,-q.forward[0]];
  const pier=(x,z)=>box(bridge,x,(top-1-WATER_BELOW)/2,z,1.8,top-1+WATER_BELOW,1.8);
  for(const sign of [-1,1]){
    const x=cx+right[0]*sign*8,z=cz+right[2]*sign*8;
    // The relocated lake hall supplies its ORIGINAL platform slabs. Keep only
    // buried reinforcement here; no duplicate coplanar floor over the asset.
    for(const offset of [-25,0,25])pier(x+q.forward[0]*offset,z+q.forward[2]*offset);
    platforms.push({centre:[x,top,z],forward:q.forward.slice(),halfWidth:6,halfLength:38});
  }
  // Full8x4m boarding lane remains WITHIN the reused station platform.
  // Ground-floor exit/internal circulation is inferred, not an external stair
  // or an elevated walkway spanning the new visible station/Petal gap.
  const boarding=[cx+24,top,cz+8],start=[boarding[0],top,boarding[2]-2],end=[boarding[0],top,boarding[2]+2];
  const platformIndexCount=bridge.idx.length-arrivalFirst,stationParts=[];
  // Coordinates are relative to the fixed stop, not a second placement system.
  // Each part records the triangles actually emitted for focused source checks.
  const part=(kind,surface,make,meta={})=>{
    const firstIndex=bridge.idx.length;bridge.surface=surface;make();
    stationParts.push({kind,firstIndex,indexCount:bridge.idx.length-firstIndex,...meta});
    bridge.surface=0;
  };
  const B=(x,y,z,sx,sy,sz)=>box(bridge,cx+x,y,cz+z,sx,sy,sz);
  // The ORIGINAL lake barrel hall is moved here by city-structures.js, using
  // its existing city glass/white-frame batches. No new hall or flat canopy.
  const ground=.16;
  // One simple flat ground path, with no external steps, ramp or new building.
  const groundEnd=layout.groundArrival.slice(),groundStart=[groundEnd[0],ground,cz+14.6],pathWidth=8;
  part('plaza',-1,()=>box(bridge,groundEnd[0],ground-.2,(groundStart[2]+groundEnd[2])/2,
    pathWidth,.4,groundEnd[2]-groundStart[2]),
    {topY:ground,start:groundStart,end:groundEnd,width:pathWidth});
  // Closed, dark buffer crossbar with a base seated on the beam top. Its
  // nearest face stays5m beyond the stopped cab, before the finite beam end.
  part('buffer',-3,()=>{
    B(30,q.railY+1.9,0,2,1.8,5);
    B(30,q.railY+1.05,0,2,.3,5);
    for(const z of [-1.8,1.8])B(30,q.railY+1.85,z,2,1.9,.65);
  },{bounds:[[cx+29,cx+31],[q.railY+.9,q.railY+2.8],[cz-2.5,cz+2.5]],cabClearance:5});
  const arrival={id:q.id,platformY:top,platforms,concourse:{start,end,width:8,integrated:true},landing:layout.landing.slice(),
    boardingJoin:{centre:boarding,width:8,platformEdgeZ:cz+14,gap:0},groundAccess:{start:groundStart,end:groundEnd,width:pathWidth},stationParts,
    firstIndex:arrivalFirst,platformIndexCount,indexCount:bridge.idx.length-arrivalFirst};
  // T01: broad rounded-rectangle cabs, only at outward ends; full-size intermediate car.
  // The concave lower section wraps a 2.4m bogie/beam slot, clearing the beam on bends.
  const profile=[[-1.4,0],[-1.2,0],[-1.2,1.2],[1.2,1.2],[1.2,0],[1.4,0],[1.6,.45],[1.6,3.15],[1.0,3.9],[-1.0,3.9],[-1.6,3.15],[-1.6,.45]];
  const caps=capTriangles(profile);
  for(const offset of [-16.2,0,16.2]) {
    const first=train.p.length/3;
    const sections=offset<0?[[-7.8,.94],[-7.1,1],[7.8,1]]:offset>0?[[-7.8,1],[7.1,1],[7.8,.94]]:[[-7.8,1],[7.8,1]];
    const rings=sections.map(([x,r])=>profile.map(([z,y])=>[x,y,z*r]));
    for(let i=0;i<rings.length-1;i++) for(let j=0;j<profile.length;j++) {
      const k=(j+1)%profile.length,pts=[rings[i][j],rings[i+1][j],rings[i+1][k],rings[i][k]],a=profile[j],b=profile[k];
      face(train,pts,[0,-(b[0]-a[0]),b[1]-a[1]],true,pts.map(p=>[(p[0]+7.8)/15.6,p[1]/3.9]));
    }
    for(const end of [0,1]){
      const ring=end?rings.at(-1):rings[0],outward=offset<0&&!end||offset>0&&end;
      for(const ids of caps){const pts=ids.map(i=>ring[i]);face(train,pts,[end?1:-1,0,0],true,pts.map(p=>[(outward?2:4)+(p[2]+1.61)/3.22,p[1]/3.9]));}
    }
    parts.push({offset,role:offset===0?'intermediate':'cab',first,count:train.p.length/3-first});
  }
  return {bridge,train,parts,centre,deck,stations,supports,arrival,guideway:{rings,samples:sweep,end:centre.pts.at(-1),endS:centre.len,stopS:stations[2].s,endClearance:stations[2].guidewayEndOffset-TRAIN_LEN/2},beamWidth:.85,beamDepth:1.8,underbodySlotWidth:2.4,underbodySlotHeight:1.2,s0:stations[0].s,sEast:stations[1].s,s1:stations[2].s};
}

/** Existing call remains valid, but texFrom/img are no longer needed or allocated. */
export function buildMonorail(ctx,{material,order,prune=true}) {
  const g=monorailGeometry(ctx.cameraPosition,{prune}), e=ctx.entity('monorail'),bridgeE=ctx.entity('monorail-bridge');
  const options={blend:false,depthTest:true,depthWrite:true,cull:ctx.pc.CULLFACE_BACK};
  const bridgeMesh=ctx.mesh(g.bridge.p,g.bridge.n,g.bridge.uv,g.bridge.idx);
  ctx.addRender(bridgeE,bridgeMesh,material(ctx,'monorail-bridge',FS_MONORAIL,{...options,params:{uTrain:0}}),order-1);
  const mesh=ctx.mesh(g.train.p,g.train.n,g.train.uv,g.train.idx);
  const mat=material(ctx,'monorail-train',FS_MONORAIL,{...options,params:{uTrain:1,uTrainLightPulse:0}});
  const mi=ctx.addRender(e,mesh,mat,order);
  mi.cull=false; // Dynamic world-space vertices: never use the initial mesh's stale AABB.
  const tr={...g,e,bridgeE,mesh,material:mat,pos:new Float32Array(g.train.p.length),normals:new Float32Array(g.train.n.length),h:TRAIN_HEIGHT,s:g.s0,
    cost:{draws:2,bridgeTriangles:g.bridge.idx.length/3,trainTriangles:g.train.idx.length/3,textureBytes:0}};
  updateMonorail(tr,tr.s);
  return tr;
}

/** Call from the existing environment update, independently of train position/probes.
 * C19 owns phase/decay. No idle/pause/reduced-motion pulse or local beat clock.
 */
export function updateMonorailMusic(tr, ctx) {
  const signal=ctx.musicSignal;
  const pulse=!ctx.reduced && signal?.enabled && signal.playing && !signal.idle && Number.isFinite(signal.beatPulse)
    ? Math.max(0,Math.min(1,signal.beatPulse)) : 0;
  tr.material.setParameter('uTrainLightPulse',pulse);
}

/** Actual city -> east -> destination -> east -> city service, with every dwell. */
export function trainAt(tr, t) {
  const ease=x=>x*x*(3-2*x);
  let u=((t%TRAIN_CYCLE)+TRAIN_CYCLE)%TRAIN_CYCLE;
  for(const [from,to,travel] of [[tr.s0,tr.sEast,TRAVEL],[tr.sEast,tr.s1,DESTINATION_TRAVEL],
    [tr.s1,tr.sEast,DESTINATION_TRAVEL],[tr.sEast,tr.s0,TRAVEL]]){
    if(u<travel)return from+(to-from)*ease(u/travel);
    u-=travel;if(u<DWELL)return to;u-=DWELL;
  }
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
  return {s:tr.s,len:tr.centre.len,s0:tr.s0,sEast:tr.sEast,s1:tr.s1,timetable:TRAIN_TIMETABLE,
    legSeconds:[TRAVEL,DESTINATION_TRAVEL],dwellSeconds:DWELL,arrival:tr.arrival,centre:c,deck:best,height:tr.h,sink:0,
    bottom:c,top:transform(f,[0,tr.h,0]),pixels:{deck:DECK,size:[PW,PH]},
    cars:tr.parts.map(p=>({role:p.role,centre:frame(tr.centre,tr.s+p.offset).p,length:15.6,width:TRAIN_WIDTH,height:tr.h})),
    stations:tr.stations,terminus:{stopS:tr.s1,endS:tr.guideway.endS,end:tr.guideway.end,endClearance:tr.guideway.endClearance},beam:{width:tr.beamWidth,depth:tr.beamDepth,topAboveCarBottom:.9,slotWidth:tr.underbodySlotWidth,slotHeight:tr.underbodySlotHeight},supportCount:tr.supports.length,cost:tr.cost};
}

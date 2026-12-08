// One connected CPU-authored mountain: western meadow slope + measured cliff.
// Keep CLIFF/cut at720..1370; the slope has its own measured silhouette, not a
// widened/stretched photo crop. Parent removes ALL land from its sky separately.
import { shoreZ } from './shoreline.js';
const RAD = Math.PI / 180;
export const CLIFF_TOPOLOGY = Object.freeze({ columns: 48, slopeColumns: 20, rows: 16,
  rowFractions: Object.freeze([0,1/12,1/6,1/4,1/3,5/12,1/2,7/12,2/3,3/4,5/6,0.89,0.94,0.96,0.98,0.99,1]),
  rearDepth: 14, rearTaper: 0.82, rearSlices: 4 });
// Original V4d grass skyline, in4096x2048 panorama coordinates. The final column
// is replaced by the actual cliff mask endpoint, so the join is shared exactly.
export const SLOPE_PROFILE = Object.freeze([[-128,982],[-64,974],[0,969],[80,959],[160,956],[240,961],[320,964],[400,964],[480,965],[560,955],[600,957],[640,936],[680,921],[720,914]]);
const slopeY = x => {
  const i = SLOPE_PROFILE.findIndex(p => p[0] >= x);
  if (i <= 0) return SLOPE_PROFILE[0][1];
  const a = SLOPE_PROFILE[i-1], b = SLOPE_PROFILE[i];
  return a[1] + (b[1]-a[1]) * (x-a[0])/(b[0]-a[0]);
};

/** Same front-depth anchors as the original falls; the new volume extends BEHIND them. */
export function cliffRadius(cliff, s, t) {
  return cliff.R + 7 * Math.pow(t, 1.4) - 6 * Math.sin(Math.PI * s) * (1 - 0.5 * t)
    + 1.2 * Math.sin(s * 23 + t * 7) * Math.sin(t * 17 + 1.3) + 0.8 * Math.sin(s * 41 - t * 13);
}
export function cliffWorldPoint(eye, x, y, radius, foot = false) {
  const b = (x / 4096 - 0.5) * 2 * Math.PI;
  return [eye.x + Math.sin(b) * radius, foot ? 0 : eye.y + Math.tan((90 - y / 2048 * 180) * RAD) * radius, eye.z - Math.cos(b) * radius];
}
const sub = (a, b) => a.map((v, i) => v - b[i]);
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a, b) => a.reduce((s, v, i) => s + v * b[i], 0);
const empty = () => ({ positions: [], normals: [], uvs: [], indices: [] });
const ease=(a,b,x)=>{const t=Math.max(0,Math.min(1,(x-a)/(b-a)));return t*t*(3-2*t);};
// Keep triangle IDs/corners stable for coverage; smooth shading is assigned below.
// Angle weights keep a large crown triangle from dominating a small toe triangle.
function accumulateNormals(sums, a, b, c) {
  const raw = cross(sub(b, a), sub(c, a)), length = Math.hypot(...raw);
  const n = raw.map(v => v / length), points = [a, b, c];
  for (let i = 0; i < 3; i++) {
    const p = points[i], u = sub(points[(i + 1) % 3], p), v = sub(points[(i + 2) % 3], p);
    const angle = Math.acos(Math.max(-1, Math.min(1, dot(u, v) / (Math.hypot(...u) * Math.hypot(...v)))));
    const key = p.join(','), sum = sums.get(key) || [0, 0, 0];
    sums.set(key, sum.map((value, k) => value + n[k] * angle));
  }
}
function triangle(out, a, b, c, ua, ub, uc, outward, normalSums) {
  let n = cross(sub(b, a), sub(c, a));
  if (dot(n, outward) < 0) { [b, c] = [c, b]; [ub, uc] = [uc, ub]; n = n.map(v => -v); }
  const length = Math.hypot(...n);
  if (length < 1e-8) throw new Error('Degenerate cliff triangle');
  if (normalSums) accumulateNormals(normalSums, a, b, c);
  const start = out.positions.length / 3;
  out.positions.push(...a, ...b, ...c);
  for (let i = 0; i < 3; i++) out.normals.push(...n.map(v => v / length));
  out.uvs.push(...ua, ...ub, ...uc); out.indices.push(start, start + 1, start + 2);
}

/**
 * cut = existing cliffCanvas result {rock: Uint8Array, W, H, canvas}.
 * Trace its opaque skyline into geometry instead of leaving a rectangular alpha card.
 * One finite front and deep side/crown walls. No rear or bottom faces.
 * coverageGroups expose production triangle ranges; visibility is NOT CPU-proven.
 * Pure generation is exported for CPU geometry checks (no renderer needed).
 */
export function makeCliffGeometry({ cliff, cut, eye }) {
  const { columns: rockColumns, slopeColumns, rows: ny, rowFractions, rearDepth, rearTaper } = CLIFF_TOPOLOGY;
  const nx = rockColumns + slopeColumns;
  if (!cut?.rock || cut.rock.length !== cut.W * cut.H) throw new Error('Cliff requires original rock mask');
  const front = empty(), slope = empty(), sides = empty(), points = [], uv = [], skyline = [], normalSums = new Map();
  const panoramaX = Array.from({length: nx+1}, (_,i) => i < slopeColumns
    ? -128 + i / slopeColumns * (cliff.x0 + 128)
    : cliff.x0 + (i-slopeColumns)/rockColumns*(cliff.x1-cliff.x0));
  for (let i = 0; i <= nx; i++) {
    if (i < slopeColumns) {
      skyline.push((slopeY(panoramaX[i])-cliff.y0)/(cliff.y1-cliff.y0));
      continue;
    }
    const x = Math.min(cut.W - 1, Math.round((i-slopeColumns) / rockColumns * (cut.W - 1)));
    let y = 0;
    // Ignore isolated mask flecks: require a short continuous rock run.
    const run = Math.max(2, Math.round(cut.H * 0.02));
    for (; y < cut.H - run; y++) {
      let solid = true;
      for (let k = 0; k < run; k++) if (!cut.rock[(y + k) * cut.W + x]) { solid = false; break; }
      if (solid) break;
    }
    skyline.push(Math.min(0.94, (y + 1) / cut.H));
  }
  for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) {
    const q = rowFractions[j];
    const s = (panoramaX[i]-cliff.x0)/(cliff.x1-cliff.x0), v = 1 - q * (1 - skyline[i]), t = 1 - v;
    const p = cliffWorldPoint(eye, panoramaX[i], cliff.y0 + v * (cliff.y1 - cliff.y0), cliffRadius(cliff, Math.max(0,s), t), j === 0);
    // A gently rounded toe settles below the shoreline instead of ending in a
    // flat, noisy-radius apron. The approved base joins remain planted.
    const footBlend = Math.max(0, 1 - p[1] / 1.4);
    const radius = Math.hypot(p[0] - eye.x, p[2] - eye.z);
    const toeRadius = cliff.R - 6 * Math.sin(Math.PI * s) + 0.35 * Math.sin(s * 9) - 0.35;
    const easedRadius = radius + (toeRadius - radius) * footBlend;
    p[0] = eye.x + (p[0] - eye.x) * easedRadius / radius;
    p[2] = eye.z + (p[2] - eye.z) * easedRadius / radius;
    if (j === 0) p[1] = -0.18;
    if (i < slopeColumns) {
      // The west foot is on the actual land domain; approaching the cliff it
      // descends into the existing inlet. No flat apron or transparent seam.
      let landRadius = cliff.R;
      for (; landRadius < 70; landRadius += 0.25) {
        const land = cliffWorldPoint(eye, panoramaX[i], 1024, landRadius, true);
        if (land[2] >= shoreZ(land[0]) + 0.25) break;
      }
      const join = Math.max(0, Math.min(1,(panoramaX[i]-560)/(cliff.x0-560)));
      const w = join*join*(3-2*join);
      const toe = landRadius*(1-w) + (cliff.R-0.35)*w;
      const measuredRidge = Math.max(toe+7, cliffRadius(cliff,0,1-skyline[i]));
      // Broaden the meadow side into a low mound rather than a thin retaining wall.
      // Narrow back to the exact connected cliff join, with no added edge strip.
      const ridge = Math.max(toe + 7 + 10 * (1-w), measuredRidge);
      // Spread the lowest third over a longer run before the convex shoulder:
      // a concave foot into real ground, not a bank with a sharp basal crease.
      const run = Math.pow(q,0.72)*(1-w)+q*w;
      const r = toe+(ridge-toe)*run;
      const top = cliffWorldPoint(eye,panoramaX[i],slopeY(panoramaX[i]),measuredRidge);
      const u = (panoramaX[i] + 128) / (cliff.x0 + 128);
      const mound = (0.8 * Math.sin(u * Math.PI * 2.4) ** 2 + 0.35 * Math.sin(u * Math.PI * 4.2)) * (1-w);
      const at = cliffWorldPoint(eye,panoramaX[i],1024,r,true);
      // The finite outer endpoint must settle into ground, not stop as a
      // 4m upright wall at the panorama wrap. Only the first208pixels roll off;
      // all seven cliff join vertices remain unchanged; the ridge is now a mound.
      const end = Math.max(0, Math.min(1, (panoramaX[i] + 128) / 208));
      const endRoll = end * end * (3 - 2 * end);
      const roundRise = Math.sin(q * Math.PI * 0.5) ** 2;
      const rise = roundRise * (1-w) + q*q*w;
      // Native rear identity proves this is the foreground meadow, not wind.
      // Keep its broad rounded foot/ridge, without the old2.4/1.8m added humps
      // that steepened the shoulder into a separate angular embankment.
      p[0]=at[0]; p[2]=at[2]; p[1]=-.18+(top[1]+mound+.18)*rise*endRoll;
    }
    if (i > slopeColumns) {
      // Frozen control samples and accepted fall-corridor cross-section.
      // Dry-face bedding is replaced by meter-height outcrops below, not these rows.
      // The short seam transition removes the inherited isolated radial pocket;
      // i==slopeColumns and every original measured join stay untouched.
      const weight=ease(0,0.055,s);
      const topR=cliffRadius(cliff,s,1-skyline[i]);
      const top=cliffWorldPoint(eye,panoramaX[i],cliff.y0+skyline[i]*(cliff.y1-cliff.y0),topR);
      const summit=s>0.34?1.1*Math.exp(-(((s-0.58)/0.13)**2))
        -0.45*Math.exp(-(((s-0.77)/0.075)**2)):0;
      const end=Math.max(0,Math.min(1,(s-0.78)/0.22)),taper=Math.cos(end*Math.PI/2)**2;
      const originalHeight=-0.18+(top[1]+summit+0.18)*taper;
      // Highest ridge is a shallow broad spill reach, not the old mask's tent.
      const spill=ease(0.48,0.55,s)*(1-ease(0.73,0.79,s));
      const height=originalHeight+(12.8-originalHeight)*spill;
      let y=-0.18+(height+0.18)*q;
      const lower=4.15+0.35*(s-0.4),upper=8.45-0.6*(s-0.6);
      const bedRows=[-.18,1.0,2.2,lower-0.75,lower,lower+0.40,6.2,upper-0.75,upper,upper+0.40];
      // Reuse existing samples at bed edges instead of adding uniform rows.
      if(j>0&&j<bedRows.length)y+=(bedRows[j]-y)*ease(10.8,12.2,height);
      const lowRun=ease(.10,.20,s)*(1-ease(.55,.60,s))+ease(.72,.76,s)*(1-ease(.90,.96,s));
      const highRun=ease(.25,.32,s)*(1-ease(.55,.60,s))+ease(.73,.77,s)*(1-ease(.85,.90,s));
      const shelf=(h,d)=>-d*ease(h-1.5,h-0.1,y)*(1-ease(h,h+0.4,y));
      const gaussian=(v,c,w)=>Math.exp(-(((v-c)/w)**2));
      const beds=shelf(lower,0.95)*lowRun+shelf(upper,1.25)*highRun;
      const fissure=0.85*gaussian(s,.345,.018)*ease(1.5,3.0,y)*(1-ease(9.0,10.5,y));
      const toeErosion=(-.45*gaussian(s,.36,.045)+.35*gaussian(s,.48,.025)-.30*gaussian(s,.80,.04))*(1-ease(0,2.4,y));
      let r=toeRadius+0.30*q+beds+fissure+toeErosion;
      if(j>0&&j<=10) {
        // Real bed caps need an INTERIOR planar row. A single smoothed ramp
        // made the previous two courses look like inflated horizontal folds.
        // Reuse the grid for riser / outer edge / cap centre / back edge.
        const ramp=(a,b,x)=>Math.max(0,Math.min(1,(x-a)/(b-a)));
        const form=ramp(.025,.085,s)*(1-ramp(.89,.98,s))*ramp(1.5,4,height);
        // Coherent fault blocks, not repeated noise: adjacent columns bridge
        // these unequal throws as angular fracture planes in the same shell.
        const block=s<.21?.10:s<.33?.62:s<.46?-.10:s<.59?.46:s<.75?.08:s<.86?.52:.08;
        const fault=s<.21?.20:s<.33?-.55:s<.46?.35:s<.59?-.15:s<.75?0:s<.86?-.45:.15;
        const H=height+.18,throwY=fault*H/12.8;
        const low=-.18+.31*H+.55*throwY,high=-.18+.69*H+throwY;
        const strata=[-.18,-.18+.08*H,-.18+.17*H,low-.065*H,low,low+.003*H,low+.006*H,
          high-.055*H,high,high+.0035*H,high+.007*H];
        const run=(a,b,c,d)=>ramp(a,b,s)*(1-ramp(c,d,s));
        // A few short lower plates; one stronger upper ledge broken by faults
        // and the fall channel. Unequal extents/depths avoid a corrugation rhythm.
        const lowDepth=.65*(run(.10,.14,.28,.30)+.75*run(.37,.40,.49,.53)+.60*run(.78,.80,.89,.92));
        const highDepth=1.45*(run(.13,.17,.48,.51)+.72*run(.77,.80,.90,.94));
        const offsets=[0,0,0,0,-lowDepth,-.5*lowDepth,0,0,-highDepth,-.5*highDepth,0];
        const body=ramp(.08,.17,q)*(1-ramp(.74,.89,q));
        let rockR=toeRadius+.30*q+toeErosion+block*body+offsets[j];
        // Inset the established full-width flow corridor; do not move its
        // accepted lip, feeder or ballistic envelope to accommodate new rock.
        const channel=ramp(.48,.53,s)*(1-ramp(.76,.81,s));
        rockR+=Math.max(0,toeRadius+.15-rockR)*channel;
        r+=(rockR-r)*form;
        y+=(strata[j]-y)*form;
      }
      // A small real rolled lip, between the level approach and steep face.
      if(q>=.98&&q<1){const lip=q<.99?.10:.19;r+=(toeRadius+lip-r)*spill;}
      const current=Math.hypot(p[0]-eye.x,p[2]-eye.z),next=current+(r-current)*weight;
      p[0]=eye.x+(p[0]-eye.x)*next/current;
      p[2]=eye.z+(p[2]-eye.z)*next/current;
      p[1]=p[1]*(1-weight)+y*weight;
    }
    points.push(p);
    // Retain the legacy UV buffer for mesh/probe compatibility only.
    // The mountain material uses world positions exclusively.
    const dx = p[0] - eye.x, dz = p[2] - eye.z;
    const py = (90 - Math.atan2(p[1] - eye.y, Math.hypot(dx, dz)) / RAD) / 180 * 2048;
    uv.push([s, (py - cliff.y0) / (cliff.y1 - cliff.y0)]);
  }
  // New crest subdivisions do not move the old meadow/join shoulder. The
  // original row fractions remain in the refined grid, with shared join points.
  for(let j=0;j<ny;j++)if(rowFractions[j]>5/6)for(let i=0;i<=slopeColumns;i++) {
    const a=points[rowFractions.indexOf(5/6)*(nx+1)+i],b=points[ny*(nx+1)+i];
    const f=(rowFractions[j]-5/6)/(1-5/6);
    points[j*(nx+1)+i]=a.map((v,k)=>v+(b[k]-v)*f);
  }
  // Dry outcrops are authored in METERS, not fractions of each column's height.
  // The old .31H/.69H courses climbed with the skyline into long diagonal wedges.
  // [angular start/end, bottom/cap meters, projection meters, small bed dip]
  const outcrops=[
    [.065,.155,.80,1.85,.50,.16], [.165,.255,2.05,3.15,.72,-.12],
    [.265,.345,3.40,4.40,.82,.12], [.350,.430,5.60,6.65,.95,-.10],
    [.420,.475,8.05,9.05,.62,.16], [.280,.395,1.35,2.15,.55,-.15],
    [.385,.470,3.25,4.25,.85,.05], [.825,.890,3.15,4.15,.72,-.08],
    [.860,.945,1.00,1.95,.52,.16],
  ];
  const ramp=(a,b,x)=>Math.max(0,Math.min(1,(x-a)/(b-a)));
  const columns=Array.from({length:nx+1},(_,i)=>Array.from({length:ny+1},(_,j)=>points[j*(nx+1)+i]));
  const refined=Array(nx+1).fill(false),extraSamples=[],removedCaps=[];
  for(let i=slopeColumns+1;i<nx;i++) {
    const s=(panoramaX[i]-cliff.x0)/(cliff.x1-cliff.x0),base=columns[i];
    const strength=(ramp(.045,.075,s)*(1-ramp(.445,.480,s))
      +ramp(.810,.840,s)*(1-ramp(.930,.980,s)))*ramp(2.5,4,base[ny][1]);
    if(strength===0)continue; // slope, first columns, full fall corridor stay exact
    const bottom=base[1][1],top=base[11][1];
    const r0=Math.hypot(base[1][0]-eye.x,base[1][2]-eye.z),r1=Math.hypot(base[11][0]-eye.x,base[11][2]-eye.z);
    const block=s<.18?.12:s<.25?.48:s<.34?-.06:s<.40?.36:s<.48?.08:s<.88?.22:.04;
    const patches=outcrops.filter(p=>s>p[0]&&s<p[1]).map(([a,b,lo,hi,depth,dip])=>{
      const u=(s-a)/(b-a),edge=Math.min(1,u/.18,(1-u)/.24),shift=dip*(u-.5);
      return {lo:lo+shift,hi:hi+shift,depth:depth*edge,rise:Math.max(.55,depth*.70)};
    });
    const shape=p=>{
      const y=p[1],window=ramp(bottom,bottom+.55,y)*(1-ramp(top-.55,top,y));
      if(window===0)return p;
      // Thick planar risers, short asymmetric undercuts, eroded rising caps.
      // Each bed terminates locally instead of joining the next high column.
      let projection=0;
      for(const patch of patches) {
        const z=ramp(patch.lo-.30,patch.lo,y)*(1-ramp(patch.hi,patch.hi+patch.rise,y));
        projection=Math.max(projection,patch.depth*z);
      }
      const joint=.48*Math.max(0,1-Math.abs((s-.245)/.018))*ramp(1.2,1.7,y)*(1-ramp(6.8,7.4,y));
      const wall=r0+(r1-r0)*(y-bottom)/(top-bottom)+block+joint-projection;
      const radius=Math.hypot(p[0]-eye.x,p[2]-eye.z),r=radius+(wall-radius)*window*strength;
      return [eye.x+(p[0]-eye.x)*r/radius,y,eye.z+(p[2]-eye.z)*r/radius];
    };
    // Keep basal cell and q>=.89 crest cells EXACT; only refine their interior.
    for(let j=2;j<11;j++)points[j*(nx+1)+i]=shape(base[j]);
    const list=Array.from({length:ny+1},(_,j)=>points[j*(nx+1)+i]);
    const heights=[bottom+.55,top-.55];
    for(const p of patches)heights.push(p.lo-.30,p.lo,p.hi,p.hi+p.rise*.5,p.hi+p.rise);
    if(Math.abs(s-.245)<.018)heights.push(1.2,1.7,6.8,7.4);
    for(const y of heights.sort((a,b)=>a-b)) {
      if(y<=bottom+1e-7||y>=top-1e-7||list.some(p=>Math.abs(p[1]-y)<1e-7))continue;
      let j=1;while(base[j+1][1]<y)j++;
      const f=(y-base[j][1])/(base[j+1][1]-base[j][1]);
      const p=shape(base[j].map((v,k)=>v+(base[j+1][k]-v)*f));
      list.push(p);extraSamples.push({p,column:i,row:j,f});
    }
    columns[i]=list.sort((a,b)=>a[1]-b[1]);refined[i]=true;
  }
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    if(i>=slopeColumns&&(refined[i]||refined[i+1])&&j>=1&&j<11) {
      if(j!==1)continue;
      // A shared-column zipper consumes every corner sample on BOTH strips:
      // no T-junctions, pasted rocks, extra draws or boundary subdivisions.
      const A=columns[i],B=columns[i+1];
      let a=A.indexOf(points[(nx+1)+i]),b=B.indexOf(points[(nx+1)+i+1]);
      const endA=A.indexOf(points[11*(nx+1)+i]),endB=B.indexOf(points[11*(nx+1)+i+1]);
      while(a<endA||b<endB) {
        const nextA=a<endA?A[a+1][1]:Infinity,nextB=b<endB?B[b+1][1]:Infinity;
        const ps=nextA<=nextB?[A[a],B[b],A[++a]]:[A[a],B[b],B[++b]];
        const n=cross(sub(ps[1],ps[0]),sub(ps[2],ps[0])),p=ps[0];
        // New internal faces obey the SAME conservative standing-area bound.
        // Full-reference normals include unseen caps, but their indices do not.
        accumulateNormals(normalSums,...ps);
        const facing=n[0]*(eye.x-p[0])+n[2]*(eye.z-p[2])+2*Math.hypot(n[0],n[2])
          +n[1]*((n[1]>=0?2.2:.6)-p[1]);
        if(facing<=0){removedCaps.push(ps);continue;}
        triangle(front,...ps,[0,0],[0,0],[0,0],n);
      }
      continue;
    }
    const a = j * (nx + 1) + i, b = a + nx + 1;
    // Alternate diagonals to avoid long regular bands of facets.
    const tris = (i + j) % 2 ? [[a, a + 1, b], [a + 1, b + 1, b]] : [[a, a + 1, b + 1], [a, b + 1, b]];
    for (const ids of tris) {
      // Parametric grid order gives one coherent outward shell. Do not turn an
      // individual buried/concave toe triangle toward the camera: that reverses
      // its shared edges when the terminal profile settles into the ground.
      const ps=ids.map(k=>points[k]), outward=cross(sub(ps[1],ps[0]),sub(ps[2],ps[0]));
      triangle(i < slopeColumns ? slope : front, ...ps, ...ids.map(k => uv[k]), outward, normalSums);
    }
  }
  const ring = [];
  for (let i = 0; i <= nx; i++) ring.push(i);
  for (let j = 1; j <= ny; j++) ring.push(j * (nx + 1) + nx);
  for (let i = nx - 1; i >= 0; i--) ring.push(ny * (nx + 1) + i);
  for (let j = ny - 1; j > 0; j--) ring.push(j * (nx + 1));
  // Radial extrusion keeps the back inside the original angular composition, even
  // at the ends. Its taper lowers the back skyline; top and side walls are real rock.
  const shellRings=[ring.map(k=>points[k])];
  for(let layer=1;layer<=CLIFF_TOPOLOGY.rearSlices;layer++) {
    const f=layer/CLIFF_TOPOLOGY.rearSlices;
    shellRings.push(ring.map(k=>{
      const p=points[k],r=Math.hypot(p[0]-eye.x,p[2]-eye.z);
      const h=Math.min(1,Math.max(0,p[1]/4));
      // Height-aware depth also applies to the terminal CROWN. The old14m
      // extrusion of a buried tip was the thin unsupported cutaway in side views.
      const depth=2+(rearDepth-2)*h*h*(3-2*h),scale=(r+depth*f)/r;
      return [eye.x+(p[0]-eye.x)*scale,p[1]*(1-(1-rearTaper)*f*f),eye.z+(p[2]-eye.z)*scale];
    }));
  }
  const back=shellRings[CLIFF_TOPOLOGY.rearSlices];
  const coverageGroups = [
    { label: 'rock-cliff-front', part: 'front', firstTriangle: 0, triangleCount: front.indices.length / 3 },
    { label: 'mountain-grass-slope', part: 'slope', firstTriangle: 0, triangleCount: slope.indices.length / 3 },
  ];
  const crownPlaneBounds = [];
  const photoUv = p => {
    const dx = p[0] - eye.x, dz = p[2] - eye.z;
    const x = (Math.atan2(dx, -dz) / (2 * Math.PI) + 0.5) * 4096;
    const y = (90 - Math.atan2(p[1] - eye.y, Math.hypot(dx, dz)) / RAD) / 180 * 2048;
    return [(x - cliff.x0) / (cliff.x1 - cliff.x0), (y - cliff.y0) / (cliff.y1 - cliff.y0)];
  };
  // Skip buried bottom segments. For crown triangles ONLY, use the exact plane
  // support bound over the approved play envelope (R2m disk, eye y0.6..2.2m).
  // Head turning cannot change front-facingness. Keep any possible-facing face;
  // actual runtime coverage/occlusion still owns the remaining visibility check.
  for (const [label, start, end] of [['right', nx, nx + ny], ['crown', nx + ny, 2 * nx + ny], ['left', 2 * nx + ny, ring.length]]) {
    const firstTriangle = sides.indices.length / 3;
    for(let layer=0;layer<CLIFF_TOPOLOGY.rearSlices;layer++)for (let i = start; i < end; i++) {
      const next=(i+1)%ring.length,a=shellRings[layer][i],b=shellRings[layer][next],
        c=shellRings[layer+1][next],d=shellRings[layer+1][i];
      const candidates = [[a, c, b, [0, 0], [1, 1], [1, 0]], [a, d, c, [0, 0], [0, 1], [1, 1]]];
      for (let half = 0; half < 2; half++) {
        const [p, q, r, ...tex] = candidates[half], normal = cross(sub(q, p), sub(r, p));
        // Include unseen crown neighbours in shading too: pruning must not alter
        // normals on retained faces or create a material seam at its boundary.
        accumulateNormals(normalSums, p, q, r);
        if (label === 'crown') {
          const length = Math.hypot(...normal), n = normal.map(v => v / length);
          const maxFacing = n[0] * (eye.x - p[0]) + n[2] * (eye.z - p[2])
            + 2 * Math.hypot(n[0], n[2]) + n[1] * ((n[1] >= 0 ? 2.2 : 0.6) - p[1]);
          const retained = maxFacing > 0;
          crownPlaneBounds.push({ originalTriangle: (layer*(end-start)+i-start)*2+half, layer, maxFacing, retained });
          if (!retained) continue;
        }
        triangle(sides, p, q, r, photoUv(p), photoUv(q), photoUv(r), normal);
      }
    }
    const triangleCount = sides.indices.length / 3 - firstTriangle;
    if (triangleCount) coverageGroups.push({ label: 'rock-cliff-' + label, part: 'sides', firstTriangle, triangleCount });
  }
  for (const part of [front, slope, sides]) for (let i = 0; i < part.positions.length; i += 3) {
    const sum = normalSums.get(part.positions.slice(i, i + 3).join(',')), length = Math.hypot(...sum);
    part.normals.splice(i, 3, ...sum.map(v => v / length));
  }
  // Continuous soil potential belongs to connected terrain vertices, never a
  // triangle material ID. Only authored cap/ledge/meadow regions can carry soil;
  // their eligibility is derived from adjacent actual shallow geometric planes.
  const supports = new Map(), soil = new Map(), meadow = new Map();
  for (const part of [front,slope]) for (let t=0;t<part.positions.length;t+=9) {
    const ps=[0,3,6].map(k=>part.positions.slice(t+k,t+k+3));
    const raw=cross(sub(ps[1],ps[0]),sub(ps[2],ps[0]));
    const support=Math.max(0,raw[1]/Math.hypot(...raw));
    for (const p of ps) supports.set(p.join(','),Math.max(supports.get(p.join(','))||0,support));
  }
  // Soil, like normals, is evaluated on the same full geometric reference.
  for(const ps of removedCaps) {
    const n=cross(sub(ps[1],ps[0]),sub(ps[2],ps[0])),up=Math.max(0,n[1]/Math.hypot(...n));
    for(const p of ps)supports.set(p.join(','),Math.max(supports.get(p.join(','))||0,up));
  }
  for (let j=0;j<=ny;j++) for (let i=0;i<=nx;i++) {
    const s=(panoramaX[i]-cliff.x0)/(cliff.x1-cliff.x0), q=rowFractions[j];
    const edge=Math.max(0,Math.min(1,s/0.10,(0.96-s)/0.10));
    // Root only on actual supported crest/bedding, not the obsolete fall column.
    const crest=Math.max(0,Math.min(1,(q-0.78)/0.20));
    const cap=0.72*crest*edge*edge*(3-2*edge);
    // Meadow rock exposure follows actual steep support, not two Gaussian spots.
    const seed=i<slopeColumns ? 1 : cap;
    const p=points[j*(nx+1)+i], k=p.join(',');
    const support=Math.max(0,Math.min(1,((supports.get(k)||0)-0.62)/0.25));
    soil.set(k,seed*support*support*(3-2*support));
    // Authored terrain blend, continuous across vertices, not a per-draw switch.
    meadow.set(k,i<slopeColumns?1-ease(slopeColumns-3,slopeColumns,i):0);
  }
  // Internal corner samples inherit the same continuous authored fields.
  // Shared world keys, including new strip corners, still have one soil value.
  for(const {p,column,row,f} of extraSamples) {
    const a=points[row*(nx+1)+column].join(','),b=points[(row+1)*(nx+1)+column].join(','),key=p.join(',');
    soil.set(key,(soil.get(a)||0)*(1-f)+(soil.get(b)||0)*f);
    meadow.set(key,(meadow.get(a)||0)*(1-f)+(meadow.get(b)||0)*f);
  }
  for(let layer=0;layer<shellRings.length;layer++)for(let i=0;i<ring.length;i++) {
    const p=shellRings[layer][i],key=p.join(','),normal=normalSums.get(key);
    const up=normal?normal[1]/Math.hypot(...normal):0;
    const support=Math.max(0,Math.min(1,(up-0.35)/0.50));
    const crown=ring[i]>=ny*(nx+1)?0.72*support*support*(3-2*support):0;
    const seed=Math.max(soil.get(points[ring[i]].join(','))||0,crown);
    soil.set(key,seed*(1-0.1*layer/CLIFF_TOPOLOGY.rearSlices));
    meadow.set(key,meadow.get(points[ring[i]].join(','))||0);
  }
  // Reuse the existing vertex attribute as a scalar, not a UV/photo lookup or
  // mesh ID. Shared world vertices get exactly the same value on all3meshes.
  for (const part of [front,slope,sides]) for (let i=0;i<part.positions.length;i+=3) {
    part.uvs[i/3*2]=soil.get(part.positions.slice(i,i+3).join(','))||0;
    part.uvs[i/3*2+1]=meadow.get(part.positions.slice(i,i+3).join(','))||0;
  }
  return { front, slope, sides, frontPoints: points, rearBoundary: back, shellRings, skyline, rearDepth, coverageGroups, crownPlaneBounds,
    columns: nx, panoramaX, joinColumn: slopeColumns,
    joinPoints: Array.from({length:ny+1},(_,j)=>points[j*(nx+1)+slopeColumns]),
    panoramaExtent: [-128, cliff.x1] };
}

/** Actual PlayCanvas2.21.4 Asset/Basis loader; ctx.app/device exist in both the
 * shared menu and viewer adapters. No new ctx method, CDN or JPEG fallback.
 * Normal RGB + roughness A share ONE allocation. Destroy unique textures only:
 * new Set(Object.values(textures)).forEach(t => t.destroy()).
 */
export async function loadRockTextures(ctx) {
  const { pc, app, device } = ctx;
  if (!app?.assets || !pc.basisInitialize || typeof WebAssembly === 'undefined') {
    throw new Error('Rock KTX2 requires PlayCanvas Asset/Basis loading and WebAssembly');
  }
  // A native ETC2 or desktop S3TC path is required for the opaque4bpp map and
  // RGBA8bpp map. Never allow Basis' uncompressed16/32bpp fallback to upload.
  if (!device.extCompressedTextureETC && !device.extCompressedTextureS3TC) {
    throw new Error('Rock requires ETC2 or S3TC GPU compression; uncompressed fallback is not allowed');
  }
  const glueUrl = new URL('../assets/rock/basis/basis.wasm.js', import.meta.url).href;
  pc.basisInitialize({ glueUrl,
    wasmUrl: new URL('../assets/rock/basis/basis.wasm.wasm', import.meta.url).href,
    // Wasm is required above. Supplying all3URLs avoids an unrelated global
    // WasmModule configuration replacing our self-contained decoder URLs.
    fallbackUrl: glueUrl, numWorkers: 1,
    rgbPriority: ['etc2','dxt','etc1'], rgbaPriority: ['astc','dxt','etc2'] });
  const assets = app.assets;
  const load = (name, url, formats, maxBytes) => new Promise((resolve, reject) => {
    const asset = new pc.Asset(name, 'texture', { url: url.href }, {
      addressu: 'repeat', addressv: 'repeat', minfilter: 'linear_mip_linear',
      magfilter: 'linear', mipmaps: true, srgb: false, flipY: false,
    });
    asset.once('error', err => { assets.remove(asset); reject(new Error('Rock KTX2 load failed: '+err)); });
    asset.once('load', () => {
      assets.remove(asset); // texture lifetime transfers to the theme, not registry
      const texture = asset.resource;
      if (!texture || texture.width !== 2048 || texture.height !== 2048
          || !formats.includes(texture.format) || texture.gpuSize > maxBytes) {
        texture?.destroy();
        reject(new Error('Rock KTX2 returned an unsupported format/dimension/budget; no fallback'));
      } else resolve(texture);
    });
    assets.add(asset); assets.load(asset);
  });
  let albedo;
  try {
    albedo = await load('rock-albedo', new URL('../assets/rock/rock_face_03_albedo_2k.ktx2', import.meta.url),
      [pc.PIXELFORMAT_DXT1,pc.PIXELFORMAT_ETC1,pc.PIXELFORMAT_ETC2_RGB], 2796216);
    const normal = await load('rock-normal-rough', new URL('../assets/rock/rock_face_03_normal_rough_2k.ktx2', import.meta.url),
      [pc.PIXELFORMAT_DXT5,pc.PIXELFORMAT_ETC2_RGBA,pc.PIXELFORMAT_ASTC_4x4], 5592432);
    return { albedo, normal, roughness: normal };
  } catch (error) { albedo?.destroy(); throw error; }
}

/** CC0 Rock Face 03 scan; one 2.7m world-space repeat on every mesh.
 * Signed triplanar bases keep all three map channels aligned around corners.
 * Fixed sun matches the native photographic sky. This is a compact daylight
 * dielectric BRDF, not a renderer/IBL replacement. Actual runtime owns art QA.
 */
export const FS_ROCK_CLIFF = `
precision highp float;
uniform sampler2D uRockAlbedo; uniform sampler2D uRockNormal;
uniform sampler2D uNoise;
uniform vec3 view_position;
uniform vec3 uFallTop; uniform vec3 uFallFoot; uniform float uFallWidth;
varying vec3 vNormal; varying vec3 vWorld; varying vec2 vUv;
void main() {
  vec3 N = normalize(vNormal);
  vec3 weights = pow(abs(N),vec3(6.0));
  weights /= dot(weights,vec3(1.0));
  vec3 side = step(vec3(0.0),N)*2.0-1.0;
  vec3 p = vWorld / 2.7;
  vec2 ux=vec2(-p.z*side.x,p.y), uy=vec2(p.x,-p.z*side.y), uz=vec2(p.x*side.z,p.y);
  vec3 scan = texture2D(uRockAlbedo,ux).rgb*weights.x
    +texture2D(uRockAlbedo,uy).rgb*weights.y+texture2D(uRockAlbedo,uz).rgb*weights.z;
  vec4 packedX=texture2D(uRockNormal,ux), packedY=texture2D(uRockNormal,uy), packedZ=texture2D(uRockNormal,uz);
  vec3 nx=packedX.rgb*2.0-1.0, ny=packedY.rgb*2.0-1.0, nz=packedZ.rgb*2.0-1.0;
  // Reorient tangent-space slopes around the geometric normal. A flat map
  // yields N exactly, including at projection blends; never RGB-blend normals.
  vec3 relief=vec3(0.0,nx.y,-nx.x*side.x)/max(nx.z,0.25)*weights.x
    +vec3(ny.x,0.0,-ny.y*side.y)/max(ny.z,0.25)*weights.y
    +vec3(nz.x*side.z,nz.y,0.0)/max(nz.z,0.25)*weights.z;
  // Keep the real2.7m patch scale; reduce lighting exaggeration, not map size.
  vec3 rockN=normalize(N+0.38*(relief-N*dot(N,relief)));
  float rough=packedX.a*weights.x+packedY.a*weights.y+packedZ.a*weights.z;
  // Rooted, muted soil grades through the scan rather than a hard lime cap.
  float transition=4.0*vUv.x*(1.0-vUv.x);
  float soil=vUv.x+transition*(scan.g-0.5)*0.20;
  float turf=smoothstep(0.28,0.86,soil);
  float inletToe=(1.0-smoothstep(-7.0,-4.0,vWorld.z))*(1.0-smoothstep(0.4,1.2,vWorld.y));
  // Same time-parametrized gravity arc as the actual returned flow, not an old
  // panorama column. Only adjacent rock/lip/impact and the real y0 toe get wet.
  float flight=sqrt(clamp((uFallTop.y-vWorld.y)/max(uFallTop.y-uFallFoot.y,0.1),0.0,1.0));
  vec2 flowXZ=mix(uFallTop.xz,uFallFoot.xz,flight);
  float beside=1.0-smoothstep(uFallWidth*0.5+0.15,uFallWidth*0.5+1.1,length(vWorld.xz-flowXZ));
  beside*=1.0-smoothstep(uFallTop.y+0.1,uFallTop.y+0.6,vWorld.y);
  float lip=1.0-smoothstep(0.4,2.3,length(vWorld-uFallTop));
  float impact=(1.0-smoothstep(1.0,4.1,length(vWorld.xz-uFallFoot.xz)))*(1.0-smoothstep(0.2,1.8,vWorld.y));
  float toe=(1.0-smoothstep(0.0,0.65,vWorld.y))*(1.0-smoothstep(0.65,0.95,vUv.x));
  float wet=max(max(beside*0.78,lip),max(impact,toe*0.70));
  turf*=(1.0-inletToe)*(1.0-wet*0.55);
  vec3 green=mix(vec3(0.24,0.31,0.16),vec3(0.38,0.43,0.24),scan.g);
  vec3 rooted=mix(scan*vec3(0.80,0.85,0.72),green,0.68);
  vec3 albedo=pow(mix(scan,rooted,turf),vec3(2.2));
  vec3 surfaceN=normalize(mix(rockN,N,turf*0.65));
  albedo*=1.0-wet*(1.0-turf*0.5)*0.24;
  rough=clamp(mix(rough,0.95,turf)-wet*0.18,0.35,0.98);
  vec3 sun=normalize(vec3(0.602,0.719,0.348));
  vec3 V=normalize(view_position-vWorld), H=normalize(sun+V);
  float nl=max(dot(surfaceN,sun),0.0), nv=max(dot(surfaceN,V),0.001);
  float nh=max(dot(surfaceN,H),0.0), vh=max(dot(V,H),0.0);
  float a=rough*rough, a2=a*a;
  float denom=nh*nh*(a2-1.0)+1.0;
  float D=a2/(3.141593*denom*denom);
  float k=(rough+1.0)*(rough+1.0)/8.0;
  float G=nv/(nv*(1.0-k)+k)*nl/(nl*(1.0-k)+k);
  float F=0.04+0.96*pow(1.0-vh,5.0);
  float spec=D*G*F/max(4.0*nv*nl,0.001);
  // Sky-blue ambient and warm daylight, not artificial painted shadow bands.
  vec3 ambient=mix(vec3(0.18,0.21,0.24),vec3(0.32,0.36,0.40),N.y*0.5+0.5);
  vec3 lit=albedo*(ambient+vec3(1.0,0.97,0.91)*nl*0.90)
    +vec3(1.0,0.97,0.91)*spec*nl*0.90;
  vec3 shaded=pow(max(lit,vec3(0.0)),vec3(1.0/2.2));
  // Grassy terrain keeps the actual meadow recipe over its WHOLE supported
  // shoulder. The dark rock/soil palette still belongs to the bare main cliff.
  float contact=turf*max(vUv.y,1.0-smoothstep(0.0,1.3,vWorld.y));
  if(contact>0.001) {
    float dist=length(view_position-vWorld),near=1.0-smoothstep(20.0,80.0,dist);
    vec4 groundA=texture2D(uNoise,vWorld.xz*0.006+0.7);
    vec4 groundB=texture2D(uNoise,vWorld.xz*0.071+0.31);
    vec4 groundC=texture2D(uNoise,vWorld.xz*0.021);
    vec3 ground=mix(vec3(0.30,0.52,0.13),vec3(0.42,0.62,0.18),smoothstep(0.15,0.85,groundA.b*0.7+groundB.r*0.3));
    ground=mix(ground,vec3(0.52,0.66,0.16),smoothstep(0.55,0.95,groundA.r)*0.6+smoothstep(15.0,60.0,dist)*0.3);
    ground*=1.0+((groundC.r-0.5)*0.32+(groundB.g-0.5)*0.16)*near;
    ground=mix(vec3(0.42,0.62,0.18),ground,near);
    ground*=mix(1.0,0.88+0.12*max(dot(N,sun),0.0),vUv.y*smoothstep(0.0,2.0,vWorld.y));
    shaded=mix(shaded,ground,contact);
  }
  gl_FragColor = vec4(shaded, 1.0);
}`;

// Soft impact vapour with broad, slowly evolving density; no hard ring/card edge.
const FS_CLIFF_FOG = `
precision highp float;
uniform sampler2D uNoise;
uniform float uTime; uniform float uAlpha; uniform float uSeed;
varying vec2 vUv;
void main() {
  vec2 q = vUv * 2.0 - 1.0;
  vec2 drift=vec2(uSeed+uTime*0.012,-uTime*0.075);
  float broad=texture2D(uNoise,vUv*0.8+drift).r;
  float curl=texture2D(uNoise,vUv*1.35+drift*0.7+0.31).g;
  float radius=dot(q,q)+(broad-0.5)*0.22;
  float envelope=1.0-smoothstep(0.05,1.0,radius);
  float density=smoothstep(0.18,0.78,broad*0.65+curl*0.35);
  float a=envelope*uAlpha*(0.35+0.65*density);
  gl_FragColor=vec4(vec3(0.89,0.94,0.95)*a,a);
}`;

// Existing RG wave data supplies irregular density, NOT the B caustic web that
// formed parallel neon rails. Advect in flight-time UVs; no new texture/particles.
const FS_CREST_FALL = `
precision highp float;
uniform sampler2D uNoise; uniform float uTime;
varying vec2 vUv;
void main() {
  float y=vUv.y, drop=1.0-y;
  vec2 flow=vec2(vUv.x*1.7,y*0.85+uTime*0.32);
  vec2 warp=texture2D(uNoise,flow*0.43+vec2(0.17,0.61)).rg-0.5;
  float broad=texture2D(uNoise,flow+warp*0.22).r;
  float fine=texture2D(uNoise,vec2(vUv.x*2.3+warp.g*0.3,y*2.6+uTime*0.91)).g;
  float broken=smoothstep(0.25,0.74,broad*0.58+fine*0.42);
  float descent=clamp(drop,0.0,1.0);
  float width=mix(0.84,1.0,descent);
  float edgeNoise=texture2D(uNoise,vec2(y*2.3+uTime*0.12,vUv.x*0.7+0.21)).r;
  float edge=1.0-smoothstep(0.62,1.0,abs(vUv.x*2.0-1.0)/width+(edgeNoise-0.5)*(0.16+descent*0.42));
  // RG encodes wave slopes, not independent density. Keep a coherent body;
  // decorrelated broad sampling only modulates aeration, not transparent slots.
  vec2 airUv=vec2(vUv.x*0.85+y*0.31,y*1.15-vUv.x*0.44+uTime*0.23)+warp*0.18;
  vec2 airWave=texture2D(uNoise,airUv).rg;
  float aeration=smoothstep(0.24,0.76,airWave.r*0.57+airWave.g*0.43);
  float core=1.0-smoothstep(0.25,0.90,abs(vUv.x*2.0-1.0));
  float body=mix(0.46,0.73,core)+aeration*0.12;
  // Preserve the accepted soft sides, feed and progressive impact breakup.
  float breakup=1.0-smoothstep(0.84+fine*0.07,1.0,descent);
  vec3 col=mix(vec3(0.67,0.76,0.78),vec3(0.95,0.97,0.96),0.30+aeration*0.45+broken*0.12);
  float feed=1.0-smoothstep(1.04,1.16,y);
  float a=edge*body*breakup*feed;
  gl_FragColor=vec4(col*a,a);
}`;

/** Highest actual exposed crest → gravity-driven curtain → actual y0 pool.
 * Keep every rock vertex/triangle intact. Solve forward launch speed against
 * ALL real rock triangles clipped to the entire sheet width, not its center.
 */
export function makeCliffWaterfall(geometry, cliff, eye) {
  const { columns: nx, frontPoints } = geometry;
  const crest=frontPoints.slice(CLIFF_TOPOLOGY.rows*(nx+1));
  const highest=Math.max(...crest.map(p=>p[1]));
  const summits=crest.map((p,i)=>Math.abs(p[1]-highest)<1e-6?i:-1).filter(i=>i>=0);
  const crestColumn=summits[Math.floor(summits.length/2)];
  const top=crest[crestColumn].slice(), radius=Math.hypot(top[0]-eye.x,top[2]-eye.z);
  const forward=[(eye.x-top[0])/radius,0,(eye.z-top[2])/radius];
  const across=[forward[2],0,-forward[0]], halfWidth=cliff.fallW*0.5;
  const coordinate=p=>dot(sub(p,top),across);
  const crestSpans=[];
  for(let i=0;i<crest.length-1;i++) {
    let a=crest[i],b=crest[i+1],lo=coordinate(a),hi=coordinate(b);
    if(lo>hi){[a,b]=[b,a];[lo,hi]=[hi,lo];}
    if(hi>lo+1e-8 && hi>=-halfWidth && lo<=halfWidth) crestSpans.push({a,b,lo,hi});
  }
  const sourceAt=x=>{
    if(Math.abs(x)<1e-9)return top.slice();
    const span=crestSpans.find(s=>x>=s.lo-1e-8 && x<=s.hi+1e-8);
    if(!span)throw new Error('Highest crest cannot support the requested waterfall width without changing rock');
    const f=(x-span.lo)/(span.hi-span.lo);
    return span.a.map((v,k)=>v+(span.b[k]-v)*f);
  };
  // A crest breakpoint is a real source edge, not an interpolated floating lip.
  const widths=[-halfWidth,0,halfWidth];
  for(let i=1;i<6;i++)widths.push(-halfWidth+i*cliff.fallW/6);
  for(const s of crestSpans)for(const x of [s.lo,s.hi])if(x>-halfWidth && x<halfWidth)widths.push(x);
  widths.sort((a,b)=>a-b);
  const columns=widths.filter((x,i)=>!i || x-widths[i-1]>1e-8);
  const sources=columns.map(sourceAt), gravity=9.81, clearanceSpeed=0.55;
  const clip=(polygon,bound,greater)=>{
    const out=[];
    for(let i=0;i<polygon.length;i++) {
      const a=polygon[i],b=polygon[(i+1)%polygon.length],x=coordinate(a),y=coordinate(b);
      const inside=greater?x>=bound:x<=bound, next=greater?y>=bound:y<=bound;
      if(inside)out.push(a);
      if(inside!==next){const f=(bound-x)/(y-x);out.push(a.map((v,k)=>v+(b[k]-v)*f));}
    }
    return out;
  };
  let requiredLaunchSpeed=0;
  for(const span of crestSpans) {
    const lo=Math.max(-halfWidth,span.lo),hi=Math.min(halfWidth,span.hi);
    if(hi-lo<1e-8)continue;
    for(const part of [geometry.front,geometry.slope,geometry.sides])for(let i=0;i<part.indices.length;i+=3) {
      let polygon=part.indices.slice(i,i+3).map(k=>part.positions.slice(k*3,k*3+3));
      polygon=clip(clip(polygon,lo,true),hi,false);
      for(const p of polygon) {
        const x=coordinate(p),f=(x-span.lo)/(span.hi-span.lo);
        const source=span.a.map((v,k)=>v+(span.b[k]-v)*f);
        const advance=dot(sub(p,source),forward),drop=source[1]-p[1];
        if(advance<=1e-7)continue;
        if(drop<=1e-8)throw new Error('Rock obstructs highest-crest flow above its source; rock change not permitted');
        requiredLaunchSpeed=Math.max(requiredLaunchSpeed,advance/Math.sqrt(2*drop/gravity));
      }
    }
  }
  // On each clipped polygon, advance and drop are affine. The inequality
  // advance² <= speed²*2*drop/g is convex: its maximum is at a polygon vertex.
  // Thus this is a full-width rock-envelope bound, not a sparse ray estimate.
  // The extra0.55m/s provides increasing physical separation after source
  // contact and room for the tiny chord error of the tessellated parabola.
  const launchSpeed=requiredLaunchSpeed+clearanceSpeed, segments=64;
  const data=empty(),centers=[];
  const point=(source,s)=>{
    const time=Math.sqrt(2*source[1]/gravity)*s;
    return [source[0]+forward[0]*launchSpeed*time,source[1]*(1-s*s),source[2]+forward[2]*launchSpeed*time];
  };
  for(let j=0;j<=segments;j++) {
    const s=j/segments;
    centers.push(point(top,s));
    for(let i=0;i<columns.length;i++) {
      const time=Math.sqrt(2*sources[i][1]/gravity)*s;
      const normal=[forward[0]*gravity*time,launchSpeed,forward[2]*gravity*time],length=Math.hypot(...normal);
      data.positions.push(...point(sources[i],s));data.normals.push(...normal.map(v=>v/length));
      data.uvs.push((columns[i]+halfWidth)/cliff.fallW,1-s);
      if(j<segments && i<columns.length-1) {
        const a=j*columns.length+i,b=a+1,c=a+columns.length,d=c+1;
        data.indices.push(a,c,b,b,c,d);
      }
    }
  }
  // Short shallow feed over the same-generator crown, joined to the SAME sheet.
  // Its bed exists in the full reference; unseen static roof indices stay pruned.
  // Its3cm surface fall gives a readable approach before the rounded spill lip.
  let previous=0;
  const approachCenters=[];
  for(const back of [0.35,1.0,2.0]) {
    const start=data.positions.length/3;
    approachCenters.unshift([top[0]-forward[0]*back,top[1]+0.015*back,top[2]-forward[2]*back]);
    for(let i=0;i<columns.length;i++) {
      const p=sources[i];
      data.positions.push(p[0]-forward[0]*back,p[1]+0.015*back,p[2]-forward[2]*back);
      data.normals.push(0,1,0);data.uvs.push((columns[i]+halfWidth)/cliff.fallW,1+back/12.8);
      if(i<columns.length-1)data.indices.push(start+i,previous+i,start+i+1,start+i+1,previous+i,previous+i+1);
    }
    previous=start;
  }
  approachCenters.push(top.slice());
  return { data,centers,approachCenters,approachLength:2,top,foot:centers[segments],crestColumn,launchSpeed,requiredLaunchSpeed,
    clearanceSpeed,segments,width:cliff.fallW };
}

/**
 * Parent: const textures = await loadRockTextures(ctx) in theme.load, then pass
 * textures here alongside existing cliff/cut/material/billboard/order/mist.
 * Caller owns texture disposal. Material uses the existing factory; all3parts
 * share one material and map set. Keep global uTime and mist update unchanged.
 * The original mask is geometry only; the sky remains the untouched sky photo.
 */
export function buildRockCliff(ctx, { cliff, cut, textures, material, billboard, order, mist }) {
  if (!textures?.albedo || !textures.normal || !textures.roughness) throw new Error('Await loadRockTextures(ctx) before buildRockCliff');
  const geometry = makeCliffGeometry({ cliff, cut, eye: ctx.cameraPosition });
  const waterfall=makeCliffWaterfall(geometry,cliff,ctx.cameraPosition);
  const {top,foot,data}=waterfall;
  const mat = material(ctx, 'rock-cliff', FS_ROCK_CLIFF, { blend: false, depthTest: true, depthWrite: true,
    cull: ctx.pc.CULLFACE_BACK, params: { uRockAlbedo: textures.albedo, uRockNormal: textures.normal,
      uFallTop:top,uFallFoot:foot,uFallWidth:cliff.fallW } });
  const renderParts = {};
  for (const [name, data] of [['front', geometry.front], ['slope', geometry.slope], ['sides', geometry.sides]]) {
    const entity = ctx.entity('rock-cliff-' + name), mesh = ctx.mesh(data.positions, data.normals, data.uvs, data.indices);
    ctx.addRender(entity, mesh, mat, order.cliff);
    renderParts[name] = { entity, mesh, material: mat };
  }
  // Parent may expose this return value on its existing probe. Triangle IDs are
  // stable zero-based offsets in the actual production mesh index buffers, not
  // a second renderer. Use firstTriangle*3 / triangleCount*3 for index ranges.
  // Capture coverage from real play-area eyes with ordinary scene occlusion and
  // back-face culling enabled. Zero sampled IDs alone do NOT prove invisibility
  // (small faces can miss the coverage probe's interior pixel threshold).
  const coverageGroups = geometry.coverageGroups.map(group => ({ ...group, ...renderParts[group.part] }));
  const fall = ctx.entity('fall');
  const fallMesh = ctx.mesh(data.positions, data.normals, data.uvs, data.indices);
  const fallMaterial = material(ctx, 'fall', FS_CREST_FALL, { depthTest: true, depthWrite: false });
  ctx.addRender(fall, fallMesh, fallMaterial, order.fall);
  // Three overlapping, depth-tested clouds at the actual impact, not eight
  // repeated puffs/whole-cliff veil. Saves5instances for the new windfarm.
  const dx=ctx.cameraPosition.x-foot[0], dz=ctx.cameraPosition.z-foot[2], r=Math.hypot(dx,dz);
  const tangent=[-dz/r,dx/r];
  for (const [i, puff] of [
    { w:8.6, h:4.6, y:1.6, across:0, forward:0.8, alpha:0.40 },
    { w:6.2, h:6.0, y:2.4, across:-0.7, forward:0.55, alpha:0.36 },
    { w:8.0, h:4.8, y:2.1, across:1.2, forward:1.10, alpha:0.28 },
  ].entries()) {
    const { w, h, y, across, forward, alpha } = puff;
    const x=foot[0]+dx/r*forward+tangent[0]*across;
    const z=foot[2]+dz/r*forward+tangent[1]*across;
    const m=material(ctx,'cliff-mist',FS_CLIFF_FOG,
      { depthTest:true, depthWrite:false, params:{ uSeed:i*0.29,uAlpha:alpha } });
    const e=billboard(ctx,'cliff-mist',m,w,h,order.mist+i*0.1);
    e.setPosition(x,y,z); e.lookAt(ctx.cameraPosition.x,y,ctx.cameraPosition.z);
    mist.push({e,m,x,y,z,ph:i*1.7,alpha});
  }
  return { geometry, fall, top, foot, waterfall, coverageGroups };
}

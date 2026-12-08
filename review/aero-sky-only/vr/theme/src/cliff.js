// One connected CPU-authored mountain: western meadow slope + measured cliff.
// Keep CLIFF/cut at720..1370; the slope has its own measured silhouette, not a
// widened/stretched photo crop. Parent removes ALL land from its sky separately.
import { shoreZ } from './shoreline.js';
const RAD = Math.PI / 180;
export const CLIFF_TOPOLOGY = Object.freeze({ columns: 24, slopeColumns: 20, rows: 8,
  rowFractions: Object.freeze([0,1/6,2/6,3/6,4/6,5/6,0.94,0.98,1]), rearDepth: 14, rearTaper: 0.82 });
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
      // Two restrained terrain shoulders break the long uninterrupted berm.
      // Both vanish at foot/ridge/join; this changes form, not a painted mask.
      const outcrop = (2.40*Math.exp(-(((u-0.32)/0.10)**2))
        + 1.80*Math.exp(-(((u-0.64)/0.09)**2))) * Math.sin(q*Math.PI)**2 * (1-w);
      p[0]=at[0]; p[2]=at[2]; p[1]=-.18+((top[1]+mound+.18)*rise+outcrop)*endRoll;
    }
    if (i > slopeColumns && i < nx && j > 0 && j < ny) {
      // Replace interior high-frequency radial folds with broad buttresses.
      // Keep the exact toe, skyline, seven join vertices and waterfall corridor.
      const topRadius = cliffRadius(cliff, s, 1 - skyline[i]);
      const bottomRadius = cliff.R - 6 * Math.sin(Math.PI * s) + 0.35 * Math.sin(s * 9) - 0.35;
      // Two connected, piecewise-planar buttresses. The former sinusoidal
      // envelope made inflated lobes; isolated single-row offsets made dents.
      const tent=(x,c,w)=>Math.max(0,1-Math.abs((x-c)/w));
      const profile=-2.2*tent(s,0.52,0.15)+0.80*tent(s,0.70,0.11)
        -1.10*tent(s,0.29,0.10);
      const heightEnvelope=Math.min(1,q/0.25,(1-q)/0.15);
      const shaped = bottomRadius * (1 - q) + topRadius * q + profile*heightEnvelope;
      const seam = Math.min(1, s / 0.12), fallS = (cliff.fallTop[0] - cliff.x0) / (cliff.x1 - cliff.x0);
      const fallClearance = Math.min(1, Math.max(0, (Math.abs(s - fallS) - 0.045) / 0.08));
      const weight = seam * seam * (3 - 2 * seam) * fallClearance * fallClearance * (3 - 2 * fallClearance);
      const r = Math.hypot(p[0] - eye.x, p[2] - eye.z), radius = r + (shaped - r) * weight;
      p[0] = eye.x + (p[0] - eye.x) * radius / r;
      p[2] = eye.z + (p[2] - eye.z) * radius / r;
      // Stagger a few existing junctions across the two broad masses. A regular
      // row cut across every buttress read as an engineered horizontal band.
      const a=tent(s,0.52,0.19), b=tent(s,0.72,0.15);
      const stagger=j===2 ? -0.85*a+0.70*b : j===3 ? 0.65*a-0.50*b
        : j===4 ? -0.35*a+0.35*b : 0;
      p[1]+=stagger*weight;
    }
    if (i > slopeColumns) {
      // One broad offset summit/shoulder, then a rounded descent into the inlet.
      // The waterfall corridor and seven-vertex join stay outside these changes.
      const summit = s > 0.34 ? 1.1 * Math.exp(-(((s-0.58)/0.13) ** 2))
        - 0.45 * Math.exp(-(((s-0.77)/0.075) ** 2)) : 0;
      p[1] += summit * q*q;
      const end = Math.max(0,Math.min(1,(s-0.78)/0.22));
      // One descending shoulder retains body until the final buried column.
      // Multiplying two tapers collapsed the preceding columns into a thin lip.
      const taper = 1-end*end;
      p[1] = -.18 + (p[1]+.18)*taper;
      if (q >= 5/6 && q < 1 && s < 0.90) {
        // Two local upper rows form a real shallow soil shoulder. All original
        // seven join points, skyline, buried base and fall corridor remain exact.
        const fallS = (cliff.fallTop[0]-cliff.x0)/(cliff.x1-cliff.x0);
        const edge = Math.min(1,s/0.10,Math.max(0,(0.90-s)/0.10));
        const clear = Math.min(1,Math.max(0,(Math.abs(s-fallS)-0.055)/0.065));
        const weight = edge*edge*(3-2*edge)*clear*clear*(3-2*clear);
        const topR = cliffRadius(cliff,s,1-skyline[i]);
        const top = cliffWorldPoint(eye,panoramaX[i],cliff.y0+skyline[i]*(cliff.y1-cliff.y0),topR);
        const topY = -.18+(top[1]+summit+.18)*taper;
        const lip = q < 0.90 ? 3.0 : q < 0.97 ? 1.65 : 0.65;
        const drop = q < 0.90 ? 1.80 : q < 0.97 ? 0.90 : 0.36;
        const r = Math.hypot(p[0]-eye.x,p[2]-eye.z);
        const nextR = r+(topR-lip-r)*weight;
        p[0] = eye.x+(p[0]-eye.x)*nextR/r;
        p[2] = eye.z+(p[2]-eye.z)*nextR/r;
        p[1] += (topY-drop-p[1])*weight;
      }
    }
    points.push(p);
    // Retain the legacy UV buffer for mesh/probe compatibility only.
    // The mountain material uses world positions exclusively.
    const dx = p[0] - eye.x, dz = p[2] - eye.z;
    const py = (90 - Math.atan2(p[1] - eye.y, Math.hypot(dx, dz)) / RAD) / 180 * 2048;
    uv.push([s, (py - cliff.y0) / (cliff.y1 - cliff.y0)]);
  }
  // The extra crest rows must only subdivide the existing meadow/edge faces.
  // Re-evaluating their rounded profile near q=1 could turn tiny top faces away
  // from the play area. Keep these non-cap portions exactly on the old surface.
  for (const j of [6,7]) for (let i=0;i<=nx;i++) {
    const s = (panoramaX[i]-cliff.x0)/(cliff.x1-cliff.x0);
    const fallS = (cliff.fallTop[0]-cliff.x0)/(cliff.x1-cliff.x0);
    if (i>slopeColumns && s<0.90 && Math.abs(s-fallS)>0.055) continue;
    const a=points[5*(nx+1)+i], b=points[ny*(nx+1)+i];
    const f=(rowFractions[j]-5/6)/(1-5/6);
    points[j*(nx+1)+i]=a.map((v,k)=>v+(b[k]-v)*f);
  }
  const towardEye = p => [eye.x - p[0], eye.y - p[1], eye.z - p[2]];
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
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
  const back = ring.map(k => {
    const p = points[k], r = Math.hypot(p[0] - eye.x, p[2] - eye.z);
    const h = Math.min(1, Math.max(0, p[1] / 2.5));
    // Crown/upper volume retain14m; lower end walls tuck inward rather than flare.
    const depth = k >= ny * (nx + 1) ? rearDepth : 2 + (rearDepth - 2) * h * h * (3 - 2 * h);
    const scale = (r + depth) / r;
    return [eye.x + (p[0] - eye.x) * scale, p[1] * rearTaper, eye.z + (p[2] - eye.z) * scale];
  });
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
    for (let i = start; i < end; i++) {
      const next = (i + 1) % ring.length, a = points[ring[i]], b = points[ring[next]], c = back[next], d = back[i];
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
          crownPlaneBounds.push({ originalTriangle: (i - start) * 2 + half, maxFacing, retained });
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
  const supports = new Map(), soil = new Map();
  for (const part of [front,slope]) for (let t=0;t<part.positions.length;t+=9) {
    const ps=[0,3,6].map(k=>part.positions.slice(t+k,t+k+3));
    const raw=cross(sub(ps[1],ps[0]),sub(ps[2],ps[0]));
    const support=Math.max(0,raw[1]/Math.hypot(...raw));
    for (const p of ps) supports.set(p.join(','),Math.max(supports.get(p.join(','))||0,support));
  }
  for (let j=0;j<=ny;j++) for (let i=0;i<=nx;i++) {
    const s=(panoramaX[i]-cliff.x0)/(cliff.x1-cliff.x0), q=rowFractions[j];
    const fallS=(cliff.fallTop[0]-cliff.x0)/(cliff.x1-cliff.x0);
    const edge=Math.max(0,Math.min(1,s/0.10,(0.90-s)/0.10));
    const clear=Math.min(1,Math.max(0,(Math.abs(s-fallS)-0.055)/0.065));
    // Grass the actual shallow shoulder from its first support row, not only
    // its final thin edge. Lower rock still has no isolated soil islands.
    const crest=Math.max(0,Math.min(1,(q-0.70)/0.15));
    const cap=crest*edge*edge*(3-2*edge)*clear*clear*(3-2*clear);
    // Meadow rock exposure follows actual steep support, not two Gaussian spots.
    const seed=i<slopeColumns ? 1 : cap;
    const p=points[j*(nx+1)+i], k=p.join(',');
    const support=Math.max(0,Math.min(1,((supports.get(k)||0)-0.62)/0.25));
    soil.set(k,seed*support*support*(3-2*support));
  }
  for (let i=0;i<back.length;i++) soil.set(back[i].join(','),(soil.get(points[ring[i]].join(','))||0)*0.9);
  // Reuse the existing vertex attribute as a scalar, not a UV/photo lookup or
  // mesh ID. Shared world vertices get exactly the same value on all3meshes.
  for (const part of [front,slope,sides]) for (let i=0;i<part.positions.length;i+=3) {
    part.uvs[i/3*2]=soil.get(part.positions.slice(i,i+3).join(','))||0;
    part.uvs[i/3*2+1]=0;
  }
  return { front, slope, sides, frontPoints: points, rearBoundary: back, skyline, rearDepth, coverageGroups, crownPlaneBounds,
    columns: nx, panoramaX, joinColumn: slopeColumns,
    joinPoints: Array.from({length:ny+1},(_,j)=>points[j*(nx+1)+slopeColumns]),
    panoramaExtent: [-128, cliff.x1] };
}

/** Shared world-space mineral relief; uNoise is the already-owned water data texture.
 * Iteration03 diagnosis: .025 colour noise had no relief, while unrestricted
 * .055 vertical growth made eighteen-metre painted lobes. Tint/stripe changes
 * could not fix that. Use metre-scale planes with analytical surface gradients,
 * sparse fissures and growth supported by geometry. Actual stereo QA still owns
 * shader linking, apparent scale, grounding and coverage; CPU checks cannot judge art.
 */
export const FS_ROCK_CLIFF = `
precision highp float;
uniform sampler2D uNoise;
uniform vec3 view_position;
varying vec3 vNormal; varying vec3 vWorld; varying vec2 vUv;
float rockHash(vec3 p) {
  p = fract(p * 0.1031);
  p += dot(p, p.yzx + 33.33);
  return fract((p.x + p.y) * p.z);
}
// Smooth mineral weathering and analytical gradient. Geometry supplies the
// broad fracture planes; no tetrahedral lattice or folded sign-gradient creases.
vec4 rockField(vec3 p) {
  vec3 i=floor(p), f=fract(p), u=f*f*(3.0-2.0*f), du=6.0*f*(1.0-f);
  float a=rockHash(i), b=rockHash(i+vec3(1,0,0));
  float c=rockHash(i+vec3(0,1,0)), d=rockHash(i+vec3(1,1,0));
  float e=rockHash(i+vec3(0,0,1)), h=rockHash(i+vec3(1,0,1));
  float k=rockHash(i+vec3(0,1,1)), l=rockHash(i+vec3(1,1,1));
  float z0=mix(mix(a,b,u.x),mix(c,d,u.x),u.y);
  float z1=mix(mix(e,h,u.x),mix(k,l,u.x),u.y);
  vec3 gradient=vec3(mix(mix(b-a,d-c,u.y),mix(h-e,l-k,u.y),u.z),
    mix(mix(c-a,d-b,u.x),mix(k-e,l-h,u.x),u.z),z1-z0)*du;
  return vec4(gradient,mix(z0,z1,u.z));
}
void main() {
  vec3 N = normalize(vNormal);
  // Broad weathering supports actual buttress/ledge geometry rather than
  // covering it with a second, equally weighted triangular relief mesh.
  vec3 p = vec3(0.8*vWorld.x+0.6*vWorld.z,
                1.2*vWorld.y+0.2*vWorld.x,-0.6*vWorld.x+0.8*vWorld.z);
  vec4 plane = rockField(p*0.30+vec3(4.2,9.7,2.3));
  float mass = rockField(p*0.11+vec3(2.8,7.1,4.3)).w;
  vec3 g = plane.xyz*0.15;
  vec3 gradient = vec3(0.8*g.x+0.2*g.y-0.6*g.z,1.2*g.y,0.6*g.x+0.8*g.z);
  // Existing RG slope data supplies only restrained fine weathering, never the
  // blue caustic channel. Three world projections keep side/front scale coherent.
  vec3 weights = abs(N); weights /= dot(weights,vec3(1.0));
  // At low rooted turf, reuse two of these same three reads for the existing
  // ground recipe. Bare rock retains its original world projections and cost.
  float contactUv=(1.0-smoothstep(0.0,1.3,vWorld.y))*smoothstep(0.54,0.68,vUv.x);
  vec4 noiseX=texture2D(uNoise,mix(vWorld.zy*0.31,vWorld.xz*0.006+0.7,contactUv));
  vec2 ny = texture2D(uNoise,vWorld.xz*0.31).rg-0.5;
  vec4 noiseZ=texture2D(uNoise,mix(vWorld.xy*0.31,vWorld.xz*0.071+0.31,contactUv));
  vec2 nx=noiseX.rg-0.5, nz=noiseZ.rg-0.5;
  vec3 grain = vec3(0,nx.y,nx.x)*weights.x+vec3(ny.x,0,ny.y)*weights.y+vec3(nz.x,nz.y,0)*weights.z;
  vec4 chips = vec4(0,0,0,0.5+nx.x*weights.x+ny.x*weights.y+nz.x*weights.z);
  float fracture = abs(plane.w-0.48);
  float fissure = (1.0-smoothstep(0.008,0.022,fracture))*smoothstep(0.58,0.76,chips.w);
  vec3 relief = gradient*0.55 + grain*0.12;
  vec3 rockN = normalize(N-(relief-N*dot(N,relief)));
  float stone = clamp(0.30+plane.w*0.48+mass*0.22,0.0,1.0);
  vec3 mineral = mix(vec3(0.29,0.36,0.38),vec3(0.64,0.67,0.63),stone);
  mineral += (chips.w-0.5)*0.025;
  mineral *= 1.0-0.12*fissure;
  // vUv.x carries continuous CPU soil eligibility on real cap/ledge terrain.
  // Irregular metre-space edges cross face interiors; neither lighting normals
  // nor a per-triangle plane assigns whole polygons to grass.
  // Bend only an existing contact with broad world-space variation. Exact
  // bare/covered regions stay zero/one: no new isolated green face patches.
  float transition=4.0*vUv.x*(1.0-vUv.x);
  float soil = vUv.x + transition*((chips.w-0.5)*0.025+(plane.w-0.5)*0.24+(mass-0.5)*0.72);
  float turf = smoothstep(0.56,0.64,soil);
  vec3 faceN = normalize(cross(dFdx(vWorld),dFdy(vWorld)));
  faceN *= dot(faceN,N)<0.0 ? -1.0 : 1.0;
  // The low northern inlet toe is exposed stone, not the meadow's dry soil.
  // Restrict this contact weathering to the water-facing end in shared world space.
  float inletToe = (1.0-smoothstep(-7.0,-4.0,vWorld.z))*(1.0-smoothstep(0.4,1.2,vWorld.y));
  turf *= 1.0-inletToe;
  float creviceMoss = fissure*smoothstep(0.55,0.73,mass)*0.16;
  float moss = max(turf,creviceMoss);
  vec3 green = mix(vec3(0.24,0.38,0.10),vec3(0.43,0.57,0.16),0.35+mass*0.45);
  green += (chips.w-0.5)*0.022+dot(grain,vec3(0.03));
  vec3 col = mix(mineral,green,moss);
  // A narrow rooted earth edge seats turf on the existing real shoulder.
  // This is opaque material, not a seam-hiding alpha band or new geometry.
  float rootRim=smoothstep(0.45,0.54,soil)*(1.0-smoothstep(0.58,0.65,soil))*(1.0-inletToe);
  col=mix(col,vec3(0.24,0.30,0.13),rootRim*0.35);
  vec3 surfaceN = normalize(mix(mix(rockN,faceN,0.26),N,turf*0.85));
  vec3 sun = normalize(vec3(0.602,0.719,0.348));
  float light = 0.48+0.56*max(dot(surfaceN,sun),0.0)+0.10*max(surfaceN.y,0.0);
  // A narrow damp toe darkens contact locally; no pale horizontal wash.
  float damp = (1.0-smoothstep(0.0,0.65,vWorld.y))*(1.0-turf);
  col *= 1.0-damp*0.20;
  vec3 V = normalize(view_position-vWorld);
  float glint = pow(max(dot(surfaceN,normalize(sun+V)),0.0),22.0)*(1.0-turf)*(0.045+0.06*damp);
  col += vec3(glint);
  vec3 shaded=col*light;
  // Match only low grassy contact to the existing ground recipe. This is not
  // a pale rock-foot wash and does not alter the meadow or allocate a texture.
  float contact=turf*(1.0-smoothstep(0.0,1.3,vWorld.y));
  if(contact>0.001) {
    vec3 ground=mix(vec3(0.30,0.52,0.13),vec3(0.42,0.62,0.18),
      smoothstep(0.15,0.85,noiseX.b*0.7+noiseZ.r*0.3));
    ground=mix(ground,vec3(0.52,0.66,0.16),smoothstep(0.55,0.95,noiseX.r)*0.6
      +smoothstep(15.0,60.0,length(view_position-vWorld))*0.3);
    shaded=mix(shaded,ground,contact);
  }
  gl_FragColor = vec4(shaded, 1.0);
}`;

// Broad banks are soft vapour, not the impact shader's high-contrast veins.
const FS_CLIFF_FOG = `
precision highp float;
uniform float uTime; uniform float uAlpha; uniform float uSeed;
varying vec2 vUv;
void main() {
  vec2 q = vUv * 2.0 - 1.0;
  float envelope = 1.0 - smoothstep(0.0,1.0,dot(q,q));
  float a = envelope * envelope * uAlpha * (0.92 + 0.08 * sin(uTime * 0.3 + uSeed));
  gl_FragColor = vec4(vec3(0.94,0.99,1.0) * a,a);
}`;

/**
 * Parent wiring (replace whole old buildCliff body):
 * buildRockCliff(ctx, {cliff: CLIFF, cut: S.cliffCut, material,
 *   billboard, shaders: S.SH, order: ORDER, mist: S.decor.mist});
 * `material` is the existing index helper with its normal disposal ownership.
 * No rock texture is created; the original cut mask supplies geometry only.
 * Keep updateEnvironment's mist loop and global uTime update unchanged.
 * IMPORTANT: panoWithoutCliff must remove the ENTIRE rock mask, without its old
 * left/right edge crossfade. This opaque mesh has no crossfading billboard ends.
 */
export function buildRockCliff(ctx, { cliff, cut, material, billboard, shaders, order, mist }) {
  const geometry = makeCliffGeometry({ cliff, cut, eye: ctx.cameraPosition });
  const renderParts = {};
  for (const [name, data] of [['front', geometry.front], ['slope', geometry.slope], ['sides', geometry.sides]]) {
    const mat = material(ctx, 'rock-cliff-' + name, FS_ROCK_CLIFF, { blend: false, depthTest: true, depthWrite: true,
      cull: ctx.pc.CULLFACE_BACK });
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
  const fs = x => (x - cliff.x0) / (cliff.x1 - cliff.x0), ft = y => (cliff.y1 - y) / (cliff.y1 - cliff.y0);
  const top = cliffWorldPoint(ctx.cameraPosition, ...cliff.fallTop, cliffRadius(cliff, fs(cliff.fallTop[0]), ft(cliff.fallTop[1])) - 2.6);
  const footR = cliffRadius(cliff, fs(cliff.fallFoot[0]), 0) - 2.6;
  const foot = cliffWorldPoint(ctx.cameraPosition, ...cliff.fallFoot, footR, true);
  const h = top[1], run = Math.hypot(top[0] - foot[0], top[2] - foot[2]);
  const fall = billboard(ctx, 'fall', material(ctx, 'fall', shaders.FS_FALL, { params: { uTop: 0.45, uBody: 0.85 } }), cliff.fallW, Math.hypot(h, run), order.fall);
  fall.setPosition((top[0] + foot[0]) / 2, h / 2, (top[2] + foot[2]) / 2);
  fall.lookAt(ctx.cameraPosition.x, h / 2, ctx.cameraPosition.z);
  fall.rotateLocal(Math.atan2(run, h) / RAD, 0, 0);
  // Four broad low fog banks across the foot, plus four taller impact puffs.
  // Keep impact spray and the reduced-motion loop. Anchor the broad vapour banks
  // in front of their actual local toe so opaque triangles cannot cut them out.
  for (let i = 0; i < 8; i++) {
    const base = i < 4, s = (i + 0.5) / 4;
    const p = base ? cliffWorldPoint(ctx.cameraPosition, cliff.x0 + s * (cliff.x1 - cliff.x0), 0, cliffRadius(cliff, s, 0) - 1.2, true)
      : cliffWorldPoint(ctx.cameraPosition, cliff.fallFoot[0] + (i - 5.5) * 9, 0, footR - 1.5 - (i % 2), true);
    const size = base ? 9.5 : 3.5 + (i % 2);
    if (base) {
      const dx = p[0] - ctx.cameraPosition.x, dz = p[2] - ctx.cameraPosition.z, radius = Math.hypot(dx,dz);
      const bearing = Math.atan2(dx,dz), halfAngle = Math.atan2(size * 0.5 + 1,radius) + 0.10;
      let nearest = radius;
      for (const q of geometry.frontPoints) if (q[1] < 2.4) {
        const x = q[0] - ctx.cameraPosition.x, z = q[2] - ctx.cameraPosition.z;
        const angle = Math.atan2(Math.sin(Math.atan2(x,z)-bearing),Math.cos(Math.atan2(x,z)-bearing));
        if (Math.abs(angle) <= halfAngle) nearest = Math.min(nearest,Math.hypot(x,z));
      }
      const scale = (nearest - 1.0) / radius;
      p[0] = ctx.cameraPosition.x + dx * scale; p[2] = ctx.cameraPosition.z + dz * scale;
    }
    const fallS = fs(cliff.fallFoot[0]);
    const alpha = base ? 0.025 + 0.035 * Math.max(0,1 - Math.abs(s - fallS) * 4) : 0.28;
    const m = material(ctx, 'cliff-mist', base ? FS_CLIFF_FOG : shaders.FS_MIST,
      { params: { uSeed: i * 0.29, uAlpha: alpha } });
    const e = billboard(ctx, 'cliff-mist', m, size, size * (base ? 0.3 : 0.7), order.mist + i * 0.1);
    const y = base ? 0.55 : size * 0.25 + 0.4;
    e.setPosition(p[0], y, p[2]); e.lookAt(ctx.cameraPosition.x, y, ctx.cameraPosition.z);
    mist.push({ e, m, x: p[0], y, z: p[2], ph: i * 1.7, alpha });
  }
  return { geometry, fall, top, foot, coverageGroups };
}

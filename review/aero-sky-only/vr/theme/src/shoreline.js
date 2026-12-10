// Separate, complementary ground surfaces. North is -Z, floor is y=0, eye stays at 1.6m.
// No panorama colour classification participates in the near shoreline topology.
// The approved city footprint reaches765.858m; retain real floor below its bases.
// Scale the former4096-at600m sampling density to preserve the1.5cm bank error.
export const SHORELINE = Object.freeze({ radius: 800, segments: 5462 });

// Private source-module FX core, not a ctx field or package export. Reuses the
// water draw and legacy ripple's expanding Gaussian ring; never adds a quad/MI.
const noteRipples = new WeakMap(), RIPPLE_LIFE = 1.2;
function initNoteRipples(material) {
  const state = { ages: [RIPPLE_LIFE, RIPPLE_LIFE], values: new Float32Array(4), next: 0, cooldown: 0 };
  noteRipples.set(material, state);
  material.setParameter('uAeroNoteRipples', state.values);
}

/** Internal trigger for the eventual real successful-note adapter. No judgement
 * inference, subscription, score payload or new public host contract lives here.
 */
export function triggerNoteRipple(material, reduced = false) {
  const state = noteRipples.get(material);
  if (!state || reduced || state.cooldown > 0) return false;
  const i = state.next;
  state.next = (i + 1) % 2;
  state.ages[i] = 0;
  state.values[i * 2] = 0.25;
  state.values[i * 2 + 1] = 0;
  state.cooldown = 0.12;
  material.setParameter('uAeroNoteRipples', state.values);
  return true;
}

/** Advance only from the existing environment frame dt. Two live rings maximum;
 * reduced motion clears them, long gaps expire them, bad/negative dt cannot age.
 */
export function updateNoteRipples(material, dt, reduced = false) {
  const state = noteRipples.get(material);
  if (!state) return;
  const step = Number.isFinite(dt) ? Math.max(0, dt) : 0;
  state.cooldown = reduced ? 0 : Math.max(0, state.cooldown - step);
  let changed = false;
  for (let i = 0; i < 2; i++) {
    if (state.ages[i] >= RIPPLE_LIFE) continue;
    changed = true;
    state.ages[i] = reduced ? RIPPLE_LIFE : Math.min(RIPPLE_LIFE, state.ages[i] + step);
    const k = state.ages[i] / RIPPLE_LIFE;
    state.values[i * 2] = k >= 1 ? 0 : 0.25 + 1.55 * (1 - (1 - k) ** 2);
    state.values[i * 2 + 1] = k >= 1 ? 0 : 0.12 * Math.sin(Math.min(1, k * 6) * Math.PI / 2) * (1 - k);
  }
  if (changed) material.setParameter('uAeroNoteRipples', state.values);
}

/** Smooth authored north bank, with a west inlet enclosing POOL [-29,8,5,6]. */
export function shoreZ(x) {
  return -4.4 - 0.008 * x * x + 30 * Math.exp(-(((x + 29) / 12) ** 2));
}

/**
 * CPU mesh data for ctx.mesh(p,n,uv,idx). The same sampled boundary is copied into
 * both indexed meshes, never overlapping discs or alpha-cut surfaces. UV.y is
 * signed distance along Z from the bank (metres); UV.x is world X.
 * The outer circle is polygonal, like groundDisc, and lies beyond the 78m fade.
 */
export function shorelineGeometry({ radius = SHORELINE.radius, segments = SHORELINE.segments } = {}) {
  if (!(radius >= 80) || !Number.isFinite(radius) || !Number.isInteger(segments) || segments < 64 || segments > 8192) {
    throw new RangeError('shoreline: radius >= 80 and integer segments 64..8192 required');
  }
  const land = { p: [], n: [], uv: [], idx: [] }, water = { p: [], n: [], uv: [], idx: [] }, boundary = [];
  const vertex = (g, x, z, shore) => {
    g.p.push(x, 0, z); g.n.push(0, 1, 0); g.uv.push(x, z - shore);
  };
  const triangle = (g, a, b, c) => {
    const p = g.p;
    const up = (p[b * 3 + 2] - p[a * 3 + 2]) * (p[c * 3] - p[a * 3])
      - (p[b * 3] - p[a * 3]) * (p[c * 3 + 2] - p[a * 3 + 2]);
    if (Math.abs(up) > 1e-10) g.idx.push(...(up > 0 ? [a, b, c] : [a, c, b]));
  };
  for (let i = 0; i <= segments; i++) {
    const a = Math.PI * i / segments;
    const x = -radius * Math.cos(a), edge = i === 0 || i === segments ? 0 : radius * Math.sin(a);
    const z = Math.max(-edge, Math.min(edge, shoreZ(x)));
    boundary.push([x, 0, z]);
    vertex(land, x, z, z); vertex(land, x, edge, z);
    vertex(water, x, -edge, z); vertex(water, x, z, z);
    if (i) for (const g of [land, water]) {
      const j = 2 * (i - 1);
      triangle(g, j, j + 1, j + 3); triangle(g, j, j + 3, j + 2);
    }
  }
  // Use this interpolation, not a separate mask, when placing remaining flowers.
  function wetAt(x, z) {
    if (x < -radius || x > radius || Math.hypot(x, z) > radius) return 0;
    const i = Math.min(segments - 1, Math.floor(Math.acos(-x / radius) / Math.PI * segments));
    const a = boundary[i], b = boundary[i + 1];
    const bank = a[2] + (b[2] - a[2]) * (x - a[0]) / (b[0] - a[0]);
    return z < bank ? 1 : 0;
  }
  return { land, water, boundary, wetAt };
}

/**
 * Specialize the existing production floor recipe instead of duplicating its grass,
 * animated world-space water, per-eye reflection or panorama/far-pillar fade.
 * Only the legacy red-channel material classification/mixing and mask foam change.
 * Exact source anchors deliberately fail loudly if the upstream recipe changes.
 */
export function shorelineShaders(floorFragment) {
  const replace = (s, from, to) => {
    if (s.split(from).length !== 2) throw new Error('shoreline: FS_FLOOR integration anchor changed: ' + from);
    return s.replace(from, to);
  };
  let fs = replace(floorFragment, 'varying vec3 vWorld;', 'varying vec3 vWorld; varying vec2 vUv;');
  fs = replace(fs, 'float wet = max(mk.r, poolAt(P));', 'float wet = 1.0; // geometry owns the water domain');
  fs = replace(fs, 'exp(-sq((wet - 0.32) / 0.07))', 'exp(-sq(vUv.y / 0.12))');
  const surface = (water) => {
    let out = replace(fs, 'float wm = smoothstep(0.30, 0.60, wet);', `const float wm = ${water ? '1.0' : '0.0'};`);
    out = replace(out, 'vec3 col = mix(gr, w, wm);', `
      // Keep near-bank detail; filter a distant bank over its screen footprint
      // instead of drawing a high-contrast subpixel strip beside the pillars.
      // Geometry and ordinary opaque depth ownership remain unchanged.
      float bankNoise = texture2D(uNoise, p * 0.38).g;
      float distantBank = smoothstep(50.0, 150.0, t);
      float bankPixel = max(fwidth(vUv.y), 0.02);
      float bankWidth = mix(0.18 + 0.65 * bankNoise, max(1.5, 2.0 * bankPixel), distantBank);
      float bank = 1.0 - smoothstep(0.04, bankWidth, abs(vUv.y));
      vec3 earth = mix(vec3(0.31,0.37,0.22), vec3(0.55,0.56,0.36), bankNoise);
      vec3 col = ${water
        ? 'mix(w, mix(earth, vec3(0.28,0.69,0.60), 0.68), bank * 0.42)'
        : 'mix(gr, earth, bank * 0.64)'};
      // Both sides meet the same muted wet-bank color at a distant shared edge.
      col = mix(col, vec3(0.39, 0.63, 0.48), bank * distantBank);
    `);
    if (water) {
      out = replace(out, 'uniform float uAeroMusicSparkle;', 'uniform float uAeroMusicSparkle; uniform vec4 uAeroNoteRipples;');
      out = replace(out, 'w = mix(w, vec3(0.88, 0.94, 0.94), impactFoam * 0.9);', `
        w = mix(w, vec3(0.88, 0.94, 0.94), impactFoam * 0.9);
        // Same Gaussian ring recipe as FS_RIPPLE, on the existing water surface.
        // Centre/radius stay entirely in the north lagoon; zero is a true no-op.
        if (uAeroNoteRipples.y > 0.0)
          w += vec3(0.9) * exp(-sq((length(p - vec2(0.0, -7.0)) - uAeroNoteRipples.x) / 0.07)) * uAeroNoteRipples.y;
        if (uAeroNoteRipples.w > 0.0)
          w += vec3(0.9) * exp(-sq((length(p - vec2(0.0, -7.0)) - uAeroNoteRipples.z) / 0.07)) * uAeroNoteRipples.w;
      `);
    }
    return out;
  };
  return { land: surface(false), water: surface(true) };
}

/**
 * Parent integration (replace ONLY the existing groundDisc draw):
 *   import { buildShoreline } from './shoreline.js';
 *   S.shoreline = buildShoreline(ctx, { material, floorFragment: SH.FS_FLOOR, order: ORDER.ground });
 * Existing material(ctx,name,fs,options) supplies SH.VS and borrowed uNoise.
 * Existing global uniforms remain: uTime, uPano, red-only uMask (water),
 * uEye0, uPool, uPanoYaw/uPanoTilt and per-eye view_position. No new textures.
 * Keep the current uTime update/freeze/reduced-motion path unchanged.
 * Parent removes grass atlas cells/clumps; remaining flowers should use
 * S.shoreline.wetAt(gx,gz), not the old panorama red mask, for placement.
 * Returns {land,water} each {entity,mesh,material,instance}, geometry, wetAt.
 * Coverage-render access (parent-owned real renderer, not a CPU visibility claim):
 * expose S.shoreline through the existing probe; geometry[kind].idx is the exact
 * triangle list, geometry[kind].p the positions, and [kind].instance the actual
 * draw. Temporarily override instance.material for an ID/coverage pass, retaining
 * scene depth/occluders, then restore it; entity.enabled can isolate either surface.
 * Suggested play-area samples: X/Z centre and +/-1.5m corners, eye Y=1.0/1.6/2.0m,
 * all headings and down/low/oblique views in both eyes. These are proposed review
 * assumptions, not a new supported-play-area contract; parent must use actual XR
 * bounds where available. No below-floor/underwater observer is assumed. Only top
 * triangles are authored; no side, bottom or rear faces exist. Top-facing winding
 * and culling do NOT prove that all faces are visible around the platform/cliff:
 * retain/prune hidden faces only from the parent's real-runtime coverage results.
 * All entities use ctx.entity and normal runtime teardown; resources follow the
 * existing ctx.mesh/material ownership (do not also destroy them on frame update).
 * No transforms/recentering: vertices are in the existing world origin.
 */
export function buildShoreline(ctx, { material, floorFragment, order = 1, ...geometryOptions }) {
  const geometry = shorelineGeometry(geometryOptions), shaders = shorelineShaders(floorFragment);
  const result = { geometry, wetAt: geometry.wetAt };
  for (const kind of ['land', 'water']) {
    const g = geometry[kind], entity = ctx.entity('shoreline-' + kind);
    const mesh = ctx.mesh(g.p, g.n, g.uv, g.idx);
    const mat = material(ctx, 'shoreline-' + kind, shaders[kind], {
      blend: false, depthTest: true, depthWrite: true, cull: ctx.pc.CULLFACE_BACK,
    });
    const instance = ctx.addRender(entity, mesh, mat, order);
    result[kind] = { entity, mesh, material: mat, instance };
  }
  // The parent floor shader multiplies ONLY its existing glints by (1 + this).
  // Zero is the exact ordinary appearance, including startup without a signal.
  result.water.material.setParameter('uAeroMusicSparkle', 0);
  initNoteRipples(result.water.material);
  result.musicSparkle = 0;
  return result;
}

/** Existing frame dt supplies smoothing; no analyser, section labels or new clock.
 * sectionId is opaque: only availability matters. Energy is relative RMS, NOT
 * a chorus classifier. Missing section/energy (even with valid beats) stays calm.
 */
export function updateShorelineMusic(shoreline, ctx, dt) {
  updateNoteRipples(shoreline.water.material, dt, ctx.reduced);
  const signal = ctx.musicSignal;
  const known = !ctx.reduced && signal?.enabled && signal.playing && !signal.idle
    && signal.sectionId != null && Number.isFinite(signal.sectionEnergy);
  if (known) {
    const energy = Math.max(0, Math.min(1, signal.sectionEnergy));
    const target = 0.18 * energy * energy;
    const step = Number.isFinite(dt) ? Math.max(0, dt) : 0;
    shoreline.musicSparkle += (target - shoreline.musicSparkle) * (1 - Math.exp(-step / 0.6));
  } else {
    // OFF, pause, unknown and reduced motion restore the baseline immediately.
    shoreline.musicSparkle = 0;
  }
  shoreline.water.material.setParameter('uAeroMusicSparkle', shoreline.musicSparkle);
}

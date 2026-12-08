// GLSL for the frutiger-aero theme, first ported from aerobeat-web-assembly
// design/style-comps/frutiger-aero/index.html. All unlit and cheap: the 360-degree panorama with
// its ray-cast meadow and lagoon, glass/soap/gel, waterfall, effects. View directions use
// PlayCanvas's per-eye view_position, so VR stereo is right. The sun direction is baked in,
// so the shaders are built once in load().
import { C, glv } from './palette.js';
import { FS_PLATFORM_BODY } from './platform.js';
import { photoYawFor } from './sky.js';

/** How many ambient bubbles the glass panels know about (uBub). */
export const NB = 24;
/**
 * The panel frost (the reference recipe, aerobeat-web-assembly design/theme-concepts/frutiger-aero-panels
 * REFERENCE.md): the blurred scene with a light Aero-blue tint (PANEL_TINT_TOP at the top, a little
 * more at the top than the bottom) and a white lift (PANEL_LIFT_TOP..BOTTOM), about 85% transmission.
 * Contrast for the type comes from a denser frost patch behind each text line (art.js), not the panel.
 */
export const PANEL_TINT = '#0273F5', PANEL_TINT_TOP = 0.30, PANEL_TINT_BOTTOM = 0.20, PANEL_LIFT_TOP = 0.03, PANEL_LIFT_BOTTOM = 0.08;
/** The soft outer shadow that separates a panel from the scene (no stroke): colour, peak alpha, falloff (design px). */
export const PANEL_SHADOW = '#001438', PANEL_SHADOW_A = 0.30, PANEL_SHADOW_W = 18;
/** Where the outer shadow (and every other effect outside the glass) has faded to exactly zero (design px from the edge); the quad's margin is 60 px. */
export const PANEL_SHADOW_END = 50;
/** A soft light glow just inside the glass's edge (Aero glass catches light at its edges): peak lift and width (design px). */
export const PANEL_EDGE_GLOW = 0.40, PANEL_EDGE_GLOW_W = 8;
const gl3 = (v) => `vec3(${v.x.toFixed(6)},${v.y.toFixed(6)},${v.z.toFixed(6)})`;

/**
 * @param {{SUNDIR: {x:number,y:number,z:number}}} k
 */
export function makeShaders({ SUNDIR }) {
  // Yaw only: preserve world up. A shortest3D sun-vector rotation introduced
  //49.84deg of roll and exposed a stretched photo-horizon row in actual VR.
  const photoYaw = photoYawFor(SUNDIR);
  const VS = `
  attribute vec3 aPosition; attribute vec3 aNormal; attribute vec2 aUv0;
  uniform mat4 matrix_model; uniform mat4 matrix_viewProjection; uniform mat3 matrix_normal;
  uniform float uTime; uniform float uWob;
  varying vec3 vWorld; varying vec3 vNormal; varying vec2 vUv; varying vec3 vLocal;
  void main(){
    vec4 w = matrix_model * vec4(aPosition, 1.0);
    w.x += sin(w.y * 16.0 + uTime * 2.3) * uWob;
    vWorld = w.xyz; vLocal = aPosition; vUv = aUv0;
    vNormal = normalize(matrix_normal * aNormal);
    gl_Position = matrix_viewProjection * w;
  }`;

  const COMMON = `
  uniform float uTime; uniform vec3 view_position;
  #define uCamPos view_position
  uniform sampler2D uPano; uniform sampler2D uAeroSky; uniform sampler2D uMask; uniform vec3 uEye0; uniform float uPanoYaw; uniform float uPanoTilt;
  const vec3 COBALT = ${glv(C.cobalt)}; const vec3 MIDSKY = ${glv(C.midsky)}; const vec3 HORIZ = ${glv(C.horizon)};
  const vec3 LAGOON = ${glv(C.lagoon)}; const vec3 DEEP = ${glv(C.deep)}; const vec3 MEADOW = ${glv(C.meadow)};
  const vec3 MEADOWD = ${glv(C.meadowDeep)}; const vec3 SAND = ${glv(C.sand)}; const vec3 INK = ${glv(C.ink)};
  const vec3 SUNC = ${glv(C.sun)}; const vec3 CLOUDW = ${glv(C.cloud)};
  const vec3 SUNDIR = ${gl3(SUNDIR)};
  float sq(float x){ return x * x; }
  /** Equirect lookup: north (-Z) at the image centre, east to the right, zenith at the top. */
  vec2 panoUv(vec3 d){ return vec2(atan(d.x, -d.z) / 6.2831853 + 0.5 + uPanoYaw, acos(clamp(d.y, -1.0, 1.0)) / 3.14159265); }
  /** The sky as seen along d (sky dome and the panel frost); the probe can lower it by uPanoTilt (0 normally; 1 = 180 deg) to put clouds behind the panels. */
  vec2 skyUv(vec3 d){ vec2 uv = panoUv(d); uv.y = clamp(uv.y - uPanoTilt, 0.001, 0.999); return uv; }
  /** Ground point -> its panorama texel, seen from the design eye, so the ground is pinned in the world. */
  vec2 groundUv(vec3 w){ return panoUv(normalize(vec3(w.x, 0.0, w.z) - uEye0)); }
  /** The pool at the cliff's foot (centre x, z; radii x, z in metres): water the panorama hides behind its rocks. */
  uniform vec4 uPool;
  float poolAt(vec3 w){ return 1.0 - smoothstep(0.75, 1.0, length((w.xz - uPool.xy) / uPool.zw)); }
  /** 1 where the floor is lagoon water at this ground point, 0 on grass. */
  float wetAt(vec3 w){ return max(texture2D(uMask, groundUv(w)).r, poolAt(w)); }
  /** wetAt for a point on a menu target's own contact plane: the ground point the design eye sees through it. */
  float wetSeen(vec3 w){ return wetAt(uEye0 + (w - uEye0) * (uEye0.y / max(uEye0.y - w.y, 1e-3))); }
  // Sky ONLY at every elevation: no painted mountain, slope, city or railway.
  // Native Aqua hemisphere projection, level Y and yaw-only sun alignment.
  vec3 skyCol(vec3 d){
    vec2 uv = vec2(atan(d.x,-d.z)/6.2831853+${photoYaw.toFixed(8)}+uPanoYaw,
      clamp(1.0-asin(clamp(d.y,0.0,1.0))*(2.0/3.14159265)-uPanoTilt*2.0,0.003,0.997));
    vec3 photo = pow(texture2D(uAeroSky,uv).rgb, vec3(1.18));
    float photoL = dot(photo,vec3(0.299,0.587,0.114));
    return mix(vec3(photoL),photo,1.32)*vec3(1.06,1.10,1.14);
  }
  /** Environment for glass: sky above; meadow near, lagoon toward the horizon below. */
  vec3 env(vec3 d){
    if (d.y >= 0.0) return skyCol(d);
    float g = -d.y;
    vec3 ground = mix(LAGOON * 1.05, MEADOW * 1.05, smoothstep(0.05, 0.22, g));
    return mix(HORIZ * 0.85 + LAGOON * 0.2, ground, smoothstep(0.0, 0.05, g));
  }
  `;

  // The 360-degree place. Two surfaces, so that each pixel is shaded once:
  //  - FS_SKY on the runtime's sky sphere: the panorama, one texture fetch per pixel (beyond the
  //    near disc, below the horizon, that is the painting's own far ground);
  //  - FS_FLOOR on the near ground disc (80 m, y = 0): the floor, ray-cast from the eye that renders
  //    it (the disc's own world position), so it stays put in VR. The floor is only grass and water:
  //    a procedural meadow and the animated lagoon, split by the water mask (water where the
  //    panorama shows lagoon, grass everywhere else, so rocks, beaches and the monorail's feet are
  //    never smeared onto the floor). From 42 m it fades into the panorama's own pixels and is
  //    exactly the panorama by 78 m, so it meets the sky sphere at the disc's edge without a seam.
  // Cost (the Quest frame gate): the floor computes grass only where there is grass and water only
  // where there is water, fetches the mask once, and mirrors the panorama for the water's
  // reflection by flipping its texture row (no per-pixel atan/acos for the reflected ray).
  const UNDER = `
    // The head under the floor (VR): the view is underwater (or in the ground): a dim lagoon tint, light above.
    if (uCamPos.y < 0.0) {
      vec3 uw = mix(DEEP * 0.5, LAGOON * 0.85, smoothstep(-0.5, 0.9, d.y));
      gl_FragColor = vec4(uw + vec3(0.7, 1.0, 0.9) * pow(max(d.y, 0.0), 6.0) * 0.4, 1.0); return;
    }`;
  const FS_SKY = COMMON + `
  varying vec3 vWorld;
  void main(){
    vec3 d = normalize(vWorld - uCamPos);` + UNDER + `
    // Below the real distant surfaces, only horizon haze: never painted land.
    vec3 col = skyCol(d);
    if (d.y < 0.0) col = mix(col, HORIZ, smoothstep(0.0,0.08,-d.y));
    gl_FragColor = vec4(col, 1.0);
  }`;
  const FS_FLOOR = COMMON + `
  uniform sampler2D uNoise;
  uniform vec2 uAeroFallImpact;
  varying vec3 vWorld;
  const vec3 GRASS = vec3(0.42, 0.62, 0.18); const vec3 GRASSD = vec3(0.30, 0.52, 0.13); const vec3 GRASSL = vec3(0.52, 0.66, 0.16);
  const vec3 WATERN = vec3(0.15, 0.70, 0.67); const vec3 WATERF = vec3(0.48, 0.81, 0.86);
  void main(){
    vec3 v = vWorld - uCamPos;
    float t = length(v);
    vec3 d = v / t;` + UNDER + `
    vec3 P = vec3(vWorld.x, 0.0, vWorld.z);
    vec2 uv = groundUv(P);
    vec4 mk = texture2D(uMask, uv);
    // Real land/water reach800m, including the city bases. Haze contains SKY only;
    // no panorama pixels, silhouettes or painted bridge are a far-floor fallback.
    vec3 horizon = skyCol(normalize(vec3(d.x, 0.0, d.z)));
    float haze = smoothstep(180.0, 580.0, t);
    float wet = max(mk.r, poolAt(P));
    float wm = smoothstep(0.30, 0.60, wet);
    vec2 p = P.xz;
    float near = 1.0 - smoothstep(20.0, 80.0, t);
    vec3 gr = vec3(0.0), w = vec3(0.0);
    if (wm < 0.995) {
      // meadow: procedural grass, darker and lighter patches in world space, blades near the athlete
      vec4 m1 = texture2D(uNoise, p * 0.021), m2 = texture2D(uNoise, p * 0.071 + 0.31), m3 = texture2D(uNoise, p * 0.006 + 0.7);
      vec3 base = mix(GRASSD, GRASS, smoothstep(0.15, 0.85, m3.b * 0.7 + m2.r * 0.3));
      base = mix(base, GRASSL, smoothstep(0.55, 0.95, m3.r) * 0.6 + smoothstep(15.0, 60.0, t) * 0.3);
      float lt = (m1.r - 0.5) * 0.32 + (m2.g - 0.5) * 0.16;
      gr = base * (1.0 + lt * near);
      if (t < 10.0) {
        float bl = texture2D(uNoise, p * 1.9).r * 0.6 + texture2D(uNoise, p * 4.3 + 0.5).g * 0.4;
        gr *= 1.0 + (bl - 0.5) * 0.22 * (1.0 - smoothstep(2.0, 10.0, t));
      }
      if (t < 45.0) {
        vec3 Ng = normalize(vec3((m1.r - 0.5) * 1.1, 1.0, (m1.g - 0.5) * 1.1));
        gr += vec3(0.50, 0.70, 0.18) * pow(max(dot(reflect(d, Ng), SUNDIR), 0.0), 5.0) * 0.35 * near;
      }
      // Nonlinear color thresholds can stripe even mipped noise at distance.
      // Preserve the near meadow; fade distant contrast to the tested mean hue.
      gr = mix(GRASS, gr, near);
    }
    if (wm > 0.005) {
      // lagoon: turquoise water, two scrolling normal-map samples (no per-pixel noise maths), mirroring the
      // panorama, caustics and glints
      vec4 n1 = texture2D(uNoise, p * 0.085 + vec2(0.010, 0.006) * uTime);
      vec4 n2 = texture2D(uNoise, p * 0.19 + vec2(-0.008, 0.012) * uTime);
      float fade = 1.0 / (1.0 + t * 0.07);
      vec2 g = (n1.rg - 0.5) * 0.9 + (n2.rg - 0.5) * 0.7;
      float impactR = distance(p, uAeroFallImpact);
      float impact = 1.0 - smoothstep(0.8, 4.6, impactR);
      float waveStrength = 0.40 * fade + 0.18 * impact;
      vec3 N = normalize(vec3(g.x * waveStrength, 1.0, g.y * waveStrength));
      float fr = min(0.03 + 0.97 * pow(1.0 - max(dot(N, -d), 0.0), 5.0), 0.7);
      vec3 body = mix(mix(WATERN, WATERF, smoothstep(8.0, 70.0, t)), LAGOON, 0.25 * near);
      float caus = smoothstep(0.42, 0.85, n2.b * 0.55 + n1.b * 0.55);
      body += vec3(0.80, 1.0, 0.92) * caus * 0.22 * (1.0 - smoothstep(6.0, 25.0, t));
      // Reflect only the actual native sky. No ghost painted city/mountain in water.
      w = mix(body, skyCol(normalize(reflect(d, N))), fr);
      float sp = smoothstep(0.45, 0.85, n2.a) * smoothstep(0.15, 0.6, n1.b + n1.a * 0.5);
      float tw = fract(uTime * 0.9 + n2.b * 3.0);                       // glints twinkle (a ramp, not a sin per pixel)
      w += vec3(1.0) * sp * (1.0 - tw) * 1.6 * (0.45 + 0.55 * fade);
      w = mix(w, vec3(1.0), exp(-sq((wet - 0.32) / 0.07)) * 0.45 * near);    // a lapping foam line
      // Local aeration, using the same moving noise and the actual waterfall foot.
      // Soft irregular patches, not a new floating disc or repeated ring texture.
      float impactFoam = impact * smoothstep(0.33, 0.72, n1.r * 0.55 + n2.g * 0.45);
      impactFoam = max(impactFoam, (1.0 - smoothstep(0.5, 1.7, impactR)) * 0.8);
      w = mix(w, vec3(0.88, 0.94, 0.94), impactFoam * 0.9);
    }
    vec3 col = mix(gr, w, wm);
    gl_FragColor = vec4(mix(col, horizon, haze), 1.0);
  }`;



  // A frosted-glass panel (the menu targets; the reference: aerobeat-web-assembly design/theme-concepts/
  // frutiger-aero-panels/REFERENCE.md). One quad covers the panel plus a margin (its outer shadow and
  // glow); p = position in design px from the panel centre, y up. The glass shows the panorama
  // pre-blurred on the CPU (uBlur, sampled along the view ray: no screen-space blur) under a light
  // Aero-blue tint and a white lift (about 85% of the scene comes through, blurred); ambient bubbles
  // behind it show as soft pale arcs (uBub). No bevel, no stroke: a 1 px hairline rim (brighter on top,
  // on hover and off-axis), and a soft dark outer shadow that separates it from bright cloud. The
  // content (cover art, icons, text, uTex) carries its own contrast: denser frost behind the type
  // (art.js). A light band runs clockwise around the edge as hold progress (uProg; uHead = the bright
  // lap head), and the select glow (uGlow). uAccent = 1 is Play: the same glass, tinted more aqua.
  const FS_PANEL = COMMON + `
  uniform sampler2D uBlur; uniform sampler2D uTex;
  uniform vec2 uSize; uniform float uMargin; uniform float uRadius;
  uniform float uAlpha, uHover, uProg, uHead, uBand, uGlow, uAccent, uCAlpha, uCOff;
  uniform vec4 uBub[${NB}];
  varying vec2 vUv; varying vec3 vWorld; varying vec3 vNormal;
  float sdRR(vec2 p, vec2 h, float r){ vec2 q = abs(p) - h + r; return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r; }
  // 0..1 position along the rim, clockwise from the top centre (by arc length: the band runs evenly)
  float perim(vec2 p, vec2 h, float r, out float L){
    float a = h.x - r, b = h.y - r, Qq = a + 1.5707963 * r + b; L = 4.0 * Qq;
    vec2 q = abs(p); float sq;
    if (q.x <= a) sq = q.x;
    else if (q.y <= b) sq = a + 1.5707963 * r + (b - q.y);
    else sq = a + r * (1.5707963 - atan(q.y - b, q.x - a));
    float s;
    if (p.x >= 0.0) s = p.y >= 0.0 ? sq : 2.0 * Qq - sq;
    else s = p.y < 0.0 ? 2.0 * Qq + sq : 4.0 * Qq - sq;
    return s / L;
  }
  void main(){
    vec2 full = uSize + 2.0 * uMargin;
    vec2 p = (vUv - 0.5) * full;
    vec2 h = uSize * 0.5;
    float d = sdRR(p, h, uRadius);
    float inside = 1.0 - smoothstep(-0.7, 0.7, d);
    float ty = clamp(0.5 - p.y / uSize.y, 0.0, 1.0);             // 0 top .. 1 bottom
    vec3 g = vec3(0.0);
    // the glass itself (frost, bubbles behind it, rim, content) only where there is glass:
    // the margin around it is only the contact shadow, the hold band and the select glow (cost)
    if (d < 0.8) {
    vec3 V = normalize(vWorld - uCamPos);
    float tFrag = length(vWorld - uCamPos);
    vec3 bg = texture2D(uBlur, skyUv(V)).rgb;
    float bub = 0.0;
    for (int i = 0; i < ${NB}; i++) {
      vec4 B = uBub[i];
      if (B.w <= 0.0) continue;
      vec3 w = B.xyz - uCamPos; float t = dot(w, V);
      if (t < tFrag + 0.03) continue;
      float soft = 0.16 + 0.05 * (t - tFrag);
      vec3 off = w - V * t; float r2 = dot(off, off), lim = (0.93 + 3.0 * soft) * B.w;
      if (r2 > lim * lim) continue;                     // outside this bubble's arc (3 widths out): both terms are ~0
      float rel = sqrt(r2) / B.w;
      bub += exp(-sq((rel - 0.93) / soft)) * 0.5 + (1.0 - smoothstep(0.7, 1.0, rel)) * 0.12;
    }
    bg += vec3(0.75, 0.95, 1.0) * min(bub, 1.0) * 0.16;
    // light Aero frost: the blurred scene, tinted a little blue (more at the top) and lifted toward white
    float tintK = mix(${PANEL_TINT_TOP.toFixed(3)}, ${PANEL_TINT_BOTTOM.toFixed(3)}, ty) + uAccent * 0.16;
    vec3 tintC = mix(${glv(PANEL_TINT)}, vec3(0.08, 0.66, 0.94), uAccent);   // Play: a touch of aqua
    g = mix(bg, tintC, tintK) + vec3(mix(${PANEL_LIFT_TOP.toFixed(3)}, ${PANEL_LIFT_BOTTOM.toFixed(3)}, ty)) + uHover * 0.06;
    // the reference's hairline: a 1 px light rim (white ~25% at the top, ~12% at the bottom; brighter off-axis
    // and on hover). It is the glass's edge, not a stroke for separation (that is the outer shadow).
    float fres = 1.0 - abs(dot(V, normalize(vNormal)));
    float rimA = mix(0.12, 0.25, smoothstep(-h.y, h.y, p.y)) + fres * 0.1 + uHover * 0.15;
    g = mix(g, vec3(1.0), clamp(exp(-sq((d + 1.0) / 0.9)) * rimA, 0.0, 1.0));
    // the edge catches light: a soft white lift just inside the edge (no line: it fades over ~9 px),
    // which with the outer shadow separates the glass from bright cloud
    g = mix(g, vec3(1.0), ${PANEL_EDGE_GLOW.toFixed(3)} * exp(min(d, 0.0) / ${PANEL_EDGE_GLOW_W.toFixed(1)}));
    // content: cover art and text (canvas 2D), which can drift and fade while the hero swaps it
    vec2 cuv = (p + h - vec2(0.0, uCOff)) / uSize;
    vec4 c = texture2D(uTex, vec2(cuv.x, 1.0 - cuv.y));
    c.a *= uCAlpha * step(0.0, cuv.y) * step(cuv.y, 1.0);
    g = mix(g, c.rgb, c.a);
    }

    // compose, premultiplied: the soft outer shadow (evenly all round: it separates the panel from the
    // scene, bright cloud included), glass, then light (hold band, select glow)
    float sd = d;
    // smooth to exactly zero by PANEL_SHADOW_END px, well inside the quad (it used to stop at the quad's
    // edge still at ~6%: a visible hard line, Derrick's review of 0.4.0)
    float fadeOut = 1.0 - smoothstep(0.0, ${PANEL_SHADOW_END.toFixed(1)}, max(sd, 0.0));
    float sh = ${PANEL_SHADOW_A.toFixed(3)} * exp(-max(sd, 0.0) / ${PANEL_SHADOW_W.toFixed(1)}) * fadeOut * fadeOut * (1.0 - inside);
    vec4 o = vec4(${glv(PANEL_SHADOW)} * sh, sh);
    float ga = inside * 0.985;
    o = vec4(g, 1.0) * ga + o * (1.0 - ga);
    float L; float s = perim(p, h, uRadius, L);
    float on = step(0.001, uProg) * uBand * (1.0 - smoothstep(uProg - 0.0005, uProg + 0.002, s));
    // on the panel's edge, a glow outside and a little way in
    float core = exp(-pow((d + 2.5) / 2.2, 2.0));
    float halo = exp(-max(-(d + 2.5), 0.0) / 1.2 - max(d + 2.5, 0.0) / 4.0);   // kept tight: the dark outer shadow stays beyond it
    float head = exp(-max(uProg - s, 0.0) * L / 60.0) * on * step(uProg, 0.995);
    float lap = step(0.001, uHead) * exp(-pow((s - uHead) * L / 50.0, 2.0)) * uBand;
    float track = step(0.001, uProg) * uBand * core * 0.22;
    float band = on * (core * 1.2 + halo * 0.55) + (head + lap) * (core * 1.2 + halo * 1.3) + track;
    o.rgb += mix(vec3(0.45, 0.95, 1.0), vec3(1.0), core) * band;
    o.a = max(o.a, clamp(band, 0.0, 1.0));
    // select: an aqua-white glow along the panel's inner edge and just outside it; the dark outer
    // shadow stays beyond it, so the outline still separates from bright cloud while it glows
    float glow = uGlow * ((1.0 - inside) * exp(-max(d, 0.0) / 3.0) * 0.85 + inside * exp(d / 6.0) * 0.6);
    o.rgb += vec3(0.6, 0.97, 1.0) * glow;
    o.a = max(o.a, clamp(glow, 0.0, 1.0));
    gl_FragColor = o * uAlpha;
  }`;

  // An ambient soap bubble on a camera-facing quad: clear centre, iridescent rim, one specular dot
  // near the bottom and a soft window highlight (as in the reference). uPopT >= 0 runs the pop tear:
  // the film opens from the hit point (uPopDir) and the far side stays as a bright crescent that thins
  // to a sliver (0-60 ms tear, 60-120 ms sliver).
  const FS_BUBBLE = `
  uniform float uTime; uniform float uAlpha, uSeed, uPopT; uniform vec2 uPopDir;
  varying vec2 vUv;
  void main(){
    vec2 q = (vUv - 0.5) * 2.0 * 1.12; float r = length(q);
    if (r > 1.06) discard;
    float disc = 1.0 - smoothstep(0.985, 1.0, r);
    float ang = atan(q.y, q.x);
    float hue = uSeed + ang * 0.16 + r * 1.3 + uTime * 0.05 + q.y * 0.5;
    vec3 iri = 0.5 + 0.5 * cos(6.2831853 * (hue + vec3(0.0, 0.33, 0.67)));
    iri = mix(vec3(0.72, 0.97, 1.0), iri, 0.42);
    iri = mix(iri, vec3(0.55, 1.0, 0.75), smoothstep(0.2, 1.0, (q.x - q.y) * 0.6) * 0.35);
    float film = mix(0.035, 0.5, pow(r, 7.0));
    float rim = exp(-pow((r - 0.955) / 0.035, 2.0)) * 0.55;
    float win = smoothstep(0.55, 0.75, r) * (1.0 - smoothstep(0.82, 0.93, r)) * smoothstep(0.55, 0.95, dot(normalize(q), normalize(vec2(-0.7, 0.7))));
    float spec = exp(-pow(length(q - vec2(0.2, -0.66)) / 0.06, 2.0));
    vec3 col = iri * (film + rim) + vec3(1.0) * (win * 0.32 + spec * 1.1);
    float a = clamp(film * 0.9 + rim + win * 0.3 + spec, 0.0, 1.0);
    if (uPopT >= 0.0) {
      float k = clamp(uPopT / 0.06, 0.0, 1.0);
      float cut = 0.4 + k * 2.2;
      float from = acos(clamp(dot(q / max(r, 1e-4), uPopDir), -1.0, 1.0));
      float keep = smoothstep(cut - 0.08, cut + 0.08, from);
      float edge = exp(-pow((from - cut) / 0.22, 2.0));
      float thin = 1.0 - clamp((uPopT - 0.06) / 0.06, 0.0, 1.0);
      float band = exp(-pow((r - 0.93) / (0.05 + 0.07 * thin), 2.0));
      float shell = mix(band, 1.0, 0.25 * (1.0 - k));
      col = (iri * (0.5 + rim) * shell + vec3(1.0) * (edge * band * 1.2 + spec)) * keep * thin;
      a = clamp(shell * (0.45 + rim) + edge * band, 0.0, 1.0) * keep * thin;
      if (uPopT > 0.12) discard;
    }
    gl_FragColor = vec4(col, a) * disc * uAlpha;
  }`;
  // A pop droplet (cyan, lime or white, white core) and the faint expanding ring.
  const FS_DROP = `
  uniform float uAlpha; uniform vec3 uColor;
  varying vec2 vUv;
  void main(){
    float r = length(vUv - 0.5) * 2.0; if (r > 1.0) discard;
    float a = (1.0 - smoothstep(0.35, 1.0, r)) * uAlpha;
    vec3 c = mix(uColor, vec3(1.0), 1.0 - smoothstep(0.0, 0.5, r));
    gl_FragColor = vec4(c * a, a);
  }`;
  const FS_RING = `
  uniform float uAlpha;
  varying vec2 vUv;
  void main(){
    float r = length(vUv - 0.5) * 2.0;
    float a = exp(-pow((r - 0.9) / 0.025, 2.0)) * uAlpha;
    gl_FragColor = vec4(vec3(1.0) * a, a);
  }`;

  const FS_TEX = `
  uniform sampler2D uTex; uniform float uAlpha;
  varying vec2 vUv;
  void main(){
    vec4 t = texture2D(uTex, vec2(vUv.x, 1.0 - vUv.y));
    float a = t.a * uAlpha;
    if (a < 0.004) discard;
    gl_FragColor = vec4(t.rgb * a, a);
  }`;

  // The waterfall: a strip that narrows toward the lip (uTop = width at the top / at the foot),
  // long streaks streaming down (two noise layers, the lower water faster), churning foam at the
  // foot. A continuous aqua-white body carries irregular foam rather than isolated light strings.
  const FS_FALL = `
  uniform sampler2D uNoise; uniform float uTime; uniform float uTop; uniform float uBody;
  varying vec2 vUv;
  void main(){
    float x = vUv.x, y = vUv.y;                       // y: 0 bottom, 1 top
    float hw = 0.5 * mix(1.0, uTop, y);
    float dx = abs(x - 0.5) / hw;
    if (dx >= 1.0) discard;
    float edge = 1.0 - smoothstep(0.45, 1.0, dx);
    float u = (x - 0.5) / hw;                         // -1..1 across the water at this height
    float drop = 1.0 - y;                             // how far the water has fallen
    float s1 = texture2D(uNoise, vec2(u * 0.55, y * 0.22 + uTime * 0.38 + drop * drop * 0.25)).b;
    float s2 = texture2D(uNoise, vec2(u * 0.9 + 0.37, y * 0.45 + uTime * 0.72 + drop * drop * 0.4)).r;
    float streak = smoothstep(0.20, 0.90, s1 * 0.65 + s2 * 0.55);
    vec3 col = mix(vec3(0.60, 0.85, 0.90), vec3(0.96, 1.0, 1.0), 0.40 + 0.45 * streak);
    float a = edge * mix(0.64, 0.94, streak) * uBody * (1.0 - smoothstep(0.975, 1.0, y));
    float churn = texture2D(uNoise, vec2(u * 0.7 + uTime * 0.05, y * 0.9 - uTime * 0.35)).b;
    float foam = smoothstep(0.20, 0.0, y) * (0.65 + 0.35 * churn) * (1.0 - smoothstep(0.6, 1.0, dx));
    col = mix(col, vec3(1.0), foam);
    a = max(a, foam * 0.95);
    gl_FragColor = vec4(col * a, a);
  }`;

  // The cliff: a real rock mesh about 40 m west (built in index.js), textured with a cutout of the
  // panorama's own cliff (uCliff). Its UVs are laid out so that from the design eye it lines up with
  // the painted cliff, and covers it; in VR it is solid rock with depth. Lit a little by the sun for
  // relief; it fades at the left and right ends (uEdge), cross-fading with the panorama's land, and at its foot.
  const FS_CLIFF = COMMON + `
  uniform sampler2D uCliff; uniform float uEdge;
  varying vec2 vUv; varying vec3 vNormal;
  void main(){
    if (vUv.y > 1.0) discard;
    vec4 t = texture2D(uCliff, vUv);
    float a = t.a * smoothstep(0.0, uEdge, vUv.x) * (1.0 - smoothstep(1.0 - uEdge, 1.0, vUv.x)) * (1.0 - smoothstep(0.96, 1.0, vUv.y));
    if (a < 0.02) discard;
    vec3 N = normalize(vNormal);
    vec3 col = t.rgb * (0.88 + 0.24 * max(dot(N, SUNDIR), 0.0));
    gl_FragColor = vec4(col * a, a);
  }`;

  // Spray at the waterfall's foot: a soft white puff, churning slowly.
  const FS_MIST = `
  uniform sampler2D uNoise; uniform float uTime; uniform float uAlpha; uniform float uSeed;
  varying vec2 vUv;
  void main(){
    vec2 q = vUv * 2.0 - 1.0;
    float d = length(q);
    if (d > 1.0) discard;
    float n = texture2D(uNoise, vUv * 0.6 + vec2(uSeed, uTime * 0.05)).b * 0.6 + texture2D(uNoise, vUv * 1.3 - vec2(uTime * 0.03, uSeed)).r * 0.4;
    float a = (1.0 - smoothstep(0.2, 1.0, d)) * (0.55 + 0.45 * n) * uAlpha;
    gl_FragColor = vec4(vec3(0.97, 1.0, 1.0) * a, a);
  }`;




  const FS_RIPPLE = `
  uniform float uW; uniform float uAlpha;
  varying vec3 vLocal;
  void main(){
    float d = length(vLocal.xz);
    if (d > 1.0) discard;
    float ring = exp(-((d - 0.78) / uW) * ((d - 0.78) / uW));
    float a = uAlpha;
    gl_FragColor = vec4(vec3(1.0) * ring * a * 0.9, ring * 0.7 * a);
  }`;



  const FS_WRIST = COMMON + `
  uniform float uActive; uniform float uAlpha; uniform float uRim;
  varying vec2 vUv;
  void main(){
    vec2 q = vUv * 2.0 - 1.0;
    float d = length(q);
    float aa = 0.035;
    float halo = 1.0 - smoothstep(uRim + 0.13, uRim + 0.13 + aa, d);
    if (halo <= 0.0) discard;
    float inner = 1.0 - smoothstep(uRim - 0.11 - aa, uRim - 0.11, d);
    float rim = (1.0 - smoothstep(uRim, uRim + aa, d)) * (1.0 - inner);
    float gy = clamp(0.5 - q.y * 0.6 + q.x * 0.25, 0.0, 1.0);
    vec3 body = mix(vec3(0.92, 1.0, 0.98), mix(LAGOON, vec3(0.80, 0.95, 1.0), 0.30), gy);
    float hl = 1.0 - smoothstep(0.0, 0.20, length(q - vec2(-0.30, 0.32)));
    body = mix(body, vec3(1.0), hl);
    float dotc = 1.0 - smoothstep(0.075, 0.075 + aa, d);          // the exact wrist point
    vec3 rimC = mix(INK, SUNC * 0.95, uActive);
    vec3 col = mix(vec3(1.0), rimC, rim);
    col = mix(col, body, inner);
    col = mix(col, INK, dotc * inner);
    float a = mix(halo * 0.92, 1.0, rim);
    a = mix(a, 0.62, inner); a = max(a, max(hl * inner, dotc * 0.9));
    a *= uAlpha;
    gl_FragColor = vec4(col * a, a);
  }`;

  const FS_PLATFORM = COMMON + FS_PLATFORM_BODY;
  return { VS, FS_SKY, FS_FLOOR, FS_PLATFORM, FS_PANEL, FS_BUBBLE, FS_DROP, FS_RING, FS_TEX, FS_FALL, FS_CLIFF, FS_MIST, FS_RIPPLE, FS_WRIST };
}

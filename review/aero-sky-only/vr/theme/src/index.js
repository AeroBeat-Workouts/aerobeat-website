// frutiger-aero: a bright eco-utopia seen from a sunny grassy shore, with a turquoise lagoon,
// white organic architecture and a cobalt sky. Implements the AeroBeat menu theme contract
// (@aerobeat/web-contracts/menu-theme-contracts). The shared menu runtime owns screens,
// targets, input rules and alignment; this module only draws and animates.
//
// It is a 360-degree place (contract v2 environment): a generated equirect panorama is the sky
// and far world, the meadow and lagoon are ray-cast on a near ground disc that matches the
// panorama at the horizon, and grass, daisies, a cliff with its waterfall and balloons are
// real geometry around the athlete; a monorail train crosses the painted bridge (src/monorail.js).
// The menu is a set of floating frosted-glass panels (Vista / Aero widgets) on a gentle arc in front
// of the athlete, with soap bubbles drifting around them that pop when touched. The one motion: arriving panels drift in and settle, leaving ones rise
// and fade; hold progress is a band of light running round the panel's rim.
import { C } from './palette.js';
import { parts } from './kit-parts.js';
import { makeShaders, NB } from './shaders.js';
import { quadXZ, makeNoiseTexture } from './geometry.js';
import { buildShoreline } from './shoreline.js';
import { buildRockCliff, loadRockTextures } from './cliff.js';
import { buildDistantCity } from './distant-city.js';
import { buildMeadow } from './meadow.js';
import { buildWindTurbines } from './wind-turbines.js';
import { loadSky, photoYawFor } from './sky.js';
import { makeSkyEnvironment } from './environment-map.js';
import { makeCanvas, infoCanvas, recCanvas, songCanvas, labelCanvas, actionCanvas, PANEL, probeOn } from './art.js';
import { reseed, rnd, paintBalloon, placeOf } from './scenery.js';
import { buildMonorail, updateMonorail, trainAt, describeMonorail, TRAVEL } from './monorail.js';
import { platformMesh, PLATFORM } from './platform.js';

const asset = (path) => new URL('../' + path, import.meta.url).href;
/**
 * Historical generated V4d composition and CPU geometry mask (2:1, north at centre).
 * This is NOT the runtime sky or a photographic reference. loadSky supplies the actual
 * CC0 photograph; V4d supplies only landmark placement and the mountain's geometry mask.
 */
const PANORAMA = 'assets/sky/frutiger-aero-360-V4d.jpg';
/**
 * Sun bearing stays east-south-east, consistent with the approved towers/pillars.
 * Elevation now matches the native CC0 sky photo. Yaw-only lookup keeps its horizon
 * level; do not use an unconstrained3D vector rotation to align a sky's sun.
 */
const SUN = { bearing: 120, elev: 45.9703 };
const DEG = Math.PI / 180;
/** The pool at the cliff's foot, joined to the lagoon: centre x, z and radii x, z in metres (floor water the panorama hides). */
const POOL = [-29, 8, 5, 6];
const DW = 1600, DH = 1000, FOCAL = DH / 2 / Math.tan(20 * DEG);   // the contract's design frame (40 deg FOV)
const clamp01 = (x) => Math.min(1, Math.max(0, x));
const lerp = (a, b, k) => a + (b - a) * k;
const easeIn = (x) => Math.pow(clamp01(x), 2.4);
const easeOut = (x) => 1 - Math.pow(1 - clamp01(x), 3);
const easeOutBack = (x) => { x = clamp01(x); const c = 1.5; return 1 + (c + 1) * Math.pow(x - 1, 3) + c * Math.pow(x - 1, 2); };

// Manual draw order, back to front. Panels sort among themselves by distance (far first) each frame.
const ORDER = { ground: 1, platform: 2, balloon: 3, train: 5, cliff: 6, fall: 7, mist: 8, ripple: 12, decor: 16, bgBubble: 18,
  panel: 30, fgBubble: 90, pop: 95, wrist: 200 };
const RIM = 0.62;     // the wrist drop's ink rim, in quad half-size units: the real hit disc

// Theme-wide state, created in load().
const S = { SH: null, noiseTex: null, cards: {}, uTime: null, uBub: null, FLAT: null, camInv: null, mask: null, blank: null,
  ripples: [], rippleNext: 0, panels: [], bubbles: [], drops: [], rings: [], probe: null, ctx: null,
  train: null, city: null, wind: null, decor: { balloons: [], mist: [] }, tmp: null, tmpV: null, tmpW: null };

let fontsReady = null;

/**
 * Which scenery cards to use (written by tools/make-cards.mjs).
 * Page query ?cards=... or <meta name="aerobeat-cards" content="...">:
 *   approved (default)  assets/cards/manifest.json, unless it is marked provisional
 *   provisional         assets/cards/ even when provisional (placeholder review)
 *   recommended         assets/cards-recommended/: a recommended set pending Derrick's approval
 *   off                 no cards: everything procedural
 */
function cardMode() {
  const q = globalThis.location ? new URLSearchParams(globalThis.location.search).get('cards') : null;
  return q ?? globalThis.document?.querySelector('meta[name="aerobeat-cards"]')?.content ?? 'approved';
}
/** Loads the cards for this page: { [item]: { img, width, height, anchor } }; {} when none apply. */
async function loadCards() {
  const mode = cardMode();
  if (mode === 'off') return {};
  const dir = mode === 'recommended' ? 'assets/cards-recommended/' : 'assets/cards/';
  const res = await fetch(asset(dir + 'manifest.json'));
  if (!res.ok) return {};
  const manifest = await res.json();
  if (manifest.provisional && mode !== 'provisional') return {};
  const out = {};
  await Promise.all(Object.entries(manifest.cards).filter(([id]) => id === '9').map(async ([id, c]) => {
    const img = new Image();
    img.src = asset(dir + c.file);
    await img.decode();
    out[id] = { img, width: c.width, height: c.height, anchor: c.anchor, variant: c.variant };
  }));
  return out;
}

function material(ctx, name, fs, { blend = true, depthTest = true, depthWrite = false, cull = ctx.pc.CULLFACE_NONE, params = {} } = {}) {
  const { pc } = ctx;
  const m = new pc.ShaderMaterial({ uniqueName: 'fa-' + name, vertexGLSL: S.SH.VS, fragmentGLSL: fs,
    attributes: { aPosition: pc.SEMANTIC_POSITION, aNormal: pc.SEMANTIC_NORMAL, aUv0: pc.SEMANTIC_TEXCOORD0 } });
  if (blend) m.blendType = pc.BLEND_PREMULTIPLIED;
  m.depthTest = depthTest; m.depthWrite = depthWrite; m.cull = cull;
  m.setParameter('uWob', 0);
  m.setParameter('uAlpha', 1);
  m.setParameter('uNoise', S.noiseTex);
  for (const [k, v] of Object.entries(params)) m.setParameter(k, v);
  m.update();
  return m;
}
/** Texture with the comp's trilinear filtering (scenery and terrarium plants). */
function texFrom(ctx, source) {
  const { pc } = ctx;
  const t = new pc.Texture(ctx.device, {
    format: pc.PIXELFORMAT_RGBA8, mipmaps: true,
    minFilter: pc.FILTER_LINEAR_MIPMAP_LINEAR, magFilter: pc.FILTER_LINEAR,
    addressU: pc.ADDRESS_CLAMP_TO_EDGE, addressV: pc.ADDRESS_CLAMP_TO_EDGE,
  });
  t.setSource(source);
  return t;
}
function ripple(x, z, r0, r1, life = 1.2, s = 1, w = 0.05) {
  const r = S.ripples[S.rippleNext]; S.rippleNext = (S.rippleNext + 1) % S.ripples.length;
  Object.assign(r, { age: 0, life, r0, r1, s, w });
  r.e.enabled = true;
  r.e.setPosition(x, 0.004, z);
}
// ---------------------------------------------------------------------------
// Target visuals: floating frosted-glass panels (the concept aerobeat-web-assembly
// design/theme-concepts/frutiger-aero-panels, approved). Every target is one quad with FS_PANEL:
// the hero (playlist of the day / playlist info), portrait recommendation cards, landscape song
// cards, pill bars for Library, More and Back, and the cobalt gel Play. The hit rectangle is the
// panel itself; the panel floats at its ctx.menuPlace depth (no ground or water contact).
// ---------------------------------------------------------------------------
/** Quad margin around a panel (design px), for its contact shadow and select glow. */
const MARGIN = 60;
/** How far a panel turns toward the eye: 35% sideways, 20% up/down (approved; 1 = fully). */
const TURN_YAW = 0.35, TURN_PITCH = 0.2;

function panelMat(ctx, spec, accent) {
  const short = Math.min(spec.w, spec.h);
  return material(ctx, 'panel', S.SH.FS_PANEL, {
    params: {
      uTex: S.blank, uSize: [spec.w, spec.h], uMargin: MARGIN, uRadius: short * (spec.bar ? 0.27 : 0.13),
      uAlpha: 1, uHover: 0, uProg: 0, uHead: 0, uBand: 1, uGlow: 0, uAccent: accent ? 1 : 0, uCAlpha: 1, uCOff: 0,
    },
  });
}
/** Builds one panel target: spec { cx, cy, w, h, ground, bar?, center? } in design px. */
function buildPanel(ctx, o, spec, order, accent = false) {
  const { depth: d, px } = ctx.menuPlace(spec.cx, spec.ground);
  const vis = ctx.entity('panel', o.root);
  const m = panelMat(ctx, spec, accent);
  ctx.addRender(vis, ctx.quad, m, order);
  vis.setLocalScale((spec.w + 2 * MARGIN) * px, (spec.h + 2 * MARGIN) * px, 1);
  Object.assign(o.view, { vis, m, spec, px, order, phase: (o.index * 1.7 + spec.cx * 0.013) % 6.283, selT: -1, tex: null });
  S.panels.push(o);
  return { depth: d, position: [spec.cx, spec.cy], center: spec.center, hit: { width: spec.w, height: spec.h } };
}

const tmpQ = { a: null, b: null };
/** Per-frame: arrive / leave, idle bob, hover lift, press, hold band, select glow, content swap. */
function updatePanel(ctx, o, dt) {
  const v = o.view, s = o.show, time = ctx.time, P = ctx.cameraPosition;
  const pin = S.probe?.pins[o.name];
  if (v.selT >= 0) { v.selT += dt; if (v.selT > 1.2) v.selT = -1; }
  const sel = v.selT >= 0 ? v.selT : o.dipT >= 0 ? o.dipT : -1;
  const press = sel >= 0 ? Math.sin(Math.min(1, sel / 0.22) * Math.PI) * Math.max(0, 1 - sel * 0.5) : 0;
  const glow = pin ? pin.glow ?? 0 : Math.max(o.flash, v.selT >= 0 ? Math.exp(-v.selT * 2.2) * Math.min(1, v.selT / 0.06) : 0);
  const hover = pin ? pin.hover ?? 0 : Math.max(o.hoverAmt, o.armSm);
  const frozen = ctx.reduced || S.probe?.frozen;
  // place the root where the runtime wants it (it glides the hero); the hit plane is its child
  o.root.setPosition(o.base);
  // the visual: along the ray from the eye; arriving panels drift in from further away and below,
  // leaving ones rise and fade; hover lifts it toward the eye, a press pushes it back a little
  const bob = frozen ? 0 : Math.sin(time * 2 * Math.PI * 0.2 + v.phase) * 0.015;
  const back = o.visible ? (1 - Math.min(1, s)) * 0.25 : 0;
  const rise = o.visible ? -(1 - Math.min(1, s)) * 0.06 : (1 - s) * 0.12;
  const lift = hover * 0.06 - press * 0.035 - back;
  const toEye = S.tmpV.copy(P).sub(o.base);
  const dist = toEye.length(); toEye.mulScalar(1 / dist);
  const pos = S.tmp.copy(o.base).add(S.tmpW.copy(toEye).mulScalar(lift));
  pos.y += bob + rise + hover * 0.01;
  v.vis.setPosition(pos);
  // turn partly toward the athlete (upright, no roll): the quad's front is its local +Z
  const n = S.tmpW.set(toEye.x * TURN_YAW, toEye.y * TURN_PITCH, toEye.z).normalize();
  v.vis.lookAt(S.tmpV.copy(pos).sub(n));
  const k = (1 - press * 0.03) * lerp(0.92, 1, clamp01(s));
  v.vis.setLocalScale((v.spec.w + 2 * MARGIN) * v.px * k, (v.spec.h + 2 * MARGIN) * v.px * k, 1);
  // content: the hero's swap drifts its content up and out, the new content comes up from below
  let cAlpha = 1, cOff = 0;
  if (S.probe?.locks[o.name]) { /* probe: content held still */ } else if (o.swap?.phase === 'out') { cAlpha = 1 - easeIn(o.swap.k); cOff = easeIn(o.swap.k) * 40; }
  else if (o.swap?.phase === 'in') { cAlpha = easeOut(o.swap.k); cOff = -(1 - easeOut(o.swap.k)) * 30; }
  const m = v.m;
  m.setParameter('uAlpha', clamp01(s / 0.6));
  m.setParameter('uHover', hover + glow * 0.5);
  m.setParameter('uProg', pin ? pin.progress ?? 0 : o.progress);
  m.setParameter('uHead', pin ? 0 : o.head);
  m.setParameter('uBand', pin ? 1 : o.band);
  m.setParameter('uGlow', glow);
  m.setParameter('uCAlpha', cAlpha);
  m.setParameter('uCOff', cOff);
}
function setPanelContent(ctx, o, tex) {
  if (S.probe?.locks[o.name] && tex !== o.view.tex) return;
  o.view.tex = tex;
  o.view.m.setParameter('uTex', S.probe?.bg ? S.probe.bgFor(ctx, tex) : tex);
}
/** Select feedback for targets that change the screen (a press, then a short aqua-white glow). */
const selectPanel = (ctx, o) => { o.view.selT = 0; };
const panelVisual = (build) => ({ build, update: updatePanel, setContent: setPanelContent, select: selectPanel });

// Layout on the 1600x1000 design frame (the concept's spots; hit sizes and gaps pass tools/shots.mjs).
// `ground` is the design row handed to ctx.menuPlace, which sets each tier's depth: the bars and Play
// nearest (1.5 m), then the hero, the song cards, and the recommendations furthest.
const HERO = { cx: 430, cy: 400, ...PANEL.info, ground: 700, center: [800, 400] };
const RECS = [920, 1180, 1440].map((cx) => ({ cx, cy: 330, ...PANEL.recommendation, ground: 600 }));
const SONGS = [[290, 262], [290, 535], [1310, 262], [1310, 535]].map(([cx, cy]) => ({ cx, cy, ...PANEL.song, ground: 610 }));
const BAR_L = { cx: 340, cy: 856, ...PANEL.action, ground: 940, bar: true }, BAR_R = { ...BAR_L, cx: 1340 };

// ---------------------------------------------------------------------------
// Ambient soap bubbles that pop. Most drift up behind the panels (and show through the glass as
// soft pale arcs); a few float in front, and fade away while they would cover a panel. More rise
// all around the athlete. The runtime owns the input (ctx.addPoppable: a click, a webcam wrist, or
// a VR trigger/pinch); the theme draws the pop: the film tears to a crescent, thins to a sliver,
// bursts into a ring of droplets, a faint ring expands and nearby bubbles get a small push. The
// bubble grows back after 2.5 s.
// ---------------------------------------------------------------------------
const POP = { tear: 0.06, sliver: 0.12, regrow: 2.5 };
const DROP_COLOURS = [[1, 1, 1], [0.7, 0.98, 1], [0.78, 1, 0.7], [0.85, 0.95, 1]];
function placeOnRay(ctx, b, sx, sy) {
  const p = ctx.worldAt(sx, sy, b.depth);
  b.x = p.x; b.y = p.y; b.z = p.z;
}
function spawnBubble(ctx, b, first = false) {
  if (b.around) {
    b.bearing = rnd() * 360; const [x, , z] = dirAt(b.bearing);
    b.x = x * b.dist; b.z = z * b.dist; b.y = first ? 0.3 + rnd() * 4 : 0.2;
  } else {
    const sx = b.front ? (rnd() < 0.5 ? 50 : 1555) + (rnd() - 0.5) * 30 : rnd() * DW;
    placeOnRay(ctx, b, sx, first ? rnd() * DH : DH * 1.05);
  }
  b.fade = first ? 1 : 0;
}
function buildBubbles(ctx) {
  reseed(7);
  const list = [];
  for (let i = 0; i < 34; i++) {
    const front = i < 4, around = i >= NB;
    const b = { front, around, depth: front ? 1.15 + rnd() * 0.25 : 2.2 + rnd() * 2.6, dist: 2.5 + rnd() * 5,
      R: front ? 0.028 + rnd() * 0.022 : around ? 0.06 + rnd() * 0.08 : 0.05 + rnd() * 0.09,
      speed: 0.05 + rnd() * 0.1, wob: rnd() * 6.28, popT: -1, alive: true, respawn: 0, fade: 1, cover: 0, x: 0, y: 0, z: 0, dir: [1, 0] };
    b.m = material(ctx, 'bubble', S.SH.FS_BUBBLE, { params: { uSeed: rnd(), uPopT: -1, uPopDir: [1, 0] } });
    b.e = ctx.entity('bubble');
    b.mi = ctx.addRender(b.e, ctx.quad, b.m, front ? ORDER.fgBubble : ORDER.bgBubble);
    spawnBubble(ctx, b, true);
    b.first = { x: b.x, y: b.y, z: b.z };
    if (typeof ctx.addPoppable === 'function') b.handle = ctx.addPoppable(b.e, { radius: b.R * 1.1, onPop: ({ point }) => popBubble(ctx, b, point) });
    list.push(b);
  }
  S.bubbles = list;
  S.drops = Array.from({ length: 140 }, () => {
    const m = material(ctx, 'drop', S.SH.FS_DROP, { depthTest: false, params: { uColor: [1, 1, 1] } });
    const e = ctx.entity('drop'); const mi = ctx.addRender(e, ctx.quad, m, ORDER.pop); e.enabled = false;
    return { e, m, mi, age: 1, life: 1, p: new ctx.pc.Vec3(), v: new ctx.pc.Vec3(), size: 0.01 };
  });
  S.rings = Array.from({ length: 6 }, () => {
    const m = material(ctx, 'ring', S.SH.FS_RING, { depthTest: false });
    const e = ctx.entity('pop-ring'); const mi = ctx.addRender(e, ctx.quad, m, ORDER.pop); e.enabled = false;
    return { e, m, mi, age: 1, R: 0.1, p: new ctx.pc.Vec3() };
  });
}
/** The pop: the tear opens from the hit point (in the bubble's own plane), faint ring, small push. */
function popBubble(ctx, b, point) {
  if (b.popT >= 0 || !b.alive) return;
  const c = b.e.getPosition();
  let dx = -0.6, dy = 0.4;
  if (point) { const h = S.tmp.copy(point).sub(c); dx = h.dot(b.e.right); dy = h.dot(b.e.up); }
  const l = Math.hypot(dx, dy) || 1;
  b.dir = [dx / l, dy / l];
  b.m.setParameter('uPopDir', b.dir);
  b.popT = 0;
  if (b.handle) b.handle.enabled = false;
  const ring = S.rings.find((r) => r.age >= 1);
  if (ring) { ring.age = 0; ring.R = b.R; ring.p.copy(c); ring.e.enabled = true; ring.mi.drawOrder = b.mi.drawOrder + 0.5; }
  for (const o of S.bubbles) if (o !== b && o.alive) {
    const d = S.tmpV.set(o.x - b.x, o.y - b.y, o.z - b.z), L = d.length();
    if (L < b.R * 6 && L > 1e-6) { d.mulScalar(o.R * 0.04 / L); o.x += d.x; o.y += d.y; o.z += d.z; }
  }
}
function spawnDroplets(ctx, b) {
  const c = b.e.getPosition(), right = b.e.right, up = b.e.up, n = 30;
  let k = 0;
  for (const d of S.drops) {
    if (d.age < 1) continue;
    const a = (k / n) * Math.PI * 2 + Math.random() * 0.2, r = b.R * (1 + (Math.random() - 0.5) * 0.12);
    d.p.copy(c).add(S.tmpV.copy(right).mulScalar(Math.cos(a) * r)).add(S.tmpW.copy(up).mulScalar(Math.sin(a) * r));
    d.v.copy(right).mulScalar(Math.cos(a)).add(S.tmpW.copy(up).mulScalar(Math.sin(a))).mulScalar(b.R * (0.25 + Math.random() * 0.25));
    d.size = b.R * 2 * (0.03 + Math.random() * 0.05 + (Math.random() < 0.15 ? 0.04 : 0));
    d.age = 0; d.life = 0.42 + Math.random() * 0.22; d.e.enabled = true;
    d.mi.drawOrder = b.mi.drawOrder + 0.5;
    d.m.setParameter('uColor', DROP_COLOURS[k % DROP_COLOURS.length]);
    if (++k >= n) break;
  }
}
/** Design-frame rectangles of the panels on screen now (front bubbles fade while over one). */
function panelRects() {
  const out = [];
  for (const o of S.panels) if (o.visible && o.show > 0.3) {
    const sp = o.view.spec, c = toDesign(S.ctx, o.base);
    if (c) out.push([c[0] - sp.w / 2, c[1] - sp.h / 2, c[0] + sp.w / 2, c[1] + sp.h / 2]);
  }
  return out;
}
const bubArr = new Float32Array(NB * 4);
function updateBubbles(ctx, frameDt, step = 0) {
  // the probe can freeze everything and step the pop by hand (tools/env-shots.mjs pop frames)
  const dt = S.probe?.frozen ? step : frameDt;
  const amb = ctx.reduced || S.probe?.frozen ? 0 : 1, t = ctx.time, rects = panelRects();
  for (let i = 0; i < S.bubbles.length; i++) {
    const b = S.bubbles[i];
    if (b.popT >= 0) {
      const prev = b.popT; b.popT += dt;
      if (prev < POP.sliver && b.popT >= POP.sliver) spawnDroplets(ctx, b);
      b.m.setParameter('uPopT', b.popT);
      if (b.popT > POP.sliver) { b.alive = false; b.popT = -1; b.respawn = POP.regrow; b.m.setParameter('uPopT', -1); }
    }
    if (!b.alive) { b.respawn -= dt; if (b.respawn <= 0) { b.alive = true; spawnBubble(ctx, b); } }
    b.y += b.speed * dt * amb;
    b.x += Math.sin(t * 0.5 + b.wob) * 0.012 * dt * amb;
    const top = b.around ? 6 : ctx.cameraPosition.y + b.depth * Math.tan(20 * DEG) * 1.15;
    if (b.y > top + b.R) spawnBubble(ctx, b);
    b.fade = Math.min(1, b.fade + dt * 0.8);
    b.e.enabled = b.alive;
    b.e.setPosition(b.x, b.y, b.z);
    face(ctx, b.e);
    const s = b.R * 2 * 1.12 * (b.popT >= POP.tear ? 1.03 : 1);
    b.e.setLocalScale(s, s, 1);
    // behind a panel: drawn under the glass (and shown through it by FS_PANEL); in front: fades
    // away while it would cover one
    let over = false;
    if (b.front) {
      const q = toDesign(ctx, b.e.getPosition()), r = b.R / ctx.pxAt(b.depth);
      over = Boolean(q) && rects.some(([l, tp, rt, bt]) => q[0] > l - r && q[0] < rt + r && q[1] > tp - r && q[1] < bt + r);
    }
    b.cover = b.front ? clamp01(b.cover + (over ? 1 : -1) * dt * 4) : 0;
    const alpha = b.fade * (1 - b.cover);
    b.m.setParameter('uAlpha', alpha);
    // poppable whenever it is visible (the runtime ignores clicks and wrists on a menu target itself)
    if (b.handle && b.popT < 0) b.handle.enabled = b.alive && alpha > 0.5;
    if (i < NB) bubArr.set(b.alive && b.popT < 0 ? [b.x, b.y, b.z, b.R * b.fade] : [0, 0, 0, 0], i * 4);
  }
  S.uBub.setValue(bubArr);
  for (const d of S.drops) {
    if (d.age >= 1) continue;
    d.age += dt / d.life;
    if (d.age >= 1) { d.e.enabled = false; continue; }
    d.v.y -= 0.12 * dt;
    d.p.add(S.tmpV.copy(d.v).mulScalar(dt));
    const k = 1 - easeOut(d.age), sz = d.size * (0.4 + 0.6 * k) * 2;
    d.e.setPosition(d.p); face(ctx, d.e); d.e.setLocalScale(sz, sz, 1);
    d.m.setParameter('uAlpha', k);
  }
  for (const r of S.rings) {
    if (r.age >= 1) continue;
    r.age += dt / 0.2;
    if (r.age >= 1) { r.e.enabled = false; continue; }
    const s = r.R * 2 * lerp(1.0, 1.3, easeOut(r.age)) / 0.9;
    r.e.setPosition(r.p); face(ctx, r.e); r.e.setLocalScale(s, s, 1);
    r.m.setParameter('uAlpha', 0.3 * (1 - r.age));
  }
}

// ---------------------------------------------------------------------------
// Probe (?probe=1, used by tools/contrast.mjs and tools/env-shots.mjs): window.__faProbe can pin a
// panel's hover / hold / glow, freeze the idle motion, swap every panel's content for the same
// drawing without its text, list every text line's box on screen (canvas CSS px) with its colour,
// and pop an ambient bubble and step its pop frame by frame.
// ---------------------------------------------------------------------------
function installProbe(ctx) {
  const bgCache = new Map();
  S.probe = {
    pins: {}, locks: {}, frozen: false, bg: false,
    bgFor(c, tex) {
      if (!bgCache.has(tex)) { const src = tex.getSource?.(); bgCache.set(tex, src?.__bg ? c.texture(src.__bg) : tex); }
      return bgCache.get(tex);
    },
  };
  const P = S.probe, pc = ctx.pc;
  globalThis.__faProbe = {
    pin(name, state) { if (state) P.pins[name] = state; else delete P.pins[name]; },
    /** Freezes the idle motion; the bubbles go back to their first places and the water, the balloons and the train to fixed times, so a frozen frame is the same every run. */
    freeze(on) {
      P.frozen = on;
      if (on) { for (const b of S.bubbles) { Object.assign(b, b.first, { alive: true, popT: -1, cover: 0, fade: 1 }); b.m.setParameter('uPopT', -1); } updateBubbles(ctx, 0, 0); }
    },
    /** Holds a panel's current content (no swaps, no fades) until released. */
    lock(name, on) { if (on) P.locks[name] = true; else delete P.locks[name]; },
    /** Ambient bubbles: bubble i's screen centre and radius (canvas CSS px). */
    bubble(i) {
      const b = S.bubbles[i], cam = ctx.camera.camera, c = cam.worldToScreen(b.e.getPosition()), e = cam.worldToScreen(b.e.getPosition().clone().add(b.e.right.clone().mulScalar(b.R)));
      return { x: c.x, y: c.y, r: Math.abs(e.x - c.x), front: b.front, alive: b.alive };
    },
    /** Pops bubble i as if struck at (dx, dy) of its radius from its centre (in its own plane). */
    pop(i, dx = -0.7, dy = 0.35) {
      const b = S.bubbles[i], c = b.e.getPosition();
      popBubble(ctx, b, c.clone().add(b.e.right.clone().mulScalar(dx * b.R)).add(b.e.up.clone().mulScalar(dy * b.R)));
    },
    /**
     * The monorail: { s, len, s0, s1, centre, deck, height, bottom, top } (world) plus where the train's
     * centre and the deck line under it land on screen (canvas CSS px). time(t) pins the train's clock
     * (null releases it); hidden(on) hides the train picture (its deck occluder stays).
     */
    train: {
      state() {
        const tr = S.train, d = describeMonorail(tr), sp = new pc.Vec3(), at = (p) => { toScreen(new pc.Vec3(p[0], p[1], p[2]), sp); return [sp.x, sp.y, sp.z]; };
        return { ...d, screen: { centre: at(d.centre), deck: at(d.deck), top: at(d.top), cars: d.cars.map(car => at(car.centre)) } };
      },
      time(t) { P.trainT = t ?? undefined; if (t != null) updateMonorail(S.train, ctx.reduced ? S.train.s1 : trainAt(S.train, t), ctx.headPosition); },
      hidden(on) { S.train.e.enabled = !on; },
      /** Hides the menu panels and bubbles (on) so the scenery behind them can be measured; false restores them. */
      clear(on) { P.clear = on; },
    },
    /** While frozen: advances the bubbles, pops, droplets and rings by dt seconds (in n steps). */
    step(dt, n = 1) { for (let k = 0; k < n; k++) updateBubbles(ctx, 0, dt / n); },
    /** Turns the panorama (sky, frost, floor) by deg and lowers the sky by tilt deg, so the contrast probe can put any part of the sky behind the panels. */
    skyYaw(deg, tilt = 0) { ctx.device.scope.resolve('uPanoYaw').setValue(deg / 360); ctx.device.scope.resolve('uPanoTilt').setValue(tilt / 180); },
    background(on) { P.bg = on; for (const o of S.panels) if (o.view.tex) setPanelContent(ctx, o, o.view.tex); },
    /** Every text line of every visible panel: { target, label, text, color, size, weight, rect } (canvas CSS px). */
    texts() {
      const out = [], w = new pc.Vec3(), sp = new pc.Vec3();
      for (const o of S.panels) {
        if (!o.visible || o.show < 0.99 || !o.view.tex) continue;
        const src = o.view.tex.getSource?.(), v = o.view, W = v.spec.w, H = v.spec.h;
        const M = v.vis.getWorldTransform();
        for (const t of src?.__texts ?? []) {
          let l = Infinity, r = -Infinity, tp = Infinity, b = -Infinity;
          for (const [x, y] of [[t.x, t.y], [t.x + t.w, t.y], [t.x, t.y + t.h], [t.x + t.w, t.y + t.h]]) {
            M.transformPoint(w.set((x - W / 2) / (W + 2 * MARGIN), (H / 2 - y) / (H + 2 * MARGIN), 0), w);
            toScreen(w, sp);
            l = Math.min(l, sp.x); r = Math.max(r, sp.x); tp = Math.min(tp, sp.y); b = Math.max(b, sp.y);
          }
          out.push({ target: o.name, label: t.label, text: t.text, color: t.color, size: t.size, weight: t.weight, rect: { left: l, top: tp, right: r, bottom: b } });
        }
      }
      return out;
    },
    /**
     * The outline of every visible panel, for the panel-edge contrast check: n points evenly round
     * the rounded rectangle, each at the given offsets from the panel's edge (design px, negative =
     * inside the glass, positive = the scene just outside). Returns { target, w, h, pts } with
     * pts[i] = [[x, y] per offset] in canvas CSS px.
     */
    edges(offsets = [-1.5, -3, -7, -9, 4, 7, 10], n = 240) {
      const out = [], w = new pc.Vec3(), sp = new pc.Vec3();
      for (const o of S.panels) {
        if (!o.visible || o.show < 0.99) continue;
        const v = o.view, W = v.spec.w, H = v.spec.h, R = Math.min(W, H) * (v.spec.bar ? 0.27 : 0.13);
        const M = v.vis.getWorldTransform(), a = W / 2 - R, b = H / 2 - R;
        const L = 4 * (a + b) + 2 * Math.PI * R, pts = [];
        for (let i = 0; i < n; i++) {
          // walk the outline: a point on the inner (unrounded) rectangle plus a unit normal
          let s = (i + 0.5) / n * L, cx, cy, nx, ny;
          const seg = [2 * a, 0.5 * Math.PI * R, 2 * b, 0.5 * Math.PI * R, 2 * a, 0.5 * Math.PI * R, 2 * b, 0.5 * Math.PI * R];
          let k = 0; while (s > seg[k]) { s -= seg[k]; k++; }
          // panel-centred design px, y up; clockwise from the top-left end of the top edge
          if (k === 0) { cx = -a + s; cy = b; nx = 0; ny = 1; }
          else if (k === 1) { cx = a; cy = b; [nx, ny] = [Math.sin(s / R), Math.cos(s / R)]; }
          else if (k === 2) { cx = a; cy = b - s; nx = 1; ny = 0; }
          else if (k === 3) { cx = a; cy = -b; [nx, ny] = [Math.cos(s / R), -Math.sin(s / R)]; }
          else if (k === 4) { cx = a - s; cy = -b; nx = 0; ny = -1; }
          else if (k === 5) { cx = -a; cy = -b; [nx, ny] = [-Math.sin(s / R), -Math.cos(s / R)]; }
          else if (k === 6) { cx = -a; cy = -b + s; nx = -1; ny = 0; }
          else { cx = -a; cy = b; [nx, ny] = [-Math.cos(s / R), Math.sin(s / R)]; }
          pts.push(offsets.map((d) => {
            const x = cx + nx * (R + d), y = cy + ny * (R + d);
            M.transformPoint(w.set(x / (W + 2 * MARGIN), y / (H + 2 * MARGIN), 0), w);
            toScreen(w, sp);
            return [sp.x, sp.y];
          }));
        }
        out.push({ target: o.name, w: W, h: H, pts });
      }
      return out;
    },
  };
  /** World point to canvas CSS px: the camera's projection, or in VR the (first) XR view's. */
  const clip = new pc.Vec4();
  function toScreen(p, out) {
    const xr = ctx.app.xr, view = xr?.active ? xr.views?.list?.[0] : null;
    if (!view) return ctx.camera.camera.worldToScreen(p, out);
    view.projViewOffMat.transformVec4(clip.set(p.x, p.y, p.z, 1), clip);
    // the views share one framebuffer side by side; the page shows it scaled to the canvas
    const c = ctx.device.canvas, vp = view.viewport;
    const fw = Math.max(...xr.views.list.map((v) => v.viewport.x + v.viewport.z)), fh = vp.y + vp.w;
    const nx = clip.x / clip.w * 0.5 + 0.5, ny = clip.y / clip.w * 0.5 + 0.5;
    return out.set((vp.x + nx * vp.z) / fw * c.clientWidth, (1 - (vp.y + ny * vp.w) / fh) * c.clientHeight, clip.w);
  }
}

// ---------------------------------------------------------------------------
// The 360-degree place: the panorama sky (far world), the ray-cast meadow and lagoon on a near
// ground disc, and real things near the athlete (grass and daisies, a waterfall over the
// panorama's cliff, balloons, rising soap bubbles)
// ---------------------------------------------------------------------------
// Bearings are degrees clockwise from north (the athlete faces north, -Z); elevation is degrees up.
const dirAt = (bearing, elev = 0) => [Math.sin(bearing * DEG) * Math.cos(elev * DEG), Math.sin(elev * DEG), -Math.cos(bearing * DEG) * Math.cos(elev * DEG)];
/** World point at bearing/elevation, d metres from the design eye. */
function placeAt(ctx, bearing, elev, d) {
  const [x, y, z] = dirAt(bearing, elev), P = ctx.cameraPosition;
  return new ctx.pc.Vec3(P.x + x * d, P.y + y * d, P.z + z * d);
}
/**
 * The floor mask: 1 where the floor is lagoon water, 0 where it is grass (1024x512, softened), for
 * the ground below the horizon. Each panorama pixel is classified by colour: turquoise/blue is
 * water, green is grass, and anything else (rock, sand, bridge piers, buildings) takes the class of
 * the nearest classified ground just below it in the picture (nearer the athlete), so a pier
 * standing in the lagoon stays water and a beach or cliff foot on the meadow becomes grass.
 * R (and B) is the water; G marks what is painted beyond the water near the horizon (see below).
 * Uploaded for the shaders (uMask) and kept for CPU lookups (wetAt).
 */
function waterMask(img) {
  const W = 1024, H = 512;
  const raw = makeCanvas(W, H, (c) => c.drawImage(img, 0, 0, W, H), 1);
  const src = raw.getContext('2d').getImageData(0, 0, W, H);
  const d = src.data, cls = new Uint8Array(W * H);    // 0 sky, 1 water, 2 grass, 3 other
  for (let i = W * H / 2; i < W * H; i++) {
    const r = d[i * 4], g = d[i * 4 + 1], b = d[i * 4 + 2];
    cls[i] = b > r + 20 && g > r + 30 && b > 50 ? 1 : g > r + 10 && g > b + 10 ? 2 : 3;
  }
  const orig = cls.slice();
  for (let x = 0; x < W; x++) {
    let below = 2;
    for (let y = H - 1; y >= H / 2; y--) {
      const i = y * W + x;
      if (cls[i] === 3) cls[i] = below; else below = cls[i];
    }
  }
  // G: the far side of the lagoon, near the horizon: anything painted beyond water (the bridge's
  // pillars, the bushes at the cliff's foot, the far shore) shows the panorama's own pixels on the
  // floor, not procedural water or grass. They are far scenery: on the y = 0 floor seen from 1.6 m
  // they would land only 25-60 m away (README, "Viewpoint").
  const keep = new Uint8Array(W * H), top = H / 2, low = H / 2 + Math.round(H * 6 / 180);
  for (let x = 0; x < W; x++) {
    let water = false;
    for (let y = low - 1; y >= top; y--) {
      const i = y * W + x;
      if (orig[i] === 1) water = true; else if (water) keep[i] = 255;
    }
  }
  for (let i = 0; i < W * H; i++) {
    const v = cls[i] === 1 ? 255 : 0;
    d[i * 4] = d[i * 4 + 2] = v; d[i * 4 + 1] = keep[i]; d[i * 4 + 3] = 255;
  }
  raw.getContext('2d').putImageData(src, 0, 0);
  const soft = makeCanvas(W, H, (c) => { c.filter = 'blur(1.5px)'; c.drawImage(raw, 0, 0); }, 1);
  return { canvas: soft, data: soft.getContext('2d').getImageData(0, 0, W, H).data, W, H };
}
/** 0..1 water in the pool at the cliff's foot (as poolAt in the shaders). */
const poolAt = (x, z) => 1 - Math.min(1, Math.max(0, (Math.hypot((x - POOL[0]) / POOL[2], (z - POOL[1]) / POOL[3]) - 0.75) / 0.25));
/** 0..1 water at ground point (x, z), as the panorama shows it from the design eye. */
function wetAt(ctx, x, z) {
  const M = S.mask, P = ctx.cameraPosition;
  const dx = x - P.x, dz = z - P.z, dy = -P.y, r = Math.hypot(dx, dy, dz);
  const u = Math.atan2(dx, -dz) / (2 * Math.PI) + 0.5, v = Math.acos(dy / r) / Math.PI;
  const i = Math.min(M.W - 1, Math.floor(u * M.W)), j = Math.min(M.H - 1, Math.floor(v * M.H));
  return Math.max(M.data[(j * M.W + i) * 4] / 255, poolAt(x, z));
}
/** Design-frame position of a world point (to keep near decor clear of the targets). */
function toDesign(ctx, p) {
  const q = S.camInv.transformVector(S.tmp.copy(p).sub(ctx.cameraPosition), S.tmpV);
  return q.z >= -1e-3 ? null : [DW / 2 + q.x / -q.z * FOCAL, DH / 2 - q.y / -q.z * FOCAL];
}
/** A world-space billboard quad, w x h metres; turned to face the viewer each frame (face()). */
function billboard(ctx, name, m, w, h, order) {
  const e = ctx.entity(name);
  ctx.addRender(e, ctx.quad, m, order);
  e.setLocalScale(w, h, 1);
  return e;
}
const face = (ctx, e) => e.lookAt(ctx.headPosition);

/**
 * The panorama's cliff and waterfall (west-north-west), measured on V4 in panorama pixels
 * (4096x2048): the window that holds the cliff (bearing -117 to -60 degrees), and the painted falls
 * from its lip (bearing -105, 10.5 degrees up) to its foot. Re-measure for a different panorama.
 */
const CLIFF = { x0: 720, x1: 1370, y0: 810, y1: 1040, edge: 0.08, R: 31, fallTop: [854, 904], fallFoot: [858, 1052], fallW: 3.4 };
/**
 * The cliff texture: the panorama window with its sky cut away (blue or pale pixels connected to
 * the window's top and sides), so the painted falls inside the rock stay.
 */
function cliffCanvas(img) {
  const k = img.naturalWidth / 4096, W = Math.round((CLIFF.x1 - CLIFF.x0) * k), H = Math.round((CLIFF.y1 - CLIFF.y0) * k);
  const c = makeCanvas(W, H, (g) => g.drawImage(img, CLIFF.x0 * k, CLIFF.y0 * k, W, H, 0, 0, W, H), 1);
  const g = c.getContext('2d'), im = g.getImageData(0, 0, W, H), d = im.data;
  const isSky = (i) => { const r = d[i * 4], gg = d[i * 4 + 1], b = d[i * 4 + 2], mx = Math.max(r, gg, b), mn = Math.min(r, gg, b);
    return (b > r + 35 && b > gg - 5 && b > 110) || (r > 165 && gg > 175 && b > 185 && mx - mn < 60); };
  const seen = new Uint8Array(W * H), stack = [];   // sky; turned into the rock mask below
  const push = (x, y) => { const i = y * W + x; if (!seen[i] && isSky(i)) { seen[i] = 1; stack.push(i); } };
  for (let x = 0; x < W; x++) push(x, 0);
  for (let y = 0; y < H * 0.85; y++) { push(0, y); push(W - 1, y); }
  while (stack.length) {
    const i = stack.pop(), x = i % W, y = (i - x) / W;
    if (x > 0) push(x - 1, y); if (x < W - 1) push(x + 1, y); if (y > 0) push(x, y - 1); if (y < H - 1) push(x, y + 1);
  }
  const mask = makeCanvas(W, H, () => {}, 1), mg = mask.getContext('2d'), mi = mg.createImageData(W, H);
  for (let i = 0; i < W * H; i++) { mi.data[i * 4 + 3] = seen[i] ? 0 : 255; seen[i] = seen[i] ? 0 : 1; }
  mg.putImageData(mi, 0, 0);
  g.globalCompositeOperation = 'destination-in'; g.filter = 'blur(1px)'; g.drawImage(mask, 0, 0); g.filter = 'none';
  return { canvas: c, rock: seen, W, H };
}
/**
 * Opaque low-poly rock with 14m-deep sides and an open rear. The authored silhouette
 * keeps the original composition; waterfall and mist remain anchored to its pool.
 */
function buildCliff(ctx) {
  S.cliff = buildRockCliff(ctx, { cliff: CLIFF, cut: S.cliffCut, material,
    billboard, shaders: S.SH, order: ORDER, mist: S.decor.mist, textures: S.rockTextures });
  // Receiving-water shading follows the actual generated foot, including rock edits.
  S.shoreline.water.material.setParameter('uAeroFallImpact', [S.cliff.foot[0], S.cliff.foot[2]]);
}

function buildEnvironment(ctx) {
  const SH = S.SH, d = S.decor, cards = S.cards;
  // Separate opaque land and water meshes share one smooth, real shoreline.
  S.shoreline = buildShoreline(ctx, { material, floorFragment: SH.FS_FLOOR, order: ORDER.ground });

  buildCliff(ctx);
  S.city = buildDistantCity(ctx, { material, order: ORDER.train - 2 });
  S.train = buildMonorail(ctx, { material, order: ORDER.train });
  S.wind = buildWindTurbines(ctx, { material, floorFragment: SH.FS_FLOOR,
    order: ORDER.ground, sun: dirAt(SUN.bearing, SUN.elev) });
  // the athlete's white platform (src/platform.js): one mesh, one draw, fixed in the world. It is in the
  // manually ordered (blended) queue so it draws after the ground disc, which ignores depth (its alpha is 1)
  ctx.addRender(ctx.entity('platform'), platformMesh(ctx),
    material(ctx, 'platform', SH.FS_PLATFORM, { blend: true, depthWrite: true, cull: ctx.pc.CULLFACE_BACK, params: { uLineR: PLATFORM.line[0], uLineW: PLATFORM.line[1] } }), ORDER.platform);

  // hot-air balloons drifting in the sky (bearing, elevation, distance m, height m)
  for (const [bearing, elev, dist, h, ph] of [[34, 13, 170, 15, 0], [118, 9, 210, 13, 2], [-58, 19, 190, 11, 4]]) {
    const card = cards[9];
    const w = card ? h * card.width / card.height * placeOf(9, card).h / 76 : h * 54 / 76;
    const m = material(ctx, 'tex', SH.FS_TEX, { params: { uTex: texFrom(ctx, card ? card.img : paintBalloon()) } });
    d.balloons.push({ e: billboard(ctx, 'balloon', m, w, h * (card ? placeOf(9, card).h / 76 : 1), ORDER.balloon), bearing, elev, dist, ph });
  }

  // Preserve existing daisy/buttercup positions; grass-card choices are not rendered:
  // one merged mesh of quads that face the athlete, kept off the water and clear of the targets.
  const keep = [[150, 150, 710, 650], [130, 750, 550, 1000], [1130, 750, 1550, 1000], [800, 170, 1560, 650]];
  const inKeep = (s, m) => s && keep.some(([a, b, c, dd]) => s[0] > a - m && s[0] < c + m && s[1] > b - m && s[1] < dd + m);
  const items = [];
  reseed(77);
  for (let n = 0; n < 6000 && items.length < 360; n++) {
    const near = n % 7 === 0;
    const bearing = rnd() * 360, dist = near ? 1.6 + rnd() * 4 : 2 + Math.pow(rnd(), 1.6) * 26;
    const [x, , z] = dirAt(bearing), gx = x * dist, gz = z * dist;
    if (S.shoreline.wetAt(gx, gz) || S.shoreline.wetAt(gx * 1.08, gz * 1.08)) continue;
    if (inKeep(toDesign(ctx, new ctx.pc.Vec3(gx, 0, gz)), 30) || inKeep(toDesign(ctx, new ctx.pc.Vec3(gx, 0.5, gz)), 30)) continue;
    const r = rnd();
    const cell = near ? 3 : r < 0.58 ? 0 : r < 0.76 ? 1 : 3;
    const sz = near ? 0.30 + rnd() * 0.25 : cell === 3 ? 0.24 + rnd() * 0.1 : 0.13 + rnd() * 0.05;
    items.push({ bearing, dist, cell, w: sz, h: sz * (cell === 3 ? 0.9 : 1.15) });
  }
  // Retain only the original flowers, now real stems/petals, not floor placards.
  S.meadow = buildMeadow(ctx, { items: items.filter(({ cell }) => cell === 0 || cell === 1),
    material, order: ORDER.decor });
}

/** Ambient life: the train crosses, balloons drift, mist puffs; the ambient bubbles (updateBubbles). */
function updateEnvironment(ctx, dt) {
  const amb = ctx.reduced || S.probe?.frozen ? 0 : 1, time = S.probe?.frozen ? 0 : ctx.time, d = S.decor;
  S.wind?.update(amb ? time : 0);
  // the train: with reduced motion it stands at the station; a frozen probe frame has it mid-bridge
  if (S.train) {
    const T = S.probe?.trainT;
    updateMonorail(S.train, ctx.reduced ? S.train.s1 : trainAt(S.train, T ?? (S.probe?.frozen ? TRAVEL / 2 : ctx.time)), ctx.headPosition);
  }
  for (const b of d.balloons) {
    b.e.setPosition(placeAt(ctx, b.bearing + Math.sin(time * 0.02 + b.ph) * 3 * amb, b.elev + Math.sin(time * 0.31 + b.ph) * 0.4 * amb, b.dist));
    face(ctx, b.e);
  }
  for (const m of d.mist) {
    const k = Math.sin(time * 0.7 + m.ph) * amb;
    m.e.setPosition(m.x, m.y + k * 0.25, m.z);
    face(ctx, m.e);
    // Animate each puff around its authored opacity; do not turn faint banks opaque.
    m.m.setParameter('uAlpha', m.alpha * (1 + 0.28 * k));
  }
}

// ---------------------------------------------------------------------------
// The theme
// ---------------------------------------------------------------------------
/** @type {import('@aerobeat/web-contracts/menu-theme-contracts').MenuTheme} */
export const frutigerAero = {
  schema: 'aerobeat/menu_theme',
  version: 2,
  id: 'frutiger-aero',
  name: 'Frutiger aero',
  themeVersion: '0.4.1',
  palette: { cobalt: C.cobalt, lagoon: C.lagoon, meadow: C.meadow, cloud: C.cloud, ink: C.ink, accent: C.sun },
  typeface: 'Selawik',
  parts,
  // The comp labels its horizon row 520, but its pitch formula has the opposite sign to the
  // contract's, so the camera it actually renders puts the horizon at row 480.
  view: { eyeHeight: 1.6, horizonY: 480, clearColor: '#4F9BF0', farClip: 800 },
  // Gameplay colours and the athlete's platform are not contract fields yet (the theme kit Lead owns
  // the contract): they are exported below as `gameplay` and listed in the README.
  motion: {
    hide: { duration: 0.4, ease: easeIn },           // rise a little and fade
    show: { duration: 0.6, ease: easeOutBack },      // drift in from further away and settle
    showDelay: 0.45, hideStagger: 0.04, showStagger: 0.06,
    glide: { delay: 0.3, duration: 0.8 },
    swap: { out: 0.2, in: 0.35 },
  },

  async load(ctx) {
    const { pc, device } = ctx;
    // A theme can be loaded again into a new menu (runtime theme switching): start clean.
    S.decor = { balloons: [], mist: [] };
    S.rippleNext = 0; S.panels = []; S.bubbles = []; S.drops = []; S.rings = []; S.probe = null; S.ctx = ctx;
    const [cards, pano, sky, rockTextures] = await Promise.all([
      loadCards(), ctx.loadImage(asset(PANORAMA)), loadSky(ctx), loadRockTextures(ctx)
    ]);
    // Packed normal and roughness alias one texture; release each prior allocation once.
    for (const texture of new Set(Object.values(S.rockTextures || {}))) texture.destroy();
    S.cards = cards; S.sky = sky; S.rockTextures = rockTextures;
    device.scope.resolve('uAeroSky').setValue(sky.texture);
    if (!pano) throw new Error('frutiger-aero: sky panorama failed to load: ' + PANORAMA);
    S.train = null; S.city = null; S.wind = null;
    S.camInv = ctx.cameraRotation.clone().invert();
    const [sx, sy, sz] = dirAt(SUN.bearing, SUN.elev);
    S.SH = makeShaders({ SUNDIR: { x: sx, y: sy, z: sz } });
    S.uTime = device.scope.resolve('uTime');
    S.uBub = device.scope.resolve('uBub[0]');
    // the panorama and its water mask, for every shader (sky, ground, ripples)
    S.mask = waterMask(pano);
    const P = ctx.cameraPosition;
    // V4d supplies the CPU skyline mask and placement mask only, not mountain colour.
    // Its mountain/slope/city/bridge/land never feed sky, floor or reflection.
    S.cliffCut = cliffCanvas(pano);
    const reflectionPano = makeSkyEnvironment(sky.texture.getSource(), photoYawFor({ x: sx, y: sy, z: sz }));
    device.scope.resolve('uPano').setValue(ctx.texture(reflectionPano, { repeat: true, mips: false }));
    // the frosted glass: the panorama blurred once (about 1.8 degrees), sampled along the view ray by
    // FS_PANEL (no screen-space blur). Drawn three times side by side so the blur wraps the seam.
    const blur = makeCanvas(1024, 512, (g) => {
      g.filter = 'blur(5px) saturate(1.1)';
      for (const x of [-1024, 0, 1024]) g.drawImage(reflectionPano, x, 0, 1024, 512);
    }, 1);
    device.scope.resolve('uBlur').setValue(ctx.texture(blur, { repeat: true, mips: false }));
    // All current shaders read only red. Preserve every mask texel/filter/orientation
    // while dropping unused GBA storage: 512KiB instead of2MiB, no image reduction.
    S.maskTexture?.destroy();
    S.maskTexture = new pc.Texture(device, { name: 'aero-water-mask',
      width: S.mask.W, height: S.mask.H, format: pc.PIXELFORMAT_R8, mipmaps: false,
      addressU: pc.ADDRESS_REPEAT, addressV: pc.ADDRESS_REPEAT,
      minFilter: pc.FILTER_LINEAR, magFilter: pc.FILTER_LINEAR });
    S.maskTexture.setSource(S.mask.canvas);
    device.scope.resolve('uMask').setValue(S.maskTexture);
    device.scope.resolve('uEye0').setValue([P.x, P.y, P.z]);
    device.scope.resolve('uPanoYaw').setValue(0);      // probe only: turn and lower the sky (contrast sweep)
    device.scope.resolve('uPanoTilt').setValue(0);
    device.scope.resolve('uPool').setValue(POOL);
    S.tmp = new pc.Vec3(); S.tmpV = new pc.Vec3(); S.tmpW = new pc.Vec3();
    S.noiseTex = makeNoiseTexture(pc, device);
    S.FLAT = quadXZ(ctx.mesh, 1);
    S.blank = ctx.texture(makeCanvas(4, 4, () => {}, 1), { mips: false });
    S.ripples = Array.from({ length: 24 }, () => {
      const e = ctx.entity('ripple');
      const m = material(ctx, 'ripple', S.SH.FS_RIPPLE, { params: { uW: 0.05 } });
      ctx.addRender(e, S.FLAT, m, ORDER.ripple);
      e.enabled = false;
      return { e, m, age: 1, life: 1, r0: 0, r1: 0, s: 1, w: 0.05 };
    });
    buildBubbles(ctx);
    if (probeOn()) installProbe(ctx);
    fontsReady ??= (async () => {   // once per page, however many menus load this theme
      for (const [file, weight] of [['selawk.woff2', '400'], ['selawksb.woff2', '600'], ['selawkb.woff2', '700']]) {
        const buf = await (await fetch(asset('fonts/' + file))).arrayBuffer();
        const f = new FontFace('Selawik', buf, { weight });
        await f.load();
        document.fonts.add(f);
      }
    })().catch((e) => { fontsReady = null; throw e; });
    await fontsReady;
  },

  environment: {
    sky: { kind: 'shader', material: (ctx) => material(ctx, 'sky', S.SH.FS_SKY, { blend: false, depthTest: false, depthWrite: false }) },
    build: buildEnvironment,
    update: updateEnvironment,
  },

  art: {
    info: (spec) => infoCanvas(spec),
    recommendation: (spec) => recCanvas(spec),
    song: (spec) => songCanvas(spec),
    label: (spec) => labelCanvas(spec),
    action: (spec) => actionCanvas(spec),
  },

  targets: {
    hero: panelVisual((ctx, o) => buildPanel(ctx, o, HERO, ORDER.panel)),
    recommendation: panelVisual((ctx, o) => buildPanel(ctx, o, RECS[o.index], ORDER.panel)),
    songItem: panelVisual((ctx, o) => buildPanel(ctx, o, SONGS[o.index], ORDER.panel)),
    secondary: panelVisual((ctx, o) => buildPanel(ctx, o, o.index === 1 ? BAR_R : BAR_L, ORDER.panel)),
    primaryAction: panelVisual((ctx, o) => buildPanel(ctx, o, BAR_R, ORDER.panel, true)),
  },

  // The wrist marker is a round dew drop; its ink rim (radius 0.62 of the quad) is the hit disc.
  // It turns sun gold while a hold runs, and leaves small ripples over the lagoon.
  wrist: {
    build(ctx) {
      const entity = ctx.entity('wrist');
      const m = material(ctx, 'wrist', S.SH.FS_WRIST, { depthTest: false, params: { uActive: 0, uRim: RIM } });
      ctx.addRender(entity, ctx.quad, m, ORDER.wrist);
      return { entity, rim: RIM, m, rippleT: 0 };
    },
    update(ctx, mk, { active, dir, forward, dt }) {
      mk.m.setParameter('uActive', active ? 1 : 0);
      mk.rippleT -= dt;
      if (dir.y < -0.004 && mk.rippleT <= 0) {
        const P = ctx.cameraPosition, tt = -P.y / dir.y;
        if (wetAt(ctx, P.x + dir.x * tt, P.z + dir.z * tt) > 0.5) {
          const gpx = ctx.pxAt(tt * dir.dot(forward));
          ripple(P.x + dir.x * tt, P.z + dir.z * tt, 6 * gpx, 60 * gpx, 1.1, 0.9, 0.06);
        }
        mk.rippleT = 0.42;
      }
    },
  },

  update(ctx, dt, ready) {
    if (!S.uTime) return;              // frames can run before load() has finished
    S.uTime.setValue(S.probe?.frozen ? 0 : ctx.time);
    updateBubbles(ctx, dt);
    if (!ready) return;
    // panels draw far to near, after the background bubbles and before the front ones
    const P = ctx.headPosition;
    const vis = S.panels.filter((o) => o.enabled).map((o) => [o, o.view.vis.getPosition().distance(P)]);
    vis.sort((a, b) => b[1] - a[1]).forEach(([o], i) => { o.view.vis.render.meshInstances[0].drawOrder = ORDER.panel + i; });
    if (S.probe) { for (const o of S.panels) o.view.vis.enabled = !S.probe.clear; for (const bb of S.bubbles) bb.e.enabled = !S.probe.clear && bb.e.enabled; }
    for (const r of S.ripples) {
      if (!r.e.enabled) continue;
      r.age += dt;
      const k = r.age / r.life;
      if (k >= 1) { r.e.enabled = false; continue; }
      const rad = lerp(r.r0, r.r1, easeOut(k)) / 0.78;
      r.e.setLocalScale(rad, 1, rad);
      r.m.setParameter('uAlpha', r.s * Math.sin(Math.min(1, k * 6) * Math.PI / 2) * (1 - k));
      r.m.setParameter('uW', r.w);
    }
  },

  // Draw every material once (nearly transparent) so no shader compiles mid-hold.
  warmUp(ctx, { targets, wrists }, on) {
    const warm = [...S.ripples.slice(0, 2), S.drops[0], S.rings[0], ...wrists.map((w) => ({ e: w.entity, m: w.m }))];
    if (on) {
      for (const o of targets) { o.view.m.setParameter('uProg', 0.5); o.view.m.setParameter('uAlpha', 0.001); }
      for (const w of warm) { w.e.enabled = true; w.e.setPosition(ctx.worldAt(800, 700, 5)); w.e.setRotation(ctx.cameraRotation); w.e.setLocalScale(0.1, 0.1, 0.1); w.m.setParameter('uAlpha', 0); }
    } else {
      for (const w of warm) { w.e.enabled = false; w.m.setParameter('uAlpha', 1); }
      for (const o of targets) o.view.m.setParameter('uProg', 0);
    }
  },
};

/**
 * Gameplay hints for the renderer (not a contract field yet; the theme-kit Lead owns the contract):
 * note colours per hand, the playfield's colour, and where the athlete's platform is (the playfield
 * track enters full-width from north below the cap and continues under the centre).
 */
export const gameplay = Object.freeze({
  noteColors: Object.freeze({ left: '#1C9BE8', right: '#7CD43A' }),
  playfieldColor: '#E8F6FF',
  platform: Object.freeze({ radius: PLATFORM.radius, topHeight: PLATFORM.lift, trackBearing: 0, trackWidth: PLATFORM.trackWidth }),
});

export default frutigerAero;

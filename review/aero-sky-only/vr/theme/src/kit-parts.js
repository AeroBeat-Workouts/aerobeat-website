// Aero appearance for the optional shared menu kit. Layout, native input and content
// remain in the core; the existing ./parts export remains the canvas icon API.
import { C, FONT } from './palette.js';
import { makeShaders } from './shaders.js';

// Same sun as the theme; FS_PANEL reads the world's existing uBlur/uBub scope.
const bearing = 120 * Math.PI / 180, elev = 48 * Math.PI / 180;
const SH = makeShaders({ SUNDIR: { x: Math.sin(bearing) * Math.cos(elev), y: Math.sin(elev), z: -Math.cos(bearing) * Math.cos(elev) } });
// Explicitly match vertex/fragment varying precision (including on mobile GL).
const precision = 'precision highp float;\n';
const VS = precision + SH.VS;
// The ring uses the existing frost recipe on an annulus, not a filled disc.
const FS_RING = SH.FS_PANEL.replace('float d = sdRR(p, h, uRadius);',
  'float d = abs(length(p) - (h.x - uTube)) - uTube;')
  .replace('uniform vec2 uSize;', 'uniform float uTube; uniform vec2 uSize;');
const MARGIN = 60;

/** @type {import('@aerobeat/web-contracts/menu-theme-contracts').MenuThemeParts} */
export const parts = {
  tokens: { palette: { ...C, accent: C.sun, soft: C.deep }, typeface: FONT,
    soft: C.deep, hairline: 'rgba(11,52,112,0.55)', lockedOverlay: 'rgba(0,20,56,0.28)' },
  create,
};

/** @param {import('@aerobeat/web-contracts/menu-theme-contracts').MenuThemePartsContext} ctx */
function create(ctx) {
  const { pc, quad } = ctx;
  // MeshInstance destruction may destroy a zero-ref mesh. Pin the borrowed quad
  // across removals and sequential builds, and release only our own reference.
  quad.incRefCount();
  const blank = new pc.Texture(ctx.device, { width: 1, height: 1, format: pc.PIXELFORMAT_RGBA8, mipmaps: false });
  blank.lock().fill(0); blank.unlock();
  const views = new Set();
  let disposed = false;
  function material(name, fs, params = {}, corner = false) {
    const m = new pc.ShaderMaterial({ uniqueName: 'aero-kit-' + name, vertexGLSL: VS, fragmentGLSL: precision + fs,
      attributes: { aPosition: pc.SEMANTIC_POSITION, aNormal: pc.SEMANTIC_NORMAL, aUv0: pc.SEMANTIC_TEXCOORD0 } });
    m.blendType = pc.BLEND_PREMULTIPLIED; m.cull = pc.CULLFACE_NONE;
    m.depthTest = !corner; m.depthWrite = false;
    for (const [key, value] of Object.entries({ uWob: 0, uAlpha: 1, uTex: blank, ...params })) m.setParameter(key, value);
    m.update(); return m;
  }
  function build({ inner, kind, w, h, corner, order }) {
    if (disposed) throw new Error('Aero parts supplier is disposed');
    if (!['panel', 'pill', 'bubble', 'ring', 'plate'].includes(kind)) throw new Error('Unknown Aero kit part: ' + kind);
    const round = kind === 'bubble' || kind === 'ring';
    const plateW = kind === 'bubble' ? w * 0.86 : kind === 'ring' ? w * 0.7 : w;
    const plateH = round ? plateW : h;
    const entities = [], mats = [], shellMats = [];
    function attach(name, m, width, height, drawOrder) {
      const e = new pc.Entity(name); inner.addChild(e); entities.push(e); mats.push(m);
      ctx.addRender(e, quad, m, drawOrder); e.setLocalScale(width, height, 1); return e;
    }
    if (kind !== 'plate') {
      const pad = kind === 'panel' ? 12 : kind === 'pill' ? 6 : 0;
      const width = w + 2 * pad, height = round ? w : h + 2 * pad;
      const radius = kind === 'panel' ? 12 : Math.min(width, height) / 2;
      const m = material(kind, kind === 'ring' ? FS_RING : SH.FS_PANEL, {
        uSize: [width, height], uMargin: MARGIN, uRadius: radius, uTube: w * 0.068,
        uHover: 0, uProg: 0, uHead: 0, uBand: 1, uGlow: 0, uAccent: 0, uCAlpha: 0, uCOff: 0,
      });
      shellMats.push(m);
      const shell = attach(kind === 'panel' || kind === 'pill' ? 'slab' : kind === 'bubble' ? 'ball' : 'ring',
        m, width + 2 * MARGIN, height + 2 * MARGIN, order + 1);
      shell.setLocalPosition(0, 0, -0.01);
      if (kind === 'ring') shell.setLocalEulerAngles(0, 14, 0);
      if (kind === 'bubble') {
        const film = material('soap', SH.FS_BUBBLE, { uSeed: 0.25, uPopT: -1, uPopDir: [1, 0] });
        attach('film', film, w * 1.12, w * 1.12, order + 1);
      }
    }
    // Content is a separate unmodified core texture, above (not washed by) the frost.
    const plateMat = material('content', SH.FS_TEX, {}, corner);
    const plate = attach('plate', plateMat, plateW, plateH, order + 2);
    if (kind === 'bubble') plate.setLocalPosition(0, 0, w * 0.05);
    let alive = true;
    const view = {
      plateSize: [plateW, plateH],
      setTexture(texture) { if (alive) plateMat.setParameter('uTex', texture); },
      update({ alpha, hover, arm, flash, accent = false }) {
        if (!alive) return;
        for (const m of mats) m.setParameter('uAlpha', alpha);
        for (const m of shellMats) {
          m.setParameter('uHover', hover); m.setParameter('uProg', accent ? Math.max(arm, 1) : arm);
          m.setParameter('uGlow', flash); m.setParameter('uAccent', accent ? 1 : 0);
        }
        // Locked content is dimmed by the core's lockedOverlay token, not a second tint.
      },
      setOverlay(enabled) {
        if (!alive) return;
        for (const m of mats) {
          m.depthTest = !(enabled || (m === plateMat && corner)); m.depthWrite = false; m.update();
        }
      },
      dispose() {
        if (!alive) return;
        alive = false; views.delete(view);
        for (const e of entities) e.destroy();
        for (const m of mats) m.destroy();
      },
    };
    views.add(view); return view;
  }
  return {
    build,
    dispose() {
      if (disposed) return;
      disposed = true;
      for (const view of [...views]) view.dispose();
      blank.destroy(); quad.decRefCount(); // Never destroy borrowed texture/quad/world resources.
    },
  };
}

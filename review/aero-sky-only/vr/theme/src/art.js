// Content drawings (canvas 2D) for the frosted-glass panels. Every canvas is exactly its panel's
// design size (drawn at 2x); its transparent parts show the glass (FS_PANEL), so a panel's content
// is only cover art, icons, text and small chips. Type is Selawik, white and bold (no text shadow,
// Derrick's review), directly on the light Aero glass. There is no per-line wash, backing or stroke.
// Contrast is reported honestly by tools/contrast.mjs; see README "Text contrast".
//
// Every text line drawn here is recorded on its canvas (canvas.__texts: box in canvas design px,
// colour, size, weight), and in probe mode (?probe=1) each canvas also gets a copy
// drawn without any text (canvas.__bg), so the probe can photograph the real background under
// every line.
import { C, FONT } from './palette.js';
import { aeroIconButton } from './parts.js';

/** Panel sizes (design px) per content kind; index.js lays the panels out with the same numbers. */
export const PANEL = {
  info: { w: 520, h: 460 },          // the hero: playlist of the day at home, playlist info at the centre
  recommendation: { w: 196, h: 280 },
  song: { w: 360, h: 200 },          // song items and text-only items (label)
  action: { w: 380, h: 184 },        // Library, More, Back bars and the Play gel (>= 170 px tall: the hit-size rule)
};
const INK_ON_WHITE = '#0A4FB8';      // chip and icon ink on white (8:1 on white)

let probeMode = null;
/** Probe mode (tools/contrast.mjs, tools/env-shots.mjs): ?probe=1. */
export function probeOn() {
  if (probeMode === null) {
    probeMode = globalThis.location ? new URLSearchParams(globalThis.location.search).get('probe') === '1' : false;
  }
  return probeMode;
}

export function makeCanvas(w, h, draw, S = 1.75) {
  const c = document.createElement('canvas');
  c.width = Math.ceil(w * S); c.height = Math.ceil(h * S);
  const ctx = c.getContext('2d');
  ctx.scale(S, S);
  draw(ctx);
  return c;
}

/**
 * A panel content canvas: `paint(p)` draws through a small painter whose text() records every line.
 * In probe mode the same painting runs again with text switched off, into canvas.__bg.
 */
function panelCanvas(w, h, paint) {
  const texts = [];
  const c = makeCanvas(w, h, (g) => paint(painter(g, texts, true)));
  c.__texts = texts;
  c.__size = [w, h];
  if (probeOn()) c.__bg = makeCanvas(w, h, (g) => paint(painter(g, [], false)));
  return c;
}

function font(g, size, weight) { g.font = `${weight} ${size}px ${FONT}`; }
/** Shortens s with an ellipsis until it fits maxW at the current font. */
function fit(g, s, maxW) {
  if (g.measureText(s).width <= maxW) return s;
  while (s.length > 1 && g.measureText(s + '…').width > maxW) s = s.slice(0, -1);
  return s.trimEnd() + '…';
}
/** Word-wraps s into at most `lines` lines of maxW (the last one ellipsised) at the current font. */
export function wrap(g, s, maxW, lines) {
  const words = s.trim().split(/\s+/), out = [];
  let cur = '';
  for (const w of words) { const t = cur ? cur + ' ' + w : w; if (!cur || g.measureText(t).width <= maxW) cur = t; else { out.push(cur); cur = w; } }
  if (cur) out.push(cur);
  const cut = out.length > lines;
  out.length = Math.min(out.length, lines);
  return out.map((l, i) => (cut && i === out.length - 1 ? fit(g, l + '…', maxW) : fit(g, l, maxW)));
}

function painter(g, texts, showText) {
  const p = {
    g,
    /**
     * One line of text. align left|center|right; y is the baseline. Returns its width.
     * colour is opaque (no alpha), so the glyph colour on screen is exactly this colour.
     */
    text(s, x, y, { size = 22, weight = 700, color = '#FFFFFF', align = 'left', max = 9999, label = s } = {}) {
      font(g, size, weight);
      const t = fit(g, s, max), m = g.measureText(t), w = m.width;
      const left = align === 'center' ? x - w / 2 : align === 'right' ? x - w : x;
      const top = y - (m.actualBoundingBoxAscent || size * 0.72), hh = (m.actualBoundingBoxAscent || size * 0.72) + (m.actualBoundingBoxDescent || size * 0.2);
      texts.push({ label, text: t, x: left, y: top, w, h: hh, color, size, weight });
      if (!showText) return w;
      g.save();
      g.textAlign = 'left'; g.textBaseline = 'alphabetic'; g.fillStyle = color;
      g.fillText(t, left, y);
      g.restore();
      return w;
    },
    measure(s, size, weight) { font(g, size, weight); return g.measureText(s).width; },
    wrap(s, maxW, lines, size, weight) { font(g, size, weight); return wrap(g, s, maxW, lines); },
  };
  return p;
}

function rr(g, x, y, w, h, r) { g.beginPath(); g.roundRect(x, y, w, h, r); }
/** Cover art in a rounded square with a soft shadow and an Aero lens on top. imgs: 1 cover or up to 4. */
function cover(g, imgs, x, y, s, r) {
  g.save();
  g.shadowColor = 'rgba(0,24,80,0.45)'; g.shadowBlur = 14; g.shadowOffsetY = 4;
  rr(g, x, y, s, s, r); g.fillStyle = '#1F63CF'; g.fill();
  g.shadowColor = 'transparent';
  rr(g, x, y, s, s, r); g.clip();
  const draw = (img, X, Y, W, H) => {
    if (!img) { g.fillStyle = C.lagoon; g.fillRect(X, Y, W, H); return; }
    const k = Math.max(W / img.width, H / img.height), iw = img.width * k, ih = img.height * k;
    g.drawImage(img, X + (W - iw) / 2, Y + (H - ih) / 2, iw, ih);
  };
  const list = (Array.isArray(imgs) ? imgs : [imgs]).filter((v) => v !== undefined);
  if (list.length <= 1) draw(list[0] ?? null, x, y, s, s);
  else { const h = s / 2; list.slice(0, 4).forEach((im, i) => draw(im, x + (i % 2) * h, y + Math.floor(i / 2) * h, h, h)); }
  const lg = g.createLinearGradient(0, y, 0, y + s * 0.5);
  lg.addColorStop(0, 'rgba(255,255,255,0.30)'); lg.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = lg; g.fillRect(x, y, s, s * 0.5);
  g.restore();
}
/** A white pill with blue ink text (the reference's "selected" chip), or the sun-gold cue pill. */
function chip(p, s, x, y, { size = 18, align = 'left', gold = false } = {}) {
  const { g } = p, w = p.measure(s, size, 700) + size * 1.2, h = Math.round(size * 1.7);
  const left = align === 'center' ? x - w / 2 : x;
  // a soft dark halo round the pill so it reads on light glass
  g.save(); g.shadowColor = 'rgba(0,24,84,0.8)'; g.shadowBlur = 10;
  rr(g, left, y, w, h, h / 2); g.fillStyle = gold ? C.sun : '#FFFFFF'; g.fill(); g.restore();
  p.text(s, left + w / 2, y + h / 2 + size * 0.36, { size, weight: 700, color: gold ? C.ink : INK_ON_WHITE, align: 'center' });
  return w;
}

/**
 * The hero / centre panel (520 x 460). With art: cover on top, title, the info lines (the cue line on
 * a sun-gold pill). With `songs` (optional, when the runtime passes them): cover and title side by
 * side and an "Up next" strip of the first songs. Without art (Library, More): a big title.
 */
export function infoCanvas({ art, title, lines, cue = -1, owner = null, songs = null }) {
  const { w: W, h: H } = PANEL.info;
  // No "Keep holding" on the panel (Derrick, review of 0.4.0): the hold ring already shows the
  // progress. The runtime still swaps to its cue content mid-hold (lines: "Keep holding", count), so
  // that content is drawn exactly as the hero's home content ("Today's playlist", count): the panel
  // does not change while it is held.
  if (cue >= 0 && lines[cue] === 'Keep holding') { lines = ["Today's playlist", ...lines.filter((_, i) => i !== cue)]; cue = -1; }
  return panelCanvas(W, H, (p) => {
    const lineAt = (s, x, y, i, align) => (i === cue
      ? chip(p, s, x, y - 26, { size: 22, align, gold: true })
      : p.text(s, x, y, { size: 22, weight: 700, align, max: align === 'center' ? W - 64 : W - x - 30 }));
    if (art && songs?.length) {
      cover(p.g, art, 30, 30, 196, 24);
      const tl = p.wrap(title, W - 280, 2, 40, 700);
      tl.forEach((l, i) => p.text(l, 252, 72 + i * 44, { size: 40 }));
      let y = 72 + tl.length * 44 - 2;
      if (owner) { p.text('by ' + owner, 252, y, { size: 20, weight: 700, max: W - 280 }); y += 34; }
      // the owner line is drawn once (a preview's info lines may repeat it)
      lines.forEach((l, i) => { if (owner && l === 'by ' + owner) return; lineAt(l, 252, y, i, 'left'); y += 36; });
      p.text('UP NEXT', 32, 268, { size: 17, weight: 700 });
      songs.slice(0, 3).forEach((s, i) => {
        const y0 = 282 + i * 56;
        cover(p.g, s.art ?? null, 32, y0, 46, 10);
        p.text(s.title, 92, y0 + 31, { size: 21, weight: 700, max: W - 124 });
      });
    } else if (art) {
      cover(p.g, art, W / 2 - 104, 30, 208, 26);
      const tl = p.wrap(title, W - 64, 1, 42, 700);
      p.text(tl[0], W / 2, 298, { size: 42, align: 'center', max: W - 64 });
      lines.forEach((l, i) => lineAt(l, W / 2, 346 + i * 40, i, 'center'));
    } else {
      const tl = p.wrap(title, W - 80, 2, 60, 700);
      const y0 = 190 - (tl.length - 1) * 32;
      tl.forEach((l, i) => p.text(l, W / 2, y0 + i * 64, { size: 60, align: 'center' }));
      lines.forEach((l, i) => lineAt(l, W / 2, y0 + (tl.length - 1) * 64 + 64 + i * 38, i, 'center'));
    }
  });
}
/** A recommendation card (196 x 280): cover, name, and the song count when the runtime passes it. */
export function recCanvas({ art, title, songCount = null }) {
  const { w: W, h: H } = PANEL.recommendation;
  return panelCanvas(W, H, (p) => {
    cover(p.g, art, 24, 22, 148, 20);
    const tl = p.wrap(title, W - 28, 2, 26, 700);
    const y0 = (songCount ? 204 : 218) - (tl.length - 1) * 14;
    tl.forEach((l, i) => p.text(l, W / 2, y0 + i * 28, { size: 26, align: 'center' }));
    if (songCount) p.text(`${songCount} songs`, W / 2, 252, { size: 20, weight: 700, align: 'center' });
  });
}
/** A song card (360 x 200): cover and title. */
export function songCanvas({ art, title }) {
  const { w: W, h: H } = PANEL.song;
  return panelCanvas(W, H, (p) => {
    cover(p.g, art ?? null, 24, 32, 136, 20);
    // 27 px on up to two lines; a longer title steps down to 24 px (three lines at most)
    let size = 27, tl = p.wrap(title, W - 206, 3, size, 700);
    if (tl.length > 2) { size = 24; tl = p.wrap(title, W - 206, 3, size, 700); }
    const lh = size + 5, y0 = H / 2 + size * 0.36 - (tl.length - 1) * lh / 2;
    tl.forEach((l, i) => p.text(l, 182, y0 + i * lh, { size, max: W - 206 }));
  });
}
/** A text-only item on a song card ("+17 / more songs", "Settings"). */
export function labelCanvas({ title, sub = null }) {
  const { w: W, h: H } = PANEL.song;
  return panelCanvas(W, H, (p) => {
    const tl = p.wrap(title, W - 60, 2, 40, 700);
    const y0 = H / 2 + 14 - (tl.length - 1) * 22 - (sub ? 16 : 0);
    tl.forEach((l, i) => p.text(l, W / 2, y0 + i * 44, { size: 40, align: 'center' }));
    if (sub) p.text(sub, W / 2, y0 + (tl.length - 1) * 44 + 38, { size: 22, weight: 700, align: 'center' });
  });
}
/**
 * A bar (380 x 184): the Aero icon button (src/parts.js: a glossy rounded-square tile with the icon in
 * a round lens), its title and sub-line beside it. Play's tile is the brighter gel. The bar's title
 * is the button's label, so it sits beside the tile here (the bar is wider than tall); on its own the
 * part puts the label below (parts.js, README "Aero icon button").
 */
export function actionCanvas({ id, title, sub }) {
  const { w: W, h: H } = PANEL.action;
  const play = id === 'play';
  return panelCanvas(W, H, (p) => {
    aeroIconButton(p.g, { kind: id, x: 84, y: H / 2 - 52, size: 104, accent: play });
    const x = 158;
    p.text(title, x, H / 2 + 8, { size: play ? 52 : 46, max: W - x - 22 });
    if (sub) {
      let size = 22; while (size > 19 && p.measure(sub, size, 700) > W - x - 24) size--;
      p.text(sub, x + 2, H / 2 + 44, { size, weight: 700, max: W - x - 24 });
    }
  });
}

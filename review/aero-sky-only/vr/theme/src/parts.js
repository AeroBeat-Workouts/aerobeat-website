// Reusable Aero parts, drawn with canvas 2D (no engine dependency), for this theme's menu and for
// other AeroBeat surfaces in the same style (the HUD). Import them as
//   import { aeroIconButton, iconButtonCanvas, ICON_KINDS } from '@aerobeat/theme-frutiger-aero/parts';
//
// The Aero icon button (the Vista/Aero convention): a glossy rounded-square tile, a round lens inside
// it carrying a white glyph, and an optional label centred below the tile. API in README "Aero icon button".

/** Glyphs the icon button can draw. */
export const ICON_KINDS = ['library', 'more', 'back', 'play', 'settings', 'search', 'pause', 'calibrate', 'volume', 'fullscreen', 'recenter', 'exitVr', 'next', 'replay'];

/** Default colours: the tile's glass gradient, the lens, the glyph and the label. */
export const ICON_STYLE = {
  tileTop: '#5FB8FF', tileBottom: '#1764D8',   // glossy Aero blue tile
  accentTop: '#3FD0FF', accentBottom: '#0A4FD0', // Play: a brighter cobalt-to-aqua gel tile
  lens: 'rgba(255,255,255,0.22)', lensRim: 'rgba(255,255,255,0.65)',
  glyph: '#FFFFFF', label: '#FFFFFF',
  font: 'Selawik',
};

function rr(g, x, y, w, h, r) { g.beginPath(); g.roundRect(x, y, w, h, r); }

/** Draws one glyph of `kind` centred at (cx, cy), about 2u across, in colour `ink`. */
export function drawGlyph(g, kind, cx, cy, u, ink = '#FFFFFF') {
  g.save();
  g.fillStyle = ink; g.strokeStyle = ink; g.lineWidth = u * 0.34; g.lineCap = 'round'; g.lineJoin = 'round';
  if (kind === 'library') {
    for (let i = 0; i < 3; i++) { rr(g, cx - u + i * u * 0.72, cy - u, u * 0.5, u * 2, u * 0.12); g.fill(); }
  } else if (kind === 'more') {
    for (let i = -1; i <= 1; i++) { g.beginPath(); g.arc(cx + i * u * 0.85, cy, u * 0.24, 0, Math.PI * 2); g.fill(); }
  } else if (kind === 'back') {
    g.beginPath(); g.moveTo(cx + u, cy); g.lineTo(cx - u, cy); g.moveTo(cx - u * 0.1, cy - u * 0.9); g.lineTo(cx - u, cy); g.lineTo(cx - u * 0.1, cy + u * 0.9); g.stroke();
  } else if (kind === 'play') {
    g.beginPath(); g.moveTo(cx - u * 0.6, cy - u); g.lineTo(cx + u * 1.05, cy); g.lineTo(cx - u * 0.6, cy + u); g.closePath(); g.fill();
  } else if (kind === 'settings') {
    g.lineWidth = u * 0.3; g.beginPath(); g.arc(cx, cy, u * 0.55, 0, Math.PI * 2); g.stroke();
    for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4; g.beginPath(); g.moveTo(cx + Math.cos(a) * u * 0.75, cy + Math.sin(a) * u * 0.75); g.lineTo(cx + Math.cos(a) * u, cy + Math.sin(a) * u); g.stroke(); }
  } else if (kind === 'search') {
    g.lineWidth = u * 0.3; g.beginPath(); g.arc(cx - u * 0.2, cy - u * 0.2, u * 0.6, 0, Math.PI * 2); g.stroke();
    g.beginPath(); g.moveTo(cx + u * 0.25, cy + u * 0.25); g.lineTo(cx + u, cy + u); g.stroke();
  } else if (kind === 'pause') {
    for (const dx of [-0.65, 0.25]) { rr(g, cx + dx * u, cy - u, u * 0.4, u * 2, u * 0.08); g.fill(); }
  } else if (kind === 'calibrate') {
    // Three adjustment sliders, distinct from the settings gear and recenter target.
    g.lineWidth = u * 0.22;
    for (let i = -1; i <= 1; i++) {
      const x = cx + i * u * 0.75, y = cy + (i === 0 ? -0.4 : 0.4) * u;
      g.beginPath(); g.moveTo(x, cy - u); g.lineTo(x, y - u * 0.25); g.moveTo(x, y + u * 0.25); g.lineTo(x, cy + u); g.stroke();
      rr(g, x - u * 0.25, y - u * 0.25, u * 0.5, u * 0.5, u * 0.08); g.fill();
    }
  } else if (kind === 'volume') {
    g.beginPath(); g.moveTo(cx - u, cy - u * 0.4); g.lineTo(cx - u * 0.55, cy - u * 0.4); g.lineTo(cx + u * 0.05, cy - u * 0.9); g.lineTo(cx + u * 0.05, cy + u * 0.9); g.lineTo(cx - u * 0.55, cy + u * 0.4); g.lineTo(cx - u, cy + u * 0.4); g.closePath(); g.fill();
    g.lineWidth = u * 0.22;
    for (const r of [0.6, 1.05]) { g.beginPath(); g.arc(cx, cy, u * r, -Math.PI / 3, Math.PI / 3); g.stroke(); }
  } else if (kind === 'fullscreen') {
    g.lineWidth = u * 0.26;
    for (const dx of [-1, 1]) for (const dy of [-1, 1]) {
      g.beginPath(); g.moveTo(cx + dx * u * 0.35, cy + dy * u); g.lineTo(cx + dx * u, cy + dy * u); g.lineTo(cx + dx * u, cy + dy * u * 0.35); g.stroke();
    }
  } else if (kind === 'recenter') {
    g.lineWidth = u * 0.22; g.beginPath(); g.arc(cx, cy, u * 0.7, 0, Math.PI * 2); g.stroke();
    for (const a of [0, Math.PI / 2, Math.PI, Math.PI * 1.5]) {
      g.beginPath(); g.moveTo(cx + Math.cos(a) * u * 0.5, cy + Math.sin(a) * u * 0.5); g.lineTo(cx + Math.cos(a) * u * 1.1, cy + Math.sin(a) * u * 1.1); g.stroke();
    }
    g.beginPath(); g.arc(cx, cy, u * 0.16, 0, Math.PI * 2); g.fill();
  } else if (kind === 'exitVr') {
    // Open doorway with an outward arrow.
    g.lineWidth = u * 0.26;
    g.beginPath(); g.moveTo(cx, cy - u); g.lineTo(cx - u * 0.9, cy - u); g.lineTo(cx - u * 0.9, cy + u); g.lineTo(cx, cy + u); g.stroke();
    g.beginPath(); g.moveTo(cx - u * 0.2, cy); g.lineTo(cx + u, cy); g.moveTo(cx + u * 0.5, cy - u * 0.5); g.lineTo(cx + u, cy); g.lineTo(cx + u * 0.5, cy + u * 0.5); g.stroke();
  } else if (kind === 'next') {
    g.beginPath(); g.moveTo(cx - u * 0.9, cy - u); g.lineTo(cx + u * 0.5, cy); g.lineTo(cx - u * 0.9, cy + u); g.closePath(); g.fill();
    rr(g, cx + u * 0.65, cy - u, u * 0.3, u * 2, u * 0.06); g.fill();
  } else if (kind === 'replay') {
    g.lineWidth = u * 0.26;
    g.beginPath(); g.arc(cx, cy, u * 0.85, -Math.PI / 2, Math.PI * 1.15); g.stroke();
    g.beginPath(); g.moveTo(cx + u * 0.45, cy - u * 1.2); g.lineTo(cx, cy - u * 0.85); g.lineTo(cx + u * 0.45, cy - u * 0.5); g.stroke();
  }
  g.restore();
}

/**
 * Draws an Aero icon button on a 2D context.
 * @param {CanvasRenderingContext2D} g
 * @param {object} o
 * @param {string} o.kind        one of ICON_KINDS
 * @param {number} o.x           centre x of the tile (canvas px)
 * @param {number} o.y           top of the tile (canvas px)
 * @param {number} o.size        tile side (canvas px); the lens is 66% of it, the glyph 30%
 * @param {string} [o.label]     text centred below the tile (omit for none; bold white, no shadow)
 * @param {number} [o.labelSize] label font size (default 26% of size, at least 20)
 * @param {boolean} [o.accent]   the primary action (Play): the brighter gel tile
 * @param {object} [o.style]     overrides of ICON_STYLE
 * @returns {{ width: number, height: number, label: null | { text: string, x: number, y: number, size: number } }}
 *          the drawn size and where the label went (baseline), so callers can record it
 */
export function aeroIconButton(g, { kind, x, y, size, label, labelSize, accent = false, style = {} }) {
  const S = { ...ICON_STYLE, ...style }, r = size * 0.24, left = x - size / 2;
  g.save();
  // tile: soft shadow, glass gradient, a gloss over its top half (no stroke)
  g.shadowColor = 'rgba(0,30,110,0.35)'; g.shadowBlur = size * 0.14; g.shadowOffsetY = size * 0.04;
  const tg = g.createLinearGradient(0, y, 0, y + size);
  tg.addColorStop(0, accent ? S.accentTop : S.tileTop); tg.addColorStop(1, accent ? S.accentBottom : S.tileBottom);
  rr(g, left, y, size, size, r); g.fillStyle = tg; g.fill();
  g.shadowColor = 'transparent';
  rr(g, left, y, size, size, r); g.save(); g.clip();
  const gl = g.createLinearGradient(0, y, 0, y + size * 0.55);
  gl.addColorStop(0, 'rgba(255,255,255,0.45)'); gl.addColorStop(1, 'rgba(255,255,255,0.06)');
  g.fillStyle = gl; g.beginPath(); g.ellipse(x, y + size * 0.02, size * 0.62, size * 0.5, 0, 0, Math.PI * 2); g.fill();
  g.restore();
  // lens: a round, lighter glass disc with a fine light rim
  const cy = y + size / 2, R = size * 0.33;
  g.beginPath(); g.arc(x, cy, R, 0, Math.PI * 2); g.fillStyle = S.lens; g.fill();
  g.lineWidth = Math.max(1, size * 0.018); g.strokeStyle = S.lensRim; g.stroke();
  drawGlyph(g, kind, x + (kind === 'play' ? size * 0.02 : 0), cy, size * 0.15, S.glyph);
  g.restore();
  let lab = null;
  if (label) {
    const ls = labelSize ?? Math.max(20, Math.round(size * 0.26)), by = y + size + ls * 1.15;
    g.save();
    g.shadowColor = 'transparent'; g.shadowBlur = 0; g.shadowOffsetX = 0; g.shadowOffsetY = 0;
    g.font = `700 ${ls}px ${S.font}`; g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.fillStyle = S.label;
    g.fillText(label, x, by);
    g.restore();
    lab = { text: label, x, y: by, size: ls };
  }
  return { width: size, height: label ? size + (labelSize ?? Math.max(20, Math.round(size * 0.26))) * 1.4 : size, label: lab };
}

/**
 * A ready canvas with one icon button (and its label), `scale` x oversampled, transparent around it.
 * @returns {HTMLCanvasElement} with .__size = [w, h] in unscaled px
 */
export function iconButtonCanvas({ kind, size = 120, label, accent = false, scale = 2, style }) {
  const ls = Math.max(20, Math.round(size * 0.26)), pad = size * 0.2;
  const w = Math.ceil(Math.max(size + 2 * pad, label ? size * 2 : 0)), h = Math.ceil(size + 2 * pad + (label ? ls * 1.4 : 0));
  const c = document.createElement('canvas'); c.width = w * scale; c.height = h * scale;
  const g = c.getContext('2d'); g.scale(scale, scale);
  aeroIconButton(g, { kind, x: w / 2, y: pad, size, label, accent, style });
  c.__size = [w, h];
  return c;
}

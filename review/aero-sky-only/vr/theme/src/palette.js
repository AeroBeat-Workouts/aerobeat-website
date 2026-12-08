// Palette and type (DESIGN.md of the comp).
export const C = {
  cobalt: '#1E5BD6', lagoon: '#1BC6C6', meadow: '#56C43A', meadowDeep: '#1F8A3A',
  cloud: '#F7FBFF', ink: '#0B3470', sun: '#FFD23F', horizon: '#A6E6FF', sand: '#F2E2B4',
  midsky: '#4F9BF0', deep: '#0E8FB4',
};
export const FONT = 'Selawik';
export const hex = (h) => { const n = parseInt(h.slice(1), 16); return [(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255]; };
export const glv = (h) => `vec3(${hex(h).map((v) => v.toFixed(4)).join(',')})`;

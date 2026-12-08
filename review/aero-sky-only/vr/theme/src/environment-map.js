// Small CPU environment for frosted glass only. No landmarks, painted floor or
// patch/inpainting operation: real world objects are rendered by their own meshes.
export function makeSkyEnvironment(image, photoYaw, width = 2048, height = 1024) {
  const canvas = document.createElement('canvas');
  canvas.width = width; canvas.height = height;
  const g = canvas.getContext('2d'), shift = (0.5 - photoYaw) * width;
  for (const x of [shift - width, shift, shift + width]) g.drawImage(image, x, 0, width, height / 2);
  const sky = g.getImageData(0, 0, width, height / 2), d = sky.data;
  for (let i = 0; i < d.length; i += 4) {
    const c = [d[i], d[i + 1], d[i + 2]].map(v => (v / 255) ** 1.18);
    const l = c[0] * 0.299 + c[1] * 0.587 + c[2] * 0.114;
    for (let k = 0; k < 3; k++) d[i + k] = Math.max(0, Math.min(255, (l + (c[k] - l) * 1.32) * [1.06, 1.10, 1.14][k] * 255));
  }
  g.putImageData(sky, 0, 0);
  // The lower frost approximation has no scenery. Actual ground, water and
  // landmarks are separate production meshes, never part of the sky image.
  const lower = g.createLinearGradient(0, height / 2, 0, height);
  lower.addColorStop(0, '#92cfd9'); lower.addColorStop(0.15, '#53c5bf'); lower.addColorStop(1, '#719e2e');
  g.fillStyle = lower; g.fillRect(0, height / 2, width, height / 2);
  return canvas;
}

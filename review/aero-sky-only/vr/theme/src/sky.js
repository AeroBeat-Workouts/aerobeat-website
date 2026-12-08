// Match the sky pipeline Derrick praised in Aqua: the exact native-photo JPEG,
// RGBA8, linear sampling, repeat U, clamp V, no mipmaps or GPU block compression.
const asset = (name) => new URL('../assets/sky/' + name, import.meta.url).href;
export const SKY = Object.freeze({ width: 4096, height: 1024,
  file: 'aero-kloofendal48-upper.jpg', maxGpuBytes: 16 * 1024 * 1024 });
export const PHOTO_SUN = Object.freeze({ x: -.389, y: .719, z: .576, yaw: .0046 });
export const photoYawFor = (sun) => (Math.atan2(PHOTO_SUN.x, -PHOTO_SUN.z) - Math.atan2(sun.x, -sun.z)) / (2 * Math.PI) + PHOTO_SUN.yaw;

export async function loadSky(ctx) {
  const image = await ctx.loadImage(asset(SKY.file));
  if (!image || image.naturalWidth !== SKY.width || image.naturalHeight !== SKY.height) {
    throw new Error('Aero native photographic sky must be 4096x1024');
  }
  const texture = ctx.texture(image, { repeat: true, mips: false });
  if (texture.format !== ctx.pc.PIXELFORMAT_RGBA8 || texture.gpuSize > SKY.maxGpuBytes) {
    texture.destroy(); throw new Error('Aero photographic sky must match Aqua RGBA8 within16MiB');
  }
  const owner = ctx.entity('aero-sky-resource');
  owner.once('destroy', () => texture.destroy());
  return { texture, info: Object.freeze({ width: texture.width, height: texture.height,
    format: texture.format, gpuBytes: texture.gpuSize, file: SKY.file }),
    destroy() { owner.destroy(); } };
}

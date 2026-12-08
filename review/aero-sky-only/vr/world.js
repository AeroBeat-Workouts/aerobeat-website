// Minimal MenuThemeContext adapter, following shared src/menu/runtime.js.
// Geometry, sky, materials, placements and animation remain owned by the theme.
export async function createWorld({ pc, canvas, theme }) {
  const app = new pc.Application(canvas, { graphicsDeviceOptions: { antialias: false, alpha: false } });
  app.setCanvasFillMode(pc.FILLMODE_FILL_WINDOW);
  app.setCanvasResolution(pc.RESOLUTION_AUTO);
  const device = app.graphicsDevice;
  device.maxPixelRatio = Math.min(devicePixelRatio || 1, 2);
  const root = new pc.Entity('aero-world'); app.root.addChild(root);
  const rig = new pc.Entity('athlete'); app.root.addChild(rig);
  const camera = new pc.Entity('camera'); rig.addChild(camera);
  const eye = theme.view.eyeHeight;
  const tan = Math.tan(20 * Math.PI / 180), focal = 500 / tan;
  const pitch = -Math.atan((500 - theme.view.horizonY) / focal) * 180 / Math.PI;
  rig.setPosition(0, eye, 0); camera.setLocalEulerAngles(pitch, 0, 0);
  camera.addComponent('camera', { fov: 40, nearClip: .05, farClip: theme.view.farClip,
    clearColor: new pc.Color().fromString(theme.view.clearColor), gammaCorrection: pc.GAMMA_NONE, toneMapping: pc.TONEMAP_LINEAR });
  const worldLayer = app.scene.layers.getLayerByName('World');
  worldLayer.transparentSortMode = pc.SORTMODE_MANUAL;
  const skyLayer = new pc.Layer({ name: 'Sky' }); app.scene.layers.insert(skyLayer, 0);
  camera.camera.layers = [skyLayer.id, ...camera.camera.layers];
  const entity = (name, parent = root) => { const e = new pc.Entity(name); parent.addChild(e); return e; };
  const mesh = (p, n, uv, idx) => {
    const m = new pc.Mesh(device); m.setPositions(p); m.setNormals(n); m.setUvs(0, uv); m.setIndices(idx); m.update(); return m;
  };
  const addRender = (e, m, material, order = 0, layer = worldLayer) => {
    e.addComponent('render', { castShadows: false, receiveShadows: false, layers: [layer.id] });
    const mi = new pc.MeshInstance(m, material); mi.drawOrder = order; e.render.meshInstances = [mi]; return mi;
  };
  const texture = (source, { repeat = false, mips = true } = {}) => {
    const t = new pc.Texture(device, { format: pc.PIXELFORMAT_RGBA8, mipmaps: mips,
      minFilter: mips ? pc.FILTER_LINEAR_MIPMAP_NEAREST : pc.FILTER_LINEAR, magFilter: pc.FILTER_LINEAR,
      addressU: repeat ? pc.ADDRESS_REPEAT : pc.ADDRESS_CLAMP_TO_EDGE, addressV: pc.ADDRESS_CLAMP_TO_EDGE });
    t.setSource(source); return t;
  };
  const loadImage = (url) => new Promise((resolve, reject) => {
    const img = new Image(); img.onload = () => resolve(img); img.onerror = () => reject(new Error('Image failed: ' + url)); img.src = url;
  });
  const cameraPosition = new pc.Vec3(0, eye, 0), cameraRotation = camera.getRotation().clone();
  const rayAt = (x, y) => cameraRotation.transformVector(new pc.Vec3((x / 1600 * 2 - 1) * tan * 1.6, (1 - y / 1000 * 2) * tan, -1));
  const ctx = { pc, app, device, camera, cameraPosition, cameraRotation, headPosition: cameraPosition.clone(),
    worldLayer, reduced: matchMedia('(prefers-reduced-motion: reduce)').matches, software: false, time: 0, readyAt: 0, xr: false,
    entity, mesh, addRender, texture, loadImage, rayAt,
    worldAt: (x, y, d) => cameraPosition.clone().add(rayAt(x, y).mulScalar(d)), pxAt: (d) => 2 * d * tan / 1000 };
  ctx.quad = mesh([-.5,-.5,0,.5,-.5,0,.5,.5,0,-.5,.5,0], [0,0,1,0,0,1,0,0,1,0,0,1], [0,0,1,0,1,1,0,1], [0,1,2,0,2,3]);
  await theme.load(ctx);
  // load() also allocates legacy menu effects. Keep them disabled; do not instantiate
  // createMenu, targets, cards, wrists, gameplay or the menu update loop.
  for (const child of root.children) child.enabled = false;
  const sky = entity('sky'); sky.setLocalScale(50, 50, 50);
  const p = [], n = [], uv = [], idx = [], R = 24, C = 48;
  for (let i = 0; i <= R; i++) for (let j = 0; j <= C; j++) {
    const th = i / R * Math.PI, ph = j / C * Math.PI * 2;
    const x = Math.sin(th) * Math.sin(ph), y = Math.cos(th), z = -Math.sin(th) * Math.cos(ph);
    p.push(x,y,z); n.push(-x,-y,-z); uv.push(j / C, 1 - i / R);
  }
  for (let i = 0; i < R; i++) for (let j = 0; j < C; j++) { const a = i * (C + 1) + j, b = a + C + 1; idx.push(a,a+1,b,a+1,b+1,b); }
  addRender(sky, mesh(p,n,uv,idx), theme.environment.sky.material(ctx), 0, skyLayer).cull = false;
  theme.environment.build(ctx);
  const fit = () => { if (!app.xr.active) { app.resizeCanvas(); const aspect = canvas.clientWidth / Math.max(1, canvas.clientHeight); camera.camera.fov = aspect >= 1.6 ? 40 : 2 * Math.atan(tan * 1.6 / aspect) * 180 / Math.PI; } };
  addEventListener('resize', fit); fit();
  app.on('update', (dt) => {
    ctx.time += dt; ctx.xr = app.xr.active; ctx.headPosition.copy(camera.getPosition());
    sky.setPosition(ctx.headPosition); device.scope.resolve('uTime').setValue(ctx.time);
    theme.environment.update?.(ctx, dt);
  });
  app.start();
  return { app, ctx, rig, camera, fit, eye, pitch };
}

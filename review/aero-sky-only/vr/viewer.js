import * as pc from 'playcanvas';
import theme from '@aerobeat/theme-frutiger-aero';
import { createWorld } from './world.js';

const button = document.getElementById('vr');
const destination = document.getElementById('destination');
const reviewUrl = new URL(location.href);
destination.value = reviewUrl.searchParams.get('destination') === 'petal' ? 'petal' : 'grove';
destination.addEventListener('change', () => {
  reviewUrl.searchParams.set('destination', destination.value);
  // Reload destroys the existing world/WebXR session before the alternative loads.
  // Never retain two models, two worlds or twice the texture allocation.
  location.assign(reviewUrl.href);
});
const status = document.getElementById('status');
const error = (e) => { status.textContent = e.message || String(e); status.dataset.error = 'true'; };
addEventListener('error', (e) => error(e.error || e.message));
addEventListener('unhandledrejection', (e) => error(e.reason));
try {
  const world = await createWorld({ pc, canvas: document.getElementById('world'), theme });
  const { app, rig, camera, eye, pitch, fit } = world;
  let pending = false, yaw = 0, tilt = pitch;
  const restore = () => { rig.setPosition(0, eye, 0); camera.setLocalPosition(0, 0, 0); camera.setLocalEulerAngles(tilt, yaw, 0); fit(); };
  const available = () => {
    button.disabled = pending || (!app.xr.active && !app.xr.isAvailable(pc.XRTYPE_VR));
    button.textContent = app.xr.active ? 'Exit VR' : 'Enter VR';
    if (!status.dataset.error) status.textContent = app.xr.active ? 'VR active. Use the headset system control to exit.' : app.xr.isAvailable(pc.XRTYPE_VR) ? 'Ready. Drag the world to look around, or enter VR.' : 'VR unavailable. Use a WebXR headset browser over HTTPS. Drag to look around.';
  };
  app.xr.on('available', available);
  app.xr.on('start', () => { pending = false; available(); });
  // PlayCanvas emits end before clearing active: restore on the next frame.
  app.xr.on('end', () => { pending = false; app.once('update', () => { restore(); available(); }); });
  app.xr.on('error', error);
  button.addEventListener('click', () => {
    delete status.dataset.error;
    pending = true; available();
    if (app.xr.active) {
      app.xr.end((err) => { pending = false; if (err) error(err); available(); });
    } else {
      // local-floor supplies physical eye height. Only platform-top offset belongs on rig.
      rig.setPosition(0, .012, 0); camera.setLocalPosition(0, 0, 0); camera.setLocalEulerAngles(0, 0, 0);
      camera.camera.startXr(pc.XRTYPE_VR, pc.XRSPACE_LOCALFLOOR, { callback: (err) => {
        pending = false; if (err) { restore(); error(err); } available();
      } });
    }
  });
  let drag = null;
  const canvas = app.graphicsDevice.canvas;
  canvas.addEventListener('pointerdown', (e) => { if (app.xr.active || pending) return; drag = [e.pointerId, e.clientX, e.clientY]; canvas.setPointerCapture(e.pointerId); });
  canvas.addEventListener('pointermove', (e) => {
    if (!drag || drag[0] !== e.pointerId || app.xr.active || pending) return;
    yaw -= (e.clientX - drag[1]) * .15; tilt = Math.max(-89, Math.min(89, tilt - (e.clientY - drag[2]) * .15));
    drag = [e.pointerId, e.clientX, e.clientY]; camera.setLocalEulerAngles(tilt, yaw, 0);
  });
  const stop = () => { drag = null; };
  canvas.addEventListener('pointerup', stop); canvas.addEventListener('pointercancel', stop);
  available();
  // Read-only-by-convention handle for the existing IWER/resource inspection tools.
  window.__aeroViewer = world;
  // Existing QA readers need live tracked position/time, not the theme's fixed design eye.
  window.__viewer = { ...world, context: {
    device: world.ctx.device, camera,
    get cameraPosition() { return camera.getPosition(); },
    get time() { return world.ctx.time; },
  } };
  window.__compReady = true;
} catch (e) { button.disabled = true; error(e); }

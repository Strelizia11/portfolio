import * as THREE from 'three';
import { LAYERS, planeSize, visibleSize } from './layers.js';
import { frameFor } from './framing.js';
import { placeholderTexture, titleTexture } from './art.js';

const FOV = 36;
export const INTRO_Z = 3; // the load-in dolly starts this far behind the rest position
const TITLE_SPAN = 0.88; // share of screen width the JHOMAR letters fill

export function createHero(canvas, opts = {}) {
  const renderer = opts.renderer ?? new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false });
  const loader = opts.loader ?? new THREE.TextureLoader();
  renderer.setPixelRatio(Math.min(globalThis.devicePixelRatio || 1, 2));

  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#efe2cc');
  scene.fog = new THREE.FogExp2(0xefe2cc, 0.012);
  const camera = new THREE.PerspectiveCamera(FOV, 16 / 9, 0.1, 200);

  const geo = new THREE.PlaneGeometry(1, 1);
  const meshes = new Map();
  const loads = LAYERS.map((layer, i) => {
    const mat = new THREE.MeshBasicMaterial({ color: layer.color, transparent: true, depthWrite: false });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.z = layer.z;
    mesh.renderOrder = i;
    scene.add(mesh);
    meshes.set(layer.name, mesh);
    const placeholder = opts.placeholder ?? placeholderTexture;
    if (layer.name === 'title') {
      const t = (opts.title ?? titleTexture)();
      if (t) applyTexture(mat, t);
      return Promise.resolve();
    }
    return loader.loadAsync(layer.src).then(
      t => applyTexture(mat, t),
      () => { // missing art: drawn stand-in, or the flat colour if canvas is unavailable
        const t = placeholder(layer.name);
        if (t) applyTexture(mat, t);
      }
    );
  });

  const state = { restZ: 10, progress: 0, tiltX: 0, tiltY: 0, w: 1, h: 1 };
  const hooks = [];
  let raf = 0, running = false, last = 0;

  function resize(w, h) {
    state.w = w; state.h = h;
    const aspect = w / h, f = frameFor(aspect);
    camera.aspect = aspect;
    camera.updateProjectionMatrix();
    state.restZ = f.cameraZ;
    camera.position.set(f.offsetX, f.offsetY, f.cameraZ);
    for (const l of LAYERS) {
      const mesh = meshes.get(l.name);
      if (l.name === 'title') {
        // Fit the title to screen width (letters span 80% of the texture), 36% from the top (24% on portrait).
        const v = visibleSize(l.z, f.cameraZ, FOV, aspect);
        const w = (v.w * TITLE_SPAN) / 0.8;
        mesh.scale.set(w, w / (16 / 9), 1);
        mesh.position.y = v.h * (0.5 - (aspect < 1 ? 0.24 : 0.36)); // higher on portrait, clear of the tagline
        continue;
      }
      // Size for the intro start (farthest the camera goes) so no edge shows during the dolly.
      const s = planeSize(l.z, f.cameraZ + INTRO_Z, FOV, aspect);
      mesh.scale.set(s.w, s.h, 1);
    }
    renderer.setSize(w, h, false);
    hooks.forEach(fn => fn.resize?.(state));
  }

  function frame(now) {
    const dt = Math.min((now - last) / 1000 || 0, 0.05);
    last = now;
    hooks.forEach(fn => fn.update?.(dt, state, camera));
    renderer.render(scene, camera);
    if (running) raf = requestAnimationFrame(frame);
  }

  return {
    ready: Promise.all(loads).then(() => {}),
    scene, camera, meshes, state,
    resize,
    // Motion modules plug in here: { update(dt, state, camera), resize(state) }
    use(hook) { hooks.push(hook); hook.resize?.(state); },
    setProgress(p) { state.progress = p; },
    setTilt(x, y) { state.tiltX = x; state.tiltY = y; },
    renderOnce() { frame(performance.now()); },
    start() { if (running) return; running = true; last = performance.now(); raf = requestAnimationFrame(frame); },
    stop() { running = false; cancelAnimationFrame(raf); },
  };
}

function applyTexture(mat, tex) {
  tex.colorSpace = THREE.SRGBColorSpace;
  mat.map = tex;
  mat.color.set('#ffffff');
  mat.needsUpdate = true;
}

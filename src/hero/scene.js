import * as THREE from 'three';
import { LAYERS, planeSize, visibleSize } from './layers.js';
import { frameFor } from './framing.js';
import { placeholderTexture, titleTexture } from './art.js';
import { loadArt } from './textures.js';

const FOV = 36;
export const INTRO_Z = 3; // the load-in dolly starts this far behind the rest position
const TITLE_SPAN = { wide: 0.88, tall: 0.85 }; // share of screen width the JHOMAR letters fill; phones keep room for the tilt
// Shortest time between frames. Every refresh of a 60 or 90 Hz screen, every other one above that:
// drawing twice as often there shows no gain.
const MIN_FRAME_MS = 9.5;
// On a phone where nothing has been scrolled or tilted for a while only leaves and flames move:
// half the frames are enough, and it runs cooler.
const CALM_FRAME_MS = 31, CALM_AFTER_MS = 2000;
const SLOW_FRAME_MS = 24, STEP_DOWN = 0.8, LOWEST = 0.62; // see keepUp

export function createHero(canvas, opts = {}) {
  const renderer = opts.renderer ?? new THREE.WebGLRenderer({ canvas, antialias: (globalThis.devicePixelRatio || 1) < 1.5, alpha: false }); // MSAA only where pixels are big enough for the 3D set's edges to show steps
  if (!import.meta.env.DEV) renderer.debug.checkShaderErrors = false; // checking makes the page wait for the graphics card
  const loader = opts.loader ?? { loadAsync: loadArt };
  // Phones: 1.5x is plenty on a small screen and cuts the pixels drawn per frame roughly in half vs 2x.
  const coarse = !!globalThis.matchMedia?.('(pointer: coarse)').matches;
  const fullRatio = Math.min(globalThis.devicePixelRatio || 1, coarse ? 1.5 : 2);
  let ratio = fullRatio;
  renderer.setPixelRatio(ratio);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#efe2cc');
  scene.fog = new THREE.FogExp2(0xefe2cc, 0.005); // light haze; the background art already carries its own
  const camera = new THREE.PerspectiveCamera(FOV, 16 / 9, 0.1, 200);

  const geo = new THREE.PlaneGeometry(1, 1);
  const meshes = new Map(); // one full-frame plane per layer (image, drawing or placeholder)
  const pieces = new Map(); // per layer: meshes placed in frame coordinates
  const placeholder = opts.placeholder ?? placeholderTexture;
  const newMesh = (color, order) => {
    const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color, transparent: true, depthWrite: false }));
    m.renderOrder = order;
    scene.add(m);
    return m;
  };
  // How much bigger than the 16:9 rest frame a layer's plane is drawn (bleed + intro), so painted
  // layers can be laid out in on-screen coordinates.
  const frameScale = z => planeSize(z, 10 + INTRO_Z, FOV, 16 / 9).w / planeSize(z, 10, FOV, 16 / 9, 16 / 9, 1).w;
  const usePlaceholder = (layer, mesh) => {
    mesh.visible = true;
    const t = placeholder(layer.name, frameScale(layer.z));
    if (t) applyTexture(mesh.material, t);
    else if (layer !== LAYERS[0]) mesh.visible = false; // only the back plate may fall back to flat colour
  };

  const loads = LAYERS.map((layer, i) => {
    const mesh = newMesh(layer.color, i);
    mesh.position.z = layer.z;
    meshes.set(layer.name, mesh);
    if (layer.name === 'title') return Promise.resolve(opts.titleFont).then(drawTitle, drawTitle); // needs its web font
    if (layer.drawn) {
      usePlaceholder(layer, mesh);
      return Promise.resolve();
    }
    if (layer.pieces) {
      mesh.visible = false;
      const ms = layer.pieces.map(() => { const m = newMesh('#ffffff', i); m.visible = false; m.position.z = layer.z; return m; });
      pieces.set(layer.name, ms);
      return Promise.all(layer.pieces.map((p, k) => loader.loadAsync(p.src).then(t => { applyTexture(ms[k].material, t); ms[k].userData.aspect = t.image.width / t.image.height; })))
        .then(
          () => { ms.forEach(m => { m.visible = true; }); placePieces(layer); },
          () => { ms.forEach(m => { m.visible = false; }); usePlaceholder(layer, mesh); } // all-or-nothing per layer
        );
    }
    return loader.loadAsync(layer.src).then(
      t => applyTexture(mesh.material, t),
      () => usePlaceholder(layer, mesh) // drawn stand-in, or the flat colour if canvas is unavailable
    );
  });

  // Art frame at depth z as seen from the rest camera: the 16:9 Canva frame cover-fit, no bleed.
  function frameAt(z) {
    return planeSize(z, state.restZ, FOV, state.w / state.h, 16 / 9, 1);
  }

  function placePieces(layer) {
    const ms = pieces.get(layer.name);
    if (!ms) return;
    const F = frameAt(layer.z);
    layer.pieces.forEach((p, k) => {
      const m = ms[k], h = p.h * F.h;
      m.scale.set(h * (m.userData.aspect ?? 1), h, 1);
      m.position.set((p.cx - 0.5) * F.w, (0.5 - (p.y + p.h / 2)) * F.h, layer.z);
    });
  }

  const state = { restZ: 10, progress: 0, eyeX: 0, eyeY: 0, w: 1, h: 1 };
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
        // Fit the title to screen width (letters span 80% of the texture), 36% from the top (16.5% on portrait).
        const v = visibleSize(l.z, f.cameraZ, FOV, aspect);
        const w = (v.w * (aspect < 1 ? TITLE_SPAN.tall : TITLE_SPAN.wide)) / 0.8;
        mesh.scale.set(w, w / (16 / 9), 1);
        mesh.position.y = v.h * (0.5 - (aspect < 1 ? 0.165 : 0.36)); // higher on portrait, clear of the tagline
        continue;
      }
      // Size for the intro start (farthest the camera goes) so no edge shows during the dolly.
      const s = planeSize(l.z, f.cameraZ + INTRO_Z, FOV, aspect, l.artAspect);
      mesh.scale.set(s.w, s.h, 1);
      placePieces(l);
    }
    renderer.setSize(w, h, false);
    hooks.forEach(fn => fn.resize?.(state));
  }

  function drawTitle() {
    const t = (opts.title ?? titleTexture)();
    if (!t) return;
    const { material } = meshes.get('title');
    material.map?.dispose();
    applyTexture(material, t);
  }

  // `stirred`: when something last moved that the visitor would notice, and what it was then.
  let stirred = 0, seen = { x: 0, y: 0, scroll: 0 };
  const stir = change => { Object.assign(seen, change); stirred = last; };

  function frame(now) {
    const calm = coarse && now - stirred > CALM_AFTER_MS;
    if (now < last || now - last >= (calm ? CALM_FRAME_MS : MIN_FRAME_MS)) {
      if (speed && !calm) speed(now - last);
      draw(now);
    }
    if (running) raf = requestAnimationFrame(frame);
  }

  function draw(now) {
    const dt = Math.min(Math.max(0, (now - last) / 1000 || 0), 0.05);
    last = now;
    hooks.forEach(fn => fn.update?.(dt, state, camera));
    renderer.render(scene, camera);
  }

  // Lowers the resolution a step at a time while the device is too slow for it. Where a step does
  // not make frames any faster (a browser saving power, a busy page) it is undone and that is that.
  let speed = null;
  function keepUp() {
    let total = 0, frames = 0, before = 0, previous = ratio;
    const set = r => { previous = ratio; ratio = r; renderer.setPixelRatio(r); };
    speed = ms => {
      if (ms > 150) return; // a one-off stall, or back from another tab
      total += ms;
      if (++frames < 60) return;
      const average = total / frames;
      total = frames = 0;
      if (before && average > before * 0.9) { set(previous); speed = null; return; }
      before = 0;
      if (average > SLOW_FRAME_MS && ratio * STEP_DOWN > fullRatio * LOWEST) { before = average; set(ratio * STEP_DOWN); }
    };
  }

  return {
    ready: Promise.all(loads).then(() => {}),
    scene, camera, renderer, meshes, pieces, state,
    resize,
    // Motion modules plug in here: { update(dt, state, camera), resize(state) }
    use(hook) { hooks.push(hook); hook.resize?.(state); },
    refreshTitle: drawTitle, // call again if the font arrives late
    keepUp, // call once loading is over: from then on a device that is too slow gets fewer pixels
    setScroll(y, progress) {
      state.scrollY = y; state.progress = progress;
      if (y !== seen.scroll) stir({ scroll: y });
    },
    // Where the viewer is looking from, see gyro.js.
    setEye(x, y) {
      state.eyeX = x; state.eyeY = y;
      if (Math.abs(x - seen.x) + Math.abs(y - seen.y) > 0.04) stir({ x, y }); // more than a trembling hand
    },
    renderOnce() { draw(performance.now()); },
    start() { if (running) return; running = true; last = stirred = performance.now(); raf = requestAnimationFrame(frame); },
    stop() { running = false; cancelAnimationFrame(raf); },
  };
}

// Scene hook: the camera glides in from INTRO_Z behind its resting place, fast at first.
export function openingGlide(seconds = 1.6) {
  let t = 0;
  return {
    update(dt, state) {
      t = Math.min(1, t + dt / seconds);
      state.intro = INTRO_Z * (1 - t) ** 4;
    },
  };
}

function applyTexture(mat, tex) {
  tex.colorSpace = THREE.SRGBColorSpace;
  mat.map = tex;
  mat.color.set('#ffffff');
  mat.needsUpdate = true;
}

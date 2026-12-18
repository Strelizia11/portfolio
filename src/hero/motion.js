import { Vector3 } from 'three';
const clamp01 = p => Math.min(1, Math.max(0, p));
export const END_Z = -3; // just past the front branches layer

export function cameraZAt(progress, startZ) {
  const p = clamp01(progress);
  const e = p * p * (3 - 2 * p); // smoothstep: gentle start and settle
  return startZ + (END_Z - startZ) * e;
}

export function overlayAt(progress) {
  const t = clamp01(progress / 0.4);
  return { opacity: 1 - t, blurPx: 8 * t };
}

export function tiltFrom(px, py, w, h, max = 0.04) {
  return { x: ((py / h) - 0.5) * 2 * max, y: -((px / w) - 0.5) * 2 * max };
}

// Phone gyro → the same tilt as the mouse. `beta0` is the resting front-back angle (people hold
// phones leaning back, not flat); `range` degrees either way reaches the full tilt.
export function tiltFromGyro(beta, gamma, beta0, max = 0.04, range = 20) {
  const c = v => Math.max(-1, Math.min(1, v / range));
  return { x: c(beta - beta0) * max, y: -c(gamma) * max };
}

// Camera pose along the page: `keys` are { at: scrollY, pos: [x,y,z], look: [x,y,z] }, in scroll
// order. The camera eases out of one key and settles into the next.
export function poseAt(y, keys) {
  let i = 0;
  while (i < keys.length - 1 && y >= keys[i + 1].at) i++;
  const a = keys[i], b = keys[i + 1];
  if (!b || b.at <= a.at) return { pos: a.pos, look: a.look };
  const t = clamp01((y - a.at) / (b.at - a.at)), e = t * t * (3 - 2 * t);
  const mix = (u, v) => u.map((n, k) => n + (v[k] - n) * e);
  return { pos: mix(a.pos, b.pos), look: mix(a.look, b.look) };
}

// Scene hook: eases the camera toward the scroll position and pointer tilt. Inside the hero it
// dollies straight in; past it (state.keys, state.scrollY) it walks the 3D set.
export function cameraRig() {
  let snap = true, rx = 0, ry = 0;
  const pos = new Vector3(), look = new Vector3(), tp = new Vector3(), tl = new Vector3();
  return {
    resize() { snap = true; },
    update(dt, state, camera) {
      const k = state.keys;
      if (k && state.scrollY > k[0].at) {
        const p = poseAt(state.scrollY, k);
        tp.fromArray(p.pos); tl.fromArray(p.look);
      } else {
        const z = cameraZAt(state.progress, state.restZ + (state.intro ?? 0));
        tp.set(0, 0, z); tl.set(0, 0, END_Z - 17); // same heading as the first tour key
      }
      const f = snap ? 1 : Math.min(1, dt * 6);
      snap = false;
      pos.lerp(tp, f); look.lerp(tl, f);
      rx += (state.tiltX - rx) * 0.08;
      ry += (state.tiltY - ry) * 0.08;
      camera.position.copy(pos);
      camera.lookAt(look);
      camera.rotateX(rx);
      camera.rotateY(ry);
    },
  };
}

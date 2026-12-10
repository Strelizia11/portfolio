const clamp01 = p => Math.min(1, Math.max(0, p));
const END_Z = -3; // just past the front branches layer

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

// Scene hook: eases the camera toward the scroll position and pointer tilt.
export function cameraRig() {
  let z = null, rx = 0, ry = 0;
  return {
    resize() { z = null; },
    update(dt, state, camera) {
      const target = cameraZAt(state.progress, state.restZ + (state.intro ?? 0));
      z = z === null ? target : z + (target - z) * Math.min(1, dt * 8);
      rx += (state.tiltX - rx) * 0.08;
      ry += (state.tiltY - ry) * 0.08;
      camera.position.z = z;
      camera.rotation.set(rx, ry, 0);
    },
  };
}

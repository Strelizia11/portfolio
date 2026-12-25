import * as THREE from 'three';
import { test, expect } from 'vitest';
import { createContactPortrait } from '../src/hero/contact-portrait.js';
import { cameraRig } from '../src/hero/motion.js';

// The portrait's rectangle on screen (-1..1 each way) for a viewer at ex, ey.
function placed(w, h, ex = 0, ey = 0) {
  const camera = new THREE.PerspectiveCamera(36, w / h, 0.1, 200), burn = { value: 0 };
  const map = new THREE.Texture(); map.image = { width: 953, height: 1000 };
  const portrait = createContactPortrait(camera, map, burn), rig = cameraRig(), state = { w, h, restZ: 9, progress: 0, eyeX: ex, eyeY: ey };
  portrait.resize(state);
  rig.update(10, state, camera);
  portrait.update(0, state, camera);
  camera.updateMatrixWorld(true);
  const mesh = camera.children[0], at = (x, y) => new THREE.Vector3(x, y, 0).applyMatrix4(mesh.matrixWorld).project(camera);
  const a = at(-0.5, -0.5), b = at(0.5, 0.5);
  return { left: a.x, bottom: a.y, right: b.x, top: b.y, x: (a.x + b.x) / 2, mesh, portrait, burn, state, camera };
}

test('sits bottom centre on phones and bottom right, clear of the text, on wide screens', () => {
  const phone = placed(408, 838), wide = placed(1440, 900);
  expect(phone.x).toBeCloseTo(0);
  expect(phone.top).toBeLessThan(0); // lower half: the room #contact leaves for it
  expect(wide.left).toBeGreaterThan(0);
  expect(wide.right).toBeLessThan(1);
});

test('keeps its proportions', () => {
  const { left, right, top, bottom } = placed(408, 838);
  expect(((right - left) * 408) / ((top - bottom) * 838)).toBeCloseTo(0.953, 2);
});

test('its cut-off lower edge never shows, wherever the viewer looks from', () => {
  for (const [w, h] of [[408, 838], [838, 408], [768, 1024], [1440, 900]]) for (const ey of [-1, 0, 1]) {
    expect(placed(w, h, 0, ey).bottom, `${w}x${h} eye ${ey}`).toBeLessThan(-1);
  }
});

test('as the nearest thing in view, it shifts slightly against the viewer', () => {
  const still = placed(408, 838).x, moved = placed(408, 838, 1).x;
  expect((moved - still) * 204).toBeLessThan(-3);
  expect((moved - still) * 204).toBeGreaterThan(-15);
});

test('is not drawn at all until it starts to burn in', () => {
  const p = placed(408, 838);
  expect(p.mesh.visible).toBe(true);
  p.burn.value = 1.05;
  p.portrait.update(0, p.state, p.camera);
  expect(p.mesh.visible).toBe(false);
});

import { DirectionalLight, Group, Mesh, PerspectiveCamera, Scene } from 'three';
import { test, expect } from 'vitest';
import { warmUp } from '../src/hero/warm-up.js';

const setUp = parts => {
  const scene = new Scene(), root = new Group(), portrait = new Mesh(), light = new DirectionalLight(), leaf = new Mesh();
  root.visible = leaf.visible = false;
  for (let i = 0; i < parts; i++) root.add(Object.assign(new Mesh(), { name: `part ${i}`, visible: i !== 1 }));
  scene.add(portrait, leaf, root, light);
  const drawn = []; // what each render call puts on screen, and whether that is confined to a pixel
  let confined = false;
  const renderer = {
    setScissor() {},
    setScissorTest(on) { confined = on; },
    render(s) {
      const seen = [];
      const visit = o => { if (!o.visible) return; if (o.isMesh) seen.push(o === portrait ? 'portrait' : o.name); if (o.isLight) seen.push('light'); o.children.forEach(visit); };
      visit(s);
      drawn.push({ seen, confined });
    },
  };
  return { scene, root, portrait, leaf, renderer, drawn };
};
const camera = new PerspectiveCamera();

test('every part is drawn once ahead of time, a few per frame, lit but out of sight', async () => {
  const { scene, root, renderer, drawn } = setUp(7);
  const warm = warmUp(renderer, scene, root);
  warm.update(0.016, {}, camera);
  expect(drawn).toHaveLength(1);
  while (drawn.flatMap(d => d.seen).filter(n => n.startsWith('part')).length < 7) warm.update(0.016, {}, camera);
  await warm.finished;
  expect(drawn.length).toBeGreaterThan(1);
  expect(drawn.every(d => d.confined && d.seen.includes('light') && !d.seen.includes('portrait'))).toBe(true);
  expect(new Set(drawn.flatMap(d => d.seen.filter(n => n !== 'light'))).size).toBe(7);
});

test('the real picture is untouched: what was showing shows again, what was hidden stays hidden', () => {
  const { scene, root, portrait, leaf, renderer, drawn } = setUp(3);
  const warm = warmUp(renderer, scene, root);
  for (let i = 0; i < 5; i++) warm.update(0.016, {}, camera);
  renderer.render(scene);
  expect(drawn.at(-1)).toEqual({ seen: ['portrait', 'light'], confined: false });
  expect([portrait.visible, leaf.visible, root.visible]).toEqual([true, false, false]);
  expect(root.children.map(o => o.visible)).toEqual([true, false, true]);
  expect(root.children.every(o => o.frustumCulled)).toBe(true); // off-screen parts are skipped again
});

import { test, expect, beforeEach } from 'vitest';
import { createHero } from '../src/hero/scene.js';
import { LAYERS } from '../src/hero/layers.js';
import { frameFor } from '../src/hero/framing.js';

const fakeRenderer = { setPixelRatio() {}, setSize() {}, render() {}, dispose() {} };
const failLoader = { loadAsync: () => Promise.reject(new Error('404')) };
let canvas;
beforeEach(() => { canvas = document.createElement('canvas'); });

test('missing image keeps placeholder color', async () => {
  const hero = createHero(canvas, { renderer: fakeRenderer, loader: failLoader });
  await hero.ready;
  expect(hero.meshes.size).toBe(LAYERS.length);
  expect(hero.meshes.get('sky').material.color.getHexString()).toBe(LAYERS[0].color.slice(1));
  expect(hero.meshes.get('sky').material.map).toBeNull();
});

test('resize recomputes framing', () => {
  const hero = createHero(canvas, { renderer: fakeRenderer, loader: failLoader });
  hero.resize(375, 812);
  expect(hero.camera.aspect).toBeCloseTo(375 / 812);
  expect(hero.camera.position.z).toBeCloseTo(frameFor(375 / 812).cameraZ);
});

test('planes scale with viewport aspect (no stretch)', () => {
  const hero = createHero(canvas, { renderer: fakeRenderer, loader: failLoader });
  hero.resize(1280, 800);
  const s = hero.meshes.get('trees').scale;
  expect(s.x / s.y).toBeCloseTo(16 / 9);
  hero.resize(375, 812);
  const t = hero.meshes.get('trees').scale;
  expect(t.x / t.y).toBeCloseTo(16 / 9);
});

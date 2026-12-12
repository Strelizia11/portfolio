import * as THREE from 'three';
import { test, expect, beforeEach } from 'vitest';
import { createHero, INTRO_Z } from '../src/hero/scene.js';
import { LAYERS } from '../src/hero/layers.js';
import { frameFor } from '../src/hero/framing.js';
import { visibleSize, planeSize } from '../src/hero/layers.js';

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

test('missing image uses the drawn placeholder when available', async () => {
  const tex = new THREE.Texture();
  const hero = createHero(canvas, { renderer: fakeRenderer, loader: failLoader, placeholder: () => tex });
  await hero.ready;
  expect(hero.meshes.get('trees').material.map).toBe(tex);
});

test('a front layer that fails with nothing to draw is hidden, not a flat block', async () => {
  const hero = createHero(canvas, { renderer: fakeRenderer, loader: failLoader, placeholder: () => null });
  await hero.ready;
  expect(hero.meshes.get('trees').visible).toBe(false);
  expect(hero.meshes.get('sky').visible).toBe(true); // the back plate keeps its flat colour
});

test('title is drawn in code, never loaded', async () => {
  const tex = new THREE.Texture();
  const loaded = [];
  const loader = { loadAsync: src => { loaded.push(src); return Promise.reject(new Error('404')); } };
  const hero = createHero(canvas, { renderer: fakeRenderer, loader, title: () => tex });
  await hero.ready;
  expect(hero.meshes.get('title').material.map).toBe(tex);
  expect(loaded).not.toContain('/art/title.webp');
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
  const art = LAYERS.find(l => l.name === 'trees').artAspect;
  const s = hero.meshes.get('trees').scale;
  expect(s.x / s.y).toBeCloseTo(art);
  hero.resize(375, 812);
  const t = hero.meshes.get('trees').scale;
  expect(t.x / t.y).toBeCloseTo(art);
});

test('title fits screen width on any aspect', () => {
  const hero = createHero(canvas, { renderer: fakeRenderer, loader: failLoader });
  for (const [w, h] of [[1280, 800], [375, 812]]) {
    hero.resize(w, h);
    const z = LAYERS.find(l => l.name === 'title').z;
    const v = visibleSize(z, frameFor(w / h).cameraZ, 36, w / h);
    expect(hero.meshes.get('title').scale.x * 0.8).toBeLessThanOrEqual(v.w);
  }
});

test('planes cover the frame from the intro start position (no edges during intro)', () => {
  const hero = createHero(canvas, { renderer: fakeRenderer, loader: failLoader });
  for (const [w, h] of [[1280, 800], [1920, 1080], [375, 812]]) {
    hero.resize(w, h);
    const a = w / h, startZ = frameFor(a).cameraZ + INTRO_Z;
    for (const l of LAYERS.filter(l => l.name !== 'title')) {
      const v = visibleSize(l.z, startZ, 36, a), s = hero.meshes.get(l.name).scale;
      expect(s.x).toBeGreaterThanOrEqual(v.w);
      expect(s.y).toBeGreaterThanOrEqual(v.h);
    }
  }
});

const imgTex = (w, h) => { const t = new THREE.Texture(); t.image = { width: w, height: h }; return t; };

test('pieces are placed from frame coordinates at their depth', async () => {
  const loader = { loadAsync: () => Promise.resolve(imgTex(200, 400)) };
  const hero = createHero(canvas, { renderer: fakeRenderer, loader });
  await hero.ready;
  hero.resize(1600, 900);
  const layer = LAYERS.find(l => l.name === 'portrait'), p = layer.pieces[0];
  const F = planeSize(layer.z, frameFor(16 / 9).cameraZ, 36, 16 / 9, 16 / 9, 1);
  const m = hero.pieces.get('portrait')[0];
  expect(m.visible).toBe(true);
  expect(m.scale.y).toBeCloseTo(p.h * F.h);
  expect(m.scale.x).toBeCloseTo(p.h * F.h * 0.5);
  expect(m.position.x).toBeCloseTo((p.cx - 0.5) * F.w);
  expect(m.position.y).toBeCloseTo((0.5 - (p.y + p.h / 2)) * F.h);
  expect(hero.meshes.get('portrait').visible).toBe(false);
});

test('a failed piece falls back to the layer placeholder', async () => {
  const tex = new THREE.Texture();
  const hero = createHero(canvas, { renderer: fakeRenderer, loader: failLoader, placeholder: () => tex });
  await hero.ready;
  expect(hero.meshes.get('portrait').visible).toBe(true);
  expect(hero.meshes.get('portrait').material.map).toBe(tex);
  expect(hero.pieces.get('portrait').every(m => !m.visible)).toBe(true);
});

test('title can be redrawn once its web font has loaded', async () => {
  let n = 0;
  const texs = [new THREE.Texture(), new THREE.Texture()];
  const hero = createHero(canvas, { renderer: fakeRenderer, loader: failLoader, title: () => texs[n++] });
  await hero.ready;
  expect(hero.meshes.get('title').material.map).toBe(texs[0]);
  hero.refreshTitle();
  expect(hero.meshes.get('title').material.map).toBe(texs[1]);
});

test('redraws at most ~72 times a second on a 144 Hz screen', () => {
  const queued = [];
  const raf = globalThis.requestAnimationFrame;
  globalThis.requestAnimationFrame = cb => queued.push(cb);
  let renders = 0;
  const hero = createHero(canvas, { renderer: { ...fakeRenderer, render() { renders++; } }, loader: failLoader });
  hero.start();
  for (let i = 1; i <= 144; i++) queued.shift()?.(i * (1000 / 144)); // one second of 144 Hz frames
  hero.stop();
  globalThis.requestAnimationFrame = raf;
  expect(renders).toBeGreaterThanOrEqual(60);
  expect(renders).toBeLessThanOrEqual(75);
});

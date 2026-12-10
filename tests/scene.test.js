import * as THREE from 'three';
import { test, expect, beforeEach } from 'vitest';
import { createHero, INTRO_Z } from '../src/hero/scene.js';
import { LAYERS } from '../src/hero/layers.js';
import { frameFor } from '../src/hero/framing.js';
import { visibleSize } from '../src/hero/layers.js';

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
  const s = hero.meshes.get('trees').scale;
  expect(s.x / s.y).toBeCloseTo(16 / 9);
  hero.resize(375, 812);
  const t = hero.meshes.get('trees').scale;
  expect(t.x / t.y).toBeCloseTo(16 / 9);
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

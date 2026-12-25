import * as THREE from 'three';
import { test, expect, describe, beforeEach, afterEach, vi } from 'vitest';
import { createHero, openingGlide, INTRO_Z } from '../src/hero/scene.js';
import { LAYERS } from '../src/hero/layers.js';
import { frameFor } from '../src/hero/framing.js';
import { visibleSize, planeSize } from '../src/hero/layers.js';
import { cameraRig } from '../src/hero/motion.js';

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

// Screens from a phone to an ultrawide, and every corner the viewer can look from.
const SCREENS = [[408, 838], [360, 640], [768, 1024], [838, 408], [1440, 900], [2560, 1080]];
const EYES = [[-1, -1], [-1, 1], [1, -1], [1, 1], [0, 0]];
// Screen position (-1..1) of points on a layer's plane, given as fractions of it (0,0 = bottom left).
function project(hero, name, points) {
  const m = hero.meshes.get(name);
  m.updateMatrixWorld(); hero.camera.updateMatrixWorld();
  return points.map(([u, v]) => new THREE.Vector3(u - 0.5, v - 0.5, 0).applyMatrix4(m.matrixWorld).project(hero.camera));
}

test('the painted scenery fills the screen wherever the viewer looks from', () => {
  for (const [w, h] of SCREENS) for (const [x, y] of EYES) for (const intro of [0, INTRO_Z]) {
    const hero = createHero(canvas, { renderer: fakeRenderer, loader: failLoader });
    hero.use(cameraRig());
    hero.setEye(x, y);
    hero.state.intro = intro;
    hero.resize(w, h);
    hero.renderOnce();
    for (const name of ['sky', 'trees']) {
      const [a, b] = project(hero, name, [[0, 0], [1, 1]]), at = `${name} ${w}x${h} eye ${x},${y} intro ${intro}`;
      expect(Math.max(a.x, a.y), at).toBeLessThan(-1);
      expect(Math.min(b.x, b.y), at).toBeGreaterThan(1);
    }
  }
});

test('no letter of the name leaves the screen, wherever the viewer looks from', () => {
  for (const [w, h] of SCREENS) for (const [x, y] of EYES) {
    const hero = createHero(canvas, { renderer: fakeRenderer, loader: failLoader });
    hero.use(cameraRig());
    hero.setEye(x, y);
    hero.resize(w, h);
    hero.renderOnce();
    // Posey's ink in the title texture: the J starts at 7.1% of the width, the R ends at 93.3%.
    const [J, R] = project(hero, 'title', [[0.071, 0.5], [0.933, 0.5]]), clear = 1 - (2 * 6) / w; // 6 px from the edge
    expect(J.x, `J ${w}x${h} eye ${x}`).toBeGreaterThan(-clear);
    expect(R.x, `R ${w}x${h} eye ${x}`).toBeLessThan(clear);
  }
});

test('the opening glide starts behind the resting place and settles exactly on it', () => {
  const intro = openingGlide(), state = {};
  intro.update(0, state);
  expect(state.intro).toBe(INTRO_Z);
  for (let i = 0; i < 20; i++) intro.update(0.05, state); // one second in: nearly there
  expect(state.intro).toBeGreaterThan(0);
  expect(state.intro).toBeLessThan(INTRO_Z * 0.1);
  for (let i = 0; i < 20; i++) intro.update(0.05, state);
  expect(state.intro).toBe(0);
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

describe('frame pacing', () => {
  let queue, raf, ratio, renders, now;
  beforeEach(() => {
    queue = []; raf = globalThis.requestAnimationFrame; renders = 0; now = performance.now();
    globalThis.requestAnimationFrame = cb => queue.push(cb);
  });
  afterEach(() => { globalThis.requestAnimationFrame = raf; vi.unstubAllGlobals(); });
  const running = (coarse = false) => {
    vi.stubGlobal('devicePixelRatio', 3);
    vi.stubGlobal('matchMedia', q => ({ matches: q === '(pointer: coarse)' ? coarse : false }));
    const hero = createHero(canvas, { renderer: { ...fakeRenderer, render() { renders++; }, setPixelRatio(r) { ratio = r; } }, loader: failLoader });
    hero.start();
    return hero;
  };
  // Plays screen refreshes for a while; `ms` is the time between them (a number, or worked out per frame).
  const play = (seconds, ms, each = () => {}) => {
    const from = renders;
    for (let t = 0; t < seconds * 1000;) { const step = typeof ms === 'function' ? ms() : ms; t += step; now += step; each(); queue.shift()?.(now); }
    return (renders - from) / seconds; // frames drawn per second
  };

  test('draws every refresh of 60 and 90 Hz screens, and at most ~75 a second on 144 Hz', () => {
    for (const [hz, min, max] of [[60, 58, 61], [90, 88, 91], [120, 58, 61], [144, 60, 75]]) {
      const hero = running();
      const fps = play(1, 1000 / hz);
      expect(fps, `${hz} Hz`).toBeGreaterThanOrEqual(min);
      expect(fps, `${hz} Hz`).toBeLessThanOrEqual(max);
      hero.stop(); queue = [];
    }
  });

  test('a phone nobody is touching or tilting draws half as often, and wakes at once', () => {
    const hero = running(true);
    play(3, 1000 / 60);
    expect(play(1, 1000 / 60)).toBeLessThanOrEqual(31); // saves battery while the page is read
    hero.setScroll(400, 0.3);
    expect(play(1, 1000 / 60)).toBeGreaterThanOrEqual(58);
  });

  test('a hand that only trembles does not count as tilting', () => {
    const hero = running(true);
    let i = 0;
    const tremble = () => hero.setEye(0.3 + (i++ % 2 ? 0.01 : -0.01), 0);
    play(4, 1000 / 60, tremble);
    expect(play(1, 1000 / 60, tremble)).toBeLessThanOrEqual(31);
  });

  test('a device that cannot keep up gets a lower resolution until it can', () => {
    const hero = running(true), full = ratio;
    hero.keepUp();
    let i = 0;
    const moving = () => hero.setScroll(i++ * 10, 0.5);
    play(12, () => 8 + 30 * (ratio / full) ** 2, moving); // time per frame follows the number of pixels
    expect(ratio).toBeLessThan(full);
    expect(ratio).toBeGreaterThan(full * 0.6);
    const settled = ratio;
    play(12, () => 8 + 30 * (ratio / full) ** 2, moving);
    expect(ratio).toBe(settled);
  });

  test('the resolution is put back where lowering it does not help (a browser saving power)', () => {
    const hero = running(true), full = ratio;
    hero.keepUp();
    let i = 0;
    play(20, 1000 / 30, () => hero.setScroll(i++ * 10, 0.5));
    expect(ratio).toBe(full);
  });

  test('a single hiccup changes nothing', () => {
    const hero = running(true), full = ratio;
    hero.keepUp();
    let i = 0;
    play(6, () => (i % 90 === 40 ? 180 : 1000 / 60), () => hero.setScroll(i++ * 10, 0.5));
    expect(ratio).toBe(full);
  });
});

test('the name is drawn once its font is there, not before', async () => {
  let arrive, drawn = 0;
  const hero = createHero(canvas, { renderer: fakeRenderer, loader: failLoader, titleFont: new Promise(r => { arrive = r; }), title: () => { drawn++; return new THREE.Texture(); } });
  await Promise.resolve();
  expect(drawn).toBe(0);
  arrive();
  await hero.ready;
  expect(drawn).toBe(1);
});

import { test, expect } from 'vitest';
import { LAYERS, visibleSize, planeSize } from '../src/hero/layers.js';

test('layers ordered back to front', () => {
  expect(LAYERS.map(l => l.name)).toEqual(['sky', 'mist', 'trees', 'sun', 'title', 'portrait', 'branches']);
  for (let i = 1; i < LAYERS.length; i++) expect(LAYERS[i].z).toBeGreaterThan(LAYERS[i - 1].z);
  expect(LAYERS[0].z).toBe(-40);
  expect(LAYERS.at(-1).z).toBe(-2);
});

test('plane covers frustum with bleed', () => {
  const v = visibleSize(-40, 10, 36, 16 / 9), p = planeSize(-40, 10, 36, 16 / 9);
  expect(p.w).toBeGreaterThanOrEqual(v.w * 1.15 - 1e-6);
  expect(p.h).toBeGreaterThanOrEqual(v.h * 1.15 - 1e-6);
  expect(p.w / p.h).toBeCloseTo(16 / 9);
});

test('pieces use frame coordinates with a source or a drawing', () => {
  for (const l of LAYERS) for (const p of l.pieces ?? []) {
    expect(typeof p.cx).toBe('number');
    expect(typeof p.y).toBe('number');
    expect(p.h).toBeGreaterThan(0);
    expect(!!p.src !== !!p.draw).toBe(true);
  }
  expect(LAYERS.find(l => l.name === 'portrait').pieces[0].src).toBe('/art/portrait.webp');
});

test('pieces cut by the frame edge extend past it (no hard edge during the intro)', () => {
  const portrait = LAYERS.find(l => l.name === 'portrait').pieces[0];
  expect(portrait.y + portrait.h).toBeGreaterThan(1.1);
});

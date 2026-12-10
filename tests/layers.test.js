import { test, expect } from 'vitest';
import { LAYERS, visibleSize, planeSize } from '../src/hero/layers.js';

test('layers ordered back to front', () => {
  expect(LAYERS.map(l => l.name)).toEqual(['sky', 'mist', 'sun', 'title', 'trees', 'portrait', 'branches']);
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

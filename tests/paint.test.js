import { test, expect } from 'vitest';
import { mapleLeafOutline, rng } from '../src/hero/paint.js';

const dist = ([x, y]) => Math.hypot(x, y);

test('maple leaf has 7 pointed lobes with deep notches, not a star', () => {
  const pts = mapleLeafOutline(1);
  const r = pts.map(dist);
  // lobe tips = radius maxima within a ±12-point window (serration teeth are local bumps only)
  const at = i => r[(i + r.length) % r.length];
  const tips = r.filter((v, i) => v > 0.38 && [...Array(25)].every((_, k) => v >= at(i + k - 12)));
  expect(tips.length).toBe(7);
  expect(Math.max(...r)).toBeCloseTo(1, 1);
  expect(Math.min(...r)).toBeLessThan(0.2); // deep notches between lobes
  // lobes have width: many outline points per lobe (serrated edges), unlike a 14-point star
  expect(pts.length).toBeGreaterThan(100);
});

test('maple leaf is left-right symmetric', () => {
  const pts = mapleLeafOutline(1);
  const xs = pts.map(p => p[0]);
  expect(Math.max(...xs)).toBeCloseTo(-Math.min(...xs), 2);
});

test('seeded rng is deterministic', () => {
  const a = rng(7), b = rng(7);
  expect([a(), a(), a()]).toEqual([b(), b(), b()]);
});

import { test, expect } from 'vitest';
import { stepLeaf, leafCount } from '../src/hero/leaves.js';

test('leaf falls and spins', () => {
  const l = stepLeaf({ x: 0, y: 0, z: -5, vy: 1, spin: 1, rot: 0 }, 0.5, { top: 20, bottom: -20 });
  expect(l.y).toBeCloseTo(-0.5);
  expect(l.rot).toBeCloseTo(0.5);
});

test('leaf below bottom respawns at top', () => {
  const l = stepLeaf({ x: 0, y: -100, z: -5, vy: 1, spin: 1, rot: 0 }, 1, { top: 20, bottom: -20 });
  expect(l.y).toBe(20);
});

test('fewer leaves on mobile', () => {
  expect(leafCount(true)).toBe(40);
  expect(leafCount(false)).toBe(120);
});

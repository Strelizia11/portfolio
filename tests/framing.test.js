import { test, expect } from 'vitest';
import { frameFor } from '../src/hero/framing.js';
import { visibleSize, planeSize } from '../src/hero/layers.js';

test('landscape framing is the rest frame', () => {
  expect(frameFor(16 / 9)).toEqual({ cameraZ: 10, offsetX: 0, offsetY: 0 });
});

test('portrait framing moves camera closer', () => {
  expect(frameFor(375 / 812).cameraZ).toBeLessThan(frameFor(16 / 9).cameraZ);
});

test('portrait at max tilt still covered', () => {
  const a = 375 / 812, f = frameFor(a);
  const v = visibleSize(-2, f.cameraZ, 36, a), p = planeSize(-2, f.cameraZ, 36, a);
  expect(p.w - v.w).toBeGreaterThan(0);
  expect(p.h - v.h).toBeGreaterThan(0);
});

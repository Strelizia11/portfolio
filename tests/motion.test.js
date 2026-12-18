import { test, expect } from 'vitest';
import { cameraZAt, overlayAt, tiltFrom, tiltFromGyro } from '../src/hero/motion.js';

test('camera z follows progress, clamped', () => {
  expect(cameraZAt(0, 10)).toBe(10);
  expect(cameraZAt(1, 10)).toBe(-3);
  expect(cameraZAt(2, 10)).toBe(-3);
  expect(cameraZAt(-1, 10)).toBe(10);
  expect(cameraZAt(0.5, 10)).toBeLessThan(10);
  expect(cameraZAt(0.5, 10)).toBeGreaterThan(-3);
});

test('overlay fades out by 0.4', () => {
  expect(overlayAt(0)).toEqual({ opacity: 1, blurPx: 0 });
  expect(overlayAt(0.4).opacity).toBe(0);
  expect(overlayAt(0.4).blurPx).toBe(8);
  expect(overlayAt(0.2).opacity).toBeCloseTo(0.5);
  expect(overlayAt(1).opacity).toBe(0);
});

test('tilt is zero at centre and max at edges', () => {
  const c = tiltFrom(50, 50, 100, 100);
  expect(Math.abs(c.x)).toBe(0);
  expect(Math.abs(c.y)).toBe(0);
  expect(Math.abs(tiltFrom(100, 50, 100, 100).y)).toBeCloseTo(0.04);
  expect(Math.abs(tiltFrom(50, 0, 100, 100).x)).toBeCloseTo(0.04);
});

test('pose follows scroll keys, eased and clamped', async () => {
  const { poseAt } = await import('../src/hero/motion.js');
  const keys = [{ at: 100, pos: [0, 0, 0], look: [0, 0, -1] }, { at: 200, pos: [10, 0, 0], look: [10, 0, -1] }, { at: 200, pos: [5, 5, 5], look: [0, 0, 0] }];
  expect(poseAt(0, keys).pos).toEqual([0, 0, 0]);
  expect(poseAt(150, keys).pos[0]).toBeCloseTo(5);
  expect(poseAt(125, keys).pos[0]).toBeLessThan(2.5); // eased start
  expect(poseAt(999, keys).pos).toEqual([5, 5, 5]); // zero-length segment: lands on the last key
});

test('gyro tilt matches mouse directions, relative to the rest angle, clamped', () => {
  expect(tiltFromGyro(40, 0, 40)).toEqual({ x: 0, y: -0 });
  expect(tiltFromGyro(60, 0, 40).x).toBeCloseTo(tiltFrom(50, 100, 100, 100).x); // leaning forward = pointer at the bottom
  expect(tiltFromGyro(40, 20, 40).y).toBeCloseTo(tiltFrom(100, 50, 100, 100).y); // tilting right = pointer at the right
  expect(tiltFromGyro(40, 90, 40).y).toBeCloseTo(-0.04); // clamped
});

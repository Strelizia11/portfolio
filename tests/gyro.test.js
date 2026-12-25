import { Euler, Quaternion, Vector3, Matrix4 } from 'three';
import { test, expect, describe, afterEach, vi } from 'vitest';
import { createEyeTracker, followViewer } from '../src/hero/gyro.js';

const RAD = Math.PI / 180;

// What the sensor reports for a real pose: the W3C angles (intrinsic Z-X'-Y'', beta -180..180,
// gamma -90..90) of `rest` turned by `deg` about one of the phone's own axes.
function reading(rest, axis = [0, 0, 1], deg = 0) {
  const q = rest.clone().multiply(new Quaternion().setFromAxisAngle(new Vector3(...axis), deg * RAD));
  const m = new Matrix4().makeRotationFromQuaternion(q).elements; // column-major
  // Exactly upright, alpha and gamma turn about the same axis: the turn is reported as alpha alone.
  if (Math.hypot(m[4], m[5]) < 1e-9) return { alpha: (Math.atan2(m[1], m[0]) / RAD + 360) % 360, beta: Math.sign(m[6]) * 90, gamma: 0 };
  const s = Math.sign(m[10]) || 1;
  return {
    alpha: ((Math.atan2(-m[4] * s, m[5] * s) / RAD) + 360) % 360,
    beta: Math.atan2(m[6], s * Math.hypot(m[4], m[5])) / RAD,
    gamma: Math.atan2(-m[2] * s, m[10] * s) / RAD,
  };
}
const held = (pitch, heading = 0) => new Quaternion().setFromEuler(new Euler(pitch * RAD, 0, heading * RAD, 'ZXY'));
const UP = [0, 1, 0], RIGHT = [1, 0, 0]; // the phone's own long and short axes

describe('eye tracker', () => {
  test('however the phone is held at first, the viewer is straight in front', () => {
    for (const pitch of [0, 35, 60, 90, 120]) {
      const e = createEyeTracker()(reading(held(pitch, 200)), 0);
      expect(e.x).toBeCloseTo(0);
      expect(e.y).toBeCloseTo(0);
    }
  });

  test('turning the right edge away leaves the viewer looking in from the left', () => {
    const track = createEyeTracker();
    track(reading(held(45)), 0);
    const e = track(reading(held(45), UP, 20), 16);
    expect(e.x).toBeCloseTo(-0.845, 1); // tanh(sin 20° / sin 16°)
    expect(e.y).toBeCloseTo(0);
  });

  test('tipping the top edge toward the viewer leaves them looking in from above', () => {
    const track = createEyeTracker();
    track(reading(held(45)), 0);
    const e = track(reading(held(45), RIGHT, 20), 16);
    expect(e.x).toBeCloseTo(0);
    expect(e.y).toBeCloseTo(0.845, 1);
  });

  // The screen still faces the viewer, but near upright this alone swings gamma to its limit.
  test('rolling the phone in its own plane changes nothing', () => {
    for (const pitch of [45, 80, 88]) {
      const track = createEyeTracker();
      track(reading(held(pitch, 30)), 0);
      const e = track(reading(held(pitch, 30), [0, 0, 1], 10), 16);
      expect(e.x, `pitch ${pitch}`).toBeCloseTo(0);
      expect(e.y, `pitch ${pitch}`).toBeCloseTo(0);
    }
  });

  test('a phone held upright, or leaned past it, behaves the same', () => {
    for (const pitch of [80, 90, 100, 130]) {
      const track = createEyeTracker();
      track(reading(held(pitch, 30)), 0);
      expect(track(reading(held(pitch, 30), UP, 10), 16).x, `pitch ${pitch}`).toBeCloseTo(-0.558, 1);
      expect(track(reading(held(pitch, 30), UP, -10), 32).x, `pitch ${pitch}`).toBeCloseTo(0.558, 1);
      expect(track(reading(held(pitch, 30), RIGHT, 10), 48).y, `pitch ${pitch}`).toBeCloseTo(0.558, 1);
    }
  });

  test('in landscape, left and right are the screen\'s, not the phone\'s', () => {
    // Turned a quarter anticlockwise (angle 90) the phone's right edge is the top of the screen.
    const track = createEyeTracker();
    track(reading(held(45)), 0, 90);
    const e = track(reading(held(45), RIGHT, 20), 16, 90);
    expect(e.x).toBeCloseTo(-0.845, 1);
    expect(e.y).toBeCloseTo(0);
  });

  test('a tilt that is held stays for a while, then becomes the new straight-on', () => {
    const track = createEyeTracker(), tilted = reading(held(45), UP, 15);
    track(reading(held(45)), 0);
    let e;
    for (let t = 16; t <= 1500; t += 16) e = track(tilted, t);
    expect(e.x).toBeLessThan(-0.55); // 1.5 s on, the view is still clearly from the side
    for (let t = 1516; t <= 40000; t += 16) e = track(tilted, t);
    expect(Math.abs(e.x)).toBeLessThan(0.05);
  });

  test('a look around the side and back ends where it began', () => {
    const track = createEyeTracker();
    track(reading(held(45)), 0);
    for (let t = 16; t <= 2000; t += 16) track(reading(held(45), UP, 20), t);
    expect(Math.abs(track(reading(held(45)), 2016).x)).toBeLessThan(0.2);
  });

  test('lying down with the phone recovers instead of sticking at the edge', () => {
    const track = createEyeTracker();
    track(reading(held(45)), 0);
    let e;
    for (let t = 16; t <= 25000; t += 16) e = track(reading(held(170)), t);
    expect(Math.abs(e.y)).toBeLessThan(0.35);
  });

  test('works without a compass heading', () => {
    const track = createEyeTracker();
    track({ alpha: null, beta: 40, gamma: 0 }, 0);
    expect(track({ alpha: null, beta: 40, gamma: 20 }, 16).x).toBeLessThan(-0.7);
  });

  test('starts afresh after a break, such as another tab', () => {
    const track = createEyeTracker();
    track(reading(held(20)), 0);
    expect(track(reading(held(70)), 5000).y).toBeCloseTo(0);
  });
});

describe('following the viewer', () => {
  const tilt = gamma => dispatchEvent(Object.assign(new Event('deviceorientation'), { alpha: 0, beta: 45, gamma }));
  const touch = (type, x, y) => dispatchEvent(Object.assign(new Event(type), { changedTouches: [{ clientX: x, clientY: y }] }));
  const tap = () => { touch('touchstart', 50, 50); touch('touchend', 52, 51); };
  const swipe = () => { touch('touchstart', 50, 400); touch('touchend', 60, 120); };
  const settle = () => new Promise(r => setTimeout(r));
  let eyes, stop;
  const start = (fine = false) => {
    vi.stubGlobal('matchMedia', q => ({ matches: q === '(pointer: fine)' ? fine : false }));
    eyes = [];
    stop = followViewer((x, y) => eyes.push([x, y]));
  };
  afterEach(() => { stop?.(); vi.unstubAllGlobals(); });

  test('mouse: the view turns toward the pointer on both axes, and centres when it leaves', () => {
    start(true);
    const move = (x, y) => dispatchEvent(Object.assign(new Event('pointermove'), { pointerType: 'mouse', clientX: x, clientY: y }));
    move(innerWidth, innerHeight); // bottom right: seen from the top left
    expect(eyes.at(-1)).toEqual([-1, 1]);
    move(innerWidth / 2, innerHeight / 2);
    expect(eyes.at(-1).map(Math.abs)).toEqual([0, 0]);
    move(0, 0);
    expect(eyes.at(-1)).toEqual([1, -1]);
    document.documentElement.dispatchEvent(new Event('pointerleave'));
    expect(eyes.at(-1)).toEqual([0, 0]);
  });

  test('phone: tilting moves the viewer', () => {
    vi.stubGlobal('DeviceOrientationEvent', class {});
    start();
    tilt(0); tilt(15);
    expect(eyes.at(-1)[0]).toBeLessThan(-0.5);
  });

  test('ignores readings with no angles (phones without the sensor send one)', () => {
    vi.stubGlobal('DeviceOrientationEvent', class {});
    start();
    tilt(null);
    expect(eyes).toEqual([]);
  });

  test('asks for the sensor on a tap, not when a swipe ends', () => {
    const ask = vi.fn(() => Promise.resolve('granted'));
    vi.stubGlobal('DeviceOrientationEvent', class { static requestPermission = ask; });
    start();
    swipe();
    expect(ask).not.toHaveBeenCalled();
    tap();
    expect(ask).toHaveBeenCalledTimes(1);
  });

  test('asks again after the browser turned the request down, and stops once it is answered', async () => {
    const ask = vi.fn(() => Promise.resolve('denied')).mockImplementationOnce(() => Promise.reject(new Error('needs a gesture')));
    vi.stubGlobal('DeviceOrientationEvent', class { static requestPermission = ask; });
    start();
    tap(); await settle();
    tap(); await settle();
    expect(ask).toHaveBeenCalledTimes(2);
    tap(); await settle();
    expect(ask).toHaveBeenCalledTimes(2);
  });

  test('never asks where readings already arrive', () => {
    const ask = vi.fn(() => Promise.resolve('granted'));
    vi.stubGlobal('DeviceOrientationEvent', class { static requestPermission = ask; });
    start();
    tilt(0);
    tap();
    expect(ask).not.toHaveBeenCalled();
  });
});

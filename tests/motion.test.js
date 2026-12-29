import { PerspectiveCamera, Vector3 } from 'three';
import { test, expect } from 'vitest';
import { cameraRig, cameraZAt, END_Z, overlayAt, poseAt, storyAt, tourKeys, viewAt } from '../src/hero/motion.js';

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

test('pose follows scroll keys, eased and clamped', () => {
  const keys = [{ at: 100, pos: [0, 0, 0], look: [0, 0, -1] }, { at: 200, pos: [10, 0, 0], look: [10, 0, -1] }, { at: 200, pos: [5, 5, 5], look: [0, 0, 0] }];
  expect(poseAt(0, keys).pos).toEqual([0, 0, 0]);
  expect(poseAt(150, keys).pos[0]).toBeCloseTo(5);
  expect(poseAt(125, keys).pos[0]).toBeLessThan(2.5); // eased start
  expect(poseAt(999, keys).pos).toEqual([5, 5, 5]); // zero-length segment: lands on the last key
});

test('hero text stays sharp until the page has really moved', () => {
  expect(overlayAt(0.05)).toEqual({ opacity: 1, blurPx: 0 });
});

// Where a point straight ahead at depth z lands on screen (-1..1 = left..right, bottom..top) once
// the camera has settled for a viewer at `eye`.
const PHONE = { aspect: 408 / 838, restZ: 8.97 }, DESKTOP = { aspect: 1.6, restZ: 10 };
function onScreen(z, eye = {}, { aspect, ...state } = PHONE) {
  const camera = new PerspectiveCamera(36, aspect, 0.1, 200);
  cameraRig().update(10, { progress: 0, eyeX: eye.x ?? 0, eyeY: eye.y ?? 0, ...state }, camera);
  camera.updateMatrixWorld();
  return new Vector3(0, 0, z).project(camera);
}
const SKY = -40, TITLE = -14, PORTRAIT = -7;

test('straight on, everything is centred', () => {
  for (const z of [SKY, TITLE, PORTRAIT]) {
    expect(onScreen(z).x).toBeCloseTo(0);
    expect(onScreen(z).y).toBeCloseTo(0);
  }
});

test('like a window: as the viewer moves, far scenery goes with them and the portrait goes against', () => {
  for (const view of [PHONE, DESKTOP]) for (const axis of ['x', 'y']) {
    expect(onScreen(SKY, { [axis]: 1 }, view)[axis]).toBeGreaterThan(0.05);
    expect(onScreen(PORTRAIT, { [axis]: 1 }, view)[axis]).toBeLessThan(-0.01);
    expect(onScreen(SKY, { [axis]: -1 }, view)[axis]).toBeLessThan(-0.05);
  }
});

test('the layers of the hero move apart by a visible amount on a phone', () => {
  const px = z => onScreen(z, { x: 1 }).x * 204; // half of a 408 px wide screen
  expect(px(SKY) - px(PORTRAIT)).toBeGreaterThan(30);
});

test('the name hardly moves, so its first and last letters stay on screen', () => {
  expect(Math.abs(onScreen(TITLE, { x: 1 }).x) * 204).toBeLessThan(10);
});

test('the view keeps following the viewer once the camera is walking the set', () => {
  const keys = [{ at: 0, pos: [0, 0, -3], look: [0, 0, -20] }, { at: 100, pos: [-0.1, -0.8, -7], look: [-1.9, -0.6, -17] }];
  const tour = eye => onScreen(-30, eye, { ...PHONE, progress: 1, scrollY: 100, keys });
  expect(tour({ x: 1 }).x - tour().x).toBeGreaterThan(0.05);
});

test('the camera reaches the viewer\'s side in the same time at any frame rate', () => {
  const after = (fps, seconds) => {
    const camera = new PerspectiveCamera(36, 1, 0.1, 200), rig = cameraRig(), state = { progress: 0, restZ: 10, eyeX: 0, eyeY: 0 };
    rig.update(1 / fps, state, camera);
    state.eyeX = 1;
    for (let i = 0; i < seconds * fps; i++) rig.update(1 / fps, state, camera);
    return camera.position.x;
  };
  expect(after(30, 0.2)).toBeGreaterThan(0.1);
  expect(after(30, 0.2)).toBeCloseTo(after(120, 0.2), 2);
});

// A page as measured in px: the hero's stretch ends at 1200, the last scroll position is 9000.
const PAGE = { heroEnd: 1200, view: 800, max: 9000, work: 2000, about: 5000, contact: 8600 };

test('the hero plays out over its own stretch of the page, then holds', () => {
  expect(storyAt(-50, PAGE).progress).toBe(0); // overscroll bounce
  expect(storyAt(600, PAGE).progress).toBe(0.5);
  expect(storyAt(1200, PAGE).progress).toBe(1);
  expect(storyAt(5000, PAGE).progress).toBe(1);
});

test('portrait and name are untouched at first and fully burnt before the hero ends', () => {
  expect(storyAt(300, PAGE).burn).toBe(0);
  expect(storyAt(600, PAGE).burn).toBeGreaterThan(0.3);
  expect(storyAt(950, PAGE).burn).toBeCloseTo(1.05);
});

test('the scene darkens behind the sections, never during the hero', () => {
  expect(storyAt(1200, PAGE).scrim).toBe(0);
  expect(storyAt(1440, PAGE).scrim).toBeCloseTo(0.5);
  expect(storyAt(2000, PAGE).scrim).toBe(1);
});

test('the contact portrait is complete when Contact is up, even where the page ends early', () => {
  expect(storyAt(7000, PAGE).contact).toBe(1.05); // not there yet
  expect(storyAt(8440, PAGE).contact).toBeCloseTo(0);
  const short = { ...PAGE, max: 8000 }; // Contact fits in the last screen: its top never gets near the top
  expect(storyAt(8000, short).contact).toBeCloseTo(0);
});

test('camera stops are in scroll order and end where the page does, on tall and short pages', () => {
  for (const page of [PAGE, { ...PAGE, max: 4500 }]) {
    const at = tourKeys(page).map(k => k.at);
    expect(at).toEqual([...at].sort((a, b) => a - b));
    expect(at[0]).toBe(page.heroEnd);
    expect(at.at(-1)).toBe(page.max);
  }
});

test('the walk starts exactly where the hero leaves the camera', () => {
  expect(tourKeys(PAGE)[0].pos).toEqual([0, 0, cameraZAt(1, 10)]);
});

// With animations off the hero's stretch is shorter: there is no journey to scroll through.
const STILL = { heroEnd: 600, view: 800, max: 9200, work: 1400, about: 4400, contact: 8800 };
const viewsAt = (page, ...ys) => ys.map(y => viewAt(y, page));

test('with animations off a little scrolling is enough to go from the hero to the set', () => {
  expect(viewsAt(STILL, -50, 0, 100, 200)).toEqual([0, 0, 0, 1]);
});

test('each section then has one view, from when the section has come up a third of the screen', () => {
  const risen = 800 * 0.7; // px from the top of the screen
  expect(viewsAt(STILL, 1400 - risen - 1, 1400 - risen, 4400 - risen - 1, 4400 - risen, 8800 - risen - 1, 8800 - risen, 9200)).toEqual([1, 2, 2, 3, 3, 4, 4]);
});

test('a last section too short to come up that far still gets its view', () => {
  expect(viewAt(8100, { ...STILL, max: 8100 })).toBe(4);
});

test('those views are finished pictures: nothing half burnt, half dark or on the way', () => {
  const keys = tourKeys(STILL), stories = keys.map(k => storyAt(k.at, STILL));
  expect(storyAt(0, STILL)).toEqual({ progress: 0, burn: 0, scrim: 0, contact: 1.05 }); // the hero, whole
  expect(stories.map(s => s.progress)).toEqual([1, 1, 1, 1]);
  expect(stories.map(s => s.burn)).toEqual([1.05, 1.05, 1.05, 1.05]);
  expect(stories.map(s => s.scrim)).toEqual([0, 1, 1, 1]); // the first view of the set is undimmed
  expect(stories.map(s => s.contact)).toEqual([1.05, 1.05, 1.05, 0]); // the portrait only in Contact
  for (const { at, pos, look } of keys) expect(poseAt(at, keys)).toEqual({ pos, look });
});

test('with animations off the camera is simply in its place, without travelling there', () => {
  const camera = new PerspectiveCamera(36, 1, 0.1, 200), rig = cameraRig({ still: true }), at = { restZ: 10, eyeX: 0, eyeY: 0 };
  rig.update(0.016, { ...at, progress: 0 }, camera);
  expect(camera.position.z).toBeCloseTo(10);
  rig.update(0.016, { ...at, progress: 1 }, camera);
  expect(camera.position.z).toBeCloseTo(END_Z);
});

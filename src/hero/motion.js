import { Vector3 } from 'three';
const clamp01 = p => Math.min(1, Math.max(0, p));
export const smooth = (a, b, x) => { const t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const END_Z = -3; // just past the front branches layer

export function cameraZAt(progress, startZ) {
  const p = clamp01(progress);
  const e = p * p * (3 - 2 * p); // smoothstep: gentle start and settle
  return startZ + (END_Z - startZ) * e;
}

// Hero text: sharp and still for the first bit of scrolling, then it blurs away.
export function overlayAt(progress) {
  const t = clamp01((progress - 0.08) / 0.24);
  return { opacity: 1 - t, blurPx: 8 * t };
}

// What a scroll position means for the scene. `page` is measured in px: where the hero's stretch
// ends (`heroEnd`), the screen height (`view`), the last scroll position (`max`) and section tops.
export function storyAt(y, page) {
  const progress = clamp01(y / page.heroEnd);
  return {
    progress,
    burn: 1.05 * smooth(0.3, 0.75, progress), // hero portrait, name and sun: 0 is whole, 1.05 is gone
    scrim: clamp01((y - page.heroEnd) / (page.view * 0.6)), // darkens the scene behind the sections
    contact: 1.05 * (1 - smooth(page.contact - page.view * 0.9, Math.min(page.max, page.contact - page.view * 0.2), y)), // Contact's portrait burns back in
  };
}

// Past the hero the camera walks the set: one pose per section, eased in between by poseAt.
export function tourKeys({ heroEnd, view, max, work, about }) {
  const cap = y => Math.min(y, max);
  return [
    { at: heroEnd, pos: [0, 0, END_Z], look: [0, 0, END_Z - 17] }, // where the hero dolly stops
    { at: cap(work), pos: [-0.1, -0.8, -7], look: [-1.9, -0.6, -17] }, // inside the torii run
    { at: cap(about - view * 0.25), pos: [-0.4, -0.6, -10.6], look: [2, -1.5, -16.5] }, // pond and pagoda, right
    { at: max, pos: [-5.6, -0.35, -11.6], look: [-5, -0.4, -20] }, // temple against the sun, right
  ];
}

// For visitors who asked for less motion the camera does not travel: there is one still view of the
// hero (0) and one for each stop in tourKeys (1 and up). Gives the number of the one to show.
export function viewAt(y, { heroEnd, view, max, work, about, contact }) {
  const comesUp = top => Math.min(max, top - view * 0.7);
  return [heroEnd / 3, comesUp(work), comesUp(about), comesUp(contact)].filter(from => y >= from).length;
}

// Camera pose along the page: `keys` are { at: scrollY, pos: [x,y,z], look: [x,y,z] }, in scroll
// order. The camera eases out of one key and settles into the next.
export function poseAt(y, keys) {
  let i = 0;
  while (i < keys.length - 1 && y >= keys[i + 1].at) i++;
  const a = keys[i], b = keys[i + 1];
  if (!b || b.at <= a.at) return { pos: a.pos, look: a.look };
  const t = clamp01((y - a.at) / (b.at - a.at)), e = t * t * (3 - 2 * t);
  const mix = (u, v) => u.map((n, k) => n + (v[k] - n) * e);
  return { pos: mix(a.pos, b.pos), look: mix(a.look, b.look) };
}

// Draws the scene as seen through the screen like a window, by a viewer at ex, ey (-1..1, see
// gyro.js): the camera steps aside with them and its view is skewed back, so things at `focus`
// distance keep their place on screen, farther ones move with the viewer and nearer ones against.
function lookThrough(camera, ex, ey) {
  const P = camera.projectionMatrix.elements;
  const focus = Math.max(6, camera.position.z + 10.5); // in the hero: between the portrait and the name
  const reach = Math.min(0.055, 0.25 / P[0]); // P[0] is large on narrow screens, which show the same step as a bigger jump
  camera.translateX(ex * reach * focus);
  camera.translateY(ey * reach * focus);
  P[8] = -P[0] * ex * reach;
  P[9] = -P[5] * ey * reach;
  camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
}

// Scene hook: eases the camera toward the scroll position and the viewer. Inside the hero it
// dollies straight in; past it (state.keys, state.scrollY) it walks the 3D set. `still`: no easing.
export function cameraRig({ still = false } = {}) {
  let snap = true, ex = 0, ey = 0;
  const pos = new Vector3(), look = new Vector3(), tp = new Vector3(), tl = new Vector3();
  return {
    resize() { snap = true; },
    update(dt, state, camera) {
      const k = state.keys;
      if (k && state.scrollY > k[0].at) {
        const p = poseAt(state.scrollY, k);
        tp.fromArray(p.pos); tl.fromArray(p.look);
      } else {
        const z = cameraZAt(state.progress, state.restZ + (state.intro ?? 0));
        tp.set(0, 0, z); tl.set(0, 0, END_Z - 17); // same heading as the first tour key
      }
      const ease = rate => (snap || still ? 1 : 1 - Math.exp(-dt * rate)); // the same speed at any frame rate
      pos.lerp(tp, ease(6)); look.lerp(tl, ease(6));
      ex += (state.eyeX - ex) * ease(8);
      ey += (state.eyeY - ey) * ease(8);
      snap = false;
      camera.position.copy(pos);
      camera.lookAt(look);
      lookThrough(camera, ex, ey);
    },
  };
}

import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { MAPLE, rng, leafSprite } from './paint.js';
import { inkIn } from './burn.js';
import { smooth } from './motion.js';

// The shrine valley under the painted sky, drawn in the painting's own language: charcoal
// boulders, black-branched maples in red leaf clusters, a pale river winding out of the
// painting into a pond, cream mist pooling low. The camera walks a stone path through
// torii gates, past lanterns, to a temple on steps (where the hero's red sun stood; the sun
// burns away with the portrait before the set appears). Repeated shapes are instanced or merged per material: ~30 draw calls.
export const GROUND = -2.2;
export const pathAt = t => ({ x: 0.6 - 3.2 * t, z: -4 - 12.5 * t });
const PATH_YAW = Math.atan2(3.2, 12.5); // path heads toward -z, drifting left
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

// Geometry helpers: build at the origin, then rotate and move into place.
const at = (g, x = 0, y = 0, z = 0, ry = 0, rz = 0) => g.rotateZ(rz).rotateY(ry).translate(x, y, z);
const box = (w, h, d, x, y, z, ry, rz) => at(new THREE.BoxGeometry(w, h, d), x, y, z, ry, rz);
const cyl = (rt, rb, h, x, y, z, seg = 16) => at(new THREE.CylinderGeometry(rt, rb, h, seg), x, y, z);
// A long beam whose ends sweep up (kasagi, bridge deck): y += lift * |x / half|^pow.
function beam(w, h, d, lift, pow = 2.2, segs = 24) {
  const g = new THREE.BoxGeometry(w, h, d, segs, 1, 1), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) p.setY(i, p.getY(i) + lift * Math.abs(p.getX(i) / (w / 2)) ** pow);
  g.computeVertexNormals();
  return g;
}
// Japanese roof: concave slopes, corners that lift at the eaves, optional ridge (irimoya-ish).
function roofGeo(half, h, depth = 0.75, ridge = 0, lift = 0.3) {
  const g = new THREE.PlaneGeometry(2, 2, 20, 20), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const u = p.getX(i), v = p.getY(i);
    const d = Math.max(Math.max(Math.abs(u) - ridge, 0) / (1 - ridge), Math.abs(v)), corner = Math.min(Math.abs(u), Math.abs(v));
    p.setXYZ(i, u * half, h * (1 - d) ** 1.8 + lift * h * corner ** 2 * d ** 6, v * half * depth);
  }
  g.computeVertexNormals();
  return g;
}
// Smooth, lumpy blob for boulders and the dark core of leaf clusters.
function lumpy(detail, amount, seed) {
  let g = new THREE.IcosahedronGeometry(1, detail);
  g.deleteAttribute('normal'); g.deleteAttribute('uv');
  g = mergeVertices(g); // shared vertices, so normals come out smooth
  const p = g.attributes.position, a = seed * 1.7, b = seed * 2.3;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const n = 1 + amount * (Math.sin(3.1 * x + a) * Math.sin(2.7 * y + b) + 0.5 * Math.sin(5.3 * z + a + b));
    p.setXYZ(i, x * n, y * n, z * n);
  }
  g.computeVertexNormals();
  return g;
}

function torii() {
  const pillars = [-0.95, 0.95];
  return {
    red: mergeGeometries([
      ...pillars.map(x => cyl(0.085, 0.115, 2.3, x, 1.15, 0)),
      at(beam(2.7, 0.13, 0.2, 0.06), 0, 2.22, 0), // shimaki
      box(2.4, 0.11, 0.11, 0, 1.8, 0), // nuki tie beam
      box(0.12, 0.38, 0.1, 0, 2.0, 0),
    ]),
    black: mergeGeometries([
      at(beam(3.1, 0.12, 0.3, 0.16), 0, 2.35, 0), // kasagi, ends swept up
      ...pillars.map(x => cyl(0.13, 0.13, 0.22, x, 0.11, 0)),
      box(0.26, 0.34, 0.04, 0, 2.0, 0.07), // gakuzuka name plaque
    ]),
  };
}

// Sacred rope with paper streamers, hung on the first gate.
function shimenawa() {
  const rope = new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(V(-0.86, 1.68, 0.09), V(0, 1.42, 0.09), V(0.86, 1.68, 0.09)), 24, 0.035, 8);
  const shide = [-0.45, 0, 0.45].map(x => at(new THREE.PlaneGeometry(0.07, 0.22), x, 1.42 - 0.13 + Math.abs(x) * 0.25, 0.12));
  return { rope, shide: mergeGeometries(shide) };
}

// Radius of a hexagon (corners at multiples of 60°) at angle a, as a fraction of the corner radius.
const hexR = a => Math.cos(Math.PI / 6) / Math.cos((((a % (Math.PI / 3)) + Math.PI / 3) % (Math.PI / 3)) - Math.PI / 6);
// Flat-sided hex prism, corners lined up with hexR (carved stone reads faceted, not smooth).
const hexPrism = (r0, r1, h, y) => { const g = new THREE.CylinderGeometry(r0, r1, h, 6).rotateY(Math.PI / 6).translate(0, y, 0).toNonIndexed(); g.computeVertexNormals(); return g; };
// Hex roof: concave slopes, corners curling up at the eaves (warabite).
function hexRoof(R, rTop, h, curl) {
  const g = new THREE.CylinderGeometry(1, 1, 1, 36, 8, true), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const t = p.getY(i) + 0.5, a = (Math.atan2(p.getZ(i), p.getX(i)) + Math.PI * 2) % (Math.PI * 2);
    const r = (R + (rTop - R) * t) * hexR(a), c = ((Math.cos(6 * a) + 1) / 2) ** 6;
    p.setXYZ(i, Math.cos(a) * r, h * t ** 1.6 + curl * c * (1 - t) ** 5, Math.sin(a) * r);
  }
  g.computeVertexNormals();
  return g.toNonIndexed();
}
// Ring of lotus petals around the lantern's base and platform.
const petals = (n, radius, y, size) => Array.from({ length: n }, (_, k) => {
  const a = (k / n) * Math.PI * 2;
  return new THREE.SphereGeometry(size, 8, 6).scale(0.7, 0.45, 1.3).rotateY(-a + Math.PI / 2).translate(Math.cos(a) * radius, y, Math.sin(a) * radius).toNonIndexed();
});

// Kasuga-style stone lantern (tōrō), about 1.3 tall: stepped hex base with carved panels and lotus
// petals, banded column, panelled platform, firebox with three open sides and three stone panels
// pierced by a sun and a crescent moon, curled hex roof with corner ribs and fern-curl tips, jewel finial.
function lantern() {
  const ring = (r, y, t = 0.012) => new THREE.TorusGeometry(r, t, 6, 20).rotateX(Math.PI / 2).translate(0, y, 0).toNonIndexed();
  const corner = k => k * Math.PI / 3, face = k => k * Math.PI / 3 + Math.PI / 6;
  // a slab on hex face k, at distance d from the centre, facing out
  const onFace = (k, w, h, t, d, y) => { const f = face(k); return box(w, h, t, Math.cos(f) * d, y, Math.sin(f) * d, Math.PI / 2 - f).toNonIndexed(); };
  const posts = Array.from({ length: 6 }, (_, k) => cyl(0.017, 0.017, 0.22, Math.cos(corner(k)) * 0.155, 0.815, Math.sin(corner(k)) * 0.155, 6).toNonIndexed());
  const koza = [0, 1, 2, 3, 4, 5].flatMap(k => [onFace(k, 0.12, 0.04, 0.012, 0.243, 0.04), onFace(k, 0.08, 0.035, 0.01, 0.164, 0.64)]); // carved base and platform panels
  const panels = [1, 3, 5].map(k => onFace(k, 0.15, 0.2, 0.018, 0.136, 0.815)); // closed firebox sides
  // roof: a rib down each corner, following hexRoof's corner curve, and a fern curl at each tip
  const ribs = [], tips = [];
  for (let k = 0; k < 6; k++) {
    const a = corner(k), pts = [];
    for (let i = 0; i <= 6; i++) { const t = i / 6, r = 0.34 + (0.07 - 0.34) * t; pts.push(V(Math.cos(a) * r, 0.965 + 0.2 * t ** 1.6 + 0.07 * (1 - t) ** 5 + 0.012, Math.sin(a) * r)); }
    ribs.push(taperTube(new THREE.CatmullRomCurve3(pts), 0.009, 0.005, 12, 5).toNonIndexed());
    tips.push(new THREE.TorusGeometry(0.013, 0.006, 6, 10, Math.PI * 1.4).rotateY(-a).translate(Math.cos(a) * 0.345, 1.045, Math.sin(a) * 0.345).toNonIndexed());
  }
  // light seen through the panels: a sun disc and a crescent moon, just proud of the stone
  const out = (g, k, y) => { const f = face(k); return g.rotateY(Math.PI / 2 - f).translate(Math.cos(f) * 0.147, y, Math.sin(f) * 0.147).toNonIndexed(); };
  const windows = [
    out(new THREE.CircleGeometry(0.042, 18), 1, 0.82), out(new THREE.CircleGeometry(0.042, 18), 5, 0.82),
    out(new THREE.RingGeometry(0.026, 0.045, 18, 1, Math.PI * 0.15, Math.PI * 1.1), 3, 0.82),
  ];
  return {
    stone: mergeGeometries([
      hexPrism(0.27, 0.29, 0.08, 0.04), hexPrism(0.21, 0.24, 0.05, 0.105), ...petals(12, 0.17, 0.14, 0.055),
      cyl(0.062, 0.075, 0.44, 0, 0.36, 0, 12).toNonIndexed(), ring(0.072, 0.3), ring(0.074, 0.37, 0.015), ring(0.074, 0.39, 0.015), ring(0.068, 0.45), // column, fushi bands
      hexPrism(0.15, 0.12, 0.05, 0.565), ...petals(12, 0.14, 0.6, 0.045), hexPrism(0.2, 0.17, 0.08, 0.64), ...koza,
      hexPrism(0.17, 0.17, 0.03, 0.695), ...posts, ...panels, hexPrism(0.18, 0.17, 0.03, 0.94),
      hexPrism(0.3, 0.3, 0.02, 0.965), at(hexRoof(0.34, 0.07, 0.2, 0.07), 0, 0.965, 0), ...ribs, ...tips,
      at(new THREE.SphereGeometry(0.06, 12, 8).scale(1, 0.5, 1), 0, 1.17, 0).toNonIndexed(), // ukebana
      at(new THREE.SphereGeometry(0.048, 12, 8), 0, 1.22, 0).toNonIndexed(), cyl(0.001, 0.03, 0.06, 0, 1.28, 0, 12).toNonIndexed(), // hōju
    ]),
    light: mergeGeometries([hexPrism(0.135, 0.135, 0.2, 0.815), ...windows]),
  };
}

// Box tilted about x (stair handrails).
const tiltedBox = (w, h, d, ax, x, y, z) => new THREE.BoxGeometry(w, h, d).rotateX(ax).translate(x, y, z);

// Komainu guardian on its pedestal, facing +z: a seated lion-dog in stone. The pair differ like
// real ones: the right (x > 0) is "a", mouth open, a paw on a temari ball; the left is "un", closed.
function komainu(x, z) {
  const open = x > 0;
  const ball = (sx, sy, sz, px, py, pz, seg = 14) => new THREE.SphereGeometry(1, seg, Math.round(seg * 0.7)).scale(sx, sy, sz).translate(x + px, py, z + pz);
  const curls = [];
  for (let k = 0; k <= 8; k++) { // mane: a ring of tight curls framing the face
    const t = -1.9 + (k / 8) * 3.8;
    curls.push(ball(0.036, 0.036, 0.036, Math.sin(t) * 0.115, 0.85 + Math.cos(t) * 0.1, 0.05, 8));
  }
  for (const dx of [-0.06, 0, 0.06]) curls.push(ball(0.034, 0.034, 0.03, dx, 0.745, 0.15, 8)); // chest curls
  const paw = open ? 0.535 : 0.465; // the "a" rests its paw up on the ball
  return [
    // pedestal: plinth, body with a raised front panel, moulding, cap and the beast's pad
    box(0.48, 0.08, 0.48, x, 0.04, z), box(0.36, 0.27, 0.36, x, 0.215, z),
    box(0.26, 0.17, 0.02, x, 0.215, z + 0.185), box(0.02, 0.17, 0.26, x - 0.185, 0.215, z), box(0.02, 0.17, 0.26, x + 0.185, 0.215, z),
    box(0.41, 0.035, 0.41, x, 0.37, z), box(0.45, 0.05, 0.45, x, 0.41, z), box(0.32, 0.03, 0.4, x, 0.45, z),
    // body: haunches, hind feet, chest, forelegs, paws
    ...[-0.075, 0.075].flatMap(dx => [ball(0.085, 0.11, 0.13, dx, 0.57, -0.05), ball(0.04, 0.03, 0.065, dx * 1.2, 0.485, 0.07)]),
    ball(0.11, 0.15, 0.11, 0, 0.68, 0.06),
    // forelegs: thick at the shoulder, under the chest, slanting forward to the paws
    at(new THREE.CylinderGeometry(0.045, 0.03, 0.24, 10), x - 0.06, 0.58, z + 0.13),
    at(new THREE.CylinderGeometry(0.045, 0.03, open ? 0.17 : 0.24, 10), x + 0.06, open ? 0.615 : 0.58, z + 0.13),
    ball(0.04, 0.026, 0.05, -0.06, 0.465, 0.17), ball(0.04, 0.026, 0.05, 0.06, paw, 0.17),
    ...(open ? [ball(0.048, 0.048, 0.048, 0.07, 0.485, 0.18)] : []), // temari ball
    // head: skull, brow ridges, bulging eyes, snout and nose, jaw (dropped on the "a"), floppy ears
    ball(0.1, 0.09, 0.09, 0, 0.85, 0.1), ...curls,
    ...[-0.042, 0.042].flatMap(dx => [ball(0.032, 0.013, 0.022, dx, 0.905, 0.17, 8), ball(0.019, 0.019, 0.016, dx, 0.88, 0.178, 8)]),
    ball(0.052, 0.036, 0.05, 0, 0.83, 0.18), ball(0.02, 0.016, 0.016, 0, 0.848, 0.228, 8),
    ball(0.046, 0.02, 0.046, 0, open ? 0.765 : 0.805, open ? 0.175 : 0.17),
    ...[-0.1, 0.1].map(dx => ball(0.028, 0.022, 0.048, dx, 0.875, 0.07, 8)),
    // tail: a flame-like plume of curls up the back
    ball(0.065, 0.05, 0.04, 0, 0.6, -0.19), ball(0.06, 0.06, 0.04, 0, 0.69, -0.21), ball(0.05, 0.05, 0.035, 0, 0.78, -0.18),
    ...[-0.045, 0.045].map(dx => ball(0.03, 0.03, 0.03, dx, 0.72, -0.2, 8)),
  ];
}

// Plaster between dark timber: posts, a head beam and a wooden lower panel.
const wallTexture = () => canvasTexture(256, 128, (g, w, h) => {
  g.fillStyle = '#efe2cc'; g.fillRect(0, 0, w, h);
  g.fillStyle = '#3a2a22';
  g.fillRect(0, h * 0.72, w, h * 0.28); // koshi panel
  g.fillRect(0, h * 0.18, w, h * 0.06); // nageshi beam
  g.fillRect(0, 0, w, h * 0.05);
  for (const x of [0, w / 3, (2 * w) / 3, w]) g.fillRect(x - 6, 0, 12, h);
  g.strokeStyle = 'rgba(0,0,0,.35)'; g.lineWidth = 1;
  for (let x = 4; x < w; x += 10) { g.beginPath(); g.moveTo(x, h * 0.72); g.lineTo(x, h); g.stroke(); } // panel boards
});

function temple() {
  const top = 0.9; // platform height
  const posts = [], bars = [], rails = [], wood = [], gold = [], postXZ = [];
  for (const x of [-1.45, -0.5, 0.5, 1.45]) for (const z of [-0.95, 0.95]) { posts.push(cyl(0.07, 0.07, 1.15, x, top + 0.57, z, 12)); postXZ.push([x, z]); }
  for (let k = -6; k <= 6; k++) bars.push(box(0.025, 0.55, 0.03, k * 0.12, top + 0.45, 0.93)); // shoji lattice over the glow
  for (const sx of [-1.41, 1.41]) for (let k = -3; k <= 3; k++) bars.push(box(0.025, 0.32, 0.025, sx, top + 0.6, k * 0.09)); // side lattice windows
  for (const z of [1.25, -1.25]) rails.push(box(3.6, 0.05, 0.05, 0, top + 0.32, z));
  for (const x of [1.8, -1.8]) rails.push(box(0.05, 0.05, 2.5, x, top + 0.32, 0));
  for (let k = 0; k < 14; k++) { const x = -1.75 + k * 0.27; if (Math.abs(x) > 0.85) rails.push(cyl(0.022, 0.022, 0.32, x, top + 0.16, 1.25, 8)); }
  const slope = Math.atan2(0.75, 1.1);
  for (const x of [-0.95, 0.95]) rails.push(tiltedBox(0.05, 0.05, 1.45, slope, x, 0.92, 1.72), cyl(0.03, 0.03, 0.3, x, 0.3, 2.35, 8)); // stair handrails
  for (const [x, z] of postXZ) wood.push(box(0.2, 0.07, 0.2, x, top + 1.245, z), box(0.32, 0.05, 0.12, x, top + 1.3, z)); // bracket blocks
  wood.push(at(roofGeo(2.05, 0.8, 0.72, 0.35, 0.35), 0, top + 1.13, 0), at(roofGeo(1.25, 0.65, 0.72, 0.3, 0.35), 0, top + 1.91, 0)); // roof undersides: thickness
  for (let k = -11; k <= 11; k++) for (const z of [-1.42, 1.42]) wood.push(box(0.05, 0.05, 0.14, k * 0.12, top + 1.16, z)); // rafter ends
  wood.push(box(3.5, 0.05, 2.5, 0, top + 0.025, 0)); // veranda deck
  for (const x of [-0.3, -0.1, 0.1, 0.3]) { // katsuogi logs on the ridge, gold-capped
    wood.push(at(new THREE.CylinderGeometry(0.035, 0.035, 0.3, 10).rotateX(Math.PI / 2), x, top + 2.71, 0));
    for (const z of [-0.15, 0.15]) gold.push(at(new THREE.CylinderGeometry(0.038, 0.038, 0.025, 10).rotateX(Math.PI / 2), x, top + 2.71, z));
  }
  gold.push(at(new THREE.SphereGeometry(0.09, 16, 12), 0, top + 0.98, 1.12)); // suzu bell
  const rope = new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(V(-1.45, top + 1.02, 1.02), V(0, top + 0.78, 1.12), V(1.45, top + 1.02, 1.02)), 32, 0.055, 8);
  const shide = [-1, -0.5, 0.5, 1].map(x => at(new THREE.PlaneGeometry(0.08, 0.26), x, top + 0.77 + Math.abs(x) * 0.1, 1.12));
  return {
    stone: mergeGeometries([box(4.4, top, 3.2, 0, top / 2, 0), box(4.6, 0.08, 3.4, 0, top, 0), ...stepsGeo(), box(0.14, 1.0, 1.4, 1.0, 0.5, 1.9), box(0.14, 1.0, 1.4, -1.0, 0.5, 1.9), ...komainu(-1.35, 2.6), ...komainu(1.35, 2.6)]),
    red: mergeGeometries([...posts, ...rails, box(3.1, 0.12, 2.1, 0, top + 1.15, 0), box(1.9, 0.1, 1.3, 0, top + 1.95, 0), cyl(0.022, 0.022, 0.72, 0, top + 0.56, 1.14, 8)]),
    wall: mergeGeometries([box(2.8, 1.05, 1.8, 0, top + 0.53, 0), box(1.7, 0.6, 1.1, 0, top + 1.6, 0)]),
    roof: mergeGeometries([
      at(roofGeo(2.05, 0.8, 0.72, 0.35, 0.35), 0, top + 1.2, 0), at(roofGeo(1.25, 0.65, 0.72, 0.3, 0.35), 0, top + 1.98, 0),
      box(1.05, 0.08, 0.1, 0, top + 2.63, 0), box(0.14, 0.2, 0.12, -0.55, top + 2.68, 0), box(0.14, 0.2, 0.12, 0.55, top + 2.68, 0), // ridge cap, onigawara
      ...bars, box(0.5, 0.28, 0.3, 0, top + 0.14, 1.55), // lattice, offering box
    ]),
    darkWood: mergeGeometries(wood),
    gold: mergeGeometries(gold),
    rope, paper: mergeGeometries(shide),
    light: box(1.5, 0.55, 0.02, 0, top + 0.45, 0.91),
    chochin: mergeGeometries([-1.45, 1.45].map(x => at(new THREE.SphereGeometry(0.13, 16, 12).scale(1, 1.4, 1), x, top + 0.82, 1.05))),
  };
  function stepsGeo() { return Array.from({ length: 6 }, (_, i) => box(1.8, 0.15 * (i + 1), 0.22, 0, 0.075 * (i + 1), 2.25 - i * 0.22)); }
}

function pagoda() {
  const tiers = [[1.5, 0.75], [1.2, 0.65], [0.95, 0.55]];
  const red = [], roofs = [], wood = [], gold = [];
  let y = 0.4;
  for (const [w, h] of tiers) {
    const half = w / 2, deck = half + 0.12, rh = w * 0.78;
    red.push(box(w, h, w, 0, y + h / 2, 0));
    wood.push(box(deck * 2, 0.04, deck * 2, 0, y + 0.02, 0)); // balcony floor
    for (const s of [-1, 1]) { // balcony rails
      red.push(box(deck * 2, 0.03, 0.03, 0, y + 0.17, s * deck), box(0.03, 0.03, deck * 2, s * deck, y + 0.17, 0));
      for (const t of [-1, 1]) red.push(cyl(0.015, 0.015, 0.15, s * deck, y + 0.1, t * deck, 6));
    }
    for (let k = 0; k < 4; k++) wood.push(at(box(w * 0.34, h * 0.58, 0.02, 0, y + h * 0.42, half + 0.005), 0, 0, 0, (k * Math.PI) / 2)); // doors on each face
    for (let k = -3; k <= 3; k++) for (let f = 0; f < 4; f++) wood.push(at(box(0.07, 0.06, 0.1, k * (half / 3.5), y + h - 0.07, half + 0.05), 0, 0, 0, (f * Math.PI) / 2)); // bracket row
    roofs.push(at(roofGeo(rh, 0.45, 1, 0, 0.45), 0, y + h - 0.05, 0));
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) gold.push(cyl(0.028, 0.035, 0.07, sx * rh * 0.95, y + h + 0.07, sz * rh * 0.95, 10)); // wind bells at the corners
    y += h + 0.32;
  }
  roofs.push(cyl(0.03, 0.05, 1.1, 0, y + 0.4, 0, 8));
  for (let k = 0; k < 5; k++) roofs.push(at(new THREE.TorusGeometry(0.09 - k * 0.008, 0.018, 6, 16).rotateX(Math.PI / 2), 0, y + 0.15 + k * 0.14, 0)); // sorin rings
  gold.push(at(new THREE.SphereGeometry(0.05, 12, 8), 0, y + 0.98, 0));
  const steps = [0, 1, 2].map(i => box(0.7, 0.13 * (i + 1), 0.18, 0, 0.065 * (i + 1), 1.3 - i * 0.18));
  return { stone: mergeGeometries([box(1.9, 0.4, 1.9, 0, 0.2, 0), ...steps]), red: mergeGeometries(red), roof: mergeGeometries(roofs), darkWood: mergeGeometries(wood), gold: mergeGeometries(gold) };
}

// Arched taiko bridge, deck along x.
function bridge() {
  const posts = [];
  for (let k = -4; k <= 4; k++) { const x = k * 0.27; for (const z of [-0.36, 0.36]) posts.push(cyl(0.025, 0.025, 0.3, x, 0.5 * (1 - (x / 1.25) ** 2) + 0.15, z, 8)); }
  const arch = (w, h, d, y, z) => { const g = beam(w, h, d, -0.5, 2, 32); return at(g, 0, y + 0.5, z); };
  return mergeGeometries([arch(2.5, 0.08, 0.8, 0, 0), arch(2.5, 0.05, 0.05, 0.3, 0.36), arch(2.5, 0.05, 0.05, 0.3, -0.36), ...posts]);
}

// A tube that narrows from r0 to r1 along the curve, with a slightly knobbly bark profile.
function taperTube(curve, r0, r1, segs = 8, radial = 8) {
  const g = new THREE.TubeGeometry(curve, segs, 1, radial), p = g.attributes.position, c = V();
  for (let i = 0; i <= segs; i++) {
    curve.getPointAt(i / segs, c);
    const r = r0 + ((r1 - r0) * i) / segs;
    for (let j = 0; j <= radial; j++) {
      const k = i * (radial + 1) + j, s = r * (1 + 0.08 * Math.sin(j * 2.3 + i * 1.7));
      p.setXYZ(k, c.x + (p.getX(k) - c.x) * s, c.y + (p.getY(k) - c.y) * s, c.z + (p.getZ(k) - c.z) * s);
    }
  }
  return g;
}

// Japanese maple: flared base and surface roots, a trunk that forks four times down to thin
// twigs. `cores` (depth 3) hold the shaded inner leaves, `tips` (twig ends) the leaves.
function mapleTree(R) {
  const parts = [], tips = [], cores = [];
  const grow = (p, dir, len, r, depth) => {
    const end = p.clone().addScaledVector(dir, len);
    const mid = p.clone().addScaledVector(dir, len * 0.5).add(V((R() - 0.5) * 0.35 * len, (R() - 0.5) * 0.1 * len, (R() - 0.5) * 0.35 * len));
    const r1 = r * 0.7;
    parts.push(taperTube(new THREE.QuadraticBezierCurve3(p, mid, end), r, r1, depth < 2 ? 8 : 5, depth < 2 ? 9 : 6));
    parts.push(at(new THREE.SphereGeometry(r1, 7, 5), end.x, end.y, end.z)); // hides the joint
    if (depth === 3) cores.push(end);
    if (depth === 4) { tips.push(end); return; }
    for (let k = 0, n = depth === 0 ? 3 : 2; k < n; k++) {
      const a = (k / n) * Math.PI * 2 + R() * 1.2;
      const d = dir.clone().applyAxisAngle(V(Math.cos(a), 0, Math.sin(a)), 0.5 + R() * 0.5).lerp(V(0, 1, 0), 0.1).normalize();
      grow(end, d, len * (0.64 + R() * 0.12), r1 * 0.95, depth + 1);
    }
  };
  grow(V(), V((R() - 0.5) * 0.35, 1, (R() - 0.5) * 0.35).normalize(), 1.0, 0.15, 0);
  parts.push(cyl(0.13, 0.25, 0.3, 0, 0.15, 0, 10)); // root flare
  for (let k = 0; k < 5; k++) {
    const a = (k / 5) * Math.PI * 2 + R(), out = 0.45 + R() * 0.25;
    parts.push(taperTube(new THREE.QuadraticBezierCurve3(V(0, 0.22, 0), V(Math.cos(a) * out * 0.5, 0.06, Math.sin(a) * out * 0.5), V(Math.cos(a) * out, -0.03, Math.sin(a) * out)), 0.07, 0.015, 6, 6));
  }
  return { geo: mergeGeometries(parts), tips, cores };
}

// The pale river: a ribbon along a curve, widening toward the pond.
function ribbon(points, w0, w1) {
  const c = new THREE.CatmullRomCurve3(points), N = 48, pos = [], idx = [];
  for (let i = 0; i <= N; i++) {
    const t = i / N, p = c.getPoint(t), tan = c.getTangent(t), w = (w0 + (w1 - w0) * t) / 2;
    pos.push(p.x - tan.z * w, 0.025, p.z + tan.x * w, p.x + tan.z * w, 0.025, p.z - tan.x * w);
    if (i) idx.push(2 * i - 2, 2 * i - 1, 2 * i, 2 * i - 1, 2 * i + 1, 2 * i);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return { geo: g, curve: c };
}

function canvasTexture(w, h, paint) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d');
  if (!g) return null;
  paint(g, w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

// Paint near an edge again on the far side, so the texture tiles without seams.
const wrapped = (w, h, x, y, r, draw) => {
  for (const dx of [0, -w, w]) for (const dy of [0, -h, h]) {
    if ((dx && Math.abs(x + dx - w / 2) > w / 2 + r) || (dy && Math.abs(y + dy - h / 2) > h / 2 + r)) continue;
    draw(x + dx, y + dy);
  }
};

// Tileable soil detail (light, so the ground's vertex colours set the hue): mottled earth,
// pebbles with shadows, moss, dry grass strokes and leaf litter.
const soilTexture = (R, size) => canvasTexture(size, size, (g, w, h) => {
  const k = size / 1024;
  g.fillStyle = '#cdbba4'; g.fillRect(0, 0, w, h);
  const blot = (n, rMin, rMax, colors) => { for (let i = 0; i < n; i++) {
    const x = R() * w, y = R() * h, r = (rMin + R() * (rMax - rMin)) * k, col = colors[Math.floor(R() * colors.length)];
    wrapped(w, h, x, y, r, (px, py) => { const b = g.createRadialGradient(px, py, 0, px, py, r); b.addColorStop(0, col); b.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = b; g.fillRect(px - r, py - r, r * 2, r * 2); });
  } };
  blot(160, 30, 110, ['rgba(70,50,38,.22)', 'rgba(230,210,180,.25)', 'rgba(120,90,60,.2)']);
  blot(40, 20, 60, ['rgba(92,96,52,.28)', 'rgba(70,78,44,.25)']); // moss
  for (let i = 0; i < 900; i++) { // dry grass strokes
    const x = R() * w, y = R() * h, a = -Math.PI / 2 + (R() - 0.5) * 1.2, l = (6 + R() * 14) * k;
    g.strokeStyle = R() < 0.5 ? 'rgba(150,120,60,.55)' : 'rgba(95,80,45,.5)'; g.lineWidth = 1.2 * k + 0.5;
    wrapped(w, h, x, y, l, (px, py) => { g.beginPath(); g.moveTo(px, py); g.lineTo(px + Math.cos(a) * l, py + Math.sin(a) * l); g.stroke(); });
  }
  for (let i = 0; i < 700; i++) { // pebbles: shadow, body, highlight
    const x = R() * w, y = R() * h, rx = (2 + R() * 5) * k, ry = rx * (0.6 + R() * 0.3), tone = 120 + Math.floor(R() * 80);
    wrapped(w, h, x, y, rx * 2, (px, py) => {
      g.fillStyle = 'rgba(40,30,24,.35)'; g.beginPath(); g.ellipse(px + rx * 0.3, py + ry * 0.4, rx, ry, 0, 0, Math.PI * 2); g.fill();
      g.fillStyle = `rgb(${tone},${tone - 8},${tone - 16})`; g.beginPath(); g.ellipse(px, py, rx, ry, 0, 0, Math.PI * 2); g.fill();
      g.fillStyle = 'rgba(255,245,225,.35)'; g.beginPath(); g.ellipse(px - rx * 0.3, py - ry * 0.35, rx * 0.4, ry * 0.3, 0, 0, Math.PI * 2); g.fill();
    });
  }
  for (let i = 0; i < 1100; i++) { // leaf litter
    const x = R() * w, y = R() * h, s = (2 + R() * 3.5) * k;
    g.fillStyle = MAPLE[Math.floor(R() * MAPLE.length)]; g.globalAlpha = 0.45 + R() * 0.45;
    wrapped(w, h, x, y, s * 2, (px, py) => { g.beginPath(); g.ellipse(px, py, s, s * 0.55, R() * 3, 0, Math.PI * 2); g.fill(); });
  }
  g.globalAlpha = 1;
});

// Bark: dark charcoal with lengthwise fissures (u runs along the branch).
const barkTexture = R => canvasTexture(256, 64, (g, w, h) => {
  g.fillStyle = '#2a211e'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 140; i++) {
    const y = R() * h, x = R() * w, l = 20 + R() * 90;
    g.strokeStyle = R() < 0.6 ? 'rgba(10,7,6,.7)' : 'rgba(110,92,80,.45)'; g.lineWidth = 0.6 + R() * 1.6;
    g.beginPath(); g.moveTo(x, y); g.lineTo(x + l, y + (R() - 0.5) * 4); g.stroke();
  }
});

// A tuft of dry autumn grass blades fanning out from the base.
const grassTexture = R => canvasTexture(128, 128, (g, w, h) => {
  for (let i = 0; i < 16; i++) {
    const bx = w / 2 + (R() - 0.5) * 30, tx = bx + (R() - 0.5) * 90, ty = 8 + R() * 50;
    g.strokeStyle = ['#d8c48a', '#bfa463', '#e6d39d', '#a88f52'][i % 4]; g.lineWidth = 2.5 + R() * 2; g.lineCap = 'round';
    g.beginPath(); g.moveTo(bx, h); g.quadraticCurveTo(bx + (tx - bx) * 0.2, h * 0.45, tx, ty); g.stroke();
  }
});

const haloTexture = () => canvasTexture(64, 64, (g) => {
  const r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  r.addColorStop(0, 'rgba(255,214,140,1)'); r.addColorStop(0.3, 'rgba(255,170,80,.45)'); r.addColorStop(1, 'rgba(255,150,60,0)');
  g.fillStyle = r; g.fillRect(0, 0, 64, 64);
});

// Pond water like the painted river: pale cream at the edge, deeper toward the middle, with
// light reflection streaks and the dark smudges of trees mirrored in it.
const waterTexture = R => canvasTexture(512, 512, (g, w, h) => {
  const d = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
  d.addColorStop(0, '#9fa595'); d.addColorStop(0.65, '#cfcab4'); d.addColorStop(1, '#e8dcc2');
  g.fillStyle = d; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 14; i++) { const x = R() * w, y = R() * h * 0.6; g.fillStyle = 'rgba(70,45,35,.13)'; g.beginPath(); g.ellipse(x, y, 30 + R() * 60, 6 + R() * 10, 0, 0, Math.PI * 2); g.fill(); }
  for (let i = 0; i < 60; i++) { const x = R() * w, y = R() * h, l = 20 + R() * 80; g.fillStyle = `rgba(255,250,235,${0.2 + R() * 0.3})`; g.beginPath(); g.ellipse(x, y, l, 1 + R() * 2, 0, 0, Math.PI * 2); g.fill(); }
});

// Koi: body and a fanned tail, nose toward +z.
const koiGeo = () => mergeGeometries([new THREE.SphereGeometry(1, 12, 8).scale(0.055, 0.02, 0.15), new THREE.ConeGeometry(0.06, 0.12, 3).scale(1, 1, 0.25).rotateX(Math.PI / 2).translate(0, 0, -0.19)]);
// Lotus flower: two rings of upturned petals.
const lotusGeo = () => mergeGeometries([[8, 0.5, 0.5], [5, 0.3, 0.9]].flatMap(([n, out, tilt]) => Array.from({ length: n }, (_, k) =>
  new THREE.SphereGeometry(0.5, 8, 6).scale(0.35, 0.18, 0.8).translate(0, 0, out).rotateX(-tilt).rotateY((k / n) * Math.PI * 2))));
// Snow-viewing lantern (yukimi-dōrō): three splayed legs, wide curled roof.
function yukimi() {
  const legs = [0, 1, 2].map(k => { const a = (k / 3) * Math.PI * 2; return taperTube(new THREE.QuadraticBezierCurve3(V(Math.cos(a) * 0.08, 0.42, Math.sin(a) * 0.08), V(Math.cos(a) * 0.22, 0.25, Math.sin(a) * 0.22), V(Math.cos(a) * 0.3, 0, Math.sin(a) * 0.3)), 0.045, 0.035, 6, 6).toNonIndexed(); });
  const posts = Array.from({ length: 6 }, (_, k) => cyl(0.016, 0.016, 0.18, Math.cos(k * Math.PI / 3) * 0.14, 0.56, Math.sin(k * Math.PI / 3) * 0.14, 6).toNonIndexed());
  return {
    stone: mergeGeometries([...legs, hexPrism(0.2, 0.17, 0.06, 0.44), ...posts, hexPrism(0.16, 0.16, 0.03, 0.66), at(hexRoof(0.5, 0.06, 0.2, 0.1), 0, 0.68, 0), at(new THREE.SphereGeometry(0.05, 12, 8), 0, 0.9, 0).toNonIndexed()]),
    light: hexPrism(0.12, 0.12, 0.16, 0.56),
  };
}

// Building it takes a noticeable while on a phone, so `pause` is awaited between parts: the page
// gets to respond (and draw the hero) in the gaps.
export async function createWorld(scene, { isMobile = false, still = false, pause = () => {} } = {}) {
  const R = rng(7);
  const root = new THREE.Group();
  root.position.y = GROUND;
  root.visible = false;

  // reveal: 0 → 1.1 ink spreads the set in; mist: low cream haze (both driven in update).
  const U = { reveal: { value: 0 }, mist: { value: 0 }, ground: GROUND };
  const lambert = (color, o = {}) => inkIn(new THREE.MeshLambertMaterial({ color, ...o }), U);
  const leafTex = (() => { const c = leafSprite('#ffffff', 48, 'rgba(0,0,0,.25)'); return c && new THREE.CanvasTexture(c); })();
  if (leafTex) leafTex.colorSpace = THREE.SRGBColorSpace;
  await pause();
  const soil = soilTexture(R, isMobile ? 512 : 1024);
  await pause();
  if (soil) { soil.wrapS = soil.wrapT = THREE.RepeatWrapping; soil.repeat.set(15, 6); } // one tile ≈ 6 units
  const bark = barkTexture(R);
  if (bark) { bark.wrapS = bark.wrapT = THREE.RepeatWrapping; bark.repeat.set(1, 2); }
  const halo = haloTexture();
  const M = {
    ground: lambert('#ffffff', { map: soil, vertexColors: true }),
    path: lambert('#ffffff'), // tinted per stone
    lanternStone: lambert('#9a9185', { side: THREE.DoubleSide }),
    grass: lambert('#ffffff', { map: grassTexture(R), alphaTest: 0.5, side: THREE.DoubleSide }),
    stone: lambert('#8c847a'),
    rock: lambert('#ffffff'), // tinted per instance
    red: lambert('#c8301e'),
    black: lambert('#1f1817'),
    wall: lambert('#ffffff', { map: wallTexture() }),
    darkWood: lambert('#3a2a22', { side: THREE.DoubleSide }),
    gold: lambert('#c9a24a', { emissive: '#3a2a08' }),
    pond: lambert('#ffffff', { map: waterTexture(R), emissive: '#3a2e20' }),
    damp: lambert('#4a3a2e'),
    plant: lambert('#ffffff', { side: THREE.DoubleSide }), // tinted per instance
    koi: lambert('#ffffff', { emissive: '#2a1408' }),
    roof: lambert('#2b2422', { side: THREE.DoubleSide }),
    wood: lambert('#ffffff', { map: bark }),
    rope: lambert('#c9a46a'),
    paper: lambert('#f4efe4', { side: THREE.DoubleSide }),
    leaf: lambert('#ffffff', { map: leafTex, alphaTest: 0.5, side: THREE.DoubleSide }),
    water: lambert('#e8dcc2', { emissive: '#4a3a26' }), // pale like the painted river
    light: inkIn(new THREE.MeshBasicMaterial({ color: '#ffd486' }), U), // tinted per lantern by the flicker
    chochin: inkIn(new THREE.MeshBasicMaterial({ color: '#e0482a' }), U),
    halo: new THREE.MeshBasicMaterial({ map: halo, color: '#a87a4a', transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }),
    pool: new THREE.MeshBasicMaterial({ map: halo, color: '#6a4a26', transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }),
    ripple: new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }),
  };

  await pause();

  const add = (geo, mat, x = 0, y = 0, z = 0, ry = 0) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z); m.rotation.y = ry;
    root.add(m);
    return m;
  };
  // One InstancedMesh per geometry. Each pose is [x, y, z, ry, scale] or a function(o) that sets the Object3D.
  const instanced = (geo, mat, poses, colors) => {
    const im = new THREE.InstancedMesh(geo, mat, poses.length);
    const o = new THREE.Object3D(), c = new THREE.Color();
    poses.forEach((pose, i) => {
      o.position.set(0, 0, 0); o.rotation.set(0, 0, 0); o.scale.setScalar(1);
      if (typeof pose === 'function') pose(o);
      else { const [x, y, z, ry = 0, s = 1] = pose; o.position.set(x, y, z); o.rotation.y = ry; o.scale.setScalar(s); }
      o.updateMatrix();
      im.setMatrixAt(i, o.matrix);
      if (colors) im.setColorAt(i, c.set(colors[i]));
    });
    root.add(im);
    return im;
  };
  const pick = (arr, lo = 0, hi = arr.length) => arr[lo + Math.floor(R() * (hi - lo))];
  const animators = []; // per-frame motion (koi, ripples), run while the set is visible

  // Places that stay flat: the path and its lanterns, pond, river, temple and pagoda.
  const river = ribbon([V(9.5, 0, -25.8), V(7.2, 0, -22.5), V(5.4, 0, -19.5), V(4.2, 0, -17), V(3.2, 0, -15)], 0.7, 1.3);
  const riverPts = river.curve.getSpacedPoints(40);
  const tx = pathAt(1).x - 0.3, tz = -19.4;
  const p0 = pathAt(-0.7), p1 = pathAt(1);
  const toPath = (x, z) => { // distance to the path's centre line, run on toward the camera
    const dx = p1.x - p0.x, dz = p1.z - p0.z, t = Math.min(1, Math.max(0, ((x - p0.x) * dx + (z - p0.z) * dz) / (dx * dx + dz * dz)));
    return Math.hypot(x - p0.x - dx * t, z - p0.z - dz * t);
  };
  const clearance = (x, z) => Math.min(
    toPath(x, z) - 2.0,
    (Math.hypot((x - 3) / 2.2, (z + 15) / 1.3) - 1) * 1.6,
    Math.min(...riverPts.map(p => Math.hypot(x - p.x, z - p.z))) - 0.8,
    Math.max(Math.abs(x - tx) - 2.6, Math.abs(z - tz) - 2.7),
    Math.hypot(x - 4.4, z + 21.8) - 1.4,
  );
  // Gentle undulation, mounding up toward the rocky sides like the painting's foreground.
  const heightAt = (x, z) => {
    const n = 0.5 + 0.5 * Math.sin(x * 0.7 + Math.sin(z * 0.5) * 2) * Math.sin(z * 0.9 + x * 0.3);
    const n2 = 0.5 + 0.5 * Math.sin(x * 2.3 + z * 1.7) * Math.sin(z * 2.1 - x * 1.1);
    const h = 0.14 * n + 0.05 * n2 + smooth(5, 15, Math.abs(x)) * (0.5 + 1.1 * n);
    return h * smooth(0, 1.4, clearance(x, z));
  };

  // Ground reaches just in front of the painted near trees (z -26), so the painting carries on past it.
  // Vertex colours carry the hue: warm earth, dusty along the path, charcoal toward the rocky sides.
  const groundGeo = new THREE.PlaneGeometry(90, 34, isMobile ? 120 : 180, isMobile ? 46 : 68).rotateX(-Math.PI / 2).translate(0, 0, -8.9);
  {
    const p = groundGeo.attributes.position, col = [], c = new THREE.Color(), earth = new THREE.Color('#8a684c'), dust = new THREE.Color('#b79c7c'), dark = new THREE.Color('#2e2624'), moss = new THREE.Color('#5f5a3a');
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), z = p.getZ(i), n = 0.5 + 0.5 * Math.sin(x * 1.3 + z * 0.4) * Math.sin(z * 1.1 - x * 0.6);
      p.setY(i, heightAt(x, z));
      c.copy(earth).lerp(moss, 0.25 * n).lerp(dust, 0.6 * (1 - smooth(0.6, 2.2, toPath(x, z)))).lerp(dark, smooth(5, 14, Math.abs(x)) * 0.85).multiplyScalar(0.88 + 0.2 * n);
      col.push(c.r, c.g, c.b);
    }
    groundGeo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    groundGeo.computeVertexNormals();
  }
  add(groundGeo, M.ground);
  await pause();

  // Stepping-stone path: irregular flat stones, two or three abreast.
  const stoneGeo = lumpy(2, 0.12, 9), pathTints = ['#b9ab95', '#a99c88', '#c4b8a3', '#9d9180', '#b0a48e'], stones = [], stoneTints = [];
  for (let i = 0; i < 36; i++) {
    const p = pathAt(i / 35), n = R() < 0.5 ? 2 : 3;
    for (let k = 0; k < n; k++) {
      const off = (k - (n - 1) / 2) * (1.25 / n) + (R() - 0.5) * 0.08, sx = (0.62 / n + 0.05) * (0.85 + R() * 0.3);
      const x = p.x + Math.cos(PATH_YAW) * off, z = p.z - Math.sin(PATH_YAW) * off + (R() - 0.5) * 0.05;
      stones.push(o => { o.position.set(x, 0.015, z); o.rotation.set(0, PATH_YAW + (R() - 0.5) * 0.6, 0); o.scale.set(sx, 0.035, 0.15 + R() * 0.04); });
      stoneTints.push(pick(pathTints));
    }
  }
  instanced(stoneGeo, M.path, stones, stoneTints);
  await pause();

  // Torii tunnel over the first part of the path; the first gate carries the sacred rope.
  const T = torii(), gateTs = [0.2, 0.26, 0.32, 0.38];
  const gates = gateTs.map(t => { const p = pathAt(t); return [p.x, 0, p.z, PATH_YAW]; });
  instanced(T.red, M.red, gates);
  instanced(T.black, M.black, gates);
  const S = shimenawa(), g0 = gates[0];
  add(S.rope, M.rope, g0[0], 0, g0[2], PATH_YAW);
  add(S.shide, M.paper, g0[0], 0, g0[2], PATH_YAW);

  await pause();

  // Lantern pairs either side of the path.
  const L = lantern(), lamps = [];
  for (const t of [0.04, 0.16, 0.28, 0.42, 0.56, 0.7, 0.84, 0.96]) {
    const p = pathAt(t), cx = Math.cos(PATH_YAW) * 1.55, cz = -Math.sin(PATH_YAW) * 1.55;
    lamps.push([p.x - cx, 0, p.z - cz, PATH_YAW], [p.x + cx, 0, p.z + cz, PATH_YAW]);
  }
  instanced(L.stone, M.lanternStone, lamps);
  const white = lamps.map(() => '#ffffff');
  const lights = instanced(L.light, M.light, lamps, white);
  const halos = instanced(new THREE.PlaneGeometry(0.8, 0.8).translate(0, 0.815, 0.15), M.halo, lamps, white);
  const pools = instanced(new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2).translate(0, 0.03, 0), M.pool, lamps, white); // warm light on the ground
  halos.renderOrder = 50; pools.renderOrder = 49;

  await pause();

  // Temple on its platform; a pagoda off to the right against the far trees.
  const TP = temple();
  for (const k of ['stone', 'red', 'wall', 'roof', 'darkWood', 'gold', 'rope', 'paper', 'light', 'chochin']) add(TP[k], M[k], tx, 0, tz);
  await pause();
  const PG = pagoda();
  for (const k of ['stone', 'red', 'roof', 'darkWood', 'gold']) add(PG[k], M[k], 4.4, 0, -21.8, 0.3);

  await pause();

  // River: winds out of the painting's valley into the pond, crossed by an arched bridge.
  add(river.geo, M.water);
  // Pond: painted water with a damp rim, lily pads and lotus, reeds and cattails, stepping
  // stones, koi on slow laps, spreading ripples, and a snow-viewing lantern on the bank.
  const PX = 3.0, PZ = -15, RX = 2.2, RZ = 1.3, inPond = (u, v) => [PX + u * RX, PZ + v * RZ];
  add(new THREE.CircleGeometry(1, 48).rotateX(-Math.PI / 2).scale(RX, 1, RZ), M.pond, PX, 0.02, PZ);
  add(new THREE.RingGeometry(0.98, 1.12, 48).rotateX(-Math.PI / 2).scale(RX, 1, RZ), M.damp, PX, 0.012, PZ);
  const nearStones = (u, v) => u < 0.05 && Math.abs(v - (0.25 - (u + 1.05) * 0.25)) < 0.28;
  const pads = [], padTints = [];
  for (let i = 0; pads.length < 18 && i < 200; i++) {
    const a = R() * Math.PI * 2, r = 0.25 + Math.sqrt(R()) * 0.6, u = Math.cos(a) * r, v = Math.sin(a) * r;
    if (nearStones(u, v)) continue;
    const [x, z] = inPond(u, v), sc = 0.13 + R() * 0.11;
    pads.push(o => { o.position.set(x, 0.03, z); o.rotation.y = R() * 6; o.scale.setScalar(sc); });
    padTints.push(pick(['#5f6b3a', '#6f7a40', '#4f5a30', '#8a8040', '#7d6a3a']));
  }
  instanced(new THREE.CircleGeometry(1, 18, 0.35, Math.PI * 2 - 0.5).rotateX(-Math.PI / 2), M.plant, pads, padTints);
  instanced(lotusGeo(), M.plant, [0, 4, 9, 13].map(i => o => { pads[i](o); o.position.y = 0.05; o.scale.multiplyScalar(0.9); }), ['#f1d3d0', '#f6ebe4', '#e9b9b8', '#f6ebe4']);
  const reedBlades = [], reedHeads = [];
  for (let k = 0; k < 9; k++) {
    const h = 0.45 + R() * 0.4, lean = (R() - 0.5) * 0.25, ox = (R() - 0.5) * 0.25, oz = (R() - 0.5) * 0.25;
    reedBlades.push(at(new THREE.ConeGeometry(0.014, h, 4).translate(0, h / 2, 0), ox, 0, oz, R() * 3, lean));
    if (k % 3 === 0) reedHeads.push(at(new THREE.CylinderGeometry(0.026, 0.026, 0.12, 8).translate(0, h - 0.02, 0), ox, 0, oz, 0, lean));
  }
  const reedSpots = [0.6, 1.4, 2.3, 3.4, 4.3, 5.4].map(a => { const [x, z] = inPond(Math.cos(a) * 1.03, Math.sin(a) * 1.03); return [x, 0, z, R() * 6, 0.85 + R() * 0.4]; });
  instanced(mergeGeometries(reedBlades), M.plant, reedSpots, reedSpots.map(() => pick(['#8f8448', '#a39250', '#77703c'])));
  instanced(mergeGeometries(reedHeads), M.wood, reedSpots);
  instanced(stoneGeo, M.path, Array.from({ length: 5 }, (_, i) => { // sawatari stepping stones
    const u = -1.05 + i * 0.22, [x, z] = inPond(u, 0.25 - (u + 1.05) * 0.25);
    return o => { o.position.set(x, 0.05, z); o.rotation.y = R() * 3; o.scale.set(0.2, 0.05, 0.15); };
  }), Array.from({ length: 5 }, () => pick(pathTints)));
  const YK = yukimi(), [ykx, ykz] = inPond(0.42, -0.98);
  add(YK.stone, M.lanternStone, ykx, 0, ykz, 0.4);
  add(YK.light, M.light, ykx, 0, ykz, 0.4);
  const KOI = ['#e8622a', '#f08a3a', '#f4efe4', '#d94a2a', '#f3b04a', '#f4efe4'];
  const koi = instanced(koiGeo(), M.koi, KOI.map(() => [PX, 0.035, PZ]), KOI);
  const koiPaths = KOI.map((_, i) => ({ r: 0.3 + i * 0.08, speed: (i % 2 ? 1 : -1) * (0.18 + R() * 0.12), phase: R() * 6 }));
  const ripples = instanced(new THREE.RingGeometry(0.9, 1, 32).rotateX(-Math.PI / 2), M.ripple, [0, 1, 2, 3, 4].map(() => [PX, 0.04, PZ, 0, 0.01]), Array(5).fill('#000000'));
  const rippleAt = [0, 1, 2, 3, 4].map(() => inPond((R() - 0.5) * 1.2, (R() - 0.5) * 1.2));
  const swim = new THREE.Object3D(), rc = new THREE.Color();
  animators.push(t => {
    koiPaths.forEach((k, i) => {
      const a = t * k.speed + k.phase, x = PX + Math.cos(a) * RX * k.r, z = PZ + Math.sin(a) * RZ * k.r;
      swim.position.set(x, 0.035, z);
      swim.rotation.set(0, Math.atan2(-Math.sin(a) * RX * Math.sign(k.speed), Math.cos(a) * RZ * Math.sign(k.speed)) + 0.15 * Math.sin(t * 6 + i), 0);
      swim.scale.setScalar(1); swim.updateMatrix(); koi.setMatrixAt(i, swim.matrix);
    });
    koi.instanceMatrix.needsUpdate = true;
    for (let i = 0; i < 5; i++) {
      const life = (t * 0.3 + i / 5) % 1;
      if (life < 0.01) rippleAt[i] = inPond((R() - 0.5) * 1.2, (R() - 0.5) * 1.2);
      swim.position.set(rippleAt[i][0], 0.04, rippleAt[i][1]); swim.rotation.set(0, 0, 0); swim.scale.setScalar(0.05 + 0.4 * life); swim.updateMatrix();
      ripples.setMatrixAt(i, swim.matrix); ripples.setColorAt(i, rc.setScalar(0.16 * (1 - life)));
    }
    ripples.instanceMatrix.needsUpdate = true; ripples.instanceColor.needsUpdate = true;
  });
  const bp = river.curve.getPoint(0.42), bt = river.curve.getTangent(0.42);
  add(bridge(), M.red, bp.x, 0, bp.z, Math.atan2(bt.x, bt.z));

  await pause();

  // Charcoal boulders: ringing the pond, lining the river, and banked at the sides like the painting's foreground.
  const rockSpots = [];
  for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2 + R() * 0.3; rockSpots.push([3.0 + Math.cos(a) * 2.35, -15 + Math.sin(a) * 1.45, 0.12 + R() * 0.14]); }
  for (let i = 0; i < 10; i++) { const t = R(), p = river.curve.getPoint(t), side = R() < 0.5 ? -1 : 1; rockSpots.push([p.x + side * (0.7 + R() * 0.4), p.z + (R() - 0.5), 0.15 + R() * 0.2]); }
  for (let i = 0; i < 16; i++) { const side = R() < 0.5 ? -1 : 1; rockSpots.push([side * (8.5 + R() * 7), -6 - R() * 19, 0.6 + R() * 1.2]); }
  for (const x of [-15, -10, -4.6, 12, 16.5]) rockSpots.push([x, -24.8 - R(), 1.2 + R()]);
  const rockTints = ['#2e2a29', '#3a3533', '#25211f', '#433d38'];
  instanced(lumpy(3, 0.16, 3), M.rock, rockSpots.map(([x, z, s]) => o => {
    o.position.set(x, heightAt(x, z) + s * 0.1, z); o.rotation.set(R() * 0.3, R() * 6, R() * 0.3); o.scale.set(s * (1 + R() * 0.4), s * (0.55 + R() * 0.3), s);
  }), rockSpots.map(() => pick(rockTints)));

  // Japanese maples: near ones frame the path; a back row hides where the ground meets the painting.
  const trees = [
    [-4.2, -6.5, 1.1], [-9.8, -13.5, 1.35], [-7.2, -16, 1.25], [-3.6, -8, 0.85],
    [3.8, -6.8, 1.05], [6.2, -9.8, 1.4], [6.6, -16.5, 1.2], [0.9, -18, 0.8],
    [-12, -23.5, 1.9], [-8.5, -24.5, 1.6], [-6.4, -22.6, 1.3], [0.9, -23.8, 1.4], [8.5, -24.8, 1.7], [11.5, -23, 1.9], [14.5, -24.6, 2],
  ];
  const variants = [];
  for (let i = 0; i < 4; i++) { await pause(); variants.push(mapleTree(R)); }
  await pause();
  const perVariant = variants.map(() => []), cards = [], cardTints = [];
  const cardsPerTip = isMobile ? 10 : 22, cardsPerCore = isMobile ? 8 : 16, m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), w = V();
  const GOLD = ['#e0a040', '#d98b3a', '#c9762e'];
  trees.forEach(([x, z, s], i) => {
    const vi = i % variants.length, ry = R() * Math.PI * 2, y = heightAt(x, z) - 0.04;
    perVariant[vi].push([x, y, z, ry, s]);
    m4.compose(V(x, y, z), q.setFromAxisAngle(V(0, 1, 0), ry), V(s, s, s));
    for (const t of variants[vi].cores) { // shaded inner leaves fill the canopy's middle (leaves, not a solid blob)
      w.copy(t).applyMatrix4(m4);
      const cx = w.x, cy = w.y + 0.1 * s, cz = w.z, r = 0.38 * s;
      for (let k = 0; k < cardsPerCore; k++) {
        const a = R() * Math.PI * 2, rr = r * Math.sqrt(R()), dy = (R() - 0.5) * r * 0.7;
        cards.push(o => { o.position.set(cx + Math.cos(a) * rr, cy + dy, cz + Math.sin(a) * rr); o.rotation.set(R() * 6, R() * 6, R() * 6); o.scale.setScalar((0.22 + R() * 0.12) * s); });
        cardTints.push(pick(MAPLE, 0, 3));
      }
    }
    for (const t of variants[vi].tips) { // leaves on every twig: lighter on top, darker beneath, a few gold
      w.copy(t).applyMatrix4(m4);
      const cx = w.x, cy = w.y, cz = w.z, r = 0.34 * s;
      for (let k = 0; k < cardsPerTip; k++) {
        const a = R() * Math.PI * 2, rr = r * Math.sqrt(R()), dy = (R() - 0.3) * r * 0.8;
        cards.push(o => { o.position.set(cx + Math.cos(a) * rr, cy + dy, cz + Math.sin(a) * rr); o.rotation.set(R() * 6, R() * 6, R() * 6); o.scale.setScalar((0.2 + R() * 0.12) * s); });
        cardTints.push(R() < 0.08 ? pick(GOLD) : dy > 0 ? pick(MAPLE, 4) : pick(MAPLE, 1, 5));
      }
    }
  });
  await pause();
  variants.forEach((v, i) => instanced(v.geo, M.wood, perVariant[i]));
  const cardGeo = new THREE.PlaneGeometry(1, 1);
  instanced(cardGeo, M.leaf, cards, cardTints);
  await pause();

  // Fallen leaves on the ground, thickest under the trees.
  const fallen = [], fallenTints = [];
  for (let i = 0; i < (isMobile ? 160 : 380); i++) {
    const [x, z, s] = pick(trees, 0, 8), a = R() * Math.PI * 2, r = Math.sqrt(R()) * 2.4 * s;
    const fx = x + Math.cos(a) * r, fz = z + Math.sin(a) * r;
    fallen.push(o => { o.position.set(fx, heightAt(fx, fz) + 0.015, fz); o.rotation.set(-Math.PI / 2, 0, R() * 6); o.scale.setScalar(0.16 + R() * 0.1); });
    fallenTints.push(pick(MAPLE, 1));
  }
  instanced(cardGeo, M.leaf, fallen, fallenTints);

  // Dry grass tufts wherever the ground is open; pebbles along the path and river banks.
  const tuftGeo = mergeGeometries([new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0), new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0).rotateY(Math.PI / 2)]);
  const tufts = [], tuftTints = [], GRASS = ['#8a7a3e', '#a08a48', '#6e6a34', '#b59a5a', '#7d6a3a'];
  for (let i = 0, n = isMobile ? 500 : 1400; tufts.length < n && i < n * 4; i++) {
    const x = (R() - 0.5) * 34, z = 2 - R() * 27.5;
    if (clearance(x, z) < 0.25) continue;
    const y = heightAt(x, z), sw = 0.3 + R() * 0.3, sh = 0.22 + R() * 0.3;
    tufts.push(o => { o.position.set(x, y - 0.02, z); o.rotation.y = R() * 3; o.scale.set(sw, sh, sw); });
    tuftTints.push(pick(GRASS));
  }
  await pause();
  instanced(tuftGeo, M.grass, tufts, tuftTints);
  const pebbles = [];
  for (let i = 0; i < 240; i++) {
    const onPath = i < 170, side = R() < 0.5 ? -1 : 1;
    const p = onPath ? pathAt(R() * 1.05 - 0.05) : river.curve.getPoint(R());
    const off = onPath ? side * (0.72 + R() * 0.45) : side * (0.55 + R() * 0.35);
    const x = onPath ? p.x + Math.cos(PATH_YAW) * off : p.x + off, z = onPath ? p.z - Math.sin(PATH_YAW) * off : p.z + (R() - 0.5) * 0.6, sz = 0.03 + R() * 0.05;
    pebbles.push(o => { o.position.set(x, sz * 0.3, z); o.rotation.set(R(), R() * 6, R()); o.scale.set(sz * 1.3, sz * 0.7, sz); });
  }
  instanced(lumpy(1, 0.15, 11), M.rock, pebbles, pebbles.map(() => pick(['#6f675e', '#8a8076', '#5a534c', '#9a9086'])));

  // Lights: warm key from the front-left, sky/earth fill, and a red rim from the setting sun behind the temple.
  const key = new THREE.DirectionalLight('#ffe3b8', 1.5);
  key.position.set(-6, 10, 8);
  const rim = new THREE.DirectionalLight('#ff5a2e', 1.4);
  rim.position.set(-3, 2, -30);
  const fill = new THREE.HemisphereLight('#fff1d6', '#5a3a2a', 1.3);
  scene.add(root, key, rim, fill);

  let shown = -1, time = 0, grown = still ? 1 : 0;
  const glow = new THREE.Color();
  return {
    root,
    update(dt, state) {
      // Ink spreads in while the portrait burns away; stays once the tour starts. A set that is only
      // ready after the visitor has scrolled on still spreads in, over about a second.
      grown = Math.min(1, grown + dt / 0.9);
      const f = smooth(0.3, 0.9, state.progress) * smooth(0, 1, grown);
      if (f !== shown) {
        shown = f;
        root.visible = f > 0;
        U.reveal.value = f * 1.1;
        U.mist.value = 0.75 * f;
        M.halo.opacity = M.pool.opacity = M.ripple.opacity = smooth(0.7, 1, f); // lanterns light up once they are drawn
        if (scene.fog) scene.fog.density = 0.005 + 0.023 * f; // more haze ties the 3D set to the painting
      }
      if (!root.visible) return;
      // Each flame flickers on its own.
      time += dt;
      for (let i = 0; i < lamps.length; i++) {
        const k = 0.82 + 0.1 * Math.sin(time * 7.3 + i * 1.7) + 0.06 * Math.sin(time * 13.1 + i * 3.1) + 0.03 * Math.sin(time * 23.7 + i);
        glow.setRGB(k, k, k);
        lights.setColorAt(i, glow); halos.setColorAt(i, glow); pools.setColorAt(i, glow);
      }
      lights.instanceColor.needsUpdate = halos.instanceColor.needsUpdate = pools.instanceColor.needsUpdate = true;
      animators.forEach(fn => fn(time));
    },
  };
}

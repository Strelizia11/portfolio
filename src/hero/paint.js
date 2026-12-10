// Procedural painting for the hero scenery, styled after Jhomar's reference art:
// cream sky with streaked clouds, misty karst peaks, dark rock cliffs, red Japanese maples.
// Everything is drawn at full resolution, so nothing is upscaled or cut out.

export function rng(seed) {
  // mulberry32: fixed seed keeps the composition identical on every load
  return () => {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const TAU = Math.PI * 2;
const LOBES = [-126, -84, -42, 0, 42, 84, 126].map(d => (d * Math.PI) / 180);
const LOBE_LEN = [0.42, 0.72, 0.92, 1, 0.92, 0.72, 0.42];

// Japanese maple (Acer palmatum): 7 lance-shaped, finely serrated lobes; points span radius 1, stem down.
export function mapleLeafOutline(size = 1) {
  const pts = [];
  const N = 24, r0 = 0.16;
  const push = (x, y) => pts.push([x * size, y * size]);
  const polar = (a, r) => push(Math.sin(a) * r, -Math.cos(a) * r);
  polar(-Math.PI * 0.89, 0.1);
  LOBES.forEach((a, i) => {
    const L = LOBE_LEN[i], W = 0.16 * L + 0.02;
    const dx = Math.sin(a), dy = -Math.cos(a), px = Math.cos(a), py = Math.sin(a);
    const half = t => {
      const w = t < 0.45 ? 0.035 + (W - 0.035) * Math.sin(((t / 0.45) * Math.PI) / 2) : W * Math.pow((1 - t) / 0.55, 0.9);
      const tooth = t > 0.25 && t < 0.97 ? 0.022 * L * ((t * 11) % 1) : 0;
      return w + tooth;
    };
    const at = (t, side) => {
      const r = r0 + t * (L - r0), w = half(t) * side;
      push(dx * r + px * w, dy * r + py * w);
    };
    for (let k = 0; k <= N; k++) at(k / N, -1);
    for (let k = N - 1; k >= 0; k--) at(k / N, 1);
    if (i < LOBES.length - 1) polar((a + LOBES[i + 1]) / 2, 0.13);
  });
  polar(Math.PI * 0.89, 0.1);
  return pts;
}

const LEAF = mapleLeafOutline(1);

export function traceLeaf(g, x, y, size, rot) {
  g.save();
  g.translate(x, y);
  g.rotate(rot);
  g.beginPath();
  LEAF.forEach(([px, py], i) => (i ? g.lineTo(px * size, py * size) : g.moveTo(px * size, py * size)));
  g.closePath();
  g.restore();
}

// One leaf sprite with shading, veins and stem, cached by colour.
const spriteCache = new Map();
export function leafSprite(color, size = 96, veins = 'rgba(60,10,5,.35)') {
  const key = color + size + veins;
  if (spriteCache.has(key)) return spriteCache.get(key);
  const c = document.createElement('canvas');
  c.width = c.height = size * 2.2;
  const g = c.getContext('2d');
  if (!g) return null;
  const m = c.width / 2;
  g.strokeStyle = veins; g.lineWidth = size * 0.035; g.lineCap = 'round';
  g.beginPath(); g.moveTo(m, m); g.lineTo(m, m + size * 0.55); g.stroke(); // stem
  traceLeaf(g, m, m, size, 0);
  const grad = g.createRadialGradient(m, m, size * 0.05, m, m, size);
  grad.addColorStop(0, shade(color, 0.18));
  grad.addColorStop(1, shade(color, -0.12));
  g.fillStyle = grad;
  g.fill();
  g.lineWidth = size * 0.018;
  LOBES.forEach((a, i) => {
    g.beginPath(); g.moveTo(m, m);
    g.lineTo(m + Math.sin(a) * LOBE_LEN[i] * size * 0.85, m - Math.cos(a) * LOBE_LEN[i] * size * 0.85);
    g.stroke();
  });
  spriteCache.set(key, c);
  return c;
}

export function shade(hex, amt) {
  const n = parseInt(hex.slice(1), 16);
  const f = v => Math.round(Math.min(255, Math.max(0, amt > 0 ? v + (255 - v) * amt : v * (1 + amt))));
  return `rgb(${f(n >> 16)},${f((n >> 8) & 255)},${f(n & 255)})`;
}

export const MAPLE = ['#6e1610', '#8c1f14', '#a8291a', '#c0391f', '#d14b26', '#de6631', '#e8874a'];

export function peak(g, R, cx, baseY, topY, w, color, mist) {
  const h = baseY - topY, N = 14;
  const lean = (R() - 0.5) * w * 0.3, cap = w * (0.04 + R() * 0.05);
  const side = sign => {
    const pts = [];
    let ledge = 0;
    for (let i = 0; i <= N; i++) {
      const t = i / N; // 0 base .. 1 top
      if (R() < 0.18) ledge = (R() - 0.3) * w * 0.12; // occasional shelf in the wall
      const half = cap + (w / 2 - cap) * Math.pow(1 - t, 1.35); // broad base narrowing to a rounded point
      pts.push([cx + lean * t + sign * (half + ledge + (R() - 0.5) * w * 0.05), baseY - h * t]);
    }
    return pts;
  };
  const L = side(-1), Rt = side(1).reverse();
  const top = [cx + lean, topY - h * 0.015];
  const pts = [...L, top, ...Rt];
  const path = () => {
    g.beginPath();
    g.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length - 1; i++) { // smooth through midpoints
      const [x, y] = pts[i], [nx, ny] = pts[i + 1];
      g.quadraticCurveTo(x, y, (x + nx) / 2, (y + ny) / 2);
    }
    g.lineTo(pts.at(-1)[0], pts.at(-1)[1]);
    g.closePath();
  };
  const grad = g.createLinearGradient(0, topY, 0, baseY);
  grad.addColorStop(0, shade(color, 0.1));
  grad.addColorStop(0.55, color);
  grad.addColorStop(1, mist);
  path(); g.fillStyle = grad; g.fill();
  g.save(); path(); g.clip();
  const sh = g.createLinearGradient(cx - w / 2, 0, cx + w / 2, 0);
  sh.addColorStop(0, 'rgba(255,246,228,.22)'); sh.addColorStop(0.45, 'rgba(0,0,0,0)'); sh.addColorStop(1, 'rgba(70,40,22,.28)');
  g.fillStyle = sh; g.fillRect(cx - w, topY - h * 0.1, w * 2, h * 1.2);
  // ledges: light top edge over a soft shadow, fading with height into the mist
  for (let i = 0; i < 9; i++) {
    const y = topY + h * (0.08 + R() * 0.6), x = cx + lean * (1 - (y - topY) / h) + (R() - 0.5) * w * 0.6, len = w * (0.1 + R() * 0.25);
    g.strokeStyle = 'rgba(255,244,222,.28)'; g.lineWidth = Math.max(1, h * 0.004);
    g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + len / 2, y - h * 0.008, x + len, y + h * 0.004); g.stroke();
    g.strokeStyle = 'rgba(70,42,24,.16)'; g.lineWidth = Math.max(1, h * 0.012);
    g.beginPath(); g.moveTo(x, y + h * 0.01); g.lineTo(x + len, y + h * 0.014); g.stroke();
  }
  // vertical weathering streaks
  g.strokeStyle = 'rgba(80,50,30,.10)'; g.lineWidth = Math.max(1, w * 0.01);
  for (let i = 0; i < 16; i++) {
    const x = cx - w * 0.45 + R() * w * 0.9, y = topY + R() * h * 0.4;
    g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + (R() - 0.5) * w * 0.08, y + h * 0.2, x + (R() - 0.5) * w * 0.1, y + h * (0.25 + R() * 0.35)); g.stroke();
  }
  g.restore();
}

export function grain(g, W, H, R, alpha = 0.05) {
  const n = document.createElement('canvas');
  n.width = n.height = 128;
  const ng = n.getContext('2d');
  if (!ng) return;
  const img = ng.createImageData(128, 128);
  for (let i = 0; i < img.data.length; i += 4) {
    const v = R() * 255;
    img.data[i] = img.data[i + 1] = img.data[i + 2] = v;
    img.data[i + 3] = 255 * alpha;
  }
  ng.putImageData(img, 0, 0);
  g.save();
  g.setTransform(1, 0, 0, 1, 0, 0); // whole canvas, whatever transform the painter set
  g.globalCompositeOperation = 'source-atop'; // grain only where something is painted
  g.fillStyle = g.createPattern(n, 'repeat');
  g.fillRect(0, 0, W, H);
  g.restore();
}

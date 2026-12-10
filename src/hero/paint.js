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

// A clump of foliage: leaves scattered in an ellipse, dark at the back/bottom, lit toward top-left.
export function foliage(g, R, cx, cy, rx, ry, { count = 120, size = 14, palette = MAPLE, light = 1 } = {}) {
  const leaves = [];
  for (let i = 0; i < count; i++) {
    const a = R() * TAU, d = Math.sqrt(R());
    const x = cx + Math.cos(a) * rx * d, y = cy + Math.sin(a) * ry * d;
    const lit = (cy - y) / ry * 0.5 + (cx - x) / rx * 0.25 + (R() - 0.5) * 0.8; // -1 dark .. +1 lit
    leaves.push({ x, y, lit });
  }
  leaves.sort((p, q) => p.lit - q.lit);
  for (const l of leaves) {
    const idx = Math.max(0, Math.min(palette.length - 1, Math.round(((l.lit * light + 1) / 2) * (palette.length - 1))));
    const s = leafSprite(palette[idx]);
    if (!s) return;
    const sz = size * (0.7 + R() * 0.6);
    g.save();
    g.translate(l.x, l.y);
    g.rotate(R() * TAU);
    g.drawImage(s, -sz * 1.1, -sz * 1.1, sz * 2.2, sz * 2.2);
    g.restore();
  }
}

// Tapered, gently curving branch; recurses and returns the twig tips for foliage.
export function branch(g, R, x, y, angle, len, width, depth, color = '#1d1411', tips = []) {
  const bend = (R() - 0.5) * 0.5;
  const ex = x + Math.cos(angle) * len, ey = y + Math.sin(angle) * len;
  const mx = x + Math.cos(angle + bend) * len * 0.5, my = y + Math.sin(angle + bend) * len * 0.5;
  const steps = Math.max(6, Math.round(len / 6));
  g.strokeStyle = color; g.lineCap = 'round';
  let px = x, py = y;
  for (let i = 1; i <= steps; i++) {
    const t = i / steps, u = 1 - t;
    const qx = u * u * x + 2 * u * t * mx + t * t * ex, qy = u * u * y + 2 * u * t * my + t * t * ey;
    g.lineWidth = Math.max(1, width * (1 - t * 0.55));
    g.beginPath(); g.moveTo(px, py); g.lineTo(qx, qy); g.stroke();
    px = qx; py = qy;
  }
  if (depth <= 0) { tips.push([ex, ey]); return tips; }
  const kids = 2 + (R() < 0.45 ? 1 : 0);
  for (let k = 0; k < kids; k++) {
    const a = angle + (k - (kids - 1) / 2) * (0.5 + R() * 0.3) + (R() - 0.5) * 0.3;
    branch(g, R, ex, ey, a, len * (0.62 + R() * 0.18), width * 0.6, depth - 1, color, tips);
  }
  return tips;
}

// Karst spire: irregular rounded tower with ledges, lit from the left, base dissolving into mist.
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

// Rolling ridge across the frame, filled down to the bottom, with mist rising off its crest.
export function ridge(g, R, W, H, y, amp, color, mistColor) {
  g.beginPath();
  g.moveTo(-W * 0.3, H * 1.3);
  const ph = R() * 10;
  for (let x = -W * 0.3; x <= W * 1.3; x += W / 40) {
    g.lineTo(x, y + Math.sin(x / W * 7 + ph) * amp * 0.6 + Math.sin(x / W * 17 + ph * 2) * amp * 0.3 + (R() - 0.5) * amp * 0.2);
  }
  g.lineTo(W * 1.3, H * 1.3);
  g.closePath();
  const gr = g.createLinearGradient(0, y - amp, 0, y + H * 0.25);
  gr.addColorStop(0, color); gr.addColorStop(1, shade(color, -0.3));
  g.fillStyle = gr; g.fill();
  const m = g.createLinearGradient(0, y - H * 0.08, 0, y + H * 0.04);
  m.addColorStop(0, mistColor.replace('A', '0')); m.addColorStop(0.7, mistColor.replace('A', '.55')); m.addColorStop(1, mistColor.replace('A', '0'));
  g.fillStyle = m; g.fillRect(-W * 0.3, y - H * 0.08, W * 1.6, H * 0.12);
}

// Dark faceted rock mass from a list of outline points.
export function rock(g, R, pts, base = '#2a2624', lit = '#4a443e') {
  const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]);
  const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  const outline = () => { g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); };
  const grad = g.createLinearGradient(x0, y0, x1, y1);
  grad.addColorStop(0, lit); grad.addColorStop(0.55, base); grad.addColorStop(1, shade(base, -0.35));
  outline(); g.fillStyle = grad; g.fill();
  g.save(); outline(); g.clip();
  g.strokeStyle = 'rgba(120,110,100,.18)'; g.lineWidth = Math.max(1.5, (x1 - x0) * 0.006);
  for (let i = 0; i < 18; i++) {
    const x = x0 + R() * (x1 - x0), y = y0 + R() * (y1 - y0);
    g.beginPath(); g.moveTo(x, y); g.lineTo(x + (R() - 0.3) * (x1 - x0) * 0.25, y + R() * (y1 - y0) * 0.2); g.stroke();
  }
  g.restore();
}

// Fine film grain so flat fills read as painted paper rather than vector.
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

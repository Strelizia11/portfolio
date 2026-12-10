import * as THREE from 'three';

import { rng, peak, grain } from './paint.js';

// Canvases are 16:9 to match the Canva frame. Coordinates are fractions of W/H.
// Phones get a smaller canvas: same painting, less memory and paint time.
const small = typeof matchMedia === 'function' && matchMedia('(max-width: 768px)').matches;
const W = small ? 1600 : 2560, H = Math.round((W * 9) / 16);
const S = W / 2560; // scale for sizes tuned at 2560 wide

function canvas2d() {
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const g = c.getContext('2d');
  return g ? { c, g } : null;
}

function toTexture(c) {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

const painters = {
  // Stand-in for the far plate if its image fails: cream sky, cloud streaks, pale karst spires.
  sky(g, R) {
    const sky = g.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, '#e9d3ac'); sky.addColorStop(0.35, '#f3e5c8'); sky.addColorStop(0.7, '#ecd6b0'); sky.addColorStop(1, '#d9bb92');
    g.fillStyle = sky; g.fillRect(-W * 0.3, -H * 0.3, W * 1.6, H * 1.6);
    const glow = g.createRadialGradient(W * 0.5, H * 0.3, 0, W * 0.5, H * 0.3, W * 0.4);
    glow.addColorStop(0, 'rgba(255,250,236,.75)'); glow.addColorStop(1, 'rgba(255,250,236,0)');
    g.fillStyle = glow; g.fillRect(-W * 0.3, -H * 0.3, W * 1.6, H * 1.6);
    for (let i = 0; i < 26; i++) { // long thin cloud streaks, as in the reference
      const y = H * (0.05 + R() * 0.42), x = W * (R() * 0.9 - 0.1), len = W * (0.15 + R() * 0.4), th = (2 + R() * 7) * S;
      const sg = g.createLinearGradient(x, 0, x + len, 0);
      const col = R() < 0.7 ? '255,250,238' : '196,160,118';
      sg.addColorStop(0, `rgba(${col},0)`); sg.addColorStop(0.5, `rgba(${col},${0.25 + R() * 0.3})`); sg.addColorStop(1, `rgba(${col},0)`);
      g.fillStyle = sg;
      g.beginPath(); g.ellipse(x + len / 2, y, len / 2, th, 0, 0, Math.PI * 2); g.fill();
    }
    // two receding rows: palest and farthest first
    [[0.3, 0.38, 0.14], [0.45, 0.22, 0.12], [0.56, 0.3, 0.16], [0.71, 0.2, 0.12], [0.82, 0.36, 0.14], [0.16, 0.44, 0.16]]
      .forEach(([x, top, w]) => peak(g, R, W * x, H * 0.7, H * top, W * w, '#e0ceb0', 'rgba(242,230,206,0)'));
    [[0.38, 0.3, 0.14], [0.5, 0.1, 0.18], [0.63, 0.04, 0.16], [0.25, 0.4, 0.12], [0.76, 0.26, 0.14]]
      .forEach(([x, top, w]) => peak(g, R, W * x, H * 0.72, H * top, W * w, '#d3bb95', 'rgba(242,230,206,0)'));
    const mist = g.createLinearGradient(0, H * 0.45, 0, H);
    mist.addColorStop(0, 'rgba(242,228,202,0)'); mist.addColorStop(0.35, 'rgba(242,228,202,.85)'); mist.addColorStop(1, 'rgba(225,200,165,1)');
    g.fillStyle = mist; g.fillRect(-W * 0.3, H * 0.45, W * 1.6, H * 0.85);
    grain(g, W, H, R, 0.05);
  },

  title(g) {
    g.fillStyle = '#ffffff';
    g.font = `${Math.round(H * 0.24)}px "Germania One", Impact, sans-serif`; // stand-in for Canva's Posey
    g.textAlign = 'center'; g.textBaseline = 'middle';
    // letters span x 0.1–0.9, centred vertically; scene.js places and sizes this plane
    [...'JHOMAR'].forEach((ch, i) => g.fillText(ch, W * (0.1 + i * 0.16), H * 0.5));
  },

  portrait(g) {
    g.fillStyle = '#3a3532';
    g.beginPath(); g.ellipse(W * 0.52, H * 0.5, H * 0.1, H * 0.13, 0, 0, Math.PI * 2); g.fill();
    g.beginPath(); g.moveTo(W * 0.32, H); g.quadraticCurveTo(W * 0.36, H * 0.66, W * 0.52, H * 0.64);
    g.quadraticCurveTo(W * 0.68, H * 0.66, W * 0.72, H); g.fill();
  },
};

const SEEDS = { sky: 11, title: 1, portrait: 1 };

// Planes are drawn larger than the screen (bleed for tilt and the intro dolly). `frameScale`
// is how much larger, so painters can lay out in on-screen (frame) coordinates.
function toFrame(g, frameScale) {
  g.translate(W / 2, H / 2);
  g.scale(1 / frameScale, 1 / frameScale);
  g.translate(-W / 2, -H / 2);
}

// Painted layer (or stand-in for a missing image). Null where canvas is unavailable.
export function placeholderTexture(name, frameScale = 1) {
  const cv = canvas2d();
  if (!cv || !painters[name]) return null;
  cv.g.save();
  if (name !== 'title') toFrame(cv.g, frameScale);
  painters[name](cv.g, rng(SEEDS[name] ?? 1));
  cv.g.restore();
  return toTexture(cv.c);
}

// The title is always drawn in code (no text is baked into the art).
export const titleTexture = () => placeholderTexture('title');

// Drawn pieces (placed like image pieces). The sun copies the Canva element: a bright red disc
// with a curved globe grid, dissolving into grain toward the top right, plus a brush swipe.
const pieceDrawers = {
  sun: {
    size: [1340, 1024],
    draw(g, w, h) {
      const R = rng(5), r = h * 0.46, cx = h * 0.5, cy = h * 0.5;
      const red = g.createRadialGradient(cx - r * 0.3, cy - r * 0.3, r * 0.1, cx, cy, r);
      red.addColorStop(0, '#ef1b12'); red.addColorStop(1, '#d10d0a');
      // brush swipe behind the shoulder: rough-ended stroke leaving the disc to the right
      g.fillStyle = '#d8120d';
      g.beginPath();
      g.moveTo(cx + r * 0.6, cy + r * 0.05);
      g.lineTo(w * 0.93, cy + r * 0.12);
      for (let i = 0; i <= 8; i++) g.lineTo(w * (0.9 + R() * 0.06), cy + r * (0.12 + i * 0.045));
      g.lineTo(cx + r * 0.55, cy + r * 0.5);
      g.closePath();
      g.fill();
      // disc with a slightly ragged rim
      g.beginPath();
      for (let i = 0; i <= 360; i++) {
        const a = (i / 360) * Math.PI * 2, rr = r * (1 + (R() - 0.5) * 0.008);
        i ? g.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr) : g.moveTo(cx + rr, cy);
      }
      g.fillStyle = red; g.fill();
      // globe grid: meridians as ellipses, parallels as gently curved lines, tilted a little
      g.save();
      g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2); g.clip();
      g.translate(cx, cy); g.rotate(-0.12);
      g.strokeStyle = 'rgba(95,0,0,.55)'; g.lineWidth = h * 0.004;
      for (let k = 1; k <= 3; k++) { g.beginPath(); g.ellipse(0, 0, (r * k) / 3.4, r, 0, 0, Math.PI * 2); g.stroke(); }
      g.beginPath(); g.moveTo(0, -r); g.lineTo(0, r); g.stroke();
      for (let j = -3; j <= 3; j++) {
        const y = (r * j) / 3.6;
        g.beginPath(); g.moveTo(-r, y); g.quadraticCurveTo(0, y + r * 0.08, r, y); g.stroke();
      }
      g.restore();
      // grain: eat the disc away toward the top right, flecks of red scattered past the rim
      const img = g.getImageData(0, 0, w, h), d = img.data;
      const ux = Math.cos(-Math.PI / 4), uy = Math.sin(-Math.PI / 4); // toward top right
      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          const i = (y * w + x) * 4;
          if (!d[i + 3]) continue;
          const dx = (x - cx) / r, dy = (y - cy) / r;
          const along = dx * ux + dy * uy; // -1 .. 1, high = top right
          const rim = Math.hypot(dx, dy);
          if (rim > 1.02) { if (R() < 0.12) d[i + 3] = 0; continue; } // swipe: solid red, a little dry-brush texture
          const p = Math.min(0.85, Math.max(0, (along - 0.15) * 0.75) + Math.max(0, rim - 0.95) * 8); // erosion odds
          const n = R();
          if (n < p * 0.35) d[i + 3] = 0;
          else if (n < p) { d[i] = 236; d[i + 1] = 214; d[i + 2] = 176; } // pale paper speck
          else if (n > 0.985) { d[i] *= 0.7; d[i + 1] *= 0.5; d[i + 2] *= 0.5; } // dark ink speck
        }
      }
      g.putImageData(img, 0, 0);
    },
  },
};

export function drawnPiece(name) {
  const def = pieceDrawers[name];
  if (!def) return null;
  const [w, h] = def.size, c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d');
  if (!g) return null;
  def.draw(g, w, h);
  return toTexture(c);
}

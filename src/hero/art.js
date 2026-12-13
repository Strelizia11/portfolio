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
    g.font = `${Math.round(H * 0.24)}px "Posey", Impact, sans-serif`;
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

import * as THREE from 'three';

// Canvases are 16:9 to match the Canva art. Coordinates below are fractions of W/H,
// laid out like the Canva hero so placeholders read as the real composition.
const W = 2048, H = 1152;

function canvas2d() {
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const g = c.getContext('2d');
  return g ? { c, g } : null;
}

function toTexture(c) {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function blob(g, cx, cy, r, color) {
  g.fillStyle = color;
  for (let i = 0; i < 14; i++) {
    const a = i * 2.4, d = r * 0.6 * ((i * 37) % 10) / 10;
    g.beginPath();
    g.arc(cx + Math.cos(a) * d, cy + Math.sin(a) * d * 0.7, r * 0.45, 0, Math.PI * 2);
    g.fill();
  }
}

const painters = {
  sky(g) {
    const grad = g.createLinearGradient(0, 0, 0, H);
    grad.addColorStop(0, '#e6cfa8'); grad.addColorStop(0.6, '#d9b88c'); grad.addColorStop(1, '#8a5a3a');
    g.fillStyle = grad; g.fillRect(0, 0, W, H);
    g.fillStyle = 'rgba(150,110,80,.55)';
    g.beginPath(); g.moveTo(0, H * 0.75);
    [[.15, .35], [.28, .55], [.42, .2], [.55, .5], [.7, .15], [.85, .45], [1, .3]].forEach(([x, y]) => g.lineTo(W * x, H * y));
    g.lineTo(W, H); g.lineTo(0, H); g.fill();
  },
  mist(g) {
    const grad = g.createLinearGradient(0, H * 0.45, 0, H);
    grad.addColorStop(0, 'rgba(239,226,204,0)'); grad.addColorStop(0.5, 'rgba(239,226,204,.45)'); grad.addColorStop(1, 'rgba(239,226,204,0)');
    g.fillStyle = grad; g.fillRect(0, H * 0.45, W, H * 0.55);
  },
  sun(g) {
    g.fillStyle = '#c8231b';
    g.beginPath(); g.arc(W * 0.42, H * 0.66, H * 0.2, 0, Math.PI * 2); g.fill();
  },
  title(g) {
    g.fillStyle = '#ffffff';
    g.font = `${Math.round(H * 0.2)}px Impact, "Anton", "Arial Narrow", sans-serif`;
    g.textAlign = 'center'; g.textBaseline = 'middle';
    // letters span x 0.1–0.9, centred vertically; scene.js places and sizes this plane
    [...'JHOMAR'].forEach((ch, i) => g.fillText(ch, W * (0.1 + i * 0.16), H * 0.5));
  },
  trees(g) {
    [[.04, .55, .16], [.12, .8, .14], [.9, .45, .18], [.97, .75, .15], [.75, .85, .1]].forEach(([x, y, r]) => blob(g, W * x, H * y, H * r, '#b0442a'));
  },
  portrait(g) {
    g.fillStyle = '#3a3532';
    g.beginPath(); g.ellipse(W * 0.52, H * 0.5, H * 0.1, H * 0.13, 0, 0, Math.PI * 2); g.fill();
    g.beginPath(); g.moveTo(W * 0.32, H); g.quadraticCurveTo(W * 0.36, H * 0.66, W * 0.52, H * 0.64);
    g.quadraticCurveTo(W * 0.68, H * 0.66, W * 0.72, H); g.fill();
  },
  branches(g) {
    g.strokeStyle = '#1e120e'; g.lineWidth = 14; g.lineCap = 'round';
    g.beginPath(); g.moveTo(0, H * 0.12); g.quadraticCurveTo(W * 0.15, H * 0.05, W * 0.3, H * 0.1); g.stroke();
    g.beginPath(); g.moveTo(W, H * 0.08); g.quadraticCurveTo(W * 0.85, H * 0.2, W * 0.72, H * 0.12); g.stroke();
    [[.08, .08], [.22, .06], [.3, .11], [.88, .12], [.76, .1], [.95, .18]].forEach(([x, y]) => blob(g, W * x, H * y, H * 0.07, '#c0391f'));
  },
};

// Drawn stand-in for a layer until its real art exists. Null where canvas is unavailable.
export function placeholderTexture(name) {
  const cv = canvas2d();
  if (!cv || !painters[name]) return null;
  painters[name](cv.g);
  return toTexture(cv.c);
}

// The title is always drawn in code (no text is baked into the art).
export const titleTexture = () => placeholderTexture('title');

// Drawn pieces (placed like image pieces). The sun is a halftone red disc, as in the Canva hero.
const pieceDrawers = {
  sun(g, S) {
    const r = S / 2;
    g.fillStyle = '#c8231b';
    g.beginPath(); g.arc(r, r, r * 0.98, 0, Math.PI * 2); g.fill();
    g.globalCompositeOperation = 'destination-out';
    for (let y = 0; y < S; y += 10) {
      for (let x = (y / 10) % 2 ? 5 : 0; x < S; x += 10) {
        const d = Math.hypot(x - r, y - r) / r; // dots grow toward the rim for a halftone fade
        if (d > 0.55) { g.beginPath(); g.arc(x, y, Math.min(5, (d - 0.55) * 11), 0, Math.PI * 2); g.fill(); }
      }
    }
  },
};

export function drawnPiece(name) {
  const S = 1024, c = document.createElement('canvas');
  c.width = c.height = S;
  const g = c.getContext('2d');
  if (!g || !pieceDrawers[name]) return null;
  pieceDrawers[name](g, S);
  return toTexture(c);
}

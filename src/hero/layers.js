// Back to front. A layer is one full-frame plane — painted in code (`drawn`, see art.js/paint.js)
// or an image (`src`), cover-fit with bleed — or `pieces` placed in Canva frame coordinates: cx = centre x, y = top, h = height,
// all as fractions of the 16:9 frame (width follows the image's own aspect).
// `color` and the drawn placeholder in art.js stand in when art fails to load.
export const LAYERS = [
  { name: 'sky', z: -40, color: '#e9cfa6', drawn: true },
  { name: 'mist', z: -32, color: '#d9b88c', drawn: true },
  { name: 'trees', z: -26, color: '#a8452a', drawn: true },
  // disc centre sits at x 0.41, y 0.69 of the frame (the swipe widens the canvas to the right)
  { name: 'sun', z: -20, color: '#d10d0a', pieces: [{ draw: 'sun', cx: 0.454, y: 0.43, h: 0.52 }] },
  { name: 'title', z: -14, color: '#efe2cc', drawn: true },
  { name: 'portrait', z: -7, color: '#4a4440', pieces: [{ src: '/art/portrait.webp', cx: 0.5, y: 0.35, h: 0.84 }] },
  { name: 'branches', z: -2, color: '#2a1510', drawn: true },
];

export function visibleSize(z, cameraZ, fovDeg, aspect) {
  const h = 2 * Math.tan((fovDeg * Math.PI) / 360) * (cameraZ - z);
  return { w: h * aspect, h };
}

// Cover-fit the art to what the camera sees at depth z, plus bleed so tilt never shows an edge.
export function planeSize(z, cameraZ, fovDeg, aspect, artAspect = 16 / 9, bleed = 1.15) {
  const v = visibleSize(z, cameraZ, fovDeg, aspect);
  if (v.w / v.h > artAspect) {
    const w = v.w * bleed;
    return { w, h: w / artAspect };
  }
  const h = v.h * bleed;
  return { w: h * artAspect, h };
}

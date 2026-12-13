// Back to front. A layer is one full-frame plane: an image (`src`, cover-fit with bleed; its
// aspect in `artAspect`), or a drawing (`drawn`) — or `pieces` placed in Canva frame
// coordinates: cx = centre x, y = top, h = height, as fractions of the 16:9 frame.
// sky and trees are the background painting split by depth (scripts/split-depth.py), so the
// near trees slide over the far mountains as the camera moves.
// `color` and the drawn placeholder in art.js stand in when art fails to load.
export const LAYERS = [
  { name: 'sky', z: -40, color: '#e9cfa6', src: '/art/bg-far.webp', artAspect: 3 / 2 },
  { name: 'trees', z: -26, color: '#a8452a', src: '/art/bg-near.webp', artAspect: 3 / 2 },
  // disc centre sits at x 0.41, y 0.69 of the frame; the image is cropped tight to the disc
  { name: 'sun', z: -20, color: '#d10d0a', pieces: [{ src: '/art/sun.webp', cx: 0.41, y: 0.451, h: 0.478 }] },
  { name: 'title', z: -14, color: '#efe2cc', drawn: true },
  { name: 'portrait', z: -7, color: '#4a4440', pieces: [{ src: '/art/portrait.webp', cx: 0.5, y: 0.35, h: 0.84 }] },
  // the top-left maple mirrored and defocused; overhangs the top-right corner so no edge shows
  { name: 'branches', z: -2, color: '#2a1510', pieces: [{ src: '/art/branch-front.webp', cx: 0.9, y: -0.09, h: 0.34 }] },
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

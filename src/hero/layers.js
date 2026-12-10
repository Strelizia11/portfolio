// Back to front. Placeholder colors stand in until the real art (public/art/<name>.webp) exists.
export const LAYERS = [
  { name: 'sky', z: -40, color: '#e9cfa6' },
  { name: 'mist', z: -30, color: '#d9b48a' },
  { name: 'sun', z: -24, color: '#c8231b' },
  { name: 'title', z: -16, color: '#efe2cc' },
  { name: 'trees', z: -10, color: '#a8452a' },
  { name: 'portrait', z: -6, color: '#4a4440' },
  { name: 'branches', z: -2, color: '#2a1510' },
].map(l => ({ ...l, src: `/art/${l.name}.webp` }));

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

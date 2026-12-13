export function heroMode({ webgl, reducedMotion }) {
  return webgl && !reducedMotion ? 'three' : 'static';
}

export function hasWebGL() {
  try {
    const c = document.createElement('canvas');
    return !!(c.getContext('webgl2') || c.getContext('webgl'));
  } catch {
    return false;
  }
}

// Flat hero: CSS paints the composite art; overlay and buttons stay as they are.
export function applyStaticHero(heroEl) {
  heroEl.classList.add('hero--static');
  document.getElementById('hero-canvas')?.remove(); // fixed backdrop, outside the hero
  // The 3D title is gone, so show the real heading instead.
  heroEl.querySelector('h1')?.classList.replace('sr-only', 'static-title');
}

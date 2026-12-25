export function heroMode({ webgl, reducedMotion }) {
  return webgl && !reducedMotion ? 'three' : 'static';
}

// Cheap first check. A browser that has WebGL 2 but can't start it still ends up with the static
// hero: main.js falls back when the 3D scene fails to start.
export function hasWebGL() {
  return typeof WebGL2RenderingContext !== 'undefined';
}

// Flat hero: CSS paints a still of the scene; overlay and buttons stay as they are.
export function applyStaticHero(heroEl) {
  heroEl.classList.add('hero--static');
  document.getElementById('backdrop')?.remove(); // the fixed 3D layer behind the page, outside the hero
  // The 3D title is gone, so show the real heading instead.
  heroEl.querySelector('h1')?.classList.replace('sr-only', 'static-title');
}

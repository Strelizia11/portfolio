// Cheap first check. A browser that has WebGL 2 but can't start it still ends up with the static
// hero: main.js falls back when the 3D scene fails to start.
export function hasWebGL() {
  return typeof WebGL2RenderingContext !== 'undefined';
}

// Flat hero, for browsers that can't draw the 3D scene: CSS paints a still of it, with the name
// written over it the way the scene does; text and buttons stay as they are.
export function applyStaticHero(heroEl) {
  heroEl.classList.add('hero--static');
  document.getElementById('backdrop')?.remove(); // the fixed 3D layer behind the page, outside the hero
  const name = document.createElement('div'), portrait = new Image();
  name.className = 'still-name';
  name.setAttribute('aria-hidden', 'true'); // the page's real heading is there for screen readers
  for (const letter of 'JHOMAR') name.append(Object.assign(document.createElement('span'), { textContent: letter }));
  portrait.className = 'still-portrait'; // once more, so the name passes behind the head
  portrait.src = '/art/portrait.webp';
  portrait.alt = '';
  heroEl.querySelector('.hero-stage').prepend(name, portrait);
}

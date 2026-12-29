// Devices can ask websites for less motion (on Android: Settings, Accessibility, Remove animations).
// There the page keeps still, unless the visitor turned animations on with the button below.
const KEY = 'animations';
const asked = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

export function keepStill() {
  if (!asked()) return false;
  try { return localStorage.getItem(KEY) !== 'on'; } catch { return true; } // storage can be blocked
}

// Adds that button to the hero, only on devices that ask for less motion.
export function offerMotion(hero, reload = () => location.reload()) {
  if (!asked()) return;
  const still = keepStill();
  try { localStorage.setItem(KEY, still ? 'off' : 'on'); } catch { return; } // could not remember the choice
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'motion-switch';
  button.textContent = still ? 'Turn animations on' : 'Turn animations off';
  button.addEventListener('click', () => {
    localStorage.setItem(KEY, still ? 'on' : 'off');
    reload();
  });
  hero.append(button);
}

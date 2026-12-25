// Phone burger menu (styles.css, max-width 768px). On wider screens the button is hidden and the links sit in the bar.
export function initMenu(header, main = document.querySelector('main')) {
  const btn = header?.querySelector('.nav-toggle');
  const menu = header?.querySelector('.nav-menu');
  if (!btn || !menu) return;

  const setOpen = open => {
    header.classList.toggle('is-open', open);
    document.documentElement.classList.toggle('menu-open', open); // locks page scroll (styles.css)
    btn.setAttribute('aria-expanded', String(open));
    btn.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
    if (main) main.inert = open; // Tab and screen readers stay in the menu
  };

  btn.addEventListener('click', () => setOpen(!header.classList.contains('is-open')));
  menu.addEventListener('click', e => { if (e.target.closest('a')) setOpen(false); });
  document.addEventListener('keydown', e => {
    if (e.key !== 'Escape' || !header.classList.contains('is-open')) return;
    setOpen(false);
    btn.focus();
  });
}

// The bar steps aside while the page is read downwards and returns on the way up, so it is always
// within reach but never sits on the text (styles.css, .is-away).
export function hideWhileReading(header) {
  let from = 0;
  addEventListener('scroll', () => {
    const y = scrollY, step = y - from;
    if (Math.abs(step) < 8) return; // a shaky thumb; steps in one direction still add up
    from = y;
    header.classList.toggle('is-away', step > 0 && y > innerHeight && !header.classList.contains('is-open'));
  }, { passive: true });
}

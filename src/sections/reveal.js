// Each piece of a section fades up as it scrolls in; pieces arriving together cascade.
const PIECES = '.section-title, .project-card, .about-body > p, .about-heading, .edu, .skills li, .certs li, .timeline li, .rates li, .contact-lead, .contact-email, .socials li';

export function revealOnScroll(root = document) {
  if (!window.IntersectionObserver) return;
  const watch = new IntersectionObserver(entries => {
    let i = 0;
    for (const { target, isIntersecting, boundingClientRect } of entries) {
      if (!isIntersecting && boundingClientRect.bottom > 0) continue; // still below the screen
      watch.unobserve(target);
      target.classList.remove('pre-reveal');
      if (!isIntersecting) continue; // already above it (a link jumped past): no entrance
      target.animate?.([{ opacity: 0, translate: '0 24px' }, { opacity: 1, translate: '0 0' }], {
        duration: 500, delay: Math.min(i++ * 40, 200), easing: 'cubic-bezier(.2, .7, .2, 1)', fill: 'backwards',
      });
    }
  }, { rootMargin: '0px 0px -3% 0px' });
  for (const el of root.querySelectorAll(PIECES)) {
    el.classList.add('pre-reveal'); // styles.css
    watch.observe(el);
  }
}

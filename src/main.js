import './styles.css';
import { colourInView, renderProjects, setResumeLink } from './sections/work.js';
import { hideWhileReading, initMenu } from './sections/nav.js';
import { revealOnScroll } from './sections/reveal.js';
import { PROJECTS, RESUME_URL } from './content.js';
import { hasWebGL, applyStaticHero } from './env.js';
import { keepStill, offerMotion } from './motion-choice.js';
import { retryImport } from './retry.js';

const grid = document.querySelector('.work-grid'), header = document.querySelector('.nav');
renderProjects(PROJECTS, grid);
colourInView(grid);
document.querySelectorAll('a[download]').forEach(a => setResumeLink(a, RESUME_URL)); // hero button + phone menu
initMenu(header);
hideWhileReading(header);

const hero = document.getElementById('hero'), still = keepStill();
document.documentElement.classList.toggle('motion-on', !still); // lifts the reduced-motion rules in styles.css
offerMotion(hero.querySelector('.hero-overlay'));
if (!still) revealOnScroll();

if (hasWebGL()) {
  // three.js is most of the site's code: loaded on its own, so the page works before it arrives.
  retryImport(() => import('./hero/start.js')).then(m => m.startHero({ still })).catch(err => {
    console.warn('3D hero unavailable, using the still picture', err);
    applyStaticHero(hero);
  });
} else applyStaticHero(hero);

import './styles.css';
import { colourInView, renderProjects, setResumeLink } from './sections/work.js';
import { hideWhileReading, initMenu } from './sections/nav.js';
import { revealOnScroll } from './sections/reveal.js';
import { PROJECTS, RESUME_URL } from './content.js';
import { heroMode, hasWebGL, applyStaticHero } from './env.js';

const grid = document.querySelector('.work-grid'), header = document.querySelector('.nav');
renderProjects(PROJECTS, grid);
colourInView(grid);
document.querySelectorAll('a[download]').forEach(a => setResumeLink(a, RESUME_URL)); // hero button + phone menu
initMenu(header);
hideWhileReading(header);

const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
if (!reducedMotion) revealOnScroll();

const useStill = () => applyStaticHero(document.getElementById('hero'));
if (heroMode({ webgl: hasWebGL(), reducedMotion }) === 'three') {
  // three.js is most of the site's code: loaded on its own, so the page works before it arrives and
  // visitors who get the still picture never download it.
  import('./hero/start.js').then(m => m.startHero()).catch(err => {
    console.warn('3D hero unavailable, using the still picture', err);
    useStill();
  });
} else useStill();

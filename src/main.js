import './styles.css';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { createHero, INTRO_Z } from './hero/scene.js';
import { cameraRig, overlayAt, tiltFrom } from './hero/motion.js';
import { createLeaves, createMist, leafCount } from './hero/leaves.js';
import { renderProjects, setResumeLink } from './sections/work.js';
import { PROJECTS, RESUME_URL } from './content.js';
import { heroMode, hasWebGL, applyStaticHero } from './env.js';

gsap.registerPlugin(ScrollTrigger);

const heroEl = document.getElementById('hero');
const canvas = document.getElementById('hero-canvas');
const overlay = heroEl.querySelector('.hero-overlay');

function startThreeHero() {
  const hero = createHero(canvas);
  const isMobile = matchMedia('(max-width: 768px)').matches;
  const n = leafCount(isMobile);
  hero.use(cameraRig());
  hero.use(createMist(hero.scene));
  hero.use(createLeaves(hero.scene, Math.round(n / 3), { zMin: -14, zMax: -7, renderOrder: 4.5 }));
  hero.use(createLeaves(hero.scene, n - Math.round(n / 3), { zMin: -5, zMax: 4, renderOrder: 100 }));

  document.fonts?.load('100px "Germania One"').then(() => hero.refreshTitle(), () => {});

  const fit = () => hero.resize(heroEl.clientWidth, heroEl.clientHeight);
  fit();

  // Intro: camera starts 3 units back and settles.
  hero.state.intro = INTRO_Z;
  gsap.to(hero.state, { intro: 0, duration: 1.6, ease: 'power3.out' });

  ScrollTrigger.create({
    trigger: heroEl,
    start: 'top top',
    end: '+=150%',
    pin: true,
    scrub: true,
    onUpdate: s => {
      hero.setProgress(s.progress);
      const o = overlayAt(s.progress);
      overlay.style.opacity = o.opacity;
      overlay.style.filter = o.blurPx ? `blur(${o.blurPx}px)` : '';
      overlay.style.pointerEvents = o.opacity < 0.05 ? 'none' : '';
      canvas.style.opacity = s.progress > 0.8 ? 1 - (s.progress - 0.8) / 0.2 : 1;
    },
  });

  if (matchMedia('(pointer: fine)').matches) {
    heroEl.addEventListener('pointermove', e => {
      const t = tiltFrom(e.clientX, e.clientY, innerWidth, innerHeight);
      hero.setTilt(t.x, t.y);
    }, { passive: true });
    heroEl.addEventListener('pointerleave', () => hero.setTilt(0, 0), { passive: true });
  }

  return { hero, fit };
}

renderProjects(PROJECTS, document.querySelector('.work-grid'));
setResumeLink(document.querySelector('.hero-actions a[download]'), RESUME_URL);

function revealSections() {
  gsap.utils.toArray('.project-card, .section-title, .about-body, .contact-lead, .contact-email, .socials').forEach(el => {
    gsap.from(el, { y: 24, opacity: 0, duration: 0.6, ease: 'power2.out', scrollTrigger: { trigger: el, start: 'top 85%' } });
  });
}

const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

function startStaticHero() {
  applyStaticHero(heroEl);
}

if (heroMode({ webgl: hasWebGL(), reducedMotion }) === 'three') {
  try {
    const { hero, fit } = startThreeHero();
    // Observe the element, not window resize: ScrollTrigger re-sizes the pinned hero after the resize event.
    new ResizeObserver(fit).observe(heroEl);
    // Render only while the hero is on screen and the tab is visible.
    let onScreen = true;
    const sync = () => (onScreen && !document.hidden ? hero.start() : hero.stop());
    new IntersectionObserver(([e]) => { onScreen = e.isIntersecting; sync(); }).observe(heroEl);
    document.addEventListener('visibilitychange', sync);
    sync();
  } catch (err) {
    console.warn('3D hero unavailable, using static hero', err);
    startStaticHero();
  }
} else {
  startStaticHero();
}

if (!reducedMotion) revealSections();

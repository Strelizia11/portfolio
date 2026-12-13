import './styles.css';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { createHero, INTRO_Z } from './hero/scene.js';
import { cameraRig, overlayAt, tiltFrom, END_Z } from './hero/motion.js';
import { createWorld, GROUND, smooth } from './hero/world.js';
import { burnAway } from './hero/burn.js';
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
  const world = createWorld(hero.scene, { isMobile });
  hero.use(world);
  hero.use(createMist(hero.scene));
  hero.use(createLeaves(hero.scene, Math.round(n / 3), { zMin: -14, zMax: -7, renderOrder: 4.5 }));
  hero.use(createLeaves(hero.scene, n - Math.round(n / 3), { zMin: -5, zMax: 4, renderOrder: 100 }));
  hero.use(createLeaves(hero.scene, Math.round(n / 2), { zMin: -22, zMax: -6, yMin: GROUND, yMax: 3, renderOrder: 60 }));

  document.fonts?.load('100px "Posey"').then(() => hero.refreshTitle(), () => {});

  const fit = () => hero.resize(canvas.clientWidth, canvas.clientHeight);
  fit();

  // Intro: camera starts 3 units back and settles.
  hero.state.intro = INTRO_Z;
  gsap.to(hero.state, { intro: 0, duration: 1.6, ease: 'power3.out' });

  // Portrait, title and red sun burn away like paper as the camera pushes in, uncovering the 3D set
  // (the sun stays whole in the hero and is gone in the 3D views, where the ground would cut it).
  const burn = { value: 0 };
  const heroArt = ['title', 'portrait', 'sun'].flatMap(n => [hero.meshes.get(n), ...(hero.pieces.get(n) ?? [])]);
  heroArt.forEach(m => burnAway(m.material, burn));
  // Compile every shader now, so the shrine's first frame mid-transition doesn't stall.
  world.root.visible = true;
  hero.renderer.compile(hero.scene, hero.camera);
  world.root.visible = false;
  const st = ScrollTrigger.create({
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
      burn.value = smooth(0.3, 0.75, s.progress) * 1.05;
      heroArt.forEach(m => { m.material.visible = burn.value < 1.05; }); // fully burnt: skip drawing
    },
  });

  // Past the hero the camera walks the set: one pose per section, eased in between.
  const main = document.querySelector('main');
  const topOf = id => document.getElementById(id).getBoundingClientRect().top + scrollY;
  const setKeys = () => {
    const max = ScrollTrigger.maxScroll(window), cap = y => Math.min(y, max);
    hero.state.keys = [
      { at: st.end, pos: [0, 0, END_Z], look: [0, 0, END_Z - 17] }, // where the hero dolly stops
      { at: cap(topOf('work')), pos: [-0.1, -0.8, -7], look: [-1.9, -0.6, -17] }, // inside the torii run
      { at: cap(topOf('about') - innerHeight * 0.25), pos: [-0.4, -0.6, -10.6], look: [2, -1.5, -16.5] }, // pond and pagoda, right
      { at: max, pos: [-5.6, -0.35, -11.6], look: [-5, -0.4, -20] }, // temple against the sun, right
    ];
  };
  setKeys();
  ScrollTrigger.addEventListener('refresh', setKeys);
  const onScroll = () => {
    hero.state.scrollY = scrollY;
    main.style.setProperty('--scrim', Math.min(1, Math.max(0, (scrollY - st.end) / (innerHeight * 0.6))));
  };
  onScroll();
  addEventListener('scroll', onScroll, { passive: true });

  if (matchMedia('(pointer: fine)').matches) {
    addEventListener('pointermove', e => {
      const t = tiltFrom(e.clientX, e.clientY, innerWidth, innerHeight);
      hero.setTilt(t.x, t.y);
    }, { passive: true });
    document.addEventListener('pointerleave', () => hero.setTilt(0, 0), { passive: true });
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
    new ResizeObserver(fit).observe(canvas);
    // The canvas is the backdrop of every section: render whenever the tab is visible.
    const sync = () => (document.hidden ? hero.stop() : hero.start());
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

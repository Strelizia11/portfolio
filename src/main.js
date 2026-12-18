import './styles.css';
import * as THREE from 'three';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { createHero, INTRO_Z } from './hero/scene.js';
import { cameraRig, overlayAt, tiltFrom, tiltFromGyro, END_Z } from './hero/motion.js';
import { createWorld, GROUND, smooth } from './hero/world.js';
import { burnAway } from './hero/burn.js';
import { createLeaves, createMist, leafCount } from './hero/leaves.js';
import { renderProjects, setResumeLink } from './sections/work.js';
import { initMenu } from './sections/nav.js';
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
  // Every band draws between the title (layer 3) and the portrait (layer 4), so leaves never cross the portrait.
  const BEHIND_PORTRAIT = 3.5;
  hero.use(createLeaves(hero.scene, Math.round(n / 3), { zMin: -14, zMax: -7, renderOrder: BEHIND_PORTRAIT }));
  hero.use(createLeaves(hero.scene, n - Math.round(n / 3), { zMin: -5, zMax: 4, renderOrder: BEHIND_PORTRAIT }));
  hero.use(createLeaves(hero.scene, Math.round(n / 2), { zMin: -22, zMax: -6, yMin: GROUND, yMax: 3, renderOrder: BEHIND_PORTRAIT }));

  document.fonts?.load('100px "Posey"').then(() => hero.refreshTitle(), () => {});

  // Intro: camera starts 3 units back and settles.
  hero.state.intro = INTRO_Z;
  gsap.to(hero.state, { intro: 0, duration: 1.6, ease: 'power3.out' });

  // Portrait, title and red sun burn away like paper as the camera pushes in, uncovering the 3D set
  // (the sun stays whole in the hero and is gone in the 3D views, where the ground would cut it).
  const burn = { value: 0 };
  const heroArt = ['title', 'portrait', 'sun'].flatMap(n => [hero.meshes.get(n), ...(hero.pieces.get(n) ?? [])]);
  heroArt.forEach(m => burnAway(m.material, burn));
  // Contact: the portrait burns back in (centre first, ember edge spreading out) over the temple.
  // It rides the camera, so it holds its place on screen whatever the camera pose.
  const burnIn = { value: 1.05 };
  let contactPortrait = null;
  // Contact has its own photo, separate from the hero portrait.
  Promise.all([hero.ready, new THREE.TextureLoader().loadAsync('/art/portrait-contact.webp')]).then(([, map]) => {
    const src = hero.pieces.get('portrait')?.[0];
    if (!src) return;
    map.colorSpace = THREE.SRGBColorSpace;
    contactPortrait = new THREE.Mesh(src.geometry, burnAway(new THREE.MeshBasicMaterial({ map, transparent: true, depthTest: false, depthWrite: false, fog: false }), burnIn));
    contactPortrait.userData.aspect = map.image.width / map.image.height;
    contactPortrait.renderOrder = 99; // after the lantern halos (50) and every leaf band (3.5)
    contactPortrait.visible = false;
    hero.camera.add(contactPortrait);
    placeContactPortrait();
  });
  hero.scene.add(hero.camera); // camera children only render if the camera is in the scene
  const placeContactPortrait = () => {
    if (!contactPortrait) return;
    const H = 2 * Math.tan((hero.camera.fov * Math.PI) / 360) * 3, W = H * hero.camera.aspect; // screen at 3 units out
    const a = contactPortrait.userData.aspect;
    // Wide: bottom-right, clear of the text column. Narrow (text spans the width): bottom-centre, in
    // the room #contact leaves below its links (styles.css).
    const narrow = innerWidth <= 768, h = narrow ? Math.min(H * 0.4, (W * 0.9) / a) : Math.min(H * 0.78, (W * 0.4) / a);
    contactPortrait.scale.set(h * a, h, 1);
    contactPortrait.position.set(narrow ? 0 : W * 0.47 - (h * a) / 2, (h - H) / 2, -3);
  };

  const fit = () => { hero.resize(canvas.clientWidth, canvas.clientHeight); placeContactPortrait(); };
  fit();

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
    const c = topOf('contact');
    contactSpan = [c - innerHeight * 0.9, Math.min(max, c - innerHeight * 0.2)]; // fully in by the time Contact is up
  };
  let contactSpan = [Infinity, Infinity];
  setKeys();
  ScrollTrigger.addEventListener('refresh', setKeys);
  const onScroll = () => {
    hero.state.scrollY = scrollY;
    main.style.setProperty('--scrim', Math.min(1, Math.max(0, (scrollY - st.end) / (innerHeight * 0.6))));
    burnIn.value = 1.05 * (1 - smooth(contactSpan[0], contactSpan[1], scrollY));
    if (contactPortrait) contactPortrait.visible = burnIn.value < 1.05;
  };
  onScroll();
  addEventListener('scroll', onScroll, { passive: true });

  if (matchMedia('(pointer: fine)').matches) {
    addEventListener('pointermove', e => {
      const t = tiltFrom(e.clientX, e.clientY, innerWidth, innerHeight);
      hero.setTilt(t.x, t.y);
    }, { passive: true });
    document.addEventListener('pointerleave', () => hero.setTilt(0, 0), { passive: true });
  } else if (window.DeviceOrientationEvent) {
    // Phones: tilt with the gyro. shortcut: portrait only; in landscape the axes are swapped.
    let beta0 = null;
    const onTilt = e => {
      if (e.beta == null || e.gamma == null) return;
      beta0 = beta0 == null ? e.beta : beta0 + (e.beta - beta0) * 0.02; // rest angle slowly follows how it's held
      const t = tiltFromGyro(e.beta, e.gamma, beta0);
      hero.setTilt(t.x, t.y);
    };
    const listen = () => addEventListener('deviceorientation', onTilt, { passive: true });
    // iOS only gives sensor data after the visitor allows it, which must follow a tap.
    if (typeof DeviceOrientationEvent.requestPermission === 'function') {
      addEventListener('touchend', () => DeviceOrientationEvent.requestPermission().then(r => r === 'granted' && listen(), () => {}), { once: true });
    } else listen();
  }

  return { hero, fit };
}

renderProjects(PROJECTS, document.querySelector('.work-grid'));
document.querySelectorAll('a[download]').forEach(a => setResumeLink(a, RESUME_URL)); // hero button + phone menu
initMenu(document.querySelector('.nav'));

function revealSections() {
  // Each piece fades up as it scrolls in; pieces arriving together cascade.
  const sel = '.section-title, .project-card, .about-body > p, .about-heading, .edu, .skills li, .certs li, .timeline li, .rates li, .contact-lead, .contact-email, .socials li';
  gsap.set(sel, { opacity: 0, y: 24 });
  ScrollTrigger.batch(sel, {
    start: 'top 88%',
    once: true,
    // clearProps: an inline transform left behind would override the cards' CSS hover lift
    onEnter: els => gsap.to(els, { opacity: 1, y: 0, duration: 0.6, ease: 'power2.out', stagger: 0.07, overwrite: true, clearProps: 'transform,opacity' }),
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

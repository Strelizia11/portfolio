import { createHero, openingGlide } from './scene.js';
import { cameraRig, overlayAt, storyAt, tourKeys, viewAt } from './motion.js';
import { createWorld, GROUND } from './world.js';
import { createLeaves, createMist, leafCount } from './leaves.js';
import { createContactPortrait } from './contact-portrait.js';
import { burnAway } from './burn.js';
import { followViewer } from './gyro.js';
import { warmUp } from './warm-up.js';
import { loadArt } from './textures.js';

const $ = id => document.getElementById(id);
const sleep = ms => new Promise(r => setTimeout(r, ms));
// Long work is cut into slices: after 8 ms of it, the browser first gets a moment to draw and respond.
// (Not requestIdleCallback: while the scene is being drawn there is hardly any idle time to wait for.)
let sliceEnd = 0;
const breathe = async () => {
  if (performance.now() < sliceEnd) return;
  await sleep(0);
  sliceEnd = performance.now() + 8;
};

// The 3D scene behind the page: shows the hero once its art is in, ties it to scrolling and to where
// the viewer looks from, then adds the set for the sections. Rejects where WebGL can't start.
// `still` is for visitors who asked for less motion: the same scene as still views, one per section.
export async function startHero({ still = false } = {}) {
  const canvas = $('hero-canvas'), scrim = $('scrim'), heroEl = $('hero');
  const stage = heroEl.querySelector('.hero-stage'), overlay = heroEl.querySelector('.hero-overlay');
  const words = [...overlay.children].filter(el => !el.matches('.sr-only'));
  const isMobile = matchMedia('(max-width: 768px), (max-height: 500px)').matches;

  // The name is drawn in its own font. If that is slow, start without it and redraw when it comes.
  const font = document.fonts.load('100px "Posey"');
  const titleFont = Promise.race([font.then(() => true), sleep(3000)]);
  const hero = createHero(canvas, { titleFont });
  titleFont.then(inTime => inTime || font.then(() => { hero.refreshTitle(); if (still) hero.renderOnce(); })).catch(() => {});
  const { renderer, scene, camera } = hero;
  scene.add(camera); // things hung from the camera only show if it is in the scene

  if (!still) hero.use(openingGlide());
  hero.use(cameraRig({ still }));
  hero.use(createMist(scene));
  // Every band draws between the title (layer 3) and the portrait (layer 4), so leaves never cross the portrait.
  const n = leafCount(isMobile), renderOrder = 3.5;
  hero.use(createLeaves(scene, Math.round(n / 3), { zMin: -14, zMax: -7, renderOrder }));
  hero.use(createLeaves(scene, n - Math.round(n / 3), { zMin: -5, zMax: 4, renderOrder }));
  hero.use(createLeaves(scene, Math.round(n / 2), { zMin: -22, zMax: -6, yMin: GROUND, yMax: 3, renderOrder }));

  // Portrait, title and red sun burn away like paper as the camera pushes in, uncovering the 3D set
  // (the sun stays whole in the hero and is gone in the 3D views, where the ground would cut it).
  const burn = { value: 0 }, burnIn = { value: 1.05 };
  const heroArt = ['title', 'portrait', 'sun'].flatMap(name => [hero.meshes.get(name), ...(hero.pieces.get(name) ?? [])]);
  heroArt.forEach(m => burnAway(m.material, burn));

  // Scrolling tells the story: motion.js says what each position means, this applies it.
  let page, live = false;
  const show = y => {
    const now = storyAt(y, page), text = overlayAt(now.progress);
    hero.setScroll(y, now.progress);
    overlay.style.opacity = text.opacity;
    overlay.style.pointerEvents = text.opacity < 0.05 ? 'none' : '';
    words.forEach(el => { el.style.filter = text.blurPx && text.opacity ? `blur(${text.blurPx}px)` : ''; });
    scrim.style.opacity = now.scrim;
    burn.value = now.burn;
    burnIn.value = now.contact;
    heroArt.forEach(m => { m.material.visible = now.burn < 1.05; }); // fully burnt: skip drawing
  };
  // Still views change out of sight: the picture fades out, the scene moves on, it fades back in.
  let current, fading;
  const showView = () => {
    const before = current, place = () => show(current && hero.state.keys[current - 1].at);
    current = viewAt(scrollY, page);
    if (current === before || !live) return place();
    canvas.classList.remove('is-live');
    overlay.style.opacity = 0;
    clearTimeout(fading);
    fading = setTimeout(() => { place(); hero.renderOnce(); canvas.classList.add('is-live'); }, 300); // styles.css fades as long
  };
  const onScroll = still ? showView : () => show(Math.max(0, scrollY));
  const measure = () => {
    const top = id => $(id).getBoundingClientRect().top + scrollY, view = stage.offsetHeight;
    page = { view, heroEnd: heroEl.offsetHeight - view, max: document.documentElement.scrollHeight - view, work: top('work'), about: top('about'), contact: top('contact') };
    hero.state.keys = tourKeys(page);
    onScroll();
  };
  addEventListener('scroll', onScroll, { passive: true });
  hero.resize(canvas.clientWidth, canvas.clientHeight);
  measure();
  new ResizeObserver(measure).observe(document.querySelector('main')); // fonts and pictures move the sections as they load
  if (!still) followViewer(hero.setEye);

  // The set only shows further down, and working out its shapes takes a while. That starts now, while
  // the pictures download; once they are in it holds until the hero's opening has mostly played.
  let hold;
  const set = createWorld(scene, { isMobile, still, pause: async () => { await hold; await breathe(); } });
  set.catch(() => {}); // addSet reports it

  // Hands pictures and shaders to the graphics card ahead of their first frame, one at a time.
  const prepare = async root => {
    const maps = new Set();
    root.traverse(o => { if (o.material?.map) maps.add(o.material.map); });
    for (const map of maps) { renderer.initTexture(map); await breathe(); }
    await Promise.race([renderer.compileAsync(root, camera, scene), sleep(5000)]); // go on even if the graphics driver never reports back
  };
  await hero.ready;
  let opened;
  hold = new Promise(r => { opened = r; });
  await prepare(scene);

  // Render whenever the tab is visible: the canvas is the backdrop of every section. Still views are
  // drawn once each, and again when something in them changed.
  const sync = () => (document.hidden ? hero.stop() : still ? hero.renderOnce() : hero.start());
  document.addEventListener('visibilitychange', sync);
  sync();
  hero.renderOnce();
  canvas.classList.add('is-live'); // fades in over the still backdrop (styles.css)
  live = true;
  if (still) setTimeout(() => { $('backdrop').style.background = 'none'; }, 1000); // from now on views change through black
  // A lost graphics context comes back by itself (three.js restores it); show the still until then.
  canvas.addEventListener('webglcontextlost', () => canvas.classList.remove('is-live'));
  canvas.addEventListener('webglcontextrestored', () => { sync(); canvas.classList.add('is-live'); });
  new ResizeObserver(() => {
    if (canvas.clientWidth === hero.state.w && canvas.clientHeight === hero.state.h) return;
    hero.resize(canvas.clientWidth, canvas.clientHeight);
    hero.renderOnce(); // resizing empties the canvas: fill it before the browser paints
  }).observe(canvas);

  const addSet = async () => {
    const scrolled = new Promise(r => addEventListener('scroll', r, { once: true, passive: true }));
    if (!scrollY) await Promise.race([sleep(1000), scrolled]); // by then the opening has only a crawl left to do
    opened();
    const world = await set;
    await prepare(world.root);
    if (!still) {
      const warm = warmUp(renderer, scene, world.root);
      hero.use(warm);
      await warm.finished;
    }
    hero.use(world);
    if (still) hero.renderOnce();
    const portrait = createContactPortrait(camera, await loadArt('/art/portrait-contact.webp'), burnIn);
    await prepare(camera);
    hero.use(portrait);
    if (still) hero.renderOnce();
    else hero.keepUp();
  };
  addSet().catch(err => console.warn('Part of the 3D scene is missing', err)); // the painting behind it still shows
}

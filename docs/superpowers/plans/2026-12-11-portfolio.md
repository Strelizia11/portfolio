# Jhomar Portfolio Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A static portfolio site whose hero is a Three.js depth scene built from Jhomar's Canva art (camera push-in on scroll, mouse tilt, falling maple leaves, mist), followed by fast plain-HTML Work / About / Contact sections.

**Architecture:** Vite + vanilla JS. The hero is a pinned `<canvas>` with textured planes at fixed Z depths. Pure functions (layer sizing, framing, scroll mapping, tilt, leaf stepping) live in small modules with Vitest tests; `scene.js` wires them to Three.js and GSAP ScrollTrigger. DOM text overlays the canvas. The fallback (no WebGL / reduced motion) is a static text-free composite image under the same DOM overlay.

**Tech Stack:** Vite, Three.js, GSAP + ScrollTrigger, Vitest (+ jsdom), plain CSS.

**Spec:** `docs/superpowers/specs/2026-12-11-portfolio-design.md`

## Global Constraints

- Every visual element comes from Jhomar's Canva hero image; Kage is motion reference only. No Kage code or assets.
- No text baked into layer PNGs; all words are DOM text.
- Layer order back→front: `sky`, `mist`, `sun`, `title`, `trees`, `portrait`, `branches`.
- Hero scroll length: 1–2 viewport heights (use 150vh pinned).
- Pixel ratio capped at 2; render only while hero is visible and tab is visible.
- `prefers-reduced-motion: reduce` → static hero, no leaves, no camera motion.
- No WebGL → flat composite `public/art/fallback.webp` + same overlay.
- Palette from Canva: cream `#efe2cc`, rust `#b5835a`, ink `#0b0b0b`, maple red `#c8231b`. Static `dist/` output.
- Until real art exists, each layer is a flat placeholder color plane at its depth.

## Review Focus

1. Missing or failed layer image → that layer keeps its placeholder color; the page never breaks. (Task 3 test)
2. Portrait phone (375×812) → portrait and sun centered, no layer edge visible at max tilt. (Task 2 test)
3. Resize / orientation change mid-scroll → camera framing recomputed, no stretched planes. (Task 3 test)
4. WebGL unavailable or reduced motion → fallback hero shown, overlay buttons still work. (Task 6 test)
5. Empty projects list → Work section shows a "Projects coming soon" line, not an empty grid. (Task 5 test)

---

### Task 1: Project scaffold

**Files:**
- Create: `package.json`, `vite.config.js`, `index.html`, `src/main.js`, `src/styles.css`, `.gitignore`, `tests/smoke.test.js`

**Interfaces:**
- Produces: `npm run dev`, `npm run build`, `npm test` (vitest run, environment jsdom).

- [ ] **Step 1:** `git init`; `npm init -y`; `npm i three gsap`; `npm i -D vite vitest jsdom`. Scripts: `dev: vite`, `build: vite build`, `test: vitest run`. `vite.config.js` sets `test.environment = 'jsdom'`. `.gitignore`: `node_modules`, `dist`.
- [ ] **Step 2:** Write `tests/smoke.test.js`: `expect(1 + 1).toBe(2)`. Run `npm test` → PASS.
- [ ] **Step 3:** `index.html` skeleton: `<header class="nav">` (Work / About / Contact anchors), `<section id="hero">` containing `<canvas id="hero-canvas">` and `<div class="hero-overlay">`, `<section id="work">`, `<section id="about">`, `<section id="contact">`, `<aside class="side-tab">創造の世界 · A world of creation</aside>`. `main.js` imports `styles.css`.
- [ ] **Step 4:** `npm run build` → exits 0, `dist/index.html` exists.
- [ ] **Step 5:** Commit `chore: scaffold vite project`.

### Task 2: Layer config, plane sizing and framing (pure)

**Files:**
- Create: `src/hero/layers.js`, `src/hero/framing.js`
- Test: `tests/layers.test.js`, `tests/framing.test.js`

**Interfaces:**
- Produces:
  - `LAYERS: Array<{ name: string, src: string, z: number, color: string }>` in back→front order, `src` = `/art/<name>.webp`, z from `-40` (sky) to `-2` (branches).
  - `visibleSize(z: number, cameraZ: number, fovDeg: number, aspect: number) => { w: number, h: number }` — frustum size at depth z.
  - `planeSize(z, cameraZ, fovDeg, aspect, artAspect = 16/9, bleed = 1.15) => { w, h }` — covers the visible area (cover-fit to `artAspect`) times `bleed`.
  - `frameFor(aspect: number) => { cameraZ: number, offsetX: number, offsetY: number }` — landscape (`aspect >= 1`) → `{cameraZ: 10, offsetX: 0, offsetY: 0}`; portrait → `cameraZ` closer so frame centers on portrait/sun (`offsetX: 0`, `cameraZ < 10`).

- [ ] **Step 1: Failing tests**
```js
test('layers ordered back to front', () => {
  expect(LAYERS.map(l => l.name)).toEqual(['sky','mist','sun','title','trees','portrait','branches']);
  for (let i = 1; i < LAYERS.length; i++) expect(LAYERS[i].z).toBeGreaterThan(LAYERS[i-1].z);
});
test('plane covers frustum with bleed', () => {
  const v = visibleSize(-40, 10, 36, 16/9), p = planeSize(-40, 10, 36, 16/9);
  expect(p.w).toBeGreaterThanOrEqual(v.w * 1.15 - 1e-6);
  expect(p.h).toBeGreaterThanOrEqual(v.h * 1.15 - 1e-6);
});
test('portrait framing moves camera closer', () => {
  expect(frameFor(375/812).cameraZ).toBeLessThan(frameFor(16/9).cameraZ);
});
test('portrait at max tilt still covered', () => {
  const f = frameFor(375/812), v = visibleSize(-2, f.cameraZ, 36, 375/812), p = planeSize(-2, f.cameraZ, 36, 375/812);
  expect(p.w - v.w).toBeGreaterThan(0); // bleed headroom exists for tilt
});
```
- [ ] **Step 2:** `npm test` → FAIL (modules missing).
- [ ] **Step 3:** Implement. `visibleSize`: `h = 2 * tan(fov/2) * (cameraZ - z)`, `w = h * aspect`.
- [ ] **Step 4:** `npm test` → PASS.
- [ ] **Step 5:** Commit `feat(hero): layer config and framing math`.

### Task 3: Hero scene with placeholder layers

**Files:**
- Create: `src/hero/scene.js`, `public/art/.gitkeep`
- Test: `tests/scene.test.js`

**Interfaces:**
- Consumes: `LAYERS`, `planeSize`, `frameFor` (Task 2).
- Produces: `createHero(canvas: HTMLCanvasElement, { loader? }) => { setProgress(p: number): void, setTilt(x: number, y: number): void, resize(w: number, h: number): void, start(): void, stop(): void, meshes: Map<string, THREE.Mesh>, camera: THREE.PerspectiveCamera }`.

- [ ] **Step 1: Failing tests** (inject a fake loader and stub `WebGLRenderer` via a `renderer` option so jsdom can run):
```js
test('missing image keeps placeholder color', async () => {
  const hero = createHero(canvas, { renderer: fakeRenderer, loader: { loadAsync: () => Promise.reject(new Error('404')) } });
  await hero.ready;
  expect(hero.meshes.get('sky').material.color.getHexString()).toBe(LAYERS[0].color.slice(1));
});
test('resize recomputes framing', () => {
  const hero = createHero(canvas, { renderer: fakeRenderer, loader: okLoader });
  hero.resize(375, 812);
  expect(hero.camera.aspect).toBeCloseTo(375/812);
  expect(hero.camera.position.z).toBeCloseTo(frameFor(375/812).cameraZ);
});
```
(`createHero` also exposes `ready: Promise<void>` resolving after all textures settle.)
- [ ] **Step 2:** `npm test` → FAIL.
- [ ] **Step 3:** Implement: `PerspectiveCamera(36)`, `FogExp2(0xefe2cc, 0.012)`, one `PlaneGeometry` mesh per layer with `MeshBasicMaterial({ color, transparent: true })`; on texture load set `map` and color to white; on error keep color. `setPixelRatio(Math.min(devicePixelRatio, 2))`. `start/stop` control a rAF loop.
- [ ] **Step 4:** `npm test` → PASS. `npm run dev`: hero shows colored stacked planes.
- [ ] **Step 5:** Commit `feat(hero): three.js layered scene with placeholders`.

### Task 4: Motion — scroll push-in, pointer tilt, leaves, mist

**Files:**
- Create: `src/hero/motion.js`, `src/hero/leaves.js`
- Modify: `src/hero/scene.js` (add leaves + mist, apply progress/tilt), `src/main.js` (wire ScrollTrigger + pointer)
- Test: `tests/motion.test.js`, `tests/leaves.test.js`

**Interfaces:**
- Produces:
  - `cameraZAt(progress: number, startZ: number) => number` — `progress` clamped to [0,1]; at 0 returns `startZ`, at 1 returns `-3` (just past `branches`).
  - `overlayAt(progress) => { opacity: number, blurPx: number }` — opacity 1→0 over progress 0–0.4, blur 0→8.
  - `tiltFrom(px, py, w, h, max = 0.04) => { x, y }` — radians, center → 0, edges → ±max.
  - `stepLeaf(leaf: {x,y,z,vy,spin,rot}, dt: number, bounds: {top,bottom}) => leaf` — falls by `vy*dt`, rotates; below `bounds.bottom` respawns at `bounds.top`.
  - `leafCount(isMobile: boolean) => 120 | 40`.

- [ ] **Step 1: Failing tests**
```js
expect(cameraZAt(0, 10)).toBe(10); expect(cameraZAt(1, 10)).toBe(-3); expect(cameraZAt(2, 10)).toBe(-3);
expect(overlayAt(0)).toEqual({ opacity: 1, blurPx: 0 }); expect(overlayAt(0.4).opacity).toBe(0);
expect(tiltFrom(50, 50, 100, 100)).toEqual({ x: 0, y: 0 }); expect(Math.abs(tiltFrom(100, 50, 100, 100).y)).toBeCloseTo(0.04);
const l = stepLeaf({ x:0, y:-100, z:-5, vy:1, spin:1, rot:0 }, 1, { top: 20, bottom: -20 }); expect(l.y).toBe(20);
expect(leafCount(true)).toBe(40);
```
- [ ] **Step 2:** `npm test` → FAIL.
- [ ] **Step 3:** Implement. In `main.js`: `ScrollTrigger.create({ trigger: '#hero', start: 'top top', end: '+=150%', pin: true, scrub: true, onUpdate: s => hero.setProgress(s.progress) })`; apply `overlayAt` to `.hero-overlay`. Pointer tilt only when `matchMedia('(pointer: fine)')`, eased 0.08 per frame. Leaves: one `InstancedMesh` of small red quads (procedural maple texture drawn on a canvas). Mist: 2 large semi-transparent cream planes drifting slowly in x. Intro on load: camera tweens from `startZ + 3` to `startZ` over 1.6s, `power3.out`.
- [ ] **Step 4:** `npm test` → PASS. `npm run dev`: scroll pushes through layers, overlay fades, leaves fall.
- [ ] **Step 5:** Commit `feat(hero): scroll push-in, tilt, leaves, mist`.

### Task 5: Overlay and sections content

**Files:**
- Create: `src/content.js`, `src/sections/work.js`
- Modify: `index.html`, `src/styles.css`
- Test: `tests/work.test.js`

**Interfaces:**
- Produces: `PROJECTS: Array<{ title, blurb, image, tags: string[], live?: string, code?: string }>` (2 placeholder entries); `renderProjects(list, el: HTMLElement) => void`.

- [ ] **Step 1: Failing tests**
```js
test('renders a card per project with links', () => { renderProjects([{title:'A',blurb:'b',image:'x.webp',tags:['js'],live:'https://a'}], el);
  expect(el.querySelectorAll('.project-card').length).toBe(1); expect(el.querySelector('a[href="https://a"]')).not.toBeNull(); });
test('empty list shows coming soon', () => { renderProjects([], el); expect(el.textContent).toContain('Projects coming soon'); });
```
- [ ] **Step 2:** `npm test` → FAIL.
- [ ] **Step 3:** Implement `renderProjects` with `textContent` (no innerHTML from data). Hero overlay copy verbatim from Canva: "FROM IMAGINATION / INTO REALITY", "FULL STACK DEVELOPER", "I'm Jhomar Salazar. A creative eye, a full stack mindset, and a drive to build thoughtful digital experiences.", buttons "View my work" (→ `#work`) and "Download resume" (→ `/resume.pdf`, `download`). Big "J H O M A R" as DOM text behind the portrait plane is not possible across canvas, so the `title` layer is a canvas-drawn texture of "JHOMAR" in the hero scene (Task 3 placeholder becomes a CanvasTexture here). About and Contact: placeholder bio, `mailto:` link, GitHub, LinkedIn. Fonts: match Canva (condensed display for title/nav, serif small-caps for blurb) via Google Fonts. Scroll-in reveal for cards with ScrollTrigger (`y: 24 → 0`, `opacity 0 → 1`, 0.6s).
- [ ] **Step 4:** `npm test` → PASS. Visual check at 1280×800 and 375×812: text readable over scene.
- [ ] **Step 5:** Commit `feat: hero overlay and work/about/contact sections`.

### Task 6: Fallbacks and performance guards

**Files:**
- Create: `src/env.js`
- Modify: `src/main.js`, `src/styles.css`
- Test: `tests/env.test.js`

**Interfaces:**
- Produces: `heroMode({ webgl: boolean, reducedMotion: boolean }) => 'three' | 'static'`; `hasWebGL() => boolean`.

- [ ] **Step 1: Failing tests**
```js
expect(heroMode({ webgl: false, reducedMotion: false })).toBe('static');
expect(heroMode({ webgl: true, reducedMotion: true })).toBe('static');
expect(heroMode({ webgl: true, reducedMotion: false })).toBe('three');
```
Plus a jsdom test: with mode `'static'`, `main` adds class `hero--static` to `#hero` and `.hero-overlay a[href="#work"]` exists.
- [ ] **Step 2:** `npm test` → FAIL.
- [ ] **Step 3:** Implement. Static mode: no canvas, `#hero` background `url(/art/fallback.webp)` (placeholder gradient until art exists), no pin. Three mode: `IntersectionObserver` on `#hero` → `hero.start()/stop()`; `visibilitychange` → stop when hidden; `resize` → `hero.resize`.
- [ ] **Step 4:** `npm test` → PASS. In browser with DevTools "Emulate prefers-reduced-motion" → static hero.
- [ ] **Step 5:** Commit `feat: static fallback and render guards`.

### Task 7: Real art drop-in (blocked on Jhomar's exports)

**Files:**
- Add: `public/art/{sky,mist,sun,trees,portrait,branches}.webp`, `public/art/fallback.webp`, `public/resume.pdf`
- Modify: `src/hero/layers.js` (z tuning), `src/content.js`

- [ ] **Step 1:** Cut layers from the highest-res Canva export (or use its separate elements), fill uncovered areas, extend ~15% bleed on all sides, remove baked text, export WebP ≤ 400 KB each, width ≥ 2560.
- [ ] **Step 2:** Tune z values so the rest frame matches the Canva composition at 1280×800; verify at 375×812 and max tilt that no edge shows.
- [ ] **Step 3:** `npm test` and `npm run build` → PASS; `dist/` total < 5 MB.
- [ ] **Step 4:** Commit `feat: real hero art and content`.

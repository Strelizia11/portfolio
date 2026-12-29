# Jhomar Salazar — Portfolio Site Design

Date: 2026-12-11
Status: draft, awaiting approval

## Intent

A personal portfolio for Jhomar Salazar, full stack developer. It has two jobs:

1. **Prove the craft.** The opening must feel like a real 3D scene: the kind of
   depth and atmosphere shown in the "Kage" reference
   (animatedwebs.com/ui/landing-pages/kage.html: a Three.js world, scroll-driven
   camera, falling maple leaves, fog, text that fades/blurs in and out).
2. **Get people to the work fast.** The audience is people hiring him (recruiters,
   hiring managers, freelance clients). The projects and the résumé must be one
   scroll or one click away from the first screen.

The look is Jhomar's existing Canva hero (Japanese autumn valley, red maples,
red sun, huge spaced "J H O M A R" behind his portrait, "From imagination into
reality", vertical 創造の世界 / "A world of creation" tab).

## Goals

- A 3D hero built from the Canva artwork, split into depth layers in a
  Three.js scene, with camera push-in, mouse tilt, falling maple leaves and mist.
- After the hero (about 1–2 screens of scroll), a fast, plain-HTML site:
  Work, About, Contact, in the same visual language.
- Works and looks good on phones, not just desktop.
- Static site, cheap to host.

## Non-goals

- A full scroll-through 3D world (option A). Rejected: too much 3D content
  work, heavy on phones, buries the projects behind the journey.
- CMS, blog, backend, accounts, analytics dashboards.
- Copying Kage's code or assets. It is only a reference for feel; the scene is
  built from Jhomar's own art.

## Anti-goals (failure even if it "works")

- A visitor can't find projects or the résumé within ~10 seconds.
- The hero stutters or the page takes long to show anything on a mid-range
  phone.
- It reads as flat CSS parallax rather than depth.
- Text over the scene is hard to read.

## Approaches considered

| | Approach | Trade-off |
|---|---|---|
| A | Full Three.js world; scroll flies the camera through scenes, each section is a stop | Biggest wow; most work, heaviest, content buried |
| **B (chosen)** | **3D hero from Canva layers in Three.js, then normal HTML sections** | Wow where people actually look, reuses existing art, work is one scroll away; less "journey" |
| C | 2.5D CSS/GSAP parallax, no WebGL | Lightest; reads as parallax, misses the reference |

Jhomar picked **B**.

## Design

### Stack (builder's call, as proposed)

Vite, vanilla JS (no framework), Three.js, GSAP + ScrollTrigger. Output is a
static `dist/` folder deployable to Vercel/Netlify/GitHub Pages.

### Hero scene

- **Layers** (PNG with transparency, exported from Canva by Jhomar), back to front:
  1. sky + far mountains
  2. mid mountains / mist band
  3. red sun (the halftone disc)
  4. "J H O M A R" title (could be real text/SDF or the PNG; builder's call)
  5. mid trees
  6. Jhomar portrait cutout
  7. foreground branches framing the edges
- Each layer is a textured plane at its own Z depth, scaled so that at rest the
  camera sees exactly the Canva composition.
- **On load:** short intro: camera starts slightly back and eases in; title
  letters settle.
- **On scroll (pinned hero, ~1–2 viewport heights):** camera dollies forward
  through the layers: foreground branches slide past the edges, the title
  and portrait part, and the scene fades/blurs into the Work section.
- **Mouse:** small camera tilt/shift toward the pointer (eased). On touch
  devices, no tilt (optionally device orientation; builder's call).
- **Atmosphere:** instanced falling maple-leaf sprites with drift and spin;
  thin mist planes; soft fog.
- **HTML overlay** (real DOM text, not in the canvas): nav (Work / About /
  Contact), "From imagination into reality", "Full stack developer" blurb,
  "View my work" and "Download resume" buttons, vertical 創造の世界 tab.
  These fade out as the camera pushes in.

### Sections after the hero (plain HTML/CSS)

- **Work:** project cards (image, title, one-line description, tech tags,
  live and code links). Light scroll-in reveals.
- **About:** short bio, skills/stack, maybe a photo.
- **Contact:** email link plus social links (GitHub, LinkedIn). No form
  backend in v1.
- Same palette (cream, rust red, ink black, maple red) and fonts as the Canva
  design; the 創造の世界 tab stays as a fixed side element.

### Performance and fallbacks

- Compress layer textures (WebP/KTX2), cap pixel ratio at 2, limit leaf count
  on mobile.
- If WebGL is unavailable, show the flat Canva hero image with the same DOM
  overlay.
- `prefers-reduced-motion`: the same 3D scene as still views, one per section: no
  camera travel, tilt or drifting leaves. A button in the hero turns animations on.
- A download that breaks off is asked for again before falling back to the flat image.
- Render only while the hero is in view.

## Source art (updated by Jhomar, 2026-12-11)

The scenery is Jhomar's background painting (art-src/background.webp), **upscaled 4x with
Real-ESRGAN (realesrgan-x4plus)** and **split into depth layers** by scripts/split-depth.py:
a far plate (sky and peaks, with a soft haze fill where the near layer covers it) and a near
layer (side maples, cliffs, valley floor), so the trees slide over the mountains as the camera
moves. Layers made from the same picture leave no cut-out edge. A mirrored, defocused copy of
the top-left maple is the foreground branch. The code-painted scenery (Jhomar: "not natural")
is kept only as the far plate's fallback. art-src/prompts.md holds prompts for regenerating the
scenery as separate high-resolution layers, if Jhomar wants new art later.
The portrait (art-src/portrait.png) is a placeholder for Jhomar's own photo, keyed with
scripts/key-white.py --erode 2 so no light halo remains.

### Earlier decision (superseded)

Kage is only the inspiration for the motion. **Every visual element comes from
Jhomar's Canva hero image** (the one shared in the design conversation). No new
scenery is invented.

Consequence: the layers above are cut out of that image. Where a cut-out
uncovers something that was hidden (sky behind the portrait, mountains behind
the trees, the area under the baked-in text, bleed past the frame edges), it is
filled to match the surrounding art. The copy we have is about 1046×583 WebP,
too small for a sharp full-screen hero, so the builder should get the
highest-resolution export, or the original separate elements from the Canva
file if they exist; that also cuts the fill work.

## Inputs needed from Jhomar

- The Canva hero at the highest export resolution (and the separate elements,
  if the Canva file has them).
- Fonts used in Canva (or let the builder match them).
- Project list for Work: title, description, image, stack, links.
- About text, résumé PDF, email and social links.

Until these arrive, the builder uses placeholders and the flat Canva image.

## Calls made during design review (Claude's, correct if wrong)

- **Text is never baked into layer PNGs.** All words (JHOMAR, tagline, blurb,
  buttons, 創造の世界 tab) are DOM text, or a separate title layer. The no-WebGL
  and reduced-motion fallback is a text-free flat composite of the layers plus
  the same DOM overlay, never the original Canva export (it has text in it).
- **Portrait phones:** same layers, no second composition. The camera frames a
  centre crop on the portrait and sun; "JHOMAR" is scaled to fit width; the
  blurb and buttons stack below. Layers must therefore extend past the Canva
  frame on all sides (bleed) so a crop or tilt never shows an edge.
- **Motion budget follows the art:** if hidden areas behind layers can't be
  extended, keep tilt/dolly small enough that no gap shows.
- **First milestone works without art:** greybox colored planes at the planned
  depths, then the real layers drop in.

## Left to the builder

File structure, exact depths/camera path/easing values, leaf texture
(drawn or procedural), how the title is rendered, deployment target, and
mobile tuning numbers.

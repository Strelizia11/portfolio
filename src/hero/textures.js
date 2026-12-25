import { Texture, TextureLoader } from 'three';

// Loads a picture for the scene without freezing the page: the browser decodes it in the
// background. (An <img> gets decoded on the main thread when it is handed to the graphics card,
// which for the big plates meant whole frozen seconds on a phone.) Every .webp in public/art has an
// .avif twin half its size (made by scripts/avif.py).
export async function loadArt(src) {
  // URL.canParse marks a browser new enough (2023) for AVIF and for the decoder options below.
  if (typeof createImageBitmap !== 'function' || typeof URL.canParse !== 'function') return new TextureLoader().loadAsync(src);
  const res = await fetch(src.replace(/webp$/, 'avif')); // index.html preloads these same requests
  if (!res.ok) throw new Error(`${src}: ${res.status}`);
  const texture = new Texture(await createImageBitmap(await res.blob(), { imageOrientation: 'flipY', premultiplyAlpha: 'none', colorSpaceConversion: 'none' }));
  texture.flipY = false; // the decoder has turned it already
  texture.needsUpdate = true;
  return texture;
}

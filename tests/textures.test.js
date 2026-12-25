import { TextureLoader } from 'three';
import { test, expect, afterEach, vi } from 'vitest';
import { loadArt } from '../src/hero/textures.js';

afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });
const respond = (ok, status = 200) => {
  const get = vi.fn(async () => ({ ok, status, blob: async () => new Blob(['art']) }));
  vi.stubGlobal('fetch', get);
  return get;
};

test('art is decoded by the browser in the background, upright and with untouched edges', async () => {
  respond(true);
  const decode = vi.fn(async () => ({ width: 200, height: 100 }));
  vi.stubGlobal('createImageBitmap', decode);
  const t = await loadArt('/art/a.webp');
  expect(t.image.width / t.image.height).toBe(2);
  // WebGL can't flip a decoded bitmap, so the decoder must, exactly once.
  expect(decode.mock.calls[0][1].imageOrientation).toBe('flipY');
  expect(t.flipY).toBe(false);
  expect(decode.mock.calls[0][1].premultiplyAlpha).toBe('none'); // or cut-outs get dark rims
  expect(t.version).toBeGreaterThan(0); // marked for upload
});

test('browsers that can take it get the smaller AVIF copy', async () => {
  const get = respond(true);
  vi.stubGlobal('createImageBitmap', async () => ({ width: 1, height: 1 }));
  await loadArt('/art/a.webp');
  expect(get).toHaveBeenCalledWith('/art/a.avif'); // the address index.html preloads
});

test('a missing file is a failure, so the scene can draw its stand-in', async () => {
  respond(false, 404);
  vi.stubGlobal('createImageBitmap', async () => ({ width: 1, height: 1 }));
  await expect(loadArt('/art/missing.webp')).rejects.toThrow(/missing.*404/);
});

test('older browsers, whose decoder ignores those options, load the ordinary way', async () => {
  const plain = vi.spyOn(TextureLoader.prototype, 'loadAsync').mockResolvedValue('texture');
  const decode = vi.fn();
  vi.stubGlobal('createImageBitmap', decode);
  vi.stubGlobal('URL', class {}); // no URL.canParse
  expect(await loadArt('/art/a.webp')).toBe('texture');
  expect(plain).toHaveBeenCalledWith('/art/a.webp');
  expect(decode).not.toHaveBeenCalled();
});

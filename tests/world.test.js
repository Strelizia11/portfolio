import { Scene } from 'three';
import { test, expect, describe, beforeAll } from 'vitest';
import { createWorld } from '../src/hero/world.js';

let world, slices = 0, addedEarly = false;
beforeAll(async () => {
  const scene = new Scene();
  world = await createWorld(scene, { isMobile: true, pause: async () => { slices++; addedEarly ||= scene.children.length > 0; } });
});
// How far the ink has spread (0 = nothing drawn, 1.1 = the whole set), read where the graphics card reads it.
const ink = () => {
  const shader = { uniforms: {}, vertexShader: '', fragmentShader: '' };
  world.root.children[0].material.onBeforeCompile(shader);
  return world.root.visible ? shader.uniforms.reveal.value : 0;
};
const run = (seconds, progress) => { for (let t = 0; t < seconds; t += 0.05) world.update(0.05, { progress }); };

test('the set is built a slice at a time, leaving the page room to respond in between', () => {
  expect(slices).toBeGreaterThanOrEqual(8);
});

test('the hero never sees half a set: it joins the scene once complete', () => {
  expect(addedEarly).toBe(false);
});

describe('in scroll order', () => {
  test('a set that is only ready after the visitor has scrolled on spreads in, instead of popping up', () => {
    world.update(0.05, { progress: 1 });
    expect(ink()).toBeLessThan(0.2);
    run(2, 1);
    expect(ink()).toBeCloseTo(1.1);
  });

  test('it is hidden during the hero, follows the scroll as the portrait burns, then stays', () => {
    run(0.1, 0);
    expect(ink()).toBe(0);
    run(0.1, 0.6);
    expect(ink()).toBeCloseTo(0.55);
    run(0.1, 1);
    expect(ink()).toBeCloseTo(1.1);
  });
});

test('with animations off the set is there in full from its first picture', async () => {
  const quiet = await createWorld(new Scene(), { isMobile: true, still: true }), shader = { uniforms: {}, vertexShader: '', fragmentShader: '' };
  quiet.root.children[0].material.onBeforeCompile(shader);
  quiet.update(0.016, { progress: 1 });
  expect(shader.uniforms.reveal.value).toBeCloseTo(1.1);
});

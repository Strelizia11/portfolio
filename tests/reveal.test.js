import { test, expect, beforeEach, afterEach, vi } from 'vitest';
import { revealOnScroll } from '../src/sections/reveal.js';

// Stands in for the browser's observer (jsdom has none): `seen` reports elements the way it does.
let observer, played;
class FakeObserver {
  constructor(cb) { this.cb = cb; this.watching = new Set(); observer = this; }
  observe(el) { this.watching.add(el); }
  unobserve(el) { this.watching.delete(el); }
}
const seen = (...entries) => observer.cb(entries.map(([target, isIntersecting, top]) => ({ target, isIntersecting, boundingClientRect: { top, bottom: top + 40 } })));
const waiting = el => el.classList.contains('pre-reveal');

beforeEach(() => {
  vi.stubGlobal('IntersectionObserver', FakeObserver);
  played = [];
  Element.prototype.animate = function (frames, opts) { played.push([this, opts]); };
  document.body.innerHTML = `<h2 class="section-title"></h2><ul class="skills">${'<li></li>'.repeat(20)}</ul><p class="other"></p>`;
});
afterEach(() => { vi.unstubAllGlobals(); delete Element.prototype.animate; });

test('pieces wait hidden and come in once they are scrolled to', () => {
  revealOnScroll();
  const title = document.querySelector('.section-title');
  expect(waiting(title)).toBe(true);
  expect(waiting(document.querySelector('.other'))).toBe(false);
  seen([title, false, 2000]);
  expect(waiting(title)).toBe(true);
  seen([title, true, 500]);
  expect(waiting(title)).toBe(false);
  expect(played.map(p => p[0])).toEqual([title]);
  expect(observer.watching.has(title)).toBe(false); // once only
});

test('pieces above the screen, as after a link to a later section, are simply there', () => {
  revealOnScroll();
  const title = document.querySelector('.section-title');
  seen([title, false, -900]);
  expect(waiting(title)).toBe(false);
  expect(played).toEqual([]);
});

test('pieces arriving together cascade, but the last one is not kept waiting', () => {
  revealOnScroll();
  seen(...[...document.querySelectorAll('.skills li')].map(li => [li, true, 300]));
  const delays = played.map(([, o]) => o.delay);
  expect(delays[0]).toBe(0);
  expect(delays[1]).toBeGreaterThan(0);
  expect(delays.at(-1)).toBeLessThanOrEqual(200);
});

test('a browser without the observer shows everything', () => {
  vi.stubGlobal('IntersectionObserver', undefined);
  revealOnScroll();
  expect(document.querySelector('.pre-reveal')).toBeNull();
});

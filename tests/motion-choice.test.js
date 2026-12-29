import { test, expect, vi, beforeEach, afterEach } from 'vitest';
import { keepStill, offerMotion } from '../src/motion-choice.js';

const device = lessMotion => vi.stubGlobal('matchMedia', q => ({ matches: q.includes('reduced-motion') && lessMotion }));
beforeEach(() => { localStorage.clear(); document.body.innerHTML = '<div id="hero"></div>'; });
afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });
const hero = () => document.getElementById('hero'), button = () => hero().querySelector('button');

test('the page only keeps still where the device asks for less motion', () => {
  device(false);
  expect(keepStill()).toBe(false);
  device(true);
  expect(keepStill()).toBe(true);
});

test('there, the visitor can turn animations on, and back off; the page starts over with the choice', () => {
  device(true);
  const reload = vi.fn();
  offerMotion(hero(), reload);
  expect(button().textContent).toBe('Turn animations on');
  button().click();
  expect(reload).toHaveBeenCalledTimes(1);
  expect(keepStill()).toBe(false); // remembered

  hero().replaceChildren();
  offerMotion(hero(), reload);
  expect(button().textContent).toBe('Turn animations off');
  button().click();
  expect(keepStill()).toBe(true);
});

test('everyone else sees no such button', () => {
  device(false);
  offerMotion(hero());
  expect(button()).toBeNull();
});

test('where the browser blocks storage the page keeps still and offers nothing it could not keep', () => {
  device(true);
  vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => { throw new Error('blocked'); });
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('blocked'); });
  expect(keepStill()).toBe(true);
  offerMotion(hero());
  expect(button()).toBeNull();
});

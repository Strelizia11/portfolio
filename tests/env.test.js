import { test, expect } from 'vitest';
import { heroMode, hasWebGL, applyStaticHero } from '../src/env.js';

test('hero mode picks static without webgl or with reduced motion', () => {
  expect(heroMode({ webgl: false, reducedMotion: false })).toBe('static');
  expect(heroMode({ webgl: true, reducedMotion: true })).toBe('static');
  expect(heroMode({ webgl: true, reducedMotion: false })).toBe('three');
});

test('hasWebGL is false where no context is available (jsdom)', () => {
  expect(hasWebGL()).toBe(false);
});

// The parts of index.html the static hero touches, nested as they are there.
const PAGE = `<div id="backdrop"><canvas id="hero-canvas"></canvas><div id="scrim"></div></div>
  <main><section id="hero"><div class="hero-stage"><div class="hero-overlay"><h1 class="sr-only">Jhomar Salazar</h1>
    <a href="#work">View my work</a><a href="/resume.pdf" download>Download resume</a></div></div></section></main>`;

test('static hero keeps the text and buttons and shows the real heading', () => {
  document.body.innerHTML = PAGE;
  const hero = document.getElementById('hero');
  applyStaticHero(hero);
  expect(hero.classList.contains('hero--static')).toBe(true);
  expect(hero.querySelector('.hero-overlay a[href="#work"]')).not.toBeNull();
  expect(hero.querySelector('.hero-overlay a[download]')).not.toBeNull();
  expect(hero.querySelector('h1').classList.contains('sr-only')).toBe(false);
});

test('static hero leaves no 3D layer behind, not even an empty dark one', () => {
  document.body.innerHTML = PAGE;
  applyStaticHero(document.getElementById('hero'));
  expect(document.querySelector('canvas, #scrim, #backdrop')).toBeNull();
});

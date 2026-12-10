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

test('static hero keeps overlay and buttons, drops canvas', () => {
  document.body.innerHTML = `<section id="hero"><h1 class="sr-only">Jhomar Salazar</h1><canvas id="hero-canvas"></canvas>
    <div class="hero-overlay"><a href="#work">View my work</a><a href="/resume.pdf" download>Download resume</a></div></section>`;
  const hero = document.getElementById('hero');
  applyStaticHero(hero);
  expect(hero.classList.contains('hero--static')).toBe(true);
  expect(hero.querySelector('canvas')).toBeNull();
  expect(hero.querySelector('.hero-overlay a[href="#work"]')).not.toBeNull();
  expect(hero.querySelector('.hero-overlay a[download]')).not.toBeNull();
  expect(hero.querySelector('h1').classList.contains('sr-only')).toBe(false);
});

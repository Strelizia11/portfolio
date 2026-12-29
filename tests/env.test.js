import { test, expect } from 'vitest';
import { hasWebGL, applyStaticHero } from '../src/env.js';

test('hasWebGL is false where no context is available (jsdom)', () => {
  expect(hasWebGL()).toBe(false);
});

// The parts of index.html the static hero touches, nested as they are there.
const PAGE = `<div id="backdrop"><canvas id="hero-canvas"></canvas><div id="scrim"></div></div>
  <main><section id="hero"><div class="hero-stage"><div class="hero-overlay"><h1 class="sr-only">Jhomar Salazar</h1>
    <a href="#work">View my work</a><a href="/resume.pdf" download>Download resume</a></div></div></section></main>`;

test('static hero keeps the text and buttons', () => {
  document.body.innerHTML = PAGE;
  const hero = document.getElementById('hero');
  applyStaticHero(hero);
  expect(hero.classList.contains('hero--static')).toBe(true);
  expect(hero.querySelector('.hero-overlay a[href="#work"]')).not.toBeNull();
  expect(hero.querySelector('.hero-overlay a[download]')).not.toBeNull();
});

test('it writes the name as the 3D scene does: big, letter by letter, passing behind the portrait', () => {
  document.body.innerHTML = PAGE;
  applyStaticHero(document.getElementById('hero'));
  const name = document.querySelector('.still-name');
  expect([...name.children].map(letter => letter.textContent)).toEqual(['J', 'H', 'O', 'M', 'A', 'R']);
  expect(name.nextElementSibling.matches('img.still-portrait')).toBe(true); // later in the page = in front
});

test('screen readers get the real heading, not six loose letters', () => {
  document.body.innerHTML = PAGE;
  applyStaticHero(document.getElementById('hero'));
  expect(document.querySelector('h1').textContent).toBe('Jhomar Salazar');
  expect(document.querySelector('.still-name').getAttribute('aria-hidden')).toBe('true');
  expect(document.querySelector('.still-portrait').alt).toBe('');
});

test('static hero leaves no 3D layer behind, not even an empty dark one', () => {
  document.body.innerHTML = PAGE;
  applyStaticHero(document.getElementById('hero'));
  expect(document.querySelector('canvas, #scrim, #backdrop')).toBeNull();
});

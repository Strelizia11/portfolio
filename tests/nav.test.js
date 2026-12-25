import { test, expect, describe, beforeEach, afterEach } from 'vitest';
import { initMenu, hideWhileReading } from '../src/sections/nav.js';

let header, btn, main;
beforeEach(() => {
  document.documentElement.className = '';
  document.body.innerHTML = `
    <header class="nav">
      <button class="nav-toggle" aria-expanded="false" aria-controls="nav-menu" aria-label="Open menu"></button>
      <nav id="nav-menu" class="nav-menu"><a href="#work">Work</a><a href="/r.pdf" download>Download resume</a></nav>
    </header>
    <main></main>`;
  header = document.querySelector('header');
  btn = header.querySelector('button');
  main = document.querySelector('main');
  initMenu(header, main);
});
const isOpen = () => header.classList.contains('is-open');

test('button toggles the menu and locks the page behind it', () => {
  btn.click();
  expect(isOpen()).toBe(true);
  expect(btn.getAttribute('aria-expanded')).toBe('true');
  expect(document.documentElement.classList.contains('menu-open')).toBe(true);
  expect(main.inert).toBe(true);
  btn.click();
  expect(isOpen()).toBe(false);
  expect(btn.getAttribute('aria-expanded')).toBe('false');
  expect(main.inert).toBe(false);
});

test('tapping a link closes the menu', () => {
  btn.click();
  header.querySelector('a[download]').click();
  expect(isOpen()).toBe(false);
});

test('Escape closes the menu and returns focus to the button', () => {
  btn.click();
  document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
  expect(isOpen()).toBe(false);
  expect(document.activeElement).toBe(btn);
});

describe('while reading', () => {
  const scroll = y => {
    Object.defineProperty(window, 'scrollY', { value: y, configurable: true });
    dispatchEvent(new Event('scroll'));
  };
  const away = () => header.classList.contains('is-away');
  beforeEach(() => { scroll(0); hideWhileReading(header); });
  afterEach(() => scroll(0));

  test('the bar steps aside on the way down and returns on the way up', () => {
    scroll(innerHeight * 3);
    expect(away()).toBe(true);
    scroll(innerHeight * 3 - 60);
    expect(away()).toBe(false);
    scroll(innerHeight * 3 + 60);
    expect(away()).toBe(true);
    scroll(0);
    expect(away()).toBe(false);
  });

  test('it stays put on the first screen', () => {
    scroll(innerHeight * 0.5);
    expect(away()).toBe(false);
  });

  test('a shaky thumb does not make it flicker', () => {
    scroll(innerHeight * 3);
    scroll(innerHeight * 3 - 3);
    expect(away()).toBe(true);
  });

  test('it never hides an open menu', () => {
    btn.click();
    scroll(innerHeight * 3);
    expect(away()).toBe(false);
  });
});

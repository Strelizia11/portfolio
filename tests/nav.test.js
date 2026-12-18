import { test, expect, beforeEach } from 'vitest';
import { initMenu } from '../src/sections/nav.js';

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

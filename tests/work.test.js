import { test, expect, beforeEach } from 'vitest';
import { renderProjects, setResumeLink, tornEdge } from '../src/sections/work.js';

let el;
beforeEach(() => { el = document.createElement('div'); });

test('renders a card per project with links', () => {
  renderProjects([{ title: 'A', blurb: 'b', image: 'x.webp', tags: ['js'], live: 'https://a', code: 'https://c' }], el);
  expect(el.querySelectorAll('.project-card').length).toBe(1);
  expect(el.querySelector('a[href="https://a"]')).not.toBeNull();
  expect(el.querySelector('a[href="https://c"]')).not.toBeNull();
  expect(el.querySelector('img').getAttribute('alt')).toBe('A');
});

test('empty list shows coming soon', () => {
  renderProjects([], el);
  expect(el.textContent).toContain('Projects coming soon');
  expect(el.querySelectorAll('.project-card').length).toBe(0);
});

test('project text is not parsed as HTML', () => {
  renderProjects([{ title: '<img src=x onerror=alert(1)>', blurb: 'b', image: 'x.webp', tags: [] }], el);
  expect(el.querySelectorAll('img').length).toBe(1);
  expect(el.querySelector('h3').textContent).toBe('<img src=x onerror=alert(1)>');
});

test('missing links are omitted', () => {
  renderProjects([{ title: 'A', blurb: 'b', image: 'x.webp', tags: [] }], el);
  expect(el.querySelectorAll('.project-card a').length).toBe(0);
});

test('resume button is removed until a resume exists', () => {
  el.innerHTML = '<a class="btn" href="#" download>Download resume</a>';
  setResumeLink(el.querySelector('a'), '');
  expect(el.querySelector('a')).toBeNull();
});

test('resume button points at the resume when set', () => {
  el.innerHTML = '<a class="btn" href="#" download>Download resume</a>';
  setResumeLink(el.querySelector('a'), '/resume.pdf');
  expect(el.querySelector('a').getAttribute('href')).toBe('/resume.pdf');
});

test('each card is torn washi numbered in kanji', () => {
  renderProjects([{ title: 'A', blurb: 'b', image: 'a.webp', tags: [] }, { title: 'B', blurb: 'b', image: 'b.webp', tags: [] }], el);
  expect([...el.querySelectorAll('.washi-seal')].map(s => s.textContent)).toEqual(['一', '二']);
  expect(el.querySelector('.washi-art').style.getPropertyValue('--art')).toBe('url("a.webp")');
});

test('torn edge is a closed polygon inside the sheet', () => {
  const pts = tornEdge(() => 0.5).slice(8, -1).split(', ').map(p => p.split(' ').map(parseFloat));
  expect(pts.length).toBeGreaterThan(40);
  expect(pts.every(([x, y]) => x >= 0 && x <= 100 && y >= 0 && y <= 100)).toBe(true);
});

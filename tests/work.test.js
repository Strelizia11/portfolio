import { test, expect, beforeEach } from 'vitest';
import { renderProjects, setResumeLink } from '../src/sections/work.js';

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

const el = (tag, cls, text) => {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text != null) n.textContent = text;
  return n;
};

const KANJI = ['一', '二', '三', '四', '五', '六', '七', '八', '九', '十'];

// Each project is a sheet of torn washi paper pinned with a red clip: the image in ink-wash tones,
// a hanko seal with the project's number. styles.css does the lift, corner curl and colour reveal.

// A rough edge all round, in percentages, so every sheet tears differently.
export function tornEdge(rand = Math.random) {
  const j = () => (rand() * 1.4).toFixed(2), pts = [];
  for (let x = 0; x < 100; x += 3 + rand() * 4) pts.push(`${x.toFixed(1)}% ${j()}%`);
  for (let y = 0; y < 100; y += 2 + rand() * 3) pts.push(`${(100 - j()).toFixed(2)}% ${y.toFixed(1)}%`);
  for (let x = 100; x > 0; x -= 3 + rand() * 4) pts.push(`${x.toFixed(1)}% ${(100 - j()).toFixed(2)}%`);
  for (let y = 100; y > 0; y -= 2 + rand() * 3) pts.push(`${j()}% ${y.toFixed(1)}%`);
  return `polygon(${pts.join(', ')})`;
}

export function renderProjects(list, root) {
  root.replaceChildren();
  if (!list.length) {
    root.append(el('p', 'work-empty', 'Projects coming soon.'));
    return;
  }
  list.forEach((p, i) => {
    const card = el('article', 'project-card');
    card.style.setProperty('--tear', tornEdge());
    const img = el('img');
    img.src = p.image;
    img.alt = p.title;
    img.loading = 'lazy';
    const body = el('div', 'project-body');
    body.append(el('h3', null, p.title), el('p', null, p.blurb));
    const tags = el('ul', 'project-tags');
    p.tags.forEach(t => tags.append(el('li', null, t)));
    body.append(tags);
    const links = el('div', 'project-links');
    for (const [href, label] of [[p.live, 'Live site'], [p.code, 'Code']]) {
      if (!href) continue;
      const a = el('a', null, label);
      a.href = href;
      a.target = '_blank';
      a.rel = 'noopener';
      links.append(a);
    }
    if (links.children.length) body.append(links);
    const art = el('div', 'washi-art');
    art.style.setProperty('--art', `url(${JSON.stringify(p.image)})`); // the full-colour copy the ink reveal uses
    art.append(img);
    const clip = el('span', 'washi-clip');
    const seal = el('span', 'washi-seal', KANJI[i] ?? String(i + 1));
    clip.setAttribute('aria-hidden', 'true');
    seal.setAttribute('aria-hidden', 'true');
    card.append(clip, art, seal, body);
    root.append(card);
  });
}

// Touch screens have no hover to ink the colour in, so there a card gets it while it is around the
// middle of the screen (styles.css, .in-view).
export function colourInView(root) {
  if (!matchMedia('(hover: none)').matches || !window.IntersectionObserver) return;
  const watch = new IntersectionObserver(
    entries => entries.forEach(e => e.target.classList.toggle('in-view', e.isIntersecting)),
    { rootMargin: '-30% 0px -30% 0px' },
  );
  root.querySelectorAll('.project-card').forEach(card => watch.observe(card));
}

export function setResumeLink(a, url) {
  if (!a) return;
  if (!url) return a.remove();
  a.href = url;
}

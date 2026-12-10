const el = (tag, cls, text) => {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text != null) n.textContent = text;
  return n;
};

export function renderProjects(list, root) {
  root.replaceChildren();
  if (!list.length) {
    root.append(el('p', 'work-empty', 'Projects coming soon.'));
    return;
  }
  for (const p of list) {
    const card = el('article', 'project-card');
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
    card.append(img, body);
    root.append(card);
  }
}

export function setResumeLink(a, url) {
  if (!a) return;
  if (!url) return a.remove();
  a.href = url;
}

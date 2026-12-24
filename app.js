const menuButton = document.querySelector('[data-menu-button]');
const primaryNav = document.querySelector('[data-primary-nav]');

function setMenu(open) {
  if (!menuButton || !primaryNav) return;
  menuButton.setAttribute('aria-expanded', String(open));
  menuButton.setAttribute('aria-label', open ? 'Close navigation' : 'Open navigation');
  primaryNav.dataset.open = String(open);
  document.body.classList.toggle('menu-open', open);
}

menuButton?.addEventListener('click', () => {
  setMenu(menuButton.getAttribute('aria-expanded') !== 'true');
});

primaryNav?.addEventListener('click', (event) => {
  if (event.target.closest('a')) setMenu(false);
});

document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') setMenu(false);
});

setMenu(false);

const newestFirst = (a, b) => (b.date || b.year).localeCompare(a.date || a.year) || b.title.localeCompare(a.title);

function createEvidenceCard(item) {
  const link = document.createElement('a');
  link.className = 'evidence-card';
  link.href = item.url || new URL(item.image, SITE_BASE).href;
  link.target = '_blank';
  link.rel = 'noreferrer';
  link.setAttribute('aria-label', `Open evidence preview: ${item.title}`);
  const figure = document.createElement('figure');
  const frame = document.createElement('div');
  frame.className = 'image-frame';
  const image = document.createElement('img');
  if (item.image) {
    image.src = new URL(item.image, SITE_BASE).href;
    image.alt = '';
    image.loading = 'lazy';
    image.decoding = 'async';
    frame.append(image);
  } else {
    frame.classList.add('external-evidence');
    frame.textContent = 'Credly badge';
  }
  const caption = document.createElement('figcaption');
  const year = document.createElement('span');
  year.textContent = item.year;
  const title = document.createElement('strong');
  title.textContent = item.title;
  caption.append(year, title);
  figure.append(frame, caption);
  link.append(figure);
  return link;
}

function renderArchive(target, items) {
  const groups = items.reduce((map, item) => map.set(item.year, [...(map.get(item.year) || []), item]), new Map());
  target.replaceChildren(...[...groups].map(([year, records]) => {
    const group = document.createElement('div');
    group.className = 'archive-year';
    const heading = document.createElement('strong');
    heading.textContent = year;
    const list = document.createElement('ul');
    records.forEach((item) => {
      const entry = document.createElement('li');
      const link = document.createElement('a');
      link.href = item.url || new URL(item.image, SITE_BASE).href;
      link.target = '_blank';
      link.rel = 'noreferrer';
      link.textContent = item.title;
      entry.append(link);
      list.append(entry);
    });
    group.append(heading, list);
    return group;
  }));
}

const SITE_BASE = new URL('.', document.currentScript ? document.currentScript.src : location.href);

async function loadRecognition() {
  const targets = [...document.querySelectorAll('[data-evidence-preview]')];
  if (!targets.length) return;
  try {
    const response = await fetch(new URL('assets/recognition/manifest.json', SITE_BASE));
    if (!response.ok) throw new Error('Recognition manifest unavailable');
    const items = (await response.json()).sort(newestFirst);
    targets.forEach((target) => {
      const category = target.dataset.evidencePreview;
      const selected = items.filter((item) => item.category === category);
      target.replaceChildren(...selected.slice(0, 3).map(createEvidenceCard));
      const archive = document.querySelector(`[data-evidence-archive="${category}"]`);
      if (archive) renderArchive(archive, selected);
    });
  } catch {
    targets.forEach((target) => { target.textContent = 'Recognition previews are unavailable.'; });
  }
}

loadRecognition();


/* Motion layer: progressive enhancement. Content is fully visible without JS
   or when the visitor prefers reduced motion. */
(() => {
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reduce || !('IntersectionObserver' in window)) return;
  const root = document.documentElement;
  root.classList.add('motion');

  const targets = document.querySelectorAll([
    '.section-heading', '.metric-strip', '.opmodel', '.staircase', '.outcome-grid', '.operating-grid',
    '.stack', '.eco', '.craft-index', '.craft-chapter', '.case-study', '.leadership-grid', '.impact-list', '.patent-list', '.evidence-block', '.loop-back', '.lane-map'
  ].join(','));
  targets.forEach((el) => el.classList.add('reveal'));

  const countUp = (el) => {
    const text = el.textContent.trim();
    const m = text.match(/^([^\d]*)([\d,]+(?:\.\d+)?)(.*)$/);
    if (!m) return;
    const [, pre, num, post] = m;
    const target = parseFloat(num.replace(/,/g, ''));
    if (!isFinite(target) || target === 0) return;
    const commas = num.includes(',');
    const fmt = (v) => { const r = Math.round(v); return commas ? r.toLocaleString('en-US') : String(r); };
    el.setAttribute('aria-label', text);
    const start = performance.now(), dur = 1100;
    const tick = (now) => {
      const t = Math.min(1, (now - start) / dur);
      const eased = 1 - Math.pow(1 - t, 3);
      el.textContent = pre + fmt(target * eased) + post;
      if (t < 1) requestAnimationFrame(tick); else el.textContent = text;
    };
    requestAnimationFrame(tick);
  };

  const io = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      const el = entry.target;
      el.classList.add('is-in');
      el.querySelectorAll('.metric strong, .outcome strong').forEach(countUp);
      io.unobserve(el);
    });
  }, { rootMargin: '0px 0px -12% 0px', threshold: 0.12 });
  targets.forEach((el) => io.observe(el));
})();

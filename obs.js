/* Observability & evals panel.
   Progressive enhancement: built entirely in the browser, sends nothing anywhere.
   Three data kinds, always labelled:
     LIVE      measured now, in this visitor's browser
     MEASURED  produced by this site's release gates
     SIMULATED illustrative figures that show how the practice works */
(() => {
  const SIM = {
    releases: ['R1', 'R2', 'R3', 'R4', 'R5', 'R6', 'R7', 'R8'],
    turns:    [64, 52, 88, 41, 73, 58, 96, 47],
    outK:     [118, 94, 162, 71, 133, 102, 175, 84],
    cacheHit: [71, 78, 84, 88, 90, 92, 93, 95],
    cost:     [9.8, 7.1, 10.4, 4.6, 7.9, 5.8, 8.7, 4.1],
    evalPass: [86, 91, 89, 95, 93, 97, 100, 100],
    catches: [
      ['R3', 'Claims eval', 'blocked a figure missing from the approved allowlist'],
      ['R5', 'Accessibility eval', 'failed dark-mode contrast; fixed before release'],
      ['R7', 'Performance eval', 'page weight over budget; fonts subset, back under 250 KB'],
      ['R8', 'Consistency eval', 'one figure described two ways; merged to approved wording']
    ]
  };
  const RUN = [
    ['Plan', 'Owner intent → scoped task', 1.2],
    ['Build', 'Coding agent edits in a harness', 2.4],
    ['Evals', 'Claims, a11y, performance, links', 1.6],
    ['Guardrails', 'Banned figures, PII, baseline hash', 1.0],
    ['Approval', 'Owner reviews the diff', 1.4],
    ['Deploy', 'CI/CD publishes the build', 1.0]
  ];
  const MEASURED = [
    ['Release gates', '7 / 7 pass', 'Every build'],
    ['Unit tests', '9 / 9 pass', 'Every build'],
    ['Claims grounded', '19 / 19', 'Approved allowlist'],
    ['Lighthouse performance', '99', 'Worst page, mobile'],
    ['Accessibility violations', '0', 'WCAG 2.2 AA'],
    ['Trackers · cookies', '0 · 0', 'Privacy budget']
  ];

  const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; };
  const badge = (kind) => el('span', 'obs-badge obs-' + kind.toLowerCase(), kind);
  const fmt = (v, d = 0) => Number(v).toFixed(d);

  /* ---------- live telemetry (in-memory only) ---------- */
  const t0 = performance.now();
  const live = { lcp: null, cls: 0, inp: null, longTasks: 0 };
  const trace = [];
  let panel = null;
  const po = (type, cb, opts = {}) => { try { new PerformanceObserver((l) => l.getEntries().forEach(cb)).observe({ type, buffered: true, ...opts }); } catch (e) { /* unsupported */ } };
  po('largest-contentful-paint', (e) => { live.lcp = e.startTime; });
  po('layout-shift', (e) => { if (!e.hadRecentInput) live.cls += e.value; });
  po('event', (e) => { if (e.interactionId) live.inp = Math.max(live.inp || 0, e.duration); }, { durationThreshold: 16 });
  po('longtask', () => { live.longTasks += 1; });

  const clip = (t) => { t = (t || '').replace(/\s+/g, ' ').trim(); return t.length > 42 ? t.slice(0, 41) + '…' : t; };
  const label = (node) => {
    const hit = node.closest('a, button, summary, h1, h2, h3, h4, li, dt, dd, p');
    if (hit && hit.closest('a, button, summary')) { const c = hit.closest('a, button, summary'); return clip(c.getAttribute('aria-label') || c.textContent); }
    const sec = node.closest('section, article, header, footer');
    const hd = sec && sec.querySelector('h1, h2, h3');
    return clip(hit ? hit.textContent : (hd ? hd.textContent : node.tagName.toLowerCase()));
  };
  const record = (type, target) => {
    trace.unshift({ at: (performance.now() - t0) / 1000, type, target });
    if (trace.length > 14) trace.pop();
    if (panel && panel.dataset.open === 'true' && typeof renderTrace === 'function') renderTrace();
  };
  document.addEventListener('click', (e) => { if (!e.target.closest('.obs-panel, .obs-tab')) record('click', label(e.target)); }, true);
  if ('IntersectionObserver' in window) {
    const seen = new Set();
    const io = new IntersectionObserver((ents) => ents.forEach((en) => {
      if (en.isIntersecting && !seen.has(en.target)) { seen.add(en.target); const hd = en.target.querySelector('h1, h2'); record('view', clip(hd ? hd.textContent : en.target.id)); }
    }), { threshold: 0.35 });
    document.querySelectorAll('main section[id]').forEach((s) => io.observe(s));
  }
  record('load', document.title.split('|')[0].trim());

  /* ---------- DOM ---------- */
  const tab = el('button', 'obs-tab');
  tab.type = 'button';
  tab.setAttribute('aria-expanded', 'false');
  tab.setAttribute('aria-controls', 'obs-panel');
  tab.setAttribute('aria-label', 'How this site is built and run: observability, evals and guardrails');
  tab.append(el('span', 'obs-dot'), el('span', 'obs-tab-text', 'Evals & Telemetry'));

  panel = el('aside', 'obs-panel');
  panel.id = 'obs-panel';
  panel.dataset.open = 'false';
  panel.setAttribute('aria-labelledby', 'obs-title');
  panel.hidden = true;

  const head = el('header', 'obs-head');
  const h = el('h2', null, 'How this site is built and run'); h.id = 'obs-title';
  const close = el('button', 'obs-close', '×'); close.type = 'button'; close.setAttribute('aria-label', 'Close observability panel');
  head.append(el('p', 'obs-eyebrow', 'Observability · Evals · Guardrails'), h, close);
  const intro = el('p', 'obs-intro', 'Observability and evals are the foundation of AI product delivery, not an afterthought. This panel applies the same discipline to this site: how it is built, checked and experienced.');
  const legend = el('p', 'obs-legend');
  legend.append(badge('LIVE'), ' your browser, now  ', badge('MEASURED'), ' release gates  ', badge('SIMULATED'), ' illustrative');
  head.append(intro, legend);

  const section = (title, kind, open) => {
    const d = el('details', 'obs-sec'); if (open) d.open = true;
    const s = el('summary'); s.append(el('span', null, title), badge(kind)); d.append(s);
    const body = el('div', 'obs-body'); d.append(body); return [d, body];
  };

  // 1. release run
  const [runSec, runBody] = section('One release, end to end', 'SIMULATED', true);
  const runList = el('ol', 'obs-run');
  RUN.forEach(([name, desc, mins], i) => {
    const li = el('li'); li.style.setProperty('--i', i);
    li.append(el('b', null, name), el('span', null, desc), el('em', null, mins.toFixed(1) + ' min'));
    runList.append(li);
  });
  runBody.append(runList, el('p', 'obs-note', 'Nothing ships until every eval and guardrail passes and the owner approves the diff.'));

  // 2. evals
  const [evSec, evBody] = section('Evals and guardrails', 'MEASURED', true);
  const evTable = el('dl', 'obs-grid');
  MEASURED.forEach(([k, v, n]) => { const r = el('div'); r.append(el('dt', null, k), el('dd', null, v), el('small', null, n)); evTable.append(r); });
  evBody.append(evTable, el('p', 'obs-note', 'Gates and tests run on every build; Lighthouse and accessibility are measured before each release.'));

  // 3. AI build telemetry
  const [aiSec, aiBody] = section('AI build telemetry', 'SIMULATED', false);
  const last = SIM.releases.length - 1;
  const kpis = el('dl', 'obs-kpis');
  [['Turns', SIM.turns[last]], ['Output tokens', SIM.outK[last] + 'K'], ['Cache hit', SIM.cacheHit[last] + '%'], ['Cost', '$' + fmt(SIM.cost[last], 1)]]
    .forEach(([k, v]) => { const r = el('div'); r.append(el('dt', null, k), el('dd', null, String(v))); kpis.append(r); });
  const chart = (vals, name, unit) => {
    const max = Math.max(...vals), w = 300, hgt = 64, bw = w / vals.length;
    const ns = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('viewBox', `0 0 ${w} ${hgt + 16}`); svg.setAttribute('class', 'obs-chart');
    svg.setAttribute('role', 'img'); svg.setAttribute('aria-label', `${name} by release: ${vals.map((v, i) => SIM.releases[i] + ' ' + v + unit).join(', ')}`);
    vals.forEach((v, i) => {
      const r = document.createElementNS(ns, 'rect'), bh = Math.max(2, (v / max) * hgt);
      r.setAttribute('x', i * bw + 3); r.setAttribute('width', bw - 6); r.setAttribute('y', hgt - bh); r.setAttribute('height', bh);
      r.setAttribute('class', i === vals.length - 1 ? 'obs-bar obs-bar-now' : 'obs-bar'); r.style.setProperty('--i', i);
      const t = document.createElementNS(ns, 'text'); t.setAttribute('x', i * bw + bw / 2); t.setAttribute('y', hgt + 13); t.setAttribute('text-anchor', 'middle'); t.textContent = SIM.releases[i];
      svg.append(r, t);
    });
    const fig = el('figure', 'obs-fig'); fig.append(el('figcaption', null, name), svg); return fig;
  };
  aiBody.append(kpis,
    chart(SIM.cost, 'Cost per release ($)', '$'),
    chart(SIM.cacheHit, 'Context cache hit rate (%)', '%'),
    chart(SIM.evalPass, 'Eval pass rate on first run (%)', '%'),
    el('p', 'obs-note', 'Context engineering shows up as cost: a stable, cached context made later releases cheaper, while first-run eval pass rates rose.'));
  const catches = el('ul', 'obs-catches');
  SIM.catches.forEach(([r, k, v]) => { const li = el('li'); li.append(el('b', null, r + ' · ' + k), el('span', null, v)); catches.append(li); });
  aiBody.append(el('p', 'obs-sub', 'Regressions caught before deploy'), catches);

  // 4. live
  const [lvSec, lvBody] = section('Live in your browser', 'LIVE', false);
  const lvGrid = el('dl', 'obs-grid'); lvBody.append(lvGrid, el('p', 'obs-note', 'Static hosting has no server to watch, so this measures what the visitor experiences. Memory is reported by Chromium browsers only.'));

  // 5. trace
  const [trSec, trBody] = section('Your visit, as a trace', 'LIVE', false);
  const trList = el('ol', 'obs-trace');
  trBody.append(trList, el('p', 'obs-note', 'Held in this tab\u2019s memory only. No cookies, no storage, no network calls: nothing leaves your browser.'));

  const foot = el('footer', 'obs-foot');
  foot.append(el('p', null, 'Observability shows what happened. Evals show whether it was good. Guardrails decide what may ship.'));
  const rel = el('a', null, 'How this site is run →');
  rel.href = document.querySelector('link[href^="../styles"]') ? '../reliability/index.html' : 'reliability/index.html';
  foot.append(rel);

  panel.append(head, runSec, evSec, aiSec, lvSec, trSec, foot);
  document.body.append(tab, panel);

  /* ---------- render ---------- */
  function renderLive() {
    const nav = performance.getEntriesByType('navigation')[0];
    const res = performance.getEntriesByType('resource');
    const bytes = res.reduce((s, r) => s + (r.transferSize || 0), nav ? nav.transferSize || 0 : 0);
    const third = res.filter((r) => { try { return new URL(r.name).host !== location.host; } catch (e) { return false; } }).length;
    const mem = performance.memory ? (performance.memory.usedJSHeapSize / 1048576).toFixed(1) + ' MB' : 'n/a';
    const rows = [
      ['Largest Contentful Paint', live.lcp != null ? fmt(live.lcp / 1000, 2) + ' s' : '…', 'Target ≤ 2.5 s', live.lcp != null && live.lcp > 2500],
      ['Layout shift (CLS)', fmt(live.cls, 3), 'Target ≤ 0.1', live.cls > 0.1],
      ['Slowest interaction', live.inp != null ? fmt(live.inp) + ' ms' : 'interact to measure', 'Target ≤ 200 ms', live.inp > 200],
      ['Long tasks (>50 ms)', String(live.longTasks), 'Main-thread load'],
      ['JS memory in use', mem, 'Heap'],
      ['Transferred', bytes ? fmt(bytes / 1024) + ' KB' : 'cached', 'Budget ≤ 250 KB', bytes > 256000],
      ['Requests · third-party', (res.length + 1) + ' · ' + third, 'Privacy: 0 third-party', third > 0],
      ['DOM nodes', String(document.getElementsByTagName('*').length), 'Page complexity']
    ];
    lvGrid.replaceChildren(...rows.map(([k, v, n, bad]) => { const r = el('div', bad ? 'obs-warn' : null); r.append(el('dt', null, k), el('dd', null, v), el('small', null, bad ? n + ' · over budget' : n)); return r; }));
  }
  function renderTrace() {
    trList.replaceChildren(...trace.map((t) => {
      const li = el('li'); li.append(el('time', null, '+' + fmt(t.at, 1) + ' s'), el('b', 'obs-ev obs-ev-' + t.type, t.type), el('span', null, t.target)); return li;
    }));
  }
  let timer = null;
  function setOpen(open) {
    panel.dataset.open = String(open);
    tab.setAttribute('aria-expanded', String(open));
    document.documentElement.classList.toggle('obs-is-open', open);
    if (open) {
      panel.hidden = false;
      renderLive(); renderTrace();
      runList.classList.remove('is-run'); void runList.offsetWidth; runList.classList.add('is-run');
      timer = setInterval(renderLive, 2000);
      requestAnimationFrame(() => { panel.classList.add('is-open'); close.focus(); });
    } else {
      clearInterval(timer);
      panel.classList.remove('is-open');
      setTimeout(() => { if (panel.dataset.open === 'false') panel.hidden = true; }, 320);
      tab.focus();
    }
  }
  tab.addEventListener('click', () => setOpen(panel.dataset.open !== 'true'));
  close.addEventListener('click', () => setOpen(false));
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && panel.dataset.open === 'true') setOpen(false); });
  document.querySelectorAll('[data-open-obs]').forEach((b) => b.addEventListener('click', (e) => { e.preventDefault(); setOpen(true); }));
})();

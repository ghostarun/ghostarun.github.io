// The HTML already holds every project. This file adds live versions, search and the headline.
(() => {
  const OWNER = 'https://github.com/ghostarun/';
  const CACHE = 'ghostarun_releases_v2';

  /* Live release data */
  const each = (attr, repo, fn) => document.querySelectorAll(`[data-${attr}="${repo}"]`).forEach(fn);
  const repos = [...new Set([...document.querySelectorAll('[data-version],[data-download]')].map((e) => e.dataset.version || e.dataset.download))];

  function show(repo, rel) {
    const day = new Date(rel.date).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
    const size = rel.size ? `, ${(rel.size / 1048576).toFixed(rel.size > 1e7 ? 0 : 1)} MB` : '';
    each('version', repo, (e) => { e.textContent = `${rel.tag}, ${day}${size}`; });
    if (rel.url?.startsWith(`${OWNER}${repo}/releases/download/`)) each('download', repo, (e) => { e.href = rel.url; });
  }
  async function latest(repo) {
    const res = await fetch(`https://api.github.com/repos/ghostarun/${repo}/releases/latest`);
    if (!res.ok) throw new Error(res.status);
    const { tag_name: tag, published_at: date, assets } = await res.json();
    const file = [/setup.*\.exe$/i, /\.zip$/i, /\.html$/i].map((r) => assets.find((a) => r.test(a.name))).find(Boolean);
    return { tag, date, url: file?.browser_download_url, size: file?.size };
  }
  (async () => {
    let saved = {};
    try { saved = JSON.parse(localStorage.getItem(CACHE)) || {}; } catch { /* storage blocked or corrupt */ }
    await Promise.all(repos.map(async (repo) => {
      if (saved[repo]) show(repo, saved[repo].rel);
      if (Date.now() - saved[repo]?.at < 6e5) return;
      try {
        const rel = await latest(repo);
        saved[repo] = { at: Date.now(), rel };
        show(repo, rel);
      } catch { /* keep the version already on the page */ }
    }));
    try { localStorage.setItem(CACHE, JSON.stringify(saved)); } catch { /* storage blocked */ }
  })();

  /* Search */
  const dialog = document.getElementById('find');
  const input = document.getElementById('find-q');
  const list = document.getElementById('find-list');
  const items = [...document.querySelectorAll('[data-item]')].map((el, i) => {
    el.id ||= `p-${i}`;
    const about = el.querySelector('p, span').textContent.trim();
    return { name: el.dataset.item, about, el, text: `${el.dataset.item} ${el.dataset.about || ''} ${el.textContent}`.toLowerCase() };
  });
  let at = 0;
  const mark = (n) => {
    const rows = [...list.children];
    if (!rows.length) return;
    at = (n + rows.length) % rows.length;
    rows.forEach((r, i) => r.classList.toggle('on', i === at));
    rows[at].scrollIntoView({ block: 'nearest' });
  };
  function search() {
    const words = input.value.toLowerCase().split(/\s+/).filter(Boolean);
    const hits = items.filter((i) => words.every((w) => i.text.includes(w)));
    list.replaceChildren(...hits.map((i) => {
      const li = document.createElement('li'), a = document.createElement('a'), b = document.createElement('strong'), s = document.createElement('span');
      a.href = `#${i.el.id}`;
      b.textContent = i.name;
      s.textContent = i.about;
      a.append(b, s);
      a.addEventListener('click', (e) => {
        e.preventDefault();
        dialog.close();
        i.el.scrollIntoView({ block: 'center' });
        const target = i.el.querySelector('a');
        if (target) target.focus({ preventScroll: true });
      });
      li.append(a);
      return li;
    }));
    document.getElementById('find-none').hidden = hits.length > 0;
    mark(0);
  }
  function open() {
    if (dialog.open) return;
    input.value = '';
    dialog.showModal();
    search();
    input.focus();
  }
  const opener = document.getElementById('find-open');
  opener.hidden = false;
  opener.addEventListener('click', open);
  addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); open(); }
  });
  input.addEventListener('input', search);
  input.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); mark(at + 1); }
    if (e.key === 'ArrowUp') { e.preventDefault(); mark(at - 1); }
    if (e.key === 'Enter') { e.preventDefault(); list.children[at]?.firstChild.click(); }
  });
  dialog.addEventListener('click', (e) => { if (e.target === dialog) dialog.close(); });

  /* Headline: letters widen near the pointer, and their neighbours give way */
  const h1 = document.querySelector('h1');
  if (matchMedia('(prefers-reduced-motion: reduce)').matches || !matchMedia('(hover: hover)').matches) return;
  const lines = [...h1.querySelectorAll('.line')].map((line) => {
    const text = line.textContent;
    line.replaceChildren(...[...text].map((c) => {
      const s = document.createElement('span');
      s.className = 'ch';
      s.ariaHidden = 'true';
      s.textContent = c;
      return s;
    }));
    return { line, chars: [...line.children].map((el) => ({ el, w: 100 })) };
  });
  let px = -1e4, py = -1e4, raf = 0;
  function tick() {
    raf = 0;
    let moving = false;
    for (const { line, chars } of lines) {
      const box = line.getBoundingClientRect();
      const near = Math.max(0, 1 - Math.abs(py - (box.top + box.height / 2)) / (box.height * 1.1));
      const pull = chars.map(({ el }) => {
        const r = el.getBoundingClientRect();
        return near * Math.exp(-(((px - r.left - r.width / 2) / (box.height * 0.85)) ** 2));
      });
      const mean = pull.reduce((a, b) => a + b, 0) / pull.length;
      chars.forEach((c, i) => {
        const goal = Math.max(55, Math.min(150, 100 + (pull[i] - mean) * 75));
        c.w += (goal - c.w) * 0.16;
        if (Math.abs(goal - c.w) > 0.3) moving = true;
        c.el.style.setProperty('--w', c.w.toFixed(1));
      });
    }
    if (moving) raf = requestAnimationFrame(tick);
  }
  document.querySelector('.hero').parentElement.addEventListener('pointermove', (e) => {
    if (scrollY > innerHeight) return;
    px = e.clientX; py = e.clientY;
    raf ||= requestAnimationFrame(tick);
  });
})();

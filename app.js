(() => {
  const CACHE_KEY = 'ghostarun_releases_cache_v1';
  const CACHE_TTL_MS = 10 * 60 * 1000;

  const grid = document.getElementById('releases-grid');
  const archiveGrid = document.getElementById('archive-grid');
  const syncStatus = document.getElementById('sync-status');
  const filterButtons = Array.from(document.querySelectorAll('.filter-btn'));

  let catalog = { owner: 'ghostarun', releases: [], archive: [] };
  let liveByRepo = {};
  let activeFilter = 'all';

  function formatBytes(bytes) {
    if (!Number.isFinite(bytes) || bytes <= 0) return '';
    if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
    if (bytes >= 1024) return `${Math.round(bytes / 1024)} KB`;
    return `${bytes} B`;
  }

  function formatDate(iso) {
    if (!iso) return '';
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return '';
    return d.toISOString().slice(0, 10);
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function loadCache() {
    try {
      const raw = localStorage.getItem(CACHE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (Date.now() - parsed.ts < CACHE_TTL_MS && parsed.data) {
        return parsed.data;
      }
    } catch {
      // Ignore storage errors
    }
    return null;
  }

  function saveCache(data) {
    try {
      localStorage.setItem(CACHE_KEY, JSON.stringify({ ts: Date.now(), data }));
    } catch {
      // Ignore storage errors
    }
  }

  async function fetchLiveReleases(owner, repos) {
    const cached = loadCache();
    if (cached) return { data: cached, fromCache: true };

    const results = {};
    await Promise.all(
      repos.map(async (repo) => {
        try {
          const res = await fetch(`https://api.github.com/repos/${owner}/${repo}/releases/latest`, {
            headers: { Accept: 'application/vnd.github+json' },
          });
          if (!res.ok) return;
          const json = await res.json();
          results[repo] = {
            tag: json.tag_name,
            publishedAt: json.published_at,
            htmlUrl: json.html_url,
            assets: Array.isArray(json.assets)
              ? json.assets.map((a) => ({
                  name: a.name,
                  size: a.size,
                  url: a.browser_download_url,
                }))
              : [],
          };
        } catch {
          // Graceful fallback to static releases.json
        }
      }),
    );

    if (Object.keys(results).length > 0) {
      saveCache(results);
    }
    return { data: results, fromCache: false };
  }

  function renderReleases() {
    const items = catalog.releases.filter(
      (item) => activeFilter === 'all' || item.category === activeFilter,
    );

    grid.innerHTML = items
      .map((item) => {
        const live = liveByRepo[item.repo];
        const tag = live?.tag || item.tag;
        const dateStr = live?.publishedAt ? ` · ${formatDate(live.publishedAt)}` : '';
        const releaseUrl = live?.htmlUrl || item.fallbackDownloadUrl;
        const repoUrl = `https://github.com/${catalog.owner}/${item.repo}`;
        const assets = live?.assets || [];

        const primaryAsset =
          assets.find((a) => /setup.*\.exe$/i.test(a.name)) ||
          assets.find((a) => /\.zip$/i.test(a.name)) ||
          assets.find((a) => /\.html$/i.test(a.name)) ||
          assets[0];

        const primaryHref = primaryAsset ? primaryAsset.url : releaseUrl;
        const assetsHtml =
          assets.length > 0
            ? `<div class="card-assets">${assets
                .slice(0, 3)
                .map(
                  (a) => `
                  <a class="asset-link" href="${escapeHtml(a.url)}" rel="noopener noreferrer">
                    <span>${escapeHtml(a.name)}</span>
                    <span class="asset-size">${escapeHtml(formatBytes(a.size))}</span>
                  </a>`,
                )
                .join('')}</div>`
            : '';

        const highlightsHtml = item.highlights
          .map((h) => `<li>${escapeHtml(h)}</li>`)
          .join('');

        return `
          <article class="card ${item.featured ? 'card-featured' : ''}">
            <div>
              <div class="card-top">
                <h3 class="card-title">${escapeHtml(item.name)}</h3>
                <span class="version-pill">${escapeHtml(tag)}</span>
              </div>
              <p class="card-meta">${escapeHtml(item.platform)}${escapeHtml(dateStr)}</p>
              <p class="card-summary">${escapeHtml(item.summary)}</p>
              <ul class="card-highlights">${highlightsHtml}</ul>
              ${assetsHtml}
            </div>
            <div class="card-footer">
              <a class="btn btn-primary" href="${escapeHtml(primaryHref)}" target="_blank" rel="noopener noreferrer">
                ${escapeHtml(item.downloadLabel)}
              </a>
              <a class="text-link" href="${escapeHtml(item.setupUrl)}" target="_blank" rel="noopener noreferrer">Setup Guide</a>
              <a class="text-link" href="${escapeHtml(repoUrl)}" target="_blank" rel="noopener noreferrer">Source</a>
              <a class="text-link" href="${escapeHtml(item.changelogUrl)}" target="_blank" rel="noopener noreferrer">Changelog</a>
            </div>
          </article>
        `;
      })
      .join('');
  }

  function renderArchive() {
    archiveGrid.innerHTML = catalog.archive
      .map(
        (item) => `
        <a class="archive-item" href="${escapeHtml(item.url)}" target="_blank" rel="noopener noreferrer">
          <h3>${escapeHtml(item.name)} ↗</h3>
          <p>${escapeHtml(item.desc)}</p>
        </a>`,
      )
      .join('');
  }

  filterButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      activeFilter = btn.dataset.filter || 'all';
      filterButtons.forEach((b) => {
        const active = b === btn;
        b.classList.toggle('is-active', active);
        b.setAttribute('aria-selected', String(active));
      });
      renderReleases();
    });
  });

  async function init() {
    try {
      const res = await fetch('./data/releases.json');
      catalog = await res.json();
      renderReleases();
      renderArchive();

      const repos = catalog.releases.map((r) => r.repo);
      const { data, fromCache } = await fetchLiveReleases(catalog.owner, repos);
      liveByRepo = data;
      const syncedCount = Object.keys(liveByRepo).length;
      if (syncedCount > 0) {
        syncStatus.textContent = `Synced live with GitHub Releases (${syncedCount}/${repos.length} repositories${fromCache ? ' · cached' : ''}).`;
        renderReleases();
      } else {
        syncStatus.textContent = `Showing curated release catalog (updated ${catalog.updatedAt}).`;
      }
    } catch {
      syncStatus.textContent = 'Could not load release catalog.';
    }
  }

  init();
})();

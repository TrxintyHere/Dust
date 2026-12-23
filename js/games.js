// c:\Users\corde\Documents\Dust\js\games.js
// Language: JavaScript (ES2020) / Target: Dust 921-Game Deduplicated Catalog & Player Stage

(function () {
  let catalog = [];
  let loaded = false;
  let activeBlobUrl = null;
  let activeAbort = null;

  async function loadCatalog() {
    if (loaded) return catalog;
    try {
      const res = await fetch('./data/games.json');
      if (!res.ok) throw new Error('Catalog fetch failed');
      const data = await res.json();
      if (Array.isArray(data)) {
        catalog = data;
        loaded = true;
      }
    } catch (err) {
      console.error('[DustGames] Failed loading catalog:', err);
      catalog = [];
    }
    return catalog;
  }

  function hashHue(str) {
    let h = 0;
    for (let i = 0; i < str.length; i++) h = (h * 31 + str.charCodeAt(i)) >>> 0;
    return h % 360;
  }

  function posterBackground(title) {
    const h = hashHue(title);
    const h2 = (h + 36) % 360;
    return `linear-gradient(135deg, hsl(${h}, 42%, 14%), hsl(${h2}, 52%, 22%) 60%, #09090d)`;
  }

  function teardown() {
    if (activeAbort) {
      activeAbort.abort();
      activeAbort = null;
    }
    if (activeBlobUrl) {
      URL.revokeObjectURL(activeBlobUrl);
      activeBlobUrl = null;
    }
  }

  async function launchInStage(game, container, opts = {}) {
    teardown();
    const useProxy = Boolean(opts.useProxy);
    const onStatus = typeof opts.onStatus === 'function' ? opts.onStatus : () => {};

    container.innerHTML = `
      <div class="game-loader">
        <div class="loader-ring"></div>
        <strong id="gl-title">Loading ${escapeHtml(game.title)}...</strong>
        <small id="gl-sub">${game.mode === 'blob' ? `Downloading offline bundle${game.sizeMB ? ` (${game.sizeMB} MB)` : ''}...` : 'Connecting to web port...'}</small>
      </div>
    `;

    const iframe = document.createElement('iframe');
    iframe.className = 'game-play-frame';
    iframe.setAttribute('allowfullscreen', 'true');
    iframe.setAttribute('allow', 'autoplay; fullscreen; gamepad; pointer-lock');

    if (game.mode === 'blob' && !useProxy) {
      activeAbort = new AbortController();
      onStatus('Fetching game bundle...');
      try {
        const res = await fetch(game.url, { signal: activeAbort.signal });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const html = await res.text();
        const blob = new Blob([html], { type: 'text/html; charset=utf-8' });
        activeBlobUrl = URL.createObjectURL(blob);
        iframe.src = activeBlobUrl;
        container.innerHTML = '';
        container.appendChild(iframe);
        onStatus('Running offline bundle');
      } catch (err) {
        if (err.name === 'AbortError') return;
        container.innerHTML = `
          <div class="game-loader">
            <strong>Could not fetch offline bundle</strong>
            <small>${escapeHtml(err.message || 'Network error')}. Try "Route via Proxy" above.</small>
          </div>
        `;
        onStatus('Load error');
      }
      return;
    }

    // Iframe web port (direct or via Dust Epoxy/libcurl proxy)
    const targetUrl =
      useProxy && window.DustProxy
        ? window.DustProxy.encodeProxyUrl(game.url)
        : game.url;

    iframe.src = targetUrl;
    container.innerHTML = '';
    container.appendChild(iframe);
    onStatus(useProxy ? 'Running via Dust Proxy' : 'Running Web Port');
  }

  function escapeHtml(s) {
    return String(s || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  window.DustGames = {
    loadCatalog,
    getCatalog: () => catalog,
    posterBackground,
    launchInStage,
    teardown
  };
})();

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

    const thumbBg = game.thumb ? `background-image:url('${escapeHtml(game.thumb)}')` : `background:${posterBackground(game.title)}`;
    container.innerHTML = `
      <div class="game-splash-loader">
        <div class="game-splash-bg" style="${thumbBg}"></div>
        <div class="game-splash-card">
          ${game.thumb ? `<img class="game-splash-thumb" src="${escapeHtml(game.thumb)}" alt="" referrerpolicy="no-referrer" />` : ''}
          <strong>${escapeHtml(game.title)}</strong>
          <small id="gl-sub">${game.mode === 'blob' ? 'DOWNLOADING 0%' : 'LOADING GAME...'}</small>
          <div class="splash-bar"><div class="splash-bar-fill" id="gl-bar"></div></div>
        </div>
      </div>
    `;

    const subEl = () => container.querySelector('#gl-sub');
    const barEl = () => container.querySelector('#gl-bar');

    const iframe = document.createElement('iframe');
    iframe.className = 'game-play-frame';
    iframe.setAttribute('allowfullscreen', 'true');
    iframe.setAttribute('allow', 'autoplay; fullscreen; gamepad; pointer-lock; cross-origin-isolated');

    if (game.mode === 'blob' && !useProxy) {
      activeAbort = new AbortController();
      onStatus('Downloading');
      try {
        const res = await fetch(game.url, { signal: activeAbort.signal });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const total = Number(res.headers.get('content-length') || 0);
        let html = '';

        if (res.body && res.body.getReader) {
          const reader = res.body.getReader();
          const chunks = [];
          let received = 0;
          while (true) {
            const { done, value } = await reader.read();
            if (done) break;
            chunks.push(value);
            received += value.length;
            const pct = total ? Math.min(99, Math.round((received / total) * 100)) : Math.min(95, Math.round(received / 150000));
            if (subEl()) subEl().textContent = `DOWNLOADING ${pct}%`;
            if (barEl()) barEl().style.width = `${Math.max(8, pct)}%`;
          }
          const rawBlob = new Blob(chunks, { type: 'text/html; charset=utf-8' });
          // If an offline bundle still uses Ruffle inside a blob: iframe, inject CDN publicPath so Ruffle WASM loads cleanly
          html = await rawBlob.text();
        } else {
          html = await res.text();
        }

        // Strip third-party analytics / redirector wrapper tags from raw HTML game bundles
        html = html
          .replace(/<script[^>]+data-r=["'][^"']*["'][^>]*>[\s\S]*?<\/script>/gi, '')
          .replace(/<script[^>]*googletagmanager\.com[^>]*><\/script>/gi, '');

        if (/ruffle/i.test(html) && !/RufflePlayer\.config/.test(html)) {
          html = html.replace(
            /<head([^>]*)>/i,
            `<head$1><script>window.RufflePlayer=window.RufflePlayer||{};window.RufflePlayer.config={publicPath:"https://unpkg.com/@ruffle-rs/ruffle/"};</script>`
          );
        }
        const blob = new Blob([html], { type: 'text/html; charset=utf-8' });
        activeBlobUrl = URL.createObjectURL(blob);

        iframe.src = activeBlobUrl;
        container.innerHTML = '';
        container.appendChild(iframe);
        onStatus('Running');
      } catch (err) {
        if (err.name === 'AbortError') return;
        if (subEl()) subEl().textContent = 'LOAD ERROR — TRY PROXY BUTTON (⇄)';
        onStatus('Error');
      }
      return;
    }

    if (barEl()) barEl().style.width = '75%';
    const targetUrl =
      useProxy && window.DustProxy
        ? window.DustProxy.encodeProxyUrl(game.url)
        : game.url;

    iframe.src = targetUrl;
    container.innerHTML = '';
    container.appendChild(iframe);
    onStatus(useProxy ? 'Proxied' : 'Running');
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

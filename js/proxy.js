// c:\Users\corde\Documents\Dust\js\proxy.js
// Language: JavaScript (ES2020) / Browser ServiceWorker + BareMux v2 / Target: Dust Proxy (Epoxy & libcurl)

(function () {
  const DEFAULT_WISP = 'wss://wisp.mercurywork.shop/';
  const BAREMUX_MJS = 'https://cdn.jsdelivr.net/npm/@mercuryworkshop/bare-mux@2.1.9/dist/index.mjs';
  const EPOXY_URL = 'https://cdn.jsdelivr.net/npm/@mercuryworkshop/epoxy-transport@2.1.27/dist/index.mjs';
  const LIBCURL_URL = 'https://cdn.jsdelivr.net/npm/@mercuryworkshop/libcurl-transport@1.5.0/dist/index.mjs';

  let bareMuxConn = null;
  let swReady = false;
  let activeTransport = 'epoxy';
  let activeWisp = DEFAULT_WISP;
  let lastError = null;

  const shieldChannel = typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel('dust-shield') : null;
  const blockedCallbacks = new Set();

  if (shieldChannel) {
    shieldChannel.onmessage = (ev) => {
      if (ev.data && ev.data.type === 'blocked') {
        blockedCallbacks.forEach((fn) => fn(ev.data.url));
      }
    };
  }

  async function initServiceWorker() {
    if (!('serviceWorker' in navigator)) {
      lastError = 'Service Workers not supported in this browser.';
      return false;
    }
    if (location.protocol === 'file:') {
      lastError = 'Open Dust over HTTPS to activate the proxy Service Worker.';
      return false;
    }
    try {
      const reg = await navigator.serviceWorker.register('/sw.js', { scope: '/' });
      await navigator.serviceWorker.ready;
      if (!navigator.serviceWorker.controller) {
        // Wait briefly for clients.claim() to take control
        await new Promise((resolve) => {
          const onCtrl = () => {
            navigator.serviceWorker.removeEventListener('controllerchange', onCtrl);
            resolve();
          };
          navigator.serviceWorker.addEventListener('controllerchange', onCtrl);
          setTimeout(resolve, 1200);
        });
      }
      swReady = Boolean(reg);
      return true;
    } catch (err) {
      lastError = err.message || String(err);
      swReady = false;
      return false;
    }
  }

  async function configureTransport(transportName, customWispUrl) {
    activeTransport = transportName === 'libcurl' ? 'libcurl' : 'epoxy';
    activeWisp = (customWispUrl || '').trim() || DEFAULT_WISP;

    if (location.protocol === 'file:') return { ok: false, reason: 'file-protocol' };

    try {
      if (!swReady) await initServiceWorker();
      if (!bareMuxConn) {
        const mod = await import(BAREMUX_MJS);
        const BareMuxConnection = mod.BareMuxConnection || (mod.default && mod.default.BareMuxConnection);
        if (!BareMuxConnection) throw new Error('BareMuxConnection export unavailable');
        bareMuxConn = new BareMuxConnection('/baremux-worker.js');
      }

      const transportUrl = activeTransport === 'libcurl' ? LIBCURL_URL : EPOXY_URL;
      const curTransport = await bareMuxConn.getTransport().catch(() => null);
      if (curTransport !== transportUrl || customWispUrl !== undefined) {
        await bareMuxConn.setTransport(transportUrl, [{ wisp: activeWisp }]);
      }
      lastError = null;
      return { ok: true, transport: activeTransport, wisp: activeWisp };
    } catch (err) {
      lastError = err.message || String(err);
      return { ok: false, transport: activeTransport, wisp: activeWisp, error: lastError };
    }
  }

  function encodeProxyUrl(targetUrl) {
    if (window.__uv$config && typeof window.__uv$config.encodeUrl === 'function') {
      return window.__uv$config.prefix + window.__uv$config.encodeUrl(targetUrl);
    }
    return targetUrl;
  }

  function setShieldLevel(level) {
    if (shieldChannel) {
      shieldChannel.postMessage({ type: 'set-shield', level });
    }
  }

  function onBlocked(fn) {
    blockedCallbacks.add(fn);
    return () => blockedCallbacks.delete(fn);
  }

  async function clearProxyData() {
    try {
      if ('caches' in window) {
        const keys = await caches.keys();
        await Promise.all(keys.map((k) => caches.delete(k)));
      }
      if ('indexedDB' in window && indexedDB.databases) {
        const dbs = await indexedDB.databases();
        dbs.forEach((db) => {
          if (db.name && /uv|bare|epoxy|curl|proxy/i.test(db.name)) {
            indexedDB.deleteDatabase(db.name);
          }
        });
      }
    } catch (_) {}
  }

  window.DustProxy = {
    DEFAULT_WISP,
    initServiceWorker,
    configureTransport,
    encodeProxyUrl,
    setShieldLevel,
    onBlocked,
    clearProxyData,
    getStatus: () => ({
      swReady,
      transport: activeTransport,
      wisp: activeWisp,
      lastError
    })
  };
})();

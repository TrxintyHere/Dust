// c:\Users\corde\Documents\Dust\sw.js
// Language: JavaScript (ES2020) / ServiceWorker / Target: Dust Ultraviolet + BareMux (Epoxy/libcurl) + Shield

/* global importScripts, UVServiceWorker */
importScripts('https://cdn.jsdelivr.net/npm/@mercuryworkshop/bare-mux@2.1.9/dist/index.js');
importScripts('https://cdn.jsdelivr.net/npm/@titaniumnetwork-dev/ultraviolet@3.2.10/dist/uv.bundle.js');
importScripts('/uv.config.js');
importScripts('https://cdn.jsdelivr.net/npm/@titaniumnetwork-dev/ultraviolet@3.2.10/dist/uv.sw.js');

const uv = new UVServiceWorker();
let shieldLevel = 'optimal';
const shieldChannel = typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel('dust-shield') : null;

const BASIC_BLOCK = /(doubleclick\.net|googlesyndication\.com|adservice\.google|adnxs\.com|taboola\.com|outbrain\.com|popads\.net|propellerads)/i;
const OPTIMAL_BLOCK = /(\/ads\/|\/adserver|google-analytics\.com|googletagmanager\.com|hotjar\.com|scorecardresearch\.com|criteo\.com|pubmatic\.com|rubiconproject\.com|amazon-adsystem\.com)/i;
const COMPLETE_BLOCK = /(facebook\.net\/.*fbevents|clarity\.ms|mixpanel\.com|segment\.io|sentry\.io|tiktok\.com\/.*pixel|quantserve\.com|chartbeat\.com)/i;

if (shieldChannel) {
  shieldChannel.onmessage = (ev) => {
    if (ev.data && ev.data.type === 'set-shield') {
      shieldLevel = ev.data.level || 'optimal';
    }
  };
}

function shouldBlock(decodedUrl) {
  if (shieldLevel === 'off') return false;
  if (BASIC_BLOCK.test(decodedUrl)) return true;
  if ((shieldLevel === 'optimal' || shieldLevel === 'complete') && OPTIMAL_BLOCK.test(decodedUrl)) return true;
  if (shieldLevel === 'complete' && COMPLETE_BLOCK.test(decodedUrl)) return true;
  return false;
}

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));

self.addEventListener('fetch', (event) => {
  const url = event.request.url;
  const prefix = (self.__uv$config && self.__uv$config.prefix) || '/dust-proxy/';

  if (url.includes(prefix)) {
    const encodedPart = url.split(prefix)[1] || '';
    let decoded = '';
    try {
      decoded = self.__uv$config.decodeUrl(encodedPart);
    } catch (_) {}

    if (decoded && shouldBlock(decoded)) {
      if (shieldChannel) {
        shieldChannel.postMessage({ type: 'blocked', url: decoded });
      }
      event.respondWith(new Response('', { status: 204, statusText: 'Blocked by Dust Shield' }));
      return;
    }

    event.respondWith(
      uv.fetch(event).catch(
        (err) =>
          new Response(
            `<!doctype html><html><body style="background:#050507;color:#f4f4f6;font-family:Inter,sans-serif;display:grid;place-items:center;min-height:100vh;padding:24px;text-align:center;">
              <div style="max-width:460px;">
                <h2 style="color:#fde68a;margin-bottom:8px;">Proxy Transport Error</h2>
                <p style="color:#a1a1aa;font-size:14px;line-height:1.55;">${String(err && err.message ? err.message : err)}</p>
                <p style="color:#71717a;font-size:12.5px;margin-top:10px;">Try switching between <b>Epoxy</b> and <b>libcurl</b> or entering a custom Wisp server (<code>wss://...</code>) in Settings → Proxy.</p>
              </div>
            </body></html>`,
            { status: 502, headers: { 'Content-Type': 'text/html; charset=utf-8' } }
          )
      )
    );
  }
});

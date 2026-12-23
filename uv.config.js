// c:\Users\corde\Documents\Dust\uv.config.js
// Language: JavaScript (ES2020) / Browser & ServiceWorker / Target: Ultraviolet Proxy Config

(function (global) {
  const basePath = (function () {
    try {
      const p = (global.location && global.location.pathname) || '/';
      return p.endsWith('/') ? p : p.replace(/[^/]*$/, '');
    } catch (_) {
      return '/';
    }
  })();

  global.__uv$config = {
    prefix: basePath + 'dust-proxy/',
    encodeUrl: function (str) {
      if (!str) return str;
      return encodeURIComponent(
        str
          .toString()
          .split('')
          .map((char, ind) => (ind % 2 ? String.fromCharCode(char.charCodeAt(0) ^ 2) : char))
          .join('')
      );
    },
    decodeUrl: function (str) {
      if (!str) return str;
      const [input, ...search] = str.split('?');
      return (
        decodeURIComponent(input)
          .split('')
          .map((char, ind) => (ind % 2 ? String.fromCharCode(char.charCodeAt(0) ^ 2) : char))
          .join('') + (search.length ? '?' + search.join('?') : '')
      );
    },
    handler: 'https://cdn.jsdelivr.net/npm/@titaniumnetwork-dev/ultraviolet@3.2.10/dist/uv.handler.js',
    client: 'https://cdn.jsdelivr.net/npm/@titaniumnetwork-dev/ultraviolet@3.2.10/dist/uv.client.js',
    bundle: 'https://cdn.jsdelivr.net/npm/@titaniumnetwork-dev/ultraviolet@3.2.10/dist/uv.bundle.js',
    config: basePath + 'uv.config.js',
    sw: 'https://cdn.jsdelivr.net/npm/@titaniumnetwork-dev/ultraviolet@3.2.10/dist/uv.sw.js'
  };
})(typeof self !== 'undefined' ? self : window);

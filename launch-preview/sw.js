/* Chattanooga Thrift Trail: offline support.
   - The page itself is always fetched fresh when you're online (so updates arrive automatically)
     and the last good copy is used when you're offline.
   - Map library, fonts and map tiles you've already viewed are kept for offline use.
   - Live things (route lines, reviews, analytics) are never stored. */
var VERSION = 'ctt-v3'; // v20.9: bumped so every device drops its old caches and the new network-first rule below takes over
var SHELL_CACHE = VERSION + '-shell';
var RUNTIME_CACHE = VERSION + '-runtime';
/* Saved map data has fixed names shared with prefetch.js and navmap.js. Never rename them: a new name would throw away every map tile and road saved on the phone in the background. */
var TILE_CACHE = 'ctt-pv-tiles';
var MAX_TILES = 9000; /* v36.169: the background download saves a whole service area of home-map tiles */
var OFM_CACHE = 'ctt-pv-ofm';
var KEEP = [SHELL_CACHE, RUNTIME_CACHE, TILE_CACHE, OFM_CACHE, 'ctt-pv-shell', 'ctt-routes']; /* ctt-routes: roads between shops saved by prefetch.js (v36.181) */
var SHELL = ['./', 'index.html', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png', 'apple-touch-icon.png', 'favicon.ico'];
var RUNTIME_HOSTS = ['cdnjs.cloudflare.com', 'fonts.googleapis.com', 'fonts.gstatic.com', 'www.gstatic.com'];

self.addEventListener('install', function(e) {
  e.waitUntil(
    caches.open(SHELL_CACHE).then(function(c) {
      return Promise.all(SHELL.map(function(u) { return c.add(u).catch(function() {}); }));
    }).then(function() { return self.skipWaiting(); })
  );
});

self.addEventListener('activate', function(e) {
  e.waitUntil(
    caches.keys().then(function(keys) {
      return Promise.all(keys.filter(function(k) { return KEEP.indexOf(k) === -1; }).map(function(k) { return caches.delete(k); }));
    }).then(function() { return self.clients.claim(); })
  );
});

function trim(cacheName, max) {
  return caches.open(cacheName).then(function(c) {
    return c.keys().then(function(keys) {
      if (keys.length <= max) return;
      return Promise.all(keys.slice(0, keys.length - max).map(function(k) { return c.delete(k); }));
    });
  });
}

function staleWhileRevalidate(req, cacheName, max) {
  return caches.open(cacheName).then(function(cache) {
    return cache.match(req).then(function(hit) {
      var net = fetch(req).then(function(res) {
        if (res && (res.ok || res.type === 'opaque')) {
          cache.put(req, res.clone()).then(function() { if (max) trim(cacheName, max); });
        }
        return res;
      }).catch(function() { return hit; });
      return hit || net;
    });
  });
}


// v34.44: network first, but on weak signal fall back to the saved copy after a few seconds (the network request keeps going and refreshes the copy).
function networkFirstFast(req, fetchUrl, cacheKey, ms, fixRedirect) {
  return new Promise(function(resolve) {
    var done = false;
    function finish(r) { if (!done) { done = true; resolve(r); } }
    var timer = setTimeout(function() {
      caches.match(cacheKey, { ignoreSearch: true }).then(function(hit) { if (hit) finish(hit); });
    }, ms);
    fetch(fetchUrl, { cache: 'no-cache', credentials: 'same-origin' }) /* v36.204: asks "has this changed?" instead of downloading the whole file every time, so an unchanged page costs only a tiny reply */.then(function(res) {
      if (fixRedirect && res && res.redirected && res.url && new URL(res.url).origin === self.location.origin) { clearTimeout(timer); finish(Response.redirect(res.url, 302)); return; }
      if (res && res.ok) { var copy = res.clone(); caches.open(SHELL_CACHE).then(function(c) { c.put(cacheKey, copy); }); }
      clearTimeout(timer); finish(res);
    }).catch(function() {
      clearTimeout(timer);
      caches.match(cacheKey, { ignoreSearch: true }).then(function(hit) {
        if (hit) return finish(hit);
        if (fixRedirect) return caches.match('index.html').then(function(h) { return h || caches.match('./'); }).then(finish);
        finish(Response.error());
      });
    });
  });
}

self.addEventListener('fetch', function(e) {
  var req = e.request;
  if (req.method !== 'GET') return;
  var url = new URL(req.url);
  if (req.cache === 'no-store') return; // the page's own "is there a newer version?" check always goes to the network

  // The page: network first, saved copy when offline.
  if (req.mode === 'navigate') {
    e.respondWith(networkFirstFast(req, req.url, req, 1500, true)); /* v36.204: a weak signal falls back to the saved copy after 1.5 s (was 2.5 s) */
    return;
  }

  if (url.origin === self.location.origin) {
    // Pages, scripts, data and lists (html, js, json, xml, txt): network first, so a new release is never one reload behind (saved copy only when offline).
    // Pictures, icons and the manifest: saved copy first, refreshed quietly in the background.
    if (/\.(png|jpe?g|gif|svg|webp|ico|webmanifest|woff2?)$/i.test(url.pathname)) { e.respondWith(staleWhileRevalidate(req, SHELL_CACHE)); return; }
    // v36.176: scripts and styles with a version in the address (?v=) never change under that address, so the saved copy is used at once and the network only fills it in the first time
    if (/\.(js|css)$/i.test(url.pathname) && /[?&]v=/.test(url.search)) {
      e.respondWith(caches.match(req).then(function(hit) {
        if (hit) return hit;
        return fetch(req).then(function(res) { if (res && res.ok) { var cp = res.clone(); caches.open(SHELL_CACHE).then(function(c) { c.put(req, cp); }); } return res; });
      }));
      return;
    }
    e.respondWith(networkFirstFast(req, req.url, req, 1500, false));
    return;
  }
  if (/(^|\.)(tile\.openstreetmap\.org|basemaps\.cartocdn\.com)$/.test(url.hostname)) {
    e.respondWith(staleWhileRevalidate(req, TILE_CACHE, MAX_TILES));
    return;
  }
  if (url.hostname === 'tiles.openfreemap.org') { /* v36.100 (Mod): Navigate map tiles, fonts and sprites are saved on the phone; the style and tile list stay network first */
    var live = /\/styles\//.test(url.pathname) || /\/planet\/?$/.test(url.pathname) || /\/planet\/[^\/]+\/?$/.test(url.pathname);
    e.respondWith(live ? caches.open(OFM_CACHE).then(function(c) { return fetch(req).then(function(r) { if (r && r.ok) c.put(req, r.clone()); return r; }).catch(function() { return c.match(req).then(function(h) { return h || Response.error(); }); }); }) : caches.open(OFM_CACHE).then(function(c) { return c.match(req, { ignoreVary: true }).then(function(h) { if (h) return h; return fetch(req).then(function(r) { if (r && r.ok) { c.put(req, r.clone()).then(function() { trim(OFM_CACHE, 4000); }); } return r; }); }); }));
    return;
  }
  if (RUNTIME_HOSTS.indexOf(url.hostname) !== -1) {
    e.respondWith(staleWhileRevalidate(req, RUNTIME_CACHE));
    return;
  }
  // everything else (routing, reviews, analytics) goes straight to the network
});

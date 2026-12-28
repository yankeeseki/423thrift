/* v36.169 (Mod): quiet background download. The home page loads first. Once it is idle, the Trail keeps saving map tiles on the phone in rings, starting with the area around you (or today's route) and working outward, so the maps open fast and keep working when the signal drops. It paces itself by how fast the connection is. */
(function () {
  'use strict';
  if (!window.caches || !window.fetch || window.__cttBg) return;
  window.__cttBg = 1; window.cttBgP = 0; window.cttBgProgress = function () { return window.cttBgP; }; /* 0 to 1; Navigate's loading dots wait for 0.6 */
  var RASTER = 'https://basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}.png?key=cb1_5m6d_1_a27585634ae9025282af4bb3';
  var TILE_CACHE = 'ctt-v3-tiles', OFM_CACHE = 'ctt-v3-ofm';
  var DONE_KEY = 'ctt-bg-done', WEEK = 7 * 24 * 3600 * 1000;
  var lastInput = 0;
  ['touchstart', 'touchmove', 'wheel', 'keydown', 'pointerdown'].forEach(function (ev) { window.addEventListener(ev, function () { lastInput = Date.now(); }, { passive: true, capture: true }); });

  var bgFresh = false; try { var d0 = parseInt(localStorage.getItem(DONE_KEY) || '0', 10); if (d0 && Date.now() - d0 < (window.cttBgFresh || WEEK)) { window.cttBgP = 1; bgFresh = true; } } catch (e) {}
  try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist(); } catch (e) {}

  function tx(lng, z) { return Math.floor((lng + 180) / 360 * (1 << z)); }
  function ty(lat, z) { var r = lat * Math.PI / 180; return Math.floor((1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2 * (1 << z)); }
  function lngOf(x, z) { return x / (1 << z) * 360 - 180; }
  function latOf(y, z) { var n = Math.PI - 2 * Math.PI * y / (1 << z); return 180 / Math.PI * Math.atan(0.5 * (Math.exp(n) - Math.exp(-n))); }
  function km(la1, lo1, la2, lo2) { var dx = (lo2 - lo1) * 91.2, dy = (la2 - la1) * 111; return Math.sqrt(dx * dx + dy * dy); }

  function navBusy() { try { return document.body.classList.contains('v1nav'); } catch (e) { return false; } } /* v36.223: no background saving while Go is driving: the phone froze for minutes */
  function whenIdle(fn) { if (window.requestIdleCallback) requestIdleCallback(fn, { timeout: 4000 }); else setTimeout(fn, 1500); }
  function start() {
    var data = null; try { data = window.cttBgData && window.cttBgData(); } catch (e) {}
    var all = (data && data.all || []).filter(function (s) { return typeof s.lat === 'number' && typeof s.lng === 'number'; });
    if (!all.length) { setTimeout(start, 4000); return; }
    var south = 90, north = -90, west = 180, east = -180;
    all.forEach(function (s) { south = Math.min(south, s.lat); north = Math.max(north, s.lat); west = Math.min(west, s.lng); east = Math.max(east, s.lng); });
    south -= 0.06; north += 0.06; west -= 0.08; east += 0.08;
    var route = (data.route || []).filter(function (s) { return typeof s.lat === 'number'; });
    function begin(center) {
      var tasks = build(center, route, { south: south, north: north, west: west, east: east });
      run(tasks);
    }
    var fallback = { lat: 35.0456, lng: -85.3097 };
    if (route.length) fallback = { lat: route[0].lat, lng: route[0].lng };
    try {
      if (navigator.permissions && navigator.geolocation) {
        navigator.permissions.query({ name: 'geolocation' }).then(function (p) {
          if (p.state === 'granted') navigator.geolocation.getCurrentPosition(function (pos) { begin({ lat: pos.coords.latitude, lng: pos.coords.longitude }); }, function () { begin(fallback); }, { maximumAge: 600000, timeout: 8000 });
          else begin(fallback);
        }).catch(function () { begin(fallback); });
      } else begin(fallback);
    } catch (e) { begin(fallback); }
  }

  var MAXR = { 8: 1e9, 9: 1e9, 10: 1e9, 11: 1e9, 12: 90, 13: 40, 14: 20, 15: 6, 16: 2 };
  var ZORD = { 14: 0, 13: 1, 12: 2, 15: 3, 11: 4, 10: 5, 16: 6, 9: 7, 8: 8 };
  var RINGS = [3, 8, 16, 32, 64, 1e9];

  function build(center, route, bb) {
    var list = [];
    function effDist(la, lo) {
      var d = km(center.lat, center.lng, la, lo);
      for (var i = 0; i < route.length; i++) { var r = km(route[i].lat, route[i].lng, la, lo) + 1.5; if (r < d) d = r; }
      return d;
    }
    Object.keys(MAXR).forEach(function (zs) {
      var z = +zs, n = 1 << z, x0 = Math.max(0, tx(bb.west, z)), x1 = Math.min(n - 1, tx(bb.east, z)), y0 = Math.max(0, ty(bb.north, z)), y1 = Math.min(n - 1, ty(bb.south, z));
      for (var x = x0; x <= x1; x++) for (var y = y0; y <= y1; y++) {
        var d = effDist(latOf(y + 0.5, z), lngOf(x + 0.5, z));
        if (d > MAXR[z]) continue;
        var ring = 0; while (ring < RINGS.length - 1 && d > RINGS[ring]) ring++;
        var key = ring * 1000 + ZORD[z] * 100 + Math.min(99, d);
        list.push({ z: z, x: x, y: y, k: key });
      }
    });
    list.sort(function (a, b) { return a.k - b.k; });
    return list.slice(0, 5000);
  }

  function run(tiles) {
    var vTpl = null, queue = [], stop = false;
    function finish() { window.cttBgP = 1; try { localStorage.setItem(DONE_KEY, String(Date.now())); } catch (e) {} }
    // Navigate map extras first (style, sprites, fonts) and the vector tile address
    var fetchStyle = fetch('https://tiles.openfreemap.org/planet', { mode: 'cors' }).then(function (r) { return r.json(); }).then(function (j) { vTpl = j && j.tiles && j.tiles[0]; }).catch(function () {});
    var extras = ['https://tiles.openfreemap.org/styles/liberty'];
    var fonts = ['Noto%20Sans%20Regular', 'Noto%20Sans%20Bold', 'Noto%20Sans%20Italic'], ranges = ['0-255', '256-511', '8192-8447'];
    fonts.forEach(function (f) { ranges.forEach(function (r) { extras.push('https://tiles.openfreemap.org/fonts/' + f + '/' + r + '.pbf'); }); });
    var fetchSprite = fetch('https://tiles.openfreemap.org/styles/liberty', { mode: 'cors' }).then(function (r) { return r.json(); }).then(function (j) {
      if (j && typeof j.sprite === 'string') ['.json', '.png', '@2x.json', '@2x.png'].forEach(function (x) { extras.push(j.sprite + x); });
    }).catch(function () {});
    var appFiles = (window.cttBgFiles || []).slice(), ai = 0, retry = [], rounds = 0;
    var conc = 3, ewma = 600, inflight = 0, idx = 0, ei = 0, missed = 0, rasterOk = true, spaceChecked = 0;
    function pace() { if (ewma > 2500) conc = 1; else if (ewma > 1200) conc = 2; else if (ewma > 500) conc = 3; else conc = 5; } /* v36.204: a fast connection (wifi) downloads many more map pieces at once */
    function spaceOk() {
      if (Date.now() - spaceChecked < 20000) return Promise.resolve(true);
      spaceChecked = Date.now();
      if (!navigator.storage || !navigator.storage.estimate) return Promise.resolve(true);
      return navigator.storage.estimate().then(function (e) { return !e.quota || (e.quota - e.usage) > 60 * 1024 * 1024; }).catch(function () { return true; });
    }
    function save(cacheName, url, force) {
      return caches.open(cacheName).then(function (c) {
        return c.match(url, { ignoreVary: true }).then(function (hit) {
          if (hit && !force) return;
          var t0 = Date.now();
          return fetch(url, { mode: 'cors' }).then(function (r) {
            ewma = ewma * 0.8 + (Date.now() - t0) * 0.2;
            if (r && r.ok) return c.put(url, r);
            throw new Error('http ' + (r && r.status));
          });
        });
      });
    }
    function track(job, redo) { return job.catch(function () { retry.push(redo); }); }
    function nextTask() {
      if (ai < appFiles.length) { var af = appFiles[ai++]; if (warmed[af]) return Promise.resolve(); return track(save('ctt-v3-shell', af, true), function () { appFiles.push(af); }); }
      if (ei < extras.length) { var u = extras[ei++]; return track(save(OFM_CACHE, u), function () { extras.push(u); }); }
      if (idx >= tiles.length && retry.length && !inflight && navigator.onLine !== false) { var rr = retry.splice(0); rr.forEach(function (f) { f(); }); rounds++; return nextTask(); }
      if (idx >= tiles.length && ei >= extras.length && ai >= appFiles.length) return null;
      if (idx >= tiles.length) return null;
      var t = tiles[idx++]; window.cttBgP = Math.max(window.cttBgP, idx / tiles.length);
      // vector tile for Navigate, raster tile for the home map
      var jobs = [];
      if (vTpl && t.z <= 14) { var vu = vTpl.replace('{z}', t.z).replace('{x}', t.x).replace('{y}', t.y); jobs.push(track(save(OFM_CACHE, vu), function () { extras.push(vu); })); }
      if (rasterOk && t.z >= 8) jobs.push(save(TILE_CACHE, RASTER.replace('{z}', t.z).replace('{x}', t.x).replace('{y}', t.y)).catch(function (e) { if (++missed > 25 && /Failed to fetch|NetworkError|Load failed/.test(String(e))) rasterOk = false; throw e; }));
      return Promise.all(jobs.map(function (p) { return p.catch(function () {}); }));
    }
    function pump() {
      if (stop) return;
      if (Date.now() - lastInput < 1200 || navBusy()) { setTimeout(pump, navBusy() ? 4000 : 800); return; } // stay out of the way while you scroll or tap
      pace();
      while (inflight < conc) {
        var p = nextTask();
        if (!p) { if (!inflight && !retry.length) { stop = true; finish(); } return; }
        inflight++;
        p.catch(function () {}).then(function () { inflight--; setTimeout(pump, 15); });
      }
    }
    Promise.all([fetchStyle, fetchSprite]).then(function () {
      var tick = function () {
        if (stop) return;
        spaceOk().then(function (ok) { if (!ok) { stop = true; window.cttBgP = 1; return; } pump(); });
      };
      tick(); setInterval(function () { if (!stop && !inflight) tick(); }, 5000);
      window.addEventListener('online', function () { if (!stop) setTimeout(tick, 500); }); document.addEventListener('visibilitychange', function () { if (!document.hidden && !stop) setTimeout(tick, 500); });
    });
  }

  /* v36.176: the app's own files (Navigate map code, map library, page data) start downloading right away, ahead of the map tiles, so the first Go or page tap never waits on them */
  var warmed = {};
  function warm() {
    var cn = navigator.connection; if (cn && cn.saveData) return;
    var list = (window.cttBgFiles || []).slice(), n = 0;
    function next() {
      if (n >= list.length) return; var u = list[n++]; warmed[u] = 1;
      caches.open('ctt-v3-shell').then(function (c) { return fetch(u, { cache: 'no-cache' }).then(function (r) { if (r && r.ok) return c.put(u, r); }); }).catch(function () { delete warmed[u]; }).then(next);
    }
    next(); next();
  }
  /* v36.179: never stops. Every few minutes while the app is open (and each time you come back to it) the app's own files are checked for a newer copy and saved again, so nothing is ever fetched while you wait. The map tiles run in rings until the whole service area is saved. */
  function keep() { setInterval(function () { if (!document.hidden && navigator.onLine !== false) { warmed = {}; warm(); } }, 5 * 60 * 1000); document.addEventListener('visibilitychange', function () { if (!document.hidden && navigator.onLine !== false) { warmed = {}; setTimeout(warm, 1500); } }); window.addEventListener('online', function () { setTimeout(function () { warmed = {}; warm(); }, 1500); }); }

  /* v36.181 (Mod): every road between neighbouring shops is fetched and saved on the phone, so any route you build or change is already on the device. Each shop gets its 6 nearest neighbours both ways; today's route goes first. Runs one at a time, never while you are tapping, and starts again whenever there is something new to fetch. */
  var LEGS = { run: 0, want: [], fail: {}, done: {} }, HOSTS = ['https://router.project-osrm.org/route/v1/driving/', 'https://routing.openstreetmap.de/routed-car/route/v1/driving/'], LQ = '?overview=full&geometries=geojson&steps=true';
  function lkey(a, b) { return location.origin + '/__route/pre:' + a.lng + ',' + a.lat + ';' + b.lng + ',' + b.lat; }
  window.cttLegWant = function (pairs) { try { pairs.forEach(function (p) { LEGS.want.push(p); }); setTimeout(legsRun, 300); } catch (e) {} };
  function legFetch(a, b) {
    return new Promise(function (res, rej) {
      var left = HOSTS.length, done = false, path = a.lng + ',' + a.lat + ';' + b.lng + ',' + b.lat;
      HOSTS.forEach(function (h) { var c = window.AbortController ? new AbortController() : null, t = setTimeout(function () { if (c) c.abort(); }, 9000);
        fetch(h + path + LQ, c ? { signal: c.signal } : {}).then(function (r) { clearTimeout(t); if (!r.ok) throw 0; return r.json(); }).then(function (j) { if (!j.routes || !j.routes[0]) throw 0; if (!done) { done = true; res(j); } }).catch(function () { clearTimeout(t); if (--left <= 0 && !done) rej(0); }); });
    });
  }
  function legPairs() {
    var d = null; try { d = window.cttBgData && window.cttBgData(); } catch (e) {} if (!d) return [];
    var all = (d.all || []).filter(function (x) { return typeof x.lat === 'number' && typeof x.lng === 'number'; }), out = [], seen = {};
    function add(a, b) { var k = a.lng + ',' + a.lat + '>' + b.lng + ',' + b.lat; if (a === b || (a.lat === b.lat && a.lng === b.lng) || seen[k]) return; seen[k] = 1; out.push([a, b]); }
    var rt = (d.route || []).filter(function (x) { return typeof x.lat === 'number'; }); for (var i = 0; i < rt.length; i++) add(rt[i], rt[(i + 1) % rt.length]);
    all.forEach(function (a) { all.map(function (b) { return { b: b, d: km(a.lat, a.lng, b.lat, b.lng) }; }).sort(function (x, y) { return x.d - y.d; }).slice(1, 7).forEach(function (n) { add(a, n.b); add(n.b, a); }); });
    return out;
  }
  function legsRun() {
    if (LEGS.run || !window.caches) return; var cn = navigator.connection; if (cn && cn.saveData) return; LEGS.run = 1;
    caches.open('ctt-routes').then(function (c) {
      var list = LEGS.want.splice(0).concat(legPairs()), i = 0;
      (function next() {
        if (LEGS.want.length) list.splice.apply(list, [i, 0].concat(LEGS.want.splice(0))); // v36.242: roads the trail on screen is missing jump the queue
        if (document.hidden || navigator.onLine === false || i >= list.length) { LEGS.run = 0; return; }
        if (Date.now() - lastInput < 1200) { setTimeout(next, 800); return; }
        var p = list[i++], a = p[0], b = p[1], k = lkey(a, b); if (LEGS.done[k]) { next(); return; }
        c.match(k).then(function (h) { if (h) { LEGS.done[k] = 1; return 0; } return legFetch(a, b).then(function (j) { LEGS.done[k] = 1; return c.put(k, new Response(JSON.stringify(j))).then(function () { return 1; }); }).catch(function () { return -1; }); })
          .then(function (r) { setTimeout(next, r === 1 ? 1100 : (r === -1 ? 3000 : 0)); }); // v36.246: about 1 request a second per routing server, so the free servers don't turn the phone away
      })();
    }).catch(function () { LEGS.run = 0; });
  }
  function go() { setTimeout(function () { warm(); keep(); if (!bgFresh) setTimeout(function () { whenIdle(start); }, 25000); setTimeout(legsRun, 40000); setInterval(function () { if (!document.hidden) legsRun(); }, 60000); }, 1200); }
  if (document.readyState === 'complete') go(); else window.addEventListener('load', go);
})();

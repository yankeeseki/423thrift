#!/usr/bin/env python3
"""Christmas V3 launch, one command. Usage: launch.py <repo dir> <version e.g. v36.190-20261225> <YYYY-MM-DD>
Does everything in CHRISTMAS-PLAN.md 'Launch' except git push and the phone check. Safe to run on a copy first (the Dec 23 rehearsal does this)."""
import re, sys, shutil, pathlib
repo = pathlib.Path(sys.argv[1]); ver = sys.argv[2]; day = sys.argv[3]
rd = lambda p: (repo/p).read_text(encoding='utf-8'); wr = lambda p, s: (repo/p).write_text(s, encoding='utf-8')
def fixpaths(s):
    s = s.replace('/v3/itemsearch/', '/itemsearch/')
    return re.sub(r'/v3/(?!data\.js|coffee\.js)', '/', s)
# 1. keep v1 as the fallback at /v1/ (hidden from search)
old = rd('index.html'); (repo/'v1').mkdir(exist_ok=True)
v1 = old if 'name="robots"' in old else old.replace('<head>', '<head><meta name="robots" content="noindex,nofollow">', 1)
# v1 used page-relative links (blog/, news.json, sw.js, version.txt...). At /v1/ they would point inside /v1/ and break, so make them start at the site root.
v1 = re.sub(r'''(["'])(arcade/|blog/|calendar/|enablers/|how-to/|itemsearch/|news/|shops/|team/|vendors/|news\.json|enablers\.json|places\.json|openings\.json|qr\.js|share\.js|sw\.js|manifest\.webmanifest|apple-touch-icon\.png|icon-192\.png|version\.txt)''', r'\g<1>/\g<2>', v1)
# The fallback copy must not auto-update: the live version.txt is now V3's build, so v1 would keep reloading itself. No build stamp = updater off.
v1, k = re.subn(r'<meta name="ctt-build" content="v\d+\.\d+-\d{8}">', '', v1); assert k == 1, 'v1 build stamp not found'
wr('v1/index.html', v1)
# 2. V3 becomes the home page
s = rd('v3/index.html')
s = s.replace('<meta name="robots" content="noindex,nofollow">', '')
assert 'noindex' not in s, 'noindex still present'
s = fixpaths(s)
s = s.replace('src="data.js"', 'src="/v3/data.js"').replace('src="coffee.js"', 'src="/v3/coffee.js"')
s = re.sub(r'<meta name="ctt-build" content="v\d+\.\d+-\d{8}">', '', s)
s = s.replace('<meta name="viewport"', '<meta name="ctt-build" content="%s"><meta name="viewport"' % ver, 1)
# Old v1 home links (shared trips, shop and loop links, Beyond the Trail town buttons) carry ?trip= ?shop= ?loop= ?beyond= ?overrides=.
# V3 doesn't read those, so send just those visitors to the v1 fallback with the same query. V3's own ?date= ?time= ?removed= are untouched.
s = s.replace('<head>', '<head><script>(function(){var q=location.search;if(/[?&](trip|shop|overrides)=/.test(q))location.replace("/v1/"+q+location.hash)})()</script>', 1)
assert 'location.replace("/v1/"' in s, 'old-link forward not added'
wr('index.html', s)
# 3. /v3/ keeps working as a redirect (its data files stay where they are)
wr('v3/index.html', '<!doctype html><meta charset="utf-8"><meta name="robots" content="noindex"><noscript><meta http-equiv="refresh" content="0;url=/"></noscript><link rel="canonical" href="https://423thrift.com/"><script>location.replace("/"+location.search+location.hash)</script><a href="/">Chattanooga Thrift Trail</a>')
# 4. ThriftiVision keeps its address
t = fixpaths(rd('v3/itemsearch/index.html'))
# keep /itemsearch/ in Google: drop the test page's noindex and keep the canonical the live page has
t = t.replace('<meta name="robots" content="noindex,nofollow">', '<link rel="canonical" href="https://423thrift.com/itemsearch/">', 1)
assert 'noindex' not in t and 'rel="canonical"' in t, 'itemsearch head not right'
(repo/'itemsearch').mkdir(exist_ok=True); wr('itemsearch/index.html', t)
(repo/'v3/itemsearch/index.html').write_text('<!doctype html><meta charset="utf-8"><meta name="robots" content="noindex"><link rel="canonical" href="https://423thrift.com/itemsearch/"><noscript><meta http-equiv="refresh" content="0;url=/itemsearch/"></noscript><script>location.replace("/itemsearch/"+location.search+location.hash)</script>')
# 5. V3 look on every sub-page
k = rd('v3-skin.js'); assert 'var LIVE = false;' in k; wr('v3-skin.js', k.replace('var LIVE = false;', 'var LIVE = true;', 1))
# 6. V3 How It Works
_h = repo/'launch'/'how-to-v3.html'
_h = _h if _h.exists() else repo.parent/'423thrift-notes'/'staged'/'how-to-v3.html'
shutil.copy(_h, repo/'how-to'/'index.html') if _h.exists() else print('WARNING: staged how-to not found')
# 7. version + sitemap
wr('version.txt', ver + '\n')
sm = rd('sitemap.xml'); sm = re.sub(r'(<loc>https://423thrift\.com/</loc>\s*<lastmod>)[^<]*', r'\g<1>' + day, sm, count=1)
sm = re.sub(r'(<loc>https://423thrift\.com/itemsearch/</loc>)(\s*<lastmod>[^<]*</lastmod>)?', r'\g<1><lastmod>' + day + '</lastmod>', sm, count=1); wr('sitemap.xml', sm)
print('launch files ready:', ver)

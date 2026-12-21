#!/usr/bin/env python3
"""One page per shop at /shop/<id>/, built from the cards on /shops/ (text, hours, details) plus v3/data.js (coordinates, for nearby shops).
Also adds a 'Shop page' link to each card on /shops/ and the new pages to sitemap.xml. Safe to re-run any time (rebuilds everything).
Usage: gen_shop_pages.py <repo dir> <YYYY-MM-DD>"""
import re, sys, json, html, math, subprocess, pathlib
repo = pathlib.Path(sys.argv[1]); day = sys.argv[2]
S = (repo/'shops/index.html').read_text(encoding='utf-8')
slug = lambda n: re.sub(r'[^a-z0-9]+', '-', n.lower()).strip('-')
# coordinates from V3 data
js = "global.window={};eval(require('fs').readFileSync(%s,'utf8'));console.log(JSON.stringify(window.V3.shops.map(s=>({n:s.n,la:s.la,lo:s.lo}))))" % json.dumps(str(repo/'v3/data.js'))
coords = {slug(x['n']): (x['la'], x['lo']) for x in json.loads(subprocess.check_output(['node', '-e', js]))}
deals = {}
m = re.search(r'var DEALS = (\{.*?\});', S, re.S)
if m:
    try: deals = json.loads(m.group(1))
    except Exception: deals = {}
head = re.search(r'<style>(.*?)</style>', S, re.S).group(1)
topbar = re.search(r'<body>(<div class="topbar">.*?</nav></div>)', S, re.S).group(1)
secs = []
for sm in re.finditer(r'<section id="([^"]+)"><h2>(.*?)<span class="count">.*?</h2>(.*?)</section>', S, re.S):
    secs.append((sm.group(1), html.unescape(re.sub('<[^>]+>', '', sm.group(2))).strip(), sm.group(3)))
shops = []
for sid, sname, body in secs:
    for am in re.finditer(r'<article class="shop" id="([^"]+)"[^>]*>(.*?)</article>', body, re.S):
        a = am.group(2)
        h3 = re.sub(r'<button.*?</button>', '', re.search(r'<h3[^>]*>(.*?)</h3>', a, re.S).group(1), flags=re.S); nm = html.unescape(re.sub(r'<[^>]+>', '', h3)).strip()
        nm = re.sub(r'\s+', ' ', nm).strip()
        tag = re.search(r'<span class="tag">(.*?)</span>', a); addr = re.search(r'<strong>([^<]*\d[^<]*)</strong>', a)
        hrs = re.search(r'<p class="hours">.*?</strong>\s*(.*?)</p>', a, re.S); det = re.search(r'<p class="det">(.*?)</p>', a, re.S)
        paras = [p for p in re.findall(r'<p>(.*?)</p>', a, re.S)]
        web = re.search(r'<a href="([^"]+)"[^>]*>Website</a>', a); part = 'ctt-tier' in a
        shops.append(dict(id=am.group(1), name=nm, sec=sid, secname=sname, tag=tag.group(1) if tag else 'Shop', addr=html.unescape(addr.group(1)) if addr else '',
            hours=html.unescape(re.sub('<[^>]+>', '', hrs.group(1))).strip() if hrs else '', det=det.group(1) if det else '', desc=' '.join(paras), web=web.group(1) if web else '', part=part))
for s in shops: s['ll'] = coords.get(s['id'])
def km(a, b): return math.hypot((a[1]-b[1])*91.2, (a[0]-b[0])*111)
DAYS = ['Mon','Tue','Wed','Thu','Fri','Sat','Sun']; FULL = ['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday']
def t24(x, o=None):
    m = re.match(r'^(\d{1,2})(?::(\d\d))?$', x.strip())
    if not m: return None
    h = int(m.group(1)); mi = int(m.group(2) or 0); return h, mi
def spec(hours):
    out = []
    for part in re.split(r'\s*[·]\s*|\s*&middot;\s*', hours):
        part = part.strip().replace('Daily', 'Mon-Sun')
        pm = re.match(r'^(Mon|Tue|Wed|Thu|Fri|Sat|Sun)(?:[-/](Mon|Tue|Wed|Thu|Fri|Sat|Sun))?\s+(.+)$', part)
        if not pm or pm.group(3).strip().lower().startswith('closed'): continue
        tm = re.match(r'^(\d{1,2}(?::\d\d)?)\s*-\s*(\d{1,2}(?::\d\d)?)$', pm.group(3).strip())
        if not tm: continue
        o = t24(tm.group(1)); c = t24(tm.group(2))
        if not o or not c: continue
        oh, ch = o[0], c[0]
        if ch <= oh: ch += 12
        elif ch < 12 and oh < 10 and ch - oh <= 2.5: ch += 12
        if oh < 7: oh += 12; ch += 12 if ch < 12 else 0
        i0 = DAYS.index(pm.group(1)); i1 = DAYS.index(pm.group(2)) if pm.group(2) else i0
        days = [FULL[i] for i in range(i0, i1+1)] if '/' not in part.split(' ')[0] else [FULL[i0], FULL[i1]]
        out.append({"@type": "OpeningHoursSpecification", "dayOfWeek": days, "opens": '%02d:%02d' % (oh, o[1]), "closes": '%02d:%02d' % (ch % 24 if ch < 24 else 23, c[1] if ch < 24 else 59)})
    return out
e = html.escape
base = 'https://423thrift.com'
(repo/'shop').mkdir(exist_ok=True)
secdir = {'hixson':'thrift-stores-hixson','north-shore':'thrift-stores-north-shore','southside':'thrift-stores-southside','highland-park':'thrift-stores-highland-park','east-ridge':'thrift-stores-east-ridge','brainerd-hamilton-place':'thrift-stores-brainerd-hamilton-place','red-bank':'thrift-stores-red-bank','fort-oglethorpe':'thrift-stores-fort-oglethorpe','signal-mountain':'thrift-stores-signal-mountain','ooltewah':'thrift-stores-ooltewah'}
for s in shops:
    near = []
    if s['ll']: near = sorted([o for o in shops if o is not s and o['ll']], key=lambda o: km(s['ll'], o['ll']))[:5]
    else: near = [o for o in shops if o['sec'] == s['sec'] and o is not s][:5]
    url = '%s/shop/%s/' % (base, s['id']); nm = html.unescape(s['name'])
    city = (re.search(r',\s*([^,]+),\s*[A-Z]{2}\s*\d{5}', s['addr']) or [None, 'Chattanooga'])[1]
    desc = '%s at %s. Hours: %s. %s on the Chattanooga Thrift Trail.' % (nm, s['addr'], s['hours'] or 'see the shop page', s['tag'])
    ld = {"@context": "https://schema.org", "@type": "Store", "name": nm, "url": url, "address": {"@type": "PostalAddress", "streetAddress": s['addr'].split(',')[0], "addressLocality": city, "addressRegion": (re.search(r',\s*([A-Z]{2})\s*\d{5}', s['addr']) or [None, 'TN'])[1], "addressCountry": "US"}}
    pc = re.search(r'(\d{5})\s*$', s['addr']);
    if pc: ld['address']['postalCode'] = pc.group(1)
    if s['ll']: ld['geo'] = {"@type": "GeoCoordinates", "latitude": s['ll'][0], "longitude": s['ll'][1]}
    sp = spec(s['hours']);
    if sp: ld['openingHoursSpecification'] = sp
    ld['image'] = base + '/og-image.png'
    crumbs = {"@context": "https://schema.org", "@type": "BreadcrumbList", "itemListElement": [{"@type": "ListItem", "position": 1, "item": {"@id": base + '/', "name": "Chattanooga Thrift Trail"}}, {"@type": "ListItem", "position": 2, "item": {"@id": base + '/shops/', "name": "Shops"}}, {"@type": "ListItem", "position": 3, "item": {"@id": url, "name": nm}}]}
    dl = deals.get(s['id'], '')
    dl = [d.strip() for d in dl.split('|') if d.strip() and '[until' not in d]
    dhtml = '<h2>Deals</h2><ul>%s</ul>' % ''.join('<li>%s</li>' % e(d) for d in dl) if dl else ''
    secl = '<a href="/%s/">More thrift shops in %s</a> &middot; ' % (secdir[s['sec']], e(s['secname'])) if s['sec'] in secdir else ''
    nh = ''.join('<li><a href="/shop/%s/">%s</a> <span class="meta">%s</span></li>' % (o['id'], e(o['name']), e(o['addr'])) for o in near)
    page = '''<!doctype html>
<html lang="en"><head>
<meta charset="utf-8"><script src="/v3-skin.js"></script><meta name="viewport" content="width=device-width, initial-scale=1">
<title>%(t)s | Hours, Address &amp; Deals | Chattanooga Thrift Trail</title>
<meta name="description" content="%(d)s">
<link rel="canonical" href="%(u)s">
<meta property="og:title" content="%(t)s | Chattanooga Thrift Trail"><meta property="og:description" content="%(d)s"><meta property="og:type" content="website"><meta property="og:url" content="%(u)s"><meta property="og:image" content="https://423thrift.com/og-image.png"><meta name="twitter:card" content="summary_large_image">
<script type="application/ld+json">%(ld)s</script>
<script type="application/ld+json">%(cr)s</script>
<link rel="icon" href="/favicon.ico" sizes="any"><link rel="apple-touch-icon" href="/apple-touch-icon.png">
<script async src="https://www.googletagmanager.com/gtag/js?id=G-6DXP5B81PJ"></script>
<script>window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}gtag('js',new Date());gtag('config','G-6DXP5B81PJ');</script>
<link rel="preconnect" href="https://fonts.googleapis.com"><link href="https://fonts.googleapis.com/css2?family=Archivo+Black&display=swap" rel="stylesheet">
<style>%(css)s
.crumb{font-family:system-ui,sans-serif;font-size:13px;color:var(--taupe)}.crumb a{color:var(--taupe)}.near li{margin:6px 0}.near .meta{display:block}
</style></head>
<body>%(top)s<div class="wrap">
<p class="crumb"><a href="/">Trail Map</a> &rsaquo; <a href="/shops/">Shops</a> &rsaquo; %(t)s</p>
<h1>%(t)s</h1>
<article class="shop" id="%(id)s">
<p class="meta"><span class="tag">%(tag)s</span> <strong>%(a)s</strong></p>
<p class="hours"><strong>Hours:</strong> %(h)s</p>
%(det)s
<p>%(desc)s</p>
<p class="links">%(web)s<a href="/">Open the Trail map</a></p>
</article>
%(dl)s
<a class="cta" href="/">Plan a thrift trip with this shop</a>
<h2>Nearby shops</h2>
<ul class="near">%(nh)s</ul>
<p class="meta">%(secl)s<a href="/shops/">All shops &amp; charities</a></p>
<footer>If you discover anything that could be more accurate, please let the moderators know by using <a href="/" data-ctt-feedback>this form</a>.</footer>
</div><script src="/menu.js"></script><script src="/shop-reviews.js?v=36.206" defer></script></body></html>
''' % dict(t=e(nm), d=e(desc), u=url, ld=json.dumps(ld, ensure_ascii=False), cr=json.dumps(crumbs, ensure_ascii=False), css=head, top=topbar, id=s['id'], tag=e(s['tag']), a=e(s['addr']), h=e(s['hours']) or 'See the shop for current hours', det=('<p class="det">%s</p>' % s['det']) if s['det'] else '', desc=s['desc'], web=('<a href="%s" rel="noopener">Learn More</a> &middot; ' % e(s['web'])) if s['web'] else '', dl=dhtml, nh=nh, secl=secl)
    d = repo/'shop'/s['id']; d.mkdir(exist_ok=True); (d/'index.html').write_text(page, encoding='utf-8')
# link from the shops page (idempotent)
def addlink(mm):
    blk = mm.group(0); i = mm.group(1)
    if '/shop/%s/' % i in blk: return blk
    return blk.replace('<p class="links">', '<p class="links"><a href="/shop/%s/">Shop page</a> &middot; ' % i, 1)
S2 = re.sub(r'<article class="shop" id="([^"]+)".*?</article>', addlink, S, flags=re.S)
(repo/'shops/index.html').write_text(S2, encoding='utf-8')
# sitemap (idempotent)
sm = (repo/'sitemap.xml').read_text(encoding='utf-8'); sm = re.sub(r'\s*<url><loc>https://423thrift\.com/shop/[^<]*</loc>.*?</url>', '', sm)
sm = sm.replace('</urlset>', ''.join('  <url><loc>%s/shop/%s/</loc><lastmod>%s</lastmod></url>\n' % (base, s['id'], day) for s in shops) + '</urlset>')
(repo/'sitemap.xml').write_text(sm, encoding='utf-8')
print('pages:', len(shops), 'with coordinates:', sum(1 for s in shops if s['ll']))

/* Chattanooga Thrift Trail: the V3 look for every sub-page (How It Works, Shops, News, Blog, Calendar, neighborhoods...).
   It loads in the <head> of each page and does nothing unless the visitor came from V3, so the live site looks the same until launch.
   LAUNCH DAY: set LIVE = true. Every sub-page then uses this look for everyone, and links go to "/launch-preview/" instead of "/launch-preview/v3/".
   Preview any page: add ?v3=1 to its address (?v3=0 turns it off).
   To shift the branding later, change the colors in PALETTE; nothing else needs to move. */
(function () {
  var LIVE = true;
  var PALETTE = {
    green: '#2f5d50',  /* top bar, bottom bar, buttons, headings, links */
    orange: '#d4572b', /* small accents */
    paper: '#fbf7ee', card: '#ffffff', sand: '#f6efdc', line: '#e3d8bd', edge: '#cdbf9f',
    ink: '#2b2118', soft: '#6b5e45'
  };
  var HOME = LIVE ? '/launch-preview/' : '/launch-preview/v3/', TIV = LIVE ? '/launch-preview/itemsearch/' : '/launch-preview/v3/itemsearch/';

  var on = LIVE, d = document, KEY = 'ctt-v3look';
  if (!LIVE) {
    try {
      var q = /[?&]v3=([01])/.exec(location.search), r = d.referrer ? new URL(d.referrer) : null;
      if (q) sessionStorage.setItem(KEY, q[1]);
      else if (r && r.origin === location.origin) {
        if (r.pathname.indexOf('/launch-preview/v3/') === 0) sessionStorage.setItem(KEY, '1');
        else if (r.pathname === '/launch-preview/' || r.pathname === '/launch-preview/index.html') sessionStorage.setItem(KEY, '0');
      }
      on = sessionStorage.getItem(KEY) === '1';
    } catch (e) { on = false; }
  }
  if (!on) return;

  var C = PALETTE, root = d.documentElement, F = "-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif";
  root.className += ' v3look';
  var css = [
    /* base */
    'html.v3look{--paper:' + C.paper + ';--card:' + C.card + ';--ink:' + C.ink + ';--olive:' + C.green + ';--rust:' + C.green + ';--line:' + C.line + ';--taupe:' + C.soft + ';--slate:' + C.green + ';--cream:#fff;background:' + C.paper + ';scroll-padding-top:calc(54px + env(safe-area-inset-top,0px));scrollbar-gutter:auto!important}',
    'html.v3look body{background:' + C.paper + ';color:' + C.ink + ';font-family:' + F + ';font-size:16px;line-height:1.5;padding-bottom:calc(58px + env(safe-area-inset-bottom,0px)*.2)!important}',
    'html.v3look body :is(h1,h2,h3,h4,p,li,a,button,input,select,textarea,label,legend,summary,blockquote,div,span,section,nav){font-family:' + F + '!important}',
    /* bars */
    'html.v3look body :is(.topbar,.sitehead,.crumbs),html.v3look body .wrap>header.sitehead{display:none!important}',
    '#v3top{position:sticky;top:0;z-index:50;background:' + C.green + ';padding:calc(8px + env(safe-area-inset-top,0px)) 12px 8px;text-align:center}',
    '#v3top a{display:block;color:#fff;text-decoration:none;font-weight:800;font-size:17px;line-height:1.3;letter-spacing:.06em;white-space:nowrap}',
    '#v3bar{position:fixed;left:0;right:0;bottom:0;z-index:50;display:grid;grid-template-columns:1fr 84px 1fr;background:' + C.green + ';padding-bottom:calc(env(safe-area-inset-bottom,0px)*.2)}',
    '#v3bar a{display:flex;align-items:center;justify-content:center;height:57.6px;color:#fff}#v3bar a:nth-child(2){border-left:1px solid #ffffff55;border-right:1px solid #ffffff55}#v3bar svg{display:block}',
    '#v3top a:focus-visible,#v3bar a:focus-visible{outline:3px solid #fff;outline-offset:-4px}',
    /* titles */
    'html.v3look .wrap{padding-top:4px!important}',
    'html.v3look body h1{color:' + C.green + '!important;font-weight:800!important;font-size:26px!important;line-height:1.15!important;letter-spacing:-.01em;margin:18px 0 8px!important;text-align:center}',
    'html.v3look body :is(.wrap,.smx-foot,.smx-ov) :is(h2,h3,h4),html.v3look body .ctt-tier-card h3,html.v3look body #rvm h3{color:' + C.green + '!important;font-weight:800!important;letter-spacing:0}',
    'html.v3look body .wrap h2{font-size:20px;line-height:1.25;border-bottom-color:' + C.line + ';border-bottom-style:solid;border-bottom-width:1px}',
    'html.v3look body .wrap h3{font-size:17px;line-height:1.3}',
    'html.v3look body .wrap :is(.card,.np-card,.np-lead,.shop,.ftd,.tag,article,li) :is(h2,h3){border-bottom:0;padding-bottom:0}',
    'html.v3look body .wrap h2 a,html.v3look body .wrap h3 a{color:inherit!important}',
    /* cards */
    'html.v3look body :is(.card,.box,.soon,.toc,.recipe,.shop,.np-card,.feat,.ftd,.bd,.mv,.bestdays,.ctt-cal-card,fieldset){background:' + C.card + '!important;border:1px solid ' + C.line + '!important;border-radius:12px!important;box-shadow:none!important}',
    'html.v3look body .ftd{border:2px solid #f5b800!important}',
    'html.v3look body :is(.callout,.benefit,.ctt-gi-note,.smx-note){background:' + C.sand + '!important;border:0!important;border-radius:10px!important}',
    'html.v3look body .shop :is(h2,h3){text-transform:none!important;font-size:17px!important}',
    'html.v3look body .shop .tag{background:' + C.green + '!important;border-radius:10px!important;color:#fff!important}html.v3look body .shop p.links{display:flex;flex-wrap:wrap;gap:8px;margin:10px 0 0;font-size:0!important;line-height:0}html.v3look body .shop p.links a{font-size:13px!important;line-height:1.2;font-weight:700;text-decoration:none}',
    'html.v3look body .wrap>:is(div,section) .tag:has(.ph),html.v3look body .wrap .tag:has(.ph){border:1px solid ' + C.line + ';box-shadow:none}html.v3look body .tag:has(.ph)::before{border-color:' + C.edge + '}',
    /* buttons, pills, fields */
    'html.v3look body nav[aria-label^=Jump] a,html.v3look body nav.chips button,html.v3look body .nbtn,html.v3look body .ctt-seo-hoods a{border:2px solid ' + C.green + '!important;background:#fff!important;color:' + C.green + '!important;border-radius:18px!important;padding:5px 11px!important;font-weight:700!important;font-size:13px!important;text-decoration:none!important}',
    'html.v3look body nav.chips button.on,html.v3look body .nbtn[aria-expanded=true],html.v3look body nav a.bd-jump,html.v3look body .ctt-seo-hoods a.ctt-seo-all{background:' + C.green + '!important;color:#fff!important}',
    'html.v3look body :is(.shop p.links a,.shop .rv-acts a,.shop .rv-acts button){border:1px solid ' + C.edge + '!important;background:' + C.sand + '!important;color:' + C.green + '!important;border-radius:10px!important;padding:9px 13px!important}',
    'html.v3look body .shop p.links a:first-child{background:' + C.green + '!important;border-color:' + C.green + '!important;color:#fff!important}',
    'html.v3look body :is(.cta,.ctt-shops-back,.ctt-cal-add,.ftd-more,.joinbtn,.rvm-post,.ctt-news button,button[type=submit]){background:' + C.green + '!important;border-color:' + C.green + '!important;color:#fff!important;border-radius:10px!important;font-weight:800!important}',
    'html.v3look body :is(input[type=text],input[type=email],input[type=tel],input[type=url],input[type=date],input[type=time],input[type=number],input[type=search],select,textarea,#q){background:#fff!important;border:2px solid ' + C.edge + '!important;border-radius:10px!important;color:' + C.ink + '!important}',
    'html.v3look body input:is([type=radio],[type=checkbox]){accent-color:' + C.green + '}',
    /* news */
    'html.v3look body .np-kick{color:' + C.orange + '!important}',
    'html.v3look body .np-press{background:' + C.green + '!important;border-radius:12px!important}html.v3look body .np-press :is(h2,h3,p,a,.np-kick){color:#fff!important}',
    /* calendar */
    'html.v3look body .ctt-cal-cell:not(.blank){border-radius:8px}html.v3look body .ctt-cal-cell.sel{background:' + C.green + '!important;color:#fff!important}html.v3look body .ctt-cal-arrow{border:2px solid ' + C.green + ';color:' + C.green + ';border-radius:18px}html.v3look body .ctt-cal-month{font-weight:800}',
    /* shops page charts */
    'html.v3look body .mv-bar{background:' + C.sand + ';border-color:' + C.line + '}html.v3look body .mv-gold{background:#fdf0c4}',
    'html.v3look body .bd :is(summary,summary::before,.bd-lab){color:' + C.green + '}html.v3look body .bd summary .bd-today{background:' + C.green + '}',
    'html.v3look #ctt-top{bottom:calc(72px + env(safe-area-inset-bottom,0px)*.2)!important;background:' + C.green + '!important;border-color:#fff!important;color:#fff!important}',
    /* popups open as full pages, like the rest of V3 */
    'html.v3look body .smx-ov{padding:0!important;background:' + C.paper + '!important}html.v3look body .smx-ov .ctt-shops-dialog{max-width:none;min-height:100%;margin:0;border:0;border-radius:0;box-shadow:none;padding-top:env(safe-area-inset-top,0px)}html.v3look body .smx-ov .ctt-shops-top{border-bottom:1px solid ' + C.line + ';border-radius:0}html.v3look body .smx-ov .ctt-shops-title{font-size:22px!important}html.v3look body .smx-ov .ctt-shops-body{max-width:640px;margin:0 auto}',
    /* footer */
    'html.v3look body .smx-foot{margin-top:36px;padding-bottom:20px;--line:' + C.line + ';color:' + C.ink + '}html.v3look body .smx-foot .ctt-footnav{margin-top:0}',
    'html.v3look body .smx-foot .ctt-seo{border-top:1px solid ' + C.line + '}html.v3look body .smx-foot .ctt-seo.ctt-seo-about{margin:20px 0 0;padding:18px 0 12px}',
    'html.v3look body .smx-foot .ctt-version{margin:24px 0 6px!important}html.v3look body .smx-foot .ctt-footer{padding-bottom:0!important}html.v3look body #ctt-bshare button{border-color:' + C.green + ';color:' + C.green + '}html.v3look body .ctt-news{margin-top:24px;background:#fff!important;border:1px solid ' + C.line + '!important;border-radius:12px}'
  ].join('\n');
  var s = d.createElement('style'); s.id = 'v3look-css'; s.textContent = css; (d.head || root).appendChild(s);
  var tc = d.createElement('meta'); tc.name = 'theme-color'; tc.content = C.green; (d.head || root).appendChild(tc);

  function bars() {
    if (!d.body || d.getElementById('v3top')) return;
    var t = d.createElement('div'); t.id = 'v3top'; t.innerHTML = '<a href="' + HOME + '" aria-label="Chattanooga Thrift Trail map">CHATTANOOGA THRIFT TRAIL</a>';
    d.body.insertBefore(t, d.body.firstChild);
    var b = d.createElement('div'); b.id = 'v3bar'; b.setAttribute('role', 'navigation'); b.setAttribute('aria-label', 'Trail');
    b.innerHTML = '<a href="' + HOME + '#build" aria-label="Build your trail"><svg width="24.7" height="22" viewBox="0 0.3 24 21.4" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round"><circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="3.5" r="2" fill="' + C.green + '"/><circle cx="19.4" cy="16.3" r="2" fill="' + C.green + '"/><circle cx="4.6" cy="16.3" r="2" fill="' + C.green + '"/></svg></a>' +
      '<a href="' + TIV + '" aria-label="ThriftiVision"><svg width="33" height="22" viewBox="0 4 24 16" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3" fill="#fff" stroke="none"/></svg></a>' +
      '<a href="' + HOME + '#more" aria-label="Menu"><svg width="34.8" height="19.9" viewBox="0 5.15 24 13.7" fill="none" stroke="#fff" stroke-width="1.7" stroke-linecap="round"><path d="M3 6h18M3 12h18M3 18h18"/></svg></a>';
    t.parentNode.insertBefore(b, t.nextSibling);
  }
  /* put the bars in as soon as the body exists, so the old header never flashes */
  if (d.body) bars(); else { var mo = new MutationObserver(function () { if (d.body) { mo.disconnect(); bars(); } }); mo.observe(root, { childList: true }); }
  d.addEventListener('DOMContentLoaded', bars);

  /* before launch, links to the map and to ThriftiVision stay inside V3 */
  if (!LIVE) d.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a[href]'); if (!a || a.origin !== location.origin) return;
    if (a.pathname === '/launch-preview/' || a.pathname === '/launch-preview/index.html') a.href = HOME + a.search + a.hash;
    else if (a.pathname.indexOf('/launch-preview/itemsearch/') === 0) a.href = TIV + a.search + a.hash;
  }, true);
})();

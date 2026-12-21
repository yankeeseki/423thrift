/* v36.169 (Mod): Share This Page near the bottom of most pages, just above the footer, where someone has finished reading. */
(function () {
  var p = location.pathname.replace(/\/index\.html$/, '/launch-preview/');
  if (p === '/launch-preview/' || /^\/(redesign|maptest|v10\.55|v11\.1|arcade|itemsearch|join|enablers|jasontummy67|shops\/update|updates|navmap|thrift-trail-icons)(\/|$)/.test(p)) return;
  function go() {
    if (document.getElementById('ctt-bshare') || document.querySelector('meta[name="robots"][content*="noindex"]') || document.querySelector('.coming-soon,.ctt-soon')) return;
    var foot = document.querySelector('.sm-foot, footer, .ctt-footer');
    var box = document.createElement('div'); box.id = 'ctt-bshare';
    var st = document.createElement('style');
    st.textContent = '#ctt-bshare{display:flex;justify-content:center;margin:34px 16px 26px;font-family:"Libre Franklin",system-ui,sans-serif}#ctt-bshare button{display:inline-flex;align-items:center;gap:9px;min-height:46px;padding:0 22px;border-radius:99px;border:2px solid #ae4c2c;background:transparent;color:#ae4c2c;font:700 15px "Libre Franklin",system-ui,sans-serif;cursor:pointer;-webkit-tap-highlight-color:transparent;transition:background .15s,color .15s}#ctt-bshare button:hover,#ctt-bshare button:active{background:#ae4c2c;color:#fff}#ctt-bshare svg{width:19px;height:19px}#ctt-bshare-tip{position:fixed;left:50%;bottom:26px;transform:translate(-50%,14px);background:#293f44;color:#fff;padding:11px 18px;border-radius:12px;font:600 14px "Libre Franklin",system-ui,sans-serif;opacity:0;pointer-events:none;transition:.25s;z-index:99999;max-width:88vw;text-align:center}#ctt-bshare-tip.on{opacity:1;transform:translate(-50%,0)}';
    document.head.appendChild(st);
    box.innerHTML = '<button type="button"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 15V3M7.5 7.5L12 3l4.5 4.5"/><path d="M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7"/></svg>Share This Page</button>';
    function tip(t) { var e = document.getElementById('ctt-bshare-tip'); if (!e) { e = document.createElement('div'); e.id = 'ctt-bshare-tip'; document.body.appendChild(e); } e.textContent = t; e.classList.add('on'); setTimeout(function () { e.classList.remove('on'); }, 2200); }
    box.firstChild.addEventListener('click', function () {
      var url = location.href.split('#')[0], title = (document.title || '').replace(/\s*\|.*$/, '') || 'Chattanooga Thrift Trail';
      if (navigator.share) { navigator.share({ title: title, text: title + ' on the Chattanooga Thrift Trail', url: url }).catch(function () {}); return; }
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(url).then(function () { tip('Link copied'); }, function () { tip(url); }); else tip(url);
    });
    if (foot && foot.parentNode) foot.parentNode.insertBefore(box, foot); else document.body.appendChild(box);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', go); else go();
})();

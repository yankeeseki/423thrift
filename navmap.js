/* v36.2 (Mod): Navigate view. Free vector map (MapLibre + OpenFreeMap); the Loop view (Leaflet) stays the default. */
(function(){
  var loopEl=document.getElementById('ctt-map'); if(!loopEl) return;
  var col=loopEl.parentNode; col.style.position='relative';
  var pill=document.createElement('div'); pill.id='ctt-viewpill';
  pill.innerHTML='<button type="button" class="on" data-v="loop">Loop</button><button type="button" data-v="nav">Navigate</button>';
  col.appendChild(pill);
  var navEl=document.createElement('div'); navEl.id='ctt-navmap'; navEl.style.display='none'; col.appendChild(navEl);
  var bar=document.createElement('div'); bar.id='ctt-navbar'; bar.style.display='none'; bar.innerHTML='<i></i><div><b></b><span></span></div>'; navEl.appendChild(bar);
  var go=document.createElement('button'); go.id='ctt-navgo'; go.type='button'; go.textContent='Start'; navEl.appendChild(go);
  var info=document.createElement('div'); info.id='ctt-navinfo'; info.style.display='none'; info.innerHTML='<div><b></b><span></span></div><button type="button">Exit</button>'; navEl.appendChild(info);
  var spd=document.createElement('div'); spd.id='ctt-navspd'; spd.style.display='none'; spd.innerHTML='<b>0</b><span> mph</span>'; navEl.appendChild(spd);
  var rc=document.createElement('button'); rc.id='ctt-navrc'; rc.type='button'; rc.style.display='none'; rc.setAttribute('aria-label','Recenter'); rc.innerHTML='<svg width="24" height="24" viewBox="0 0 24 24"><path d="M12 2 L19 21 L12 17 L5 21 Z" fill="#fff"/></svg>'; navEl.appendChild(rc);
  var fs=document.createElement('button'); fs.id='ctt-navfs'; fs.type='button'; fs.setAttribute('aria-label','Full screen'); fs.innerHTML='&#9974;'; navEl.appendChild(fs);
  var back=document.createElement('button'); back.id='ctt-navback'; back.type='button'; back.innerHTML='&#9664; Loop'; navEl.appendChild(back);
  var openBtn=document.createElement('button'); openBtn.id='ctt-navopen'; openBtn.type='button'; openBtn.textContent='Navigate'; col.appendChild(openBtn);
  fs.onclick=function(){ var on=!navEl.classList.contains('ctt-navfull'),done=false; navEl.style.transition='none'; navEl.style.opacity='0'; /* v36.0 (Mod): hide while it resizes, then fade in once the map has drawn, so no half-loaded flash */
    navEl.classList.toggle('ctt-navfull',on); if(on) document.body.appendChild(navEl); else col.appendChild(navEl); document.documentElement.style.overflow=on?'hidden':'';
    function show(){ if(done) return; done=true; navEl.style.transition='opacity .25s'; navEl.style.opacity='1'; }
    if(map){ map.resize(); map.triggerRepaint(); map.once('idle',function(){ setTimeout(show,100); }); } setTimeout(show,1500); };
  var camStarted=false,legCoords=null,legDur=0,legDist=0,lastPos=null,lastHd=0;
  var map=null,loaded=false,key='',steps=[],nav=false,me=null,watch=null,mlReady=null;
  function load(){ if(mlReady) return mlReady; mlReady=new Promise(function(ok,bad){
    var l=document.createElement('link'); l.rel='stylesheet'; l.href='/navmap/maplibre-gl.css?v=36.3'; document.head.appendChild(l);
    var s=document.createElement('script'); s.src='/navmap/maplibre-gl.js?v=36.3'; s.onload=ok; s.onerror=bad; document.head.appendChild(s);}); return mlReady; }

  /* v35.3 (Mod): Google-Maps-like colours + 3D buildings, applied on top of the OpenFreeMap Liberty style by layer name */
  function gstyle(m){
    function P(id,k,v){ try{ m.setPaintProperty(id,k,v); }catch(e){} }
    (m.getStyle().layers||[]).forEach(function(l){
      var id=l.id.toLowerCase(), t=l.type;
      if(t==='background'){ P(l.id,'background-color','#f1f3f4'); return; }
      if(t==='fill'){
        if(/water/.test(id)) P(l.id,'fill-color','#aadaff');
        else if(/park|wood|forest|grass|garden|cemetery|golf|pitch|recreation|nature|green/.test(id)) P(l.id,'fill-color','#c8e6c9');
        else if(/building/.test(id)) { P(l.id,'fill-color','#e3e5e8'); P(l.id,'fill-outline-color','#d0d3d8'); }
        else if(/hospital/.test(id)) P(l.id,'fill-color','#f8d7da');
        else if(/school|college|university/.test(id)) P(l.id,'fill-color','#e8eaed');
        else if(/residential|landuse|landcover/.test(id)&&!/water/.test(id)) P(l.id,'fill-color','#ebedef');
      }
      if(t==='line'){
        if(/water/.test(id)) P(l.id,'line-color','#aadaff');
        else if(/motorway|trunk/.test(id)) P(l.id,/casing|outline/.test(id)?'line-color':'line-color',/casing|outline/.test(id)?'#e8a02b':'#fdc34d');
        else if(/primary|secondary/.test(id)) P(l.id,'line-color',/casing|outline/.test(id)?'#d9c27a':'#ffe9a8');
        else if(/tertiary|minor|service|street|residential|road|link|path|track/.test(id)&&!/rail/.test(id)) P(l.id,'line-color',/casing|outline/.test(id)?'#d6d9dd':'#ffffff');
      }
      if(t==='symbol'){ P(l.id,'text-color',/water/.test(id)?'#4a7ba6':'#4d5156'); P(l.id,'text-halo-color','#ffffff'); P(l.id,'text-halo-width',1.4); }
      if(t==='fill-extrusion'){ try{ m.setLayoutProperty(l.id,'visibility','visible'); m.setLayerZoomRange(l.id,13,24); }catch(e){} P(l.id,'fill-extrusion-color','#dfe1e5'); P(l.id,'fill-extrusion-opacity',0.9); has3d=true; }
    });
    if(!has3d){ try{ var src=Object.keys(m.getStyle().sources)[0];
      m.addLayer({id:'ctt-3d',type:'fill-extrusion',source:'openmaptiles',minzoom:13,'source-layer':'building',paint:{'fill-extrusion-color':'#dfe1e5','fill-extrusion-height':['coalesce',['get','render_height'],12],'fill-extrusion-base':['coalesce',['get','render_min_height'],0],'fill-extrusion-opacity':0.9}}); }catch(e){} }
  }
  var has3d=false;
  var CATC={'Thrift Store':'#4a5a3a','Antique Mall':'#c98a2b','Curated Shop':'#ae4c2c'};
  function dist(m){var f=m*3.28084;return f<500?Math.round(f/10)*10+' ft':(m/1609.34).toFixed(1)+' mi';}
  function txt(s){var m=s.maneuver,t=m.type,d=m.modifier||'';
    if(t==='depart')return 'Head '+(d||'out')+(s.name?' on '+s.name:''); if(t==='arrive')return 'Arrive';
    if(t==='roundabout'||t==='rotary')return 'Take the roundabout';
    if(d==='straight'||t==='continue')return 'Continue'+(s.name?' on '+s.name:'');
    return 'Turn '+d+(s.name?' onto '+s.name:'');}
  var LS=window.matchMedia('(orientation: landscape) and (max-height: 520px)');
  function land(){return LS.matches;}
  function size(){ if(land()) return; var st=navEl.style; if(navEl.classList.contains('ctt-navfull')) return; st.position='absolute'; st.top='0'; st.left='0'; st.width='100%'; st.height=loopEl.offsetHeight+'px'; st.zIndex='5000'; }
  function build(){
    var R=window.cttNavRoute; if(!R||!R.points||R.points.length<2) return;
    var k=R.points.map(function(p){return p.name}).join('|'); if(map&&k===key) return; key=k;
    var P=R.points;
    function draw(route){
      steps=[]; route.legs.forEach(function(l){l.steps.forEach(function(s){steps.push(s)})});
      function add(){ ['rc','rl'].forEach(function(i){ if(map.getLayer(i)) map.removeLayer(i); }); if(map.getSource('r')) map.removeSource('r');
        map.addSource('r',{type:'geojson',data:{type:'Feature',geometry:route.geometry}});
        map.addLayer({id:'rc',type:'line',source:'r',layout:{'line-cap':'round','line-join':'round'},paint:{'line-color':'#0b57d0','line-width':['interpolate',['linear'],['zoom'],10,4,16,10],'line-opacity':.55}});
        map.addLayer({id:'rl',type:'line',source:'r',layout:{'line-cap':'round','line-join':'round'},paint:{'line-color':'#4285f4','line-width':['interpolate',['linear'],['zoom'],10,2.5,16,7]}});
        var b=new maplibregl.LngLatBounds(); route.geometry.coordinates.forEach(function(p){b.extend(p)}); map.fitBounds(b,{padding:40,duration:0}); }
      if(map.isStyleLoaded()) add(); else { var tries=0,iv=setInterval(function(){ if(map.isStyleLoaded()||++tries>80){ clearInterval(iv); if(map.isStyleLoaded()) add(); } },150); } /* v35.2: map.loaded() stays false while tiles load, so the blue line was never added */
    }
    if(!map){ map=new maplibregl.Map({container:navEl,style:'https://tiles.openfreemap.org/styles/liberty',center:[P[0].lng,P[0].lat],zoom:11,attributionControl:{compact:true}}); map.on('error',function(e){ (window.cttNavErrors=window.cttNavErrors||[]).push(String(e&&e.error&&e.error.message||e)); }); map.on('style.load',function(){ try{ gstyle(map); }catch(e){} try{ extras(); }catch(e){ console.error(e); } }); }
    (map._cttMk||[]).forEach(function(m){m.remove()}); map._cttMk=[];
    P.forEach(function(s,i){var e=document.createElement('div');e.className='ctt-navpin';e.textContent=s.coffee?'':i+1-P.slice(0,i).filter(function(q){return q.coffee}).length;e.style.background=s.coffee?'#8a6d4b':(CATC[s.category]||'#4a5a3a');
      map._cttMk.push(new maplibregl.Marker({element:e}).setLngLat([s.lng,s.lat]).setPopup(new maplibregl.Popup({offset:16}).setText(s.name)).addTo(map));});
    var cs=P.map(function(s){return s.lng+','+s.lat}).join(';')+';'+P[0].lng+','+P[0].lat;
    fetch('https://router.project-osrm.org/route/v1/driving/'+cs+'?overview=full&geometries=geojson&steps=true').then(function(r){return r.json()}).then(function(j){ if(j.routes&&j.routes[0]) draw(j.routes[0]); }).catch(function(){});
  }
  var legKey='',legAt=0,legBusy=false;
  function leg(lng,lat){
    var T=window.cttFollowTarget&&window.cttFollowTarget(); if(!T||!map||legBusy) return;
    var k=T.name; if(k===legKey&&Date.now()-legAt<20000) return; legBusy=true;
    fetch('https://router.project-osrm.org/route/v1/driving/'+lng+','+lat+';'+T.lng+','+T.lat+'?overview=full&geometries=geojson&steps=true').then(function(r){return r.json()}).then(function(j){
      legBusy=false; var r=j.routes&&j.routes[0]; if(!r) return; legKey=k; legAt=Date.now();
      legCoords=r.geometry.coordinates; legDur=r.duration; legDist=r.distance; steps=[]; r.legs.forEach(function(l){l.steps.forEach(function(s){steps.push(s)})});
      var d={type:'Feature',geometry:r.geometry};
      if(!map.isStyleLoaded()){ legKey=''; return; }
      if(map.getSource('leg')) map.getSource('leg').setData(d); else { map.addSource('leg',{type:'geojson',data:d});
        map.addLayer({id:'legc',type:'line',source:'leg',layout:{'line-cap':'round','line-join':'round'},paint:{'line-color':'#0b57d0','line-width':['interpolate',['linear'],['zoom'],10,6,16,13]}});
        map.addLayer({id:'legl',type:'line',source:'leg',layout:{'line-cap':'round','line-join':'round'},paint:{'line-color':'#4285f4','line-width':['interpolate',['linear'],['zoom'],10,4,16,9]}}); }
    }).catch(function(){legBusy=false;});
  }
  function snap(lng,lat){ if(!legCoords||legCoords.length<2) return null; var kx=Math.cos(lat*Math.PI/180)*111320, ky=110540, best=1e9, out=null;
    for(var i=0;i+1<legCoords.length;i++){ var a=legCoords[i],b=legCoords[i+1], ax=(a[0]-lng)*kx, ay=(a[1]-lat)*ky, bx=(b[0]-lng)*kx, by=(b[1]-lat)*ky, dx=bx-ax, dy=by-ay, L=dx*dx+dy*dy, t=L?Math.max(0,Math.min(1,-(ax*dx+ay*dy)/L)):0, px=ax+t*dx, py=ay+t*dy, d=Math.hypot(px,py);
      if(d<best){ best=d; out={lng:lng+px/kx,lat:lat+py/ky,d:d,hd:(Math.atan2(dx,dy)*180/Math.PI+360)%360}; } }
    return out&&out.d<45?out:null; }
  function setPos(lng,lat,hd,spdv){ leg(lng,lat); var sn=snap(lng,lat); if(sn){ lng=sn.lng; lat=sn.lat; if(hd==null||isNaN(hd)||(spdv!=null&&spdv<1)) hd=sn.hd; else { var df=Math.abs(((hd-sn.hd+540)%360)-180); if(df>60) hd=sn.hd; } }
    var ci=null; /* v35.9 (Mod): custom emoji scrapped for now, red arrow only (was: window.cttCustomIcon&&window.cttCustomIcon()) */ if(me&&me._ci!==ci){ me.remove(); me=null; }
    if(!me){var w=document.createElement('div');
      var core=ci?'<div style="position:absolute;left:12px;top:12px;width:40px;height:40px;border-radius:50%;background:#fff;border:3px solid #d93025;display:flex;align-items:center;justify-content:center;font-size:24px;line-height:1;box-shadow:0 1px 4px rgba(0,0,0,.45)">'+ci+'</div>':'';
      w.innerHTML='<div style="position:relative;width:64px;height:64px"><svg width="64" height="64" viewBox="0 0 64 64" style="position:absolute;inset:0"><circle cx="32" cy="32" r="30" fill="#d93025" fill-opacity=".16"/>'+(ci?'<path d="M32 0 L52 17 L12 17 Z" fill="#d93025" stroke="#fff" stroke-width="2" stroke-linejoin="round"/>':'<path d="M32 6 L48 54 L32 44 L16 54 Z" fill="#d93025" stroke="#fff" stroke-width="3.5" stroke-linejoin="round"/>')+'</svg>'+core+'</div>';
      me=new maplibregl.Marker({element:w.firstChild,rotationAlignment:'map',pitchAlignment:'map'}).setLngLat([lng,lat]).addTo(map); me._ci=ci;}
    me.setLngLat([lng,lat]); if(hd!=null&&!isNaN(hd)) me.setRotation(hd);
    var best=-1,bd=1e9; steps.forEach(function(s,i){var p=s.maneuver.location,d=Math.hypot((p[0]-lng)*91,(p[1]-lat)*111); if(i>0&&d<bd&&d>0.03){bd=d;best=i;}});
    lastPos=[lng,lat]; if(hd!=null&&!isNaN(hd)) lastHd=hd;
    if(nav){ var dm=best>-1?bd*1000:9999, z=dm<120?18.2:dm<300?17.6:17, first=!camStarted; camStarted=true; /* v36.0: gentle glide in, then lean into each turn */
      map.easeTo({center:[lng,lat],bearing:hd||map.getBearing(),pitch:60,zoom:z,padding:{top:Math.round(navEl.clientHeight*0.32),bottom:0,left:0,right:0},duration:first?2200:900,essential:true}); }
    if(best>-1){ var st=steps[best],mm=st.maneuver||{},md=mm.modifier||'',ty=mm.type;
      var ar=ty==='arrive'?'\u2691':/uturn/.test(md)?'\u21B6':/sharp left/.test(md)?'\u2196':/sharp right/.test(md)?'\u2197':/slight left/.test(md)?'\u2196':/slight right/.test(md)?'\u2197':/left/.test(md)?'\u2190':/right/.test(md)?'\u2192':'\u2191';
      bar.style.display='flex'; bar.firstChild.textContent=ar; bar.lastChild.firstChild.textContent=dist(bd*1000); bar.lastChild.lastChild.textContent=txt(st).replace(/^Turn (left|right) onto /,'').replace(/^(Head|Continue)[^]*? on /,'').replace(/^Turn /,'');
      var rem=bd*1000; for(var q=best;q<steps.length;q++) rem+=steps[q].distance||0;
      var mins=legDist?Math.max(1,Math.round(legDur/60*Math.min(1,rem/legDist))):0, eta=new Date(Date.now()+mins*60000), hh=eta.getHours()%12||12, mi=('0'+eta.getMinutes()).slice(-2);
      info.style.display='flex'; go.style.display='none'; var ib=info.firstChild; ib.firstChild.textContent=mins+' min'; ib.lastChild.textContent=dist(rem)+' \u00B7 '+hh+':'+mi+(eta.getHours()>=12?' PM':' AM'); rc.style.display='block'; }
    if(spdv!=null){ spd.style.display='flex'; spd.firstChild.textContent=Math.round(spdv*2.23694); }
  }
  function stop(){ camStarted=false; if(navEl.classList.contains('ctt-navfull')) fs.onclick(); nav=false;legKey='';pill.style.display='';bar.style.display='none';info.style.display='none';spd.style.display='none';rc.style.display='none';go.style.display='';go.textContent='Start';if(watch!=null){navigator.geolocation.clearWatch(watch);watch=null;} if(map) map.easeTo({pitch:0,bearing:0,duration:500});}
  info.lastChild.onclick=function(){ go.onclick(); };
  rc.onclick=function(){ if(lastPos&&map) map.easeTo({center:lastPos,bearing:lastHd||0,pitch:60,zoom:17,duration:500}); };
  go.onclick=function(){ if(nav){stop();return;} if(!navigator.geolocation||!map) return; nav=true;pill.style.display='none';go.textContent='Stop';
    watch=navigator.geolocation.watchPosition(function(p){setPos(p.coords.longitude,p.coords.latitude,p.coords.heading,p.coords.speed);},function(){},{enableHighAccuracy:true}); };
  pill.onclick=function(e){ var v=e.target.getAttribute&&e.target.getAttribute('data-v'); if(!v) return;
    [].forEach.call(pill.children,function(b){b.className=b.getAttribute('data-v')===v?'on':''});
    if(v==='loop'){ stop(); navEl.style.display='none'; col.classList.remove('ctt-nav-on'); return; }
    navEl.style.display='block'; size(); col.classList.add('ctt-nav-on');
    load().then(function(){ build(); if(map) map.resize(); }); };
  function setView(v){ var b=pill.querySelector('[data-v='+v+']'); if(b) pill.onclick({target:b}); }
  window.addEventListener('ctt-follow',function(e){
    if(e.detail&&e.detail.on){ setView('nav'); var t=0,iv=setInterval(function(){ if(map||++t>40){clearInterval(iv); if(map&&!nav) go.onclick();} },250); }
    else { setView('loop'); }
  });
  window.addEventListener('resize',function(){ if(navEl.style.display!=='none'){size(); if(map) map.resize();} });

  /* v35.2 (Mod): sideways phones never show the Loop: whenever the map goes full screen there, it is the Navigate view */
  var xb=document.createElement('button'); xb.type='button'; xb.id='ctt-navx'; xb.innerHTML='&#10005; Close'; navEl.appendChild(xb);
  xb.onclick=function(){ var f=loopEl.querySelector('.ctt-full-toggle'); if(f) f.click(); };
  function openFull(){ loopEl.appendChild(navEl); navEl.style.cssText='position:absolute;top:0;left:0;right:0;bottom:0;z-index:5000;display:block;'; load().then(function(){ build(); if(map) map.resize(); var t=0,iv=setInterval(function(){ if(map&&map.isStyleLoaded()||++t>40){ clearInterval(iv); if(map){ map.resize(); if(!nav) go.onclick(); } } },250); }); }
  function closeFull(){ stop(); navEl.style.cssText='display:none'; col.appendChild(navEl); }
  new MutationObserver(function(){ if(!land()) return; if(loopEl.classList.contains('ctt-map-full')) openFull(); else if(navEl.style.display!=='none') closeFull(); }).observe(loopEl,{attributes:true,attributeFilter:['class']});

  /* v36.0 (Mod): Navigate button over the Loop, and a way back */
  openBtn.onclick=function(){ pill.onclick({target:pill.querySelector('[data-v=nav]')}); };
  back.onclick=function(){ pill.onclick({target:pill.querySelector('[data-v=loop]')}); };
  var _po=pill.onclick; pill.onclick=function(e){ _po(e); var v=e.target.getAttribute&&e.target.getAttribute('data-v'); if(v) openBtn.style.display=v==='nav'?'none':''; };

  /* v36.0 (Mod): every shop gets a flat white name; shops get a taller medium-blue 3D building when the map has an exact footprint; recommended coffee shops get a flat cup + small name */
  function cupImg(){ var c=document.createElement('canvas'); c.width=c.height=64; var x=c.getContext('2d'); x.font='48px sans-serif'; x.textAlign='center'; x.textBaseline='middle'; x.fillText('☕',32,36); return x.getImageData(0,0,64,64); }
  var found={}, blueFeats=[], bsrc=null, bsl=null, DATA=null;
  function inRing(pt,ring){ var x=pt[0],y=pt[1],ins=false; for(var i=0,j=ring.length-1;i<ring.length;j=i++){ var xi=ring[i][0],yi=ring[i][1],xj=ring[j][0],yj=ring[j][1]; if(((yi>y)!==(yj>y))&&(x<(xj-xi)*(y-yi)/(yj-yi)+xi)) ins=!ins; } return ins; }
  function inGeom(pt,g){ var polys=g.type==='Polygon'?[g.coordinates]:g.type==='MultiPolygon'?g.coordinates:[]; for(var k=0;k<polys.length;k++){ var r=polys[k]; if(inRing(pt,r[0])){ var hole=false; for(var h=1;h<r.length;h++) if(inRing(pt,r[h])) hole=true; if(!hole) return true; } } return false; }
  function area(g){ var polys=g.type==='Polygon'?[g.coordinates]:g.coordinates, a=0; polys.forEach(function(r){ var ring=r[0]; for(var i=0,j=ring.length-1;i<ring.length;j=i++) a+=(ring[j][0]*ring[i][1]-ring[i][0]*ring[j][1]); }); return Math.abs(a/2); }
  function grow(g,f){ var polys=g.type==='Polygon'?[g.coordinates]:g.coordinates, sx=0,sy=0,n=0; polys.forEach(function(r){ r[0].forEach(function(c){ sx+=c[0]; sy+=c[1]; n++; }); }); sx/=n; sy/=n;
    var o=polys.map(function(r){ return r.map(function(ring){ return ring.map(function(c){ return [sx+(c[0]-sx)*f, sy+(c[1]-sy)*f]; }); }); }); return {type:'MultiPolygon',coordinates:o}; }
  function match(){ if(!DATA||!bsrc||map.getZoom()<14.5) return; var feats; try{ feats=map.querySourceFeatures(bsrc,{sourceLayer:bsl}); }catch(e){ return; } var changed=false;
    DATA.shops.forEach(function(sh){ if(found[sh.name]) return; var best=null,ba=1e9; feats.forEach(function(f){ if(f.geometry&&inGeom([sh.lng,sh.lat],f.geometry)){ var a=area(f.geometry); if(a<ba){ ba=a; best=f; } } });
      if(best){ found[sh.name]=1; var h=+(best.properties.render_height||best.properties.height||8); blueFeats.push({type:'Feature',properties:{h:h+14},geometry:grow(best.geometry,1.02)}); changed=true; } });
    if(changed&&map.getSource('ctt-blue')) map.getSource('ctt-blue').setData({type:'FeatureCollection',features:blueFeats}); }
  function extras(){
    DATA=window.cttMapData&&window.cttMapData(); if(!DATA) return;
    var font=['Noto Sans Regular']; map.getStyle().layers.forEach(function(l){ if(l.type==='symbol'&&l.layout&&l.layout['text-font']&&font[0]==='Noto Sans Regular') font=l.layout['text-font']; if(l.type==='fill-extrusion'||(l.type==='fill'&&l['source-layer']==='building')){ if(!bsrc&&l['source-layer']==='building'){ bsrc=l.source; bsl='building'; } } });
    if(!bsrc){ var ks=Object.keys(map.getStyle().sources); bsrc=ks[0]; bsl='building'; }
    var nm=function(n){ return n.replace(/\s*\(.*\)\s*$/,''); };
    map.addSource('ctt-shops',{type:'geojson',data:{type:'FeatureCollection',features:DATA.shops.map(function(s){ return {type:'Feature',properties:{n:nm(s.name)},geometry:{type:'Point',coordinates:[s.lng,s.lat]}}; })}});
    map.addSource('ctt-cafes',{type:'geojson',data:{type:'FeatureCollection',features:DATA.cafes.map(function(s){ return {type:'Feature',properties:{n:nm(s.name)},geometry:{type:'Point',coordinates:[s.lng,s.lat]}}; })}});
    map.addSource('ctt-blue',{type:'geojson',data:{type:'FeatureCollection',features:blueFeats}});
    map.addLayer({id:'ctt-blue3d',type:'fill-extrusion',source:'ctt-blue',minzoom:13,paint:{'fill-extrusion-color':'#2a78d6','fill-extrusion-height':['get','h'],'fill-extrusion-base':0,'fill-extrusion-opacity':0.95}});
    if(!map.hasImage('ctt-cup')) map.addImage('ctt-cup',cupImg(),{pixelRatio:2});
    map.addLayer({id:'ctt-cafes',type:'symbol',source:'ctt-cafes',minzoom:14,layout:{'icon-image':'ctt-cup','icon-size':['interpolate',['linear'],['zoom'],14,.5,18,1],'icon-pitch-alignment':'map','icon-rotation-alignment':'map','icon-allow-overlap':true,'text-field':['get','n'],'text-font':font,'text-size':['interpolate',['linear'],['zoom'],14,8,18,11],'text-offset':[0,1.4],'text-pitch-alignment':'map','text-rotation-alignment':'map','text-optional':true},paint:{'text-color':'#f4ece1','text-halo-color':'rgba(40,30,20,.75)','text-halo-width':1,'text-opacity':.9}});
    map.addLayer({id:'ctt-shopnames',type:'symbol',source:'ctt-shops',minzoom:12.5,layout:{'text-field':['get','n'],'text-font':font,'text-size':['interpolate',['linear'],['zoom'],12.5,10,18,17],'text-pitch-alignment':'map','text-rotation-alignment':'map','text-allow-overlap':false,'text-padding':2},paint:{'text-color':'#ffffff','text-halo-color':'rgba(25,25,25,.92)','text-halo-width':1.8}});
    map.on('idle',function(){ if(!match._t){ match._t=setTimeout(function(){ match._t=0; try{ match(); }catch(e){} },300); } });
    if(/debug/.test(location.hash)) scan();
  }
  function scan(){ var i=0,box=document.createElement('div'); box.style.cssText='position:absolute;left:8px;right:8px;top:60px;z-index:9;background:rgba(0,0,0,.8);color:#fff;font:12px sans-serif;padding:8px;border-radius:8px;max-height:60%;overflow:auto'; navEl.appendChild(box);
    (function next(){ if(i>=DATA.shops.length){ var miss=DATA.shops.filter(function(s){return !found[s.name]}).map(function(s){return s.name}); window.cttNavUnmatched=miss; box.textContent='Matched '+(DATA.shops.length-miss.length)+' of '+DATA.shops.length+'. No exact building: '+miss.join('; '); return; }
      var s=DATA.shops[i++]; box.textContent='Scanning '+i+'/'+DATA.shops.length+' '+s.name; map.jumpTo({center:[s.lng,s.lat],zoom:16.2,pitch:0,bearing:0}); var d=false; function fin(){ if(d) return; d=true; try{ match(); }catch(e){} next(); } map.once('idle',function(){ setTimeout(fin,150); }); setTimeout(fin,7000); })(); }
})();

/* v35.0 (Mod): Navigate view. Free vector map (MapLibre + OpenFreeMap); the Loop view (Leaflet) stays the default. */
(function(){
  var loopEl=document.getElementById('ctt-map'); if(!loopEl) return;
  var col=loopEl.parentNode; col.style.position='relative';
  var pill=document.createElement('div'); pill.id='ctt-viewpill';
  pill.innerHTML='<button type="button" class="on" data-v="loop">Loop</button><button type="button" data-v="nav">Navigate</button>';
  col.appendChild(pill);
  var navEl=document.createElement('div'); navEl.id='ctt-navmap'; navEl.style.display='none'; col.appendChild(navEl);
  var bar=document.createElement('div'); bar.id='ctt-navbar'; bar.style.display='none'; bar.innerHTML='<b></b><span></span>'; navEl.appendChild(bar);
  var go=document.createElement('button'); go.id='ctt-navgo'; go.type='button'; go.textContent='Start'; navEl.appendChild(go);
  var map=null,loaded=false,key='',steps=[],nav=false,me=null,watch=null,mlReady=null;
  function load(){ if(mlReady) return mlReady; mlReady=new Promise(function(ok,bad){
    var l=document.createElement('link'); l.rel='stylesheet'; l.href='/navmap/maplibre-gl.css'; document.head.appendChild(l);
    var s=document.createElement('script'); s.src='/navmap/maplibre-gl.js'; s.onload=ok; s.onerror=bad; document.head.appendChild(s);}); return mlReady; }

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
  function dist(m){var f=m*3.28084;return f<500?Math.round(f/10)*10+' ft':(m/1609.34).toFixed(1)+' mi';}
  function txt(s){var m=s.maneuver,t=m.type,d=m.modifier||'';
    if(t==='depart')return 'Head '+(d||'out')+(s.name?' on '+s.name:''); if(t==='arrive')return 'Arrive';
    if(t==='roundabout'||t==='rotary')return 'Take the roundabout';
    if(d==='straight'||t==='continue')return 'Continue'+(s.name?' on '+s.name:'');
    return 'Turn '+d+(s.name?' onto '+s.name:'');}
  var LS=window.matchMedia('(orientation: landscape) and (max-height: 520px)');
  function land(){return LS.matches;}
  function size(){ if(land()) return; navEl.style.cssText='position:absolute;top:0;left:0;width:100%;height:'+loopEl.offsetHeight+'px;z-index:500;'+navEl.style.display.replace(/^/,'display:')+';'; }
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
    if(!map){ map=new maplibregl.Map({container:navEl,style:'https://tiles.openfreemap.org/styles/liberty',center:[P[0].lng,P[0].lat],zoom:11,attributionControl:{compact:true}}); map.addControl(new maplibregl.NavigationControl({visualizePitch:true}),'top-right'); map.on('style.load',function(){ try{ gstyle(map); }catch(e){} }); }
    (map._cttMk||[]).forEach(function(m){m.remove()}); map._cttMk=[];
    P.forEach(function(s,i){var e=document.createElement('div');e.className='ctt-navpin';e.textContent=i+1;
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
      steps=[]; r.legs.forEach(function(l){l.steps.forEach(function(s){steps.push(s)})});
      var d={type:'Feature',geometry:r.geometry};
      if(!map.isStyleLoaded()){ legKey=''; return; }
      if(map.getSource('leg')) map.getSource('leg').setData(d); else { map.addSource('leg',{type:'geojson',data:d});
        map.addLayer({id:'legc',type:'line',source:'leg',layout:{'line-cap':'round','line-join':'round'},paint:{'line-color':'#0b57d0','line-width':['interpolate',['linear'],['zoom'],10,6,16,13]}});
        map.addLayer({id:'legl',type:'line',source:'leg',layout:{'line-cap':'round','line-join':'round'},paint:{'line-color':'#4285f4','line-width':['interpolate',['linear'],['zoom'],10,4,16,9]}}); }
    }).catch(function(){legBusy=false;});
  }
  function setPos(lng,lat,hd){ leg(lng,lat);
    if(!me){var w=document.createElement('div');w.innerHTML='<svg width="44" height="44" viewBox="0 0 44 44"><circle cx="22" cy="22" r="20" fill="#1a73e8" fill-opacity=".18"/><path d="M22 5 L34 36 L22 29 L10 36 Z" fill="#1a73e8" stroke="#fff" stroke-width="3" stroke-linejoin="round"/></svg>';
      me=new maplibregl.Marker({element:w.firstChild,rotationAlignment:'map'}).setLngLat([lng,lat]).addTo(map);}
    me.setLngLat([lng,lat]); if(hd!=null&&!isNaN(hd)) me.setRotation(hd);
    if(nav) map.easeTo({center:[lng,lat],bearing:hd||map.getBearing(),pitch:60,zoom:17,duration:600,essential:true});
    var best=-1,bd=1e9; steps.forEach(function(s,i){var p=s.maneuver.location,d=Math.hypot((p[0]-lng)*91,(p[1]-lat)*111); if(i>0&&d<bd&&d>0.03){bd=d;best=i;}});
    if(best>-1){bar.style.display='block';bar.firstChild.textContent=txt(steps[best]);bar.lastChild.textContent=dist(bd*1000);}
  }
  function stop(){nav=false;legKey='';bar.style.display='none';go.textContent='Start';if(watch!=null){navigator.geolocation.clearWatch(watch);watch=null;} if(map) map.easeTo({pitch:0,bearing:0,duration:500});}
  go.onclick=function(){ if(nav){stop();return;} if(!navigator.geolocation||!map) return; nav=true;go.textContent='Stop';
    watch=navigator.geolocation.watchPosition(function(p){setPos(p.coords.longitude,p.coords.latitude,p.coords.heading);},function(){},{enableHighAccuracy:true}); };
  pill.onclick=function(e){ var v=e.target.getAttribute&&e.target.getAttribute('data-v'); if(!v) return;
    [].forEach.call(pill.children,function(b){b.className=b.getAttribute('data-v')===v?'on':''});
    if(v==='loop'){ stop(); navEl.style.display='none'; return; }
    navEl.style.display='block'; size();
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
})();

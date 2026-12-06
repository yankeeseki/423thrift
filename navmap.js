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
  function dist(m){var f=m*3.28084;return f<500?Math.round(f/10)*10+' ft':(m/1609.34).toFixed(1)+' mi';}
  function txt(s){var m=s.maneuver,t=m.type,d=m.modifier||'';
    if(t==='depart')return 'Head '+(d||'out')+(s.name?' on '+s.name:''); if(t==='arrive')return 'Arrive';
    if(t==='roundabout'||t==='rotary')return 'Take the roundabout';
    if(d==='straight'||t==='continue')return 'Continue'+(s.name?' on '+s.name:'');
    return 'Turn '+d+(s.name?' onto '+s.name:'');}
  function size(){ navEl.style.cssText='position:absolute;top:0;left:0;width:100%;height:'+loopEl.offsetHeight+'px;z-index:500;'+navEl.style.display.replace(/^/,'display:')+';'; }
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
      if(map.loaded()) add(); else map.once('load',add);
    }
    if(!map){ map=new maplibregl.Map({container:navEl,style:'https://tiles.openfreemap.org/styles/liberty',center:[P[0].lng,P[0].lat],zoom:11,attributionControl:{compact:true}}); map.addControl(new maplibregl.NavigationControl({visualizePitch:true}),'top-right'); }
    (map._cttMk||[]).forEach(function(m){m.remove()}); map._cttMk=[];
    P.forEach(function(s,i){var e=document.createElement('div');e.className='ctt-navpin';e.textContent=i+1;
      map._cttMk.push(new maplibregl.Marker({element:e}).setLngLat([s.lng,s.lat]).setPopup(new maplibregl.Popup({offset:16}).setText(s.name)).addTo(map));});
    var cs=P.map(function(s){return s.lng+','+s.lat}).join(';')+';'+P[0].lng+','+P[0].lat;
    fetch('https://router.project-osrm.org/route/v1/driving/'+cs+'?overview=full&geometries=geojson&steps=true').then(function(r){return r.json()}).then(function(j){ if(j.routes&&j.routes[0]) draw(j.routes[0]); }).catch(function(){});
  }
  function setPos(lng,lat,hd){
    if(!me){var w=document.createElement('div');w.innerHTML='<svg width="44" height="44" viewBox="0 0 44 44"><circle cx="22" cy="22" r="20" fill="#1a73e8" fill-opacity=".18"/><path d="M22 5 L34 36 L22 29 L10 36 Z" fill="#1a73e8" stroke="#fff" stroke-width="3" stroke-linejoin="round"/></svg>';
      me=new maplibregl.Marker({element:w.firstChild,rotationAlignment:'map'}).setLngLat([lng,lat]).addTo(map);}
    me.setLngLat([lng,lat]); if(hd!=null&&!isNaN(hd)) me.setRotation(hd);
    if(nav) map.easeTo({center:[lng,lat],bearing:hd||map.getBearing(),pitch:60,zoom:17,duration:600,essential:true});
    var best=-1,bd=1e9; steps.forEach(function(s,i){var p=s.maneuver.location,d=Math.hypot((p[0]-lng)*91,(p[1]-lat)*111); if(i>0&&d<bd&&d>0.03){bd=d;best=i;}});
    if(best>-1){bar.firstChild.textContent=txt(steps[best]);bar.lastChild.textContent=dist(bd*1000);}
  }
  function stop(){nav=false;bar.style.display='none';go.textContent='Start';if(watch!=null){navigator.geolocation.clearWatch(watch);watch=null;} if(map) map.easeTo({pitch:0,bearing:0,duration:500});}
  go.onclick=function(){ if(nav){stop();return;} if(!navigator.geolocation||!map) return; nav=true;bar.style.display='block';go.textContent='Stop';
    watch=navigator.geolocation.watchPosition(function(p){setPos(p.coords.longitude,p.coords.latitude,p.coords.heading);},function(){},{enableHighAccuracy:true}); };
  pill.onclick=function(e){ var v=e.target.getAttribute&&e.target.getAttribute('data-v'); if(!v) return;
    [].forEach.call(pill.children,function(b){b.className=b.getAttribute('data-v')===v?'on':''});
    if(v==='loop'){ stop(); navEl.style.display='none'; return; }
    navEl.style.display='block'; size();
    load().then(function(){ build(); if(map) map.resize(); }); };
  window.addEventListener('resize',function(){ if(navEl.style.display!=='none'){size(); if(map) map.resize();} });
})();

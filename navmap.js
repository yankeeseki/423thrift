/* v35.0 (Mod): Navigate view. Free vector map (MapLibre + OpenFreeMap); the Loop view (Leaflet) stays the default. */
(function(){
  var loopEl=document.getElementById('ctt-map'); if(!loopEl) return;
  var col=loopEl.parentNode; /* v36.86: the column's position comes from the stylesheet (sideways phones need it fixed) */
  var pill=document.createElement('div'); pill.id='ctt-viewpill';
  pill.innerHTML='<button type="button" class="on" data-v="loop">Route</button><button type="button" data-v="nav">Navigate</button>';
  pill.firstChild.style.display='none'; pill.firstChild.className=''; col.appendChild(pill); /* v36.4: the pill shows only the view you are not on */
  var navEl=document.createElement('div'); navEl.id='ctt-navmap'; navEl.style.display='none'; col.appendChild(navEl);
  var bar=document.createElement('div'); bar.id='ctt-navbar'; bar.style.display='none'; bar.innerHTML='<i></i><div><b></b><span></span></div><em></em>'; navEl.appendChild(bar);
  (function(){ var y0=null,t=null; /* v36.37 (Mod): swipe the green banner up and it hides for 3 seconds, then slides back down */
    bar.addEventListener('touchstart',function(e){ y0=e.touches[0].clientY; },{passive:true});
    bar.addEventListener('touchend',function(e){ if(y0==null) return; var dy=e.changedTouches[0].clientY-y0; y0=null; if(dy<-24){ bar.classList.add('ctt-navbar-away'); clearTimeout(t); t=setTimeout(function(){ bar.classList.remove('ctt-navbar-away'); },3000); } },{passive:true}); })();
  var go=document.createElement('button'); go.id='ctt-navgo'; go.type='button'; go.textContent='Start'; navEl.appendChild(go);
  var info=document.createElement('div'); info.id='ctt-navinfo'; info.style.display='none'; info.innerHTML='<div><b></b><span></span></div><button type="button">Exit</button>'; navEl.appendChild(info);
  var spd=document.createElement('div'); spd.id='ctt-navspd'; spd.style.display='none'; spd.innerHTML='<b>0</b><span>mph</span>'; navEl.appendChild(spd);
  var reBtn=document.createElement('button'); reBtn.id='ctt-navre'; reBtn.type='button'; reBtn.style.display='none'; reBtn.innerHTML='<span>&#10148;</span> Re-center'; reBtn.onclick=function(){ recenter(); }; navEl.appendChild(reBtn);
  var rc=document.createElement('button'); rc.id='ctt-navrc'; rc.type='button'; rc.setAttribute('aria-label','Exit full screen'); rc.innerHTML='&#9974;'; navEl.appendChild(rc);
  var fs=document.createElement('button'); fs.id='ctt-navfs'; fs.type='button'; fs.setAttribute('aria-label','Full screen'); fs.innerHTML='&#9974;'; navEl.appendChild(fs);
  fs.onclick=function(){ var on=!navEl.classList.contains('ctt-navfull'); navEl.classList.toggle('ctt-navfull',on); if(on) document.body.appendChild(navEl); else col.appendChild(navEl); fs.innerHTML=on?'&#10005;':'&#9974;'; document.documentElement.style.overflow=on?'hidden':''; setTimeout(function(){ if(map) map.resize(); },60); };
  var legCoords=null,legDur=0,legDist=0,lastPos=null,lastHd=0;
  var map=null,loaded=false,key='',steps=[],nav=false,me=null,watch=null,mlReady=null;
  function load(){ if(mlReady) return mlReady; mlReady=new Promise(function(ok,bad){
    var l=document.createElement('link'); l.rel='stylesheet'; l.href='/navmap/maplibre-gl.css?v=36.139'; document.head.appendChild(l);
    var s=document.createElement('script'); s.src='/navmap/maplibre-gl.js?v=36.139'; s.onload=ok; s.onerror=bad; document.head.appendChild(s);}); return mlReady; }

  /* v35.3 (Mod): Google-Maps-like colours + 3D buildings, applied on top of the OpenFreeMap Liberty style by layer name */
  function gstyle(m){
    function P(id,k,v){ try{ m.setPaintProperty(id,k,v); }catch(e){} }
    (m.getStyle().layers||[]).forEach(function(l){
      var id=l.id.toLowerCase(), t=l.type;
      if(t==='symbol'&&/^poi|place_of_worship|religion/.test(id)){ try{ m.setLayoutProperty(l.id,'visibility','none'); }catch(e){} return; } /* v36.7 (Mod): no church crosses or other small place icons */
      if(t==='symbol'&&l.layout&&l.layout['icon-image']&&!/shield|highway|oneway|road|route/.test(id)){ try{ m.setPaintProperty(l.id,'icon-opacity',0); }catch(e){} } /* v36.16: any other small icon (crosses etc.) is invisible too */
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
      if(t==='symbol'){ try{ if(l.layout&&l.layout['text-font']){ m.setLayoutProperty(l.id,'text-font',['Noto Sans Regular']); m.setLayoutProperty(l.id,'text-transform','none'); m.setLayoutProperty(l.id,'text-letter-spacing',0); } }catch(e){} P(l.id,'text-color',/water/.test(id)?'#4a7ba6':'#4d5156'); P(l.id,'text-halo-color','#ffffff'); P(l.id,'text-halo-width',1.4); }
      if(t==='fill-extrusion'){ try{ m.setLayoutProperty(l.id,'visibility','visible'); m.setLayerZoomRange(l.id,13,24); }catch(e){} P(l.id,'fill-extrusion-color','#dfe1e5'); P(l.id,'fill-extrusion-opacity',0.9); has3d=true; }
    });
    if(!has3d){ try{ var src=Object.keys(m.getStyle().sources)[0];
      m.addLayer({id:'ctt-3d',type:'fill-extrusion',source:'openmaptiles',minzoom:13,'source-layer':'building',paint:{'fill-extrusion-color':'#dfe1e5','fill-extrusion-height':['coalesce',['get','render_height'],12],'fill-extrusion-base':['coalesce',['get','render_min_height'],0],'fill-extrusion-opacity':0.9}}); }catch(e){} }
  }
  var has3d=false;
  function dist(m){var f=m*3.28084;return f<500?Math.round(f/10)*10+' ft':(m/1609.34).toFixed(1)+' mi';}
  /* v36.227: street names in the turn bar use short forms (East->E., Road->Rd.) so they stay on one line */
  function ab(n){return n?String(n).replace(/\bNorth\b/g,'N.').replace(/\bSouth\b/g,'S.').replace(/\bEast\b/g,'E.').replace(/\bWest\b/g,'W.').replace(/\bBoulevard\b/g,'Blvd.').replace(/\bAvenue\b/g,'Ave.').replace(/\bRoad\b/g,'Rd.').replace(/\bStreet\b/g,'St.').replace(/\bHighway\b/g,'Hwy.').replace(/\bParkway\b/g,'Pkwy.').replace(/\bDrive\b/g,'Dr.').replace(/\bLane\b/g,'Ln.').replace(/\bCourt\b/g,'Ct.').replace(/\bCircle\b/g,'Cir.'):n;}
  function txt(s){s=Object.assign({},s,{name:ab(s.name)});var m=s.maneuver,t=m.type,d=m.modifier||'';
    if(t==='depart')return 'Head '+(d||'out')+(s.name?' on '+s.name:''); if(t==='arrive')return 'Arrive';
    if(t==='roundabout'||t==='rotary')return 'Take the roundabout';
    if(d==='straight'||t==='continue')return 'Continue'+(s.name?' on '+s.name:'');
    return 'Turn '+d+(s.name?' onto '+s.name:'');}
  var LS=window.matchMedia('(orientation: landscape) and (max-height: 520px)');
  function land(){return LS.matches;}
  function size(){ if(land()) return; navEl.style.cssText='position:absolute;top:0;left:0;width:100%;height:'+loopEl.offsetHeight+'px;z-index:500;'+navEl.style.display.replace(/^/,'display:')+';'; }
  var camBr=null,routeFull=false,camFirst=true,camHold=0,navStart=0,freeUntil=0; /* v36.57 (Mod): looking around pauses the follow camera; after 5 s idle it returns to the travel view */
  function ensure(p0){ if(map) return; try{ map=new maplibregl.Map({container:navEl,style:'https://tiles.openfreemap.org/styles/liberty',center:p0?[p0.lng,p0.lat]:[-85.31,35.045],zoom:11,attributionControl:{compact:true}});  map.on('style.load',function(){ try{ gstyle(map); }catch(e){} }); map.doubleClickZoom.disable(); var lt=0; ['movestart','move','zoomstart','zoom','rotatestart','pitchstart','touchstart','wheel'].forEach(function(ev){ map.on(ev,function(e){ if(e&&e.originalEvent) if(nav){ freeUntil=1e15; reBtn.style.display='block'; } }); }); map.on('dblclick',function(e){ if(e&&e.preventDefault) e.preventDefault(); lt=Date.now(); recenter(); }); navEl.addEventListener('touchend',function(e){ if(e.touches.length) return; var n=Date.now(); if(n-(navEl._tt||0)<320 && n-lt>600){ lt=n; recenter(); } navEl._tt=n; },{passive:true}); /* v36.29: double tap recenters */ }catch(e){ map=null; } }
  function build(){
    var R0=window.cttNavRoute; ensure(R0&&R0.points&&R0.points[0]);
    var R=window.cttNavRoute; if(!R||!R.points||R.points.length<2) return;
    var k=R.points.map(function(p){return p.name}).join('|'); if(map&&k===key) return; key=k;
    var P=R.points; routeFull=false;
    function draw(route,part){
      /* v36.49: the whole-loop steps are not used for the turn bar (it follows the road to the next stop only) */
      function add(){ ['rc','rl'].forEach(function(i){ if(map.getLayer(i)) map.removeLayer(i); }); if(map.getSource('r')) map.removeSource('r');
        map.addSource('r',{type:'geojson',data:{type:'Feature',geometry:route.geometry}});
        map.addLayer({id:'rc',type:'line',source:'r',layout:{'line-cap':'round','line-join':'round'},paint:{'line-color':'#0b57d0','line-width':['interpolate',['linear'],['zoom'],10,4,16,10],'line-opacity':.55}});
        map.addLayer({id:'rl',type:'line',source:'r',layout:{'line-cap':'round','line-join':'round'},paint:{'line-color':'#4285f4','line-width':['interpolate',['linear'],['zoom'],10,2.5,16,7]}});
        /* v36.59 (Mod): stop numbers sit on the blue road */ try{ var rc=route.geometry.coordinates; (map._cttMk||[]).forEach(function(mk,ix){ var sp=P[ix],kx=Math.cos(sp.lat*Math.PI/180)*111320,best=null,bd=1e12; for(var q=0;q<rc.length;q++){ var dx=(rc[q][0]-sp.lng)*kx,dy=(rc[q][1]-sp.lat)*110540,d=dx*dx+dy*dy; if(d<bd){bd=d;best=rc[q];} } if(best&&bd<150*150) mk.setLngLat(best); }); }catch(e){} try{ var rcs=route.geometry.coordinates||[]; if(rcs.length>1&&!part&&!nav){ var b=new maplibregl.LngLatBounds(); rcs.forEach(function(p){b.extend(p)}); map.fitBounds(b,{padding:40,duration:0}); } }catch(e){} /* v36.251: an empty route can't break the map */ if(!part) routeFull=true; if(legCoords) pale(true); }
      if(map.isStyleLoaded()) add(); else { var tries=0,iv=setInterval(function(){ if(map.isStyleLoaded()||++tries>80){ clearInterval(iv); if(map.isStyleLoaded()) add(); } },150); } /* v35.2: map.loaded() stays false while tiles load, so the blue line was never added */
    }
    (map._cttMk||[]).forEach(function(m){m.remove()}); map._cttMk=[];
    P.forEach(function(s,i){var e=document.createElement('div');e.className='ctt-navpin';e.textContent=i+1; var nmEl=document.createElement('span'); nmEl.className='ctt-navpin-nm'; nmEl.textContent=String(s.name||'').replace(/ \([^)]*\)$/,''); e.appendChild(nmEl);
      map._cttMk.push(new maplibregl.Marker({element:e}).setLngLat([s.lng,s.lat]).setPopup(new maplibregl.Popup({offset:16}).setText(s.name)).addTo(map));});
    try{ var wb=new maplibregl.LngLatBounds(); P.forEach(function(s){wb.extend([s.lng,s.lat])}); map.fitBounds(wb,{padding:40,duration:0}); }catch(e){} /* v36.39: wide view right away */
    /* v36.59 (Mod): each stop's building is blue and twice as tall */
    var sbFound={},sbFeats=[]; try{ if(map.getSource('sb')) map.getSource('sb').setData({type:'FeatureCollection',features:[]}); }catch(e){} /* v36.62: start clean so buildings from an earlier route never stay blue */
    function inRing(pt,r){ var c=false; for(var i=0,j=r.length-1;i<r.length;j=i++){ if(((r[i][1]>pt[1])!==(r[j][1]>pt[1]))&&(pt[0]<(r[j][0]-r[i][0])*(pt[1]-r[i][1])/(r[j][1]-r[i][1])+r[i][0])) c=!c; } return c; }
    function inGeom(pt,g){ var polys=g.type==='Polygon'?[g.coordinates]:(g.type==='MultiPolygon'?g.coordinates:[]); return polys.some(function(pl){ return inRing(pt,pl[0]); }); }
    function boxify(g){ /* v36.63 (Mod): odd-shaped buildings become a simple rectangle */ try{ var polys=g.type==='Polygon'?[g.coordinates]:g.coordinates; var out=polys.map(function(pl){ var r=pl[0]; if(r.length<=7) return pl; var k=Math.cos(r[0][1]*Math.PI/180),bi=0,bl=0; for(var i=0;i<r.length-1;i++){ var dx=(r[i+1][0]-r[i][0])*k,dy=r[i+1][1]-r[i][1],l=dx*dx+dy*dy; if(l>bl){bl=l;bi=i;} } var an=Math.atan2((r[bi+1][1]-r[bi][1]),(r[bi+1][0]-r[bi][0])*k),c=Math.cos(an),sn=Math.sin(an),x0=1e9,x1=-1e9,y0=1e9,y1=-1e9; r.forEach(function(q){ var x=q[0]*k*c+q[1]*sn,y=-q[0]*k*sn+q[1]*c; x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y); }); function back(x,y){ return [(x*c-y*sn)/k,x*sn+y*c]; } var a1=back(x0,y0),a2=back(x1,y0),a3=back(x1,y1),a4=back(x0,y1); return [[a1,a2,a3,a4,a1]]; }); return {type:'MultiPolygon',coordinates:out}; }catch(e){ return g; } }
    /* v36.67 (Mod): a shop's building is the contained building, unless that is only a small shed: then the biggest building within 25 m */
    function polyInfo(pt,r){ var kx=Math.cos(pt[1]*Math.PI/180)*111320,ky=110540,a=0,md=1e9; for(var i=0;i<r.length-1;i++){ var x1=(r[i][0]-pt[0])*kx,y1=(r[i][1]-pt[1])*ky,x2=(r[i+1][0]-pt[0])*kx,y2=(r[i+1][1]-pt[1])*ky; a+=x1*y2-x2*y1; var dx=x2-x1,dy=y2-y1,l=dx*dx+dy*dy,t=l?Math.max(0,Math.min(1,-(x1*dx+y1*dy)/l)):0,ex=x1+t*dx,ey=y1+t*dy,d=Math.sqrt(ex*ex+ey*ey); if(d<md) md=d; } return {area:Math.abs(a)/2,dist:inRing(pt,r)?0:md,inside:inRing(pt,r)}; }
    function pickPoly(pt,fs){ var best=null,inb=null; for(var f=0;f<fs.length;f++){ var g=fs[f].geometry,polys=g.type==='Polygon'?[g.coordinates]:(g.type==='MultiPolygon'?g.coordinates:[]); for(var i=0;i<polys.length;i++){ var r=polys[i][0]; if(!r||r.length<4) continue; if(Math.abs(r[0][0]-pt[0])>0.004||Math.abs(r[0][1]-pt[1])>0.004) continue; var inf=polyInfo(pt,r); if(inf.dist>25) continue; var c={g:{type:'Polygon',coordinates:[r]},area:inf.area,inside:inf.inside,props:fs[f].properties}; if(inf.inside&&(!inb||c.area>inb.area)) inb=c; if(!best||c.area>best.area) best=c; } } if(inb&&inb.area>=150) return inb; return best||inb; }
    /* v36.68 (Mod): every shop (and the pre-vetted coffee shops) shows its name on the map */
    function shopLabels(){ try{ if(!map.isStyleLoaded()) return; var font=null; (map.getStyle().layers||[]).some(function(l){ if(l.type==='symbol'&&l.layout&&l['source-layer']&&l.layout['text-font']){ font=l.layout['text-font']; return true; } return false; }); if(!font) return; var onRoute={}; P.forEach(function(x){ onRoute[x.name]=1; }); var all=((window.cttAllShops&&window.cttAllShops())||[]).filter(function(x){ return !onRoute[x.name]; }); var sig=all.map(function(x){return x.name;}).join('|'); if(map.getSource('sl')&&map._cttSlSig===sig) return; map._cttSlSig=sig; var feats=all.map(function(x){ return {type:'Feature',geometry:{type:'Point',coordinates:[x.lng,x.lat]},properties:{n:String(x.name).replace(/^coffee:/,'').replace(/ \([^)]*\)$/,''),c:x.coffee?1:(x.errand?2:0)}}; }); (window.cttEggs||[]).forEach(function(eg){ feats.push({type:'Feature',geometry:{type:'Point',coordinates:[eg.lng,eg.lat]},properties:{n:eg.n,c:3,u:eg.u}}); }); var data={type:'FeatureCollection',features:feats}; if(map.getSource('sl')){ map.getSource('sl').setData(data); return; } map.addSource('sl',{type:'geojson',data:data}); map.addLayer({id:'ctt-sl',type:'symbol',source:'sl',minzoom:13,layout:{'text-field':['get','n'],'text-font':['Noto Sans Bold'],'text-size':12,'text-anchor':'top','text-offset':[0,0.6],'text-max-width':9,'text-allow-overlap':false},paint:{'text-color':['case',['==',['get','c'],1],'#6f4e37',['==',['get','c'],2],'#b85c00',['==',['get','c'],3],'#c2410c','#0b3d91'],'text-halo-color':'#ffffff','text-halo-width':2.2}}); }catch(e){} }
    map.on('idle',shopLabels);
    /* v36.79 (Mod): zoomed far out, the stop names stack under their pins so none sit on top of another; zoom in and they sit right under each pin */
    if(!map._cttDcOn){ map._cttDcOn=1; var dcBusy=false; function declutter(){ dcBusy=false; try{ var z=map.getZoom(),els=(map._cttMk||[]).map(function(m){return m.getElement();}),rects=[]; els.forEach(function(e){ var pr=e.getBoundingClientRect(); rects.push({x:pr.left,y:pr.top,w:pr.width||24,h:pr.height||24}); }); els.forEach(function(e){ var nm=e.querySelector('.ctt-navpin-nm'); if(!nm) return; nm.style.top='27px'; nm.style.display=(z<12||z>=17)?'none':''; if(z<12||z>=15) return; var pr=e.getBoundingClientRect(),w=nm.offsetWidth,h=(nm.offsetHeight||14)+1,x=pr.left+pr.width/2-w/2,y=pr.top+27,dy=0; for(var t=0;t<12;t++){ var yy=y+dy; if(!rects.some(function(r){ return x<r.x+r.w&&x+w>r.x&&yy<r.y+r.h&&yy+h>r.y; })) break; dy+=h; } nm.style.top=(27+dy)+'px'; rects.push({x:x,y:y+dy,w:w,h:h}); }); }catch(e){} }
      function dcq(){ if(!dcBusy){ dcBusy=true; requestAnimationFrame(declutter); } } map.on('move',dcq); map.on('zoomend',dcq); map.on('idle',dcq); }
    /* v36.72 (Mod): all map text always sits on top of buildings and the blue route */
    if(!map._cttLtOn){ map._cttLtOn=1; map.on('idle',function(){ try{ var ls=map.getStyle().layers,sig=ls.length; if(sig===map._cttLtSig) return; ls.filter(function(l){return l.type==='symbol';}).forEach(function(l){ map.moveLayer(l.id); }); map._cttLtSig=map.getStyle().layers.length; }catch(e){} }); }
    var sbMiss={}; function sbLate(k){ var t=Date.now(); if(!(map.areTilesLoaded()&&map.getZoom()>=14.5)){ delete sbMiss[k]; return false; } if(!sbMiss[k]){ sbMiss[k]=t; if(!map._cttSbRe) map._cttSbRe=setTimeout(function(){ map._cttSbRe=0; map._cttSbT=0; sbScan(); },4500); return false; } return t-sbMiss[k]>=5000; } function fpBox(lng,lat){ var dx=13/91200,dy=9/111000; return {type:'Polygon',coordinates:[[[lng-dx,lat-dy],[lng+dx,lat-dy],[lng+dx,lat+dy],[lng-dx,lat+dy],[lng-dx,lat-dy]]]}; } /* no building shape in the map data for this shop: a small block still stands there */
    function sbScan(){ try{ var nowT=Date.now(); if(nowT-(map._cttSbT||0)<2000) return; map._cttSbT=nowT; if(!map.getSource('openmaptiles')) return; var fs=null,added=false; var vb=map.getBounds().toArray(); ((window.cttAllShops&&window.cttAllShops())||P).forEach(function(sp){ if(sbFound[sp.name]) return; if(sp.lng<vb[0][0]-0.01||sp.lng>vb[1][0]+0.01||sp.lat<vb[0][1]-0.01||sp.lat>vb[1][1]+0.01) return; if(!fs) fs=map.querySourceFeatures('openmaptiles',{sourceLayer:'building'}); var pg=pickPoly([sp.lng,sp.lat],fs); if(pg){ sbFound[sp.name]=1; sbFeats.push({type:'Feature',geometry:boxify(pg.g),properties:{c:sp.coffee?1:(sp.errand?2:0),h:pg.props.render_height||12,b:pg.props.render_min_height||0}}); added=true; } else if(sbLate(sp.name)){ sbFound[sp.name]=1; sbFeats.push({type:'Feature',geometry:fpBox(sp.lng,sp.lat),properties:{c:sp.coffee?1:(sp.errand?2:0)}}); added=true; } }); (window.cttEggs||[]).forEach(function(eg){ try{ if(sbFound['egg:'+eg.n]) return; if(eg.lng<vb[0][0]-0.01||eg.lng>vb[1][0]+0.01||eg.lat<vb[0][1]-0.01||eg.lat>vb[1][1]+0.01) return; if(!fs) fs=map.querySourceFeatures('openmaptiles',{sourceLayer:'building'}); var pg=pickPoly([eg.lng,eg.lat],fs); if(!pg){ if(!sbLate('egg:'+eg.n)) return; pg={g:fpBox(eg.lng,eg.lat)}; } sbFound['egg:'+eg.n]=1; added=true; var bx=boxify(pg.g),r=(bx.type==='MultiPolygon'?bx.coordinates[0]:bx.coordinates)[0]; if(eg.gable&&r.length===5){ var A=r[0],B=r[1],C=r[2],D=r[3]; if(Math.hypot(B[0]-A[0],B[1]-A[1])<Math.hypot(D[0]-A[0],D[1]-A[1])){ var t0=[A,B,C,D]; A=t0[1];B=t0[2];C=t0[3];D=t0[0]; } var N=12; for(var j=0;j<N;j++){ var u0=j/N,u1=(j+1)/N,um=(u0+u1)/2; function lp(P,Q,u){ return [P[0]+(Q[0]-P[0])*u,P[1]+(Q[1]-P[1])*u]; } var q0=lp(A,D,u0),q1=lp(B,C,u0),q2=lp(B,C,u1),q3=lp(A,D,u1); sbFeats.push({type:'Feature',geometry:{type:'Polygon',coordinates:[[q0,q1,q2,q3,q0]]},properties:{c:3,hh:14+26*(1-Math.abs(2*um-1)),bb:0,u:eg.u}}); } } else { sbFeats.push({type:'Feature',geometry:bx,properties:{c:3,hh:eg.h||30,bb:0,u:eg.u}}); } }catch(e){} });
      if(!added) return; var data={type:'FeatureCollection',features:sbFeats}; if(map.getSource('sb')) map.getSource('sb').setData(data); else { map.addSource('sb',{type:'geojson',data:data}); map.addLayer({id:'ctt-sb',type:'fill-extrusion',source:'sb',paint:{'fill-extrusion-color':['case',['==',['get','c'],1],'#6f4e37',['==',['get','c'],2],'#f28c28',['==',['get','c'],3],'#ff6a00','#1a73e8'],'fill-extrusion-height':['coalesce',['get','hh'],30],'fill-extrusion-base':['coalesce',['get','bb'],0],'fill-extrusion-opacity':0.92}}); } }catch(e){} }
    if(!map._cttEggClk){ map._cttEggClk=1; map.on('click',function(e){ try{ var ly=['ctt-sb','ctt-sl'].filter(function(i){return map.getLayer(i);}); if(!ly.length) return; var f=map.queryRenderedFeatures(e.point,{layers:ly}).filter(function(x){return x.properties&&x.properties.u;}); if(f.length) window.open(f[0].properties.u,'_blank','noopener'); }catch(er){} }); }
    if(!map._cttSbOn){ map._cttSbOn=1; map.on('idle',function(){ if(map._cttSbScan) map._cttSbScan(); }); map.on('moveend',function(){ if(map._cttSbScan) map._cttSbScan(); }); } map._cttSbScan=sbScan;
    var cs=P.map(function(s){return s.lng+','+s.lat}).join(';')+';'+P[0].lng+','+P[0].lat;
    function osrm(c,cb,fail){ routeGet(c,c,true).then(function(j){ if(key===k&&j.routes&&j.routes[0]) cb(j.routes[0]); else if(fail) fail(); }).catch(function(){ if(fail) fail(); }); }
    /* v36.33 (Mod): the first stretch (stops 1 to 3) draws right away, then the rest of the route loads behind it */
    osrm(cs,function(r){ draw(r,false); setTimeout(function(){ try{ tilePre(r.geometry.coordinates,cs,0); }catch(e){} },25000); }); /* v36.46 (Mod): never a partial route: wide view, then the whole route at once, then zoom in */
  }
  var offT=0,rerT=0;
  /* v36.93 (Mod): routes save on the phone, a second free service backs up the first, and leaving the route fetches a new one */
  function routeGet(path,ck,first){
    var hs=['https://router.project-osrm.org/route/v1/driving/','https://routing.openstreetmap.de/routed-car/route/v1/driving/'],q='?overview=full&geometries=geojson&steps=true';
    ck=location.origin+'/__route/'+ck;
    function cget(){ try{ return window.caches?caches.open('ctt-routes').then(function(c){return c.match(ck)}).then(function(r){return r?r.json():null}).catch(function(){return null}):Promise.resolve(null); }catch(e){ return Promise.resolve(null); } }
    function cput(j){ try{ if(window.caches) caches.open('ctt-routes').then(function(c){ c.put(ck,new Response(JSON.stringify(j))); }).catch(function(){}); }catch(e){} }
    function net(ms){ var ctls=hs.map(function(){return window.AbortController?new AbortController():null;}),left=hs.length,done=false; return new Promise(function(res,rej){ hs.forEach(function(h,i){ var t=setTimeout(function(){ if(ctls[i]) ctls[i].abort(); },ms||8000); fetch(h+path+q,ctls[i]?{signal:ctls[i].signal}:{}).then(function(r){ if(!r.ok) throw new Error('x'); return r.json(); }).then(function(j){ clearTimeout(t); if(!j.routes||!j.routes[0]) throw new Error('x'); if(done) return; done=true; ctls.forEach(function(c,k){ if(k!==i&&c) try{ c.abort(); }catch(e){} }); res(j); }).catch(function(){ clearTimeout(t); if(--left<=0&&!done) rej(new Error('x')); }); }); }); } /* both routing servers are asked at once; the first good answer wins */
    /* v36.203: a busy routing server no longer leaves Go waiting forever: each ask is tried up to 3 times with more time each try, and a route made of roads already saved on the phone is used when the servers do not answer */
    function tryNet(n){ return net([8000,12000,16000][n]).catch(function(e){ if(n>=2) throw e; return new Promise(function(r){ setTimeout(r,n?3000:1000); }).then(function(){ return tryNet(n+1); }); }); }
    function stitch(){ try{ var pp=path.split(';'); if(pp.length<2||!window.caches) return Promise.resolve(null); return caches.open('ctt-routes').then(function(c){ var jobs=[]; for(var i=0;i+1<pp.length;i++) jobs.push(c.match(location.origin+'/__route/pre:'+pp[i]+';'+pp[i+1]).then(function(r){ return r?r.json():null; })); return Promise.all(jobs); }).then(function(js){ var co=[],dist=0,dur=0,legs=[]; for(var k=0;k<js.length;k++){ var r=js[k]&&js[k].routes&&js[k].routes[0]; if(!r) return null; dist+=r.distance; dur+=r.duration; legs.push(r.legs[0]); var g=r.geometry.coordinates; co=co.concat(k?g.slice(1):g); } return {routes:[{distance:dist,duration:dur,geometry:{type:'LineString',coordinates:co},legs:legs}]}; }).catch(function(){ return null; }); }catch(e){ return Promise.resolve(null); } }
    function fresh(){ return tryNet(0).then(function(j){ cput(j); return j; }); }
    if(first) return cget().then(function(c){ return c||stitch().then(function(sj){ return sj||fresh(); }); });
    return fresh().catch(function(){ return cget().then(function(c){ if(c) return c; return stitch().then(function(sj){ if(sj) return sj; throw new Error('x'); }); }); });
  }
  /* v36.100 (Mod): the map tiles along the route are saved on the phone so the map works with no signal */
  function tilePre(co,sig,tries){ try{ if(!window.caches||!map||!co||co.length<2) return; var hh=0; for(var q=0;q<sig.length;q++) hh=(hh*31+sig.charCodeAt(q))|0; var nk='ctt-tiles-'+hh; try{ if(localStorage.getItem(nk)) return; }catch(e){}
    var cn=navigator.connection; if(cn&&(cn.saveData||/2g/.test(cn.effectiveType||''))) return;
    var src=map.getSource('openmaptiles'), tpl=src&&src.tiles&&src.tiles[0]; if(!tpl){ if(tries<10) setTimeout(function(){ tilePre(co,sig,tries+1); },3000); return; }
    var set={},list=[]; function add(z,x,y){ var n=1<<z; if(x<0||y<0||x>=n||y>=n) return; var u=tpl.replace('{z}',z).replace('{x}',x).replace('{y}',y); if(!set[u]){ set[u]=1; list.push(u); } }
    function tx(lng,z){ return Math.floor((lng+180)/360*(1<<z)); } function ty(lat,z){ var r=lat*Math.PI/180; return Math.floor((1-Math.log(Math.tan(r)+1/Math.cos(r))/Math.PI)/2*(1<<z)); }
    var pts=[]; for(var i=0;i<co.length;i++){ pts.push(co[i]); if(i+1<co.length){ var dx=(co[i+1][0]-co[i][0])*91000,dy=(co[i+1][1]-co[i][1])*111000,L=Math.hypot(dx,dy); for(var m=1;m<Math.floor(L/600);m++) pts.push([co[i][0]+(co[i+1][0]-co[i][0])*m*600/L,co[i][1]+(co[i+1][1]-co[i][1])*m*600/L]); } }
    [10,11,12,13,14].forEach(function(z){ var r=z>=13?1:0; pts.forEach(function(p){ var x=tx(p[0],z),y=ty(p[1],z); for(var a=-r;a<=r;a++) for(var b=-r;b<=r;b++) add(z,x+a,y+b); }); });
    list=list.slice(0,1000); caches.open('ctt-v3-ofm').then(function(c){ var at=0,fin=0; function next(){ if(map&&!map.loaded()){ setTimeout(next,1500); return; } if(at>=list.length){ if(++fin===2){ try{ localStorage.setItem(nk,'1'); }catch(e){} } return; } var u=list[at++]; c.match(u,{ignoreVary:true}).then(function(h){ if(h) return; return fetch(u).then(function(r){ if(r&&r.ok) return c.put(u,r); }); }).catch(function(){}).then(next); } for(var w=0;w<2;w++) next(); });
  }catch(e){} }
  var legKey='',legAt=0,legBusy=false,shownShop=''; function pale(on){ try{ if(!map||!map.getLayer('rc')) return; map.setPaintProperty('rc','line-color',on?'#8fb0ec':'#0b57d0'); map.setPaintProperty('rc','line-opacity',on?.85:.55); map.setPaintProperty('rl','line-color',on?'#aac6f8':'#4285f4'); }catch(e){} } /* v36.89 (Mod): once driving, the loop is pale blue and only the leg to the next stop is bright, so the overlap at the start and end of a loop is clear */
  function leg(lng,lat){
    var T=window.cttFollowTarget&&window.cttFollowTarget(); if(!T||!map||legBusy) return;
    var k=T.name; if(k===legKey&&Date.now()-legAt<20000) return; legBusy=true; var lbT=setTimeout(function(){ legBusy=false; },22000); /* a stalled request can no longer leave the next stop without a road */
    var pre=legPre[k]; if(k!==legKey&&pre&&!pre.used&&pre.from===lastLeg&&Date.now()-pre.t<1800000){ pre.used=1; clearTimeout(lbT); legBusy=false; legApply(pre.j,k,true); return; } /* the road to this stop was fetched while you were still driving the last one: no wait */
    routeGet(lng+','+lat+';'+T.lng+','+T.lat,lng.toFixed(3)+','+lat.toFixed(3)+';'+T.lng+','+T.lat,false).then(function(j){
      clearTimeout(lbT); legBusy=false; var T2=window.cttFollowTarget&&window.cttFollowTarget(); if(T2&&T2.name===k) legApply(j,k,false);
    }).catch(function(){ clearTimeout(lbT); legBusy=false; });
  }
  var legPre={},lastLeg='',preTm=0;
  function legPrefetch(T){ try{ clearTimeout(preTm); preTm=setTimeout(function(){ var nx=(window.cttFollowAfter&&window.cttFollowAfter())||[],from=T,i=0; (function go(){ var n=nx[i++]; if(!n) return; var ex=legPre[n.name]; if(ex&&ex.from===from.name){ from=n; go(); return; } var f=from; routeGet(f.lng+','+f.lat+';'+n.lng+','+n.lat,'pre:'+f.lng+','+f.lat+';'+n.lng+','+n.lat,false).then(function(j){ legPre[n.name]={j:j,from:f.name,t:Date.now()}; from=n; setTimeout(go,800); }).catch(function(){}); })(); },1500); }catch(e){} }
  function legApply(j,k,early){ var T=window.cttFollowTarget&&window.cttFollowTarget();
      var r=j.routes&&j.routes[0]; if(!r) return; legKey=k; lastLeg=k; legAt=early?Date.now()-14000:Date.now(); if(T&&T.name===k) legPrefetch(T);
       if(k!==shownShop){ shownShop=k; var em=bar.querySelector('em'); if(em){ em.textContent=String(k).replace(/ \([^)]*\)$/,''); em.classList.add('on'); clearTimeout(em._t); em._t=setTimeout(function(){ em.classList.remove('on'); },3000); } } /* v36.74 (Mod): the shop we are headed to shows in the banner for 3 seconds */
      legCoords=r.geometry.coordinates; legDur=r.duration; legDist=r.distance; steps=[]; r.legs.forEach(function(l){l.steps.forEach(function(s){steps.push(s)})});
      var d={type:'Feature',geometry:r.geometry};
      if(!map.isStyleLoaded()){ legKey=''; return; }
      if(map.getSource('leg')) map.getSource('leg').setData(d); else { map.addSource('leg',{type:'geojson',data:d});
        map.addLayer({id:'legc',type:'line',source:'leg',layout:{'line-cap':'round','line-join':'round'},paint:{'line-color':'#0b57d0','line-width':['interpolate',['linear'],['zoom'],10,6,16,13]}});
        map.addLayer({id:'legl',type:'line',source:'leg',layout:{'line-cap':'round','line-join':'round'},paint:{'line-color':'#4285f4','line-width':['interpolate',['linear'],['zoom'],10,4,16,9]}}); } pale(true);
  }
  function aheadHd(lng,lat){ if(legCoords&&legCoords.length>1){ var kx=Math.cos(lat*Math.PI/180)*111320,ky=110540; for(var i=0;i<legCoords.length;i++){ var dx=(legCoords[i][0]-lng)*kx,dy=(legCoords[i][1]-lat)*ky; if(Math.hypot(dx,dy)>25) return (Math.atan2(dx,dy)*180/Math.PI+360)%360; } } return lastHd||0; }
  function snap(lng,lat){ if(!legCoords||legCoords.length<2) return null; var kx=Math.cos(lat*Math.PI/180)*111320, ky=110540, best=1e9, out=null;
    for(var i=0;i+1<legCoords.length;i++){ var a=legCoords[i],b=legCoords[i+1], ax=(a[0]-lng)*kx, ay=(a[1]-lat)*ky, bx=(b[0]-lng)*kx, by=(b[1]-lat)*ky, dx=bx-ax, dy=by-ay, L=dx*dx+dy*dy, t=L?Math.max(0,Math.min(1,-(ax*dx+ay*dy)/L)):0, px=ax+t*dx, py=ay+t*dy, d=Math.hypot(px,py);
      if(d<best){ best=d; out={lng:lng+px/kx,lat:lat+py/ky,d:d,hd:(Math.atan2(dx,dy)*180/Math.PI+360)%360}; } }
    return out&&out.d<45?out:null; }
  var tstEl=null,tstTm=0;
  /* v36.169 (Mod): Full Screen opens with three bouncing dots for about five seconds so it is clear something is loading */
  window.cttDots=dots; function dotsOff(){ try{ var d=document.getElementById('ctt-dots'); if(!d) return; d.style.opacity='0'; setTimeout(function(){ if(d.parentNode) d.remove(); },450); }catch(e){} }
  window.cttDotsOff=dotsOff;
  function dots(host,persist){ try{ if(!document.getElementById('ctt-dots-css')){ var st=document.createElement('style'); st.id='ctt-dots-css'; st.textContent='@keyframes cttdot{0%,60%,100%{transform:translateY(0);opacity:.45}30%{transform:translateY(-7px);opacity:1}}#ctt-dots{position:absolute;left:50%;top:10%;transform:translateX(-50%);z-index:1500;display:flex;gap:7px;padding:14px 18px;border-radius:999px;background:rgba(32,33,36,.92);pointer-events:none;transition:opacity .4s}#ctt-dots i{width:9px;height:9px;border-radius:50%;background:#fff;display:block;animation:cttdot 1.1s infinite ease-in-out}#ctt-dots i:nth-child(2){animation-delay:.16s}#ctt-dots i:nth-child(3){animation-delay:.32s}'; document.head.appendChild(st); }
    var old=document.getElementById('ctt-dots'); if(old) old.remove(); var d=document.createElement('div'); d.id='ctt-dots'; d.setAttribute('aria-hidden','true'); d.innerHTML='<i></i><i></i><i></i>'; (host||navEl).appendChild(d); setTimeout(function(){ if(d.parentNode) dotsOff(); },persist?30000:5000); }catch(e){} }
  function say(t){ try{ if(!tstEl){ tstEl=document.createElement('div'); tstEl.style.cssText='position:absolute;left:50%;top:84px;transform:translateX(-50%);z-index:9;max-width:88%;padding:10px 16px;border-radius:999px;background:rgba(32,33,36,.92);color:#fff;font:600 15px/1.2 system-ui,sans-serif;text-align:center;pointer-events:none;transition:opacity .4s;opacity:0'; navEl.appendChild(tstEl); } tstEl.textContent=t; tstEl.style.opacity='1'; clearTimeout(tstTm); tstTm=setTimeout(function(){ tstEl.style.opacity='0'; },3200); }catch(e){} }
  function nextNm(){ var n=window.cttFollowTarget&&window.cttFollowTarget(); return n&&n.name?String(n.name).replace(/ \([^)]*\)$/,''):''; } /* v36.169 (Mod): casual pop-ups for what happens by itself */
  var arrHold=0,arrT=0,arrDone='',arrTm=0,arrFin=null;
  function arrive(lng,lat,spdv){ try{ var T=window.cttFollowTarget&&window.cttFollowTarget(); if(!T||T.errand&&0) return; var d=Math.hypot((T.lng-lng)*Math.cos(lat*Math.PI/180)*111320,(T.lat-lat)*110540);
      if(window.cttHold90&&arrFin&&arrDone===T.name&&d>90){ arrFin(); return; }
      if(d<=18.3&&spdv!=null&&spdv*2.23694<=1&&arrDone!==T.name){ if(!arrT) arrT=Date.now(); else if(Date.now()-arrT>(window.cttHold90?20000:2000)){ arrDone=T.name; arrT=0; arrHold=Date.now()+(window.cttHold90?90000:6000); var nm=String(T.name).replace(/ \([^)]*\)$/,''); bar.style.display='flex'; bar.firstChild.textContent='\u2691'; bar.children[1].firstChild.textContent='Arrived'; bar.children[1].lastChild.textContent=nm+((window.cttArriveHours&&window.cttArriveHours(T.name))?' \u00B7 '+window.cttArriveHours(T.name):''); var sk=bar.querySelector('.ctt-navskip'); if(!sk){ sk=document.createElement('button'); sk.type='button'; sk.className='ctt-navskip'; sk.textContent='Skip'; sk.style.cssText='pointer-events:auto;flex:none;font-weight:700;font-size:16px;line-height:1;padding:10px 16px;border-radius:999px;border:2px solid #fff;background:transparent;color:#fff'; bar.appendChild(sk); } sk.style.display='block'; sk.onclick=function(e){ e.stopPropagation(); clearTimeout(arrTm); arrHold=0; sk.style.display='none'; var sn0=nm; if(window.cttSkip) window.cttSkip(); legKey=''; legAt=0; setTimeout(function(){ var x=nextNm(); say('No worries, skipping '+sn0+(x?'. We\'re ready to move to '+x+' when you are.':'.')); },700); }; clearTimeout(arrTm); arrFin=function(){ clearTimeout(arrTm); arrFin=null; arrHold=0; sk.style.display='none'; if(window.cttArrive) window.cttArrive(); legKey=''; legAt=0; setTimeout(function(){ var x=nextNm(); say(x?'Checked in, have fun! We\'re ready to move to '+x+' when you are.':'Checked in, have fun! That\'s the last stop.'); },700); }; arrTm=setTimeout(arrFin,window.cttHold90?90000:6000); } } else if(d>18.3||spdv==null||spdv*2.23694>1) arrT=0; }catch(e){} } /* v36.96 (Mod): within 60 feet and stopped: Arrived, shop name and hours, then the next leg starts */
  var holdHd=null; function setPos(lng,lat,hd,spdv){ arrive(lng,lat,spdv); var sn=snap(lng,lat); if(legCoords&&!sn){ if(!offT) offT=Date.now(); else if(Date.now()-offT>5000&&Date.now()-rerT>10000){ legAt=0; rerT=Date.now(); offT=0; } } else offT=0; leg(lng,lat); if(sn){ lng=sn.lng; lat=sn.lat; if(hd==null||isNaN(hd)||(spdv!=null&&spdv<1)) hd=sn.hd; else { var df=Math.abs(((hd-sn.hd+540)%360)-180); if(df>60) hd=sn.hd; } }
    var ci=null; /* v35.9 (Mod): custom emoji scrapped for now, red arrow only (was: window.cttCustomIcon&&window.cttCustomIcon()) */ if(me&&me._ci!==ci){ me.remove(); me=null; }
    if(!me){var w=document.createElement('div');
      var core=ci?'<div style="position:absolute;left:12px;top:12px;width:40px;height:40px;border-radius:50%;background:#fff;border:3px solid #d93025;display:flex;align-items:center;justify-content:center;font-size:24px;line-height:1;box-shadow:0 1px 4px rgba(0,0,0,.45)">'+ci+'</div>':'';
      w.innerHTML='<div style="position:relative;width:64px;height:64px"><svg width="64" height="64" viewBox="0 0 64 64" style="position:absolute;inset:0"><circle cx="32" cy="32" r="30" fill="#d93025" fill-opacity=".16"/>'+(ci?'<path d="M32 0 L52 17 L12 17 Z" fill="#d93025" stroke="#fff" stroke-width="2" stroke-linejoin="round"/>':'<path d="M32 6 L48 54 L32 44 L16 54 Z" fill="#d93025" stroke="#fff" stroke-width="3.5" stroke-linejoin="round"/>')+'</svg>'+core+'</div>';
      me=new maplibregl.Marker({element:w.firstChild,rotationAlignment:'map',pitchAlignment:'map'}).setLngLat([lng,lat]).addTo(map); me._ci=ci;}
    var hd2=((hd!=null&&!isNaN(hd))&&!(spdv==null||spdv<1.5))?hd:aheadHd(lng,lat); if(hd2!=null) hd=hd2; if(spdv!=null&&spdv>=2.2&&hd2!=null) holdHd=hd2; else if(holdHd!=null){ hd2=holdHd; hd=holdHd; } /* stopped at a light or a shop: keep the last driving direction so the map and arrow never spin around */ /* v36.49: standing still or no heading: point down the road to the next stop */ /* v36.47 (Mod): always the view from behind, pointed down the road */
    me.setLngLat([lng,lat]); if(hd!=null&&!isNaN(hd)) me.setRotation(hd);
    if(nav&&camFirst&&(Date.now()-navStart<2800||(!legCoords&&Date.now()-navStart<3000)||((window.cttBgProgress?window.cttBgProgress():1)<0.6&&Date.now()-navStart<20000))){ /* v36.169 (Mod): hold the zoom (and the loading dots) until the background download is at least 60% done, 20 s at most */ /* v36.50: wait for the road ahead, so the zoom and the turn behind you are ONE move */ }
    else if(nav){ if(camFirst){ camFirst=false; dotsOff(); camHold=Date.now()+3700; map.flyTo({center:[lng,lat],bearing:hd2,pitch:45,zoom:17,duration:3600,curve:1.6,essential:true}); } /* v36.44 (Mod): a smooth swoop from the wide view down into the 45 degree drive view */
      else if(Date.now()>camHold&&Date.now()>freeUntil) { var cb=map.getBearing(),df=((hd2-cb+540)%360)-180; if(Math.abs(df)>14) camBr=hd2; else if(camBr==null) camBr=cb; map.easeTo({center:[lng,lat],bearing:camBr,duration:900,easing:function(t){return t;},essential:true}); } } /* v36.71 (Mod): following only moves the center (and turns at real corners); it no longer resets your zoom and tilt every second */
    var best=-1,bd=1e9; steps.forEach(function(s,i){var p=s.maneuver.location,d=Math.hypot((p[0]-lng)*91,(p[1]-lat)*111); if(i>0&&d<bd&&d>0.03){bd=d;best=i;}});
    lastPos=[lng,lat]; if(hd!=null&&!isNaN(hd)) lastHd=hd;
    if(best>-1){ var st=steps[best],mm=st.maneuver||{},md=mm.modifier||'',ty=mm.type;
      var ar=ty==='arrive'?'\u2691':/uturn/.test(md)?'\u21B6':/sharp left/.test(md)?'\u2196':/sharp right/.test(md)?'\u2197':/slight left/.test(md)?'\u2196':/slight right/.test(md)?'\u2197':/left/.test(md)?'\u2190':/right/.test(md)?'\u2192':'\u2191';
      if(Date.now()>arrHold){ bar.style.display='flex'; bar.firstChild.textContent=ar; bar.children[1].firstChild.textContent=dist(bd*1000); bar.children[1].lastChild.textContent=txt(st).replace(/^Turn (left|right) onto /,'').replace(/^(Head|Continue)[^]*? on /,'').replace(/^Turn /,''); }
      var rem=bd*1000; for(var q=best;q<steps.length;q++) rem+=steps[q].distance||0;
      var mins=legDist?Math.max(1,Math.round(legDur/60*Math.min(1,rem/legDist))):0, eta=new Date(Date.now()+mins*60000), hh=eta.getHours()%12||12, mi=('0'+eta.getMinutes()).slice(-2);
      info.style.display='flex'; go.style.display='none'; var ib=info.firstChild; ib.firstChild.textContent=mins+' min'; ib.lastChild.textContent=dist(rem)+' \u00B7 '+hh+':'+mi+(eta.getHours()>=12?' PM':' AM'); rc.style.display='block'; }
    if(spdv!=null){ spd.style.display='flex'; spd.firstChild.textContent=Math.round(spdv*2.23694); }
  }
  function stop(){ clearInterval(wdT); dotsOff(); arrDone=''; arrT=0; window.cttNavOn=false; if(navEl.classList.contains('ctt-navfull')) fs.onclick(); nav=false;legKey='';shownShop='';pale(false);reBtn.style.display='none';freeUntil=0;pill.style.display='';bar.style.display='none';info.style.display='none';spd.style.display='none';rc.style.display='none';go.style.display='';go.textContent='Start';if(watch!=null){navigator.geolocation.clearWatch(watch);watch=null;} if(map) map.easeTo({pitch:0,bearing:0,duration:500});}
  info.lastChild.onclick=function(){ go.onclick(); };
  /* v36.81 (Mod): like Google: touching the map stops the follow camera until you tap Re-center (or double tap) */
 /* v36.58 (Mod): 5 s of no touching goes back to the travel view */
  function recenter(){ freeUntil=0; reBtn.style.display='none'; camBr=null; if(nav){ camFirst=false; camHold=0; } if(lastPos&&map) map.easeTo({center:lastPos,bearing:lastHd||0,pitch:45,zoom:17,duration:500}); }
  rc.onclick=function(){ var f=loopEl.querySelector('.ctt-full-toggle'); if(f) f.click(); }; /* v36.29 (Mod): the circle is the full-screen button (exits); double tap recenters */
  go.onclick=function(){ if(nav){stop();return;} if(!navigator.geolocation||!map) return; nav=true; dots(navEl,1); window.cttNavOn=true; camFirst=true; navStart=Date.now(); if(map._cttYou){ map._cttYou.remove(); map._cttYou=null; }pill.style.display='none';go.textContent='Stop';
    okFix=null; rejN=0; lastGot=Date.now(); startWatch(); };
  /* v36.169 (Mod): holding your place while driving. Poor or jumpy fixes (weak GPS, cell-tower guesses) no longer move the pin or the nearest shop; a stalled iPhone location watch restarts itself. */
  var okFix=null,rejN=0,lastGot=0,wdT=0;
  function goodFix(p){ var c=p.coords,acc=c.accuracy==null?30:c.accuracy,now=Date.now(); if(!okFix) return acc<=250||now-lastGot>6000;
    var dt=Math.max(0.5,(now-okFix.t)/1000),d=Math.hypot((c.longitude-okFix.lng)*Math.cos(c.latitude*Math.PI/180)*111320,(c.latitude-okFix.lat)*110540);
    if(acc>120&&dt<8) return false; /* vague fix while we have a recent good one */
    if(d>Math.max(80,70*dt)&&acc>25&&rejN<3){ rejN++; return false; } /* an impossible jump: ignore it, unless it keeps happening */
    return true; }
  function onFix(p){ lastGot=Date.now(); if(!goodFix(p)) return; rejN=0; okFix={lng:p.coords.longitude,lat:p.coords.latitude,t:Date.now()};
    setPos(p.coords.longitude,p.coords.latitude,p.coords.heading,p.coords.speed);
    try{ if(window.cttFollowFix&&Date.now()-(onFix._t||0)>2000){ onFix._t=Date.now(); window.cttFollowFix(p.coords.latitude,p.coords.longitude); } }catch(e){} }
  function startWatch(){ if(watch!=null){ try{navigator.geolocation.clearWatch(watch);}catch(e){} watch=null; }
    watch=navigator.geolocation.watchPosition(onFix,function(err){ if(err&&err.code===1&&nav){ } },{enableHighAccuracy:true,maximumAge:0,timeout:30000});
    clearInterval(wdT); wdT=setInterval(function(){ if(!nav){ clearInterval(wdT); return; } if(Date.now()-lastGot>12000){ lastGot=Date.now(); startWatch(); } },4000); }
  document.addEventListener('visibilitychange',function(){ if(nav&&!document.hidden&&Date.now()-lastGot>5000) startWatch(); });
  
  pill.onclick=function(e){ var v=e.target.getAttribute&&e.target.getAttribute('data-v'); if(!v) return;
    [].forEach.call(pill.children,function(b){var me=b.getAttribute('data-v')===v;b.className=me?'on':'';b.style.display=me?'none':'';});
    col.classList.toggle('ctt-nav-view',v==='nav');
    if(v==='loop'){ stop(); navEl.style.display='none'; return; }
    navEl.style.display='block'; size();
    load().then(function(){ build(); if(map) map.resize(); var n=0,iv=setInterval(function(){ if(navEl.style.display==='none'||++n>80){ clearInterval(iv); return; } size(); build(); if(map) map.resize(); },1500); }); };
  function setView(v){ var b=pill.querySelector('[data-v='+v+']'); if(b) pill.onclick({target:b}); }
  window.addEventListener('ctt-follow',function(e){ /* v36.14 (Mod): the small map stays the loop; Navigate only lives in full screen */
    var open=navEl.parentNode===loopEl&&navEl.style.display==='block';
    if(e.detail&&e.detail.on){ if(open&&map&&!nav) go.onclick(); } else if(nav) stop();
  });

  window.addEventListener('resize',function(){ if(navEl.style.display!=='none'){size(); if(map) map.resize();} });

  /* v35.2 (Mod): sideways phones never show the Loop: whenever the map goes full screen there, it is the Navigate view */
  var xb=document.createElement('button'); xb.type='button'; xb.id='ctt-navx'; xb.innerHTML='&#10005; Close'; navEl.appendChild(xb);
  xb.onclick=function(){ var f=loopEl.querySelector('.ctt-full-toggle'); if(f) f.click(); };
  function openFull(){ loopEl.appendChild(navEl); navEl.style.cssText='position:absolute;top:0;left:0;right:0;bottom:0;z-index:5000;display:block;'; load().then(function(){ build(); if(map){ map.resize(); try{ if(map._cttYou){ map._cttYou.remove(); map._cttYou=null; } var Y=window.cttYou; if(Y&&!nav){ var ye=document.createElement('div'); ye.id='ctt-navyou'; ye.textContent=Y.glyph; map._cttYou=new maplibregl.Marker({element:ye}).setLngLat([Y.lng,Y.lat]).addTo(map); } }catch(e){} try{ var R1=window.cttNavRoute, wb=new maplibregl.LngLatBounds(); R1.points.forEach(function(q){wb.extend([q.lng,q.lat])}); map.setPitch(0); map.setBearing(0); map.fitBounds(wb,{padding:40,duration:0}); }catch(e){} } var t=0,iv=setInterval(function(){ if(map&&map.isStyleLoaded()||++t>40){ clearInterval(iv); if(map){ map.resize(); var t0=Date.now(),rAt=0,wv=setInterval(function(){ var el=Date.now()-t0; if(routeFull&&!rAt) rAt=Date.now(); if((rAt&&Date.now()-rAt>=((rAt-t0)>4000?500:2500))||el>25000){ /* v36.51 (Mod): slow load: the whole-route view only holds half a second */ clearInterval(wv); if(!nav&&navEl.style.display==='block') go.onclick(); } },250); /* v36.41 (Mod): stay on the wide view until the whole blue route has loaded (and at least 3 seconds), then drive mode; v36.45: 2.5 seconds after the whole blue route is drawn */ } } },250); }); }
  function closeFull(){ stop(); navEl.style.cssText='display:none'; col.appendChild(navEl); }
  function sync(){ if(loopEl.classList.contains('ctt-map-full')||land()){ if(navEl.parentNode!==loopEl) openFull(); /* v36.83 (Mod): already open: other class changes on the map never send you back to the wide view; v36.87 (Mod): sideways phones show a mini Navigate view */ } else if(navEl.parentNode===loopEl) closeFull(); } /* v36.32 (Mod): sideways phones keep the home-page map look; Navigate is for portrait full screen */
  if(LS.addEventListener) LS.addEventListener('change',sync);
  new MutationObserver(sync).observe(loopEl,{attributes:true,attributeFilter:['class']});
})();

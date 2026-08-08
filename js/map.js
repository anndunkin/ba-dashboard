// MapLibre GL map of balancing authorities.
(function () {
  window.BA = window.BA || {};
  let map = null;

  function loadScale(peakLoadMW) {
    if (!peakLoadMW) return 5;
    // sqrt scale so area ~ proportional to load
    const scaled = Math.sqrt(peakLoadMW) * 0.9;
    return Math.max(5, Math.min(38, scaled));
  }

  function buildFeatureCollection(rows) {
    return {
      type: 'FeatureCollection',
      features: rows.map((d) => ({
        type: 'Feature',
        geometry: { type: 'Point', coordinates: [d.lon, d.lat] },
        properties: {
          id: d.id,
          name: d.name,
          fullName: d.fullName,
          category: d.category,
          region: d.region,
          peakLoadMW: d.peakLoadMW,
          marketType: d.marketType,
          marketTypeShort: d.marketTypeShort,
          nercRegion: d.nercRegion,
          radius: loadScale(d.peakLoadMW),
          color: BA.categoryHex(d.category, BA.isDarkMode()),
        },
      })),
    };
  }

  BA.initMap = function (rows) {
    map = new maplibregl.Map({
      container: 'map',
      style: BA.isDarkMode()
        ? 'https://tiles.openfreemap.org/styles/dark'
        : 'https://tiles.openfreemap.org/styles/positron',
      center: [-96, 39],
      zoom: 3.2,
      minZoom: 2.4,
      maxZoom: 8,
      attributionControl: { compact: true },
    });

    map.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'top-right');

    function hideMapLoader() {
      const loader = document.getElementById('mapLoading');
      if (loader) loader.classList.add('is-hidden');
    }
    map.once('idle', hideMapLoader);
    // Fallback in case 'idle' never fires (e.g. a genuine load error) — long enough
    // to not mask a slow-but-succeeding tile fetch on a cold CDN cache.
    setTimeout(hideMapLoader, 25000);

    map.on('load', () => {
      map.addSource('bas', { type: 'geojson', data: buildFeatureCollection(rows) });

      map.addLayer({
        id: 'ba-halo',
        type: 'circle',
        source: 'bas',
        paint: {
          'circle-radius': ['+', ['get', 'radius'], 4],
          'circle-color': ['get', 'color'],
          'circle-opacity': 0.14,
        },
      });

      map.addLayer({
        id: 'ba-points',
        type: 'circle',
        source: 'bas',
        paint: {
          'circle-radius': ['get', 'radius'],
          'circle-color': ['get', 'color'],
          'circle-opacity': 0.8,
          'circle-stroke-width': 1.5,
          'circle-stroke-color': BA.isDarkMode() ? '#12171d' : '#ffffff',
        },
      });

      let popup = null;
      map.on('mouseenter', 'ba-points', (e) => {
        map.getCanvas().style.cursor = 'pointer';
        const f = e.features[0];
        const p = f.properties;
        popup = new maplibregl.Popup({ closeButton: false, offset: 12 })
          .setLngLat(f.geometry.coordinates)
          .setHTML(`
            <div class="popup-title">${p.name}</div>
            <div class="popup-row"><span>Category</span><span>${p.category}</span></div>
            <div class="popup-row"><span>Peak load</span><span>${p.peakLoadMW ? Number(p.peakLoadMW).toLocaleString('en-US') + ' MW' : 'n.a. (gen-only)'}</span></div>
            <div class="popup-row"><span>Market</span><span>${p.marketType}</span></div>
            <div class="popup-row"><span>NERC region</span><span>${p.nercRegion}</span></div>
            <div class="popup-row"><span>Area</span><span style="max-width:160px;text-align:right;font-family:var(--font-body);font-weight:400;">${p.region}</span></div>
          `)
          .addTo(map);
      });
      map.on('mouseleave', 'ba-points', () => {
        map.getCanvas().style.cursor = '';
        if (popup) { popup.remove(); popup = null; }
      });

      BA._mapReady = true;
      BA._pendingFilter && BA.updateMap(BA._pendingFilter);
    });

    BA._map = map;
  };

  BA.updateMap = function (rows) {
    if (!BA._map) return;
    if (!BA._mapReady) { BA._pendingFilter = rows; return; }
    const src = BA._map.getSource('bas');
    if (src) src.setData(buildFeatureCollection(rows));
  };

  BA.rebuildMapStyle = function (rows) {
    if (!BA._map) return;
    BA._map.setStyle(BA.isDarkMode() ? 'https://tiles.openfreemap.org/styles/dark' : 'https://tiles.openfreemap.org/styles/positron');
    BA._map.once('styledata', () => {
      if (!BA._map.getSource('bas')) {
        BA._map.addSource('bas', { type: 'geojson', data: buildFeatureCollection(rows) });
        BA._map.addLayer({
          id: 'ba-halo', type: 'circle', source: 'bas',
          paint: { 'circle-radius': ['+', ['get', 'radius'], 4], 'circle-color': ['get', 'color'], 'circle-opacity': 0.14 },
        });
        BA._map.addLayer({
          id: 'ba-points', type: 'circle', source: 'bas',
          paint: {
            'circle-radius': ['get', 'radius'], 'circle-color': ['get', 'color'], 'circle-opacity': 0.8,
            'circle-stroke-width': 1.5, 'circle-stroke-color': BA.isDarkMode() ? '#12171d' : '#ffffff',
          },
        });
      }
    });
  };
})();

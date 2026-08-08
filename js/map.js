// MapLibre GL map of balancing authorities — rendered as approximate
// territory outlines. The polygons come from a precomputed geographic
// Voronoi tessellation (one cell per BA's representative point, clipped to
// the contiguous US) stored in data/ba_territories.json. They are NOT
// official service-territory boundaries — see the Methodology modal.
(function () {
  window.BA = window.BA || {};
  let map = null;
  let territoryFC = null; // { id -> feature } base geometry, colored per row at render time
  let rowsById = {};

  function propsFor(d) {
    return {
      id: d.id,
      name: d.name,
      fullName: d.fullName,
      category: d.category,
      region: d.region,
      peakLoadMW: d.peakLoadMW,
      marketType: d.marketType,
      marketTypeShort: d.marketTypeShort,
      nercRegion: d.nercRegion,
      color: BA.categoryHex(d.category, BA.isDarkMode()),
    };
  }

  function coloredFeatureCollection(rows) {
    const features = [];
    rows.forEach((row) => {
      const base = territoryFC && territoryFC.byId[row.id];
      if (!base) return;
      features.push({
        type: 'Feature',
        geometry: base.geometry,
        properties: propsFor(row),
      });
    });
    return { type: 'FeatureCollection', features };
  }

  function loadTerritoryGeometry() {
    return fetch('data/ba_territories.json')
      .then((r) => r.json())
      .then((fc) => {
        const byId = {};
        fc.features.forEach((f) => { byId[f.properties.id] = f; });
        return { fc, byId };
      });
  }

  function addLayers(rows) {
    map.addSource('bas', { type: 'geojson', data: coloredFeatureCollection(rows) });

    map.addLayer({
      id: 'ba-fill',
      type: 'fill',
      source: 'bas',
      paint: {
        'fill-color': ['get', 'color'],
        'fill-opacity': 0.45,
      },
    });

    map.addLayer({
      id: 'ba-outline',
      type: 'line',
      source: 'bas',
      paint: {
        'line-color': ['get', 'color'],
        'line-width': 1.4,
        'line-opacity': 0.9,
      },
    });

    map.addLayer({
      id: 'ba-outline-hover',
      type: 'line',
      source: 'bas',
      paint: {
        'line-color': BA.isDarkMode() ? '#ffffff' : '#12171d',
        'line-width': 2.5,
      },
      filter: ['==', ['get', 'id'], ''],
    });

    let hoveredId = null;
    map.on('mousemove', 'ba-fill', (e) => {
      map.getCanvas().style.cursor = 'pointer';
      const f = e.features[0];
      if (hoveredId === f.properties.id) return;
      hoveredId = f.properties.id;
      map.setFilter('ba-outline-hover', ['==', ['get', 'id'], hoveredId]);
      showPopup(f, e.lngLat);
    });
    map.on('mouseleave', 'ba-fill', () => {
      map.getCanvas().style.cursor = '';
      hoveredId = null;
      map.setFilter('ba-outline-hover', ['==', ['get', 'id'], '']);
      hidePopup();
    });
  }

  BA.initMap = function (rows) {
    rowsById = {};
    rows.forEach((r) => { rowsById[r.id] = r; });

    map = new maplibregl.Map({
      container: 'map',
      style: BA.isDarkMode()
        ? 'https://basemaps.cartocdn.com/gl/dark-matter-gl-style/style.json'
        : 'https://basemaps.cartocdn.com/gl/positron-gl-style/style.json',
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
    // Fallback in case 'idle' never fires (e.g. a genuine load error).
    setTimeout(hideMapLoader, 10000);

    Promise.all([
      new Promise((resolve) => map.on('load', resolve)),
      loadTerritoryGeometry(),
    ]).then(([, geom]) => {
      territoryFC = geom;
      addLayers(rows);
      BA._mapReady = true;
      BA._pendingFilter && BA.updateMap(BA._pendingFilter);
    }).catch((err) => {
      console.error('Failed to load BA territory geometry', err);
      hideMapLoader();
    });

    BA._map = map;
  };

  let popup = null;
  function showPopup(f, lngLat) {
    const p = f.properties;
    if (!popup) popup = new maplibregl.Popup({ closeButton: false, offset: 8 });
    popup
      .setLngLat(lngLat)
      .setHTML(`
        <div class="popup-title">${p.name}</div>
        <div class="popup-row"><span>Category</span><span>${p.category}</span></div>
        <div class="popup-row"><span>Peak load</span><span>${p.peakLoadMW ? Number(p.peakLoadMW).toLocaleString('en-US') + ' MW' : 'n.a. (gen-only)'}</span></div>
        <div class="popup-row"><span>Market</span><span>${p.marketType}</span></div>
        <div class="popup-row"><span>NERC region</span><span>${p.nercRegion}</span></div>
        <div class="popup-row"><span>Area</span><span style="max-width:160px;text-align:right;font-family:var(--font-body);font-weight:400;">${p.region}</span></div>
      `)
      .addTo(map);
  }
  function hidePopup() {
    if (popup) { popup.remove(); }
  }

  BA.updateMap = function (rows) {
    if (!BA._map) return;
    if (!BA._mapReady) { BA._pendingFilter = rows; return; }
    const src = BA._map.getSource('bas');
    if (!src) return;
    src.setData(coloredFeatureCollection(rows));
  };

  BA.rebuildMapStyle = function (rows) {
    if (!BA._map) return;
    BA._map.setStyle(BA.isDarkMode() ? 'https://basemaps.cartocdn.com/gl/dark-matter-gl-style/style.json' : 'https://basemaps.cartocdn.com/gl/positron-gl-style/style.json');
    BA._map.once('styledata', () => {
      if (!BA._map.getSource('bas') && territoryFC) {
        addLayers(rows);
      }
    });
  };
})();

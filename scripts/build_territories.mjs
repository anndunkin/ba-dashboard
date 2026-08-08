// Offline precompute script for data/ba_territories.json.
// Not run at page-load time -- run manually with Node whenever
// balancing_authorities.json changes:
//   npm install @turf/turf topojson-client us-atlas
//   node scripts/build_territories.mjs
//
// Produces approximate (not official-boundary) BA territory outlines for
// the Footprint Map, using a grid-based nearest-weighted-centroid method
// -- see the comment block below for why this replaced a naive Voronoi
// tessellation (which produced continent-spanning sliver artifacts for
// small, tightly-clustered utility BAs).
import * as turf from '@turf/turf';
import * as topojson from 'topojson-client';
import { readFileSync, writeFileSync } from 'fs';
import { createRequire } from 'module';
import { fileURLToPath } from 'url';
import path from 'path';

const require = createRequire(import.meta.url);
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR = path.join(__dirname, '..', 'data');
const rows = JSON.parse(readFileSync(path.join(DATA_DIR, 'balancing_authorities.json'), 'utf-8'));

const nationTopo = require('us-atlas/nation-10m.json');
const nationFC = topojson.feature(nationTopo, nationTopo.objects.nation);
const nation = nationFC.type === 'FeatureCollection' ? nationFC.features[0] : nationFC;

const bboxPoly = turf.bboxPolygon([-125.5, 23.5, -65.5, 50.5]);
let usBoundary;
try {
  usBoundary = turf.intersect(turf.featureCollection([nation, bboxPoly])) || nation;
} catch (e) {
  usBoundary = nation;
}

// --- Grid-based territory assignment, two passes ---
//
// Plain nearest-centroid (Voronoi) is exactly the original bug: a BA whose
// neighbors are all very close by can still be the mathematically "nearest"
// answer far away along a thin wedge, producing continent-spanning slivers
// (e.g. Seattle City Light reaching into Florida).
//
// Pass 1 (guaranteed core): every BA gets an exclusive small disk around its
// own centroid, radius scaled by sqrt(peakLoadMW). This guarantees every BA
// -- no matter how small or how tightly clustered with neighbors -- is
// visibly present on the map at its real location.
//
// Pass 2 (weighted fill): every remaining grid cell (not already claimed by
// a Pass-1 core) is assigned to the BA minimizing
//   distance(cell, centroid_i) - bonus_i
// where bonus_i is the same sqrt(peakLoadMW)-scaled radius. This lets large
// RTOs (MISO, PJM, ERCOT) legitimately claim wide surrounding areas while
// small utilities can still win adjacent gap cells close to home -- but
// because the bonus is a bounded constant, no BA can "reach across the
// country": the weighted score only favors a distant BA if it is truly the
// least-bad option in that empty region, and the core-guarantee from Pass 1
// means every neighbor already holds its own home turf, capping how far
// any single "gap" can stretch before another BA's core is closer.

function radiusKm(peakLoadMW) {
  const mw = peakLoadMW || 300;
  const r = 2.55 * Math.sqrt(mw);
  return Math.max(60, Math.min(850, r));
}

const centroids = rows.map((r) => ({ id: r.id, lon: r.lon, lat: r.lat, radius: radiusKm(r.peakLoadMW) }));
const idxById = new Map(centroids.map((c, i) => [c.id, i]));

function distKm(lon1, lat1, lon2, lat2) {
  const R = 6371;
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLon = (lon2 - lon1) * Math.PI / 180;
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(a)));
}

const [minLon, minLat, maxLon, maxLat] = turf.bbox(usBoundary);
const GRID_DEG = 0.15; // ~16km cells at mid-latitudes -- smooth enough outlines, fast enough to build

const cellsByOwner = new Map();
centroids.forEach((c) => cellsByOwner.set(c.id, []));

let totalCells = 0;
for (let lon = minLon; lon <= maxLon; lon += GRID_DEG) {
  for (let lat = minLat; lat <= maxLat; lat += GRID_DEG) {
    const cx = lon + GRID_DEG / 2;
    const cy = lat + GRID_DEG / 2;
    if (!turf.booleanPointInPolygon([cx, cy], usBoundary)) continue;
    totalCells++;

    // Pass 1: does this cell fall inside anyone's guaranteed core disk?
    // If multiple cores overlap, give it to whichever core-center is closest.
    let coreOwner = null, coreBestDist = Infinity;
    for (const c of centroids) {
      const d = distKm(cx, cy, c.lon, c.lat);
      if (d <= c.radius && d < coreBestDist) { coreBestDist = d; coreOwner = c.id; }
    }
    if (coreOwner) {
      cellsByOwner.get(coreOwner).push([lon, lat]);
      continue;
    }

    // Pass 2: weighted nearest-centroid fill for cells outside every core.
    let bestId = null, bestScore = Infinity;
    for (const c of centroids) {
      const score = distKm(cx, cy, c.lon, c.lat) - c.radius;
      if (score < bestScore) { bestScore = score; bestId = c.id; }
    }
    if (bestId) cellsByOwner.get(bestId).push([lon, lat]);
  }
}
console.log('Total grid cells assigned:', totalCells);

function cellsToFeature(cells) {
  if (cells.length === 0) return null;
  const polys = cells.map(([lon, lat]) =>
    turf.polygon([[
      [lon, lat], [lon + GRID_DEG, lat], [lon + GRID_DEG, lat + GRID_DEG], [lon, lat + GRID_DEG], [lon, lat],
    ]])
  );
  let acc = polys[0];
  for (let i = 1; i < polys.length; i++) {
    try {
      const u = turf.union(turf.featureCollection([acc, polys[i]]));
      if (u && u.geometry) acc = u;
    } catch (e) { /* drop this square rather than fail the whole BA */ }
  }
  try {
    return turf.simplify(acc, { tolerance: 0.02, highQuality: false });
  } catch (e) {
    return acc;
  }
}

const features = [];
let failCount = 0;
for (const row of rows) {
  const cells = cellsByOwner.get(row.id) || [];
  const feat = cellsToFeature(cells);
  if (!feat || !feat.geometry) {
    failCount++;
    console.warn(`No cells assigned to ${row.id} (${row.name})`);
    continue;
  }
  feat.properties = { id: row.id };
  features.push(feat);
}

console.log(`Built ${features.length} territory polygons out of ${rows.length} BAs (${failCount} empty).`);

features.forEach((f) => {
  const bbox = turf.bbox(f);
  const w = bbox[2] - bbox[0];
  const h = bbox[3] - bbox[1];
  if (w > 20 || h > 20) {
    console.warn(`WARNING: ${f.properties.id} still has large bbox W=${w.toFixed(1)} H=${h.toFixed(1)}`);
  }
});

const outFC = { type: 'FeatureCollection', features };
writeFileSync(path.join(DATA_DIR, 'ba_territories.json'), JSON.stringify(outFC));
console.log('Wrote ba_territories.json, size:', JSON.stringify(outFC).length, 'bytes');

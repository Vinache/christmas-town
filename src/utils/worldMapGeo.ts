import { feature } from 'topojson-client';
import type { Topology, GeometryCollection } from 'topojson-specification';
import type { Geometry, Position } from 'geojson';
import landAtlas from 'world-atlas/land-110m.json';
import countriesAtlas from 'world-atlas/countries-110m.json';

// Latitude band from +84°N to -58°S omits empty Antarctica for crisp continental detail
export const LAT_MAX = 84;
export const LAT_MIN = -58;
export const VIEW_W = 360;
export const VIEW_H = LAT_MAX - LAT_MIN; // 142

export function projectCoord(lng: number, lat: number): [number, number] {
  const clampedLat = Math.max(LAT_MIN, Math.min(LAT_MAX, lat));
  return [lng + 180, LAT_MAX - clampedLat];
}

export function unprojectCoord(x: number, y: number): { lat: number; lng: number } {
  const lng = Math.max(-180, Math.min(180, x - 180));
  const lat = Math.max(LAT_MIN, Math.min(LAT_MAX, LAT_MAX - y));
  return {
    lat: Math.round(lat * 100) / 100,
    lng: Math.round(lng * 100) / 100,
  };
}

function ringToSubpath(ring: Position[]): string {
  if (ring.length < 2) return '';
  let d = '';
  let prevLng = ring[0][0];
  let started = false;

  for (let i = 0; i < ring.length; i++) {
    const [lng, lat] = ring[i];
    if (lat < -60 && !started) continue;
    const [x, y] = projectCoord(lng, lat);
    if (!started || Math.abs(lng - prevLng) > 180) {
      d += `M${x.toFixed(1)},${y.toFixed(1)}`;
      started = true;
    } else {
      d += `L${x.toFixed(1)},${y.toFixed(1)}`;
    }
    prevLng = lng;
  }
  return d ? `${d}Z` : '';
}

function geometryToSvgPath(geom: Geometry | null): string {
  if (!geom) return '';
  if (geom.type === 'Polygon') {
    return geom.coordinates.map(ringToSubpath).join('');
  }
  if (geom.type === 'MultiPolygon') {
    return geom.coordinates.map((poly) => poly.map(ringToSubpath).join('')).join('');
  }
  return '';
}

let cachedPaths: { landPath: string; borderPaths: string[] } | null = null;

export function getWorldMapPaths(): { landPath: string; borderPaths: string[] } {
  if (cachedPaths) return cachedPaths;
  const landTopo = landAtlas as unknown as Topology<{ land: GeometryCollection }>;
  const landGeo = feature(landTopo, landTopo.objects.land);
  const landPath = landGeo.features.map((f) => geometryToSvgPath(f.geometry)).join('');

  const countriesTopo = countriesAtlas as unknown as Topology<{ countries: GeometryCollection }>;
  const cGeo = feature(countriesTopo, countriesTopo.objects.countries);
  const borderPaths = cGeo.features
    .map((f) => geometryToSvgPath(f.geometry))
    .filter((d) => d.length > 0);

  cachedPaths = { landPath, borderPaths };
  return cachedPaths;
}

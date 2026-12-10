import { haversineM } from './geo';
import type { LatLng, RouteResult } from './types';

/**
 * Road routing via the public OSRM demo server (OpenStreetMap data).
 * Returns null offline / on any failure; the caller then falls back to
 * direct desert guidance (straight line + bearing).
 */
export async function fetchRoadRoute(
  from: LatLng,
  to: LatLng,
  timeoutMs = 8000,
): Promise<RouteResult | null> {
  const url =
    `https://router.project-osrm.org/route/v1/driving/` +
    `${from.longitude},${from.latitude};${to.longitude},${to.latitude}` +
    `?overview=full&geometries=geojson`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { signal: controller.signal });
    if (!res.ok) return null;
    const json = (await res.json()) as {
      routes?: {
        distance: number;
        duration: number;
        geometry: { coordinates: [number, number][] };
      }[];
    };
    const route = json.routes?.[0];
    if (!route) return null;
    return {
      coordinates: route.geometry.coordinates,
      distanceM: route.distance,
      durationS: route.duration,
      isRoadRoute: true,
    };
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

/** Direct guidance used offline and off-road in the desert. */
export function directRoute(from: LatLng, to: LatLng): RouteResult {
  const distanceM = haversineM(from, to);
  return {
    coordinates: [
      [from.longitude, from.latitude],
      [to.longitude, to.latitude],
    ],
    distanceM,
    // rough desert-driving estimate at ~35 km/h average
    durationS: distanceM / (35_000 / 3600),
    isRoadRoute: false,
  };
}

import type { LatLng } from './types';

const EARTH_RADIUS_M = 6371008.8;
const toRad = (deg: number) => (deg * Math.PI) / 180;
const toDeg = (rad: number) => (rad * 180) / Math.PI;

/** Great-circle distance in metres. */
export function haversineM(a: LatLng, b: LatLng): number {
  const dLat = toRad(b.latitude - a.latitude);
  const dLng = toRad(b.longitude - a.longitude);
  const lat1 = toRad(a.latitude);
  const lat2 = toRad(b.latitude);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2;
  return 2 * EARTH_RADIUS_M * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** Initial bearing from a to b, degrees clockwise from north (0..360). */
export function bearingDeg(a: LatLng, b: LatLng): number {
  const lat1 = toRad(a.latitude);
  const lat2 = toRad(b.latitude);
  const dLng = toRad(b.longitude - a.longitude);
  const y = Math.sin(dLng) * Math.cos(lat2);
  const x =
    Math.cos(lat1) * Math.sin(lat2) -
    Math.sin(lat1) * Math.cos(lat2) * Math.cos(dLng);
  return (toDeg(Math.atan2(y, x)) + 360) % 360;
}

const COMPASS_AR = [
  'شمال',
  'شمال شرق',
  'شرق',
  'جنوب شرق',
  'جنوب',
  'جنوب غرب',
  'غرب',
  'شمال غرب',
] as const;

export function compassAr(bearing: number): string {
  const idx = Math.round((((bearing % 360) + 360) % 360) / 45) % 8;
  return COMPASS_AR[idx];
}

export function formatDistance(m: number): string {
  if (!isFinite(m)) return '—';
  if (m < 1000) return `${Math.round(m)} م`;
  return `${(m / 1000).toFixed(m < 10000 ? 2 : 1)} كم`;
}

export function formatDuration(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds));
  const h = Math.floor(s / 3600);
  const min = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  if (h > 0) return `${h} س ${String(min).padStart(2, '0')} د`;
  if (min > 0) return `${min} د ${String(sec).padStart(2, '0')} ث`;
  return `${sec} ث`;
}

export function formatSpeedKmh(mps: number | null | undefined): string {
  if (mps == null || !isFinite(mps) || mps < 0) return '—';
  return `${Math.round(mps * 3.6)} كم/س`;
}

/**
 * Parse "lat, lng" / "lat lng" coordinate text. Returns null when invalid
 * or out of range.
 */
export function parseCoordinates(text: string): LatLng | null {
  const cleaned = text.trim().replace(/[،;]/g, ',');
  const match = cleaned.match(
    /^(-?\d{1,2}(?:\.\d+)?)\s*[,\s]\s*(-?\d{1,3}(?:\.\d+)?)$/,
  );
  if (!match) return null;
  const latitude = Number(match[1]);
  const longitude = Number(match[2]);
  if (latitude < -90 || latitude > 90) return null;
  if (longitude < -180 || longitude > 180) return null;
  return { latitude, longitude };
}

export function isValidLatLng(p: LatLng): boolean {
  return (
    isFinite(p.latitude) &&
    isFinite(p.longitude) &&
    p.latitude >= -90 &&
    p.latitude <= 90 &&
    p.longitude >= -180 &&
    p.longitude <= 180 &&
    !(p.latitude === 0 && p.longitude === 0)
  );
}

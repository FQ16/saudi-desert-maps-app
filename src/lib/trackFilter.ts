import { haversineM } from './geo';
import type { TrackPoint } from './types';

export interface FilterOptions {
  /** reject fixes worse than this accuracy (metres) */
  maxAccuracyM: number;
  /** reject implied speeds above this (m/s) — GPS jumps */
  maxSpeedMps: number;
  /** ignore movement smaller than this while nearly stationary (metres) */
  minMoveM: number;
}

export const DEFAULT_FILTER: FilterOptions = {
  maxAccuracyM: 65,
  maxSpeedMps: 55, // ~198 km/h — above any plausible desert driving
  minMoveM: 3,
};

export type RejectReason = 'accuracy' | 'jump' | 'stationary' | 'time';

export interface FilterResult {
  accepted: boolean;
  reason?: RejectReason;
  /** distance from previous accepted point, metres (0 when rejected) */
  segmentM: number;
}

/**
 * Decide whether a new GPS fix should extend the track. Pure function so it
 * can be unit-tested without a device.
 */
export function filterPoint(
  prev: TrackPoint | null,
  next: TrackPoint,
  opts: FilterOptions = DEFAULT_FILTER,
): FilterResult {
  if (next.accuracy != null && next.accuracy > opts.maxAccuracyM) {
    return { accepted: false, reason: 'accuracy', segmentM: 0 };
  }
  if (!prev) return { accepted: true, segmentM: 0 };

  const dtS = (next.time - prev.time) / 1000;
  if (dtS <= 0) return { accepted: false, reason: 'time', segmentM: 0 };

  const segmentM = haversineM(prev, next);
  const impliedSpeed = segmentM / dtS;

  // A jump: far away in too little time. Allow it only if the GPS itself
  // reports a matching speed (it almost never does for a teleport fix).
  if (impliedSpeed > opts.maxSpeedMps) {
    return { accepted: false, reason: 'jump', segmentM: 0 };
  }
  if (segmentM < opts.minMoveM && (next.speed == null || next.speed < 0.5)) {
    return { accepted: false, reason: 'stationary', segmentM: 0 };
  }
  return { accepted: true, segmentM };
}

export interface TrackStats {
  distanceM: number;
  movingTimeS: number;
  avgSpeedMps: number;
  maxSpeedMps: number;
  currentSpeedMps: number | null;
  altitudeM: number | null;
}

export function computeStats(points: TrackPoint[]): TrackStats {
  let distanceM = 0;
  let movingTimeS = 0;
  let maxSpeedMps = 0;
  for (let i = 1; i < points.length; i++) {
    const seg = haversineM(points[i - 1], points[i]);
    const dt = (points[i].time - points[i - 1].time) / 1000;
    distanceM += seg;
    if (dt > 0) {
      const v = seg / dt;
      if (v > 0.5) movingTimeS += dt;
      if (v > maxSpeedMps) maxSpeedMps = v;
    }
  }
  const last = points[points.length - 1];
  return {
    distanceM,
    movingTimeS,
    avgSpeedMps: movingTimeS > 0 ? distanceM / movingTimeS : 0,
    maxSpeedMps,
    currentSpeedMps: last?.speed ?? null,
    altitudeM: last?.altitude ?? null,
  };
}

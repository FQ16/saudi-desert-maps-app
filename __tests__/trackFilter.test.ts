import { test } from 'node:test';
import assert from 'node:assert/strict';
import { computeStats, filterPoint } from '../src/lib/trackFilter';
import type { TrackPoint } from '../src/lib/types';

const base: TrackPoint = {
  latitude: 24.7,
  longitude: 46.7,
  time: 1_000_000,
  accuracy: 5,
  speed: 10,
};

test('accepts a normal moving fix', () => {
  const next = { ...base, latitude: 24.701, time: base.time + 10_000 };
  const r = filterPoint(base, next);
  assert.equal(r.accepted, true);
  assert.ok(Math.abs(r.segmentM - 111.2) < 1);
});

test('rejects a GPS jump (1 degree in 10 seconds)', () => {
  const next = { ...base, latitude: 25.7, time: base.time + 10_000 };
  const r = filterPoint(base, next);
  assert.equal(r.accepted, false);
  assert.equal(r.reason, 'jump');
});

test('rejects a low-accuracy fix', () => {
  const next = { ...base, latitude: 24.701, time: base.time + 10_000, accuracy: 500 };
  const r = filterPoint(base, next);
  assert.equal(r.accepted, false);
  assert.equal(r.reason, 'accuracy');
});

test('rejects stationary jitter', () => {
  const next = { ...base, latitude: 24.70001, time: base.time + 5_000, speed: 0 };
  const r = filterPoint(base, next);
  assert.equal(r.accepted, false);
  assert.equal(r.reason, 'stationary');
});

test('simulated 1 km walk: stats distance matches within 1%', () => {
  const points: TrackPoint[] = [];
  for (let i = 0; i <= 10; i++) {
    points.push({
      latitude: 24.7 + i * 0.0009, // ~100 m steps north
      longitude: 46.7,
      time: base.time + i * 10_000,
      accuracy: 4,
      speed: 10,
      altitude: 600 + i,
    });
  }
  const stats = computeStats(points);
  assert.ok(Math.abs(stats.distanceM - 1000.8) < 10, `got ${stats.distanceM}`);
  assert.ok(stats.maxSpeedMps > 9 && stats.maxSpeedMps < 11);
  assert.equal(stats.altitudeM, 610);
});

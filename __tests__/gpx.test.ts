import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseGpx, trackToGpx } from '../src/lib/gpx';
import type { SavedTrack } from '../src/lib/types';

const track: SavedTrack = {
  id: 't1',
  name: 'رحلة النفود',
  startedAt: Date.UTC(2026, 0, 1, 6, 0, 0),
  endedAt: Date.UTC(2026, 0, 1, 6, 10, 0),
  distanceM: 2223.9,
  points: [
    { latitude: 28.0, longitude: 41.0, altitude: 700, time: Date.UTC(2026, 0, 1, 6, 0, 0) },
    { latitude: 28.01, longitude: 41.0, altitude: 705, time: Date.UTC(2026, 0, 1, 6, 5, 0) },
    { latitude: 28.02, longitude: 41.0, altitude: 710, time: Date.UTC(2026, 0, 1, 6, 10, 0) },
  ],
};

test('GPX round-trip preserves name, points, times and waypoints', () => {
  const xml = trackToGpx(track, [
    {
      id: 'w1',
      name: 'بئر',
      type: 'water',
      latitude: 28.005,
      longitude: 41.001,
      createdAt: 0,
    },
  ]);
  const parsed = parseGpx(xml);
  assert.equal(parsed.name, 'رحلة النفود');
  assert.equal(parsed.points.length, 3);
  assert.equal(parsed.points[1].latitude, 28.01);
  assert.equal(parsed.points[1].altitude, 705);
  assert.equal(parsed.points[2].time, Date.UTC(2026, 0, 1, 6, 10, 0));
  assert.equal(parsed.waypoints.length, 1);
  assert.equal(parsed.waypoints[0].name, 'بئر');
});

test('parses foreign GPX with reordered attributes and wpt-only files', () => {
  const xml = `<?xml version="1.0"?><gpx><wpt lon="46.7" lat="24.7"><name>مخيم</name></wpt></gpx>`;
  const parsed = parseGpx(xml);
  assert.equal(parsed.points.length, 0);
  assert.equal(parsed.waypoints[0].latitude, 24.7);
  assert.equal(parsed.waypoints[0].longitude, 46.7);
});

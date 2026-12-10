import { test } from 'node:test';
import assert from 'node:assert/strict';
import { bearingDeg, compassAr, haversineM, parseCoordinates } from '../src/lib/geo';

test('haversine: 0.01 degree of latitude is about 1111.95 m', () => {
  const d = haversineM(
    { latitude: 24.7, longitude: 46.7 },
    { latitude: 24.71, longitude: 46.7 },
  );
  assert.ok(Math.abs(d - 1111.95) < 1, `got ${d}`);
});

test('haversine: Riyadh to Jeddah is roughly 845 km', () => {
  const d = haversineM(
    { latitude: 24.71, longitude: 46.68 },
    { latitude: 21.49, longitude: 39.19 },
  );
  assert.ok(d > 820_000 && d < 870_000, `got ${d}`);
});

test('bearing north is 0 and east is ~90', () => {
  const a = { latitude: 24.7, longitude: 46.7 };
  assert.ok(Math.abs(bearingDeg(a, { latitude: 24.8, longitude: 46.7 })) < 0.01);
  const east = bearingDeg(a, { latitude: 24.7, longitude: 46.8 });
  assert.ok(Math.abs(east - 90) < 0.5, `got ${east}`);
});

test('compass Arabic labels', () => {
  assert.equal(compassAr(0), 'شمال');
  assert.equal(compassAr(90), 'شرق');
  assert.equal(compassAr(180), 'جنوب');
  assert.equal(compassAr(359), 'شمال');
});

test('parseCoordinates accepts valid and rejects invalid', () => {
  assert.deepEqual(parseCoordinates('24.7136, 46.6753'), {
    latitude: 24.7136,
    longitude: 46.6753,
  });
  assert.equal(parseCoordinates('hello'), null);
  assert.equal(parseCoordinates('95, 46'), null);
  assert.equal(parseCoordinates('24, 200'), null);
});

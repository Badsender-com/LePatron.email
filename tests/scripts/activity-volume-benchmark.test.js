'use strict';

// The volume benchmark of the Activity page (scripts/activity-volume-benchmark.js)
// drops the database it writes to: what it refuses, and the shape of the data
// it builds. The measuring itself runs by hand, against a test database.

const {
  assertSafeTarget,
  curve,
} = require('../../scripts/activity-volume-benchmark.js');

describe('the target of the volume benchmark', () => {
  it('accepts a local test database', () => {
    expect(() =>
      assertSafeTarget(
        'mongodb://localhost:27017/lepatron-activity-test-volume'
      )
    ).not.toThrow();
  });

  it.each([
    'mongodb://localhost:27017/lepatron',
    'mongodb://db.example.net:27017/lepatron-test',
    '',
    undefined,
  ])('refuses %s', (uri) => {
    expect(() => assertSafeTarget(uri)).toThrow();
  });
});

describe('the growth curve of the benchmark', () => {
  it('adds up to the volume asked, growing up to a recent peak', () => {
    const months = curve(130, 31000);
    const sum = months.reduce((a, b) => a + b, 0);
    expect(Math.abs(sum - 31000)).toBeLessThan(65);
    expect(months[129]).toBeGreaterThan(1000);
    expect(months[129]).toBeLessThan(1400);
    expect(months[0]).toBeLessThan(20);
  });
});

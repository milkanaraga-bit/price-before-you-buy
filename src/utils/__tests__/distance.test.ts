import { formatDistance, haversineDistanceMeters } from '../distance';

describe('haversineDistanceMeters', () => {
  it('returns 0 for identical coordinates', () => {
    const point = { latitude: 14.6193, longitude: 121.0537 };
    expect(haversineDistanceMeters(point, point)).toBeCloseTo(0, 5);
  });

  it('approximates the real distance between SM Cubao and Puregold Cubao (~350m apart)', () => {
    const smCubao = { latitude: 14.6193, longitude: 121.0537 };
    const puregoldCubao = { latitude: 14.618, longitude: 121.0505 };
    const distance = haversineDistanceMeters(smCubao, puregoldCubao);
    expect(distance).toBeGreaterThan(200);
    expect(distance).toBeLessThan(600);
  });
});

describe('formatDistance', () => {
  it('formats sub-kilometer distances in meters, rounded', () => {
    expect(formatDistance(850)).toBe('850 m');
    expect(formatDistance(849.6)).toBe('850 m');
  });

  it('formats kilometer-plus distances with one decimal, matching "1.2 km" from the spec', () => {
    expect(formatDistance(1200)).toBe('1.2 km');
    expect(formatDistance(2000)).toBe('2.0 km');
  });

  it('rejects negative distances', () => {
    expect(() => formatDistance(-5)).toThrow(RangeError);
  });
});

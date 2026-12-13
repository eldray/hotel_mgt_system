import { computeOccupancyPercent, isLateCheckout, isNoShow } from './night-audit.service';

describe('isNoShow (section 47 — night audit exceptions)', () => {
  const businessDate = new Date('2026-10-05');

  it('flags a PENDING reservation whose check-in date has passed', () => {
    expect(isNoShow({ status: 'PENDING', checkInDate: new Date('2026-10-04') }, businessDate)).toBe(true);
  });

  it('flags a CONFIRMED reservation whose check-in date is today', () => {
    expect(isNoShow({ status: 'CONFIRMED', checkInDate: new Date('2026-10-05') }, businessDate)).toBe(true);
  });

  it('does NOT flag a reservation whose check-in is still in the future', () => {
    expect(isNoShow({ status: 'CONFIRMED', checkInDate: new Date('2026-10-06') }, businessDate)).toBe(false);
  });

  it('does NOT flag a reservation that already checked in', () => {
    expect(isNoShow({ status: 'CHECKED_IN', checkInDate: new Date('2026-10-04') }, businessDate)).toBe(false);
  });

  it('does NOT flag a reservation that was already cancelled', () => {
    expect(isNoShow({ status: 'CANCELLED', checkInDate: new Date('2026-10-04') }, businessDate)).toBe(false);
  });
});

describe('isLateCheckout (section 47)', () => {
  const businessDate = new Date('2026-10-05');

  it('flags a CHECKED_IN reservation whose checkout date has passed', () => {
    expect(isLateCheckout({ status: 'CHECKED_IN', checkOutDate: new Date('2026-10-04') }, businessDate)).toBe(true);
  });

  it('does NOT flag a reservation whose checkout is still upcoming', () => {
    expect(isLateCheckout({ status: 'CHECKED_IN', checkOutDate: new Date('2026-10-06') }, businessDate)).toBe(false);
  });

  it('does NOT flag a reservation that already checked out', () => {
    expect(isLateCheckout({ status: 'CHECKED_OUT', checkOutDate: new Date('2026-10-04') }, businessDate)).toBe(false);
  });
});

describe('computeOccupancyPercent', () => {
  it('computes a straightforward percentage', () => {
    expect(computeOccupancyPercent(8, 10)).toBe(80);
  });

  it('rounds to 2 decimal places', () => {
    expect(computeOccupancyPercent(1, 3)).toBe(33.33);
  });

  it('returns 0 (not NaN/Infinity) when there are zero rooms at all', () => {
    expect(computeOccupancyPercent(0, 0)).toBe(0);
  });

  it('returns 100 when every room is occupied', () => {
    expect(computeOccupancyPercent(5, 5)).toBe(100);
  });
});

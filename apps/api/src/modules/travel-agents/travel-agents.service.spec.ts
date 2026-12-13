import { computeCommission, computeNights } from './travel-agents.service';

describe('computeNights', () => {
  it('computes whole nights between two dates', () => {
    expect(computeNights(new Date('2026-10-01'), new Date('2026-10-05'))).toBe(4);
  });

  it('never returns fewer than 1 night, even for a same-day range', () => {
    expect(computeNights(new Date('2026-10-01'), new Date('2026-10-01'))).toBe(1);
  });
});

describe('computeCommission (section 39)', () => {
  it('sums room revenue across reservations and applies the commission percent', () => {
    const reservations = [
      { rate: 300, checkInDate: new Date('2026-10-01'), checkOutDate: new Date('2026-10-04') }, // 3 nights = 900
      { rate: 500, checkInDate: new Date('2026-11-01'), checkOutDate: new Date('2026-11-02') }, // 1 night = 500
    ];
    const result = computeCommission(reservations, 10); // 10%
    expect(result.totalRoomRevenue).toBe(1400);
    expect(result.commissionOwed).toBe(140);
  });

  it('returns zero commission for zero reservations', () => {
    const result = computeCommission([], 10);
    expect(result.totalRoomRevenue).toBe(0);
    expect(result.commissionOwed).toBe(0);
  });

  it('rounds commission to 2 decimal places', () => {
    const reservations = [{ rate: 100, checkInDate: new Date('2026-10-01'), checkOutDate: new Date('2026-10-02') }];
    const result = computeCommission(reservations, 7.5); // 7.5% of 100 = 7.5
    expect(result.commissionOwed).toBe(7.5);
  });
});

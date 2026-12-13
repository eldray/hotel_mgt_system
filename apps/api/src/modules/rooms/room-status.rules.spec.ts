import { assertValidManualTransition } from './room-status.rules';

describe('assertValidManualTransition (section 7 room status transitions)', () => {
  it('allows the standard housekeeping flow: DIRTY -> CLEANING -> CLEAN -> INSPECTED -> AVAILABLE', () => {
    expect(() => assertValidManualTransition('DIRTY' as any, 'CLEANING' as any)).not.toThrow();
    expect(() => assertValidManualTransition('CLEANING' as any, 'CLEAN' as any)).not.toThrow();
    expect(() => assertValidManualTransition('CLEAN' as any, 'INSPECTED' as any)).not.toThrow();
    expect(() => assertValidManualTransition('INSPECTED' as any, 'AVAILABLE' as any)).not.toThrow();
  });

  it('blocks skipping steps: DIRTY -> AVAILABLE directly is not allowed', () => {
    expect(() => assertValidManualTransition('DIRTY' as any, 'AVAILABLE' as any)).toThrow(
      /Cannot move a room from DIRTY to AVAILABLE/,
    );
  });

  it('blocks OCCUPIED from being set manually at all (system-managed only)', () => {
    expect(() => assertValidManualTransition('AVAILABLE' as any, 'OCCUPIED' as any)).toThrow();
    expect(() => assertValidManualTransition('CLEAN' as any, 'OCCUPIED' as any)).toThrow();
  });

  it('blocks RESERVED from being set manually at all (system-managed only)', () => {
    expect(() => assertValidManualTransition('AVAILABLE' as any, 'RESERVED' as any)).toThrow();
  });

  it('allows flagging a room out of order or for maintenance from AVAILABLE', () => {
    expect(() => assertValidManualTransition('AVAILABLE' as any, 'OUT_OF_ORDER' as any)).not.toThrow();
    expect(() => assertValidManualTransition('AVAILABLE' as any, 'MAINTENANCE' as any)).not.toThrow();
  });

  it('allows a fixed OUT_OF_ORDER room to come back to AVAILABLE', () => {
    expect(() => assertValidManualTransition('OUT_OF_ORDER' as any, 'AVAILABLE' as any)).not.toThrow();
  });

  it('treats a no-op transition (same status twice) as always allowed', () => {
    expect(() => assertValidManualTransition('CLEAN' as any, 'CLEAN' as any)).not.toThrow();
  });

  it('rejects an unknown/unlisted jump, e.g. MAINTENANCE -> CLEANING', () => {
    expect(() => assertValidManualTransition('MAINTENANCE' as any, 'CLEANING' as any)).toThrow();
  });
});

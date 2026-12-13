import { assertValidComplaintTransition } from './guest-relations.service';

describe('assertValidComplaintTransition (section 43)', () => {
  it('allows the standard flow: OPEN -> ASSIGNED -> INVESTIGATING -> RESOLVED -> CLOSED', () => {
    expect(() => assertValidComplaintTransition('OPEN', 'ASSIGNED')).not.toThrow();
    expect(() => assertValidComplaintTransition('ASSIGNED', 'INVESTIGATING')).not.toThrow();
    expect(() => assertValidComplaintTransition('INVESTIGATING', 'RESOLVED')).not.toThrow();
    expect(() => assertValidComplaintTransition('RESOLVED', 'CLOSED')).not.toThrow();
  });

  it('allows closing directly from OPEN (e.g. duplicate/invalid complaint)', () => {
    expect(() => assertValidComplaintTransition('OPEN', 'CLOSED')).not.toThrow();
  });

  it('allows reopening a RESOLVED complaint back to INVESTIGATING if the guest is unsatisfied', () => {
    expect(() => assertValidComplaintTransition('RESOLVED', 'INVESTIGATING')).not.toThrow();
  });

  it('blocks skipping straight from OPEN to RESOLVED', () => {
    expect(() => assertValidComplaintTransition('OPEN', 'RESOLVED')).toThrow();
  });

  it('blocks any transition out of CLOSED (terminal)', () => {
    expect(() => assertValidComplaintTransition('CLOSED', 'OPEN')).toThrow();
  });
});

import { BadRequestException } from '@nestjs/common';
import { RoomStatus } from '@prisma/client';

// Manual (staff-driven) transitions only. OCCUPIED and RESERVED are
// system-managed exclusively by the reservation/check-in/check-out flow —
// letting staff set them directly here would let a room appear occupied
// without a real Stay record behind it, breaking folio/billing integrity.
const MANUAL_TRANSITIONS: Record<RoomStatus, RoomStatus[]> = {
  AVAILABLE: ['OUT_OF_SERVICE', 'OUT_OF_ORDER', 'MAINTENANCE'],
  RESERVED: [], // system-managed
  OCCUPIED: [], // system-managed
  DIRTY: ['CLEANING', 'OUT_OF_SERVICE', 'OUT_OF_ORDER', 'MAINTENANCE'],
  CLEANING: ['CLEAN', 'DIRTY', 'MAINTENANCE'],
  CLEAN: ['INSPECTED', 'DIRTY'],
  INSPECTED: ['AVAILABLE', 'DIRTY'],
  OUT_OF_SERVICE: ['AVAILABLE', 'MAINTENANCE'],
  OUT_OF_ORDER: ['AVAILABLE', 'MAINTENANCE'],
  MAINTENANCE: ['AVAILABLE', 'OUT_OF_ORDER'],
};

export function assertValidManualTransition(from: RoomStatus, to: RoomStatus) {
  if (from === to) return;
  const allowed = MANUAL_TRANSITIONS[from] ?? [];
  if (!allowed.includes(to)) {
    throw new BadRequestException(
      `Cannot move a room from ${from} to ${to} directly. Allowed next states: ${allowed.join(', ') || 'none'}.`,
    );
  }
}

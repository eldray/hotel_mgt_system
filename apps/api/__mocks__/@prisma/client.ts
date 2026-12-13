// Jest automatically uses this file for every `@prisma/client` import
// during tests (see jest.config.js) — it exists ONLY because this
// sandbox cannot reach binaries.prisma.sh to run `prisma generate`,
// so the real generated client (which would normally export these
// enums as actual JS objects) doesn't exist here. Values below are
// transcribed directly from prisma/schema.prisma and must be kept in
// sync with it. Once `prisma generate` succeeds in a real environment,
// the real client takes over for actual app runs — this file only
// affects `npm test` in network-restricted environments like this one.

function makeEnum(values: string[]) {
  const obj: Record<string, string> = {};
  for (const v of values) obj[v] = v;
  return obj;
}

export const TenantStatus = makeEnum(['TRIAL', 'ACTIVE', 'SUSPENDED', 'CANCELLED']);
export const SubscriptionPlan = makeEnum(['STARTER', 'PROFESSIONAL', 'ENTERPRISE']);
export const PropertyType = makeEnum(['HOTEL', 'GUESTHOUSE', 'LODGE', 'RESORT', 'APARTMENT_HOTEL', 'BOUTIQUE']);
export const RoomStatus = makeEnum([
  'AVAILABLE', 'RESERVED', 'OCCUPIED', 'DIRTY', 'CLEANING', 'CLEAN',
  'INSPECTED', 'OUT_OF_SERVICE', 'OUT_OF_ORDER', 'MAINTENANCE',
]);
export const GuestType = makeEnum(['INDIVIDUAL', 'CORPORATE', 'GOVERNMENT', 'TRAVEL_AGENT', 'VIP', 'GROUP', 'OTHER']);
export const ReservationStatus = makeEnum([
  'INQUIRY', 'PENDING', 'CONFIRMED', 'CHECKED_IN', 'CHECKED_OUT', 'CANCELLED', 'NO_SHOW', 'COMPLETED',
]);
export const BookingSource = makeEnum([
  'WALK_IN', 'PHONE', 'WEBSITE', 'EMAIL', 'TRAVEL_AGENT', 'CORPORATE', 'OTA', 'REFERRAL', 'SOCIAL_MEDIA', 'OTHER',
]);
export const FolioStatus = makeEnum(['OPEN', 'CLOSED']);
export const FolioItemType = makeEnum(['ROOM_CHARGE', 'TAX', 'DISCOUNT', 'SERVICE', 'ADJUSTMENT', 'REFUND']);
export const PaymentMethod = makeEnum(['CASH', 'MOBILE_MONEY', 'CARD', 'BANK_TRANSFER', 'OTHER']);
export const InvoiceStatus = makeEnum(['DRAFT', 'ISSUED', 'PARTIALLY_PAID', 'PAID', 'VOIDED', 'REFUNDED']);
export const CashierShiftStatus = makeEnum(['OPEN', 'CLOSED']);
export const ExpenseCategory = makeEnum([
  'UTILITIES', 'SALARIES', 'FOOD_SUPPLIES', 'REPAIRS', 'FUEL', 'INTERNET',
  'CLEANING', 'TRANSPORT', 'MARKETING', 'MAINTENANCE', 'OFFICE', 'TAXES', 'OTHER',
]);
export const ExpenseStatus = makeEnum(['PENDING', 'APPROVED', 'REJECTED']);

// ── Phase 4 ──────────────────────────────────────────
export const HousekeepingTaskType = makeEnum([
  'CLEAN', 'CHANGE_LINEN', 'REPLACE_TOWELS', 'RESTOCK_AMENITIES', 'DEEP_CLEAN', 'INSPECT',
]);
export const HousekeepingTaskStatus = makeEnum(['PENDING', 'IN_PROGRESS', 'COMPLETED', 'VERIFIED']);
export const TaskPriority = makeEnum(['LOW', 'NORMAL', 'HIGH']);
export const MaintenanceIssueType = makeEnum([
  'PLUMBING', 'ELECTRICAL', 'AC', 'TV', 'FURNITURE', 'WATER', 'GENERATOR', 'INTERNET', 'OTHER',
]);
export const MaintenanceStatus = makeEnum([
  'OPEN', 'ASSIGNED', 'IN_PROGRESS', 'WAITING_FOR_PARTS', 'COMPLETED', 'CLOSED',
]);
export const InventoryCategory = makeEnum([
  'FOOD', 'BEVERAGES', 'CLEANING_SUPPLIES', 'TOILETRIES', 'LINEN', 'GUEST_AMENITIES',
  'MAINTENANCE_MATERIALS', 'OFFICE_SUPPLIES', 'RESTAURANT_SUPPLIES', 'BAR_SUPPLIES',
]);
export const StockMovementType = makeEnum(['STOCK_IN', 'STOCK_OUT', 'TRANSFER', 'ADJUSTMENT', 'DAMAGED', 'EXPIRED']);
export const PurchaseOrderStatus = makeEnum(['DRAFT', 'SUBMITTED', 'APPROVED', 'RECEIVED', 'CANCELLED']);

// ── Phase 5 ──────────────────────────────────────────
export const PosDepartment = makeEnum(['RESTAURANT', 'BAR']);
export const PosTableStatus = makeEnum(['AVAILABLE', 'OCCUPIED', 'RESERVED']);
export const PosOrderStatus = makeEnum([
  'OPEN', 'SENT_TO_KITCHEN', 'PREPARING', 'READY', 'SERVED', 'BILLED', 'CANCELLED',
]);
export const PosSettlementMethod = makeEnum(['CASH', 'CARD', 'MOBILE_MONEY', 'ROOM_CHARGE']);
export const LaundryServiceType = makeEnum(['WASH', 'DRY_CLEAN', 'IRON']);
export const LaundryStatus = makeEnum(['RECEIVED', 'WASHING', 'DRYING', 'IRONING', 'READY', 'DELIVERED']);

// ── Phase 6 ──────────────────────────────────────────
export const EventStatus = makeEnum(['INQUIRY', 'CONFIRMED', 'CANCELLED', 'COMPLETED']);
export const FeedbackCategory = makeEnum(['ROOM', 'SERVICE', 'RESTAURANT', 'STAFF', 'OTHER']);
export const ComplaintPriority = makeEnum(['LOW', 'NORMAL', 'HIGH']);
export const ComplaintStatus = makeEnum(['OPEN', 'ASSIGNED', 'INVESTIGATING', 'RESOLVED', 'CLOSED']);
export const NotificationType = makeEnum([
  'BOOKING_CONFIRMATION', 'BOOKING_CANCELLATION', 'CHECKIN_REMINDER', 'CHECKOUT_REMINDER',
  'PAYMENT_RECEIPT', 'OUTSTANDING_BALANCE', 'HOUSEKEEPING_ALERT', 'MAINTENANCE_ALERT',
  'LOW_STOCK_ALERT', 'SYSTEM_ALERT',
]);
export const NightAuditStatus = makeEnum(['COMPLETED', 'REOPENED']);

// Minimal stand-in so `class PrismaService extends PrismaClient` can be
// defined. Real query methods are never called in these tests (the DI
// boot test never calls app.init(), so $connect() never fires; unit
// tests mock PrismaService entirely instead of using this class).
export class PrismaClient {
  $connect() {
    return Promise.resolve();
  }
  $disconnect() {
    return Promise.resolve();
  }
  $transaction(fn: any) {
    return fn(this);
  }
  $executeRawUnsafe() {
    return Promise.resolve();
  }
}

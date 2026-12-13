-- Hand-derived from apps/api/prisma/schema.prisma, field-by-field, to
-- validate the schema actually executes as real SQL (Prisma's own
-- migrate/validate commands need a query-engine binary from
-- binaries.prisma.sh, which is not reachable from this sandbox).
-- Table/column names and quoting follow Prisma's own default mapping
-- (PascalCase table = model name, camelCase columns, all double-quoted)
-- so this schema is structurally what `prisma migrate dev` would produce.

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- ── Enums ────────────────────────────────────────────
CREATE TYPE "TenantStatus" AS ENUM ('TRIAL','ACTIVE','SUSPENDED','CANCELLED');
CREATE TYPE "SubscriptionPlan" AS ENUM ('STARTER','PROFESSIONAL','ENTERPRISE');
CREATE TYPE "PropertyType" AS ENUM ('HOTEL','GUESTHOUSE','LODGE','RESORT','APARTMENT_HOTEL','BOUTIQUE');
CREATE TYPE "RoomStatus" AS ENUM ('AVAILABLE','RESERVED','OCCUPIED','DIRTY','CLEANING','CLEAN','INSPECTED','OUT_OF_SERVICE','OUT_OF_ORDER','MAINTENANCE');
CREATE TYPE "GuestType" AS ENUM ('INDIVIDUAL','CORPORATE','GOVERNMENT','TRAVEL_AGENT','VIP','GROUP','OTHER');
CREATE TYPE "ReservationStatus" AS ENUM ('INQUIRY','PENDING','CONFIRMED','CHECKED_IN','CHECKED_OUT','CANCELLED','NO_SHOW','COMPLETED');
CREATE TYPE "BookingSource" AS ENUM ('WALK_IN','PHONE','WEBSITE','EMAIL','TRAVEL_AGENT','CORPORATE','OTA','REFERRAL','SOCIAL_MEDIA','OTHER');
CREATE TYPE "FolioStatus" AS ENUM ('OPEN','CLOSED');
CREATE TYPE "FolioItemType" AS ENUM ('ROOM_CHARGE','TAX','DISCOUNT','SERVICE','ADJUSTMENT','REFUND');
CREATE TYPE "PaymentMethod" AS ENUM ('CASH','MOBILE_MONEY','CARD','BANK_TRANSFER','OTHER');
CREATE TYPE "InvoiceStatus" AS ENUM ('DRAFT','ISSUED','PARTIALLY_PAID','PAID','VOIDED','REFUNDED');
CREATE TYPE "CashierShiftStatus" AS ENUM ('OPEN','CLOSED');
CREATE TYPE "ExpenseCategory" AS ENUM ('UTILITIES','SALARIES','FOOD_SUPPLIES','REPAIRS','FUEL','INTERNET','CLEANING','TRANSPORT','MARKETING','MAINTENANCE','OFFICE','TAXES','OTHER');
CREATE TYPE "ExpenseStatus" AS ENUM ('PENDING','APPROVED','REJECTED');
CREATE TYPE "HousekeepingTaskType" AS ENUM ('CLEAN','CHANGE_LINEN','REPLACE_TOWELS','RESTOCK_AMENITIES','DEEP_CLEAN','INSPECT');
CREATE TYPE "HousekeepingTaskStatus" AS ENUM ('PENDING','IN_PROGRESS','COMPLETED','VERIFIED');
CREATE TYPE "TaskPriority" AS ENUM ('LOW','NORMAL','HIGH');
CREATE TYPE "MaintenanceIssueType" AS ENUM ('PLUMBING','ELECTRICAL','AC','TV','FURNITURE','WATER','GENERATOR','INTERNET','OTHER');
CREATE TYPE "MaintenanceStatus" AS ENUM ('OPEN','ASSIGNED','IN_PROGRESS','WAITING_FOR_PARTS','COMPLETED','CLOSED');
CREATE TYPE "InventoryCategory" AS ENUM ('FOOD','BEVERAGES','CLEANING_SUPPLIES','TOILETRIES','LINEN','GUEST_AMENITIES','MAINTENANCE_MATERIALS','OFFICE_SUPPLIES','RESTAURANT_SUPPLIES','BAR_SUPPLIES');
CREATE TYPE "StockMovementType" AS ENUM ('STOCK_IN','STOCK_OUT','TRANSFER','ADJUSTMENT','DAMAGED','EXPIRED');
CREATE TYPE "PurchaseOrderStatus" AS ENUM ('DRAFT','SUBMITTED','APPROVED','RECEIVED','CANCELLED');
CREATE TYPE "PosDepartment" AS ENUM ('RESTAURANT','BAR');
CREATE TYPE "PosTableStatus" AS ENUM ('AVAILABLE','OCCUPIED','RESERVED');
CREATE TYPE "PosOrderStatus" AS ENUM ('OPEN','SENT_TO_KITCHEN','PREPARING','READY','SERVED','BILLED','CANCELLED');
CREATE TYPE "PosSettlementMethod" AS ENUM ('CASH','CARD','MOBILE_MONEY','ROOM_CHARGE');
CREATE TYPE "LaundryServiceType" AS ENUM ('WASH','DRY_CLEAN','IRON');
CREATE TYPE "LaundryStatus" AS ENUM ('RECEIVED','WASHING','DRYING','IRONING','READY','DELIVERED');
CREATE TYPE "EventStatus" AS ENUM ('INQUIRY','CONFIRMED','CANCELLED','COMPLETED');
CREATE TYPE "FeedbackCategory" AS ENUM ('ROOM','SERVICE','RESTAURANT','STAFF','OTHER');
CREATE TYPE "ComplaintPriority" AS ENUM ('LOW','NORMAL','HIGH');
CREATE TYPE "ComplaintStatus" AS ENUM ('OPEN','ASSIGNED','INVESTIGATING','RESOLVED','CLOSED');
CREATE TYPE "NotificationType" AS ENUM ('BOOKING_CONFIRMATION','BOOKING_CANCELLATION','CHECKIN_REMINDER','CHECKOUT_REMINDER','PAYMENT_RECEIPT','OUTSTANDING_BALANCE','HOUSEKEEPING_ALERT','MAINTENANCE_ALERT','LOW_STOCK_ALERT','SYSTEM_ALERT');
CREATE TYPE "NightAuditStatus" AS ENUM ('COMPLETED','REOPENED');

-- ── Tenancy ──────────────────────────────────────────
CREATE TABLE "Tenant" (
  "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "name" TEXT NOT NULL,
  "status" "TenantStatus" NOT NULL DEFAULT 'TRIAL',
  "plan" "SubscriptionPlan" NOT NULL DEFAULT 'STARTER',
  "trialEndsAt" TIMESTAMPTZ,
  "suspendedAt" TIMESTAMPTZ,
  "suspendedReason" TEXT,
  "createdAt" TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE "Property" (
  "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "tenantId" UUID NOT NULL REFERENCES "Tenant"("id"),
  "name" TEXT NOT NULL,
  "code" TEXT NOT NULL,
  "propertyType" "PropertyType" NOT NULL DEFAULT 'HOTEL',
  "address" TEXT, "city" TEXT, "region" TEXT,
  "country" TEXT NOT NULL DEFAULT 'GH',
  "currency" TEXT NOT NULL DEFAULT 'GHS',
  "timezone" TEXT NOT NULL DEFAULT 'Africa/Accra',
  "checkInTime" TEXT NOT NULL DEFAULT '14:00',
  "checkOutTime" TEXT NOT NULL DEFAULT '11:00',
  "logoUrl" TEXT, "brandColors" JSONB,
  "createdAt" TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE ("tenantId", "code")
);

CREATE TABLE "User" (
  "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "tenantId" UUID REFERENCES "Tenant"("id"),
  "email" TEXT NOT NULL UNIQUE,
  "passwordHash" TEXT NOT NULL,
  "firstName" TEXT NOT NULL, "lastName" TEXT NOT NULL, "phone" TEXT,
  "isSuperAdmin" BOOLEAN NOT NULL DEFAULT false,
  "isActive" BOOLEAN NOT NULL DEFAULT true,
  "createdAt" TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE "Role" (
  "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "tenantId" UUID REFERENCES "Tenant"("id"),
  "name" TEXT NOT NULL,
  "isSystem" BOOLEAN NOT NULL DEFAULT false
);

CREATE TABLE "UserProperty" (
  "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "userId" UUID NOT NULL REFERENCES "User"("id"),
  "propertyId" UUID NOT NULL REFERENCES "Property"("id"),
  "roleId" UUID NOT NULL REFERENCES "Role"("id"),
  UNIQUE ("userId", "propertyId")
);

CREATE TABLE "Permission" (
  "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "code" TEXT NOT NULL UNIQUE,
  "module" TEXT NOT NULL, "action" TEXT NOT NULL
);

CREATE TABLE "RolePermission" (
  "roleId" UUID NOT NULL REFERENCES "Role"("id"),
  "permissionId" UUID NOT NULL REFERENCES "Permission"("id"),
  PRIMARY KEY ("roleId", "permissionId")
);

CREATE TABLE "RefreshToken" (
  "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "userId" UUID NOT NULL REFERENCES "User"("id"),
  "tokenHash" TEXT NOT NULL,
  "expiresAt" TIMESTAMPTZ NOT NULL,
  "revokedAt" TIMESTAMPTZ,
  "createdAt" TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE "Setting" (
  "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "propertyId" UUID NOT NULL REFERENCES "Property"("id"),
  "category" TEXT NOT NULL, "key" TEXT NOT NULL, "value" JSONB NOT NULL,
  "updatedAt" TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE ("propertyId", "category", "key")
);

CREATE TABLE "AuditLog" (
  "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "propertyId" UUID REFERENCES "Property"("id"),
  "userId" UUID REFERENCES "User"("id"),
  "action" TEXT NOT NULL, "module" TEXT NOT NULL, "recordId" TEXT,
  "oldValue" JSONB, "newValue" JSONB, "reason" TEXT, "ipAddress" TEXT,
  "createdAt" TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ── Phase 2 ──────────────────────────────────────────
CREATE TABLE "RoomType" (
  "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "propertyId" UUID NOT NULL REFERENCES "Property"("id"),
  "name" TEXT NOT NULL,
  "maxOccupancy" INT NOT NULL DEFAULT 2,
  "bedType" TEXT, "numberOfBeds" INT NOT NULL DEFAULT 1,
  "baseRate" DECIMAL(10,2) NOT NULL,
  "description" TEXT, "amenities" JSONB,
  "createdAt" TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE ("propertyId", "name")
);

CREATE TABLE "Room" (
  "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "propertyId" UUID NOT NULL REFERENCES "Property"("id"),
  "roomTypeId" UUID NOT NULL REFERENCES "RoomType"("id"),
  "roomNumber" TEXT NOT NULL, "floor" TEXT,
  "status" "RoomStatus" NOT NULL DEFAULT 'AVAILABLE',
  "notes" TEXT,
  "createdAt" TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE ("propertyId", "roomNumber")
);

CREATE TABLE "Guest" (
  "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "tenantId" UUID NOT NULL REFERENCES "Tenant"("id"),
  "firstName" TEXT NOT NULL, "lastName" TEXT NOT NULL,
  "email" TEXT, "phone" TEXT, "gender" TEXT, "nationality" TEXT,
  "guestType" "GuestType" NOT NULL DEFAULT 'INDIVIDUAL',
  "companyName" TEXT, "notes" TEXT,
  "createdAt" TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX "Guest_tenantId_phone_idx" ON "Guest" ("tenantId", "phone");
CREATE INDEX "Guest_tenantId_email_idx" ON "Guest" ("tenantId", "email");

CREATE TABLE "Reservation" (
  "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "propertyId" UUID NOT NULL REFERENCES "Property"("id"),
  "confirmationNumber" TEXT NOT NULL UNIQUE,
  "guestId" UUID NOT NULL REFERENCES "Guest"("id"),
  "roomTypeId" UUID NOT NULL REFERENCES "RoomType"("id"),
  "roomId" UUID REFERENCES "Room"("id"),
  "checkInDate" TIMESTAMPTZ NOT NULL, "checkOutDate" TIMESTAMPTZ NOT NULL,
  "adults" INT NOT NULL DEFAULT 1, "children" INT NOT NULL DEFAULT 0,
  "rate" DECIMAL(10,2) NOT NULL,
  "status" "ReservationStatus" NOT NULL DEFAULT 'PENDING',
  "source" "BookingSource" NOT NULL DEFAULT 'WALK_IN',
  "specialRequests" TEXT, "notes" TEXT,
  "createdAt" TIMESTAMPTZ NOT NULL DEFAULT now(),
  "corporateAccountId" UUID, -- FK added after CorporateAccount table exists (Phase 6 section below)
  "travelAgentId" UUID,      -- FK added after TravelAgent table exists
  "groupBookingId" UUID      -- FK added after GroupBooking table exists
);
CREATE INDEX "Reservation_avail_idx" ON "Reservation" ("propertyId", "roomTypeId", "checkInDate", "checkOutDate");

CREATE TABLE "Stay" (
  "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "reservationId" UUID NOT NULL UNIQUE REFERENCES "Reservation"("id"),
  "roomId" UUID NOT NULL REFERENCES "Room"("id"),
  "actualArrival" TIMESTAMPTZ NOT NULL DEFAULT now(),
  "actualDeparture" TIMESTAMPTZ,
  "createdAt" TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE "Folio" (
  "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "stayId" UUID NOT NULL UNIQUE REFERENCES "Stay"("id"),
  "propertyId" UUID NOT NULL REFERENCES "Property"("id"),
  "status" "FolioStatus" NOT NULL DEFAULT 'OPEN',
  "createdAt" TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE "FolioItem" (
  "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "folioId" UUID NOT NULL REFERENCES "Folio"("id"),
  "type" "FolioItemType" NOT NULL,
  "description" TEXT NOT NULL,
  "amount" DECIMAL(10,2) NOT NULL,
  "department" TEXT, "createdByUserId" TEXT, "voidedAt" TIMESTAMPTZ,
  "createdAt" TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ── Phase 3 ──────────────────────────────────────────
CREATE TABLE "CashierShift" (
  "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "propertyId" UUID NOT NULL REFERENCES "Property"("id"),
  "cashierUserId" UUID NOT NULL,
  "openingBalance" DECIMAL(10,2) NOT NULL,
  "closingExpected" DECIMAL(10,2), "closingActual" DECIMAL(10,2), "variance" DECIMAL(10,2),
  "varianceReason" TEXT,
  "status" "CashierShiftStatus" NOT NULL DEFAULT 'OPEN',
  "openedAt" TIMESTAMPTZ NOT NULL DEFAULT now(),
  "closedAt" TIMESTAMPTZ
);

CREATE TABLE "Payment" (
  "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "folioId" UUID NOT NULL REFERENCES "Folio"("id"),
  "amount" DECIMAL(10,2) NOT NULL,
  "method" "PaymentMethod" NOT NULL,
  "reference" TEXT,
  "receiptNumber" TEXT NOT NULL UNIQUE,
  "cashierShiftId" UUID REFERENCES "CashierShift"("id"),
  "receivedByUserId" TEXT,
  "createdAt" TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE "Invoice" (
  "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "propertyId" UUID NOT NULL REFERENCES "Property"("id"),
  "folioId" UUID NOT NULL UNIQUE REFERENCES "Folio"("id"),
  "invoiceNumber" TEXT NOT NULL UNIQUE,
  "status" "InvoiceStatus" NOT NULL DEFAULT 'ISSUED',
  "subtotal" DECIMAL(10,2) NOT NULL,
  "taxTotal" DECIMAL(10,2) NOT NULL DEFAULT 0,
  "discountTotal" DECIMAL(10,2) NOT NULL DEFAULT 0,
  "total" DECIMAL(10,2) NOT NULL,
  "amountPaid" DECIMAL(10,2) NOT NULL DEFAULT 0,
  "voidedAt" TIMESTAMPTZ, "voidReason" TEXT,
  "issuedAt" TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE "InvoiceItem" (
  "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "invoiceId" UUID NOT NULL REFERENCES "Invoice"("id"),
  "description" TEXT NOT NULL,
  "amount" DECIMAL(10,2) NOT NULL
);

CREATE TABLE "InvoiceSequence" (
  "propertyId" UUID PRIMARY KEY,
  "lastNumber" INT NOT NULL DEFAULT 0
);

CREATE TABLE "Expense" (
  "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "propertyId" UUID NOT NULL REFERENCES "Property"("id"),
  "category" "ExpenseCategory" NOT NULL,
  "description" TEXT NOT NULL,
  "amount" DECIMAL(10,2) NOT NULL,
  "paymentMethod" "PaymentMethod" NOT NULL,
  "reference" TEXT, "attachmentUrl" TEXT,
  "status" "ExpenseStatus" NOT NULL DEFAULT 'PENDING',
  "createdByUserId" UUID NOT NULL,
  "approvedByUserId" UUID, "approvedAt" TIMESTAMPTZ,
  "incurredAt" TIMESTAMPTZ NOT NULL DEFAULT now(),
  "createdAt" TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX "Expense_propertyId_incurredAt_idx" ON "Expense" ("propertyId", "incurredAt");

-- ── Phase 4 ──────────────────────────────────────────
CREATE TABLE "HousekeepingTask" (
  "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "propertyId" UUID NOT NULL REFERENCES "Property"("id"),
  "roomId" UUID NOT NULL REFERENCES "Room"("id"),
  "taskType" "HousekeepingTaskType" NOT NULL,
  "priority" "TaskPriority" NOT NULL DEFAULT 'NORMAL',
  "status" "HousekeepingTaskStatus" NOT NULL DEFAULT 'PENDING',
  "assignedToUserId" TEXT, "notes" TEXT,
  "startedAt" TIMESTAMPTZ, "completedAt" TIMESTAMPTZ, "verifiedByUserId" TEXT,
  "createdAt" TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX "HousekeepingTask_propertyId_status_idx" ON "HousekeepingTask" ("propertyId", "status");

CREATE TABLE "MaintenanceTicket" (
  "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "propertyId" UUID NOT NULL REFERENCES "Property"("id"),
  "roomId" UUID REFERENCES "Room"("id"),
  "areaDescription" TEXT,
  "issueType" "MaintenanceIssueType" NOT NULL,
  "priority" "TaskPriority" NOT NULL DEFAULT 'NORMAL',
  "status" "MaintenanceStatus" NOT NULL DEFAULT 'OPEN',
  "description" TEXT NOT NULL,
  "assignedTechnicianUserId" TEXT,
  "estimatedCost" DECIMAL(10,2), "actualCost" DECIMAL(10,2), "materialsUsed" TEXT,
  "reportedByUserId" UUID NOT NULL,
  "reportedAt" TIMESTAMPTZ NOT NULL DEFAULT now(),
  "completedAt" TIMESTAMPTZ, "notes" TEXT
);
CREATE INDEX "MaintenanceTicket_propertyId_status_idx" ON "MaintenanceTicket" ("propertyId", "status");

CREATE TABLE "Supplier" (
  "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "propertyId" UUID NOT NULL REFERENCES "Property"("id"),
  "name" TEXT NOT NULL, "contactName" TEXT, "phone" TEXT, "email" TEXT,
  "address" TEXT, "paymentTerms" TEXT,
  "createdAt" TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE "InventoryItem" (
  "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "propertyId" UUID NOT NULL REFERENCES "Property"("id"),
  "name" TEXT NOT NULL,
  "category" "InventoryCategory" NOT NULL,
  "sku" TEXT, "unit" TEXT NOT NULL,
  "costPrice" DECIMAL(10,2) NOT NULL,
  "sellingPrice" DECIMAL(10,2),
  "currentStock" DECIMAL(10,2) NOT NULL DEFAULT 0,
  "minStock" DECIMAL(10,2) NOT NULL DEFAULT 0,
  "maxStock" DECIMAL(10,2),
  "supplierId" UUID REFERENCES "Supplier"("id"),
  "createdAt" TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE ("propertyId", "name")
);
CREATE INDEX "InventoryItem_propertyId_currentStock_idx" ON "InventoryItem" ("propertyId", "currentStock");

CREATE TABLE "StockMovement" (
  "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "inventoryItemId" UUID NOT NULL REFERENCES "InventoryItem"("id"),
  "type" "StockMovementType" NOT NULL,
  "quantity" DECIMAL(10,2) NOT NULL,
  "reference" TEXT, "notes" TEXT,
  "createdByUserId" UUID NOT NULL,
  "createdAt" TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE "PurchaseOrder" (
  "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "propertyId" UUID NOT NULL REFERENCES "Property"("id"),
  "supplierId" UUID NOT NULL REFERENCES "Supplier"("id"),
  "status" "PurchaseOrderStatus" NOT NULL DEFAULT 'DRAFT',
  "orderedAt" TIMESTAMPTZ NOT NULL DEFAULT now(),
  "expectedDate" TIMESTAMPTZ, "notes" TEXT,
  "createdByUserId" UUID NOT NULL,
  "approvedByUserId" UUID, "approvedAt" TIMESTAMPTZ
);

CREATE TABLE "PurchaseOrderItem" (
  "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "purchaseOrderId" UUID NOT NULL REFERENCES "PurchaseOrder"("id"),
  "inventoryItemId" UUID NOT NULL REFERENCES "InventoryItem"("id"),
  "quantity" DECIMAL(10,2) NOT NULL,
  "unitCost" DECIMAL(10,2) NOT NULL
);

CREATE TABLE "GoodsReceipt" (
  "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "purchaseOrderId" UUID NOT NULL UNIQUE REFERENCES "PurchaseOrder"("id"),
  "receivedByUserId" UUID NOT NULL,
  "receivedAt" TIMESTAMPTZ NOT NULL DEFAULT now(),
  "notes" TEXT
);

-- ── Phase 5 ──────────────────────────────────────────
CREATE TABLE "MenuItem" (
  "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "propertyId" UUID NOT NULL REFERENCES "Property"("id"),
  "department" "PosDepartment" NOT NULL,
  "category" TEXT NOT NULL, "name" TEXT NOT NULL,
  "price" DECIMAL(10,2) NOT NULL,
  "isAvailable" BOOLEAN NOT NULL DEFAULT true,
  "createdAt" TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE ("propertyId", "department", "name")
);

CREATE TABLE "POSTable" (
  "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "propertyId" UUID NOT NULL REFERENCES "Property"("id"),
  "department" "PosDepartment" NOT NULL,
  "label" TEXT NOT NULL,
  "seatCount" INT NOT NULL DEFAULT 2,
  "status" "PosTableStatus" NOT NULL DEFAULT 'AVAILABLE',
  UNIQUE ("propertyId", "department", "label")
);

CREATE TABLE "POSOrder" (
  "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "propertyId" UUID NOT NULL REFERENCES "Property"("id"),
  "department" "PosDepartment" NOT NULL,
  "tableId" UUID REFERENCES "POSTable"("id"),
  "waiterUserId" UUID NOT NULL,
  "status" "PosOrderStatus" NOT NULL DEFAULT 'OPEN',
  "settlementMethod" "PosSettlementMethod",
  "settledAt" TIMESTAMPTZ,
  "createdAt" TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX "POSOrder_propertyId_status_idx" ON "POSOrder" ("propertyId", "status");

CREATE TABLE "POSOrderItem" (
  "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "orderId" UUID NOT NULL REFERENCES "POSOrder"("id"),
  "menuItemId" UUID NOT NULL REFERENCES "MenuItem"("id"),
  "quantity" INT NOT NULL,
  "unitPrice" DECIMAL(10,2) NOT NULL,
  "notes" TEXT
);

CREATE TABLE "LaundryOrder" (
  "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "propertyId" UUID NOT NULL REFERENCES "Property"("id"),
  "roomId" UUID NOT NULL REFERENCES "Room"("id"),
  "itemDescription" TEXT NOT NULL,
  "quantity" INT NOT NULL DEFAULT 1,
  "serviceType" "LaundryServiceType" NOT NULL,
  "price" DECIMAL(10,2) NOT NULL,
  "status" "LaundryStatus" NOT NULL DEFAULT 'RECEIVED',
  "chargedToRoom" BOOLEAN NOT NULL DEFAULT false,
  "createdAt" TIMESTAMPTZ NOT NULL DEFAULT now(),
  "deliveredAt" TIMESTAMPTZ
);

CREATE TABLE "Service" (
  "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "propertyId" UUID NOT NULL REFERENCES "Property"("id"),
  "name" TEXT NOT NULL,
  "price" DECIMAL(10,2) NOT NULL,
  "isActive" BOOLEAN NOT NULL DEFAULT true,
  "createdAt" TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE ("propertyId", "name")
);

CREATE TABLE "ServiceOrder" (
  "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "propertyId" UUID NOT NULL REFERENCES "Property"("id"),
  "serviceId" UUID NOT NULL REFERENCES "Service"("id"),
  "roomId" UUID REFERENCES "Room"("id"),
  "quantity" INT NOT NULL DEFAULT 1,
  "totalAmount" DECIMAL(10,2) NOT NULL,
  "chargedToRoom" BOOLEAN NOT NULL DEFAULT false,
  "createdByUserId" UUID NOT NULL,
  "createdAt" TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ── Phase 6 ──────────────────────────────────────────
CREATE TABLE "CorporateAccount" (
  "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "propertyId" UUID NOT NULL REFERENCES "Property"("id"),
  "companyName" TEXT NOT NULL, "contactName" TEXT, "email" TEXT, "phone" TEXT,
  "contractRate" DECIMAL(10,2), "creditLimit" DECIMAL(10,2),
  "paymentTerms" TEXT, "billingContact" TEXT,
  "createdAt" TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE ("propertyId", "companyName")
);

CREATE TABLE "TravelAgent" (
  "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "propertyId" UUID NOT NULL REFERENCES "Property"("id"),
  "name" TEXT NOT NULL, "contactName" TEXT, "email" TEXT, "phone" TEXT,
  "commissionPercent" DECIMAL(5,2) NOT NULL DEFAULT 0,
  "createdAt" TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE ("propertyId", "name")
);

CREATE TABLE "GroupBooking" (
  "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "propertyId" UUID NOT NULL REFERENCES "Property"("id"),
  "groupName" TEXT NOT NULL, "contactName" TEXT, "contactEmail" TEXT, "contactPhone" TEXT,
  "numberOfRooms" INT NOT NULL,
  "arrivalDate" TIMESTAMPTZ NOT NULL, "departureDate" TIMESTAMPTZ NOT NULL,
  "groupRate" DECIMAL(10,2), "depositAmount" DECIMAL(10,2), "billingArrangement" TEXT,
  "createdAt" TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Now that all three referenced tables exist, attach the FKs deferred from the Reservation table above.
ALTER TABLE "Reservation" ADD CONSTRAINT "Reservation_corporateAccountId_fkey" FOREIGN KEY ("corporateAccountId") REFERENCES "CorporateAccount"("id");
ALTER TABLE "Reservation" ADD CONSTRAINT "Reservation_travelAgentId_fkey" FOREIGN KEY ("travelAgentId") REFERENCES "TravelAgent"("id");
ALTER TABLE "Reservation" ADD CONSTRAINT "Reservation_groupBookingId_fkey" FOREIGN KEY ("groupBookingId") REFERENCES "GroupBooking"("id");

CREATE TABLE "Event" (
  "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "propertyId" UUID NOT NULL REFERENCES "Property"("id"),
  "eventType" TEXT NOT NULL, "name" TEXT NOT NULL, "capacity" INT NOT NULL,
  "eventDate" TIMESTAMPTZ NOT NULL, "startTime" TEXT, "endTime" TEXT,
  "setupDetails" TEXT, "cateringDetails" TEXT, "equipmentNeeded" TEXT,
  "price" DECIMAL(10,2) NOT NULL, "depositAmount" DECIMAL(10,2),
  "status" "EventStatus" NOT NULL DEFAULT 'INQUIRY',
  "contactName" TEXT, "contactPhone" TEXT,
  "createdAt" TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE "Feedback" (
  "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "propertyId" UUID NOT NULL REFERENCES "Property"("id"),
  "guestId" UUID REFERENCES "Guest"("id"),
  "stayId" UUID, -- deliberately no FK (see schema.prisma comment)
  "rating" INT NOT NULL,
  "category" "FeedbackCategory" NOT NULL DEFAULT 'OTHER',
  "comments" TEXT,
  "createdAt" TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE "Complaint" (
  "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "propertyId" UUID NOT NULL REFERENCES "Property"("id"),
  "guestId" UUID REFERENCES "Guest"("id"),
  "roomId" UUID REFERENCES "Room"("id"),
  "category" TEXT NOT NULL, "description" TEXT NOT NULL,
  "priority" "ComplaintPriority" NOT NULL DEFAULT 'NORMAL',
  "status" "ComplaintStatus" NOT NULL DEFAULT 'OPEN',
  "assignedToUserId" TEXT, "resolution" TEXT,
  "openedAt" TIMESTAMPTZ NOT NULL DEFAULT now(), "resolvedAt" TIMESTAMPTZ
);

CREATE TABLE "Notification" (
  "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "propertyId" UUID NOT NULL REFERENCES "Property"("id"),
  "userId" UUID, -- deliberately no FK (see schema.prisma comment)
  "type" "NotificationType" NOT NULL,
  "title" TEXT NOT NULL, "message" TEXT NOT NULL,
  "isRead" BOOLEAN NOT NULL DEFAULT false,
  "relatedId" TEXT,
  "createdAt" TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX "Notification_propertyId_userId_isRead_idx" ON "Notification" ("propertyId", "userId", "isRead");

CREATE TABLE "NightAudit" (
  "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "propertyId" UUID NOT NULL REFERENCES "Property"("id"),
  "businessDate" DATE NOT NULL,
  "status" "NightAuditStatus" NOT NULL DEFAULT 'COMPLETED',
  "roomRevenue" DECIMAL(10,2) NOT NULL, "otherRevenue" DECIMAL(10,2) NOT NULL, "totalRevenue" DECIMAL(10,2) NOT NULL,
  "roomsOccupied" INT NOT NULL, "roomsAvailable" INT NOT NULL, "occupancyPercent" DECIMAL(5,2) NOT NULL,
  "exceptions" JSONB NOT NULL,
  "startedByUserId" UUID NOT NULL,
  "completedAt" TIMESTAMPTZ NOT NULL DEFAULT now(),
  "reopenedByUserId" UUID, "reopenedAt" TIMESTAMPTZ, "reopenReason" TEXT,
  UNIQUE ("propertyId", "businessDate")
);

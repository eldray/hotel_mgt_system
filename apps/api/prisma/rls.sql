-- Row-Level Security policies — defense-in-depth tenant isolation.
-- Run this AFTER `prisma migrate deploy` (Prisma does not manage RLS).
-- The API sets `app.current_property_id` as a transaction-local setting
-- via `SET LOCAL` at the start of every request that touches tenant data.
-- The Super Admin service connection uses a separate DB role that
-- bypasses RLS (BYPASSRLS) and must never be reachable from tenant-facing code.

-- Example for one table; repeat the same pattern for every tenant-owned
-- table added in later phases (Room, Reservation, Invoice, ...).

ALTER TABLE "Setting" ENABLE ROW LEVEL SECURITY;
CREATE POLICY setting_isolation ON "Setting"
  USING ("propertyId" = current_setting('app.current_property_id', true)::uuid);

ALTER TABLE "AuditLog" ENABLE ROW LEVEL SECURITY;
CREATE POLICY auditlog_isolation ON "AuditLog"
  USING (
    "propertyId" IS NULL
    OR "propertyId" = current_setting('app.current_property_id', true)::uuid
  );

ALTER TABLE "UserProperty" ENABLE ROW LEVEL SECURITY;
CREATE POLICY userproperty_isolation ON "UserProperty"
  USING ("propertyId" = current_setting('app.current_property_id', true)::uuid);

-- Property itself is scoped by tenantId, not propertyId:
ALTER TABLE "Property" ENABLE ROW LEVEL SECURITY;
CREATE POLICY property_isolation ON "Property"
  USING ("tenantId" = current_setting('app.current_tenant_id', true)::uuid);

-- ── Phase 2 tables ───────────────────────────────────
ALTER TABLE "RoomType" ENABLE ROW LEVEL SECURITY;
CREATE POLICY roomtype_isolation ON "RoomType"
  USING ("propertyId" = current_setting('app.current_property_id', true)::uuid);

ALTER TABLE "Room" ENABLE ROW LEVEL SECURITY;
CREATE POLICY room_isolation ON "Room"
  USING ("propertyId" = current_setting('app.current_property_id', true)::uuid);

-- Guest is tenant-scoped (shared across a hotel group's properties), so it
-- is isolated by tenantId, not propertyId — matching the schema comment.
ALTER TABLE "Guest" ENABLE ROW LEVEL SECURITY;
CREATE POLICY guest_isolation ON "Guest"
  USING ("tenantId" = current_setting('app.current_tenant_id', true)::uuid);

ALTER TABLE "Reservation" ENABLE ROW LEVEL SECURITY;
CREATE POLICY reservation_isolation ON "Reservation"
  USING ("propertyId" = current_setting('app.current_property_id', true)::uuid);

-- Stay has no propertyId column directly — it's scoped via its Room.
ALTER TABLE "Stay" ENABLE ROW LEVEL SECURITY;
CREATE POLICY stay_isolation ON "Stay"
  USING (
    "roomId" IN (
      SELECT id FROM "Room" WHERE "propertyId" = current_setting('app.current_property_id', true)::uuid
    )
  );

ALTER TABLE "Folio" ENABLE ROW LEVEL SECURITY;
CREATE POLICY folio_isolation ON "Folio"
  USING ("propertyId" = current_setting('app.current_property_id', true)::uuid);

ALTER TABLE "FolioItem" ENABLE ROW LEVEL SECURITY;
CREATE POLICY folioitem_isolation ON "FolioItem"
  USING (
    "folioId" IN (
      SELECT id FROM "Folio" WHERE "propertyId" = current_setting('app.current_property_id', true)::uuid
    )
  );

ALTER TABLE "Payment" ENABLE ROW LEVEL SECURITY;
CREATE POLICY payment_isolation ON "Payment"
  USING (
    "folioId" IN (
      SELECT id FROM "Folio" WHERE "propertyId" = current_setting('app.current_property_id', true)::uuid
    )
  );

-- ── Phase 3 tables ───────────────────────────────────
ALTER TABLE "Invoice" ENABLE ROW LEVEL SECURITY;
CREATE POLICY invoice_isolation ON "Invoice"
  USING ("propertyId" = current_setting('app.current_property_id', true)::uuid);

ALTER TABLE "InvoiceItem" ENABLE ROW LEVEL SECURITY;
CREATE POLICY invoiceitem_isolation ON "InvoiceItem"
  USING (
    "invoiceId" IN (
      SELECT id FROM "Invoice" WHERE "propertyId" = current_setting('app.current_property_id', true)::uuid
    )
  );

ALTER TABLE "InvoiceSequence" ENABLE ROW LEVEL SECURITY;
CREATE POLICY invoicesequence_isolation ON "InvoiceSequence"
  USING ("propertyId" = current_setting('app.current_property_id', true)::uuid);

ALTER TABLE "CashierShift" ENABLE ROW LEVEL SECURITY;
CREATE POLICY cashiershift_isolation ON "CashierShift"
  USING ("propertyId" = current_setting('app.current_property_id', true)::uuid);

ALTER TABLE "Expense" ENABLE ROW LEVEL SECURITY;
CREATE POLICY expense_isolation ON "Expense"
  USING ("propertyId" = current_setting('app.current_property_id', true)::uuid);

-- ── Phase 4 tables ───────────────────────────────────
ALTER TABLE "HousekeepingTask" ENABLE ROW LEVEL SECURITY;
CREATE POLICY housekeepingtask_isolation ON "HousekeepingTask"
  USING ("propertyId" = current_setting('app.current_property_id', true)::uuid);

ALTER TABLE "MaintenanceTicket" ENABLE ROW LEVEL SECURITY;
CREATE POLICY maintenanceticket_isolation ON "MaintenanceTicket"
  USING ("propertyId" = current_setting('app.current_property_id', true)::uuid);

ALTER TABLE "Supplier" ENABLE ROW LEVEL SECURITY;
CREATE POLICY supplier_isolation ON "Supplier"
  USING ("propertyId" = current_setting('app.current_property_id', true)::uuid);

ALTER TABLE "InventoryItem" ENABLE ROW LEVEL SECURITY;
CREATE POLICY inventoryitem_isolation ON "InventoryItem"
  USING ("propertyId" = current_setting('app.current_property_id', true)::uuid);

ALTER TABLE "StockMovement" ENABLE ROW LEVEL SECURITY;
CREATE POLICY stockmovement_isolation ON "StockMovement"
  USING (
    "inventoryItemId" IN (
      SELECT id FROM "InventoryItem" WHERE "propertyId" = current_setting('app.current_property_id', true)::uuid
    )
  );

ALTER TABLE "PurchaseOrder" ENABLE ROW LEVEL SECURITY;
CREATE POLICY purchaseorder_isolation ON "PurchaseOrder"
  USING ("propertyId" = current_setting('app.current_property_id', true)::uuid);

ALTER TABLE "PurchaseOrderItem" ENABLE ROW LEVEL SECURITY;
CREATE POLICY purchaseorderitem_isolation ON "PurchaseOrderItem"
  USING (
    "purchaseOrderId" IN (
      SELECT id FROM "PurchaseOrder" WHERE "propertyId" = current_setting('app.current_property_id', true)::uuid
    )
  );

ALTER TABLE "GoodsReceipt" ENABLE ROW LEVEL SECURITY;
CREATE POLICY goodsreceipt_isolation ON "GoodsReceipt"
  USING (
    "purchaseOrderId" IN (
      SELECT id FROM "PurchaseOrder" WHERE "propertyId" = current_setting('app.current_property_id', true)::uuid
    )
  );

-- ── Phase 5 tables ───────────────────────────────────
ALTER TABLE "MenuItem" ENABLE ROW LEVEL SECURITY;
CREATE POLICY menuitem_isolation ON "MenuItem"
  USING ("propertyId" = current_setting('app.current_property_id', true)::uuid);

ALTER TABLE "POSTable" ENABLE ROW LEVEL SECURITY;
CREATE POLICY postable_isolation ON "POSTable"
  USING ("propertyId" = current_setting('app.current_property_id', true)::uuid);

ALTER TABLE "POSOrder" ENABLE ROW LEVEL SECURITY;
CREATE POLICY posorder_isolation ON "POSOrder"
  USING ("propertyId" = current_setting('app.current_property_id', true)::uuid);

ALTER TABLE "POSOrderItem" ENABLE ROW LEVEL SECURITY;
CREATE POLICY posorderitem_isolation ON "POSOrderItem"
  USING (
    "orderId" IN (
      SELECT id FROM "POSOrder" WHERE "propertyId" = current_setting('app.current_property_id', true)::uuid
    )
  );

ALTER TABLE "LaundryOrder" ENABLE ROW LEVEL SECURITY;
CREATE POLICY laundryorder_isolation ON "LaundryOrder"
  USING ("propertyId" = current_setting('app.current_property_id', true)::uuid);

ALTER TABLE "Service" ENABLE ROW LEVEL SECURITY;
CREATE POLICY service_isolation ON "Service"
  USING ("propertyId" = current_setting('app.current_property_id', true)::uuid);

ALTER TABLE "ServiceOrder" ENABLE ROW LEVEL SECURITY;
CREATE POLICY serviceorder_isolation ON "ServiceOrder"
  USING ("propertyId" = current_setting('app.current_property_id', true)::uuid);

-- ── Phase 6 tables ───────────────────────────────────
ALTER TABLE "CorporateAccount" ENABLE ROW LEVEL SECURITY;
CREATE POLICY corporateaccount_isolation ON "CorporateAccount"
  USING ("propertyId" = current_setting('app.current_property_id', true)::uuid);

ALTER TABLE "TravelAgent" ENABLE ROW LEVEL SECURITY;
CREATE POLICY travelagent_isolation ON "TravelAgent"
  USING ("propertyId" = current_setting('app.current_property_id', true)::uuid);

ALTER TABLE "GroupBooking" ENABLE ROW LEVEL SECURITY;
CREATE POLICY groupbooking_isolation ON "GroupBooking"
  USING ("propertyId" = current_setting('app.current_property_id', true)::uuid);

ALTER TABLE "Event" ENABLE ROW LEVEL SECURITY;
CREATE POLICY event_isolation ON "Event"
  USING ("propertyId" = current_setting('app.current_property_id', true)::uuid);

ALTER TABLE "Feedback" ENABLE ROW LEVEL SECURITY;
CREATE POLICY feedback_isolation ON "Feedback"
  USING ("propertyId" = current_setting('app.current_property_id', true)::uuid);

ALTER TABLE "Complaint" ENABLE ROW LEVEL SECURITY;
CREATE POLICY complaint_isolation ON "Complaint"
  USING ("propertyId" = current_setting('app.current_property_id', true)::uuid);

ALTER TABLE "Notification" ENABLE ROW LEVEL SECURITY;
CREATE POLICY notification_isolation ON "Notification"
  USING ("propertyId" = current_setting('app.current_property_id', true)::uuid);

ALTER TABLE "NightAudit" ENABLE ROW LEVEL SECURITY;
CREATE POLICY nightaudit_isolation ON "NightAudit"
  USING ("propertyId" = current_setting('app.current_property_id', true)::uuid);

-- Create the restricted application DB role used by the API at runtime.
-- (Super Admin operations should use a *different*, BYPASSRLS role,
-- provisioned separately and never exposed via tenant-facing endpoints.)
-- Example:
-- CREATE ROLE staymaster_app LOGIN PASSWORD '...';
-- GRANT staymaster_app TO staymaster; -- adjust to your setup

-- Two separate hotel groups (Tenant A, Tenant B), one property each,
-- so we can prove RLS actually blocks cross-tenant visibility for real
-- rather than just trusting the policy definitions.

INSERT INTO "Tenant" (id, name) VALUES
  ('11111111-1111-1111-1111-111111111111', 'Tenant A Group'),
  ('22222222-2222-2222-2222-222222222222', 'Tenant B Group');

INSERT INTO "Property" (id, "tenantId", name, code) VALUES
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', '11111111-1111-1111-1111-111111111111', 'Lodge A', 'LODGEA'),
  ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', '22222222-2222-2222-2222-222222222222', 'Lodge B', 'LODGEB');

INSERT INTO "RoomType" (id, "propertyId", name, "baseRate") VALUES
  ('a0000000-0000-0000-0000-00000000000a', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'Standard', 300),
  ('b0000000-0000-0000-0000-00000000000b', 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'Standard', 400);

-- Property A gets 2 rooms of this type; Property B gets 1.
INSERT INTO "Room" (id, "propertyId", "roomTypeId", "roomNumber") VALUES
  ('a1000000-0000-0000-0000-000000000001', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'a0000000-0000-0000-0000-00000000000a', '101'),
  ('a1000000-0000-0000-0000-000000000002', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'a0000000-0000-0000-0000-00000000000a', '102'),
  ('b1000000-0000-0000-0000-000000000001', 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'b0000000-0000-0000-0000-00000000000b', '201');

INSERT INTO "Guest" (id, "tenantId", "firstName", "lastName") VALUES
  ('a2000000-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111', 'Ama', 'Mensah'),
  ('b2000000-0000-0000-0000-000000000001', '22222222-2222-2222-2222-222222222222', 'Kofi', 'Boateng');

-- Property A: 2 rooms of "Standard" type. Fill both with overlapping
-- reservations, then try a 3rd overlapping one — this should be REJECTED
-- by the availability logic (tested via the same COUNT query the
-- AvailabilityService runs), proving double-booking prevention for real.
INSERT INTO "Reservation" (id, "propertyId", "confirmationNumber", "guestId", "roomTypeId", "checkInDate", "checkOutDate", rate, status) VALUES
  ('a3000000-0000-0000-0000-000000000001', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'RES-A-0001', 'a2000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-00000000000a', '2026-10-01', '2026-10-05', 300, 'CONFIRMED'),
  ('a3000000-0000-0000-0000-000000000002', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'RES-A-0002', 'a2000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-00000000000a', '2026-10-02', '2026-10-06', 300, 'CONFIRMED');

INSERT INTO "Reservation" (id, "propertyId", "confirmationNumber", "guestId", "roomTypeId", "checkInDate", "checkOutDate", rate, status) VALUES
  ('b3000000-0000-0000-0000-000000000001', 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'RES-B-0001', 'b2000000-0000-0000-0000-000000000001', 'b0000000-0000-0000-0000-00000000000b', '2026-10-01', '2026-10-05', 400, 'CONFIRMED');

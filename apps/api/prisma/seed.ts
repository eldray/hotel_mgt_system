import { PrismaClient } from '@prisma/client';
import * as argon2 from 'argon2';

const prisma = new PrismaClient();

// module.action permission codes, curated from the spec's role access lists.
const PERMISSIONS: Array<{ code: string; module: string; action: string }> = [
  // Reservations / front desk
  ...perm('reservations', ['view', 'create', 'edit', 'delete', 'export', 'print']),
  ...perm('availability', ['view']),
  ...perm('rates', ['view', 'edit', 'manage']),
  ...perm('guests', ['view', 'create', 'edit']),
  ...perm('checkin', ['view', 'create']),
  ...perm('checkout', ['view', 'create']),
  ...perm('rooms', ['view', 'edit', 'manage']),
  // Housekeeping / maintenance
  ...perm('housekeeping', ['view', 'create', 'edit', 'manage']),
  ...perm('maintenance', ['view', 'create', 'edit', 'manage']),
  // Billing / finance
  ...perm('invoices', ['view', 'create', 'edit', 'void', 'export', 'print']),
  ...perm('payments', ['view', 'create', 'refund', 'export']),
  ...perm('expenses', ['view', 'create', 'edit', 'approve', 'export']),
  ...perm('financial_reports', ['view', 'export']),
  ...perm('cashier_shift', ['view', 'create', 'manage']),
  // Inventory / purchasing
  ...perm('inventory', ['view', 'create', 'edit', 'manage']),
  ...perm('suppliers', ['view', 'create', 'edit']),
  ...perm('purchases', ['view', 'create', 'approve']),
  // POS / restaurant
  ...perm('pos', ['view', 'create', 'manage']),
  ...perm('restaurant', ['view', 'manage']),
  // Platform / admin
  ...perm('users', ['view', 'create', 'edit', 'delete', 'manage']),
  ...perm('settings', ['view', 'edit', 'manage']),
  ...perm('audit_logs', ['view', 'export']),
  ...perm('tenants', ['view', 'create', 'edit', 'manage']),
  // Phase 6
  ...perm('corporate', ['view', 'create', 'edit']),
  ...perm('travel_agents', ['view', 'create', 'edit']),
  ...perm('group_bookings', ['view', 'create', 'edit']),
  ...perm('events', ['view', 'create', 'edit']),
  ...perm('feedback', ['view', 'create']),
  ...perm('complaints', ['view', 'create', 'edit', 'manage']),
  ...perm('notifications', ['view', 'manage']),
  ...perm('night_audit', ['view', 'create', 'manage']), // 'create' = run the audit, 'manage' = reopen it
];

function perm(module: string, actions: string[]) {
  return actions.map((action) => ({ code: `${module}.${action}`, module, action }));
}

// Default role → permission-code list, matching section 3 of the spec.
const DEFAULT_ROLES: Record<string, string[]> = {
  'Hotel Owner': [
    'settings.view', 'settings.edit',
    'financial_reports.view', 'financial_reports.export',
    'users.view', 'users.create', 'users.edit',
    'rooms.view', 'reservations.view',
    'expenses.view', 'expenses.approve',
    'inventory.view', 'purchases.approve',
    'night_audit.view', 'night_audit.manage',
  ],
  'General Manager': Object.keys(Object.fromEntries(PERMISSIONS.map((p) => [p.code, true])))
    .filter((code) => !code.startsWith('tenants.')), // full operational access, no platform config
  'Front Desk Manager': [
    'reservations.view', 'reservations.create', 'reservations.edit',
    'availability.view',
    'checkin.view', 'checkin.create', 'checkout.view', 'checkout.create',
    'guests.view', 'guests.create', 'guests.edit',
    'rooms.view', 'payments.view', 'payments.create',
    'invoices.view', 'invoices.create',
    'financial_reports.view',
    'corporate.view', 'corporate.create', 'corporate.edit',
    'travel_agents.view', 'travel_agents.create', 'travel_agents.edit',
    'group_bookings.view', 'group_bookings.create', 'group_bookings.edit',
    'events.view', 'events.create', 'events.edit',
    'feedback.view', 'feedback.create',
    'complaints.view', 'complaints.create', 'complaints.edit', 'complaints.manage',
    'notifications.view', 'notifications.manage',
    'night_audit.view', 'night_audit.create',
  ],
  Receptionist: [
    'reservations.view', 'reservations.create',
    'availability.view',
    'guests.view', 'guests.create',
    'checkin.view', 'checkin.create', 'checkout.view', 'checkout.create',
    'rooms.view', 'payments.view', 'payments.create',
    'invoices.view', 'invoices.create',
    'corporate.view', 'travel_agents.view', 'group_bookings.view', 'events.view',
    'feedback.create', 'complaints.view', 'complaints.create',
  ],
  'Reservations Officer': [
    'reservations.view', 'reservations.create', 'reservations.edit',
    'availability.view', 'rates.view', 'guests.view',
    'corporate.view', 'travel_agents.view', 'group_bookings.view', 'group_bookings.create',
  ],
  'Housekeeping Manager': [
    'housekeeping.view', 'housekeeping.create', 'housekeeping.edit', 'housekeeping.manage',
    'rooms.view', 'maintenance.view', 'maintenance.create',
  ],
  Housekeeper: ['housekeeping.view', 'housekeeping.edit'],
  Accountant: [
    'invoices.view', 'invoices.void',
    'payments.view', 'payments.refund',
    'expenses.view', 'financial_reports.view', 'financial_reports.export',
    'corporate.view', 'night_audit.view',
  ],
  'Store/Inventory Manager': [
    'inventory.view', 'inventory.create', 'inventory.edit', 'inventory.manage',
    'suppliers.view', 'suppliers.create', 'suppliers.edit',
    'purchases.view', 'purchases.create',
  ],
  'Restaurant/POS Manager': [
    'pos.view', 'pos.create', 'pos.manage', 'restaurant.view', 'restaurant.manage',
  ],
  Cashier: ['pos.view', 'pos.create', 'payments.view', 'payments.create', 'cashier_shift.view', 'cashier_shift.create'],
  'Maintenance Officer': ['maintenance.view', 'maintenance.create', 'maintenance.edit'],
};

async function main() {
  // 1. Permissions
  for (const p of PERMISSIONS) {
    await prisma.permission.upsert({
      where: { code: p.code },
      update: {},
      create: p,
    });
  }

  // 2. System default roles (tenantId = null → template roles every new tenant starts with)
  for (const [roleName, codes] of Object.entries(DEFAULT_ROLES)) {
    const role = await prisma.role.upsert({
      where: { id: `system-${slug(roleName)}` }, // deterministic id for idempotent seeding
      update: {},
      create: { id: `system-${slug(roleName)}`, name: roleName, isSystem: true, tenantId: null },
    });

    const perms = await prisma.permission.findMany({ where: { code: { in: codes } } });
    for (const perm of perms) {
      await prisma.rolePermission.upsert({
        where: { roleId_permissionId: { roleId: role.id, permissionId: perm.id } },
        update: {},
        create: { roleId: role.id, permissionId: perm.id },
      });
    }
  }

  // 3. Platform Super Admin (no tenant)
  const superAdminEmail = process.env.SEED_SUPER_ADMIN_EMAIL || 'admin@staymaster.local';
  const superAdminPassword = process.env.SEED_SUPER_ADMIN_PASSWORD || 'ChangeMe123!';
  await prisma.user.upsert({
    where: { email: superAdminEmail },
    update: {},
    create: {
      email: superAdminEmail,
      passwordHash: await argon2.hash(superAdminPassword),
      firstName: 'Super',
      lastName: 'Admin',
      isSuperAdmin: true,
    },
  });

  // 4. Demo tenant + property (development only — do NOT run against production)
  if (process.env.NODE_ENV !== 'production') {
    const tenant = await prisma.tenant.upsert({
      where: { id: 'demo-tenant' },
      update: {},
      create: { id: 'demo-tenant', name: 'Demo Hospitality Group', status: 'ACTIVE', plan: 'PROFESSIONAL' },
    });

    const property = await prisma.property.upsert({
      where: { tenantId_code: { tenantId: tenant.id, code: 'DEMO01' } },
      update: {},
      create: {
        tenantId: tenant.id,
        code: 'DEMO01',
        name: 'Demo Lodge',
        propertyType: 'LODGE',
        city: 'Accra',
        country: 'GH',
        currency: 'GHS',
      },
    });

    const ownerRole = await prisma.role.findUnique({ where: { id: 'system-hotel-owner' } });
    const demoOwnerEmail = 'owner@demolodge.local';
    const demoOwner = await prisma.user.upsert({
      where: { email: demoOwnerEmail },
      update: {},
      create: {
        email: demoOwnerEmail,
        passwordHash: await argon2.hash('ChangeMe123!'),
        firstName: 'Demo',
        lastName: 'Owner',
        tenantId: tenant.id,
      },
    });

    if (ownerRole) {
      await prisma.userProperty.upsert({
        where: { userId_propertyId: { userId: demoOwner.id, propertyId: property.id } },
        update: {},
        create: { userId: demoOwner.id, propertyId: property.id, roleId: ownerRole.id },
      });
    }

    // Phase 2 demo data: a couple of room types, a handful of rooms, and
    // one guest, so the reservation → check-in → folio → check-out flow
    // can be exercised end-to-end right after seeding (section 76).
    const standardType = await prisma.roomType.upsert({
      where: { propertyId_name: { propertyId: property.id, name: 'Standard Double' } },
      update: {},
      create: {
        propertyId: property.id,
        name: 'Standard Double',
        maxOccupancy: 2,
        bedType: 'Double',
        numberOfBeds: 1,
        baseRate: 350,
        description: 'Comfortable double room with en-suite bathroom.',
      },
    });

    const deluxeType = await prisma.roomType.upsert({
      where: { propertyId_name: { propertyId: property.id, name: 'Deluxe' } },
      update: {},
      create: {
        propertyId: property.id,
        name: 'Deluxe',
        maxOccupancy: 3,
        bedType: 'Queen',
        numberOfBeds: 1,
        baseRate: 550,
        description: 'Larger room with a seating area.',
      },
    });

    const roomsToCreate = [
      { roomNumber: '101', floor: '1', roomTypeId: standardType.id },
      { roomNumber: '102', floor: '1', roomTypeId: standardType.id },
      { roomNumber: '103', floor: '1', roomTypeId: standardType.id },
      { roomNumber: '201', floor: '2', roomTypeId: deluxeType.id },
      { roomNumber: '202', floor: '2', roomTypeId: deluxeType.id },
    ];
    for (const r of roomsToCreate) {
      await prisma.room.upsert({
        where: { propertyId_roomNumber: { propertyId: property.id, roomNumber: r.roomNumber } },
        update: {},
        create: { propertyId: property.id, ...r },
      });
    }

    await prisma.guest.upsert({
      where: { id: 'demo-guest-1' },
      update: {},
      create: {
        id: 'demo-guest-1',
        tenantId: tenant.id,
        firstName: 'Ama',
        lastName: 'Mensah',
        email: 'ama.mensah@example.com',
        phone: '+233200000000',
        guestType: 'INDIVIDUAL',
      },
    });

    // Phase 4 demo data: a supplier and a couple of inventory items, so
    // the purchasing -> goods-receipt -> stock-increment flow can be
    // exercised right after seeding, same as Phase 2's room/reservation data.
    const demoSupplier = await prisma.supplier.upsert({
      where: { id: 'demo-supplier-1' },
      update: {},
      create: {
        id: 'demo-supplier-1',
        propertyId: property.id,
        name: 'Accra Hospitality Supplies Ltd',
        contactName: 'Kwabena Owusu',
        phone: '+233244000000',
        email: 'sales@accrahospitalitysupplies.example',
      },
    });

    await prisma.inventoryItem.upsert({
      where: { propertyId_name: { propertyId: property.id, name: 'Bath Towels' } },
      update: {},
      create: {
        propertyId: property.id,
        name: 'Bath Towels',
        category: 'LINEN',
        unit: 'pcs',
        costPrice: 25,
        sellingPrice: 0,
        currentStock: 40,
        minStock: 10,
        supplierId: demoSupplier.id,
      },
    });

    await prisma.inventoryItem.upsert({
      where: { propertyId_name: { propertyId: property.id, name: 'Toilet Paper (pack)' } },
      update: {},
      create: {
        propertyId: property.id,
        name: 'Toilet Paper (pack)',
        category: 'TOILETRIES',
        unit: 'pack',
        costPrice: 15,
        currentStock: 8,
        minStock: 10, // deliberately below minStock, so /inventory-items/low-stock has something to show
        supplierId: demoSupplier.id,
      },
    });

    // Phase 5 demo data: a couple of restaurant menu items and a
    // configurable "other service", so the POS/room-charge and
    // services-catalog flows can be exercised right after seeding.
    await prisma.menuItem.upsert({
      where: { propertyId_department_name: { propertyId: property.id, department: 'RESTAURANT', name: 'Jollof Rice with Chicken' } },
      update: {},
      create: {
        propertyId: property.id,
        department: 'RESTAURANT',
        category: 'Mains',
        name: 'Jollof Rice with Chicken',
        price: 65,
      },
    });

    await prisma.service.upsert({
      where: { propertyId_name: { propertyId: property.id, name: 'Airport Pickup' } },
      update: {},
      create: {
        propertyId: property.id,
        name: 'Airport Pickup',
        price: 150,
      },
    });

    // Phase 6 demo data: a corporate account and a travel agent, so
    // reservations can be linked to them right after seeding.
    await prisma.corporateAccount.upsert({
      where: { propertyId_companyName: { propertyId: property.id, companyName: 'Savannah Traders Ltd' } },
      update: {},
      create: {
        propertyId: property.id,
        companyName: 'Savannah Traders Ltd',
        contactName: 'Yaw Boateng',
        email: 'accounts@savannahtraders.example',
        contractRate: 320,
        paymentTerms: 'Net 30',
      },
    });

    await prisma.travelAgent.upsert({
      where: { propertyId_name: { propertyId: property.id, name: 'Northern Routes Travel' } },
      update: {},
      create: {
        propertyId: property.id,
        name: 'Northern Routes Travel',
        contactName: 'Fati Alhassan',
        email: 'bookings@northernroutes.example',
        commissionPercent: 10,
      },
    });
  }

  console.log('Seed complete.');
}

function slug(s: string) {
  return s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

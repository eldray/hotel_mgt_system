import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_GUARD, APP_INTERCEPTOR } from '@nestjs/core';
import { JwtModule, JwtService } from '@nestjs/jwt';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';

import { PrismaModule } from './config/prisma.module';
import { JwtAuthGuard } from './modules/auth/jwt-auth.guard';
import { PermissionsGuard } from './common/guards/permissions.guard';
import { PlanFeatureGuard } from './common/guards/plan-feature.guard';
import { TenantStatusGuard } from './common/guards/tenant-status.guard';
import { AuditInterceptor } from './common/interceptors/audit.interceptor';

import { AuthModule } from './modules/auth/auth.module';
import { TenantsModule } from './modules/tenants/tenants.module';
import { PropertiesModule } from './modules/properties/properties.module';
import { UsersModule } from './modules/users/users.module';
import { RolesModule } from './modules/roles/roles.module';
import { SettingsModule } from './modules/settings/settings.module';
import { AuditModule } from './modules/audit/audit.module';
import { RoomTypesModule } from './modules/room-types/room-types.module';
import { RoomsModule } from './modules/rooms/rooms.module';
import { GuestsModule } from './modules/guests/guests.module';
import { ReservationsModule } from './modules/reservations/reservations.module';
import { FoliosModule } from './modules/folios/folios.module';
import { BillingModule } from './modules/billing/billing.module';
import { CashierShiftsModule } from './modules/cashier-shifts/cashier-shifts.module';
import { ExpensesModule } from './modules/expenses/expenses.module';
import { ReportsModule } from './modules/reports/reports.module';
import { HousekeepingModule } from './modules/housekeeping/housekeeping.module';
import { MaintenanceModule } from './modules/maintenance/maintenance.module';
import { SuppliersModule } from './modules/suppliers/suppliers.module';
import { InventoryModule } from './modules/inventory/inventory.module';
import { PurchasingModule } from './modules/purchasing/purchasing.module';
import { PosModule } from './modules/pos/pos.module';
import { LaundryModule } from './modules/laundry/laundry.module';
import { ServicesModule } from './modules/services/services.module';
import { CorporateAccountsModule } from './modules/corporate-accounts/corporate-accounts.module';
import { TravelAgentsModule } from './modules/travel-agents/travel-agents.module';
import { GroupBookingsModule } from './modules/group-bookings/group-bookings.module';
import { EventsModule } from './modules/events/events.module';
import { GuestRelationsModule } from './modules/guest-relations/guest-relations.module';
import { NotificationsModule } from './modules/notifications/notifications.module';
import { NightAuditModule } from './modules/night-audit/night-audit.module';
import { PlansModule } from './modules/plans/plans.module';
import { SelfSignupModule } from './modules/self-signup/self-signup.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    PrismaModule, // @Global() — provides PrismaService to every module below
    ThrottlerModule.forRoot([{ ttl: 60_000, limit: 100 }]), // basic rate limiting (section 50)
    JwtModule.register({}),
    AuthModule,
    SelfSignupModule,
    PlansModule,
    TenantsModule,
    PropertiesModule,
    UsersModule,
    RolesModule,
    SettingsModule,
    AuditModule,
    RoomTypesModule,
    RoomsModule,
    GuestsModule,
    NotificationsModule,
    ReservationsModule,
    FoliosModule,
    BillingModule,
    CashierShiftsModule,
    ExpensesModule,
    ReportsModule,
    HousekeepingModule,
    MaintenanceModule,
    SuppliersModule,
    InventoryModule,
    PurchasingModule,
    PosModule,
    LaundryModule,
    ServicesModule,
    CorporateAccountsModule,
    TravelAgentsModule,
    GroupBookingsModule,
    EventsModule,
    GuestRelationsModule,
    NightAuditModule,
  ],
  providers: [
    { provide: APP_GUARD, useClass: ThrottlerGuard },
    { provide: APP_GUARD, useClass: JwtAuthGuard }, // 1. authentication
    { provide: APP_GUARD, useClass: TenantStatusGuard }, // 2. is the tenant even allowed to use the app right now?
    { provide: APP_GUARD, useClass: PlanFeatureGuard }, // 3. is this feature included in their plan?
    { provide: APP_GUARD, useClass: PermissionsGuard }, // 4. does this specific user have this specific permission?
    { provide: APP_INTERCEPTOR, useClass: AuditInterceptor },
    JwtService,
  ],
})
export class AppModule {}

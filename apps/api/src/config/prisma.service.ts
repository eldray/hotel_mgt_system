import { Injectable, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';

@Injectable()
export class PrismaService extends PrismaClient implements OnModuleInit, OnModuleDestroy {
  async onModuleInit() {
    await this.$connect();
  }

  async onModuleDestroy() {
    await this.$disconnect();
  }

  /**
   * Runs `work` inside a transaction with Postgres session variables set,
   * so Row-Level Security policies (see prisma/rls.sql) scope every query
   * to the current tenant/property. This is the *second* layer of tenant
   * isolation — application code should also filter by propertyId
   * explicitly and never rely on RLS alone as the only check.
   */
  async withTenantContext<T>(
    params: { tenantId?: string | null; propertyId?: string | null },
    work: (tx: Omit<PrismaClient, '$connect' | '$disconnect' | '$on' | '$transaction' | '$use' | '$extends'>) => Promise<T>,
  ): Promise<T> {
    const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

    return this.$transaction(async (tx: any) => {
      // NOTE: `tx` is typed `any` here only because `prisma generate` could not
      // run in this sandbox (see README) — once generated, Prisma's own
      // $transaction overload infers `tx` as Prisma.TransactionClient
      // automatically and this annotation can be removed.
      if (params.tenantId) {
        if (!uuidPattern.test(params.tenantId)) {
          throw new Error('Invalid tenantId for RLS context');
        }
        await tx.$executeRawUnsafe(
          `SET LOCAL app.current_tenant_id = '${params.tenantId}'`,
        );
      }
      if (params.propertyId) {
        if (!uuidPattern.test(params.propertyId)) {
          throw new Error('Invalid propertyId for RLS context');
        }
        await tx.$executeRawUnsafe(
          `SET LOCAL app.current_property_id = '${params.propertyId}'`,
        );
      }
      return work(tx);
    });
  }
}

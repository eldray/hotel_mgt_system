import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../config/prisma.service';

@Injectable()
export class CashierShiftsService {
  constructor(private readonly prisma: PrismaService) {}

  async open(propertyId: string, cashierUserId: string, openingBalance: number) {
    return this.prisma.$transaction(async (tx: any) => {
      // Prevent two concurrent requests from opening duplicate shifts for
      // the same cashier at the same property.
      await tx.$queryRawUnsafe(
        'SELECT pg_advisory_xact_lock(hashtext($1), hashtext($2))',
        propertyId,
        cashierUserId,
      );
      const existingOpen = await tx.cashierShift.findFirst({
        where: { propertyId, cashierUserId, status: 'OPEN' },
      });
      if (existingOpen) {
        throw new BadRequestException('You already have an open cashier shift. Close it before opening a new one.');
      }
      return tx.cashierShift.create({
        data: { propertyId, cashierUserId, openingBalance },
      });
    });
  }

  // Reconciliation (section 28): expected cash = opening balance + cash
  // payments taken during this shift. Card/mobile-money/bank-transfer
  // payments are reported separately (they don't sit in the cash drawer),
  // but are still returned here so the closing screen can show the full
  // breakdown, not just cash.
  async close(
    propertyId: string,
    shiftId: string,
    closingActual: number,
    varianceReason?: string,
    cashierUserId?: string,
    canManageOthers = false,
  ) {
    return this.prisma.$transaction(async (tx: any) => {
      // Serialize closing against payments being posted to this shift.
      // recordPayment takes the same row lock before accepting a payment.
      await tx.$queryRawUnsafe('SELECT id FROM "CashierShift" WHERE id = $1 FOR UPDATE', shiftId);
      const shift = await tx.cashierShift.findUnique({
        where: { id: shiftId },
        include: { payments: true },
      });
      if (!shift || shift.propertyId !== propertyId) {
        throw new NotFoundException('Cashier shift not found.');
      }
      if (shift.status === 'CLOSED') {
        throw new BadRequestException('This cashier shift is already closed.');
      }
      if (cashierUserId && shift.cashierUserId !== cashierUserId && !canManageOthers) {
        throw new ForbiddenException('You can only close your own cashier shift.');
      }

      const cashTotal = shift.payments
        .filter((p: { method: string }) => p.method === 'CASH')
        .reduce((sum: number, p: { amount: any }) => sum + Number(p.amount), 0);
      const closingExpected = Number(shift.openingBalance) + cashTotal;
      const variance = Math.round((closingActual - closingExpected) * 100) / 100;

      if (variance !== 0 && !varianceReason) {
        throw new BadRequestException(
          `There is a variance of ${variance} between expected and actual cash. Provide a varianceReason to close this shift.`,
        );
      }

      const byMethod = groupPaymentsByMethod(shift.payments);
      const updated = await tx.cashierShift.update({
        where: { id: shiftId },
        data: {
          status: 'CLOSED',
          closingExpected,
          closingActual,
          variance,
          varianceReason,
          closedAt: new Date(),
        },
      });
      return { ...updated, paymentsByMethod: byMethod };
    });
  }

  async list(propertyId: string) {
    return this.prisma.cashierShift.findMany({
      where: { propertyId },
      orderBy: { openedAt: 'desc' },
    });
  }
}

function groupPaymentsByMethod(payments: { method: string; amount: any }[]) {
  const totals: Record<string, number> = {};
  for (const p of payments) {
    totals[p.method] = Math.round(((totals[p.method] ?? 0) + Number(p.amount)) * 100) / 100;
  }
  return totals;
}

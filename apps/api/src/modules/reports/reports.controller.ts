import { Controller, Get, Param, Query } from '@nestjs/common';
import { PrismaService } from '../../config/prisma.service';
import { RequirePermission } from '../../common/decorators/require-permission.decorator';

function dateRange(from?: string, to?: string) {
  return {
    ...(from ? { gte: new Date(from) } : {}),
    ...(to ? { lte: new Date(to) } : {}),
  };
}

@Controller('properties/:propertyId/reports')
export class ReportsController {
  constructor(private readonly prisma: PrismaService) {}

  // Daily revenue report (section 46): total invoiced per day within range.
  @Get('revenue-by-day')
  @RequirePermission('financial_reports.view')
  async revenueByDay(
    @Param('propertyId') propertyId: string,
    @Query('from') from?: string,
    @Query('to') to?: string,
  ) {
    const invoices = await this.prisma.invoice.findMany({
      where: {
        propertyId,
        status: { not: 'VOIDED' },
        ...(from || to ? { issuedAt: dateRange(from, to) } : {}),
      },
      select: { issuedAt: true, total: true },
    });

    const byDay: Record<string, number> = {};
    for (const inv of invoices) {
      const day = inv.issuedAt.toISOString().slice(0, 10);
      byDay[day] = Math.round(((byDay[day] ?? 0) + Number(inv.total)) * 100) / 100;
    }
    return Object.entries(byDay)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([date, total]) => ({ date, total }));
  }

  // Payment method breakdown (section 46/28): cash vs card vs mobile money etc.
  @Get('payment-methods')
  @RequirePermission('financial_reports.view')
  async paymentMethodBreakdown(
    @Param('propertyId') propertyId: string,
    @Query('from') from?: string,
    @Query('to') to?: string,
  ) {
    const payments = await this.prisma.payment.findMany({
      where: {
        folio: { propertyId },
        ...(from || to ? { createdAt: dateRange(from, to) } : {}),
      },
      select: { method: true, amount: true },
    });

    const byMethod: Record<string, number> = {};
    for (const p of payments) {
      byMethod[p.method] = Math.round(((byMethod[p.method] ?? 0) + Number(p.amount)) * 100) / 100;
    }
    return byMethod;
  }

  // Expense summary (section 30/46): approved spend by category.
  @Get('expenses-summary')
  @RequirePermission('financial_reports.view')
  async expensesSummary(
    @Param('propertyId') propertyId: string,
    @Query('from') from?: string,
    @Query('to') to?: string,
  ) {
    const expenses = await this.prisma.expense.findMany({
      where: {
        propertyId,
        status: 'APPROVED',
        ...(from || to ? { incurredAt: dateRange(from, to) } : {}),
      },
      select: { category: true, amount: true },
    });

    const byCategory: Record<string, number> = {};
    for (const e of expenses) {
      byCategory[e.category] = Math.round(((byCategory[e.category] ?? 0) + Number(e.amount)) * 100) / 100;
    }
    const total = Object.values(byCategory).reduce((sum, v) => sum + v, 0);
    return { byCategory, total: Math.round(total * 100) / 100 };
  }

  // Occupancy report (section 46): ADR/RevPAR/occupancy% per day, sourced
  // from completed Night Audit snapshots — the audit is the system of
  // record for "what happened on day X", not a live re-derivation.
  @Get('occupancy')
  @RequirePermission('financial_reports.view')
  async occupancy(
    @Param('propertyId') propertyId: string,
    @Query('from') from?: string,
    @Query('to') to?: string,
  ) {
    const audits = await this.prisma.nightAudit.findMany({
      where: {
        propertyId,
        ...(from || to ? { businessDate: dateRange(from, to) } : {}),
      },
      orderBy: { businessDate: 'asc' },
    });

    return audits.map((a: any) => {
      const roomsTotal = a.roomsOccupied + a.roomsAvailable;
      return {
        date: a.businessDate.toISOString().slice(0, 10),
        occupancyPercent: Number(a.occupancyPercent),
        roomsOccupied: a.roomsOccupied,
        roomsTotal,
        adr: a.roomsOccupied > 0 ? Math.round((Number(a.roomRevenue) / a.roomsOccupied) * 100) / 100 : 0,
        revPAR: roomsTotal > 0 ? Math.round((Number(a.roomRevenue) / roomsTotal) * 100) / 100 : 0,
      };
    });
  }

  // Booking source report (section 46/9): reservation count and estimated
  // room revenue (rate * nights) by source, e.g. walk-in vs OTA vs agent.
  @Get('booking-source')
  @RequirePermission('financial_reports.view')
  async bookingSource(
    @Param('propertyId') propertyId: string,
    @Query('from') from?: string,
    @Query('to') to?: string,
  ) {
    const reservations = await this.prisma.reservation.findMany({
      where: {
        propertyId,
        ...(from || to ? { createdAt: dateRange(from, to) } : {}),
      },
      select: { source: true, rate: true, checkInDate: true, checkOutDate: true },
    });

    const bySource: Record<string, { count: number; estimatedRevenue: number }> = {};
    for (const r of reservations) {
      const nights = Math.max(
        1,
        Math.round((r.checkOutDate.getTime() - r.checkInDate.getTime()) / (1000 * 60 * 60 * 24)),
      );
      const entry = bySource[r.source] ?? { count: 0, estimatedRevenue: 0 };
      entry.count += 1;
      entry.estimatedRevenue = Math.round((entry.estimatedRevenue + Number(r.rate) * nights) * 100) / 100;
      bySource[r.source] = entry;
    }
    return bySource;
  }
}

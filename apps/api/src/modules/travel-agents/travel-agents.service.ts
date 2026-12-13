import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../config/prisma.service';

export function computeNights(checkInDate: Date, checkOutDate: Date): number {
  return Math.max(1, Math.round((checkOutDate.getTime() - checkInDate.getTime()) / (1000 * 60 * 60 * 24)));
}

export function computeCommission(reservations: { rate: any; checkInDate: Date; checkOutDate: Date }[], commissionPercent: number) {
  const totalRoomRevenue = reservations.reduce(
    (sum, r) => sum + Number(r.rate) * computeNights(r.checkInDate, r.checkOutDate),
    0,
  );
  const commissionOwed = Math.round(totalRoomRevenue * (commissionPercent / 100) * 100) / 100;
  return { totalRoomRevenue: Math.round(totalRoomRevenue * 100) / 100, commissionOwed };
}

@Injectable()
export class TravelAgentsService {
  constructor(private readonly prisma: PrismaService) {}

  async commissionSummary(propertyId: string, agentId: string) {
    const agent = await this.prisma.travelAgent.findUniqueOrThrow({ where: { id: agentId } });
    const reservations = await this.prisma.reservation.findMany({
      where: { propertyId, travelAgentId: agentId, status: { in: ['CHECKED_OUT', 'COMPLETED'] } },
    });

    const { totalRoomRevenue, commissionOwed } = computeCommission(reservations, Number(agent.commissionPercent));

    return {
      agentId,
      bookingCount: reservations.length,
      totalRoomRevenue,
      commissionPercent: agent.commissionPercent,
      commissionOwed,
    };
  }
}

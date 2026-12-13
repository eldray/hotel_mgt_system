import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../config/prisma.service';

interface NotifyParams {
  propertyId: string;
  userId?: string;
  type:
    | 'BOOKING_CONFIRMATION'
    | 'BOOKING_CANCELLATION'
    | 'CHECKIN_REMINDER'
    | 'CHECKOUT_REMINDER'
    | 'PAYMENT_RECEIPT'
    | 'OUTSTANDING_BALANCE'
    | 'HOUSEKEEPING_ALERT'
    | 'MAINTENANCE_ALERT'
    | 'LOW_STOCK_ALERT'
    | 'SYSTEM_ALERT';
  title: string;
  message: string;
  relatedId?: string;
}

@Injectable()
export class NotificationsService {
  constructor(private readonly prisma: PrismaService) {}

  // The one method every other module calls to raise a notification —
  // deliberately just a DB insert, no email/SMS/WhatsApp dispatch (see
  // schema comment: the spec says not to hard-code a provider, and none
  // was named). A real deployment would add a queue worker that reads
  // unread rows here and fans them out through whatever provider that
  // specific hotel has configured.
  async notify(params: NotifyParams) {
    return this.prisma.notification.create({
      data: {
        propertyId: params.propertyId,
        userId: params.userId,
        type: params.type,
        title: params.title,
        message: params.message,
        relatedId: params.relatedId,
      },
    });
  }

  async list(propertyId: string, userId?: string, unreadOnly?: boolean) {
    return this.prisma.notification.findMany({
      where: {
        propertyId,
        ...(userId ? { userId } : {}),
        ...(unreadOnly ? { isRead: false } : {}),
      },
      orderBy: { createdAt: 'desc' },
      take: 100,
    });
  }

  async markRead(propertyId: string, notificationId: string) {
    return this.prisma.notification.updateMany({
      where: { id: notificationId, propertyId },
      data: { isRead: true },
    });
  }
}

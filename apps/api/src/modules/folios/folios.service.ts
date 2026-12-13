import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { randomBytes } from 'crypto';
import { PrismaService } from '../../config/prisma.service';
import { InvoicingService } from '../billing/invoicing.service';
import { AddFolioItemDto } from './dto/add-folio-item.dto';
import { RecordPaymentDto } from './dto/record-payment.dto';

// Charge types that increase what the guest owes vs. reduce it —
// used to compute the running balance (section 15).
const CHARGE_TYPES = ['ROOM_CHARGE', 'TAX', 'SERVICE', 'ADJUSTMENT'];
const CREDIT_TYPES = ['DISCOUNT', 'REFUND'];

@Injectable()
export class FoliosService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly invoicing: InvoicingService,
  ) {}

  private async getFolioForStay(propertyId: string, stayId: string) {
    const stay = await this.prisma.stay.findUnique({
      where: { id: stayId },
      include: { folio: { include: { items: true, payments: true } }, room: true, reservation: true },
    });
    if (!stay || stay.room.propertyId !== propertyId) {
      throw new NotFoundException('Stay not found.');
    }
    if (!stay.folio) {
      throw new NotFoundException('No folio exists for this stay.');
    }
    return stay;
  }

  async getFolio(propertyId: string, stayId: string) {
    const stay = await this.getFolioForStay(propertyId, stayId);
    return { ...stay.folio, balance: computeBalance(stay.folio!) };
  }

  async addItem(propertyId: string, stayId: string, dto: AddFolioItemDto) {
    const stay = await this.getFolioForStay(propertyId, stayId);
    const folioId = stay.folio!.id;

    return this.prisma.$transaction(async (tx: any) => {
      await tx.$queryRawUnsafe('SELECT id FROM "Folio" WHERE id = $1 FOR UPDATE', folioId);
      const currentFolio = await tx.folio.findUnique({ where: { id: folioId } });
      if (!currentFolio || currentFolio.status === 'CLOSED') {
        throw new BadRequestException('Cannot add charges to a closed folio.');
      }
      return tx.folioItem.create({ data: { folioId, ...dto } });
    });
  }

  async recordPayment(propertyId: string, stayId: string, dto: RecordPaymentDto) {
    const stay = await this.getFolioForStay(propertyId, stayId);
    const folioId = stay.folio!.id;

    return this.prisma.$transaction(async (tx: any) => {
      // Lock the folio so a concurrent checkout cannot close it while a
      // payment is being recorded. Lock the shift as well so a payment
      // cannot slip into a shift after its closing reconciliation snapshot.
      await tx.$queryRawUnsafe('SELECT id FROM "Folio" WHERE id = $1 FOR UPDATE', folioId);
      const currentFolio = await tx.folio.findUnique({ where: { id: folioId } });
      if (!currentFolio || currentFolio.status === 'CLOSED') {
        throw new BadRequestException('Cannot record a payment against a closed folio.');
      }

      if (dto.cashierShiftId) {
        await tx.$queryRawUnsafe(
          'SELECT id FROM "CashierShift" WHERE id = $1 FOR UPDATE',
          dto.cashierShiftId,
        );
        const shift = await tx.cashierShift.findUnique({ where: { id: dto.cashierShiftId } });
        if (!shift || shift.propertyId !== propertyId) {
          throw new NotFoundException('Cashier shift not found.');
        }
        if (shift.status !== 'OPEN') {
          throw new BadRequestException('Cannot record a payment against a closed cashier shift.');
        }
      }

      return tx.payment.create({
        data: {
          folioId,
          amount: dto.amount,
          method: dto.method,
          reference: dto.reference,
          cashierShiftId: dto.cashierShiftId,
          receiptNumber: generateReceiptNumber(),
        },
      });
    });
  }

  // Shared "charge to room" used by Restaurant/Bar POS, Laundry, and
  // Other Services (section 22): finds whoever is currently checked
  // into a room and adds a SERVICE line item to their open folio.
  // Deliberately looks up by roomId + "no departure yet" rather than by
  // stayId, since the caller (a waiter charging a meal, for instance)
  // knows the room number, not an internal stay ID.
  async chargeActiveStayByRoom(
    propertyId: string,
    roomId: string,
    params: { description: string; amount: number; department?: string },
  ) {
    const room = await this.prisma.room.findUnique({ where: { id: roomId } });
    if (!room || room.propertyId !== propertyId) {
      throw new NotFoundException('Room not found.');
    }

    const activeStay = await this.prisma.stay.findFirst({
      where: { roomId, actualDeparture: null },
      include: { folio: true },
    });
    if (!activeStay || !activeStay.folio) {
      throw new NotFoundException('No guest is currently checked into this room.');
    }
    const folioId = activeStay.folio.id;
    return this.prisma.$transaction(async (tx: any) => {
      await tx.$queryRawUnsafe('SELECT id FROM "Folio" WHERE id = $1 FOR UPDATE', folioId);
      const currentFolio = await tx.folio.findUnique({ where: { id: folioId } });
      if (!currentFolio || currentFolio.status === 'CLOSED') {
        throw new BadRequestException('Cannot charge a closed folio.');
      }

      return tx.folioItem.create({
        data: {
          folioId,
          type: 'SERVICE',
          description: params.description,
          amount: params.amount,
          department: params.department,
        },
      });
    });
  }

  // Check-out (section 14): closes the folio, generates the invoice
  // (section 26), marks the room dirty, and records departure. Guests
  // with an outstanding balance can still check out (e.g. corporate
  // direct-billing) — the balance carries forward as accounts
  // receivable; we surface it in the response rather than silently
  // dropping it, and the invoice status reflects it (ISSUED/PARTIALLY_PAID).
  async checkOut(propertyId: string, stayId: string) {
    const stay = await this.getFolioForStay(propertyId, stayId);
    if (stay.actualDeparture) {
      throw new BadRequestException('This stay has already been checked out.');
    }
    const folioId = stay.folio!.id;

    return this.prisma.$transaction(async (tx: any) => {
      // Serialize checkout with payment posting. Payments take this same
      // folio lock and re-read folio status before they are accepted.
      await tx.$queryRawUnsafe('SELECT id FROM "Folio" WHERE id = $1 FOR UPDATE', folioId);
      const currentFolio = await tx.folio.findUnique({
        where: { id: folioId },
        include: { items: true, payments: true },
      });
      if (!currentFolio || currentFolio.status === 'CLOSED') {
        throw new BadRequestException('This folio has already been closed.');
      }

      const balance = computeBalance(currentFolio);
      const amountPaid = currentFolio.payments.reduce(
        (sum: number, p: { amount: any }) => sum + Number(p.amount),
        0,
      );

      await tx.folio.update({ where: { id: folioId }, data: { status: 'CLOSED' } });
      await tx.stay.update({ where: { id: stayId }, data: { actualDeparture: new Date() } });
      await tx.room.update({ where: { id: stay.roomId }, data: { status: 'DIRTY' } });
      await tx.reservation.update({ where: { id: stay.reservationId }, data: { status: 'CHECKED_OUT' } });

      const invoice = await this.invoicing.createInvoiceFromFolio(tx, {
        propertyId,
        folioId,
        items: currentFolio.items,
        amountPaid,
      });

      return { stayId, closedAt: new Date(), outstandingBalance: balance, invoice };
    });
  }
}

export function computeBalance(folio: { items: { type: string; amount: any; voidedAt?: Date | null }[]; payments: { amount: any }[] }): number {
  const activeItems = folio.items.filter((i) => !i.voidedAt);
  const charges = activeItems
    .filter((i) => CHARGE_TYPES.includes(i.type))
    .reduce((sum, i) => sum + Number(i.amount), 0);
  const credits = activeItems
    .filter((i) => CREDIT_TYPES.includes(i.type))
    .reduce((sum, i) => sum + Number(i.amount), 0);
  const paid = folio.payments.reduce((sum, p) => sum + Number(p.amount), 0);
  return Math.round((charges - credits - paid) * 100) / 100;
}

function generateReceiptNumber(): string {
  const datePart = new Date().toISOString().slice(0, 10).replace(/-/g, '');
  const randomPart = randomBytes(3).toString('hex').toUpperCase();
  return `RCT-${datePart}-${randomPart}`;
}

import { Injectable } from '@nestjs/common';

const CHARGE_TYPES = ['ROOM_CHARGE', 'SERVICE', 'ADJUSTMENT'];
const TAX_TYPES = ['TAX'];
const DISCOUNT_TYPES = ['DISCOUNT'];

@Injectable()
export class InvoicingService {
  /**
   * Must be called from inside an existing `tx` transaction — it both
   * reads-and-increments the per-property sequence and creates the
   * Invoice, and those two things must be atomic or two concurrent
   * check-outs could be handed the same invoice number.
   */
  async createInvoiceFromFolio(
    tx: any,
    params: {
      propertyId: string;
      folioId: string;
      items: { type: string; description: string; amount: any; voidedAt: Date | null }[];
      amountPaid: number;
    },
  ) {
    const invoiceNumber = await this.nextInvoiceNumber(tx, params.propertyId);

    const activeItems = params.items.filter((i) => !i.voidedAt);
    const subtotal = sumByType(activeItems, CHARGE_TYPES);
    const taxTotal = sumByType(activeItems, TAX_TYPES);
    const discountTotal = sumByType(activeItems, DISCOUNT_TYPES);
    const total = round2(subtotal + taxTotal - discountTotal);
    const amountPaid = round2(params.amountPaid);

    const status =
      amountPaid <= 0 ? 'ISSUED' : amountPaid >= total ? 'PAID' : 'PARTIALLY_PAID';

    return tx.invoice.create({
      data: {
        propertyId: params.propertyId,
        folioId: params.folioId,
        invoiceNumber,
        status,
        subtotal,
        taxTotal,
        discountTotal,
        total,
        amountPaid,
        items: {
          create: activeItems.map((i) => ({
            description: i.description,
            amount: i.amount,
          })),
        },
      },
      include: { items: true },
    });
  }

  private async nextInvoiceNumber(tx: any, propertyId: string): Promise<string> {
    const property = await tx.property.findUniqueOrThrow({ where: { id: propertyId } });

    const sequence = await tx.invoiceSequence.upsert({
      where: { propertyId },
      update: { lastNumber: { increment: 1 } },
      create: { propertyId, lastNumber: 1 },
    });

    return `${property.code}-INV-${String(sequence.lastNumber).padStart(6, '0')}`;
  }
}

function sumByType(items: { type: string; amount: any }[], types: string[]): number {
  return round2(items.filter((i) => types.includes(i.type)).reduce((sum, i) => sum + Number(i.amount), 0));
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

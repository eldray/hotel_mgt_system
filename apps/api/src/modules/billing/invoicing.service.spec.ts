import { InvoicingService } from './invoicing.service';

// A minimal stateful fake standing in for a Prisma transaction client.
// It behaves like a real DB for exactly the 3 calls this service makes
// (property lookup, sequence upsert, invoice create) — nothing here
// re-implements InvoicingService's own math; that logic runs for real.
function makeFakeTx(propertyCode: string) {
  const sequences: Record<string, number> = {};
  const invoices: any[] = [];

  return {
    property: {
      findUniqueOrThrow: async () => ({ code: propertyCode }),
    },
    invoiceSequence: {
      upsert: async ({ where }: any) => {
        const current = sequences[where.propertyId] ?? 0;
        const next = current + 1;
        sequences[where.propertyId] = next;
        return { propertyId: where.propertyId, lastNumber: next };
      },
    },
    invoice: {
      create: async ({ data }: any) => {
        const record = { ...data, items: data.items.create };
        invoices.push(record);
        return record;
      },
    },
    _invoices: invoices, // exposed for assertions only
  };
}

describe('InvoicingService.createInvoiceFromFolio (section 26)', () => {
  const service = new InvoicingService();

  it('computes subtotal, tax, discount, and total correctly from folio items', async () => {
    const tx = makeFakeTx('LODGEA');
    const invoice = await service.createInvoiceFromFolio(tx, {
      propertyId: 'prop-1',
      folioId: 'folio-1',
      amountPaid: 0,
      items: [
        { type: 'ROOM_CHARGE', description: 'Room charge — 2 nights', amount: 700, voidedAt: null },
        { type: 'TAX', description: 'VAT', amount: 87.5, voidedAt: null },
        { type: 'DISCOUNT', description: 'Loyalty discount', amount: 50, voidedAt: null },
      ],
    });

    expect(invoice.subtotal).toBe(700);
    expect(invoice.taxTotal).toBe(87.5);
    expect(invoice.discountTotal).toBe(50);
    expect(invoice.total).toBe(737.5); // 700 + 87.5 - 50
  });

  it('sets status ISSUED when nothing has been paid yet', async () => {
    const tx = makeFakeTx('LODGEA');
    const invoice = await service.createInvoiceFromFolio(tx, {
      propertyId: 'prop-1',
      folioId: 'folio-1',
      amountPaid: 0,
      items: [{ type: 'ROOM_CHARGE', description: 'Room', amount: 500, voidedAt: null }],
    });
    expect(invoice.status).toBe('ISSUED');
  });

  it('sets status PARTIALLY_PAID when payment is less than the total', async () => {
    const tx = makeFakeTx('LODGEA');
    const invoice = await service.createInvoiceFromFolio(tx, {
      propertyId: 'prop-1',
      folioId: 'folio-1',
      amountPaid: 200,
      items: [{ type: 'ROOM_CHARGE', description: 'Room', amount: 500, voidedAt: null }],
    });
    expect(invoice.status).toBe('PARTIALLY_PAID');
  });

  it('sets status PAID when payment covers the full total', async () => {
    const tx = makeFakeTx('LODGEA');
    const invoice = await service.createInvoiceFromFolio(tx, {
      propertyId: 'prop-1',
      folioId: 'folio-1',
      amountPaid: 500,
      items: [{ type: 'ROOM_CHARGE', description: 'Room', amount: 500, voidedAt: null }],
    });
    expect(invoice.status).toBe('PAID');
  });

  it('excludes voided folio items from every total', async () => {
    const tx = makeFakeTx('LODGEA');
    const invoice = await service.createInvoiceFromFolio(tx, {
      propertyId: 'prop-1',
      folioId: 'folio-1',
      amountPaid: 0,
      items: [
        { type: 'ROOM_CHARGE', description: 'Room', amount: 500, voidedAt: null },
        { type: 'SERVICE', description: 'Mistaken charge', amount: 9999, voidedAt: new Date() },
      ],
    });
    expect(invoice.subtotal).toBe(500);
    expect(invoice.items).toHaveLength(1);
  });

  it('generates strictly increasing sequential invoice numbers per property, prefixed with the property code', async () => {
    const tx = makeFakeTx('LODGEA');
    const items = [{ type: 'ROOM_CHARGE', description: 'Room', amount: 100, voidedAt: null }];

    const first = await service.createInvoiceFromFolio(tx, { propertyId: 'prop-1', folioId: 'f1', amountPaid: 0, items });
    const second = await service.createInvoiceFromFolio(tx, { propertyId: 'prop-1', folioId: 'f2', amountPaid: 0, items });
    const third = await service.createInvoiceFromFolio(tx, { propertyId: 'prop-1', folioId: 'f3', amountPaid: 0, items });

    expect(first.invoiceNumber).toBe('LODGEA-INV-000001');
    expect(second.invoiceNumber).toBe('LODGEA-INV-000002');
    expect(third.invoiceNumber).toBe('LODGEA-INV-000003');
  });

  it('keeps separate sequences per property', async () => {
    const tx = makeFakeTx('LODGEA'); // same fake tx handles both property codes via the property lookup stub
    const itemsA = [{ type: 'ROOM_CHARGE', description: 'Room', amount: 100, voidedAt: null }];

    const propAInvoice1 = await service.createInvoiceFromFolio(tx, { propertyId: 'prop-A', folioId: 'fA1', amountPaid: 0, items: itemsA });
    const propBInvoice1 = await service.createInvoiceFromFolio(tx, { propertyId: 'prop-B', folioId: 'fB1', amountPaid: 0, items: itemsA });
    const propAInvoice2 = await service.createInvoiceFromFolio(tx, { propertyId: 'prop-A', folioId: 'fA2', amountPaid: 0, items: itemsA });

    // Both properties' sequences start at 1 independently, not sharing a global counter.
    expect(propAInvoice1.invoiceNumber).toBe('LODGEA-INV-000001');
    expect(propBInvoice1.invoiceNumber).toBe('LODGEA-INV-000001');
    expect(propAInvoice2.invoiceNumber).toBe('LODGEA-INV-000002');
  });
});

import { ConflictException } from '@nestjs/common';
import { SelfSignupService } from './self-signup.service';

function makeFakePrisma(existingUser: any = null) {
  const created: Record<string, any> = {};
  const tx = {
    tenant: { create: jest.fn().mockImplementation(({ data }: any) => { created.tenant = { id: 'tenant-1', ...data }; return created.tenant; }) },
    property: { create: jest.fn().mockImplementation(({ data }: any) => { created.property = { id: 'property-1', ...data }; return created.property; }) },
    user: { create: jest.fn().mockImplementation(({ data }: any) => { created.user = { id: 'user-1', ...data }; return created.user; }) },
    userProperty: { create: jest.fn().mockImplementation(({ data }: any) => { created.userProperty = data; return data; }) },
  };
  return {
    user: { findUnique: jest.fn().mockResolvedValue(existingUser) },
    $transaction: (fn: any) => fn(tx),
    _tx: tx,
    _created: created,
  } as any;
}

describe('SelfSignupService.register (section 55)', () => {
  const dto = {
    hotelName: 'Savannah Lodge',
    propertyCode: 'sav01',
    ownerFirstName: 'Ama',
    ownerLastName: 'Mensah',
    ownerEmail: 'ama@savannahlodge.example',
    ownerPassword: 'correct-password-123',
  } as any;

  it('creates a Tenant in TRIAL status with a plan and a 14-day trial window', async () => {
    const prisma = makeFakePrisma();
    const fakeAuth = { issueTokens: jest.fn().mockResolvedValue({ accessToken: 'at', refreshToken: 'rt' }) };
    const service = new SelfSignupService(prisma, fakeAuth as any);

    const result = await service.register(dto);

    expect(prisma._tx.tenant.create).toHaveBeenCalledWith(
      expect.objectContaining({ data: expect.objectContaining({ status: 'TRIAL', plan: 'STARTER' }) }),
    );
    const trialEndsAt: Date = prisma._tx.tenant.create.mock.calls[0][0].data.trialEndsAt;
    const daysFromNow = (trialEndsAt.getTime() - Date.now()) / (1000 * 60 * 60 * 24);
    expect(daysFromNow).toBeGreaterThan(13.9);
    expect(daysFromNow).toBeLessThan(14.1);
    expect(result.tenant.id).toBe('tenant-1');
  });

  it('ignores a client-supplied ENTERPRISE plan and always starts on STARTER', async () => {
    const prisma = makeFakePrisma();
    const fakeAuth = { issueTokens: jest.fn().mockResolvedValue({ accessToken: 'at', refreshToken: 'rt' }) };
    const service = new SelfSignupService(prisma, fakeAuth as any);

    await service.register({ ...dto, plan: 'ENTERPRISE' } as any);

    expect(prisma._tx.tenant.create).toHaveBeenCalledWith(
      expect.objectContaining({ data: expect.objectContaining({ plan: 'STARTER' }) }),
    );
  });

  it('links the Property to the newly created Tenant, and uppercases the property code', async () => {
    const prisma = makeFakePrisma();
    const fakeAuth = { issueTokens: jest.fn().mockResolvedValue({ accessToken: 'at', refreshToken: 'rt' }) };
    const service = new SelfSignupService(prisma, fakeAuth as any);

    await service.register(dto);

    expect(prisma._tx.property.create).toHaveBeenCalledWith(
      expect.objectContaining({ data: expect.objectContaining({ tenantId: 'tenant-1', code: 'SAV01' }) }),
    );
  });

  it('creates the owner User linked to the tenant, and a UserProperty with the Hotel Owner role', async () => {
    const prisma = makeFakePrisma();
    const fakeAuth = { issueTokens: jest.fn().mockResolvedValue({ accessToken: 'at', refreshToken: 'rt' }) };
    const service = new SelfSignupService(prisma, fakeAuth as any);

    await service.register(dto);

    expect(prisma._tx.user.create).toHaveBeenCalledWith(
      expect.objectContaining({ data: expect.objectContaining({ tenantId: 'tenant-1', email: dto.ownerEmail }) }),
    );
    // Password must never be stored in plaintext.
    expect(prisma._tx.user.create.mock.calls[0][0].data.passwordHash).not.toBe(dto.ownerPassword);

    expect(prisma._tx.userProperty.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ userId: 'user-1', propertyId: 'property-1', roleId: 'system-hotel-owner' }),
      }),
    );
  });

  it('auto-issues login tokens for the new owner', async () => {
    const prisma = makeFakePrisma();
    const fakeAuth = { issueTokens: jest.fn().mockResolvedValue({ accessToken: 'the-access-token', refreshToken: 'the-refresh-token' }) };
    const service = new SelfSignupService(prisma, fakeAuth as any);

    const result = await service.register(dto);

    expect(fakeAuth.issueTokens).toHaveBeenCalledWith('user-1', false);
    expect(result.accessToken).toBe('the-access-token');
    expect(result.refreshToken).toBe('the-refresh-token');
  });

  it('refuses to register when the email is already in use, and creates nothing', async () => {
    const prisma = makeFakePrisma({ id: 'existing-user' });
    const fakeAuth = { issueTokens: jest.fn() };
    const service = new SelfSignupService(prisma, fakeAuth as any);

    await expect(service.register(dto)).rejects.toThrow(ConflictException);
    expect(prisma._tx.tenant.create).not.toHaveBeenCalled();
    expect(fakeAuth.issueTokens).not.toHaveBeenCalled();
  });
});

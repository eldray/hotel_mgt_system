import { ConflictException, Injectable } from '@nestjs/common';
import * as argon2 from 'argon2';
import { PrismaService } from '../../config/prisma.service';
import { AuthService } from '../auth/auth.service';
import { RegisterHotelDto } from './dto/register-hotel.dto';

const TRIAL_LENGTH_DAYS = 14;
const OWNER_ROLE_ID = 'system-hotel-owner'; // seeded deterministic id, see prisma/seed.ts

@Injectable()
export class SelfSignupService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auth: AuthService,
  ) {}

  async register(dto: RegisterHotelDto) {
    const existingUser = await this.prisma.user.findUnique({ where: { email: dto.ownerEmail } });
    if (existingUser) {
      throw new ConflictException('An account with this email already exists. Try logging in instead.');
    }

    const passwordHash = await argon2.hash(dto.ownerPassword);
    const trialEndsAt = new Date(Date.now() + TRIAL_LENGTH_DAYS * 24 * 60 * 60 * 1000);

    const { tenant, property, user } = await this.prisma.$transaction(async (tx: any) => {
      const tenant = await tx.tenant.create({
        data: {
          name: dto.hotelName,
          status: 'TRIAL',
          // Public self-registration must never grant paid tiers.
          // Upgrades belong to trusted billing/admin workflows only.
          plan: 'STARTER',
          trialEndsAt,
        },
      });

      const property = await tx.property.create({
        data: {
          tenantId: tenant.id,
          name: dto.hotelName,
          code: dto.propertyCode.toUpperCase(),
        },
      });

      const user = await tx.user.create({
        data: {
          tenantId: tenant.id,
          email: dto.ownerEmail,
          passwordHash,
          firstName: dto.ownerFirstName,
          lastName: dto.ownerLastName,
        },
      });

      await tx.userProperty.create({
        data: { userId: user.id, propertyId: property.id, roleId: OWNER_ROLE_ID },
      });

      return { tenant, property, user };
    });

    // Auto-login so the new owner lands straight in the setup wizard
    // (section 56) instead of having to log in again right after signing up.
    const { accessToken, refreshToken } = await this.auth.issueTokens(user.id, false);

    return {
      tenant: { id: tenant.id, name: tenant.name, plan: tenant.plan, trialEndsAt: tenant.trialEndsAt },
      property: { id: property.id, name: property.name, code: property.code },
      user: { id: user.id, email: user.email },
      accessToken,
      refreshToken,
    };
  }
}

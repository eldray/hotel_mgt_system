import { Body, Controller, Get, Param, Post, Query } from '@nestjs/common';
import { PrismaService } from '../../config/prisma.service';
import { RequirePermission } from '../../common/decorators/require-permission.decorator';
import { CreateGuestDto } from './dto/create-guest.dto';

@Controller('properties/:propertyId/guests')
export class GuestsController {
  constructor(private readonly prisma: PrismaService) {}

  // Global-ish search within the tenant (section 58): partial match on
  // name/phone/email so front desk can find a returning guest fast.
  @Get()
  @RequirePermission('guests.view')
  async search(@Param('propertyId') propertyId: string, @Query('q') q?: string) {
    const property = await this.prisma.property.findUniqueOrThrow({ where: { id: propertyId } });
    return this.prisma.guest.findMany({
      where: {
        tenantId: property.tenantId,
        ...(q
          ? {
              OR: [
                { firstName: { contains: q, mode: 'insensitive' } },
                { lastName: { contains: q, mode: 'insensitive' } },
                { phone: { contains: q } },
                { email: { contains: q, mode: 'insensitive' } },
              ],
            }
          : {}),
      },
      take: 25,
      orderBy: { createdAt: 'desc' },
    });
  }

  @Post()
  @RequirePermission('guests.create')
  async create(@Param('propertyId') propertyId: string, @Body() dto: CreateGuestDto) {
    const property = await this.prisma.property.findUniqueOrThrow({ where: { id: propertyId } });
    return this.prisma.guest.create({ data: { tenantId: property.tenantId, ...dto } });
  }
}

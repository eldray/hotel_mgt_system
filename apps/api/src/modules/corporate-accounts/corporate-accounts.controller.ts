import { Body, Controller, Get, Param, Post } from '@nestjs/common';
import { PrismaService } from '../../config/prisma.service';
import { RequirePermission } from '../../common/decorators/require-permission.decorator';
import { CreateCorporateAccountDto } from './dto/create-corporate-account.dto';

@Controller('properties/:propertyId/corporate-accounts')
export class CorporateAccountsController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  @RequirePermission('corporate.view')
  async list(@Param('propertyId') propertyId: string) {
    return this.prisma.corporateAccount.findMany({ where: { propertyId }, orderBy: { companyName: 'asc' } });
  }

  @Post()
  @RequirePermission('corporate.create')
  async create(@Param('propertyId') propertyId: string, @Body() dto: CreateCorporateAccountDto) {
    return this.prisma.corporateAccount.create({ data: { propertyId, ...dto } });
  }
}

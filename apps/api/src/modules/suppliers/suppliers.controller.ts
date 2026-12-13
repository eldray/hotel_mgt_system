import { Body, Controller, Get, Param, Post } from '@nestjs/common';
import { PrismaService } from '../../config/prisma.service';
import { RequirePermission } from '../../common/decorators/require-permission.decorator';
import { CreateSupplierDto } from './dto/create-supplier.dto';

@Controller('properties/:propertyId/suppliers')
export class SuppliersController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  @RequirePermission('suppliers.view')
  async list(@Param('propertyId') propertyId: string) {
    return this.prisma.supplier.findMany({ where: { propertyId }, orderBy: { name: 'asc' } });
  }

  @Post()
  @RequirePermission('suppliers.create')
  async create(@Param('propertyId') propertyId: string, @Body() dto: CreateSupplierDto) {
    return this.prisma.supplier.create({ data: { propertyId, ...dto } });
  }
}

import { Body, Controller, Get, Param, Put, Query } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../config/prisma.service';
import { RequirePermission } from '../../common/decorators/require-permission.decorator';
import { UpsertSettingDto } from './dto/upsert-setting.dto';

// Generic settings store used by every module (general, billing, tax,
// notifications, POS, housekeeping, etc.) instead of one bespoke table
// per settings screen — matches section 64's "centralized settings".
@Controller('properties/:propertyId/settings')
export class SettingsController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  @RequirePermission('settings.view')
  async list(@Param('propertyId') propertyId: string, @Query('category') category?: string) {
    return this.prisma.setting.findMany({
      where: { propertyId, ...(category ? { category } : {}) },
    });
  }

  @Put()
  @RequirePermission('settings.edit')
  async upsert(@Param('propertyId') propertyId: string, @Body() dto: UpsertSettingDto) {
    const value = dto.value as Prisma.InputJsonValue;

    return this.prisma.setting.upsert({
      where: { propertyId_category_key: { propertyId, category: dto.category, key: dto.key } },
      update: { value },
      create: { propertyId, category: dto.category, key: dto.key, value },
    });
  }
}
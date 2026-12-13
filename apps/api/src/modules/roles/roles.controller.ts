import { Controller, Get, Param } from '@nestjs/common';
import { PrismaService } from '../../config/prisma.service';
import { RequirePermission } from '../../common/decorators/require-permission.decorator';

@Controller('tenants/:tenantId/roles')
export class RolesController {
  constructor(private readonly prisma: PrismaService) {}

  // Returns system default roles (usable by every tenant) plus any
  // roles this tenant has customized/created of its own.
  @Get()
  @RequirePermission('users.view')
  async list(@Param('tenantId') tenantId: string) {
    return this.prisma.role.findMany({
      where: { OR: [{ isSystem: true }, { tenantId }] },
      include: { permissions: { include: { permission: true } } },
    });
  }
}

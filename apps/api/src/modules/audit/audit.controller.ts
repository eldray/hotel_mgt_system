import { Controller, Get, Param, Query } from '@nestjs/common';
import { PrismaService } from '../../config/prisma.service';
import { RequirePermission } from '../../common/decorators/require-permission.decorator';

@Controller('properties/:propertyId/audit-logs')
export class AuditController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  @RequirePermission('audit_logs.view')
  async list(
    @Param('propertyId') propertyId: string,
    @Query('take') take = '50',
    @Query('cursor') cursor?: string,
  ) {
    return this.prisma.auditLog.findMany({
      where: { propertyId },
      orderBy: { createdAt: 'desc' },
      take: Number(take),
      ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
      include: { user: { select: { firstName: true, lastName: true, email: true } } },
    });
  }
}

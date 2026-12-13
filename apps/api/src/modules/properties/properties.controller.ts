import { Body, Controller, ForbiddenException, Get, Param, Post, Req } from '@nestjs/common';
import { PrismaService } from '../../config/prisma.service';
import { CreatePropertyDto } from './dto/create-property.dto';

// NOTE: creating a Property is a tenant-level action (there is no
// :propertyId yet), so it deliberately does NOT use @RequirePermission —
// that decorator assumes a `/properties/:propertyId/...` route shape
// (see PermissionsGuard). Authorization here is checked manually instead.

@Controller('properties')
export class PropertiesController {
  constructor(private readonly prisma: PrismaService) {}

  // A user only sees properties they're assigned to (or all, if Super Admin).
  @Get()
  async list(@Req() req: any) {
    if (req.user?.isSuperAdmin) {
      return this.prisma.property.findMany();
    }
    return this.prisma.property.findMany({
      where: { users: { some: { userId: req.user.sub } } },
    });
  }

  // The caller's role and permission codes, used by the web app to show only allowed pages.
  @Get(':id/permissions')
  async permissions(@Param('id') id: string, @Req() req: any) {
    if (req.user?.isSuperAdmin) {
      const all = await this.prisma.permission.findMany();
      return { role: 'Super Admin', permissions: all.map((p: { code: string }) => p.code) };
    }
    const link = await this.prisma.userProperty.findUnique({
      where: { userId_propertyId: { userId: req.user.sub, propertyId: id } },
      include: { role: { include: { permissions: { include: { permission: true } } } } },
    });
    if (!link) throw new ForbiddenException('You do not have access to this property.');
    return {
      role: link.role.name,
      permissions: link.role.permissions.map((rp: { permission: { code: string } }) => rp.permission.code),
    };
  }

  @Get(':id')
  async get(@Param('id') id: string, @Req() req: any) {
    await this.assertAccess(req, id);
    return this.prisma.property.findUniqueOrThrow({ where: { id } });
  }

  @Post()
  async create(@Body() dto: CreatePropertyDto, @Req() req: any) {
    if (!req.user?.isSuperAdmin) {
      // Non-platform users may only create properties under their own tenant.
      // (Restricting this further to "Hotel Owner" specifically, once a
      // tenant-level role check exists, is a Phase 2 refinement.)
      const caller = await this.prisma.user.findUnique({ where: { id: req.user.sub } });
      if (caller?.tenantId !== dto.tenantId) {
        throw new ForbiddenException('Cannot create a property outside your own hotel group.');
      }
    }
    return this.prisma.property.create({ data: dto });
  }

  private async assertAccess(req: any, propertyId: string) {
    if (req.user?.isSuperAdmin) return;
    const link = await this.prisma.userProperty.findUnique({
      where: { userId_propertyId: { userId: req.user.sub, propertyId } },
    });
    if (!link) {
      throw new ForbiddenException('You do not have access to this property.');
    }
  }
}

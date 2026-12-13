import { Body, Controller, ForbiddenException, Get, Param, Post, Req } from '@nestjs/common';
import { PrismaService } from '../../config/prisma.service';
import { CreateTenantDto } from './dto/create-tenant.dto';
import { SuspendTenantDto } from './dto/suspend-tenant.dto';
import { ChangePlanDto } from './dto/change-plan.dto';
import { TenantsService } from './tenants.service';

// Platform-level resource: only the Super Admin manages tenants.
// (Hotel self-signup, section 55, calls a separate public registration
// flow — SelfSignupModule — that creates a Tenant + Property + owner
// User together — not this admin CRUD surface.)
@Controller('tenants')
export class TenantsController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly tenants: TenantsService,
  ) {}

  @Get()
  async list(@Req() req: any) {
    this.assertSuperAdmin(req);
    return this.prisma.tenant.findMany({ include: { properties: true } });
  }

  @Get(':id')
  async get(@Param('id') id: string, @Req() req: any) {
    this.assertSuperAdmin(req);
    return this.prisma.tenant.findUniqueOrThrow({ where: { id }, include: { properties: true } });
  }

  @Get(':id/usage')
  async usage(@Param('id') id: string, @Req() req: any) {
    this.assertSuperAdmin(req);
    return this.tenants.usage(id);
  }

  @Post()
  async create(@Body() dto: CreateTenantDto, @Req() req: any) {
    this.assertSuperAdmin(req);
    return this.prisma.tenant.create({ data: dto });
  }

  @Post(':id/suspend')
  async suspend(@Param('id') id: string, @Body() dto: SuspendTenantDto, @Req() req: any) {
    this.assertSuperAdmin(req);
    return this.tenants.suspend(id, dto.reason);
  }

  @Post(':id/activate')
  async activate(@Param('id') id: string, @Req() req: any) {
    this.assertSuperAdmin(req);
    return this.tenants.activate(id);
  }

  @Post(':id/plan')
  async changePlan(@Param('id') id: string, @Body() dto: ChangePlanDto, @Req() req: any) {
    this.assertSuperAdmin(req);
    return this.tenants.changePlan(id, dto.plan);
  }

  private assertSuperAdmin(req: any) {
    if (!req.user?.isSuperAdmin) {
      throw new ForbiddenException('Platform administration is restricted to Super Admins.');
    }
  }
}

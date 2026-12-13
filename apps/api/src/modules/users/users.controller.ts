import { Body, Controller, Get, Param, Post, Req } from '@nestjs/common';
import * as argon2 from 'argon2';
import { PrismaService } from '../../config/prisma.service';
import { RequirePermission } from '../../common/decorators/require-permission.decorator';
import { CreateUserDto } from './dto/create-user.dto';
import { AssignRoleDto } from './dto/assign-role.dto';
import { PlanLimitsService } from '../plans/plan-limits.service';

@Controller('properties/:propertyId/users')
export class UsersController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly planLimits: PlanLimitsService,
  ) {}

  @Get()
  @RequirePermission('users.view')
  async list(@Param('propertyId') propertyId: string) {
    return this.prisma.userProperty.findMany({
      where: { propertyId },
      include: { user: { select: { id: true, email: true, firstName: true, lastName: true, isActive: true } }, role: true },
    });
  }

  @Post()
  @RequirePermission('users.create')
  async create(@Param('propertyId') propertyId: string, @Body() dto: CreateUserDto, @Req() req: any) {
    const property = await this.prisma.property.findUniqueOrThrow({ where: { id: propertyId } });
    await this.planLimits.assertCanAddUser(property.tenantId);

    const user = await this.prisma.user.create({
      data: {
        tenantId: property.tenantId,
        email: dto.email,
        firstName: dto.firstName,
        lastName: dto.lastName,
        phone: dto.phone,
        // Temporary password — a real deployment should instead email an
        // invite link (section 44/45) rather than returning this directly.
        passwordHash: await argon2.hash(dto.temporaryPassword),
      },
    });

    await this.prisma.userProperty.create({
      data: { userId: user.id, propertyId, roleId: dto.roleId },
    });

    return { id: user.id, email: user.email };
  }

  @Post(':userId/role')
  @RequirePermission('users.manage')
  async assignRole(
    @Param('propertyId') propertyId: string,
    @Param('userId') userId: string,
    @Body() dto: AssignRoleDto,
  ) {
    return this.prisma.userProperty.update({
      where: { userId_propertyId: { userId, propertyId } },
      data: { roleId: dto.roleId },
    });
  }
}

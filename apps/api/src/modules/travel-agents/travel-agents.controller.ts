import { Body, Controller, Get, Param, Post } from '@nestjs/common';
import { PrismaService } from '../../config/prisma.service';
import { RequirePermission } from '../../common/decorators/require-permission.decorator';
import { CreateTravelAgentDto } from './dto/create-travel-agent.dto';
import { TravelAgentsService } from './travel-agents.service';

@Controller('properties/:propertyId/travel-agents')
export class TravelAgentsController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly travelAgents: TravelAgentsService,
  ) {}

  @Get()
  @RequirePermission('travel_agents.view')
  async list(@Param('propertyId') propertyId: string) {
    return this.prisma.travelAgent.findMany({ where: { propertyId }, orderBy: { name: 'asc' } });
  }

  @Post()
  @RequirePermission('travel_agents.create')
  async create(@Param('propertyId') propertyId: string, @Body() dto: CreateTravelAgentDto) {
    return this.prisma.travelAgent.create({ data: { propertyId, ...dto } });
  }

  @Get(':id/commission-summary')
  @RequirePermission('travel_agents.view')
  async commissionSummary(@Param('propertyId') propertyId: string, @Param('id') id: string) {
    return this.travelAgents.commissionSummary(propertyId, id);
  }
}

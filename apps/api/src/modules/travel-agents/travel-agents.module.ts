import { Module } from '@nestjs/common';
import { TravelAgentsController } from './travel-agents.controller';
import { TravelAgentsService } from './travel-agents.service';

@Module({
  controllers: [TravelAgentsController],
  providers: [TravelAgentsService],
})
export class TravelAgentsModule {}

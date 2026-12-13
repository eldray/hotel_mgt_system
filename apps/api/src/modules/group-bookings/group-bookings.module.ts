import { Module } from '@nestjs/common';
import { GroupBookingsController } from './group-bookings.controller';

@Module({
  controllers: [GroupBookingsController],
})
export class GroupBookingsModule {}

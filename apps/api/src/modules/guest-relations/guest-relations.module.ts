import { Module } from '@nestjs/common';
import { GuestRelationsController } from './guest-relations.controller';
import { GuestRelationsService } from './guest-relations.service';

@Module({
  controllers: [GuestRelationsController],
  providers: [GuestRelationsService],
})
export class GuestRelationsModule {}

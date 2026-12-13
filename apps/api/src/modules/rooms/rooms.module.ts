import { Module } from '@nestjs/common';
import { RoomsController } from './rooms.controller';
import { PlansModule } from '../plans/plans.module';

@Module({
  imports: [PlansModule],
  controllers: [RoomsController],
})
export class RoomsModule {}

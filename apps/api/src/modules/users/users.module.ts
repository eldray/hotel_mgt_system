import { Module } from '@nestjs/common';
import { UsersController } from './users.controller';
import { PlansModule } from '../plans/plans.module';

@Module({
  imports: [PlansModule],
  controllers: [UsersController],
})
export class UsersModule {}

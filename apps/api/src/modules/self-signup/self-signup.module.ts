import { Module } from '@nestjs/common';
import { SelfSignupController } from './self-signup.controller';
import { SelfSignupService } from './self-signup.service';
import { AuthModule } from '../auth/auth.module';

@Module({
  imports: [AuthModule],
  controllers: [SelfSignupController],
  providers: [SelfSignupService],
})
export class SelfSignupModule {}

import { Global, Module } from '@nestjs/common';
import { PrismaService } from './prisma.service';

// @Global() means any module in the app can inject PrismaService without
// listing this module in its own `imports` array — appropriate here since
// nearly every feature module needs DB access. Import this ONCE, in
// AppModule, exactly as done below.
@Global()
@Module({
  providers: [PrismaService],
  exports: [PrismaService],
})
export class PrismaModule {}

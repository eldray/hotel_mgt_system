import { Module } from '@nestjs/common';
import { CorporateAccountsController } from './corporate-accounts.controller';

@Module({
  controllers: [CorporateAccountsController],
})
export class CorporateAccountsModule {}

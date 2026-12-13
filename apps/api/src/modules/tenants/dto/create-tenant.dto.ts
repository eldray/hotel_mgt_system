import { IsEnum, IsOptional, IsString, MinLength } from 'class-validator';
import { SubscriptionPlan } from '@prisma/client';

export class CreateTenantDto {
  @IsString()
  @MinLength(2)
  name!: string;

  @IsOptional()
  @IsEnum(SubscriptionPlan)
  plan?: SubscriptionPlan;
}

import { IsEnum, IsInt, IsNumber, IsOptional, IsPositive, IsString, Min, MinLength } from 'class-validator';
import { LaundryServiceType } from '@prisma/client';

export class CreateLaundryOrderDto {
  @IsString()
  roomId!: string;

  @IsString()
  @MinLength(1)
  itemDescription!: string;

  @IsOptional()
  @IsInt()
  @Min(1)
  quantity?: number;

  @IsEnum(LaundryServiceType)
  serviceType!: LaundryServiceType;

  @IsNumber()
  @IsPositive()
  price!: number;
}

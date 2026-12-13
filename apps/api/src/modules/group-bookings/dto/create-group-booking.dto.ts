import { Type } from 'class-transformer';
import { IsDate, IsInt, IsNumber, IsOptional, IsPositive, IsString, Min, MinLength } from 'class-validator';

export class CreateGroupBookingDto {
  @IsString()
  @MinLength(1)
  groupName!: string;

  @IsOptional()
  @IsString()
  contactName?: string;

  @IsOptional()
  @IsString()
  contactEmail?: string;

  @IsOptional()
  @IsString()
  contactPhone?: string;

  @IsInt()
  @Min(1)
  numberOfRooms!: number;

  @Type(() => Date)
  @IsDate()
  arrivalDate!: Date;

  @Type(() => Date)
  @IsDate()
  departureDate!: Date;

  @IsOptional()
  @IsNumber()
  @IsPositive()
  groupRate?: number;

  @IsOptional()
  @IsNumber()
  @IsPositive()
  depositAmount?: number;

  @IsOptional()
  @IsString()
  billingArrangement?: string;
}

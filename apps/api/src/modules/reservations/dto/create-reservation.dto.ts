import { Type } from 'class-transformer';
import { IsDate, IsEnum, IsInt, IsNumber, IsOptional, IsString, Min } from 'class-validator';
import { BookingSource } from '@prisma/client';

export class CreateReservationDto {
  @IsString()
  guestId!: string;

  @IsString()
  roomTypeId!: string;

  @IsOptional()
  @IsString()
  roomId?: string; // if omitted, a room is auto-assigned at check-in

  @Type(() => Date)
  @IsDate()
  checkInDate!: Date;

  @Type(() => Date)
  @IsDate()
  checkOutDate!: Date;

  @IsOptional()
  @IsInt()
  @Min(1)
  adults?: number;

  @IsOptional()
  @IsInt()
  @Min(0)
  children?: number;

  @IsNumber()
  rate!: number;

  @IsOptional()
  @IsEnum(BookingSource)
  source?: BookingSource;

  @IsOptional()
  @IsString()
  specialRequests?: string;

  @IsOptional()
  @IsString()
  corporateAccountId?: string;

  @IsOptional()
  @IsString()
  travelAgentId?: string;

  @IsOptional()
  @IsString()
  groupBookingId?: string;
}

import { IsEmail, IsEnum, IsOptional, IsString, MinLength } from 'class-validator';
import { GuestType } from '@prisma/client';

export class CreateGuestDto {
  @IsString()
  @MinLength(1)
  firstName!: string;

  @IsString()
  @MinLength(1)
  lastName!: string;

  @IsOptional()
  @IsEmail()
  email?: string;

  @IsOptional()
  @IsString()
  phone?: string;

  @IsOptional()
  @IsEnum(GuestType)
  guestType?: GuestType;

  @IsOptional()
  @IsString()
  companyName?: string;
}

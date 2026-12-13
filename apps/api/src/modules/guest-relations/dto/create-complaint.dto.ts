import { IsEnum, IsOptional, IsString, MinLength } from 'class-validator';
import { ComplaintPriority } from '@prisma/client';

export class CreateComplaintDto {
  @IsOptional()
  @IsString()
  guestId?: string;

  @IsOptional()
  @IsString()
  roomId?: string;

  @IsString()
  @MinLength(1)
  category!: string;

  @IsString()
  @MinLength(1)
  description!: string;

  @IsOptional()
  @IsEnum(ComplaintPriority)
  priority?: ComplaintPriority;
}

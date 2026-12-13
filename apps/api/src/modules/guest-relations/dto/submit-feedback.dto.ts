import { IsEnum, IsInt, IsOptional, IsString, Max, Min } from 'class-validator';
import { FeedbackCategory } from '@prisma/client';

export class SubmitFeedbackDto {
  @IsOptional()
  @IsString()
  guestId?: string;

  @IsOptional()
  @IsString()
  stayId?: string;

  @IsInt()
  @Min(1)
  @Max(5)
  rating!: number;

  @IsOptional()
  @IsEnum(FeedbackCategory)
  category?: FeedbackCategory;

  @IsOptional()
  @IsString()
  comments?: string;
}

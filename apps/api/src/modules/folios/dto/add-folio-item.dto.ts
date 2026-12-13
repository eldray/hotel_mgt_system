import { IsEnum, IsNumber, IsOptional, IsString, MinLength } from 'class-validator';
import { FolioItemType } from '@prisma/client';

export class AddFolioItemDto {
  @IsEnum(FolioItemType)
  type!: FolioItemType;

  @IsString()
  @MinLength(1)
  description!: string;

  @IsNumber()
  amount!: number;

  @IsOptional()
  @IsString()
  department?: string;
}

import { IsEnum, IsNumber, IsOptional, IsPositive, IsString, MinLength } from 'class-validator';
import { PosDepartment } from '@prisma/client';

export class CreateMenuItemDto {
  @IsEnum(PosDepartment)
  department!: PosDepartment;

  @IsString()
  @MinLength(1)
  category!: string;

  @IsString()
  @MinLength(1)
  name!: string;

  @IsNumber()
  @IsPositive()
  price!: number;
}

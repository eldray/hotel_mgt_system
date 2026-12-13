import { IsEnum, IsInt, IsOptional, IsString, Min, MinLength } from 'class-validator';
import { PosDepartment } from '@prisma/client';

export class CreateTableDto {
  @IsEnum(PosDepartment)
  department!: PosDepartment;

  @IsString()
  @MinLength(1)
  label!: string;

  @IsOptional()
  @IsInt()
  @Min(1)
  seatCount?: number;
}

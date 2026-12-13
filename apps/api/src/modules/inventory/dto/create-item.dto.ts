import { IsEnum, IsNumber, IsOptional, IsString, Min, MinLength } from 'class-validator';
import { InventoryCategory } from '@prisma/client';

export class CreateInventoryItemDto {
  @IsString()
  @MinLength(1)
  name!: string;

  @IsEnum(InventoryCategory)
  category!: InventoryCategory;

  @IsOptional()
  @IsString()
  sku?: string;

  @IsString()
  unit!: string;

  @IsNumber()
  @Min(0)
  costPrice!: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  sellingPrice?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  minStock?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  maxStock?: number;

  @IsOptional()
  @IsString()
  supplierId?: string;
}

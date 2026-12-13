import { Type } from 'class-transformer';
import { ArrayMinSize, IsArray, IsEnum, IsInt, IsOptional, IsPositive, IsString, ValidateNested } from 'class-validator';
import { PosDepartment } from '@prisma/client';

class OrderItemInput {
  @IsString()
  menuItemId!: string;

  @IsInt()
  @IsPositive()
  quantity!: number;

  @IsOptional()
  @IsString()
  notes?: string;
}

export class CreateOrderDto {
  @IsEnum(PosDepartment)
  department!: PosDepartment;

  @IsOptional()
  @IsString()
  tableId?: string;

  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => OrderItemInput)
  items!: OrderItemInput[];
}

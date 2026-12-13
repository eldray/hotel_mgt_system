import { IsEnum, IsNumber, IsOptional, IsPositive, IsString } from 'class-validator';
import { StockMovementType } from '@prisma/client';

export class RecordStockMovementDto {
  @IsEnum(StockMovementType)
  type!: StockMovementType;

  // Always a positive magnitude — the sign/direction is derived from
  // `type` (see computeStockDelta), never supplied by the caller, so a
  // client can't accidentally increase stock via a "STOCK_OUT" call with
  // a negative number.
  @IsNumber()
  @IsPositive()
  quantity!: number;

  @IsOptional()
  @IsString()
  reference?: string;

  @IsOptional()
  @IsString()
  notes?: string;
}

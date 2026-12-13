import { IsOptional, IsString } from 'class-validator';

export class ReceiveGoodsDto {
  @IsOptional()
  @IsString()
  notes?: string;
}

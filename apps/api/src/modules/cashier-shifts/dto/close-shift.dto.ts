import { IsNumber, IsOptional, IsString, Min } from 'class-validator';

export class CloseShiftDto {
  @IsNumber()
  @Min(0)
  closingActual!: number;

  @IsOptional()
  @IsString()
  varianceReason?: string;
}

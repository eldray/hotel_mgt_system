import { IsBoolean, IsInt, IsOptional, IsString, Min, ValidateIf } from 'class-validator';

export class CreateServiceOrderDto {
  @IsString()
  serviceId!: string;

  @IsOptional()
  @IsInt()
  @Min(1)
  quantity?: number;

  @IsOptional()
  @IsBoolean()
  chargeToRoom?: boolean;

  @ValidateIf((o) => o.chargeToRoom === true)
  @IsString()
  roomId?: string;
}

import { IsBoolean, IsIn, IsOptional } from 'class-validator';

const STATUSES = ['RECEIVED', 'WASHING', 'DRYING', 'IRONING', 'READY', 'DELIVERED'];

export class UpdateLaundryStatusDto {
  @IsIn(STATUSES)
  status!: string;
}

export class DeliverLaundryDto {
  @IsOptional()
  @IsBoolean()
  chargeToRoom?: boolean;
}

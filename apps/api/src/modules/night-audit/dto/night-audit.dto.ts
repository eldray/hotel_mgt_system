import { Type } from 'class-transformer';
import { IsDate, IsString, MinLength } from 'class-validator';

export class RunAuditDto {
  @Type(() => Date)
  @IsDate()
  businessDate!: Date;
}

export class ReopenAuditDto {
  @Type(() => Date)
  @IsDate()
  businessDate!: Date;

  @IsString()
  @MinLength(3)
  reason!: string;
}

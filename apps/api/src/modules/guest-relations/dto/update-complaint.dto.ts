import { IsIn, IsOptional, IsString } from 'class-validator';

const STATUSES = ['OPEN', 'ASSIGNED', 'INVESTIGATING', 'RESOLVED', 'CLOSED'];

export class UpdateComplaintDto {
  @IsIn(STATUSES)
  status!: string;

  @IsOptional()
  @IsString()
  assignedToUserId?: string;

  @IsOptional()
  @IsString()
  resolution?: string;
}

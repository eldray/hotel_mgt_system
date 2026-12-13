import { IsIn, IsOptional, IsString } from 'class-validator';

const STATUSES = ['OPEN', 'ASSIGNED', 'IN_PROGRESS', 'WAITING_FOR_PARTS', 'COMPLETED', 'CLOSED'];

export class UpdateTicketStatusDto {
  @IsIn(STATUSES)
  status!: string;

  @IsOptional()
  @IsString()
  assignedTechnicianUserId?: string;
}

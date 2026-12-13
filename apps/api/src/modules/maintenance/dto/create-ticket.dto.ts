import { IsBoolean, IsEnum, IsOptional, IsString, MinLength } from 'class-validator';
import { MaintenanceIssueType, TaskPriority } from '@prisma/client';

export class CreateMaintenanceTicketDto {
  @IsOptional()
  @IsString()
  roomId?: string;

  @IsOptional()
  @IsString()
  areaDescription?: string;

  @IsEnum(MaintenanceIssueType)
  issueType!: MaintenanceIssueType;

  @IsOptional()
  @IsEnum(TaskPriority)
  priority?: TaskPriority;

  @IsString()
  @MinLength(1)
  description!: string;

  // If true and roomId is set, the room is immediately taken out of
  // service (AVAILABLE/DIRTY/etc -> MAINTENANCE) so it can't be booked
  // or checked into while broken (section 13's "cannot check into a room
  // marked out-of-order" depends on the room actually being flagged).
  @IsOptional()
  @IsBoolean()
  blockRoom?: boolean;
}

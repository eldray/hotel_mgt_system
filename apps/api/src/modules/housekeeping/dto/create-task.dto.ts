import { IsEnum, IsOptional, IsString } from 'class-validator';
import { HousekeepingTaskType, TaskPriority } from '@prisma/client';

export class CreateHousekeepingTaskDto {
  @IsString()
  roomId!: string;

  @IsEnum(HousekeepingTaskType)
  taskType!: HousekeepingTaskType;

  @IsOptional()
  @IsEnum(TaskPriority)
  priority?: TaskPriority;

  @IsOptional()
  @IsString()
  assignedToUserId?: string;

  @IsOptional()
  @IsString()
  notes?: string;
}

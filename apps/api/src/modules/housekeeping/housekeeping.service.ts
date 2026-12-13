import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../config/prisma.service';
import { CreateHousekeepingTaskDto } from './dto/create-task.dto';
import { assertValidManualTransition } from '../rooms/room-status.rules';

@Injectable()
export class HousekeepingService {
  constructor(private readonly prisma: PrismaService) {}

  async list(propertyId: string, status?: string) {
    return this.prisma.housekeepingTask.findMany({
      where: { propertyId, ...(status ? { status: status as any } : {}) },
      include: { room: true },
      orderBy: [{ priority: 'desc' }, { createdAt: 'asc' }],
    });
  }

  async create(propertyId: string, dto: CreateHousekeepingTaskDto) {
    const room = await this.prisma.room.findUnique({ where: { id: dto.roomId } });
    if (!room || room.propertyId !== propertyId) {
      throw new NotFoundException('Room not found.');
    }
    return this.prisma.housekeepingTask.create({ data: { propertyId, ...dto } });
  }

  private async getTask(propertyId: string, taskId: string) {
    const task = await this.prisma.housekeepingTask.findUnique({ where: { id: taskId }, include: { room: true } });
    if (!task || task.propertyId !== propertyId) {
      throw new NotFoundException('Housekeeping task not found.');
    }
    return task;
  }

  // DIRTY -> CLEANING when a cleaning task actually starts (section 7 flow).
  async start(propertyId: string, taskId: string) {
    const task = await this.getTask(propertyId, taskId);
    if (task.status !== 'PENDING') {
      throw new BadRequestException(`Task is ${task.status.toLowerCase()}, cannot start.`);
    }
    return this.prisma.$transaction(async (tx: any) => {
      if (task.room.status === 'DIRTY') {
        assertValidManualTransition(task.room.status, 'CLEANING');
        await tx.room.update({ where: { id: task.roomId }, data: { status: 'CLEANING' } });
      }
      return tx.housekeepingTask.update({
        where: { id: taskId },
        data: { status: 'IN_PROGRESS', startedAt: new Date() },
      });
    });
  }

  // CLEANING -> CLEAN when the task is marked done.
  async complete(propertyId: string, taskId: string) {
    const task = await this.getTask(propertyId, taskId);
    if (task.status !== 'IN_PROGRESS') {
      throw new BadRequestException(`Task is ${task.status.toLowerCase()}, cannot complete.`);
    }
    return this.prisma.$transaction(async (tx: any) => {
      if (task.room.status === 'CLEANING') {
        assertValidManualTransition(task.room.status, 'CLEAN');
        await tx.room.update({ where: { id: task.roomId }, data: { status: 'CLEAN' } });
      }
      return tx.housekeepingTask.update({
        where: { id: taskId },
        data: { status: 'COMPLETED', completedAt: new Date() },
      });
    });
  }

  // CLEAN -> INSPECTED on supervisor sign-off. A separate, explicit step
  // (not part of this workflow) later moves INSPECTED -> AVAILABLE via
  // the plain room-status endpoint, so a supervisor consciously releases
  // the room rather than it becoming bookable the instant it's inspected.
  async verify(propertyId: string, taskId: string, verifiedByUserId: string) {
    const task = await this.getTask(propertyId, taskId);
    if (task.status !== 'COMPLETED') {
      throw new BadRequestException(`Task is ${task.status.toLowerCase()}, cannot verify.`);
    }
    return this.prisma.$transaction(async (tx: any) => {
      if (task.room.status === 'CLEAN') {
        assertValidManualTransition(task.room.status, 'INSPECTED');
        await tx.room.update({ where: { id: task.roomId }, data: { status: 'INSPECTED' } });
      }
      return tx.housekeepingTask.update({
        where: { id: taskId },
        data: { status: 'VERIFIED', verifiedByUserId },
      });
    });
  }
}

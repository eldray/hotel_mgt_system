import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../config/prisma.service';
import { SubmitFeedbackDto } from './dto/submit-feedback.dto';
import { CreateComplaintDto } from './dto/create-complaint.dto';

export const COMPLAINT_STATUS_FLOW: Record<string, string[]> = {
  OPEN: ['ASSIGNED', 'CLOSED'],
  ASSIGNED: ['INVESTIGATING', 'OPEN'],
  INVESTIGATING: ['RESOLVED'],
  RESOLVED: ['CLOSED', 'INVESTIGATING'], // reopened if the guest isn't satisfied
  CLOSED: [],
};

export function assertValidComplaintTransition(from: string, to: string) {
  const allowed = COMPLAINT_STATUS_FLOW[from] ?? [];
  if (!allowed.includes(to)) {
    throw new BadRequestException(
      `Cannot move complaint from ${from} to ${to}. Allowed: ${allowed.join(', ') || 'none'}.`,
    );
  }
}

@Injectable()
export class GuestRelationsService {
  constructor(private readonly prisma: PrismaService) {}

  async submitFeedback(propertyId: string, dto: SubmitFeedbackDto) {
    return this.prisma.feedback.create({ data: { propertyId, ...dto } });
  }

  async listFeedback(propertyId: string) {
    return this.prisma.feedback.findMany({ where: { propertyId }, orderBy: { createdAt: 'desc' } });
  }

  async createComplaint(propertyId: string, dto: CreateComplaintDto) {
    return this.prisma.complaint.create({ data: { propertyId, ...dto } });
  }

  async listComplaints(propertyId: string, status?: string) {
    return this.prisma.complaint.findMany({
      where: { propertyId, ...(status ? { status: status as any } : {}) },
      orderBy: [{ priority: 'desc' }, { openedAt: 'asc' }],
    });
  }

  async updateComplaint(propertyId: string, complaintId: string, dto: { status: string; assignedToUserId?: string; resolution?: string }) {
    const complaint = await this.prisma.complaint.findUnique({ where: { id: complaintId } });
    if (!complaint || complaint.propertyId !== propertyId) {
      throw new NotFoundException('Complaint not found.');
    }
    assertValidComplaintTransition(complaint.status, dto.status);

    if (dto.status === 'RESOLVED' && !dto.resolution && !complaint.resolution) {
      throw new BadRequestException('A resolution note is required to mark a complaint resolved.');
    }

    return this.prisma.complaint.update({
      where: { id: complaintId },
      data: {
        status: dto.status as any,
        ...(dto.assignedToUserId ? { assignedToUserId: dto.assignedToUserId } : {}),
        ...(dto.resolution ? { resolution: dto.resolution } : {}),
        ...(dto.status === 'RESOLVED' ? { resolvedAt: new Date() } : {}),
      },
    });
  }
}

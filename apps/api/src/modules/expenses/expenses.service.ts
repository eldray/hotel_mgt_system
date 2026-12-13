import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../config/prisma.service';
import { CreateExpenseDto } from './dto/create-expense.dto';

@Injectable()
export class ExpensesService {
  constructor(private readonly prisma: PrismaService) {}

  async list(propertyId: string, status?: string) {
    return this.prisma.expense.findMany({
      where: { propertyId, ...(status ? { status: status as any } : {}) },
      orderBy: { incurredAt: 'desc' },
    });
  }

  async create(propertyId: string, createdByUserId: string, dto: CreateExpenseDto) {
    return this.prisma.expense.create({
      data: { propertyId, createdByUserId, ...dto },
    });
  }

  async decide(propertyId: string, expenseId: string, approvedByUserId: string, decision: 'APPROVED' | 'REJECTED') {
    const expense = await this.prisma.expense.findUnique({ where: { id: expenseId } });
    if (!expense || expense.propertyId !== propertyId) {
      throw new NotFoundException('Expense not found.');
    }
    if (expense.status !== 'PENDING') {
      throw new BadRequestException(`This expense has already been ${expense.status.toLowerCase()}.`);
    }
    return this.prisma.expense.update({
      where: { id: expenseId },
      data: { status: decision, approvedByUserId, approvedAt: new Date() },
    });
  }
}

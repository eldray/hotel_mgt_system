import { Body, Controller, Get, Param, Post, Query, Req } from '@nestjs/common';
import { ExpensesService } from './expenses.service';
import { RequirePermission } from '../../common/decorators/require-permission.decorator';
import { CreateExpenseDto } from './dto/create-expense.dto';
import { DecideExpenseDto } from './dto/decide-expense.dto';

@Controller('properties/:propertyId/expenses')
export class ExpensesController {
  constructor(private readonly expenses: ExpensesService) {}

  @Get()
  @RequirePermission('expenses.view')
  async list(@Param('propertyId') propertyId: string, @Query('status') status?: string) {
    return this.expenses.list(propertyId, status);
  }

  @Post()
  @RequirePermission('expenses.create')
  async create(@Param('propertyId') propertyId: string, @Body() dto: CreateExpenseDto, @Req() req: any) {
    return this.expenses.create(propertyId, req.user.sub, dto);
  }

  @Post(':id/decision')
  @RequirePermission('expenses.approve')
  async decide(
    @Param('propertyId') propertyId: string,
    @Param('id') id: string,
    @Body() dto: DecideExpenseDto,
    @Req() req: any,
  ) {
    return this.expenses.decide(propertyId, id, req.user.sub, dto.decision);
  }
}

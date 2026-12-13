import { IsIn } from 'class-validator';

export class DecideExpenseDto {
  @IsIn(['APPROVED', 'REJECTED'])
  decision!: 'APPROVED' | 'REJECTED';
}

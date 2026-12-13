import { IsEnum, IsOptional, IsString, ValidateIf } from 'class-validator';
import { PosSettlementMethod } from '@prisma/client';

export class SettleOrderDto {
  @IsEnum(PosSettlementMethod)
  method!: PosSettlementMethod;

  // Required only when settling via ROOM_CHARGE — validated at the DTO
  // level so a missing roomId fails with a clean 400 before hitting the
  // service, rather than surfacing as a confusing "room not found" later.
  @ValidateIf((o) => o.method === 'ROOM_CHARGE')
  @IsString()
  roomId?: string;
}

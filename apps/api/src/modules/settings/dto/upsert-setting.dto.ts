import { IsNotEmptyObject, IsString } from 'class-validator';

export class UpsertSettingDto {
  @IsString()
  category!: string;

  @IsString()
  key!: string;

  @IsNotEmptyObject()
  value!: Record<string, unknown> | unknown[];
}

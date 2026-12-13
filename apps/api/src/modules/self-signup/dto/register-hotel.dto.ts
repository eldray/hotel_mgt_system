import { IsEmail, IsString, MinLength } from 'class-validator';

export class RegisterHotelDto {
  @IsString()
  @MinLength(2)
  hotelName!: string;

  @IsString()
  @MinLength(2)
  propertyCode!: string;

  @IsString()
  @MinLength(2)
  ownerFirstName!: string;

  @IsString()
  @MinLength(2)
  ownerLastName!: string;

  @IsEmail()
  ownerEmail!: string;

  @IsString()
  @MinLength(8)
  ownerPassword!: string;

}

import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsString,
  MaxLength,
  ValidateNested,
} from 'class-validator';

/** One guest order: its number plus the secret key it was placed with. */
export class TrackOrderLookupDto {
  @IsString()
  @MaxLength(32)
  orderNumber!: string;

  @IsString()
  @MaxLength(64)
  token!: string;
}

export class TrackOrdersDto {
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(30)
  @ValidateNested({ each: true })
  @Type(() => TrackOrderLookupDto)
  orders!: TrackOrderLookupDto[];
}

/** A device's pre-key guest order: its number + the checkout phone it kept. */
export class ClaimGuestOrderDto {
  @IsString()
  @MaxLength(32)
  orderNumber!: string;

  @IsString()
  @MaxLength(32)
  phone!: string;
}

import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsString,
  MaxLength,
  ValidateNested,
} from 'class-validator';

/** One guest order: its number plus the phone used at checkout. */
export class TrackOrderLookupDto {
  @IsString()
  @MaxLength(32)
  orderNumber!: string;

  @IsString()
  @MaxLength(32)
  phone!: string;
}

export class TrackOrdersDto {
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(30)
  @ValidateNested({ each: true })
  @Type(() => TrackOrderLookupDto)
  orders!: TrackOrderLookupDto[];
}

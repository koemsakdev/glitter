import { ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsLatitude,
  IsLongitude,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';

/** Contact / delivery details a customer may correct before packing starts. */
export class UpdateOrderDetailsDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(60)
  customerName?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(20)
  customerPhone?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  deliveryAddress?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsLatitude()
  deliveryLat?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsLongitude()
  deliveryLng?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(500)
  note?: string;
}

/** The same, for a guest — proven by the order's secret key. */
export class GuestUpdateOrderDetailsDto extends UpdateOrderDetailsDto {
  @IsString()
  @MaxLength(32)
  orderNumber!: string;

  @IsString()
  @MaxLength(64)
  token!: string;
}

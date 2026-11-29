import { ApiProperty } from '@nestjs/swagger';
import {
  ArrayMaxSize,
  IsArray,
  IsOptional,
  IsString,
  MaxLength,
  MinLength,
} from 'class-validator';

/** Ask the AI to draft the store's About content (headline, story, highlights). */
export class GenerateAboutDto {
  @ApiProperty({ example: 'Glitter Shop' })
  @IsString()
  @MinLength(1)
  @MaxLength(120)
  declare shopName: string;

  @ApiProperty({
    description: "The owner's own words about the shop (what, where, why)",
    example:
      'Women fashion and bags in Phnom Penh since 2023, authentic brands, friendly service',
  })
  @IsString()
  @MinLength(3)
  @MaxLength(1000)
  declare notes: string;

  @ApiProperty({ required: false, example: ['Bags', 'Shoes'] })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(30)
  @IsString({ each: true })
  @MaxLength(80, { each: true })
  declare categories?: string[];

  @ApiProperty({ required: false, example: ['Toul Tom Pong, Phnom Penh'] })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(10)
  @IsString({ each: true })
  @MaxLength(160, { each: true })
  declare branches?: string[];
}

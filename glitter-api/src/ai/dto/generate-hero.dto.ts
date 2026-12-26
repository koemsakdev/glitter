import { ApiProperty } from '@nestjs/swagger';
import {
  ArrayMaxSize,
  IsArray,
  IsIn,
  IsOptional,
  IsString,
  MaxLength,
  MinLength,
} from 'class-validator';

export const HERO_TONES = ['elegant', 'friendly', 'bold', 'playful'] as const;
export const HERO_LAYOUTS = ['editorial', 'minimal'] as const;

/** Ask the AI to write the home page headline text (EN + KM). */
export class GenerateHeroDto {
  @ApiProperty({ example: 'Glitter Shop' })
  @IsString()
  @MinLength(1)
  @MaxLength(120)
  declare shopName: string;

  @ApiProperty({ enum: HERO_LAYOUTS })
  @IsIn(HERO_LAYOUTS)
  declare layout: (typeof HERO_LAYOUTS)[number];

  @ApiProperty({ enum: HERO_TONES })
  @IsIn(HERO_TONES)
  declare tone: (typeof HERO_TONES)[number];

  @ApiProperty({
    required: false,
    description: "Optional: the owner's own words (what's special, a sale…)",
    example: 'New summer bags just arrived',
  })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  declare notes?: string;

  @ApiProperty({ required: false, example: ['Bags', 'Shoes'] })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(30)
  @IsString({ each: true })
  @MaxLength(80, { each: true })
  declare categories?: string[];
}

import { ApiProperty } from '@nestjs/swagger';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsString,
  Matches,
} from 'class-validator';

/** File names (not paths) of uploads to delete; in-use files are skipped. */
export class DeleteImagesDto {
  @ApiProperty({ example: ['1781798149630-carousel.webp'] })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(200)
  @IsString({ each: true })
  @Matches(/^[^/\\]+$/, { each: true, message: 'Invalid file name' })
  declare names: string[];
}

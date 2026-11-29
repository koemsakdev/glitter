import { Module } from '@nestjs/common';
import { ImageOptimizationService } from '../common/services/image-optimization.service';
import { MediaUsageService } from './media-usage.service';
import { UploadsController } from './uploads.controller';

@Module({
  controllers: [UploadsController],
  providers: [ImageOptimizationService, MediaUsageService],
})
export class UploadsModule {}

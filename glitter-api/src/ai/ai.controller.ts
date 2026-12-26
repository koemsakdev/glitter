import {
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  Post,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiBody,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { Roles, RequirePermission } from '../auth/decorators/roles.decorator';
import { RolesGuard } from '../auth/guards/roles.guard';
import { AiService } from './ai.service';
import {
  GenerateBrandInfoDto,
  GenerateCategoryInfoDto,
} from './dto/generate-brand-info.dto';

import { GenerateProductInfoDto } from './dto/generate-product-info.dto';
import { GenerateAboutDto } from './dto/generate-about.dto';
import { GenerateHeroDto } from './dto/generate-hero.dto';

interface GenerateInfoResponse {
  data: {
    value: string;
    field: string;
  };
}

@ApiTags('AI')
@ApiBearerAuth()
@Controller('ai')
@UseGuards(RolesGuard)
@Roles('admin')
export class AiController {
  constructor(private readonly aiService: AiService) {}

  /**
   * Generate brand info (website URL or description)
   * POST /ai/brand
   */
  @RequirePermission('catalog.manage')
  @Post('brand')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Generate brand info with AI' })
  @ApiResponse({ status: 200 })
  async generateBrandInfo(
    @Body() dto: GenerateBrandInfoDto,
  ): Promise<GenerateInfoResponse> {
    const value = await this.aiService.generateBrandField(
      dto.name,
      dto.field,
      dto.language ?? 'en',
    );
    return { data: { value, field: dto.field } };
  }

  /**
   * Generate category info (description)
   * POST /ai/category
   */
  @RequirePermission('catalog.manage')
  @Post('category')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Generate category info with AI' })
  @ApiResponse({ status: 200 })
  async generateCategoryInfo(
    @Body() dto: GenerateCategoryInfoDto,
  ): Promise<GenerateInfoResponse> {
    const value = await this.aiService.generateCategoryField(
      dto.name,
      dto.field,
      dto.language ?? 'en',
    );
    return { data: { value, field: dto.field } };
  }

  /**
   * Draft the storefront About content (headline, story, highlights in EN+KM)
   * POST /ai/about
   */
  @RequirePermission('storefront.manage')
  @Post('about')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Draft the About us content with AI' })
  @ApiBody({ type: GenerateAboutDto })
  async generateAbout(@Body() dto: GenerateAboutDto) {
    return { data: await this.aiService.generateAbout(dto) };
  }

  /**
   * Draft the home page headline text (EN+KM) for the Editorial/Minimal layouts
   * POST /ai/hero
   */
  @RequirePermission('storefront.manage')
  @Post('hero')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Draft the home page headline text with AI' })
  @ApiBody({ type: GenerateHeroDto })
  async generateHero(@Body() dto: GenerateHeroDto) {
    return { data: await this.aiService.generateHero(dto) };
  }

  @RequirePermission('products.edit')
  @Post('product')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Generate product description or details using AI',
    description:
      'Generates a product description or details with optional brand/category context for relevance.',
  })
  @ApiBody({ type: GenerateProductInfoDto })
  @ApiResponse({
    status: 200,
    description: 'Generated text',
    schema: { example: { value: 'A refined leather shoulder bag...' } },
  })
  @UseGuards(RolesGuard)
  @Roles('admin')
  async generateProductInfo(
    @Body() dto: GenerateProductInfoDto,
  ): Promise<{ value: string }> {
    const value = await this.aiService.generateProductField(
      dto.name,
      dto.field,
      dto.language,
      { brandName: dto.brandName, categoryName: dto.categoryName },
    );
    return { value };
  }
}

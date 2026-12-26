import { Controller, Get, HttpCode, HttpStatus, Query } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { resolveBranchScope } from '../common/helpers/branch-scope.helper';
import { UserEntity } from '../users/entities/user.entity';
import { UseGuards } from '@nestjs/common';
import { Roles, RequirePermission } from '../auth/decorators/roles.decorator';
import { RolesGuard } from '../auth/guards/roles.guard';
import { DashboardService } from './dashboard.service';
import type { DashboardStatsResponse } from './types/dashboard.type';

@ApiTags('Dashboard')
@ApiBearerAuth()
@Controller('dashboard')
export class DashboardController {
  constructor(private readonly dashboardService: DashboardService) {}

  @RequirePermission('reports.view')
  @Get('stats')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Get dashboard statistics and recent activity',
    description:
      'Aggregated counts across products, brands, categories, and variants, plus a few recent products. Designed as a single efficient call for the dashboard home page.',
  })
  @ApiResponse({
    status: 200,
    description: 'Dashboard stats retrieved successfully',
    schema: {
      example: {
        data: {
          products: {
            total: 47,
            active: 32,
            draft: 12,
            outOfStock: 3,
            archived: 0,
          },
          brands: { total: 12, active: 11 },
          categories: { total: 8 },
          variants: {
            lowStockCount: 5,
            outOfStockCount: 3,
            totalStockUnits: 1250,
          },
          recentProducts: [],
          lowStockVariants: [],
        },
      },
    },
  })
  @UseGuards(RolesGuard)
  @Roles('admin', 'manager')
  async getStats(
    @CurrentUser() user: UserEntity,
    @Query('from') from?: string,
    @Query('to') to?: string,
    @Query('branchId') branchId?: string,
  ): Promise<{ data: DashboardStatsResponse }> {
    // Managers only ever see their own branch's sales; admins may filter.
    const stats: DashboardStatsResponse = await this.dashboardService.getStats(
      { from, to },
      resolveBranchScope(user, branchId),
    );
    return { data: stats };
  }

  /**
   * Low / out-of-stock alerts for the staff home. Open to cashiers; staff only
   * ever see their own branch (admins may pick one).
   */
  @Get('stock-alerts')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Low and out-of-stock alerts for a branch' })
  @UseGuards(RolesGuard)
  @Roles('admin', 'manager', 'cashier')
  async getStockAlerts(
    @CurrentUser() user: UserEntity,
    @Query('branchId') branchId?: string,
  ) {
    return {
      data: await this.dashboardService.getStockAlerts(
        resolveBranchScope(user, branchId),
      ),
    };
  }
}

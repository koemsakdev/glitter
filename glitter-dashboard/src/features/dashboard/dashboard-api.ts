import { apiClient } from '@/lib/api-client';
import type { DashboardStats } from '@/types/dashboard';

interface ApiEnvelope<T> {
    data: T;
}

/** Low / out-of-stock alerts for the staff home (cashier-safe). */
export interface StockAlerts {
    lowStock: DashboardStats['lowStockVariants'];
    lowStockCount: number;
    outOfStockCount: number;
}

export const dashboardApi = {
    async getStockAlerts(branchId?: string | null): Promise<StockAlerts> {
        const { data } = await apiClient.get<ApiEnvelope<StockAlerts>>(
            '/api/dashboard/stock-alerts',
            { params: branchId ? { branchId } : {} },
        );
        return data.data;
    },

    async getStats(
        range?: {
            from?: string;
            to?: string;
        },
        branchId?: string | null,
    ): Promise<DashboardStats> {
        const { data } = await apiClient.get<ApiEnvelope<DashboardStats>>(
            '/api/dashboard/stats',
            {
                params: {
                    from: range?.from,
                    to: range?.to,
                    ...(branchId ? { branchId } : {}),
                },
            },
        );
        return data.data;
    },
};
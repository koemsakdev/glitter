'use client';

import { useState } from 'react';
import { Clock, CreditCard, ShoppingCart, Users } from 'lucide-react';
import { ErrorState } from '@/components/feedback/error-state';
import { DashboardSkeleton } from '@/components/feedback/page-skeleton';
import {
    DateRangeFilter,
    RANGE_PRESETS,
    type DateRange,
} from '@/features/dashboard/components/date-range-filter';
import { CashierHome } from '@/features/dashboard/components/cashier-home';
import { LowStockCard } from '@/features/dashboard/components/low-stock-card';
import { AdminHome } from '@/features/dashboard/components/admin-home';
import { ManagerHome } from '@/features/dashboard/components/manager-home';
import { QuickActionsCard } from '@/features/dashboard/components/quick-actions-card';
import { RecentOrdersCard } from '@/features/dashboard/components/recent-orders-card';
import { SalesChart } from '@/features/dashboard/components/sales-chart';
import { StatCard } from '@/features/dashboard/components/stat-card';
import { TopProductsCard } from '@/features/dashboard/components/top-products-card';
import { WelcomeHeader } from '@/features/dashboard/components/welcome-header';
import { useDashboardStats } from '@/features/dashboard/use-dashboard';
import { formatPrice } from '@/lib/formatters';
import { useI18n } from '@/lib/i18n';
import { usePermission } from '@/lib/permissions';
import { useAuthStore } from '@/stores/auth-store';

/** "1 Nov – 29 Nov 2026" for a hand-picked range. */
function formatRangeLabel(r: DateRange, language: 'en' | 'km'): string {
    const f = (v: string, year: boolean) => {
        const [y, m, d] = v.split('-').map(Number);
        return new Date(y, m - 1, d).toLocaleDateString(
            language === 'km' ? 'km-KH' : 'en-US',
            {
                day: 'numeric',
                month: 'short',
                ...(year ? { year: 'numeric' } : {}),
            },
        );
    };
    return r.from === r.to
        ? f(r.from, true)
        : `${f(r.from, false)} – ${f(r.to, true)}`;
}

/** Whole days from an ISO date until now (null when there's no date). */
function daysSince(iso: string | null | undefined): number | null {
    return iso ? (Date.now() - new Date(iso).getTime()) / 86_400_000 : null;
}

function pctChange(cur: number, prev: number): number {
    if (prev > 0) return ((cur - prev) / prev) * 100;
    return cur > 0 ? 100 : 0;
}

export default function DashboardHomePage() {
    const { t, language } = useI18n();
    const role = useAuthStore((s) => s.user?.role);
    // The analytics home (and its stats endpoint) needs the reports
    // permission. Everyone else (cashiers) gets the counter home instead.
    const canViewStats = usePermission('reports.view');

    const [preset, setPreset] = useState('30d');
    const [range, setRange] = useState<DateRange>(() =>
        (
            RANGE_PRESETS.find((p) => p.key === '30d') ?? RANGE_PRESETS[3]
        ).range(),
    );

    const {
        data: stats,
        isLoading,
        isError,
        refetch,
    } = useDashboardStats(range, canViewStats);

    // Still hydrating the signed-in user.
    if (!role) return <DashboardSkeleton />;
    if (!canViewStats) return <CashierHome />;

    // First load only — afterwards data stays on screen while it refreshes.
    if (isLoading) return <DashboardSkeleton />;

    if (isError || !stats) {
        return (
            <ErrorState
                title={t('dashboard.errorTitle')}
                message={t('dashboard.errorMessage')}
                onRetry={() => void refetch()}
            />
        );
    }

    const { sales } = stats;
    // Empty period → offer the smallest preset that reaches the last sale.
    const daysSinceSale = daysSince(sales.lastSaleAt);
    const widenKey =
        daysSinceSale === null
            ? null
            : daysSinceSale < 29
              ? '30d'
              : daysSinceSale < 89
                ? '90d'
                : daysSinceSale < 364
                  ? 'year'
                  : 'all';
    const widenPreset = RANGE_PRESETS.find((p) => p.key === widenKey);
    function widen() {
        if (!widenPreset) return;
        setPreset(widenPreset.key);
        setRange(widenPreset.range());
    }
    const presetDef = RANGE_PRESETS.find((p) => p.key === preset);
    const rangeLabel = presetDef
        ? t(presetDef.label)
        : formatRangeLabel(range, language);

    const rangeFilter = (
        <DateRangeFilter
            value={preset}
            range={range}
            onChange={(key, next) => {
                setPreset(key);
                setRange(next);
            }}
        />
    );
    const chartEmpty = {
        lastSaleAt: sales.lastSaleAt,
        onWiden: widenPreset && widenPreset.key !== preset ? widen : undefined,
        widenLabel: widenPreset
            ? t('dashboard.empty.showRange').replace(
                  '{range}',
                  t(widenPreset.label),
              )
            : undefined,
    };

    if (role === 'admin') {
        return (
            <AdminHome
                stats={stats}
                rangeFilter={rangeFilter}
                rangeLabel={rangeLabel}
                chart={chartEmpty}
            />
        );
    }

    if (role === 'manager') {
        return (
            <ManagerHome
                stats={stats}
                rangeFilter={rangeFilter}
                rangeLabel={rangeLabel}
                chart={chartEmpty}
            />
        );
    }

    return (
        <div className="space-y-6">
            {/* Header & Quick Actions moved to the top for immediate access */}
            <WelcomeHeader
                action={
                    <DateRangeFilter
                        value={preset}
                        range={range}
                        onChange={(key, next) => {
                            setPreset(key);
                            setRange(next);
                        }}
                    />
                }
            />
            <QuickActionsCard />

            {/* Core KPIs */}
            <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
                <StatCard
                    title={t('dashboard.stats.revenue')}
                    value={formatPrice(sales.revenue)}
                    icon={CreditCard}
                    accent="pink"
                    trend={pctChange(sales.revenue, sales.prevRevenue)}
                    hint={t('dashboard.stats.vsPrev')}
                />
                <StatCard
                    title={t('dashboard.stats.ordersTotal')}
                    value={sales.orders}
                    icon={ShoppingCart}
                    accent="blue"
                    trend={pctChange(sales.orders, sales.prevOrders)}
                    hint={
                        sales.abandonedCheckouts
                            ? t('dashboard.stats.abandonedHint').replace(
                                  '{n}',
                                  String(sales.abandonedCheckouts),
                              )
                            : t('dashboard.stats.ordersHint').replace(
                                  '{aov}',
                                  formatPrice(sales.avgOrderValue),
                              )
                    }
                />
                <StatCard
                    title={t('dashboard.stats.pending')}
                    value={sales.pendingOrders}
                    icon={Clock}
                    accent="amber"
                    hint={t('dashboard.stats.pendingHint')}
                />
                <StatCard
                    title={t('dashboard.stats.customers')}
                    value={sales.customers}
                    icon={Users}
                    accent="emerald"
                    hint={t('dashboard.stats.customersHint')}
                />
            </div>

            {/* Trends & Urgent Actions (Low Stock) */}
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
                <div className="lg:col-span-2">
                    <SalesChart
                        data={stats.salesSeries}
                        granularity={stats.range.granularity}
                        rangeLabel={rangeLabel}
                        lastSaleAt={sales.lastSaleAt}
                        onWiden={
                            widenPreset && widenPreset.key !== preset
                                ? widen
                                : undefined
                        }
                        widenLabel={
                            widenPreset
                                ? t('dashboard.empty.showRange').replace(
                                      '{range}',
                                      t(widenPreset.label),
                                  )
                                : undefined
                        }
                    />
                </div>
                <LowStockCard
                    variants={stats.lowStockVariants}
                    outOfStockCount={stats.variants.outOfStockCount}
                />
            </div>

            {/* Operations & Performance */}
            <TopProductsCard
                title={t('dashboard.bestSelling.title')}
                subtitle={t('dashboard.bestSelling.subtitle')}
                countLabel={t('dashboard.sold')}
                emptyLabel={t('dashboard.empty.noBestSellers')}
                products={stats.bestSelling}
            />
            <RecentOrdersCard orders={stats.recentOrders} />
        </div>
    );
}

'use client';

import Link from 'next/link';
import type { ReactNode } from 'react';
import {
    AlertTriangle,
    ArrowRight,
    ChevronRight,
    Clock,
    CreditCard,
    PackageX,
    Receipt,
    ShoppingCart,
    Star,
    Store,
    Trophy,
    UserRound,
    type LucideIcon,
} from 'lucide-react';
import { LowStockCard } from '@/features/dashboard/components/low-stock-card';
import { RecentOrdersCard } from '@/features/dashboard/components/recent-orders-card';
import { SalesChart } from '@/features/dashboard/components/sales-chart';
import { StatCard } from '@/features/dashboard/components/stat-card';
import { TopProductsCard } from '@/features/dashboard/components/top-products-card';
import { useReviews } from '@/features/reviews/use-reviews';
import { formatLongDate } from '@/lib/date-formatters';
import { formatPrice } from '@/lib/formatters';
import { useI18n, type TranslationKey } from '@/lib/i18n';
import { usePermission } from '@/lib/permissions';
import { cn } from '@/lib/utils';
import { useAuthStore } from '@/stores/auth-store';
import type { DashboardStats, StaffSale } from '@/types/dashboard';

function pctChange(cur: number, prev: number): number {
    if (prev > 0) return ((cur - prev) / prev) * 100;
    return cur > 0 ? 100 : 0;
}

/** The order life-cycle, left to right, as a manager follows it. */
const PIPELINE: {
    key: keyof DashboardStats['ordersByStatus'];
    labelKey: TranslationKey;
    dot: string;
}[] = [
    { key: 'pending', labelKey: 'order.status.pending', dot: 'bg-amber-500' },
    { key: 'paid', labelKey: 'order.status.paid', dot: 'bg-blue-500' },
    {
        key: 'processing',
        labelKey: 'order.status.processing',
        dot: 'bg-violet-500',
    },
    { key: 'shipped', labelKey: 'order.status.shipped', dot: 'bg-cyan-500' },
    {
        key: 'completed',
        labelKey: 'order.status.completed',
        dot: 'bg-emerald-500',
    },
];

/**
 * Home for branch managers: how the branch is doing in the chosen period, the
 * order pipeline, what needs their attention (pending orders, stock, reviews),
 * staff sales and best sellers. Everything is limited to their branch.
 */
export function ManagerHome({
    stats,
    rangeFilter,
    rangeLabel,
    chart,
}: {
    stats: DashboardStats;
    /** The date-range picker (owned by the page). */
    rangeFilter: ReactNode;
    rangeLabel: string;
    /** Extra props for the sales chart's empty state. */
    chart: Pick<
        React.ComponentProps<typeof SalesChart>,
        'lastSaleAt' | 'onWiden' | 'widenLabel'
    >;
}) {
    const { t, language } = useI18n();
    const user = useAuthStore((s) => s.user);
    const canModerate = usePermission('reviews.moderate');
    const pendingReviews = useReviews(canModerate ? 'pending' : undefined);
    const reviewsToCheck = canModerate ? (pendingReviews.data?.total ?? 0) : 0;

    const { sales, ordersByStatus } = stats;
    const firstName = (user?.fullName || user?.username || '').split(' ')[0];
    const branchName =
        (language === 'km'
            ? user?.branch?.branchNameKm
            : user?.branch?.branchNameEn) || user?.branch?.branchNameEn;
    const pipelineTotal = PIPELINE.reduce(
        (n, p) => n + ordersByStatus[p.key],
        0,
    );

    const attention: {
        icon: LucideIcon;
        tone: string;
        label: string;
        count: number;
        href: string;
    }[] = [
        {
            icon: Clock,
            tone: 'bg-amber-50 text-amber-600 dark:bg-amber-500/10 dark:text-amber-300',
            label: t('manager.att.pending'),
            count: sales.pendingOrders,
            href: '/dashboard/orders?status=pending',
        },
        {
            icon: AlertTriangle,
            tone: 'bg-orange-50 text-orange-600 dark:bg-orange-500/10 dark:text-orange-300',
            label: t('manager.att.lowStock'),
            count: stats.variants.lowStockCount,
            href: '/dashboard/inventory',
        },
        {
            icon: PackageX,
            tone: 'bg-red-50 text-red-600 dark:bg-red-500/10 dark:text-red-300',
            label: t('manager.att.outOfStock'),
            count: stats.variants.outOfStockCount,
            href: '/dashboard/inventory',
        },
        ...(canModerate
            ? [
                  {
                      icon: Star,
                      tone: 'bg-pink-50 text-pink-600 dark:bg-pink-500/10 dark:text-pink-300',
                      label: t('manager.att.reviews'),
                      count: reviewsToCheck,
                      href: '/dashboard/reviews',
                  },
              ]
            : []),
    ];
    const allClear = attention.every((a) => a.count === 0);

    return (
        <div className="space-y-6">
            {/* Header */}
            <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
                <div className="min-w-0">
                    <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
                        {t('dashboard.welcome').replace('{name}', firstName)}
                    </h1>
                    <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground">
                        {branchName && (
                            <span className="inline-flex items-center gap-1.5 font-medium text-foreground">
                                <Store className="size-4 text-pink-500" />
                                {branchName}
                            </span>
                        )}
                        <span>{formatLongDate(new Date(), language)}</span>
                    </p>
                </div>
                {rangeFilter}
            </div>

            {/* Branch KPIs for the period */}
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
                            : t('dashboard.stats.vsPrev')
                    }
                />
                <StatCard
                    title={t('manager.aov')}
                    value={formatPrice(sales.avgOrderValue)}
                    icon={Receipt}
                    accent="emerald"
                    hint={t('manager.aovHint')}
                />
                <StatCard
                    title={t('dashboard.stats.pending')}
                    value={sales.pendingOrders}
                    icon={Clock}
                    accent="amber"
                    hint={t('dashboard.stats.pendingHint')}
                />
            </div>

            {/* Order pipeline */}
            <section className="rounded-2xl border bg-card p-5">
                <div className="flex items-start justify-between gap-3">
                    <div>
                        <h2 className="text-sm font-semibold">
                            {t('manager.pipeline')}
                        </h2>
                        <p className="text-[11px] text-muted-foreground">
                            {t('manager.pipelineSub').replace(
                                '{range}',
                                rangeLabel,
                            )}
                        </p>
                    </div>
                    <Link
                        href="/dashboard/orders"
                        className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-pink-600 hover:underline dark:text-pink-300"
                    >
                        {t('cashier.allOrders')}
                        <ArrowRight className="size-3.5" />
                    </Link>
                </div>
                {/* Proportion bar */}
                <div className="mt-4 flex h-2 overflow-hidden rounded-full bg-muted">
                    {pipelineTotal > 0 &&
                        PIPELINE.map((p) =>
                            ordersByStatus[p.key] > 0 ? (
                                <span
                                    key={p.key}
                                    className={p.dot}
                                    style={{
                                        width: `${(ordersByStatus[p.key] / pipelineTotal) * 100}%`,
                                    }}
                                />
                            ) : null,
                        )}
                </div>
                <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-5">
                    {PIPELINE.map((p, i) => (
                        <Link
                            key={p.key}
                            href={`/dashboard/orders?status=${p.key}`}
                            className="group relative flex items-center gap-3 rounded-xl border bg-background p-3 transition hover:border-pink-300"
                        >
                            <span
                                className={cn(
                                    'size-2.5 shrink-0 rounded-full',
                                    p.dot,
                                )}
                            />
                            <span className="min-w-0 flex-1">
                                <span className="block text-xl font-bold tabular-nums">
                                    {ordersByStatus[p.key]}
                                </span>
                                <span className="block truncate text-xs text-muted-foreground">
                                    {t(p.labelKey)}
                                </span>
                            </span>
                            {i < PIPELINE.length - 1 && (
                                <ChevronRight className="hidden size-4 text-muted-foreground/50 sm:block" />
                            )}
                        </Link>
                    ))}
                </div>
            </section>

            {/* Sales trend + needs attention */}
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
                <div className="lg:col-span-2">
                    <SalesChart
                        data={stats.salesSeries}
                        granularity={stats.range.granularity}
                        rangeLabel={rangeLabel}
                        {...chart}
                    />
                </div>
                <section className="rounded-2xl border bg-card">
                    <div className="border-b px-4 py-3">
                        <h2 className="text-sm font-semibold">
                            {t('manager.attention')}
                        </h2>
                        <p className="text-[11px] text-muted-foreground">
                            {t('manager.attentionSub')}
                        </p>
                    </div>
                    {allClear ? (
                        <div className="flex flex-col items-center gap-2 px-6 py-10 text-center">
                            <span className="text-3xl">🎉</span>
                            <p className="text-sm font-semibold">
                                {t('cashier.allClear')}
                            </p>
                        </div>
                    ) : (
                        <ul className="divide-y">
                            {attention.map((a) => (
                                <li key={a.label}>
                                    <Link
                                        href={a.href}
                                        className="flex items-center gap-3 px-4 py-3 transition-colors hover:bg-muted/50"
                                    >
                                        <span
                                            className={cn(
                                                'flex size-9 shrink-0 items-center justify-center rounded-lg',
                                                a.tone,
                                            )}
                                        >
                                            <a.icon className="size-4.5" />
                                        </span>
                                        <span className="flex-1 text-sm">
                                            {a.label}
                                        </span>
                                        <span
                                            className={cn(
                                                'min-w-8 rounded-full px-2 py-0.5 text-center text-sm font-bold tabular-nums',
                                                a.count > 0
                                                    ? 'bg-foreground text-background'
                                                    : 'text-muted-foreground',
                                            )}
                                        >
                                            {a.count}
                                        </span>
                                        <ChevronRight className="size-4 text-muted-foreground" />
                                    </Link>
                                </li>
                            ))}
                        </ul>
                    )}
                </section>
            </div>

            {/* Staff sales + best sellers */}
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                <StaffSales staff={stats.staffSales ?? []} />
                <TopProductsCard
                    title={t('dashboard.bestSelling.title')}
                    subtitle={t('dashboard.bestSelling.subtitle')}
                    countLabel={t('dashboard.sold')}
                    products={stats.bestSelling.slice(0, 5)}
                    emptyLabel={t('dashboard.empty.noBestSellers')}
                />
            </div>

            <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
                <LowStockCard
                    variants={stats.lowStockVariants}
                    outOfStockCount={stats.variants.outOfStockCount}
                />
                <div className="lg:col-span-2">
                    <RecentOrdersCard orders={stats.recentOrders} />
                </div>
            </div>
        </div>
    );
}

/** Leaderboard of sales rung up per staff member in the period. */
function StaffSales({ staff }: { staff: StaffSale[] }) {
    const { t } = useI18n();
    const max = Math.max(1, ...staff.map((s) => s.revenue));
    return (
        <section className="rounded-xl border bg-card">
            <div className="flex items-center gap-2 border-b px-4 py-3">
                <Trophy className="size-4 text-amber-500" />
                <div>
                    <h2 className="text-sm font-semibold">
                        {t('manager.staff')}
                    </h2>
                    <p className="text-[11px] text-muted-foreground">
                        {t('manager.staffSub')}
                    </p>
                </div>
            </div>
            {staff.length === 0 ? (
                <div className="flex flex-col items-center gap-2 px-6 py-12 text-center">
                    <UserRound className="size-8 text-muted-foreground/40" />
                    <p className="text-sm text-muted-foreground">
                        {t('manager.staffEmpty')}
                    </p>
                </div>
            ) : (
                <ul className="space-y-3 p-4">
                    {staff.map((s, i) => (
                        <li key={s.id} className="flex items-center gap-3">
                            <span
                                className={cn(
                                    'flex size-7 shrink-0 items-center justify-center rounded-full text-xs font-bold',
                                    i === 0
                                        ? 'bg-amber-400 text-white'
                                        : 'bg-muted text-muted-foreground',
                                )}
                            >
                                {i + 1}
                            </span>
                            <div className="min-w-0 flex-1">
                                <div className="flex items-baseline justify-between gap-2">
                                    <p className="truncate text-sm font-medium">
                                        {s.name}
                                    </p>
                                    <p className="text-sm font-semibold tabular-nums">
                                        {formatPrice(s.revenue)}
                                    </p>
                                </div>
                                <div className="mt-1 flex items-center gap-2">
                                    <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-muted">
                                        <span
                                            className="block h-full rounded-full bg-pink-500"
                                            style={{
                                                width: `${(s.revenue / max) * 100}%`,
                                            }}
                                        />
                                    </span>
                                    <span className="text-[11px] text-muted-foreground">
                                        {t('manager.staffOrders').replace(
                                            '{n}',
                                            String(s.orders),
                                        )}
                                    </span>
                                </div>
                            </div>
                        </li>
                    ))}
                </ul>
            )}
        </section>
    );
}

'use client';

import Link from 'next/link';
import type { ReactNode } from 'react';
import {
    AlertTriangle,
    ChevronRight,
    Clock,
    CreditCard,
    Globe,
    PackageX,
    Plus,
    Receipt,
    ShoppingCart,
    Star,
    Store,
    Users,
    type LucideIcon,
} from 'lucide-react';
import { KpiCard } from '@/features/dashboard/components/kpi-card';
import { RecentOrdersCard } from '@/features/dashboard/components/recent-orders-card';
import { SalesChart } from '@/features/dashboard/components/sales-chart';
import { TopProductsCard } from '@/features/dashboard/components/top-products-card';
import { useReviews } from '@/features/reviews/use-reviews';
import { formatLongDate } from '@/lib/date-formatters';
import { formatPrice } from '@/lib/formatters';
import { useI18n, type TranslationKey } from '@/lib/i18n';
import { cn } from '@/lib/utils';
import { useAuthStore } from '@/stores/auth-store';
import type { DashboardStats } from '@/types/dashboard';

function pctChange(cur: number, prev: number): number {
    if (prev > 0) return ((cur - prev) / prev) * 100;
    return cur > 0 ? 100 : 0;
}

const PIPELINE: {
    key: keyof DashboardStats['ordersByStatus'];
    labelKey: TranslationKey;
    color: string;
}[] = [
    { key: 'pending', labelKey: 'order.status.pending', color: '#f59e0b' },
    { key: 'paid', labelKey: 'order.status.paid', color: '#3b82f6' },
    {
        key: 'processing',
        labelKey: 'order.status.processing',
        color: '#8b5cf6',
    },
    { key: 'shipped', labelKey: 'order.status.shipped', color: '#06b6d4' },
    { key: 'completed', labelKey: 'order.status.completed', color: '#10b981' },
];

const BRANCH_COLORS = ['#ec4899', '#8b5cf6', '#06b6d4', '#f59e0b', '#10b981'];

/**
 * Admin overview — the whole business at a glance: KPI row with trends,
 * revenue chart with branch / channel breakdown, what needs attention, the
 * order pipeline, best sellers and recent orders. Follows the header branch
 * filter (all branches or one).
 */
export function AdminHome({
    stats,
    rangeFilter,
    rangeLabel,
    chart,
}: {
    stats: DashboardStats;
    rangeFilter: ReactNode;
    rangeLabel: string;
    chart: Pick<
        React.ComponentProps<typeof SalesChart>,
        'lastSaleAt' | 'onWiden' | 'widenLabel'
    >;
}) {
    const { t, language } = useI18n();
    const user = useAuthStore((s) => s.user);
    const pendingReviews = useReviews('pending');
    const { sales, ordersByStatus, salesSeries } = stats;
    const firstName = (user?.fullName || user?.username || '').split(' ')[0];

    const revSeries = salesSeries.map((p) => p.revenue);
    const ordSeries = salesSeries.map((p) => p.orders);
    const aovSeries = salesSeries.map((p) =>
        p.orders > 0 ? p.revenue / p.orders : 0,
    );
    const prevAov =
        sales.prevOrders > 0 ? sales.prevRevenue / sales.prevOrders : 0;

    const branches = stats.salesByBranch ?? [];
    const branchTotal = branches.reduce((n, b) => n + b.revenue, 0);
    const sources = stats.salesBySource ?? [];
    const sourceTotal = sources.reduce((n, s) => n + s.revenue, 0);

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
        {
            icon: Star,
            tone: 'bg-pink-50 text-pink-600 dark:bg-pink-500/10 dark:text-pink-300',
            label: t('manager.att.reviews'),
            count: pendingReviews.data?.total ?? 0,
            href: '/dashboard/reviews',
        },
    ];
    const pipelineTotal = PIPELINE.reduce(
        (n, p) => n + ordersByStatus[p.key],
        0,
    );

    return (
        <div className="space-y-6">
            {/* Header: greeting · range · compact quick actions */}
            <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
                <div className="min-w-0">
                    <p className="text-sm text-muted-foreground">
                        {formatLongDate(new Date(), language)}
                    </p>
                    <h1 className="mt-0.5 text-2xl font-bold tracking-tight sm:text-3xl">
                        {t('dashboard.welcome').replace('{name}', firstName)}
                    </h1>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                    <QuickLink href="/dashboard/orders/new" icon={Plus} primary>
                        {t('admin.newSale')}
                    </QuickLink>
                    <QuickLink href="/dashboard/products/new" icon={Plus}>
                        {t('admin.newProduct')}
                    </QuickLink>
                    {rangeFilter}
                </div>
            </div>

            {/* KPI row */}
            <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
                <KpiCard
                    label={t('dashboard.stats.revenue')}
                    value={formatPrice(sales.revenue)}
                    icon={CreditCard}
                    trend={pctChange(sales.revenue, sales.prevRevenue)}
                    trendLabel={t('admin.vsPrev')}
                    series={revSeries}
                    color="#ec4899"
                />
                <KpiCard
                    label={t('dashboard.stats.ordersTotal')}
                    value={sales.orders.toLocaleString()}
                    icon={ShoppingCart}
                    trend={pctChange(sales.orders, sales.prevOrders)}
                    trendLabel={t('admin.vsPrev')}
                    note={
                        sales.abandonedCheckouts
                            ? t('dashboard.stats.abandonedHint').replace(
                                  '{n}',
                                  String(sales.abandonedCheckouts),
                              )
                            : undefined
                    }
                    series={ordSeries}
                    color="#3b82f6"
                />
                <KpiCard
                    label={t('manager.aov')}
                    value={formatPrice(sales.avgOrderValue)}
                    icon={Receipt}
                    trend={pctChange(sales.avgOrderValue, prevAov)}
                    trendLabel={t('admin.vsPrev')}
                    series={aovSeries}
                    color="#10b981"
                />
                <KpiCard
                    label={t('dashboard.stats.customers')}
                    value={sales.customers.toLocaleString()}
                    icon={Users}
                    note={t('dashboard.stats.customersHint')}
                    color="#8b5cf6"
                />
            </div>

            {/* Revenue chart + breakdowns */}
            <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
                <div className="xl:col-span-2">
                    <SalesChart
                        data={salesSeries}
                        granularity={stats.range.granularity}
                        rangeLabel={rangeLabel}
                        {...chart}
                    />
                </div>
                <section className="flex flex-col rounded-2xl border bg-card p-5">
                    <h2 className="text-sm font-semibold">
                        {t('admin.byBranch')}
                    </h2>
                    <p className="text-[11px] text-muted-foreground">
                        {t('admin.byBranchSub').replace('{range}', rangeLabel)}
                    </p>
                    <ul className="mt-4 space-y-3.5">
                        {branches.map((b, i) => {
                            const pct =
                                branchTotal > 0
                                    ? (b.revenue / branchTotal) * 100
                                    : 0;
                            return (
                                <li key={b.branchId}>
                                    <div className="flex items-baseline justify-between gap-2 text-sm">
                                        <span className="flex min-w-0 items-center gap-2">
                                            <Store
                                                className="size-3.5 shrink-0"
                                                style={{
                                                    color: BRANCH_COLORS[
                                                        i % BRANCH_COLORS.length
                                                    ],
                                                }}
                                            />
                                            <span className="truncate font-medium">
                                                {b.name.replace(
                                                    /^Glitter Shop\s*/i,
                                                    '',
                                                ) || b.name}
                                            </span>
                                        </span>
                                        <span className="shrink-0 font-semibold tabular-nums">
                                            {formatPrice(b.revenue)}
                                        </span>
                                    </div>
                                    <div className="mt-1.5 flex items-center gap-2">
                                        <span className="h-2 flex-1 overflow-hidden rounded-full bg-muted">
                                            <span
                                                className="block h-full rounded-full"
                                                style={{
                                                    width: `${pct}%`,
                                                    background:
                                                        BRANCH_COLORS[
                                                            i %
                                                                BRANCH_COLORS.length
                                                        ],
                                                }}
                                            />
                                        </span>
                                        <span className="w-24 shrink-0 text-right text-[11px] text-muted-foreground">
                                            {t('manager.staffOrders').replace(
                                                '{n}',
                                                String(b.orders),
                                            )}{' '}
                                            - {pct.toFixed(0)}%
                                        </span>
                                    </div>
                                </li>
                            );
                        })}
                    </ul>

                    <div className="mt-auto pt-6">
                        <h3 className="text-sm font-semibold">
                            {t('admin.byChannel')}
                        </h3>
                        <div className="mt-3 flex h-2.5 overflow-hidden rounded-full bg-muted">
                            {sourceTotal > 0 &&
                                sources.map((s) => (
                                    <span
                                        key={s.source}
                                        className={
                                            s.source === 'online'
                                                ? 'bg-pink-500'
                                                : 'bg-violet-500'
                                        }
                                        style={{
                                            width: `${(s.revenue / sourceTotal) * 100}%`,
                                        }}
                                    />
                                ))}
                        </div>
                        <div className="mt-3 grid grid-cols-2 gap-2">
                            {sources.map((s) => (
                                <div
                                    key={s.source}
                                    className="rounded-xl bg-muted/50 p-2.5"
                                >
                                    <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                                        {s.source === 'online' ? (
                                            <Globe className="size-3.5 text-pink-500" />
                                        ) : (
                                            <Store className="size-3.5 text-violet-500" />
                                        )}
                                        {t(
                                            s.source === 'online'
                                                ? 'admin.online'
                                                : 'admin.inStore',
                                        )}
                                    </p>
                                    <p className="mt-0.5 text-sm font-semibold tabular-nums">
                                        {formatPrice(s.revenue)}
                                    </p>
                                    <p className="text-[11px] text-muted-foreground">
                                        {t('manager.staffOrders').replace(
                                            '{n}',
                                            String(s.orders),
                                        )}
                                    </p>
                                </div>
                            ))}
                        </div>
                    </div>
                </section>
            </div>

            {/* Attention + order pipeline */}
            <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
                <section className="rounded-2xl border bg-card">
                    <div className="border-b px-4 py-3">
                        <h2 className="text-sm font-semibold">
                            {t('manager.attention')}
                        </h2>
                        <p className="text-[11px] text-muted-foreground">
                            {t('admin.attentionSub')}
                        </p>
                    </div>
                    <ul className="divide-y">
                        {attention.map((a) => (
                            <li key={a.label}>
                                <Link
                                    href={a.href}
                                    className="flex items-center gap-3 px-4 py-3 transition-colors hover:bg-muted/50"
                                >
                                    <span
                                        className={cn(
                                            'flex size-8 shrink-0 items-center justify-center rounded-lg',
                                            a.tone,
                                        )}
                                    >
                                        <a.icon className="size-4" />
                                    </span>
                                    <span className="flex-1 text-sm">
                                        {a.label}
                                    </span>
                                    <span
                                        className={cn(
                                            'min-w-7 rounded-full px-2 py-0.5 text-center text-xs font-bold tabular-nums',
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
                </section>

                <section className="rounded-2xl border bg-card p-5 xl:col-span-2">
                    <div className="flex items-start justify-between gap-3">
                        <div>
                            <h2 className="text-sm font-semibold">
                                {t('manager.pipeline')}
                            </h2>
                            <p className="text-[11px] text-muted-foreground">
                                {t('admin.pipelineSub').replace(
                                    '{range}',
                                    rangeLabel,
                                )}
                            </p>
                        </div>
                        <Link
                            href="/dashboard/orders"
                            className="shrink-0 text-xs font-semibold text-pink-600 hover:underline dark:text-pink-300"
                        >
                            {t('cashier.allOrders')} →
                        </Link>
                    </div>
                    <div className="mt-5 space-y-3">
                        {PIPELINE.map((p) => {
                            const n = ordersByStatus[p.key];
                            const pct =
                                pipelineTotal > 0
                                    ? (n / pipelineTotal) * 100
                                    : 0;
                            return (
                                <Link
                                    key={p.key}
                                    href={`/dashboard/orders?status=${p.key}`}
                                    className="group grid grid-cols-[96px_1fr_40px] items-center gap-3 text-sm"
                                >
                                    <span className="truncate text-muted-foreground group-hover:text-foreground">
                                        {t(p.labelKey)}
                                    </span>
                                    <span className="h-2.5 overflow-hidden rounded-full bg-muted">
                                        <span
                                            className="block h-full rounded-full transition-all group-hover:opacity-80"
                                            style={{
                                                width: `${Math.max(pct, n > 0 ? 3 : 0)}%`,
                                                background: p.color,
                                            }}
                                        />
                                    </span>
                                    <span className="text-right font-semibold tabular-nums">
                                        {n}
                                    </span>
                                </Link>
                            );
                        })}
                    </div>
                </section>
            </div>

            {/* Best sellers + recent orders */}
            <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
                <TopProductsCard
                    title={t('dashboard.bestSelling.title')}
                    subtitle={t('dashboard.bestSelling.subtitle')}
                    countLabel={t('dashboard.sold')}
                    products={stats.bestSelling.slice(0, 5)}
                    emptyLabel={t('dashboard.empty.noBestSellers')}
                />
                <RecentOrdersCard orders={stats.recentOrders} />
            </div>
        </div>
    );
}

function QuickLink({
    href,
    icon: Icon,
    children,
    primary = false,
}: {
    href: string;
    icon: LucideIcon;
    children: ReactNode;
    primary?: boolean;
}) {
    return (
        <Link
            href={href}
            className={cn(
                'inline-flex h-9 items-center gap-1.5 rounded-lg px-3 text-sm font-medium transition',
                primary
                    ? 'bg-pink-500 text-white shadow-sm hover:bg-pink-600'
                    : 'border bg-card hover:border-pink-300 hover:text-pink-600',
            )}
        >
            <Icon className="size-4" />
            {children}
        </Link>
    );
}

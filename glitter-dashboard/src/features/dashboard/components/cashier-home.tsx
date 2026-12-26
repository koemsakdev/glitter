'use client';

import Link from 'next/link';
import {
    AlertTriangle,
    ArrowRight,
    Boxes,
    CheckCircle2,
    Clock,
    Package,
    PackageCheck,
    Plus,
    Search,
    Store,
    Truck,
    type LucideIcon,
} from 'lucide-react';
import { Skeleton } from '@/components/ui/skeleton';
import { useStockAlerts } from '@/features/dashboard/use-dashboard';
import { OrderStatusBadge } from '@/features/orders/components/order-status-badge';
import { useOrderStats, useOrders } from '@/features/orders/use-orders';
import { formatLongDate } from '@/lib/date-formatters';
import { formatPrice } from '@/lib/formatters';
import { useI18n, type TranslationKey } from '@/lib/i18n';
import { cn } from '@/lib/utils';
import { useAuthStore } from '@/stores/auth-store';
import { useSelectedBranchId } from '@/stores/use-branch-context';
import type { OrderStatus } from '@/types/order';

/** Orders a cashier can move forward right now, in the order they act on them. */
const ACTIVE: OrderStatus[] = ['pending', 'paid', 'processing'];

const QUEUES: {
    status: OrderStatus;
    labelKey: TranslationKey;
    hintKey: TranslationKey;
    icon: LucideIcon;
    tone: string;
}[] = [
    {
        status: 'pending',
        labelKey: 'cashier.q.pending',
        hintKey: 'cashier.q.pendingHint',
        icon: Clock,
        tone: 'text-amber-600 bg-amber-50 dark:bg-amber-500/10 dark:text-amber-300',
    },
    {
        status: 'paid',
        labelKey: 'cashier.q.paid',
        hintKey: 'cashier.q.paidHint',
        icon: Package,
        tone: 'text-blue-600 bg-blue-50 dark:bg-blue-500/10 dark:text-blue-300',
    },
    {
        status: 'processing',
        labelKey: 'cashier.q.processing',
        hintKey: 'cashier.q.processingHint',
        icon: PackageCheck,
        tone: 'text-violet-600 bg-violet-50 dark:bg-violet-500/10 dark:text-violet-300',
    },
    {
        status: 'shipped',
        labelKey: 'cashier.q.shipped',
        hintKey: 'cashier.q.shippedHint',
        icon: Truck,
        tone: 'text-emerald-600 bg-emerald-50 dark:bg-emerald-500/10 dark:text-emerald-300',
    },
];

function greetingKey(): TranslationKey {
    const h = new Date().getHours();
    if (h < 12) return 'cashier.morning';
    if (h < 18) return 'cashier.afternoon';
    return 'cashier.evening';
}

/**
 * Home for cashiers (and staff without the reports permission): today's work
 * at their counter — order queues, what needs action now, quick actions and
 * stock alerts. No revenue or reports (not part of the cashier role).
 */
export function CashierHome() {
    const { t, language } = useI18n();
    const user = useAuthStore((s) => s.user);
    const branchId = useSelectedBranchId();
    const stats = useOrderStats(branchId);
    const recent = useOrders({
        limit: 30,
        sortBy: 'createdAt',
        sortOrder: 'DESC',
        ...(branchId ? { branchId } : {}),
    });
    const alerts = useStockAlerts();

    const firstName = (user?.fullName || user?.username || '').split(' ')[0];
    const branchName =
        (language === 'km'
            ? user?.branch?.branchNameKm
            : user?.branch?.branchNameEn) || user?.branch?.branchNameEn;
    const counts = stats.data?.statusCounts;
    const needsAction = (recent.data?.data ?? [])
        .filter((o) => ACTIVE.includes(o.status))
        // Oldest waiting first — serve customers in order.
        .sort(
            (a, b) =>
                ACTIVE.indexOf(a.status) - ACTIVE.indexOf(b.status) ||
                new Date(a.createdAt).getTime() -
                    new Date(b.createdAt).getTime(),
        )
        .slice(0, 6);

    return (
        <div className="space-y-6">
            {/* Greeting + quick actions */}
            <section className="overflow-hidden rounded-2xl border bg-linear-to-br from-pink-50 via-card to-card p-5 shadow-sm sm:p-6 dark:from-pink-950/40">
                <div className="flex flex-wrap items-start justify-between gap-4">
                    <div className="min-w-0">
                        <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
                            {t(greetingKey()).replace('{name}', firstName)}
                        </h1>
                        <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground">
                            {branchName && (
                                <span className="inline-flex items-center gap-1.5">
                                    <Store className="size-4 text-pink-500" />
                                    {branchName}
                                </span>
                            )}
                            <span>{formatLongDate(new Date(), language)}</span>
                        </p>
                    </div>
                    <div className="rounded-xl border bg-background px-4 py-2.5 text-right">
                        <p className="text-xs text-muted-foreground">
                            {t('cashier.todayOrders')}
                        </p>
                        <p className="text-2xl font-bold tabular-nums">
                            {stats.isLoading
                                ? '–'
                                : (stats.data?.todayOrders ?? 0)}
                        </p>
                    </div>
                </div>
                <div className="mt-5 grid grid-cols-3 gap-2 sm:grid-cols-4">
                    <QuickAction
                        href="/dashboard/orders/new"
                        icon={Plus}
                        label={t('cashier.newSale')}
                        primary
                    />
                    <QuickAction
                        href="/dashboard/orders"
                        icon={Search}
                        label={t('cashier.findOrder')}
                    />
                    <QuickAction
                        href="/dashboard/inventory"
                        icon={Boxes}
                        label={t('cashier.checkStock')}
                    />
                    <QuickAction
                        href="/dashboard/products"
                        icon={Package}
                        label={t('cashier.products')}
                    />
                </div>
            </section>

            {/* Order queues */}
            <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                {QUEUES.map((q) => (
                    <Link
                        key={q.status}
                        href={`/dashboard/orders?status=${q.status}`}
                        className="group rounded-2xl border bg-card p-4 shadow-sm transition hover:-translate-y-0.5 hover:border-pink-300 hover:shadow-md"
                    >
                        <div className="flex items-center justify-between">
                            <span
                                className={cn(
                                    'flex size-9 items-center justify-center rounded-lg',
                                    q.tone,
                                )}
                            >
                                <q.icon className="size-4.5" />
                            </span>
                            <ArrowRight className="size-4 text-muted-foreground opacity-0 transition group-hover:translate-x-0.5 group-hover:opacity-100" />
                        </div>
                        <p className="mt-3 text-2xl font-bold tabular-nums">
                            {counts ? counts[q.status] : '–'}
                        </p>
                        <p className="text-sm font-medium">{t(q.labelKey)}</p>
                        <p className="text-xs text-muted-foreground">
                            {t(q.hintKey)}
                        </p>
                    </Link>
                ))}
            </section>

            <div className="grid gap-6 lg:grid-cols-5">
                {/* Needs action now */}
                <section className="overflow-hidden rounded-2xl border bg-card shadow-sm lg:col-span-3">
                    <SectionHead
                        title={t('cashier.needsAction')}
                        sub={t('cashier.needsActionSub')}
                        href="/dashboard/orders"
                        linkLabel={t('cashier.allOrders')}
                    />
                    {recent.isLoading ? (
                        <div className="space-y-2 p-4">
                            {[0, 1, 2].map((i) => (
                                <Skeleton key={i} className="h-14 rounded-xl" />
                            ))}
                        </div>
                    ) : needsAction.length === 0 ? (
                        <div className="flex flex-col items-center gap-2 px-6 py-10 text-center">
                            <CheckCircle2 className="size-9 text-emerald-500" />
                            <p className="font-semibold">
                                {t('cashier.allClear')}
                            </p>
                            <p className="text-sm text-muted-foreground">
                                {t('cashier.allClearSub')}
                            </p>
                        </div>
                    ) : (
                        <ul className="divide-y">
                            {needsAction.map((o) => (
                                <li key={o.id}>
                                    <Link
                                        href={`/dashboard/orders/${o.id}`}
                                        className="flex items-center gap-3 px-4 py-3 transition-colors hover:bg-muted/50"
                                    >
                                        <div className="min-w-0 flex-1">
                                            <p className="flex items-center gap-2 text-sm font-semibold">
                                                <span className="font-mono">
                                                    {o.orderNumber}
                                                </span>
                                                <OrderStatusBadge
                                                    status={o.status}
                                                />
                                            </p>
                                            <p className="truncate text-xs text-muted-foreground">
                                                {[
                                                    o.customerName,
                                                    o.deliveryMethodName,
                                                    o.paymentMethodName,
                                                ]
                                                    .filter(Boolean)
                                                    .join(' - ')}
                                            </p>
                                        </div>
                                        <div className="text-right">
                                            <p className="text-sm font-semibold tabular-nums">
                                                {formatPrice(o.grandTotal)}
                                            </p>
                                            <p className="text-xs text-muted-foreground">
                                                {timeAgo(o.createdAt, t)}
                                            </p>
                                        </div>
                                        <span className="hidden rounded-full bg-pink-500 px-3 py-1 text-xs font-semibold text-white sm:inline">
                                            {t(
                                                o.status === 'pending'
                                                    ? 'cashier.actConfirm'
                                                    : o.status === 'paid'
                                                      ? 'cashier.actPrepare'
                                                      : 'cashier.actShip',
                                            )}
                                        </span>
                                    </Link>
                                </li>
                            ))}
                        </ul>
                    )}
                </section>

                {/* Stock alerts at my branch */}
                <section className="overflow-hidden rounded-2xl border bg-card shadow-sm lg:col-span-2">
                    <SectionHead
                        title={t('cashier.stock')}
                        sub={
                            alerts.data
                                ? t('cashier.stockSub')
                                      .replace(
                                          '{low}',
                                          String(alerts.data.lowStockCount),
                                      )
                                      .replace(
                                          '{out}',
                                          String(alerts.data.outOfStockCount),
                                      )
                                : undefined
                        }
                        href="/dashboard/inventory"
                        linkLabel={t('cashier.inventory')}
                    />
                    {alerts.isLoading ? (
                        <div className="space-y-2 p-4">
                            {[0, 1, 2].map((i) => (
                                <Skeleton key={i} className="h-10 rounded-lg" />
                            ))}
                        </div>
                    ) : (alerts.data?.lowStock.length ?? 0) === 0 ? (
                        <div className="flex flex-col items-center gap-2 px-6 py-10 text-center">
                            <CheckCircle2 className="size-8 text-emerald-500" />
                            <p className="text-sm text-muted-foreground">
                                {t('cashier.stockOk')}
                            </p>
                        </div>
                    ) : (
                        <ul className="divide-y">
                            {alerts.data!.lowStock.slice(0, 6).map((v) => (
                                <li
                                    key={v.id}
                                    className="flex items-center gap-3 px-4 py-2.5"
                                >
                                    <AlertTriangle className="size-4 shrink-0 text-amber-500" />
                                    <div className="min-w-0 flex-1">
                                        <p className="truncate text-sm font-medium">
                                            {language === 'km'
                                                ? v.productNameKm ||
                                                  v.productNameEn
                                                : v.productNameEn}
                                        </p>
                                        <p className="flex items-center gap-1.5 truncate text-xs text-muted-foreground">
                                            {v.colorHex && (
                                                <span
                                                    className="size-2.5 rounded-full ring-1 ring-black/10"
                                                    style={{
                                                        background: v.colorHex,
                                                    }}
                                                />
                                            )}
                                            {[v.color, v.size]
                                                .filter(Boolean)
                                                .join(' - ') || v.variantSku}
                                        </p>
                                    </div>
                                    <span className="rounded-full bg-amber-50 px-2 py-0.5 text-xs font-semibold text-amber-700 dark:bg-amber-500/10 dark:text-amber-300">
                                        {t('cashier.left').replace(
                                            '{n}',
                                            String(v.quantityInStock),
                                        )}
                                    </span>
                                </li>
                            ))}
                        </ul>
                    )}
                </section>
            </div>
        </div>
    );
}

function QuickAction({
    href,
    icon: Icon,
    label,
    primary = false,
}: {
    href: string;
    icon: LucideIcon;
    label: string;
    primary?: boolean;
}) {
    return (
        <Link
            href={href}
            className={cn(
                'flex items-center gap-2.5 rounded-xl px-3.5 py-3 text-sm font-semibold transition active:scale-[0.98] max-sm:flex-col max-sm:gap-1 max-sm:px-2 max-sm:text-xs',
                primary
                    ? 'col-span-3 justify-center bg-pink-500 text-white shadow-sm shadow-pink-500/25 hover:bg-pink-600 max-sm:flex-row max-sm:gap-2 max-sm:py-3.5 max-sm:text-sm sm:col-span-1 sm:justify-start'
                    : 'border bg-background hover:border-pink-300 hover:text-pink-600',
            )}
        >
            <Icon className="size-4.5 shrink-0" />
            <span className="truncate">{label}</span>
        </Link>
    );
}

function SectionHead({
    title,
    sub,
    href,
    linkLabel,
}: {
    title: string;
    sub?: string;
    href: string;
    linkLabel: string;
}) {
    return (
        <div className="flex items-start justify-between gap-3 border-b px-4 py-3.5">
            <div className="min-w-0">
                <h2 className="text-sm font-semibold">{title}</h2>
                {sub && <p className="text-xs text-muted-foreground">{sub}</p>}
            </div>
            <Link
                href={href}
                className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-pink-600 hover:underline dark:text-pink-300"
            >
                {linkLabel}
                <ArrowRight className="size-3.5" />
            </Link>
        </div>
    );
}

function timeAgo(iso: string, t: (k: TranslationKey) => string): string {
    const mins = Math.max(
        0,
        Math.round((Date.now() - new Date(iso).getTime()) / 60000),
    );
    if (mins < 1) return t('cashier.justNow');
    if (mins < 60) return t('cashier.minsAgo').replace('{n}', String(mins));
    const hours = Math.round(mins / 60);
    if (hours < 24) return t('cashier.hoursAgo').replace('{n}', String(hours));
    return t('cashier.daysAgo').replace('{n}', String(Math.round(hours / 24)));
}

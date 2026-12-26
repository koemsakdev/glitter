'use client';

import { Area, AreaChart } from 'recharts';
import type { LucideIcon } from 'lucide-react';
import { cn } from '@/lib/utils';

/**
 * Calm KPI card (Stripe / Shopify style): label, big value, change vs the
 * previous period and a small trend line of the same metric.
 */
export function KpiCard({
    label,
    value,
    icon: Icon,
    trend,
    trendLabel,
    series,
    color = '#ec4899',
    note,
}: {
    label: string;
    value: string;
    icon: LucideIcon;
    /** % change vs the previous period (omit to hide the chip). */
    trend?: number;
    trendLabel?: string;
    /** Points for the sparkline (omit to hide it). */
    series?: number[];
    color?: string;
    /** Small grey line under the value. */
    note?: string;
}) {
    const up = (trend ?? 0) >= 0;
    const data = (series ?? []).map((v, i) => ({ i, v }));
    const id = `kpi-${label.replace(/\W/g, '')}`;
    const flat = data.every((d) => d.v === 0);

    return (
        <div className="relative overflow-hidden rounded-2xl border bg-card p-4 shadow-xs transition hover:shadow-md sm:p-5">
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
                <span
                    className="flex size-7 items-center justify-center rounded-lg"
                    style={{ background: `${color}1a`, color }}
                >
                    <Icon className="size-4" />
                </span>
                <span className="truncate font-medium">{label}</span>
            </div>
            <div className="mt-3 flex items-end justify-between gap-3">
                <div className="min-w-0">
                    <p className="whitespace-nowrap text-[22px] font-bold tracking-tight tabular-nums sm:text-[28px]">
                        {value}
                    </p>
                    <div className="mt-1 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs">
                        {trend != null && (
                            <span
                                className={cn(
                                    'inline-flex items-center gap-0.5 rounded-md px-1.5 py-0.5 font-semibold',
                                    up
                                        ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300'
                                        : 'bg-rose-50 text-rose-700 dark:bg-rose-500/15 dark:text-rose-300',
                                )}
                            >
                                {up ? '↑' : '↓'} {Math.abs(trend).toFixed(0)}%
                            </span>
                        )}
                        {(trendLabel || note) && (
                            <span className="truncate text-muted-foreground">
                                {note ?? trendLabel}
                            </span>
                        )}
                    </div>
                </div>
                {data.length > 1 && !flat && (
                    <div className="hidden h-12 w-24 shrink-0 sm:block">
                        <AreaChart
                            width={96}
                            height={48}
                            data={data}
                            margin={{
                                top: 2,
                                bottom: 2,
                                left: 0,
                                right: 0,
                            }}
                        >
                            <defs>
                                <linearGradient
                                    id={id}
                                    x1="0"
                                    y1="0"
                                    x2="0"
                                    y2="1"
                                >
                                    <stop
                                        offset="0%"
                                        stopColor={color}
                                        stopOpacity={0.3}
                                    />
                                    <stop
                                        offset="100%"
                                        stopColor={color}
                                        stopOpacity={0}
                                    />
                                </linearGradient>
                            </defs>
                            <Area
                                type="monotone"
                                dataKey="v"
                                stroke={color}
                                strokeWidth={2}
                                fill={`url(#${id})`}
                                dot={false}
                                isAnimationActive={false}
                            />
                        </AreaChart>
                    </div>
                )}
            </div>
        </div>
    );
}

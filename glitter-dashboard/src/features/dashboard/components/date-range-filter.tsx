'use client';

import { useState, useSyncExternalStore } from 'react';
import type { DateRange as DayRange } from 'react-day-picker';
import { enUS, km } from 'date-fns/locale';
import { ArrowRight, CalendarDays, Check, ChevronDown } from 'lucide-react';
import { Calendar } from '@/components/ui/calendar';
import {
    Popover,
    PopoverContent,
    PopoverTrigger,
} from '@/components/ui/popover';
import { useI18n, type TranslationKey } from '@/lib/i18n';
import { cn } from '@/lib/utils';

export interface DateRange {
    from: string;
    to: string;
}

const iso = (d: Date) =>
    `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
        d.getDate(),
    ).padStart(2, '0')}`;

const daysAgo = (n: number) => {
    const d = new Date();
    d.setDate(d.getDate() - n);
    return d;
};

/** 'YYYY-MM-DD' → local Date (no timezone shift). */
function parse(value: string): Date | undefined {
    const [y, m, d] = value.split('-').map(Number);
    return y && m && d ? new Date(y, m - 1, d) : undefined;
}

/** Preset key for a hand-picked range. */
export const CUSTOM_RANGE = 'custom';

/** Preset windows. All ranges end today; "all" reaches far back → monthly chart. */
export const RANGE_PRESETS: {
    key: string;
    label: TranslationKey;
    range: () => DateRange;
}[] = [
    {
        key: 'today',
        label: 'dashboard.range.today',
        range: () => ({ from: iso(new Date()), to: iso(new Date()) }),
    },
    {
        key: 'yesterday',
        label: 'dashboard.range.yesterday',
        range: () => ({ from: iso(daysAgo(1)), to: iso(daysAgo(1)) }),
    },
    {
        key: '7d',
        label: 'dashboard.range.7d',
        range: () => ({ from: iso(daysAgo(6)), to: iso(new Date()) }),
    },
    {
        key: '30d',
        label: 'dashboard.range.30d',
        range: () => ({ from: iso(daysAgo(29)), to: iso(new Date()) }),
    },
    {
        key: '90d',
        label: 'dashboard.range.90d',
        range: () => ({ from: iso(daysAgo(89)), to: iso(new Date()) }),
    },
    {
        key: 'month',
        label: 'dashboard.range.month',
        range: () => {
            const n = new Date();
            return {
                from: iso(new Date(n.getFullYear(), n.getMonth(), 1)),
                to: iso(n),
            };
        },
    },
    {
        key: 'year',
        label: 'dashboard.range.year',
        range: () => {
            const n = new Date();
            return { from: iso(new Date(n.getFullYear(), 0, 1)), to: iso(n) };
        },
    },
    {
        key: 'all',
        label: 'dashboard.range.all',
        range: () => ({ from: '2000-01-01', to: iso(new Date()) }),
    },
];

/** Two calendar months side by side from tablet width up. */
const wideQuery = '(min-width: 640px)';
const subscribe = (cb: () => void) => {
    const m = window.matchMedia(wideQuery);
    m.addEventListener('change', cb);
    return () => m.removeEventListener('change', cb);
};

/**
 * Date-range picker (shadcn style): quick presets on the left, a range
 * calendar with month/year dropdowns on the right, Apply / Cancel.
 */
export function DateRangeFilter({
    value,
    range,
    onChange,
}: {
    /** Active preset key, or CUSTOM_RANGE for a picked range. */
    value: string;
    /** The applied range — shown on the button for custom ranges. */
    range?: DateRange;
    onChange: (presetKey: string, range: DateRange) => void;
}) {
    const { t, language } = useI18n();
    const [open, setOpen] = useState(false);
    const [draft, setDraft] = useState<DayRange | undefined>();
    const wide = useSyncExternalStore(
        subscribe,
        () => window.matchMedia(wideQuery).matches,
        () => true,
    );
    const locale = language === 'km' ? km : enUS;
    const preset = RANGE_PRESETS.find((p) => p.key === value);

    const fmt = (d: Date, withYear = true) =>
        d.toLocaleDateString(language === 'km' ? 'km-KH' : 'en-US', {
            day: 'numeric',
            month: 'short',
            ...(withYear ? { year: 'numeric' } : {}),
        });
    const rangeText = (from?: Date, to?: Date) => {
        if (!from) return '';
        if (!to || iso(from) === iso(to)) return fmt(from);
        const sameYear = from.getFullYear() === to.getFullYear();
        return `${fmt(from, !sameYear)} – ${fmt(to)}`;
    };

    const label =
        value === CUSTOM_RANGE && range
            ? rangeText(parse(range.from), parse(range.to))
            : t((preset ?? RANGE_PRESETS[3]).label);

    function openChange(next: boolean) {
        setOpen(next);
        // Start the calendar on what's applied now.
        if (next) {
            const r = range ?? (preset ?? RANGE_PRESETS[3]).range();
            setDraft({ from: parse(r.from), to: parse(r.to) });
        }
    }

    function apply() {
        if (!draft?.from) return;
        const to = draft.to ?? draft.from;
        onChange(CUSTOM_RANGE, { from: iso(draft.from), to: iso(to) });
        setOpen(false);
    }

    return (
        <Popover open={open} onOpenChange={openChange}>
            <PopoverTrigger
                render={
                    <button
                        type="button"
                        className={cn(
                            'inline-flex h-9 items-center gap-2 rounded-lg border bg-card px-3 text-sm font-medium text-foreground shadow-xs transition hover:border-pink-300',
                            open &&
                                'border-pink-400 ring-2 ring-pink-100 dark:ring-pink-900/50',
                        )}
                    >
                        <CalendarDays className="size-4 text-pink-500" />
                        <span className="max-w-56 truncate">{label}</span>
                        <ChevronDown
                            className={cn(
                                'size-4 text-muted-foreground transition-transform',
                                open && 'rotate-180',
                            )}
                        />
                    </button>
                }
            />
            <PopoverContent
                align="end"
                className="w-auto max-w-[calc(100vw-1.5rem)] overflow-hidden p-0"
            >
                <div className="flex flex-col sm:flex-row">
                    {/* Presets */}
                    <div className="flex gap-1 overflow-x-auto border-b p-2 [scrollbar-width:none] sm:w-44 sm:flex-col sm:overflow-visible sm:border-b-0 sm:border-r">
                        <p className="hidden px-2 pb-1 pt-1 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground sm:block">
                            {t('dashboard.range.quick')}
                        </p>
                        {RANGE_PRESETS.map((p) => {
                            const active = p.key === value;
                            return (
                                <button
                                    key={p.key}
                                    type="button"
                                    onClick={() => {
                                        onChange(p.key, p.range());
                                        setOpen(false);
                                    }}
                                    className={cn(
                                        'flex shrink-0 items-center justify-between gap-2 whitespace-nowrap rounded-md px-2.5 py-1.5 text-sm transition-colors',
                                        active
                                            ? 'bg-pink-50 font-semibold text-pink-600 dark:bg-pink-500/10 dark:text-pink-300'
                                            : 'hover:bg-accent',
                                    )}
                                >
                                    {t(p.label)}
                                    {active && (
                                        <Check className="hidden size-4 sm:block" />
                                    )}
                                </button>
                            );
                        })}
                    </div>

                    {/* Custom range */}
                    <div className="flex flex-col">
                        <div className="flex items-center gap-2 border-b px-4 py-3 text-sm">
                            <RangeChip
                                label={t('dashboard.range.from')}
                                value={draft?.from ? fmt(draft.from) : ''}
                                active={!draft?.from}
                            />
                            <ArrowRight className="size-4 shrink-0 text-muted-foreground" />
                            <RangeChip
                                label={t('dashboard.range.to')}
                                value={draft?.to ? fmt(draft.to) : ''}
                                active={!!draft?.from && !draft?.to}
                            />
                        </div>
                        <Calendar
                            mode="range"
                            selected={draft}
                            onSelect={(next, day) =>
                                // With a full range already chosen, a new click
                                // starts a fresh range instead of stretching it.
                                setDraft(
                                    draft?.from && draft?.to
                                        ? { from: day, to: undefined }
                                        : next,
                                )
                            }
                            numberOfMonths={wide ? 2 : 1}
                            defaultMonth={
                                draft?.from && wide
                                    ? new Date(
                                          draft.from.getFullYear(),
                                          draft.from.getMonth(),
                                          1,
                                      )
                                    : (draft?.to ?? draft?.from)
                            }
                            captionLayout="dropdown"
                            startMonth={new Date(2020, 0)}
                            endMonth={new Date()}
                            disabled={{ after: new Date() }}
                            locale={locale}
                        />
                        <div className="flex items-center justify-between gap-3 border-t bg-muted/30 px-4 py-3">
                            <span className="truncate text-xs text-muted-foreground">
                                {draft?.from
                                    ? rangeText(draft.from, draft.to)
                                    : t('dashboard.range.pickStart')}
                            </span>
                            <div className="flex shrink-0 gap-2">
                                <button
                                    type="button"
                                    onClick={() => setOpen(false)}
                                    className="h-8 rounded-md px-3 text-sm font-medium transition hover:bg-accent"
                                >
                                    {t('common.cancel')}
                                </button>
                                <button
                                    type="button"
                                    onClick={apply}
                                    disabled={!draft?.from}
                                    className="h-8 rounded-md bg-pink-500 px-3.5 text-sm font-semibold text-white transition hover:bg-pink-600 disabled:opacity-50"
                                >
                                    {t('dashboard.range.apply')}
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            </PopoverContent>
        </Popover>
    );
}

function RangeChip({
    label,
    value,
    active,
}: {
    label: string;
    value: string;
    active: boolean;
}) {
    return (
        <div
            className={cn(
                'min-w-0 flex-1 rounded-lg border px-3 py-1.5',
                active &&
                    'border-pink-400 ring-2 ring-pink-100 dark:ring-pink-900/50',
            )}
        >
            <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
                {label}
            </p>
            <p
                className={cn(
                    'truncate font-medium',
                    !value && 'text-muted-foreground/60',
                )}
            >
                {value || '—'}
            </p>
        </div>
    );
}

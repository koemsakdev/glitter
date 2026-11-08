'use client';

import { useEffect, useRef, useState } from 'react';
import { Minus, Plus } from 'lucide-react';
import { tr, type Lang } from '@/lib/locale';
import { cn } from '@/lib/utils';

const SIZES = {
    sm: { button: 'size-7', icon: 'size-3.5', input: 'w-8 text-sm' },
    md: { button: 'size-10', icon: 'size-4', input: 'w-10 text-sm' },
    lg: { button: 'size-11', icon: 'size-4', input: 'w-11 text-base' },
};

/**
 * Quantity stepper the shopper can also type into. Typing is free while the
 * field is focused; on blur / Enter the number is pulled into 1…max, and a small
 * bubble says so when it had to be lowered to the stock limit.
 */
export function QuantityInput({
    value,
    max,
    onChange,
    lang,
    size = 'md',
    removable = false,
    disabled = false,
}: {
    value: number;
    /** Most that can be chosen; `Infinity` when the stock isn't known yet. */
    max: number;
    onChange: (qty: number) => void;
    lang: Lang;
    size?: keyof typeof SIZES;
    /** The minus button may go down to 0 (remove the line from the cart). */
    removable?: boolean;
    disabled?: boolean;
}) {
    const s = SIZES[size];
    const [draft, setDraft] = useState<string | null>(null);
    const [limited, setLimited] = useState(false);
    const timer = useRef<number | undefined>(undefined);
    useEffect(() => () => window.clearTimeout(timer.current), []);

    function showLimit() {
        setLimited(true);
        window.clearTimeout(timer.current);
        timer.current = window.setTimeout(() => setLimited(false), 2200);
    }

    function commit() {
        if (draft === null) return;
        const typed = Number(draft);
        setDraft(null);
        // Empty or 0: keep the current quantity rather than guess.
        if (!draft || typed < 1 || max < 1) return;
        const next = Math.min(typed, max);
        if (typed > max) showLimit();
        if (next !== value) onChange(next);
    }

    const button = cn(
        'flex shrink-0 items-center justify-center rounded-full text-zinc-600 transition-colors hover:bg-zinc-100 hover:text-(--brand) active:bg-zinc-200 disabled:cursor-not-allowed disabled:opacity-30 disabled:hover:bg-transparent disabled:hover:text-zinc-600 dark:text-zinc-300 dark:hover:bg-zinc-800 dark:active:bg-zinc-700 dark:disabled:hover:text-zinc-300',
        s.button,
    );

    return (
        <div className="relative inline-flex shrink-0 items-center rounded-full border border-zinc-200 bg-white p-0.5 transition-colors focus-within:border-(--brand) focus-within:ring-2 focus-within:ring-(--brand)/15 dark:border-zinc-700 dark:bg-zinc-900">
            {limited && (
                <span
                    role="status"
                    className="absolute -top-8 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-lg bg-zinc-900 px-2.5 py-1 text-xs font-medium text-white shadow-md dark:bg-zinc-100 dark:text-zinc-900"
                >
                    {tr(lang, 'stockMaxN').replace('{n}', String(max))}
                </span>
            )}
            <button
                type="button"
                aria-label="-"
                disabled={disabled || value <= (removable ? 0 : 1)}
                onClick={() => onChange(value - 1)}
                className={button}
            >
                <Minus className={s.icon} />
            </button>
            <input
                type="text"
                inputMode="numeric"
                aria-label={tr(lang, 'quantity')}
                disabled={disabled || max < 1}
                value={draft ?? value}
                onFocus={(e) => e.target.select()}
                onChange={(e) =>
                    setDraft(e.target.value.replace(/\D/g, '').slice(0, 4))
                }
                onBlur={commit}
                onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                        e.preventDefault();
                        e.currentTarget.blur();
                    }
                }}
                className={cn(
                    'bg-transparent text-center font-semibold tabular-nums text-zinc-900 outline-none disabled:opacity-50 dark:text-zinc-100',
                    s.input,
                )}
            />
            <button
                type="button"
                aria-label="+"
                disabled={disabled || value >= max}
                onClick={() => onChange(value + 1)}
                className={button}
            >
                <Plus className={s.icon} />
            </button>
        </div>
    );
}

import { Check, CircleX, RotateCcw } from 'lucide-react';
import { tr, type Lang } from '@/lib/locale';
import { cn } from '@/lib/utils';

/** Where each status sits on the journey (COD orders may skip "paid"). */
const STEP_OF: Record<string, number> = {
    pending: 0,
    paid: 1,
    processing: 2,
    shipped: 3,
    completed: 4,
};

function stepLabels(lang: Lang, pickup: boolean): string[] {
    return [
        tr(lang, 'progPlaced'),
        tr(lang, 'progConfirmed'),
        tr(lang, 'progPacking'),
        tr(lang, pickup ? 'progReady' : 'progShipped'),
        tr(lang, pickup ? 'progPickedUp' : 'progDone'),
    ];
}

/**
 * "Where's my order?" — the order's journey from placed to delivered (or
 * picked up). `compact` is a slim bar with the current step, for order lists.
 */
export function OrderProgress({
    lang,
    status,
    pickup,
    compact = false,
}: {
    lang: Lang;
    status: string;
    pickup: boolean;
    compact?: boolean;
}) {
    if (status === 'cancelled' || status === 'refunded') {
        const Icon = status === 'cancelled' ? CircleX : RotateCcw;
        return (
            <p
                className={cn(
                    'flex items-center gap-2 rounded-xl bg-zinc-100 font-medium text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300',
                    compact ? 'px-3 py-2 text-xs' : 'px-4 py-3 text-sm',
                )}
            >
                <Icon className="size-4 shrink-0" />
                {tr(
                    lang,
                    status === 'cancelled' ? 'progCancelled' : 'progRefunded',
                )}
            </p>
        );
    }

    const current = STEP_OF[status] ?? 0;
    const labels = stepLabels(lang, pickup);

    if (compact) {
        return (
            <div>
                <div className="flex gap-1">
                    {labels.map((_, i) => (
                        <span
                            key={i}
                            className={cn(
                                'h-1.5 flex-1 rounded-full',
                                i <= current
                                    ? 'bg-(--brand)'
                                    : 'bg-zinc-200 dark:bg-zinc-700',
                            )}
                        />
                    ))}
                </div>
                <p className="mt-1.5 text-xs font-semibold text-zinc-700 dark:text-zinc-200">
                    {labels[current]}
                </p>
            </div>
        );
    }

    return (
        <ol className="flex">
            {labels.map((label, i) => {
                const done = i < current;
                const active = i === current;
                return (
                    <li
                        key={i}
                        className="relative flex flex-1 flex-col items-center text-center"
                    >
                        {/* Connector to the previous step */}
                        {i > 0 && (
                            <span
                                className={cn(
                                    'absolute right-1/2 top-3.5 h-0.5 w-full -translate-y-1/2',
                                    i <= current
                                        ? 'bg-(--brand)'
                                        : 'bg-zinc-200 dark:bg-zinc-700',
                                )}
                            />
                        )}
                        <span
                            className={cn(
                                'relative z-10 flex size-7 items-center justify-center rounded-full text-xs font-bold',
                                done && 'bg-(--brand) text-white',
                                active &&
                                    'bg-(--brand) text-white ring-4 ring-(--brand)/20',
                                !done &&
                                    !active &&
                                    'bg-zinc-100 text-zinc-400 dark:bg-zinc-800',
                            )}
                        >
                            {done ? (
                                <Check className="size-4" strokeWidth={3} />
                            ) : (
                                i + 1
                            )}
                        </span>
                        <span
                            className={cn(
                                'mt-2 px-0.5 text-[11px] leading-tight sm:text-xs',
                                active
                                    ? 'font-bold text-zinc-900 dark:text-zinc-100'
                                    : done
                                      ? 'font-medium text-zinc-600 dark:text-zinc-300'
                                      : 'text-zinc-400',
                            )}
                        >
                            {label}
                        </span>
                    </li>
                );
            })}
        </ol>
    );
}

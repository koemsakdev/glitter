import { tr, type Lang } from '@/lib/locale';
import { cn } from '@/lib/utils';

/** Show "only N left" from this many units down. */
export const LOW_STOCK_AT = 5;

/** Small status chip: amber = scarce / at the limit, red = a problem. */
function StockChip({
    tone,
    children,
}: {
    tone: 'amber' | 'red';
    children: React.ReactNode;
}) {
    return (
        <span
            className={cn(
                'inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-medium',
                tone === 'red'
                    ? 'bg-red-50 text-red-600 dark:bg-red-500/10 dark:text-red-400'
                    : 'bg-amber-50 text-amber-700 dark:bg-amber-500/10 dark:text-amber-400',
            )}
        >
            <span
                className={cn(
                    'size-1.5 shrink-0 rounded-full',
                    tone === 'red' ? 'bg-red-500' : 'bg-amber-500',
                )}
            />
            {children}
        </span>
    );
}

/** Why the shopper can't add more: scarcity and what's already in the cart. */
export function StockHint({
    lang,
    stockLeft,
    inCart,
}: {
    lang: Lang;
    stockLeft: number;
    inCart: number;
}) {
    if (stockLeft <= 0) return null;
    const parts: string[] = [];
    if (stockLeft <= LOW_STOCK_AT) {
        parts.push(tr(lang, 'stockOnlyLeft').replace('{n}', String(stockLeft)));
    }
    if (inCart > 0) {
        parts.push(tr(lang, 'stockInCart').replace('{n}', String(inCart)));
    }
    if (parts.length === 0) return null;
    return <StockChip tone="amber">{parts.join(' · ')}</StockChip>;
}

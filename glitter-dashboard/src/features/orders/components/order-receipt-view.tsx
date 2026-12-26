'use client';

import {
    ArrowLeft,
    Copy,
    Download,
    Loader2,
    Printer,
    Share2,
} from 'lucide-react';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import { ErrorState } from '@/components/feedback/error-state';
import { LoadingScreen } from '@/components/feedback/loading-screen';
import { useOrder } from '@/features/orders/use-orders';
import {
    copyReceipt,
    downloadReceipt,
    printReceipt,
    shareReceipt,
    useCanShareFiles,
    useReceiptImage,
    useReceiptPrefs,
    useReceiptShop,
} from '@/features/orders/use-receipt';
import type { ReceiptPaper } from '@/features/orders/receipt-image';
import { useToast } from '@/hooks/use-toast';
import { formatPrice } from '@/lib/formatters';
import { useI18n } from '@/lib/i18n';
import { cn } from '@/lib/utils';

/** On-screen width of the paper, kept to the real 58:80 ratio. */
const PAPER_PX: Record<ReceiptPaper, number> = { '80': 320, '58': 232 };

export function OrderReceiptView({ id }: { id: string }) {
    const { t } = useI18n();
    const { toast } = useToast();
    const { data: order, isLoading, isError, refetch } = useOrder(id);
    const [prefs, setPrefs] = useReceiptPrefs();
    const shop = useReceiptShop(order, prefs.lang);
    const { image, error } = useReceiptImage(order, shop, prefs);
    const canShare = useCanShareFiles();

    if (isLoading) return <LoadingScreen variant="page" />;
    if (isError || !order) {
        return (
            <ErrorState
                title={t('order.detail.errorTitle')}
                message={t('order.detail.errorMessage')}
                onRetry={() => void refetch()}
            />
        );
    }

    async function onShare() {
        if (!image || !order) return;
        const r = await shareReceipt(image, order);
        if (r === 'unsupported')
            toast({ title: t('order.receipt.shareUnsupported') });
    }

    async function onCopy() {
        if (!image) return;
        const ok = await copyReceipt(image);
        toast({
            title: ok
                ? t('order.receipt.copied')
                : t('order.receipt.copyFailed'),
            variant: ok ? 'success' : 'destructive',
        });
    }

    const print = () => image && printReceipt(image, prefs);

    return (
        <div className="mx-auto max-w-6xl space-y-4 pb-24 lg:pb-0">
            {/* ── Header ── */}
            <header className="flex flex-wrap items-start gap-3">
                <Button
                    variant="ghost"
                    size="icon"
                    nativeButton={false}
                    aria-label={t('common.back')}
                    className="mt-0.5 size-8 shrink-0 text-muted-foreground"
                    render={
                        <Link href={`/dashboard/orders/${id}`}>
                            <ArrowLeft className="size-4" />
                        </Link>
                    }
                />
                <div className="min-w-0 flex-1">
                    <h1 className="text-xl font-bold tracking-tight">
                        {t('order.receipt.title')}
                    </h1>
                    <p className="mt-1 text-sm text-muted-foreground">
                        {order.orderNumber} -{' '}
                        <span className="text-pink-600 dark:text-pink-300">
                            {formatPrice(order.grandTotal)}
                        </span>
                    </p>
                </div>
                <div className="flex items-center gap-2 max-lg:hidden">
                    {canShare && (
                        <Button
                            variant="outline"
                            size="sm"
                            disabled={!image}
                            onClick={() => void onShare()}
                        >
                            <Share2 className="size-4" />
                            {t('order.receipt.share')}
                        </Button>
                    )}
                    <Button
                        variant="outline"
                        size="sm"
                        disabled={!image}
                        onClick={() => void onCopy()}
                    >
                        <Copy className="size-4" />
                        {t('order.receipt.copy')}
                    </Button>
                    <Button
                        variant="outline"
                        size="sm"
                        disabled={!image}
                        onClick={() => image && downloadReceipt(image, order)}
                    >
                        <Download className="size-4" />
                        {t('order.receipt.download')}
                    </Button>
                    <Button
                        size="sm"
                        disabled={!image}
                        onClick={print}
                        className="bg-pink-500 text-white hover:bg-pink-600 dark:bg-pink-600 dark:hover:bg-pink-700"
                    >
                        <Printer className="size-4" />
                        {t('order.receipt.print')}
                    </Button>
                </div>
            </header>

            <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_320px]">
                {/* ── Preview ── */}
                <section className="overflow-hidden rounded-xl border bg-card shadow-xs">
                    <div className="flex items-center justify-between px-4 pt-4">
                        <h2 className="text-sm font-semibold">
                            {t('order.receipt.preview')}
                        </h2>
                        <span className="text-xs text-muted-foreground">
                            {prefs.paper} mm
                        </span>
                    </div>
                    <div className="m-4 flex justify-center rounded-lg bg-muted/60 px-4 py-8 dark:bg-muted/30">
                        <div
                            className="transition-[width] duration-300"
                            style={{
                                width: `min(${PAPER_PX[prefs.paper]}px, 100%)`,
                            }}
                        >
                            {error ? (
                                <div className="flex h-72 items-center justify-center rounded-md bg-white px-4 text-center text-sm text-red-600 shadow-sm">
                                    {t('order.receipt.failed')}
                                </div>
                            ) : image ? (
                                // eslint-disable-next-line @next/next/no-img-element
                                <img
                                    src={image.dataUrl}
                                    alt={t('order.receipt.title')}
                                    className="block h-auto w-full rounded-md bg-white shadow-[0_1px_2px_rgba(0,0,0,0.06),0_8px_24px_rgba(0,0,0,0.08)]"
                                />
                            ) : (
                                <div className="flex h-72 flex-col items-center justify-center gap-2 rounded-md bg-white text-sm text-zinc-500 shadow-sm">
                                    <Loader2 className="size-5 animate-spin" />
                                    {t('order.receipt.rendering')}
                                </div>
                            )}
                        </div>
                    </div>
                </section>

                {/* ── Settings ── */}
                <aside className="space-y-4 lg:sticky lg:top-20">
                    <section className="overflow-hidden rounded-xl border bg-card shadow-xs">
                        <div className="px-4 pt-4">
                            <h2 className="text-sm font-semibold">
                                {t('order.receipt.settings')}
                            </h2>
                        </div>
                        <div className="space-y-4 p-4">
                            <Field label={t('order.receipt.paper')}>
                                <Segmented
                                    value={prefs.paper}
                                    onChange={(paper) => setPrefs({ paper })}
                                    options={[
                                        ['80', t('order.receipt.paper80')],
                                        ['58', t('order.receipt.paper58')],
                                    ]}
                                />
                            </Field>
                            <Field label={t('order.receipt.language')}>
                                <Segmented
                                    value={prefs.lang}
                                    onChange={(lang) => setPrefs({ lang })}
                                    options={[
                                        ['en', 'English'],
                                        ['km', 'ខ្មែរ'],
                                    ]}
                                />
                            </Field>
                        </div>
                        <div className="divide-y border-t">
                            <ToggleRow
                                label={t('order.receipt.showLogo')}
                                checked={prefs.showLogo}
                                onChange={(v) => setPrefs({ showLogo: v })}
                            />
                            <ToggleRow
                                label={t('order.receipt.showSku')}
                                checked={prefs.showItemDetails}
                                onChange={(v) =>
                                    setPrefs({ showItemDetails: v })
                                }
                            />
                        </div>
                    </section>

                    <section className="rounded-xl border bg-card p-4 shadow-xs">
                        <h2 className="mb-2 text-sm font-semibold">
                            {t('order.receipt.howTo')}
                        </h2>
                        <ol className="list-decimal space-y-1.5 pl-4 text-sm text-muted-foreground marker:text-muted-foreground">
                            <li>{t('order.receipt.howTo1')}</li>
                            <li>{t('order.receipt.howTo2')}</li>
                            <li>{t('order.receipt.howTo3')}</li>
                        </ol>
                    </section>
                </aside>
            </div>

            {/* Phones / POS screens: actions stay at the bottom */}
            <div className="fixed inset-x-0 bottom-0 z-30 border-t bg-background/95 px-4 pb-[calc(env(safe-area-inset-bottom)+0.75rem)] pt-3 backdrop-blur lg:hidden">
                <div className="mx-auto flex max-w-xl items-center gap-2">
                    {canShare && (
                        <Button
                            variant="outline"
                            size="icon"
                            className="size-10 shrink-0"
                            disabled={!image}
                            onClick={() => void onShare()}
                            aria-label={t('order.receipt.share')}
                        >
                            <Share2 className="size-4" />
                        </Button>
                    )}
                    <Button
                        variant="outline"
                        size="icon"
                        className="size-10 shrink-0"
                        disabled={!image}
                        onClick={() => image && downloadReceipt(image, order)}
                        aria-label={t('order.receipt.download')}
                    >
                        <Download className="size-4" />
                    </Button>
                    <Button
                        disabled={!image}
                        onClick={print}
                        className="h-10 flex-1 bg-pink-500 text-white hover:bg-pink-600 dark:bg-pink-600 dark:hover:bg-pink-700"
                    >
                        <Printer className="size-4" />
                        {t('order.receipt.print')}
                    </Button>
                </div>
            </div>
        </div>
    );
}

function Field({ label, children }: { label: string; children: ReactNode }) {
    return (
        <div className="space-y-1.5">
            <p className="text-sm">{label}</p>
            {children}
        </div>
    );
}

/** Two-or-more options in one rounded track, like a tab switch. */
function Segmented<V extends string>({
    value,
    onChange,
    options,
}: {
    value: V;
    onChange: (v: V) => void;
    options: [V, string][];
}) {
    return (
        <div className="grid auto-cols-fr grid-flow-col gap-1 rounded-lg bg-muted p-1">
            {options.map(([v, label]) => (
                <button
                    key={v}
                    type="button"
                    aria-pressed={value === v}
                    onClick={() => onChange(v)}
                    className={cn(
                        'truncate rounded-md px-2 py-1.5 text-sm transition',
                        value === v
                            ? 'bg-background font-medium text-foreground shadow-sm'
                            : 'text-muted-foreground hover:text-foreground',
                    )}
                >
                    {label}
                </button>
            ))}
        </div>
    );
}

function ToggleRow({
    label,
    checked,
    onChange,
}: {
    label: string;
    checked: boolean;
    onChange: (v: boolean) => void;
}) {
    return (
        <label className="flex cursor-pointer items-center justify-between gap-3 px-4 py-3 text-sm">
            {label}
            <Switch checked={checked} onCheckedChange={onChange} />
        </label>
    );
}

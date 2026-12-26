'use client';

import {
    ArrowLeft,
    Banknote,
    ChevronRight,
    CircleCheck,
    Clock,
    Copy,
    CreditCard,
    ExternalLink,
    Loader2,
    MapPin,
    MoreHorizontal,
    Package,
    PackageOpen,
    Pencil,
    Phone,
    Printer,
    ReceiptText,
    Share2,
    ShoppingBag,
    Store,
    Truck,
    Undo2,
    Wallet,
    XCircle,
} from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState, type ReactNode } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { ImageLightbox } from '@/components/ui/image-lightbox';
import { SafeImg } from '@/components/ui/safe-image';
import { ErrorState } from '@/components/feedback/error-state';
import { LoadingScreen } from '@/components/feedback/loading-screen';
import { recordsApi, type RecordTrail } from '@/features/audit/audit-api';
import { renderReceipt } from '@/features/orders/receipt-image';
import {
    useOrder,
    useOrderInsights,
    useUpdateOrderStatus,
    useUpdatePaymentStatus,
} from '@/features/orders/use-orders';
import {
    printReceipt,
    shareReceipt,
    useCanShareFiles,
    useReceiptPrefs,
    useReceiptShop,
} from '@/features/orders/use-receipt';
import { useToast } from '@/hooks/use-toast';
import { getErrorMessage } from '@/lib/api-client';
import { getFileUrl } from '@/lib/file-url';
import { formatPrice } from '@/lib/formatters';
import { useI18n, type TranslationKey } from '@/lib/i18n';
import { usePermission } from '@/lib/permissions';
import { useAuthStore } from '@/stores/auth-store';
import {
    ORDER_TRANSITIONS,
    type Order,
    type OrderInsights,
    type OrderPaymentStatus,
    type OrderStatus,
    type PaymentMethod,
} from '@/types/order';
import {
    OrderSourceBadge,
    OrderStatusBadge,
    PaymentStatusBadge,
} from './order-status-badge';

const DELIVERY_METHOD_LABELS: Record<string, TranslationKey> = {
    cod: 'order.delivery.cod',
    grab: 'order.delivery.grab',
    pickup: 'order.delivery.pickup',
    vet_express: 'order.delivery.vetExpress',
};
const ORDER_PAYMENT_METHOD_LABELS: Record<string, TranslationKey> = {
    khqr: 'order.delivery.payKhqr',
    cod: 'order.delivery.payCod',
    on_pickup: 'order.delivery.payOnPickup',
};
const PAYMENT_METHOD_LABELS: Record<PaymentMethod, TranslationKey> = {
    cash: 'order.payment.method.cash',
    khqr: 'order.payment.method.khqr',
    aba: 'order.payment.method.aba',
};

/** The natural next step for an order, one stage at a time. */
const FORWARD: Partial<Record<OrderStatus, OrderStatus>> = {
    pending: 'processing',
    paid: 'processing',
    processing: 'shipped',
    shipped: 'completed',
};

/** True for any ABA / KHQR payment (real-API confirmed; no proof involved). */
function isAbaKhqr(
    paymentMethod: string | null,
    paymentMethodName: string | null,
): boolean {
    const m = paymentMethod ?? '';
    return (
        m === 'khqr' ||
        m === 'aba_khqr' ||
        m === 'aba_ecommerce' ||
        /khqr|aba/i.test(paymentMethodName ?? '')
    );
}

function formatDate(value: string | null): string {
    if (!value) return '';
    const d = new Date(value);
    if (Number.isNaN(d.getTime())) return '';
    return new Intl.DateTimeFormat('en-US', {
        dateStyle: 'medium',
        timeStyle: 'short',
    }).format(d);
}

type T = ReturnType<typeof useI18n>['t'];

function deliveryLabel(order: Order, t: T) {
    if (order.deliveryMethodName) return order.deliveryMethodName;
    const key = order.deliveryMethod
        ? DELIVERY_METHOD_LABELS[order.deliveryMethod]
        : undefined;
    return key ? t(key) : (order.deliveryMethod ?? '');
}

function regionLabel(order: Order, t: T) {
    if (order.deliveryRegionName) return order.deliveryRegionName;
    if (order.deliveryRegion === 'phnom_penh') return t('order.delivery.pp');
    if (order.deliveryRegion === 'province')
        return t('order.delivery.province');
    return order.deliveryRegion ?? '';
}

function paymentLabel(order: Order, t: T) {
    if (!order.paymentMethod) return '';
    if (isAbaKhqr(order.paymentMethod, order.paymentMethodName))
        return 'ABA KHQR';
    const name = (order.paymentMethodName ?? '')
        .replace(/\s*\([^)]*\)\s*$/, '')
        .trim();
    if (name) return name;
    const key = ORDER_PAYMENT_METHOD_LABELS[order.paymentMethod];
    return key ? t(key) : order.paymentMethod;
}

export function OrderDetailView({ id }: { id: string }) {
    const { t } = useI18n();
    const { toast } = useToast();
    const router = useRouter();
    const queryClient = useQueryClient();
    const { data: order, isLoading, isError, refetch } = useOrder(id);
    const updateStatus = useUpdateOrderStatus();
    const updatePayment = useUpdatePaymentStatus();
    const canCancelRefund = usePermission('orders.refund');
    const isAdmin = useAuthStore((s) => s.user?.role === 'admin');
    const { data: insights } = useOrderInsights(id);
    // Who changed what (activity log) — admins only.
    const trailKey = ['order-trail', id] as const;
    const { data: trail } = useQuery({
        queryKey: trailKey,
        queryFn: () => recordsApi.trail('orders', id),
        enabled: isAdmin,
        staleTime: 15_000,
    });
    const [receiptPrefs] = useReceiptPrefs();
    const receiptShop = useReceiptShop(order, receiptPrefs.lang);
    const [receiptBusy, setReceiptBusy] = useState<'print' | 'share' | null>(
        null,
    );
    const canShare = useCanShareFiles();
    // Payment receipt opens in the same image viewer as product photos.
    const [proofOpen, setProofOpen] = useState(false);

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

    const allowedNext = ORDER_TRANSITIONS[order.source]?.[order.status] ?? [];
    const forwardNext = FORWARD[order.status];
    const primaryNext =
        forwardNext && allowedNext.includes(forwardNext)
            ? forwardNext
            : undefined;
    // Cancel / refund return money and stock — managers and admins only.
    const exitNext: OrderStatus | undefined = !canCancelRefund
        ? undefined
        : allowedNext.includes('cancelled')
          ? 'cancelled'
          : allowedNext.includes('refunded')
            ? 'refunded'
            : undefined;

    const onError = (error: unknown) =>
        toast({
            title: t('common.toast.error'),
            description: getErrorMessage(error),
            variant: 'destructive',
        });

    function changeStatus(next: OrderStatus) {
        updateStatus.mutate(
            { id, status: next },
            {
                onSuccess: () => {
                    void queryClient.invalidateQueries({ queryKey: trailKey });
                    toast({
                        title: t('order.toast.statusUpdated'),
                        variant: 'success',
                    });
                },
                onError,
            },
        );
    }

    function togglePaid() {
        updatePayment.mutate(
            {
                id,
                paymentStatus:
                    order!.paymentStatus === 'paid' ? 'unpaid' : 'paid',
            },
            {
                onSuccess: () => {
                    void queryClient.invalidateQueries({ queryKey: trailKey });
                    toast({
                        title: t('order.toast.paymentUpdated'),
                        variant: 'success',
                    });
                },
                onError,
            },
        );
    }

    async function copy(text: string) {
        try {
            await navigator.clipboard.writeText(text);
            toast({ title: t('order.detail.copied'), variant: 'success' });
        } catch {
            toast({ title: t('common.toast.error'), variant: 'destructive' });
        }
    }

    /** Everything a delivery driver needs, as plain text. */
    function driverText() {
        const o = order!;
        return [
            o.orderNumber,
            o.customerName,
            o.customerPhone,
            o.deliveryAddress,
            o.deliveryLat != null && o.deliveryLng != null
                ? `https://www.google.com/maps?q=${o.deliveryLat},${o.deliveryLng}`
                : null,
            o.paymentStatus !== 'paid'
                ? `${t('order.detail.collect')}: ${formatPrice(o.grandTotal)}`
                : null,
            o.note ? `${t('order.detail.note')}: ${o.note}` : null,
        ]
            .filter(Boolean)
            .join('\n');
    }

    /** Draw the receipt image (saved settings) and print or share it. */
    async function quickReceipt(kind: 'print' | 'share') {
        if (!order) return;
        setReceiptBusy(kind);
        try {
            const canvas = await renderReceipt(
                order,
                receiptShop,
                receiptPrefs,
            );
            const image = { canvas, dataUrl: canvas.toDataURL('image/png') };
            if (kind === 'print') printReceipt(image, receiptPrefs);
            else if ((await shareReceipt(image, order)) === 'unsupported')
                toast({ title: t('order.receipt.shareUnsupported') });
        } catch {
            toast({
                title: t('order.receipt.failed'),
                variant: 'destructive',
            });
        } finally {
            setReceiptBusy(null);
        }
    }

    const units = order.items.reduce((n, it) => n + it.quantity, 0);
    const unitsText = t('order.detail.itemsCount').replace(
        '{n}',
        String(units),
    );
    const delivery = order.deliveryMethod
        ? [deliveryLabel(order, t), regionLabel(order, t)]
              .filter(Boolean)
              .join(' - ')
        : '';
    const payLabel = paymentLabel(order, t);
    const khqr = isAbaKhqr(order.paymentMethod, order.paymentMethodName);
    const proofSrc = getFileUrl(order.paymentProofUrl) ?? '';
    const paidAmount =
        order.payments.length > 0
            ? order.payments.reduce((n, p) => n + Number(p.amount), 0)
            : order.paymentStatus === 'paid'
              ? order.grandTotal
              : 0;
    const balance = Math.max(0, order.grandTotal - paidAmount);
    const showBalance =
        order.paymentStatus !== 'paid' &&
        order.paymentStatus !== 'refunded' &&
        balance > 0;

    return (
        <div className="mx-auto max-w-6xl space-y-4">
            {/* ── Header ── */}
            <header className="flex flex-wrap items-start gap-x-3 gap-y-3">
                <Button
                    variant="ghost"
                    size="icon"
                    nativeButton={false}
                    aria-label={t('order.detail.backToList')}
                    title={t('order.detail.backToList')}
                    className="mt-0.5 size-8 shrink-0 text-muted-foreground"
                    render={
                        <Link href="/dashboard/orders">
                            <ArrowLeft className="size-4" />
                        </Link>
                    }
                />
                <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                        <h1 className="text-xl font-bold tracking-tight">
                            {order.orderNumber}
                        </h1>
                        <PaymentStatusBadge status={order.paymentStatus} />
                        <OrderStatusBadge status={order.status} />
                    </div>
                    <p className="mt-1 flex flex-wrap items-center gap-x-1.5 gap-y-1 text-sm text-muted-foreground">
                        {formatDate(order.createdAt)}
                        <span aria-hidden>-</span>
                        <OrderSourceBadge source={order.source} />
                        {order.branchName && (
                            <>
                                <span aria-hidden>-</span>
                                {order.branchName}
                            </>
                        )}
                    </p>
                </div>
                <div className="flex items-center gap-2 max-sm:w-full max-sm:pl-11">
                    {canShare && (
                        <Button
                            variant="outline"
                            size="sm"
                            disabled={receiptBusy !== null}
                            onClick={() => void quickReceipt('share')}
                            aria-label={t('order.detail.shareReceipt')}
                        >
                            {receiptBusy === 'share' ? (
                                <Loader2 className="size-4 animate-spin" />
                            ) : (
                                <Share2 className="size-4" />
                            )}
                            {t('order.receipt.share')}
                        </Button>
                    )}
                    <Button
                        variant="outline"
                        size="sm"
                        disabled={receiptBusy !== null}
                        onClick={() => void quickReceipt('print')}
                    >
                        {receiptBusy === 'print' ? (
                            <Loader2 className="size-4 animate-spin" />
                        ) : (
                            <Printer className="size-4" />
                        )}
                        {t('order.detail.printNow')}
                    </Button>
                    <DropdownMenu>
                        <DropdownMenuTrigger
                            render={
                                <Button
                                    variant="outline"
                                    size="sm"
                                    aria-label={t('order.detail.moreActions')}
                                >
                                    <span className="max-sm:hidden">
                                        {t('order.detail.moreActions')}
                                    </span>
                                    <MoreHorizontal className="size-4 sm:hidden" />
                                </Button>
                            }
                        />
                        <DropdownMenuContent align="end" className="w-56">
                            <DropdownMenuItem
                                onClick={() => void copy(order.orderNumber)}
                            >
                                <Copy />
                                {t('order.detail.copyNumber')}
                            </DropdownMenuItem>
                            {order.deliveryAddress && (
                                <DropdownMenuItem
                                    onClick={() => void copy(driverText())}
                                >
                                    <Truck />
                                    {t('order.detail.copyDelivery')}
                                </DropdownMenuItem>
                            )}
                            <DropdownMenuItem
                                onClick={() =>
                                    router.push(
                                        `/dashboard/orders/${id}/receipt`,
                                    )
                                }
                            >
                                <ReceiptText />
                                {t('order.detail.receiptSettings')}
                            </DropdownMenuItem>
                            {exitNext && (
                                <>
                                    <DropdownMenuSeparator />
                                    <DropdownMenuItem
                                        variant="destructive"
                                        disabled={updateStatus.isPending}
                                        onClick={() => changeStatus(exitNext)}
                                    >
                                        <XCircle />
                                        {t('order.detail.changeTo')}{' '}
                                        {t(`order.status.${exitNext}` as const)}
                                    </DropdownMenuItem>
                                </>
                            )}
                        </DropdownMenuContent>
                    </DropdownMenu>
                </div>
            </header>

            <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_320px]">
                {/* ── Main column ── */}
                <div className="space-y-4">
                    {/* Items */}
                    <Card>
                        <div className="flex flex-wrap items-center gap-2 px-4 pt-4">
                            <OrderStatusBadge status={order.status} />
                            <span className="text-sm font-semibold">
                                {unitsText}
                            </span>
                            {delivery && (
                                <span className="ml-auto inline-flex items-center gap-1.5 text-xs text-muted-foreground">
                                    <Truck className="size-3.5" />
                                    {delivery}
                                </span>
                            )}
                        </div>
                        <ul className="mx-4 mt-3 divide-y rounded-lg border">
                            {order.items.map((item) => (
                                <ItemRow
                                    key={item.id}
                                    item={item}
                                    stock={
                                        insights?.stock[item.productVariantId]
                                    }
                                />
                            ))}
                        </ul>
                        <div className="flex min-h-14 items-center justify-end gap-2 px-4 py-3">
                            {primaryNext ? (
                                <Button
                                    size="sm"
                                    disabled={updateStatus.isPending}
                                    onClick={() => changeStatus(primaryNext)}
                                    className="bg-pink-500 text-white hover:bg-pink-600 dark:bg-pink-600 dark:hover:bg-pink-700"
                                >
                                    {updateStatus.isPending && (
                                        <Loader2 className="size-4 animate-spin" />
                                    )}
                                    {t('order.detail.changeTo')}{' '}
                                    {t(`order.status.${primaryNext}` as const)}
                                </Button>
                            ) : order.status === 'completed' ? (
                                <span className="inline-flex items-center gap-1.5 text-sm text-muted-foreground">
                                    <CircleCheck className="size-4 text-emerald-500" />
                                    {t('order.detail.done')}
                                </span>
                            ) : (
                                <span className="text-xs text-muted-foreground">
                                    {t('order.detail.updated')}{' '}
                                    {formatDate(order.updatedAt)}
                                </span>
                            )}
                        </div>
                    </Card>

                    {/* Payment */}
                    <Card>
                        <div className="flex items-center gap-3 px-4 pt-4">
                            <PaymentMark
                                kind={paymentKind(order.paymentMethod, khqr)}
                            />
                            <div className="min-w-0 flex-1">
                                <p className="truncate text-sm font-semibold">
                                    {payLabel || t('order.delivery.payVia')}
                                </p>
                                <p className="text-xs text-muted-foreground">
                                    {t('order.delivery.payVia')}
                                </p>
                            </div>
                            <PaymentStatusBadge status={order.paymentStatus} />
                        </div>
                        <dl className="mx-4 mt-3 space-y-2 rounded-lg border p-3 text-sm">
                            <SumRow
                                label={t('order.detail.subtotal')}
                                hint={unitsText}
                                value={formatPrice(order.subtotal)}
                            />
                            {order.discountTotal > 0 && (
                                <SumRow
                                    label={t('order.detail.discount')}
                                    hint={order.voucherCode ?? undefined}
                                    value={`−${formatPrice(order.discountTotal)}`}
                                />
                            )}
                            {order.shippingCost > 0 && (
                                <SumRow
                                    label={t('order.detail.shipping')}
                                    hint={delivery || undefined}
                                    value={formatPrice(order.shippingCost)}
                                />
                            )}
                            {order.taxAmount > 0 && (
                                <SumRow
                                    label={t('order.detail.tax')}
                                    value={formatPrice(order.taxAmount)}
                                />
                            )}
                            <div className="flex items-center justify-between font-semibold">
                                <dt>{t('order.detail.total')}</dt>
                                <dd className="tabular-nums text-pink-600 dark:text-pink-300">
                                    {formatPrice(order.grandTotal)}
                                </dd>
                            </div>
                            <div className="flex items-center justify-between border-t pt-2">
                                <dt>{t('order.detail.paidByCustomer')}</dt>
                                <dd className="tabular-nums">
                                    {formatPrice(paidAmount)}
                                </dd>
                            </div>
                            {showBalance && (
                                <div className="flex items-center justify-between font-medium text-amber-700 dark:text-amber-400">
                                    <dt>{t('order.detail.balanceDue')}</dt>
                                    <dd className="tabular-nums">
                                        {formatPrice(balance)}
                                    </dd>
                                </div>
                            )}
                        </dl>

                        {(order.payments.length > 0 ||
                            order.paymentReference ||
                            order.paymentProofUrl) && (
                            <div className="mx-4 mt-3 space-y-3 text-sm">
                                {order.payments.map((p) => (
                                    <div
                                        key={p.id}
                                        className="flex items-center justify-between gap-2"
                                    >
                                        <span className="flex min-w-0 items-center gap-2 truncate text-muted-foreground">
                                            <PaymentMark
                                                small
                                                kind={
                                                    p.method === 'cash'
                                                        ? 'cash'
                                                        : 'khqr'
                                                }
                                            />
                                            {t(PAYMENT_METHOD_LABELS[p.method])}
                                            {p.reference && (
                                                <span className="ml-1 font-mono text-xs">
                                                    - {p.reference}
                                                </span>
                                            )}
                                        </span>
                                        <span className="tabular-nums">
                                            {formatPrice(p.amount)}
                                        </span>
                                    </div>
                                ))}
                                {order.paymentReference && (
                                    <div>
                                        <p className="text-xs text-muted-foreground">
                                            {t('order.payment.reference')}
                                        </p>
                                        <p className="font-mono font-semibold">
                                            {order.paymentReference}
                                        </p>
                                        <p className="mt-0.5 text-xs text-muted-foreground">
                                            {t('order.payment.referenceHint')}
                                        </p>
                                    </div>
                                )}
                                {order.paymentProofUrl && (
                                    <div>
                                        <p className="mb-1 text-xs text-muted-foreground">
                                            {t('order.delivery.proof')}
                                        </p>
                                        <button
                                            type="button"
                                            onClick={() => setProofOpen(true)}
                                            className="block cursor-zoom-in"
                                        >
                                            <SafeImg
                                                src={proofSrc}
                                                alt="payment proof"
                                                className="h-32 w-auto rounded-lg border object-contain transition-opacity hover:opacity-90"
                                            />
                                        </button>
                                        <ImageLightbox
                                            images={[
                                                {
                                                    src: proofSrc,
                                                    alt: t(
                                                        'order.delivery.proof',
                                                    ),
                                                },
                                            ]}
                                            initialIndex={proofOpen ? 0 : null}
                                            onClose={() => setProofOpen(false)}
                                        />
                                    </div>
                                )}
                            </div>
                        )}

                        <div className="flex min-h-14 items-center justify-end px-4 py-3">
                            {order.paymentStatus !== 'refunded' && (
                                <Button
                                    variant="outline"
                                    size="sm"
                                    disabled={updatePayment.isPending}
                                    onClick={togglePaid}
                                >
                                    {updatePayment.isPending && (
                                        <Loader2 className="size-4 animate-spin" />
                                    )}
                                    {order.paymentStatus === 'paid'
                                        ? t('order.payment.markUnpaid')
                                        : t('order.payment.markPaid')}
                                </Button>
                            )}
                        </div>
                    </Card>

                    <Timeline
                        order={order}
                        trail={isAdmin ? trail : undefined}
                    />
                </div>

                {/* ── Sidebar ── */}
                <aside className="space-y-4">
                    <Card>
                        <CardSection title={t('order.detail.notes')}>
                            {order.note ? (
                                <p className="whitespace-pre-wrap text-sm">
                                    {order.note}
                                </p>
                            ) : (
                                <p className="text-sm text-muted-foreground">
                                    {t('order.detail.noNote')}
                                </p>
                            )}
                        </CardSection>
                    </Card>

                    <Card>
                        <CardSection title={t('order.detail.customer')}>
                            <CustomerBlock
                                order={order}
                                insight={insights?.customer ?? null}
                            />
                        </CardSection>

                        <CardSection title={t('order.detail.contact')} divided>
                            {order.customerPhone ? (
                                <div className="-my-1 flex items-center gap-0.5 text-sm">
                                    <span className="min-w-0 flex-1 truncate">
                                        {order.customerPhone}
                                    </span>
                                    <IconAction
                                        label={t('common.copy')}
                                        onClick={() =>
                                            void copy(order.customerPhone!)
                                        }
                                    >
                                        <Copy className="size-3.5" />
                                    </IconAction>
                                    <IconAction
                                        label={t('order.detail.call')}
                                        href={`tel:${order.customerPhone.replace(/\s+/g, '')}`}
                                    >
                                        <Phone className="size-3.5" />
                                    </IconAction>
                                </div>
                            ) : (
                                <p className="text-sm text-muted-foreground">
                                    {t('order.detail.noPhone')}
                                </p>
                            )}
                        </CardSection>

                        {order.deliveryAddress && (
                            <CardSection
                                title={t('order.detail.shippingAddress')}
                                divided
                                action={
                                    <IconAction
                                        label={t('order.detail.copyDelivery')}
                                        onClick={() => void copy(driverText())}
                                    >
                                        <Copy className="size-3.5" />
                                    </IconAction>
                                }
                            >
                                <p className="text-sm leading-relaxed">
                                    {order.customerName && (
                                        <>
                                            {order.customerName}
                                            <br />
                                        </>
                                    )}
                                    {order.deliveryAddress}
                                </p>
                                {order.deliveryLat != null &&
                                    order.deliveryLng != null && (
                                        <a
                                            href={`https://www.google.com/maps?q=${order.deliveryLat},${order.deliveryLng}`}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            className="mt-1.5 inline-flex items-center gap-1 text-sm text-pink-600 hover:underline dark:text-pink-300"
                                        >
                                            <MapPin className="size-3.5" />
                                            {t('order.delivery.viewMap')}
                                            <ExternalLink className="size-3" />
                                        </a>
                                    )}
                            </CardSection>
                        )}

                        {insights?.customer &&
                            insights.customer.recent.some(
                                (r) => r.id !== order.id,
                            ) && (
                                <CardSection
                                    title={t('order.insight.recent')}
                                    divided
                                >
                                    <ul className="-mx-2 -my-1">
                                        {insights.customer.recent
                                            .filter((r) => r.id !== order.id)
                                            .slice(0, 4)
                                            .map((r) => (
                                                <li key={r.id}>
                                                    <Link
                                                        href={`/dashboard/orders/${r.id}`}
                                                        className="flex items-center gap-2 rounded-md px-2 py-1.5 text-sm transition hover:bg-muted"
                                                    >
                                                        <span className="min-w-0 flex-1">
                                                            <span className="block truncate text-pink-600 dark:text-pink-300">
                                                                {r.orderNumber}
                                                            </span>
                                                            <span className="block text-xs text-muted-foreground">
                                                                {formatDate(
                                                                    r.createdAt,
                                                                )}
                                                            </span>
                                                        </span>
                                                        <span className="tabular-nums">
                                                            {formatPrice(
                                                                r.grandTotal,
                                                            )}
                                                        </span>
                                                    </Link>
                                                </li>
                                            ))}
                                    </ul>
                                </CardSection>
                            )}
                    </Card>
                </aside>
            </div>
        </div>
    );
}

/* ───────────────────────── building blocks ───────────────────────── */

type PaymentKind = 'khqr' | 'cash' | 'pickup' | 'other';

function paymentKind(method: string | null, khqr: boolean): PaymentKind {
    if (khqr) return 'khqr';
    if (method === 'cod' || method === 'cash') return 'cash';
    if (method === 'on_pickup') return 'pickup';
    return 'other';
}

/** Square payment-method tile: the Bakong KHQR mark, or a tinted icon. */
function PaymentMark({ kind, small }: { kind: PaymentKind; small?: boolean }) {
    const box = small ? 'size-5 rounded-md' : 'size-9 rounded-lg';
    if (kind === 'khqr')
        return (
            <SafeImg
                src="/khqr-mark.png"
                alt="KHQR"
                className={`${box} shrink-0 object-cover ring-1 ring-black/5`}
            />
        );
    const [Icon, cls] =
        kind === 'cash'
            ? [
                  Banknote,
                  'bg-emerald-100 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-300',
              ]
            : kind === 'pickup'
              ? [
                    Store,
                    'bg-amber-100 text-amber-600 dark:bg-amber-500/15 dark:text-amber-300',
                ]
              : [
                    CreditCard,
                    'bg-zinc-100 text-zinc-500 dark:bg-zinc-500/15 dark:text-zinc-400',
                ];
    return (
        <span
            className={`${box} flex shrink-0 items-center justify-center ${cls}`}
        >
            <Icon className={small ? 'size-3' : 'size-4'} />
        </span>
    );
}

function Card({ children }: { children: ReactNode }) {
    return (
        <section className="overflow-hidden rounded-xl border bg-card shadow-xs">
            {children}
        </section>
    );
}

function CardSection({
    title,
    action,
    divided,
    children,
}: {
    title: string;
    action?: ReactNode;
    divided?: boolean;
    children: ReactNode;
}) {
    return (
        <div className={divided ? 'border-t p-4' : 'p-4'}>
            <div className="mb-2 flex min-h-5 items-center justify-between gap-2">
                <h2 className="text-sm font-semibold">{title}</h2>
                {action && <div className="-my-1">{action}</div>}
            </div>
            {children}
        </div>
    );
}

function IconAction({
    label,
    onClick,
    href,
    children,
}: {
    label: string;
    onClick?: () => void;
    href?: string;
    children: ReactNode;
}) {
    const cls =
        'inline-flex size-7 shrink-0 items-center justify-center rounded-md text-muted-foreground transition hover:bg-muted hover:text-foreground';
    return href ? (
        <a href={href} aria-label={label} title={label} className={cls}>
            {children}
        </a>
    ) : (
        <button
            type="button"
            onClick={onClick}
            aria-label={label}
            title={label}
            className={cls}
        >
            {children}
        </button>
    );
}

function SumRow({
    label,
    hint,
    value,
}: {
    label: string;
    hint?: string;
    value: string;
}) {
    return (
        <div className="grid grid-cols-[1fr_auto] items-center gap-3 sm:grid-cols-[9rem_1fr_auto]">
            <dt>{label}</dt>
            <span className="truncate text-muted-foreground max-sm:hidden">
                {hint}
            </span>
            <dd className="tabular-nums">{value}</dd>
        </div>
    );
}

function ItemRow({
    item,
    stock,
}: {
    item: Order['items'][number];
    stock?: number;
}) {
    const img = getFileUrl(item.productImageUrl);
    const colorName =
        item.color && !item.color.startsWith('#') ? item.color : null;
    const variant = [item.size, colorName].filter(Boolean).join(' / ');
    return (
        <li className="flex items-center gap-3 p-3">
            <div className="relative shrink-0">
                <div className="flex size-12 items-center justify-center overflow-hidden rounded-lg border bg-muted/40">
                    {img ? (
                        <SafeImg
                            src={img}
                            alt={item.productName}
                            className="size-full object-cover"
                        />
                    ) : (
                        <Package className="size-5 text-muted-foreground/50" />
                    )}
                </div>
                <span className="absolute -right-1.5 -top-1.5 flex h-5 min-w-5 items-center justify-center rounded-full border-2 border-card bg-zinc-600 px-1 text-[10px] font-semibold text-white dark:bg-zinc-500">
                    {item.quantity}
                </span>
            </div>
            <div className="min-w-0 flex-1">
                <Link
                    href={`/dashboard/products/${item.productId}`}
                    className="line-clamp-1 text-sm font-medium text-pink-600 hover:underline dark:text-pink-300"
                >
                    {item.productName}
                </Link>
                {variant && (
                    <span className="mt-1 inline-block rounded bg-muted px-1.5 py-px text-xs text-muted-foreground">
                        {variant}
                    </span>
                )}
                <p className="mt-0.5 flex flex-wrap items-center gap-x-2 text-xs text-muted-foreground">
                    <span>SKU: {item.variantSku}</span>
                    {stock !== undefined && <StockText n={stock} />}
                </p>
            </div>
            <span className="text-sm tabular-nums text-muted-foreground max-sm:hidden">
                {formatPrice(item.unitPrice)} × {item.quantity}
            </span>
            <span className="w-20 shrink-0 text-right text-sm tabular-nums">
                {formatPrice(item.lineTotal)}
            </span>
        </li>
    );
}

function StockText({ n }: { n: number }) {
    const { t } = useI18n();
    const [cls, text] =
        n <= 0
            ? ['text-red-600 dark:text-red-400', t('order.stock.out')]
            : n <= 3
              ? [
                    'text-amber-600 dark:text-amber-400',
                    t('order.stock.low').replace('{n}', String(n)),
                ]
              : [
                    'text-emerald-600 dark:text-emerald-400',
                    t('order.stock.inStock').replace('{n}', String(n)),
                ];
    return (
        <span
            title={t('order.stock.title')}
            className={`inline-flex items-center gap-1 ${cls}`}
        >
            <span className="size-1.5 rounded-full bg-current" />
            {text}
        </span>
    );
}

function CustomerBlock({
    order,
    insight,
}: {
    order: Order;
    insight: OrderInsights['customer'];
}) {
    const { t } = useI18n();
    if (!order.customerName && !insight) {
        return (
            <p className="text-sm italic text-muted-foreground">
                {t('order.customer.walkIn')}
            </p>
        );
    }
    const level = !insight
        ? null
        : insight.orders >= 5
          ? t('order.insight.regular')
          : insight.orders >= 2
            ? t('order.insight.returning')
            : t('order.insight.new');
    const name = order.customerName ?? t('order.customer.walkIn');

    return (
        <div className="space-y-1">
            <div className="flex items-center gap-2">
                {order.customerId ? (
                    <Link
                        href={`/dashboard/customers/${order.customerId}`}
                        className="inline-flex min-w-0 items-center gap-0.5 text-sm text-pink-600 hover:underline dark:text-pink-300"
                    >
                        <span className="truncate">{name}</span>
                        <ChevronRight className="size-3.5 shrink-0" />
                    </Link>
                ) : (
                    <span className="truncate text-sm">{name}</span>
                )}
                {level && (
                    <span className="ml-auto shrink-0 rounded-full bg-pink-500/10 px-2 py-0.5 text-[11px] font-semibold text-pink-700 dark:text-pink-300">
                        {level}
                    </span>
                )}
            </div>
            {insight && (
                <p className="text-sm text-muted-foreground">
                    {t('order.insight.summaryLine')
                        .replace('{n}', String(insight.orders))
                        .replace('{spent}', formatPrice(insight.spent))}
                </p>
            )}
            {insight && !order.customerId && (
                <p className="text-xs text-muted-foreground">
                    {t('order.insight.byPhone')}
                </p>
            )}
        </div>
    );
}

type TrailEntryT = RecordTrail['entries'][number];

const ORDER_STATUSES: OrderStatus[] = [
    'awaiting_payment',
    'pending',
    'paid',
    'processing',
    'shipped',
    'completed',
    'cancelled',
    'expired',
    'refunded',
];
const PAYMENT_STATUSES: OrderPaymentStatus[] = [
    'unpaid',
    'partial',
    'paid',
    'refunded',
];
const isOrderStatus = (v: unknown): v is OrderStatus =>
    ORDER_STATUSES.includes(v as OrderStatus);
const isPaymentStatus = (v: unknown): v is OrderPaymentStatus =>
    PAYMENT_STATUSES.includes(v as OrderPaymentStatus);

type TimelineEvent = {
    id: string;
    at: string;
    actor: string | null;
    kind: 'created' | 'status' | 'payment' | 'update';
    status?: OrderStatus;
    fromStatus?: OrderStatus;
    payment?: OrderPaymentStatus;
    fromPayment?: OrderPaymentStatus;
};

/** Icon + tint for one timeline event. */
function eventLook(ev: TimelineEvent): { icon: typeof Package; cls: string } {
    if (ev.kind === 'created')
        return {
            icon: ShoppingBag,
            cls: 'bg-pink-100 text-pink-600 dark:bg-pink-500/15 dark:text-pink-300',
        };
    if (ev.kind === 'payment') {
        if (ev.payment === 'refunded')
            return {
                icon: Undo2,
                cls: 'bg-rose-100 text-rose-600 dark:bg-rose-500/15 dark:text-rose-300',
            };
        if (ev.payment === 'paid' || ev.payment === 'partial')
            return {
                icon: Wallet,
                cls: 'bg-emerald-100 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-300',
            };
        return {
            icon: Wallet,
            cls: 'bg-zinc-100 text-zinc-500 dark:bg-zinc-500/15 dark:text-zinc-400',
        };
    }
    if (ev.kind === 'status') {
        switch (ev.status) {
            case 'processing':
                return {
                    icon: PackageOpen,
                    cls: 'bg-indigo-100 text-indigo-600 dark:bg-indigo-500/15 dark:text-indigo-300',
                };
            case 'shipped':
                return {
                    icon: Truck,
                    cls: 'bg-violet-100 text-violet-600 dark:bg-violet-500/15 dark:text-violet-300',
                };
            case 'completed':
                return {
                    icon: CircleCheck,
                    cls: 'bg-emerald-100 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-300',
                };
            case 'cancelled':
            case 'expired':
                return {
                    icon: XCircle,
                    cls: 'bg-zinc-100 text-zinc-500 dark:bg-zinc-500/15 dark:text-zinc-400',
                };
            case 'refunded':
                return {
                    icon: Undo2,
                    cls: 'bg-rose-100 text-rose-600 dark:bg-rose-500/15 dark:text-rose-300',
                };
            default:
                return {
                    icon: Clock,
                    cls: 'bg-amber-100 text-amber-600 dark:bg-amber-500/15 dark:text-amber-300',
                };
        }
    }
    return {
        icon: Pencil,
        cls: 'bg-zinc-100 text-zinc-500 dark:bg-zinc-500/15 dark:text-zinc-400',
    };
}

function dayKey(value: string) {
    const d = new Date(value);
    return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
}

/** What happened to the order, grouped by day, newest first. */
function Timeline({
    order,
    trail,
}: {
    order: Order;
    trail: RecordTrail | undefined;
}) {
    const { t } = useI18n();

    const toEvent = (e: TrailEntryT): TimelineEvent => {
        const nv = e.changes?.new_value ?? {};
        const ov = e.changes?.old_value ?? {};
        const base = { id: e.id, at: e.createdAt, actor: e.actorName || null };
        if (e.action === 'create') return { ...base, kind: 'created' };
        if (isPaymentStatus(nv.paymentStatus))
            return {
                ...base,
                kind: 'payment',
                payment: nv.paymentStatus,
                fromPayment: isPaymentStatus(ov.paymentStatus)
                    ? ov.paymentStatus
                    : undefined,
            };
        if (isOrderStatus(nv.status))
            return {
                ...base,
                kind: 'status',
                status: nv.status,
                fromStatus: isOrderStatus(ov.status) ? ov.status : undefined,
            };
        return { ...base, kind: 'update' };
    };

    const entries = (trail?.entries ?? []).filter(
        (e) => e.status === 'success' || e.synthetic,
    );
    const events = entries.map(toEvent);
    if (!events.some((e) => e.kind === 'created'))
        events.push({
            id: 'created',
            at: order.createdAt,
            actor: null,
            kind: 'created',
        });
    events.sort((a, b) => new Date(b.at).getTime() - new Date(a.at).getTime());

    // Group by calendar day.
    const groups: { key: string; at: string; items: TimelineEvent[] }[] = [];
    for (const ev of events) {
        const key = dayKey(ev.at);
        const last = groups[groups.length - 1];
        if (last?.key === key) last.items.push(ev);
        else groups.push({ key, at: ev.at, items: [ev] });
    }

    const now = new Date();
    const yesterday = new Date(now);
    yesterday.setDate(now.getDate() - 1);
    const dayLabel = (at: string) => {
        const k = dayKey(at);
        if (k === dayKey(now.toISOString())) return t('common.today');
        if (k === dayKey(yesterday.toISOString()))
            return t('order.detail.historyYesterday');
        return new Intl.DateTimeFormat('en-US', {
            weekday: 'short',
            month: 'short',
            day: 'numeric',
            year: 'numeric',
        }).format(new Date(at));
    };
    const timeOf = (at: string) =>
        new Intl.DateTimeFormat('en-US', {
            hour: 'numeric',
            minute: '2-digit',
        }).format(new Date(at));

    const title = (ev: TimelineEvent) =>
        ev.kind === 'created'
            ? t('order.detail.historyCreated')
            : ev.kind === 'payment'
              ? t('order.detail.historyPayment')
              : ev.kind === 'status'
                ? t('order.detail.historyStatus')
                : t('order.detail.historyUpdate');

    return (
        <Card>
            <div className="flex items-center justify-between px-4 pt-4">
                <h2 className="text-sm font-semibold">
                    {t('order.detail.timeline')}
                </h2>
                <span className="text-xs text-muted-foreground">
                    {events.length}
                </span>
            </div>
            <div className="relative px-4 pb-4 pt-3">
                {groups.map((g, gi) => (
                    <div key={g.key} className="relative">
                        <p className="relative mb-2 ml-11 pt-1 text-xs font-medium text-muted-foreground">
                            {dayLabel(g.at)}
                        </p>
                        <ol className="space-y-1">
                            {g.items.map((ev, i) => {
                                const look = eventLook(ev);
                                const lastInGroup = i === g.items.length - 1;
                                const lastOverall =
                                    lastInGroup && gi === groups.length - 1;
                                const Icon = look.icon;
                                const from =
                                    ev.kind === 'status' && ev.fromStatus
                                        ? t(
                                              `order.status.${ev.fromStatus}` as TranslationKey,
                                          )
                                        : ev.kind === 'payment' &&
                                            ev.fromPayment
                                          ? t(
                                                `order.payment.${ev.fromPayment}` as TranslationKey,
                                            )
                                          : null;
                                const actor =
                                    ev.actor ??
                                    (ev.kind === 'created' &&
                                    order.source === 'online'
                                        ? t('order.detail.historyOnline')
                                        : null);
                                return (
                                    <li
                                        key={ev.id}
                                        className="relative flex gap-3 rounded-lg px-1 py-2 transition hover:bg-muted/40"
                                    >
                                        {/* Rail down to the next event (across the day label) */}
                                        {!lastOverall && (
                                            <span
                                                aria-hidden
                                                className={`absolute left-[17px] top-[22px] w-px bg-border ${
                                                    lastInGroup
                                                        ? '-bottom-9'
                                                        : '-bottom-3'
                                                }`}
                                            />
                                        )}
                                        <span
                                            className={`relative flex size-7 shrink-0 items-center justify-center rounded-full ring-4 ring-card ${look.cls}`}
                                        >
                                            <Icon
                                                className="size-3.5"
                                                strokeWidth={2.25}
                                            />
                                        </span>
                                        <div className="min-w-0 flex-1">
                                            <div className="flex items-start justify-between gap-3">
                                                <p className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 text-sm font-medium">
                                                    {title(ev)}
                                                    {ev.status && (
                                                        <OrderStatusBadge
                                                            status={ev.status}
                                                        />
                                                    )}
                                                    {ev.payment && (
                                                        <PaymentStatusBadge
                                                            status={ev.payment}
                                                        />
                                                    )}
                                                </p>
                                                <time
                                                    dateTime={ev.at}
                                                    title={formatDate(ev.at)}
                                                    className="mt-0.5 shrink-0 text-xs tabular-nums text-muted-foreground"
                                                >
                                                    {timeOf(ev.at)}
                                                </time>
                                            </div>
                                            {(from || actor) && (
                                                <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
                                                    {from && (
                                                        <span>
                                                            {t(
                                                                'order.detail.historyWas',
                                                            ).replace(
                                                                '{x}',
                                                                from,
                                                            )}
                                                        </span>
                                                    )}
                                                    {from && actor && (
                                                        <span aria-hidden>
                                                            -
                                                        </span>
                                                    )}
                                                    {actor && (
                                                        <span className="inline-flex items-center gap-1.5">
                                                            {ev.actor && (
                                                                <span className="flex size-4 items-center justify-center rounded-full bg-muted text-[9px] font-semibold text-foreground/70">
                                                                    {ev.actor
                                                                        .trim()
                                                                        .charAt(
                                                                            0,
                                                                        )
                                                                        .toUpperCase()}
                                                                </span>
                                                            )}
                                                            {ev.actor
                                                                ? ev.actor
                                                                : actor}
                                                        </span>
                                                    )}
                                                </p>
                                            )}
                                        </div>
                                    </li>
                                );
                            })}
                        </ol>
                    </div>
                ))}
            </div>
        </Card>
    );
}

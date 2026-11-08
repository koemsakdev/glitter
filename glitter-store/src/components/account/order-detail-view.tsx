'use client';

import { SafeImg } from '@/components/ui/safe-img';
import { useRouter } from 'next/navigation';
import { useEffect, useMemo, useState } from 'react';
import {
    MapPin,
    Package,
    Pencil,
    Receipt,
    Store,
    UserRound,
} from 'lucide-react';
import { EditOrderDetailsSheet } from '@/components/account/edit-order-details-sheet';
import { PlaceCard } from '@/components/ui/place-card';
import { OrderProgress } from '@/components/account/order-progress';
import { BackLink } from '@/components/ui/back-link';
import { MobileAppBar } from '@/components/ui/mobile-app-bar';
import { ReceiptModal } from '@/components/account/receipt-modal';
import { useAuth } from '@/lib/auth';
import { fileUrl, formatPrice } from '@/lib/api';
import { useLang } from '@/lib/lang-context';
import { tr, type Lang } from '@/lib/locale';
import {
    ORDER_STATUS_STYLE,
    PAYMENT_STATUS_STYLE,
    orderStatusLabel,
    paymentStatusLabel,
} from '@/lib/order-ui';
import type { OrderInfo } from '@/components/checkout/receipt-card';
import type { OrderDetail } from '@/lib/types';
import { onLiveChange } from '@/lib/realtime';
import {
    readGuestOrders,
    trackOrders,
    upgradeGuestOrders,
} from '@/lib/guest-orders';
import { ImageLightbox } from '@/components/image-lightbox';

/** A clean, consistent payment label. ABA/KHQR always reads "ABA KHQR"
 *  (regardless of what was stored — some old orders have a "(proof uploaded)"
 *  suffix or no name at all), and any stale "(…)" note is stripped otherwise. */
function cleanPaymentName(
    paymentMethod: string | null,
    paymentMethodName: string | null,
): string {
    const m = paymentMethod ?? '';
    if (m === 'khqr' || m === 'aba_khqr' || m === 'aba_ecommerce') {
        return 'ABA KHQR';
    }
    if (/khqr|aba/i.test(paymentMethodName ?? '')) return 'ABA KHQR';
    return (
        (paymentMethodName ?? '').replace(/\s*\([^)]*\)\s*$/, '').trim() || m
    );
}

/** Build the printable-receipt snapshot from a fetched order. */
/** Picked up at a branch (no delivery address) rather than delivered. */
/** Contact / delivery details can still be fixed before packing starts. */
const EDITABLE = ['pending', 'paid'];

function isPickupOrder(order: OrderDetail): boolean {
    return !order.deliveryAddress && !!order.branchName;
}

function toOrderInfo(order: OrderDetail): OrderInfo {
    const online =
        order.paymentMethod !== 'cod' && order.paymentMethod !== 'on_pickup';
    return {
        orderNumber: order.orderNumber,
        date: order.createdAt,
        customerName: order.customerName ?? '',
        customerPhone: order.customerPhone ?? '',
        deliveryAddress: order.deliveryAddress ?? '',
        pickupBranch: isPickupOrder(order) ? (order.branchName ?? '') : '',
        subtotal: order.subtotal,
        fee: order.shippingCost,
        discount: order.discountTotal,
        total: order.grandTotal,
        paymentName: cleanPaymentName(
            order.paymentMethod,
            order.paymentMethodName,
        ),
        deliveryName: order.deliveryMethodName ?? '',
        payNow: order.paymentStatus !== 'paid' && online,
        status: order.status,
        paymentStatus: order.paymentStatus,
        paid: order.paymentStatus === 'paid',
        // Bank QR with an uploaded receipt: staff still have to check it.
        reviewing:
            order.paymentStatus !== 'paid' &&
            order.paymentMethod === 'manual_qr',
        items: order.items.map((it) => {
            const colorName =
                it.color && !it.color.startsWith('#') ? it.color : null;
            return {
                name: it.productName,
                variant: [it.size, colorName].filter(Boolean).join(' · '),
                colorHex: it.color?.startsWith('#') ? it.color : null,
                size: it.size,
                colorName,
                qty: it.quantity,
                unitPrice: it.unitPrice,
                lineTotal: it.lineTotal,
            };
        }),
    };
}

export function OrderDetailView({
    lang: initialLang,
    id,
    brandName,
    logoUrl,
    telegramUrl,
}: {
    lang: Lang;
    id: string;
    brandName?: string;
    logoUrl?: string | null;
    telegramUrl?: string;
}) {
    const { lang } = useLang(initialLang);
    const router = useRouter();
    const { user, loading, authFetch } = useAuth();
    const [order, setOrder] = useState<OrderDetail | null>(null);
    // Tap the payment receipt to view it full-screen (same viewer as products).
    const [proofOpen, setProofOpen] = useState(false);
    const [state, setState] = useState<'loading' | 'ready' | 'notfound'>(
        'loading',
    );
    const [receiptOpen, setReceiptOpen] = useState(false);

    // No account: only orders saved on this device (found by number + phone).
    const [editOpen, setEditOpen] = useState(false);
    const guestRef = useMemo(
        () => (user ? null : readGuestOrders().find((r) => r.id === id)),
        [user, id],
    );
    useEffect(() => {
        if (!loading && !user && !guestRef) router.replace('/account');
    }, [loading, user, guestRef, router]);

    useEffect(() => {
        if (loading || (!user && !guestRef)) return;
        let active = true;
        function fetchOrder(): Promise<{ data?: OrderDetail }> {
            if (guestRef) {
                // An order saved before keys existed gets its key first.
                return upgradeGuestOrders()
                    .then((refs) =>
                        trackOrders(
                            refs.filter(
                                (r) => r.orderNumber === guestRef.orderNumber,
                            ),
                        ),
                    )
                    .then((list) => ({
                        data: list.find((o) => o.id === id),
                    }));
            }
            return authFetch(`/api/account/orders/${id}`).then((r) => {
                if (!r.ok) throw new Error('not found');
                return r.json() as Promise<{ data?: OrderDetail }>;
            });
        }
        function load() {
            fetchOrder()
                .then((d) => {
                    if (!active) return;
                    if (d.data) {
                        setOrder(d.data);
                        setState('ready');
                    } else {
                        setState('notfound');
                    }
                })
                .catch(() => active && setState('notfound'));
        }
        load();
        const off = onLiveChange(['orders'], () => load());
        return () => {
            active = false;
            off();
        };
    }, [loading, user, guestRef, authFetch, id]);

    if (state === 'loading') {
        return (
            <div className="mx-auto max-w-3xl animate-pulse px-4 pb-10 pt-[calc(env(safe-area-inset-top)+1.5rem)] md:pt-10">
                <div className="mb-4 h-4 w-16 rounded bg-zinc-200 dark:bg-zinc-800" />
                <div className="h-28 rounded-2xl border border-zinc-100 bg-white dark:border-zinc-800 dark:bg-zinc-900" />
                <div className="mt-4 h-48 rounded-2xl border border-zinc-100 bg-white dark:border-zinc-800 dark:bg-zinc-900" />
            </div>
        );
    }

    if (state === 'notfound' || !order) {
        return (
            <div className="mx-auto max-w-3xl px-4 pb-4 pt-0 md:p-8">
                <MobileAppBar
                    lang={lang}
                    title={tr(lang, 'orderDetails')}
                    fallbackHref="/account/orders"
                />
                <div className="hidden md:block">
                    <BackLink
                        lang={lang}
                        fallbackHref="/account/orders"
                        className="mb-6"
                    />
                </div>
                <div className="flex flex-col items-center gap-2 rounded-2xl border border-dashed border-zinc-200 py-16 text-center dark:border-zinc-700">
                    <Package className="size-8 text-zinc-300 dark:text-zinc-600" />
                    <p className="text-sm text-zinc-400">
                        {tr(lang, 'orderNotFound')}
                    </p>
                </div>
            </div>
        );
    }

    const proof = fileUrl(order.paymentProofUrl);
    const dateStr = new Date(order.createdAt).toLocaleString(
        lang === 'km' ? 'km-KH' : 'en-US',
        {
            year: 'numeric',
            month: 'short',
            day: 'numeric',
            hour: '2-digit',
            minute: '2-digit',
        },
    );
    const orderInfo = toOrderInfo(order);
    // Show the ABA KHQR mark for ABA/KHQR payments.
    const isKhqrPayment =
        order.paymentMethod === 'khqr' ||
        order.paymentMethod === 'aba_khqr' ||
        order.paymentMethod === 'aba_ecommerce' ||
        /khqr|aba/i.test(order.paymentMethodName ?? '');

    return (
        <div className="stagger mx-auto max-w-3xl px-4 pb-4 pt-0 md:p-8">
            {/* Native-app top bar on mobile: back · title · receipt shortcut. */}
            <MobileAppBar
                lang={lang}
                title={tr(lang, 'orderDetails')}
                fallbackHref="/account/orders"
                action={
                    <button
                        type="button"
                        onClick={() => setReceiptOpen(true)}
                        aria-label={tr(lang, 'orderReceipt')}
                        className="flex size-9 items-center justify-center rounded-full border border-zinc-200/80 bg-white text-zinc-700 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200"
                    >
                        <Receipt className="size-[1.15rem]" />
                    </button>
                }
            />

            {/* Desktop back + download-receipt action. */}
            <div className="mb-4 hidden items-center justify-between md:flex">
                <BackLink lang={lang} fallbackHref="/account/orders" />
                <button
                    type="button"
                    onClick={() => setReceiptOpen(true)}
                    className="inline-flex items-center gap-2 rounded-full bg-(--brand) px-4 py-2 text-sm font-semibold text-white shadow-lg shadow-(--brand)/25 transition-opacity hover:opacity-90"
                >
                    <Receipt className="size-4" />
                    {tr(lang, 'downloadReceipt')}
                </button>
            </div>

            {/* Header */}
            <div className="rounded-2xl border border-zinc-100 bg-white p-5 shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
                <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                        <p className="font-mono text-lg font-bold text-zinc-900 dark:text-zinc-100">
                            {order.orderNumber}
                        </p>
                        <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
                            {tr(lang, 'placedOn')} {dateStr}
                        </p>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                        <span
                            className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                                ORDER_STATUS_STYLE[order.status] ??
                                'bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300'
                            }`}
                        >
                            {orderStatusLabel(lang, order.status)}
                        </span>
                        <span
                            className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                                PAYMENT_STATUS_STYLE[order.paymentStatus] ??
                                'bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300'
                            }`}
                        >
                            {paymentStatusLabel(lang, order.paymentStatus)}
                        </span>
                    </div>
                </div>
            </div>

            {/* Where the order is now */}
            <div className="mt-4 rounded-2xl border border-zinc-100 bg-white px-3 py-5 shadow-sm sm:px-5 dark:border-zinc-800 dark:bg-zinc-900">
                <OrderProgress
                    lang={lang}
                    status={order.status}
                    pickup={isPickupOrder(order)}
                />
            </div>

            {/* Items */}
            <Section title={tr(lang, 'orderItems')}>
                <div className="divide-y divide-zinc-100 dark:divide-zinc-800">
                    {order.items.map((it) => {
                        // Show the colour as a swatch, never a raw hex code.
                        const swatch = it.color?.startsWith('#')
                            ? it.color
                            : null;
                        const colorName =
                            it.color && !it.color.startsWith('#')
                                ? it.color
                                : null;
                        const variant = [it.size, colorName]
                            .filter(Boolean)
                            .join(' · ');
                        const img = fileUrl(it.productImageUrl);
                        return (
                            <div
                                key={it.id}
                                className="flex items-center gap-3 px-5 py-3.5"
                            >
                                <span className="flex size-14 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-zinc-100 text-zinc-400 dark:bg-zinc-800">
                                    {img ? (
                                        <SafeImg
                                            src={img}
                                            alt={it.productName}
                                            className="size-full object-cover"
                                        />
                                    ) : (
                                        <Package className="size-5" />
                                    )}
                                </span>
                                <div className="min-w-0 flex-1">
                                    <p className="text-sm font-medium text-zinc-900 dark:text-zinc-100">
                                        {it.productName}
                                    </p>
                                    <p className="mt-0.5 flex items-center gap-1.5 text-xs text-zinc-500 dark:text-zinc-400">
                                        {swatch && (
                                            <span
                                                className="inline-block size-3 shrink-0 rounded-full border border-zinc-200 dark:border-zinc-700"
                                                style={{
                                                    backgroundColor: swatch,
                                                }}
                                            />
                                        )}
                                        <span>
                                            {variant ? `${variant} · ` : ''}
                                            {tr(lang, 'qty')} {it.quantity} ×{' '}
                                            {formatPrice(it.unitPrice)}
                                        </span>
                                    </p>
                                </div>
                                <span className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                                    {formatPrice(it.lineTotal)}
                                </span>
                            </div>
                        );
                    })}
                </div>
            </Section>

            {/* Delivery — editable until the shop starts packing */}
            <Section
                title={tr(lang, 'deliveryInfo')}
                action={
                    EDITABLE.includes(order.status) ? (
                        <button
                            type="button"
                            onClick={() => setEditOpen(true)}
                            className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-semibold text-(--brand) transition-colors hover:bg-(--brand)/10"
                        >
                            <Pencil className="size-3.5" />
                            {tr(lang, 'editDetails')}
                        </button>
                    ) : null
                }
            >
                <div className="space-y-2 px-5 py-4 text-sm">
                    {order.customerName && (
                        <Row
                            icon={UserRound}
                            label={order.customerName}
                            value={order.customerPhone ?? ''}
                        />
                    )}
                    {order.deliveryMethodName && (
                        <Row
                            icon={Store}
                            label={order.deliveryMethodName}
                            value={order.deliveryRegionName ?? ''}
                        />
                    )}
                    {order.deliveryAddress && (
                        <Row
                            icon={MapPin}
                            label={tr(lang, 'deliverTo')}
                            value={order.deliveryAddress}
                        />
                    )}
                    {order.branchName && (
                        <Row
                            icon={Store}
                            label={tr(
                                lang,
                                isPickupOrder(order) ? 'pickupAt' : 'shipsFrom',
                            )}
                            value={order.branchName}
                        />
                    )}
                    {order.deliveryLat != null && order.deliveryLng != null && (
                        <div className="pt-1.5">
                            <PlaceCard
                                lang={lang}
                                lat={order.deliveryLat}
                                lng={order.deliveryLng}
                            />
                        </div>
                    )}
                    {!EDITABLE.includes(order.status) &&
                        order.status !== 'cancelled' &&
                        order.status !== 'refunded' &&
                        order.status !== 'completed' && (
                            <p className="pt-1 text-xs text-zinc-400">
                                {tr(lang, 'editDetailsLocked')}
                            </p>
                        )}
                </div>
            </Section>

            {/* Payment */}
            <Section title={tr(lang, 'paymentInfo')}>
                <div className="space-y-3 px-5 py-4 text-sm">
                    <div className="flex items-center justify-between gap-3">
                        <span className="flex items-center gap-2 text-zinc-500 dark:text-zinc-400">
                            {isKhqrPayment && (
                                // eslint-disable-next-line @next/next/no-img-element
                                <img
                                    src="/khqr.png"
                                    alt="KHQR"
                                    className="h-6 w-auto shrink-0 rounded-md"
                                    onError={(e) => {
                                        e.currentTarget.style.display = 'none';
                                    }}
                                />
                            )}
                            <span className="font-medium text-zinc-900 dark:text-zinc-100">
                                {cleanPaymentName(
                                    order.paymentMethod,
                                    order.paymentMethodName,
                                ) || '—'}
                            </span>
                        </span>
                        <span
                            className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                                PAYMENT_STATUS_STYLE[order.paymentStatus] ??
                                'bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300'
                            }`}
                        >
                            {paymentStatusLabel(lang, order.paymentStatus)}
                        </span>
                    </div>
                    {order.paymentReference && (
                        <div className="flex items-center justify-between gap-3">
                            <span className="text-zinc-500 dark:text-zinc-400">
                                {tr(lang, 'receiptTxn')}
                            </span>
                            <span className="font-mono font-medium text-zinc-900 dark:text-zinc-100">
                                {order.paymentReference}
                            </span>
                        </div>
                    )}
                    {proof && (
                        <div>
                            <p className="mb-1.5 text-xs font-medium text-zinc-500 dark:text-zinc-400">
                                {tr(lang, 'paymentProof')}
                            </p>
                            <button
                                type="button"
                                onClick={() => setProofOpen(true)}
                                className="block cursor-zoom-in"
                            >
                                <SafeImg
                                    src={proof}
                                    alt="proof"
                                    className="max-h-56 rounded-xl border border-zinc-200 object-contain transition-opacity hover:opacity-90 dark:border-zinc-700"
                                />
                            </button>
                            <ImageLightbox
                                images={[
                                    {
                                        src: proof,
                                        alt: tr(lang, 'paymentProof'),
                                    },
                                ]}
                                initialIndex={proofOpen ? 0 : null}
                                onClose={() => setProofOpen(false)}
                            />
                        </div>
                    )}
                </div>
            </Section>

            {/* Totals */}
            <Section title={tr(lang, 'orderSummary')}>
                <div className="space-y-2 px-5 py-4 text-sm">
                    <Total
                        label={tr(lang, 'subtotal')}
                        value={formatPrice(order.subtotal)}
                    />
                    {order.discountTotal > 0 && (
                        <Total
                            label={tr(lang, 'discount')}
                            value={`- ${formatPrice(order.discountTotal)}`}
                        />
                    )}
                    <Total
                        label={tr(lang, 'deliveryFee')}
                        value={
                            order.shippingCost > 0
                                ? formatPrice(order.shippingCost)
                                : tr(lang, 'free')
                        }
                    />
                    {order.taxAmount > 0 && (
                        <Total
                            label={tr(lang, 'tax')}
                            value={formatPrice(order.taxAmount)}
                        />
                    )}
                    <div className="flex items-center justify-between border-t border-zinc-100 pt-2.5 dark:border-zinc-800">
                        <span className="text-sm font-bold text-zinc-900 dark:text-zinc-100">
                            {tr(lang, 'total')}
                        </span>
                        <span className="text-lg font-extrabold text-(--brand)">
                            {formatPrice(order.grandTotal)}
                        </span>
                    </div>
                </div>
            </Section>

            {order.note && (
                <Section title={tr(lang, 'orderNote')}>
                    <p className="px-5 py-4 text-sm text-zinc-600 dark:text-zinc-300">
                        {order.note}
                    </p>
                </Section>
            )}

            {/* Prominent receipt action on mobile (desktop uses the top button). */}
            <button
                type="button"
                onClick={() => setReceiptOpen(true)}
                className="mt-5 flex w-full items-center justify-center gap-2 rounded-2xl bg-(--brand) py-3.5 text-sm font-semibold text-white shadow-lg shadow-(--brand)/25 transition-opacity hover:opacity-90 md:hidden"
            >
                <Receipt className="size-4.5" />
                {tr(lang, 'downloadReceipt')}
            </button>

            {editOpen && (
                <EditOrderDetailsSheet
                    lang={lang}
                    order={order}
                    open
                    onClose={() => setEditOpen(false)}
                    authFetch={user ? authFetch : null}
                    // Read fresh: an older order may have just got its key.
                    guestToken={
                        readGuestOrders().find((r) => r.id === id)?.token
                    }
                    onSaved={(updated) => {
                        setOrder(updated);
                        setEditOpen(false);
                    }}
                />
            )}
            <ReceiptModal
                lang={lang}
                orderInfo={orderInfo}
                brandName={brandName}
                logoUrl={logoUrl}
                telegramUrl={telegramUrl}
                open={receiptOpen}
                onClose={() => setReceiptOpen(false)}
            />
        </div>
    );
}

function Section({
    title,
    action,
    children,
}: {
    title: string;
    action?: React.ReactNode;
    children: React.ReactNode;
}) {
    return (
        <div className="mt-4 overflow-hidden rounded-2xl border border-zinc-100 bg-white shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
            <div className="flex items-center justify-between gap-2 border-b border-zinc-100 px-5 py-3 dark:border-zinc-800">
                <p className="text-sm font-bold text-zinc-900 dark:text-zinc-100">
                    {title}
                </p>
                {action}
            </div>
            {children}
        </div>
    );
}

function Row({
    icon: Icon,
    label,
    value,
}: {
    icon: typeof MapPin;
    label: string;
    value: string;
}) {
    return (
        <div className="flex items-start gap-2.5">
            <Icon className="mt-0.5 size-4 shrink-0 text-(--brand)" />
            <span className="min-w-0">
                <span className="font-medium text-zinc-900 dark:text-zinc-100">
                    {label}
                </span>
                {value && (
                    <span className="block text-zinc-500 dark:text-zinc-400">
                        {value}
                    </span>
                )}
            </span>
        </div>
    );
}

function Total({ label, value }: { label: string; value: string }) {
    return (
        <div className="flex items-center justify-between">
            <span className="text-zinc-500 dark:text-zinc-400">{label}</span>
            <span className="font-medium text-zinc-900 dark:text-zinc-100">
                {value}
            </span>
        </div>
    );
}

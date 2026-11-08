'use client';

import Link from 'next/link';
import { useState } from 'react';
import {
    ChevronRight,
    Clock,
    Loader2,
    MapPin,
    Package,
    Phone,
    Search,
    Send,
    ShoppingBag,
    UserRound,
} from 'lucide-react';
import { fileUrl, formatPrice } from '@/lib/api';
import { OrderProgress } from '@/components/account/order-progress';
import { SafeImg } from '@/components/ui/safe-img';
import {
    saveGuestOrder,
    trackOrders,
    useGuestOrders,
} from '@/lib/guest-orders';
import { pick, tr, type Lang } from '@/lib/locale';
import {
    ORDER_STATUS_STYLE,
    PAYMENT_STATUS_STYLE,
    orderStatusLabel,
    paymentStatusLabel,
} from '@/lib/order-ui';
import type { Branch } from '@/lib/types';

const CARD =
    'rounded-3xl border border-zinc-200/70 bg-white p-5 shadow-sm shadow-zinc-900/5 sm:p-6 dark:border-zinc-800 dark:bg-zinc-900';
const INPUT =
    'h-11 w-full rounded-xl border border-zinc-200 bg-zinc-50/60 px-3.5 text-sm outline-none transition-all placeholder:text-zinc-400 focus:border-(--brand) focus:bg-white focus:ring-4 focus:ring-(--brand)/10 dark:border-zinc-700 dark:bg-zinc-800/40 dark:focus:bg-zinc-900';

/**
 * The account page for shoppers without an account: their orders placed on
 * this device (live status), order tracking by number + phone, the benefits
 * of signing up, and how to reach the shop.
 */
export function GuestAccountView({
    lang,
    telegramUrl,
    phone,
    branches,
}: {
    lang: Lang;
    telegramUrl?: string;
    phone?: string;
    branches: Branch[];
}) {
    const { orders, refresh } = useGuestOrders();

    return (
        <div className="mx-auto max-w-6xl px-4 pb-10 pt-0 md:pt-8">
            <h1 className="mb-5 mt-4 text-2xl font-bold tracking-tight text-zinc-900 md:mt-0 md:mb-6 md:text-3xl dark:text-zinc-100">
                {tr(lang, 'guestAccountTitle')}
            </h1>

            <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_360px]">
                <div className="min-w-0 space-y-5">
                    <DeviceOrders lang={lang} orders={orders} />
                    <TrackOrder lang={lang} onFound={refresh} />
                </div>
                <div className="min-w-0 space-y-5">
                    <MemberCard lang={lang} />
                    <HelpCard
                        lang={lang}
                        telegramUrl={telegramUrl}
                        phone={phone}
                        branches={branches}
                    />
                </div>
            </div>
        </div>
    );
}

function CardTitle({
    icon,
    title,
    hint,
}: {
    icon: React.ReactNode;
    title: string;
    hint?: string;
}) {
    return (
        <div className="flex items-start gap-3">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-2xl bg-(--brand)/10 text-(--brand)">
                {icon}
            </span>
            <div className="min-w-0">
                <h2 className="text-base font-bold tracking-tight text-zinc-900 dark:text-zinc-100">
                    {title}
                </h2>
                {hint && (
                    <p className="mt-0.5 text-sm text-zinc-500 dark:text-zinc-400">
                        {hint}
                    </p>
                )}
            </div>
        </div>
    );
}

function DeviceOrders({
    lang,
    orders,
}: {
    lang: Lang;
    orders: ReturnType<typeof useGuestOrders>['orders'];
}) {
    return (
        <section className={CARD}>
            <CardTitle
                icon={<Package className="size-5" />}
                title={tr(lang, 'guestDeviceOrders')}
                hint={tr(lang, 'guestDeviceOrdersHint')}
            />
            <div className="mt-5">
                {orders === null ? (
                    <div className="space-y-3">
                        {[0, 1].map((i) => (
                            <div
                                key={i}
                                className="h-20 animate-pulse rounded-2xl bg-zinc-100 dark:bg-zinc-800"
                            />
                        ))}
                    </div>
                ) : orders.length === 0 ? (
                    <div className="flex flex-col items-center rounded-2xl border border-dashed border-zinc-200 px-6 py-10 text-center dark:border-zinc-700">
                        <ShoppingBag className="size-8 text-zinc-300 dark:text-zinc-600" />
                        <p className="mt-3 text-sm text-zinc-500 dark:text-zinc-400">
                            {tr(lang, 'guestNoDeviceOrders')}
                        </p>
                        <Link
                            href="/products"
                            className="mt-4 rounded-full bg-(--brand) px-5 py-2.5 text-sm font-semibold text-white transition-[background-color,box-shadow,transform] hover:bg-[color-mix(in_oklab,var(--brand),black_12%)] hover:shadow-md active:scale-[0.98]"
                        >
                            {tr(lang, 'continueShopping')}
                        </Link>
                    </div>
                ) : (
                    <ul className="space-y-3">
                        {orders.map((o) => (
                            <li key={o.id}>
                                <Link
                                    href={`/account/orders/${o.id}`}
                                    className="group block rounded-2xl border border-zinc-200/70 p-4 transition-colors hover:border-zinc-300 hover:bg-zinc-50/80 dark:border-zinc-800 dark:hover:border-zinc-700 dark:hover:bg-zinc-800/50"
                                >
                                    <div className="flex items-start justify-between gap-3">
                                        <div className="min-w-0">
                                            <p className="font-mono text-sm font-bold text-zinc-900 dark:text-zinc-100">
                                                {o.orderNumber}
                                            </p>
                                            <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
                                                {new Date(
                                                    o.createdAt,
                                                ).toLocaleDateString(
                                                    lang === 'km'
                                                        ? 'km-KH'
                                                        : 'en-US',
                                                    {
                                                        year: 'numeric',
                                                        month: 'short',
                                                        day: 'numeric',
                                                    },
                                                )}
                                                {o.items?.length
                                                    ? ` · ${o.items.reduce((n, i) => n + i.quantity, 0)} ${tr(lang, 'itemsLabel')}`
                                                    : ''}
                                            </p>
                                        </div>
                                        <p className="shrink-0 text-lg font-extrabold text-(--brand)">
                                            {formatPrice(o.grandTotal)}
                                        </p>
                                    </div>
                                    <div className="mt-3 flex items-center gap-3">
                                        <div className="flex shrink-0 -space-x-2">
                                            {o.items.slice(0, 3).map((it) => {
                                                const img = fileUrl(
                                                    it.productImageUrl,
                                                );
                                                return (
                                                    <span
                                                        key={it.id}
                                                        className="size-10 overflow-hidden rounded-xl bg-zinc-100 ring-2 ring-white dark:bg-zinc-800 dark:ring-zinc-900"
                                                    >
                                                        {img && (
                                                            <SafeImg
                                                                src={img}
                                                                alt={
                                                                    it.productName
                                                                }
                                                                className="size-full object-cover"
                                                            />
                                                        )}
                                                    </span>
                                                );
                                            })}
                                        </div>
                                        <div className="min-w-0 flex-1">
                                            <OrderProgress
                                                lang={lang}
                                                status={o.status}
                                                pickup={
                                                    !o.deliveryAddress &&
                                                    !!o.branchName
                                                }
                                                compact
                                            />
                                        </div>
                                    </div>
                                    <div className="mt-3 flex items-center justify-between gap-2 border-t border-zinc-100 pt-3 dark:border-zinc-800">
                                        <div className="flex flex-wrap gap-1.5">
                                            <span
                                                className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                                                    ORDER_STATUS_STYLE[
                                                        o.status
                                                    ] ??
                                                    'bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300'
                                                }`}
                                            >
                                                {orderStatusLabel(
                                                    lang,
                                                    o.status,
                                                )}
                                            </span>
                                            <span
                                                className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                                                    PAYMENT_STATUS_STYLE[
                                                        o.paymentStatus
                                                    ] ??
                                                    'bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300'
                                                }`}
                                            >
                                                {paymentStatusLabel(
                                                    lang,
                                                    o.paymentStatus,
                                                )}
                                            </span>
                                        </div>
                                        <span className="flex items-center gap-0.5 text-xs font-semibold text-zinc-400 transition-colors group-hover:text-(--brand)">
                                            {tr(lang, 'viewDetails')}
                                            <ChevronRight className="size-4 transition-transform group-hover:translate-x-0.5" />
                                        </span>
                                    </div>
                                </Link>
                            </li>
                        ))}
                    </ul>
                )}
            </div>
        </section>
    );
}

function TrackOrder({
    lang,
    onFound,
}: {
    lang: Lang;
    onFound: () => Promise<void>;
}) {
    const [orderNumber, setOrderNumber] = useState('');
    const [phone, setPhone] = useState('');
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');

    async function submit(e: React.FormEvent) {
        e.preventDefault();
        setError('');
        let number = orderNumber.trim().toUpperCase();
        // Accept "41" or "000041" as well as "ORD-000041".
        if (/^\d+$/.test(number)) number = `ORD-${number.padStart(6, '0')}`;
        if (!number || !phone.trim())
            return setError(tr(lang, 'trackNotFound'));
        setBusy(true);
        try {
            const [found] = await trackOrders([
                { orderNumber: number, phone: phone.trim() },
            ]);
            if (!found) return setError(tr(lang, 'trackNotFound'));
            saveGuestOrder({
                orderNumber: found.orderNumber,
                phone: phone.trim(),
                id: found.id,
            });
            setOrderNumber('');
            setPhone('');
            await onFound();
        } catch {
            setError(tr(lang, 'trackNotFound'));
        } finally {
            setBusy(false);
        }
    }

    return (
        <section className={CARD}>
            <CardTitle
                icon={<Search className="size-5" />}
                title={tr(lang, 'trackTitle')}
                hint={tr(lang, 'trackHint')}
            />
            <form onSubmit={submit} className="mt-5">
                <div className="grid gap-3 sm:grid-cols-2">
                    <input
                        value={orderNumber}
                        onChange={(e) => setOrderNumber(e.target.value)}
                        placeholder={tr(lang, 'trackOrderNo')}
                        aria-label={tr(lang, 'trackOrderNo')}
                        className={INPUT}
                    />
                    <input
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        placeholder={tr(lang, 'trackPhone')}
                        aria-label={tr(lang, 'trackPhone')}
                        inputMode="tel"
                        className={INPUT}
                    />
                </div>
                {error && (
                    <p className="mt-3 text-sm font-medium text-red-600 dark:text-red-400">
                        {error}
                    </p>
                )}
                <button
                    type="submit"
                    disabled={busy}
                    className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl bg-(--brand) py-3 text-sm font-semibold text-white transition-[background-color,box-shadow,transform] hover:bg-[color-mix(in_oklab,var(--brand),black_12%)] hover:shadow-md active:scale-[0.98] disabled:opacity-60"
                >
                    {busy ? (
                        <Loader2 className="size-4 animate-spin" />
                    ) : (
                        <Search className="size-4" />
                    )}
                    {tr(lang, 'trackBtn')}
                </button>
            </form>
        </section>
    );
}

function MemberCard({ lang }: { lang: Lang }) {
    return (
        <section className={CARD}>
            <CardTitle
                icon={<UserRound className="size-5" />}
                title={tr(lang, 'guestMemberTitle')}
                hint={tr(lang, 'guestMemberBody')}
            />
            <ul className="mt-4 space-y-2.5">
                {(['guestPerk1', 'guestPerk2', 'guestPerk3'] as const).map(
                    (k) => (
                        <li
                            key={k}
                            className="flex items-start gap-2.5 text-sm text-zinc-700 dark:text-zinc-300"
                        >
                            <span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-(--brand)" />
                            {tr(lang, k)}
                        </li>
                    ),
                )}
            </ul>
            <div className="mt-5 grid grid-cols-2 gap-2.5">
                <Link
                    href="/account/register"
                    className="flex items-center justify-center rounded-xl bg-(--brand) py-3 text-sm font-semibold text-white transition-[background-color,box-shadow,transform] hover:bg-[color-mix(in_oklab,var(--brand),black_12%)] hover:shadow-md active:scale-[0.98]"
                >
                    {tr(lang, 'register')}
                </Link>
                <Link
                    href="/account/login"
                    className="flex items-center justify-center rounded-xl border border-zinc-200 py-3 text-sm font-semibold text-zinc-700 transition-colors hover:border-zinc-300 hover:bg-zinc-50 hover:text-zinc-900 dark:border-zinc-700 dark:text-zinc-200 dark:hover:border-zinc-600 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
                >
                    {tr(lang, 'login')}
                </Link>
            </div>
        </section>
    );
}

function HelpCard({
    lang,
    telegramUrl,
    phone,
    branches,
}: {
    lang: Lang;
    telegramUrl?: string;
    phone?: string;
    branches: Branch[];
}) {
    const hours = branches.find((b) => b.openingHours)?.openingHours;
    const handle = telegramUrl
        ?.replace(/^https?:\/\/(t\.me|telegram\.me)\//i, '@')
        .replace(/\/$/, '');
    return (
        <section className={CARD}>
            <CardTitle
                icon={<Send className="size-5" />}
                title={tr(lang, 'helpTitle')}
                hint={tr(lang, 'helpBody')}
            />
            <div className="mt-5 space-y-2.5">
                {telegramUrl && (
                    <a
                        href={telegramUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="flex items-center gap-3 rounded-xl bg-sky-50 px-4 py-3 text-sm font-semibold text-sky-700 transition-colors hover:bg-sky-100 dark:bg-sky-500/10 dark:hover:bg-sky-500/20 dark:text-sky-300"
                    >
                        <Send className="size-4 shrink-0" />
                        <span className="flex-1">
                            {tr(lang, 'helpTelegram')}
                        </span>
                        <span className="truncate text-xs font-medium opacity-80">
                            {handle}
                        </span>
                    </a>
                )}
                {phone && (
                    <a
                        href={`tel:${phone.replace(/\s+/g, '')}`}
                        className="flex items-center gap-3 rounded-xl bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-700 transition-colors hover:bg-emerald-100 dark:bg-emerald-500/10 dark:hover:bg-emerald-500/20 dark:text-emerald-300"
                    >
                        <Phone className="size-4 shrink-0" />
                        <span className="flex-1">{tr(lang, 'helpCall')}</span>
                        <span className="text-xs font-medium opacity-80">
                            {phone}
                        </span>
                    </a>
                )}
            </div>
            {(branches.length > 0 || hours) && (
                <div className="mt-5 space-y-2.5 border-t border-zinc-100 pt-4 text-sm dark:border-zinc-800">
                    {branches.length > 0 && (
                        <Link
                            href="/stores"
                            className="flex items-start gap-2.5 text-zinc-700 transition-colors hover:text-(--brand) dark:text-zinc-300"
                        >
                            <MapPin className="mt-0.5 size-4 shrink-0 text-(--brand)" />
                            <span className="space-y-0.5">
                                {branches.map((b) => (
                                    <span
                                        key={b.id}
                                        className="block font-medium"
                                    >
                                        {pick(
                                            lang,
                                            b.branchNameEn,
                                            b.branchNameKm,
                                        )}
                                    </span>
                                ))}
                            </span>
                        </Link>
                    )}
                    {hours && (
                        <p className="flex items-center gap-2.5 text-zinc-500 dark:text-zinc-400">
                            <Clock className="size-4 shrink-0" />
                            {hours}
                        </p>
                    )}
                </div>
            )}
        </section>
    );
}

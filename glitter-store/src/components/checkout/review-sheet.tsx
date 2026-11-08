'use client';

import {
    CreditCard,
    Loader2,
    MapPin,
    ShoppingBag,
    UserRound,
} from 'lucide-react';
import type { ReactNode } from 'react';
import { ResponsiveModal } from '@/components/ui/responsive-modal';
import { PlaceCard } from '@/components/ui/place-card';
import { SafeImg } from '@/components/ui/safe-img';
import { fileUrl, formatPrice } from '@/lib/api';
import { tr, type Lang } from '@/lib/locale';

export type ReviewSection = 'contact' | 'delivery' | 'payment' | 'items';

/**
 * Last look before the order is placed: who, where, how they pay and what —
 * each with an "Edit" that takes the shopper back to that part of the page.
 */
export function ReviewSheet({
    lang,
    open,
    onClose,
    onConfirm,
    onEdit,
    submitting,
    name,
    phone,
    deliveryName,
    regionName,
    address,
    pickupBranch,
    lat,
    lng,
    note,
    paymentName,
    items,
    subtotal,
    fee,
    discount,
    total,
}: {
    lang: Lang;
    open: boolean;
    onClose: () => void;
    onConfirm: () => void;
    onEdit: (section: ReviewSection) => void;
    submitting: boolean;
    name: string;
    phone: string;
    deliveryName: string;
    regionName: string;
    address?: string;
    pickupBranch?: string;
    lat: number | null;
    lng: number | null;
    note?: string;
    paymentName: string;
    items: { image: string; name: string; qty: number }[];
    subtotal: number;
    fee: number;
    discount: number;
    total: number;
}) {
    const block = (
        section: ReviewSection,
        icon: ReactNode,
        title: string,
        body: ReactNode,
    ) => (
        <div className="flex gap-3 border-b border-zinc-100 py-4 last:border-0 dark:border-zinc-800">
            <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-(--brand)/10 text-(--brand)">
                {icon}
            </span>
            <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
                        {title}
                    </p>
                    <button
                        type="button"
                        onClick={() => onEdit(section)}
                        className="rounded-md px-1.5 py-0.5 text-xs font-semibold text-(--brand) transition-colors hover:bg-(--brand)/10"
                    >
                        {tr(lang, 'edit')}
                    </button>
                </div>
                <div className="mt-1 text-sm text-zinc-800 dark:text-zinc-200">
                    {body}
                </div>
            </div>
        </div>
    );

    return (
        <ResponsiveModal
            open={open}
            onOpenChange={(o) => !o && !submitting && onClose()}
            title={tr(lang, 'reviewTitle')}
            className="sm:max-w-lg"
        >
            <div className="flex max-h-[85vh] flex-col">
                <div className="px-5 pb-1 pt-4">
                    <h2 className="text-lg font-bold tracking-tight text-zinc-900 dark:text-zinc-100">
                        {tr(lang, 'reviewTitle')}
                    </h2>
                    <p className="mt-0.5 text-sm text-zinc-500 dark:text-zinc-400">
                        {tr(lang, 'reviewHint')}
                    </p>
                </div>

                <div className="min-h-0 flex-1 overflow-y-auto px-5">
                    {block(
                        'contact',
                        <UserRound className="size-4" />,
                        tr(lang, 'reviewContact'),
                        <>
                            <p className="font-semibold">{name}</p>
                            <p className="text-zinc-500 dark:text-zinc-400">
                                {phone}
                            </p>
                        </>,
                    )}
                    {block(
                        'delivery',
                        <MapPin className="size-4" />,
                        tr(lang, 'reviewDelivery'),
                        <>
                            <p className="font-semibold">
                                {deliveryName}
                                {regionName ? (
                                    <span className="font-normal text-zinc-500 dark:text-zinc-400">
                                        {' '}
                                        · {regionName}
                                    </span>
                                ) : null}
                            </p>
                            {address && <p className="mt-0.5">{address}</p>}
                            {pickupBranch && (
                                <p className="mt-0.5">
                                    {tr(lang, 'pickupAt')}: {pickupBranch}
                                </p>
                            )}
                            {note && (
                                <p className="mt-1 text-zinc-500 dark:text-zinc-400">
                                    “{note}”
                                </p>
                            )}
                            {lat != null && lng != null && (
                                <div className="mt-2">
                                    <PlaceCard
                                        lang={lang}
                                        lat={lat}
                                        lng={lng}
                                    />
                                </div>
                            )}
                        </>,
                    )}
                    {block(
                        'payment',
                        <CreditCard className="size-4" />,
                        tr(lang, 'reviewPayment'),
                        <p className="font-semibold">{paymentName}</p>,
                    )}
                    {block(
                        'items',
                        <ShoppingBag className="size-4" />,
                        tr(lang, 'reviewItems'),
                        <ul className="space-y-2">
                            {items.map((it, i) => {
                                const img = fileUrl(it.image);
                                return (
                                    <li
                                        key={i}
                                        className="flex items-center gap-2.5"
                                    >
                                        <span className="size-9 shrink-0 overflow-hidden rounded-lg bg-zinc-100 dark:bg-zinc-800">
                                            {img && (
                                                <SafeImg
                                                    src={img}
                                                    alt={it.name}
                                                    className="size-full object-cover"
                                                />
                                            )}
                                        </span>
                                        <span className="min-w-0 flex-1 truncate">
                                            {it.name}
                                        </span>
                                        <span className="shrink-0 text-zinc-500">
                                            × {it.qty}
                                        </span>
                                    </li>
                                );
                            })}
                        </ul>,
                    )}
                </div>

                <div className="border-t border-zinc-100 bg-white px-5 py-4 dark:border-zinc-800 dark:bg-zinc-900">
                    <dl className="space-y-1 text-sm">
                        <div className="flex justify-between text-zinc-500 dark:text-zinc-400">
                            <dt>{tr(lang, 'subtotal')}</dt>
                            <dd>{formatPrice(subtotal)}</dd>
                        </div>
                        <div className="flex justify-between text-zinc-500 dark:text-zinc-400">
                            <dt>{tr(lang, 'deliveryFee')}</dt>
                            <dd>
                                {fee > 0 ? formatPrice(fee) : tr(lang, 'free')}
                            </dd>
                        </div>
                        {discount > 0 && (
                            <div className="flex justify-between text-emerald-600">
                                <dt>{tr(lang, 'discount')}</dt>
                                <dd>- {formatPrice(discount)}</dd>
                            </div>
                        )}
                        <div className="flex justify-between pt-1 text-base font-bold text-zinc-900 dark:text-zinc-100">
                            <dt>{tr(lang, 'total')}</dt>
                            <dd className="text-(--brand)">
                                {formatPrice(total)}
                            </dd>
                        </div>
                    </dl>
                    <button
                        type="button"
                        onClick={onConfirm}
                        disabled={submitting}
                        className="mt-4 flex w-full items-center justify-center gap-2 rounded-2xl bg-(--brand) py-3.5 text-sm font-bold text-white shadow-lg shadow-(--brand)/30 transition-[background-color,box-shadow,transform] hover:bg-[color-mix(in_oklab,var(--brand),black_12%)] hover:shadow-md active:scale-[0.98] disabled:opacity-60"
                    >
                        {submitting && (
                            <Loader2 className="size-4 animate-spin" />
                        )}
                        {tr(lang, 'reviewConfirm')}
                    </button>
                </div>
            </div>
        </ResponsiveModal>
    );
}

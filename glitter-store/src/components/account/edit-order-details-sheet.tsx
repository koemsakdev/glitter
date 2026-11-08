'use client';

import { useState } from 'react';
import { Loader2 } from 'lucide-react';
import { ResponsiveModal } from '@/components/ui/responsive-modal';
import { API_URL } from '@/lib/api';
import { tr, type Lang } from '@/lib/locale';
import {
    isValidAddress,
    isValidName,
    isValidPhone,
    normalizeKhPhone,
} from '@/lib/phone';
import type { OrderDetail } from '@/lib/types';

const INPUT =
    'h-11 w-full rounded-xl border border-zinc-200 bg-zinc-50/60 px-3.5 text-sm outline-none transition-all placeholder:text-zinc-400 focus:border-(--brand) focus:bg-white focus:ring-4 focus:ring-(--brand)/10 dark:border-zinc-700 dark:bg-zinc-800/40 dark:focus:bg-zinc-900';
const LABEL =
    'mb-1.5 block text-xs font-semibold text-zinc-600 dark:text-zinc-300';

/**
 * Fix the contact / delivery details of an order before the shop starts
 * packing it. Signed-in customers use their login; guests prove the order
 * with the secret key saved on their device when they placed it.
 */
export function EditOrderDetailsSheet({
    lang,
    order,
    open,
    onClose,
    onSaved,
    authFetch,
    guestToken,
}: {
    lang: Lang;
    order: OrderDetail;
    open: boolean;
    onClose: () => void;
    onSaved: (order: OrderDetail) => void;
    /** Signed-in: the auth fetch. Guest: null, and `guestToken` is used. */
    authFetch:
        ((input: string, init?: RequestInit) => Promise<Response>) | null;
    guestToken?: string;
}) {
    const hasAddress = order.deliveryAddress !== null;
    const [name, setName] = useState(order.customerName ?? '');
    const [phone, setPhone] = useState(order.customerPhone ?? '');
    const [address, setAddress] = useState(order.deliveryAddress ?? '');
    const [note, setNote] = useState(order.note ?? '');
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState('');

    async function save() {
        setError('');
        if (!isValidName(name)) return setError(tr(lang, 'nameInvalid'));
        if (!isValidPhone(phone)) return setError(tr(lang, 'invalidPhone'));
        if (hasAddress && !isValidAddress(address)) {
            return setError(tr(lang, 'addressShort'));
        }
        const changes = {
            customerName: name.trim(),
            customerPhone: normalizeKhPhone(phone) ?? phone.trim(),
            ...(hasAddress ? { deliveryAddress: address.trim() } : {}),
            note: note.trim(),
        };
        setSaving(true);
        try {
            const res = authFetch
                ? await authFetch(`/api/account/orders/${order.id}/details`, {
                      method: 'PATCH',
                      body: JSON.stringify(changes),
                  })
                : await fetch(`${API_URL}/api/orders/track/update`, {
                      method: 'POST',
                      headers: { 'Content-Type': 'application/json' },
                      body: JSON.stringify({
                          orderNumber: order.orderNumber,
                          token: guestToken ?? '',
                          ...changes,
                      }),
                  });
            const json = (await res.json()) as {
                data?: OrderDetail;
                message?: string | string[];
            };
            if (!res.ok || !json.data) {
                const msg = Array.isArray(json.message)
                    ? json.message[0]
                    : json.message;
                return setError(msg || tr(lang, 'orderFailed'));
            }
            onSaved(json.data);
        } catch {
            setError(tr(lang, 'orderFailed'));
        } finally {
            setSaving(false);
        }
    }

    return (
        <ResponsiveModal
            open={open}
            onOpenChange={(o) => !o && !saving && onClose()}
            title={tr(lang, 'editDetails')}
            className="sm:max-w-md"
        >
            <div className="space-y-4 px-5 pb-5 pt-4">
                <div>
                    <h2 className="text-lg font-bold tracking-tight text-zinc-900 dark:text-zinc-100">
                        {tr(lang, 'editDetails')}
                    </h2>
                    <p className="mt-0.5 text-sm text-zinc-500 dark:text-zinc-400">
                        {tr(lang, 'editDetailsHint')}
                    </p>
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                    <div>
                        <label className={LABEL}>{tr(lang, 'fullName')}</label>
                        <input
                            value={name}
                            onChange={(e) => setName(e.target.value)}
                            autoComplete="name"
                            className={INPUT}
                        />
                    </div>
                    <div>
                        <label className={LABEL}>{tr(lang, 'phone')}</label>
                        <input
                            value={phone}
                            onChange={(e) => setPhone(e.target.value)}
                            type="tel"
                            inputMode="tel"
                            placeholder="012 345 678"
                            className={INPUT}
                        />
                    </div>
                </div>
                {hasAddress && (
                    <div>
                        <label className={LABEL}>
                            {tr(lang, 'deliveryAddress')}
                        </label>
                        <textarea
                            value={address}
                            onChange={(e) => setAddress(e.target.value)}
                            rows={2}
                            placeholder={tr(lang, 'addressPlaceholder')}
                            className={`${INPUT} h-auto py-2.5`}
                        />
                    </div>
                )}
                <div>
                    <label className={LABEL}>{tr(lang, 'orderNote')}</label>
                    <input
                        value={note}
                        onChange={(e) => setNote(e.target.value)}
                        placeholder={tr(lang, 'notePlaceholder')}
                        className={INPUT}
                    />
                </div>
                {error && (
                    <p className="text-sm font-medium text-red-600 dark:text-red-400">
                        {error}
                    </p>
                )}
                <div className="grid grid-cols-2 gap-2.5 pt-1">
                    <button
                        type="button"
                        onClick={onClose}
                        disabled={saving}
                        className="rounded-xl border border-zinc-200 py-3 text-sm font-semibold text-zinc-700 transition-colors hover:border-zinc-300 hover:bg-zinc-50 dark:border-zinc-700 dark:text-zinc-200 dark:hover:bg-zinc-800"
                    >
                        {tr(lang, 'cancel')}
                    </button>
                    <button
                        type="button"
                        onClick={() => void save()}
                        disabled={saving}
                        className="flex items-center justify-center gap-2 rounded-xl bg-(--brand) py-3 text-sm font-semibold text-white transition-[background-color] hover:bg-[color-mix(in_oklab,var(--brand),black_12%)] disabled:opacity-60"
                    >
                        {saving && <Loader2 className="size-4 animate-spin" />}
                        {tr(lang, 'saveChanges')}
                    </button>
                </div>
            </div>
        </ResponsiveModal>
    );
}

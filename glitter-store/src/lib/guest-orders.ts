'use client';

import { useCallback, useEffect, useState } from 'react';
import { API_URL } from '@/lib/api';
import { onLiveChange } from '@/lib/realtime';
import type { OrderDetail } from '@/lib/types';

/**
 * Orders placed on this device without an account. Only the order number and
 * the secret key the API handed out when it was placed are kept — without
 * that key nobody (guessing numbers or phones) can open the order. Everything
 * else, including the live status, is fetched fresh.
 */
const KEY = 'glitter_guest_orders';
const MAX = 30;

export interface GuestOrderRef {
    orderNumber: string;
    /** The order's secret key — what the API needs to show it. */
    token?: string;
    /** Saved before keys existed; swapped for a key once (see upgrade). */
    phone?: string;
    /** Learned from the first successful lookup — links to the detail page. */
    id?: string;
}

export function readGuestOrders(): GuestOrderRef[] {
    try {
        const raw = localStorage.getItem(KEY);
        const list = raw ? (JSON.parse(raw) as GuestOrderRef[]) : [];
        return Array.isArray(list)
            ? list.filter((r) => !!r?.orderNumber && !!(r.token || r.phone))
            : [];
    } catch {
        return [];
    }
}

function writeGuestOrders(list: GuestOrderRef[]): void {
    try {
        localStorage.setItem(KEY, JSON.stringify(list.slice(0, MAX)));
    } catch {
        // storage blocked — the order can still be found with "Track an order"
    }
}

/** Remember a guest order on this device (newest first, no duplicates). */
export function saveGuestOrder(ref: GuestOrderRef): void {
    const number = ref.orderNumber.trim().toUpperCase();
    const rest = readGuestOrders().filter((r) => r.orderNumber !== number);
    writeGuestOrders([{ ...ref, orderNumber: number }, ...rest]);
}

/**
 * Orders saved before keys existed only have a phone: trade it for a key
 * once, then forget the phone. Returns the (possibly updated) list.
 */
export async function upgradeGuestOrders(): Promise<GuestOrderRef[]> {
    const refs = readGuestOrders();
    if (!refs.some((r) => !r.token && r.phone)) return refs;
    const upgraded = await Promise.all(
        refs.map(async (r) => {
            if (r.token || !r.phone) return r;
            try {
                const res = await fetch(`${API_URL}/api/orders/track/claim`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        orderNumber: r.orderNumber,
                        phone: r.phone,
                    }),
                });
                const json = (await res.json()) as {
                    data?: { token: string } | null;
                };
                return json.data?.token
                    ? {
                          orderNumber: r.orderNumber,
                          token: json.data.token,
                          id: r.id,
                      }
                    : r;
            } catch {
                return r; // try again next time
            }
        }),
    );
    writeGuestOrders(upgraded);
    return upgraded;
}

/** Look orders up by number + key. Unknown or mismatched ones are left out. */
export async function trackOrders(
    allRefs: GuestOrderRef[],
): Promise<OrderDetail[]> {
    const refs = allRefs.filter(
        (r): r is GuestOrderRef & { token: string } => !!r.token,
    );
    if (refs.length === 0) return [];
    const res = await fetch(`${API_URL}/api/orders/track`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
            orders: refs.map(({ orderNumber, token }) => ({
                orderNumber,
                token,
            })),
        }),
    });
    if (!res.ok) throw new Error('track');
    const json = (await res.json()) as { data?: OrderDetail[] };
    return json.data ?? [];
}

/** This device's guest orders with their live status. */
export function useGuestOrders(): {
    orders: OrderDetail[] | null;
    refresh: () => Promise<void>;
} {
    const [orders, setOrders] = useState<OrderDetail[] | null>(null);

    const refresh = useCallback(async () => {
        const refs = await upgradeGuestOrders();
        try {
            const found = await trackOrders(refs);
            // Keep the ids so each order links to its detail page.
            const byNumber = new Map(found.map((o) => [o.orderNumber, o]));
            writeGuestOrders(
                refs.map((r) => ({
                    ...r,
                    id: byNumber.get(r.orderNumber)?.id ?? r.id,
                })),
            );
            setOrders(
                refs
                    .map((r) => byNumber.get(r.orderNumber))
                    .filter((o): o is OrderDetail => !!o),
            );
        } catch {
            setOrders((prev) => prev ?? []);
        }
    }, []);

    useEffect(() => {
        // eslint-disable-next-line react-hooks/set-state-in-effect
        void refresh();
        return onLiveChange(['orders'], () => void refresh());
    }, [refresh]);

    return { orders, refresh };
}

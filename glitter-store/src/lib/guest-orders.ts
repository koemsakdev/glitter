'use client';

import { useCallback, useEffect, useState } from 'react';
import { API_URL } from '@/lib/api';
import { onLiveChange } from '@/lib/realtime';
import type { OrderDetail } from '@/lib/types';

/**
 * Orders placed on this device without an account. Only the order number and
 * checkout phone are kept (the API needs both to show an order); everything
 * else, including the live status, is fetched fresh.
 */
const KEY = 'glitter_guest_orders';
const MAX = 30;

export interface GuestOrderRef {
    orderNumber: string;
    phone: string;
    /** Learned from the first successful lookup — links to the detail page. */
    id?: string;
}

export function readGuestOrders(): GuestOrderRef[] {
    try {
        const raw = localStorage.getItem(KEY);
        const list = raw ? (JSON.parse(raw) as GuestOrderRef[]) : [];
        return Array.isArray(list) ? list : [];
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

/** Look orders up by number + phone. Unknown or mismatched ones are left out. */
export async function trackOrders(
    refs: GuestOrderRef[],
): Promise<OrderDetail[]> {
    if (refs.length === 0) return [];
    const res = await fetch(`${API_URL}/api/orders/track`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
            orders: refs.map(({ orderNumber, phone }) => ({
                orderNumber,
                phone,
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
        const refs = readGuestOrders();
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

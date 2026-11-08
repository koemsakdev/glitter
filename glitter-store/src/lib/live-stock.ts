'use client';

import { useCallback, useEffect, useState } from 'react';
import { API_URL } from '@/lib/api';
import { onLiveChange } from '@/lib/realtime';

/** variantId → units a shopper can buy right now (reserved units excluded). */
export type LiveStock = Record<string, number>;

/**
 * Live stock for these variants. Refreshes when another order or a stock edit
 * comes in, and when the shopper returns to the tab. `null` until the first
 * answer (or if the API can't be reached) — callers then fall back to what
 * they already know, and the API still has the final say at checkout.
 */
export function useLiveStock(
    variantIds: string[],
    branchId?: string,
): { stock: LiveStock | null; refresh: () => Promise<void> } {
    const [stock, setStock] = useState<LiveStock | null>(null);
    const ids = [...variantIds].sort().join(',');

    const refresh = useCallback(async () => {
        if (!ids) return;
        const params = new URLSearchParams({ variantIds: ids });
        if (branchId) params.set('branchId', branchId);
        try {
            const res = await fetch(
                `${API_URL}/api/inventory-branch/live-stock?${params}`,
                { cache: 'no-store' },
            );
            if (!res.ok) return;
            const json = (await res.json()) as {
                data: { variantId: string; available: number }[];
            };
            setStock(
                Object.fromEntries(
                    json.data.map((r) => [r.variantId, r.available]),
                ),
            );
        } catch {
            // Keep the last known stock.
        }
    }, [ids, branchId]);

    useEffect(() => {
        if (!ids) return;
        // eslint-disable-next-line react-hooks/set-state-in-effect
        void refresh();
        const onFocus = () => void refresh();
        window.addEventListener('focus', onFocus);
        const off = onLiveChange(['orders', 'products'], () => void refresh());
        return () => {
            window.removeEventListener('focus', onFocus);
            off();
        };
    }, [ids, refresh]);

    return { stock, refresh };
}

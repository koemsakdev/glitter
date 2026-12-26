'use client';

import {
    useCallback,
    useEffect,
    useMemo,
    useState,
    useSyncExternalStore,
} from 'react';
import { useBranch } from '@/features/branches/use-branches';
import { useStoreConfig } from '@/features/settings/use-settings';
import {
    canvasToBlob,
    printReceiptImage,
    renderReceipt,
    type ReceiptOptions,
    type ReceiptShop,
} from '@/features/orders/receipt-image';
import { getFileUrl } from '@/lib/file-url';
import type { Order } from '@/types/order';

const PREFS_KEY = 'glitter-receipt-prefs';

export const DEFAULT_RECEIPT_OPTIONS: ReceiptOptions = {
    paper: '80',
    lang: 'en',
    showLogo: true,
    showItemDetails: false,
};

function readPrefs(): ReceiptOptions {
    if (typeof window === 'undefined') return DEFAULT_RECEIPT_OPTIONS;
    try {
        const raw = JSON.parse(
            localStorage.getItem(PREFS_KEY) ?? '{}',
        ) as Partial<ReceiptOptions> | null;
        return {
            paper: raw?.paper === '58' ? '58' : '80',
            lang: raw?.lang === 'km' ? 'km' : 'en',
            showLogo: raw?.showLogo !== false,
            showItemDetails: raw?.showItemDetails === true,
        };
    } catch {
        return DEFAULT_RECEIPT_OPTIONS;
    }
}

/** Receipt settings (paper size, language…), remembered on this device. */
export function useReceiptPrefs() {
    const [prefs, setPrefs] = useState<ReceiptOptions>(readPrefs);
    const update = useCallback((patch: Partial<ReceiptOptions>) => {
        setPrefs((p) => {
            const next = { ...p, ...patch };
            try {
                localStorage.setItem(PREFS_KEY, JSON.stringify(next));
            } catch {
                /* private mode */
            }
            return next;
        });
    }, []);
    return [prefs, update] as const;
}

/** A full web address, so phones open it as a link after scanning. */
const fullUrl = (url: string) =>
    /^[a-z][a-z\d+.-]*:/i.test(url) ? url : `https://${url}`;

/** Shop name, logo and the branch's address/phone for the receipt header. */
export function useReceiptShop(
    order: Order | undefined,
    lang: ReceiptOptions['lang'],
): ReceiptShop {
    const { data: cfgData } = useStoreConfig();
    const { data: branch } = useBranch(order?.branchId);
    const cfg = cfgData?.config;

    return useMemo(() => {
        const contact = (id: string) =>
            cfg?.contacts?.find((c) => c.id === id)?.value ?? '';
        const name =
            (lang === 'km'
                ? cfg?.brandNameKm || cfg?.brandNameEn
                : cfg?.brandNameEn || cfg?.brandNameKm) || 'Glitter Shop';
        const branchName =
            (lang === 'km'
                ? branch?.branchNameKm || branch?.branchNameEn
                : branch?.branchNameEn) ||
            order?.branchName ||
            '';
        const address = branch
            ? [branch.streetAddress, branch.city].filter(Boolean).join(', ')
            : contact('address');
        const socials = (cfg?.socials ?? [])
            .filter((x) => x.url?.trim())
            .map((x) => ({ name: x.name, url: fullUrl(x.url.trim()) }));
        return {
            name,
            logoUrl: getFileUrl(cfg?.logoUrl) ?? '/logo.png',
            logoRadius: cfg?.logoRadius ?? 14,
            branchName,
            address,
            phone: branch?.phoneNumber || contact('phone'),
            socials,
        };
    }, [cfg, branch, order?.branchName, lang]);
}

export interface ReceiptImage {
    canvas: HTMLCanvasElement;
    dataUrl: string;
}

/** Draws the receipt image whenever the order, shop or settings change. */
export function useReceiptImage(
    order: Order | undefined,
    shop: ReceiptShop,
    opts: ReceiptOptions,
) {
    const [image, setImage] = useState<ReceiptImage | null>(null);
    const [error, setError] = useState(false);

    useEffect(() => {
        if (!order) return;
        let cancelled = false;
        renderReceipt(order, shop, opts)
            .then((canvas) => {
                if (cancelled) return;
                setImage({ canvas, dataUrl: canvas.toDataURL('image/png') });
                setError(false);
            })
            .catch(() => {
                if (!cancelled) setError(true);
            });
        return () => {
            cancelled = true;
        };
    }, [order, shop, opts]);

    return { image, error };
}

export function receiptFileName(order: Order) {
    return `receipt-${order.orderNumber}.png`;
}

export function printReceipt(image: ReceiptImage, opts: ReceiptOptions) {
    printReceiptImage(image.dataUrl, opts.paper, image.canvas.height);
}

export function downloadReceipt(image: ReceiptImage, order: Order) {
    const a = document.createElement('a');
    a.href = image.dataUrl;
    a.download = receiptFileName(order);
    document.body.appendChild(a);
    a.click();
    a.remove();
}

/** Share the PNG (Telegram, a printer app like RawBT…) where supported. */
export async function shareReceipt(
    image: ReceiptImage,
    order: Order,
): Promise<'shared' | 'unsupported' | 'cancelled'> {
    const blob = await canvasToBlob(image.canvas);
    const file = new File([blob], receiptFileName(order), {
        type: 'image/png',
    });
    if (!navigator.canShare?.({ files: [file] })) return 'unsupported';
    try {
        await navigator.share({ files: [file], title: order.orderNumber });
        return 'shared';
    } catch {
        return 'cancelled';
    }
}

export async function copyReceipt(image: ReceiptImage): Promise<boolean> {
    try {
        const blob = await canvasToBlob(image.canvas);
        await navigator.clipboard.write([
            new ClipboardItem({ 'image/png': blob }),
        ]);
        return true;
    } catch {
        return false;
    }
}

export function canShareFiles() {
    if (typeof navigator === 'undefined' || !navigator.canShare) return false;
    try {
        return navigator.canShare({
            files: [new File([''], 'x.png', { type: 'image/png' })],
        });
    } catch {
        return false;
    }
}

const noSubscribe = () => () => {};

/** Whether this device can share image files (phones / POS machines). */
export function useCanShareFiles() {
    return useSyncExternalStore(noSubscribe, canShareFiles, () => false);
}

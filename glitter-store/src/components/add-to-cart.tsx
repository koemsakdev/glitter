'use client';

import { StockHint } from '@/components/stock-hint';
import { QuantityInput } from '@/components/ui/quantity-input';
import { useLiveStock } from '@/lib/live-stock';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, ShoppingBag } from 'lucide-react';
import { useCart } from '@/lib/cart';
import { useLang } from '@/lib/lang-context';
import { colorLabel, tr, type Lang } from '@/lib/locale';
import { cn } from '@/lib/utils';
import { setPickedPrice } from '@/components/product-price';
import type { Product, ProductVariant } from '@/lib/types';

/** A color string that's really a hex code shouldn't be shown to customers. */
function isHexLike(s: string | null): boolean {
    return !!s && /^#?[0-9a-fA-F]{3,8}$/.test(s.trim());
}
function swatchColor(v: { color: string | null; colorHex: string | null }) {
    if (v.colorHex) return v.colorHex;
    if (isHexLike(v.color)) {
        const c = (v.color as string).trim();
        return c.startsWith('#') ? c : `#${c}`;
    }
    return '#d4d4d8';
}
function colorName(v: { color: string | null }) {
    return isHexLike(v.color) ? '' : (v.color ?? '');
}

function variantLabel(lang: Lang, v: ProductVariant): string {
    const color = colorLabel(lang, colorName(v)) || v.color;
    return [v.size, color].filter(Boolean).join(' · ') || v.variantSku;
}

export function AddToCart({
    product,
    lang: initialLang,
}: {
    product: Product;
    lang: Lang;
}) {
    const { lang } = useLang(initialLang);
    const { addItem, items } = useCart();
    const baseVariants = product.variants ?? [];
    // The page may be cached and counts reserved units — use live stock.
    const { stock: liveStock } = useLiveStock(baseVariants.map((v) => v.id));
    const variants = baseVariants.map((v) => ({
        ...v,
        quantityInStock: liveStock?.[v.id] ?? v.quantityInStock,
    }));

    // Distinct sizes / colors across the variant matrix (order preserved).
    const sizes = [
        ...new Set(variants.map((v) => v.size).filter(Boolean) as string[]),
    ];
    const colors: { key: string; name: string; hex: string }[] = [];
    for (const v of variants) {
        if (!v.color) continue;
        if (colors.some((c) => c.key === v.color)) continue;
        colors.push({
            key: v.color,
            name: colorName(v),
            hex: swatchColor(v),
        });
    }
    const hasSizes = sizes.length > 0;
    const hasColors = colors.length > 0;

    const firstInStock =
        variants.find((v) => v.quantityInStock > 0) ?? variants[0];
    const [size, setSize] = useState<string | null>(
        hasSizes ? (firstInStock?.size ?? null) : null,
    );
    const [color, setColor] = useState<string | null>(
        hasColors ? (firstInStock?.color ?? null) : null,
    );
    const [pickedQty, setQty] = useState(1);
    const [error, setError] = useState('');
    const [added, setAdded] = useState(false);
    // Portal target for the mobile fixed dock (avoids the PageTransition
    // transform trapping `position: fixed`). Only available after mount.
    const [mounted, setMounted] = useState(false);
    useEffect(() => setMounted(true), []);

    // Resolve the concrete variant from the current size/color picks.
    const selected =
        variants.find(
            (v) =>
                (!hasSizes || v.size === size) &&
                (!hasColors || v.color === color),
        ) ?? (!hasSizes && !hasColors ? firstInStock : undefined);

    const price = selected?.effectivePrice ?? product.price;
    const stockLeft = selected?.quantityInStock ?? 0;
    const inCart = selected
        ? (items.find((x) => x.variantId === selected.id)?.quantity ?? 0)
        : 0;
    // What can still be added once the cart's share is taken out.
    const maxQty = Math.max(0, stockLeft - inCart);
    const qty = Math.min(pickedQty, Math.max(1, maxQty));

    // Let the price near the title follow the picked size / colour.
    useEffect(() => {
        setPickedPrice(product.id, selected ? Number(price) : null);
    }, [product.id, selected, price]);
    useEffect(() => () => setPickedPrice(product.id, null), [product.id]);

    // Show EVERY colour (like the dashboard). Colours not made in the
    // selected size are faded; tapping one switches to a size that has it.
    const displayedSizes = sizes;
    const displayedColors = colors;
    const colorInSize = (c: string) =>
        !hasSizes ||
        size == null ||
        variants.some((v) => v.color === c && v.size === size);

    // A size is available if any of its variants is in stock (any color).
    const sizeInStock = (s: string) =>
        variants.some((v) => v.size === s && v.quantityInStock > 0);
    const colorInStock = (c: string) =>
        variants.some(
            (v) =>
                v.color === c &&
                (!hasSizes || size == null || v.size === size) &&
                v.quantityInStock > 0,
        );

    // Pick a size, keeping the color valid (prefer an in-stock pairing).
    function pickSize(s: string) {
        setError('');
        setSize(s);
        if (
            hasColors &&
            !variants.some((v) => v.size === s && v.color === color)
        ) {
            const match =
                variants.find((v) => v.size === s && v.quantityInStock > 0) ??
                variants.find((v) => v.size === s);
            setColor(match?.color ?? null);
        }
    }
    // Color doesn't constrain size — size drives which colors are shown.
    function pickColor(c: string) {
        setError('');
        setColor(c);
        if (hasSizes && !colorInSize(c)) {
            const match =
                variants.find((v) => v.color === c && v.quantityInStock > 0) ??
                variants.find((v) => v.color === c);
            if (match?.size) setSize(match.size);
        }
    }

    function handleAdd() {
        setError('');
        if (hasSizes && !size) return setError(tr(lang, 'selectSize'));
        if (hasColors && !color) return setError(tr(lang, 'selectColor'));
        if (!selected || selected.quantityInStock <= 0)
            return setError(tr(lang, 'outOfStock'));

        const primary =
            product.images?.find((i) => i.imageType === 'primary') ??
            product.images?.[0];
        addItem(
            {
                variantId: selected.id,
                productId: product.id,
                slug: product.slug,
                nameEn: product.nameEn,
                nameKm: product.nameKm,
                image: primary?.imageUrl ?? '',
                variantLabel: variantLabel(lang, selected),
                size: selected.size,
                colorName: colorLabel(lang, colorName(selected)) || null,
                colorHex: selected.colorHex,
                unitPrice: price,
            },
            qty,
            stockLeft,
        );
        setAdded(true);
        window.setTimeout(() => setAdded(false), 2500);
    }

    const selectedColorName = colorLabel(
        lang,
        colors.find((c) => c.key === color)?.name,
    );
    const canAdd = maxQty > 0;
    const allInCart = stockLeft > 0 && maxQty === 0;

    // Shared between the desktop inline row and the mobile fixed dock.
    const qtyStepper = (
        <QuantityInput
            value={qty}
            max={maxQty}
            onChange={setQty}
            lang={lang}
            size="lg"
            disabled={!canAdd}
        />
    );

    const addLabel = added
        ? tr(lang, 'added')
        : canAdd
          ? tr(lang, 'addToCart')
          : allInCart
            ? tr(lang, 'stockAllInCart')
            : tr(lang, 'outOfStock');

    return (
        <>
            <div className="mt-6 space-y-5">
                {/* Size */}
                {hasSizes && (
                    <div>
                        <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                            {tr(lang, 'size')}
                        </h2>
                        <div className="mt-2 flex flex-wrap gap-2">
                            {displayedSizes.map((s) => {
                                const active = s === size;
                                const oos = !sizeInStock(s);
                                return (
                                    <button
                                        key={s}
                                        type="button"
                                        onClick={() => pickSize(s)}
                                        className={cn(
                                            'flex min-w-11 items-center justify-center rounded-xl border px-4 py-2.5 text-sm font-bold transition-all active:scale-95',
                                            active
                                                ? 'border-(--brand) bg-(--brand) text-white shadow-md shadow-(--brand)/25'
                                                : 'border-zinc-200 bg-white text-zinc-700 hover:border-(--brand) hover:text-(--brand) dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200',
                                            oos &&
                                                'cursor-not-allowed border-zinc-100 text-zinc-300 line-through hover:border-zinc-100 hover:text-zinc-300 dark:border-zinc-800 dark:text-zinc-600 dark:hover:border-zinc-800',
                                        )}
                                    >
                                        {s}
                                    </button>
                                );
                            })}
                        </div>
                    </div>
                )}

                {/* Color */}
                {hasColors && (
                    <div>
                        <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                            {tr(lang, 'color')}
                            {selectedColorName && (
                                <span className="ml-1.5 font-normal text-zinc-500 dark:text-zinc-400">
                                    {selectedColorName}
                                </span>
                            )}
                        </h2>
                        <div className="mt-2 flex flex-wrap gap-2.5">
                            {displayedColors.map((c) => {
                                const active = c.key === color;
                                const otherSize = !colorInSize(c.key);
                                const oos = !otherSize && !colorInStock(c.key);
                                return (
                                    <button
                                        key={c.key}
                                        type="button"
                                        title={
                                            colorLabel(lang, c.name) ||
                                            undefined
                                        }
                                        onClick={() => pickColor(c.key)}
                                        className={cn(
                                            'relative flex size-9 items-center justify-center rounded-full border border-black/15 shadow-sm transition-all hover:scale-110 dark:border-white/30',
                                            active &&
                                                'ring-2 ring-(--brand) ring-offset-2 ring-offset-white dark:ring-offset-zinc-950',
                                            oos && 'opacity-40',
                                            otherSize &&
                                                'opacity-35 saturate-50 hover:opacity-70',
                                        )}
                                        style={{ backgroundColor: c.hex }}
                                    >
                                        {active && (
                                            <Check className="size-4 text-white drop-shadow-[0_1px_1px_rgba(0,0,0,0.7)]" />
                                        )}
                                        {oos && (
                                            <span className="absolute h-px w-full rotate-45 bg-zinc-400" />
                                        )}
                                    </button>
                                );
                            })}
                        </div>
                    </div>
                )}

                {/* Quantity + add to cart — inline on desktop; on mobile this row is
                hidden and the fixed dock below takes over. */}
                <div className="hidden flex-wrap items-center gap-3 pt-1 md:flex">
                    {qtyStepper}
                    <button
                        type="button"
                        onClick={handleAdd}
                        disabled={!canAdd}
                        className="flex flex-1 items-center justify-center gap-2 rounded-full bg-(--brand) px-8 py-3.5 text-sm font-semibold text-white shadow-lg shadow-(--brand)/25 transition-all hover:opacity-90 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-50 sm:flex-none sm:px-12"
                    >
                        <ShoppingBag className="size-4.5" />
                        {addLabel}
                    </button>
                </div>

                <StockHint
                    lang={lang}
                    stockLeft={stockLeft}
                    inCart={inCart}
                />
                {error && (
                    <p className="text-sm font-medium text-red-600 dark:text-red-400">
                        {error}
                    </p>
                )}
                {added && (
                    <p className="text-sm font-medium text-emerald-600">
                        {tr(lang, 'added')} ·{' '}
                        <Link href="/checkout" className="underline">
                            {tr(lang, 'viewCart')}
                        </Link>
                    </p>
                )}
            </div>

            {/* Mobile fixed dock — portaled to the body so `position: fixed` isn't
            trapped by the page-transition transform. */}
            {mounted &&
                createPortal(
                    <div className="fixed inset-x-0 bottom-0 z-40 border-t border-zinc-200/80 bg-white/90 px-4 pb-[calc(env(safe-area-inset-bottom)+0.7rem)] pt-3 backdrop-blur-xl md:hidden dark:border-zinc-800/80 dark:bg-zinc-950/90">
                        <div className="mx-auto flex max-w-md items-center gap-3">
                            {qtyStepper}
                            <button
                                type="button"
                                onClick={handleAdd}
                                disabled={!canAdd}
                                className="flex flex-1 items-center justify-center gap-2 rounded-full bg-(--brand) px-6 py-3.5 text-sm font-semibold text-white shadow-lg shadow-(--brand)/25 transition-all active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-50"
                            >
                                <ShoppingBag className="size-4.5" />
                                {addLabel}
                            </button>
                        </div>
                    </div>,
                    document.body,
                )}
        </>
    );
}

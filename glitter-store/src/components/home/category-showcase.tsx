'use client';

import Link from 'next/link';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowRight, ChevronLeft, ChevronRight } from 'lucide-react';
import { SafeImg } from '@/components/ui/safe-img';
import { fileUrl } from '@/lib/api';
import { useLang } from '@/lib/lang-context';
import { pick, tr, type Lang } from '@/lib/locale';
import { cn } from '@/lib/utils';
import type { Category } from '@/lib/types';

/** Up to this many categories fit as one even grid row on desktop. */
const GRID_MAX = 4;

/**
 * "Shop by category": cards with the name, live product count and a "Shop now"
 * cue beside the category illustration. Adapts to how many categories the
 * dashboard has, so it's always one tidy row:
 *   1 → one wide card · 2–4 → an even grid (on phones 3 = one wide + two)
 *   5+ → a swipeable row with ‹ › buttons (one row high however many there are)
 */
export function CategoryShowcase({
    lang: initialLang,
    title,
    categories,
    counts,
}: {
    lang: Lang;
    title: string;
    categories: Category[];
    /** category id → number of products in it */
    counts: Record<string, number>;
}) {
    const { lang } = useLang(initialLang);
    const total = categories.length;
    const scrollable = total > GRID_MAX;

    // Carousel state (5+ categories): which arrows are usable.
    const rowRef = useRef<HTMLDivElement>(null);
    const [edges, setEdges] = useState({ start: true, end: false });
    const updateEdges = useCallback(() => {
        const el = rowRef.current;
        if (!el) return;
        setEdges({
            start: el.scrollLeft <= 4,
            end: el.scrollLeft + el.clientWidth >= el.scrollWidth - 4,
        });
    }, []);
    useEffect(() => {
        const el = rowRef.current;
        if (!scrollable || !el) return;
        const ro = new ResizeObserver(updateEdges);
        ro.observe(el);
        return () => ro.disconnect();
    }, [scrollable, updateEdges]);
    function scrollByPage(dir: 1 | -1) {
        const el = rowRef.current;
        if (el)
            el.scrollBy({
                left: dir * el.clientWidth * 0.9,
                behavior: 'smooth',
            });
    }

    if (total === 0) return null;

    const grid = {
        1: 'grid-cols-1',
        2: 'grid-cols-2',
        3: 'grid-cols-2 lg:grid-cols-3',
        4: 'grid-cols-2 lg:grid-cols-4',
    }[Math.min(total, GRID_MAX) as 1 | 2 | 3 | 4];

    return (
        <section className="mx-auto max-w-6xl px-4 py-8">
            <div className="flex items-center justify-between gap-3">
                <h2 className="flex items-center gap-2.5 text-lg font-bold text-zinc-900 dark:text-zinc-50">
                    <span className="h-5 w-1 rounded-full bg-(--brand)" />
                    {title}
                </h2>
                <div className="flex items-center gap-2">
                    {scrollable && (
                        <span className="hidden items-center gap-1.5 sm:flex">
                            {([-1, 1] as const).map((dir) => (
                                <button
                                    key={dir}
                                    type="button"
                                    onClick={() => scrollByPage(dir)}
                                    disabled={
                                        dir === -1 ? edges.start : edges.end
                                    }
                                    aria-label={
                                        dir === -1 ? 'Previous' : 'Next'
                                    }
                                    className="flex size-8 items-center justify-center rounded-full border border-zinc-200 bg-white text-zinc-600 transition-colors hover:border-(--brand)/50 hover:text-(--brand) disabled:pointer-events-none disabled:opacity-35 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300"
                                >
                                    {dir === -1 ? (
                                        <ChevronLeft className="size-4" />
                                    ) : (
                                        <ChevronRight className="size-4" />
                                    )}
                                </button>
                            ))}
                        </span>
                    )}
                    <Link
                        href="/products"
                        className="inline-flex items-center gap-1 rounded-full bg-zinc-100 px-3 py-1.5 text-xs font-semibold text-zinc-700 transition-colors hover:bg-(--brand)/10 hover:text-(--brand) dark:bg-zinc-800 dark:text-zinc-200"
                    >
                        {tr(lang, 'viewAll')}
                        <ChevronRight className="size-3.5" />
                    </Link>
                </div>
            </div>

            {scrollable ? (
                <div
                    ref={rowRef}
                    onScroll={updateEdges}
                    className="-mx-4 -mb-2 mt-3 flex snap-x snap-mandatory scroll-px-4 gap-3 overflow-x-auto px-4 pb-4 pt-2 [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden sm:mx-0 sm:scroll-px-0 sm:gap-4 sm:px-0"
                >
                    {categories.map((c) => (
                        <div
                            key={c.id}
                            className="w-[44%] shrink-0 snap-start sm:w-[calc((100%-2rem)/3)] lg:w-[calc((100%-3rem)/4)]"
                        >
                            <CategoryCard
                                category={c}
                                count={counts[c.id] ?? 0}
                                lang={lang}
                            />
                        </div>
                    ))}
                </div>
            ) : (
                <div className={cn('stagger mt-5 grid gap-3 sm:gap-4', grid)}>
                    {categories.map((c, i) => {
                        // One card alone, or the first of three on phones, gets the full width.
                        const wide = total === 1 || (total === 3 && i === 0);
                        return (
                            <div
                                key={c.id}
                                className={
                                    total === 3 && i === 0
                                        ? 'col-span-2 lg:col-span-1'
                                        : undefined
                                }
                            >
                                <CategoryCard
                                    category={c}
                                    count={counts[c.id] ?? 0}
                                    lang={lang}
                                    wide={wide}
                                    wideOnDesktop={total === 1}
                                />
                            </div>
                        );
                    })}
                </div>
            )}
        </section>
    );
}

/**
 * One category card. Phones: a compact chip — illustration on the left, name
 * and product count beside it. Tablet+: text on the left, illustration on the
 * right. The illustration is a tilted "sticker" with a soft shadow (no
 * background shape) over a faint pink wash; on hover it straightens and pops.
 */
function CategoryCard({
    category: c,
    count,
    lang,
    wideOnDesktop = false,
}: {
    category: Category;
    count: number;
    lang: Lang;
    /** Phones full-width (1 category, or the first of 3) — same chip layout. */
    wide?: boolean;
    /** Only 1 category: a little larger on desktop. */
    wideOnDesktop?: boolean;
}) {
    const icon = fileUrl(c.iconUrl);
    const name = pick(lang, c.nameEn, c.nameKm).trim();
    return (
        <Link
            href={`/products?categoryId=${c.id}`}
            className={cn(
                'group relative flex h-full items-center gap-3 overflow-hidden rounded-2xl border border-zinc-100 bg-white bg-linear-to-l from-(--brand)/[0.09] via-(--brand)/[0.02] to-transparent p-2.5 pr-3 shadow-sm transition-all duration-300 hover:-translate-y-0.5 hover:border-(--brand)/40 hover:shadow-lg hover:shadow-(--brand)/10 sm:gap-2 sm:px-4 sm:py-3.5 dark:border-zinc-800 dark:bg-zinc-900 dark:from-(--brand)/[0.14] dark:hover:border-(--brand)/50',
                wideOnDesktop && 'lg:px-6',
            )}
        >
            {/* Sticker illustration — left on phones, right on tablet+ */}
            <span
                className={cn(
                    'relative flex size-11 shrink-0 items-center justify-center sm:order-last sm:size-16',
                    wideOnDesktop && 'lg:size-20',
                )}
            >
                {icon ? (
                    <SafeImg
                        src={icon}
                        alt=""
                        className="size-full -rotate-6 object-contain drop-shadow-[0_6px_8px_rgba(0,0,0,0.18)] transition-transform duration-500 ease-out group-hover:-translate-y-1 group-hover:rotate-0 group-hover:scale-110 dark:drop-shadow-[0_6px_10px_rgba(0,0,0,0.5)]"
                    />
                ) : (
                    <span className="text-2xl font-black text-(--brand)">
                        {name.charAt(0)}
                    </span>
                )}
            </span>

            <span className="relative z-10 flex min-w-0 flex-1 flex-col">
                <span
                    className={cn(
                        'truncate font-bold text-zinc-900 dark:text-zinc-50',
                        wideOnDesktop
                            ? 'text-sm sm:text-lg'
                            : 'text-sm sm:text-[15px]',
                    )}
                >
                    {name}
                </span>
                <span className="mt-0.5 truncate text-[11px] text-zinc-500 sm:text-xs dark:text-zinc-400">
                    {count > 0
                        ? `${count} ${tr(lang, count === 1 ? 'productOne' : 'productMany')}`
                        : tr(lang, 'comingSoon')}
                </span>
                <span className="hidden items-center gap-1 whitespace-nowrap pt-2 text-xs font-semibold text-(--brand) sm:inline-flex">
                    {tr(lang, 'shopNow')}
                    <ArrowRight className="size-3.5 transition-transform duration-300 group-hover:translate-x-1" />
                </span>
            </span>
        </Link>
    );
}

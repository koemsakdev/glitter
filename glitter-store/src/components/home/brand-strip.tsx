'use client';

import Link from 'next/link';
import { ArrowRight, ChevronRight } from 'lucide-react';
import { SafeImg } from '@/components/ui/safe-img';
import { fileUrl } from '@/lib/api';
import { useLang } from '@/lib/lang-context';
import { tr, type Lang } from '@/lib/locale';
import type { Brand } from '@/lib/types';

// Infinite moving cards (Aceternity UI pattern): a duplicated row that slides
// left forever, faded at both ends, paused on hover.
const SCROLLER = `
@keyframes brand-scroll { to { transform: translateX(calc(-50% - 0.5rem)); } }
.brand-scroller { animation: brand-scroll 80s linear infinite; }
.brand-scroller:hover { animation-play-state: paused; }
@media (prefers-reduced-motion: reduce) { .brand-scroller { animation: none; } }
`;

/**
 * "Shop by brand": the active brands (managed in the dashboard) as moving
 * cards inside the page's content width — logo, name and a link to that
 * brand's products.
 */
export function BrandStrip({
    brands,
    lang: initialLang,
    title,
}: {
    brands: Brand[];
    lang: Lang;
    title?: string;
}) {
    const { lang } = useLang(initialLang);
    const list = brands.filter((b) => b.logoUrl);
    if (list.length === 0) return null;
    // Two copies make the loop seamless.
    const loop = [...list, ...list];

    return (
        <section className="mx-auto max-w-6xl px-4 pb-4 pt-2 sm:pb-6">
            <style>{SCROLLER}</style>
            <div className="flex items-center justify-between">
                <h2 className="flex items-center gap-2.5 text-lg font-bold text-zinc-900 dark:text-zinc-50">
                    <span className="h-5 w-1 rounded-full bg-(--brand)" />
                    {title || tr(lang, 'shopByBrand')}
                </h2>
                <Link
                    href="/brands"
                    className="inline-flex items-center gap-1 rounded-full bg-zinc-100 px-3 py-1.5 text-xs font-semibold text-zinc-700 transition-colors hover:bg-(--brand)/10 hover:text-(--brand) dark:bg-zinc-800 dark:text-zinc-200"
                >
                    {tr(lang, 'viewAll')}
                    <ChevronRight className="size-3.5" />
                </Link>
            </div>

            {/* Fade the row out at both ends, within the content width */}
            <div className="relative mt-5 overflow-hidden [mask-image:linear-gradient(to_right,transparent,black_12%,black_88%,transparent)] sm:[mask-image:linear-gradient(to_right,transparent,black_20%,black_80%,transparent)]">
                <ul className="brand-scroller flex w-max shrink-0 flex-nowrap gap-4 py-2">
                    {loop.map((b, i) => {
                        const copy = i >= list.length;
                        return (
                            <li
                                key={`${b.id}-${i}`}
                                aria-hidden={copy || undefined}
                            >
                                <Link
                                    href={`/products?brandIds=${b.id}`}
                                    tabIndex={copy ? -1 : undefined}
                                    className="group flex w-56 items-center gap-3 rounded-2xl border border-b-0 border-zinc-200 bg-linear-to-b from-zinc-50 to-zinc-100/70 p-3 transition-colors hover:border-(--brand)/40 sm:w-64 dark:border-zinc-700/80 dark:from-zinc-800 dark:to-zinc-900"
                                >
                                    <span className="flex size-14 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-white p-1.5 shadow-sm ring-1 ring-black/5">
                                        <SafeImg
                                            src={fileUrl(b.logoUrl) ?? ''}
                                            alt=""
                                            className="max-h-full max-w-full object-contain transition-transform duration-300 group-hover:scale-105"
                                        />
                                    </span>
                                    <span className="min-w-0 flex-1">
                                        <span className="block truncate text-sm font-semibold text-zinc-900 dark:text-zinc-50">
                                            {b.name}
                                        </span>
                                        <span className="mt-0.5 inline-flex items-center gap-1 text-xs text-zinc-500 transition-colors group-hover:text-(--brand) dark:text-zinc-400">
                                            {tr(lang, 'viewProducts')}
                                            <ArrowRight className="size-3 transition-transform group-hover:translate-x-0.5" />
                                        </span>
                                    </span>
                                </Link>
                            </li>
                        );
                    })}
                </ul>
            </div>
        </section>
    );
}

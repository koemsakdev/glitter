'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { ArrowRight, Flame, Search, Star, Tag } from 'lucide-react';
import { ProductCard } from '@/components/product-card';
import { SafeImg } from '@/components/ui/safe-img';
import { fileUrl, formatPrice } from '@/lib/api';
import { useLang } from '@/lib/lang-context';
import { pick, tr, type Lang } from '@/lib/locale';
import {
    productGridClass,
    type ProductColumns,
    type StoreConfig,
} from '@/lib/store-config';
import type { Category, Product } from '@/lib/types';

function productImg(p?: Product): string | null {
    const img =
        p?.images?.find((i) => i.imageType === 'primary') ?? p?.images?.[0];
    return fileUrl(img?.imageUrl);
}

type HeroFields = Pick<
    StoreConfig,
    | 'heroTitleEn'
    | 'heroTitleKm'
    | 'heroSubtitleEn'
    | 'heroSubtitleKm'
    | 'heroCtaEn'
    | 'heroCtaKm'
    | 'heroCtaHref'
>;

/**
 * Dashboard live preview (Settings → Home layout) loads the store inside a
 * frame with `?template=` and sends the unsaved headline text by
 * postMessage, so the owner sees it while typing. Only that preview screen
 * changes; nothing is saved and shoppers are unaffected.
 */
function useHeroDraft(config: StoreConfig): StoreConfig {
    const [draft, setDraft] = useState<Partial<HeroFields> | null>(null);
    useEffect(() => {
        const framed = window.parent !== window;
        const preview = new URLSearchParams(window.location.search).has(
            'template',
        );
        if (!framed || !preview) return;
        function onMessage(e: MessageEvent) {
            const d = e.data as { type?: string; hero?: unknown };
            if (d?.type !== 'glitter-hero-preview' || !d.hero) return;
            const h = d.hero as Record<string, unknown>;
            const clean: Partial<HeroFields> = {};
            for (const k of [
                'heroTitleEn',
                'heroTitleKm',
                'heroSubtitleEn',
                'heroSubtitleKm',
                'heroCtaEn',
                'heroCtaKm',
            ] as const) {
                if (typeof h[k] === 'string')
                    clean[k] = (h[k] as string).slice(0, 200);
            }
            setDraft(clean);
        }
        window.addEventListener('message', onMessage);
        // Ask the dashboard for the current draft (it may have sent it
        // before this page finished loading). The ping carries no data.
        window.parent.postMessage({ type: 'glitter-hero-ready' }, '*');
        return () => window.removeEventListener('message', onMessage);
    }, []);
    return draft ? { ...config, ...draft } : config;
}

/** Hero headline + subtitle from Settings → Home layout, with defaults. */
function heroText(lang: Lang, config: StoreConfig) {
    return {
        title:
            pick(lang, config.heroTitleEn, config.heroTitleKm) ||
            tr(lang, 'heroFallbackTitle'),
        subtitle:
            pick(lang, config.heroSubtitleEn, config.heroSubtitleKm) ||
            tr(lang, 'heroFallbackSub'),
    };
}

/** Store-style heading: pink accent bar + title, optional "view all" link. */
function Heading({
    title,
    sub,
    href,
    linkLabel,
}: {
    title: string;
    sub?: string;
    href?: string;
    linkLabel?: string;
}) {
    return (
        <div className="flex items-end justify-between gap-4">
            <div className="min-w-0">
                <h2 className="flex items-center gap-2.5 text-lg font-bold text-zinc-900 sm:text-xl dark:text-zinc-50">
                    <span className="h-5 w-1 shrink-0 rounded-full bg-(--brand)" />
                    {title}
                </h2>
                {sub && (
                    <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
                        {sub}
                    </p>
                )}
            </div>
            {href && linkLabel && (
                <Link
                    href={href}
                    className="inline-flex shrink-0 items-center gap-1 rounded-full bg-zinc-100 px-3 py-1.5 text-xs font-semibold text-zinc-700 transition-colors hover:bg-(--brand)/10 hover:text-(--brand) dark:bg-zinc-800 dark:text-zinc-200"
                >
                    {linkLabel}
                    <ArrowRight className="size-3.5" />
                </Link>
            )}
        </div>
    );
}

/* ───────────────────────────── Editorial ───────────────────────────── */

/**
 * Magazine-style hero: big headline and buttons on the left, a collage of
 * real product photos on the right. Text comes from Settings → Home layout.
 */
export function EditorialHero({
    lang: initialLang,
    config: savedConfig,
    products,
}: {
    lang: Lang;
    config: StoreConfig;
    /** Newest first; the first three with photos fill the collage. */
    products: Product[];
}) {
    const { lang } = useLang(initialLang);
    const config = useHeroDraft(savedConfig);
    const tagline =
        pick(lang, config.taglineEn, config.taglineKm) ||
        pick(lang, config.brandNameEn, config.brandNameKm);
    const { title, subtitle } = heroText(lang, config);
    const cta =
        pick(lang, config.heroCtaEn, config.heroCtaKm) || tr(lang, 'shopNow');
    const shots = products
        .map((p) => ({ p, img: productImg(p) }))
        .filter((x): x is { p: Product; img: string } => !!x.img)
        .slice(0, 3);

    return (
        <section className="mx-auto max-w-6xl px-4 pt-6 sm:pt-10">
            <div className="grid items-center gap-8 lg:grid-cols-[1.05fr_1fr] lg:gap-12">
                <div className="order-2 lg:order-1">
                    {tagline && (
                        <p className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.18em] text-(--brand)">
                            <span className="h-px w-8 bg-(--brand)" />
                            {tagline}
                        </p>
                    )}
                    <h1 className="mt-4 text-[2.1rem] font-bold leading-[1.08] tracking-tight text-zinc-900 sm:text-5xl lg:text-[3.4rem] dark:text-zinc-50">
                        {title}
                    </h1>
                    {subtitle && (
                        <p className="mt-4 max-w-md text-[15px] leading-relaxed text-zinc-600 sm:text-base dark:text-zinc-300">
                            {subtitle}
                        </p>
                    )}
                    <div className="mt-7 flex flex-wrap gap-2.5">
                        <Link
                            href={config.heroCtaHref || '/products'}
                            className="inline-flex h-11 items-center gap-2 rounded-full bg-(--brand) px-6 text-sm font-semibold text-white shadow-lg shadow-(--brand)/25 transition hover:opacity-90 active:scale-[0.98]"
                        >
                            {cta}
                            <ArrowRight className="size-4" />
                        </Link>
                        <Link
                            href="/products?view=best-selling"
                            className="inline-flex h-11 items-center gap-2 rounded-full px-5 text-sm font-semibold text-zinc-800 ring-1 ring-zinc-200 transition hover:bg-zinc-50 dark:text-zinc-100 dark:ring-zinc-700 dark:hover:bg-zinc-800"
                        >
                            {tr(lang, 'bestSellers')}
                        </Link>
                    </div>
                </div>

                {shots.length > 0 && (
                    <div className="order-1 grid aspect-[5/4] grid-cols-5 grid-rows-2 gap-3 sm:gap-4 lg:order-2">
                        {shots.map(({ p, img }, i) => (
                            <Link
                                key={p.id}
                                href={`/products/${p.slug}`}
                                className={`group relative overflow-hidden rounded-3xl bg-linear-to-br from-(--brand)/12 to-zinc-50 dark:from-(--brand)/20 dark:to-zinc-900 ${
                                    i === 0
                                        ? shots.length === 1
                                            ? 'col-span-5 row-span-2'
                                            : 'col-span-3 row-span-2'
                                        : shots.length === 2
                                          ? 'col-span-2 row-span-2'
                                          : 'col-span-2'
                                }`}
                            >
                                <SafeImg
                                    src={img}
                                    alt={pick(lang, p.nameEn, p.nameKm)}
                                    className="size-full object-cover transition-transform duration-700 group-hover:scale-105"
                                />
                                {i === 0 && (
                                    <span className="absolute left-3 top-3 rounded-full bg-white/90 px-3 py-1 text-[11px] font-semibold text-zinc-900 shadow-sm backdrop-blur dark:bg-zinc-900/85 dark:text-zinc-50">
                                        {tr(lang, 'newIn')}
                                    </span>
                                )}
                            </Link>
                        ))}
                    </div>
                )}
            </div>
        </section>
    );
}

/** One product told like a magazine feature: big photo, story, price. */
export function FeaturedPick({
    lang: initialLang,
    product,
}: {
    lang: Lang;
    product: Product;
}) {
    const { lang } = useLang(initialLang);
    const img = productImg(product);
    const name = pick(lang, product.nameEn, product.nameKm);
    const desc = pick(
        lang,
        product.descriptionEn ?? '',
        product.descriptionKm ?? '',
    );
    const was =
        product.originalPrice != null &&
        Number(product.originalPrice) > Number(product.price)
            ? product.originalPrice
            : null;

    return (
        <section className="mx-auto max-w-6xl px-4 py-8 sm:py-12">
            <div className="grid overflow-hidden rounded-3xl bg-zinc-50 ring-1 ring-zinc-200/70 md:grid-cols-2 dark:bg-zinc-900 dark:ring-zinc-800">
                <div className="relative aspect-square bg-linear-to-br from-(--brand)/12 to-transparent md:aspect-auto md:min-h-96">
                    {img && (
                        <SafeImg
                            src={img}
                            alt={name}
                            className="absolute inset-0 size-full object-cover"
                        />
                    )}
                </div>
                <div className="flex flex-col justify-center p-6 sm:p-10">
                    <p className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.18em] text-(--brand)">
                        <Star className="size-3.5 fill-current" />
                        {tr(lang, 'editorsPick')}
                    </p>
                    <h2 className="mt-3 text-2xl font-bold leading-tight tracking-tight text-zinc-900 sm:text-3xl dark:text-zinc-50">
                        {name}
                    </h2>
                    {desc && (
                        <p className="mt-3 line-clamp-4 text-sm leading-relaxed text-zinc-600 sm:text-[15px] dark:text-zinc-300">
                            {desc}
                        </p>
                    )}
                    <div className="mt-5 flex items-baseline gap-2">
                        <span className="text-2xl font-bold text-(--brand)">
                            {formatPrice(product.price)}
                        </span>
                        {was != null && (
                            <span className="text-sm text-zinc-400 line-through">
                                {formatPrice(was)}
                            </span>
                        )}
                    </div>
                    <Link
                        href={`/products/${product.slug}`}
                        className="mt-6 inline-flex h-11 w-fit items-center gap-2 rounded-full bg-zinc-900 px-6 text-sm font-semibold text-white transition hover:bg-zinc-800 dark:bg-white dark:text-zinc-900 dark:hover:bg-zinc-100"
                    >
                        {tr(lang, 'viewDetails')}
                        <ArrowRight className="size-4" />
                    </Link>
                </div>
            </div>
        </section>
    );
}

/* ────────────────────────────── Minimal ────────────────────────────── */

/**
 * Clean centred hero: headline, a search box and category chips — the
 * fastest way into the catalogue. No banners, nothing heavy to load.
 */
export function MinimalHero({
    lang: initialLang,
    config: savedConfig,
    categories,
}: {
    lang: Lang;
    config: StoreConfig;
    categories: Category[];
}) {
    const { lang } = useLang(initialLang);
    const config = useHeroDraft(savedConfig);
    const { title, subtitle } = heroText(lang, config);

    return (
        <section className="relative isolate overflow-hidden border-b border-zinc-100 dark:border-zinc-800">
            {/* soft brand glow */}
            <span className="pointer-events-none absolute left-1/2 top-0 -z-10 h-72 w-[42rem] max-w-full -translate-x-1/2 rounded-full bg-(--brand)/10 blur-3xl" />
            <div className="mx-auto max-w-3xl px-4 py-12 text-center sm:py-20">
                <h1 className="text-3xl font-bold leading-tight tracking-tight text-zinc-900 sm:text-5xl dark:text-zinc-50">
                    {title}
                </h1>
                {subtitle && (
                    <p className="mx-auto mt-4 max-w-xl text-[15px] leading-relaxed text-zinc-600 sm:text-base dark:text-zinc-300">
                        {subtitle}
                    </p>
                )}

                <form
                    action="/products"
                    className="mx-auto mt-8 flex max-w-xl items-center gap-2 rounded-full bg-white p-1.5 shadow-lg shadow-zinc-200/60 ring-1 ring-zinc-200 focus-within:ring-2 focus-within:ring-(--brand)/50 dark:bg-zinc-900 dark:shadow-none dark:ring-zinc-700"
                >
                    <Search className="ml-3 size-4 shrink-0 text-zinc-400" />
                    <input
                        name="search"
                        type="search"
                        placeholder={tr(lang, 'homeSearchHint')}
                        aria-label={tr(lang, 'search')}
                        className="h-10 min-w-0 flex-1 bg-transparent text-sm text-zinc-900 outline-none placeholder:text-zinc-400 dark:text-zinc-50"
                    />
                    <button
                        type="submit"
                        className="h-10 shrink-0 rounded-full bg-(--brand) px-5 text-sm font-semibold text-white transition hover:opacity-90"
                    >
                        {tr(lang, 'searchBtn')}
                    </button>
                </form>

                {categories.length > 0 && (
                    <div className="mt-7">
                        <p className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
                            {tr(lang, 'browseByCategory')}
                        </p>
                        <div className="mt-3 flex flex-wrap justify-center gap-2">
                            {categories.map((c) => {
                                const icon = fileUrl(c.iconUrl);
                                return (
                                    <Link
                                        key={c.id}
                                        href={`/products?categoryId=${c.id}`}
                                        className="inline-flex h-9 items-center gap-2 rounded-full bg-white pl-1.5 pr-3.5 text-sm font-medium text-zinc-700 ring-1 ring-zinc-200 transition hover:text-(--brand) hover:ring-(--brand)/50 dark:bg-zinc-900 dark:text-zinc-200 dark:ring-zinc-700"
                                    >
                                        <span className="flex size-6 items-center justify-center overflow-hidden rounded-full bg-(--brand)/10">
                                            {icon ? (
                                                <SafeImg
                                                    src={icon}
                                                    alt=""
                                                    className="size-full object-contain p-0.5"
                                                />
                                            ) : (
                                                <span className="text-[11px] font-bold text-(--brand)">
                                                    {pick(
                                                        lang,
                                                        c.nameEn,
                                                        c.nameKm,
                                                    ).charAt(0)}
                                                </span>
                                            )}
                                        </span>
                                        {pick(lang, c.nameEn, c.nameKm)}
                                    </Link>
                                );
                            })}
                        </div>
                    </div>
                )}
            </div>
        </section>
    );
}

/* ─────────────────────────────── Deals ─────────────────────────────── */

/** Bold deals banner, shown when no dashboard banners are set. */
export function DealsLead({
    lang: initialLang,
    maxOff,
}: {
    lang: Lang;
    /** Biggest discount on sale right now (0 = none). */
    maxOff: number;
}) {
    const { lang } = useLang(initialLang);
    return (
        <section className="mx-auto max-w-6xl px-4 pt-4 sm:pt-6">
            <div className="relative overflow-hidden rounded-3xl bg-linear-to-br from-(--brand) to-rose-500 px-6 py-9 text-white shadow-lg sm:px-10 sm:py-12">
                <Tag
                    className="pointer-events-none absolute -right-6 -top-6 size-44 rotate-12 opacity-15"
                    strokeWidth={1.5}
                />
                <span className="inline-flex items-center gap-1.5 rounded-full bg-white/20 px-3 py-1 text-xs font-semibold uppercase tracking-wide backdrop-blur">
                    <Flame className="size-3.5" />
                    {maxOff > 0
                        ? tr(lang, 'upToOff').replace('{n}', String(maxOff))
                        : tr(lang, 'onSale')}
                </span>
                <h1 className="mt-3 max-w-lg text-3xl font-bold tracking-tight sm:text-4xl">
                    {tr(lang, 'dealsLead')}
                </h1>
                <p className="mt-2 max-w-md text-sm text-white/90 sm:text-base">
                    {tr(lang, 'dealsLeadSub')}
                </p>
                <Link
                    href="/promotion"
                    className="mt-6 inline-flex h-11 items-center gap-2 rounded-full bg-white px-5 text-sm font-semibold text-zinc-900 shadow-lg transition hover:scale-[1.02] active:scale-[0.98]"
                >
                    {tr(lang, 'shopDeals')}
                    <ArrowRight className="size-4" />
                </Link>
            </div>
        </section>
    );
}

/** Grid of products that are discounted right now. */
export function SaleGrid({
    lang: initialLang,
    products,
    maxOff,
    columns,
}: {
    lang: Lang;
    products: Product[];
    maxOff: number;
    columns: ProductColumns;
}) {
    const { lang } = useLang(initialLang);
    if (products.length === 0) return null;
    return (
        <section className="mx-auto max-w-6xl px-4 py-6">
            <Heading
                title={tr(lang, 'onSaleNow')}
                sub={
                    maxOff > 0
                        ? tr(lang, 'upToOff').replace('{n}', String(maxOff))
                        : undefined
                }
                href="/promotion"
                linkLabel={tr(lang, 'seeAllDeals')}
            />
            <div
                className={`stagger mt-5 grid gap-(--ui-gap) ${productGridClass(columns)}`}
            >
                {products.map((p) => (
                    <ProductCard key={p.id} product={p} lang={lang} />
                ))}
            </div>
        </section>
    );
}

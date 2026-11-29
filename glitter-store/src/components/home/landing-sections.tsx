'use client';

import Link from 'next/link';
import {
    ArrowRight,
    BadgeCheck,
    Clock,
    MapPin,
    Navigation,
    PackageSearch,
    Phone,
    Quote,
    ShoppingBag,
} from 'lucide-react';
import { SocialButtons } from '@/components/social-buttons';
import { SafeImg } from '@/components/ui/safe-img';
import { fileUrl } from '@/lib/api';
import { useLang } from '@/lib/lang-context';
import { pick, tr, type Lang } from '@/lib/locale';
import type { StoreConfig } from '@/lib/store-config';
import type { Branch, FeaturedReview, Product } from '@/lib/types';

/** Section heading in the store's style: pink accent bar + title (+ link). */
function Heading({
    title,
    sub,
    href,
    lang,
    center = false,
}: {
    title: string;
    sub?: string;
    href?: string;
    lang: Lang;
    center?: boolean;
}) {
    return (
        <div
            className={`flex items-end justify-between gap-4 ${center ? 'flex-col items-center text-center' : ''}`}
        >
            <div>
                <h2
                    className={`flex items-center gap-2.5 text-lg font-bold text-zinc-900 sm:text-xl dark:text-zinc-50 ${center ? 'justify-center' : ''}`}
                >
                    <span className="h-5 w-1 rounded-full bg-(--brand)" />
                    {title}
                </h2>
                {sub && (
                    <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
                        {sub}
                    </p>
                )}
            </div>
            {href && (
                <Link
                    href={href}
                    className="inline-flex shrink-0 items-center gap-1 rounded-full bg-zinc-100 px-3 py-1.5 text-xs font-semibold text-zinc-700 transition-colors hover:bg-(--brand)/10 hover:text-(--brand) dark:bg-zinc-800 dark:text-zinc-200"
                >
                    {tr(lang, 'viewAll')}
                    <ArrowRight className="size-3.5" />
                </Link>
            )}
        </div>
    );
}

/** "36+" style counts, but only once a number is big enough to round. */
function plus(n: number): string {
    return n >= 10 ? `${n}+` : String(n);
}

function productImg(p?: Product): string | null {
    const img =
        p?.images?.find((i) => i.imageType === 'primary') ?? p?.images?.[0];
    return fileUrl(img?.imageUrl);
}

/* ─────────────────────────── Brand story ─────────────────────────── */

/**
 * "Our story" split section. Text, photo and stats come from the dashboard's
 * About settings; when those are empty it uses friendly defaults, a collage of
 * real product photos and live counts (brands, products, stores).
 */
export function BrandStory({
    lang: initialLang,
    config,
    products,
    counts,
}: {
    lang: Lang;
    config: StoreConfig;
    products: Product[];
    counts: { brands: number; products: number; stores: number };
}) {
    const { lang } = useLang(initialLang);
    const shop =
        pick(lang, config.brandNameEn, config.brandNameKm) || 'Glitter';
    const headline =
        pick(lang, config.aboutHeadlineEn, config.aboutHeadlineKm) ||
        tr(lang, 'storyHeadline');
    const story =
        pick(lang, config.aboutStoryEn, config.aboutStoryKm) ||
        tr(lang, 'storyBody').replace('{shop}', shop);
    const photo = fileUrl(config.aboutImageUrl);
    const collage = products
        .map(productImg)
        .filter(Boolean)
        .slice(0, 3) as string[];

    const stats = [
        ...config.aboutStats.map((s) => ({
            value: s.value,
            label: pick(lang, s.labelEn, s.labelKm),
        })),
        ...(counts.brands > 0
            ? [{ value: plus(counts.brands), label: tr(lang, 'statBrands') }]
            : []),
        ...(counts.products > 0
            ? [
                  {
                      value: plus(counts.products),
                      label: tr(lang, 'statProducts'),
                  },
              ]
            : []),
        ...(counts.stores > 0
            ? [{ value: String(counts.stores), label: tr(lang, 'statStores') }]
            : []),
    ].slice(0, 4);

    return (
        <section className="mx-auto max-w-6xl px-4 py-12 sm:py-16">
            <div className="grid items-center gap-8 overflow-hidden rounded-3xl bg-linear-to-br from-(--brand)/12 via-(--brand)/5 to-transparent p-5 sm:p-8 md:grid-cols-2 md:gap-10 lg:p-12 dark:from-(--brand)/18 dark:via-zinc-900 dark:to-zinc-950">
                {/* Photo (dashboard) or a playful collage of real products */}
                <div className="relative order-last md:order-first">
                    {photo ? (
                        <SafeImg
                            src={photo}
                            alt={shop}
                            className="aspect-[4/3] w-full rounded-2xl object-cover shadow-xl"
                        />
                    ) : (
                        <div className="relative mx-auto aspect-square w-full max-w-sm">
                            {collage.map((src, i) => (
                                <span
                                    key={src}
                                    className={`absolute overflow-hidden rounded-2xl shadow-xl ring-4 ring-white dark:ring-zinc-900 ${
                                        [
                                            'left-0 top-4 w-[58%] -rotate-6',
                                            'right-0 top-0 w-[48%] rotate-6',
                                            'bottom-0 left-[22%] w-[52%] rotate-2',
                                        ][i]
                                    }`}
                                >
                                    <SafeImg
                                        src={src}
                                        alt=""
                                        className="aspect-square w-full object-cover"
                                    />
                                </span>
                            ))}
                        </div>
                    )}
                </div>

                <div>
                    <p className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1 text-xs font-semibold text-(--brand) shadow-sm dark:bg-zinc-900">
                        <BadgeCheck className="size-3.5" />
                        {tr(lang, 'ourStory')}
                    </p>
                    <h2 className="mt-3 text-2xl font-bold leading-tight tracking-tight text-zinc-900 sm:text-3xl dark:text-zinc-50">
                        {headline}
                    </h2>
                    <p className="mt-3 whitespace-pre-line text-sm leading-relaxed text-zinc-600 sm:text-base dark:text-zinc-300">
                        {story}
                    </p>

                    {stats.length > 0 && (
                        <div
                            className={`mt-6 grid gap-3 ${
                                {
                                    1: 'grid-cols-1',
                                    2: 'grid-cols-2',
                                    3: 'grid-cols-3',
                                    4: 'grid-cols-2',
                                }[stats.length] ?? 'grid-cols-2'
                            }`}
                        >
                            {stats.map((s, i) => (
                                <div
                                    key={i}
                                    className="rounded-2xl bg-white/80 p-3.5 shadow-sm ring-1 ring-black/[0.04] dark:bg-zinc-900/80 dark:ring-white/[0.06]"
                                >
                                    <p className="text-xl font-extrabold tracking-tight text-(--brand) sm:text-2xl">
                                        {s.value}
                                    </p>
                                    <p className="mt-0.5 line-clamp-2 text-xs text-zinc-500 dark:text-zinc-400">
                                        {s.label}
                                    </p>
                                </div>
                            ))}
                        </div>
                    )}

                    <div className="mt-6 flex flex-wrap gap-2.5">
                        <Link
                            href="/products"
                            className="inline-flex h-11 items-center gap-2 rounded-full bg-(--brand) px-5 text-sm font-semibold text-white shadow-lg shadow-(--brand)/25 transition hover:opacity-90 active:scale-[0.98]"
                        >
                            <ShoppingBag className="size-4" />
                            {tr(lang, 'shopNow')}
                        </Link>
                        <Link
                            href="/about"
                            className="inline-flex h-11 items-center gap-2 rounded-full bg-white px-5 text-sm font-semibold text-zinc-800 shadow-sm ring-1 ring-black/5 transition hover:text-(--brand) dark:bg-zinc-900 dark:text-zinc-100 dark:ring-white/10"
                        >
                            {tr(lang, 'aboutTitle')}
                            <ArrowRight className="size-4" />
                        </Link>
                    </div>
                </div>
            </div>
        </section>
    );
}

/* ─────────────────────────── Testimonials ─────────────────────────── */

/** Real approved reviews (4–5★ with a comment). Hidden when there are none. */
export function Testimonials({
    lang: initialLang,
    reviews,
}: {
    lang: Lang;
    reviews: FeaturedReview[];
}) {
    const { lang } = useLang(initialLang);
    if (reviews.length === 0) return null;

    return (
        <section className="mx-auto max-w-6xl px-4 pb-12 sm:pb-16">
            <Heading
                title={tr(lang, 'lovedByCustomers')}
                sub={tr(lang, 'lovedByCustomersSub')}
                lang={lang}
            />
            <div className="-mx-4 mt-5 flex snap-x scroll-px-4 gap-4 overflow-x-auto px-4 pb-2 [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden md:mx-0 md:grid md:grid-cols-3 md:overflow-visible md:px-0">
                {reviews.slice(0, 6).map((r) => {
                    const comment = pick(
                        lang,
                        r.commentEn ?? '',
                        r.commentKm ?? '',
                    );
                    const productName =
                        pick(
                            lang,
                            r.productNameEn ?? '',
                            r.productNameKm ?? '',
                        ) || r.productNameEn;
                    const img = fileUrl(r.productImageUrl);
                    const avatar = fileUrl(r.reviewerImageUrl);
                    return (
                        <figure
                            key={r.id}
                            className="relative flex w-[82%] shrink-0 snap-start flex-col rounded-3xl bg-white p-5 shadow-sm ring-1 ring-black/[0.05] md:w-auto dark:bg-zinc-900 dark:ring-white/[0.06]"
                        >
                            <Quote className="absolute right-5 top-5 size-8 text-(--brand)/15" />
                            <div className="flex gap-0.5 text-amber-400">
                                {Array.from({ length: 5 }).map((_, i) => (
                                    <span
                                        key={i}
                                        className={
                                            i < r.rating
                                                ? ''
                                                : 'text-zinc-200 dark:text-zinc-700'
                                        }
                                    >
                                        ★
                                    </span>
                                ))}
                            </div>
                            <blockquote className="mt-3 line-clamp-5 flex-1 text-sm leading-relaxed text-zinc-700 dark:text-zinc-200">
                                “{comment}”
                            </blockquote>
                            <figcaption className="mt-4 flex items-center gap-3 border-t border-zinc-100 pt-4 dark:border-zinc-800">
                                {avatar ? (
                                    <SafeImg
                                        src={avatar}
                                        alt=""
                                        className="size-9 rounded-full object-cover"
                                    />
                                ) : (
                                    <span className="flex size-9 items-center justify-center rounded-full bg-(--brand)/12 text-sm font-bold text-(--brand)">
                                        {r.reviewerName.charAt(0).toUpperCase()}
                                    </span>
                                )}
                                <span className="min-w-0 flex-1">
                                    <span className="flex items-center gap-1 text-sm font-semibold text-zinc-900 dark:text-zinc-50">
                                        <span className="truncate">
                                            {r.reviewerName}
                                        </span>
                                        {r.verifiedPurchase && (
                                            <BadgeCheck className="size-3.5 shrink-0 text-emerald-500" />
                                        )}
                                    </span>
                                    {productName && (
                                        <span className="block truncate text-xs text-zinc-500 dark:text-zinc-400">
                                            {productName}
                                        </span>
                                    )}
                                </span>
                                {img && r.productSlug && (
                                    <Link
                                        href={`/products/${r.productSlug}`}
                                        className="shrink-0"
                                    >
                                        <SafeImg
                                            src={img}
                                            alt={productName ?? ''}
                                            className="size-11 rounded-xl object-cover ring-1 ring-black/5"
                                        />
                                    </Link>
                                )}
                            </figcaption>
                        </figure>
                    );
                })}
            </div>
        </section>
    );
}

/* ─────────────────────────── Visit our stores ─────────────────────────── */

/** The shop's branches (dashboard → Branches) with address, hours and directions. */
export function VisitStores({
    lang: initialLang,
    branches,
}: {
    lang: Lang;
    branches: Branch[];
}) {
    const { lang } = useLang(initialLang);
    if (branches.length === 0) return null;

    return (
        <section className="mx-auto max-w-6xl px-4 pb-12 sm:pb-16">
            <Heading
                title={tr(lang, 'visitStores')}
                sub={tr(lang, 'visitStoresSub')}
                href="/stores"
                lang={lang}
            />
            <div className="mt-5 grid gap-4 sm:grid-cols-2">
                {branches.slice(0, 4).map((b) => {
                    const maps =
                        b.latitude && b.longitude
                            ? `https://www.google.com/maps/dir/?api=1&destination=${b.latitude},${b.longitude}`
                            : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(b.streetAddress)}`;
                    return (
                        <div
                            key={b.id}
                            className="flex gap-4 rounded-3xl bg-white p-5 shadow-sm ring-1 ring-black/[0.05] dark:bg-zinc-900 dark:ring-white/[0.06]"
                        >
                            <span className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-(--brand)/12 text-(--brand)">
                                <MapPin className="size-6" />
                            </span>
                            <div className="min-w-0 flex-1">
                                <p className="font-semibold text-zinc-900 dark:text-zinc-50">
                                    {pick(lang, b.branchNameEn, b.branchNameKm)}
                                </p>
                                <p className="mt-0.5 line-clamp-2 text-sm text-zinc-500 dark:text-zinc-400">
                                    {b.streetAddress}
                                </p>
                                <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-zinc-500 dark:text-zinc-400">
                                    {b.openingHours && (
                                        <span className="inline-flex items-center gap-1">
                                            <Clock className="size-3.5" />
                                            {b.openingHours}
                                        </span>
                                    )}
                                    {b.phoneNumber && (
                                        <a
                                            href={`tel:${b.phoneNumber}`}
                                            className="inline-flex items-center gap-1 hover:text-(--brand)"
                                        >
                                            <Phone className="size-3.5" />
                                            {b.phoneNumber}
                                        </a>
                                    )}
                                </div>
                                <a
                                    href={maps}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="mt-3 inline-flex h-9 items-center gap-1.5 rounded-full bg-(--brand)/10 px-3.5 text-xs font-semibold text-(--brand) transition-colors hover:bg-(--brand) hover:text-white"
                                >
                                    <Navigation className="size-3.5" />
                                    {tr(lang, 'getDirections')}
                                </a>
                            </div>
                        </div>
                    );
                })}
            </div>
        </section>
    );
}

/* ─────────────────────────── Closing call to action ─────────────────────────── */

/** Final band: shop as a guest or track an order, plus the shop's socials. */
export function ClosingCta({
    lang: initialLang,
    config,
}: {
    lang: Lang;
    config: StoreConfig;
}) {
    const { lang } = useLang(initialLang);
    return (
        <section className="mx-auto max-w-6xl px-4 pb-14 sm:pb-20">
            <div className="relative overflow-hidden rounded-3xl bg-[linear-gradient(135deg,color-mix(in_oklab,var(--brand),black_12%),color-mix(in_oklab,var(--brand),black_32%))] px-6 py-10 text-center text-white sm:px-10 sm:py-14">
                <span className="pointer-events-none absolute -left-16 -top-16 size-56 rounded-full bg-white/10" />
                <span className="pointer-events-none absolute -bottom-20 -right-10 size-72 rounded-full bg-white/10" />
                <h2 className="relative text-2xl font-bold tracking-tight sm:text-3xl">
                    {tr(lang, 'ctaTitle')}
                </h2>
                <p className="relative mx-auto mt-2 max-w-lg text-sm text-white sm:text-base">
                    {tr(lang, 'ctaSub')}
                </p>
                <div className="relative mt-6 flex flex-wrap justify-center gap-2.5">
                    <Link
                        href="/products"
                        className="inline-flex h-11 items-center gap-2 rounded-full bg-white px-5 text-sm font-semibold text-zinc-900 shadow-lg transition hover:scale-[1.02] active:scale-[0.98]"
                    >
                        <ShoppingBag className="size-4" />
                        {tr(lang, 'startShopping')}
                    </Link>
                    <Link
                        href="/account"
                        className="inline-flex h-11 items-center gap-2 rounded-full bg-black/15 px-5 text-sm font-semibold text-white ring-1 ring-white/60 backdrop-blur transition hover:bg-black/25"
                    >
                        <PackageSearch className="size-4" />
                        {tr(lang, 'trackOrder')}
                    </Link>
                </div>
                {config.socials.length > 0 && (
                    <div className="relative mt-6 flex justify-center">
                        <SocialButtons socials={config.socials} />
                    </div>
                )}
            </div>
        </section>
    );
}

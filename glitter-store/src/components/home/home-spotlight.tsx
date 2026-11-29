'use client';

import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { BannerCarousel } from '@/components/banner-carousel';
import { SafeImg } from '@/components/ui/safe-img';
import { fileUrl } from '@/lib/api';
import { useLang } from '@/lib/lang-context';
import { pick, tr, type Lang } from '@/lib/locale';
import type { Banner, Product } from '@/lib/types';

type Tile = {
    key: string;
    title: string;
    sub: string;
    cta: string;
    href: string;
    image: string | null;
    /** Full-bleed photo (dashboard banner) vs product cut-out on a tint. */
    photo: boolean;
    tone: 'brand' | 'soft';
};

function productImage(p?: Product): string | null {
    const img =
        p?.images?.find((i) => i.imageType === 'primary') ?? p?.images?.[0];
    return fileUrl(img?.imageUrl);
}

/**
 * Home hero, "bento" style: the dashboard hero carousel with two promo tiles
 * beside it (desktop) or under it (phones). The tiles are the dashboard's
 * "Home secondary" banners; when none are set they fall back to the newest
 * and best-selling products so the space is never empty.
 */
export function HomeSpotlight({
    lang: initialLang,
    banners,
    secondary,
    newest,
    bestSeller,
}: {
    lang: Lang;
    banners: Banner[];
    secondary: Banner[];
    newest?: Product;
    bestSeller?: Product;
}) {
    const { lang } = useLang(initialLang);

    const tiles: Tile[] =
        secondary.length > 0
            ? secondary.slice(0, 2).map((b, i) => ({
                  key: b.id,
                  title: pick(lang, b.titleEn, b.titleKm),
                  sub: pick(lang, b.descriptionEn ?? '', b.descriptionKm ?? ''),
                  cta:
                      pick(
                          lang,
                          b.buttonLabelEn ?? '',
                          b.buttonLabelKm ?? '',
                      ) || tr(lang, 'shopNow'),
                  href: b.linkUrl?.trim() || '/products',
                  image: fileUrl(b.imageUrl),
                  photo: true,
                  tone: i === 0 ? 'brand' : 'soft',
              }))
            : [
                  {
                      key: 'new',
                      title: tr(lang, 'newArrivals'),
                      sub: tr(lang, 'spotNewSub'),
                      cta: tr(lang, 'shopNow'),
                      href: '/products?view=new-arrivals',
                      image: productImage(newest),
                      photo: false,
                      tone: 'brand',
                  },
                  {
                      key: 'best',
                      title: tr(lang, 'bestSellers'),
                      sub: tr(lang, 'spotBestSub'),
                      cta: tr(lang, 'shopNow'),
                      href: '/products?view=best-selling',
                      image: productImage(bestSeller ?? newest),
                      photo: false,
                      tone: 'soft',
                  },
              ];

    return (
        <section className="mx-auto max-w-6xl px-4 pt-4 sm:pt-6">
            <div className="grid gap-3 sm:gap-4 lg:grid-cols-3">
                {banners.length > 0 && (
                    <div className="min-w-0 lg:col-span-2">
                        <BannerCarousel banners={banners} lang={lang} bare />
                    </div>
                )}
                <div
                    className={`grid grid-cols-2 gap-3 sm:gap-4 ${
                        banners.length > 0
                            ? 'lg:grid-cols-1 lg:grid-rows-2'
                            : 'lg:col-span-3'
                    }`}
                >
                    {tiles.map((t) => (
                        <SpotTile key={t.key} tile={t} />
                    ))}
                </div>
            </div>
        </section>
    );
}

function SpotTile({ tile }: { tile: Tile }) {
    const tint =
        tile.tone === 'brand'
            ? 'bg-linear-to-br from-(--brand)/25 via-(--brand)/12 to-(--brand)/5 dark:from-(--brand)/30 dark:via-(--brand)/12 dark:to-zinc-900'
            : 'bg-linear-to-br from-zinc-100 to-zinc-50 dark:from-zinc-800 dark:to-zinc-900';

    if (tile.photo) {
        return (
            <Link
                href={tile.href}
                className="group relative isolate flex min-h-36 overflow-hidden rounded-2xl bg-zinc-200 lg:min-h-0 dark:bg-zinc-800"
            >
                {tile.image && (
                    <SafeImg
                        src={tile.image}
                        alt={tile.title}
                        className="absolute inset-0 -z-10 size-full object-cover transition-transform duration-700 group-hover:scale-105"
                    />
                )}
                <span className="absolute inset-0 -z-10 bg-linear-to-t from-black/70 via-black/20 to-transparent" />
                <span className="mt-auto p-4 text-white">
                    {tile.title && (
                        <span className="block text-base font-bold leading-tight sm:text-lg">
                            {tile.title}
                        </span>
                    )}
                    <TileCta label={tile.cta} light />
                </span>
            </Link>
        );
    }

    return (
        <Link
            href={tile.href}
            className={`group relative isolate flex min-h-36 overflow-hidden rounded-2xl p-4 sm:p-5 lg:min-h-0 lg:p-4 ${tint}`}
        >
            <span className="relative z-10 flex max-w-[60%] flex-col sm:max-w-[55%]">
                <span className="text-base font-bold leading-tight text-zinc-900 sm:text-xl dark:text-zinc-50">
                    {tile.title}
                </span>
                <span className="mt-1 hidden text-xs leading-snug text-zinc-600 sm:line-clamp-2 sm:block sm:text-sm lg:line-clamp-1 dark:text-zinc-300">
                    {tile.sub}
                </span>
                <span className="mt-auto pt-3">
                    <TileCta label={tile.cta} />
                </span>
            </span>
            {tile.image && (
                <span className="absolute -bottom-2 -right-2 aspect-square w-[46%] rotate-6 overflow-hidden rounded-2xl shadow-xl ring-4 ring-white/70 sm:w-[40%] lg:w-[38%] transition-transform duration-500 group-hover:-translate-y-1 group-hover:rotate-3 dark:ring-zinc-900/70">
                    <SafeImg
                        src={tile.image}
                        alt=""
                        className="size-full object-cover"
                    />
                </span>
            )}
        </Link>
    );
}

function TileCta({ label, light = false }: { label: string; light?: boolean }) {
    return (
        <span
            className={`mt-2 inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-1.5 text-[11px] font-semibold transition-colors sm:px-3 sm:text-xs ${
                light
                    ? 'bg-white/90 text-zinc-900 group-hover:bg-white'
                    : 'bg-(--brand) text-white group-hover:opacity-90'
            }`}
        >
            {label}
            <ArrowRight className="size-3.5 transition-transform group-hover:translate-x-0.5" />
        </span>
    );
}

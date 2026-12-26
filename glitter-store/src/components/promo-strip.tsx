'use client';

import { SafeImg } from '@/components/ui/safe-img';
import { useEffect, useState } from 'react';
import { fileUrl } from '@/lib/api';
import { useLang } from '@/lib/lang-context';
import { pick, type Lang } from '@/lib/locale';
import type { Banner } from '@/lib/types';
import { onLiveChange } from '@/lib/realtime';

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:5000';

/**
 * Full-width promo cards between home sections. They are ordinary banners
 * placed at `home_top` / `home_middle` (App Settings → Banners), and refresh
 * live when a banner changes in the dashboard.
 */
export function PromoStrip({
    location,
    lang: initialLang,
    className,
}: {
    location: 'home_top' | 'home_middle';
    lang: Lang;
    className?: string;
}) {
    const { lang } = useLang(initialLang);
    const [banners, setBanners] = useState<Banner[]>([]);

    useEffect(() => {
        let active = true;
        function load() {
            fetch(`${API_URL}/api/banners/placement/${location}`)
                .then((r) => (r.ok ? r.json() : { data: [] }))
                .then((d: { data?: Banner[] }) => {
                    if (active) setBanners(d.data ?? []);
                })
                .catch(() => {});
        }
        load();
        const off = onLiveChange(['banners'], load);
        return () => {
            active = false;
            off();
        };
    }, [location]);

    if (banners.length === 0) return null;

    return (
        <div className={className}>
            {banners.map((b) => {
                const title = pick(lang, b.titleEn ?? '', b.titleKm ?? '');
                const text = pick(
                    lang,
                    b.descriptionEn ?? '',
                    b.descriptionKm ?? '',
                );
                const button = pick(
                    lang,
                    b.buttonLabelEn ?? '',
                    b.buttonLabelKm ?? '',
                );
                const img = fileUrl(b.imageUrl);
                const inner = (
                    <div className="group relative overflow-hidden rounded-2xl border border-zinc-200 bg-gradient-to-r from-pink-50 to-rose-50 dark:border-zinc-700 dark:from-zinc-900 dark:to-zinc-900">
                        {img && (
                            <SafeImg
                                src={img}
                                alt={b.imageAltText || title}
                                className="h-40 w-full object-cover transition-transform duration-500 group-hover:scale-105 sm:h-52"
                            />
                        )}
                        {(title || text || button) && (
                            <div
                                className={
                                    img
                                        ? 'absolute inset-0 flex flex-col items-start justify-end bg-gradient-to-t from-black/60 to-transparent p-5 text-white'
                                        : 'flex flex-col items-start p-6'
                                }
                            >
                                {title && (
                                    <h3 className="text-lg font-bold tracking-tight">
                                        {title}
                                    </h3>
                                )}
                                {text && (
                                    <p
                                        className={
                                            img
                                                ? 'mt-1 text-sm text-white/90'
                                                : 'mt-1 text-sm text-zinc-600 dark:text-zinc-300'
                                        }
                                    >
                                        {text}
                                    </p>
                                )}
                                {button && b.linkUrl && (
                                    <span className="mt-3 inline-flex rounded-full bg-white px-4 py-1.5 text-xs font-semibold text-zinc-900">
                                        {button}
                                    </span>
                                )}
                            </div>
                        )}
                    </div>
                );

                return b.linkUrl ? (
                    <a key={b.id} href={b.linkUrl} className="block">
                        {inner}
                    </a>
                ) : (
                    <div key={b.id}>{inner}</div>
                );
            })}
        </div>
    );
}

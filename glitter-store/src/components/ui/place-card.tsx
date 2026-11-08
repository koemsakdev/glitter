import { MapPin, Navigation } from 'lucide-react';
import { googleMapsUrl } from '@/lib/phone';
import { tr, type Lang } from '@/lib/locale';

/**
 * The pinned delivery spot, Google Maps style: address, coordinates and a
 * button that opens it in Google Maps (the app on phones).
 */
export function PlaceCard({
    lang,
    lat,
    lng,
    address,
}: {
    lang: Lang;
    lat: number;
    lng: number;
    address?: string | null;
}) {
    return (
        <div className="flex items-start gap-3 rounded-2xl border border-zinc-200/80 bg-white p-3 shadow-sm dark:border-zinc-700 dark:bg-zinc-900">
            <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-red-50 text-red-500 dark:bg-red-500/10">
                <MapPin
                    className="size-4.5"
                    fill="currentColor"
                    stroke="white"
                />
            </span>
            <div className="min-w-0 flex-1">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                    {tr(lang, 'pinnedLocation')}
                </p>
                {address?.trim() && (
                    <p className="mt-0.5 line-clamp-2 text-sm font-medium text-zinc-900 dark:text-zinc-100">
                        {address}
                    </p>
                )}
                <p className="mt-0.5 font-mono text-[11px] text-zinc-500 dark:text-zinc-400">
                    {lat.toFixed(5)}, {lng.toFixed(5)}
                </p>
            </div>
            <a
                href={googleMapsUrl(lat, lng)}
                target="_blank"
                rel="noreferrer"
                className="flex shrink-0 items-center gap-1.5 self-center rounded-full bg-[#1a73e8] px-3 py-1.5 text-xs font-semibold text-white transition-[background-color] hover:bg-[#1765cc]"
            >
                <Navigation className="size-3.5" />
                {tr(lang, 'openInMaps')}
            </a>
        </div>
    );
}

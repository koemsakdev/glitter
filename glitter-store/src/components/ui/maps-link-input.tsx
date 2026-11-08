'use client';

import { useState } from 'react';
import { Link2, Loader2 } from 'lucide-react';
import { API_URL } from '@/lib/api';
import { tr, type Lang } from '@/lib/locale';
import { coordsFromMapsUrl } from '@/lib/phone';

/**
 * "Have a Google Maps link?" — paste a shared location (or plain "lat, lng")
 * to drop the pin there. Short maps.app.goo.gl links are resolved by the API.
 */
export function MapsLinkInput({
    lang,
    onResolved,
}: {
    lang: Lang;
    onResolved: (lat: number, lng: number) => void;
}) {
    const [value, setValue] = useState('');
    const [busy, setBusy] = useState(false);
    const [failed, setFailed] = useState(false);

    async function resolve() {
        const text = value.trim();
        if (!text) return;
        setFailed(false);
        let coords = coordsFromMapsUrl(text);
        if (!coords && /^https:\/\//i.test(text)) {
            setBusy(true);
            try {
                const res = await fetch(
                    `${API_URL}/api/geo/maps-link?url=${encodeURIComponent(text)}`,
                );
                const json = (await res.json()) as {
                    data?: { lat: number; lng: number } | null;
                };
                coords = json.data ?? null;
            } catch {
                coords = null;
            } finally {
                setBusy(false);
            }
        }
        if (!coords) return setFailed(true);
        setValue('');
        onResolved(coords.lat, coords.lng);
    }

    return (
        <div>
            <div className="flex gap-2">
                <div className="relative min-w-0 flex-1">
                    <Link2 className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-zinc-400" />
                    <input
                        value={value}
                        onChange={(e) => {
                            setValue(e.target.value);
                            setFailed(false);
                        }}
                        onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                                e.preventDefault();
                                void resolve();
                            }
                        }}
                        placeholder={tr(lang, 'mapsPastePlaceholder')}
                        aria-label={tr(lang, 'mapsPastePlaceholder')}
                        className="h-10 w-full rounded-xl border border-zinc-200 bg-zinc-50/60 pl-9 pr-3 text-sm outline-none transition-all placeholder:text-zinc-400 focus:border-(--brand) focus:bg-white focus:ring-4 focus:ring-(--brand)/10 dark:border-zinc-700 dark:bg-zinc-800/40 dark:focus:bg-zinc-900"
                    />
                </div>
                <button
                    type="button"
                    onClick={() => void resolve()}
                    disabled={busy || !value.trim()}
                    className="flex shrink-0 items-center gap-1.5 rounded-xl border border-zinc-200 px-3.5 text-sm font-semibold text-zinc-700 transition-colors hover:border-zinc-300 hover:bg-zinc-50 disabled:opacity-50 dark:border-zinc-700 dark:text-zinc-200 dark:hover:bg-zinc-800"
                >
                    {busy && <Loader2 className="size-4 animate-spin" />}
                    {tr(lang, 'mapsPasteBtn')}
                </button>
            </div>
            {failed && (
                <p className="mt-1.5 text-xs font-medium text-red-600 dark:text-red-400">
                    {tr(lang, 'mapsPasteFail')}
                </p>
            )}
        </div>
    );
}

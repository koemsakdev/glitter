'use client';

import { Loader2 } from 'lucide-react';
import { useEffect, useRef, useState, type Ref } from 'react';
import { STORE_URL } from '@/features/settings/components/store-phone-preview';
import { cn } from '@/lib/utils';

// The store is drawn at a real screen size, then scaled down to fit.
const DESKTOP_W = 1280;
const DESKTOP_H = 860;
const PHONE_W = 390;
const PHONE_H = 780;
const PHONE_SCALE = 0.72;

export type PreviewDevice = 'desktop' | 'phone';

/**
 * The REAL storefront in a scaled desktop or phone frame. `path` is the store
 * page to open (e.g. "/?template=minimal" or "/products"). The store refreshes
 * itself when settings are saved, so the frame stays live without reloading.
 */
export function StoreFramePreview({
    path,
    device,
    frameRef,
    reloadKey = 0,
    desktopWidth = DESKTOP_W,
    desktopHeight = DESKTOP_H,
    visibleHeight,
}: {
    path: string;
    device: PreviewDevice;
    /** To talk to the store page with postMessage. */
    frameRef?: Ref<HTMLIFrameElement>;
    /** Bump to force a full reload. */
    reloadKey?: number;
    /** Screen width the desktop store is drawn at (then scaled to fit). */
    desktopWidth?: number;
    /** Visible height of the desktop store, at that width — lower it to
     *  show just the top of the page (e.g. the header). */
    desktopHeight?: number;
    /** Show only the top part of the desktop store (in store pixels). The
     *  page keeps its full screen height, so things pinned to the bottom
     *  of the screen (chat bubble, …) stay out of the visible part. */
    visibleHeight?: number;
}) {
    const boxRef = useRef<HTMLDivElement>(null);
    const [width, setWidth] = useState(0);
    const [loadedKey, setLoadedKey] = useState('');
    const src = `${STORE_URL}${path}`;

    useEffect(() => {
        const el = boxRef.current;
        if (!el) return;
        const ro = new ResizeObserver(([e]) => setWidth(e.contentRect.width));
        ro.observe(el);
        return () => ro.disconnect();
    }, []);

    const phone = device === 'phone';
    const w = phone ? PHONE_W : desktopWidth;
    const h = phone ? PHONE_H : desktopHeight;
    const scale = phone ? PHONE_SCALE : width > 0 ? width / desktopWidth : 0;
    const key = `${src}|${device}|${reloadKey}`;
    const loading = loadedKey !== key;

    return (
        <div
            ref={boxRef}
            className={cn(
                'relative bg-muted/30',
                phone && 'flex justify-center py-5',
            )}
        >
            <div
                className={cn(
                    'relative overflow-hidden bg-white dark:bg-zinc-950',
                    phone && 'rounded-2xl shadow-sm ring-1 ring-border',
                )}
                style={{
                    width: phone ? w * scale : '100%',
                    height: (phone ? h : (visibleHeight ?? h)) * scale,
                    transition: 'height 200ms ease',
                }}
            >
                {loading && (
                    <div className="absolute inset-0 z-10 flex items-center justify-center bg-white/80 dark:bg-zinc-950/80">
                        <Loader2 className="size-5 animate-spin text-muted-foreground" />
                    </div>
                )}
                {scale > 0 && (
                    <iframe
                        ref={frameRef}
                        key={key}
                        src={src}
                        title="Store preview"
                        onLoad={() => setLoadedKey(key)}
                        className="absolute left-0 top-0 block origin-top-left border-0"
                        style={{
                            width: w,
                            height: h,
                            transform: `scale(${scale})`,
                        }}
                    />
                )}
            </div>
        </div>
    );
}

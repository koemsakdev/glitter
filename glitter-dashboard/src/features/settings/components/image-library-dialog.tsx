'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { BrushCleaning, Check, Copy, ImageOff, Trash2 } from 'lucide-react';
import { useMemo, useState } from 'react';
import { ConfirmDialog } from '@/components/dialogs/confirm-dialog';
import { ResponsiveModal } from '@/components/responsive-modal';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { useStoreConfig } from '@/features/settings/use-settings';
import { getFileUrl } from '@/lib/file-url';
import { useI18n } from '@/lib/i18n';
import {
    deleteUploadedImages,
    listUploadedImages,
    type UploadedImage,
} from '@/lib/uploads';
import { getErrorMessage } from '@/lib/api-client';
import { useToast } from '@/hooks/use-toast';
import { cn } from '@/lib/utils';

const PAGE = 48;
// Varied heights for the loading placeholders, like a real masonry wall.
const SKELETON_HEIGHTS = [
    'h-28',
    'h-40',
    'h-24',
    'h-36',
    'h-32',
    'h-44',
    'h-28',
    'h-36',
    'h-24',
];

/**
 * One image in the library. `natural` keeps the photo's real shape (masonry,
 * like Pixabay); `logo` shows small logos whole on a neutral square.
 */
function Tile({
    url,
    active,
    look,
    onPick,
    copies = 1,
    inUse = false,
    onDelete,
}: {
    url: string;
    active: boolean;
    look: 'natural' | 'logo';
    onPick: (url: string) => void;
    /** How many identical copies were uploaded (shown as ×N). */
    copies?: number;
    /** Used in the shop — shown with a badge and can't be deleted. */
    inUse?: boolean;
    /** Delete this image (and its unused copies). Only for unused ones. */
    onDelete?: () => void;
}) {
    const { t } = useI18n();
    return (
        <div
            className={cn(
                'group/tile relative',
                look === 'natural' && 'mb-2 break-inside-avoid',
            )}
        >
            <button
                type="button"
                onClick={() => onPick(url)}
                className={cn(
                    'group relative block w-full overflow-hidden rounded-xl bg-muted ring-1 ring-border transition hover:ring-2 hover:ring-pink-400',
                    look === 'natural' ? '' : 'aspect-square',
                    active && 'ring-2 ring-pink-500',
                )}
            >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                    src={getFileUrl(url) ?? ''}
                    alt=""
                    loading="lazy"
                    decoding="async"
                    className={cn(
                        'transition-transform duration-300',
                        look === 'natural'
                            ? 'block h-auto w-full group-hover:scale-[1.03]'
                            : 'size-full object-cover group-hover:scale-[1.03]',
                    )}
                />
                {/* Soft shade on hover so the picked state reads clearly */}
                <span className="pointer-events-none absolute inset-0 bg-black/0 transition-colors group-hover:bg-black/10" />
                {active && (
                    <span className="absolute right-1.5 top-1.5 flex size-6 items-center justify-center rounded-full bg-pink-500 text-white shadow">
                        <Check className="size-3.5" />
                    </span>
                )}
            </button>
            {/* Badges */}
            {(inUse || copies > 1) && (
                <span className="pointer-events-none absolute bottom-1.5 left-1.5 flex flex-wrap gap-1">
                    {inUse && (
                        <span className="rounded-full bg-emerald-500 px-1.5 py-0.5 text-[10px] font-semibold text-white shadow">
                            {t('library.inUseBadge')}
                        </span>
                    )}
                    {copies > 1 && (
                        <span
                            title={t('library.copiesHint').replace(
                                '{n}',
                                String(copies),
                            )}
                            className="inline-flex items-center gap-0.5 rounded-full bg-black/70 px-1.5 py-0.5 text-[10px] font-semibold text-white shadow"
                        >
                            <Copy className="size-2.5" />×{copies}
                        </span>
                    )}
                </span>
            )}
            {onDelete && !inUse && (
                <button
                    type="button"
                    onClick={onDelete}
                    aria-label={t('common.delete')}
                    title={t('common.delete')}
                    className="absolute left-1.5 top-1.5 flex size-7 items-center justify-center rounded-full bg-white/95 text-red-600 opacity-0 shadow transition-opacity hover:bg-red-600 hover:text-white focus-visible:opacity-100 group-hover/tile:opacity-100 max-sm:opacity-100 dark:bg-zinc-900/95"
                >
                    <Trash2 className="size-3.5" />
                </button>
            )}
        </div>
    );
}

/**
 * Pick an image that was uploaded before — e.g. to reuse a payment logo.
 * Logos already used in the checkout settings come first, then every past
 * upload (newest first). Nothing is uploaded again; the URL is reused.
 */
export function ImageLibraryDialog({
    open,
    current,
    onOpenChange,
    onChoose,
}: {
    open: boolean;
    /** The image currently set (shown as selected). */
    current?: string;
    onOpenChange: (open: boolean) => void;
    onChoose: (url: string) => void;
}) {
    const { t } = useI18n();
    const [shown, setShown] = useState(PAGE);
    const { data: config } = useStoreConfig();
    const uploads = useQuery({
        queryKey: ['uploads', 'images'],
        queryFn: listUploadedImages,
        enabled: open,
        staleTime: 60_000,
    });

    // Logos in use across payment / delivery / region settings.
    const inUse = useMemo(() => {
        const d = config?.config.delivery;
        const urls = [
            ...(d?.payments ?? []).map((p) => p.iconUrl),
            ...(d?.methods ?? []).map((m) => m.iconUrl),
            ...(d?.regions ?? []).map((r) => r.iconUrl),
        ].filter((u): u is string => Boolean(u));
        return [...new Set(urls)];
    }, [config]);
    const qc = useQueryClient();
    const { toast } = useToast();
    const [confirm, setConfirm] = useState<{
        names: string[];
        title: string;
        description: string;
    } | null>(null);
    const remove = useMutation({
        mutationFn: deleteUploadedImages,
        onSuccess: (r) => {
            void qc.invalidateQueries({ queryKey: ['uploads', 'images'] });
            toast({
                title: t('library.deleted')
                    .replace('{n}', String(r.deleted.length))
                    .replace('{size}', formatSize(r.freedBytes)),
            });
            setConfirm(null);
        },
        onError: (error) =>
            toast({
                title: t('library.deleteFailed'),
                description: getErrorMessage(error),
                variant: 'destructive',
            }),
    });

    // Identical files (same content hash) are shown once with "×N".
    // The shown copy is the one in use, else the newest.
    const groups = useMemo(() => {
        const byHash = new Map<string, UploadedImage[]>();
        for (const u of uploads.data ?? []) {
            const key = u.hash ?? u.url;
            byHash.set(key, [...(byHash.get(key) ?? []), u]);
        }
        return [...byHash.values()].map((members) => ({
            main: members.find((m) => m.inUse) ?? members[0],
            members,
            inUse: members.some((m) => m.inUse),
        }));
    }, [uploads.data]);
    const others = groups.filter((g) => !inUse.includes(g.main.url));
    // Extra copies nobody uses: everything except the kept copy and in-use ones.
    const extras = groups.flatMap((g) =>
        g.members.filter((m) => m !== g.main && !m.inUse),
    );
    const extraBytes = extras.reduce((n, m) => n + (m.size ?? 0), 0);
    const pick = (url: string) => {
        onChoose(url);
        onOpenChange(false);
    };

    return (
        <ResponsiveModal
            open={open}
            onOpenChange={onOpenChange}
            className="sm:max-w-3xl"
        >
            <div className="flex max-h-[calc(100dvh-7.5rem)] flex-col min-[1027px]:max-h-[85vh]">
                <div className="border-b px-6 pb-4 pt-6">
                    <h2 className="text-xl font-bold tracking-tight">
                        {t('library.title')}
                    </h2>
                    <p className="mt-1 text-sm text-muted-foreground">
                        {t('library.hint')}
                    </p>
                </div>

                <div className="min-h-0 flex-1 space-y-6 overflow-y-auto px-6 py-5">
                    {extras.length > 0 && (
                        <div className="flex flex-wrap items-center gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 dark:border-amber-500/30 dark:bg-amber-500/10">
                            <BrushCleaning className="size-5 shrink-0 text-amber-600 dark:text-amber-400" />
                            <p className="min-w-0 flex-1 text-sm text-amber-900 dark:text-amber-200">
                                {t('library.dupes')
                                    .replace('{n}', String(extras.length))
                                    .replace('{size}', formatSize(extraBytes))}
                            </p>
                            <Button
                                type="button"
                                size="sm"
                                onClick={() =>
                                    setConfirm({
                                        names: extras.map((m) => m.name),
                                        title: t('library.cleanTitle'),
                                        description: t(
                                            'library.cleanDesc',
                                        ).replace('{n}', String(extras.length)),
                                    })
                                }
                                className="bg-amber-500 text-white hover:bg-amber-600"
                            >
                                {t('library.clean')}
                            </Button>
                        </div>
                    )}
                    {inUse.length > 0 && (
                        <section className="space-y-2">
                            <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                                {t('library.inUse')}
                            </p>
                            <div className="grid grid-cols-5 gap-2 sm:grid-cols-8">
                                {inUse.map((u) => (
                                    <Tile
                                        key={u}
                                        url={u}
                                        look="logo"
                                        active={u === current}
                                        onPick={pick}
                                    />
                                ))}
                            </div>
                        </section>
                    )}

                    <section className="space-y-2">
                        <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                            {t('library.all')}
                        </p>
                        {uploads.isLoading ? (
                            <div className="columns-2 gap-2 sm:columns-3">
                                {SKELETON_HEIGHTS.map((h, i) => (
                                    <Skeleton
                                        key={i}
                                        className={cn(
                                            'mb-2 w-full rounded-xl',
                                            h,
                                        )}
                                    />
                                ))}
                            </div>
                        ) : others.length === 0 ? (
                            <div className="flex flex-col items-center gap-2 rounded-xl border border-dashed py-10 text-center">
                                <ImageOff className="size-6 text-muted-foreground/50" />
                                <p className="text-sm text-muted-foreground">
                                    {t('library.empty')}
                                </p>
                            </div>
                        ) : (
                            <>
                                {/* Masonry: each photo keeps its real shape */}
                                <div className="columns-2 gap-2 sm:columns-3">
                                    {others.slice(0, shown).map((g) => (
                                        <Tile
                                            key={g.main.url}
                                            url={g.main.url}
                                            look="natural"
                                            active={g.members.some(
                                                (m) => m.url === current,
                                            )}
                                            onPick={pick}
                                            copies={g.members.length}
                                            inUse={g.inUse}
                                            onDelete={() =>
                                                setConfirm({
                                                    names: g.members.map(
                                                        (m) => m.name,
                                                    ),
                                                    title: t(
                                                        'library.deleteTitle',
                                                    ),
                                                    description: t(
                                                        g.members.length > 1
                                                            ? 'library.deleteDescMany'
                                                            : 'library.deleteDesc',
                                                    ).replace(
                                                        '{n}',
                                                        String(
                                                            g.members.length,
                                                        ),
                                                    ),
                                                })
                                            }
                                        />
                                    ))}
                                </div>
                                {others.length > shown && (
                                    <div className="flex justify-center pt-2">
                                        <Button
                                            type="button"
                                            variant="outline"
                                            size="sm"
                                            onClick={() =>
                                                setShown((n) => n + PAGE)
                                            }
                                        >
                                            {t('library.more')}
                                        </Button>
                                    </div>
                                )}
                            </>
                        )}
                    </section>
                </div>
            </div>
            <ConfirmDialog
                open={confirm !== null}
                onOpenChange={(o) => {
                    if (!o) setConfirm(null);
                }}
                title={confirm?.title ?? ''}
                description={confirm?.description}
                confirmLabel={t('common.delete')}
                cancelLabel={t('common.cancel')}
                variant="danger"
                isPending={remove.isPending}
                onConfirm={() => {
                    if (confirm) remove.mutate(confirm.names);
                }}
            />
        </ResponsiveModal>
    );
}

function formatSize(bytes: number): string {
    if (bytes >= 1024 * 1024) return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
    return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

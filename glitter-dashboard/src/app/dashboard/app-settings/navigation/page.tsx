'use client';

import { useEffect, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import {
    ChevronDown,
    ChevronUp,
    ExternalLink,
    GripVertical,
    Link2,
    Pencil,
    Plus,
    RotateCw,
    Trash2,
} from 'lucide-react';
import { ConfirmDialog } from '@/components/dialogs/confirm-dialog';
import { Button } from '@/components/ui/button';
import { LoadingScreen } from '@/components/feedback/loading-screen';
import { Switch } from '@/components/ui/switch';
import { useCategories } from '@/features/categories/use-categories';
import {
    NavItemFormDialog,
    STORE_PAGES,
} from '@/features/settings/components/nav-item-form-dialog';
import { StoreFramePreview } from '@/features/settings/components/store-frame-preview';
import { STORE_URL } from '@/features/settings/components/store-phone-preview';
import {
    DEFAULT_NAV_ITEMS,
    DEFAULT_NAV_ORDER,
    MAX_NAV_ITEMS,
    NAV_DEFAULTS,
    NAV_HREFS,
    cleanNavHref,
    isCustomNavItem,
    type StoreConfig,
    type StoreNavItem,
} from '@/features/settings/store-config';
import { DEFAULT_NAV_ICON, NAV_ICONS } from '@/features/settings/nav-icons';
import {
    useSaveStoreConfig,
    useStoreConfig,
} from '@/features/settings/use-settings';
import { getErrorMessage } from '@/lib/api-client';
import { useI18n, type TranslationKey } from '@/lib/i18n';
import { useToast } from '@/hooks/use-toast';
import { cn } from '@/lib/utils';
import { SettingsPageHeader } from '@/features/settings/components/settings-shared';

const CONFIG_KEY = ['app-settings', 'store-config'] as const;
const CATEGORY_PREFIX = '/products?categoryId=';

/** Fixed storefront menus → their dashboard label key. */
const NAV_LABELS: Record<string, TranslationKey> = {
    home: 'settings.nav.home',
    promotion: 'settings.nav.promotion',
    product: 'settings.nav.product',
    brand: 'settings.nav.brand',
    location: 'settings.nav.location',
    social: 'settings.nav.social',
};

/** Ensure all built-in menus are present (in the stored order) and keep
 *  valid custom links where the owner put them. */
function completeItems(raw?: StoreNavItem[]): StoreNavItem[] {
    const out: StoreNavItem[] = [];
    const seen = new Set<string>();
    for (const it of raw ?? []) {
        if (seen.has(it.id)) continue;
        const ok = isCustomNavItem(it)
            ? Boolean(cleanNavHref(it.href) && it.labelEn)
            : Boolean(NAV_LABELS[it.id]);
        if (!ok) continue;
        seen.add(it.id);
        out.push(it);
    }
    for (const id of DEFAULT_NAV_ORDER) {
        if (!seen.has(id)) out.push({ id, ...NAV_DEFAULTS[id], enabled: true });
    }
    return out;
}

function hostOf(href: string) {
    try {
        return new URL(href).host.replace(/^www\./, '');
    } catch {
        return href;
    }
}

export default function NavigationSettingsPage() {
    const { t, language } = useI18n();
    const { toast } = useToast();
    const queryClient = useQueryClient();
    const { data, isLoading } = useStoreConfig();
    const save = useSaveStoreConfig();
    const { data: categoryData } = useCategories({ limit: 100 });

    const [editing, setEditing] = useState<StoreNavItem | null>(null);
    const [formOpen, setFormOpen] = useState(false);
    const [formKey, setFormKey] = useState(0);
    const [deleting, setDeleting] = useState<StoreNavItem | null>(null);
    const [dragId, setDragId] = useState<string | null>(null);
    const [overId, setOverId] = useState<string | null>(null);
    const [selectedId, setSelectedId] = useState<string | null>(null);
    const [reloadKey, setReloadKey] = useState(0);
    const frameRef = useRef<HTMLIFrameElement>(null);
    // The store tells us its header height (it grows when an announcement
    // bar is showing), so the preview shows exactly the header.
    const [headerHeight, setHeaderHeight] = useState(65);

    useEffect(() => {
        function onMessage(e: MessageEvent) {
            if (e.origin !== STORE_URL) return;
            const d = e.data as { type?: string; height?: unknown };
            if (
                d?.type === 'glitter-header-height' &&
                typeof d.height === 'number' &&
                d.height > 0
            )
                setHeaderHeight(Math.min(d.height, 240));
        }
        window.addEventListener('message', onMessage);
        return () => window.removeEventListener('message', onMessage);
    }, []);

    if (isLoading) return <LoadingScreen variant="page" />;

    const items = completeItems(data?.config.navItems ?? DEFAULT_NAV_ITEMS);
    const full = items.length >= MAX_NAV_ITEMS;
    const visibleCount = items.filter((it) => it.enabled).length;

    function persist(next: StoreNavItem[]) {
        if (!data) return;
        const nextConfig = { ...data.config, navItems: next } as StoreConfig;
        queryClient.setQueryData(CONFIG_KEY, { ...data, config: nextConfig });
        save.mutate(
            { config: nextConfig, settingId: data.settingId },
            {
                onError: (error) => {
                    void queryClient.invalidateQueries({
                        queryKey: ['app-settings'],
                    });
                    toast({
                        title: t('settings.couldNotSave'),
                        description: getErrorMessage(error),
                        variant: 'destructive',
                    });
                },
            },
        );
    }

    function nameOf(item: StoreNavItem) {
        const own = language === 'km' ? item.labelKm : item.labelEn;
        return (
            own ||
            item.labelEn ||
            (NAV_LABELS[item.id] ? t(NAV_LABELS[item.id]) : item.id)
        );
    }

    /** Where the link goes, in words the owner understands. */
    function destinationOf(item: StoreNavItem): {
        text: string;
        external: boolean;
    } {
        if (!isCustomNavItem(item))
            return { text: NAV_HREFS[item.id] ?? '/', external: false };
        const href = item.href ?? '';
        if (href.startsWith(CATEGORY_PREFIX)) {
            const id = href.slice(CATEGORY_PREFIX.length);
            const c = categoryData?.data.find((x) => x.id === id);
            const cname = c
                ? language === 'km'
                    ? c.nameKm || c.nameEn
                    : c.nameEn || c.nameKm
                : '…';
            return {
                text: `${t('settings.nav.kindCategory')} - ${cname}`,
                external: false,
            };
        }
        const page = STORE_PAGES.find((p) => p.href === href);
        if (page)
            return {
                text: `${t('settings.nav.kindPage')} - ${language === 'km' ? page.km : page.en}`,
                external: false,
            };
        if (/^https?:/i.test(href))
            return { text: hostOf(href), external: true };
        return { text: href, external: false };
    }

    function focusInPreview(item: StoreNavItem) {
        setSelectedId(item.id);
        if (!item.enabled) return;
        frameRef.current?.contentWindow?.postMessage(
            { type: 'glitter-nav-focus', id: item.id },
            STORE_URL,
        );
    }

    function openForm(item: StoreNavItem | null) {
        setEditing(item);
        setFormKey((k) => k + 1);
        setFormOpen(true);
    }

    function upsert(item: StoreNavItem) {
        const exists = items.some((it) => it.id === item.id);
        persist(
            exists
                ? items.map((it) => (it.id === item.id ? item : it))
                : [...items, item],
        );
        setSelectedId(item.id);
        setFormOpen(false);
        setEditing(null);
    }

    function toggle(item: StoreNavItem) {
        persist(
            items.map((it) =>
                it.id === item.id ? { ...it, enabled: !it.enabled } : it,
            ),
        );
    }

    function move(index: number, dir: -1 | 1) {
        const to = index + dir;
        if (to < 0 || to >= items.length) return;
        const next = [...items];
        [next[index], next[to]] = [next[to], next[index]];
        persist(next);
    }

    function dropOn(targetId: string) {
        const from = items.findIndex((it) => it.id === dragId);
        const to = items.findIndex((it) => it.id === targetId);
        setDragId(null);
        setOverId(null);
        if (from < 0 || to < 0 || from === to) return;
        const next = [...items];
        const [moved] = next.splice(from, 1);
        next.splice(to, 0, moved);
        persist(next);
    }

    function handleDelete() {
        if (!deleting) return;
        persist(items.filter((it) => it.id !== deleting.id));
        setDeleting(null);
    }

    const iconBtn =
        'inline-flex size-8 items-center justify-center rounded-lg text-muted-foreground transition hover:bg-muted hover:text-foreground disabled:pointer-events-none disabled:opacity-30';

    return (
        <div className="space-y-6">
            <SettingsPageHeader
                title={t('settings.nav.title')}
                description={t('settings.nav.reorderHint')}
                action={
                    <Button
                        type="button"
                        onClick={() => openForm(null)}
                        disabled={full}
                        title={
                            full ? t('settings.nav.limitReached') : undefined
                        }
                        className="bg-pink-400 text-white hover:bg-pink-500 dark:bg-pink-700 dark:text-pink-200 dark:hover:bg-pink-800"
                    >
                        <Plus className="size-4" />
                        {t('settings.nav.addLink')}
                    </Button>
                }
            />

            {/* ── Live preview: the real store header (too small to read on
                phones, where the menu lives in the ☰ drawer anyway) ── */}
            <div className="overflow-hidden rounded-xl border bg-card max-sm:hidden">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b px-4 py-3">
                    <div className="min-w-0">
                        <h3 className="text-sm font-semibold">
                            {t('settings.nav.livePreview')}
                        </h3>
                        <p className="text-xs text-muted-foreground">
                            {t('settings.nav.livePreviewNote')}
                        </p>
                    </div>
                    <div className="flex items-center gap-2">
                        <button
                            type="button"
                            onClick={() => setReloadKey((k) => k + 1)}
                            title={t('settings.sections.refresh')}
                            aria-label={t('settings.sections.refresh')}
                            className="inline-flex size-8 items-center justify-center rounded-lg border text-muted-foreground transition hover:text-foreground"
                        >
                            <RotateCw className="size-4" />
                        </button>
                        <a
                            href={STORE_URL}
                            target="_blank"
                            rel="noreferrer"
                            title={t('settings.layout.open')}
                            aria-label={t('settings.layout.open')}
                            className="inline-flex size-8 items-center justify-center rounded-lg border text-muted-foreground transition hover:text-foreground"
                        >
                            <ExternalLink className="size-4" />
                        </a>
                    </div>
                </div>
                {/* Drawn at a laptop width so every menu shows its name. */}
                <StoreFramePreview
                    path="/"
                    device="desktop"
                    desktopWidth={1060}
                    visibleHeight={headerHeight}
                    frameRef={frameRef}
                    reloadKey={reloadKey}
                />
            </div>

            {/* ── The menu list ── */}
            <div className="overflow-hidden rounded-xl border bg-card">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b px-4 py-3">
                    <p className="text-sm font-semibold">
                        {t('settings.nav.limit')
                            .replace('{n}', String(items.length))
                            .replace('{max}', String(MAX_NAV_ITEMS))}
                        <span className="ml-2 font-normal text-muted-foreground">
                            - {visibleCount}{' '}
                            {t('settings.sections.visible').toLowerCase()}
                        </span>
                    </p>
                    <p className="text-xs text-muted-foreground">
                        {t('settings.nav.phoneNote')}
                    </p>
                </div>

                {visibleCount === 0 && (
                    <p className="border-b bg-amber-50 px-4 py-2 text-xs text-amber-800 dark:bg-amber-500/10 dark:text-amber-300">
                        {t('settings.nav.previewEmpty')}
                    </p>
                )}

                <ol className="divide-y">
                    {items.map((item, i) => {
                        const Icon =
                            (item.icon && NAV_ICONS[item.icon]) ||
                            DEFAULT_NAV_ICON[item.id] ||
                            Link2;
                        const custom = isCustomNavItem(item);
                        const dest = destinationOf(item);
                        return (
                            <li
                                key={item.id}
                                draggable
                                onDragStart={() => setDragId(item.id)}
                                onDragOver={(e) => {
                                    e.preventDefault();
                                    if (overId !== item.id) setOverId(item.id);
                                }}
                                onDragLeave={() =>
                                    setOverId((o) => (o === item.id ? null : o))
                                }
                                onDrop={() => dropOn(item.id)}
                                onDragEnd={() => {
                                    setDragId(null);
                                    setOverId(null);
                                }}
                                onClick={() => focusInPreview(item)}
                                className={cn(
                                    'group flex cursor-pointer items-center gap-2 px-3 py-2.5 transition-colors sm:gap-3 sm:px-4',
                                    selectedId === item.id
                                        ? 'bg-pink-50/60 dark:bg-pink-500/5'
                                        : 'hover:bg-muted/40',
                                    dragId === item.id && 'opacity-50',
                                    overId === item.id &&
                                        dragId !== item.id &&
                                        'bg-pink-50 ring-1 ring-inset ring-pink-300 dark:bg-pink-500/10 dark:ring-pink-800',
                                )}
                            >
                                <span className="w-4 shrink-0 text-center text-xs tabular-nums text-muted-foreground max-sm:hidden">
                                    {i + 1}
                                </span>
                                <GripVertical
                                    className="hidden size-4 shrink-0 cursor-grab text-muted-foreground/60 active:cursor-grabbing sm:block"
                                    aria-label={t('settings.nav.drag')}
                                />
                                <span
                                    className={cn(
                                        'flex size-9 shrink-0 items-center justify-center rounded-lg transition',
                                        item.enabled
                                            ? 'bg-pink-500/10 text-pink-600 dark:text-pink-300'
                                            : 'bg-muted text-muted-foreground',
                                    )}
                                >
                                    <Icon className="size-[18px]" />
                                </span>

                                <div
                                    className={cn(
                                        'min-w-0 flex-1',
                                        !item.enabled && 'opacity-60',
                                    )}
                                >
                                    <p className="flex items-center gap-1.5 truncate text-sm font-medium">
                                        <span className="truncate">
                                            {nameOf(item)}
                                        </span>
                                        {!custom && (
                                            <span className="shrink-0 rounded bg-muted px-1.5 py-px text-[10px] font-medium uppercase tracking-wide text-muted-foreground max-sm:hidden">
                                                {t('settings.nav.builtIn')}
                                            </span>
                                        )}
                                        {!item.enabled && (
                                            <span className="shrink-0 rounded bg-muted px-1.5 py-px text-[10px] font-medium uppercase tracking-wide text-muted-foreground">
                                                {t('settings.banner.hidden')}
                                            </span>
                                        )}
                                    </p>
                                    <p className="flex items-center gap-1 truncate text-xs text-muted-foreground">
                                        {dest.external && (
                                            <ExternalLink className="size-3 shrink-0" />
                                        )}
                                        <span className="truncate">
                                            {dest.text}
                                        </span>
                                        {dest.external && (
                                            <span className="shrink-0">
                                                - {t('settings.nav.newTab')}
                                            </span>
                                        )}
                                    </p>
                                </div>

                                <div
                                    className="flex shrink-0 items-center gap-0.5"
                                    onClick={(e) => e.stopPropagation()}
                                >
                                    <button
                                        type="button"
                                        className={iconBtn}
                                        onClick={() => move(i, -1)}
                                        disabled={i === 0}
                                        aria-label={t('settings.nav.moveUp')}
                                        title={t('settings.nav.moveUp')}
                                    >
                                        <ChevronUp className="size-4" />
                                    </button>
                                    <button
                                        type="button"
                                        className={iconBtn}
                                        onClick={() => move(i, 1)}
                                        disabled={i === items.length - 1}
                                        aria-label={t('settings.nav.moveDown')}
                                        title={t('settings.nav.moveDown')}
                                    >
                                        <ChevronDown className="size-4" />
                                    </button>
                                    <Switch
                                        checked={item.enabled}
                                        onCheckedChange={() => toggle(item)}
                                        aria-label={t('settings.nav.show')}
                                        className="mx-1.5"
                                    />
                                    <button
                                        type="button"
                                        className={iconBtn}
                                        onClick={() => openForm(item)}
                                        aria-label={t('common.edit')}
                                        title={t('common.edit')}
                                    >
                                        <Pencil className="size-4" />
                                    </button>
                                    {custom ? (
                                        <button
                                            type="button"
                                            className={cn(
                                                iconBtn,
                                                'hover:bg-destructive/10 hover:text-destructive max-sm:hidden',
                                            )}
                                            onClick={() => setDeleting(item)}
                                            aria-label={t('common.delete')}
                                            title={t('common.delete')}
                                        >
                                            <Trash2 className="size-4" />
                                        </button>
                                    ) : (
                                        // Keeps the columns lined up.
                                        <span
                                            className="size-8 max-sm:hidden"
                                            aria-hidden
                                        />
                                    )}
                                </div>
                            </li>
                        );
                    })}
                </ol>

                {/* Add another */}
                <button
                    type="button"
                    onClick={() => openForm(null)}
                    disabled={full}
                    className="flex w-full items-center gap-3 border-t px-4 py-3 text-left text-sm font-medium text-pink-600 transition hover:bg-pink-50/60 disabled:cursor-not-allowed disabled:text-muted-foreground disabled:hover:bg-transparent dark:text-pink-300 dark:hover:bg-pink-500/5"
                >
                    <span className="flex size-9 items-center justify-center rounded-lg border border-dashed border-current">
                        <Plus className="size-4" />
                    </span>
                    {full
                        ? t('settings.nav.limitReached')
                        : t('settings.nav.addLink')}
                </button>
            </div>

            <p className="max-w-2xl text-xs text-muted-foreground">
                {t('settings.nav.barNote')}
            </p>

            <NavItemFormDialog
                key={formKey}
                open={formOpen}
                item={editing}
                onOpenChange={(o) => {
                    setFormOpen(o);
                    if (!o) setEditing(null);
                }}
                onSave={upsert}
                onDelete={(item) => {
                    setFormOpen(false);
                    setDeleting(item);
                }}
            />

            <ConfirmDialog
                open={deleting !== null}
                onOpenChange={(o) => {
                    if (!o) setDeleting(null);
                }}
                title={t('settings.nav.deleteTitle')}
                description={t('settings.nav.deleteDesc')}
                confirmLabel={t('settings.confirmDelete')}
                cancelLabel={t('common.cancel')}
                variant="danger"
                isPending={save.isPending}
                onConfirm={handleDelete}
            />
        </div>
    );
}

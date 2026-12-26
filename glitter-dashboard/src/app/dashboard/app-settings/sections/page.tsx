'use client';

import { useQueryClient } from '@tanstack/react-query';
import {
    ChevronDown,
    ChevronUp,
    ExternalLink,
    FolderOpen,
    GripVertical,
    LayoutGrid,
    LayoutTemplate,
    Monitor,
    PackagePlus,
    Pencil,
    Plus,
    RotateCw,
    Smartphone,
    Trash2,
    TrendingUp,
    TriangleAlert,
    type LucideIcon,
} from 'lucide-react';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { ConfirmDialog } from '@/components/dialogs/confirm-dialog';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import { LoadingScreen } from '@/components/feedback/loading-screen';
import { useCategories } from '@/features/categories/use-categories';
import { SectionFormDialog } from '@/features/settings/components/section-form-dialog';
import {
    StoreFramePreview,
    type PreviewDevice,
} from '@/features/settings/components/store-frame-preview';
import { STORE_URL } from '@/features/settings/components/store-phone-preview';
import {
    useSaveStoreConfig,
    useStoreConfig,
} from '@/features/settings/use-settings';
import type {
    HomeSection,
    HomeSectionType,
    SectionPage,
} from '@/features/settings/store-config';
import { getErrorMessage } from '@/lib/api-client';
import { useI18n, type TranslationKey } from '@/lib/i18n';
import { cn } from '@/lib/utils';
import { useToast } from '@/hooks/use-toast';
import {
    SettingsPageHeader,
    settingsActionClass,
} from '@/features/settings/components/settings-shared';

const CONFIG_KEY = ['app-settings', 'store-config'] as const;

const TYPE_META: Record<
    HomeSectionType,
    { label: TranslationKey; icon: LucideIcon }
> = {
    'new-arrivals': {
        label: 'settings.sections.typeNewArrivals',
        icon: PackagePlus,
    },
    'best-selling': {
        label: 'settings.sections.typeBestSelling',
        icon: TrendingUp,
    },
    categories: { label: 'settings.sections.typeCategories', icon: LayoutGrid },
    'category-products': {
        label: 'settings.sections.typeCategoryProducts',
        icon: FolderOpen,
    },
};

const PAGES: { id: SectionPage; label: TranslationKey; path: string }[] = [
    { id: 'home', label: 'settings.sections.pageHome', path: '/' },
    {
        id: 'products',
        label: 'settings.sections.pageProducts',
        path: '/products',
    },
];

export default function SectionsSettingsPage() {
    const { t } = useI18n();
    const { toast } = useToast();
    const queryClient = useQueryClient();
    const { data, isLoading } = useStoreConfig();
    const save = useSaveStoreConfig();
    const { data: categoryData } = useCategories({ limit: 100 });

    const [page, setPage] = useState<SectionPage>('home');
    const [device, setDevice] = useState<PreviewDevice>('phone');
    const [reloadKey, setReloadKey] = useState(0);
    const [selected, setSelected] = useState<string | null>(null);
    // Section ids the store page actually shows (null = not checked yet).
    const [present, setPresent] = useState<Set<string> | null>(null);

    const [formOpen, setFormOpen] = useState(false);
    const [editing, setEditing] = useState<HomeSection | null>(null);
    const [deleting, setDeleting] = useState<HomeSection | null>(null);
    const [dragId, setDragId] = useState<string | null>(null);
    const [formKey, setFormKey] = useState(0);

    const frameRef = useRef<HTMLIFrameElement>(null);
    const checkTimers = useRef<ReturnType<typeof setTimeout>[]>([]);

    const sections = data?.config.sections ?? [];
    const onPage = sections.filter((s) => s.page === page);
    const categoryName = (id?: string) =>
        categoryData?.data.find((c) => c.id === id)?.nameEn;
    const layoutId = data?.config.homeTemplate ?? 'classic';
    const pagePath = PAGES.find((p) => p.id === page)?.path ?? '/';

    function post(message: object) {
        frameRef.current?.contentWindow?.postMessage(message, STORE_URL);
    }

    // Ask the preview which sections it shows — when it says it's ready,
    // and a moment after each save (the store refreshes itself).
    function checkPresence(delays = [0]) {
        checkTimers.current.forEach(clearTimeout);
        checkTimers.current = delays.map((ms) =>
            setTimeout(() => post({ type: 'glitter-sections-check' }), ms),
        );
    }

    useEffect(() => {
        function onMessage(e: MessageEvent) {
            if (e.origin !== STORE_URL) return;
            const d = e.data as { type?: string; present?: unknown };
            if (d?.type === 'glitter-preview-ready')
                frameRef.current?.contentWindow?.postMessage(
                    { type: 'glitter-sections-check' },
                    STORE_URL,
                );
            if (
                d?.type === 'glitter-sections-present' &&
                Array.isArray(d.present)
            )
                setPresent(new Set(d.present.map(String)));
        }
        window.addEventListener('message', onMessage);
        const timers = checkTimers.current;
        return () => {
            window.removeEventListener('message', onMessage);
            timers.forEach(clearTimeout);
        };
    }, []);

    function focusSection(id: string) {
        setSelected(id);
        post({ type: 'glitter-section-focus', id });
    }

    function switchPage(next: SectionPage) {
        setPage(next);
        setSelected(null);
        setPresent(null);
    }

    function openForm(section: HomeSection | null) {
        setEditing(section);
        setFormKey((k) => k + 1);
        setFormOpen(true);
    }

    function persist(next: HomeSection[]) {
        if (!data) return;
        const nextConfig = { ...data.config, sections: next };
        queryClient.setQueryData(CONFIG_KEY, { ...data, config: nextConfig });
        save.mutate(
            { config: nextConfig, settingId: data.settingId },
            {
                onSuccess: () => checkPresence([1800, 4000]),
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

    function upsert(section: HomeSection) {
        persist(
            sections.some((s) => s.id === section.id)
                ? sections.map((s) => (s.id === section.id ? section : s))
                : [...sections, section],
        );
        if (section.page !== page) switchPage(section.page);
        setFormOpen(false);
        setEditing(null);
    }

    function toggle(section: HomeSection) {
        persist(
            sections.map((s) =>
                s.id === section.id ? { ...s, enabled: !s.enabled } : s,
            ),
        );
    }

    function handleDelete() {
        if (!deleting) return;
        persist(sections.filter((s) => s.id !== deleting.id));
        setDeleting(null);
    }

    /** Swap with the nearest section of the same page above / below. */
    function move(id: string, dir: -1 | 1) {
        const list = [...sections];
        const i = list.findIndex((s) => s.id === id);
        let j = i + dir;
        while (j >= 0 && j < list.length && list[j].page !== page) j += dir;
        if (i < 0 || j < 0 || j >= list.length) return;
        [list[i], list[j]] = [list[j], list[i]];
        persist(list);
    }

    function dropOn(targetId: string) {
        if (!dragId || dragId === targetId) {
            setDragId(null);
            return;
        }
        const list = [...sections];
        const from = list.findIndex((s) => s.id === dragId);
        const target = list.findIndex((s) => s.id === targetId);
        const [moved] = list.splice(from, 1);
        const at = list.findIndex((s) => s.id === targetId);
        list.splice(from < target ? at + 1 : at, 0, moved);
        setDragId(null);
        persist(list);
    }

    if (isLoading) return <LoadingScreen variant="page" />;

    const iconBtn =
        'inline-flex size-7 items-center justify-center rounded-md text-muted-foreground transition hover:bg-muted hover:text-foreground disabled:pointer-events-none disabled:opacity-30';

    return (
        <div className="space-y-6">
            <SettingsPageHeader
                title={t('settings.sections.title')}
                description={t('settings.sections.subtitle')}
                action={
                    <Button
                        onClick={() => openForm(null)}
                        className={settingsActionClass}
                    >
                        <Plus className="size-4" />
                        {t('settings.sections.add')}
                    </Button>
                }
            />

            <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)]">
                {/* ── List ── */}
                <div className="min-w-0 space-y-4">
                    {/* Which store page */}
                    <div className="inline-flex rounded-lg border bg-muted/40 p-0.5">
                        {PAGES.map((p) => {
                            const count = sections.filter(
                                (s) => s.page === p.id,
                            ).length;
                            return (
                                <button
                                    key={p.id}
                                    type="button"
                                    onClick={() => switchPage(p.id)}
                                    aria-pressed={page === p.id}
                                    className={cn(
                                        'inline-flex h-8 items-center gap-2 rounded-md px-3 text-sm font-medium transition',
                                        page === p.id
                                            ? 'bg-background text-foreground shadow-sm'
                                            : 'text-muted-foreground hover:text-foreground',
                                    )}
                                >
                                    {t(p.label)}
                                    <span className="rounded-full bg-muted px-1.5 text-[11px] tabular-nums text-muted-foreground">
                                        {count}
                                    </span>
                                </button>
                            );
                        })}
                    </div>

                    {page === 'home' && (
                        <div className="flex items-start gap-3 rounded-xl border border-dashed p-3">
                            <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-muted text-muted-foreground">
                                <LayoutTemplate className="size-4" />
                            </span>
                            <div className="min-w-0 flex-1 text-xs text-muted-foreground">
                                <p>{t('settings.sections.layoutNote')}</p>
                                <p className="mt-1">
                                    <span className="font-medium text-foreground">
                                        {t(
                                            `settings.layout.${layoutId}.name` as TranslationKey,
                                        )}
                                    </span>
                                    {' - '}
                                    <Link
                                        href="/dashboard/app-settings/home-layout"
                                        className="font-medium text-pink-600 hover:underline dark:text-pink-400"
                                    >
                                        {t('settings.sections.changeLayout')}
                                    </Link>
                                </p>
                            </div>
                        </div>
                    )}

                    {onPage.length === 0 ? (
                        <div className="rounded-xl border border-dashed py-14 text-center">
                            <p className="text-sm text-muted-foreground">
                                {t('settings.sections.emptyPage')}
                            </p>
                            <Button
                                variant="outline"
                                size="sm"
                                className="mt-3"
                                onClick={() => openForm(null)}
                            >
                                <Plus className="size-4" />
                                {t('settings.sections.add')}
                            </Button>
                        </div>
                    ) : (
                        <ol className="space-y-2">
                            {onPage.map((section, i) => {
                                const meta = TYPE_META[section.type];
                                const Icon = meta.icon;
                                const missing =
                                    section.enabled &&
                                    present !== null &&
                                    !present.has(section.id);
                                const details = [
                                    t(meta.label),
                                    section.type === 'category-products'
                                        ? categoryName(section.categoryId)
                                        : null,
                                    section.type !== 'categories' &&
                                    section.limit
                                        ? t(
                                              'settings.sections.products',
                                          ).replace(
                                              '{n}',
                                              String(section.limit),
                                          )
                                        : null,
                                ].filter(Boolean);
                                return (
                                    <li
                                        key={section.id}
                                        draggable
                                        onDragStart={() =>
                                            setDragId(section.id)
                                        }
                                        onDragEnd={() => setDragId(null)}
                                        onDragOver={(e) => e.preventDefault()}
                                        onDrop={() => dropOn(section.id)}
                                        onClick={() => focusSection(section.id)}
                                        className={cn(
                                            'group flex cursor-pointer items-center gap-2.5 rounded-xl border bg-card p-2.5 pr-2 transition',
                                            'hover:border-pink-300 dark:hover:border-pink-800',
                                            selected === section.id &&
                                                'border-pink-400 ring-1 ring-pink-400/40 dark:border-pink-700',
                                            dragId === section.id &&
                                                'opacity-50',
                                        )}
                                    >
                                        <span
                                            title={t(
                                                'settings.sections.dragHint',
                                            )}
                                            className="hidden cursor-grab text-muted-foreground/60 active:cursor-grabbing sm:block"
                                        >
                                            <GripVertical className="size-4" />
                                        </span>
                                        <span className="w-4 shrink-0 text-center text-xs font-semibold tabular-nums text-muted-foreground">
                                            {i + 1}
                                        </span>
                                        <span
                                            className={cn(
                                                'flex size-9 shrink-0 items-center justify-center rounded-lg',
                                                section.enabled
                                                    ? 'bg-pink-50 text-pink-600 dark:bg-pink-500/10 dark:text-pink-300'
                                                    : 'bg-muted text-muted-foreground',
                                            )}
                                        >
                                            <Icon className="size-4" />
                                        </span>
                                        <div
                                            className={cn(
                                                'min-w-0 flex-1',
                                                !section.enabled &&
                                                    'opacity-60',
                                            )}
                                        >
                                            <p className="truncate text-sm font-medium">
                                                {section.titleEn ||
                                                    section.titleKm ||
                                                    t(meta.label)}
                                            </p>
                                            {missing ? (
                                                <p className="flex items-center gap-1 truncate text-xs text-amber-600 dark:text-amber-400">
                                                    <TriangleAlert className="size-3 shrink-0" />
                                                    {t(
                                                        'settings.sections.notInLayout',
                                                    )}
                                                </p>
                                            ) : (
                                                <p className="truncate text-xs text-muted-foreground">
                                                    {details.join(' - ')}
                                                </p>
                                            )}
                                        </div>

                                        {/* controls — clicks here don't jump the preview */}
                                        <div
                                            className="flex shrink-0 items-center gap-0.5"
                                            onClick={(e) => e.stopPropagation()}
                                        >
                                            <div className="flex flex-col">
                                                <button
                                                    type="button"
                                                    className={cn(
                                                        iconBtn,
                                                        'h-4',
                                                    )}
                                                    disabled={i === 0}
                                                    onClick={() =>
                                                        move(section.id, -1)
                                                    }
                                                    aria-label={t(
                                                        'settings.sections.moveUp',
                                                    )}
                                                    title={t(
                                                        'settings.sections.moveUp',
                                                    )}
                                                >
                                                    <ChevronUp className="size-3.5" />
                                                </button>
                                                <button
                                                    type="button"
                                                    className={cn(
                                                        iconBtn,
                                                        'h-4',
                                                    )}
                                                    disabled={
                                                        i === onPage.length - 1
                                                    }
                                                    onClick={() =>
                                                        move(section.id, 1)
                                                    }
                                                    aria-label={t(
                                                        'settings.sections.moveDown',
                                                    )}
                                                    title={t(
                                                        'settings.sections.moveDown',
                                                    )}
                                                >
                                                    <ChevronDown className="size-3.5" />
                                                </button>
                                            </div>
                                            <span className="mx-1.5">
                                                <Switch
                                                    checked={section.enabled}
                                                    onCheckedChange={() =>
                                                        toggle(section)
                                                    }
                                                    aria-label={
                                                        section.enabled
                                                            ? t(
                                                                  'settings.sections.visible',
                                                              )
                                                            : t(
                                                                  'settings.banner.hidden',
                                                              )
                                                    }
                                                />
                                            </span>
                                            <button
                                                type="button"
                                                className={iconBtn}
                                                onClick={() =>
                                                    openForm(section)
                                                }
                                                aria-label={t(
                                                    'settings.sections.editTitle',
                                                )}
                                            >
                                                <Pencil className="size-3.5" />
                                            </button>
                                            <button
                                                type="button"
                                                className={cn(
                                                    iconBtn,
                                                    'hover:bg-destructive/10 hover:text-destructive',
                                                )}
                                                onClick={() =>
                                                    setDeleting(section)
                                                }
                                                aria-label={t(
                                                    'settings.sections.deleteTitle',
                                                )}
                                            >
                                                <Trash2 className="size-3.5" />
                                            </button>
                                        </div>
                                    </li>
                                );
                            })}
                        </ol>
                    )}
                </div>

                {/* ── Live preview ── */}
                <div className="min-w-0 xl:sticky xl:top-20 xl:self-start">
                    <div className="overflow-hidden rounded-xl border bg-card">
                        <div className="flex flex-wrap items-center justify-between gap-2 border-b px-4 py-3">
                            <div className="min-w-0">
                                <h3 className="text-sm font-semibold">
                                    {t('settings.layout.preview')} -{' '}
                                    {t(PAGES.find((p) => p.id === page)!.label)}
                                </h3>
                                <p className="text-xs text-muted-foreground">
                                    {t('settings.sections.previewNote')}
                                </p>
                            </div>
                            <div className="flex items-center gap-2">
                                <div className="flex rounded-lg border bg-muted/40 p-0.5">
                                    {(
                                        [
                                            ['desktop', Monitor],
                                            ['phone', Smartphone],
                                        ] as const
                                    ).map(([d, DIcon]) => (
                                        <button
                                            key={d}
                                            type="button"
                                            onClick={() => {
                                                setDevice(d);
                                                setPresent(null);
                                            }}
                                            aria-pressed={device === d}
                                            title={t(`settings.layout.${d}`)}
                                            className={cn(
                                                'inline-flex h-7 items-center justify-center rounded-md px-2 transition',
                                                device === d
                                                    ? 'bg-background text-foreground shadow-sm'
                                                    : 'text-muted-foreground hover:text-foreground',
                                            )}
                                        >
                                            <DIcon className="size-3.5" />
                                        </button>
                                    ))}
                                </div>
                                <button
                                    type="button"
                                    onClick={() => {
                                        setReloadKey((k) => k + 1);
                                        setPresent(null);
                                    }}
                                    title={t('settings.sections.refresh')}
                                    aria-label={t('settings.sections.refresh')}
                                    className="inline-flex size-8 items-center justify-center rounded-lg border text-muted-foreground transition hover:text-foreground"
                                >
                                    <RotateCw className="size-4" />
                                </button>
                                <a
                                    href={`${STORE_URL}${pagePath}`}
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
                        <StoreFramePreview
                            path={pagePath}
                            device={device}
                            frameRef={frameRef}
                            reloadKey={reloadKey}
                        />
                    </div>
                </div>
            </div>

            <SectionFormDialog
                key={formKey}
                open={formOpen}
                section={editing}
                defaultPage={page}
                onOpenChange={(o) => {
                    setFormOpen(o);
                    if (!o) setEditing(null);
                }}
                onSave={upsert}
            />

            <ConfirmDialog
                open={deleting !== null}
                onOpenChange={(o) => {
                    if (!o) setDeleting(null);
                }}
                title={t('settings.sections.deleteTitle')}
                description={t('settings.sections.deleteDesc')}
                confirmLabel={t('settings.confirmDelete')}
                cancelLabel={t('common.cancel')}
                variant="danger"
                isPending={save.isPending}
                onConfirm={handleDelete}
            />
        </div>
    );
}

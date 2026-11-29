'use client';

import { useQueryClient } from '@tanstack/react-query';
import {
    Award,
    BarChart3,
    Bot,
    Check,
    ExternalLink,
    Eye,
    FileText,
    Gem,
    Gift,
    Headphones,
    Heart,
    ImageIcon,
    ImagePlus,
    Lightbulb,
    Info,
    Loader2,
    Pencil,
    Plus,
    RefreshCw,
    Save,
    ShieldCheck,
    Star,
    Trash2,
    Truck,
    type LucideIcon,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { ConfirmDialog } from '@/components/dialogs/confirm-dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { LoadingScreen } from '@/components/feedback/loading-screen';
import type { AboutDraft } from '@/features/ai/ai-api';
import { useGenerateAbout } from '@/features/ai/use-ai';
import { useActiveBranches } from '@/features/branches/use-branches';
import { useCategories } from '@/features/categories/use-categories';
import { useBrands } from '@/features/brands/use-brands';
import { useProducts } from '@/features/products/use-products';
import { ImageLibraryDialog } from '@/features/settings/components/image-library-dialog';
import {
    BilingualField,
    inputClass,
} from '@/features/settings/components/settings-shared';
import { STORE_URL } from '@/features/settings/components/store-phone-preview';
import {
    useSaveStoreConfig,
    useStoreConfig,
} from '@/features/settings/use-settings';
import type {
    AboutHighlight,
    AboutStat,
    StoreConfig,
} from '@/features/settings/store-config';
import { uploadImage } from '@/lib/uploads';
import { getErrorMessage } from '@/lib/api-client';
import { getFileUrl } from '@/lib/file-url';
import { useI18n } from '@/lib/i18n';
import { cn } from '@/lib/utils';
import { useToast } from '@/hooks/use-toast';

const CONFIG_KEY = ['app-settings', 'store-config'] as const;

const ICONS: Record<string, LucideIcon> = {
    truck: Truck,
    shield: ShieldCheck,
    heart: Heart,
    star: Star,
    gem: Gem,
    gift: Gift,
    headphones: Headphones,
};
const ICON_KEYS = Object.keys(ICONS);

const pinkBtn =
    'bg-pink-500 text-white hover:bg-pink-600 dark:bg-pink-700 dark:text-pink-100 dark:hover:bg-pink-800';

function newId(): string {
    return typeof crypto !== 'undefined' && crypto.randomUUID
        ? crypto.randomUUID()
        : String(Date.now());
}

/** The story fields edited on this page (saved together). */
type StoryForm = {
    headlineEn: string;
    headlineKm: string;
    storyEn: string;
    storyKm: string;
    imageUrl: string;
};

function storyFrom(config: StoreConfig): StoryForm {
    return {
        headlineEn: config.aboutHeadlineEn,
        headlineKm: config.aboutHeadlineKm,
        storyEn: config.aboutStoryEn,
        storyKm: config.aboutStoryKm,
        imageUrl: config.aboutImageUrl,
    };
}

/**
 * Settings → About. Editor on the left, a live preview of the store's
 * "Our story" block on the right (desktop). Content: AI writer, cover image,
 * headline + story (EN/KM), stats and highlights.
 */
export default function AboutSettingsPage() {
    const { t } = useI18n();
    const { toast } = useToast();
    const queryClient = useQueryClient();
    const { data, isLoading } = useStoreConfig();
    const save = useSaveStoreConfig();

    const [statDialog, setStatDialog] = useState<AboutStat | null | undefined>(
        undefined,
    );
    const [hlDialog, setHlDialog] = useState<AboutHighlight | null | undefined>(
        undefined,
    );
    const dataStats = useDataStats();
    const [deleting, setDeleting] = useState<{
        type: 'stat' | 'hl';
        id: string;
        label: string;
    } | null>(null);

    // Story form (lifted so the live preview follows every keystroke).
    const [form, setForm] = useState<StoryForm | null>(null);
    const [file, setFile] = useState<File | null>(null);
    const [aiFilled, setAiFilled] = useState(false);
    const [savingStory, setSavingStory] = useState(false);
    const base = data ? storyFrom(data.config) : null;
    const story = form ?? base;

    function persist(patch: Partial<StoreConfig>, onDone?: () => void) {
        if (!data) return;
        const nextConfig = { ...data.config, ...patch };
        queryClient.setQueryData(CONFIG_KEY, { ...data, config: nextConfig });
        save.mutate(
            { config: nextConfig, settingId: data.settingId },
            {
                onSuccess: () => onDone?.(),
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

    if (isLoading || !data || !story || !base) {
        return <LoadingScreen variant="page" />;
    }

    const config = data.config;
    const stats = config.aboutStats;
    const highlights = config.aboutHighlights;
    const dirty =
        file !== null ||
        (Object.keys(base) as (keyof StoryForm)[]).some(
            (k) => story[k] !== base[k],
        );

    function patchStory(p: Partial<StoryForm>) {
        setForm({ ...story!, ...p });
    }

    async function saveStory() {
        setSavingStory(true);
        try {
            let imageUrl = story!.imageUrl;
            if (file) imageUrl = (await uploadImage(file, 80)).url;
            persist(
                {
                    aboutHeadlineEn: story!.headlineEn.trim(),
                    aboutHeadlineKm: story!.headlineKm.trim(),
                    aboutStoryEn: story!.storyEn,
                    aboutStoryKm: story!.storyKm,
                    aboutImageUrl: imageUrl,
                },
                () => {
                    setForm(null);
                    setFile(null);
                    setAiFilled(false);
                    toast({ title: t('settings.about.saved') });
                },
            );
        } catch (error) {
            toast({
                title: t('settings.uploadFailed'),
                description: getErrorMessage(error),
                variant: 'destructive',
            });
        } finally {
            setSavingStory(false);
        }
    }

    function saveStat(stat: AboutStat) {
        const next = stats.some((s) => s.id === stat.id)
            ? stats.map((s) => (s.id === stat.id ? stat : s))
            : [...stats, stat];
        persist({ aboutStats: next });
        setStatDialog(undefined);
    }
    function saveHighlight(hl: AboutHighlight) {
        const next = highlights.some((h) => h.id === hl.id)
            ? highlights.map((h) => (h.id === hl.id ? hl : h))
            : [...highlights, hl];
        persist({ aboutHighlights: next });
        setHlDialog(undefined);
    }
    function addStats(list: Omit<AboutStat, 'id'>[]) {
        persist({
            aboutStats: [...stats, ...list.map((s) => ({ ...s, id: newId() }))],
        });
        toast({ title: t('settings.about.statsAdded') });
    }
    function confirmDelete() {
        if (!deleting) return;
        if (deleting.type === 'stat')
            persist({ aboutStats: stats.filter((s) => s.id !== deleting.id) });
        else
            persist({
                aboutHighlights: highlights.filter((h) => h.id !== deleting.id),
            });
        setDeleting(null);
    }

    return (
        <div className="space-y-6">
            {/* Header */}
            <div className="flex flex-wrap items-end justify-between gap-3">
                <div>
                    <h2 className="text-lg font-semibold">
                        {t('settings.about.title')}
                    </h2>
                    <p className="mt-1 flex items-start gap-1.5 text-sm text-muted-foreground">
                        <Info className="mt-0.5 size-4 shrink-0" />
                        {t('settings.about.where')}
                    </p>
                </div>
                <a
                    href={`${STORE_URL}/about`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex h-9 items-center gap-2 rounded-lg border bg-background px-3 text-sm font-medium shadow-xs transition-colors hover:border-pink-300 hover:text-pink-600"
                >
                    <ExternalLink className="size-4" />
                    {t('settings.about.viewOnStore')}
                </a>
            </div>

            <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_380px]">
                {/* ───────────── Editor ───────────── */}
                <div className="min-w-0 space-y-6">
                    <AiAboutWriter
                        shopName={config.brandNameEn || config.brandNameKm}
                        onDraft={(d) => {
                            patchStory({
                                headlineEn: d.headlineEn,
                                headlineKm: d.headlineKm,
                                storyEn: d.storyEn,
                                storyKm: d.storyKm,
                            });
                            setAiFilled(true);
                        }}
                        statSuggestions={
                            <StatSuggestions
                                suggestions={dataStats}
                                existing={stats}
                                onAdd={addStats}
                            />
                        }
                        onAddHighlights={(list) => {
                            persist({
                                aboutHighlights: [
                                    ...highlights,
                                    ...list.map((h) => ({ ...h, id: newId() })),
                                ],
                            });
                            toast({
                                title: t('settings.about.aiHighlightsAdded'),
                            });
                        }}
                    />

                    {/* Story: cover image + headline + story */}
                    <Card
                        icon={FileText}
                        title={t('settings.about.content')}
                        note={t('settings.about.contentNote')}
                    >
                        <div className="space-y-5 p-5">
                            <CoverUploader
                                value={story.imageUrl}
                                file={file}
                                onPick={setFile}
                                onRemove={() => {
                                    setFile(null);
                                    patchStory({ imageUrl: '' });
                                }}
                                onChooseExisting={(url) => {
                                    setFile(null);
                                    patchStory({ imageUrl: url });
                                }}
                            />
                            {aiFilled && (
                                <p className="flex items-center gap-2 rounded-lg bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300">
                                    <Check className="size-4 shrink-0" />
                                    {t('settings.about.aiDone')}
                                </p>
                            )}
                            <BilingualField
                                label={t('settings.about.headline')}
                                hint={t('settings.about.headlineHint')}
                                en={story.headlineEn}
                                km={story.headlineKm}
                                onEn={(v) => patchStory({ headlineEn: v })}
                                onKm={(v) => patchStory({ headlineKm: v })}
                                maxLength={120}
                            />
                            <BilingualField
                                label={t('settings.about.story')}
                                hint={t('settings.about.storyHint')}
                                en={story.storyEn}
                                km={story.storyKm}
                                onEn={(v) => patchStory({ storyEn: v })}
                                onKm={(v) => patchStory({ storyKm: v })}
                                textarea
                                rows={5}
                            />
                        </div>
                        {/* Save bar */}
                        <div className="flex items-center justify-between gap-3 border-t bg-muted/30 px-5 py-3">
                            <span
                                className={cn(
                                    'text-xs',
                                    dirty
                                        ? 'font-medium text-amber-600 dark:text-amber-400'
                                        : 'text-muted-foreground',
                                )}
                            >
                                {dirty
                                    ? t('settings.about.unsaved')
                                    : t('settings.about.allSaved')}
                            </span>
                            <div className="flex gap-2">
                                {dirty && (
                                    <Button
                                        type="button"
                                        variant="ghost"
                                        size="sm"
                                        onClick={() => {
                                            setForm(null);
                                            setFile(null);
                                            setAiFilled(false);
                                        }}
                                    >
                                        {t('common.cancel')}
                                    </Button>
                                )}
                                <Button
                                    type="button"
                                    size="sm"
                                    disabled={!dirty || savingStory}
                                    onClick={saveStory}
                                    className={pinkBtn}
                                >
                                    {savingStory ? (
                                        <Loader2 className="size-4 animate-spin" />
                                    ) : (
                                        <Save className="size-4" />
                                    )}
                                    {t('settings.saveChanges')}
                                </Button>
                            </div>
                        </div>
                    </Card>

                    {/* Stats */}
                    <Card
                        icon={BarChart3}
                        title={t('settings.about.stats')}
                        note={t('settings.about.statsHelp')}
                    >
                        {statDialog !== undefined && (
                            <StatEditor
                                key={statDialog?.id ?? 'new'}
                                item={statDialog}
                                onClose={() => setStatDialog(undefined)}
                                onSave={saveStat}
                            />
                        )}
                        {stats.length < 4 && (
                            <div className="px-5 pt-5">
                                <StatSuggestions
                                    suggestions={dataStats}
                                    existing={stats}
                                    onAdd={addStats}
                                />
                            </div>
                        )}
                        <div className="grid grid-cols-2 gap-3 p-5 sm:grid-cols-3 lg:grid-cols-4">
                            {stats.map((s) => (
                                <div
                                    key={s.id}
                                    className={cn(
                                        'group relative rounded-xl border bg-background p-3.5',
                                        statDialog?.id === s.id &&
                                            'border-pink-400 ring-2 ring-pink-200 dark:ring-pink-900',
                                    )}
                                >
                                    <p className="text-xl font-extrabold tracking-tight text-pink-600 dark:text-pink-300">
                                        {s.value}
                                    </p>
                                    <p className="mt-0.5 line-clamp-2 text-xs text-muted-foreground">
                                        {s.labelEn}
                                    </p>
                                    <TileActions
                                        onEdit={() => setStatDialog(s)}
                                        onDelete={() =>
                                            setDeleting({
                                                type: 'stat',
                                                id: s.id,
                                                label: `${s.value} ${s.labelEn}`,
                                            })
                                        }
                                    />
                                </div>
                            ))}
                            <AddTile
                                label={t('settings.about.addStat')}
                                onClick={() => setStatDialog(null)}
                            />
                        </div>
                    </Card>

                    {/* Highlights */}
                    <Card
                        icon={Award}
                        title={t('settings.about.highlights')}
                        note={t('settings.about.highlightsHelp')}
                    >
                        {hlDialog !== undefined && (
                            <HighlightEditor
                                key={hlDialog?.id ?? 'new'}
                                item={hlDialog}
                                onClose={() => setHlDialog(undefined)}
                                onSave={saveHighlight}
                            />
                        )}
                        <div className="grid gap-3 p-5 sm:grid-cols-2 lg:grid-cols-3">
                            {highlights.map((h) => {
                                const Icon = ICONS[h.icon] ?? Star;
                                return (
                                    <div
                                        key={h.id}
                                        className={cn(
                                            'group relative rounded-xl border bg-background p-4',
                                            hlDialog?.id === h.id &&
                                                'border-pink-400 ring-2 ring-pink-200 dark:ring-pink-900',
                                        )}
                                    >
                                        <span className="flex size-9 items-center justify-center rounded-lg bg-pink-50 text-pink-600 dark:bg-pink-500/10 dark:text-pink-300">
                                            <Icon className="size-5" />
                                        </span>
                                        <p className="mt-2.5 text-sm font-semibold">
                                            {h.titleEn}
                                        </p>
                                        {h.textEn && (
                                            <p className="mt-0.5 line-clamp-2 text-xs text-muted-foreground">
                                                {h.textEn}
                                            </p>
                                        )}
                                        <TileActions
                                            onEdit={() => setHlDialog(h)}
                                            onDelete={() =>
                                                setDeleting({
                                                    type: 'hl',
                                                    id: h.id,
                                                    label: h.titleEn,
                                                })
                                            }
                                        />
                                    </div>
                                );
                            })}
                            <AddTile
                                label={t('settings.about.addHighlight')}
                                onClick={() => setHlDialog(null)}
                                tall
                            />
                        </div>
                    </Card>

                    <p className="text-xs text-muted-foreground">
                        {t('settings.about.note')}
                    </p>
                </div>

                {/* ───────────── Live preview ───────────── */}
                <aside className="xl:sticky xl:top-20">
                    <StoryPreview
                        shopName={config.brandNameEn || 'Glitter'}
                        story={story}
                        file={file}
                        stats={stats}
                        highlights={highlights}
                    />
                </aside>
            </div>

            <ConfirmDialog
                open={deleting !== null}
                onOpenChange={(o) => {
                    if (!o) setDeleting(null);
                }}
                title={t('settings.confirmDelete')}
                description={t('settings.willBeRemoved').replace(
                    '{name}',
                    deleting?.label ?? '',
                )}
                confirmLabel={t('settings.confirmDelete')}
                cancelLabel={t('common.cancel')}
                variant="danger"
                onConfirm={confirmDelete}
            />
        </div>
    );
}

/** A titled settings card. */
function Card({
    icon: Icon,
    title,
    note,
    children,
}: {
    icon: LucideIcon;
    title: string;
    note: string;
    children: React.ReactNode;
}) {
    return (
        <section className="overflow-hidden rounded-2xl border bg-card shadow-sm">
            <div className="flex items-start gap-3 border-b px-5 py-4">
                <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-pink-50 text-pink-600 dark:bg-pink-500/10 dark:text-pink-300">
                    <Icon className="size-4.5" />
                </span>
                <div className="min-w-0">
                    <h3 className="text-sm font-semibold">{title}</h3>
                    <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">
                        {note}
                    </p>
                </div>
            </div>
            {children}
        </section>
    );
}

/** Edit / delete buttons that appear on a tile (always visible on touch). */
function TileActions({
    onEdit,
    onDelete,
}: {
    onEdit: () => void;
    onDelete: () => void;
}) {
    const { t } = useI18n();
    return (
        <div className="absolute right-2 top-2 flex gap-1 transition-opacity sm:opacity-0 sm:group-focus-within:opacity-100 sm:group-hover:opacity-100">
            <button
                type="button"
                onClick={onEdit}
                title={t('common.edit')}
                aria-label={t('common.edit')}
                className="flex size-7 items-center justify-center rounded-full border bg-background text-muted-foreground shadow-sm transition-colors hover:text-blue-600"
            >
                <Pencil className="size-3.5" />
            </button>
            <button
                type="button"
                onClick={onDelete}
                title={t('common.delete')}
                aria-label={t('common.delete')}
                className="flex size-7 items-center justify-center rounded-full border bg-background text-muted-foreground shadow-sm transition-colors hover:text-destructive"
            >
                <Trash2 className="size-3.5" />
            </button>
        </div>
    );
}

/** Dashed "+ Add" tile at the end of a grid. */
function AddTile({
    label,
    onClick,
    tall = false,
}: {
    label: string;
    onClick: () => void;
    tall?: boolean;
}) {
    return (
        <button
            type="button"
            onClick={onClick}
            className={cn(
                'flex flex-col items-center justify-center gap-1.5 rounded-xl border-2 border-dashed border-pink-200 p-3.5 text-sm font-medium text-pink-600 transition-colors hover:border-pink-400 hover:bg-pink-50/60 dark:border-pink-900 dark:text-pink-300 dark:hover:bg-pink-500/5',
                tall ? 'min-h-32' : 'min-h-20',
            )}
        >
            <Plus className="size-5" />
            {label}
        </button>
    );
}

/** Wide cover-image picker: drag & drop or click, with Change / Remove. */
function CoverUploader({
    value,
    file,
    onPick,
    onRemove,
    onChooseExisting,
}: {
    value: string;
    file: File | null;
    onPick: (file: File) => void;
    onRemove: () => void;
    /** Re-use an image that was already uploaded. */
    onChooseExisting: (url: string) => void;
}) {
    const { t } = useI18n();
    const inputRef = useRef<HTMLInputElement>(null);
    const [over, setOver] = useState(false);
    const [libraryOpen, setLibraryOpen] = useState(false);
    const objectUrl = useMemo(
        () => (file ? URL.createObjectURL(file) : null),
        [file],
    );
    useEffect(
        () => () => {
            if (objectUrl) URL.revokeObjectURL(objectUrl);
        },
        [objectUrl],
    );
    const preview = objectUrl ?? getFileUrl(value);

    function take(files: FileList | null) {
        const f = files?.[0];
        if (f && f.type.startsWith('image/')) onPick(f);
    }

    return (
        <div>
            <div className="mb-1.5 flex items-baseline justify-between gap-2">
                <label className="text-sm font-medium">
                    {t('settings.about.image')}
                </label>
                <span className="text-xs text-muted-foreground">
                    {t('settings.about.imageSpec')}
                </span>
            </div>
            <input
                ref={inputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => {
                    take(e.target.files);
                    e.target.value = '';
                }}
            />
            {preview ? (
                <div className="group relative overflow-hidden rounded-xl border">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                        src={preview}
                        alt=""
                        className="h-48 w-full object-cover sm:h-56"
                    />
                    <div className="absolute inset-x-0 bottom-0 flex justify-end gap-2 bg-linear-to-t from-black/60 to-transparent p-3">
                        <Button
                            type="button"
                            size="sm"
                            variant="secondary"
                            onClick={() => setLibraryOpen(true)}
                        >
                            <ImageIcon className="size-4" />
                            {t('settings.about.fromUploads')}
                        </Button>
                        <Button
                            type="button"
                            size="sm"
                            variant="secondary"
                            onClick={() => inputRef.current?.click()}
                        >
                            <RefreshCw className="size-4" />
                            {t('settings.about.changeImage')}
                        </Button>
                        <Button
                            type="button"
                            size="sm"
                            variant="secondary"
                            onClick={onRemove}
                            className="text-destructive"
                        >
                            <Trash2 className="size-4" />
                            {t('common.delete')}
                        </Button>
                    </div>
                </div>
            ) : (
                // Empty: drop zone with both ways to add a cover side by side
                <div
                    onDragOver={(e) => {
                        e.preventDefault();
                        setOver(true);
                    }}
                    onDragLeave={() => setOver(false)}
                    onDrop={(e) => {
                        e.preventDefault();
                        setOver(false);
                        take(e.dataTransfer.files);
                    }}
                    className={cn(
                        'flex min-h-44 w-full flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed px-4 py-6 text-center transition-colors',
                        over
                            ? 'border-pink-400 bg-pink-50 dark:bg-pink-500/10'
                            : 'border-muted-foreground/25 bg-muted/20',
                    )}
                >
                    <span className="flex size-11 items-center justify-center rounded-full bg-pink-50 text-pink-600 dark:bg-pink-500/10 dark:text-pink-300">
                        <ImagePlus className="size-5" />
                    </span>
                    <span className="text-sm font-medium">
                        {t('settings.about.dropImage')}
                    </span>
                    <span className="max-w-xs text-xs text-muted-foreground">
                        {t('settings.about.imageHint')}
                    </span>
                    <div className="mt-2 flex flex-wrap items-center justify-center gap-2">
                        <Button
                            type="button"
                            size="sm"
                            onClick={() => inputRef.current?.click()}
                            className={pinkBtn}
                        >
                            <ImagePlus className="size-4" />
                            {t('settings.about.uploadNew')}
                        </Button>
                        <span className="text-xs text-muted-foreground">
                            {t('settings.about.or')}
                        </span>
                        <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={() => setLibraryOpen(true)}
                            className="bg-background"
                        >
                            <ImageIcon className="size-4" />
                            {t('settings.about.fromUploads')}
                        </Button>
                    </div>
                </div>
            )}
            <ImageLibraryDialog
                open={libraryOpen}
                current={value}
                onOpenChange={setLibraryOpen}
                onChoose={(url) => {
                    onChooseExisting(url);
                    setLibraryOpen(false);
                }}
            />
        </div>
    );
}

/**
 * Live preview of the store's "Our story" block, in English or Khmer,
 * following the unsaved form values.
 */
function StoryPreview({
    shopName,
    story,
    file,
    stats,
    highlights,
}: {
    shopName: string;
    story: StoryForm;
    file: File | null;
    stats: AboutStat[];
    highlights: AboutHighlight[];
}) {
    const { t } = useI18n();
    const [lang, setLang] = useState<'en' | 'km'>('en');
    const objectUrl = useMemo(
        () => (file ? URL.createObjectURL(file) : null),
        [file],
    );
    useEffect(
        () => () => {
            if (objectUrl) URL.revokeObjectURL(objectUrl);
        },
        [objectUrl],
    );
    const img = objectUrl ?? getFileUrl(story.imageUrl);
    const km = lang === 'km';
    const headline =
        (km ? story.headlineKm : story.headlineEn) || story.headlineEn;
    const body = (km ? story.storyKm : story.storyEn) || story.storyEn;
    const shownStats = stats.slice(0, 4);

    return (
        <section className="overflow-hidden rounded-2xl border bg-card shadow-sm">
            <div className="flex items-center justify-between gap-2 border-b px-4 py-3">
                <span className="flex items-center gap-2 text-sm font-semibold">
                    <Eye className="size-4 text-pink-500" />
                    {t('settings.about.preview')}
                </span>
                <div className="flex rounded-full bg-muted p-0.5 text-xs font-semibold">
                    {(['en', 'km'] as const).map((l) => (
                        <button
                            key={l}
                            type="button"
                            onClick={() => setLang(l)}
                            className={cn(
                                'rounded-full px-2.5 py-1 transition-colors',
                                lang === l
                                    ? 'bg-background shadow-sm'
                                    : 'text-muted-foreground',
                            )}
                        >
                            {l === 'en' ? 'EN' : 'ខ្មែរ'}
                        </button>
                    ))}
                </div>
            </div>

            <div className="bg-linear-to-br from-pink-50 via-white to-white p-4 dark:from-pink-950/40 dark:via-card dark:to-card">
                {img ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                        src={img}
                        alt=""
                        className="aspect-[16/9] w-full rounded-xl object-cover shadow"
                    />
                ) : (
                    <div className="flex aspect-[16/9] w-full items-center justify-center rounded-xl border border-dashed text-xs text-muted-foreground">
                        {t('settings.about.previewNoImage')}
                    </div>
                )}
                <p className="mt-4 inline-flex rounded-full bg-white px-2.5 py-0.5 text-[11px] font-semibold text-pink-600 shadow-sm dark:bg-zinc-900">
                    {km ? 'រឿងរ៉ាវរបស់យើង' : 'Our story'}
                </p>
                <h4 className="mt-2 text-lg font-bold leading-snug">
                    {headline || (
                        <span className="text-muted-foreground/60">
                            {t('settings.about.headline')}…
                        </span>
                    )}
                </h4>
                <p className="mt-1.5 line-clamp-6 whitespace-pre-line text-xs leading-relaxed text-muted-foreground">
                    {body || t('settings.about.storyHint')}
                </p>
                {shownStats.length > 0 && (
                    <div
                        className={cn(
                            'mt-3 grid gap-2',
                            shownStats.length === 1
                                ? 'grid-cols-1'
                                : shownStats.length === 3
                                  ? 'grid-cols-3'
                                  : 'grid-cols-2',
                        )}
                    >
                        {shownStats.map((s) => (
                            <div
                                key={s.id}
                                className="rounded-lg bg-white/80 p-2 shadow-sm dark:bg-zinc-900/70"
                            >
                                <p className="text-sm font-extrabold text-pink-600 dark:text-pink-300">
                                    {s.value}
                                </p>
                                <p className="line-clamp-1 text-[10px] text-muted-foreground">
                                    {(km ? s.labelKm : s.labelEn) || s.labelEn}
                                </p>
                            </div>
                        ))}
                    </div>
                )}
                {highlights.length > 0 && (
                    <ul className="mt-3 space-y-1.5">
                        {highlights.slice(0, 3).map((h) => {
                            const Icon = ICONS[h.icon] ?? Star;
                            return (
                                <li
                                    key={h.id}
                                    className="flex items-center gap-2 text-xs"
                                >
                                    <Icon className="size-3.5 shrink-0 text-pink-500" />
                                    <span className="truncate font-medium">
                                        {(km ? h.titleKm : h.titleEn) ||
                                            h.titleEn}
                                    </span>
                                </li>
                            );
                        })}
                    </ul>
                )}
                <p className="mt-4 text-[10px] text-muted-foreground">
                    {shopName} · {t('settings.about.previewNote')}
                </p>
            </div>
        </section>
    );
}

/** Inline editor for one stat (opens inside the Stats card). */
function StatEditor({
    item,
    onClose,
    onSave,
}: {
    item: AboutStat | null;
    onClose: () => void;
    onSave: (stat: AboutStat) => void;
}) {
    const { t } = useI18n();
    const [value, setValue] = useState(item?.value ?? '');
    const [labelEn, setLabelEn] = useState(item?.labelEn ?? '');
    const [labelKm, setLabelKm] = useState(item?.labelKm ?? '');
    const ok = value.trim() && labelEn.trim();
    const save = () =>
        ok &&
        onSave({
            id: item?.id ?? newId(),
            value: value.trim(),
            labelEn: labelEn.trim(),
            labelKm: labelKm.trim(),
        });

    return (
        <InlinePanel
            title={
                item
                    ? t('settings.about.editStat')
                    : t('settings.about.addStat')
            }
            onCancel={onClose}
            onSave={save}
            canSave={Boolean(ok)}
        >
            <div className="grid gap-3 sm:grid-cols-[120px_1fr_1fr]">
                <Field label={t('settings.about.statValue')} hint="10K+">
                    <Input
                        autoFocus
                        value={value}
                        onChange={(e) => setValue(e.target.value)}
                        onKeyDown={(e) => e.key === 'Enter' && save()}
                        placeholder="10K+"
                        maxLength={12}
                        className={cn(
                            inputClass,
                            'text-lg font-bold text-pink-600',
                        )}
                    />
                </Field>
                <Field
                    label={`${t('settings.about.statLabel')} · EN`}
                    hint={t('settings.about.statLabelHint')}
                >
                    <Input
                        value={labelEn}
                        onChange={(e) => setLabelEn(e.target.value)}
                        onKeyDown={(e) => e.key === 'Enter' && save()}
                        placeholder="Happy customers"
                        maxLength={60}
                        className={inputClass}
                    />
                </Field>
                <Field label={`${t('settings.about.statLabel')} · KM`}>
                    <Input
                        value={labelKm}
                        onChange={(e) => setLabelKm(e.target.value)}
                        onKeyDown={(e) => e.key === 'Enter' && save()}
                        placeholder="អតិថិជនពេញចិត្ត"
                        maxLength={80}
                        className={inputClass}
                    />
                </Field>
            </div>
        </InlinePanel>
    );
}

/** Inline editor for one highlight (opens inside the Highlights card). */
function HighlightEditor({
    item,
    onClose,
    onSave,
}: {
    item: AboutHighlight | null;
    onClose: () => void;
    onSave: (hl: AboutHighlight) => void;
}) {
    const { t } = useI18n();
    const [icon, setIcon] = useState(item?.icon ?? ICON_KEYS[0]);
    const [titleEn, setTitleEn] = useState(item?.titleEn ?? '');
    const [titleKm, setTitleKm] = useState(item?.titleKm ?? '');
    const [textEn, setTextEn] = useState(item?.textEn ?? '');
    const [textKm, setTextKm] = useState(item?.textKm ?? '');
    const ok = titleEn.trim();

    return (
        <InlinePanel
            title={
                item
                    ? t('settings.about.editHighlight')
                    : t('settings.about.addHighlight')
            }
            onCancel={onClose}
            canSave={Boolean(ok)}
            onSave={() =>
                ok &&
                onSave({
                    id: item?.id ?? newId(),
                    icon,
                    titleEn: titleEn.trim(),
                    titleKm: titleKm.trim(),
                    textEn: textEn.trim(),
                    textKm: textKm.trim(),
                })
            }
        >
            <div className="space-y-3">
                <Field label={t('settings.about.icon')}>
                    <div className="flex flex-wrap gap-1.5">
                        {ICON_KEYS.map((key) => {
                            const Icon = ICONS[key];
                            return (
                                <button
                                    key={key}
                                    type="button"
                                    onClick={() => setIcon(key)}
                                    aria-pressed={icon === key}
                                    className={cn(
                                        'flex size-9 items-center justify-center rounded-lg border transition-colors',
                                        icon === key
                                            ? 'border-pink-500 bg-pink-500 text-white'
                                            : 'border-input bg-background text-muted-foreground hover:border-pink-300 hover:text-pink-600',
                                    )}
                                >
                                    <Icon className="size-4.5" />
                                </button>
                            );
                        })}
                    </div>
                </Field>
                <div className="grid gap-3 sm:grid-cols-2">
                    <Field label={`${t('settings.about.highlightTitle')} · EN`}>
                        <Input
                            autoFocus
                            value={titleEn}
                            onChange={(e) => setTitleEn(e.target.value)}
                            placeholder="Authentic brands"
                            maxLength={60}
                            className={inputClass}
                        />
                    </Field>
                    <Field label={`${t('settings.about.highlightTitle')} · KM`}>
                        <Input
                            value={titleKm}
                            onChange={(e) => setTitleKm(e.target.value)}
                            placeholder="ម៉ាកពិត"
                            maxLength={90}
                            className={inputClass}
                        />
                    </Field>
                    <Field label={`${t('settings.about.highlightText')} · EN`}>
                        <Textarea
                            value={textEn}
                            onChange={(e) => setTextEn(e.target.value)}
                            rows={2}
                            placeholder="Every item is 100% original."
                            maxLength={200}
                            className="rounded-lg shadow-none focus-visible:border-pink-500 focus-visible:ring-0"
                        />
                    </Field>
                    <Field label={`${t('settings.about.highlightText')} · KM`}>
                        <Textarea
                            value={textKm}
                            onChange={(e) => setTextKm(e.target.value)}
                            rows={2}
                            placeholder="ទំនិញទាំងអស់ពិតប្រាកដ ១០០%។"
                            maxLength={300}
                            className="rounded-lg shadow-none focus-visible:border-pink-500 focus-visible:ring-0"
                        />
                    </Field>
                </div>
            </div>
        </InlinePanel>
    );
}

/** A soft pink panel that opens inside a card for add/edit. */
function InlinePanel({
    title,
    children,
    onCancel,
    onSave,
    canSave,
}: {
    title: string;
    children: React.ReactNode;
    onCancel: () => void;
    onSave: () => void;
    canSave: boolean;
}) {
    const { t } = useI18n();
    const ref = useRef<HTMLDivElement>(null);
    useEffect(() => {
        ref.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }, []);
    return (
        <div
            ref={ref}
            className="mx-5 mt-5 rounded-xl border border-pink-200 bg-pink-50/50 p-4 dark:border-pink-900/60 dark:bg-pink-500/5"
        >
            <p className="mb-3 text-sm font-semibold">{title}</p>
            {children}
            <div className="mt-4 flex justify-end gap-2">
                <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={onCancel}
                >
                    {t('common.cancel')}
                </Button>
                <Button
                    type="button"
                    size="sm"
                    disabled={!canSave}
                    onClick={onSave}
                    className={pinkBtn}
                >
                    <Check className="size-4" />
                    {t('settings.saveChanges')}
                </Button>
            </div>
        </div>
    );
}

/** Small labelled field wrapper. */
function Field({
    label,
    hint,
    children,
}: {
    label: string;
    hint?: string;
    children: React.ReactNode;
}) {
    return (
        <div>
            <label className="mb-1 flex items-baseline justify-between gap-2 text-xs font-medium text-muted-foreground">
                {label}
                {hint && <span className="font-normal opacity-70">{hint}</span>}
            </label>
            {children}
        </div>
    );
}

/** "36+" style values, but only once a number is big enough to round. */
function statValue(n: number): string {
    return n >= 10 ? `${n}+` : String(n);
}

/**
 * Stats built from the shop's REAL numbers (products, brands, categories,
 * stores) — offered with the AI draft and in the Stats card. Never invented.
 */
function useDataStats(): Omit<AboutStat, 'id'>[] {
    const { data: products } = useProducts({ limit: 1 });
    const { data: brands } = useBrands({ limit: 1 });
    const { data: categories } = useCategories({ limit: 1 });
    const { data: branches } = useActiveBranches();
    const list: Omit<AboutStat, 'id'>[] = [];
    if (products?.total)
        list.push({
            value: statValue(products.total),
            labelEn: 'Products',
            labelKm: 'ផលិតផល',
        });
    if (brands?.total)
        list.push({
            value: statValue(brands.total),
            labelEn: 'Brands',
            labelKm: 'ម៉ាក',
        });
    if (categories?.total)
        list.push({
            value: statValue(categories.total),
            labelEn: 'Categories',
            labelKm: 'ប្រភេទ',
        });
    if (branches?.length)
        list.push({
            value: String(branches.length),
            labelEn: branches.length === 1 ? 'Store' : 'Stores',
            labelKm: 'ហាង',
        });
    return list;
}

/** Chips of real-data stats with "Add these stats". */
function StatSuggestions({
    suggestions,
    existing,
    onAdd,
}: {
    suggestions: Omit<AboutStat, 'id'>[];
    existing: AboutStat[];
    onAdd: (list: Omit<AboutStat, 'id'>[]) => void;
}) {
    const { t } = useI18n();
    // Skip ones already added (same label).
    const fresh = suggestions.filter(
        (s) =>
            !existing.some(
                (e) => e.labelEn.toLowerCase() === s.labelEn.toLowerCase(),
            ),
    );
    if (fresh.length === 0) return null;
    return (
        <div className="rounded-xl border border-dashed border-pink-200 bg-pink-50/40 p-3.5 dark:border-pink-900/60 dark:bg-pink-500/5">
            <p className="flex items-center gap-1.5 text-xs font-semibold text-muted-foreground">
                <Lightbulb className="size-3.5 text-pink-500" />
                {t('settings.about.aiStats')}
            </p>
            <div className="mt-2.5 flex flex-wrap items-center gap-2">
                {fresh.map((s) => (
                    <span
                        key={s.labelEn}
                        className="inline-flex items-baseline gap-1.5 rounded-full border bg-background px-3 py-1 text-sm"
                    >
                        <b className="text-pink-600 dark:text-pink-300">
                            {s.value}
                        </b>
                        <span className="text-muted-foreground">
                            {s.labelEn}
                        </span>
                    </span>
                ))}
                <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => onAdd(fresh)}
                    className="ml-auto"
                >
                    <Plus className="size-4" />
                    {t('settings.about.aiAddStats')}
                </Button>
            </div>
        </div>
    );
}

/**
 * "Write with AI": the owner describes the shop in their own words; AI drafts
 * the headline + story (EN & KM) into the form below and suggests highlights.
 * Categories and store locations are sent as extra facts. Stats are never
 * generated — numbers must be real.
 */
function AiAboutWriter({
    shopName,
    onDraft,
    onAddHighlights,
    statSuggestions,
}: {
    shopName: string;
    /** Real-data stat chips shown with the draft (AI never invents numbers). */
    statSuggestions: React.ReactNode;
    onDraft: (draft: AboutDraft) => void;
    onAddHighlights: (list: AboutDraft['highlights']) => void;
}) {
    const { t } = useI18n();
    const { toast } = useToast();
    const generate = useGenerateAbout();
    const { data: categories } = useCategories({ limit: 50 });
    const { data: branches } = useActiveBranches();
    const [notes, setNotes] = useState('');
    const [suggested, setSuggested] = useState<AboutDraft['highlights']>([]);
    const [drafted, setDrafted] = useState(false);

    function write() {
        generate.mutate(
            {
                shopName: shopName || 'Our shop',
                notes: notes.trim(),
                categories: categories?.data
                    ?.map((c) => c.nameEn?.trim())
                    .filter(Boolean)
                    .slice(0, 30),
                branches: branches
                    ?.map((b) =>
                        [b.branchNameEn, b.city].filter(Boolean).join(', '),
                    )
                    .slice(0, 10),
            },
            {
                onSuccess: (d) => {
                    onDraft(d);
                    setSuggested(d.highlights);
                    setDrafted(true);
                },
                onError: (error) =>
                    toast({
                        title: t('settings.about.aiFailed'),
                        description: getErrorMessage(error),
                        variant: 'destructive',
                    }),
            },
        );
    }

    return (
        <section className="overflow-hidden rounded-2xl border border-pink-200 bg-linear-to-br from-pink-50 to-white shadow-sm dark:border-pink-900/60 dark:from-pink-950/40 dark:to-card">
            <div className="space-y-3 p-4 sm:p-5">
                <div className="flex items-start gap-3">
                    <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-pink-500 text-white">
                        <Bot className="size-5" />
                    </span>
                    <div className="min-w-0">
                        <h3 className="text-sm font-semibold">
                            {t('settings.about.aiTitle')}
                        </h3>
                        <p className="text-xs leading-relaxed text-muted-foreground">
                            {t('settings.about.aiNote')}
                        </p>
                    </div>
                </div>
                <Textarea
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    rows={3}
                    maxLength={1000}
                    placeholder={t('settings.about.aiPlaceholder')}
                    className="rounded-lg bg-background shadow-none focus-visible:border-pink-500 focus-visible:ring-0"
                />
                <div className="flex flex-wrap items-center justify-between gap-3">
                    <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                        <Info className="size-3.5 shrink-0" />
                        {t('settings.about.aiStatsNote')}
                    </p>
                    <Button
                        type="button"
                        onClick={write}
                        disabled={notes.trim().length < 3 || generate.isPending}
                        className="bg-pink-500 text-white hover:bg-pink-600 dark:bg-pink-700 dark:text-pink-100 dark:hover:bg-pink-800"
                    >
                        {generate.isPending ? (
                            <Loader2 className="size-4 animate-spin" />
                        ) : (
                            <Bot className="size-4" />
                        )}
                        {generate.isPending
                            ? t('settings.about.aiWorking')
                            : t('settings.about.aiButton')}
                    </Button>
                </div>
            </div>

            {drafted && (
                <div className="border-t border-pink-100 bg-white/60 px-4 pt-4 sm:px-5 dark:border-pink-900/40 dark:bg-transparent">
                    {statSuggestions}
                </div>
            )}
            {suggested.length > 0 && (
                <div className="bg-white/60 p-4 sm:p-5 dark:bg-transparent">
                    <p className="mb-2.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                        {t('settings.about.aiHighlights')}
                    </p>
                    <div className="grid gap-2 sm:grid-cols-3">
                        {suggested.map((h, i) => {
                            const Icon = ICONS[h.icon] ?? Star;
                            return (
                                <div
                                    key={i}
                                    className="rounded-xl border bg-card p-3"
                                >
                                    <Icon className="size-5 text-pink-500" />
                                    <p className="mt-1.5 text-sm font-semibold">
                                        {h.titleEn}
                                    </p>
                                    <p className="text-xs text-muted-foreground">
                                        {h.textEn}
                                    </p>
                                    <p className="mt-1 text-xs text-muted-foreground">
                                        {h.titleKm} — {h.textKm}
                                    </p>
                                </div>
                            );
                        })}
                    </div>
                    <div className="mt-3 flex justify-end">
                        <Button
                            type="button"
                            variant="outline"
                            onClick={() => {
                                onAddHighlights(suggested);
                                setSuggested([]);
                            }}
                        >
                            <Plus className="size-4" />
                            {t('settings.about.aiAddHighlights')}
                        </Button>
                    </div>
                </div>
            )}
        </section>
    );
}

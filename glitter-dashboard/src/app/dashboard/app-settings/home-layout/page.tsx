'use client';

import { useQueryClient } from '@tanstack/react-query';
import {
    Bot,
    Check,
    ExternalLink,
    Loader2,
    Monitor,
    RotateCcw,
    Smartphone,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { LoadingScreen } from '@/components/feedback/loading-screen';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import type { HeroDraft, HeroTone } from '@/features/ai/ai-api';
import { useGenerateHero } from '@/features/ai/use-ai';
import { useCategories } from '@/features/categories/use-categories';
import {
    BilingualField,
    SettingsCard,
    SettingsPageHeader,
    TextField,
} from '@/features/settings/components/settings-shared';
import { STORE_URL } from '@/features/settings/components/store-phone-preview';
import {
    StoreFramePreview,
    type PreviewDevice,
} from '@/features/settings/components/store-frame-preview';
import {
    HOME_TEMPLATES,
    type HomeTemplateId,
    type StoreConfig,
} from '@/features/settings/store-config';
import {
    useSaveStoreConfig,
    useStoreConfig,
} from '@/features/settings/use-settings';
import { getErrorMessage } from '@/lib/api-client';
import { useI18n } from '@/lib/i18n';
import { useIsAdmin } from '@/lib/permissions';
import { cn } from '@/lib/utils';
import { useToast } from '@/hooks/use-toast';

const CONFIG_KEY = ['app-settings', 'store-config'] as const;

type HeroForm = Pick<
    StoreConfig,
    | 'heroTitleEn'
    | 'heroTitleKm'
    | 'heroSubtitleEn'
    | 'heroSubtitleKm'
    | 'heroCtaEn'
    | 'heroCtaKm'
    | 'heroCtaHref'
>;

/** What the store shows when a field is left empty (same text). */
const HERO_DEFAULTS: HeroForm = {
    heroTitleEn: 'Style that shines, every day',
    heroTitleKm: 'រចនាប័ទ្មដែលភ្លឺស្វាង រៀងរាល់ថ្ងៃ',
    heroSubtitleEn:
        'Bags, shoes, jewellery and fashion from the brands you love — order online or visit us in store.',
    heroSubtitleKm:
        'កាបូប ស្បែកជើង គ្រឿងអលង្ការ និងសម្លៀកបំពាក់ពីម៉ាកដែលអ្នកស្រលាញ់ — បញ្ជាទិញតាមអនឡាញ ឬមកហាងផ្ទាល់។',
    heroCtaEn: 'Shop now',
    heroCtaKm: 'ទិញឥឡូវនេះ',
    heroCtaHref: '/products',
};

/** Layouts that show the headline text (Minimal has no button). */
const HERO_LAYOUTS: Partial<Record<HomeTemplateId, { button: boolean }>> = {
    editorial: { button: true },
    minimal: { button: false },
};

const TONES: HeroTone[] = ['friendly', 'elegant', 'bold', 'playful'];

/** Saved text, with the default filled in wherever it's empty. */
function heroFrom(c: StoreConfig): HeroForm {
    const keys = Object.keys(HERO_DEFAULTS) as (keyof HeroForm)[];
    return Object.fromEntries(
        keys.map((k) => [k, c[k]?.trim() ? c[k] : HERO_DEFAULTS[k]]),
    ) as HeroForm;
}

/**
 * Settings → Home layout. Pick one of the storefront home templates, try each
 * in a live preview of the real store, and edit the headline text that the
 * Editorial and Minimal layouts show.
 */
export default function HomeLayoutSettingsPage() {
    const { t } = useI18n();
    const { toast } = useToast();
    const queryClient = useQueryClient();
    const { data, isLoading } = useStoreConfig();
    const save = useSaveStoreConfig();

    const [previewing, setPreviewing] = useState<HomeTemplateId | null>(null);
    const [device, setDevice] = useState<'desktop' | 'phone'>('desktop');
    const [hero, setHero] = useState<HeroForm | null>(null);
    const [savingHero, setSavingHero] = useState(false);

    if (isLoading || !data) return <LoadingScreen variant="page" />;

    const current = data.config.homeTemplate;
    const shown = previewing ?? current;
    const heroForm = hero ?? heroFrom(data.config);
    const heroDirty =
        hero !== null &&
        JSON.stringify(hero) !== JSON.stringify(heroFrom(data.config));
    const heroLayout = HERO_LAYOUTS[shown];
    const isDefault =
        JSON.stringify(heroForm) === JSON.stringify(HERO_DEFAULTS);

    function persist(
        patch: Partial<StoreConfig>,
        onSuccess: () => void,
        onSettled?: () => void,
    ) {
        if (!data) return;
        const nextConfig = { ...data.config, ...patch };
        queryClient.setQueryData(CONFIG_KEY, { ...data, config: nextConfig });
        save.mutate(
            { config: nextConfig, settingId: data.settingId },
            {
                onSuccess,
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
                onSettled,
            },
        );
    }

    function applyLayout(id: HomeTemplateId) {
        persist({ homeTemplate: id }, () => {
            setPreviewing(null);
            toast({
                title: t('settings.layout.applied'),
                description: t('settings.layout.appliedDesc'),
            });
        });
    }

    function saveHero() {
        if (!hero) return;
        setSavingHero(true);
        persist(
            hero,
            () => {
                setHero(null);
                toast({ title: t('settings.layout.saved') });
            },
            () => setSavingHero(false),
        );
    }

    const setH = (patch: Partial<HeroForm>) =>
        setHero({ ...heroForm, ...patch });

    return (
        <div className="space-y-6">
            <SettingsPageHeader
                title={t('settings.layout.title')}
                description={t('settings.layout.subtitle')}
            />

            <div className="grid gap-6 xl:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
                {/* Template cards */}
                <div className="grid content-start gap-3 sm:grid-cols-2 xl:grid-cols-1 2xl:grid-cols-2">
                    {HOME_TEMPLATES.map((id) => {
                        const live = id === current;
                        const active = id === shown;
                        return (
                            <button
                                key={id}
                                type="button"
                                onClick={() =>
                                    setPreviewing(id === current ? null : id)
                                }
                                aria-pressed={active}
                                className={cn(
                                    'group flex gap-3 rounded-xl border bg-card p-3 text-left transition-all hover:border-pink-300 hover:shadow-sm',
                                    active &&
                                        'border-pink-400 ring-2 ring-pink-100 dark:ring-pink-900/50',
                                )}
                            >
                                <LayoutThumb id={id} />
                                <div className="min-w-0 flex-1">
                                    <div className="flex items-center gap-2">
                                        <p className="font-semibold">
                                            {t(`settings.layout.${id}.name`)}
                                        </p>
                                        {live && (
                                            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300">
                                                <Check className="size-3" />
                                                {t('settings.layout.inUse')}
                                            </span>
                                        )}
                                    </div>
                                    <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-muted-foreground">
                                        {t(`settings.layout.${id}.desc`)}
                                    </p>
                                    <p className="mt-1.5 text-[11px] text-muted-foreground">
                                        <span className="font-medium text-foreground/80">
                                            {t('settings.layout.bestFor')}:
                                        </span>{' '}
                                        {t(`settings.layout.${id}.best`)}
                                    </p>
                                </div>
                            </button>
                        );
                    })}
                </div>

                {/* Live preview */}
                <div className="xl:sticky xl:top-20 xl:self-start">
                    <div className="overflow-hidden rounded-xl border bg-card">
                        <div className="flex flex-wrap items-center justify-between gap-2 border-b px-4 py-3">
                            <div className="min-w-0">
                                <h3 className="text-sm font-semibold">
                                    {t('settings.layout.preview')} -{' '}
                                    {t(`settings.layout.${shown}.name`)}
                                </h3>
                            </div>
                            <div className="flex items-center gap-2">
                                <div className="flex rounded-lg border bg-muted/40 p-0.5">
                                    {(
                                        [
                                            ['desktop', Monitor],
                                            ['phone', Smartphone],
                                        ] as const
                                    ).map(([d, Icon]) => (
                                        <button
                                            key={d}
                                            type="button"
                                            onClick={() => setDevice(d)}
                                            aria-pressed={device === d}
                                            className={cn(
                                                'inline-flex h-7 items-center gap-1.5 rounded-md px-2.5 text-xs font-medium transition',
                                                device === d
                                                    ? 'bg-background text-foreground shadow-sm'
                                                    : 'text-muted-foreground hover:text-foreground',
                                            )}
                                        >
                                            <Icon className="size-3.5" />
                                            {t(`settings.layout.${d}`)}
                                        </button>
                                    ))}
                                </div>
                                <a
                                    href={`${STORE_URL}/?template=${shown}`}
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

                        <StorePreview
                            template={shown}
                            device={device}
                            hero={heroLayout ? heroForm : null}
                        />

                        <div className="flex flex-wrap items-center justify-between gap-3 border-t px-4 py-3">
                            <p className="text-xs text-muted-foreground">
                                {shown === current
                                    ? t('settings.layout.using')
                                    : t('settings.layout.previewNote')}
                            </p>
                            {shown !== current && (
                                <Button
                                    onClick={() => applyLayout(shown)}
                                    disabled={save.isPending}
                                    className="bg-pink-500 text-white hover:bg-pink-600 dark:bg-pink-700 dark:text-pink-100 dark:hover:bg-pink-800"
                                >
                                    {save.isPending ? (
                                        <Loader2 className="size-4 animate-spin" />
                                    ) : (
                                        <Check className="size-4" />
                                    )}
                                    {t('settings.layout.use')}
                                </Button>
                            )}
                        </div>
                    </div>
                </div>
            </div>

            {/* Headline text — only for layouts that show it */}
            {heroLayout && (
                <SettingsCard
                    title={`${t('settings.layout.heroTitle')} - ${t(
                        `settings.layout.${shown}.name`,
                    )}`}
                >
                    <p className="-mt-1 text-sm text-muted-foreground">
                        {t(
                            shown === 'minimal'
                                ? 'settings.layout.heroHintMinimal'
                                : 'settings.layout.heroHintEditorial',
                        )}
                    </p>
                    <AiHeroWriter
                        shopName={
                            data.config.brandNameEn || data.config.brandNameKm
                        }
                        layout={shown === 'minimal' ? 'minimal' : 'editorial'}
                        onDraft={(d) =>
                            setH({
                                heroTitleEn: d.titleEn,
                                heroTitleKm: d.titleKm || heroForm.heroTitleKm,
                                heroSubtitleEn: d.subtitleEn,
                                heroSubtitleKm:
                                    d.subtitleKm || heroForm.heroSubtitleKm,
                                ...(heroLayout.button
                                    ? {
                                          heroCtaEn:
                                              d.ctaEn || heroForm.heroCtaEn,
                                          heroCtaKm:
                                              d.ctaKm || heroForm.heroCtaKm,
                                      }
                                    : {}),
                            })
                        }
                    />
                    <BilingualField
                        label={t('settings.layout.heroHeadline')}
                        en={heroForm.heroTitleEn}
                        km={heroForm.heroTitleKm}
                        onEn={(v) => setH({ heroTitleEn: v })}
                        onKm={(v) => setH({ heroTitleKm: v })}
                        maxLength={80}
                    />
                    <BilingualField
                        label={t('settings.layout.heroSubtitle')}
                        en={heroForm.heroSubtitleEn}
                        km={heroForm.heroSubtitleKm}
                        onEn={(v) => setH({ heroSubtitleEn: v })}
                        onKm={(v) => setH({ heroSubtitleKm: v })}
                        maxLength={200}
                        textarea
                    />
                    {heroLayout.button && (
                        <>
                            <BilingualField
                                label={t('settings.layout.heroButton')}
                                en={heroForm.heroCtaEn}
                                km={heroForm.heroCtaKm}
                                onEn={(v) => setH({ heroCtaEn: v })}
                                onKm={(v) => setH({ heroCtaKm: v })}
                                maxLength={30}
                            />
                            <TextField
                                label={t('settings.layout.heroLink')}
                                value={heroForm.heroCtaHref}
                                onChange={(v) => setH({ heroCtaHref: v })}
                                placeholder="/products"
                            />
                        </>
                    )}
                    <div className="flex flex-wrap items-center justify-between gap-2 border-t pt-4">
                        <div className="flex flex-wrap items-center gap-3">
                            {!isDefault && (
                                <button
                                    type="button"
                                    onClick={() => setHero(HERO_DEFAULTS)}
                                    disabled={savingHero}
                                    className="inline-flex items-center gap-1.5 text-sm text-muted-foreground transition hover:text-foreground"
                                >
                                    <RotateCcw className="size-3.5" />
                                    {t('settings.layout.reset')}
                                </button>
                            )}
                            {heroDirty && (
                                <span className="text-xs text-amber-600 dark:text-amber-400">
                                    {t('settings.layout.unsaved')}
                                </span>
                            )}
                        </div>
                        <div className="flex gap-2">
                            {heroDirty && (
                                <Button
                                    variant="ghost"
                                    onClick={() => setHero(null)}
                                    disabled={savingHero}
                                >
                                    {t('common.cancel')}
                                </Button>
                            )}
                            <Button
                                onClick={saveHero}
                                disabled={!heroDirty || savingHero}
                                className="bg-pink-500 text-white hover:bg-pink-600 dark:bg-pink-700 dark:text-pink-100 dark:hover:bg-pink-800"
                            >
                                {savingHero && (
                                    <Loader2 className="size-4 animate-spin" />
                                )}
                                {t('settings.layout.save')}
                            </Button>
                        </div>
                    </div>
                </SettingsCard>
            )}
        </div>
    );
}

/* ───────────────────────────── Live preview ───────────────────────────── */

/** The real store home, rendered with `?template=` (nothing is saved). */
function StorePreview({
    template,
    device,
    hero,
}: {
    template: HomeTemplateId;
    device: PreviewDevice;
    /** Unsaved headline text, pushed into the preview as it changes. */
    hero: HeroForm | null;
}) {
    const frameRef = useRef<HTMLIFrameElement>(null);
    const heroJson = hero ? JSON.stringify(hero) : '';

    // Send the draft text now, on every change, and whenever the store page
    // says it's ready (it may load after our first message).
    useEffect(() => {
        if (!heroJson) return;
        const post = () =>
            frameRef.current?.contentWindow?.postMessage(
                { type: 'glitter-hero-preview', hero: JSON.parse(heroJson) },
                STORE_URL,
            );
        post();
        function onMessage(e: MessageEvent) {
            if (
                e.origin === STORE_URL &&
                (e.data as { type?: string })?.type === 'glitter-hero-ready'
            )
                post();
        }
        window.addEventListener('message', onMessage);
        return () => window.removeEventListener('message', onMessage);
    }, [heroJson]);

    return (
        <StoreFramePreview
            path={`/?template=${template}`}
            device={device}
            frameRef={frameRef}
        />
    );
}

/* ───────────────────────────── AI writer ───────────────────────────── */

/**
 * Writes the headline text with AI from the shop name, its categories, a
 * chosen style and an optional note. Fills the boxes (and the live preview);
 * the owner still reviews and presses Save. Admin only (like the API).
 */
function AiHeroWriter({
    shopName,
    layout,
    onDraft,
}: {
    shopName: string;
    layout: 'editorial' | 'minimal';
    onDraft: (d: HeroDraft) => void;
}) {
    const { t } = useI18n();
    const { toast } = useToast();
    const isAdmin = useIsAdmin();
    const generate = useGenerateHero();
    const { data: categories } = useCategories({ limit: 50 });
    const [tone, setTone] = useState<HeroTone>('friendly');
    const [notes, setNotes] = useState('');
    const [filled, setFilled] = useState(false);

    if (!isAdmin) return null;

    function write() {
        generate.mutate(
            {
                shopName: shopName || 'Our shop',
                layout,
                tone,
                notes: notes.trim() || undefined,
                categories: categories?.data
                    ?.map((c) => c.nameEn?.trim())
                    .filter(Boolean)
                    .slice(0, 30),
            },
            {
                onSuccess: (d) => {
                    onDraft(d);
                    setFilled(true);
                },
                onError: (error) =>
                    toast({
                        title: t('settings.layout.aiFailed'),
                        description: getErrorMessage(error),
                        variant: 'destructive',
                    }),
            },
        );
    }

    return (
        <section className="space-y-3 rounded-xl border border-pink-200 bg-linear-to-br from-pink-50 to-white p-4 dark:border-pink-900/60 dark:from-pink-950/40 dark:to-card">
            <div className="flex items-start gap-3">
                <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-pink-500 text-white">
                    <Bot className="size-5" />
                </span>
                <div className="min-w-0">
                    <h3 className="text-sm font-semibold">
                        {t('settings.layout.aiTitle')}
                    </h3>
                    <p className="text-xs leading-relaxed text-muted-foreground">
                        {t('settings.layout.aiNote')}
                    </p>
                </div>
            </div>
            <div className="flex flex-wrap gap-1.5">
                {TONES.map((k) => (
                    <button
                        key={k}
                        type="button"
                        onClick={() => setTone(k)}
                        aria-pressed={tone === k}
                        className={cn(
                            'h-8 rounded-full border px-3.5 text-sm font-medium transition',
                            tone === k
                                ? 'border-pink-500 bg-pink-500 text-white dark:border-pink-600 dark:bg-pink-600'
                                : 'bg-background text-muted-foreground hover:border-pink-300 hover:text-foreground',
                        )}
                    >
                        {t(`settings.layout.tone.${k}`)}
                    </button>
                ))}
            </div>
            <div className="flex flex-col gap-2 sm:flex-row">
                <Input
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    maxLength={500}
                    placeholder={t('settings.layout.aiNotes')}
                    className="h-10 rounded-lg bg-background shadow-none focus-visible:border-pink-500 focus-visible:ring-0"
                />
                <Button
                    type="button"
                    onClick={write}
                    disabled={generate.isPending}
                    className="h-10 shrink-0 bg-pink-500 text-white hover:bg-pink-600 dark:bg-pink-700 dark:text-pink-100 dark:hover:bg-pink-800"
                >
                    {generate.isPending ? (
                        <Loader2 className="size-4 animate-spin" />
                    ) : (
                        <Bot className="size-4" />
                    )}
                    {generate.isPending
                        ? t('settings.layout.aiWorking')
                        : filled
                          ? t('settings.layout.aiAgain')
                          : t('settings.layout.aiWrite')}
                </Button>
            </div>
            {filled && !generate.isPending && (
                <p className="flex items-center gap-1.5 text-xs font-medium text-emerald-700 dark:text-emerald-400">
                    <Check className="size-3.5" />
                    {t('settings.layout.aiFilled')}
                </p>
            )}
        </section>
    );
}

/* ───────────────────────────── Thumbnails ───────────────────────────── */

const bar = 'rounded-[2px] bg-muted-foreground/20';
const pink = 'rounded-[2px] bg-pink-400/80';

/** A tiny sketch of each layout, so the cards are easy to tell apart. */
function LayoutThumb({ id }: { id: HomeTemplateId }) {
    return (
        <div className="flex h-[76px] w-[104px] shrink-0 flex-col gap-1 overflow-hidden rounded-lg border bg-background p-1.5">
            <div className="flex items-center gap-1">
                <span className="size-1.5 rounded-full bg-pink-400" />
                <span className={cn(bar, 'h-1 w-8')} />
            </div>
            {id === 'classic' && (
                <>
                    <span className="h-6 rounded-[3px] bg-pink-200 dark:bg-pink-500/30" />
                    <ProductRow />
                    <ProductRow />
                </>
            )}
            {id === 'showcase' && (
                <>
                    <div className="grid h-7 grid-cols-3 gap-0.5">
                        <span className="col-span-2 rounded-[3px] bg-pink-200 dark:bg-pink-500/30" />
                        <div className="grid gap-0.5">
                            <span className={pink} />
                            <span className={bar} />
                        </div>
                    </div>
                    <div className="grid h-3 grid-cols-4 gap-0.5">
                        {[0, 1, 2, 3].map((i) => (
                            <span key={i} className={bar} />
                        ))}
                    </div>
                    <div className="grid flex-1 grid-cols-2 gap-0.5">
                        <span className="rounded-[3px] bg-pink-100 dark:bg-pink-500/20" />
                        <div className="flex flex-col justify-center gap-0.5">
                            <span className={cn(bar, 'h-1 w-full')} />
                            <span className={cn(bar, 'h-1 w-3/4')} />
                        </div>
                    </div>
                </>
            )}
            {id === 'editorial' && (
                <>
                    <div className="grid h-9 grid-cols-2 gap-1">
                        <div className="flex flex-col justify-center gap-0.5">
                            <span className="h-1.5 w-full rounded-[2px] bg-foreground/60" />
                            <span className="h-1.5 w-3/4 rounded-[2px] bg-foreground/60" />
                            <span className={cn(bar, 'mt-0.5 h-1 w-full')} />
                            <span className="mt-0.5 h-1.5 w-5 rounded-full bg-pink-400" />
                        </div>
                        <div className="grid grid-cols-3 grid-rows-2 gap-0.5">
                            <span className="col-span-2 row-span-2 rounded-[3px] bg-pink-200 dark:bg-pink-500/30" />
                            <span className={bar} />
                            <span className={bar} />
                        </div>
                    </div>
                    <ProductRow />
                    <span className="flex-1 rounded-[3px] bg-muted" />
                </>
            )}
            {id === 'minimal' && (
                <>
                    <div className="flex flex-col items-center gap-0.5 py-0.5">
                        <span className="h-1.5 w-12 rounded-[2px] bg-foreground/60" />
                        <span className={cn(bar, 'h-1 w-16')} />
                        <span className="mt-0.5 flex h-2.5 w-16 items-center justify-end rounded-full border px-0.5">
                            <span className="h-1.5 w-3 rounded-full bg-pink-400" />
                        </span>
                        <div className="mt-0.5 flex gap-0.5">
                            {[0, 1, 2].map((i) => (
                                <span
                                    key={i}
                                    className="h-1.5 w-3 rounded-full border"
                                />
                            ))}
                        </div>
                    </div>
                    <ProductRow />
                </>
            )}
            {id === 'deals' && (
                <>
                    <span className="h-5 rounded-[3px] bg-linear-to-r from-pink-500 to-rose-400" />
                    <span className="h-2.5 rounded-[3px] border border-dashed border-pink-300" />
                    <ProductRow tag />
                    <ProductRow />
                </>
            )}
        </div>
    );
}

function ProductRow({ tag = false }: { tag?: boolean }) {
    return (
        <div className="grid h-3.5 shrink-0 grid-cols-4 gap-0.5">
            {[0, 1, 2, 3].map((i) => (
                <span key={i} className={cn(bar, 'relative')}>
                    {tag && (
                        <span className="absolute left-0.5 top-0.5 h-1 w-1.5 rounded-[1px] bg-pink-500" />
                    )}
                </span>
            ))}
        </div>
    );
}

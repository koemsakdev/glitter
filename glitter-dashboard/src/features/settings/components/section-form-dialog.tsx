'use client';

import {
    Check,
    FolderOpen,
    House,
    LayoutGrid,
    Minus,
    PackagePlus,
    Plus,
    Save,
    ShoppingBag,
    TrendingUp,
    type LucideIcon,
} from 'lucide-react';
import { useState } from 'react';
import { ResponsiveModal } from '@/components/responsive-modal';
import { Button } from '@/components/ui/button';
import { SafeImg } from '@/components/ui/safe-image';
import { BilingualField } from '@/features/settings/components/settings-shared';
import { useCategories } from '@/features/categories/use-categories';
import type {
    HomeSection,
    HomeSectionType,
    SectionPage,
} from '@/features/settings/store-config';
import { getFileUrl } from '@/lib/file-url';
import { useI18n, type TranslationKey } from '@/lib/i18n';
import { cn } from '@/lib/utils';
import { useToast } from '@/hooks/use-toast';

function newId(): string {
    return typeof crypto !== 'undefined' && crypto.randomUUID
        ? crypto.randomUUID()
        : String(Date.now());
}

const TYPES: {
    id: HomeSectionType;
    label: TranslationKey;
    desc: TranslationKey;
    icon: LucideIcon;
    /** Title filled in for the owner (until they type their own). */
    title?: { en: string; km: string };
}[] = [
    {
        id: 'new-arrivals',
        label: 'settings.sections.typeNewArrivals',
        desc: 'settings.sections.typeNewArrivalsDesc',
        icon: PackagePlus,
        title: { en: 'New arrivals', km: 'ទំនិញថ្មី' },
    },
    {
        id: 'best-selling',
        label: 'settings.sections.typeBestSelling',
        desc: 'settings.sections.typeBestSellingDesc',
        icon: TrendingUp,
        title: { en: 'Best sellers', km: 'លក់ដាច់បំផុត' },
    },
    {
        id: 'categories',
        label: 'settings.sections.typeCategories',
        desc: 'settings.sections.typeCategoriesDesc',
        icon: LayoutGrid,
        title: { en: 'Shop by category', km: 'ទិញតាមប្រភេទ' },
    },
    {
        id: 'category-products',
        label: 'settings.sections.typeCategoryProducts',
        desc: 'settings.sections.typeCategoryProductsDesc',
        icon: FolderOpen,
    },
];

const PAGES: { id: SectionPage; label: TranslationKey; icon: LucideIcon }[] = [
    { id: 'home', label: 'settings.sections.pageHome', icon: House },
    {
        id: 'products',
        label: 'settings.sections.pageProducts',
        icon: ShoppingBag,
    },
];

const QUICK_COUNTS = [4, 8, 12, 16];
const MIN_COUNT = 1;
const MAX_COUNT = 24;

interface SectionFormDialogProps {
    open: boolean;
    section?: HomeSection | null;
    onOpenChange: (open: boolean) => void;
    onSave: (section: HomeSection) => void;
    /** Page a new section starts on (the tab the owner is looking at). */
    defaultPage?: SectionPage;
}

export function SectionFormDialog({
    open,
    section,
    onOpenChange,
    onSave,
    defaultPage = 'home',
}: SectionFormDialogProps) {
    const { t, language } = useI18n();
    const { toast } = useToast();
    const isEdit = Boolean(section);

    const [page, setPage] = useState<SectionPage>(section?.page ?? defaultPage);
    const [type, setType] = useState<HomeSectionType>(
        section?.type ?? 'new-arrivals',
    );
    const [titleEn, setTitleEn] = useState(
        section?.titleEn ?? TYPES[0].title!.en,
    );
    const [titleKm, setTitleKm] = useState(
        section?.titleKm ?? TYPES[0].title!.km,
    );
    // Once the owner writes their own title we stop filling it in.
    const [titleTouched, setTitleTouched] = useState(isEdit);
    const [categoryId, setCategoryId] = useState(section?.categoryId ?? '');
    const [limit, setLimit] = useState(section?.limit ?? 8);

    const { data: categoryData } = useCategories({ limit: 100 });
    const categories = categoryData?.data ?? [];

    const showCategory = type === 'category-products';
    const showLimit = type !== 'categories';

    function suggestTitle(nextType: HomeSectionType, nextCategory: string) {
        if (titleTouched) return;
        const preset = TYPES.find((x) => x.id === nextType)?.title;
        const cat = categories.find((c) => c.id === nextCategory);
        const next =
            preset ?? (cat ? { en: cat.nameEn, km: cat.nameKm } : null);
        setTitleEn(next?.en ?? '');
        setTitleKm(next?.km ?? '');
    }

    function chooseType(next: HomeSectionType) {
        setType(next);
        suggestTitle(next, categoryId);
    }

    function chooseCategory(id: string) {
        setCategoryId(id);
        suggestTitle(type, id);
    }

    const clampCount = (n: number) =>
        Math.min(MAX_COUNT, Math.max(MIN_COUNT, n));

    function handleSave() {
        if (showCategory && !categoryId) {
            toast({
                title: t('settings.sections.categoryRequired'),
                variant: 'destructive',
            });
            return;
        }
        if (!titleEn.trim() && !titleKm.trim()) {
            toast({
                title: t('settings.sections.titleRequired'),
                variant: 'destructive',
            });
            return;
        }
        onSave({
            id: section?.id ?? newId(),
            page,
            type,
            titleEn: titleEn.trim(),
            titleKm: titleKm.trim(),
            enabled: section?.enabled ?? true,
            categoryId: showCategory ? categoryId : undefined,
            limit: showLimit ? limit : undefined,
        });
    }

    const label = 'text-sm font-medium';

    return (
        <ResponsiveModal
            open={open}
            onOpenChange={onOpenChange}
            className="overflow-hidden sm:max-w-2xl"
        >
            <div className="flex min-h-0 flex-col min-[1027px]:max-h-[85vh]">
                {/* Header: always visible */}
                <div className="sticky top-0 z-10 flex shrink-0 flex-wrap items-center justify-between gap-3 border-b bg-popover px-6 pb-4 pt-6 pr-14 min-[1027px]:z-auto">
                    <h2 className="text-xl font-bold tracking-tight">
                        {isEdit
                            ? t('settings.sections.editTitle')
                            : t('settings.sections.add')}
                    </h2>
                    {/* Where: home or products page */}
                    <div
                        className="inline-flex rounded-lg border bg-muted/40 p-0.5"
                        role="radiogroup"
                        aria-label={t('settings.sections.where')}
                    >
                        {PAGES.map((p) => {
                            const Icon = p.icon;
                            const on = page === p.id;
                            return (
                                <button
                                    key={p.id}
                                    type="button"
                                    role="radio"
                                    aria-checked={on}
                                    onClick={() => setPage(p.id)}
                                    className={cn(
                                        'inline-flex h-8 items-center gap-1.5 rounded-md px-3 text-sm font-medium transition',
                                        on
                                            ? 'bg-background text-foreground shadow-sm'
                                            : 'text-muted-foreground hover:text-foreground',
                                    )}
                                >
                                    <Icon className="size-3.5" />
                                    {t(p.label)}
                                </button>
                            );
                        })}
                    </div>
                </div>

                {/* Body: the only part that scrolls */}
                <div className="min-h-0 flex-1 space-y-6 overflow-y-auto px-6 py-5">
                    {/* What: kind of section */}
                    <div className="space-y-2">
                        <p className={label}>{t('settings.sections.what')}</p>
                        <div
                            className="grid gap-2.5 sm:grid-cols-2"
                            role="radiogroup"
                        >
                            {TYPES.map((ty) => {
                                const Icon = ty.icon;
                                const on = type === ty.id;
                                return (
                                    <button
                                        key={ty.id}
                                        type="button"
                                        role="radio"
                                        aria-checked={on}
                                        onClick={() => chooseType(ty.id)}
                                        className={cn(
                                            'relative flex items-start gap-3 rounded-xl border p-3 text-left transition',
                                            on
                                                ? 'border-pink-400 bg-pink-50/60 ring-1 ring-pink-400/40 dark:border-pink-700 dark:bg-pink-500/10'
                                                : 'hover:border-pink-200 hover:bg-muted/40 dark:hover:border-pink-900',
                                        )}
                                    >
                                        <span
                                            className={cn(
                                                'flex size-10 shrink-0 items-center justify-center rounded-lg transition',
                                                on
                                                    ? 'bg-pink-500 text-white dark:bg-pink-600'
                                                    : 'bg-muted text-muted-foreground',
                                            )}
                                        >
                                            <Icon className="size-5" />
                                        </span>
                                        <span className="min-w-0 pr-5">
                                            <span className="block text-sm font-semibold">
                                                {t(ty.label)}
                                            </span>
                                            <span className="mt-0.5 block text-xs text-muted-foreground">
                                                {t(ty.desc)}
                                            </span>
                                        </span>
                                        {on && (
                                            <span className="absolute right-2.5 top-2.5 flex size-5 items-center justify-center rounded-full bg-pink-500 text-white dark:bg-pink-600">
                                                <Check className="size-3" />
                                            </span>
                                        )}
                                    </button>
                                );
                            })}
                        </div>
                    </div>

                    {/* Which category (for "products from a category") */}
                    {showCategory && (
                        <div className="space-y-2">
                            <p className={label}>
                                {t('settings.sections.pickCategory')}
                            </p>
                            {categories.length === 0 ? (
                                <p className="rounded-lg border border-dashed p-3 text-xs text-muted-foreground">
                                    {t('settings.sections.noCategories')}
                                </p>
                            ) : (
                                <div className="grid max-h-52 grid-cols-2 gap-2 overflow-y-auto p-0.5 sm:grid-cols-3">
                                    {categories.map((c) => {
                                        const on = categoryId === c.id;
                                        const icon = getFileUrl(c.iconUrl);
                                        const name =
                                            language === 'km'
                                                ? c.nameKm || c.nameEn
                                                : c.nameEn || c.nameKm;
                                        return (
                                            <button
                                                key={c.id}
                                                type="button"
                                                onClick={() =>
                                                    chooseCategory(c.id)
                                                }
                                                aria-pressed={on}
                                                className={cn(
                                                    'flex items-center gap-2 rounded-lg border p-2 text-left text-sm transition',
                                                    on
                                                        ? 'border-pink-400 bg-pink-50/60 font-medium ring-1 ring-pink-400/40 dark:border-pink-700 dark:bg-pink-500/10'
                                                        : 'hover:bg-muted/50',
                                                )}
                                            >
                                                <span className="flex size-8 shrink-0 items-center justify-center overflow-hidden rounded-md bg-muted">
                                                    {icon ? (
                                                        <SafeImg
                                                            src={icon}
                                                            alt=""
                                                            className="size-full object-cover"
                                                        />
                                                    ) : (
                                                        <FolderOpen className="size-4 text-muted-foreground" />
                                                    )}
                                                </span>
                                                <span className="min-w-0 flex-1 truncate">
                                                    {name}
                                                </span>
                                                {on && (
                                                    <Check className="size-4 shrink-0 text-pink-600 dark:text-pink-300" />
                                                )}
                                            </button>
                                        );
                                    })}
                                </div>
                            )}
                        </div>
                    )}

                    {/* Title */}
                    <div className="space-y-1">
                        <BilingualField
                            label={t('settings.home.heroTitle')}
                            en={titleEn}
                            km={titleKm}
                            onEn={(v) => {
                                setTitleTouched(true);
                                setTitleEn(v);
                            }}
                            onKm={(v) => {
                                setTitleTouched(true);
                                setTitleKm(v);
                            }}
                        />
                        {!titleTouched && (titleEn || titleKm) && (
                            <p className="text-xs text-muted-foreground">
                                {t('settings.sections.titleHint')}
                            </p>
                        )}
                    </div>

                    {/* How many products */}
                    {showLimit && (
                        <div className="space-y-2">
                            <p className={label}>
                                {t('settings.sections.howMany')}
                            </p>
                            <div className="flex flex-wrap items-center gap-3">
                                <div className="inline-flex items-center rounded-lg border">
                                    <button
                                        type="button"
                                        onClick={() =>
                                            setLimit((n) => clampCount(n - 1))
                                        }
                                        disabled={limit <= MIN_COUNT}
                                        aria-label={t('settings.sections.less')}
                                        className="flex size-10 items-center justify-center text-muted-foreground transition hover:text-foreground disabled:opacity-30"
                                    >
                                        <Minus className="size-4" />
                                    </button>
                                    <input
                                        type="number"
                                        inputMode="numeric"
                                        min={MIN_COUNT}
                                        max={MAX_COUNT}
                                        value={limit}
                                        onChange={(e) =>
                                            setLimit(
                                                clampCount(
                                                    Number(e.target.value) ||
                                                        MIN_COUNT,
                                                ),
                                            )
                                        }
                                        aria-label={t(
                                            'settings.sections.limit',
                                        )}
                                        className="h-10 w-12 border-x bg-transparent text-center text-sm font-semibold tabular-nums outline-none [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
                                    />
                                    <button
                                        type="button"
                                        onClick={() =>
                                            setLimit((n) => clampCount(n + 1))
                                        }
                                        disabled={limit >= MAX_COUNT}
                                        aria-label={t('settings.sections.more')}
                                        className="flex size-10 items-center justify-center text-muted-foreground transition hover:text-foreground disabled:opacity-30"
                                    >
                                        <Plus className="size-4" />
                                    </button>
                                </div>
                                <div className="flex flex-wrap gap-1.5">
                                    {QUICK_COUNTS.map((n) => (
                                        <button
                                            key={n}
                                            type="button"
                                            onClick={() => setLimit(n)}
                                            aria-pressed={limit === n}
                                            className={cn(
                                                'h-8 min-w-10 rounded-full border px-3 text-sm font-medium tabular-nums transition',
                                                limit === n
                                                    ? 'border-pink-400 bg-pink-50 text-pink-700 dark:border-pink-700 dark:bg-pink-500/10 dark:text-pink-300'
                                                    : 'text-muted-foreground hover:bg-muted hover:text-foreground',
                                            )}
                                        >
                                            {n}
                                        </button>
                                    ))}
                                </div>
                            </div>
                        </div>
                    )}
                </div>

                {/* Footer: always visible */}
                <div className="sticky bottom-0 z-10 flex shrink-0 justify-end gap-2 border-t bg-neutral-50 px-6 py-4 dark:bg-neutral-800">
                    <Button
                        type="button"
                        variant="outline"
                        onClick={() => onOpenChange(false)}
                    >
                        {t('common.cancel')}
                    </Button>
                    <Button
                        type="button"
                        onClick={handleSave}
                        className="bg-pink-400 text-white hover:bg-pink-500 dark:bg-pink-700 dark:text-pink-200 dark:hover:bg-pink-800"
                    >
                        {isEdit ? (
                            <Save className="size-4" />
                        ) : (
                            <Plus className="size-4" />
                        )}
                        {isEdit
                            ? t('settings.saveChanges')
                            : t('settings.sections.add')}
                    </Button>
                </div>
            </div>
        </ResponsiveModal>
    );
}

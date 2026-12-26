'use client';

import {
    Check,
    ExternalLink,
    FileText,
    FolderOpen,
    Link2,
    Lock,
    RotateCcw,
    Save,
    Trash2,
} from 'lucide-react';
import { useState } from 'react';
import { ResponsiveModal } from '@/components/responsive-modal';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { SafeImg } from '@/components/ui/safe-image';
import { useCategories } from '@/features/categories/use-categories';
import { BilingualField } from '@/features/settings/components/settings-shared';
import { NAV_ICONS, NAV_ICON_NAMES } from '@/features/settings/nav-icons';
import {
    NAV_DEFAULTS,
    NAV_HREFS,
    cleanNavHref,
    isCustomNavItem,
    type StoreNavItem,
} from '@/features/settings/store-config';
import { getFileUrl } from '@/lib/file-url';
import { useI18n, type TranslationKey } from '@/lib/i18n';
import { cn } from '@/lib/utils';

/** Ready-made store pages a link can point to (with a suggested name/icon). */
export const STORE_PAGES: {
    href: string;
    en: string;
    km: string;
    icon: string;
}[] = [
    { href: '/', en: 'Home', km: 'ទំព័រដើម', icon: 'home' },
    {
        href: '/products',
        en: 'All products',
        km: 'ផលិតផលទាំងអស់',
        icon: 'shopping-bag',
    },
    {
        href: '/products?sort=newest',
        en: 'New arrivals',
        km: 'ទំនិញថ្មី',
        icon: 'flame',
    },
    {
        href: '/products?sort=rating',
        en: 'Top rated',
        km: 'ពេញនិយមបំផុត',
        icon: 'star',
    },
    {
        href: '/promotion',
        en: 'Deals',
        km: 'ការបញ្ចុះតម្លៃ',
        icon: 'badge-percent',
    },
    { href: '/brands', en: 'Brands', km: 'ម៉ាកយីហោ', icon: 'gem' },
    { href: '/stores', en: 'Our stores', km: 'ហាងរបស់យើង', icon: 'map-pin' },
    { href: '/about', en: 'About us', km: 'អំពីយើង', icon: 'info' },
    {
        href: '/account/wishlist',
        en: 'Wishlist',
        km: 'បញ្ជីចង់បាន',
        icon: 'heart',
    },
    {
        href: '/account/orders',
        en: 'My orders',
        km: 'ការបញ្ជាទិញរបស់ខ្ញុំ',
        icon: 'package',
    },
    { href: '/privacy', en: 'Privacy', km: 'ឯកជនភាព', icon: 'book-open' },
];

const CATEGORY_PREFIX = '/products?categoryId=';

type LinkKind = 'page' | 'category' | 'custom';

const KINDS: {
    id: LinkKind;
    label: TranslationKey;
    desc: TranslationKey;
    icon: typeof FileText;
}[] = [
    {
        id: 'page',
        label: 'settings.nav.kindPage',
        desc: 'settings.nav.kindPageDesc',
        icon: FileText,
    },
    {
        id: 'category',
        label: 'settings.nav.kindCategory',
        desc: 'settings.nav.kindCategoryDesc',
        icon: FolderOpen,
    },
    {
        id: 'custom',
        label: 'settings.nav.kindCustom',
        desc: 'settings.nav.kindCustomDesc',
        icon: Link2,
    },
];

/** Work out which picker an existing link's address belongs to. */
function kindOf(href: string): LinkKind {
    if (href.startsWith(CATEGORY_PREFIX)) return 'category';
    if (STORE_PAGES.some((p) => p.href === href)) return 'page';
    return 'custom';
}

function newLinkId() {
    return `link-${Date.now().toString(36)}${Math.random()
        .toString(36)
        .slice(2, 6)}`;
}

interface NavItemFormDialogProps {
    open: boolean;
    /** The menu to edit, or null to add a new custom link. */
    item: StoreNavItem | null;
    onOpenChange: (open: boolean) => void;
    onSave: (item: StoreNavItem) => void;
    /** Remove a custom link (asks to confirm). */
    onDelete?: (item: StoreNavItem) => void;
}

/**
 * Add or edit a header menu link. New links pick a destination (a store
 * page, a category or any address) and the name + icon fill in from it.
 * Built-in menus keep their destination and can only be renamed/re-iconed.
 */
export function NavItemFormDialog({
    open,
    item,
    onOpenChange,
    onSave,
    onDelete,
}: NavItemFormDialogProps) {
    const { t, language } = useI18n();
    const isNew = item === null;
    const builtIn = item !== null && !isCustomNavItem(item);
    const startHref = item?.href ?? '';

    const [kind, setKind] = useState<LinkKind>(
        isNew ? 'page' : kindOf(startHref),
    );
    const [href, setHref] = useState(isNew ? STORE_PAGES[1].href : startHref);
    const [customHref, setCustomHref] = useState(
        !isNew && kindOf(startHref) === 'custom' ? startHref : '',
    );
    const [labelEn, setLabelEn] = useState(item?.labelEn ?? STORE_PAGES[1].en);
    const [labelKm, setLabelKm] = useState(item?.labelKm ?? STORE_PAGES[1].km);
    const [icon, setIcon] = useState(item?.icon || STORE_PAGES[1].icon);
    // Once the owner types a name / picks an icon, stop filling them in.
    const [nameTouched, setNameTouched] = useState(!isNew);
    const [iconTouched, setIconTouched] = useState(!isNew);
    const [showErrors, setShowErrors] = useState(false);

    const { data: categoryData } = useCategories({ limit: 100 });
    const categories = categoryData?.data ?? [];
    const categoryId = href.startsWith(CATEGORY_PREFIX)
        ? href.slice(CATEGORY_PREFIX.length)
        : '';

    function suggest(en: string, km: string, iconName: string) {
        if (!nameTouched) {
            setLabelEn(en);
            setLabelKm(km);
        }
        if (!iconTouched) setIcon(iconName);
    }

    function chooseKind(next: LinkKind) {
        setKind(next);
        setShowErrors(false);
        if (next === 'page') {
            const p =
                STORE_PAGES.find((x) => x.href === href) ?? STORE_PAGES[1];
            setHref(p.href);
            suggest(p.en, p.km, p.icon);
        } else if (next === 'category') {
            const c =
                categories.find((x) => x.id === categoryId) ?? categories[0];
            if (c) chooseCategory(c.id);
            else setHref('');
        } else {
            setHref(customHref);
            suggest('', '', 'link');
        }
    }

    function chooseCategory(id: string) {
        const c = categories.find((x) => x.id === id);
        setHref(`${CATEGORY_PREFIX}${id}`);
        if (c) suggest(c.nameEn || c.nameKm, c.nameKm || '', 'tag');
    }

    const finalHref = builtIn ? '' : cleanNavHref(href);
    const hrefError = !builtIn && !finalHref;
    const nameError = !labelEn.trim();

    function handleSave() {
        if (hrefError || nameError) return setShowErrors(true);
        const base: StoreNavItem = item ?? {
            id: newLinkId(),
            labelEn: '',
            labelKm: '',
            icon: '',
            enabled: true,
        };
        onSave({
            ...base,
            labelEn: labelEn.trim(),
            labelKm: labelKm.trim(),
            icon,
            ...(builtIn ? {} : { href: finalHref }),
        });
    }

    function resetDefault() {
        if (!item) return;
        const d = NAV_DEFAULTS[item.id];
        if (!d) return;
        setLabelEn(d.labelEn);
        setLabelKm(d.labelKm);
        setIcon(d.icon);
    }

    const label = 'text-sm font-medium';
    const builtInHref = item ? NAV_HREFS[item.id] : '';
    const external = /^https?:/i.test(finalHref);

    return (
        <ResponsiveModal
            open={open}
            onOpenChange={onOpenChange}
            className="overflow-hidden sm:max-w-2xl"
        >
            <div className="flex min-h-0 flex-col min-[1027px]:max-h-[85vh]">
                {/* Header: always visible */}
                <div className="sticky top-0 z-10 shrink-0 border-b bg-popover px-6 pb-4 pt-6 pr-14 min-[1027px]:z-auto">
                    <h2 className="text-xl font-bold tracking-tight">
                        {isNew
                            ? t('settings.nav.addTitle')
                            : t('settings.nav.editTitle')}
                    </h2>
                    <p className="mt-0.5 text-sm text-muted-foreground">
                        {builtIn
                            ? t('settings.nav.editSubtitle')
                            : t('settings.nav.formSubtitle')}
                    </p>
                </div>

                {/* Body: the only part that scrolls */}
                <div className="min-h-0 flex-1 space-y-6 overflow-y-auto px-6 py-5">
                    {builtIn ? (
                        <div className="flex items-start gap-3 rounded-xl border bg-muted/30 p-3">
                            <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-background text-muted-foreground ring-1 ring-border">
                                <Lock className="size-4" />
                            </span>
                            <div className="min-w-0 text-sm">
                                <p className="font-medium">
                                    {t('settings.nav.opens')}{' '}
                                    <code className="rounded bg-background px-1.5 py-0.5 text-xs ring-1 ring-border">
                                        {builtInHref}
                                    </code>
                                </p>
                                <p className="mt-1 text-xs text-muted-foreground">
                                    {t('settings.nav.builtInNote')}
                                </p>
                            </div>
                        </div>
                    ) : (
                        <>
                            {/* Where: kind of destination */}
                            <div className="space-y-2">
                                <p className={label}>
                                    {t('settings.nav.where')}
                                </p>
                                <div
                                    className="grid gap-2.5 sm:grid-cols-3"
                                    role="radiogroup"
                                >
                                    {KINDS.map((k) => {
                                        const Icon = k.icon;
                                        const on = kind === k.id;
                                        return (
                                            <button
                                                key={k.id}
                                                type="button"
                                                role="radio"
                                                aria-checked={on}
                                                onClick={() => chooseKind(k.id)}
                                                className={cn(
                                                    'relative flex items-start gap-3 rounded-xl border p-3 text-left transition sm:flex-col sm:gap-2',
                                                    on
                                                        ? 'border-pink-400 bg-pink-50/60 ring-1 ring-pink-400/40 dark:border-pink-700 dark:bg-pink-500/10'
                                                        : 'hover:border-pink-200 hover:bg-muted/40 dark:hover:border-pink-900',
                                                )}
                                            >
                                                <span
                                                    className={cn(
                                                        'flex size-9 shrink-0 items-center justify-center rounded-lg transition',
                                                        on
                                                            ? 'bg-pink-500 text-white dark:bg-pink-600'
                                                            : 'bg-muted text-muted-foreground',
                                                    )}
                                                >
                                                    <Icon className="size-[18px]" />
                                                </span>
                                                <span className="min-w-0 pr-5">
                                                    <span className="block text-sm font-semibold">
                                                        {t(k.label)}
                                                    </span>
                                                    <span className="mt-0.5 block text-xs text-muted-foreground">
                                                        {t(k.desc)}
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

                            {/* Which store page */}
                            {kind === 'page' && (
                                <div className="space-y-2">
                                    <p className={label}>
                                        {t('settings.nav.whichPage')}
                                    </p>
                                    <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                                        {STORE_PAGES.map((p) => {
                                            const on = href === p.href;
                                            const PIcon =
                                                NAV_ICONS[p.icon] ?? FileText;
                                            return (
                                                <button
                                                    key={p.href}
                                                    type="button"
                                                    aria-pressed={on}
                                                    onClick={() => {
                                                        setHref(p.href);
                                                        suggest(
                                                            p.en,
                                                            p.km,
                                                            p.icon,
                                                        );
                                                    }}
                                                    className={cn(
                                                        'flex items-center gap-2 rounded-lg border p-2 text-left text-sm transition',
                                                        on
                                                            ? 'border-pink-400 bg-pink-50/60 font-medium ring-1 ring-pink-400/40 dark:border-pink-700 dark:bg-pink-500/10'
                                                            : 'hover:bg-muted/50',
                                                    )}
                                                >
                                                    <span className="flex size-8 shrink-0 items-center justify-center rounded-md bg-muted text-muted-foreground">
                                                        <PIcon className="size-4" />
                                                    </span>
                                                    <span className="min-w-0 flex-1 truncate">
                                                        {language === 'km'
                                                            ? p.km
                                                            : p.en}
                                                    </span>
                                                    {on && (
                                                        <Check className="size-4 shrink-0 text-pink-600 dark:text-pink-300" />
                                                    )}
                                                </button>
                                            );
                                        })}
                                    </div>
                                </div>
                            )}

                            {/* Which category */}
                            {kind === 'category' && (
                                <div className="space-y-2">
                                    <p className={label}>
                                        {t('settings.sections.pickCategory')}
                                    </p>
                                    {categories.length === 0 ? (
                                        <p className="rounded-lg border border-dashed p-3 text-xs text-muted-foreground">
                                            {t(
                                                'settings.sections.noCategories',
                                            )}
                                        </p>
                                    ) : (
                                        <div className="grid max-h-52 grid-cols-2 gap-2 overflow-y-auto p-0.5 sm:grid-cols-3">
                                            {categories.map((c) => {
                                                const on = categoryId === c.id;
                                                const img = getFileUrl(
                                                    c.iconUrl,
                                                );
                                                const name =
                                                    language === 'km'
                                                        ? c.nameKm || c.nameEn
                                                        : c.nameEn || c.nameKm;
                                                return (
                                                    <button
                                                        key={c.id}
                                                        type="button"
                                                        aria-pressed={on}
                                                        onClick={() =>
                                                            chooseCategory(c.id)
                                                        }
                                                        className={cn(
                                                            'flex items-center gap-2 rounded-lg border p-2 text-left text-sm transition',
                                                            on
                                                                ? 'border-pink-400 bg-pink-50/60 font-medium ring-1 ring-pink-400/40 dark:border-pink-700 dark:bg-pink-500/10'
                                                                : 'hover:bg-muted/50',
                                                        )}
                                                    >
                                                        <span className="flex size-8 shrink-0 items-center justify-center overflow-hidden rounded-md bg-muted">
                                                            {img ? (
                                                                <SafeImg
                                                                    src={img}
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

                            {/* Any address */}
                            {kind === 'custom' && (
                                <div className="space-y-1.5">
                                    <label
                                        htmlFor="nav-custom-href"
                                        className={label}
                                    >
                                        {t('settings.nav.customLabel')}
                                    </label>
                                    <div className="relative">
                                        <Link2 className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                                        <Input
                                            id="nav-custom-href"
                                            value={customHref}
                                            onChange={(e) => {
                                                setCustomHref(e.target.value);
                                                setHref(e.target.value);
                                            }}
                                            placeholder="https://"
                                            aria-invalid={
                                                showErrors && hrefError
                                            }
                                            className="rounded-lg pl-9 shadow-none focus-visible:border-pink-500 focus-visible:ring-0 dark:focus-visible:border-pink-800"
                                        />
                                    </div>
                                    {showErrors && hrefError ? (
                                        <p className="text-xs text-destructive">
                                            {t('settings.nav.customInvalid')}
                                        </p>
                                    ) : (
                                        <p className="text-xs text-muted-foreground">
                                            {t('settings.nav.customHint')}
                                        </p>
                                    )}
                                </div>
                            )}
                            {kind === 'category' && showErrors && hrefError && (
                                <p className="-mt-4 text-xs text-destructive">
                                    {t('settings.sections.categoryRequired')}
                                </p>
                            )}
                        </>
                    )}

                    {/* Name */}
                    <div className="space-y-1">
                        <BilingualField
                            label={t('settings.nav.name')}
                            en={labelEn}
                            km={labelKm}
                            onEn={(v) => {
                                setLabelEn(v);
                                setNameTouched(true);
                            }}
                            onKm={(v) => {
                                setLabelKm(v);
                                setNameTouched(true);
                            }}
                            maxLength={40}
                        />
                        {showErrors && nameError && (
                            <p className="text-xs text-destructive">
                                {t('settings.nav.nameRequired')}
                            </p>
                        )}
                    </div>

                    {/* Icon */}
                    <div className="space-y-2">
                        <p className={label}>{t('settings.nav.chooseIcon')}</p>
                        <div className="grid grid-cols-8 gap-1.5 sm:grid-cols-12">
                            {NAV_ICON_NAMES.map((name) => {
                                const I = NAV_ICONS[name];
                                const on = icon === name;
                                return (
                                    <button
                                        key={name}
                                        type="button"
                                        title={name}
                                        aria-label={name}
                                        aria-pressed={on}
                                        onClick={() => {
                                            setIcon(name);
                                            setIconTouched(true);
                                        }}
                                        className={cn(
                                            'flex aspect-square items-center justify-center rounded-lg border text-foreground transition-colors hover:bg-muted',
                                            on &&
                                                'border-pink-400 bg-pink-500/10 text-pink-500 ring-1 ring-pink-400/40 hover:bg-pink-500/10',
                                        )}
                                    >
                                        <I className="size-4" />
                                    </button>
                                );
                            })}
                        </div>
                    </div>
                </div>

                {/* Footer: always visible */}
                <div className="sticky bottom-0 z-10 flex shrink-0 flex-wrap items-center gap-2 border-t bg-neutral-50 px-6 py-4 dark:bg-neutral-800">
                    {builtIn ? (
                        <Button
                            type="button"
                            variant="ghost"
                            onClick={resetDefault}
                            className="text-muted-foreground"
                        >
                            <RotateCcw className="size-4" />
                            {t('settings.nav.resetDefault')}
                        </Button>
                    ) : item && onDelete ? (
                        <Button
                            type="button"
                            variant="ghost"
                            onClick={() => onDelete(item)}
                            className="text-destructive hover:bg-destructive/10 hover:text-destructive"
                        >
                            <Trash2 className="size-4" />
                            {t('common.delete')}
                        </Button>
                    ) : (
                        finalHref && (
                            <span className="inline-flex min-w-0 max-w-[50%] items-center gap-1.5 truncate text-xs text-muted-foreground">
                                {external ? (
                                    <ExternalLink className="size-3.5 shrink-0" />
                                ) : (
                                    <Link2 className="size-3.5 shrink-0" />
                                )}
                                <span className="truncate">{finalHref}</span>
                            </span>
                        )
                    )}
                    <div className="ml-auto flex gap-2">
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
                            <Save className="size-4" />
                            {isNew
                                ? t('settings.nav.addLink')
                                : t('settings.saveChanges')}
                        </Button>
                    </div>
                </div>
            </div>
        </ResponsiveModal>
    );
}

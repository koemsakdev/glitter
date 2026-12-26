'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useState, type ReactNode } from 'react';
import {
    Bot,
    Check,
    ChevronDown,
    Construction,
    Image as ImageIcon,
    Info,
    LayoutTemplate,
    Megaphone,
    Palette,
    PanelTop,
    Phone,
    Rows3,
    Store,
    Truck,
    type LucideIcon,
} from 'lucide-react';
import {
    Popover,
    PopoverContent,
    PopoverTrigger,
} from '@/components/ui/popover';
import { SaveStatus } from '@/features/settings/components/save-status';
import { useI18n, type TranslationKey } from '@/lib/i18n';
import { useIsAdmin } from '@/lib/permissions';
import { cn } from '@/lib/utils';

const BASE = '/dashboard/app-settings';

type Item = { href: string; key: TranslationKey; icon: LucideIcon };
type Group = { key: TranslationKey; adminOnly?: boolean; items: Item[] };

/** The settings menu, grouped by what each page is about. */
const GROUPS: Group[] = [
    {
        key: 'settings.group.store',
        items: [
            {
                href: `${BASE}/general`,
                key: 'settings.tab.general',
                icon: Store,
            },
            {
                href: `${BASE}/contact`,
                key: 'settings.tab.contact',
                icon: Phone,
            },
            { href: `${BASE}/about`, key: 'settings.tab.about', icon: Info },
        ],
    },
    {
        key: 'settings.group.look',
        items: [
            { href: `${BASE}/theme`, key: 'settings.tab.theme', icon: Palette },
            {
                href: `${BASE}/navigation`,
                key: 'settings.tab.navigation',
                icon: PanelTop,
            },
        ],
    },
    {
        key: 'settings.group.home',
        items: [
            {
                href: `${BASE}/home-layout`,
                key: 'settings.tab.layout',
                icon: LayoutTemplate,
            },
            {
                href: `${BASE}/banners`,
                key: 'settings.tab.banners',
                icon: ImageIcon,
            },
            {
                href: `${BASE}/sections`,
                key: 'settings.tab.sections',
                icon: Rows3,
            },
            { href: `${BASE}/home`, key: 'settings.tab.home', icon: Megaphone },
        ],
    },
    {
        key: 'settings.group.checkout',
        items: [
            {
                href: `${BASE}/delivery`,
                key: 'settings.tab.delivery',
                icon: Truck,
            },
        ],
    },
    {
        key: 'settings.group.admin',
        adminOnly: true,
        items: [
            {
                href: `${BASE}/assistant`,
                key: 'settings.tab.assistant',
                icon: Bot,
            },
            {
                href: `${BASE}/maintenance`,
                key: 'settings.tab.maintenance',
                icon: Construction,
            },
        ],
    },
];

const ALL_ITEMS = GROUPS.flatMap((g) => g.items);

/**
 * App Settings shell: page title, then a grouped side menu (desktop) or a
 * dropdown menu (phones) next to the current settings page.
 */
export default function AppSettingsLayout({
    children,
}: {
    children: ReactNode;
}) {
    const pathname = usePathname();
    const { t } = useI18n();
    const isAdmin = useIsAdmin();
    const [menuOpen, setMenuOpen] = useState(false);

    // Deeper pages (e.g. the banner add/edit form) render standalone.
    const current = ALL_ITEMS.find((i) => i.href === pathname);
    if (!current) return <>{children}</>;

    const groups = GROUPS.filter((g) => !g.adminOnly || isAdmin);
    const currentGroup = groups.find((g) => g.items.includes(current));

    const menu = (onPick?: () => void) => (
        <nav aria-label={t('settings.menu')} className="space-y-5">
            {groups.map((g) => (
                <div key={g.key}>
                    <p className="mb-1.5 px-3 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground/80">
                        {t(g.key)}
                    </p>
                    <ul className="space-y-0.5">
                        {g.items.map((item) => {
                            const active = item === current;
                            const Icon = item.icon;
                            return (
                                <li key={item.href}>
                                    <Link
                                        href={item.href}
                                        onClick={onPick}
                                        aria-current={
                                            active ? 'page' : undefined
                                        }
                                        className={cn(
                                            'flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium transition-colors',
                                            active
                                                ? 'bg-pink-50 text-pink-600 dark:bg-pink-500/10 dark:text-pink-300'
                                                : 'text-muted-foreground hover:bg-accent hover:text-foreground',
                                        )}
                                    >
                                        <Icon className="size-4 shrink-0" />
                                        <span className="flex-1 truncate">
                                            {t(item.key)}
                                        </span>
                                        {active && onPick && (
                                            <Check className="size-4" />
                                        )}
                                    </Link>
                                </li>
                            );
                        })}
                    </ul>
                </div>
            ))}
        </nav>
    );

    const CurrentIcon = current.icon;

    return (
        <div className="space-y-6">
            <div>
                <h1 className="flex flex-wrap items-center gap-3 text-2xl font-bold tracking-tight sm:text-3xl">
                    {t('nav.appSettings')}
                    <SaveStatus />
                </h1>
                <p className="mt-1 text-sm text-muted-foreground">
                    {t('settings.subtitle')}
                </p>
            </div>

            {/* Phones / tablets: the menu is a dropdown. */}
            <Popover open={menuOpen} onOpenChange={setMenuOpen}>
                <PopoverTrigger
                    render={
                        <button
                            type="button"
                            className={cn(
                                'flex w-full items-center gap-3 rounded-xl border bg-card px-3.5 py-2.5 text-left shadow-xs transition hover:border-pink-300 lg:hidden',
                                menuOpen &&
                                    'border-pink-400 ring-2 ring-pink-100 dark:ring-pink-900/50',
                            )}
                        >
                            <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-pink-50 text-pink-600 dark:bg-pink-500/10 dark:text-pink-300">
                                <CurrentIcon className="size-4" />
                            </span>
                            <span className="min-w-0 flex-1">
                                {currentGroup && (
                                    <span className="block text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
                                        {t(currentGroup.key)}
                                    </span>
                                )}
                                <span className="block truncate text-sm font-semibold">
                                    {t(current.key)}
                                </span>
                            </span>
                            <ChevronDown
                                className={cn(
                                    'size-4 text-muted-foreground transition-transform',
                                    menuOpen && 'rotate-180',
                                )}
                            />
                        </button>
                    }
                />
                <PopoverContent
                    align="start"
                    className="max-h-[70vh] w-(--anchor-width) overflow-y-auto p-2 lg:hidden"
                >
                    {menu(() => setMenuOpen(false))}
                </PopoverContent>
            </Popover>

            <div className="lg:grid lg:grid-cols-[13.5rem_minmax(0,1fr)] lg:gap-8">
                {/* Desktop: grouped side menu. */}
                <aside className="hidden lg:block">
                    <div className="sticky top-20">{menu()}</div>
                </aside>
                <div className="min-w-0">{children}</div>
            </div>
        </div>
    );
}

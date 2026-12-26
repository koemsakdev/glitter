'use client';

import Link from 'next/link';
import { AccountButton } from '@/components/account-button';
import { AnnouncementBar } from '@/components/announcement-bar';
import { CartButton } from '@/components/cart-button';
import { HeaderSearch } from '@/components/header-search';
import { LanguageToggle } from '@/components/language-toggle';
import { MobileMenu } from '@/components/mobile-menu';
import { NavLink } from '@/components/nav-link';
import { NotificationBell } from '@/components/notification-bell';
import { ThemeToggle } from '@/components/theme-toggle';
import { Separator } from '@/components/ui/separator';
import { fileUrl, type PublicPromo } from '@/lib/api';
import { resolveNavItems } from '@/lib/nav-config';
import { useLang } from '@/lib/lang-context';
import { pick, tr, type Lang } from '@/lib/locale';
import { DEFAULT_NAV_ITEMS, type StoreConfig } from '@/lib/store-config';
import type { MenuItem, Product } from '@/lib/types';

export function SiteHeader({
    config,
    lang: initialLang,
    promos = [],
    popular = [],
}: {
    config: StoreConfig;
    lang: Lang;
    menu?: MenuItem[];
    promos?: PublicPromo[];
    popular?: Product[];
}) {
    const { lang } = useLang(initialLang);
    const shopName = pick(lang, config.brandNameEn, config.brandNameKm) || 'Glitter';
    const logo = fileUrl(config.logoUrl);
    const navItems = resolveNavItems(config.navItems ?? DEFAULT_NAV_ITEMS);

    return (
        <div data-preview-header className="sticky top-0 z-40 max-md:hidden">
            <AnnouncementBar
                announcements={config.announcements}
                lang={lang}
                promos={promos}
            />
            <header className="border-b border-zinc-200 bg-white/90 backdrop-blur dark:border-zinc-800 dark:bg-zinc-950/90">
                <div className="mx-auto max-w-6xl px-4">
                    <div className="flex h-16 items-center gap-3">
                        
                        {/* Logo Element */}
                        <Link
                            href="/"
                            className="flex shrink-0 items-center gap-2"
                            aria-label={shopName}
                        >
                            {logo ? (
                                <img // eslint-disable-line @next/next/no-img-element
                                    src={logo}
                                    alt={shopName}
                                    style={{ borderRadius: `${config.logoRadius}%` }}
                                    className="size-9 object-contain"
                                />
                            ) : (
                                <>
                                    <span className="flex size-9 items-center justify-center rounded-xl bg-(--brand) text-sm font-bold text-white">
                                        {shopName.charAt(0).toUpperCase()}
                                    </span>
                                    <span className="text-lg font-bold tracking-tight text-zinc-900 dark:text-zinc-50 hidden sm:block">
                                        {shopName}
                                    </span>
                                </>
                            )}
                        </Link>

                        {/* Topbar Desktop Navigation:
                            - Hidden completely on mobile screen widths (< 768px)
                            - Morph to matching standalone utility-button styles on `md` screens
                            - Expand back to a full textual inline menu link on standard desktop views (`lg`)
                        */}
                        <nav className="ml-2 hidden items-center gap-0.5 rounded-full border border-zinc-200/80 bg-zinc-100/70 p-1 md:flex dark:border-zinc-800 dark:bg-zinc-900/70">
                            {navItems.map(
                                ({
                                    id,
                                    href,
                                    trKey,
                                    Icon,
                                    labelEn,
                                    labelKm,
                                    external,
                                }) => {
                                    const label =
                                        pick(lang, labelEn, labelKm) ||
                                        tr(lang, trKey);
                                    return (
                                        <NavLink
                                            key={id}
                                            href={href}
                                            title={label}
                                            navId={id}
                                            target={
                                                external ? '_blank' : undefined
                                            }
                                            rel={
                                                external
                                                    ? 'noopener noreferrer'
                                                    : undefined
                                            }
                                            className="group h-8 min-w-8 justify-center gap-1.5 rounded-full px-2 text-zinc-600 transition-all duration-200 hover:bg-white hover:text-zinc-900 hover:shadow-xs lg:px-3 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-50 aria-[current=page]:bg-(--brand) aria-[current=page]:px-3 aria-[current=page]:text-white aria-[current=page]:shadow-md aria-[current=page]:shadow-(--brand)/25 aria-[current=page]:hover:bg-(--brand) aria-[current=page]:hover:text-white"
                                        >
                                            <Icon className="size-4 shrink-0" />
                                            {/* Icon-only on tablets except the current page, which shows its name; full labels on desktop. */}
                                            <span className="hidden text-sm font-medium group-aria-[current=page]:inline lg:inline">
                                                {label}
                                            </span>
                                        </NavLink>
                                    );
                                },
                            )}
                        </nav>

                        {/* Control Actions & Global Utilities Wrapper */}
                        <div className="ml-auto flex h-6 items-center gap-1">
                            <HeaderSearch
                                lang={lang}
                                hotkey
                                initialPopular={popular}
                            />
                            
                            <Separator orientation="vertical" className="hidden sm:block" />
                            <NotificationBell lang={lang} />
                            
                            <Separator orientation="vertical" />
                            <LanguageToggle lang={lang} />
                            
                            <Separator orientation="vertical" />
                            <ThemeToggle />
                            
                            {/* Desktop Commerce Core: visible exclusively on tablet views and up */}
                            <div className="hidden self-stretch md:flex items-center gap-1">
                                <Separator orientation="vertical" />
                                <CartButton label={tr(lang, 'cart')} />
                                <Separator orientation="vertical" />
                                <AccountButton lang={lang} />
                            </div>

                            {/* Mobile Hamburger Side-Drawer Button: Strictly hidden above mobile widths */}
                            <div className="md:hidden flex self-stretch items-center gap-1">
                                <Separator orientation="vertical" />
                                <MobileMenu
                                    lang={lang}
                                    navItems={config.navItems ?? DEFAULT_NAV_ITEMS}
                                    shopName={shopName}
                                    tagline={pick(lang, config.taglineEn, config.taglineKm)}
                                    logo={logo}
                                />
                            </div>
                        </div>

                    </div>
                </div>
            </header>
        </div>
    );
}
'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { HeaderSearch } from '@/components/header-search';
import { NotificationBell } from '@/components/notification-bell';
import { MobileMenu } from '@/components/mobile-menu';
import { BackLink } from '@/components/ui/back-link';
import { fileUrl, type PublicPromo } from '@/lib/api';
import { useLang } from '@/lib/lang-context';
import { useMobileBar } from '@/lib/mobile-bar';
import { cn } from '@/lib/utils';
import { pick, tr, type Lang } from '@/lib/locale';
import { DEFAULT_NAV_ITEMS, type StoreConfig } from '@/lib/store-config';
import type { Product } from '@/lib/types';

// Bottom-nav destinations — these are "roots" (no back button on mobile).
const ROOTS = ['/', '/stores', '/account', '/account/wishlist'];

// Centred app-bar title per route, native-app style. Roots (logo) and screens
// that render their own bar are excluded; unknown routes just show the back
// button and let the page's own heading act as the title.
const TITLES: Record<string, string> = {
    '/products': 'navProduct',
    '/checkout': 'checkout',
    '/privacy': 'privacyPolicy',
    '/account/orders': 'myOrders',
    '/account/notifications': 'notifications',
    '/brands': 'brands',
    '/cart': 'cart',
    '/promotion': 'promoTitle',
    '/about': 'aboutTitle',
    '/account/login': 'login',
    '/account/register': 'register',
};

/**
 * THE phone/tablet top bar (the web header is desktop-only). Every screen gets
 * the same bar so it feels like one native app:
 *   tab screens — logo · search bar · notifications · menu
 *   other screens — back · centred title · notifications · menu
 * The right side (notifications · menu) is identical on every screen.
 * Screens name themselves with <MobileBarTitle />; static routes use TITLES.
 */
export function MobileHeader({
    config,
    lang: initialLang,
    popular = [],
}: {
    config: StoreConfig;
    lang: Lang;
    promos?: PublicPromo[];
    popular?: Product[];
}) {
    const { lang } = useLang(initialLang);
    const pathname = usePathname();
    const bar = useMobileBar();

    const brand =
        pick(lang, config.brandNameEn, config.brandNameKm) || 'Glitter';
    const logo = fileUrl(config.logoUrl);
    const isRoot = ROOTS.includes(pathname);
    const title =
        bar?.title || (TITLES[pathname] ? tr(lang, TITLES[pathname]) : '');

    // iOS-style bar: both sides are the same fixed width, so the title is
    // always dead-centre whatever buttons a side holds.
    const side =
        'flex w-[88px] shrink-0 items-center gap-2 max-[359px]:w-[76px] max-[359px]:gap-1';
    return (
        <div className="sticky top-0 z-40 border-b border-zinc-100/80 bg-white/85 pt-[env(safe-area-inset-top)] backdrop-blur-xl md:hidden dark:border-zinc-800/80 dark:bg-zinc-950/85">
            <div className="flex h-14 items-center gap-2 px-4 max-[359px]:px-3">
                {isRoot ? (
                    // Tab screens: logo · search bar · actions (shopping-app home style).
                    <>
                        <Link href="/" aria-label={brand} className="shrink-0">
                            {logo ? (
                                <img // eslint-disable-line @next/next/no-img-element
                                    src={logo}
                                    alt={brand}
                                    style={{
                                        borderRadius: `${config.logoRadius}%`,
                                    }}
                                    className="size-10 object-contain max-[359px]:size-9"
                                />
                            ) : (
                                <span className="flex size-10 items-center justify-center rounded-xl bg-(--brand) font-bold text-white max-[359px]:size-9">
                                    {brand.charAt(0).toUpperCase()}
                                </span>
                            )}
                        </Link>
                        <div className="min-w-0 flex-1">
                            <HeaderSearch
                                lang={lang}
                                variant="field"
                                initialPopular={popular}
                            />
                        </div>
                    </>
                ) : (
                    // Other screens: back · centred title (both sides equal width).
                    <>
                        <div className={`${side} justify-start`}>
                            <BackLink
                                lang={lang}
                                compact
                                useHistory
                                fallbackHref={bar?.backHref ?? '/'}
                            />
                        </div>
                        <div className="flex min-w-0 flex-1 justify-center">
                            <h1 className="truncate text-center text-[17px] font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">
                                {title}
                            </h1>
                        </div>
                    </>
                )}

                <div
                    className={cn(
                        side,
                        'justify-end',
                        isRoot && 'w-auto max-[359px]:w-auto',
                    )}
                >
                    <NotificationBell lang={lang} />
                    <MobileMenu
                        lang={lang}
                        navItems={config.navItems ?? DEFAULT_NAV_ITEMS}
                        shopName={brand}
                        tagline={pick(lang, config.taglineEn, config.taglineKm)}
                        logo={logo}
                    />
                </div>
            </div>
        </div>
    );
}

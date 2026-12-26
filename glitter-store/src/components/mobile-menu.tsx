'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
    Bell,
    ChevronRight,
    Globe,
    Heart,
    Menu,
    Moon,
    Package,
    ShoppingBag,
    UserRound,
    X,
} from 'lucide-react';
import {
    Sheet,
    SheetClose,
    SheetContent,
    SheetTitle,
    SheetTrigger,
} from '@/components/ui/sheet';
import {
    DarkModeSwitch,
    groupCard,
    groupLabel,
    LanguageSegment,
    RowIcon,
    SettingsRow,
} from '@/components/ui/settings-list';
import { UserAvatar } from '@/components/user-avatar';
import { useAuth } from '@/lib/auth';
import { useCart } from '@/lib/cart';
import { iconBtnCls } from '@/lib/icon-button';
import { resolveNavItems } from '@/lib/nav-config';
import { pick, tr, type Lang } from '@/lib/locale';
import type { StoreNavItem } from '@/lib/store-config';
import { cn } from '@/lib/utils';
import { useWishlist } from '@/lib/wishlist';

const prefIcon =
    'bg-zinc-200/70 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300';

/**
 * Phone/tablet menu, styled like an iOS grouped list (Settings app): profile
 * groupCard, quick shortcuts, the storefront pages (dashboard-configured order) and
 * preferences. Opens from the ☰ button in the top bar.
 */
export function MobileMenu({
    lang,
    navItems,
    shopName,
    tagline,
    logo,
}: {
    lang: Lang;
    navItems: StoreNavItem[];
    shopName: string;
    tagline?: string;
    logo?: string | null;
}) {
    const pathname = usePathname();
    const { user } = useAuth();
    const { itemCount, hydrated } = useCart();
    const { products: saved } = useWishlist();
    const items = resolveNavItems(navItems);

    const isActive = (href: string) =>
        href === '/' ? pathname === '/' : pathname.startsWith(href);

    const shortcuts: {
        href: string;
        label: string;
        Icon: typeof Bell;
        count?: number;
    }[] = [
        {
            href: '/account/orders',
            label: tr(lang, 'menuOrders'),
            Icon: Package,
        },
        {
            href: '/account/wishlist',
            label: tr(lang, 'menuWishlist'),
            Icon: Heart,
            count: user ? saved.length : 0,
        },
        {
            href: '/checkout',
            label: tr(lang, 'cart'),
            Icon: ShoppingBag,
            count: hydrated ? itemCount : 0,
        },
        {
            href: '/account/notifications',
            label: tr(lang, 'menuAlerts'),
            Icon: Bell,
        },
    ];

    return (
        <Sheet>
            <SheetTrigger
                aria-label={tr(lang, 'menu')}
                className={cn(iconBtnCls, 'lg:hidden')}
            >
                <Menu className="size-[18px]" />
            </SheetTrigger>
            <SheetContent
                hideClose
                // Opening by tap shouldn't paint a focus ring on the × button.
                onOpenAutoFocus={(e) => e.preventDefault()}
                className="w-[86%] max-w-sm gap-0 bg-zinc-100 p-0 max-[359px]:w-[94%] dark:bg-zinc-950"
            >
                {/* Header: shop + close */}
                <div className="flex items-center gap-3 px-4 pb-3 pt-[calc(env(safe-area-inset-top)+0.75rem)]">
                    {logo ? (
                        <img // eslint-disable-line @next/next/no-img-element
                            src={logo}
                            alt={shopName}
                            className="size-10 shrink-0 rounded-xl object-cover"
                        />
                    ) : (
                        <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-(--brand) font-bold text-white">
                            {shopName.charAt(0).toUpperCase()}
                        </span>
                    )}
                    <div className="min-w-0 flex-1">
                        <SheetTitle className="truncate text-[17px] font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">
                            {shopName}
                        </SheetTitle>
                        {tagline && (
                            <p className="truncate text-xs text-zinc-500 dark:text-zinc-400">
                                {tagline}
                            </p>
                        )}
                    </div>
                    <SheetClose
                        aria-label={tr(lang, 'close')}
                        className={iconBtnCls}
                    >
                        <X className="size-[18px]" />
                    </SheetClose>
                </div>

                <div className="flex-1 space-y-5 overflow-y-auto overscroll-contain px-4 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden pb-[calc(env(safe-area-inset-bottom)+1.5rem)] pt-1">
                    {/* Profile */}
                    {user ? (
                        <SheetClose asChild>
                            <Link
                                href="/account"
                                className={cn(
                                    groupCard,
                                    'flex items-center gap-3 p-3.5 transition-colors active:bg-zinc-50 dark:active:bg-zinc-800',
                                )}
                            >
                                <UserAvatar
                                    src={user.profileImageUrl}
                                    name={user.fullName}
                                    className="size-12 shrink-0 rounded-full text-sm"
                                />
                                <span className="min-w-0 flex-1">
                                    <span className="block truncate text-[15px] font-semibold text-zinc-900 dark:text-zinc-50">
                                        {user.fullName}
                                    </span>
                                    <span className="block truncate text-xs text-zinc-500 dark:text-zinc-400">
                                        {user.email || tr(lang, 'viewProfile')}
                                    </span>
                                </span>
                                <ChevronRight className="size-4 shrink-0 text-zinc-300 dark:text-zinc-600" />
                            </Link>
                        </SheetClose>
                    ) : (
                        <div className={cn(groupCard, 'p-4')}>
                            <div className="flex items-start gap-3">
                                <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-(--brand)/12 text-(--brand)">
                                    <UserRound className="size-5" />
                                </span>
                                <div className="min-w-0">
                                    <p className="text-[15px] font-semibold leading-snug text-zinc-900 dark:text-zinc-50">
                                        {tr(lang, 'menuGuestTitle')}
                                    </p>
                                    <p className="mt-0.5 text-xs leading-relaxed text-zinc-500 dark:text-zinc-400">
                                        {tr(lang, 'menuGuestSub')}
                                    </p>
                                </div>
                            </div>
                            <div className="mt-3.5 grid grid-cols-2 gap-2">
                                <SheetClose asChild>
                                    <Link
                                        href="/account/login"
                                        className="flex h-10 items-center justify-center rounded-xl bg-(--brand) text-sm font-semibold text-white transition-transform active:scale-[0.97]"
                                    >
                                        {tr(lang, 'login')}
                                    </Link>
                                </SheetClose>
                                <SheetClose asChild>
                                    <Link
                                        href="/account/register"
                                        className="flex h-10 items-center justify-center rounded-xl bg-zinc-100 text-sm font-semibold text-zinc-900 transition-transform active:scale-[0.97] dark:bg-zinc-800 dark:text-zinc-50"
                                    >
                                        {tr(lang, 'register')}
                                    </Link>
                                </SheetClose>
                            </div>
                        </div>
                    )}

                    {/* Quick shortcuts — one card, four columns (fits narrow phones) */}
                    <div
                        className={cn(
                            groupCard,
                            'grid grid-cols-4 px-1 py-2.5',
                        )}
                    >
                        {shortcuts.map(({ href, label, Icon, count }) => {
                            const on = isActive(href);
                            return (
                                <SheetClose asChild key={href}>
                                    <Link
                                        href={href}
                                        aria-current={on ? 'page' : undefined}
                                        className="flex min-w-0 flex-col items-center gap-1.5 rounded-xl px-0.5 py-1.5 transition-transform active:scale-95"
                                    >
                                        <span
                                            className={cn(
                                                'relative flex size-10 items-center justify-center rounded-full max-[359px]:size-9',
                                                on
                                                    ? 'bg-(--brand) text-white'
                                                    : 'bg-(--brand)/12 text-(--brand)',
                                            )}
                                        >
                                            <Icon className="size-5 max-[359px]:size-[18px]" />
                                            {!!count && (
                                                <span className="absolute -right-1 -top-1 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-(--brand) px-1 text-[10px] font-bold leading-none text-white ring-2 ring-white dark:ring-zinc-900">
                                                    {count > 99 ? '99+' : count}
                                                </span>
                                            )}
                                        </span>
                                        <span
                                            className={cn(
                                                'w-full truncate text-center text-[11px] font-medium',
                                                on
                                                    ? 'text-(--brand)'
                                                    : 'text-zinc-700 dark:text-zinc-300',
                                            )}
                                        >
                                            {label}
                                        </span>
                                    </Link>
                                </SheetClose>
                            );
                        })}
                    </div>

                    {/* Store pages */}
                    <section>
                        <p className={groupLabel}>{tr(lang, 'menu')}</p>
                        <nav className={groupCard}>
                            {items.map(
                                ({
                                    id,
                                    href,
                                    trKey,
                                    Icon,
                                    labelEn,
                                    labelKm,
                                    external,
                                }) => {
                                    const active =
                                        !external && isActive(href);
                                    return (
                                        <SheetClose asChild key={id}>
                                            <Link
                                                href={href}
                                                target={
                                                    external
                                                        ? '_blank'
                                                        : undefined
                                                }
                                                rel={
                                                    external
                                                        ? 'noopener noreferrer'
                                                        : undefined
                                                }
                                                aria-current={
                                                    active ? 'page' : undefined
                                                }
                                                className="group flex items-center gap-3 pl-3.5 transition-colors active:bg-zinc-50 dark:active:bg-zinc-800"
                                            >
                                                <span
                                                    className={cn(
                                                        'flex size-8 shrink-0 items-center justify-center rounded-[9px]',
                                                        active
                                                            ? 'bg-(--brand) text-white'
                                                            : 'bg-(--brand)/12 text-(--brand)',
                                                    )}
                                                >
                                                    <Icon className="size-[17px]" />
                                                </span>
                                                {/* Hairline divider inset past the icon, iOS-style */}
                                                <span className="flex min-h-12 flex-1 items-center gap-2 border-b border-zinc-100 pr-3.5 group-last:border-0 dark:border-zinc-800">
                                                    <span
                                                        className={cn(
                                                            'flex-1 text-[15px]',
                                                            active
                                                                ? 'font-semibold text-(--brand)'
                                                                : 'text-zinc-900 dark:text-zinc-100',
                                                        )}
                                                    >
                                                        {pick(
                                                            lang,
                                                            labelEn,
                                                            labelKm,
                                                        ) || tr(lang, trKey)}
                                                    </span>
                                                    {active ? (
                                                        <span className="size-2 rounded-full bg-(--brand)" />
                                                    ) : (
                                                        <ChevronRight className="size-4 shrink-0 text-zinc-300 dark:text-zinc-600" />
                                                    )}
                                                </span>
                                            </Link>
                                        </SheetClose>
                                    );
                                },
                            )}
                        </nav>
                    </section>

                    {/* Preferences */}
                    <section>
                        <p className={groupLabel}>{tr(lang, 'preferences')}</p>
                        <div className={groupCard}>
                            <SettingsRow
                                icon={
                                    <RowIcon className={prefIcon}>
                                        <Globe />
                                    </RowIcon>
                                }
                                title={tr(lang, 'language')}
                                right={<LanguageSegment lang={lang} />}
                            />
                            <SettingsRow
                                icon={
                                    <RowIcon className={prefIcon}>
                                        <Moon />
                                    </RowIcon>
                                }
                                title={tr(lang, 'darkMode')}
                                right={<DarkModeSwitch lang={lang} />}
                            />
                        </div>
                    </section>

                    <p className="text-center text-[11px] text-zinc-400 dark:text-zinc-500">
                        © {new Date().getFullYear()} {shopName}
                    </p>
                </div>
            </SheetContent>
        </Sheet>
    );
}

'use client';

import { GuestAccountView } from '@/components/account/guest-account-view';
import type { Branch } from '@/lib/types';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';
import {
    BadgeCheck,
    CalendarDays,
    Camera,
    ChevronRight,
    CircleCheckBig,
    Clock3,
    Globe,
    KeyRound,
    LogOut,
    Mail,
    MapPin,
    Package,
    Pencil,
    Moon,
    Phone,
    Plus,
    Trash2,
    Truck,
} from 'lucide-react';
import { UserAvatar } from '@/components/user-avatar';
import { FacebookSignInButton } from '@/components/auth/facebook-sign-in-button';
import { GoogleSignInButton } from '@/components/auth/google-sign-in-button';
import { ProfileEditSheet } from '@/components/auth/profile-edit-sheet';
import { AddressForm } from '@/components/checkout/address-form';
import { PromoOffers } from '@/components/promo-offers';
import { ProviderStatusRow } from '@/components/account/provider-status-row';
import { ChangePasswordModal } from '@/components/account/change-password-modal';
import {
    DarkModeSwitch,
    groupCard,
    LanguageSegment,
    RowIcon,
    SettingsRow,
} from '@/components/ui/settings-list';
import { EmailVerifyModal } from '@/components/account/email-verify-modal';
import {
    providerName,
    compactMoney,
    compactCount,
} from '@/components/account/account-format';
import { useAuth, type AuthProvider } from '@/lib/auth';
import { useWishlist } from '@/lib/wishlist';
import { ORDER_STATUS_STYLE, orderStatusLabel } from '@/lib/order-ui';
import { formatPrice, getMyVouchers, type PublicPromo } from '@/lib/api';
import { useLang } from '@/lib/lang-context';
import { tr, type Lang } from '@/lib/locale';
import type { Address } from '@/lib/types';
import { onLiveChange } from '@/lib/realtime';
import { cn } from '@/lib/utils';

const HAS_GOOGLE = Boolean(process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID);
const HAS_FACEBOOK = Boolean(process.env.NEXT_PUBLIC_FACEBOOK_APP_ID);

interface OrderRow {
    id: string;
    orderNumber: string;
    status: string;
    grandTotal: number;
    createdAt: string;
    itemCount?: number;
}

export function AccountView({
    lang: initialLang,
    guest,
}: {
    lang: Lang;
    /** Contact details for the no-account page. */
    guest: { telegramUrl?: string; phone?: string; branches: Branch[] };
}) {
    const { lang } = useLang(initialLang);
    const router = useRouter();
    const { user, loading, logout, authFetch, refreshUser } = useAuth();
    const { products: wishlist } = useWishlist();
    const [orders, setOrders] = useState<OrderRow[]>([]);
    const [ordersLoading, setOrdersLoading] = useState(true);
    const [addresses, setAddresses] = useState<Address[]>([]);
    const [coupons, setCoupons] = useState<PublicPromo[]>([]);
    const [editOpen, setEditOpen] = useState(false);
    const [pwOpen, setPwOpen] = useState(false);
    const [emailVerifyOpen, setEmailVerifyOpen] = useState(false);
    const [connectError, setConnectError] = useState('');
    const [addrModal, setAddrModal] = useState<{
        editing: Address | null;
    } | null>(null);

    const loadAddresses = useCallback(async () => {
        try {
            const r = await authFetch('/api/account/addresses');
            if (!r.ok) return;
            const d = (await r.json()) as { data?: Address[] };
            setAddresses(d.data ?? []);
        } catch {
            // ignore
        }
    }, [authFetch]);

    useEffect(() => {
        if (user) void loadAddresses();
    }, [user, loadAddresses]);

    useEffect(() => {
        if (user)
            getMyVouchers(authFetch)
                .then(setCoupons)
                .catch(() => {});
    }, [user, authFetch]);

    async function deleteAddress(id: string) {
        try {
            await authFetch(`/api/account/addresses/${id}`, {
                method: 'DELETE',
            });
        } catch {
            // ignore
        }
        void loadAddresses();
    }

    useEffect(() => {
        if (!user) return;
        let active = true;

        function loadOrders() {
            authFetch('/api/account/orders')
                .then((r) => (r.ok ? r.json() : { data: [] }))
                .then((d: { data?: OrderRow[] }) => {
                    if (active) setOrders(d.data ?? []);
                })
                .catch(() => {})
                .finally(() => {
                    if (active) setOrdersLoading(false);
                });
        }

        loadOrders();
        const off = onLiveChange(['orders'], () => loadOrders());
        return () => {
            active = false;
            off();
        };
    }, [user, authFetch]);

    if (loading) {
        return <AccountSkeleton />;
    }
    // No account: orders placed on this device, tracking, sign-up and help.
    if (!user) {
        return <GuestAccountView lang={lang} {...guest} />;
    }

    const verified = !!(user.emailVerifiedAt || user.phoneVerifiedAt);
    const totalSpent = orders
        .filter((o) => o.status !== 'cancelled' && o.status !== 'refunded')
        .reduce((sum, o) => sum + Number(o.grandTotal), 0);

    const linked = (p: AuthProvider) =>
        (user.linkedProviders ?? []).includes(p);
    const hasPassword = linked('email');
    // Keep at least one sign-in method — only offer Disconnect when 2+ exist.
    const linkedCount = (user.linkedProviders ?? []).length;
    async function disconnect(provider: AuthProvider) {
        try {
            const r = await authFetch(`/api/auth/providers/${provider}`, {
                method: 'DELETE',
            });
            if (r.ok) await refreshUser();
        } catch {
            // ignore — the button is hidden when it would fail
        }
    }
    const connectable: { provider: AuthProvider; available: boolean }[] = [
        { provider: 'google', available: HAS_GOOGLE },
        { provider: 'facebook', available: HAS_FACEBOOK },
        // Telegram sign-in is disabled for now.
    ];
    // Compact inline "Connect" control for an unlinked provider row.
    function connectButton(provider: AuthProvider) {
        const Button =
            provider === 'google'
                ? GoogleSignInButton
                : provider === 'facebook'
                  ? FacebookSignInButton
                  : null;
        if (!Button) return null;
        return (
            <Button lang={lang} compact mode="link" onError={setConnectError} />
        );
    }

    const dateLocale = lang === 'km' ? 'km-KH' : 'en-US';
    const recentOrders = orders.slice(0, 3);
    const firstName = (user.fullName || '').trim().split(/\s+/)[0];

    // Order status shortcuts (Shopee / Lazada style).
    const statusTiles: {
        key: string;
        Icon: typeof Package;
        statuses: string[];
    }[] = [
        {
            key: 'osPending',
            Icon: Clock3,
            statuses: ['awaiting_payment', 'pending'],
        },
        { key: 'osPreparing', Icon: Package, statuses: ['paid', 'processing'] },
        { key: 'osShipping', Icon: Truck, statuses: ['shipped'] },
        { key: 'osDone', Icon: CircleCheckBig, statuses: ['completed'] },
    ];

    return (
        <div className="stagger mx-auto max-w-5xl px-4 pb-10 pt-4 md:pt-8">
            <div className="lg:grid lg:grid-cols-[320px_minmax(0,1fr)] lg:items-start lg:gap-6">
                {/* ── Profile card (sticky on desktop) ─────────────────── */}
                <aside className="space-y-4 lg:sticky lg:top-24">
                    <div className={cn(groupCard, 'p-4')}>
                        <div className="flex items-center gap-3.5">
                            <button
                                type="button"
                                onClick={() => setEditOpen(true)}
                                className="group relative shrink-0"
                                aria-label={tr(lang, 'changePhoto')}
                            >
                                <UserAvatar
                                    src={user.profileImageUrl}
                                    name={user.fullName}
                                    className="size-16 rounded-full text-xl ring-2 ring-(--brand)/25"
                                />
                                <span className="absolute -bottom-0.5 -right-0.5 flex size-6 items-center justify-center rounded-full border-2 border-white bg-(--brand) text-white dark:border-zinc-900">
                                    <Camera className="size-3" />
                                </span>
                            </button>
                            <div className="min-w-0 flex-1">
                                <h1 className="flex items-center gap-1 text-[17px] font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">
                                    <span className="truncate">
                                        {user.fullName || tr(lang, 'account')}
                                    </span>
                                    {verified && (
                                        <BadgeCheck
                                            className="size-4.5 shrink-0 text-(--brand)"
                                            aria-label={tr(
                                                lang,
                                                'accountVerified',
                                            )}
                                        />
                                    )}
                                </h1>
                                {user.email && (
                                    <p className="truncate text-[13px] text-zinc-500 dark:text-zinc-400">
                                        {user.email}
                                    </p>
                                )}
                                <p className="mt-0.5 flex flex-wrap items-center gap-x-2 text-xs text-zinc-400 dark:text-zinc-500">
                                    {user.phoneNumber && (
                                        <span className="inline-flex items-center gap-1">
                                            <Phone className="size-3" />
                                            {user.phoneNumber}
                                        </span>
                                    )}
                                    {user.createdAt && (
                                        <span className="inline-flex items-center gap-1">
                                            <CalendarDays className="size-3" />
                                            {new Date(
                                                user.createdAt,
                                            ).toLocaleDateString(dateLocale, {
                                                month: 'short',
                                                year: 'numeric',
                                            })}
                                        </span>
                                    )}
                                </p>
                            </div>
                        </div>

                        {!verified && (
                            <p className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-amber-50 px-2.5 py-1 text-xs font-medium text-amber-600 dark:bg-amber-500/10 dark:text-amber-400">
                                <BadgeCheck className="size-3.5" />
                                {tr(lang, 'notVerified')}
                            </p>
                        )}

                        {/* Stats */}
                        <div className="mt-4 grid grid-cols-3 divide-x divide-zinc-200/70 rounded-xl bg-zinc-50 py-3 dark:divide-zinc-700/70 dark:bg-zinc-800/60">
                            {[
                                {
                                    href: '/account/orders',
                                    value: compactCount(orders.length),
                                    full: String(orders.length),
                                    label: tr(lang, 'totalOrders'),
                                },
                                {
                                    href: '',
                                    value: compactMoney(totalSpent),
                                    full: formatPrice(totalSpent),
                                    label: tr(lang, 'totalSpent'),
                                },
                                {
                                    href: '/account/wishlist',
                                    value: compactCount(wishlist.length),
                                    full: String(wishlist.length),
                                    label: tr(lang, 'savedItems'),
                                },
                            ].map((st) => {
                                const inner = (
                                    <>
                                        <span
                                            className="block truncate text-base font-bold tabular-nums text-zinc-900 dark:text-zinc-50"
                                            title={st.full}
                                        >
                                            {st.value}
                                        </span>
                                        <span className="block truncate text-[11px] text-zinc-500 dark:text-zinc-400">
                                            {st.label}
                                        </span>
                                    </>
                                );
                                return st.href ? (
                                    <Link
                                        key={st.label}
                                        href={st.href}
                                        className="min-w-0 px-1.5 text-center"
                                    >
                                        {inner}
                                    </Link>
                                ) : (
                                    <div
                                        key={st.label}
                                        className="min-w-0 px-1.5 text-center"
                                    >
                                        {inner}
                                    </div>
                                );
                            })}
                        </div>

                        <button
                            type="button"
                            onClick={() => setEditOpen(true)}
                            className="mt-3 flex h-10 w-full items-center justify-center gap-2 rounded-xl bg-zinc-100 text-sm font-semibold text-zinc-800 transition active:scale-[0.98] hover:text-(--brand) dark:bg-zinc-800 dark:text-zinc-100"
                        >
                            <Pencil className="size-4" />
                            {tr(lang, 'editProfile')}
                        </button>
                    </div>

                    {/* Log out — desktop sits under the profile card */}
                    <LogoutButton
                        lang={lang}
                        className="max-lg:hidden"
                        onClick={() =>
                            void logout().then(() => router.push('/'))
                        }
                    />
                </aside>

                {/* ── Activity + settings ──────────────────────────────── */}
                <main className="mt-5 min-w-0 space-y-5 lg:mt-0">
                    {firstName && (
                        <p className="text-xl font-bold tracking-tight text-zinc-900 max-lg:hidden dark:text-zinc-100">
                            {tr(lang, 'hiName').replace('{name}', firstName)} 👋
                        </p>
                    )}

                    {/* Verify-email prompt — only when there's an email that isn't verified */}
                    {user.email && !user.emailVerifiedAt && (
                        <button
                            type="button"
                            onClick={() => setEmailVerifyOpen(true)}
                            className="flex w-full items-center gap-3 rounded-2xl bg-amber-50 px-4 py-3 text-left ring-1 ring-amber-200 transition-colors hover:bg-amber-100 dark:bg-amber-500/10 dark:ring-amber-500/25 dark:hover:bg-amber-500/15"
                        >
                            <RowIcon className="bg-amber-500 text-white">
                                <Mail />
                            </RowIcon>
                            <span className="min-w-0 flex-1">
                                <span className="block text-sm font-semibold text-amber-800 dark:text-amber-300">
                                    {tr(lang, 'emailNotVerified')}
                                </span>
                                <span className="block truncate text-xs text-amber-600/90 dark:text-amber-400/80">
                                    {user.email}
                                </span>
                            </span>
                            <span className="shrink-0 rounded-full bg-(--brand) px-3 py-1.5 text-xs font-bold text-white">
                                {tr(lang, 'verifyNow')}
                            </span>
                        </button>
                    )}

                    {/* My orders: status shortcuts + recent orders */}
                    <section>
                        <SectionHead
                            title={tr(lang, 'myOrders')}
                            action={
                                orders.length > 0 && (
                                    <Link
                                        href="/account/orders"
                                        className="inline-flex items-center gap-0.5 text-[13px] font-semibold text-(--brand)"
                                    >
                                        {tr(lang, 'viewAll')}
                                        <ChevronRight className="size-3.5" />
                                    </Link>
                                )
                            }
                        />
                        <div className={groupCard}>
                            <div className="grid grid-cols-4 border-b border-zinc-100 px-1 py-3.5 dark:border-zinc-800">
                                {statusTiles.map(({ key, Icon, statuses }) => {
                                    const n = orders.filter((o) =>
                                        statuses.includes(o.status),
                                    ).length;
                                    return (
                                        <Link
                                            key={key}
                                            href="/account/orders"
                                            className="flex min-w-0 flex-col items-center gap-1.5 px-0.5 transition-transform active:scale-95"
                                        >
                                            <span className="relative flex size-10 items-center justify-center rounded-full bg-(--brand)/12 text-(--brand)">
                                                <Icon className="size-5" />
                                                {n > 0 && (
                                                    <span className="absolute -right-1 -top-1 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-(--brand) px-1 text-[10px] font-bold leading-none text-white ring-2 ring-white dark:ring-zinc-900">
                                                        {n > 99 ? '99+' : n}
                                                    </span>
                                                )}
                                            </span>
                                            <span className="w-full truncate text-center text-[11px] font-medium text-zinc-700 dark:text-zinc-300">
                                                {tr(lang, key)}
                                            </span>
                                        </Link>
                                    );
                                })}
                            </div>
                            {ordersLoading ? (
                                <div className="space-y-3 p-4">
                                    {[0, 1].map((i) => (
                                        <div
                                            key={i}
                                            className="h-11 animate-pulse rounded-xl bg-zinc-100 dark:bg-zinc-800"
                                        />
                                    ))}
                                </div>
                            ) : recentOrders.length === 0 ? (
                                <div className="flex flex-col items-center px-5 py-7 text-center">
                                    <p className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                                        {tr(lang, 'noOrders')}
                                    </p>
                                    <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
                                        {tr(lang, 'noOrdersHint')}
                                    </p>
                                    <Link
                                        href="/"
                                        className="mt-4 rounded-full bg-(--brand) px-5 py-2 text-sm font-semibold text-white transition active:scale-[0.97]"
                                    >
                                        {tr(lang, 'continueShopping')}
                                    </Link>
                                </div>
                            ) : (
                                recentOrders.map((o) => (
                                    <SettingsRow
                                        key={o.id}
                                        href={`/account/orders/${o.id}`}
                                        icon={
                                            <RowIcon className="bg-zinc-100 text-zinc-500 dark:bg-zinc-800 dark:text-zinc-400">
                                                <Package />
                                            </RowIcon>
                                        }
                                        title={
                                            <span className="font-semibold">
                                                {o.orderNumber}
                                            </span>
                                        }
                                        subtitle={new Date(
                                            o.createdAt,
                                        ).toLocaleDateString(dateLocale, {
                                            day: 'numeric',
                                            month: 'short',
                                            year: 'numeric',
                                        })}
                                        right={
                                            <span className="flex shrink-0 flex-col items-end gap-1">
                                                <span className="text-sm font-bold tabular-nums text-zinc-900 dark:text-zinc-100">
                                                    {formatPrice(o.grandTotal)}
                                                </span>
                                                <span
                                                    className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${ORDER_STATUS_STYLE[o.status] ?? 'bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300'}`}
                                                >
                                                    {orderStatusLabel(
                                                        lang,
                                                        o.status,
                                                    )}
                                                </span>
                                            </span>
                                        }
                                    />
                                ))
                            )}
                        </div>
                    </section>

                    {/* My coupons — codes this customer is eligible for */}
                    <div className="[&>section]:mt-0 empty:hidden">
                        <PromoOffers
                            promos={coupons}
                            lang={lang}
                            title={tr(lang, 'myCoupons')}
                            subtitle={tr(lang, 'myCouponsSub')}
                        />
                    </div>

                    {/* Saved addresses */}
                    <section>
                        <SectionHead
                            title={tr(lang, 'savedAddresses')}
                            action={
                                <button
                                    type="button"
                                    onClick={() =>
                                        setAddrModal({ editing: null })
                                    }
                                    className="inline-flex h-8 items-center gap-1 rounded-full bg-(--brand) px-3.5 text-xs font-semibold text-white shadow-sm shadow-(--brand)/30 transition-all hover:opacity-90 active:scale-95"
                                >
                                    <Plus
                                        className="size-3.5"
                                        strokeWidth={2.5}
                                    />
                                    {tr(lang, 'addAddress')}
                                </button>
                            }
                        />
                        <div className={groupCard}>
                            {addresses.length === 0 ? (
                                <SettingsRow
                                    onClick={() =>
                                        setAddrModal({ editing: null })
                                    }
                                    icon={
                                        <RowIcon>
                                            <Plus />
                                        </RowIcon>
                                    }
                                    title={tr(lang, 'noAddressYet')}
                                    titleClassName="text-zinc-500 dark:text-zinc-400"
                                />
                            ) : (
                                addresses.map((a) => (
                                    <SettingsRow
                                        key={a.id}
                                        icon={
                                            <RowIcon
                                                className={
                                                    a.isDefaultShipping
                                                        ? 'bg-(--brand) text-white'
                                                        : undefined
                                                }
                                            >
                                                <MapPin />
                                            </RowIcon>
                                        }
                                        title={
                                            <span className="flex items-center gap-1.5">
                                                <span className="truncate font-semibold">
                                                    {a.label || a.recipientName}
                                                </span>
                                                {a.isDefaultShipping && (
                                                    <span className="shrink-0 rounded-full bg-(--brand)/12 px-2 py-0.5 text-[10px] font-bold text-(--brand)">
                                                        {tr(
                                                            lang,
                                                            'defaultAddress',
                                                        )}
                                                    </span>
                                                )}
                                            </span>
                                        }
                                        subtitle={
                                            <span className="line-clamp-2">
                                                {[
                                                    a.label
                                                        ? a.recipientName
                                                        : '',
                                                    a.recipientPhone,
                                                    a.streetAddress,
                                                    a.landmark,
                                                ]
                                                    .filter(Boolean)
                                                    .join(' · ')}
                                            </span>
                                        }
                                        right={
                                            <span className="flex shrink-0 items-center gap-1.5">
                                                <button
                                                    type="button"
                                                    onClick={() =>
                                                        setAddrModal({
                                                            editing: a,
                                                        })
                                                    }
                                                    aria-label={tr(
                                                        lang,
                                                        'edit',
                                                    )}
                                                    className="flex size-9 items-center justify-center rounded-full bg-zinc-100 text-zinc-600 transition-all hover:bg-(--brand)/12 hover:text-(--brand) active:scale-95 dark:bg-zinc-800 dark:text-zinc-300"
                                                >
                                                    <Pencil className="size-4" />
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() =>
                                                        deleteAddress(a.id)
                                                    }
                                                    aria-label={tr(
                                                        lang,
                                                        'delete',
                                                    )}
                                                    className="flex size-9 items-center justify-center rounded-full bg-red-50 text-red-500 transition-all hover:bg-red-100 active:scale-95 dark:bg-red-500/15 dark:text-red-400 dark:hover:bg-red-500/25"
                                                >
                                                    <Trash2 className="size-4" />
                                                </button>
                                            </span>
                                        }
                                    />
                                ))
                            )}
                        </div>
                    </section>

                    {/* Sign-in & security: password + connected accounts */}
                    <section>
                        <SectionHead title={tr(lang, 'accountSecurity')} />
                        {connectError && (
                            <p className="mb-2 rounded-xl bg-red-50 px-3 py-2 text-sm font-medium text-red-600 dark:bg-red-500/10 dark:text-red-400">
                                {connectError}
                            </p>
                        )}
                        <div className={groupCard}>
                            {hasPassword && (
                                <SettingsRow
                                    onClick={() => setPwOpen(true)}
                                    icon={
                                        <RowIcon className="bg-zinc-500 text-white">
                                            <KeyRound />
                                        </RowIcon>
                                    }
                                    title={tr(lang, 'changePassword')}
                                />
                            )}
                            <ProviderStatusRow
                                provider="email"
                                label={tr(lang, 'providerEmail')}
                                connected={linked('email')}
                                lang={lang}
                            />
                            {connectable
                                .filter((c) => c.available)
                                .map((c) => {
                                    const isLinked = linked(c.provider);
                                    return (
                                        <ProviderStatusRow
                                            key={c.provider}
                                            provider={c.provider}
                                            label={providerName(c.provider)}
                                            connected={isLinked}
                                            lang={lang}
                                            onDisconnect={
                                                isLinked && linkedCount > 1
                                                    ? () =>
                                                          disconnect(c.provider)
                                                    : undefined
                                            }
                                            connectSlot={
                                                isLinked
                                                    ? undefined
                                                    : connectButton(c.provider)
                                            }
                                        />
                                    );
                                })}
                        </div>
                        <p className="px-4 pt-1.5 text-xs text-zinc-500 dark:text-zinc-400">
                            {tr(lang, 'connectHint')}
                        </p>
                    </section>

                    {/* Language + dark mode — phones only; the desktop header has them. */}
                    <section className="md:hidden">
                        <SectionHead title={tr(lang, 'preferences')} />
                        <div className={groupCard}>
                            <SettingsRow
                                icon={
                                    <RowIcon className="bg-blue-500 text-white">
                                        <Globe />
                                    </RowIcon>
                                }
                                title={tr(lang, 'language')}
                                right={<LanguageSegment lang={lang} />}
                            />
                            <SettingsRow
                                icon={
                                    <RowIcon className="bg-indigo-500 text-white">
                                        <Moon />
                                    </RowIcon>
                                }
                                title={tr(lang, 'darkMode')}
                                right={<DarkModeSwitch lang={lang} />}
                            />
                        </div>
                    </section>

                    <LogoutButton
                        lang={lang}
                        className="lg:hidden"
                        onClick={() =>
                            void logout().then(() => router.push('/'))
                        }
                    />
                </main>
            </div>

            {editOpen && (
                <ProfileEditSheet
                    lang={lang}
                    userId={user.id}
                    initialName={user.fullName ?? ''}
                    initialEmail={user.email ?? ''}
                    initialPhone={user.phoneNumber ?? ''}
                    initialAvatar={user.profileImageUrl}
                    onClose={() => setEditOpen(false)}
                    onSaved={() => refreshUser()}
                />
            )}
            {pwOpen && (
                <ChangePasswordModal
                    lang={lang}
                    authFetch={authFetch}
                    onClose={() => setPwOpen(false)}
                    onChanged={() => {
                        void logout().then(() => router.push('/account/login'));
                    }}
                />
            )}
            {user.email && (
                <EmailVerifyModal
                    lang={lang}
                    email={user.email}
                    open={emailVerifyOpen}
                    onClose={() => setEmailVerifyOpen(false)}
                    onVerified={() => {
                        setEmailVerifyOpen(false);
                        void refreshUser();
                    }}
                />
            )}
            {addrModal && (
                <AddressForm
                    lang={lang}
                    defaultName={user.fullName ?? ''}
                    defaultPhone={user.phoneNumber ?? ''}
                    initial={addrModal.editing ?? undefined}
                    onClose={() => setAddrModal(null)}
                    onSaved={() => {
                        setAddrModal(null);
                        void loadAddresses();
                    }}
                />
            )}
        </div>
    );
}

/** Section title (+ optional action) above a grouped card, iOS-style. */
function SectionHead({
    title,
    action,
}: {
    title: string;
    action?: React.ReactNode;
}) {
    return (
        <div className="flex min-h-8 items-center justify-between gap-3 pb-1.5 pl-4 pr-1">
            <h2 className="text-[12px] font-medium uppercase tracking-wide text-zinc-500 dark:text-zinc-400">
                {title}
            </h2>
            {action}
        </div>
    );
}

/** iOS-style destructive row: a card with red, centred "Log out". */
function LogoutButton({
    lang,
    className = '',
    onClick,
}: {
    lang: Lang;
    className?: string;
    onClick: () => void;
}) {
    return (
        <button
            type="button"
            onClick={onClick}
            className={cn(
                groupCard,
                'flex h-12 w-full items-center justify-center gap-2 text-[15px] font-semibold text-red-500 transition-colors active:bg-red-50 dark:text-red-400 dark:active:bg-red-500/10',
                className,
            )}
        >
            <LogOut className="size-4" />
            {tr(lang, 'logout')}
        </button>
    );
}

/** Loading placeholder mirroring the two-column layout. */
function AccountSkeleton() {
    const block =
        'rounded-2xl border border-zinc-100 bg-white dark:border-zinc-800 dark:bg-zinc-900';
    return (
        <div className="mx-auto max-w-5xl animate-pulse px-4 pb-10 pt-4 md:pt-8">
            <div className="mb-4 h-4 w-16 rounded bg-zinc-200 max-md:hidden dark:bg-zinc-800" />
            <div className="lg:grid lg:grid-cols-[300px_minmax(0,1fr)] lg:gap-6">
                <div className={`${block} overflow-hidden rounded-3xl`}>
                    <div className="h-24 bg-zinc-200 dark:bg-zinc-800" />
                    <div className="-mt-12 flex flex-col items-center gap-3 px-5 pb-5">
                        <div className="size-24 rounded-full bg-zinc-200 ring-4 ring-white dark:bg-zinc-700 dark:ring-zinc-900" />
                        <div className="h-5 w-36 rounded bg-zinc-200 dark:bg-zinc-800" />
                        <div className="h-4 w-48 rounded bg-zinc-200 dark:bg-zinc-800" />
                        <div className="mt-2 h-10 w-full rounded-xl bg-zinc-100 dark:bg-zinc-800" />
                    </div>
                </div>
                <div className="mt-5 space-y-6 lg:mt-0">
                    <div className="grid grid-cols-3 gap-3">
                        {[0, 1, 2].map((i) => (
                            <div key={i} className={`${block} h-28`} />
                        ))}
                    </div>
                    <div className={`${block} h-56`} />
                    <div className={`${block} h-40`} />
                </div>
            </div>
        </div>
    );
}

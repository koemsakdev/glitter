'use client';

import type { LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import { AuthIllustration } from '@/components/auth/auth-illustration';
import { tr, type Lang } from '@/lib/locale';

/** Shared frame for the login & register screens — a centred card with the
 *  store logo and decorative brand glow. No in-form back button: on desktop the
 *  top navbar handles navigation, and on mobile the native MobileHeader shows a
 *  back button — so an extra one here would just be clutter. */
export function AuthShell({
    lang = 'en',
    logoUrl,
    brandName,
    title,
    subtitle,
    children,
}: {
    lang?: Lang;
    logoUrl?: string | null;
    brandName?: string;
    title: string;
    subtitle: string;
    children: ReactNode;
}) {
    const logo = (size: string) => (
        <span
            className={`flex ${size} shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-white ring-1 ring-black/5`}
        >
            {logoUrl ? (
                <img // eslint-disable-line @next/next/no-img-element
                    src={logoUrl}
                    alt={brandName ?? ''}
                    className="size-full object-cover"
                />
            ) : (
                <span className="text-2xl font-black text-(--brand)">
                    {(brandName ?? 'G').charAt(0).toUpperCase()}
                </span>
            )}
        </span>
    );

    return (
        // Phones: one compact card between the header and the tab bar.
        // Large screens: a card with the form on the left and the
        // illustration on the right — sized to fit the screen, no scrolling.
        <div className="mx-auto flex min-h-[calc(100dvh-4rem)] w-full max-w-sm flex-col justify-center px-4 pb-[calc(env(safe-area-inset-bottom)+5.5rem)] pt-4 md:min-h-[calc(100dvh-5rem)] md:max-w-4xl md:px-6 md:py-8">
            <div className="overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-sm md:grid md:grid-cols-2 dark:border-zinc-800 dark:bg-zinc-950">
                <div className="p-6 md:p-10">
                    <div className="text-center">
                        <span className="mx-auto mb-3 block w-fit">
                            {logo('size-10')}
                        </span>
                        <h1 className="text-2xl font-bold tracking-tight text-zinc-900 dark:text-zinc-50">
                            {title}
                        </h1>
                        <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
                            {subtitle}
                        </p>
                    </div>
                    {children}
                </div>

                {/* Illustration — large screens only, on a soft tint of the
                    theme colour (deep in dark mode). */}
                <aside className="relative hidden items-center justify-center overflow-hidden bg-[color-mix(in_oklab,var(--brand),white_86%)] p-10 md:flex dark:bg-[color-mix(in_oklab,var(--brand),#09090b_82%)]">
                    <div
                        aria-hidden
                        className="pointer-events-none absolute inset-0"
                        style={{
                            background:
                                'radial-gradient(60% 50% at 50% 45%, color-mix(in oklab, var(--brand), transparent 70%), transparent 70%)',
                        }}
                    />
                    {/* Blend the left edge into the form's background (white /
                        zinc-950) so the two halves meet without a line. */}
                    <div
                        aria-hidden
                        className="pointer-events-none absolute inset-y-0 left-0 w-2/5 dark:hidden"
                        style={{
                            background:
                                'linear-gradient(to right, #ffffff, rgba(255,255,255,0))',
                        }}
                    />
                    <div
                        aria-hidden
                        className="pointer-events-none absolute inset-y-0 left-0 hidden w-2/5 dark:block"
                        style={{
                            background:
                                'linear-gradient(to right, #09090b, rgba(9,9,11,0))',
                        }}
                    />
                    <div className="relative w-full max-w-[340px] text-center">
                        <AuthIllustration className="w-full" />
                        <p className="mt-6 text-lg font-bold tracking-tight text-zinc-800 dark:text-zinc-100">
                            {tr(lang, 'authSideTitle')}
                        </p>
                        <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
                            {tr(lang, 'guestPerk1')} · {tr(lang, 'guestPerk2')}
                        </p>
                    </div>
                </aside>
            </div>
        </div>
    );
}

/**
 * One labelled auth input with its leading icon, an optional control on the
 * right (show password) and the field's own error under it.
 */
export function AuthField({
    id,
    label,
    error,
    trailing,
    children,
}: {
    id: string;
    label: string;
    /** Kept for older callers; inputs no longer show a leading icon. */
    icon?: LucideIcon;
    error?: string;
    trailing?: ReactNode;
    /** The <input>, given `id`, `aria-invalid` and `authInputCls(error)`. */
    children: ReactNode;
}) {
    return (
        <div>
            <label
                htmlFor={id}
                className="mb-1.5 block text-sm font-medium text-zinc-900 dark:text-zinc-100"
            >
                {label}
            </label>
            <div className="relative">
                {children}
                {trailing}
            </div>
            {error && (
                <p
                    id={`${id}-error`}
                    className="mt-1.5 text-xs font-medium text-red-600 dark:text-red-400"
                >
                    {error}
                </p>
            )}
        </div>
    );
}

/** Red outline for an input that needs fixing. */
export const authInputErrorCls =
    'border-red-400! hover:border-red-400! focus:border-red-500! focus:ring-red-500/15! dark:border-red-500/70!';

/** Shared input styling for the auth forms (shadcn-style: compact, square-ish, brand focus ring). */
export const authInputCls =
    'h-10 w-full rounded-lg border border-zinc-200 bg-white px-3 text-sm text-zinc-900 shadow-xs outline-none transition placeholder:text-zinc-400 hover:border-zinc-300 focus:border-(--brand) focus:ring-[3px] focus:ring-(--brand)/20 dark:border-zinc-800 dark:bg-zinc-900/50 dark:text-zinc-100 dark:placeholder:text-zinc-500 dark:hover:border-zinc-700';

/**
 * Primary form button (Log in / Sign up / Verify). Same 40px height and
 * corner radius as the inputs and the Google button, so they line up.
 */
export const authPrimaryBtnCls =
    'flex h-10 w-full items-center justify-center gap-2 rounded-lg bg-(--brand) px-5 text-sm font-semibold text-white shadow-xs transition-[background-color,transform] hover:bg-[color-mix(in_oklab,var(--brand),black_12%)] active:scale-[0.99] disabled:opacity-60';

/** Shared social-login button styling — matches authInputCls (height, radius, border). */
export const authSocialBtnCls =
    'relative flex h-10 w-full items-center justify-center gap-2.5 overflow-hidden rounded-lg border border-zinc-200 bg-white px-4 text-sm font-semibold shadow-xs text-zinc-700 transition hover:border-zinc-300 hover:bg-zinc-50 focus-within:border-(--brand) focus-within:ring-2 focus-within:ring-(--brand)/20 disabled:opacity-60 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-200 dark:hover:border-zinc-700 dark:hover:bg-zinc-900';

/** Compact pill variant for the connected-accounts rows. */
export const authSocialCompactBtnCls =
    'relative inline-flex h-9 items-center justify-center gap-1.5 overflow-hidden rounded-lg border border-zinc-200 bg-white px-3 text-xs font-semibold text-zinc-700 transition hover:border-zinc-300 hover:bg-zinc-50 focus-within:ring-2 focus-within:ring-(--brand)/20 disabled:opacity-60 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-200 dark:hover:bg-zinc-900';

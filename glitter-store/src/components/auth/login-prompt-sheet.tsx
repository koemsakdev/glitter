'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Heart, Star } from 'lucide-react';
import { ResponsiveModal } from '@/components/ui/responsive-modal';
import { useLang } from '@/lib/lang-context';
import { tr } from '@/lib/locale';

/**
 * "Log in to continue" — a small sheet for actions that need an account
 * (save to wishlist, write a review), so the shopper isn't thrown off the
 * page. Log in / Sign up bring them back here afterwards.
 */
export function LoginPromptSheet({
    open,
    onClose,
    reason,
}: {
    open: boolean;
    onClose: () => void;
    reason: 'wishlist' | 'review';
}) {
    const { lang } = useLang();
    const pathname = usePathname();
    const next = encodeURIComponent(pathname || '/');
    const Icon = reason === 'wishlist' ? Heart : Star;

    return (
        <ResponsiveModal
            open={open}
            onOpenChange={(o) => !o && onClose()}
            title={tr(lang, 'loginPromptTitle')}
            className="sm:max-w-sm"
        >
            <div className="flex flex-col items-center px-6 pb-6 pt-6 text-center">
                <span className="flex size-14 items-center justify-center rounded-full bg-(--brand)/10 text-(--brand)">
                    <Icon className="size-6" />
                </span>
                <h2 className="mt-4 text-lg font-bold tracking-tight text-zinc-900 dark:text-zinc-100">
                    {tr(lang, 'loginPromptTitle')}
                </h2>
                <p className="mt-1.5 max-w-xs text-sm text-zinc-500 dark:text-zinc-400">
                    {tr(
                        lang,
                        reason === 'wishlist'
                            ? 'loginPromptWishlist'
                            : 'loginPromptReview',
                    )}
                </p>
                <div className="mt-6 grid w-full gap-2.5">
                    <Link
                        href={`/account/login?next=${next}`}
                        onClick={onClose}
                        className="flex h-11 items-center justify-center rounded-full bg-(--brand) text-sm font-semibold text-white transition-[background-color] hover:bg-[color-mix(in_oklab,var(--brand),black_12%)]"
                    >
                        {tr(lang, 'login')}
                    </Link>
                    <Link
                        href={`/account/register?next=${next}`}
                        onClick={onClose}
                        className="flex h-11 items-center justify-center rounded-full border border-zinc-200 text-sm font-semibold text-zinc-700 transition-colors hover:border-zinc-300 hover:bg-zinc-50 dark:border-zinc-700 dark:text-zinc-200 dark:hover:bg-zinc-800"
                    >
                        {tr(lang, 'register')}
                    </Link>
                    <button
                        type="button"
                        onClick={onClose}
                        className="mt-1 text-sm font-medium text-zinc-500 transition-colors hover:text-zinc-800 dark:text-zinc-400 dark:hover:text-zinc-100"
                    >
                        {tr(lang, 'notNow')}
                    </button>
                </div>
            </div>
        </ResponsiveModal>
    );
}

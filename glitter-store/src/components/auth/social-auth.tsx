'use client';

import { FacebookSignInButton } from '@/components/auth/facebook-sign-in-button';
import { GoogleSignInButton } from '@/components/auth/google-sign-in-button';
import { tr, type Lang } from '@/lib/locale';

// Telegram sign-in is disabled for now: Google, Facebook + email/password.
const HAS_GOOGLE = Boolean(process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID);
const HAS_FACEBOOK = Boolean(process.env.NEXT_PUBLIC_FACEBOOK_APP_ID);

export function SocialAuth({
    lang,
    onError,
    returnTo,
}: {
    lang: Lang;
    onError?: (message: string) => void;
    /** Where to go after signing in (default: the account page). */
    returnTo?: string;
}) {
    if (!HAS_GOOGLE && !HAS_FACEBOOK) return null;
    // No specific page to return to (e.g. from the wishlist)? Go home.
    const dest = !returnTo || returnTo === '/account' ? '/' : returnTo;

    return (
        <div className="mt-6 space-y-4">
            <div className="flex items-center gap-3 text-xs text-zinc-500 dark:text-zinc-400">
                <span className="h-px flex-1 bg-zinc-200 dark:bg-zinc-800" />
                {tr(lang, 'orContinueWith')}
                <span className="h-px flex-1 bg-zinc-200 dark:bg-zinc-800" />
            </div>
            {/* Provider row: icon-only buttons, side by side. */}
            <div
                className={`grid gap-3 ${HAS_GOOGLE && HAS_FACEBOOK ? 'grid-cols-2' : ''}`}
            >
                <GoogleSignInButton
                    lang={lang}
                    onError={onError}
                    returnTo={dest}
                />
                <FacebookSignInButton
                    lang={lang}
                    onError={onError}
                    returnTo={dest}
                />
            </div>
        </div>
    );
}

'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { GoogleOAuthProvider, useGoogleLogin } from '@react-oauth/google';
import { Loader2 } from 'lucide-react';
import { FcGoogle } from 'react-icons/fc';
import {
    authSocialBtnCls,
    authSocialCompactBtnCls,
} from '@/components/auth/auth-shell';
import { SignInOverlay } from '@/components/auth/sign-in-overlay';
import { useAuth } from '@/lib/auth';
import { useLang } from '@/lib/lang-context';
import { tr, type Lang } from '@/lib/locale';

const CLIENT_ID = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID;

type Props = {
    lang: Lang;
    /** 'link' connects Google to the current account instead of signing in. */
    mode?: 'login' | 'link';
    onError?: (message: string) => void;
    /** Small "Connect" button for the connected-accounts rows. */
    compact?: boolean;
    /** Where to go after signing in (default: the account page). */
    returnTo?: string;
};

/**
 * "Continue with Google" — our own button (matches the form), opening
 * Google's sign-in popup through @react-oauth/google.
 */
export function GoogleSignInButton(props: Props) {
    if (!CLIENT_ID) return null;
    return (
        <GoogleOAuthProvider clientId={CLIENT_ID}>
            <GoogleButton {...props} />
        </GoogleOAuthProvider>
    );
}

function GoogleButton({
    lang: initialLang,
    mode = 'login',
    onError,
    compact = false,
    returnTo = '/account',
}: Props) {
    const { lang } = useLang(initialLang);
    const router = useRouter();
    const { loginWithGoogle, linkProvider } = useAuth();
    const [busy, setBusy] = useState(false);
    const [signedIn, setSignedIn] = useState(false);
    const [error, setError] = useState('');

    function fail(message: string) {
        setBusy(false);
        setError(message);
        onError?.(message);
    }

    const signIn = useGoogleLogin({
        onSuccess: async ({ access_token }) => {
            try {
                if (mode === 'link') {
                    await linkProvider('google', { accessToken: access_token });
                    setBusy(false);
                    return;
                }
                await loginWithGoogle(access_token);
                setSignedIn(true);
                router.replace(returnTo);
            } catch (e) {
                fail(e instanceof Error ? e.message : tr(lang, 'googleFailed'));
            }
        },
        onError: () => fail(tr(lang, 'googleFailed')),
        // Popup closed or blocked — just let them try again.
        onNonOAuthError: () => setBusy(false),
    });

    const icon = compact ? 'size-4' : 'size-5';
    return (
        <div className={compact ? 'inline-flex flex-col' : 'w-full'}>
            <button
                type="button"
                disabled={busy}
                onClick={() => {
                    setError('');
                    setBusy(true);
                    signIn();
                }}
                className={compact ? authSocialCompactBtnCls : authSocialBtnCls}
                // Icon-only on the login/register row; name kept for screen
                // readers and as a hover tooltip.
                title={compact ? undefined : tr(lang, 'continueWithGoogle')}
            >
                {busy ? (
                    <Loader2 className={`${icon} animate-spin text-zinc-400`} />
                ) : (
                    <FcGoogle className={`${icon} shrink-0`} />
                )}
                <span className={compact ? undefined : 'sr-only'}>
                    {tr(lang, compact ? 'connect' : 'continueWithGoogle')}
                </span>
            </button>
            {error && !onError && (
                <p className="mt-2 text-center text-xs font-medium text-red-600 dark:text-red-400">
                    {error}
                </p>
            )}
            <SignInOverlay lang={lang} phase={signedIn ? 'done' : 'idle'} />
        </div>
    );
}

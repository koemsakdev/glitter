'use client';

import { useRouter } from 'next/navigation';
import { useState, useSyncExternalStore } from 'react';
import FacebookLogin, {
    isFacebookApp,
} from '@greatsumini/react-facebook-login';
import { Loader2 } from 'lucide-react';
import { FaFacebook } from 'react-icons/fa';
import {
    authSocialBtnCls,
    authSocialCompactBtnCls,
} from '@/components/auth/auth-shell';
import { SignInOverlay } from '@/components/auth/sign-in-overlay';
import { useAuth } from '@/lib/auth';
import { useLang } from '@/lib/lang-context';
import { tr, type Lang } from '@/lib/locale';

const APP_ID = process.env.NEXT_PUBLIC_FACEBOOK_APP_ID;

type Props = {
    lang: Lang;
    /** 'link' connects Facebook to the current account instead of signing in. */
    mode?: 'login' | 'link';
    onError?: (message: string) => void;
    /** Small "Connect" button for the connected-accounts rows. */
    compact?: boolean;
    /** Where to go after signing in (default: the account page). */
    returnTo?: string;
};

const noop = () => () => {};

/**
 * "Continue with Facebook": our own button (matches the Google one), opening
 * Facebook's login popup through @greatsumini/react-facebook-login.
 */
export function FacebookSignInButton({
    lang: initialLang,
    mode = 'login',
    onError,
    compact = false,
    returnTo = '/account',
}: Props) {
    const { lang } = useLang(initialLang);
    const router = useRouter();
    const { loginWithFacebook, linkProvider } = useAuth();
    const [busy, setBusy] = useState(false);
    const [signedIn, setSignedIn] = useState(false);
    const [error, setError] = useState('');
    // Facebook's in-app browser (Messenger links) can't open popups, so the
    // library redirects there instead.
    const inFacebookApp = useSyncExternalStore(
        noop,
        isFacebookApp,
        () => false,
    );

    if (!APP_ID) return null;

    function fail(message: string) {
        setBusy(false);
        setError(message);
        onError?.(message);
    }

    async function finish(accessToken: string) {
        try {
            if (mode === 'link') {
                await linkProvider('facebook', { accessToken });
                setBusy(false);
                return;
            }
            await loginWithFacebook(accessToken);
            setSignedIn(true);
            router.replace(returnTo);
        } catch (e) {
            fail(e instanceof Error ? e.message : tr(lang, 'facebookFailed'));
        }
    }

    const icon = compact ? 'size-4' : 'size-5';
    return (
        <div className={compact ? 'inline-flex flex-col' : 'w-full'}>
            <FacebookLogin
                appId={APP_ID}
                language={lang === 'km' ? 'km_KH' : 'en_US'}
                scope="public_profile,email"
                initParams={{ version: 'v21.0' }}
                useRedirect={inFacebookApp}
                onSuccess={({ accessToken }) => void finish(accessToken)}
                onFail={({ status }) =>
                    // Closing the popup isn't an error, just let them retry.
                    status === 'loginCancelled'
                        ? setBusy(false)
                        : fail(tr(lang, 'facebookFailed'))
                }
                render={({ onClick }) => (
                    <button
                        type="button"
                        disabled={busy}
                        onClick={() => {
                            setError('');
                            setBusy(true);
                            onClick?.();
                        }}
                        className={
                            compact ? authSocialCompactBtnCls : authSocialBtnCls
                        }
                        title={
                            compact
                                ? undefined
                                : tr(lang, 'continueWithFacebook')
                        }
                    >
                        {busy ? (
                            <Loader2
                                className={`${icon} animate-spin text-zinc-400`}
                            />
                        ) : (
                            <FaFacebook
                                className={`${icon} shrink-0 text-[#1877F2]`}
                            />
                        )}
                        <span className={compact ? undefined : 'sr-only'}>
                            {tr(
                                lang,
                                compact ? 'connect' : 'continueWithFacebook',
                            )}
                        </span>
                    </button>
                )}
            />
            {error && !onError && (
                <p className="mt-2 text-center text-xs font-medium text-red-600 dark:text-red-400">
                    {error}
                </p>
            )}
            <SignInOverlay lang={lang} phase={signedIn ? 'done' : 'idle'} />
        </div>
    );
}

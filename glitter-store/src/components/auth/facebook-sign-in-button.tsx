'use client';

import { useRouter } from 'next/navigation';
import {
    useEffect,
    useEffectEvent,
    useState,
    useSyncExternalStore,
} from 'react';
import FacebookLogin, {
    isFacebookApp,
} from '@greatsumini/react-facebook-login';
import { Loader2 } from 'lucide-react';
import { FaFacebook } from 'react-icons/fa';
import {
    authSocialBtnCls,
    authSocialCompactBtnCls,
} from '@/components/auth/auth-shell';
import {
    SignInOverlay,
    type SignInPhase,
} from '@/components/auth/sign-in-overlay';
import { useAuth } from '@/lib/auth';
import {
    startFacebookRedirect,
    takeFacebookReturn,
} from '@/lib/facebook-redirect';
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
/** Phones/tablets and Facebook's in-app browser: popups work badly there. */
const prefersRedirect = () =>
    isFacebookApp() || matchMedia('(pointer: coarse)').matches;

/**
 * "Continue with Facebook": our own button (matches the Google one). On a
 * computer it opens Facebook's login popup (@greatsumini/react-facebook-login);
 * on a phone the whole page goes to Facebook and comes back signed in.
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
    const [phase, setPhase] = useState<SignInPhase>('idle');
    const [error, setError] = useState('');
    const redirect = useSyncExternalStore(noop, prefersRedirect, () => false);

    function fail(message: string) {
        setBusy(false);
        setError(message);
        onError?.(message);
    }

    async function finish(accessToken: string, goTo = returnTo) {
        try {
            if (mode === 'link') {
                await linkProvider('facebook', { accessToken });
                setBusy(false);
                return;
            }
            setPhase('signing');
            await loginWithFacebook(accessToken);
            setPhase('done');
            router.replace(goTo);
        } catch (e) {
            setPhase('idle');
            fail(e instanceof Error ? e.message : tr(lang, 'facebookFailed'));
        }
    }

    // Back from Facebook's login page (phone redirect flow): finish signing in.
    const onReturn = useEffectEvent((accessToken: string, goTo: string) => {
        void finish(accessToken, goTo);
    });
    useEffect(() => {
        if (mode !== 'login') return;
        const back = takeFacebookReturn();
        if (back && 'accessToken' in back)
            queueMicrotask(() => onReturn(back.accessToken, back.returnTo));
    }, [mode]);

    if (!APP_ID) return null;
    const appId = APP_ID;

    const icon = compact ? 'size-4' : 'size-5';
    return (
        <div className={compact ? 'inline-flex flex-col' : 'w-full'}>
            <FacebookLogin
                appId={appId}
                language={lang === 'km' ? 'km_KH' : 'en_US'}
                scope="public_profile,email"
                initParams={{ version: 'v21.0' }}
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
                            // Connecting from the account page stays a popup:
                            // only the login/register pages are redirect URIs.
                            if (redirect && mode === 'login')
                                startFacebookRedirect(appId, returnTo);
                            else onClick?.();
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
            <SignInOverlay lang={lang} phase={phase} />
        </div>
    );
}

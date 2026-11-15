'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { Eye, EyeOff, Loader2 } from 'lucide-react';
import { SocialAuth } from '@/components/auth/social-auth';
import {
    AuthField,
    AuthShell,
    authInputCls,
    authInputErrorCls,
    authPrimaryBtnCls,
} from '@/components/auth/auth-shell';
import { fieldErrors, loginSchema } from '@/lib/validation';
import { VerifyEmailStep } from '@/components/auth/verify-email-step';
import {
    SignInOverlay,
    type SignInPhase,
} from '@/components/auth/sign-in-overlay';
import { EmailNotVerifiedError, useAuth } from '@/lib/auth';
import { useLang } from '@/lib/lang-context';
import { tr, type Lang } from '@/lib/locale';

export function LoginForm({
    lang: initialLang,
    logoUrl,
    brandName,
    next = '/account',
}: {
    lang: Lang;
    logoUrl?: string | null;
    brandName?: string;
    /** Where to go after signing in (a same-site path). */
    next?: string;
}) {
    const { lang } = useLang(initialLang);
    const router = useRouter();
    const { login, user, loading } = useAuth();
    const [form, setForm] = useState({ email: '', password: '' });
    const { email, password } = form;
    // Field errors appear after the first submit, then update as they type.
    const [errors, setErrors] = useState<
        Partial<Record<keyof typeof form, string>>
    >({});
    const [submitted, setSubmitted] = useState(false);

    function change(field: keyof typeof form, value: string) {
        const next = { ...form, [field]: value };
        setForm(next);
        setError('');
        if (submitted) {
            setErrors(fieldErrors(loginSchema(lang), next) ?? {});
        }
    }
    const [showPw, setShowPw] = useState(false);
    const [error, setError] = useState('');
    const [submitting, setSubmitting] = useState(false);
    /** Set once a code was emailed — switches to the verify step. */
    const [pendingEmail, setPendingEmail] = useState<string | null>(null);
    const [phase, setPhase] = useState<SignInPhase>('idle');

    useEffect(() => {
        router.prefetch(next);
    }, [router, next]);

    // Already signed in (e.g. back button / returning visitor) → account.
    useEffect(() => {
        if (!loading && user) router.replace(next);
    }, [loading, user, router, next]);

    async function submit(e: React.FormEvent) {
        e.preventDefault();
        setError('');
        setSubmitted(true);
        const problems = fieldErrors(loginSchema(lang), form);
        setErrors(problems ?? {});
        if (problems) return;
        setSubmitting(true);
        try {
            await login(email.trim(), password);
            setPhase('done');
            router.replace(next);
        } catch (err) {
            if (err instanceof EmailNotVerifiedError) {
                setPendingEmail(err.email);
                return;
            }
            setError(
                err instanceof Error ? err.message : tr(lang, 'authFailed'),
            );
        } finally {
            setSubmitting(false);
        }
    }

    return (
        <AuthShell
            lang={lang}
            logoUrl={logoUrl}
            brandName={brandName}
            title={
                pendingEmail ? tr(lang, 'verifyEmail') : tr(lang, 'loginTitle')
            }
            subtitle={
                pendingEmail
                    ? tr(lang, 'codeSentTo').replace('{email}', pendingEmail)
                    : tr(lang, 'loginSubtitle')
            }
        >
            {pendingEmail ? (
                <VerifyEmailStep
                    lang={lang}
                    email={pendingEmail}
                    onBack={() => setPendingEmail(null)}
                    next={next}
                />
            ) : (
                <>
                    <form
                        onSubmit={submit}
                        noValidate
                        className="mt-6 space-y-4"
                    >
                        <AuthField
                            id="email"
                            label={tr(lang, 'email')}
                            error={errors.email}
                        >
                            <input
                                id="email"
                                type="email"
                                value={email}
                                onChange={(e) =>
                                    change('email', e.target.value)
                                }
                                aria-invalid={!!errors.email}
                                aria-describedby={
                                    errors.email ? 'email-error' : undefined
                                }
                                className={`${authInputCls} ${errors.email ? authInputErrorCls : ''}`}
                                autoComplete="email"
                                placeholder={tr(lang, 'phEmail')}
                            />
                        </AuthField>
                        <AuthField
                            id="password"
                            label={tr(lang, 'password')}
                            error={errors.password}
                            trailing={
                                <button
                                    type="button"
                                    onClick={() => setShowPw((v) => !v)}
                                    aria-label={tr(
                                        lang,
                                        showPw
                                            ? 'hidePassword'
                                            : 'showPassword',
                                    )}
                                    className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full p-1 text-zinc-400 transition-colors hover:text-(--brand)"
                                >
                                    {showPw ? (
                                        <EyeOff className="size-4" />
                                    ) : (
                                        <Eye className="size-4" />
                                    )}
                                </button>
                            }
                        >
                            <input
                                id="password"
                                type={showPw ? 'text' : 'password'}
                                value={password}
                                onChange={(e) =>
                                    change('password', e.target.value)
                                }
                                aria-invalid={!!errors.password}
                                aria-describedby={
                                    errors.password
                                        ? 'password-error'
                                        : undefined
                                }
                                className={`${authInputCls} pr-10 ${errors.password ? authInputErrorCls : ''}`}
                                autoComplete="current-password"
                                placeholder={tr(lang, 'phPassword')}
                            />
                        </AuthField>

                        {error && (
                            <p className="rounded-lg bg-red-50 px-3 py-2 text-sm font-medium text-red-600 dark:bg-red-500/10 dark:text-red-400">
                                {error}
                            </p>
                        )}

                        <button
                            type="submit"
                            disabled={submitting}
                            className={authPrimaryBtnCls}
                        >
                            {submitting && (
                                <Loader2 className="size-4 animate-spin" />
                            )}
                            {submitting
                                ? tr(lang, 'loggingIn')
                                : tr(lang, 'login')}
                        </button>
                    </form>

                    <SocialAuth
                        lang={lang}
                        onError={setError}
                        returnTo={next}
                    />

                    <p className="mt-6 text-center text-sm text-zinc-500 dark:text-zinc-400">
                        {tr(lang, 'noAccount')}{' '}
                        <Link
                            href={
                                next === '/account'
                                    ? '/account/register'
                                    : `/account/register?next=${encodeURIComponent(next)}`
                            }
                            className="font-semibold text-(--brand) hover:underline"
                        >
                            {tr(lang, 'register')}
                        </Link>
                    </p>
                </>
            )}
            <SignInOverlay lang={lang} phase={phase} />
        </AuthShell>
    );
}

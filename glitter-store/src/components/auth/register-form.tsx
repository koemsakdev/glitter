'use client';

import Link from 'next/link';
import { useState } from 'react';
import { Eye, EyeOff, Loader2 } from 'lucide-react';
import { SocialAuth } from '@/components/auth/social-auth';
import {
    AuthField,
    AuthShell,
    authInputCls,
    authInputErrorCls,
    authPrimaryBtnCls,
} from '@/components/auth/auth-shell';
import { fieldErrors, registerSchema } from '@/lib/validation';
import { PasswordStrength } from '@/components/auth/password-strength';
import { VerifyEmailStep } from '@/components/auth/verify-email-step';
import { useAuth } from '@/lib/auth';
import { useLang } from '@/lib/lang-context';
import { tr, type Lang } from '@/lib/locale';

export function RegisterForm({
    lang: initialLang,
    logoUrl,
    brandName,
    next = '/account',
}: {
    lang: Lang;
    logoUrl?: string | null;
    brandName?: string;
    /** Where to go once the account is ready (a same-site path). */
    next?: string;
}) {
    const { lang } = useLang(initialLang);
    const { register } = useAuth();
    const [form, setForm] = useState({
        fullName: '',
        email: '',
        password: '',
        phone: '',
    });
    const { fullName, email, password, phone } = form;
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
            setErrors(fieldErrors(registerSchema(lang), next) ?? {});
        }
    }
    const [showPw, setShowPw] = useState(false);
    const [error, setError] = useState('');
    const [submitting, setSubmitting] = useState(false);
    /** Set once a code was emailed — switches to the verify step. */
    const [pendingEmail, setPendingEmail] = useState<string | null>(null);
    const [codeNotSent, setCodeNotSent] = useState(false);

    async function submit(e: React.FormEvent) {
        e.preventDefault();
        setError('');
        setSubmitted(true);
        const problems = fieldErrors(registerSchema(lang), form);
        setErrors(problems ?? {});
        if (problems) return;
        setSubmitting(true);
        try {
            const res = await register({
                fullName: fullName.trim(),
                email: email.trim(),
                password,
                phoneNumber: phone.trim() || undefined,
            });
            setCodeNotSent(!res.emailSent);
            setPendingEmail(res.email);
        } catch (err) {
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
                pendingEmail
                    ? tr(lang, 'verifyEmail')
                    : tr(lang, 'registerTitle')
            }
            subtitle={
                pendingEmail
                    ? tr(lang, 'codeSentTo').replace('{email}', pendingEmail)
                    : tr(lang, 'registerSubtitle')
            }
        >
            {pendingEmail ? (
                <VerifyEmailStep
                    lang={lang}
                    email={pendingEmail}
                    initialError={codeNotSent ? tr(lang, 'codeNotSent') : ''}
                    next={next}
                    onBack={() => setPendingEmail(null)}
                />
            ) : (
                <>
                    <form
                        onSubmit={submit}
                        noValidate
                        className="mt-6 space-y-4"
                    >
                        <AuthField
                            id="fullName"
                            label={tr(lang, 'fullName')}
                            error={errors.fullName}
                        >
                            <input
                                id="fullName"
                                value={fullName}
                                onChange={(e) =>
                                    change('fullName', e.target.value)
                                }
                                aria-invalid={!!errors.fullName}
                                aria-describedby={
                                    errors.fullName
                                        ? 'fullName-error'
                                        : undefined
                                }
                                className={`${authInputCls} ${errors.fullName ? authInputErrorCls : ''}`}
                                autoComplete="name"
                                placeholder={tr(lang, 'phFullName')}
                            />
                        </AuthField>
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
                        <div className="grid gap-4 sm:grid-cols-2">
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
                                    autoComplete="new-password"
                                    placeholder={tr(lang, 'phNewPassword')}
                                />
                            </AuthField>
                            <AuthField
                                id="phone"
                                label={tr(lang, 'phoneOptional')}
                                error={errors.phone}
                            >
                                <input
                                    id="phone"
                                    value={phone}
                                    onChange={(e) =>
                                        change('phone', e.target.value)
                                    }
                                    aria-invalid={!!errors.phone}
                                    aria-describedby={
                                        errors.phone ? 'phone-error' : undefined
                                    }
                                    className={`${authInputCls} ${errors.phone ? authInputErrorCls : ''}`}
                                    autoComplete="tel"
                                    placeholder={tr(lang, 'phPhone')}
                                    type="tel"
                                    inputMode="tel"
                                />
                            </AuthField>
                        </div>
                        <PasswordStrength
                            password={password}
                            lang={lang}
                            compact
                        />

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
                                ? tr(lang, 'creatingAccount')
                                : tr(lang, 'register')}
                        </button>
                    </form>

                    <SocialAuth
                        lang={lang}
                        onError={setError}
                        returnTo={next}
                    />

                    <p className="mt-6 text-center text-sm text-zinc-500 dark:text-zinc-400">
                        {tr(lang, 'haveAccount')}{' '}
                        <Link
                            href={
                                next === '/account'
                                    ? '/account/login'
                                    : `/account/login?next=${encodeURIComponent(next)}`
                            }
                            className="font-semibold text-(--brand) hover:underline"
                        >
                            {tr(lang, 'login')}
                        </Link>
                    </p>
                </>
            )}
        </AuthShell>
    );
}

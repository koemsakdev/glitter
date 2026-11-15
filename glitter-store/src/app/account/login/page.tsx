import { LoginForm } from '@/components/auth/login-form';
import { fileUrl, getStoreConfig } from '@/lib/api';
import { getLang } from '@/lib/lang';
import { safeNext } from '@/lib/safe-next';
import type { Metadata } from 'next';

export const metadata: Metadata = { title: 'Log in' };

export default async function LoginPage({
    searchParams,
}: {
    searchParams: Promise<{ next?: string | string[] }>;
}) {
    const [lang, config, params] = await Promise.all([
        getLang(),
        getStoreConfig(),
        searchParams,
    ]);
    return (
        <LoginForm
            lang={lang}
            logoUrl={fileUrl(config.logoUrl)}
            brandName={config.brandNameEn || 'Glitter'}
            next={safeNext(params.next)}
        />
    );
}

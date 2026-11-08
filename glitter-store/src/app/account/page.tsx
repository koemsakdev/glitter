import { AccountView } from '@/components/auth/account-view';
import { getActiveBranches, getStoreConfig } from '@/lib/api';
import { getLang } from '@/lib/lang';
import type { Metadata } from 'next';

export const metadata: Metadata = { title: 'My account' };

export default async function AccountPage() {
    const [lang, config, branches] = await Promise.all([
        getLang(),
        getStoreConfig(),
        getActiveBranches(),
    ]);
    // Shown to shoppers without an account (contact + branches).
    const phone = config.contacts.find(
        (c) => c.id === 'phone' && c.value?.trim(),
    )?.value;
    return (
        <AccountView
            lang={lang}
            guest={{ telegramUrl: config.telegramUrl, phone, branches }}
        />
    );
}

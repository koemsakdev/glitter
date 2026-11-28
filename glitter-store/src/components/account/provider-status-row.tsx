import type { ReactNode } from 'react';
import { BadgeCheck, Mail } from 'lucide-react';
import { FaFacebook, FaTelegram } from 'react-icons/fa';
import { FcGoogle } from 'react-icons/fc';
import { RowIcon, SettingsRow } from '@/components/ui/settings-list';
import { tr, type Lang } from '@/lib/locale';
import type { AuthProvider } from '@/lib/auth';

/**
 * One "Sign-in & security" row: provider tile · name with its status under it
 * · Connect / Disconnect on the right. Status sits under the name so the row
 * never overflows on small phones.
 */
export function ProviderStatusRow({
    provider,
    label,
    connected,
    lang,
    onDisconnect,
    connectSlot,
}: {
    provider: AuthProvider;
    label: string;
    connected: boolean;
    lang: Lang;
    /** When provided (and connected), shows a Disconnect action. */
    onDisconnect?: () => void;
    /** Shown on the right when NOT connected (e.g. a compact Connect button). */
    connectSlot?: ReactNode;
}) {
    return (
        <SettingsRow
            icon={<ProviderIcon provider={provider} />}
            title={label}
            subtitle={
                connected ? (
                    <span className="inline-flex items-center gap-1 font-medium text-emerald-600 dark:text-emerald-400">
                        <BadgeCheck className="size-3.5" />
                        {tr(lang, 'connected')}
                    </span>
                ) : (
                    tr(lang, 'notConnected')
                )
            }
            right={
                connected ? (
                    onDisconnect && (
                        <button
                            type="button"
                            onClick={onDisconnect}
                            className="h-8 shrink-0 rounded-full bg-red-50 px-3.5 text-xs font-semibold text-red-600 transition-all hover:bg-red-100 active:scale-95 dark:bg-red-500/15 dark:text-red-400 dark:hover:bg-red-500/25"
                        >
                            {tr(lang, 'disconnect')}
                        </button>
                    )
                ) : (
                    <span className="shrink-0">{connectSlot}</span>
                )
            }
        />
    );
}

/** The brand mark for an auth provider, on its own coloured tile. */
export function ProviderIcon({ provider }: { provider: AuthProvider }) {
    if (provider === 'email')
        return (
            <RowIcon className="bg-sky-500 text-white">
                <Mail />
            </RowIcon>
        );
    if (provider === 'facebook')
        return (
            <RowIcon className="bg-[#1877F2] text-white">
                <FaFacebook />
            </RowIcon>
        );
    if (provider === 'telegram')
        return (
            <RowIcon className="bg-[#28A8E9] text-white">
                <FaTelegram />
            </RowIcon>
        );
    return (
        <RowIcon className="bg-white ring-1 ring-zinc-200 dark:bg-zinc-800 dark:ring-zinc-700">
            <FcGoogle />
        </RowIcon>
    );
}

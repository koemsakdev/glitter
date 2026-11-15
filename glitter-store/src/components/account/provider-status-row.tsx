import type { ReactNode } from 'react';
import { BadgeCheck, Mail } from 'lucide-react';
import { FaFacebook, FaTelegram } from 'react-icons/fa';
import { FcGoogle } from 'react-icons/fc';
import { tr, type Lang } from '@/lib/locale';
import type { AuthProvider } from '@/lib/auth';

/** One row of the "Connected accounts" list: provider icon · name · status. */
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
        <div className="flex items-center gap-3 px-5 py-3.5">
            <span className="flex size-9 items-center justify-center rounded-xl border border-zinc-200 bg-white dark:border-zinc-700 dark:bg-zinc-950">
                <ProviderIcon provider={provider} />
            </span>
            <span className="flex-1 text-sm font-medium text-zinc-800 dark:text-zinc-100">
                {label}
            </span>
            {connected ? (
                <div className="flex items-center gap-2">
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-600 dark:bg-emerald-500/10 dark:text-emerald-400">
                        <BadgeCheck className="size-3.5" />
                        {tr(lang, 'connected')}
                    </span>
                    {onDisconnect && (
                        <button
                            type="button"
                            onClick={onDisconnect}
                            className="rounded-lg px-2 py-1 text-xs font-semibold text-zinc-400 transition-colors hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-500/10 dark:hover:text-red-400"
                        >
                            {tr(lang, 'disconnect')}
                        </button>
                    )}
                </div>
            ) : connectSlot ? (
                connectSlot
            ) : (
                <span className="text-xs font-medium text-zinc-400">
                    {tr(lang, 'notConnected')}
                </span>
            )}
        </div>
    );
}

/** The brand mark for an auth provider (Google/Facebook/Telegram/Email). */
export function ProviderIcon({ provider }: { provider: AuthProvider }) {
    if (provider === 'email') return <Mail className="size-4 text-zinc-500" />;
    if (provider === 'facebook')
        return <FaFacebook className="size-4 text-[#1877F2]" />;
    if (provider === 'telegram')
        return <FaTelegram className="size-4 text-[#28A8E9]" />;
    return <FcGoogle className="size-4" />;
}

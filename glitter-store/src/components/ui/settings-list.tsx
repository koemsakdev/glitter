'use client';

import Link from 'next/link';
import { useSyncExternalStore, type ReactNode } from 'react';
import Flag from 'react-world-flags';
import { ChevronRight } from 'lucide-react';
import { Switch } from '@/components/ui/switch';
import { useLang } from '@/lib/lang-context';
import { tr, type Lang } from '@/lib/locale';
import { cn } from '@/lib/utils';

/**
 * iOS "inset grouped" list pieces (Settings-app look) shared by the phone menu
 * and the account screen: rounded cards of rows with hairline dividers that
 * start after the icon.
 */
export const groupCard =
    'overflow-hidden rounded-2xl bg-white ring-1 ring-black/[0.07] shadow-[0_1px_2px_rgba(0,0,0,0.03)] dark:bg-zinc-900 dark:shadow-none dark:ring-white/[0.06]';
export const groupLabel =
    'px-4 pb-1.5 text-[12px] font-medium uppercase tracking-wide text-zinc-500 dark:text-zinc-400';

/** Coloured rounded-square icon, like iOS Settings. */
export function RowIcon({
    children,
    className,
}: {
    children: ReactNode;
    className?: string;
}) {
    return (
        <span
            className={cn(
                'flex size-8 shrink-0 items-center justify-center rounded-[9px] bg-(--brand)/12 text-(--brand) [&_svg]:size-[17px]',
                className,
            )}
        >
            {children}
        </span>
    );
}

/** One row: icon · title (+ subtitle) · right content / chevron. */
export function SettingsRow({
    icon,
    title,
    subtitle,
    right,
    href,
    onClick,
    chevron = !!(href || onClick),
    titleClassName,
}: {
    icon?: ReactNode;
    title: ReactNode;
    subtitle?: ReactNode;
    right?: ReactNode;
    href?: string;
    onClick?: () => void;
    chevron?: boolean;
    titleClassName?: string;
}) {
    const body = (
        <>
            {icon}
            <span className="flex min-h-13 min-w-0 flex-1 items-center gap-2 border-b border-zinc-100 py-2.5 pr-3.5 group-last:border-0 dark:border-zinc-800">
                <span className="min-w-0 flex-1">
                    <span
                        className={cn(
                            'block truncate text-[15px] text-zinc-900 dark:text-zinc-100',
                            titleClassName,
                        )}
                    >
                        {title}
                    </span>
                    {subtitle && (
                        <span className="mt-0.5 block text-xs text-zinc-500 dark:text-zinc-400">
                            {subtitle}
                        </span>
                    )}
                </span>
                {right}
                {chevron && (
                    <ChevronRight className="size-4 shrink-0 text-zinc-300 dark:text-zinc-600" />
                )}
            </span>
        </>
    );
    const cls =
        'group flex w-full items-center gap-3 pl-3.5 text-left transition-colors';
    const press = 'active:bg-zinc-50 dark:active:bg-zinc-800/70';
    if (href)
        return (
            <Link href={href} className={cn(cls, press)}>
                {body}
            </Link>
        );
    if (onClick)
        return (
            <button type="button" onClick={onClick} className={cn(cls, press)}>
                {body}
            </button>
        );
    return <div className={cls}>{body}</div>;
}

const LANGS: { code: Lang; country: string; short: string }[] = [
    { code: 'en', country: 'US', short: 'EN' },
    { code: 'km', country: 'KH', short: 'ខ្មែរ' },
];

/** Compact EN | ខ្មែរ switch with flags. */
export function LanguageSegment({ lang: initialLang }: { lang: Lang }) {
    const { lang, setLang } = useLang(initialLang);
    return (
        <div className="flex shrink-0 rounded-full bg-zinc-100 p-0.5 dark:bg-zinc-800">
            {LANGS.map((o) => {
                const on = lang === o.code;
                return (
                    <button
                        key={o.code}
                        type="button"
                        onClick={() => setLang(o.code)}
                        aria-pressed={on}
                        className={cn(
                            'flex h-7 items-center gap-1.5 rounded-full px-2.5 text-xs font-semibold transition-all',
                            on
                                ? 'bg-white text-zinc-900 shadow-sm dark:bg-zinc-950 dark:text-white'
                                : 'text-zinc-500 dark:text-zinc-400',
                        )}
                    >
                        <span className="size-4 overflow-hidden rounded-full ring-1 ring-black/10 dark:ring-white/15">
                            <Flag
                                code={o.country}
                                className="size-full object-cover"
                            />
                        </span>
                        {o.short}
                    </button>
                );
            })}
        </div>
    );
}

// The theme lives on <html class="dark">; follow it so every toggle agrees.
function subscribeTheme(cb: () => void) {
    const obs = new MutationObserver(cb);
    obs.observe(document.documentElement, {
        attributes: true,
        attributeFilter: ['class'],
    });
    return () => obs.disconnect();
}
const isDarkNow = () => document.documentElement.classList.contains('dark');

/** iOS switch bound to the site theme. */
export function DarkModeSwitch({ lang }: { lang: Lang }) {
    const dark = useSyncExternalStore(subscribeTheme, isDarkNow, () => false);
    return (
        <Switch
            checked={dark}
            aria-label={tr(lang, 'darkMode')}
            onCheckedChange={(v) => {
                document.documentElement.classList.toggle('dark', v);
                try {
                    localStorage.setItem('theme', v ? 'dark' : 'light');
                } catch {
                    /* ignore */
                }
            }}
        />
    );
}

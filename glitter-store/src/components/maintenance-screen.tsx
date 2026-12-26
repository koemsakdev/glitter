'use client';

import { ArrowUpRight, Clock, MessageCircle, Phone } from 'lucide-react';
import { MaintenanceCountdown } from '@/components/maintenance-countdown';
import { LanguageToggle } from '@/components/language-toggle';
import { ThemeToggle } from '@/components/theme-toggle';
import { useLang } from '@/lib/lang-context';
import { SafeImg } from '@/components/ui/safe-img';
import { fileUrl } from '@/lib/api';
import { pick, tr, type Lang } from '@/lib/locale';
import type { StoreConfig } from '@/lib/store-config';

/**
 * "Under maintenance" — shown instead of the shop while maintenance mode is
 * on (App settings → Maintenance, admin only). Split screen: a rich
 * gradient of the brand colour with the illustration on one side, a clean
 * white (dark: near-black) panel with the message on the other. The brand
 * side is darkened so it never looks washed out; on phones it sits on top. Static on purpose — nothing that looks like a loading state.
 * It's a fixed layer, so the page behind never scrolls; the live connection
 * brings the shop back by itself when maintenance is switched off.
 */
export function MaintenanceScreen({
    config,
    lang: initialLang,
}: {
    config: StoreConfig;
    lang: Lang;
}) {
    // Follows the language switch instantly (client context).
    const { lang } = useLang(initialLang);
    const m = config.maintenance;
    const brand =
        pick(lang, config.brandNameEn, config.brandNameKm) || 'Glitter';
    const logo = fileUrl(config.logoUrl);
    const custom = pick(lang, m.messageEn, m.messageKm).trim();
    const backAt = m.endsAt
        ? new Date(m.endsAt).toLocaleString(lang === 'km' ? 'km-KH' : 'en-US', {
              timeZone: 'Asia/Phnom_Penh',
              weekday: 'short',
              day: 'numeric',
              month: 'short',
              hour: 'numeric',
              minute: '2-digit',
          })
        : null;

    // "Contact us": Telegram if set, else the shop phone.
    const phone = config.contacts.find(
        (c) => c.id === 'phone' && c.value?.trim(),
    )?.value;
    const contact = config.telegramUrl?.trim()
        ? { href: config.telegramUrl.trim(), icon: MessageCircle }
        : phone
          ? { href: `tel:${phone.replace(/\s+/g, '')}`, icon: Phone }
          : null;
    const social = config.socials.find((x) => x.url?.trim());

    return (
        <div className="fixed inset-0 z-[300] overflow-y-auto overflow-x-hidden overscroll-contain bg-white text-zinc-900 [--mt-accent:color-mix(in_oklab,var(--brand),black_38%)] supports-[color:oklch(from_red_l_c_h)]:[--mt-accent:oklch(from_var(--brand)_min(l,0.5)_calc(c*1.35)_h)] dark:bg-zinc-950 dark:text-zinc-50 dark:[--mt-accent:color-mix(in_oklab,var(--brand),white_30%)] dark:supports-[color:oklch(from_red_l_c_h)]:[--mt-accent:oklch(from_var(--brand)_max(l,0.78)_calc(c*1.2)_h)]">
            <div className="flex min-h-full flex-col md:grid md:grid-cols-2">
                {/* ── Art side: same page background as the text, soft brand glow behind the art ── */}
                <section className="relative isolate flex flex-col px-5 pb-6 pt-5 sm:px-10 md:sticky md:top-0 md:h-dvh md:py-8">
                    <span className="pointer-events-none absolute left-1/2 top-1/2 -z-10 aspect-square w-[min(85%,600px)] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[radial-gradient(closest-side,color-mix(in_oklab,var(--brand),white_50%),color-mix(in_oklab,var(--brand),white_82%)_60%,transparent)] dark:bg-[radial-gradient(closest-side,color-mix(in_oklab,var(--brand),black_50%),color-mix(in_oklab,var(--brand),black_78%)_60%,transparent)]" />

                    <header className="flex items-center gap-2.5">
                        {/* pill keeps any logo colour readable on the page */}
                        <div className="flex min-w-0 items-center gap-2.5 rounded-2xl bg-white py-1.5 pl-1.5 pr-4 text-zinc-900 shadow-sm ring-1 ring-black/5 dark:bg-zinc-900/90 dark:text-white dark:ring-1 dark:ring-white/10 dark:backdrop-blur-sm">
                            {logo ? (
                                <SafeImg
                                    src={logo}
                                    alt={brand}
                                    style={{
                                        borderRadius: `${config.logoRadius}%`,
                                    }}
                                    className="size-9 shrink-0 object-contain"
                                />
                            ) : (
                                <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-(--brand) font-bold text-white">
                                    {brand.charAt(0).toUpperCase()}
                                </span>
                            )}
                            <span className="truncate font-semibold tracking-tight">
                                {brand}
                            </span>
                        </div>
                        {/* phones: theme + language switches live up here */}
                        <div className="ml-auto flex items-center gap-2 md:hidden">
                            <ThemeToggle />
                            <LanguageToggle lang={lang} />
                        </div>
                    </header>

                    <div className="flex flex-1 items-center justify-center py-2 md:py-10">
                        <MaintenanceArt className="w-full max-w-[230px] drop-shadow-[0_24px_40px_rgba(0,0,0,0.25)] sm:max-w-[320px] md:max-w-[440px]" />
                    </div>

                    <footer className="hidden text-xs text-zinc-400 md:block dark:text-zinc-500">
                        © {new Date().getFullYear()} {brand}
                    </footer>
                </section>

                {/* ── Message side: clean white panel ── */}
                <section className="relative flex flex-1 flex-col px-6 pb-8 pt-6 sm:px-12 md:min-h-dvh md:py-8">
                    <div className="hidden items-center justify-end gap-2 md:flex">
                        <ThemeToggle />
                        <LanguageToggle lang={lang} />
                    </div>

                    <div className="mx-auto flex w-full max-w-md flex-1 flex-col text-center md:justify-center md:mx-0 md:ml-[max(0px,calc((100%-28rem)/3))] md:text-left">
                        <span className="mx-auto inline-flex w-fit items-center gap-2 rounded-full bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-800 ring-1 ring-amber-200 md:mx-0 dark:bg-amber-500/10 dark:text-amber-200 dark:ring-amber-500/25">
                            <span className="relative flex size-2">
                                <span className="absolute inline-flex size-full animate-ping rounded-full bg-amber-400 opacity-70 motion-reduce:animate-none" />
                                <span className="relative inline-flex size-2 rounded-full bg-amber-500" />
                            </span>
                            {tr(lang, 'mtStatus')}
                        </span>

                        <h1 className="mt-5 text-[2.4rem] font-extrabold leading-[1.05] tracking-tight sm:text-5xl lg:text-[3.4rem]">
                            {tr(lang, 'mtTitle')}
                        </h1>
                        <p className="mt-3 text-lg font-medium text-(--mt-accent) sm:text-xl">
                            {tr(lang, 'mtLead')}
                        </p>

                        {custom && (
                            <p className="mt-5 whitespace-pre-line text-[15px] leading-relaxed text-zinc-600 dark:text-zinc-300">
                                {custom}
                            </p>
                        )}

                        <div className="mt-7 space-y-3 border-t border-zinc-100 pt-7 dark:border-white/10">
                            {m.endsAt ? (
                                <>
                                    <MaintenanceCountdown
                                        endsAt={m.endsAt}
                                        lang={lang}
                                    />
                                    <p className="inline-flex items-center gap-1.5 text-sm text-zinc-500 dark:text-zinc-400">
                                        <Clock className="size-4" />
                                        {tr(lang, 'mtBackAt')}: {backAt}
                                    </p>
                                </>
                            ) : (
                                <p className="text-base font-semibold text-zinc-700 dark:text-zinc-200">
                                    {tr(lang, 'mtBackShort')}
                                </p>
                            )}
                        </div>

                        {(contact || social) && (
                            <div className="mt-8 flex flex-wrap justify-center gap-3 md:justify-start">
                                {contact && (
                                    <a
                                        href={contact.href}
                                        target={
                                            contact.href.startsWith('http')
                                                ? '_blank'
                                                : undefined
                                        }
                                        rel="noreferrer"
                                        className="inline-flex h-12 items-center gap-2 rounded-full bg-(--mt-accent) px-6 text-sm font-semibold text-white shadow-lg shadow-(--brand)/25 transition hover:-translate-y-0.5 dark:text-zinc-950"
                                    >
                                        <contact.icon className="size-4" />
                                        {tr(lang, 'mtCta')}
                                    </a>
                                )}
                                {social && (
                                    <a
                                        href={social.url}
                                        target="_blank"
                                        rel="noreferrer"
                                        className="inline-flex h-12 items-center gap-2 rounded-full bg-white px-6 text-sm font-semibold text-zinc-800 ring-1 ring-zinc-200 transition hover:-translate-y-0.5 hover:bg-zinc-50 dark:bg-white/5 dark:text-zinc-100 dark:ring-white/15"
                                    >
                                        {tr(lang, 'mtFollow')}
                                        <ArrowUpRight className="size-4" />
                                    </a>
                                )}
                            </div>
                        )}
                    </div>

                    <footer className="mt-10 text-center text-xs text-zinc-400 md:hidden">
                        © {new Date().getFullYear()} {brand}
                    </footer>
                </section>
            </div>
        </div>
    );
}

// --- Illustration -----------------------------------------------------------

/** Gear outline centred on (cx, cy) as an SVG path. */
function gearPath(
    cx: number,
    cy: number,
    r: number,
    depth: number,
    teeth: number,
): string {
    const pts: string[] = [];
    for (let i = 0; i < teeth * 4; i++) {
        const a = (i / (teeth * 4)) * Math.PI * 2 - Math.PI / 2;
        const onTooth = i % 4 === 1 || i % 4 === 2;
        const rr = onTooth ? r : r - depth;
        pts.push(
            `${(cx + Math.cos(a) * rr).toFixed(1)},${(cy + Math.sin(a) * rr).toFixed(1)}`,
        );
    }
    return `M${pts.join('L')}Z`;
}

const GEAR_BIG = gearPath(316, 58, 30, 7, 10);
const GEAR_SMALL = gearPath(280, 38, 18, 6, 6);

/** Scalloped awning: 8 stripes from x=62, each 34.5 wide. */
const AWNING = Array.from({ length: 8 }, (_, i) => {
    const w = 34.5;
    const x = 62 + i * w;
    return {
        d: `M${x} 136 h${w} v22 a${w / 2} ${w / 2} 0 0 1 ${-w} 0 Z`,
        dark: i % 2 === 0,
    };
});

/**
 * A little shopfront closed for work: striped awning in the brand colour,
 * blind half down, a "back soon" clock sign on the door, a work barrier and
 * a cone out front, and two gears turning on the roof.
 */
function MaintenanceArt({ className }: { className?: string }) {
    const tint = (pct: number) =>
        `color-mix(in oklab, var(--brand), white ${pct}%)`;
    return (
        <svg viewBox="24 14 360 320" className={className} aria-hidden>
            <style>{`
                @keyframes mt-spin { to { transform: rotate(360deg); } }
                @keyframes mt-swing { from { transform: rotate(-6deg); } to { transform: rotate(6deg); } }
                .mt-g1, .mt-g2, .mt-sign { transform-box: view-box; }
                .mt-g1 { transform-origin: 316px 58px; animation: mt-spin 12s linear infinite; }
                .mt-g2 { transform-origin: 280px 38px; animation: mt-spin 7.2s linear infinite reverse; }
                .mt-sign { transform-origin: 273px 206px; animation: mt-swing 1.6s ease-in-out infinite alternate; }
                @media (prefers-reduced-motion: reduce) { .mt-g1, .mt-g2, .mt-sign { animation: none; } }
                .mt-ga { fill: color-mix(in oklab, var(--brand), black 25%); }
                .mt-gb { fill: color-mix(in oklab, var(--brand), white 10%); }
                @supports (color: oklch(from red l c h)) {
                    .mt-ga { fill: oklch(from var(--brand) 0.55 calc(c * 1.6) h); }
                    .mt-gb { fill: oklch(from var(--brand) 0.72 calc(c * 1.4) h); }
                }
                .dark .mt-ga { fill: #fff; }
                .dark .mt-gb { fill: rgba(255, 255, 255, 0.55); }
                .mt-wall { fill: #fff; }
                .dark .mt-wall { fill: #ebe7ee; }
                .mt-roof { fill: color-mix(in oklab, var(--brand), black 42%); }
                .mt-door { fill: color-mix(in oklab, var(--brand), black 45%); }
                .mt-glass { fill: color-mix(in oklab, var(--brand), black 60%); }
                .mt-stripe { fill: color-mix(in oklab, var(--brand), black 6%); }
                @supports (color: oklch(from red l c h)) {
                    .mt-roof { fill: oklch(from var(--brand) 0.42 calc(c * 1.5) h); }
                    .mt-door { fill: oklch(from var(--brand) 0.46 calc(c * 1.5) h); }
                    .mt-glass { fill: oklch(from var(--brand) 0.3 calc(c * 1.1) h); }
                    .mt-stripe { fill: oklch(from var(--brand) min(l, 0.64) calc(c * 1.5) h); }
                }
            `}</style>
            <defs>
                <pattern
                    id="mt-hazard"
                    width="22"
                    height="22"
                    patternUnits="userSpaceOnUse"
                    patternTransform="rotate(45)"
                >
                    <rect width="11" height="22" fill="#f59e0b" />
                </pattern>
            </defs>

            {/* ground shadow */}
            <ellipse
                cx="200"
                cy="322"
                rx="178"
                ry="12"
                fill="rgba(0,0,0,0.14)"
            />

            {/* gears on the roof */}
            <g className="mt-g2">
                <path
                    d={`${GEAR_SMALL} M287 38 a7 7 0 1 0 -14 0 a7 7 0 1 0 14 0 Z`}
                    className="mt-gb"
                    fillRule="evenodd"
                />
            </g>
            <g className="mt-g1">
                <path
                    d={`${GEAR_BIG} M327 58 a11 11 0 1 0 -22 0 a11 11 0 1 0 22 0 Z`}
                    className="mt-ga"
                    fillRule="evenodd"
                />
            </g>

            {/* building */}
            <rect x="74" y="128" width="252" height="192" className="mt-wall" />
            <rect
                x="74"
                y="306"
                width="252"
                height="14"
                style={{ fill: tint(78) }}
            />

            {/* roof band with a name plate */}
            <rect
                x="62"
                y="96"
                width="276"
                height="42"
                rx="12"
                className="mt-roof"
            />
            <rect x="150" y="105" width="100" height="24" rx="12" fill="#fff" />
            <rect
                x="192"
                y="113"
                width="16"
                height="12"
                rx="2.5"
                fill="var(--brand)"
            />
            <path
                d="M195.5 113 a4.5 4.5 0 0 1 9 0"
                fill="none"
                stroke="var(--brand)"
                strokeWidth="2"
            />

            {/* awning */}
            {AWNING.map((s, i) => (
                <path
                    key={i}
                    d={s.d}
                    className={s.dark ? 'mt-stripe' : undefined}
                    style={s.dark ? undefined : { fill: tint(82) }}
                />
            ))}

            {/* shop window: blind half down, a shelf of goods */}
            <rect
                x="96"
                y="192"
                width="122"
                height="96"
                rx="8"
                className="mt-glass"
            />
            <rect
                x="112"
                y="224"
                width="18"
                height="22"
                rx="3"
                style={{ fill: tint(35) }}
            />
            <rect
                x="138"
                y="218"
                width="16"
                height="28"
                rx="3"
                fill="#fbbf24"
            />
            <rect
                x="162"
                y="230"
                width="22"
                height="16"
                rx="3"
                fill="rgba(255,255,255,0.85)"
            />
            <rect
                x="191"
                y="224"
                width="14"
                height="22"
                rx="3"
                style={{ fill: tint(55) }}
            />
            <rect
                x="104"
                y="246"
                width="106"
                height="4"
                rx="2"
                fill="rgba(255,255,255,0.25)"
            />
            <path
                d="M96 200 a8 8 0 0 1 8 -8 h106 a8 8 0 0 1 8 8 v12 h-122 Z"
                style={{ fill: tint(70) }}
            />
            <rect
                x="96"
                y="210"
                width="122"
                height="4"
                style={{ fill: tint(50) }}
            />
            <path
                d="M157 214 v8"
                stroke="rgba(255,255,255,0.8)"
                strokeWidth="2"
                strokeLinecap="round"
            />
            <path
                d="M104 258 L128 222 L140 222 L116 258 Z"
                fill="rgba(255,255,255,0.08)"
            />

            {/* door */}
            <path
                d="M242 200 a8 8 0 0 1 8 -8 h46 a8 8 0 0 1 8 8 v120 h-62 Z"
                className="mt-door"
            />
            <rect
                x="252"
                y="202"
                width="42"
                height="44"
                rx="4"
                className="mt-glass"
            />
            <circle cx="294" cy="266" r="4" fill="#fbbf24" />

            {/* "back soon" sign swinging on the door */}
            <g className="mt-sign">
                <path
                    d="M273 206 L258 222 M273 206 L288 222"
                    stroke="#78350f"
                    strokeWidth="1.8"
                />
                <rect
                    x="252"
                    y="220"
                    width="42"
                    height="28"
                    rx="6"
                    fill="#fbbf24"
                />
                <circle
                    cx="273"
                    cy="234"
                    r="8"
                    fill="#fff"
                    stroke="#78350f"
                    strokeWidth="2.2"
                />
                <path
                    d="M273 234 v-4.5 M273 234 h3.5"
                    stroke="#78350f"
                    strokeWidth="2.2"
                    strokeLinecap="round"
                />
                <circle cx="273" cy="206" r="2.5" fill="#78350f" />
            </g>

            {/* work barrier */}
            <path
                d="M58 300 L48 326 M58 300 L68 326 M154 300 L144 326 M154 300 L164 326"
                stroke="#52525b"
                strokeWidth="5"
                strokeLinecap="round"
            />
            <rect x="34" y="276" width="144" height="26" rx="5" fill="#fff" />
            <rect
                x="34"
                y="276"
                width="144"
                height="26"
                rx="5"
                fill="url(#mt-hazard)"
            />
            <rect
                x="34"
                y="276"
                width="144"
                height="26"
                rx="5"
                fill="none"
                stroke="rgba(0,0,0,0.12)"
            />

            {/* traffic cone */}
            <rect x="316" y="316" width="56" height="8" rx="3" fill="#c2410c" />
            <path
                d="M324 316 L338 252 Q344 244 350 252 L364 316 Z"
                fill="#f97316"
            />
            <path d="M332.8 276 H355.2 L358.3 290 H329.7 Z" fill="#fff" />
        </svg>
    );
}

'use client';

import { useQueryClient } from '@tanstack/react-query';
import {
    AlertTriangle,
    CalendarClock,
    Clock,
    Construction,
    CreditCard,
    Lock,
    PackageCheck,
    PartyPopper,
    RefreshCw,
    Store,
    type LucideIcon,
} from 'lucide-react';
import { useState } from 'react';
import { ConfirmDialog } from '@/components/dialogs/confirm-dialog';
import { LoadingScreen } from '@/components/feedback/loading-screen';
import { Button } from '@/components/ui/button';
import { DatePicker } from '@/components/ui/date-picker';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import {
    BilingualField,
    SettingsCard,
    SettingsPageHeader,
} from '@/features/settings/components/settings-shared';
import { StorePhonePreview } from '@/features/settings/components/store-phone-preview';
import type { StoreMaintenance } from '@/features/settings/store-config';
import {
    useSaveStoreConfig,
    useStoreConfig,
} from '@/features/settings/use-settings';
import { useToast } from '@/hooks/use-toast';
import { getErrorMessage } from '@/lib/api-client';
import { useI18n, type TranslationKey } from '@/lib/i18n';
import { useIsAdmin } from '@/lib/permissions';
import { cn } from '@/lib/utils';

const CONFIG_KEY = ['app-settings', 'store-config'] as const;

/** Ready-made messages (English + Khmer) — one tap fills both. */
const TEMPLATES: {
    key: TranslationKey;
    icon: LucideIcon;
    en: string;
    km: string;
}[] = [
    {
        key: 'settings.maintenance.tpl.update',
        icon: RefreshCw,
        en: 'We’re giving our shop a quick upgrade so shopping is faster and smoother for you. Your account, wishlist and past orders are all safe — please come back in a little while. Thank you for your patience! 💗',
        km: 'យើងកំពុងកែលម្អហាងរបស់យើង ដើម្បីឱ្យការទិញទំនិញកាន់តែលឿន និងងាយស្រួលសម្រាប់អ្នក។ គណនី បញ្ជីចូលចិត្ត និងការបញ្ជាទិញពីមុនរបស់អ្នកមានសុវត្ថិភាព — សូមត្រឡប់មកវិញបន្តិចទៀត។ សូមអរគុណចំពោះការអត់ធ្មត់! 💗',
    },
    {
        key: 'settings.maintenance.tpl.stock',
        icon: PackageCheck,
        en: 'We’re restocking and adding new arrivals ✨ The shop will reopen very soon with fresh styles — thank you for waiting!',
        km: 'យើងកំពុងបំពេញស្តុក និងបន្ថែមទំនិញថ្មីៗ ✨ ហាងនឹងបើកវិញឆាប់ៗនេះជាមួយម៉ូដថ្មីៗ — សូមអរគុណដែលបានរង់ចាំ!',
    },
    {
        key: 'settings.maintenance.tpl.payment',
        icon: CreditCard,
        en: 'We’re upgrading our payment system to keep every purchase safe and secure. Online orders are paused for a short while — please check back soon.',
        km: 'យើងកំពុងធ្វើបច្ចុប្បន្នភាពប្រព័ន្ធទូទាត់ ដើម្បីរក្សាសុវត្ថិភាពរាល់ការទិញ។ ការបញ្ជាទិញតាមអនឡាញត្រូវបានផ្អាកមួយរយៈខ្លី — សូមត្រឡប់មកវិញឆាប់ៗ។',
    },
    {
        key: 'settings.maintenance.tpl.holiday',
        icon: PartyPopper,
        en: 'We’re taking a short holiday break 🎉 Online orders will reopen soon. You can still reach us by phone or Telegram. See you soon!',
        km: 'យើងកំពុងសម្រាកថ្ងៃបុណ្យមួយរយៈខ្លី 🎉 ការបញ្ជាទិញតាមអនឡាញនឹងបើកវិញឆាប់ៗ។ អ្នកនៅតែអាចទាក់ទងយើងតាមទូរស័ព្ទ ឬ Telegram។ ជួបគ្នាឆាប់ៗ!',
    },
];

/** Every half hour, "00:00" … "23:30". */
const TIMES = Array.from({ length: 48 }, (_, i) => {
    const h = String(Math.floor(i / 2)).padStart(2, '0');
    return `${h}:${i % 2 ? '30' : '00'}`;
});

/** "18:30" → "6:30 PM". */
function timeLabel(hhmm: string): string {
    const [h, m] = hhmm.split(':').map(Number);
    return new Date(2000, 0, 1, h, m).toLocaleTimeString('en-US', {
        hour: 'numeric',
        minute: '2-digit',
    });
}

const pad = (n: number) => String(n).padStart(2, '0');
function todayISO(): string {
    const d = new Date();
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** Stored ISO time → local { date: 'YYYY-MM-DD', time: 'HH:MM' }. */
function splitLocal(iso: string | null): { date: string; time: string } {
    if (!iso) return { date: '', time: '' };
    const d = new Date(iso);
    return {
        date: `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`,
        time: `${pad(d.getHours())}:${d.getMinutes() < 30 ? '00' : '30'}`,
    };
}

/** Quick "expected back" choices, as local dates. */
function quickTimes(now: Date): { key: TranslationKey; at: Date }[] {
    const roundUp = (d: Date) => {
        const r = new Date(d);
        r.setSeconds(0, 0);
        r.setMinutes(r.getMinutes() <= 30 ? 30 : 60);
        return r;
    };
    const inHours = (h: number) =>
        roundUp(new Date(now.getTime() + h * 3600_000));
    const tonight = new Date(now);
    tonight.setHours(20, 0, 0, 0);
    const tomorrow = new Date(now);
    tomorrow.setDate(tomorrow.getDate() + 1);
    tomorrow.setHours(9, 0, 0, 0);
    return [
        { key: 'settings.maintenance.quick1h', at: inHours(1) },
        { key: 'settings.maintenance.quick3h', at: inHours(3) },
        // Only while "tonight" is still comfortably ahead.
        ...(tonight.getTime() - now.getTime() > 90 * 60_000
            ? [
                  {
                      key: 'settings.maintenance.quickTonight' as const,
                      at: tonight,
                  },
              ]
            : []),
        { key: 'settings.maintenance.quickTomorrow', at: tomorrow },
    ];
}

/** App settings → Maintenance (admin only). */
export default function MaintenanceSettingsPage() {
    const { t, language } = useI18n();
    const { toast } = useToast();
    const isAdmin = useIsAdmin();
    const queryClient = useQueryClient();
    const { data, isLoading } = useStoreConfig();
    const save = useSaveStoreConfig();
    // Message drafts are saved on blur (not on every key press).
    const [draft, setDraft] = useState<{ en: string; km: string } | null>(null);
    const [confirmOpen, setConfirmOpen] = useState(false);
    // Clock for the quick-time chips / "already passed" note (set on open).
    const [now] = useState(() => new Date());

    if (isLoading || !data) return <LoadingScreen variant="page" />;

    if (!isAdmin) {
        return (
            <div className="flex flex-col items-center gap-3 rounded-lg border bg-card px-6 py-16 text-center">
                <Lock className="size-8 text-muted-foreground/50" />
                <p className="text-sm text-muted-foreground">
                    {t('settings.maintenance.adminOnly')}
                </p>
            </div>
        );
    }

    const m = data.config.maintenance;
    const msg = draft ?? { en: m.messageEn, km: m.messageKm };
    const ends = splitLocal(m.endsAt);
    const backAtText = m.endsAt
        ? new Date(m.endsAt).toLocaleString(
              language === 'km' ? 'km-KH' : 'en-US',
              {
                  weekday: 'short',
                  day: 'numeric',
                  month: 'short',
                  hour: 'numeric',
                  minute: '2-digit',
              },
          )
        : null;
    const backAtPassed =
        !!m.endsAt && new Date(m.endsAt).getTime() < now.getTime();
    function setEnds(date: string, time: string) {
        const [y, mo, d] = date.split('-').map(Number);
        const [h, mi] = time.split(':').map(Number);
        setM({ endsAt: new Date(y, mo - 1, d, h, mi).toISOString() });
    }

    function setM(patch: Partial<StoreMaintenance>) {
        if (!data) return;
        const nextConfig = {
            ...data.config,
            maintenance: { ...data.config.maintenance, ...patch },
        };
        queryClient.setQueryData(CONFIG_KEY, { ...data, config: nextConfig });
        save.mutate(
            { config: nextConfig, settingId: data.settingId },
            {
                onError: (error) => {
                    void queryClient.invalidateQueries({
                        queryKey: ['app-settings'],
                    });
                    toast({
                        title: t('settings.couldNotSave'),
                        description: getErrorMessage(error),
                        variant: 'destructive',
                    });
                },
            },
        );
    }

    function commitMessage() {
        if (!draft) return;
        if (draft.en !== m.messageEn || draft.km !== m.messageKm) {
            setM({ messageEn: draft.en, messageKm: draft.km });
        }
        setDraft(null);
    }

    return (
        <div className="space-y-6">
            <SettingsPageHeader
                title={t('settings.tab.maintenance')}
                description={t('settings.desc.maintenance')}
            />

            {/* Status: open, or closed for maintenance */}
            {m.enabled ? (
                <div className="overflow-hidden rounded-2xl border border-amber-300 bg-linear-to-br from-amber-50 via-orange-50 to-amber-100/60 dark:border-amber-500/30 dark:from-amber-500/15 dark:via-amber-500/10 dark:to-orange-500/5">
                    <div className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center">
                        <span className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-amber-500 text-white shadow-lg shadow-amber-500/30">
                            <Construction className="size-6" />
                        </span>
                        <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-2">
                                <p className="font-semibold text-amber-950 dark:text-amber-100">
                                    {t('settings.maintenance.onTitle')}
                                </p>
                                <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-500/15 px-2 py-0.5 text-[11px] font-semibold text-amber-800 dark:text-amber-200">
                                    <span className="relative flex size-1.5">
                                        <span className="absolute inline-flex size-full animate-ping rounded-full bg-amber-500 opacity-70" />
                                        <span className="relative inline-flex size-1.5 rounded-full bg-amber-600" />
                                    </span>
                                    {t('settings.maintenance.liveBadge')}
                                </span>
                            </div>
                            <p className="mt-0.5 text-sm text-amber-900/80 dark:text-amber-100/80">
                                {t('settings.maintenance.onBody')}
                            </p>
                            <p className="mt-2 inline-flex items-center gap-1.5 text-xs font-medium text-amber-900 dark:text-amber-200">
                                <CalendarClock className="size-3.5" />
                                {backAtText
                                    ? t(
                                          'settings.maintenance.backAtValue',
                                      ).replace('{time}', backAtText)
                                    : t('settings.maintenance.noBackTime')}
                            </p>
                        </div>
                        <Button
                            onClick={() => setM({ enabled: false })}
                            disabled={save.isPending}
                            className="h-10 shrink-0 bg-emerald-600 text-white hover:bg-emerald-700"
                        >
                            <Store className="size-4" />
                            {t('settings.maintenance.reopen')}
                        </Button>
                    </div>
                </div>
            ) : (
                <div className="flex flex-col gap-4 rounded-2xl border bg-card p-5 sm:flex-row sm:items-center">
                    <span className="relative flex size-12 shrink-0 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300">
                        <Store className="size-6" />
                        <span className="absolute -right-0.5 -top-0.5 size-3 rounded-full bg-emerald-500 ring-2 ring-card" />
                    </span>
                    <div className="min-w-0 flex-1">
                        <p className="font-semibold">
                            {t('settings.maintenance.offTitle')}
                        </p>
                        <p className="mt-0.5 text-sm text-muted-foreground">
                            {t('settings.maintenance.offBody')}
                        </p>
                    </div>
                    <Button
                        variant="outline"
                        onClick={() => setConfirmOpen(true)}
                        disabled={save.isPending}
                        className="h-10 shrink-0 border-amber-300 text-amber-800 hover:bg-amber-50 hover:text-amber-900 dark:border-amber-500/40 dark:text-amber-200 dark:hover:bg-amber-500/10"
                    >
                        <Construction className="size-4" />
                        {t('settings.maintenance.closeStore')}
                    </Button>
                </div>
            )}

            <ConfirmDialog
                open={confirmOpen}
                onOpenChange={setConfirmOpen}
                title={t('settings.maintenance.confirmTitle')}
                description={t('settings.maintenance.confirmBody')}
                confirmLabel={t('settings.maintenance.confirmYes')}
                cancelLabel={t('common.cancel')}
                variant="warning"
                isPending={save.isPending}
                onConfirm={() => {
                    setM({ enabled: true });
                    setConfirmOpen(false);
                }}
            />

            <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
                <div className="space-y-6">
                    <SettingsCard
                        title={t('settings.maintenance.messageTitle')}
                    >
                        <StepTitle n={1}>
                            {t('settings.maintenance.step1')}
                        </StepTitle>
                        <div className="space-y-2">
                            <p className="text-sm font-medium">
                                {t('settings.maintenance.templates')}
                            </p>
                            <div className="grid gap-2 sm:grid-cols-2">
                                {TEMPLATES.map((tpl) => {
                                    const active =
                                        msg.en === tpl.en && msg.km === tpl.km;
                                    return (
                                        <button
                                            key={tpl.key}
                                            type="button"
                                            onClick={() => {
                                                setDraft(null);
                                                setM({
                                                    messageEn: tpl.en,
                                                    messageKm: tpl.km,
                                                });
                                            }}
                                            className={cn(
                                                'flex items-center gap-3 rounded-xl border p-2.5 text-left text-sm font-medium transition-all',
                                                active
                                                    ? 'border-pink-400 bg-pink-50/60 ring-1 ring-pink-400 dark:border-pink-700 dark:bg-pink-500/10 dark:ring-pink-700'
                                                    : 'hover:border-pink-200 hover:bg-muted/40',
                                            )}
                                        >
                                            <span
                                                className={cn(
                                                    'flex size-8 shrink-0 items-center justify-center rounded-lg',
                                                    active
                                                        ? 'bg-pink-500 text-white'
                                                        : 'bg-muted text-muted-foreground',
                                                )}
                                            >
                                                <tpl.icon className="size-4" />
                                            </span>
                                            {t(tpl.key)}
                                        </button>
                                    );
                                })}
                            </div>
                        </div>
                        <div onBlur={commitMessage} className="space-y-1">
                            <BilingualField
                                label={t('settings.maintenance.message')}
                                en={msg.en}
                                km={msg.km}
                                onEn={(en) => setDraft({ ...msg, en })}
                                onKm={(km) => setDraft({ ...msg, km })}
                                textarea
                                maxLength={300}
                            />
                            <p className="text-xs text-muted-foreground">
                                {t('settings.maintenance.messageHint')}
                            </p>
                        </div>

                        <div className="space-y-3 border-t pt-5">
                            <StepTitle n={2}>
                                {t('settings.maintenance.step2')}
                            </StepTitle>
                            <div className="flex flex-wrap gap-1.5">
                                {quickTimes(now).map((q) => {
                                    const v = splitLocal(q.at.toISOString());
                                    const active =
                                        ends.date === v.date &&
                                        ends.time === v.time;
                                    return (
                                        <button
                                            key={q.key}
                                            type="button"
                                            aria-pressed={active}
                                            onClick={() =>
                                                setM({
                                                    endsAt: q.at.toISOString(),
                                                })
                                            }
                                            className={cn(
                                                'h-8 rounded-full border px-3 text-sm font-medium transition',
                                                active
                                                    ? 'border-pink-500 bg-pink-500 text-white'
                                                    : 'text-muted-foreground hover:border-pink-300 hover:text-foreground',
                                            )}
                                        >
                                            {t(q.key)}
                                        </button>
                                    );
                                })}
                            </div>
                            <label className="block text-sm font-medium">
                                {t('settings.maintenance.endsAt')}
                            </label>
                            <div className="flex flex-wrap items-center gap-2">
                                <div className="w-48">
                                    <DatePicker
                                        value={ends.date}
                                        onChange={(date) =>
                                            setEnds(date, ends.time || '18:00')
                                        }
                                        fromYear={new Date().getFullYear()}
                                        toYear={new Date().getFullYear() + 1}
                                    />
                                </div>
                                <Select
                                    value={ends.time}
                                    onValueChange={(v) =>
                                        v && setEnds(ends.date || todayISO(), v)
                                    }
                                >
                                    <SelectTrigger
                                        className="h-10 w-32"
                                        aria-label={t(
                                            'settings.maintenance.time',
                                        )}
                                    >
                                        <Clock className="size-4 text-muted-foreground" />
                                        <SelectValue
                                            placeholder={t(
                                                'settings.maintenance.time',
                                            )}
                                        >
                                            {(v: string) =>
                                                v
                                                    ? timeLabel(v)
                                                    : t(
                                                          'settings.maintenance.time',
                                                      )
                                            }
                                        </SelectValue>
                                    </SelectTrigger>
                                    <SelectContent className="max-h-72">
                                        {TIMES.map((tm) => (
                                            <SelectItem key={tm} value={tm}>
                                                {timeLabel(tm)}
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                                {m.endsAt && (
                                    <button
                                        type="button"
                                        onClick={() => setM({ endsAt: null })}
                                        className="text-xs font-medium text-muted-foreground hover:text-foreground hover:underline"
                                    >
                                        {t('settings.maintenance.clearTime')}
                                    </button>
                                )}
                            </div>
                            {backAtPassed && (
                                <p className="flex items-start gap-1.5 text-xs font-medium text-amber-700 dark:text-amber-300">
                                    <AlertTriangle className="mt-px size-3.5 shrink-0" />
                                    {t('settings.maintenance.past')}
                                </p>
                            )}
                            <p className="text-xs text-muted-foreground">
                                {t('settings.maintenance.endsAtHint')}
                            </p>
                        </div>
                    </SettingsCard>
                </div>

                <aside className="lg:sticky lg:top-24 lg:h-fit">
                    <StorePhonePreview
                        title={t('settings.maintenance.preview')}
                        query="mtPreview=1"
                        message={{
                            type: 'glitter-mt-preview',
                            messageEn: msg.en,
                            messageKm: msg.km,
                            endsAt: m.endsAt,
                        }}
                        note={t('settings.maintenance.previewNote')}
                    />
                </aside>
            </div>
        </div>
    );
}

/** Numbered step heading inside the editor card. */
function StepTitle({ n, children }: { n: number; children: React.ReactNode }) {
    return (
        <h3 className="flex items-center gap-2.5 text-sm font-semibold">
            <span className="flex size-6 items-center justify-center rounded-full bg-pink-500 text-xs font-bold text-white">
                {n}
            </span>
            {children}
        </h3>
    );
}

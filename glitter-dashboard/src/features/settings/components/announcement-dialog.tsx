'use client';

import { Check, Plus, Save, Ticket } from 'lucide-react';
import { useState } from 'react';
import { ResponsiveModal } from '@/components/responsive-modal';
import { Button } from '@/components/ui/button';
import { DatePicker } from '@/components/ui/date-picker';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { BilingualField } from '@/features/settings/components/settings-shared';
import type { Announcement } from '@/features/settings/store-config';
import { useVouchers } from '@/features/vouchers/use-vouchers';
import { useStoreConfig } from '@/features/settings/use-settings';
import { cn } from '@/lib/utils';
import type { Voucher } from '@/types/voucher';
import { useI18n } from '@/lib/i18n';
import { useToast } from '@/hooks/use-toast';

function newId(): string {
    return typeof crypto !== 'undefined' && crypto.randomUUID
        ? crypto.randomUUID()
        : String(Date.now());
}

/** Ready-made bar colours (the brand colour is offered separately). */
const PRESETS = [
    '#ec4899',
    '#e11d48',
    '#7c3aed',
    '#2563eb',
    '#059669',
    '#f59e0b',
    '#18181b',
];

const HEX = /^#[0-9a-f]{6}$/i;

/** Readable text colour for a background — same rule as the storefront bar. */
function readableText(bg: string): string {
    if (!HEX.test(bg)) return '#ffffff';
    const r = parseInt(bg.slice(1, 3), 16);
    const g = parseInt(bg.slice(3, 5), 16);
    const b = parseInt(bg.slice(5, 7), 16);
    return (0.299 * r + 0.587 * g + 0.114 * b) / 255 > 0.6
        ? '#111827'
        : '#ffffff';
}

/** Build a bilingual announcement message from a promotion. */
function promoText(v: Voucher): { en: string; km: string } {
    const amount =
        v.discountType === 'percent'
            ? `${v.discountValue}%`
            : `$${v.discountValue}`;
    const minEn = v.minSpend > 0 ? ` on orders over $${v.minSpend}` : '';
    const minKm = v.minSpend > 0 ? ` សម្រាប់ការទិញលើសពី $${v.minSpend}` : '';
    const codeEn = v.code ? ` — use code ${v.code}` : '';
    const codeKm = v.code ? ` — ប្រើកូដ ${v.code}` : '';
    const freeDelivery = v.discountType === 'percent' && v.discountValue >= 100;
    if (v.appliesTo === 'delivery') {
        const baseEn = freeDelivery
            ? 'Free delivery'
            : `${amount} off delivery`;
        const baseKm = freeDelivery ? 'ដឹកជញ្ជូនឥតគិតថ្លៃ' : `បញ្ចុះថ្លៃដឹក ${amount}`;
        return {
            en: `${baseEn}${minEn}${codeEn}`,
            km: `${baseKm}${minKm}${codeKm}`,
        };
    }
    return {
        en: `Get ${amount} off${minEn}${codeEn}`,
        km: `បញ្ចុះតម្លៃ ${amount}${minKm}${codeKm}`,
    };
}

interface AnnouncementDialogProps {
    open: boolean;
    item?: Announcement | null;
    onOpenChange: (open: boolean) => void;
    onSave: (announcement: Announcement) => void;
}

export function AnnouncementDialog({
    open,
    item,
    onOpenChange,
    onSave,
}: AnnouncementDialogProps) {
    const { t } = useI18n();
    const { toast } = useToast();
    const isEdit = Boolean(item);
    const { data: storeConfig } = useStoreConfig();
    const brandColor = storeConfig?.config.themeColor ?? '#ec4899';

    const { data: vouchers = [] } = useVouchers();

    const [textEn, setTextEn] = useState(item?.textEn ?? '');
    const [textKm, setTextKm] = useState(item?.textKm ?? '');
    const [enabled, setEnabled] = useState(item?.enabled ?? true);
    const [startAt, setStartAt] = useState(item?.startAt ?? '');
    const [endAt, setEndAt] = useState(item?.endAt ?? '');
    const [fromPromo, setFromPromo] = useState(item?.voucherId ?? '');
    const [customBg, setCustomBg] = useState(Boolean(item?.bgColor));
    const [bgColor, setBgColor] = useState(item?.bgColor ?? '#ec4899');
    const [dismissible, setDismissible] = useState(item?.dismissible ?? false);
    const [hexDraft, setHexDraft] = useState(item?.bgColor ?? '');

    const barColor = customBg && HEX.test(bgColor) ? bgColor : brandColor;
    const isPreset = customBg && PRESETS.includes(bgColor.toLowerCase());

    function pickColor(hex: string) {
        setCustomBg(true);
        setBgColor(hex);
        setHexDraft(hex);
    }

    function applyPromo(id: string) {
        setFromPromo(id);
        const v = vouchers.find((x) => x.id === id);
        if (!v) return;
        const text = promoText(v);
        setTextEn(text.en);
        setTextKm(text.km);
        if (v.startAt) setStartAt(v.startAt);
        if (v.endAt) setEndAt(v.endAt);
    }

    function handleSave() {
        if (!textEn.trim() && !textKm.trim()) {
            toast({
                title: t('settings.announce.required'),
                variant: 'destructive',
            });
            return;
        }
        onSave({
            id: item?.id ?? newId(),
            textEn: textEn.trim(),
            textKm: textKm.trim(),
            enabled,
            startAt: startAt || null,
            endAt: endAt || null,
            voucherId: fromPromo || null,
            bgColor: customBg && HEX.test(bgColor) ? bgColor : null,
            dismissible,
        });
    }

    const sectionLabel = 'text-sm font-medium';

    return (
        <ResponsiveModal
            open={open}
            onOpenChange={onOpenChange}
            className="overflow-hidden sm:max-w-3xl"
        >
            <div className="flex min-h-0 flex-col min-[1027px]:max-h-[85vh]">
                {/* Header: always visible */}
                <div className="sticky top-0 z-10 shrink-0 border-b bg-popover min-[1027px]:z-auto px-6 pb-4 pt-6">
                    <h2 className="pr-10 text-xl font-bold tracking-tight">
                        {isEdit
                            ? t('settings.announce.editTitle')
                            : t('settings.announce.add')}
                    </h2>
                </div>

                {/* Body: the only part that scrolls */}
                <div className="min-h-0 flex-1 overflow-y-auto px-6 py-5">
                    <div className="grid gap-x-8 gap-y-5 min-[1027px]:grid-cols-2">
                        <div className="space-y-5">
                            {vouchers.length > 0 && (
                                <div className="space-y-1.5">
                                    <label
                                        className={cn(
                                            sectionLabel,
                                            'flex items-center gap-1.5',
                                        )}
                                    >
                                        <Ticket className="size-4 text-muted-foreground" />
                                        {t('settings.announce.fromPromo')}
                                    </label>
                                    <Select
                                        value={fromPromo || '__none__'}
                                        onValueChange={(v) => {
                                            if (v === '__none__')
                                                setFromPromo('');
                                            else if (v) applyPromo(v);
                                        }}
                                    >
                                        <SelectTrigger className="h-11 w-full">
                                            <SelectValue>
                                                {(val: string) => {
                                                    const v = vouchers.find(
                                                        (x) => x.id === val,
                                                    );
                                                    return v
                                                        ? `${v.nameEn}${v.code ? ` - ${v.code}` : ''}`
                                                        : t(
                                                              'settings.announce.fromPromoNone',
                                                          );
                                                }}
                                            </SelectValue>
                                        </SelectTrigger>
                                        <SelectContent>
                                            <SelectItem value="__none__">
                                                {t(
                                                    'settings.announce.fromPromoNone',
                                                )}
                                            </SelectItem>
                                            {vouchers.map((v) => (
                                                <SelectItem
                                                    key={v.id}
                                                    value={v.id}
                                                >
                                                    {v.nameEn}
                                                    {v.code
                                                        ? ` - ${v.code}`
                                                        : ` - ${t('voucher.automatic')}`}
                                                </SelectItem>
                                            ))}
                                        </SelectContent>
                                    </Select>
                                    <p className="text-xs text-muted-foreground">
                                        {fromPromo
                                            ? t(
                                                  'settings.announce.fromPromoSynced',
                                              )
                                            : t(
                                                  'settings.announce.fromPromoDesc',
                                              )}
                                    </p>
                                </div>
                            )}

                            <BilingualField
                                label={t('settings.announce.text')}
                                en={textEn}
                                km={textKm}
                                onEn={setTextEn}
                                onKm={setTextKm}
                                textarea
                            />

                            <div className="grid gap-4 sm:grid-cols-2">
                                <div className="space-y-1.5">
                                    <label className={sectionLabel}>
                                        {t('settings.announce.start')}
                                    </label>
                                    <DatePicker
                                        value={startAt}
                                        onChange={setStartAt}
                                    />
                                </div>
                                <div className="space-y-1.5">
                                    <label className={sectionLabel}>
                                        {t('settings.announce.end')}
                                    </label>
                                    <DatePicker
                                        value={endAt}
                                        onChange={setEndAt}
                                    />
                                </div>
                            </div>
                        </div>
                        <div className="space-y-5">
                            {/* Bar colour: brand, a few ready-made colours, or custom */}
                            <div className="space-y-2">
                                <label className={sectionLabel}>
                                    {t('settings.announce.colour')}
                                </label>
                                {/* Brand colour or any colour you like */}
                                <div className="flex flex-wrap items-center gap-2">
                                    <button
                                        type="button"
                                        onClick={() => setCustomBg(false)}
                                        className={cn(
                                            'flex h-9 items-center gap-2 rounded-full border px-3 text-sm font-medium transition-colors hover:bg-muted',
                                            !customBg &&
                                                'border-foreground/60 bg-muted ring-1 ring-foreground/60',
                                        )}
                                    >
                                        <span
                                            className="size-4 rounded-full ring-1 ring-black/10"
                                            style={{
                                                backgroundColor: brandColor,
                                            }}
                                        />
                                        {t('settings.announce.colourBrand')}
                                    </button>
                                    {/* opens the system colour picker */}
                                    <label
                                        className={cn(
                                            'relative cursor-pointer',
                                            'flex h-9 items-center gap-2 rounded-full border px-3 text-sm font-medium transition-colors hover:bg-muted',
                                            customBg &&
                                                !isPreset &&
                                                'border-foreground/60 bg-muted ring-1 ring-foreground/60',
                                        )}
                                    >
                                        <span
                                            className="size-4 rounded-full ring-1 ring-black/10"
                                            style={{
                                                background:
                                                    customBg && !isPreset
                                                        ? bgColor
                                                        : 'conic-gradient(#ef4444,#f59e0b,#84cc16,#06b6d4,#6366f1,#d946ef,#ef4444)',
                                            }}
                                        />
                                        {t('settings.announce.colourCustom')}
                                        <input
                                            type="color"
                                            value={
                                                HEX.test(bgColor)
                                                    ? bgColor
                                                    : '#ec4899'
                                            }
                                            onChange={(e) =>
                                                pickColor(e.target.value)
                                            }
                                            aria-label={t(
                                                'settings.announce.bgColor',
                                            )}
                                            className="absolute inset-0 size-full cursor-pointer opacity-0"
                                        />
                                    </label>
                                </div>
                                {/* Ready-made colours */}
                                <div className="flex flex-wrap items-center gap-2.5 pt-1">
                                    {PRESETS.map((hex) => {
                                        const on =
                                            customBg &&
                                            bgColor.toLowerCase() === hex;
                                        return (
                                            <button
                                                key={hex}
                                                type="button"
                                                aria-label={hex}
                                                onClick={() => pickColor(hex)}
                                                className={cn(
                                                    'flex size-8 items-center justify-center rounded-full ring-offset-2 ring-offset-background transition-transform hover:scale-110',
                                                    on
                                                        ? 'ring-2 ring-foreground'
                                                        : 'ring-1 ring-black/10 dark:ring-white/25',
                                                )}
                                                style={{ backgroundColor: hex }}
                                            >
                                                {on && (
                                                    <Check
                                                        className="size-4"
                                                        style={{
                                                            color: readableText(
                                                                hex,
                                                            ),
                                                        }}
                                                    />
                                                )}
                                            </button>
                                        );
                                    })}
                                </div>
                                {customBg && !isPreset && (
                                    <div className="flex items-center gap-2">
                                        <span
                                            className="size-9 shrink-0 rounded-lg ring-1 ring-black/10"
                                            style={{
                                                backgroundColor: barColor,
                                            }}
                                        />
                                        <input
                                            value={hexDraft}
                                            onChange={(e) => {
                                                const v = e.target.value.trim();
                                                const next = v.startsWith('#')
                                                    ? v
                                                    : `#${v}`;
                                                setHexDraft(next);
                                                if (HEX.test(next))
                                                    setBgColor(
                                                        next.toLowerCase(),
                                                    );
                                            }}
                                            maxLength={7}
                                            spellCheck={false}
                                            aria-label={t(
                                                'settings.announce.bgColor',
                                            )}
                                            className="h-9 w-32 rounded-lg border bg-background px-3 font-mono text-sm uppercase outline-none focus-visible:ring-2 focus-visible:ring-ring"
                                        />
                                    </div>
                                )}
                                <p className="text-xs text-muted-foreground">
                                    {t('settings.announce.bgHint')}
                                </p>
                            </div>

                            {/* Options */}
                            <div className="divide-y rounded-xl border">
                                <label className="flex cursor-pointer items-center gap-3 p-3">
                                    <div className="min-w-0 flex-1">
                                        <p className="text-sm font-medium">
                                            {t('settings.announce.dismissible')}
                                        </p>
                                        <p className="text-xs text-muted-foreground">
                                            {t(
                                                'settings.announce.dismissibleDesc',
                                            )}
                                        </p>
                                    </div>
                                    <Switch
                                        checked={dismissible}
                                        onCheckedChange={(v) =>
                                            setDismissible(Boolean(v))
                                        }
                                    />
                                </label>
                                <label className="flex cursor-pointer items-center gap-3 p-3">
                                    <div className="min-w-0 flex-1">
                                        <p className="text-sm font-medium">
                                            {t('settings.sections.visible')}
                                        </p>
                                        <p className="text-xs text-muted-foreground">
                                            {t('settings.announce.visibleDesc')}
                                        </p>
                                    </div>
                                    <Switch
                                        checked={enabled}
                                        onCheckedChange={(v) =>
                                            setEnabled(Boolean(v))
                                        }
                                    />
                                </label>
                            </div>
                        </div>
                    </div>
                </div>

                {/* Footer: always visible */}
                <div className="sticky bottom-0 z-10 flex shrink-0 justify-end gap-2 border-t bg-neutral-50 px-6 py-4 dark:bg-neutral-800">
                    <Button
                        type="button"
                        variant="outline"
                        onClick={() => onOpenChange(false)}
                    >
                        {t('common.cancel')}
                    </Button>
                    <Button
                        type="button"
                        onClick={handleSave}
                        className="bg-pink-400 text-white hover:bg-pink-500 dark:bg-pink-700 dark:text-pink-200 dark:hover:bg-pink-800"
                    >
                        {isEdit ? (
                            <Save className="size-4" />
                        ) : (
                            <Plus className="size-4" />
                        )}
                        {isEdit
                            ? t('settings.saveChanges')
                            : t('settings.announce.add')}
                    </Button>
                </div>
            </div>
        </ResponsiveModal>
    );
}

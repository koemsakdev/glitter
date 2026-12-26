'use client';

import { useQueryClient } from '@tanstack/react-query';
import { LoadingScreen } from '@/components/feedback/loading-screen';
import { DeliveryConfigCard } from '@/features/settings/components/delivery-config-card';
import { SettingsPageHeader } from '@/features/settings/components/settings-shared';
import {
    useSaveStoreConfig,
    useStoreConfig,
} from '@/features/settings/use-settings';
import type { StoreConfig } from '@/features/settings/store-config';
import { getErrorMessage } from '@/lib/api-client';
import { useI18n } from '@/lib/i18n';
import { useToast } from '@/hooks/use-toast';

const CONFIG_KEY = ['app-settings', 'store-config'] as const;

/**
 * Settings → Delivery & payment: shipping regions, delivery options,
 * payment options and the pay-first hold time (ABA credentials are set
 * inside each ABA payment option).
 */
export default function DeliverySettingsPage() {
    const { t } = useI18n();
    const { toast } = useToast();
    const queryClient = useQueryClient();
    const { data, isLoading } = useStoreConfig();
    const save = useSaveStoreConfig();

    if (isLoading || !data) return <LoadingScreen variant="page" />;

    function persist(delivery: StoreConfig['delivery']) {
        if (!data) return;
        const nextConfig = { ...data.config, delivery };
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

    return (
        <div className="space-y-6">
            <SettingsPageHeader
                title={t('settings.tab.delivery')}
                description={t('settings.desc.delivery')}
            />
            <DeliveryConfigCard
                value={data.config.delivery}
                saving={save.isPending}
                onChange={persist}
            />
        </div>
    );
}

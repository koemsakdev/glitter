'use client';

import type { ReactNode } from 'react';
import { MobileBarTitle } from '@/lib/mobile-bar';
import type { Lang } from '@/lib/locale';

/**
 * Names the shared phone top bar (MobileHeader) for this screen. A screen
 * action (e.g. "Receipt", "Mark all read") is shown at the top of the page on
 * phones, so the bar's right side stays the same on every screen.
 */
export function MobileAppBar({
    title,
    fallbackHref,
    action,
}: {
    lang: Lang;
    title: string;
    fallbackHref?: string;
    useHistory?: boolean;
    action?: ReactNode;
}) {
    return (
        <>
            <MobileBarTitle title={title} backHref={fallbackHref} />
            {action && (
                <div className="mb-3 mt-3 flex justify-end md:hidden">{action}</div>
            )}
        </>
    );
}

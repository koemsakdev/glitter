'use client';

import { useEffect, useSyncExternalStore } from 'react';

/**
 * The phone top bar is ONE shared component (MobileHeader). Screens don't draw
 * their own bar; they just tell it their title (and where "back" should go
 * when there's no history) by rendering <MobileBarTitle />.
 */
type Bar = { title: string; backHref?: string } | null;

let current: Bar = null;
const listeners = new Set<() => void>();
function set(bar: Bar) {
    current = bar;
    listeners.forEach((l) => l());
}
function subscribe(l: () => void) {
    listeners.add(l);
    return () => listeners.delete(l);
}

export function useMobileBar(): Bar {
    return useSyncExternalStore(subscribe, () => current, () => null);
}

/** Sets the shared phone top bar's title while this screen is shown. */
export function MobileBarTitle({
    title,
    backHref,
}: {
    title: string;
    backHref?: string;
}) {
    useEffect(() => {
        set({ title, backHref });
        return () => set(null);
    }, [title, backHref]);
    return null;
}

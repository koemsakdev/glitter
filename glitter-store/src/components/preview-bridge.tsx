'use client';

import { useEffect } from 'react';

/**
 * Only active when the store is shown inside the dashboard's live preview
 * (an iframe). The dashboard can ask it to scroll to a home/products section
 * and briefly outline it, so the owner sees which block they picked, and
 * asks which sections are on the page (some layouts leave a few out). It
 * can also point at a header menu link the owner clicked.
 * Scrolling is all it does — no data is read or changed.
 */
export function PreviewBridge() {
    useEffect(() => {
        if (window.parent === window) return;
        let clear: ReturnType<typeof setTimeout> | undefined;

        const presentIds = () =>
            [
                ...document.querySelectorAll<HTMLElement>('[data-section-id]'),
            ].map((x) => x.dataset.sectionId ?? '');

        // Sections can stream in after load and change on a live refresh,
        // so tell the dashboard whenever the list on the page changes.
        // (Only section ids — nothing private.)
        let last = '';
        let pushTimer: ReturnType<typeof setTimeout> | undefined;
        const push = () => {
            clearTimeout(pushTimer);
            pushTimer = setTimeout(() => {
                const present = presentIds();
                const sig = present.join(',');
                if (sig === last) return;
                last = sig;
                window.parent.postMessage(
                    { type: 'glitter-sections-present', present },
                    '*',
                );
            }, 250);
        };
        const observer = new MutationObserver(push);
        observer.observe(document.body, { childList: true, subtree: true });

        function onMessage(e: MessageEvent) {
            const d = e.data as { type?: string; id?: unknown };
            if (d?.type === 'glitter-sections-check') {
                e.source?.postMessage(
                    { type: 'glitter-sections-present', present: presentIds() },
                    { targetOrigin: e.origin },
                );
                return;
            }
            if (d?.type === 'glitter-nav-focus' && typeof d.id === 'string') {
                // Point at a header menu link (it's at the top of the page).
                const link = document.querySelector<HTMLElement>(
                    `[data-nav-id="${CSS.escape(d.id)}"]`,
                );
                if (!link) return;
                window.scrollTo({ top: 0, behavior: 'smooth' });
                flash(link, '9999px', '2px');
                return;
            }
            if (d?.type !== 'glitter-section-focus' || typeof d.id !== 'string')
                return;
            const el = document.querySelector<HTMLElement>(
                `[data-section-id="${CSS.escape(d.id)}"]`,
            );
            e.source?.postMessage(
                { type: 'glitter-section-found', id: d.id, found: !!el },
                { targetOrigin: e.origin },
            );
            if (!el) return;
            el.scrollIntoView({ behavior: 'smooth', block: 'start' });
            flash(el, '16px', '-3px');
        }

        function flash(el: HTMLElement, radius: string, offset: string) {
            clearTimeout(clear);
            document
                .querySelectorAll<HTMLElement>('[data-preview-focus]')
                .forEach((x) => {
                    x.removeAttribute('data-preview-focus');
                    x.style.outline = '';
                });
            el.setAttribute('data-preview-focus', '');
            el.style.outline = '3px solid var(--brand)';
            el.style.outlineOffset = offset;
            el.style.borderRadius = radius;
            clear = setTimeout(() => {
                el.removeAttribute('data-preview-focus');
                el.style.outline = '';
            }, 1800);
        }

        window.addEventListener('message', onMessage);

        // Tell the dashboard how tall the header is (announcement bar
        // included), so a header-only preview can show exactly that.
        const header = document.querySelector<HTMLElement>(
            '[data-preview-header]',
        );
        let lastH = -1;
        const headerObserver = new ResizeObserver(() => {
            const height = header?.offsetHeight ?? 0;
            if (height === lastH) return;
            lastH = height;
            window.parent.postMessage(
                { type: 'glitter-header-height', height },
                '*',
            );
        });
        if (header) headerObserver.observe(header);
        // Tell the dashboard we can take messages now (it may have loaded
        // the frame before this page was ready). The ping carries no data.
        window.parent.postMessage({ type: 'glitter-preview-ready' }, '*');
        push();
        return () => {
            window.removeEventListener('message', onMessage);
            observer.disconnect();
            headerObserver.disconnect();
            clearTimeout(pushTimer);
            clearTimeout(clear);
        };
    }, []);
    return null;
}

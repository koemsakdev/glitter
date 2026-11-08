'use client';

/**
 * A guest's checkout details, remembered on this device (only) so the next
 * order doesn't need them typed again. Kept in localStorage — not a cookie,
 * which would send the address to the server on every request.
 */
const KEY = 'glitter_guest_details';

export interface GuestDetails {
    name: string;
    phone: string;
    address: string;
    lat: number | null;
    lng: number | null;
}

export function readGuestDetails(): GuestDetails | null {
    try {
        const raw = localStorage.getItem(KEY);
        if (!raw) return null;
        const d = JSON.parse(raw) as Partial<GuestDetails>;
        return {
            name: d.name ?? '',
            phone: d.phone ?? '',
            address: d.address ?? '',
            lat: typeof d.lat === 'number' ? d.lat : null,
            lng: typeof d.lng === 'number' ? d.lng : null,
        };
    } catch {
        return null;
    }
}

export function saveGuestDetails(details: GuestDetails): void {
    try {
        localStorage.setItem(KEY, JSON.stringify(details));
    } catch {
        // storage blocked — they'll just type them again
    }
}

export function clearGuestDetails(): void {
    try {
        localStorage.removeItem(KEY);
    } catch {
        // ignore
    }
}

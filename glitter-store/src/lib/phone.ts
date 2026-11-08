/**
 * Contact checks for checkout and account forms — the same rules the API
 * enforces, so a shopper sees the problem before submitting.
 */

/**
 * A Cambodian number in local form ("012345678"), or null when it isn't one.
 * Accepts spaces, dashes and the +855 / 855 country code.
 */
export function normalizeKhPhone(phone: string): string | null {
    let digits = phone.replace(/[\s\-().]/g, '');
    if (digits.startsWith('+')) digits = digits.slice(1);
    if (!/^\d+$/.test(digits)) return null;
    if (digits.startsWith('855')) digits = `0${digits.slice(3)}`;
    // 0 + operator/area code (never 0) + 7–8 more digits → 9 or 10 digits.
    return /^0[1-9]\d{7,8}$/.test(digits) ? digits : null;
}

export function isValidPhone(phone: string): boolean {
    return normalizeKhPhone(phone) !== null;
}

/** A person's name: 2–60 characters with at least one letter. */
export function isValidName(name: string): boolean {
    const n = name.trim();
    return n.length >= 2 && n.length <= 60 && /\p{L}/u.test(n);
}

/** A delivery address detailed enough for a rider to find. */
export function isValidAddress(address: string): boolean {
    const a = address.trim();
    return a.length >= 8 && /\p{L}/u.test(a);
}

/** "lat,lng" from a (long) Google Maps link, or null. */
export function coordsFromMapsUrl(
    url: string,
): { lat: number; lng: number } | null {
    const patterns = [
        /!3d(-?\d+(?:\.\d+)?)!4d(-?\d+(?:\.\d+)?)/,
        /[?&](?:q|query|ll|destination|daddr)=(-?\d+(?:\.\d+)?)(?:,|%2C)\s*(-?\d+(?:\.\d+)?)/i,
        /\/(?:place|search|dir)\/(-?\d+(?:\.\d+)?)(?:,|%2C)\s*\+?(-?\d+(?:\.\d+)?)/i,
        /@(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/,
        /^\s*(-?\d{1,2}\.\d+)\s*,\s*(-?\d{1,3}\.\d+)\s*$/, // plain "11.55, 104.92"
    ];
    let text = url;
    try {
        text = decodeURIComponent(url);
    } catch {
        // keep as typed
    }
    for (const re of patterns) {
        const m = text.match(re);
        if (!m) continue;
        const lat = Number(m[1]);
        const lng = Number(m[2]);
        if (Math.abs(lat) <= 90 && Math.abs(lng) <= 180) return { lat, lng };
    }
    return null;
}

/** Link that opens a point in Google Maps (app on phones). */
export function googleMapsUrl(lat: number, lng: number): string {
    return `https://www.google.com/maps/search/?api=1&query=${lat},${lng}`;
}

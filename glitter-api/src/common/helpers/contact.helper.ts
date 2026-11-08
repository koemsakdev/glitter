/**
 * Checks for the contact details a shopper types at checkout (and later
 * edits), so orders always carry a reachable phone and a real address.
 */

/**
 * A Cambodian mobile/landline number in local form ("012345678"), or null when
 * it isn't one. Accepts spaces, dashes and the +855 / 855 country code.
 */
export function normalizeKhPhone(
  raw: string | null | undefined,
): string | null {
  let digits = (raw ?? '').replace(/[\s\-().]/g, '');
  if (digits.startsWith('+')) digits = digits.slice(1);
  if (!/^\d+$/.test(digits)) return null;
  if (digits.startsWith('855')) digits = `0${digits.slice(3)}`;
  // 0 + operator/area code (never 0) + 7–8 more digits → 9 or 10 digits.
  return /^0[1-9]\d{7,8}$/.test(digits) ? digits : null;
}

/** A person's name: 2–60 characters with at least one letter, not a number. */
export function isValidName(raw: string | null | undefined): boolean {
  const name = (raw ?? '').trim();
  return name.length >= 2 && name.length <= 60 && /\p{L}/u.test(name);
}

/** A delivery address detailed enough for a rider to find. */
export function isValidAddress(raw: string | null | undefined): boolean {
  const address = (raw ?? '').trim();
  return address.length >= 8 && /\p{L}/u.test(address);
}

/** Pull "lat,lng" out of a Google Maps URL (place pin, query or viewport). */
export function coordsFromMapsUrl(
  url: string,
): { lat: number; lng: number } | null {
  const patterns = [
    /!3d(-?\d+(?:\.\d+)?)!4d(-?\d+(?:\.\d+)?)/, // the dropped pin itself
    /[?&](?:q|query|ll|destination|daddr)=(-?\d+(?:\.\d+)?)(?:,|%2C)\s*(-?\d+(?:\.\d+)?)/i,
    /\/(?:place|search|dir)\/(-?\d+(?:\.\d+)?)(?:,|%2C)\s*\+?(-?\d+(?:\.\d+)?)/i,
    /@(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/, // map viewport centre
  ];
  for (const re of patterns) {
    const m = url.match(re);
    if (!m) continue;
    const lat = Number(m[1]);
    const lng = Number(m[2]);
    if (Math.abs(lat) <= 90 && Math.abs(lng) <= 180) return { lat, lng };
  }
  return null;
}

/**
 * A `?next=` value that's safe to send the shopper to after signing in: a
 * path on this site only (never `//evil.com` or `https://…`).
 */
export function safeNext(value: string | string[] | undefined): string {
    const v = Array.isArray(value) ? value[0] : value;
    return v && v.startsWith('/') && !v.startsWith('//') ? v : '/account';
}

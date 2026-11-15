/**
 * Facebook login for phones: a full-page redirect instead of a popup.
 * Mobile browsers open popups as a new tab (and block them in Facebook's own
 * in-app browser), so on phones we send the whole page to Facebook's login
 * dialog and come back to the same page with the token in the URL hash.
 */

const KEY = 'glitter_fb_redirect';
const DIALOG = 'https://www.facebook.com/v21.0/dialog/oauth';

type Pending = { state: string; returnTo: string };

export type FacebookReturn =
    { accessToken: string; returnTo: string } | { cancelled: true } | null;

/** Leave for Facebook's login dialog; we return to this page afterwards. */
export function startFacebookRedirect(appId: string, returnTo: string) {
    const state = crypto.randomUUID();
    try {
        sessionStorage.setItem(KEY, JSON.stringify({ state, returnTo }));
    } catch {
        // private mode without storage: the state check below then fails safe
    }
    const params = new URLSearchParams({
        client_id: appId,
        // Must match a "Valid OAuth Redirect URI" in the Meta app exactly.
        redirect_uri: location.origin + location.pathname,
        response_type: 'token',
        scope: 'public_profile,email',
        state,
    });
    location.assign(`${DIALOG}?${params}`);
}

/**
 * On the page Facebook sent us back to: read the result once, check it's the
 * login WE started (state matches), and clean the token out of the URL.
 */
export function takeFacebookReturn(): FacebookReturn {
    const hash = new URLSearchParams(location.hash.slice(1));
    const query = new URLSearchParams(location.search);
    const state = hash.get('state') ?? query.get('state');
    let pending: Pending | null = null;
    try {
        pending = JSON.parse(sessionStorage.getItem(KEY) ?? 'null');
    } catch {
        pending = null;
    }
    if (!state || !pending || pending.state !== state) return null;

    sessionStorage.removeItem(KEY);
    // Drop the token / error params from the address bar and history.
    history.replaceState(null, '', location.pathname);

    const accessToken = hash.get('access_token');
    if (!accessToken) return { cancelled: true };
    return { accessToken, returnTo: pending.returnTo };
}

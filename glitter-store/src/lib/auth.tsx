'use client';

import { googleLogout } from '@react-oauth/google';
import {
    createContext,
    useCallback,
    useContext,
    useEffect,
    useState,
    type ReactNode,
} from 'react';

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:5001';
const ACCESS_KEY = 'glitter_access';
const REFRESH_KEY = 'glitter_refresh';

export type AuthProvider = 'email' | 'google' | 'facebook' | 'telegram';

export interface AuthUser {
    id: string;
    email: string | null;
    fullName: string | null;
    phoneNumber: string | null;
    profileImageUrl: string | null;
    role: string;
    emailVerifiedAt: string | null;
    phoneVerifiedAt: string | null;
    /** Providers linked to this account (from /api/auth/me). */
    linkedProviders?: AuthProvider[];
    createdAt?: string;
}

export interface RegisterValues {
    fullName: string;
    email: string;
    password: string;
    phoneNumber?: string;
}

export interface TelegramAuthData {
    id: number;
    first_name: string;
    last_name?: string;
    username?: string;
    photo_url?: string;
    auth_date: number;
    hash: string;
}

/** Thrown by login() when the account must verify its email first. */
export class EmailNotVerifiedError extends Error {
    constructor(
        message: string,
        readonly email: string,
    ) {
        super(message);
        this.name = 'EmailNotVerifiedError';
    }
}

interface AuthContextValue {
    user: AuthUser | null;
    loading: boolean;
    login: (email: string, password: string) => Promise<void>;
    /** Signs in with a Google access token (from the Google popup). */
    loginWithGoogle: (accessToken: string) => Promise<void>;
    /** Signs in with a Facebook access token (from the Facebook popup). */
    loginWithFacebook: (accessToken: string) => Promise<void>;
    loginWithTelegram: (payload: TelegramAuthData) => Promise<void>;
    /** Link an OAuth provider to the CURRENT account (Connect flow). */
    linkProvider: (
        provider: 'google' | 'facebook' | 'telegram',
        body: Record<string, unknown>,
    ) => Promise<void>;
    /** Creates the account and emails a code; resolves with that email. */
    register: (
        values: RegisterValues,
    ) => Promise<{ email: string; emailSent: boolean }>;
    /** Confirm the emailed code — verifies the email and signs in. */
    confirmEmail: (email: string, code: string) => Promise<void>;
    resendEmailCode: (email: string) => Promise<void>;
    logout: () => Promise<void>;
    refreshUser: () => Promise<void>;
    /** Fetch with bearer token + automatic refresh on 401. */
    authFetch: (path: string, init?: RequestInit) => Promise<Response>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function saveTokens(tokens: {
    accessToken?: string | null;
    refreshToken?: string | null;
}) {
    if (tokens.accessToken)
        localStorage.setItem(ACCESS_KEY, tokens.accessToken);
    if (tokens.refreshToken)
        localStorage.setItem(REFRESH_KEY, tokens.refreshToken);
}
function clearTokens() {
    localStorage.removeItem(ACCESS_KEY);
    localStorage.removeItem(REFRESH_KEY);
}

export function AuthProvider({ children }: { children: ReactNode }) {
    const [user, setUser] = useState<AuthUser | null>(null);
    const [loading, setLoading] = useState(true);

    const tryRefresh = useCallback(async (): Promise<boolean> => {
        const rt =
            typeof window !== 'undefined'
                ? localStorage.getItem(REFRESH_KEY)
                : null;
        if (!rt) return false;
        try {
            const res = await fetch(`${API_URL}/api/auth/refresh`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ refreshToken: rt }),
            });
            if (!res.ok) return false;
            const data = (await res.json()) as {
                tokens: { accessToken: string; refreshToken: string };
            };
            saveTokens(data.tokens);
            return true;
        } catch {
            return false;
        }
    }, []);

    const authFetch = useCallback(
        async (path: string, init: RequestInit = {}): Promise<Response> => {
            const run = (token: string | null) => {
                const headers = new Headers(init.headers);
                if (token) headers.set('Authorization', `Bearer ${token}`);
                // Let the browser set the multipart boundary for FormData;
                // only default to JSON for plain bodies.
                if (
                    init.body &&
                    !(init.body instanceof FormData) &&
                    !headers.has('Content-Type')
                )
                    headers.set('Content-Type', 'application/json');
                return fetch(`${API_URL}${path}`, { ...init, headers });
            };
            let token = localStorage.getItem(ACCESS_KEY);
            let res = await run(token);
            if (res.status === 401 && (await tryRefresh())) {
                token = localStorage.getItem(ACCESS_KEY);
                res = await run(token);
            }
            return res;
        },
        [tryRefresh],
    );

    /**
     * Reload the signed-in user. Returns false when the API couldn't be
     * reached (offline / API restarting) — then the saved session is KEPT,
     * not cleared; only a real "not authorised" answer signs the user out.
     */
    const loadUser = useCallback(async (): Promise<boolean> => {
        let res: Response;
        try {
            res = await authFetch('/api/auth/me');
        } catch {
            return false;
        }
        if (res.ok) {
            const data = (await res.json()) as { data: AuthUser };
            setUser(data.data);
        } else if (res.status === 401 || res.status === 403) {
            clearTokens();
            setUser(null);
        }
        return true;
    }, [authFetch]);

    const refreshUser = useCallback(async () => {
        await loadUser();
    }, [loadUser]);

    useEffect(() => {
        if (!localStorage.getItem(ACCESS_KEY)) {
            setLoading(false);
            return;
        }
        let cancelled = false;
        let timer: ReturnType<typeof setTimeout> | undefined;
        // Retry a few times if the API is briefly unreachable.
        const attempt = async (tries: number) => {
            const reached = await loadUser();
            if (cancelled) return;
            if (!reached && tries < 4) {
                timer = setTimeout(
                    () => void attempt(tries + 1),
                    2000 * (tries + 1),
                );
                return;
            }
            setLoading(false);
        };
        void attempt(0);
        return () => {
            cancelled = true;
            clearTimeout(timer);
        };
    }, [loadUser]);

    const login = useCallback(async (email: string, password: string) => {
        const res = await fetch(`${API_URL}/api/auth/login`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email, password }),
        });
        if (!res.ok) {
            const e = (await res.json().catch(() => ({}))) as {
                message?: string;
                code?: string;
                email?: string;
            };
            if (e.code === 'EMAIL_NOT_VERIFIED') {
                throw new EmailNotVerifiedError(
                    e.message || 'Please verify your email',
                    e.email || email,
                );
            }
            throw new Error(e.message || 'Login failed');
        }
        const data = (await res.json()) as {
            user: AuthUser;
            tokens: { accessToken: string; refreshToken: string };
        };
        saveTokens(data.tokens);
        setUser(data.user);
    }, []);

    /** Exchange a Google/Facebook access token for our session. */
    const loginWithOAuth = useCallback(
        async (provider: 'google' | 'facebook', accessToken: string) => {
            const res = await fetch(`${API_URL}/api/auth/${provider}`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ accessToken }),
            });
            if (!res.ok) {
                const e = (await res.json().catch(() => ({}))) as {
                    message?: string;
                };
                throw new Error(e.message || 'Sign-in failed');
            }
            const data = (await res.json()) as {
                user: AuthUser;
                tokens: { accessToken: string; refreshToken: string };
            };
            saveTokens(data.tokens);
            setUser(data.user);
        },
        [],
    );
    const loginWithGoogle = useCallback(
        (accessToken: string) => loginWithOAuth('google', accessToken),
        [loginWithOAuth],
    );
    const loginWithFacebook = useCallback(
        (accessToken: string) => loginWithOAuth('facebook', accessToken),
        [loginWithOAuth],
    );

    const loginWithTelegram = useCallback(async (payload: TelegramAuthData) => {
        const res = await fetch(`${API_URL}/api/auth/telegram`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload),
        });
        if (!res.ok) {
            const e = (await res.json().catch(() => ({}))) as {
                message?: string;
            };
            throw new Error(e.message || 'Telegram sign-in failed');
        }
        const data = (await res.json()) as {
            user: AuthUser;
            tokens: { accessToken: string; refreshToken: string };
        };
        saveTokens(data.tokens);
        setUser(data.user);
    }, []);

    const register = useCallback(async (values: RegisterValues) => {
        const res = await fetch(`${API_URL}/api/auth/register`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(values),
        });
        if (!res.ok) {
            const e = (await res.json().catch(() => ({}))) as {
                message?: string | string[];
            };
            const msg = Array.isArray(e.message) ? e.message[0] : e.message;
            throw new Error(msg || 'Registration failed');
        }
        const data = (await res.json()) as {
            email?: string;
            emailSent?: boolean;
        };
        return {
            email: data.email || values.email,
            emailSent: data.emailSent !== false,
        };
    }, []);

    const confirmEmail = useCallback(async (email: string, code: string) => {
        const res = await fetch(`${API_URL}/api/auth/email/confirm`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email, code }),
        });
        if (!res.ok) {
            const e = (await res.json().catch(() => ({}))) as {
                message?: string | string[];
            };
            const msg = Array.isArray(e.message) ? e.message[0] : e.message;
            throw new Error(msg || 'Incorrect code');
        }
        const data = (await res.json()) as {
            user: AuthUser;
            tokens: { accessToken: string; refreshToken: string };
        };
        saveTokens(data.tokens);
        setUser(data.user);
    }, []);

    const resendEmailCode = useCallback(async (email: string) => {
        const res = await fetch(`${API_URL}/api/auth/email/resend`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email }),
        });
        if (!res.ok) {
            const e = (await res.json().catch(() => ({}))) as {
                message?: string;
            };
            throw new Error(e.message || 'Could not resend the code');
        }
    }, []);

    const linkProvider = useCallback(
        async (
            provider: 'google' | 'facebook' | 'telegram',
            body: Record<string, unknown>,
        ) => {
            const res = await authFetch(`/api/auth/${provider}/link`, {
                method: 'POST',
                body: JSON.stringify(body),
            });
            if (!res.ok) {
                const e = (await res.json().catch(() => ({}))) as {
                    message?: string;
                };
                throw new Error(e.message || 'Could not connect account');
            }
            await refreshUser();
        },
        [authFetch, refreshUser],
    );

    const logout = useCallback(async () => {
        try {
            await authFetch('/api/auth/logout', { method: 'POST' });
        } catch {
            // ignore — clear locally regardless
        }
        googleLogout();
        clearTokens();
        setUser(null);
    }, [authFetch]);

    return (
        <AuthContext.Provider
            value={{
                user,
                loading,
                login,
                loginWithGoogle,
                loginWithFacebook,
                loginWithTelegram,
                linkProvider,
                register,
                confirmEmail,
                resendEmailCode,
                logout,
                refreshUser,
                authFetch,
            }}
        >
            {children}
        </AuthContext.Provider>
    );
}

export function useAuth(): AuthContextValue {
    const ctx = useContext(AuthContext);
    if (!ctx) throw new Error('useAuth must be used within AuthProvider');
    return ctx;
}

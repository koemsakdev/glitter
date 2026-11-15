import { z } from 'zod';
import { isStrongPassword } from '@/components/auth/password-strength';
import { tr, type Lang } from '@/lib/locale';
import { isValidName, isValidPhone } from '@/lib/phone';

/**
 * Form rules (zod) for the account forms, with messages in the shopper's
 * language. Each field gets its own message so it can be shown right under
 * the input that needs fixing.
 */

const email = (lang: Lang) =>
    z
        .string()
        .trim()
        .min(1, tr(lang, 'emailRequired'))
        .pipe(z.email(tr(lang, 'invalidEmail')));

export const loginSchema = (lang: Lang) =>
    z.object({
        email: email(lang),
        password: z.string().min(1, tr(lang, 'passwordRequired')),
    });

export const registerSchema = (lang: Lang) =>
    z.object({
        fullName: z
            .string()
            .trim()
            .min(1, tr(lang, 'nameRequired'))
            .refine(isValidName, tr(lang, 'nameInvalid')),
        email: email(lang),
        password: z
            .string()
            .min(1, tr(lang, 'passwordRequired'))
            .refine(isStrongPassword, tr(lang, 'pwNotStrong')),
        // Optional — but when given it must be a Cambodian number.
        phone: z
            .string()
            .trim()
            .refine((p) => !p || isValidPhone(p), tr(lang, 'invalidPhone')),
    });

/** The first problem per field, or null when everything is valid. */
export function fieldErrors<S extends z.ZodObject>(
    schema: S,
    data: z.input<S>,
): Partial<Record<keyof z.input<S>, string>> | null {
    const result = schema.safeParse(data);
    if (result.success) return null;
    const errors: Partial<Record<keyof z.input<S>, string>> = {};
    for (const issue of result.error.issues) {
        const key = issue.path[0] as keyof z.input<S>;
        errors[key] ??= issue.message;
    }
    return errors;
}

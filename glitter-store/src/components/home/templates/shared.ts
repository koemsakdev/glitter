import { getProducts } from '@/lib/api';
import { pick, type Lang } from '@/lib/locale';
import type { HomeSection, StoreConfig } from '@/lib/store-config';
import type { Category, Product } from '@/lib/types';

/** Props every home template gets from the home page. */
export interface HomeTemplateProps {
    config: StoreConfig;
    lang: Lang;
}

/** Enabled home sections, in the order set in the dashboard. */
export function homeSectionsOf(config: StoreConfig): HomeSection[] {
    return config.sections.filter((s) => s.enabled && s.page === 'home');
}

export function sectionTitle(lang: Lang, s: HomeSection): string {
    return pick(lang, s.titleEn ?? '', s.titleKm ?? '');
}

/** Live product count per category (one light, cached request each). */
export async function loadCategoryCounts(
    categories: Category[],
): Promise<Record<string, number>> {
    return Object.fromEntries(
        await Promise.all(
            categories.map(async (c) => {
                const res = await getProducts({
                    categoryId: c.id,
                    limit: 1,
                }).catch(() => null);
                return [c.id, res?.total ?? 0] as const;
            }),
        ),
    );
}

/**
 * On promotion = price really reduced (originalPrice > price) or tagged with
 * the `sale` badge. Other badges (new / hot) are not discounts.
 */
export function isOnSale(p: Product): boolean {
    const discounted =
        p.originalPrice != null && Number(p.originalPrice) > Number(p.price);
    return discounted || (p.badges ?? []).some((b) => b.badgeType === 'sale');
}

/** Discount as a whole percent (0 when not discounted). */
export function discountPercent(p: Product): number {
    if (p.originalPrice == null || Number(p.originalPrice) <= Number(p.price))
        return 0;
    return Math.round((1 - Number(p.price) / Number(p.originalPrice)) * 100);
}

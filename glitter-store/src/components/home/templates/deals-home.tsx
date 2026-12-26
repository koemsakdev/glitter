import { PromoStrip } from '@/components/promo-strip';
import { BannerCarousel } from '@/components/banner-carousel';
import { FeaturesStrip } from '@/components/features-strip';
import { SectionBlock } from '@/components/home-section';
import { resolveSectionProducts } from '@/components/home-section-data';
import { ClosingCta } from '@/components/home/landing-sections';
import { DealsLead, SaleGrid } from '@/components/home/template-parts';
import { PromoOffers } from '@/components/promo-offers';
import {
    getActivePromotions,
    getBanners,
    getCategories,
    getProducts,
} from '@/lib/api';
import type { Banner, Category } from '@/lib/types';
import {
    discountPercent,
    homeSectionsOf,
    isOnSale,
    type HomeTemplateProps,
} from './shared';

/**
 * Deals: promotions first — banners (or a bold deals banner), vouchers from
 * Promotions, products on sale, then the usual sections.
 */
export async function DealsHome({ config, lang }: HomeTemplateProps) {
    const [categories, latest, banners, promos, batch] = await Promise.all([
        getCategories().catch(() => [] as Category[]),
        getProducts({
            limit: 12,
            sortBy: 'createdAt',
            sortOrder: 'DESC',
        }).catch(() => null),
        getBanners().catch(() => [] as Banner[]),
        getActivePromotions(),
        // No "on sale" filter in the API — check a recent batch here.
        getProducts({
            limit: 60,
            sortBy: 'createdAt',
            sortOrder: 'DESC',
        }).catch(() => null),
    ]);
    const onSale = (batch?.data ?? [])
        .filter(isOnSale)
        .sort((a, b) => discountPercent(b) - discountPercent(a));
    const maxOff = onSale.reduce((m, p) => Math.max(m, discountPercent(p)), 0);
    const homeSections = homeSectionsOf(config);
    const sectionProducts = await resolveSectionProducts(
        homeSections,
        latest?.data ?? [],
        getProducts,
    );
    const columns = config.appearance.productColumns;
    const saleCount = Math.max(4, Math.min(8, Number(columns) * 2));

    return (
        <div>
            {banners.length > 0 ? (
                <BannerCarousel banners={banners} lang={lang} />
            ) : (
                <DealsLead lang={lang} maxOff={maxOff} />
            )}
            {promos.length > 0 && (
                <div className="mx-auto max-w-6xl px-4 pt-8">
                    <PromoOffers promos={promos} lang={lang} />
                </div>
            )}
            <SaleGrid
                lang={lang}
                products={onSale.slice(0, saleCount)}
                maxOff={maxOff}
                columns={columns}
            />
            <FeaturesStrip lang={lang} freeOver={config.delivery.freeOver} />
            <PromoStrip
                location="home_top"
                lang={lang}
                className="mx-auto mt-6 max-w-6xl space-y-4 px-4"
            />
            {homeSections.map((section) => (
                <SectionBlock
                    key={section.id}
                    section={section}
                    lang={lang}
                    categories={categories}
                    products={sectionProducts.get(section.id) ?? []}
                    columns={columns}
                />
            ))}
            <PromoStrip
                location="home_middle"
                lang={lang}
                className="mx-auto my-10 max-w-6xl space-y-4 px-4"
            />
            <ClosingCta lang={lang} config={config} />
        </div>
    );
}

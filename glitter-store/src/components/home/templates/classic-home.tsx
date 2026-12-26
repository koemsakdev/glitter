import { PromoStrip } from '@/components/promo-strip';
import { BannerCarousel } from '@/components/banner-carousel';
import { FeaturesStrip } from '@/components/features-strip';
import { SectionBlock } from '@/components/home-section';
import { resolveSectionProducts } from '@/components/home-section-data';
import { getBanners, getCategories, getProducts } from '@/lib/api';
import type { Banner, Category } from '@/lib/types';
import { homeSectionsOf, type HomeTemplateProps } from './shared';

/** Classic: full-width banner carousel, trust strip, then the sections. */
export async function ClassicHome({ config, lang }: HomeTemplateProps) {
    const [categories, latest, banners] = await Promise.all([
        getCategories().catch(() => [] as Category[]),
        getProducts({
            limit: 12,
            sortBy: 'createdAt',
            sortOrder: 'DESC',
        }).catch(() => null),
        getBanners().catch(() => [] as Banner[]),
    ]);
    const homeSections = homeSectionsOf(config);
    const sectionProducts = await resolveSectionProducts(
        homeSections,
        latest?.data ?? [],
        getProducts,
    );

    return (
        <div>
            {/* Promo banners (carousel) — full-bleed hero with blurred backdrop */}
            {banners.length > 0 && (
                <BannerCarousel banners={banners} lang={lang} />
            )}

            {/* Trust / features strip */}
            <FeaturesStrip lang={lang} freeOver={config.delivery.freeOver} />

            {/* Ad slot — top of home */}
            <PromoStrip
                location="home_top"
                lang={lang}
                className="mx-auto mt-6 max-w-6xl space-y-4 px-4"
            />

            {/* Sections (in the order configured in the dashboard) */}
            {homeSections.map((section) => (
                <SectionBlock
                    key={section.id}
                    section={section}
                    lang={lang}
                    categories={categories}
                    products={sectionProducts.get(section.id) ?? []}
                    columns={config.appearance.productColumns}
                />
            ))}

            {/* Ad slot — middle/below sections */}
            <PromoStrip
                location="home_middle"
                lang={lang}
                className="mx-auto my-10 max-w-6xl space-y-4 px-4"
            />
        </div>
    );
}

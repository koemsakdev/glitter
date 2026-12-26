import { PromoStrip } from '@/components/promo-strip';
import { FeaturesStrip } from '@/components/features-strip';
import { SectionBlock } from '@/components/home-section';
import { resolveSectionProducts } from '@/components/home-section-data';
import { BrandStrip } from '@/components/home/brand-strip';
import { CategoryShowcase } from '@/components/home/category-showcase';
import { HomeSpotlight } from '@/components/home/home-spotlight';
import {
    BrandStory,
    ClosingCta,
    Testimonials,
    VisitStores,
} from '@/components/home/landing-sections';
import {
    getActiveBranches,
    getActiveBrands,
    getBanners,
    getBestSellers,
    getCategories,
    getFeaturedReviews,
    getProducts,
} from '@/lib/api';
import type {
    Banner,
    Branch,
    Brand,
    Category,
    FeaturedReview,
    Product,
} from '@/lib/types';
import {
    homeSectionsOf,
    loadCategoryCounts,
    sectionTitle,
    type HomeTemplateProps,
} from './shared';

/**
 * Showcase: a landing page — bento hero, category cards, brand strip, our
 * story, reviews, store locations and a closing call to action.
 */
export async function ShowcaseHome({ config, lang }: HomeTemplateProps) {
    const [
        categories,
        latest,
        banners,
        secondary,
        brands,
        best,
        reviews,
        branches,
    ] = await Promise.all([
        getCategories().catch(() => [] as Category[]),
        getProducts({
            limit: 12,
            sortBy: 'createdAt',
            sortOrder: 'DESC',
        }).catch(() => null),
        getBanners().catch(() => [] as Banner[]),
        getBanners('home_secondary').catch(() => [] as Banner[]),
        getActiveBrands().catch(() => [] as Brand[]),
        getBestSellers(1).catch(() => [] as Product[]),
        getFeaturedReviews(6).catch(() => [] as FeaturedReview[]),
        getActiveBranches().catch(() => [] as Branch[]),
    ]);
    const homeSections = homeSectionsOf(config);
    const [categoryCounts, sectionProducts] = await Promise.all([
        loadCategoryCounts(categories),
        resolveSectionProducts(homeSections, latest?.data ?? [], getProducts),
    ]);
    const hasCategories = homeSections.some((s) => s.type === 'categories');

    return (
        <div>
            <HomeSpotlight
                lang={lang}
                banners={banners}
                secondary={secondary}
                newest={latest?.data?.[0]}
                bestSeller={best[0]}
            />
            <FeaturesStrip lang={lang} freeOver={config.delivery.freeOver} />
            <PromoStrip
                location="home_top"
                lang={lang}
                className="mx-auto mt-6 max-w-6xl space-y-4 px-4"
            />
            {homeSections.map((section, i) => (
                <div key={section.id}>
                    {section.type === 'categories' ? (
                        <div
                            data-section-id={section.id}
                            className="scroll-mt-24"
                        >
                            <CategoryShowcase
                                lang={lang}
                                title={sectionTitle(lang, section)}
                                categories={categories}
                                counts={categoryCounts}
                            />
                        </div>
                    ) : (
                        <SectionBlock
                            section={section}
                            lang={lang}
                            categories={categories}
                            products={sectionProducts.get(section.id) ?? []}
                            columns={config.appearance.productColumns}
                        />
                    )}
                    {/* Brands right after the categories row (or at the end). */}
                    {(section.type === 'categories' ||
                        (!hasCategories && i === homeSections.length - 1)) && (
                        <BrandStrip brands={brands} lang={lang} />
                    )}
                </div>
            ))}
            <BrandStory
                lang={lang}
                config={config}
                products={latest?.data ?? []}
                counts={{
                    brands: brands.length,
                    products: latest?.total ?? 0,
                    stores: branches.length,
                }}
            />
            <Testimonials lang={lang} reviews={reviews} />
            <VisitStores lang={lang} branches={branches} />
            <PromoStrip
                location="home_middle"
                lang={lang}
                className="mx-auto mb-10 max-w-6xl space-y-4 px-4"
            />
            <ClosingCta lang={lang} config={config} />
        </div>
    );
}

import type { Metadata } from 'next';
import { AdSlot } from '@/components/ad-slot';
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
    getFeaturedReviews,
    getBestSellers,
    getCategories,
    getProducts,
    getStoreConfig,
} from '@/lib/api';
import { getLang } from '@/lib/lang';
import type {
    Banner,
    Branch,
    Brand,
    Category,
    FeaturedReview,
    Product,
} from '@/lib/types';

// TEMPORARY preview of the redesigned home page — not linked anywhere.
export const metadata: Metadata = { robots: { index: false } };

export default async function HomePreviewPage() {
    const [
        config,
        lang,
        categories,
        latest,
        banners,
        secondary,
        brands,
        best,
        reviews,
        branches,
    ] = await Promise.all([
        getStoreConfig(),
        getLang(),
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
    const homeSections = config.sections.filter(
        (s) => s.enabled && s.page === 'home',
    );
    // Live product count per category (one light request each, cached).
    const categoryCounts = Object.fromEntries(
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
    const sectionProducts = await resolveSectionProducts(
        homeSections,
        latest?.data ?? [],
        getProducts,
    );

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
            <AdSlot
                location="home_top"
                lang={lang}
                className="mx-auto mt-6 max-w-6xl space-y-4 px-4"
            />
            {homeSections.map((section, i) => (
                <div key={section.id}>
                    {section.type === 'categories' ? (
                        <CategoryShowcase
                            lang={lang}
                            title={
                                (lang === 'km'
                                    ? section.titleKm || section.titleEn
                                    : section.titleEn || section.titleKm) ?? ''
                            }
                            categories={categories}
                            counts={categoryCounts}
                        />
                    ) : (
                        <SectionBlock
                            section={section}
                            lang={lang}
                            categories={categories}
                            products={sectionProducts.get(section.id) ?? []}
                            columns={config.appearance.productColumns}
                        />
                    )}
                    {/* Preview: brands right after the categories row */}
                    {section.type === 'categories' && (
                        <BrandStrip brands={brands} lang={lang} />
                    )}
                    {i === homeSections.length - 1 &&
                        !homeSections.some((s) => s.type === 'categories') && (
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
            <AdSlot
                location="home_middle"
                lang={lang}
                className="mx-auto mb-10 max-w-6xl space-y-4 px-4"
            />
            <ClosingCta lang={lang} config={config} />
        </div>
    );
}

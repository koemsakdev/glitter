import { Fragment } from 'react';
import { PromoStrip } from '@/components/promo-strip';
import { SectionBlock } from '@/components/home-section';
import { resolveSectionProducts } from '@/components/home-section-data';
import { BrandStrip } from '@/components/home/brand-strip';
import { CategoryShowcase } from '@/components/home/category-showcase';
import { BrandStory, Testimonials } from '@/components/home/landing-sections';
import { EditorialHero, FeaturedPick } from '@/components/home/template-parts';
import {
    getActiveBrands,
    getBestSellers,
    getCategories,
    getFeaturedReviews,
    getProducts,
} from '@/lib/api';
import type { Brand, Category, FeaturedReview, Product } from '@/lib/types';
import {
    homeSectionsOf,
    loadCategoryCounts,
    sectionTitle,
    type HomeTemplateProps,
} from './shared';

/**
 * Editorial: a magazine-style page — big headline with a product collage,
 * category cards, the product sections with an "Editor's pick" feature after
 * the first one, brands, our story and reviews.
 */
export async function EditorialHome({ config, lang }: HomeTemplateProps) {
    const [categories, latest, best, brands, reviews] = await Promise.all([
        getCategories().catch(() => [] as Category[]),
        getProducts({
            limit: 12,
            sortBy: 'createdAt',
            sortOrder: 'DESC',
        }).catch(() => null),
        getBestSellers(1).catch(() => [] as Product[]),
        getActiveBrands().catch(() => [] as Brand[]),
        getFeaturedReviews(6).catch(() => [] as FeaturedReview[]),
    ]);
    const newest = latest?.data ?? [];
    const homeSections = homeSectionsOf(config);
    const [categoryCounts, sectionProducts] = await Promise.all([
        loadCategoryCounts(categories),
        resolveSectionProducts(homeSections, newest, getProducts),
    ]);
    const pickProduct = best[0] ?? newest[0];
    const firstGrid = homeSections.findIndex((s) => s.type !== 'categories');

    return (
        <div>
            <EditorialHero lang={lang} config={config} products={newest} />
            <PromoStrip
                location="home_top"
                lang={lang}
                className="mx-auto mt-8 max-w-6xl space-y-4 px-4"
            />
            {homeSections.map((section, i) => (
                <Fragment key={section.id}>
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
                    {i === firstGrid && pickProduct && (
                        <FeaturedPick lang={lang} product={pickProduct} />
                    )}
                </Fragment>
            ))}
            {firstGrid === -1 && pickProduct && (
                <FeaturedPick lang={lang} product={pickProduct} />
            )}
            <BrandStrip brands={brands} lang={lang} />
            <BrandStory
                lang={lang}
                config={config}
                products={newest}
                counts={{
                    brands: brands.length,
                    products: latest?.total ?? 0,
                    stores: 0,
                }}
            />
            <Testimonials lang={lang} reviews={reviews} />
            <PromoStrip
                location="home_middle"
                lang={lang}
                className="mx-auto mb-10 max-w-6xl space-y-4 px-4"
            />
        </div>
    );
}

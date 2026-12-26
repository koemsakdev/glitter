import { PromoStrip } from '@/components/promo-strip';
import { FeaturesStrip } from '@/components/features-strip';
import { SectionBlock } from '@/components/home-section';
import { resolveSectionProducts } from '@/components/home-section-data';
import { MinimalHero } from '@/components/home/template-parts';
import { getCategories, getProducts } from '@/lib/api';
import type { Category } from '@/lib/types';
import { homeSectionsOf, type HomeTemplateProps } from './shared';

/**
 * Minimal: a calm, fast page — centred headline with search and category
 * chips, then only the product sections. No banners or extra blocks.
 */
export async function MinimalHome({ config, lang }: HomeTemplateProps) {
    const [categories, latest] = await Promise.all([
        getCategories().catch(() => [] as Category[]),
        getProducts({
            limit: 12,
            sortBy: 'createdAt',
            sortOrder: 'DESC',
        }).catch(() => null),
    ]);
    // Categories already sit in the hero as chips.
    const homeSections = homeSectionsOf(config).filter(
        (s) => s.type !== 'categories',
    );
    const sectionProducts = await resolveSectionProducts(
        homeSections,
        latest?.data ?? [],
        getProducts,
    );

    return (
        <div>
            <MinimalHero lang={lang} config={config} categories={categories} />
            <div className="pt-4">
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
            </div>
            <PromoStrip
                location="home_middle"
                lang={lang}
                className="mx-auto my-10 max-w-6xl space-y-4 px-4"
            />
            <div className="pb-6">
                <FeaturesStrip
                    lang={lang}
                    freeOver={config.delivery.freeOver}
                />
            </div>
        </div>
    );
}

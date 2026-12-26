import { ClassicHome } from '@/components/home/templates/classic-home';
import { DealsHome } from '@/components/home/templates/deals-home';
import { EditorialHome } from '@/components/home/templates/editorial-home';
import { MinimalHome } from '@/components/home/templates/minimal-home';
import { ShowcaseHome } from '@/components/home/templates/showcase-home';
import type { HomeTemplateProps } from '@/components/home/templates/shared';
import { getStoreConfig } from '@/lib/api';
import { getLang } from '@/lib/lang';
import { isHomeTemplate, type HomeTemplateId } from '@/lib/store-config';

const TEMPLATES: Record<
    HomeTemplateId,
    (props: HomeTemplateProps) => Promise<React.JSX.Element>
> = {
    classic: ClassicHome,
    showcase: ShowcaseHome,
    editorial: EditorialHome,
    minimal: MinimalHome,
    deals: DealsHome,
};

/**
 * Home page. The layout is the template chosen in the dashboard
 * (Settings → Home layout). `?template=<id>` shows another template without
 * saving anything — used by the dashboard's live preview.
 */
export default async function HomePage({
    searchParams,
}: {
    searchParams: Promise<{ template?: string }>;
}) {
    const [config, lang, { template }] = await Promise.all([
        getStoreConfig(),
        getLang(),
        searchParams,
    ]);
    const id = isHomeTemplate(template) ? template : config.homeTemplate;
    const Template = TEMPLATES[id];
    return <Template config={config} lang={lang} />;
}

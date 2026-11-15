import { Mail, Phone } from 'lucide-react';
import { getStoreConfig } from '@/lib/api';
import { getLang } from '@/lib/lang';
import { pick } from '@/lib/locale';

export const metadata = { title: 'Privacy Policy' };

export const dynamic = 'force-dynamic';

const UPDATED = '2026-11-15';

/** What we collect / why / how to delete it, in both languages. */
const CONTENT = {
    en: {
        title: 'Privacy Policy',
        updated: 'Last updated',
        intro: (shop: string) =>
            `This policy explains what personal information ${shop} collects when you use our online store, why we collect it, and how you can delete it.`,
        sections: [
            {
                h: 'What we collect',
                items: [
                    'Account details: your name, email address, phone number and password (stored encrypted).',
                    'Order details: delivery address, map location, the products you buy and how you pay.',
                    'Sign in with Google or Facebook: only your name, email address and profile picture. We never see your Google or Facebook password.',
                    'Guest orders: your name, phone and address, plus a private order key saved on your own device so you can check your order.',
                ],
            },
            {
                h: 'How we use it',
                items: [
                    'To create and manage your account.',
                    'To process, deliver and support your orders.',
                    'To contact you about your orders, for example by phone or email.',
                ],
            },
            {
                h: 'What we never do',
                items: [
                    'We never sell or rent your personal information.',
                    'We never post anything on your Google or Facebook account.',
                    'We only share your delivery details with the delivery service carrying your order, and payment details with the payment provider (ABA PayWay).',
                ],
            },
            {
                h: 'Deleting your data',
                items: [
                    'You can ask us to delete your account and all your personal data at any time using the contact details below. We delete it within 30 days.',
                    'If you signed in with Facebook, you can also remove our app in Facebook → Settings & privacy → Settings → Apps and websites, then contact us to delete the data we already hold.',
                    'Order records required for accounting may be kept, but they are no longer linked to your name or contact details.',
                ],
            },
        ],
        contact: 'Contact us',
    },
    km: {
        title: 'គោលការណ៍ឯកជនភាព',
        updated: 'ធ្វើបច្ចុប្បន្នភាពចុងក្រោយ',
        intro: (shop: string) =>
            `គោលការណ៍នេះពន្យល់ពីព័ត៌មានផ្ទាល់ខ្លួនដែល ${shop} ប្រមូល នៅពេលអ្នកប្រើហាងអនឡាញរបស់យើង មូលហេតុដែលយើងប្រមូល និងរបៀបលុបវា។`,
        sections: [
            {
                h: 'ព័ត៌មានដែលយើងប្រមូល',
                items: [
                    'ព័ត៌មានគណនី៖ ឈ្មោះ អ៊ីមែល លេខទូរស័ព្ទ និងពាក្យសម្ងាត់ (រក្សាទុកជាទម្រង់អ៊ិនគ្រីប)។',
                    'ព័ត៌មានការបញ្ជាទិញ៖ អាសយដ្ឋានដឹកជញ្ជូន ទីតាំងលើផែនទី ផលិតផលដែលអ្នកទិញ និងវិធីបង់ប្រាក់។',
                    'ការចូលតាម Google ឬ Facebook៖ មានតែឈ្មោះ អ៊ីមែល និងរូបភាពប្រវត្តិរូបប៉ុណ្ណោះ។ យើងមិនដែលឃើញពាក្យសម្ងាត់ Google ឬ Facebook របស់អ្នកទេ។',
                    'ការបញ្ជាទិញជាភ្ញៀវ៖ ឈ្មោះ លេខទូរស័ព្ទ និងអាសយដ្ឋាន ព្រមទាំងកូដសម្ងាត់នៃការបញ្ជាទិញដែលរក្សាទុកលើឧបករណ៍របស់អ្នក ដើម្បីពិនិត្យការបញ្ជាទិញ។',
                ],
            },
            {
                h: 'របៀបដែលយើងប្រើប្រាស់',
                items: [
                    'ដើម្បីបង្កើត និងគ្រប់គ្រងគណនីរបស់អ្នក។',
                    'ដើម្បីដំណើរការ ដឹកជញ្ជូន និងជួយដោះស្រាយការបញ្ជាទិញរបស់អ្នក។',
                    'ដើម្បីទាក់ទងអ្នកអំពីការបញ្ជាទិញ ឧទាហរណ៍តាមទូរស័ព្ទ ឬអ៊ីមែល។',
                ],
            },
            {
                h: 'អ្វីដែលយើងមិនដែលធ្វើ',
                items: [
                    'យើងមិនដែលលក់ ឬជួលព័ត៌មានផ្ទាល់ខ្លួនរបស់អ្នកទេ។',
                    'យើងមិនដែលបង្ហោះអ្វីលើគណនី Google ឬ Facebook របស់អ្នកទេ។',
                    'យើងចែករំលែកតែព័ត៌មានដឹកជញ្ជូនជាមួយសេវាដឹកជញ្ជូន និងព័ត៌មានបង់ប្រាក់ជាមួយអ្នកផ្តល់សេវាបង់ប្រាក់ (ABA PayWay) ប៉ុណ្ណោះ។',
                ],
            },
            {
                h: 'ការលុបទិន្នន័យរបស់អ្នក',
                items: [
                    'អ្នកអាចស្នើសុំលុបគណនី និងទិន្នន័យផ្ទាល់ខ្លួនទាំងអស់បានគ្រប់ពេល តាមរយៈព័ត៌មានទំនាក់ទំនងខាងក្រោម។ យើងនឹងលុបក្នុងរយៈពេល ៣០ ថ្ងៃ។',
                    'ប្រសិនបើអ្នកចូលតាម Facebook អ្នកក៏អាចដកកម្មវិធីរបស់យើងចេញក្នុង Facebook → Settings & privacy → Settings → Apps and websites រួចទាក់ទងមកយើងដើម្បីលុបទិន្នន័យដែលយើងមាន។',
                    'កំណត់ត្រាការបញ្ជាទិញដែលត្រូវការសម្រាប់គណនេយ្យអាចនៅរក្សាទុក ប៉ុន្តែមិនភ្ជាប់ជាមួយឈ្មោះ ឬព័ត៌មានទំនាក់ទំនងរបស់អ្នកទៀតទេ។',
                ],
            },
        ],
        contact: 'ទាក់ទងមកយើង',
    },
};

export default async function PrivacyPage() {
    const [lang, config] = await Promise.all([getLang(), getStoreConfig()]);
    const t = CONTENT[lang === 'km' ? 'km' : 'en'];
    const shop =
        pick(lang, config.brandNameEn, config.brandNameKm) || 'Glitter Shop';

    // Prefer the configured contact list; fall back to the single fields.
    const contacts = (config.contacts ?? []).filter(
        (c) => c.id === 'phone' || c.id === 'email',
    );
    const lines = contacts.length
        ? contacts.map((c) => ({ id: c.id, value: c.value }))
        : [
              { id: 'phone', value: config.contactPhone },
              { id: 'email', value: config.contactEmail },
          ].filter((c) => c.value);

    return (
        <div className="mx-auto max-w-3xl px-4 py-10 sm:py-14">
            <h1 className="text-3xl font-bold tracking-tight text-zinc-900 dark:text-zinc-100">
                {t.title}
            </h1>
            <p className="mt-2 text-sm text-zinc-500 dark:text-zinc-400">
                {t.updated}: {UPDATED}
            </p>
            <p className="mt-6 leading-relaxed text-zinc-600 dark:text-zinc-300">
                {t.intro(shop)}
            </p>

            {t.sections.map((s) => (
                <section key={s.h} className="mt-8">
                    <h2 className="text-lg font-semibold text-zinc-900 dark:text-zinc-100">
                        {s.h}
                    </h2>
                    <ul className="mt-3 list-disc space-y-2 pl-5 leading-relaxed text-zinc-600 marker:text-(--brand) dark:text-zinc-300">
                        {s.items.map((item) => (
                            <li key={item}>{item}</li>
                        ))}
                    </ul>
                </section>
            ))}

            {lines.length > 0 && (
                <section className="mt-8 rounded-2xl border border-zinc-200 p-5 dark:border-zinc-800">
                    <h2 className="text-lg font-semibold text-zinc-900 dark:text-zinc-100">
                        {t.contact}
                    </h2>
                    <ul className="mt-3 space-y-2 text-zinc-600 dark:text-zinc-300">
                        {lines.map((c) => {
                            const Icon = c.id === 'email' ? Mail : Phone;
                            return (
                                <li
                                    key={c.id + c.value}
                                    className="flex items-center gap-3"
                                >
                                    <Icon className="size-4 shrink-0 text-(--brand)" />
                                    {c.value}
                                </li>
                            );
                        })}
                    </ul>
                </section>
            )}
        </div>
    );
}

import { redirect } from 'next/navigation';

/** Appearance now lives on the Theme & style page. */
export default function AppearanceSettingsPage() {
    redirect('/dashboard/app-settings/theme');
}

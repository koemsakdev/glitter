/**
 * One look for every round icon button in the store's top bars (search, bell,
 * menu, cart, account, theme, language, back) so they line up exactly:
 * 40px on phones (36px on very small ones), 36px in the desktop header.
 */
export const iconBtnCls =
    'relative inline-flex size-10 shrink-0 items-center justify-center rounded-full border border-zinc-200/80 bg-white text-zinc-700 shadow-xs transition-all hover:border-(--brand)/40 hover:text-(--brand) active:scale-95 max-[359px]:size-9 md:size-9 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:border-(--brand)/50 outline-none focus-visible:ring-2 focus-visible:ring-(--brand)/60';

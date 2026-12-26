'use client';

import * as React from 'react';
import { ChevronDown, ChevronLeft, ChevronRight } from 'lucide-react';
import { DayPicker, getDefaultClassNames } from 'react-day-picker';
import { cn } from '@/lib/utils';

/**
 * shadcn/ui-style Calendar (react-day-picker v9), themed with the dashboard's
 * pink accent. Supports single and range selection and month/year dropdowns.
 */
export function Calendar({
    className,
    classNames,
    showOutsideDays = true,
    captionLayout = 'label',
    ...props
}: React.ComponentProps<typeof DayPicker>) {
    const d = getDefaultClassNames();
    return (
        <DayPicker
            showOutsideDays={showOutsideDays}
            captionLayout={captionLayout}
            className={cn('p-3 [--cell:2.25rem]', className)}
            classNames={{
                root: cn('w-fit', d.root),
                months: cn(
                    'relative flex flex-col gap-4 sm:flex-row',
                    d.months,
                ),
                month: cn('flex w-full flex-col gap-3', d.month),
                nav: cn(
                    'absolute inset-x-0 top-0 flex items-center justify-between gap-1',
                    d.nav,
                ),
                button_previous: cn(
                    'inline-flex size-(--cell) items-center justify-center rounded-lg text-muted-foreground transition hover:bg-accent hover:text-foreground disabled:opacity-40',
                    d.button_previous,
                ),
                button_next: cn(
                    'inline-flex size-(--cell) items-center justify-center rounded-lg text-muted-foreground transition hover:bg-accent hover:text-foreground disabled:opacity-40',
                    d.button_next,
                ),
                month_caption: cn(
                    'flex h-(--cell) items-center justify-center px-(--cell)',
                    d.month_caption,
                ),
                caption_label: cn(
                    'select-none text-sm font-semibold',
                    captionLayout !== 'label' &&
                        'inline-flex h-8 items-center gap-1 rounded-md pl-2 pr-1 [&>svg]:size-3.5 [&>svg]:text-muted-foreground',
                    d.caption_label,
                ),
                dropdowns: cn(
                    'flex h-(--cell) items-center justify-center gap-1.5 text-sm font-medium',
                    d.dropdowns,
                ),
                dropdown_root: cn(
                    'relative rounded-md border border-input shadow-xs has-focus:border-pink-400 has-focus:ring-2 has-focus:ring-pink-200 dark:has-focus:ring-pink-900',
                    d.dropdown_root,
                ),
                dropdown: cn(
                    'absolute inset-0 cursor-pointer opacity-0',
                    d.dropdown,
                ),
                month_grid: 'w-full border-collapse',
                weekdays: cn('flex', d.weekdays),
                weekday: cn(
                    'flex-1 select-none rounded-md text-[0.75rem] font-medium text-muted-foreground',
                    d.weekday,
                ),
                week: cn('mt-1 flex w-full', d.week),
                day: cn(
                    'group/day relative aspect-square size-(--cell) select-none p-0 text-center',
                    // Round the pink band where it meets the edge of a week row
                    // (the band is painted on the cell, the hover on the button).
                    '[&:first-child[data-selected=true]]:rounded-l-lg [&:last-child[data-selected=true]]:rounded-r-lg',
                    '[&:first-child[data-selected=true]_button]:rounded-l-lg [&:last-child[data-selected=true]_button]:rounded-r-lg',
                    d.day,
                ),
                day_button: cn(
                    'flex size-(--cell) items-center justify-center rounded-lg text-sm tabular-nums transition hover:bg-accent',
                    'relative group-data-[today=true]/day:font-bold group-data-[today=true]/day:text-pink-600',
                    // Today: a small dot under the number (shows on any background).
                    'group-data-[today=true]/day:after:absolute group-data-[today=true]/day:after:bottom-1 group-data-[today=true]/day:after:left-1/2 group-data-[today=true]/day:after:size-1 group-data-[today=true]/day:after:-translate-x-1/2 group-data-[today=true]/day:after:rounded-full group-data-[today=true]/day:after:bg-current',
                ),
                range_start: cn(
                    'rounded-l-lg bg-pink-100 dark:bg-pink-500/20 [&>button]:bg-pink-500 [&>button]:text-white! [&>button]:hover:bg-pink-600',
                    d.range_start,
                ),
                range_middle: cn(
                    'rounded-none bg-pink-100 text-pink-900 dark:bg-pink-500/20 dark:text-pink-100 [&>button]:rounded-none [&>button]:font-medium [&>button]:hover:bg-pink-200 dark:[&>button]:hover:bg-pink-500/30',
                    d.range_middle,
                ),
                range_end: cn(
                    'rounded-r-lg bg-pink-100 dark:bg-pink-500/20 [&>button]:bg-pink-500 [&>button]:text-white! [&>button]:hover:bg-pink-600',
                    d.range_end,
                ),
                selected: cn(
                    // Endpoints / single picks are coloured by range_start/_end or `single`
                    // below; days in the middle stay a light band.
                    '[&>button]:font-semibold',
                    d.selected,
                ),
                today: d.today,
                outside: cn(
                    'text-muted-foreground/50 aria-selected:text-muted-foreground',
                    d.outside,
                ),
                disabled: cn(
                    'pointer-events-none text-muted-foreground/40',
                    d.disabled,
                ),
                hidden: cn('invisible', d.hidden),
                ...classNames,
            }}
            components={{
                Chevron: ({ orientation, className: c, ...rest }) =>
                    orientation === 'left' ? (
                        <ChevronLeft className={cn('size-4', c)} {...rest} />
                    ) : orientation === 'right' ? (
                        <ChevronRight className={cn('size-4', c)} {...rest} />
                    ) : (
                        <ChevronDown className={cn('size-4', c)} {...rest} />
                    ),
            }}
            modifiersClassNames={{
                ...(props.mode === 'single'
                    ? {
                          selected:
                              '[&>button]:bg-pink-500 [&>button]:text-white!',
                      }
                    : {}),
                ...props.modifiersClassNames,
            }}
            {...props}
        />
    );
}

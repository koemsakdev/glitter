import {
    BadgePercent,
    Crown,
    Flame,
    Gem,
    Gift,
    Heart,
    Home,
    BookOpen,
    Info,
    LayoutGrid,
    Link2,
    Mail,
    MapPin,
    Package,
    Phone,
    Share2,
    Shirt,
    ShoppingBag,
    Star,
    Store,
    Tag,
    Truck,
    Watch,
    type LucideIcon,
} from 'lucide-react';

/**
 * Icon name → component, kept in sync with the storefront's NAV_ICONS. The name
 * string is what gets stored in the config; the storefront maps the same names.
 */
export const NAV_ICONS: Record<string, LucideIcon> = {
    home: Home,
    'shopping-bag': ShoppingBag,
    package: Package,
    tag: Tag,
    'badge-percent': BadgePercent,
    gem: Gem,
    // Older saves may use 'sparkles' — shown as a star (not offered any more).
    sparkles: Star,
    star: Star,
    heart: Heart,
    gift: Gift,
    'map-pin': MapPin,
    store: Store,
    share: Share2,
    phone: Phone,
    info: Info,
    grid: LayoutGrid,
    shirt: Shirt,
    crown: Crown,
    flame: Flame,
    link: Link2,
    mail: Mail,
    truck: Truck,
    'book-open': BookOpen,
    watch: Watch,
};

export const NAV_ICON_NAMES = Object.keys(NAV_ICONS).filter(
    (n) => n !== 'sparkles',
);

/** Built-in default icon per nav id (shown when no custom icon is chosen). */
export const DEFAULT_NAV_ICON: Record<string, LucideIcon> = {
    home: Home,
    promotion: BadgePercent,
    product: ShoppingBag,
    brand: Gem,
    location: MapPin,
    social: Share2,
};

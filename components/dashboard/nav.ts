/**
 * Single source of truth for the merchant dashboard navigation.
 * Used by the desktop sidebar, the mobile drawer and the top-bar breadcrumbs.
 */
import {
    HomeIcon,
    ShoppingBagIcon,
    CubeIcon,
    PaintBrushIcon,
    GlobeAltIcon,
    ChatBubbleLeftRightIcon,
    BellIcon,
} from "@heroicons/react/24/outline";

export interface NavItem {
    href: string;
    label: string;
    icon: React.ElementType;
    /** Active for every route under href (default true, except Home). */
    prefix?: boolean;
}

export interface NavGroup {
    label?: string;
    items: NavItem[];
}

export const NAV_GROUPS: NavGroup[] = [
    {
        items: [
            { href: "/dashboard", label: "Home", icon: HomeIcon, prefix: false },
            { href: "/dashboard/sales", label: "Orders", icon: ShoppingBagIcon },
            { href: "/dashboard/products", label: "Products", icon: CubeIcon },
        ],
    },
    {
        label: "Online store",
        items: [
            { href: "/builder", label: "Store builder", icon: PaintBrushIcon },
            { href: "/dashboard/domains", label: "Domains", icon: GlobeAltIcon },
        ],
    },
    {
        label: "Marketing",
        items: [{ href: "/dashboard/whatsapp", label: "WhatsApp", icon: ChatBubbleLeftRightIcon }],
    },
    {
        label: "Settings",
        items: [{ href: "/dashboard/settings/notifications", label: "Notifications", icon: BellIcon }],
    },
];

export const isNavActive = (item: NavItem, pathname: string) =>
    item.prefix === false ? pathname === item.href : pathname === item.href || pathname.startsWith(item.href + "/");

/** Sub-section labels used for breadcrumbs (path segment after the section). */
const SEGMENT_LABELS: Record<string, string> = {
    sales: "Orders",
    products: "Products",
    new: "Add product",
    categories: "Categories",
    variations: "Variations",
    brands: "Brands",
    units: "Units",
    import: "Bulk import",
    whatsapp: "WhatsApp",
    conversations: "Conversations",
    campaigns: "Campaigns",
    marketing: "Subscribers",
    connect: "Connect",
    settings: "Settings",
    notifications: "Notifications",
    domains: "Domains",
    components: "Components",
};

export interface Crumb {
    /** Undefined when the segment has no page of its own. */
    href?: string;
    label: string;
}

/** Path prefixes that are only folders, not pages. */
const NON_PAGES = new Set(["/dashboard/settings"]);

export const getBreadcrumbs = (pathname: string): Crumb[] => {
    const parts = pathname.split("/").filter(Boolean);
    if (parts[0] !== "dashboard") return [];
    const crumbs: Crumb[] = [{ href: "/dashboard", label: "Home" }];
    let href = "/dashboard";
    for (const part of parts.slice(1)) {
        href += "/" + part;
        const label =
            (/^\d+$/.test(part) && crumbs[crumbs.length - 1]?.label === "Products" ? "Edit product" : "") ||
            SEGMENT_LABELS[part] ||
            decodeURIComponent(part)
                .replace(/[-_]/g, " ")
                .replace(/^\w/, (c) => c.toUpperCase());
        crumbs.push({ href: NON_PAGES.has(href) ? undefined : href, label });
    }
    return crumbs;
};

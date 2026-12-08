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
    BuildingStorefrontIcon,
} from "@heroicons/react/24/outline";
import {
    HomeIcon as HomeSolid,
    ShoppingBagIcon as ShoppingBagSolid,
    CubeIcon as CubeSolid,
    PaintBrushIcon as PaintBrushSolid,
    GlobeAltIcon as GlobeAltSolid,
    ChatBubbleLeftRightIcon as ChatSolid,
    BellIcon as BellSolid,
    BuildingStorefrontIcon as BusinessSolid,
} from "@heroicons/react/24/solid";

export interface NavItem {
    href: string;
    label: string;
    icon: React.ElementType;
    /** Filled icon shown when the item is active (Stitch fills the current icon). */
    activeIcon?: React.ElementType;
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
            { href: "/dashboard", label: "Home", icon: HomeIcon, activeIcon: HomeSolid, prefix: false },
            { href: "/dashboard/sales", label: "Orders", icon: ShoppingBagIcon, activeIcon: ShoppingBagSolid },
            { href: "/dashboard/products", label: "Products", icon: CubeIcon, activeIcon: CubeSolid },
        ],
    },
    {
        label: "Online store",
        items: [
            { href: "/builder", label: "Store builder", icon: PaintBrushIcon, activeIcon: PaintBrushSolid },
            { href: "/dashboard/domains", label: "Domains", icon: GlobeAltIcon, activeIcon: GlobeAltSolid },
        ],
    },
    {
        label: "Marketing",
        items: [{ href: "/dashboard/whatsapp", label: "WhatsApp", icon: ChatBubbleLeftRightIcon, activeIcon: ChatSolid }],
    },
    {
        label: "Settings",
        items: [
            { href: "/dashboard/settings/business", label: "Business", icon: BuildingStorefrontIcon, activeIcon: BusinessSolid },
            { href: "/dashboard/settings/notifications", label: "Notifications", icon: BellIcon, activeIcon: BellSolid },
        ],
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
    business: "Business",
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

/** Store builder admin tabs (/builder/:storefrontId/:tab). */
const BUILDER_TABS: Record<string, string> = {
    templates: "Design",
    products: "Products",
    categories: "Categories",
    orders: "Orders",
    messages: "Messages",
    checkout: "Checkout",
};

export const getBreadcrumbs = (pathname: string): Crumb[] => {
    const parts = pathname.split("/").filter(Boolean);
    if (parts[0] === "builder") {
        const crumbs: Crumb[] = [{ href: "/builder", label: "Store builder" }];
        if (parts[2] && BUILDER_TABS[parts[2]]) crumbs.push({ label: BUILDER_TABS[parts[2]] });
        return crumbs;
    }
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

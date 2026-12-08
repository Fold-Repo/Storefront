"use client";

/**
 * Dashboard design system: small, shared building blocks so every merchant
 * page has the same header, cards, tabs, tables and empty states.
 *
 * Tokens follow the Stitch design system (stitch_storefront/storefront_design_system.md):
 * white cards on a #FAFAFA canvas, 1px #E4E4E7 borders, 12px cards, 8px controls,
 * one accent (#2563EB), Inter, JetBrains Mono for ids and SKUs, pill status badges.
 */

import React, { useCallback } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { MagnifyingGlassIcon } from "@heroicons/react/20/solid";
import { useAuth } from "@/contexts/AuthContext";
import { businessCurrencyOf, formatMoneyIn } from "@/lib/currency";

type ClassValue = string | false | null | undefined;
export const cx = (...c: ClassValue[]) => c.filter(Boolean).join(" ");

/* ------------------------------------------------------------------ */
/* Page header                                                         */
/* ------------------------------------------------------------------ */

export interface PageHeaderProps {
    title: React.ReactNode;
    description?: React.ReactNode;
    /** Buttons shown on the right (primary action last). */
    actions?: React.ReactNode;
    /** Optional back link shown above the title. */
    back?: { href: string; label: string };
    /** Replaces the default bottom margin (mb-6); pass "" inside a space-y stack. */
    className?: string;
}

export const PageHeader: React.FC<PageHeaderProps> = ({ title, description, actions, back, className }) => (
    <div className={className ?? "mb-6"}>
        {back && (
            <Link
                href={back.href}
                className="mb-3 inline-flex items-center gap-1 text-sm font-medium text-zinc-500 hover:text-zinc-900 transition-colors"
            >
                <span aria-hidden>←</span> {back.label}
            </Link>
        )}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div className="min-w-0">
                <h1 className="text-2xl font-semibold tracking-tight text-zinc-900">{title}</h1>
                {description && <p className="mt-1 text-sm text-zinc-500">{description}</p>}
            </div>
            {actions && <div className="flex flex-wrap items-center gap-2 shrink-0">{actions}</div>}
        </div>
    </div>
);

/* ------------------------------------------------------------------ */
/* Buttons (plain elements so they work inside Links and forms)        */
/* ------------------------------------------------------------------ */

type BtnVariant = "primary" | "secondary" | "ghost" | "danger";
const btnBase =
    "inline-flex items-center justify-center gap-2 rounded-lg px-3.5 py-2 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/40 disabled:opacity-50 disabled:pointer-events-none whitespace-nowrap";
const btnVariants: Record<BtnVariant, string> = {
    primary: "bg-blue-600 text-white hover:bg-blue-700 shadow-sm",
    secondary: "bg-white text-zinc-700 border border-zinc-200 hover:bg-zinc-50 hover:text-zinc-900 shadow-sm",
    ghost: "text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900",
    danger: "bg-red-600 text-white hover:bg-red-700 shadow-sm",
};

export const btnClass = (variant: BtnVariant = "primary", extra?: string) => cx(btnBase, btnVariants[variant], extra);

interface DButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
    variant?: BtnVariant;
    icon?: React.ElementType;
    loading?: boolean;
}

export const DButton: React.FC<DButtonProps> = ({ variant = "primary", icon: Icon, loading, className, children, disabled, type = "button", ...rest }) => (
    <button type={type} className={btnClass(variant, className)} disabled={disabled || loading} {...rest}>
        {loading ? (
            <span className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" aria-hidden />
        ) : (
            Icon && <Icon className="h-4 w-4" aria-hidden />
        )}
        {children}
    </button>
);

interface DLinkButtonProps {
    href: string;
    variant?: BtnVariant;
    icon?: React.ElementType;
    className?: string;
    children: React.ReactNode;
    external?: boolean;
}

export const DLinkButton: React.FC<DLinkButtonProps> = ({ href, variant = "primary", icon: Icon, className, children, external }) => {
    const content = (
        <>
            {Icon && <Icon className="h-4 w-4" aria-hidden />}
            {children}
        </>
    );
    if (external) {
        return (
            <a href={href} target="_blank" rel="noopener noreferrer" className={btnClass(variant, className)}>
                {content}
            </a>
        );
    }
    return (
        <Link href={href} className={btnClass(variant, className)}>
            {content}
        </Link>
    );
};

/* ------------------------------------------------------------------ */
/* Cards                                                               */
/* ------------------------------------------------------------------ */

export const Card: React.FC<{ className?: string; children: React.ReactNode; padded?: boolean }> = ({ className, children, padded = false }) => (
    <div className={cx("rounded-xl border border-zinc-200 bg-white shadow-[0_1px_2px_rgba(0,0,0,0.04)]", padded && "p-5", className)}>
        {children}
    </div>
);

export const CardHeader: React.FC<{
    title: React.ReactNode;
    description?: React.ReactNode;
    actions?: React.ReactNode;
    icon?: React.ElementType;
    className?: string;
    /** Line under the header (default true). */
    divider?: boolean;
}> = ({ title, description, actions, icon: Icon, className, divider = true }) => (
    <div className={cx("flex items-start justify-between gap-4 px-5 py-4", divider && "border-b border-zinc-100", className)}>
        <div className="flex min-w-0 items-start gap-3">
            {Icon && (
                <div className="mt-0.5 rounded-lg bg-zinc-100 p-1.5 text-zinc-600">
                    <Icon className="h-4 w-4" />
                </div>
            )}
            <div className="min-w-0">
                <h2 className="text-sm font-semibold text-zinc-900">{title}</h2>
                {description && <p className="mt-0.5 text-sm text-zinc-500">{description}</p>}
            </div>
        </div>
        {actions && <div className="flex shrink-0 items-center gap-2">{actions}</div>}
    </div>
);

export const CardBody: React.FC<{ className?: string; children: React.ReactNode }> = ({ className, children }) => (
    <div className={cx("p-5", className)}>{children}</div>
);

/* ------------------------------------------------------------------ */
/* Stat card                                                           */
/* ------------------------------------------------------------------ */

export const StatCard: React.FC<{
    label: string;
    value: React.ReactNode;
    icon?: React.ElementType;
    hint?: React.ReactNode;
    loading?: boolean;
    href?: string;
    /** Small badge in the top-right corner (e.g. "Connected"). */
    badge?: React.ReactNode;
    /** Colour the value, e.g. amber for low stock or red for out of stock. */
    tone?: "default" | "warning" | "danger" | "success";
}> = ({ label, value, icon: Icon, hint, loading, href, badge, tone = "default" }) => {
    const valueTone = { default: "text-zinc-900", warning: "text-[#B45309]", danger: "text-[#DC2626]", success: "text-[#15803D]" }[tone];
    const inner = (
        <>
            <div className="flex items-start justify-between gap-3">
                <p className="text-sm font-medium text-zinc-600">{label}</p>
                {badge ?? (Icon && <Icon className="h-5 w-5 shrink-0 text-zinc-400" aria-hidden />)}
            </div>
            {loading ? (
                <div className="mt-3 h-8 w-24 animate-pulse rounded bg-zinc-100" />
            ) : (
                <p className={cx("mt-2 break-words text-xl font-semibold tracking-tight tabular-nums sm:text-[28px] sm:leading-9", valueTone)}>{value}</p>
            )}
            {hint && <div className="mt-1 text-[13px] leading-[18px] text-zinc-500">{hint}</div>}
        </>
    );
    const cls = "block min-w-0 rounded-xl border border-zinc-200 bg-white p-4 shadow-[0_1px_2px_rgba(0,0,0,0.04)] sm:p-5";
    return href ? (
        <Link href={href} className={cx(cls, "transition-colors duration-150 hover:border-zinc-300")}>
            {inner}
        </Link>
    ) : (
        <div className={cls}>{inner}</div>
    );
};

/** "+12% vs last month" style trend line for stat cards. */
export const Trend: React.FC<{ value?: number | null; suffix?: string }> = ({ value, suffix = "vs last month" }) => {
    if (value === null || value === undefined || Number.isNaN(value)) return null;
    const up = value >= 0;
    return (
        <span>
            <span className={cx("font-medium tabular-nums", up ? "text-[#15803D]" : "text-[#DC2626]")}>
                {up ? "+" : ""}
                {value}%
            </span>{" "}
            {suffix}
        </span>
    );
};

/* ------------------------------------------------------------------ */
/* Tabs (route based)                                                  */
/* ------------------------------------------------------------------ */

export interface TabItem {
    href: string;
    label: string;
    /** Match nested routes too (default: exact match). */
    prefix?: boolean;
}

/** Underlined route tabs. `className` replaces the default bottom margin (mb-6). */
export const RouteTabs: React.FC<{ tabs: TabItem[]; className?: string }> = ({ tabs, className }) => {
    const pathname = usePathname();
    return (
        <div className={cx("border-b border-zinc-200", className ?? "mb-6")}>
            <nav className="-mb-px flex gap-6 overflow-x-auto no-scrollbar" aria-label="Section">
                {tabs.map((t) => {
                    const active = t.prefix ? pathname.startsWith(t.href) : pathname === t.href;
                    return (
                        <Link
                            key={t.href}
                            href={t.href}
                            aria-current={active ? "page" : undefined}
                            className={cx(
                                "whitespace-nowrap border-b-2 pb-3 pt-1 text-sm font-medium transition-colors",
                                active ? "border-blue-600 text-blue-700" : "border-transparent text-zinc-500 hover:border-zinc-300 hover:text-zinc-800"
                            )}
                        >
                            {t.label}
                        </Link>
                    );
                })}
            </nav>
        </div>
    );
};

/** Segmented control for in-page (non-route) choices. */
export function Segmented<T extends string>({
    value,
    options,
    onChange,
    className,
}: {
    value: T;
    options: { value: T; label: React.ReactNode }[];
    onChange: (v: T) => void;
    className?: string;
}) {
    return (
        <div className={cx("inline-flex max-w-full overflow-x-auto rounded-lg bg-zinc-100 p-0.5 no-scrollbar", className)}>
            {options.map((o) => (
                <button
                    key={o.value}
                    type="button"
                    onClick={() => onChange(o.value)}
                    className={cx(
                        "whitespace-nowrap rounded-md px-3 py-1.5 text-[13px] font-medium transition-colors duration-150",
                        value === o.value ? "bg-white text-zinc-900 shadow-sm" : "text-zinc-500 hover:text-zinc-800"
                    )}
                >
                    {o.label}
                </button>
            ))}
        </div>
    );
}

/* ------------------------------------------------------------------ */
/* Badge                                                               */
/* ------------------------------------------------------------------ */

export type BadgeTone = "neutral" | "blue" | "green" | "amber" | "red" | "purple";
/** Stitch status containers: success #DCFCE7, warning #FEF3C7, error #FEE2E2, violet #EDE9FE. */
const badgeTones: Record<BadgeTone, string> = {
    neutral: "bg-zinc-100 text-zinc-700",
    blue: "bg-[#EFF6FF] text-[#1D4ED8]",
    green: "bg-[#DCFCE7] text-[#166534]",
    amber: "bg-[#FEF3C7] text-[#92400E]",
    red: "bg-[#FEE2E2] text-[#991B1B]",
    purple: "bg-[#EDE9FE] text-[#5B21B6]",
};

export const Badge: React.FC<{ tone?: BadgeTone; children: React.ReactNode; dot?: boolean; className?: string }> = ({ tone = "neutral", children, dot, className }) => (
    <span className={cx("inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium", badgeTones[tone], className)}>
        {dot && <span className="h-1.5 w-1.5 rounded-full bg-current" aria-hidden />}
        {children}
    </span>
);

/** Map common order/payment/status strings to a badge tone. */
/** "awaiting_payment" -> "Awaiting payment". */
export const humanize = (v?: string | null) => {
    const s = String(v || "").replace(/[_-]+/g, " ").trim().toLowerCase();
    return s ? s[0].toUpperCase() + s.slice(1) : "";
};

export const statusTone = (status?: string | null): BadgeTone => {
    const s = String(status || "").toLowerCase();
    if (["paid", "completed", "complete", "delivered", "active", "connected", "sent", "success", "fulfilled", "verified"].includes(s)) return "green";
    if (["pending", "processing", "scheduled", "queued", "unpaid", "partial", "draft", "running", "in_progress", "awaiting_payment", "due", "ordered"].includes(s)) return "amber";
    if (["cancelled", "canceled", "failed", "refunded", "error", "inactive", "disconnected", "void", "rejected"].includes(s)) return "red";
    if (["shipped", "open", "new"].includes(s)) return "blue";
    return "neutral";
};

/* ------------------------------------------------------------------ */
/* Toolbar: search + filters                                          */
/* ------------------------------------------------------------------ */

export const SearchInput: React.FC<{
    value: string;
    onChange: (v: string) => void;
    placeholder?: string;
    className?: string;
    onSubmit?: () => void;
}> = ({ value, onChange, placeholder = "Search…", className, onSubmit }) => (
    <div className={cx("relative w-full sm:max-w-xs", className)}>
        <MagnifyingGlassIcon className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
        <input
            type="search"
            value={value}
            onChange={(e) => onChange(e.target.value)}
            onKeyDown={(e) => {
                if (e.key === "Enter" && onSubmit) onSubmit();
            }}
            placeholder={placeholder}
            className="h-9 w-full rounded-lg border border-zinc-200 bg-white pl-9 pr-3 text-sm text-zinc-900 placeholder:text-zinc-400 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
        />
    </div>
);

export const Toolbar: React.FC<{ children: React.ReactNode; className?: string }> = ({ children, className }) => (
    <div className={cx("flex flex-col gap-3 border-b border-zinc-100 px-4 py-3 sm:flex-row sm:items-center sm:justify-between", className)}>{children}</div>
);

export const selectClass =
    "h-9 rounded-lg border border-zinc-200 bg-white px-3 text-sm text-zinc-700 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20";

export const inputClass =
    "h-10 w-full rounded-lg border border-zinc-200 bg-white px-3 text-sm text-zinc-900 placeholder:text-zinc-400 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20 disabled:bg-zinc-50 disabled:text-zinc-500";

export const Field: React.FC<{ label: string; hint?: React.ReactNode; children: React.ReactNode; className?: string; required?: boolean }> = ({ label, hint, children, className, required }) => (
    <label className={cx("block", className)}>
        <span className="mb-1.5 block text-sm font-medium text-zinc-700">
            {label}
            {required && <span className="text-red-500"> *</span>}
        </span>
        {children}
        {hint && <span className="mt-1 block text-xs text-zinc-500">{hint}</span>}
    </label>
);

/* ------------------------------------------------------------------ */
/* Table                                                               */
/* ------------------------------------------------------------------ */

export const Table: React.FC<{ children: React.ReactNode; className?: string }> = ({ children, className }) => (
    <div className={cx("overflow-x-auto", className)}>
        <table className="min-w-full text-sm">{children}</table>
    </div>
);

export const THead: React.FC<{ columns: (string | { label: string; align?: "left" | "right" | "center"; className?: string })[] }> = ({ columns }) => (
    <thead>
        <tr className="border-b border-zinc-200 bg-zinc-50">
            {columns.map((c, i) => {
                const col = typeof c === "string" ? { label: c } : c;
                return (
                    <th
                        key={i}
                        scope="col"
                        className={cx(
                            "px-4 py-3 text-xs font-medium text-zinc-500 whitespace-nowrap",
                            col.align === "right" ? "text-right" : col.align === "center" ? "text-center" : "text-left",
                            col.className
                        )}
                    >
                        {col.label}
                    </th>
                );
            })}
        </tr>
    </thead>
);

export const TBody: React.FC<{ children: React.ReactNode }> = ({ children }) => <tbody className="divide-y divide-zinc-100">{children}</tbody>;

export const TR: React.FC<React.HTMLAttributes<HTMLTableRowElement>> = ({ className, ...rest }) => (
    <tr className={cx("transition-colors hover:bg-zinc-50/70", className)} {...rest} />
);

export const TD: React.FC<React.TdHTMLAttributes<HTMLTableCellElement> & { align?: "left" | "right" | "center" }> = ({ className, align, ...rest }) => (
    <td className={cx("px-4 py-3 text-zinc-700 align-middle", align === "right" && "text-right", align === "center" && "text-center", className)} {...rest} />
);

export const TableSkeleton: React.FC<{ rows?: number; cols?: number }> = ({ rows = 5, cols = 4 }) => (
    <div className="divide-y divide-zinc-100">
        {Array.from({ length: rows }).map((_, r) => (
            <div key={r} className="flex gap-4 px-4 py-4">
                {Array.from({ length: cols }).map((__, c) => (
                    <div key={c} className="h-4 flex-1 animate-pulse rounded bg-zinc-100" />
                ))}
            </div>
        ))}
    </div>
);

/* ------------------------------------------------------------------ */
/* Empty state                                                         */
/* ------------------------------------------------------------------ */

export const EmptyState: React.FC<{
    icon?: React.ElementType;
    title: string;
    description?: React.ReactNode;
    action?: React.ReactNode;
    className?: string;
}> = ({ icon: Icon, title, description, action, className }) => (
    <div className={cx("flex flex-col items-center justify-center px-6 py-14 text-center", className)}>
        {Icon && (
            <div className="mb-4 rounded-xl border border-zinc-200 bg-white p-3 text-zinc-400 shadow-sm">
                <Icon className="h-6 w-6" />
            </div>
        )}
        <h3 className="text-sm font-semibold text-zinc-900">{title}</h3>
        {description && <p className="mt-1 max-w-sm text-sm text-zinc-500">{description}</p>}
        {action && <div className="mt-5">{action}</div>}
    </div>
);

/* ------------------------------------------------------------------ */
/* Pagination                                                          */
/* ------------------------------------------------------------------ */

export const Pagination: React.FC<{ page: number; totalPages: number; onChange: (p: number) => void; total?: number }> = ({ page, totalPages, onChange, total }) => {
    if (totalPages <= 1) return null;
    return (
        <div className="flex items-center justify-between border-t border-zinc-100 px-4 py-3 text-sm">
            <p className="text-zinc-500">
                Page <span className="font-medium text-zinc-900">{page}</span> of {totalPages}
                {typeof total === "number" && <span className="hidden sm:inline"> · {total} total</span>}
            </p>
            <div className="flex gap-2">
                <DButton variant="secondary" disabled={page <= 1} onClick={() => onChange(page - 1)}>
                    Previous
                </DButton>
                <DButton variant="secondary" disabled={page >= totalPages} onClick={() => onChange(page + 1)}>
                    Next
                </DButton>
            </div>
        </div>
    );
};

/* ------------------------------------------------------------------ */
/* Toggle switch                                                       */
/* ------------------------------------------------------------------ */

export const Toggle: React.FC<{ checked: boolean; onChange: (v: boolean) => void; label?: string; disabled?: boolean }> = ({ checked, onChange, label, disabled }) => (
    <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label}
        disabled={disabled}
        onClick={() => onChange(!checked)}
        className={cx(
            "relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/40 disabled:opacity-50",
            checked ? "bg-blue-600" : "bg-zinc-200"
        )}
    >
        <span className={cx("inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform", checked ? "translate-x-5" : "translate-x-0.5")} />
    </button>
);

/** Order references and SKUs use JetBrains Mono (Stitch "mono-sm"). */
export const Mono: React.FC<{ children: React.ReactNode; className?: string }> = ({ children, className }) => (
    <span className={cx("font-mono text-xs font-medium text-zinc-700", className)}>{children}</span>
);

/** A titled section with an optional link, used above tables on overview pages. */
export const SectionTitle: React.FC<{ title: React.ReactNode; action?: React.ReactNode; className?: string }> = ({ title, action, className }) => (
    <div className={cx("mb-3 flex items-center justify-between gap-3", className)}>
        <h2 className="text-base font-semibold tracking-tight text-zinc-900">{title}</h2>
        {action}
    </div>
);

/* ------------------------------------------------------------------ */
/* Formatters                                                          */
/* ------------------------------------------------------------------ */

/** The logged-in merchant's currency (chosen at sign-up), or null if they haven't chosen one. */
export const useBusinessCurrency = () => businessCurrencyOf(useAuth().user);

/** Formats amounts in the merchant's own currency. */
export const useFormatMoney = () => {
    const currency = useBusinessCurrency();
    return useCallback((v: unknown) => formatMoneyIn(currency, v), [currency]);
};

/** "Today, 14:22", "Yesterday, 17:40" or "3 Dec, 09:10". */
export const formatRelativeDay = (v: unknown) => {
    if (!v) return "—";
    const d = new Date(v as string);
    if (Number.isNaN(d.getTime())) return "—";
    const time = d.toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit", hour12: false });
    const start = (x: Date) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
    const days = Math.round((start(new Date()) - start(d)) / 86400000);
    if (days === 0) return `Today, ${time}`;
    if (days === 1) return `Yesterday, ${time}`;
    return `${d.toLocaleDateString(undefined, { day: "numeric", month: "short" })}, ${time}`;
};

/** "4m ago", "2h ago", "3d ago". */
export const timeAgo = (v: unknown) => {
    if (!v) return "";
    const ms = Date.now() - new Date(v as string).getTime();
    if (Number.isNaN(ms)) return "";
    const m = Math.floor(ms / 60000);
    if (m < 1) return "Just now";
    if (m < 60) return `${m}m ago`;
    const h = Math.floor(m / 60);
    if (h < 24) return `${h}h ago`;
    const d = Math.floor(h / 24);
    return d < 7 ? `${d}d ago` : new Date(v as string).toLocaleDateString();
};

export const formatDate = (v: unknown, withTime = false) => {
    if (!v) return "—";
    const d = new Date(v as string);
    if (Number.isNaN(d.getTime())) return "—";
    return d.toLocaleDateString(undefined, {
        day: "numeric",
        month: "short",
        year: "numeric",
        ...(withTime ? { hour: "2-digit", minute: "2-digit" } : {}),
    });
};

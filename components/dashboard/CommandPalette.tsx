"use client";

/**
 * ⌘K / Ctrl+K quick search from the top bar: jump to any dashboard page or
 * common action, or search orders and products by what you typed.
 */

import React from "react";
import { useRouter } from "next/navigation";
import {
    MagnifyingGlassIcon,
    ArrowRightIcon,
    PlusIcon,
    ShoppingBagIcon,
    CubeIcon,
    MegaphoneIcon,
    ChatBubbleLeftRightIcon,
    TagIcon,
    CloudArrowUpIcon,
} from "@heroicons/react/24/outline";
import { NAV_GROUPS } from "./nav";
import { cx } from "./ui";

interface Command {
    id: string;
    label: string;
    group: string;
    href: string;
    icon: React.ElementType;
    keywords?: string;
}

const STATIC_COMMANDS: Command[] = [
    ...NAV_GROUPS.flatMap((g) =>
        g.items.map((i) => ({ id: `nav:${i.href}`, label: i.label, group: "Go to", href: i.href, icon: i.icon }))
    ),
    { id: "nav:categories", label: "Categories", group: "Go to", href: "/dashboard/products/categories", icon: TagIcon, keywords: "catalog" },
    { id: "nav:conversations", label: "WhatsApp conversations", group: "Go to", href: "/dashboard/whatsapp/conversations", icon: ChatBubbleLeftRightIcon, keywords: "chats" },
    { id: "nav:campaigns", label: "WhatsApp campaigns", group: "Go to", href: "/dashboard/whatsapp/campaigns", icon: MegaphoneIcon, keywords: "broadcast" },
    { id: "act:new-product", label: "Add product", group: "Actions", href: "/dashboard/products/new", icon: PlusIcon, keywords: "create item" },
    { id: "act:import", label: "Import products from CSV", group: "Actions", href: "/dashboard/products/import", icon: CloudArrowUpIcon, keywords: "bulk upload" },
    { id: "act:connect", label: "Connect WhatsApp", group: "Actions", href: "/dashboard/whatsapp/connect", icon: ChatBubbleLeftRightIcon },
];

const OPEN_EVENT = "dashboard:open-command-palette";
export const openCommandPalette = () => window.dispatchEvent(new Event(OPEN_EVENT));

export const CommandPalette: React.FC = () => {
    const router = useRouter();
    const [open, setOpen] = React.useState(false);
    const [query, setQuery] = React.useState("");
    const [index, setIndex] = React.useState(0);
    const inputRef = React.useRef<HTMLInputElement>(null);

    React.useEffect(() => {
        const onKey = (e: KeyboardEvent) => {
            if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
                e.preventDefault();
                setOpen((o) => !o);
            }
        };
        const onOpen = () => setOpen(true);
        window.addEventListener("keydown", onKey);
        window.addEventListener(OPEN_EVENT, onOpen);
        return () => {
            window.removeEventListener("keydown", onKey);
            window.removeEventListener(OPEN_EVENT, onOpen);
        };
    }, []);

    React.useEffect(() => {
        if (open) {
            setQuery("");
            setIndex(0);
            requestAnimationFrame(() => inputRef.current?.focus());
        }
    }, [open]);

    const q = query.trim();
    const commands = React.useMemo(() => {
        const needle = q.toLowerCase();
        const matches = needle
            ? STATIC_COMMANDS.filter((c) => `${c.label} ${c.keywords || ""}`.toLowerCase().includes(needle))
            : STATIC_COMMANDS;
        const search: Command[] = q
            ? [
                  { id: "search:orders", label: `Search orders for “${q}”`, group: "Search", href: `/dashboard/sales?q=${encodeURIComponent(q)}`, icon: ShoppingBagIcon },
                  { id: "search:products", label: `Search products for “${q}”`, group: "Search", href: `/dashboard/products?q=${encodeURIComponent(q)}`, icon: CubeIcon },
              ]
            : [];
        return [...search, ...matches];
    }, [q]);

    React.useEffect(() => setIndex(0), [q]);

    const run = (c: Command | undefined) => {
        if (!c) return;
        setOpen(false);
        router.push(c.href);
    };

    if (!open) return null;

    let lastGroup = "";
    return (
        <div className="fixed inset-0 z-[60] flex items-start justify-center px-4 pt-[12vh]" role="dialog" aria-modal="true" aria-label="Search">
            <div className="absolute inset-0 bg-zinc-900/40" onClick={() => setOpen(false)} aria-hidden />
            <div className="relative w-full max-w-lg overflow-hidden rounded-xl border border-zinc-200 bg-white shadow-2xl">
                <div className="flex items-center gap-2 border-b border-zinc-200 px-4">
                    <MagnifyingGlassIcon className="h-4 w-4 shrink-0 text-zinc-400" />
                    <input
                        ref={inputRef}
                        value={query}
                        onChange={(e) => setQuery(e.target.value)}
                        onKeyDown={(e) => {
                            if (e.key === "Escape") setOpen(false);
                            else if (e.key === "ArrowDown") {
                                e.preventDefault();
                                setIndex((i) => Math.min(i + 1, commands.length - 1));
                            } else if (e.key === "ArrowUp") {
                                e.preventDefault();
                                setIndex((i) => Math.max(i - 1, 0));
                            } else if (e.key === "Enter") {
                                e.preventDefault();
                                run(commands[index]);
                            }
                        }}
                        placeholder="Search orders, products or pages…"
                        className="h-12 w-full bg-transparent text-sm text-zinc-900 placeholder:text-zinc-400 focus:outline-none"
                        aria-label="Search"
                    />
                    <kbd className="rounded border border-zinc-200 bg-zinc-50 px-1.5 py-0.5 font-mono text-[11px] text-zinc-500">Esc</kbd>
                </div>
                <ul className="max-h-80 overflow-y-auto p-1.5" role="listbox">
                    {commands.length === 0 && <li className="px-3 py-6 text-center text-sm text-zinc-500">Nothing matches “{q}”.</li>}
                    {commands.map((c, i) => {
                        const header = c.group !== lastGroup ? c.group : null;
                        lastGroup = c.group;
                        return (
                            <React.Fragment key={c.id}>
                                {header && <li className="px-2.5 pb-1 pt-2 text-xs font-medium text-zinc-500">{header}</li>}
                                <li role="option" aria-selected={i === index}>
                                    <button
                                        type="button"
                                        onMouseEnter={() => setIndex(i)}
                                        onClick={() => run(c)}
                                        className={cx(
                                            "flex w-full items-center gap-3 rounded-lg px-2.5 py-2 text-left text-sm",
                                            i === index ? "bg-[#EFF6FF] text-[#1D4ED8]" : "text-zinc-700"
                                        )}
                                    >
                                        <c.icon className={cx("h-4 w-4 shrink-0", i === index ? "text-[#2563EB]" : "text-zinc-400")} />
                                        <span className="flex-1 truncate">{c.label}</span>
                                        {i === index && <ArrowRightIcon className="h-3.5 w-3.5" />}
                                    </button>
                                </li>
                            </React.Fragment>
                        );
                    })}
                </ul>
            </div>
        </div>
    );
};

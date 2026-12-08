"use client";

import React from "react";
import { XMarkIcon } from "@heroicons/react/24/outline";
import { LiveStoreLink, SidebarLogo, SidebarNav, StoreSwitcher } from "./Sidebar";

interface MobileSidebarProps {
    isOpen: boolean;
    onClose: () => void;
}

export const MobileSidebar: React.FC<MobileSidebarProps> = ({ isOpen, onClose }) => {
    React.useEffect(() => {
        if (!isOpen) return;
        document.body.style.overflow = "hidden";
        const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
        window.addEventListener("keydown", onKey);
        return () => {
            document.body.style.overflow = "";
            window.removeEventListener("keydown", onKey);
        };
    }, [isOpen, onClose]);

    if (!isOpen) return null;

    return (
        <div className="lg:hidden" role="dialog" aria-modal="true" aria-label="Menu">
            <div className="fixed inset-0 z-40 bg-zinc-900/40" onClick={onClose} aria-hidden="true" />
            <aside className="fixed inset-y-0 left-0 z-50 flex w-60 max-w-[85vw] flex-col border-r border-zinc-200 bg-white shadow-xl">
                <div className="flex flex-col gap-3 p-3">
                    <div className="flex h-8 items-center justify-between px-1">
                        <SidebarLogo onNavigate={onClose} />
                        <button onClick={onClose} className="rounded-lg p-1.5 text-zinc-500 hover:bg-zinc-100" aria-label="Close menu">
                            <XMarkIcon className="h-5 w-5" />
                        </button>
                    </div>
                    <StoreSwitcher onNavigate={onClose} />
                </div>
                <div className="flex-1 overflow-y-auto px-3 pb-3 pt-1">
                    <SidebarNav onNavigate={onClose} />
                </div>
                <div className="border-t border-zinc-200 p-3">
                    <LiveStoreLink />
                </div>
            </aside>
        </div>
    );
};

"use client";

import React from "react";
import { XMarkIcon } from "@heroicons/react/24/outline";
import { SidebarLogo, SidebarNav } from "./Sidebar";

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
            <div className="fixed inset-0 z-40 bg-zinc-900/40 backdrop-blur-[1px]" onClick={onClose} aria-hidden="true" />
            <aside className="fixed inset-y-0 left-0 z-50 flex w-72 max-w-[85vw] flex-col bg-zinc-50 px-3 shadow-xl">
                <div className="flex h-16 items-center justify-between px-3">
                    <SidebarLogo onNavigate={onClose} />
                    <button onClick={onClose} className="rounded-lg p-2 text-zinc-500 hover:bg-zinc-200/60" aria-label="Close menu">
                        <XMarkIcon className="h-5 w-5" />
                    </button>
                </div>
                <div className="flex-1 overflow-y-auto py-2">
                    <SidebarNav onNavigate={onClose} />
                </div>
                <div className="border-t border-zinc-200 py-3">
                    <a
                        href="/"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="block rounded-lg px-3 py-2 text-sm font-medium text-zinc-600 hover:bg-zinc-200/50"
                    >
                        View live store ↗
                    </a>
                </div>
            </aside>
        </div>
    );
};

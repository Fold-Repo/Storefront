"use client";

/**
 * The merchant's storefronts and which one is active, shared by the sidebar
 * store switcher, the top-bar breadcrumb and the Home page.
 *
 * Sites are loaded once per user and cached for the session; switching or
 * creating a store notifies every mounted consumer.
 */

import { useCallback, useEffect, useRef, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { loadAllUserSites, GeneratedSite } from "@/services/firebase";

const ACTIVE_KEY = "active_storefront";
const CHANGED = "dashboard:active-store-changed";

let cacheKey: string | null = null;
let cache: Promise<GeneratedSite[]> | null = null;

const loadSites = (user: any, force = false) => {
    const key = String(user?.user_id ?? user?.uid ?? user?.id ?? user?.email ?? "");
    if (force || !cache || cacheKey !== key) {
        cacheKey = key;
        cache = loadAllUserSites(user).catch((err) => {
            cache = null;
            throw err;
        });
    }
    return cache;
};

const pickActive = (sites: GeneratedSite[]) => {
    const saved = typeof window !== "undefined" ? localStorage.getItem(ACTIVE_KEY) : null;
    return (saved && sites.find((s) => s.subdomain === saved)) || sites[0] || null;
};

export function useActiveStore() {
    const { user, isAuthenticated } = useAuth();
    const [sites, setSites] = useState<GeneratedSite[]>([]);
    const [active, setActive] = useState<GeneratedSite | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<unknown>(null);
    const sitesRef = useRef<GeneratedSite[]>([]);

    const load = useCallback(
        async (force = false) => {
            if (!user || !isAuthenticated) return;
            setLoading(true);
            try {
                const list = await loadSites(user, force);
                sitesRef.current = list;
                setSites(list);
                setActive(pickActive(list));
                setError(null);
            } catch (err) {
                setError(err);
            } finally {
                setLoading(false);
            }
        },
        [user, isAuthenticated]
    );

    useEffect(() => {
        load();
    }, [load]);

    // Stay in step with other consumers (sidebar <-> Home page).
    useEffect(() => {
        const onChange = (e: Event) => {
            const detail = (e as CustomEvent<{ reload?: boolean }>).detail;
            if (detail?.reload) load();
            else setActive(pickActive(sitesRef.current));
        };
        window.addEventListener(CHANGED, onChange);
        return () => window.removeEventListener(CHANGED, onChange);
    }, [load]);

    const select = useCallback((site: GeneratedSite) => {
        localStorage.setItem(ACTIVE_KEY, site.subdomain);
        window.dispatchEvent(new CustomEvent(CHANGED, { detail: {} }));
    }, []);

    /** Reload from the server, e.g. after a new storefront is created. */
    const refresh = useCallback(async () => {
        if (!user) return;
        await loadSites(user, true);
        window.dispatchEvent(new CustomEvent(CHANGED, { detail: { reload: true } }));
    }, [user]);

    return { sites, active, loading, error, select, refresh };
}

export const storeInitials = (name?: string | null) =>
    (name || "Store")
        .split(/\s+/)
        .filter(Boolean)
        .slice(0, 2)
        .map((w) => w[0]!.toUpperCase())
        .join("");
